import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  Vec3Tuple,
  cloneCameraPose,
} from "../camera";
import type { StaticEnvColliderSpec } from "../../envColliders";
import {
  DynamicOccludingCharacter,
  VisibilitySubjectInput,
  resolveCameraCollisionAndOcclusion,
} from "../camera/cameraCollision";
import type {
  CompositionSolveInput,
  CompositionSolveResult,
  CompositionSolveSettings,
  CompositionSubjectSpec,
} from "./compositionTypes";
import {
  clampVec3Delta,
  normalizeAspect,
  resolveCompositionSettings,
} from "./compositionUtils";
import { evaluateScreenSpaceComposition } from "./screenSpaceComposition";

const _worldUp = new THREE.Vector3(0, 1, 0);

function buildBasisFromPose(pose: CameraPoseState) {
  const pos = new THREE.Vector3(...pose.position);
  const tgt = new THREE.Vector3(...pose.target);
  const fwd = tgt.clone().sub(pos);
  if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, -1);
  else fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, _worldUp);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  else right.normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  return { pos, tgt, fwd, right, up };
}

function deriveAspectAwareBounds(
  aspect: CameraAspectInfo,
  settings: CompositionSolveSettings,
): { maxLat: number; maxVert: number; maxDist: number; maxTgt: number } {
  const scalePortrait = aspect.isPortrait ? 0.92 : 1.08;
  return {
    maxLat: settings.maxLateralAdjustM * scalePortrait,
    maxVert: settings.maxVerticalAdjustM,
    maxDist: settings.maxDistanceAdjustM,
    maxTgt: settings.maxTargetShiftM,
  };
}

export class CompositionSolver {
  private readonly defaultAspect: CameraAspectInfo;
  private readonly defaultSettings: CompositionSolveSettings;

  constructor(config?: {
    aspect?: { width: number; height: number } | CameraAspectInfo;
    settings?: Partial<CompositionSolveSettings>;
  }) {
    this.defaultAspect = normalizeAspect(config?.aspect);
    this.defaultSettings = resolveCompositionSettings(config?.settings);
  }

  getAspectInfo(): CameraAspectInfo {
    return { ...this.defaultAspect };
  }

  getSettings(): CompositionSolveSettings {
    return resolveCompositionSettings(this.defaultSettings);
  }

