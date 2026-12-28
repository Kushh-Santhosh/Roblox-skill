import * as THREE from "three";
import {
  MASK_HEAD_ONLY,
  MASK_UPPER_BODY,
  buildActionClipSpec,
  resolveActorPosAndYaw,
  setBoneEulerDeg,
  type BaseActionClipConfig,
  type WorldVec3,
} from "./actionTypes";
import type { TimelineClipSpec } from "../core/animationTimeline";

export type NodActionConfig = BaseActionClipConfig & {
  nods?: number;
};

/** Affirmative Head Nod (`additive` over `MASK_HEAD_ONLY` by default so walking/sitting keeps working). */
export function createNodAction(cfg: NodActionConfig): TimelineClipSpec {
  const nods = Math.max(1, cfg.nods ?? 2);
  return buildActionClipSpec(
    cfg,
    {
      duration: 1.0,
      fadeIn: 0.14,
      fadeOut: 0.16,
      defaultMask: MASK_HEAD_ONLY,
      blendMode: "additive",
    },
    (_rig, lt, _gt, _sample, out, { intensity, duration }) => {
      const u = Math.min(1, lt / Math.max(0.2, duration));
      const pitch = Math.sin(u * Math.PI * 2 * nods) * 18 * intensity;
      setBoneEulerDeg(out, "head", pitch, 0, 0);
    },
  );
}

export type HeadShakeActionConfig = BaseActionClipConfig & {
  shakes?: number;
};

/** Disagreement / Disbelief Head Shake (`additive` on `MASK_HEAD_ONLY`). */
export function createHeadShakeAction(cfg: HeadShakeActionConfig): TimelineClipSpec {
  const shakes = Math.max(1, cfg.shakes ?? 2.5);
  return buildActionClipSpec(
    cfg,
    {
      duration: 1.05,
      fadeIn: 0.14,
      fadeOut: 0.16,
      defaultMask: MASK_HEAD_ONLY,
      blendMode: "additive",
    },
    (_rig, lt, _gt, _sample, out, { intensity, duration }) => {
      const u = Math.min(1, lt / Math.max(0.2, duration));
      const yaw = Math.sin(u * Math.PI * 2 * shakes) * 24 * intensity;
      setBoneEulerDeg(out, "head", 3 * intensity, yaw, 0);
    },
  );
}

export type FlinchDirection = "front" | "left" | "right";

export type FlinchActionConfig = BaseActionClipConfig & {
  from?: FlinchDirection;
};

/** Defensive Startle / Flinch Recoil (`hands snap up to guard chest/face while torso & head recoil back`). */
export function createFlinchAction(cfg: FlinchActionConfig): TimelineClipSpec {
  const dir = cfg.from ?? "front";
  return buildActionClipSpec(
    cfg,
    {
      duration: 0.95,
      fadeIn: 0.08,
      fadeOut: 0.28,
      defaultMask: MASK_UPPER_BODY,
      blendMode: "override",
    },
    (_rig, lt, _gt, _sample, out, { intensity }) => {
      const decay = Math.exp(-lt * 2.2);
      const twist = dir === "left" ? -16 : dir === "right" ? 16 : 0;
      const roll = dir === "left" ? 12 : dir === "right" ? -12 : 0;

      setBoneEulerDeg(out, "torso", -18 * decay * intensity, twist * decay, roll * decay);
      setBoneEulerDeg(out, "head", -14 * decay * intensity, twist * 0.6 * decay, -roll * 0.5 * decay);
      setBoneEulerDeg(out, "shL", -72 * decay * intensity - 12, -26, 20 * decay);
      setBoneEulerDeg(out, "elL", -88 * decay * intensity - 16, 0, 0);
      setBoneEulerDeg(out, "shR", -72 * decay * intensity - 12, 26, -20 * decay);
      setBoneEulerDeg(out, "elR", -88 * decay * intensity - 16, 0, 0);
    },
  );
}

/** Surprised Step-Back Jolt / Gasp Upper-Body Reaction. */
export function createStartleAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 1.0, fadeIn: 0.09, fadeOut: 0.26, defaultMask: MASK_UPPER_BODY },
    (_rig, lt, _gt, _sample, out, { intensity }) => {
      const decay = Math.exp(-lt * 1.9);
      setBoneEulerDeg(out, "torso", -14 * decay * intensity, 0, 0);
      setBoneEulerDeg(out, "head", -16 * decay * intensity, 0, 0);
      setBoneEulerDeg(out, "shL", -48 * decay * intensity - 10, 0, 28 * decay * intensity);
      setBoneEulerDeg(out, "elL", -64 * decay * intensity - 16, 0, 0);
      setBoneEulerDeg(out, "shR", -48 * decay * intensity - 10, 0, -28 * decay * intensity);
      setBoneEulerDeg(out, "elR", -64 * decay * intensity - 16, 0, 0);
    },
  );
}

