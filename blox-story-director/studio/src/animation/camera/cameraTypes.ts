import * as THREE from "three";

export type Vec3Tuple = [number, number, number];

export type CameraTransitionType =
  | "cut"
  | "linear"
  | "smoothstep"
  | "smootherstep"
  | "cinematicEase"
  | "slowSettle"
  | "gentleDrift"
  | "easeIn"
  | "easeOut"
  | "easeInOut";

export type CameraMotionProfile = "subtle" | "emotional" | "action" | "weighted";

export type CameraTargetRef =
  | Vec3Tuple
  | { kind: "static"; position: Vec3Tuple }
  | { kind: "dynamic"; resolve: (t: number) => Vec3Tuple | null; fallback?: Vec3Tuple }
  | ((t: number) => Vec3Tuple | null);

export type CameraAspectInfo = {
  width: number;
  height: number;
  /** Width / height ratio (`0.5625` for 9:16, `1.7778` for 16:9). */
  aspect: number;
  isPortrait: boolean;
  isLandscape: boolean;
};

export type CameraPoseState = {
  position: Vec3Tuple;
  target: Vec3Tuple;
  /** Roll around camera optical forward axis in degrees (`0` = level horizon). */
  rollDeg: number;
  /** Vertical field of view in degrees (`clamped safely to [10..140]`). */
  fov: number;
  /** Focus distance in meters for `BokehPass` DOF (`>= 0.05`). */
  focusDistance: number;
  /** Lens aperture parameter passed to `RealismComposerHandle.setDepthOfField()`. */
  aperture: number;
  /** Maximum DOF blur amount (`0` disables bokeh blur cleanly). */
  maxBlur: number;
};

export type CameraShotContext = {
  globalTime: number;
  localTime: number;
  duration: number;
  /** Normalized `[0..1]` progress inside the shot (`1` when duration <= 0). */
  progress: number;
  aspect: CameraAspectInfo;
};

export type CameraShotClip = {
  id: string;
  start: number;
  duration: number;
  /** Stacking layer (`higher layer renders over lower layer`). */
  layer?: number;
  /** Priority within the same layer (`higher priority wins overlap arbitration`). */
  priority?: number;
  /** Duration in seconds for blending into this shot (`0` = instant cut). */
  transitionIn?: number;
  /** Duration in seconds for blending back out of this shot to an active underlay/default. */
  transitionOut?: number;
  /** Interpolation curve applied across `transitionIn` / `transitionOut` (default `"smoothstep"`). */
  transitionType?: CameraTransitionType;
  /** Stateless pose evaluator at timestamp `ctx.globalTime` / `ctx.localTime`. */
  evaluatePose: (ctx: CameraShotContext, outPose: CameraPoseState) => CameraPoseState | void;
};

export type CameraTimelineConfig = {
  defaultPose?: Partial<CameraPoseState>;
  defaultAspect?: CameraAspectInfo;
};

function sanitizeFinite(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

export function sanitizeVec3(v: readonly [number, number, number], fallback: Vec3Tuple): Vec3Tuple {
  return [
    sanitizeFinite(v[0], fallback[0]),
    sanitizeFinite(v[1], fallback[1]),
    sanitizeFinite(v[2], fallback[2]),
  ];
}

export function normalizeRollDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let r = ((deg + 180) % 360 + 360) % 360 - 180;
  if (r <= -180) r += 360;
  return r;
}

