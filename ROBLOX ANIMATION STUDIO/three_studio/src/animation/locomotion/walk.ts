import * as THREE from "three";
import { getR15LegMetrics } from "./footPlanting";
import type { R15Rig } from "../../characterAnim";
import { setBoneEulerDeg, setNeutralRigPose, type RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

/**
 * Computes geometry-calibrated hip swing angle so foot backward travel speed during
 * ground contact matches body velocity (`minimal foot sliding across all walk speeds`).
 */
function computeCalibratedStrideDeg(
  rig: R15Rig,
  strideLength: number,
  ampScale: number,
  minDeg = 12,
  maxDeg = 38,
): number {
  const m = getR15LegMetrics(rig);
  const halfStep = (strideLength * 0.25) / Math.max(0.45, m.totalLegLen);
  const rad = Math.asin(THREE.MathUtils.clamp(halfStep, 0.08, 0.72));
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(rad) * 1.04, minDeg, maxDeg) * ampScale;
}

/**
 * Smooth phase-locked single-leg stance/swing evaluator:
 * - For phase offset `legPhase` (0 = R, PI = L):
 *   - `[0 .. PI]` is Swing phase (foot lifted smoothly via `knee` flexion and swung rear -> front).
 *   - `[PI .. 2*PI]` is Stance phase (straight leg sweeps front -> rear at constant velocity matching ground speed).
 */
function evalWalkLeg(
  legPhase: number,
  strideRad: number,
  amp: number,
): { hipDeg: number; kneeDeg: number; swingSin: number } {
  const TWO_PI = Math.PI * 2;
  const p = ((legPhase % TWO_PI) + TWO_PI) % TWO_PI;

  if (p < Math.PI) {
    // SWING PHASE [0..PI]: smooth ease from rear (+strideRad) to front (-strideRad) with high knee lift
    const u = p / Math.PI;
    const smoothU = u * u * (3 - 2 * u);
    const hipRad = THREE.MathUtils.lerp(strideRad, -strideRad, smoothU);
    const bell = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.62);
    // Lift thigh & fold knee briskly so swing foot stays cleanly above stance floor until heel strike (u=1)
    const hipLiftRad = -0.26 * bell;
    const kneeDeg = Math.max(2, 72 * bell * amp);
    return {
      hipDeg: THREE.MathUtils.radToDeg(hipRad + hipLiftRad) * amp,
      kneeDeg,
      swingSin: Math.sin(u * Math.PI),
    };
  }

  // STANCE PHASE [PI..2*PI]: linear angle sweep (-strideRad -> +strideRad) keeps foot speed locked to ground
  const u = (p - Math.PI) / Math.PI;
  const hipRad = THREE.MathUtils.lerp(-strideRad, strideRad, u);
  return {
    hipDeg: THREE.MathUtils.radToDeg(hipRad) * amp,
    kneeDeg: 2 * amp,
    swingSin: -Math.sin(u * Math.PI),
  };
}

/**
 * Evaluates natural Forward Walk with smooth Acceleration Start & Deceleration Braking mechanics:
 * - Phase locked to cumulative distance traveled (`motion.gaitPhase`).
 * - Separated stance-vs-swing curves match planted foot ground velocity while keeping the swing foot clear.
 */