/** "Come Here" / Beckon Hand Wave (`right` or `left` hand curling toward body). */
export function createBeckonAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  const side = cfg.side === "left" ? "left" : "right";
  return buildActionClipSpec(
    { ...cfg, side },
    { duration: 1.45, fadeIn: 0.20, fadeOut: 0.22, defaultSide: side },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const curl = Math.sin(lt * 8.5 * speed);
      setBoneEulerDeg(out, "torso", -4 * intensity, side === "right" ? 8 : -8, 0);
      setBoneEulerDeg(out, "head", -2, side === "right" ? -6 : 6, 4);
      if (side === "right") {
        setBoneEulerDeg(out, "shR", (-66 + curl * 8) * intensity, 12, -14);
        setBoneEulerDeg(out, "elR", (-54 - Math.max(0, curl) * 34) * intensity, 0, 0);
      } else {
        setBoneEulerDeg(out, "shL", (-66 + curl * 8) * intensity, -12, 14);
        setBoneEulerDeg(out, "elL", (-54 - Math.max(0, curl) * 34) * intensity, 0, 0);
      }
    },
  );
}

/** Subtle Dejected / Relieved Chest Drop & Head Bow (`MASK_UPPER_BODY`). */
export function createSighAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 1.6, fadeIn: 0.24, fadeOut: 0.34, defaultMask: MASK_UPPER_BODY },
    (_rig, lt, _gt, _sample, out, { intensity, duration }) => {
      const u = Math.min(1, lt / Math.max(0.25, duration));
      // Slow inhale raise on [0..0.32], deep exhale drop on [0.32..1.0]
      const heave = u < 0.32 ? Math.sin((u / 0.32) * Math.PI * 0.5) : Math.cos(((u - 0.32) / 0.68) * Math.PI * 0.5);
      const slump = THREE.MathUtils.clamp((u - 0.25) / 0.5, 0, 1);

      setBoneEulerDeg(out, "torso", (-5 * heave + 12 * slump) * intensity, 0, 0);
      setBoneEulerDeg(out, "head", (-6 * heave + 16 * slump) * intensity, 0, 4 * slump);
      setBoneEulerDeg(out, "shL", -6 * heave + 6 * slump, 0, 4);
      setBoneEulerDeg(out, "elL", -12 - 8 * slump, 0, 0);
      setBoneEulerDeg(out, "shR", -6 * heave + 6 * slump, 0, -4);
      setBoneEulerDeg(out, "elR", -12 - 8 * slump, 0, 0);
    },
  );
}

export type LookAtActionConfig = BaseActionClipConfig & {
  targetWorld: WorldVec3;
  torsoFollow?: number;
};

/**
 * Deterministic Head & Gentle Torso Look-At Overlay toward any world coordinate (`targetWorld`).
 */
export function createLookAtAction(cfg: LookAtActionConfig): TimelineClipSpec {
  const torsoFollow = THREE.MathUtils.clamp(cfg.torsoFollow ?? 0.25, 0, 0.6);
  return buildActionClipSpec(
    cfg,
    {
      duration: 1.6,
      fadeIn: 0.20,
      fadeOut: 0.22,
      defaultMask: torsoFollow > 0 ? { torso: torsoFollow, head: 1 } : MASK_HEAD_ONLY,
      blendMode: "override",
    },
    (rig, _lt, _gt, sample, out, { intensity }) => {
      const { pos, yaw } = resolveActorPosAndYaw(rig, sample);
      const dx = cfg.targetWorld[0] - pos[0];
      const dz = cfg.targetWorld[2] - pos[2];
      const dy = cfg.targetWorld[1] - (pos[1] + rig.restPelvisY + 1.0);

      const targetYawWorld = Math.atan2(dx, dz);
      const relYawDeg = THREE.MathUtils.radToDeg(
        Math.atan2(Math.sin(targetYawWorld - yaw), Math.cos(targetYawWorld - yaw)),
      );
      const horizDist = Math.max(0.2, Math.hypot(dx, dz));
      const relPitchDeg = -THREE.MathUtils.radToDeg(Math.atan2(dy, horizDist));

      const clampedTorsoY = THREE.MathUtils.clamp(relYawDeg * torsoFollow, -24, 24) * intensity;
      const headYaw = THREE.MathUtils.clamp(relYawDeg - clampedTorsoY, -54, 54) * intensity;
      const headPitch = THREE.MathUtils.clamp(relPitchDeg, -32, 30) * intensity;

      if (torsoFollow > 0) {
        setBoneEulerDeg(out, "torso", headPitch * 0.22, clampedTorsoY, 0);
      }
      setBoneEulerDeg(out, "head", headPitch, headYaw, 0);
    },
  );
}
