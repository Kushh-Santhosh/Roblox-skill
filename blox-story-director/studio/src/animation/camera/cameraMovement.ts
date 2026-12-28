import * as THREE from "three";
import { sampleImpactShake } from "../../realismEngine";
import {
  CameraPoseState,
  CameraShotClip,
  CameraShotContext,
  CameraTargetRef,
  DEFAULT_CAMERA_POSE,
  Vec3Tuple,
  cloneCameraPose,
  copyCameraPose,
  resolveCameraTarget,
  validateCameraPose,
} from "./cameraTypes";
import {
  CameraMovementLayer,
  CraneOptions,
  DollyOptions,
  HandheldOptions,
  LateralOptions,
  MovementEvalWindow,
  MovementTimingOptions,
  OrbitOptions,
  PanTiltOptions,
  ShakeOptions,
  ShakePreset,
  TrackingOptions,
  evaluateMovementWindow,
} from "./cameraMovementTypes";

// Pre-allocated scratch math helpers (zero per-frame allocations)
const _vPos = new THREE.Vector3();
const _vTgt = new THREE.Vector3();
const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vWorldUp = new THREE.Vector3(0, 1, 0);
const _vTmp = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _qRot = new THREE.Quaternion();

function computeBasisFromPose(pose: CameraPoseState): void {
  _vPos.set(pose.position[0], pose.position[1], pose.position[2]);
  _vTgt.set(pose.target[0], pose.target[1], pose.target[2]);
  _vFwd.subVectors(_vTgt, _vPos);
  if (_vFwd.lengthSq() < 1e-8) {
    _vFwd.set(0, 0, -1);
  } else {
    _vFwd.normalize();
  }
  if (Math.abs(_vFwd.y) > 0.995) {
    _vRight.set(1, 0, 0);
  } else {
    _vRight.crossVectors(_vFwd, _vWorldUp).normalize();
  }
  _vUp.crossVectors(_vRight, _vFwd).normalize();
}

function makeLayer(
  defaultId: string,
  opts: MovementTimingOptions,
  applyFn: CameraMovementLayer["apply"],
): CameraMovementLayer {
  return {
    id: opts.id ?? defaultId,
    start: Number.isFinite(opts.start) ? (opts.start as number) : undefined,
    duration: Number.isFinite(opts.duration) && (opts.duration as number) > 0 ? (opts.duration as number) : undefined,
    fadeIn: Math.max(0, opts.fadeIn ?? 0),
    fadeOut: Math.max(0, opts.fadeOut ?? 0),
    easing: opts.easing ?? "smoothstep",
    intensity: Math.max(0, opts.intensity ?? 1),
    blendMode: opts.blendMode ?? "additive",
    priority: opts.priority ?? 0,
    useGlobalTime: opts.useGlobalTime !== false,
    apply: applyFn,
  };
}

// ============================================================================
// A. DOLLY MOVEMENTS
// ============================================================================

/** Applies dolly push-in or pull-out directly to `pose` in place using `win`. */
export function applyDollyToPose(
  pose: CameraPoseState,
  globalTime: number,
  win: MovementEvalWindow,
  opts: DollyOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;

  const dirSign = opts.direction === "out" ? -1 : 1;
  const distTravel = opts.distance * dirSign * win.easedProgress * win.envelopeWeight;
  const minDist = Math.max(0.15, opts.minTargetDistance ?? 0.55);

  const refTarget = opts.target
    ? resolveCameraTarget(opts.target, globalTime, pose.target)
    : pose.target;

  _vPos.set(pose.position[0], pose.position[1], pose.position[2]);
  _vTgt.set(refTarget[0], refTarget[1], refTarget[2]);
  _vFwd.subVectors(_vTgt, _vPos);
  const currentDist = _vFwd.length();
  if (currentDist < 1e-5) {
    _vFwd.set(0, 0, -1);
  } else {
    _vFwd.divideScalar(currentDist);
  }

  // Clamp approach so camera never crosses past the minimum safe subject radius
  const clampedStep = dirSign > 0
    ? Math.min(distTravel, Math.max(0, currentDist - minDist))
    : distTravel;

  _vPos.addScaledVector(_vFwd, clampedStep);

  if (Number.isFinite(opts.arcLateralMeters) && (opts.arcLateralMeters as number) !== 0) {
    if (Math.abs(_vFwd.y) > 0.995) {
      _vRight.set(1, 0, 0);
    } else {
      _vRight.crossVectors(_vFwd, _vWorldUp).normalize();
    }
    const arcShape = Math.sin(Math.PI * THREE.MathUtils.clamp(win.easedProgress, 0, 1)) * win.envelopeWeight;
    _vPos.addScaledVector(_vRight, (opts.arcLateralMeters as number) * arcShape);
  }

  pose.position[0] = _vPos.x;
  pose.position[1] = _vPos.y;
  pose.position[2] = _vPos.z;

  if (Number.isFinite(opts.verticalTargetShift) && (opts.verticalTargetShift as number) !== 0) {
    pose.target[1] += (opts.verticalTargetShift as number) * win.easedProgress * win.envelopeWeight;
  }

  if (opts.maintainFocus !== false) {
    pose.focusDistance = Math.max(
      0.15,
      Math.hypot(
        pose.target[0] - pose.position[0],
        pose.target[1] - pose.position[1],
        pose.target[2] - pose.position[2],
      ),
    );
  }

  if (Number.isFinite(opts.fovDeltaDeg) && (opts.fovDeltaDeg as number) !== 0) {
    pose.fov += (opts.fovDeltaDeg as number) * win.easedProgress * win.envelopeWeight;
  }

  return validateCameraPose(pose, pose);
}