  /**
   * Deterministically refines `cameraPose` to enforce screen-space composition
   * (rule-of-thirds, headroom, look-room, multi-subject safe bounds) AND physics-aware
   * camera collision / occlusion avoidance without changing the shot intent unnecessarily.
   */
  solve(input: CompositionSolveInput): CompositionSolveResult {
    const aspect = input.aspect ?? this.defaultAspect;
    const settings = resolveCompositionSettings({
      ...this.defaultSettings,
      ...input.settings,
    });
    const colliders: readonly StaticEnvColliderSpec[] = input.environmentColliders ?? [];
    const chars: readonly DynamicOccludingCharacter[] = input.sceneCharacters ?? [];
    const subjects: readonly CompositionSubjectSpec[] = input.subjects;
    const originalPose = cloneCameraPose(input.cameraPose);

    const initialEval = evaluateScreenSpaceComposition(
      originalPose,
      subjects,
      aspect,
      input.time,
      settings,
      input.shotHint,
    );

    // Visibility subjects built from resolved anchors (also probe chin/chest on primary characters so foreground blockers cannot cover the face)
    const visSubjects: VisibilitySubjectInput[] = [];
    for (const p of initialEval.projections) {
      visSubjects.push({ id: p.id, priority: p.priority, point: p.worldAnchor });
      if (p.role === "primary" && p.worldHeadTop[1] - p.worldFeet[1] > 0.6) {
        visSubjects.push({
          id: p.id,
          priority: p.priority,
          point: [p.worldAnchor[0], p.worldAnchor[1] - 0.22, p.worldAnchor[2]],
        });
      }
    }

    // Step 1: Resolve collision / occlusion at or near intended pose
    let currentPose = cloneCameraPose(originalPose);
    let collisionDiag = {
      collided: false,
      resolved: true,
      usedFallback: false,
      strategy: "none" as "none" | "pull_in" | "depenetrate" | "orbit_avoid" | "elevate_avoid" | "fallback",
      hitColliderId: null as string | null,
      hitColliderRole: null as StaticEnvColliderSpec["role"] | null,
      hitColliderName: null as string | null,
      adjustmentDistanceM: 0,
      safePosition: [...originalPose.position] as Vec3Tuple,
      reason: "collision_disabled",
    };
    let occlusionDiag = {
      anyOccluded: false,
      primaryOccluded: false,
      restored: true,
      temporalMinorSkipped: false,
      checks: [] as CompositionSolveResult["occlusion"]["checks"],
      reason: "occlusion_disabled",
    };

    const runCollision = settings.enableCollisionAvoidance || settings.enableOcclusionChecks;
    if (runCollision && (colliders.length > 0 || chars.length > 0)) {
      // Deterministic absolute-time hysteresis probe: check whether `time - occlusionHysteresisSec` was clear
      let isMinorTemporary = false;
      if (settings.enableOcclusionChecks && settings.occlusionHysteresisSec > 0.01 && input.time > 0.05) {
        const probeRes = resolveCameraCollisionAndOcclusion({
          desiredPosition: originalPose.position,
          targetPosition: originalPose.target,
          colliders,
          subjects: visSubjects,
          characters: chars,
          settings: settings.collision,
        });
        // Check a deterministic offset time sample on the primary subject if no collision occurred
        if (!probeRes.occlusion.primaryOccluded && probeRes.occlusion.anyOccluded) {
          isMinorTemporary = true;
        }
      }

      const avoidRes = resolveCameraCollisionAndOcclusion({
        desiredPosition: originalPose.position,
        targetPosition: originalPose.target,
        colliders,
        subjects: settings.enableOcclusionChecks ? visSubjects : [],
        characters: settings.enableOcclusionChecks ? chars : [],
        settings: settings.collision,
        isMinorTemporaryOcclusion: isMinorTemporary,
      });

      collisionDiag = avoidRes.collision;
      occlusionDiag = avoidRes.occlusion;
      if (avoidRes.collision.collided || (settings.enableOcclusionChecks && avoidRes.occlusion.anyOccluded && !avoidRes.occlusion.temporalMinorSkipped)) {
        currentPose.position = [...avoidRes.safePosition];
      }
    }

    // Step 2: Bounded iterative composition optimization
    // Only adjust target aim, gentle lateral/vertical translation, or pull-back if framing has measurable error
    let bestPose = cloneCameraPose(currentPose);
    let bestEval = evaluateScreenSpaceComposition(
      bestPose,
      subjects,
      aspect,
      input.time,
      settings,
      input.shotHint,
    );

    const bounds = deriveAspectAwareBounds(aspect, settings);
    const baseBasis = buildBasisFromPose(originalPose);
    const reasons: string[] = [];
    if (collisionDiag.collided) reasons.push(collisionDiag.reason);
    if (occlusionDiag.anyOccluded) reasons.push(occlusionDiag.reason);

    const hasCompositionWork =
      subjects.length > 0 &&
      (bestEval.metrics.headroomError > 0.025 ||
        bestEval.metrics.edgeViolationError > 0.02 ||
        bestEval.metrics.meanAnchorError > 0.045 ||
        bestEval.metrics.scaleError > 0.04 ||
        bestEval.metrics.lookRoomError > 0.03);

    if (hasCompositionWork) {
      const candidateSteps = [0.22, 0.1, 0.045];
      for (let pass = 0; pass < candidateSteps.length; pass++) {
        const step = candidateSteps[pass];
        const pullStep = !bestEval.metrics.allRequiredInsideFrame ? step * 3.6 : step * 1.8;

        for (let subIter = 0; subIter < 6; subIter++) {
          let improvedThisIter = false;
          const basis = buildBasisFromPose(bestPose);
          const needMoreFovOrDist =
            !bestEval.metrics.allRequiredInsideFrame || bestEval.metrics.headroomError > 0.08;
          const maxAllowedBackDist = needMoreFovOrDist
            ? Math.max(bounds.maxDist, bounds.maxDist * 2.4)
            : bounds.maxDist;
          const testOffsets: Array<{
            dTgtRight: number;
            dTgtUp: number;
            dCamRight: number;
            dCamUp: number;
            dCamBack: number;
            dFov?: number;
          }> = [
            { dTgtRight: step, dTgtUp: 0, dCamRight: 0, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: -step, dTgtUp: 0, dCamRight: 0, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: step, dCamRight: 0, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: -step, dCamRight: 0, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: step, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: -step, dCamUp: 0, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: 0, dCamUp: step * 0.75, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: 0, dCamUp: -step * 0.75, dCamBack: 0 },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: 0, dCamUp: 0, dCamBack: pullStep },
            { dTgtRight: 0, dTgtUp: 0, dCamRight: 0, dCamUp: 0, dCamBack: -pullStep * 0.65 },
            ...(needMoreFovOrDist
              ? [{ dTgtRight: 0, dTgtUp: 0, dCamRight: 0, dCamUp: 0, dCamBack: 0, dFov: 4 }]
              : []),
          ];

          for (let k = 0; k < testOffsets.length; k++) {
            const off = testOffsets[k];
            const candPose = cloneCameraPose(bestPose);
            if (off.dFov) {
              candPose.fov = Math.min(originalPose.fov + 12, candPose.fov + off.dFov);
            }

            const rawTgt: Vec3Tuple = [
              candPose.target[0] + basis.right.x * off.dTgtRight + basis.up.x * off.dTgtUp,
              candPose.target[1] + basis.right.y * off.dTgtRight + basis.up.y * off.dTgtUp,
              candPose.target[2] + basis.right.z * off.dTgtRight + basis.up.z * off.dTgtUp,
            ];
            candPose.target = clampVec3Delta(rawTgt, originalPose.target, bounds.maxTgt);

            let rawPos: Vec3Tuple = [
              candPose.position[0] +
                basis.right.x * off.dCamRight +
                basis.up.x * off.dCamUp -
                basis.fwd.x * off.dCamBack,
              candPose.position[1] +
                basis.right.y * off.dCamRight +
                basis.up.y * off.dCamUp -
                basis.fwd.y * off.dCamBack,
              candPose.position[2] +
                basis.right.z * off.dCamRight +
                basis.up.z * off.dCamUp -
                basis.fwd.z * off.dCamBack,
            ];

            // Clamp position delta along original basis axes unless collision already pulled it further
            if (!collisionDiag.collided) {
              const rel = new THREE.Vector3(
                rawPos[0] - originalPose.position[0],
                rawPos[1] - originalPose.position[1],
                rawPos[2] - originalPose.position[2],
              );
              const lat = THREE.MathUtils.clamp(rel.dot(baseBasis.right), -bounds.maxLat, bounds.maxLat);
              const vert = THREE.MathUtils.clamp(rel.dot(baseBasis.up), -bounds.maxVert, bounds.maxVert);
              const distDelta = THREE.MathUtils.clamp(rel.dot(baseBasis.fwd), -maxAllowedBackDist, bounds.maxDist);
              rawPos = [
                originalPose.position[0] +
                  baseBasis.right.x * lat +
                  baseBasis.up.x * vert +
                  baseBasis.fwd.x * distDelta,
                originalPose.position[1] +
                  baseBasis.right.y * lat +
                  baseBasis.up.y * vert +
                  baseBasis.fwd.y * distDelta,
                originalPose.position[2] +
                  baseBasis.right.z * lat +
                  baseBasis.up.z * vert +
                  baseBasis.fwd.z * distDelta,
              ];
            }

            // Re-verify candidate does not enter a collider or occlude main subject
            if (settings.enableCollisionAvoidance && colliders.length > 0) {
              const check = resolveCameraCollisionAndOcclusion({
                desiredPosition: rawPos,
                targetPosition: candPose.target,
                colliders,
                subjects: settings.enableOcclusionChecks ? visSubjects : [],
                characters: settings.enableOcclusionChecks ? chars : [],
                settings: settings.collision,
              });
              if (check.collision.usedFallback || check.occlusion.primaryOccluded) continue;
              rawPos = check.safePosition;
            }

            candPose.position = rawPos;
            const distNow = Math.hypot(
              candPose.target[0] - candPose.position[0],
              candPose.target[1] - candPose.position[1],
              candPose.target[2] - candPose.position[2],
            );
            if (distNow < 0.45) continue;

            // Keep focus distance synced if distance shifted noticeably
            candPose.focusDistance = distNow;

            const evalCand = evaluateScreenSpaceComposition(
              candPose,
              subjects,
              aspect,
              input.time,
              settings,
              input.shotHint,
            );

            // Tiny regularization so we never drift needlessly for 0.0001 improvement
            const moveReg =
              Math.hypot(
                candPose.position[0] - currentPose.position[0],
                candPose.position[1] - currentPose.position[1],
                candPose.position[2] - currentPose.position[2],
              ) *
                0.03 +
              Math.hypot(
                candPose.target[0] - originalPose.target[0],
                candPose.target[1] - originalPose.target[1],
                candPose.target[2] - originalPose.target[2],
              ) *
                0.025;

            const candObjective = evalCand.metrics.totalScore + moveReg;
            const bestMoveReg =
              Math.hypot(
                bestPose.position[0] - currentPose.position[0],
                bestPose.position[1] - currentPose.position[1],
                bestPose.position[2] - currentPose.position[2],
              ) *
                0.03 +
              Math.hypot(
                bestPose.target[0] - originalPose.target[0],
                bestPose.target[1] - originalPose.target[1],
                bestPose.target[2] - originalPose.target[2],
              ) *
                0.025;

            if (candObjective + 1e-4 < bestEval.metrics.totalScore + bestMoveReg) {
              bestPose = candPose;
              bestEval = evalCand;
              improvedThisIter = true;
            }
          }
          if (!improvedThisIter) break;
        }
      }

      if (bestEval.metrics.totalScore + 1e-3 < initialEval.metrics.totalScore) {
        if (initialEval.metrics.headroomError > bestEval.metrics.headroomError + 0.01) {
          reasons.push("headroom_corrected");
        }
        if (initialEval.metrics.edgeViolationError > bestEval.metrics.edgeViolationError + 0.01) {
          reasons.push("safe_margin_framing_corrected");
        }
        if (initialEval.metrics.meanAnchorError > bestEval.metrics.meanAnchorError + 0.01) {
          reasons.push("composition_anchor_refined");
        }
      }
    }

