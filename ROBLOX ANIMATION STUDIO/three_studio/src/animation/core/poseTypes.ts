import * as THREE from "three";
import { applyBodyPose, type BodyState, type R15Rig } from "../../characterAnim";

export const R15_BONE_KEYS = [
  "pelvis",
  "torso",
  "head",
  "shL",
  "shR",
  "elL",
  "elR",
  "handL",
  "handR",
  "hipL",
  "hipR",
  "kneeL",
  "kneeR",
] as const;

export type R15BoneKey = (typeof R15_BONE_KEYS)[number];

export type QuatTuple = [number, number, number, number];
export type Vec3Tuple = [number, number, number];

export type RigPose = {
  /** Local pelvis translation delta relative to `(0, rig.restPelvisY, 0)` so rest transforms adapt across character scales. */
  pelvisOffset: Vec3Tuple;
  /** Local quaternion per controllable R15 joint (`[x, y, z, w]`). */
  quats: Record<R15BoneKey, QuatTuple>;
};

export type BoneMask = Partial<Record<R15BoneKey, number>>;

export const MASK_FULL_BODY: BoneMask = {
  pelvis: 1,
  torso: 1,
  head: 1,
  shL: 1,
  shR: 1,
  elL: 1,
  elR: 1,
  handL: 1,
  handR: 1,
  hipL: 1,
  hipR: 1,
  kneeL: 1,
  kneeR: 1,
};

/** Isolates torso, head & arms (`pelvis` and legs stay 0 so locomotion gait is untouched). */
export const MASK_UPPER_BODY: BoneMask = {
  torso: 0.72,
  head: 1,
  shL: 1,
  shR: 1,
  elL: 1,
  elR: 1,
  handL: 1,
  handR: 1,
};

export const MASK_ARMS_ONLY: BoneMask = {
  shL: 1,
  shR: 1,
  elL: 1,
  elR: 1,
  handL: 1,
  handR: 1,
};

export const MASK_RIGHT_ARM: BoneMask = {
  shR: 1,
  elR: 1,
  handR: 1,
};

export const MASK_LEFT_ARM: BoneMask = {
  shL: 1,
  elL: 1,
  handL: 1,
};

export const MASK_HEAD_ONLY: BoneMask = {
  head: 1,
};

export const MASK_LEGS_ONLY: BoneMask = {
  pelvis: 1,
  hipL: 1,
  hipR: 1,
  kneeL: 1,
  kneeR: 1,
};

export function createMask(overrides: BoneMask): BoneMask {
  return { ...overrides };
}

export function createNeutralRigPose(): RigPose {
  return {
    pelvisOffset: [0, 0, 0],
    quats: {
      pelvis: [0, 0, 0, 1],
      torso: [0, 0, 0, 1],
      head: [0, 0, 0, 1],
      shL: [0, 0, 0, 1],
      shR: [0, 0, 0, 1],
      elL: [0, 0, 0, 1],
      elR: [0, 0, 0, 1],
      handL: [0, 0, 0, 1],
      handR: [0, 0, 0, 1],
      hipL: [0, 0, 0, 1],
      hipR: [0, 0, 0, 1],
      kneeL: [0, 0, 0, 1],
      kneeR: [0, 0, 0, 1],
    },
  };
}

export function setNeutralRigPose(pose: RigPose): RigPose {
  pose.pelvisOffset[0] = 0;
  pose.pelvisOffset[1] = 0;
  pose.pelvisOffset[2] = 0;
  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const q = pose.quats[k];
    q[0] = 0;
    q[1] = 0;
    q[2] = 0;
    q[3] = 1;
  }
  return pose;
}

export function copyRigPose(dst: RigPose, src: RigPose): RigPose {
  dst.pelvisOffset[0] = src.pelvisOffset[0];
  dst.pelvisOffset[1] = src.pelvisOffset[1];
  dst.pelvisOffset[2] = src.pelvisOffset[2];
  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const s = src.quats[k];
    const d = dst.quats[k];
    d[0] = s[0];
    d[1] = s[1];
    d[2] = s[2];
    d[3] = s[3];
  }
  return dst;
}

const _scratchEuler = new THREE.Euler(0, 0, 0, "XYZ");
const _scratchQuat = new THREE.Quaternion();

/** Helper to set a bone's local quaternion in `RigPose` cleanly from degrees (`XYZ` order). */
export function setBoneEulerDeg(
  pose: RigPose,
  bone: R15BoneKey,
  rxDeg: number,
  ryDeg = 0,
  rzDeg = 0,
) {
  const D2R = Math.PI / 180;
  _scratchEuler.set(rxDeg * D2R, ryDeg * D2R, rzDeg * D2R, "XYZ");
  _scratchQuat.setFromEuler(_scratchEuler);
  const q = pose.quats[bone];
  q[0] = _scratchQuat.x;
  q[1] = _scratchQuat.y;
  q[2] = _scratchQuat.z;
  q[3] = _scratchQuat.w;
}

export function getRigBoneObject(rig: R15Rig, key: R15BoneKey): THREE.Object3D | undefined {
  switch (key) {
    case "pelvis":
      return rig.pelvis;
    case "torso":
      return rig.torsoJ;
    case "head":
      return rig.headJ;
    case "shL":
      return rig.shL;
    case "shR":
      return rig.shR;
    case "elL":
      return rig.elL;
    case "elR":
      return rig.elR;
    case "handL":
      return rig.handL;
    case "handR":
      return rig.handR;
    case "hipL":
      return rig.hipL;
    case "hipR":
      return rig.hipR;
    case "kneeL":
      return rig.kneeL;
    case "kneeR":
      return rig.kneeR;
  }
}

/** Captures the live transforms currently on `rig` into `outPose` without allocating. */
export function captureCurrentRigPose(rig: R15Rig, outPose: RigPose): RigPose {
  outPose.pelvisOffset[0] = rig.pelvis.position.x;
  outPose.pelvisOffset[1] = rig.pelvis.position.y - rig.restPelvisY;
  outPose.pelvisOffset[2] = rig.pelvis.position.z;

  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const obj = getRigBoneObject(rig, k);
    const q = outPose.quats[k];
    if (obj) {
      q[0] = obj.quaternion.x;
      q[1] = obj.quaternion.y;
      q[2] = obj.quaternion.z;
      q[3] = obj.quaternion.w;
    } else {
      q[0] = 0;
      q[1] = 0;
      q[2] = 0;
      q[3] = 1;
    }
  }
  return outPose;
}

/**
 * Evaluates existing `applyBodyPose()` untouched and snapshots its output into `outPose`
 * so legacy animations serve cleanly as the Layer 0 foundation for quaternion blending.
 */
export function captureApplyBodyPose(
  rig: R15Rig,
  state: BodyState,
  t: number,
  phaseOffset = 0,
  isSpeaking = false,
  frozenVariant = 0,
  outPose: RigPose = createNeutralRigPose(),
): RigPose {
  applyBodyPose(rig, state, t, phaseOffset, isSpeaking, frozenVariant);
  return captureCurrentRigPose(rig, outPose);
}

/** Writes `pose` onto `rig`, preserving `rig.restPelvisY` and shoulder rest offsets. */
export function applyRigPoseToR15(rig: R15Rig, pose: RigPose) {
  rig.pelvis.position.set(
    pose.pelvisOffset[0],
    rig.restPelvisY + pose.pelvisOffset[1],
    pose.pelvisOffset[2],
  );
  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const obj = getRigBoneObject(rig, k);
    if (!obj) continue;
    const q = pose.quats[k];
    obj.quaternion.set(q[0], q[1], q[2], q[3]);
  }
}