/** Smooth lateral truck/track movement with optional subject counter-aim framing compensation. */
export function applyLateralToPose(
  pose: CameraPoseState,
  globalTime: number,
  win: MovementEvalWindow,
  opts: LateralOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;
  computeBasisFromPose(pose);
  const dirSign = opts.direction === "left" ? -1 : 1;
  const shift = opts.distance * dirSign * win.easedProgress * win.envelopeWeight;
  _vPos.addScaledVector(_vRight, shift);
  pose.position[0] = _vPos.x;
  pose.position[1] = _vPos.y;
  pose.position[2] = _vPos.z;

  const aimFollow = THREE.MathUtils.clamp(opts.aimFollowRatio ?? 0.78, 0, 1);
  if (opts.target) {
    const resolved = resolveCameraTarget(opts.target, globalTime, pose.target);
    pose.target[0] = THREE.MathUtils.lerp(pose.target[0], resolved[0], aimFollow);
    pose.target[1] = THREE.MathUtils.lerp(pose.target[1], resolved[1], aimFollow);
    pose.target[2] = THREE.MathUtils.lerp(pose.target[2], resolved[2], aimFollow);
  } else {
    // Shift aim target only partially (`1 - aimFollow`) so subject gently parallax-locks near center
    const tgtShift = shift * (1 - aimFollow);
    pose.target[0] += _vRight.x * tgtShift;
    pose.target[1] += _vRight.y * tgtShift;
    pose.target[2] += _vRight.z * tgtShift;
  }
  pose.focusDistance = Math.max(
    0.15,
    Math.hypot(
      pose.target[0] - pose.position[0],
      pose.target[1] - pose.position[1],
      pose.target[2] - pose.position[2],
    ),
  );
  return validateCameraPose(pose, pose);
}

/** Composable gentle lateral slide with weighted deceleration settle. */
export function gentleLateral(
  distance: number,
  opts: Omit<LateralOptions, "distance"> = {},
): CameraMovementLayer {
  return makeLayer(`gentle_lateral_${opts.direction ?? "right"}`, {
    easing: "gentleDrift",
    motionProfile: "subtle",
    ...opts,
  }, (ctx, pose, win) => {
    applyLateralToPose(pose, ctx.globalTime, win, { ...opts, distance });
  });
}

/** Phase 6E slow emotional push-in with gradual acceleration & long lens settle. */
export function slowPushIn(
  distance = 0.42,
  opts: Omit<DollyOptions, "distance" | "direction"> = {},
): CameraMovementLayer {
  return dollyMovement({
    easing: "slowSettle",
    motionProfile: "emotional",
    fovDeltaDeg: -1.8,
    ...opts,
    distance,
    direction: "in",
  });
}

/** Phase 6E slow cinematic pull-out revealing environmental context smoothly. */
export function slowPullOut(
  distance = 0.55,
  opts: Omit<DollyOptions, "distance" | "direction"> = {},
): CameraMovementLayer {
  return dollyMovement({
    easing: "cinematicEase",
    motionProfile: "weighted",
    fovDeltaDeg: 1.5,
    ...opts,
    distance,
    direction: "out",
  });
}

/** Phase 6E faster but momentum-controlled push-in (e.g. dramatic confrontation) without abrupt snapping. */
export function controlledPushIn(
  distance = 0.72,
  opts: Omit<DollyOptions, "distance" | "direction"> = {},
): CameraMovementLayer {
  return dollyMovement({
    easing: "cinematicEase",
    motionProfile: "action",
    leadInRatio: 0.14,
    settleRatio: 0.34,
    dampingRatio: 1.12,
    fovDeltaDeg: -2.4,
    ...opts,
    distance,
    direction: "in",
  });
}

