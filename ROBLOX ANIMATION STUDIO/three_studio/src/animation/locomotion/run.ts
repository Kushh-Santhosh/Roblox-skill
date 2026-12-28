import * as THREE from "three";
import { getR15LegMetrics } from "./footPlanting";
import type { R15Rig } from "../../characterAnim";
import { setBoneEulerDeg, setNeutralRigPose, type RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

/**
 * Evaluates athletic forward Sprint / Run locomotion:
 * - Strong forward torso drive, deep hip extension, high swing-leg knee fold (`up to 84 deg`),
 *   springy double-float vertical arc, and bent pumping elbows (`~78 deg`).
 */
export function evaluateRunPose(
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
  const rawStride = Math.asin(
    THREE.MathUtils.clamp((motion.strideLength * 0.25) / Math.max(0.45, m.totalLegLen), 0.15, 0.86),
  );
  const strideDeg = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(rawStride) * 1.12, 34, 54) * amp;

  const accelLean = THREE.MathUtils.clamp(motion.accel * 1.4, -4, 8);
  const floatBounce = (Math.abs(s) * 0.085 - 0.042) * amp;

  out.pelvisOffset[0] = -c * 0.022 * amp;
  out.pelvisOffset[1] = floatBounce;
  out.pelvisOffset[2] = 0;

  setBoneEulerDeg(out, "pelvis", (6 + accelLean * 0.3) * amp, s * 9 * amp, -c * 2.5 * amp);
  setBoneEulerDeg(out, "torso", (16 + accelLean) * amp, -s * 12 * amp, c * 2.5 * amp);
  setBoneEulerDeg(out, "head", (-12 - accelLean * 0.5) * amp, s * 4.5 * amp, 0);

  const kneeL = Math.max(4, c * 82 * amp + (s < -0.2 ? 12 * amp : 0));
  const kneeR = Math.max(4, -c * 82 * amp + (s > 0.2 ? 12 * amp : 0));

  setBoneEulerDeg(out, "hipL", -s * strideDeg, 0, 2.0);
  setBoneEulerDeg(out, "kneeL", kneeL, 0, 0);
  setBoneEulerDeg(out, "hipR", s * strideDeg, 0, -2.0);
  setBoneEulerDeg(out, "kneeR", kneeR, 0, 0);

  // Energetic pumped arms bent ~78 degrees
  const armAmp = 48 * amp;
  setBoneEulerDeg(out, "shL", s * armAmp - 12, 0, 8);
  setBoneEulerDeg(out, "elL", -78 + s * 16 * amp, 0, 0);
  setBoneEulerDeg(out, "shR", -s * armAmp - 12, 0, -8);
  setBoneEulerDeg(out, "elR", -78 - s * 16 * amp, 0, 0);

  return out;
}
