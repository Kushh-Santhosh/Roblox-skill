import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

export type R15LegMetrics = {
  hipLocalPosL: [number, number, number];
  hipLocalPosR: [number, number, number];
  thighLen: number;
  shinLen: number;
  totalLegLen: number;
  footDropBelowKnee: number;
};

const _legMetricsCache = new WeakMap<R15Rig, R15LegMetrics>();

/** Measures exact local leg segment lengths (`thigh` and `knee -> sole`) directly from `R15Rig`. */
export function getR15LegMetrics(rig: R15Rig): R15LegMetrics {
  const cached = _legMetricsCache.get(rig);
  if (cached) return cached;

  const hipPosL: [number, number, number] = rig.hipL
    ? [rig.hipL.position.x, rig.hipL.position.y, rig.hipL.position.z]
    : [0.24, -0.02, 0];
  const hipPosR: [number, number, number] = rig.hipR
    ? [rig.hipR.position.x, rig.hipR.position.y, rig.hipR.position.z]
    : [-0.24, -0.02, 0];

  const thighLen = rig.kneeL
    ? Math.max(0.25, Math.abs(rig.kneeL.position.y))
    : 0.43;

  // Determine exact vertical offset from pelvis down to floor at neutral pose (`restPelvisY`)
  const footDropBelowKnee = Math.max(0.28, rig.restPelvisY + hipPosL[1] - thighLen);
  const metrics: R15LegMetrics = {
    hipLocalPosL: hipPosL,
    hipLocalPosR: hipPosR,
    thighLen,
    shinLen: footDropBelowKnee,
    totalLegLen: thighLen + footDropBelowKnee,
    footDropBelowKnee,
  };
  _legMetricsCache.set(rig, metrics);
  return metrics;
}

// Reusable scratch math objects (zero allocations during render)
const _vPelvis = new THREE.Vector3();
const _qPelvis = new THREE.Quaternion();
const _qHip = new THREE.Quaternion();
const _qKnee = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();
const _vHip = new THREE.Vector3();
const _vKnee = new THREE.Vector3();
const _vSole = new THREE.Vector3();
const _vLocalTarget = new THREE.Vector3();
const _eTmp = new THREE.Euler(0, 0, 0, "XYZ");
const _axisY = new THREE.Vector3(0, 1, 0);

/**
 * Computes forward-kinematic world positions of Left & Right foot soles for `pose`
 * without mutating `rig` scene objects.
 */
export function computeFootPositionsWorld(
  rig: R15Rig,
  pose: RigPose,
  rootPos: readonly [number, number, number],
  rootYaw: number,
): {
  left: [number, number, number];
  right: [number, number, number];
  leftKneeWorld: [number, number, number];
  rightKneeWorld: [number, number, number];
} {
  const m = getR15LegMetrics(rig);
  _qRoot.setFromAxisAngle(_axisY, rootYaw);

  _vPelvis.set(
    pose.pelvisOffset[0],
    rig.restPelvisY + pose.pelvisOffset[1],
    pose.pelvisOffset[2],
  );
  _qPelvis.set(...pose.quats.pelvis);

  const solveOne = (
    hipPos: [number, number, number],
    hipKey: "hipL" | "hipR",
    kneeKey: "kneeL" | "kneeR",
  ): { sole: [number, number, number]; knee: [number, number, number] } => {
    _qHip.set(...pose.quats[hipKey]);
    _qKnee.set(...pose.quats[kneeKey]);

    // Hip in root space
    _vHip.set(hipPos[0], hipPos[1], hipPos[2]).applyQuaternion(_qPelvis).add(_vPelvis);

    // Knee offset from hip
    const qWorldHip = _qPelvis.clone().multiply(_qHip);
    _vKnee.set(0, -m.thighLen, 0).applyQuaternion(qWorldHip).add(_vHip);

    // Foot sole offset from knee
    const qWorldKnee = qWorldHip.clone().multiply(_qKnee);
    _vSole.set(0, -m.footDropBelowKnee, 0).applyQuaternion(qWorldKnee).add(_vKnee);

    // Transform root -> world
    _vKnee.applyQuaternion(_qRoot);
    _vSole.applyQuaternion(_qRoot);

    return {
      sole: [rootPos[0] + _vSole.x, rootPos[1] + _vSole.y, rootPos[2] + _vSole.z],
      knee: [rootPos[0] + _vKnee.x, rootPos[1] + _vKnee.y, rootPos[2] + _vKnee.z],
    };
  };

  const L = solveOne(m.hipLocalPosL, "hipL", "kneeL");
  const R = solveOne(m.hipLocalPosR, "hipR", "kneeR");
  return {
    left: L.sole,
    right: R.sole,
    leftKneeWorld: L.knee,
    rightKneeWorld: R.knee,
  };
}