/** Composable Dolly movement layer (supports dolly in, dolly out, toward/away from target). */
export function dollyMovement(opts: DollyOptions): CameraMovementLayer {
  return makeLayer(`dolly_${opts.direction ?? "in"}`, opts, (ctx, pose, win) => {
    applyDollyToPose(pose, ctx.globalTime, win, opts);
  });
}

export function dollyIn(distance: number, opts: Omit<DollyOptions, "distance" | "direction"> = {}): CameraMovementLayer {
  return dollyMovement({ ...opts, distance, direction: "in" });
}

export function dollyOut(distance: number, opts: Omit<DollyOptions, "distance" | "direction"> = {}): CameraMovementLayer {
  return dollyMovement({ ...opts, distance, direction: "out" });
}

export const pushIn = dollyIn;
export const pullOut = dollyOut;

export function dollyTowardTarget(
  target: CameraTargetRef,
  distance: number,
  opts: Omit<DollyOptions, "target" | "distance" | "direction"> = {},
): CameraMovementLayer {
  return dollyMovement({ ...opts, target, distance, direction: "in" });
}

export function dollyAwayFromTarget(
  target: CameraTargetRef,
  distance: number,
  opts: Omit<DollyOptions, "target" | "distance" | "direction"> = {},
): CameraMovementLayer {
  return dollyMovement({ ...opts, target, distance, direction: "out" });
}

// ============================================================================
// B. PAN AND TILT MOVEMENTS
// ============================================================================

/** Applies deterministic horizontal pan, vertical tilt, target height shift, or target transition to `pose`. */
export function applyPanTiltToPose(
  pose: CameraPoseState,
  globalTime: number,
  win: MovementEvalWindow,
  opts: PanTiltOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;

  const progress = win.easedProgress * win.envelopeWeight;

  // Optional smooth blend toward another world/dynamic target
  if (opts.toTarget) {
    const dest = resolveCameraTarget(opts.toTarget, globalTime, pose.target);
    pose.target[0] = THREE.MathUtils.lerp(pose.target[0], dest[0], progress);
    pose.target[1] = THREE.MathUtils.lerp(pose.target[1], dest[1], progress);
    pose.target[2] = THREE.MathUtils.lerp(pose.target[2], dest[2], progress);
  }

  // Smooth rotational pan (world up) & tilt (camera local right)
  const panDeg = (opts.panDeg ?? 0) * progress;
  const tiltDeg = (opts.tiltDeg ?? 0) * progress;
  if (Math.abs(panDeg) > 1e-6 || Math.abs(tiltDeg) > 1e-6) {
    computeBasisFromPose(pose);
    const lookLen = Math.max(
      0.1,
      Math.hypot(
        pose.target[0] - pose.position[0],
        pose.target[1] - pose.position[1],
        pose.target[2] - pose.position[2],
      ),
    );
    _vTmp.copy(_vFwd);

    if (Math.abs(panDeg) > 1e-6) {
      // Negative rotation around world +Y pans camera aim to the viewer's right
      _qRot.setFromAxisAngle(_vWorldUp, THREE.MathUtils.degToRad(-panDeg));
      _vTmp.applyQuaternion(_qRot);
    }
    if (Math.abs(tiltDeg) > 1e-6) {
      _vRight.crossVectors(_vTmp, _vWorldUp);
      if (_vRight.lengthSq() < 1e-8) _vRight.set(1, 0, 0);
      else _vRight.normalize();
      _qRot.setFromAxisAngle(_vRight, THREE.MathUtils.degToRad(tiltDeg));
      _vTmp.applyQuaternion(_qRot);
    }

    _vTmp.normalize().multiplyScalar(lookLen);
    pose.target[0] = pose.position[0] + _vTmp.x;
    pose.target[1] = pose.position[1] + _vTmp.y;
    pose.target[2] = pose.position[2] + _vTmp.z;
  }

  if (Number.isFinite(opts.targetHeightDelta) && (opts.targetHeightDelta as number) !== 0) {
    pose.target[1] += (opts.targetHeightDelta as number) * progress;
  }
  if (Number.isFinite(opts.rollDeltaDeg) && (opts.rollDeltaDeg as number) !== 0) {
    pose.rollDeg += (opts.rollDeltaDeg as number) * progress;
  }

  return validateCameraPose(pose, pose);
}

export function panAndTilt(opts: PanTiltOptions): CameraMovementLayer {
  return makeLayer("pan_tilt", opts, (ctx, pose, win) => {
    applyPanTiltToPose(pose, ctx.globalTime, win, opts);
  });
}

export function panMovement(panDeg: number, opts: Omit<PanTiltOptions, "panDeg"> = {}): CameraMovementLayer {
  return panAndTilt({ ...opts, panDeg });
}

