import * as THREE from "three";
import { setBoneEulerDeg, setNeutralRigPose, type RigPose } from "../core/poseTypes";
import type { LocomotionMotionSample } from "./locomotionTrack";

/**
 * Evaluates an **additive** turning & corner-banking overlay derived from `motion.yawRate`:
 * - Head looks into the curve slightly ahead of the body (`head.y` lead).
 * - Torso banks into high-speed turns (`torso.z` lean proportional to `yawRate * speed`).
 * - Pelvis rotates smoothly in the turn direction so feet & hips never look stiffly glued to a rail.
 */
export function evaluateTurningAdditiveLayer(
  motion: LocomotionMotionSample,
  outDelta: RigPose,
  turnGain = 1.0,
): RigPose {
  setNeutralRigPose(outDelta);
  const w = motion.weights.turn * turnGain;
  if (w <= 0.002 || Math.abs(motion.yawRate) < 0.05) return outDelta;

  // yawRate > 0 = turning CCW (+Y, i.e., toward actor's +X left side).
  // Lean into left turn (+X) -> negative Z roll? Check RH rule: +Z axis forward, +rotZ tips +Y toward -X (right)!
  // So leaning LEFT (+X) requires negative Z roll (-rotZ)!
  const clampedRate = THREE.MathUtils.clamp(motion.yawRate, -4.5, 4.5);
  const spdFactor = THREE.MathUtils.clamp(motion.speed / 3.0, 0.25, 1.4);

  const torsoBankZ = -clampedRate * 3.4 * spdFactor * w;
  const torsoLeadY = clampedRate * 3.2 * w;
  const headLeadY = THREE.MathUtils.clamp(clampedRate * 6.5 * w, -26, 26);
  const pelvisTwistY = clampedRate * 2.2 * w;

  setBoneEulerDeg(outDelta, "pelvis", 0, pelvisTwistY, torsoBankZ * 0.35);
  setBoneEulerDeg(outDelta, "torso", 0, torsoLeadY, torsoBankZ);
  setBoneEulerDeg(outDelta, "head", 0, headLeadY, -torsoBankZ * 0.45);

  return outDelta;
}