/**
 * Analytic 2-bone R15 leg IK solver in pelvis-local space.
 * Places the foot sole cleanly at `targetWorld` while respecting physical knee flexion bounds (`0..126 deg`),
 * never hyperextending the knee backward.
 */
export function solveLeg2BoneIKToWorld(
  rig: R15Rig,
  pose: RigPose,
  side: "L" | "R",
  rootPos: readonly [number, number, number],
  rootYaw: number,
  targetWorld: readonly [number, number, number],
  blendWeight = 1.0,
) {
  const w = THREE.MathUtils.clamp(blendWeight, 0, 1);
  if (w <= 0.001) return;

  const m = getR15LegMetrics(rig);
  const hipPos = side === "L" ? m.hipLocalPosL : m.hipLocalPosR;
  const hipKey = side === "L" ? "hipL" : "hipR";
  const kneeKey = side === "L" ? "kneeL" : "kneeR";

  // Transform world target into pelvis local space
  _qRoot.setFromAxisAngle(_axisY, -rootYaw);
  _vLocalTarget
    .set(targetWorld[0] - rootPos[0], targetWorld[1] - rootPos[1], targetWorld[2] - rootPos[2])
    .applyQuaternion(_qRoot);

  _vPelvis.set(pose.pelvisOffset[0], rig.restPelvisY + pose.pelvisOffset[1], pose.pelvisOffset[2]);
  _qPelvis.set(...pose.quats.pelvis);

  // Target relative to hip pivot in pelvis-aligned space
  _vLocalTarget.sub(_vPelvis).applyQuaternion(_qPelvis.clone().invert());
  const dx = _vLocalTarget.x - hipPos[0];
  const dy = _vLocalTarget.y - hipPos[1];
  const dz = _vLocalTarget.z - hipPos[2];

  const L1 = m.thighLen;
  const L2 = m.footDropBelowKnee;
  const minReach = Math.max(0.14, Math.abs(L1 - L2) + 0.05);
  const maxReach = (L1 + L2) * 0.996;
  const distRaw = Math.hypot(dx, dy, dz);
  const dist = THREE.MathUtils.clamp(distRaw, minReach, maxReach);

  // Lateral abduction angle around +Z (`rotZ`): inward/outward tilt in YZ plane
  const yzLen = Math.max(0.05, Math.hypot(dy, dz));
  const rotZ = Math.atan2(dx, -dy);

  // Aim pitch in YZ plane from straight down `(0, -1, 0)`: negative rotX swings forward (+Z)
  const aimPitchX = -Math.atan2(dz, -dy);

  // Law of cosines for knee bend (`+rotX` bends shin backward!)
  const cosHipTri = THREE.MathUtils.clamp(
    (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
    -1,
    1,
  );
  const alphaHip = Math.acos(cosHipTri);

  const cosKneeTri = THREE.MathUtils.clamp(
    (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2),
    -1,
    1,
  );
  const kneeInternal = Math.acos(cosKneeTri);
  const kneeBendRad = THREE.MathUtils.clamp(Math.PI - kneeInternal, 0, THREE.MathUtils.degToRad(126));

  // Hip swings slightly MORE forward (`-alphaHip`) so knee always bends forward then shin drops back
  const hipPitchX = aimPitchX - alphaHip;

  _eTmp.set(hipPitchX, 0, rotZ, "XYZ");
  _qHip.setFromEuler(_eTmp);
  _eTmp.set(kneeBendRad, 0, 0, "XYZ");
  _qKnee.setFromEuler(_eTmp);

  if (w >= 0.999) {
    pose.quats[hipKey] = [_qHip.x, _qHip.y, _qHip.z, _qHip.w];
    pose.quats[kneeKey] = [_qKnee.x, _qKnee.y, _qKnee.z, _qKnee.w];
  } else {
    const curHip = new THREE.Quaternion(...pose.quats[hipKey]);
    const curKnee = new THREE.Quaternion(...pose.quats[kneeKey]);
    curHip.slerp(_qHip, w);
    curKnee.slerp(_qKnee, w);
    pose.quats[hipKey] = [curHip.x, curHip.y, curHip.z, curHip.w];
    pose.quats[kneeKey] = [curKnee.x, curKnee.y, curKnee.z, curKnee.w];
  }

  // Silence unused variable note if TS strict
  void yzLen;
}

export type FootPlantingOptions = {
  enabled?: boolean;
  /** Maximum pelvis vertical sink (meters, positive value) to bridge uneven stair treads without over-stretching. */
  maxPelvisDrop?: number;
  /** Maximum upward pelvis lift (meters) to keep lowest stance foot flush on elevated surfaces. */
  maxPelvisLift?: number;
  /** Extra minimum sole clearance above ground for swing foot (default `0.015m`). */
  minSwingClearance?: number;
};

export type FootPlantingResult = {
  leftSurfaceY: number;
  rightSurfaceY: number;
  leftFootYBefore: number;
  rightFootYBefore: number;
  leftFootYAfter: number;
  rightFootYAfter: number;
  pelvisAdjustmentY: number;
};

/**
 * Terrain- & stair-aware R15 foot planting solver:
 * 1. Measures true Left/Right foot sole world positions from the blended `RigPose`.
 * 2. Samples exact floor/stair elevation directly beneath each foot.
 * 3. Eliminates ground penetration (`footY < surfaceY`) during walks, turns, stairs, and landings,
 *    and anchors stance feet smoothly onto terrain without floating legs.
 */
export function applyFootPlantingAndGrounding(
  rig: R15Rig,
  pose: RigPose,
  motion: LocomotionMotionSample,
  opts: FootPlantingOptions = {},
): FootPlantingResult {
  const feetBefore = computeFootPositionsWorld(rig, pose, motion.pos, motion.yaw);
  const gL = motion.sampleGroundY(feetBefore.left[0], feetBefore.left[2], motion.pos[1]);
  const gR = motion.sampleGroundY(feetBefore.right[0], feetBefore.right[2], motion.pos[1]);

  if (opts.enabled === false || !motion.grounded) {
    return {
      leftSurfaceY: gL,
      rightSurfaceY: gR,
      leftFootYBefore: feetBefore.left[1],
      rightFootYBefore: feetBefore.right[1],
      leftFootYAfter: feetBefore.left[1],
      rightFootYAfter: feetBefore.right[1],
      pelvisAdjustmentY: 0,
    };
  }

  const maxDrop = opts.maxPelvisDrop ?? 0.24;
  const maxLift = opts.maxPelvisLift ?? 0.14;
  const clearance = opts.minSwingClearance ?? 0.012;

  // Estimate per-foot ground error relative to surface beneath each foot
  const errL = gL - feetBefore.left[1]; // >0 means penetrating below ground, <0 means hovering above ground
  const errR = gR - feetBefore.right[1];

  // Lower-surface anchor: if both feet hover slightly (e.g. idle/landing/stair descend),
  // lower pelvis cleanly until the lowest foot contacts ground; if a foot penetrates, lift pelvis slightly or solve IK up.
  const lowerErr = Math.max(errL, errR); // positive if at least one foot penetrates
  const minHoverErr = Math.max(-errL, -errR); // unused; check min positive hover instead:
  const bothHover = errL < -0.005 && errR < -0.005;

  let pelvisAdjY = 0;
  if (lowerErr > 0.002) {
    // At least one foot penetrates ground -> check if BOTH penetrate or one stepped onto higher stair tread
    const minErr = Math.min(errL, errR);
    if (minErr > 0) {
      // Both below ground: raise pelvis up smoothly to keep lowest foot above ground
      pelvisAdjY = THREE.MathUtils.clamp(minErr, 0, maxLift);
    } else if (Math.abs(gL - gR) < 0.06) {
      // Flat floor and one foot dipped slightly during walk/turn: lift pelvis just enough to clear floor
      pelvisAdjY = THREE.MathUtils.clamp(lowerErr, 0, 0.055);
    }
  } else if (bothHover && motion.weights.run < 0.45) {
    // Keep stance foot firmly planted on floor/stairs during grounded idle, walk, backward, sidestep, stairs & land
    // (only sprint `run` is allowed brief natural flight between steps).
    const neededDrop = Math.min(-errL, -errR);
    pelvisAdjY = -THREE.MathUtils.clamp(neededDrop, 0, maxDrop);
  }
  void minHoverErr;

  if (Math.abs(pelvisAdjY) > 1e-4) {
    pose.pelvisOffset[1] += pelvisAdjY;
  }

  // Re-evaluate foot sole heights after pelvis adjustment & solve 2-bone IK to guarantee zero ground penetration
  const feetMid = computeFootPositionsWorld(rig, pose, motion.pos, motion.yaw);
  const penL = gL - feetMid.left[1];
  const penR = gR - feetMid.right[1];

  // Floor/stair anti-penetration clamp + stance lock on stairs/landing
  const isStairOrLand = motion.weights.stairs > 0.25 || motion.weights.land > 0.25 || motion.weights.idle > 0.7;

  if (penL > 0.002) {
    solveLeg2BoneIKToWorld(
      rig,
      pose,
      "L",
      motion.pos,
      motion.yaw,
      [feetMid.left[0], gL + (motion.strideAmplitude > 0.2 ? clearance * 0.4 : 0), feetMid.left[2]],
      1.0,
    );
  } else if (isStairOrLand && feetMid.left[1] - gL > 0.02 && feetMid.left[1] - gL < 0.22 && errL > errR - 0.04) {
    // Keep stance foot firmly planted on step/ground instead of hovering slightly
    const plantW = THREE.MathUtils.clamp(motion.weights.idle + motion.weights.land, 0, 1);
    if (plantW > 0.2) {
      solveLeg2BoneIKToWorld(
        rig,
        pose,
        "L",
        motion.pos,
        motion.yaw,
        [feetMid.left[0], gL, feetMid.left[2]],
        plantW * 0.85,
      );
    }
  }

  if (penR > 0.002) {
    solveLeg2BoneIKToWorld(
      rig,
      pose,
      "R",
      motion.pos,
      motion.yaw,
      [feetMid.right[0], gR + (motion.strideAmplitude > 0.2 ? clearance * 0.4 : 0), feetMid.right[2]],
      1.0,
    );
  } else if (isStairOrLand && feetMid.right[1] - gR > 0.02 && feetMid.right[1] - gR < 0.22 && errR > errL - 0.04) {
    const plantW = THREE.MathUtils.clamp(motion.weights.idle + motion.weights.land, 0, 1);
    if (plantW > 0.2) {
      solveLeg2BoneIKToWorld(
        rig,
        pose,
        "R",
        motion.pos,
        motion.yaw,
        [feetMid.right[0], gR, feetMid.right[2]],
        plantW * 0.85,
      );
    }
  }

  const feetAfter = computeFootPositionsWorld(rig, pose, motion.pos, motion.yaw);
  return {
    leftSurfaceY: gL,
    rightSurfaceY: gR,
    leftFootYBefore: feetBefore.left[1],
    rightFootYBefore: feetBefore.right[1],
    leftFootYAfter: feetAfter.left[1],
    rightFootYAfter: feetAfter.right[1],
    pelvisAdjustmentY: pelvisAdjY,
  };
}