export function tiltMovement(tiltDeg: number, opts: Omit<PanTiltOptions, "tiltDeg"> = {}): CameraMovementLayer {
  return panAndTilt({ ...opts, tiltDeg });
}

export function panBetweenTargets(
  toTarget: CameraTargetRef,
  opts: Omit<PanTiltOptions, "toTarget"> = {},
): CameraMovementLayer {
  return panAndTilt({ ...opts, toTarget });
}

export function tiltBetweenHeights(
  targetHeightDelta: number,
  opts: Omit<PanTiltOptions, "targetHeightDelta"> = {},
): CameraMovementLayer {
  return panAndTilt({ ...opts, targetHeightDelta });
}

// ============================================================================
// C. DETERMINISTIC CHARACTER TRACKING
// ============================================================================

const LAG_OFFSETS = [0.0, 0.25, 0.5, 0.75, 1.0];
const LAG_WEIGHTS = [0.36, 0.26, 0.18, 0.12, 0.08];

/**
 * Evaluates a target with deterministic causal lag (5-tap exponentially decaying window
 * over `[t - lagSeconds, t]` — zero accumulated frame state, 100% order-independent).
 */
function sampleTargetWithCausalLag(
  targetRef: CameraTargetRef,
  t: number,
  lagSeconds: number,
  fallback: Vec3Tuple,
): Vec3Tuple {
  if (!(lagSeconds > 1e-4)) {
    return resolveCameraTarget(targetRef, t, fallback);
  }
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (let i = 0; i < LAG_OFFSETS.length; i++) {
    const tau = t - lagSeconds * LAG_OFFSETS[i];
    const p = resolveCameraTarget(targetRef, tau, fallback);
    const w = LAG_WEIGHTS[i];
    sx += p[0] * w;
    sy += p[1] * w;
    sz += p[2] * w;
  }
  return [sx, sy, sz];
}

function sampleYawWithCausalLag(
  getYaw: ((t: number) => number) | undefined,
  t: number,
  lagSeconds: number,
): number {
  if (!getYaw) return 0;
  if (!(lagSeconds > 1e-4)) return getYaw(t);
  // Circular vector mean so ±PI angles blend smoothly without seam jumps
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < LAG_OFFSETS.length; i++) {
    const y = getYaw(t - lagSeconds * LAG_OFFSETS[i]);
    const w = LAG_WEIGHTS[i];
    cx += Math.sin(y) * w;
    cz += Math.cos(y) * w;
  }
  return Math.atan2(cx, cz);
}

/** Evaluates tracking camera pose around a moving target at `globalTime`. */
export function evaluateTrackingPose(
  ctx: CameraShotContext,
  opts: TrackingOptions,
  outPose: CameraPoseState,
): CameraPoseState {
  const lag = Math.max(0, opts.lagSeconds ?? 0);
  const camCenter = sampleTargetWithCausalLag(opts.target, ctx.globalTime, lag, DEFAULT_CAMERA_POSE.target);
  const lookCenter = resolveCameraTarget(opts.target, ctx.globalTime, DEFAULT_CAMERA_POSE.target);

  const yaw = sampleYawWithCausalLag(opts.getTargetYaw, ctx.globalTime, lag);
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const dist = Math.max(0.5, opts.distance ?? 3.4);
  const height = opts.heightOffset ?? 1.65;
  const lookH = opts.lookHeightOffset ?? 1.38;
  const lat = opts.lateralOffset ?? 0;

  let dx = 0;
  let dy = height;
  let dz = 0;

  const side = opts.side ?? "front";
  if (side === "front") {
    dx = fwdX * dist + rightX * lat;
    dz = fwdZ * dist + rightZ * lat;
  } else if (side === "behind") {
    dx = -fwdX * dist + rightX * lat;
    dz = -fwdZ * dist + rightZ * lat;
  } else if (side === "side_left") {
    dx = -rightX * dist + fwdX * lat;
    dz = -rightZ * dist + fwdZ * lat;
  } else if (side === "side_right") {
    dx = rightX * dist + fwdX * lat;
    dz = rightZ * dist + fwdZ * lat;
  } else if (opts.customOffset) {
    dx = opts.customOffset[0];
    dy = opts.customOffset[1];
    dz = opts.customOffset[2];
  }

  outPose.position[0] = camCenter[0] + dx;
  outPose.position[1] = camCenter[1] + dy;
  outPose.position[2] = camCenter[2] + dz;

  // Aim slightly blended between live subject & lagged subject so fast turns stay readable
  const lookLagBlend = lag > 0 ? 0.35 : 0;
  const tx = THREE.MathUtils.lerp(lookCenter[0], camCenter[0], lookLagBlend);
  const ty = THREE.MathUtils.lerp(lookCenter[1], camCenter[1], lookLagBlend) + lookH;
  const tz = THREE.MathUtils.lerp(lookCenter[2], camCenter[2], lookLagBlend);

  outPose.target[0] = tx;
  outPose.target[1] = ty;
  outPose.target[2] = tz;
  outPose.rollDeg = 0;
  outPose.fov = opts.fov ?? (ctx.aspect.isPortrait ? 48 : 42);
  outPose.focusDistance = Math.max(
    0.2,
    Math.hypot(
      outPose.position[0] - tx,
      outPose.position[1] - ty,
      outPose.position[2] - tz,
    ),
  );
  if (Number.isFinite(opts.aperture)) outPose.aperture = opts.aperture as number;
  if (Number.isFinite(opts.maxBlur)) outPose.maxBlur = opts.maxBlur as number;

  return validateCameraPose(outPose, outPose);
}

