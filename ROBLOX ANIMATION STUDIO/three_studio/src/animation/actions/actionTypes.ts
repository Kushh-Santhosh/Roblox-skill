import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import type { EnvelopeEasing, TimelineClipSpec } from "../core/animationTimeline";
import type { LayerBlendMode } from "../core/poseBlender";
import {
  MASK_ARMS_ONLY,
  MASK_HEAD_ONLY,
  MASK_LEFT_ARM,
  MASK_RIGHT_ARM,
  MASK_UPPER_BODY,
  setBoneEulerDeg,
  type BoneMask,
  type RigPose,
} from "../core/poseTypes";

export type ActionSide = "left" | "right" | "both";
export type WorldVec3 = readonly [number, number, number];

export type BaseActionClipConfig = {
  id: string;
  start: number;
  /** Total active clip span (`fadeIn + hold + fadeOut`). If `holdDuration` is given, `duration` defaults cleanly to `fadeIn + holdDuration + fadeOut`. */
  duration?: number;
  /** Optional explicit hold plateau seconds; automatically derives total `duration` when `duration` is omitted. */
  holdDuration?: number;
  fadeIn?: number;
  fadeOut?: number;
  layer?: number;
  priority?: number;
  blendMode?: LayerBlendMode;
  mask?: BoneMask;
  easing?: EnvelopeEasing;
  /** Normalized action intensity (`0..1.5`, default `1.0`). */
  intensity?: number;
  /** Speed multiplier for cyclic gestures such as talking, clapping, waving, pushing, or pulling (default `1.0`). */
  speed?: number;
  /** Preferred side (`"left" | "right" | "both"`). */
  side?: ActionSide;
  /** Preserve upper torso rotation vs lock only arms when walking aggressively (default `false` -> includes gentle torso engagement). */
  armsOnly?: boolean;
};

/** Resolves `(duration, fadeIn, fadeOut)` cleanly so configurable `holdDuration` works identically everywhere. */
export function resolveActionEnvelope(
  cfg: BaseActionClipConfig,
  defaultDuration = 1.6,
  defaultFadeIn = 0.22,
  defaultFadeOut = 0.24,
): { duration: number; fadeIn: number; fadeOut: number } {
  const fadeIn = Math.max(0, cfg.fadeIn ?? defaultFadeIn);
  const fadeOut = Math.max(0, cfg.fadeOut ?? defaultFadeOut);
  const duration =
    cfg.duration !== undefined
      ? Math.max(0.05, cfg.duration)
      : cfg.holdDuration !== undefined
        ? Math.max(0.05, fadeIn + Math.max(0, cfg.holdDuration) + fadeOut)
        : Math.max(fadeIn + fadeOut + 0.1, defaultDuration);
  return { duration, fadeIn, fadeOut };
}

export function resolveMaskForSide(
  cfg: BaseActionClipConfig,
  defaultSide: ActionSide = "right",
  defaultMask: BoneMask = MASK_UPPER_BODY,
): BoneMask {
  if (cfg.mask) return cfg.mask;
  const side = cfg.side ?? defaultSide;
  if (cfg.armsOnly) {
    if (side === "left") return MASK_LEFT_ARM;
    if (side === "right") return MASK_RIGHT_ARM;
    return MASK_ARMS_ONLY;
  }
  if (side === "left") {
    return { torso: 0.55, head: 0.75, shL: 1, elL: 1, handL: 1 };
  }
  if (side === "right") {
    return { torso: 0.55, head: 0.75, shR: 1, elR: 1, handR: 1 };
  }
  return defaultMask;
}

export function resolveActorPosAndYaw(
  rig: R15Rig,
  sample?: BakedActorSample,
): { pos: [number, number, number]; yaw: number } {
  if (sample) {
    return {
      pos: [sample.pos[0], sample.pos[1], sample.pos[2]],
      yaw: sample.yaw,
    };
  }
  return {
    pos: [rig.root.position.x, rig.root.position.y, rig.root.position.z],
    yaw: rig.root.rotation.y,
  };
}

// Reusable scratch vectors for world-to-local aim/reach math
const _vRel = new THREE.Vector3();
const _qYawInv = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);

/**
 * Computes R15 shoulder & elbow Euler degrees (`XYZ`) to aim/reach an arm cleanly toward `targetWorld`
 * (using the actor's deterministic `pos` & `yaw`, or live `rig.root`), with safe elbow flexion limits.
 */
