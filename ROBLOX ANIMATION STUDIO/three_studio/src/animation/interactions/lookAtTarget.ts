import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import type { TimelineClipSpec } from "../core/animationTimeline";
import { MASK_HEAD_ONLY, setBoneEulerDeg } from "../core/poseTypes";
import { resolveActorPosAndYaw, type WorldVec3 } from "../actions/actionTypes";

/**
 * Estimates a character's world-space head/eye height (`accounting cleanly for ragdoll/fallen elevation`).
 */
export function resolveActorHeadWorldPos(
  sample: BakedActorSample | null | undefined,
  rig?: R15Rig,
): WorldVec3 {
  if (sample) {
    if (sample.mode === "ragdoll" && sample.ragdollPose) {
      const p = sample.ragdollPose.pelvisWorldPos;
      return [p[0], Math.max(0.22, p[1] + 0.12), p[2]];
    }
    const baseHeight = rig ? rig.restPelvisY + 1.02 : 1.92;
    return [sample.pos[0], sample.pos[1] + baseHeight, sample.pos[2]];
  }
  if (rig) {
    return [rig.root.position.x, rig.root.position.y + rig.restPelvisY + 1.02, rig.root.position.z];
  }
  return [0, 1.85, 0];
}

export type DynamicLookActionConfig = {
  id: string;
  start: number;
  duration: number;
  fadeIn?: number;
  fadeOut?: number;
  layer?: number;
  priority?: number;
  torsoFollow?: number;
  /** Deterministic resolver supplying world target `[x, y, z]` at timestamp `t`. */
  getTargetWorld: (t: number) => WorldVec3 | null;
  blendMode?: "override" | "additive";
};

/**
 * Builds a deterministic head & gentle torso look-at clip tracking any dynamic target
 * (moving partner, thrown prop, or fallen teammate on the ground).
 */
export function createDynamicLookAtAction(cfg: DynamicLookActionConfig): TimelineClipSpec {
  const torsoFollow = THREE.MathUtils.clamp(cfg.torsoFollow ?? 0.28, 0, 0.55);
  return {
    id: cfg.id,
    layer: cfg.layer ?? 2,
    priority: cfg.priority ?? 2,
    blendMode: cfg.blendMode ?? "override",
    mask: torsoFollow > 0 ? { torso: torsoFollow, head: 1 } : MASK_HEAD_ONLY,
    start: cfg.start,
    duration: cfg.duration,
    fadeIn: cfg.fadeIn ?? 0.22,
    fadeOut: cfg.fadeOut ?? 0.24,
    evaluatePose: (rig, _lt, globalT, sample, outPose) => {
      const target = cfg.getTargetWorld(globalT);
      if (!target) return;
      const { pos, yaw } = resolveActorPosAndYaw(rig, sample);
      const dx = target[0] - pos[0];
      const dz = target[2] - pos[2];
      const eyeY = pos[1] + rig.restPelvisY + 1.0;
      const dy = target[1] - eyeY;

      const worldYaw = Math.atan2(dx, dz);
      const relYawDeg = THREE.MathUtils.radToDeg(
        Math.atan2(Math.sin(worldYaw - yaw), Math.cos(worldYaw - yaw)),
      );
      const horiz = Math.max(0.25, Math.hypot(dx, dz));
      const relPitchDeg = -THREE.MathUtils.radToDeg(Math.atan2(dy, horiz));

      const torsoY = THREE.MathUtils.clamp(relYawDeg * torsoFollow, -24, 24);
      const headY = THREE.MathUtils.clamp(relYawDeg - torsoY, -54, 54);
      const headX = THREE.MathUtils.clamp(relPitchDeg, -28, 42); // allows looking downward clearly at fallen friends!

      if (torsoFollow > 0) {
        setBoneEulerDeg(outPose, "torso", Math.max(0, headX * 0.25), torsoY, 0);
      }
      setBoneEulerDeg(outPose, "head", headX, headY, 0);
    },
  };
}