/**
 * Tracking movement layer (`blendMode` defaults to `"override"` since tracking establishes
 * camera position around the character; still cleanly composable with additive crane/handheld/shake!).
 */
export function trackingMovement(opts: TrackingOptions): CameraMovementLayer {
  const mode = opts.blendMode ?? "override";
  return makeLayer(`track_${opts.side ?? "front"}`, { ...opts, blendMode: mode }, (ctx, pose, win) => {
    if (!win.active || win.envelopeWeight <= 0) return;
    const tracked = cloneCameraPose(pose);
    evaluateTrackingPose(ctx, opts, tracked);
    const w = THREE.MathUtils.clamp(win.envelopeWeight, 0, 1);
    if (w >= 1 - 1e-6) {
      copyCameraPose(pose, tracked);
    } else {
      for (let i = 0; i < 3; i++) {
        pose.position[i] = THREE.MathUtils.lerp(pose.position[i], tracked.position[i], w);
        pose.target[i] = THREE.MathUtils.lerp(pose.target[i], tracked.target[i], w);
      }
      pose.fov = THREE.MathUtils.lerp(pose.fov, tracked.fov, w);
      pose.focusDistance = THREE.MathUtils.lerp(pose.focusDistance, tracked.focusDistance, w);
    }
  });
}

export function trackFront(
  target: CameraTargetRef,
  opts: Omit<TrackingOptions, "target" | "side"> = {},
): CameraMovementLayer {
  return trackingMovement({ ...opts, target, side: "front" });
}

export function trackBehind(
  target: CameraTargetRef,
  opts: Omit<TrackingOptions, "target" | "side"> = {},
): CameraMovementLayer {
  return trackingMovement({ ...opts, target, side: "behind" });
}

export function trackSide(
  target: CameraTargetRef,
  which: "side_left" | "side_right" = "side_right",
  opts: Omit<TrackingOptions, "target" | "side"> = {},
): CameraMovementLayer {
  return trackingMovement({ ...opts, target, side: which });
}

// ============================================================================
// D. ORBIT MOVEMENTS
// ============================================================================

export function evaluateOrbitPose(
  ctx: CameraShotContext,
  win: MovementEvalWindow,
  opts: OrbitOptions,
  outPose: CameraPoseState,
): CameraPoseState {
  const center = resolveCameraTarget(opts.target, ctx.globalTime, DEFAULT_CAMERA_POSE.target);
  const startR = Math.max(0.4, opts.radius ?? 3.6);
  const endR = Math.max(0.4, opts.endRadius ?? startR);
  const startH = opts.heightOffset ?? 0.45;
  const endH = opts.endHeightOffset ?? startH;
  const lookH = opts.lookHeightOffset ?? 0;

  const progress = opts.smoothEnds === false ? win.rawProgress : win.easedProgress;
  const sweepSigned = (opts.direction === "cw" ? -1 : 1) * (opts.sweepDeg ?? 180);
  const angleRad = THREE.MathUtils.degToRad((opts.startAngleDeg ?? 0) + sweepSigned * progress);
  const radius = THREE.MathUtils.lerp(startR, endR, progress);
  const camHeight = THREE.MathUtils.lerp(startH, endH, progress);

  const lookY = center[1] + lookH;
  outPose.target[0] = center[0];
  outPose.target[1] = lookY;
  outPose.target[2] = center[2];

  outPose.position[0] = center[0] + Math.sin(angleRad) * radius;
  outPose.position[1] = center[1] + camHeight;
  outPose.position[2] = center[2] + Math.cos(angleRad) * radius;
  outPose.rollDeg = 0;
  outPose.fov = opts.fov ?? (ctx.aspect.isPortrait ? 48 : 42);
  outPose.focusDistance = Math.max(
    0.2,
    Math.hypot(
      outPose.position[0] - outPose.target[0],
      outPose.position[1] - outPose.target[1],
      outPose.position[2] - outPose.target[2],
    ),
  );

  return validateCameraPose(outPose, outPose);
}

