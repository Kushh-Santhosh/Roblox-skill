import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import { setBoneEulerDeg, setNeutralRigPose, type RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

/**
 * Evaluates natural Jumping takeoff/apex, Airborne Falling stabilization, and Landing absorption.
 */
export function evaluateJumpFallLandPose(
  _rig: R15Rig,
  _t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
): RigPose {
  setNeutralRigPose(out);

  if (motion.weights.jump > 0.05) {
    // Launch anticipation (first 80ms) -> upward extension -> mid-air split tuck
    const e = motion.stateElapsed;
    if (e < 0.08 && motion.vy > 1.5) {
      const u = 1 - e / 0.08;
      out.pelvisOffset[1] = -0.14 * u;
      setBoneEulerDeg(out, "torso", 16 * u, 0, 0);
      setBoneEulerDeg(out, "hipL", -28 * u, 0, 3);
      setBoneEulerDeg(out, "kneeL", 52 * u, 0, 0);
      setBoneEulerDeg(out, "hipR", -28 * u, 0, -3);
      setBoneEulerDeg(out, "kneeR", 52 * u, 0, 0);
      setBoneEulerDeg(out, "shL", 16 * u, 0, 10);
      setBoneEulerDeg(out, "shR", 16 * u, 0, -10);
      return out;
    }

    // Airborne ascent pose (leads one leg slightly higher for dynamic jump silhouette)
    const riseBlend = THREE.MathUtils.clamp(motion.vy / 4.2, 0, 1);
    const crouchSplit = 1 - riseBlend * 0.45;
    out.pelvisOffset[1] = 0.04 * riseBlend;
    setBoneEulerDeg(out, "torso", 8 - riseBlend * 6, 0, 0);
    setBoneEulerDeg(out, "head", -6 * riseBlend, 0, 0);
    setBoneEulerDeg(out, "hipL", -26 * crouchSplit - 8, 0, 4);
    setBoneEulerDeg(out, "kneeL", 42 * crouchSplit + 12, 0, 0);
    setBoneEulerDeg(out, "hipR", 8 - 10 * crouchSplit, 0, -4);
    setBoneEulerDeg(out, "kneeR", 22 * crouchSplit, 0, 0);

    setBoneEulerDeg(out, "shL", -56 * riseBlend - 24, 0, 26);
    setBoneEulerDeg(out, "elL", -28, 0, 0);
    setBoneEulerDeg(out, "shR", -56 * riseBlend - 24, 0, -26);
    setBoneEulerDeg(out, "elR", -28, 0, 0);
    return out;
  }

  if (motion.weights.fall > 0.05) {
    // Airborne descent: brace knees toward landing while raising arms for balance
    const airPanic = THREE.MathUtils.clamp(motion.fallDuration * 1.4, 0.2, 1.0);
    const armFlail = Math.sin(motion.t * 11) * 8 * airPanic;
    out.pelvisOffset[1] = 0.02;
    setBoneEulerDeg(out, "torso", 10 * airPanic, 0, 0);
    setBoneEulerDeg(out, "head", 8 * airPanic, 0, 0);
    setBoneEulerDeg(out, "hipL", -24, 0, 5);
    setBoneEulerDeg(out, "kneeL", 44, 0, 0);
    setBoneEulerDeg(out, "hipR", -16, 0, -5);
    setBoneEulerDeg(out, "kneeR", 34, 0, 0);

    setBoneEulerDeg(out, "shL", -52 - armFlail, 0, 38 + armFlail * 0.5);
    setBoneEulerDeg(out, "elL", -32, 0, 0);
    setBoneEulerDeg(out, "shR", -52 + armFlail, 0, -38 - armFlail * 0.5);
    setBoneEulerDeg(out, "elR", -32, 0, 0);
    return out;
  }

  // Ground Landing absorption & smooth upright rebound
  const sev = THREE.MathUtils.clamp(motion.lastImpactSeverity, 0.35, 1.0);
  const env = Math.sin(THREE.MathUtils.clamp(motion.stateElapsed / 0.26, 0, 1) * Math.PI);
  const crouch = env * sev;

  out.pelvisOffset[1] = -0.18 * crouch;
  setBoneEulerDeg(out, "torso", 22 * crouch, 0, 0);
  setBoneEulerDeg(out, "head", -10 * crouch, 0, 0);
  setBoneEulerDeg(out, "hipL", -34 * crouch, 0, 4);
  setBoneEulerDeg(out, "kneeL", 64 * crouch, 0, 0);
  setBoneEulerDeg(out, "hipR", -34 * crouch, 0, -4);
  setBoneEulerDeg(out, "kneeR", 64 * crouch, 0, 0);
  setBoneEulerDeg(out, "shL", -28 * crouch, 0, 18 * crouch);
  setBoneEulerDeg(out, "elL", -42 * crouch, 0, 0);
  setBoneEulerDeg(out, "shR", -28 * crouch, 0, -18 * crouch);
  setBoneEulerDeg(out, "elR", -42 * crouch, 0, 0);
  return out;
}

/**
 * Evaluates Stair Climbing & Stair Descending locomotion:
 * - Ascending (`stairDir > 0`): pronounced high swing-knee lift (`~70 deg`), forward chest drive,
 *   coupled with `footPlanting` so each foot lands squarely on its individual stair tread!
 * - Descending (`stairDir < 0`): deeper trailing knee flex to step down smoothly onto lower step.
 */
export function evaluateStairClimbPose(
  _rig: R15Rig,
  _t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
): RigPose {
  setNeutralRigPose(out);
  const ph = motion.gaitPhase * 1.15;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const amp = THREE.MathUtils.clamp(motion.strideAmplitude, 0.2, 1.0);
  const ascending = motion.stairDir >= 0;

  if (ascending) {
    // High knee lift on forward swing (`c > 0` for L when s lifts -> wait: swing forward is when hip goes negative = s > 0, peak mid-swing at s ~ 0.6 / c ~ 0.5)
    const swingL = Math.max(0, c);
    const swingR = Math.max(0, -c);

    out.pelvisOffset[0] = -c * 0.024 * amp;
    out.pelvisOffset[1] = (Math.abs(s) * 0.045 - 0.025) * amp;
    out.pelvisOffset[2] = 0;

    setBoneEulerDeg(out, "pelvis", 4 * amp, s * 6 * amp, -c * 3 * amp);
    setBoneEulerDeg(out, "torso", 14 * amp, -s * 8 * amp, c * 2 * amp);
    setBoneEulerDeg(out, "head", -9 * amp, 0, 0);

    setBoneEulerDeg(out, "hipL", (-s * 28 - swingL * 32) * amp, 0, 2);
    setBoneEulerDeg(out, "kneeL", (swingL * 74 + 10) * amp, 0, 0);
    setBoneEulerDeg(out, "hipR", (s * 28 - swingR * 32) * amp, 0, -2);
    setBoneEulerDeg(out, "kneeR", (swingR * 74 + 10) * amp, 0, 0);

    setBoneEulerDeg(out, "shL", s * 28 * amp - 8, 0, 7);
    setBoneEulerDeg(out, "elL", -44 * amp, 0, 0);
    setBoneEulerDeg(out, "shR", -s * 28 * amp - 8, 0, -7);
    setBoneEulerDeg(out, "elR", -44 * amp, 0, 0);
  } else {
    // Descending stairs: controlled lower-center knee cushion + reaching step down
    const stepL = Math.max(0, c);
    const stepR = Math.max(0, -c);

    out.pelvisOffset[0] = c * 0.02 * amp;
    out.pelvisOffset[1] = -0.055 * amp + Math.abs(s) * 0.025 * amp;
    out.pelvisOffset[2] = 0;

    setBoneEulerDeg(out, "pelvis", -2 * amp, s * 4 * amp, 0);
    setBoneEulerDeg(out, "torso", 5 * amp, -s * 5 * amp, 0);
    setBoneEulerDeg(out, "head", 14 * amp, 0, 0); // gaze slightly downward at steps!

    setBoneEulerDeg(out, "hipL", -s * 20 * amp - 8, 0, 2.5);
    setBoneEulerDeg(out, "kneeL", (22 + stepL * 36) * amp, 0, 0);
    setBoneEulerDeg(out, "hipR", s * 20 * amp - 8, 0, -2.5);
    setBoneEulerDeg(out, "kneeR", (22 + stepR * 36) * amp, 0, 0);

    setBoneEulerDeg(out, "shL", s * 16 * amp - 6, 0, 12);
    setBoneEulerDeg(out, "elL", -28 * amp, 0, 0);
    setBoneEulerDeg(out, "shR", -s * 16 * amp - 6, 0, -12);
    setBoneEulerDeg(out, "elR", -28 * amp, 0, 0);
  }

  return out;
}
