import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import { setBoneEulerDeg, setNeutralRigPose, type RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

export type IdleEvalOptions = {
  phaseOffset?: number;
  breathSpeed?: number;
  weightShiftAmp?: number;
};

/**
 * Evaluates natural living Idle posture (`breathing, weight shift, head micro-glance`)
 * plus turn-in-place alternating pivot steps whenever rotating sharply while stationary.
 */
export function evaluateIdlePose(
  _rig: R15Rig,
  t: number,
  motion: LocomotionMotionSample,
  out: RigPose,
  opts: IdleEvalOptions = {},
): RigPose {
  setNeutralRigPose(out);
  const ph = opts.phaseOffset ?? 0;
  const tm = t + ph;
  const breath = Math.sin(tm * (opts.breathSpeed ?? 2.15));
  const sway = Math.sin(tm * 0.85) * (opts.weightShiftAmp ?? 1.0);

  // Subtle weight shift laterally + chest rise without floating feet
  const pivotStep = motion.weights.turn * Math.max(0, 1 - motion.strideAmplitude);
  const turnSin = Math.sin(motion.turnPhase);
  const turnCos = Math.cos(motion.turnPhase);

  const lLift = pivotStep * Math.max(0, turnSin);
  const rLift = pivotStep * Math.max(0, -turnSin);

  out.pelvisOffset[0] = sway * 0.018;
  out.pelvisOffset[1] = breath * 0.008 + pivotStep * Math.abs(turnSin) * 0.022;
  out.pelvisOffset[2] = 0;

  setBoneEulerDeg(out, "pelvis", 0, sway * 1.8, -sway * 1.5);
  setBoneEulerDeg(
    out,
    "torso",
    1.2 + breath * 1.3,
    sway * 2.2 + pivotStep * turnCos * 5,
    sway * 1.1,
  );
  setBoneEulerDeg(
    out,
    "head",
    breath * 1.6 + Math.sin(tm * 1.15) * 1.8,
    Math.sin(tm * 0.65) * 5.5 + THREE.MathUtils.clamp(motion.yawRate * 10, -20, 20),
    sway * 1.2,
  );

  // Relaxed stance legs (with mild opposite knee softness on weight shift + pivot steps when turning)
  const idleKneeSoft = 3.5;
  setBoneEulerDeg(out, "hipL", -lLift * 24 - 1.5, 0, sway * 1.6 + 1.2);
  setBoneEulerDeg(out, "kneeL", idleKneeSoft + lLift * 36, 0, 0);
  setBoneEulerDeg(out, "hipR", -rLift * 24 + 1.5, 0, sway * 1.6 - 1.2);
  setBoneEulerDeg(out, "kneeR", idleKneeSoft + rLift * 36, 0, 0);

  // Natural relaxed arms (counter-sway subtly when pivoting in place)
  setBoneEulerDeg(out, "shL", -8 + breath * 1.8 + pivotStep * turnSin * 12, 0, 6.5);
  setBoneEulerDeg(out, "elL", -16 - breath * 2.0, 0, 0);
  setBoneEulerDeg(out, "shR", -8 + breath * 1.8 - pivotStep * turnSin * 12, 0, -6.5);
  setBoneEulerDeg(out, "elR", -16 - breath * 2.0, 0, 0);

  return out;
}