export function orbitMovement(opts: OrbitOptions): CameraMovementLayer {
  const mode = opts.blendMode ?? "override";
  return makeLayer(`orbit_${opts.direction ?? "ccw"}`, { ...opts, blendMode: mode }, (ctx, pose, win) => {
    if (!win.active || win.envelopeWeight <= 0) return;
    const orbited = cloneCameraPose(pose);
    evaluateOrbitPose(ctx, win, opts, orbited);
    const w = THREE.MathUtils.clamp(win.envelopeWeight, 0, 1);
    if (w >= 1 - 1e-6) {
      copyCameraPose(pose, orbited);
    } else {
      for (let i = 0; i < 3; i++) {
        pose.position[i] = THREE.MathUtils.lerp(pose.position[i], orbited.position[i], w);
        pose.target[i] = THREE.MathUtils.lerp(pose.target[i], orbited.target[i], w);
      }
      pose.fov = THREE.MathUtils.lerp(pose.fov, orbited.fov, w);
      pose.focusDistance = THREE.MathUtils.lerp(pose.focusDistance, orbited.focusDistance, w);
    }
  });
}

export function partialOrbit(
  target: CameraTargetRef,
  sweepDeg: number,
  opts: Omit<OrbitOptions, "target" | "sweepDeg"> = {},
): CameraMovementLayer {
  return orbitMovement({ ...opts, target, sweepDeg });
}

export function fullOrbit(
  target: CameraTargetRef,
  opts: Omit<OrbitOptions, "target" | "sweepDeg"> = {},
): CameraMovementLayer {
  return orbitMovement({ ...opts, target, sweepDeg: 360 });
}

// ============================================================================
// E. CRANE MOVEMENTS
// ============================================================================

export function applyCraneToPose(
  pose: CameraPoseState,
  win: MovementEvalWindow,
  opts: CraneOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;

  const progress = win.easedProgress * win.envelopeWeight;
  computeBasisFromPose(pose);

  const dy = opts.verticalDelta * progress;
  const dx = (opts.horizontalDelta ?? 0) * progress;
  const dz = (opts.forwardDelta ?? 0) * progress;

  _vTmp.copy(_vPos);
  _vTmp.y += dy;
  if (Math.abs(dx) > 1e-6) _vTmp.addScaledVector(_vRight, dx);
  if (Math.abs(dz) > 1e-6) _vTmp.addScaledVector(_vFwd, dz);

  pose.position[0] = _vTmp.x;
  pose.position[1] = _vTmp.y;
  pose.position[2] = _vTmp.z;

  const followRatio = opts.targetFollowRatio ?? 0.35;
  pose.target[1] += dy * followRatio + (opts.targetHeightDelta ?? 0) * progress;
  if (Math.abs(dx) > 1e-6) {
    _vTmp2.set(pose.target[0], pose.target[1], pose.target[2]).addScaledVector(_vRight, dx * 0.35);
    pose.target[0] = _vTmp2.x;
    pose.target[2] = _vTmp2.z;
  }

  pose.focusDistance = Math.max(
    0.2,
    Math.hypot(
      pose.target[0] - pose.position[0],
      pose.target[1] - pose.position[1],
      pose.target[2] - pose.position[2],
    ),
  );

  return validateCameraPose(pose, pose);
}

export function craneMovement(opts: CraneOptions): CameraMovementLayer {
  return makeLayer("crane", opts, (_ctx, pose, win) => {
    applyCraneToPose(pose, win, opts);
  });
}

export function craneUp(verticalDelta: number, opts: Omit<CraneOptions, "verticalDelta"> = {}): CameraMovementLayer {
  return craneMovement({ ...opts, verticalDelta: Math.abs(verticalDelta) });
}

export function craneDown(verticalDelta: number, opts: Omit<CraneOptions, "verticalDelta"> = {}): CameraMovementLayer {
  return craneMovement({ ...opts, verticalDelta: -Math.abs(verticalDelta) });
}

export function craneDiagonal(
  verticalDelta: number,
  horizontalDelta: number,
  forwardDelta = 0,
  opts: Omit<CraneOptions, "verticalDelta" | "horizontalDelta" | "forwardDelta"> = {},
): CameraMovementLayer {
  return craneMovement({ ...opts, verticalDelta, horizontalDelta, forwardDelta });
}

// ============================================================================
// F. SUBTLE CINEMATIC HANDHELD MOTION (100% deterministic over absolute time)
// ============================================================================