export function evaluateWalkPose(
  rig: R15Rig,
  _t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
): RigPose {
  setNeutralRigPose(out);
  const ph = motion.gaitPhase;
  const sRaw = Math.sin(ph);
  const cRaw = Math.cos(ph);
  const amp = THREE.MathUtils.clamp(motion.strideAmplitude, 0, 1);

  const m = getR15LegMetrics(rig);
  const strideDeg = computeCalibratedStrideDeg(rig, motion.strideLength, amp, 10, 34);
  const strideRad = THREE.MathUtils.degToRad(strideDeg);
  const accelPitch = THREE.MathUtils.clamp(motion.accel * 1.85, -5.5, 8.0);

  // At ph=0: Left begins swing [0..PI], Right begins stance [PI..2*PI]
  const legL = evalWalkLeg(ph, strideRad, amp);
  const legR = evalWalkLeg(ph + Math.PI, strideRad, amp);

  // Pelvis height follows exact cosine drop of whichever leg is in stance so foot stays at floor level
  const stanceHipRad = legL.swingSin <= 0
    ? THREE.MathUtils.degToRad(legL.hipDeg)
    : THREE.MathUtils.degToRad(legR.hipDeg);
  const strideDip = m.totalLegLen * (1 - Math.cos(stanceHipRad));
  const latShift = -cRaw * 0.022 * amp;

  out.pelvisOffset[0] = latShift;
  out.pelvisOffset[1] = -strideDip * 0.96;
  out.pelvisOffset[2] = 0;

  setBoneEulerDeg(out, "pelvis", accelPitch * 0.25, -sRaw * 5.0 * amp, -cRaw * 2.0 * amp);
  setBoneEulerDeg(out, "torso", (5.5 + accelPitch) * amp, sRaw * 7.0 * amp, cRaw * 1.8 * amp);
  setBoneEulerDeg(out, "head", (-2.5 - accelPitch * 0.35) * amp, -sRaw * 3.0 * amp, 0);

  setBoneEulerDeg(out, "hipL", legL.hipDeg, 0, 1.5);
  setBoneEulerDeg(out, "kneeL", legL.kneeDeg, 0, 0);
  setBoneEulerDeg(out, "hipR", legR.hipDeg, 0, -1.5);
  setBoneEulerDeg(out, "kneeR", legR.kneeDeg, 0, 0);

  // Counter-swinging arms synchronized strictly opposite their ipsilateral leg
  const armAmp = 24 * amp;
  setBoneEulerDeg(out, "shL", -cRaw * armAmp - 4, 0, 5.5);
  setBoneEulerDeg(out, "elL", -18 - Math.max(0, cRaw) * 14 * amp, 0, 0);
  setBoneEulerDeg(out, "shR", cRaw * armAmp - 4, 0, -5.5);
  setBoneEulerDeg(out, "elR", -18 - Math.max(0, -cRaw) * 14 * amp, 0, 0);

  return out;
}

/**
 * Evaluates Backward Walking:
 * - Cautious shorter reach steps extending rear toe back first, upright/slightly braced torso,
 *   subtle head glance check over shoulder without unnatural leg twisting.
 */
export function evaluateBackwardWalkPose(
  rig: R15Rig,
  _t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
): RigPose {
  setNeutralRigPose(out);
  const ph = motion.gaitPhase;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const amp = THREE.MathUtils.clamp(motion.strideAmplitude, 0, 1);

  const m = getR15LegMetrics(rig);
  const strideDeg = computeCalibratedStrideDeg(rig, motion.strideLength * 0.85, amp, 10, 28);
  const strideDip = m.totalLegLen * (1 - Math.cos(THREE.MathUtils.degToRad(strideDeg * Math.abs(s))));

  out.pelvisOffset[0] = c * 0.022 * amp;
  out.pelvisOffset[1] = -strideDip * 0.92 - 0.006 * amp;
  out.pelvisOffset[2] = 0;

  setBoneEulerDeg(out, "pelvis", -2.5 * amp, -s * 4.5 * amp, c * 1.8 * amp);
  setBoneEulerDeg(out, "torso", -4.5 * amp, s * 6.5 * amp, -c * 1.5 * amp);
  setBoneEulerDeg(out, "head", 3.5 * amp, -12 * amp, 0);

  // Reach leg backwards gently with knee cushion
  const kneeL = Math.max(4, c * 38 * amp + 8 * amp);
  const kneeR = Math.max(4, -c * 38 * amp + 8 * amp);

  setBoneEulerDeg(out, "hipL", -s * strideDeg, 0, 2.0);
  setBoneEulerDeg(out, "kneeL", kneeL, 0, 0);
  setBoneEulerDeg(out, "hipR", s * strideDeg, 0, -2.0);
  setBoneEulerDeg(out, "kneeR", kneeR, 0, 0);

  const armAmp = 18 * amp;
  setBoneEulerDeg(out, "shL", s * armAmp - 10, 0, 8.0);
  setBoneEulerDeg(out, "elL", -26, 0, 0);
  setBoneEulerDeg(out, "shR", -s * armAmp - 10, 0, -8.0);
  setBoneEulerDeg(out, "elR", -26, 0, 0);

  return out;
}