/** Validates and clamps all scalar/vector fields of `CameraPoseState` to physically safe bounds. */
export function validateCameraPose(
  pose: Partial<CameraPoseState>,
  fallback: CameraPoseState = DEFAULT_CAMERA_POSE,
): CameraPoseState {
  const pos = pose.position ? sanitizeVec3(pose.position, fallback.position) : [...fallback.position] as Vec3Tuple;
  let tgt = pose.target ? sanitizeVec3(pose.target, fallback.target) : [...fallback.target] as Vec3Tuple;

  // Prevent degenerate zero-length look vectors that produce NaN lookAt quaternions
  const dx = tgt[0] - pos[0];
  const dy = tgt[1] - pos[1];
  const dz = tgt[2] - pos[2];
  if (dx * dx + dy * dy + dz * dz < 1e-8) {
    tgt = [pos[0], pos[1], pos[2] - 1.0];
  }

  return {
    position: pos,
    target: tgt,
    rollDeg: normalizeRollDeg(pose.rollDeg ?? fallback.rollDeg),
    fov: THREE.MathUtils.clamp(sanitizeFinite(pose.fov ?? fallback.fov, fallback.fov), 10, 140),
    focusDistance: THREE.MathUtils.clamp(
      sanitizeFinite(pose.focusDistance ?? fallback.focusDistance, fallback.focusDistance),
      0.05,
      500,
    ),
    aperture: THREE.MathUtils.clamp(
      sanitizeFinite(pose.aperture ?? fallback.aperture, fallback.aperture),
      0,
      0.05,
    ),
    maxBlur: THREE.MathUtils.clamp(
      sanitizeFinite(pose.maxBlur ?? fallback.maxBlur, fallback.maxBlur),
      0,
      0.05,
    ),
  };
}

export const DEFAULT_CAMERA_POSE: CameraPoseState = {
  position: [0, 1.85, 5.2],
  target: [0, 1.15, 0],
  rollDeg: 0,
  fov: 48,
  focusDistance: 5.2,
  aperture: 0.00018,
  maxBlur: 0.0,
};

export function createDefaultCameraPose(overrides?: Partial<CameraPoseState>): CameraPoseState {
  if (!overrides) {
    return {
      position: [...DEFAULT_CAMERA_POSE.position],
      target: [...DEFAULT_CAMERA_POSE.target],
      rollDeg: DEFAULT_CAMERA_POSE.rollDeg,
      fov: DEFAULT_CAMERA_POSE.fov,
      focusDistance: DEFAULT_CAMERA_POSE.focusDistance,
      aperture: DEFAULT_CAMERA_POSE.aperture,
      maxBlur: DEFAULT_CAMERA_POSE.maxBlur,
    };
  }
  return validateCameraPose(overrides, DEFAULT_CAMERA_POSE);
}

export function copyCameraPose(dst: CameraPoseState, src: CameraPoseState): CameraPoseState {
  dst.position[0] = src.position[0];
  dst.position[1] = src.position[1];
  dst.position[2] = src.position[2];
  dst.target[0] = src.target[0];
  dst.target[1] = src.target[1];
  dst.target[2] = src.target[2];
  dst.rollDeg = src.rollDeg;
  dst.fov = src.fov;
  dst.focusDistance = src.focusDistance;
  dst.aperture = src.aperture;
  dst.maxBlur = src.maxBlur;
  return dst;
}

export function cloneCameraPose(src: CameraPoseState): CameraPoseState {
  return copyCameraPose(createDefaultCameraPose(), src);
}

export function createCameraAspectInfo(width = 720, height = 1280): CameraAspectInfo {
  const safeW = Number.isFinite(width) && width > 0 ? width : 720;
  const safeH = Number.isFinite(height) && height > 0 ? height : 1280;
  const aspect = safeW / safeH;
  return {
    width: safeW,
    height: safeH,
    aspect,
    isPortrait: aspect < 0.99,
    isLandscape: aspect > 1.01,
  };
}

/** Resolves any `CameraTargetRef` (`tuple | static | dynamic | callback`) safely at timestamp `t`. */
export function resolveCameraTarget(
  ref: CameraTargetRef,
  t: number,
  fallback: Vec3Tuple = [0, 1.15, 0],
): Vec3Tuple {
  if (Array.isArray(ref)) {
    return sanitizeVec3(ref, fallback);
  }
  if (typeof ref === "function") {
    const resolved = ref(t);
    return resolved ? sanitizeVec3(resolved, fallback) : [...fallback];
  }
  if (ref.kind === "static") {
    return sanitizeVec3(ref.position, fallback);
  }
  const dyn = ref.resolve(t);
  const fb = ref.fallback ? sanitizeVec3(ref.fallback, fallback) : fallback;
  return dyn ? sanitizeVec3(dyn, fb) : [...fb];
}