export function computeArmAimEulerDeg(
  rig: R15Rig,
  side: "left" | "right",
  actorPos: readonly [number, number, number],
  actorYaw: number,
  targetWorld: WorldVec3,
  opts: {
    elbowBendDeg?: number;
    maxPitchUpDeg?: number;
    reachExtension?: number;
  } = {},
): {
  shEulerDeg: [number, number, number];
  elEulerDeg: [number, number, number];
  headYawDeg: number;
  headPitchDeg: number;
  torsoYawDeg: number;
} {
  const shObj = side === "left" ? rig.shL : rig.shR;
  const shoulderLocalX = shObj ? shObj.position.x : side === "left" ? rig.restShLX : rig.restShRX;
  const shoulderLocalY = rig.restPelvisY + (shObj ? shObj.position.y : 0.84);

  _qYawInv.setFromAxisAngle(_yAxis, -actorYaw);
  _vRel
    .set(targetWorld[0] - actorPos[0], targetWorld[1] - actorPos[1], targetWorld[2] - actorPos[2])
    .applyQuaternion(_qYawInv);

  const dx = _vRel.x - shoulderLocalX;
  const dy = _vRel.y - shoulderLocalY;
  const dz = _vRel.z;

  const horizDist = Math.max(0.05, Math.hypot(dx, dz));
  // Angle in XZ relative to straight forward (+Z): +azimut > 0 aims LEFT (+X)
  const azimutDeg = THREE.MathUtils.radToDeg(Math.atan2(dx, dz));
  // Elevation angle from straight down (-Y) toward +Z forward (90 deg = horizontal, 135 deg = high forward)
  const elevFromDownDeg = THREE.MathUtils.radToDeg(Math.atan2(horizDist, -dy));

  const pitchUpLimit = opts.maxPitchUpDeg ?? 148;
  const shPitchDeg = -THREE.MathUtils.clamp(elevFromDownDeg, 20, pitchUpLimit);

  // Split horizontal azimuth cleanly across torso twist + shoulder yaw/abduction without arm-torso clipping
  const torsoYawDeg = THREE.MathUtils.clamp(azimutDeg * 0.35, -24, 24);
  const remainingYaw = THREE.MathUtils.clamp(azimutDeg - torsoYawDeg, -55, 55);
  const outwardSign = side === "left" ? 1 : -1;
  // Slightly abduct outward when reaching forward-outward; tuck carefully when crossing centerline
  const shRollDeg =
    THREE.MathUtils.clamp(remainingYaw * 0.45, -24, 24) + outwardSign * 4;
  const shYawDeg = THREE.MathUtils.clamp(remainingYaw * 0.55, -36, 36);

  const totalDist = Math.hypot(dx, dy, dz);
  const extFactor = opts.reachExtension ?? THREE.MathUtils.clamp((totalDist - 0.35) / 0.65, 0, 1);
  const baseBend = opts.elbowBendDeg ?? THREE.MathUtils.lerp(-42, -8, extFactor);

  // Head also glances toward the pointed / reached target cleanly
  const headYawDeg = THREE.MathUtils.clamp(azimutDeg - torsoYawDeg, -42, 42);
  const headPitchDeg = THREE.MathUtils.clamp((90 - elevFromDownDeg) * 0.45, -24, 22);

  return {
    shEulerDeg: [shPitchDeg, shYawDeg, shRollDeg],
    elEulerDeg: [baseBend, 0, 0],
    headYawDeg,
    headPitchDeg,
    torsoYawDeg,
  };
}

/** Convenience wrapper building a standard `TimelineClipSpec` cleanly from `BaseActionClipConfig`. */
export function buildActionClipSpec(
  cfg: BaseActionClipConfig,
  defaults: {
    duration: number;
    fadeIn: number;
    fadeOut: number;
    defaultSide?: ActionSide;
    defaultMask?: BoneMask;
    blendMode?: LayerBlendMode;
  },
  evaluatePose: (
    rig: R15Rig,
    localT: number,
    globalT: number,
    physicsSample: BakedActorSample | undefined,
    outPose: RigPose,
    meta: { intensity: number; speed: number; side: ActionSide; duration: number },
  ) => void,
): TimelineClipSpec {
  const { duration, fadeIn, fadeOut } = resolveActionEnvelope(
    cfg,
    defaults.duration,
    defaults.fadeIn,
    defaults.fadeOut,
  );
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 1.0, 0, 1.8);
  const speed = Math.max(0.1, cfg.speed ?? 1.0);
  const side = cfg.side ?? defaults.defaultSide ?? "both";
  const mask = resolveMaskForSide(cfg, side, defaults.defaultMask ?? MASK_UPPER_BODY);

  return {
    id: cfg.id,
    layer: cfg.layer ?? 2,
    priority: cfg.priority ?? 1,
    blendMode: cfg.blendMode ?? defaults.blendMode ?? "override",
    mask,
    start: cfg.start,
    duration,
    fadeIn,
    fadeOut,
    easing: cfg.easing ?? "smoothstep",
    evaluatePose: (rig, localT, globalT, sample, outPose) => {
      evaluatePose(rig, localT, globalT, sample, outPose, {
        intensity,
        speed,
        side,
        duration,
      });
    },
  };
}

export { MASK_ARMS_ONLY, MASK_HEAD_ONLY, MASK_LEFT_ARM, MASK_RIGHT_ARM, MASK_UPPER_BODY, setBoneEulerDeg };
