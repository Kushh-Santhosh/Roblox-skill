import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraController,
  createCameraAspectInfo,
} from "../camera";
import { analyzeShotSequenceContinuity, buildCharacterSnapshots } from "./continuityAnalyzer";
import { findDecisionForClip, inferShotFamily, resolveContinuitySettings } from "./continuityRules";
import { compileContinuityClips } from "./continuityTimeline";
import {
  ContinuityInstantInspection,
  ContinuitySettings,
  ContinuitySolveResult,
  ContinuitySolveSequenceInput,
  ShotBoundaryDiagnostic,
} from "./continuityTypes";
import { computeInteractionAxis } from "./lineOfAction";

export type ContinuitySolverConfig = {
  aspect?: { width: number; height: number } | CameraAspectInfo;
  settings?: Partial<ContinuitySettings>;
};

function toAspectInfo(aspect?: { width: number; height: number } | CameraAspectInfo): CameraAspectInfo {
  if (!aspect) return createCameraAspectInfo(720, 1280);
  if ("isPortrait" in aspect) return aspect;
  return createCameraAspectInfo(aspect.width, aspect.height);
}

/**
 * Deterministic Phase 5F Spatial Continuity & 180-Degree Rule Solver.
 * Evaluates full shot sequences statelessly and generates side-preserving, eyeline-matched,
 * screen-direction-consistent `CameraShotClip[]` plus rich boundary and instant diagnostics.
 */
export class ContinuitySolver {
  private readonly defaultAspect: CameraAspectInfo;
  private readonly defaultSettings: ContinuitySettings;

  constructor(config?: ContinuitySolverConfig) {
    this.defaultAspect = toAspectInfo(config?.aspect);
    this.defaultSettings = resolveContinuitySettings(config?.settings);
  }

  getAspectInfo(): CameraAspectInfo {
    return { ...this.defaultAspect };
  }

  getSettings(): ContinuitySettings {
    return { ...this.defaultSettings };
  }

  solveSequence(input: ContinuitySolveSequenceInput): ContinuitySolveResult {
    const aspect = input.aspect ?? this.defaultAspect;
    const settings = resolveContinuitySettings({
      ...this.defaultSettings,
      ...input.settings,
    });
    const sceneDuration =
      input.sceneDuration ??
      (input.cameraClips.length > 0
        ? Math.max(...input.cameraClips.map((c) => c.start + Math.max(0.1, c.duration)))
        : 20);

    const { diagnostics, clipRules } = analyzeShotSequenceContinuity(input, settings, aspect);

    const correctedClips = compileContinuityClips({
      originalClips: input.cameraClips,
      clipRules,
      characters: input.characters,
      sceneDuration,
      settings,
    });

    const violationCount = diagnostics.filter((d) => d.violationDetected).length;
    const correctionCount = diagnostics.filter((d) => d.correctionApplied).length;

    // Dedicated stateless inspector controller over the finalized continuity clips
    const inspectorCamCtl = new CameraController({ defaultAspect: aspect });
    inspectorCamCtl.registerClips(correctedClips);

    const charById = new Map(input.characters.map((c) => [c.id, c]));

    const inspectBoundary = (
      time: number,
      toleranceSec = 0.25,
    ): ShotBoundaryDiagnostic | null => {
      if (!Number.isFinite(time) || diagnostics.length === 0) return null;
      let best: ShotBoundaryDiagnostic | null = null;
      let bestDist = Infinity;
      for (let i = 0; i < diagnostics.length; i++) {
        const d = diagnostics[i];
        const dist = Math.abs(d.boundaryTime - time);
        if (dist <= toleranceSec && dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
      return best;
    };

    const inspectAt = (time: number): ContinuityInstantInspection => {
      const clampedT = THREE.MathUtils.clamp(time, 0, sceneDuration);
      const evalRes = inspectorCamCtl.evaluateWithDebug(clampedT, aspect);
      const pose = evalRes.pose;
      const activeClip =
        correctedClips.find((c) => clampedT >= c.start && clampedT < c.start + c.duration) ??
        correctedClips[correctedClips.length - 1] ??
        null;
      const rule = activeClip ? clipRules.find((r) => r.clipId === activeClip.id) : undefined;
      const decision = activeClip ? findDecisionForClip(activeClip, input.decisions) : null;
      const activeShotFamily = activeClip ? inferShotFamily(activeClip, decision) : null;

      const pairA =
        (rule?.axisActors ? charById.get(rule.axisActors[0]) : undefined) ?? input.characters[0];
      const pairB =
        (rule?.axisActors ? charById.get(rule.axisActors[1]) : undefined) ?? input.characters[1];

      const axis =
        pairA && pairB
          ? computeInteractionAxis({
              actorA: pairA,
              actorB: pairB,
              cameraPose: pose,
              aspect,
              time: clampedT,
              sceneDuration,
              nearAxisThresholdM: settings.nearAxisThresholdM,
              minAxisDistM: settings.degenerateAxisMinDistM,
              preferredPairOrder: [pairA.id, pairB.id],
            })
          : null;

      const characters = buildCharacterSnapshots({
        characters: input.characters,
        cameraPose: pose,
        aspect,
        time: clampedT,
        sceneDuration,
        settings,
      });

      return {
        time: clampedT,
        activeClipId: activeClip?.id ?? null,
        activeShotFamily,
        axis,
        characters,
        requiredSide: rule?.requiredSide ?? null,
        crossingMode: rule?.crossingMode ?? settings.defaultCrossingMode,
        correctionStrategy: rule?.strategy ?? "none",
        correctionApplied: rule?.mirrorEnabled || rule?.strategy === "crossing_transition_blend" || false,
        reason: rule?.reason ?? "no_active_clip",
      };
    };

    const formatSummary = (): string =>
      diagnostics
        .map(
          (d) =>
            `[t=${d.boundaryTime.toFixed(2)}s ${d.prevClipId}->${d.nextClipId}] ` +
            `side=${d.prevSide ?? "?"}->${d.nextSideBefore}=>${d.nextSideAfter} ` +
            `strategy=${d.correctionStrategy} ok=${d.correctionSucceeded} (${d.reason})`,
        )
        .join("\n");

    return {
      settings,
      aspect: { ...aspect },
      cameraClips: correctedClips,
      clipRules,
      diagnostics,
      violationCount,
      correctionCount,
      inspectBoundary,
      inspectAt,
      formatSummary,
    };
  }
}

export function createContinuitySolver(config?: ContinuitySolverConfig): ContinuitySolver {
  return new ContinuitySolver(config);
}
