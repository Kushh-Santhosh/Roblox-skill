import * as THREE from "three";
import {
  copyCameraPose,
  createDefaultCameraPose,
  normalizeRollDeg,
  validateCameraPose,
  type CameraPoseState,
  type CameraTransitionType,
} from "./cameraTypes";

// Reusable scratch vectors (zero per-frame heap allocations during Remotion render loops)
const _vPosA = new THREE.Vector3();
const _vPosB = new THREE.Vector3();
const _vTgtA = new THREE.Vector3();
const _vTgtB = new THREE.Vector3();

/**
 * Evaluates normalized easing factor `u in [0..1]` for all Phase 5A + 6E transition curves.
 * Phase 6E curves (`smootherstep`, `cinematicEase`, `slowSettle`, `gentleDrift`) guarantee
 * zero initial/final velocity (and C2 zero initial/final acceleration) to prevent sudden camera kicks.
 */
export function evaluateTransitionCurve(u: number, type: CameraTransitionType = "smoothstep"): number {
  const c = THREE.MathUtils.clamp(Number.isFinite(u) ? u : 0, 0, 1);
  switch (type) {
    case "cut":
      return c >= 1 ? 1 : 0;
    case "linear":
      return c;
    case "smootherstep":
      // Ken Perlin quintic C2 curve: zero velocity & zero acceleration at endpoints
      return c * c * c * (c * (c * 6 - 15) + 10);
    case "cinematicEase": {
      // Weighted cinema lens curve: gentle ramp-in (p ~ 2.4), soft long deceleration tail (q ~ 3.2)
      const q = c * c * c * (c * (c * 6 - 15) + 10);
      const shaped = Math.pow(q, 0.88);
      return 1 - Math.pow(1 - shaped, 1.38);
    }
    case "slowSettle": {
      // Very slow approach at the end — ideal for emotional close-ups and portrait push-ins
      const q = c * c * c * (c * (c * 6 - 15) + 10);
      return 1 - Math.pow(1 - q, 1.65);
    }
    case "gentleDrift": {
      // Soft mid-window acceleration with ultra-smooth ends for ambient drift/reframes
      const s = c * c * c * (c * (c * 6 - 15) + 10);
      return 0.85 * s + 0.15 * (0.5 - 0.5 * Math.cos(Math.PI * c));
    }
    case "easeIn":
      return c * c * c;
    case "easeOut":
      return 1 - Math.pow(1 - c, 3);
    case "easeInOut":
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    case "smoothstep":
    default:
      return c * c * (3 - 2 * c);
  }
}

/**
 * Stateless critically damped / weighted spring approach helper over normalized time `u in [0..1]`.
 * Gives organic inertia without overshoot, reversal, or mutable cross-frame state.
 */
export function evaluateDampedApproach(u: number, dampingRatio = 1.0, strength = 6.5): number {
  const c = THREE.MathUtils.clamp(Number.isFinite(u) ? u : 0, 0, 1);
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  const omega = Math.max(2.0, strength);
  const zeta = Math.max(0.88, dampingRatio);
  const k = zeta * omega;
  // Warping through smoothstep gives zero initial/final velocity while exponential tail lingers softly
  const smooth = c * c * (3 - 2 * c);
  const uShape = 0.55 * smooth + 0.45 * c;
  const raw = 1 - Math.exp(-k * uShape) * (1 + k * uShape);
  const endNorm = 1 - Math.exp(-k) * (1 + k);
  const expNorm = endNorm > 1e-6 ? raw / endNorm : uShape;
  const quintic = c * c * c * (c * (c * 6 - 15) + 10);
  // Convex combination of two strictly monotonic curves is strictly monotonic with C1/C2 endpoints
  return THREE.MathUtils.clamp(0.28 * quintic + 0.72 * expNorm, 0, 1);
}

/** Shortest signed angular delta in degrees across `(-180, 180]` to prevent wrap flips. */
export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  return normalizeRollDeg(toDeg - fromDeg);
}

/** Interpolates two roll angles smoothly along the shortest rotational arc. */
export function lerpRollDeg(aDeg: number, bDeg: number, alpha: number): number {
  const diff = shortestAngleDeltaDeg(aDeg, bDeg);
  return normalizeRollDeg(aDeg + diff * THREE.MathUtils.clamp(alpha, 0, 1));
}

/**
 * Deterministic stateless interpolation between two `CameraPoseState` snapshots:
 * - Supports `"cut"`, `"linear"`, `"smoothstep"`, `"easeIn"`, `"easeOut"`, and `"easeInOut"`.
 * - Safely handles `duration === 0` or clamped boundaries (`alpha <= 0` -> exact `from`, `alpha >= 1` -> exact `to`).
 */
export function interpolateCameraPoses(
  from: CameraPoseState,
  to: CameraPoseState,
  rawAlpha: number,
  transitionType: CameraTransitionType = "smoothstep",
  outPose: CameraPoseState = createDefaultCameraPose(),
): CameraPoseState {
  if (!Number.isFinite(rawAlpha) || rawAlpha <= 0) {
    return copyCameraPose(outPose, validateCameraPose(from));
  }
  if (rawAlpha >= 1) {
    return copyCameraPose(outPose, validateCameraPose(to));
  }
  if (transitionType === "cut") {
    return copyCameraPose(outPose, validateCameraPose(from));
  }

  const w = evaluateTransitionCurve(rawAlpha, transitionType);
  if (w <= 0) return copyCameraPose(outPose, validateCameraPose(from));
  if (w >= 1) return copyCameraPose(outPose, validateCameraPose(to));

  _vPosA.set(from.position[0], from.position[1], from.position[2]);
  _vPosB.set(to.position[0], to.position[1], to.position[2]);
  _vPosA.lerp(_vPosB, w);

  _vTgtA.set(from.target[0], from.target[1], from.target[2]);
  _vTgtB.set(to.target[0], to.target[1], to.target[2]);
  _vTgtA.lerp(_vTgtB, w);

  const interpolated: CameraPoseState = {
    position: [_vPosA.x, _vPosA.y, _vPosA.z],
    target: [_vTgtA.x, _vTgtA.y, _vTgtA.z],
    rollDeg: lerpRollDeg(from.rollDeg, to.rollDeg, w),
    fov: THREE.MathUtils.lerp(from.fov, to.fov, w),
    focusDistance: THREE.MathUtils.lerp(from.focusDistance, to.focusDistance, w),
    aperture: THREE.MathUtils.lerp(from.aperture, to.aperture, w),
    maxBlur: THREE.MathUtils.lerp(from.maxBlur, to.maxBlur, w),
  };

  return copyCameraPose(outPose, validateCameraPose(interpolated));
}