export function sampleHandheldOffsets(
  globalTime: number,
  opts: HandheldOptions,
  envelopeWeight: number,
): {
  posLocal: Vec3Tuple;
  panDeg: number;
  tiltDeg: number;
  rollDeg: number;
} {
  if (envelopeWeight <= 0) {
    return { posLocal: [0, 0, 0], panDeg: 0, tiltDeg: 0, rollDeg: 0 };
  }
  const freq = Math.max(0.1, opts.frequency ?? 1.0);
  const seed = opts.seed ?? 1;
  const pAmp = Math.max(0, opts.positionIntensity ?? 0.022) * envelopeWeight;
  const rAmp = Math.max(0, opts.rotationIntensityDeg ?? 0.55) * envelopeWeight;
  const rollShare = THREE.MathUtils.clamp(opts.rollShare ?? 0.55, 0, 1);

  const ph1 = seed * 1.731;
  const ph2 = seed * 3.197;
  const ph3 = seed * 5.413;
  const w = globalTime * freq * Math.PI * 2;

  // Bounded sum-of-sines in [-1..1] across prime ratios (never explodes or flickers)
  const nx = 0.65 * Math.sin(w * 0.43 + ph1) + 0.35 * Math.cos(w * 1.07 + ph2);
  const ny = 0.62 * Math.sin(w * 0.59 + ph2) + 0.38 * Math.sin(w * 1.31 + ph3);
  const nz = 0.70 * Math.cos(w * 0.37 + ph3) + 0.30 * Math.sin(w * 0.89 + ph1);

  const rx = 0.64 * Math.sin(w * 0.53 + ph3 + 0.7) + 0.36 * Math.cos(w * 1.19 + ph1);
  const ry = 0.60 * Math.cos(w * 0.47 + ph1 + 1.4) + 0.40 * Math.sin(w * 1.11 + ph2);
  const rz = 0.68 * Math.sin(w * 0.39 + ph2 + 2.1) + 0.32 * Math.cos(w * 0.97 + ph3);

  return {
    posLocal: [nx * pAmp, ny * pAmp * 0.85, nz * pAmp * 0.6],
    panDeg: rx * rAmp * (1 - rollShare * 0.5),
    tiltDeg: ry * rAmp * (1 - rollShare * 0.5),
    rollDeg: rz * rAmp * rollShare,
  };
}

export function applyHandheldToPose(
  pose: CameraPoseState,
  globalTime: number,
  win: MovementEvalWindow,
  opts: HandheldOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;

  const delta = sampleHandheldOffsets(globalTime, opts, win.envelopeWeight);
  computeBasisFromPose(pose);

  // Offset both camera position and target subtly in local axes + micro-aim + micro-roll
  _vTmp.set(0, 0, 0)
    .addScaledVector(_vRight, delta.posLocal[0])
    .addScaledVector(_vUp, delta.posLocal[1])
    .addScaledVector(_vFwd, delta.posLocal[2]);

  pose.position[0] += _vTmp.x;
  pose.position[1] += _vTmp.y;
  pose.position[2] += _vTmp.z;
  pose.target[0] += _vTmp.x * 0.35;
  pose.target[1] += _vTmp.y * 0.35;
  pose.target[2] += _vTmp.z * 0.35;

  applyPanTiltToPose(
    pose,
    globalTime,
    { ...win, easedProgress: 1, envelopeWeight: 1 },
    {
      panDeg: delta.panDeg,
      tiltDeg: delta.tiltDeg,
      rollDeltaDeg: delta.rollDeg,
    },
  );

  return validateCameraPose(pose, pose);
}

export function handheldMovement(opts: HandheldOptions = {}): CameraMovementLayer {
  return makeLayer(
    "handheld",
    {
      fadeIn: 0.25,
      fadeOut: 0.25,
      ...opts,
    },
    (ctx, pose, win) => {
      applyHandheldToPose(pose, ctx.globalTime, win, opts);
    },
  );
}

// ============================================================================
// G. CAMERA SHAKE INTEGRATION (Reuses realismEngine.sampleImpactShake)
// ============================================================================

const SHAKE_PRESET_DEFAULTS: Record<
  ShakePreset,
  { amplitude: number; duration: number; rollDeg: number }
> = {
  impact: { amplitude: 0.06, duration: 0.42, rollDeg: 1.6 },
  landing: { amplitude: 0.045, duration: 0.36, rollDeg: 1.1 },
  punch: { amplitude: 0.075, duration: 0.30, rollDeg: 2.2 },
  explosion: { amplitude: 0.135, duration: 0.78, rollDeg: 3.8 },
};