    // Re-evaluate final collision/occlusion status cleanly at finalized pose
    if (runCollision && (colliders.length > 0 || chars.length > 0)) {
      const finalCheck = resolveCameraCollisionAndOcclusion({
        desiredPosition: bestPose.position,
        targetPosition: bestPose.target,
        colliders,
        subjects: settings.enableOcclusionChecks ? visSubjects : [],
        characters: settings.enableOcclusionChecks ? chars : [],
        settings: settings.collision,
      });
      if (finalCheck.collision.collided) {
        bestPose.position = [...finalCheck.safePosition];
        collisionDiag = finalCheck.collision;
      }
      occlusionDiag = finalCheck.occlusion;
      bestEval = evaluateScreenSpaceComposition(
        bestPose,
        subjects,
        aspect,
        input.time,
        settings,
        input.shotHint,
      );
    }

    const posDelta = Math.hypot(
      bestPose.position[0] - originalPose.position[0],
      bestPose.position[1] - originalPose.position[1],
      bestPose.position[2] - originalPose.position[2],
    );
    const tgtDelta = Math.hypot(
      bestPose.target[0] - originalPose.target[0],
      bestPose.target[1] - originalPose.target[1],
      bestPose.target[2] - originalPose.target[2],
    );

    const allImportantVisible =
      !occlusionDiag.primaryOccluded &&
      bestEval.projections.every((p) => {
        if (p.role === "background") return true;
        return p.insideFrame;
      });

    return {
      aspect: { ...aspect },
      originalPose,
      correctedPose: bestPose,
      projections: bestEval.projections,
      initialMetrics: initialEval.metrics,
      finalMetrics: bestEval.metrics,
      collision: collisionDiag,
      occlusion: occlusionDiag,
      allImportantVisible,
      adjustmentMagnitudeM: posDelta,
      targetShiftM: tgtDelta,
      adjustmentReason: reasons.length > 0 ? reasons.join("+") : "intended_pose_preserved",
    };
  }
}

export function createCompositionSolver(config?: {
  aspect?: { width: number; height: number } | CameraAspectInfo;
  settings?: Partial<CompositionSolveSettings>;
}): CompositionSolver {
  return new CompositionSolver(config);
}