/**
 * Evaluates Lateral Side-Stepping (`left` / `right` strafe):
 * - Lead hip abducts cleanly outward with swing knee lift while trailing leg gathers without clipping!
 */
export function evaluateSideStepPose(
  _rig: R15Rig,
  _t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
): RigPose {
  setNeutralRigPose(out);
  const dir = motion.strafeDir >= 0 ? 1 : -1; // +1 stepping right, -1 stepping left
  const ph = motion.gaitPhase;
  // Half-rectified step pulse: lead foot opens then trailing foot closes
  const stepWave = Math.sin(ph);
  const liftWave = Math.max(0, Math.cos(ph));
  const liftAlt = Math.max(0, -Math.cos(ph));
  const amp = THREE.MathUtils.clamp(motion.strideAmplitude, 0, 1);

  const bob = Math.abs(stepWave) * 0.03 * amp;
  out.pelvisOffset[0] = 0;
  out.pelvisOffset[1] = bob - 0.028 * amp;
  out.pelvisOffset[2] = 0;

  setBoneEulerDeg(out, "pelvis", 2 * amp, 0, dir * 3.5 * stepWave * amp);
  setBoneEulerDeg(out, "torso", 4 * amp, -dir * 4 * amp, -dir * 5.0 * amp);
  setBoneEulerDeg(out, "head", -2 * amp, dir * 8 * amp, dir * 3.0 * amp);

  const spread = 12 * amp + stepWave * 11 * amp;
  if (dir < 0) {
    // Stepping Left (+X in R15 root-relative where L hip is +X, +rotZ abducts Left leg outward? Wait:
    // +Z axis points forward! Rotation +rotZ around +Z rotates -Y (down) toward +X (Left)!
    // So +rotZ opens hipL OUTWARD (left), -rotZ opens hipR OUTWARD (right)!
    setBoneEulerDeg(out, "hipL", -liftWave * 18 * amp, 0, Math.max(2, spread));
    setBoneEulerDeg(out, "kneeL", liftWave * 36 * amp + 8 * amp, 0, 0);
    setBoneEulerDeg(out, "hipR", -liftAlt * 14 * amp, 0, -Math.max(1, spread * 0.55));
    setBoneEulerDeg(out, "kneeR", liftAlt * 28 * amp + 8 * amp, 0, 0);
  } else {
    // Stepping Right (-X)
    setBoneEulerDeg(out, "hipR", -liftWave * 18 * amp, 0, -Math.max(2, spread));
    setBoneEulerDeg(out, "kneeR", liftWave * 36 * amp + 8 * amp, 0, 0);
    setBoneEulerDeg(out, "hipL", -liftAlt * 14 * amp, 0, Math.max(1, spread * 0.55));
    setBoneEulerDeg(out, "kneeL", liftAlt * 28 * amp + 8 * amp, 0, 0);
  }

  // Athletic balance arms held slightly wide
  setBoneEulerDeg(out, "shL", -14 * amp, 0, 14 * amp + liftWave * 8 * amp);
  setBoneEulerDeg(out, "elL", -34 * amp, 0, 0);
  setBoneEulerDeg(out, "shR", -14 * amp, 0, -14 * amp - liftAlt * 8 * amp);
  setBoneEulerDeg(out, "elR", -34 * amp, 0, 0);

  return out;
}