export function applyShakeToPose(
  pose: CameraPoseState,
  globalTime: number,
  win: MovementEvalWindow,
  opts: ShakeOptions,
): CameraPoseState {
  if (!win.active || win.envelopeWeight <= 0) return pose;

  const preset = SHAKE_PRESET_DEFAULTS[opts.preset ?? "impact"];
  const dur = Number.isFinite(opts.duration) && (opts.duration as number) > 0
    ? (opts.duration as number)
    : preset.duration;
  const amp = Math.max(0, (opts.amplitude ?? preset.amplitude) * win.envelopeWeight);
  const shakeVec = sampleImpactShake(globalTime, opts.eventTime, amp, dur);

  if (shakeVec[0] === 0 && shakeVec[1] === 0 && shakeVec[2] === 0) return pose;

  computeBasisFromPose(pose);
  _vTmp.set(0, 0, 0)
    .addScaledVector(_vRight, shakeVec[0])
    .addScaledVector(_vUp, shakeVec[1])
    .addScaledVector(_vFwd, shakeVec[2]);

  pose.position[0] += _vTmp.x;
  pose.position[1] += _vTmp.y;
  pose.position[2] += _vTmp.z;
  pose.target[0] += _vTmp.x * 0.45;
  pose.target[1] += _vTmp.y * 0.45;

  const rollScale = amp > 1e-6 ? (opts.rollAmplitudeDeg ?? preset.rollDeg) / amp : 0;
  pose.rollDeg += shakeVec[0] * rollScale * win.envelopeWeight;

  return validateCameraPose(pose, pose);
}

export function shakeMovement(opts: ShakeOptions): CameraMovementLayer {
  const preset = SHAKE_PRESET_DEFAULTS[opts.preset ?? "impact"];
  return makeLayer(
    `shake_${opts.preset ?? "impact"}`,
    {
      start: opts.eventTime,
      duration: opts.duration ?? preset.duration,
      easing: "linear",
      ...opts,
    },
    (ctx, pose, win) => {
      applyShakeToPose(pose, ctx.globalTime, win, opts);
    },
  );
}

export function impactShake(eventTime: number, opts: Omit<ShakeOptions, "eventTime" | "preset"> = {}): CameraMovementLayer {
  return shakeMovement({ ...opts, eventTime, preset: "impact" });
}

export function landingShake(eventTime: number, opts: Omit<ShakeOptions, "eventTime" | "preset"> = {}): CameraMovementLayer {
  return shakeMovement({ ...opts, eventTime, preset: "landing" });
}

export function punchShake(eventTime: number, opts: Omit<ShakeOptions, "eventTime" | "preset"> = {}): CameraMovementLayer {
  return shakeMovement({ ...opts, eventTime, preset: "punch" });
}

export function explosionShake(eventTime: number, opts: Omit<ShakeOptions, "eventTime" | "preset"> = {}): CameraMovementLayer {
  return shakeMovement({ ...opts, eventTime, preset: "explosion" });
}

export type CameraMotionMetrics = {
  speedMps: number;
  accelMps2: number;
  jerkMps3: number;
  fovRateDegPerSec: number;
  targetSpeedMps: number;
};

/**
 * Deterministically samples finite-difference linear speed, acceleration, jerk, and FOV rate
 * around `time` to verify smooth cinematic acceleration & settle across any camera evaluator.
 */
export function sampleCameraVelocityAndJerk(
  evaluatePoseAt: (time: number) => CameraPoseState,
  time: number,
  maxDuration: number,
  dt = 1 / 60,
): CameraMotionMetrics {
  const clampT = (t: number) => THREE.MathUtils.clamp(t, 0, Math.max(0, maxDuration));
  const pM2 = evaluatePoseAt(clampT(time - 2 * dt));
  const pM1 = evaluatePoseAt(clampT(time - dt));
  const p0 = evaluatePoseAt(clampT(time));
  const pP1 = evaluatePoseAt(clampT(time + dt));
  const pP2 = evaluatePoseAt(clampT(time + 2 * dt));

  const dist = (a: Vec3Tuple, b: Vec3Tuple) =>
    Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const vPrev = dist(pM1.position, p0.position) / dt;
  const vCurr = dist(p0.position, pP1.position) / dt;
  const vNext = dist(pP1.position, pP2.position) / dt;
  const vOld = dist(pM2.position, pM1.position) / dt;

  const aPrev = (vPrev - vOld) / dt;
  const aCurr = (vCurr - vPrev) / dt;
  const aNext = (vNext - vCurr) / dt;

  return {
    speedMps: vCurr,
    accelMps2: Math.max(Math.abs(aCurr), Math.abs(aNext)),
    jerkMps3: Math.max(Math.abs(aCurr - aPrev) / dt, Math.abs(aNext - aCurr) / dt),
    fovRateDegPerSec: Math.abs(pP1.fov - p0.fov) / dt,
    targetSpeedMps: dist(p0.target, pP1.target) / dt,
  };
}

// Re-export window helper for composer & tests
export { evaluateMovementWindow };
export type { CameraShotClip, CameraShotContext };
