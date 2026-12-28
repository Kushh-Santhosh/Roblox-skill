import * as THREE from "three";
import {
  CameraMotionProfile,
  CameraPoseState,
  CameraShotContext,
  CameraTargetRef,
  CameraTransitionType,
  Vec3Tuple,
  resolveCameraTarget,
} from "./cameraTypes";
import { evaluateDampedApproach, evaluateTransitionCurve } from "./cameraTransitions";

export type MovementBlendMode = "additive" | "override";

export type MovementTimingOptions = {
  id?: string;
  /** Movement start time in seconds (relative to shot globalTime if worldTime=true, else shot localTime). */
  start?: number;
  /** Active duration in seconds. Omit or <= 0 to span the whole parent shot when used inside composeCameraMovements. */
  duration?: number;
  /** Fade-in duration in seconds. */
  fadeIn?: number;
  /** Fade-out duration in seconds. */
  fadeOut?: number;
  /** Easing curve used across normalized movement progress & fades. */
  easing?: CameraTransitionType;
  /** Optional Phase 6E weighted motion profile shaping acceleration/settle envelope. */
  motionProfile?: CameraMotionProfile;
  /** Normalized lead-in fraction of duration before full velocity (0..0.45, default 0.16). */
  leadInRatio?: number;
  /** Normalized settle tail fraction of duration smoothly decelerating to rest (0..0.45, default 0.24). */
  settleRatio?: number;
  /** Optional damping ratio for weighted lens momentum (>= 0.88, default 1.05). */
  dampingRatio?: number;
  /** Scalar multiplier (`[0..∞)`, typically `0..2`, default `1`). */
  intensity?: number;
  /** How this movement combines with earlier layers (default `"additive"`). */
  blendMode?: MovementBlendMode;
  /** Priority for resolving overlapping `"override"` layers (higher wins, default `0`). */
  priority?: number;
  /** Interpret `start` against global timeline time instead of shot-local time (default `true`). */
  useGlobalTime?: boolean;
};

export type DollyDirection = "in" | "out";

export type DollyOptions = MovementTimingOptions & {
  direction?: DollyDirection;
  /** Signed travel distance in meters (positive moves toward target for `"in"`, away for `"out"`). */
  distance: number;
  /** Optional explicit target to dolly relative to; defaults to current camera look-at target. */
  target?: CameraTargetRef;
  /** Minimum distance kept from target so camera never crosses through subject (default `0.55m`). */
  minTargetDistance?: number;
  /** Adjust focusDistance to stay locked onto look-at distance (default `true`). */
  maintainFocus?: boolean;
  /** Optional smooth FOV shift (degrees) during push/pull (e.g. subtle `-3` on push-in, default `0`). */
  fovDeltaDeg?: number;
  /** Optional subtle vertical look-at shift (meters) over the dolly progression (e.g. `+0.06` during close push-in). */
  verticalTargetShift?: number;
  /** Optional gentle curved lateral arc (meters at midpoint, decaying back at endpoints) during push/pull. */
  arcLateralMeters?: number;
};

export type LateralOptions = MovementTimingOptions & {
  /** Signed lateral travel in meters along camera local right axis (or `direction` sign). */
  distance: number;
  /** Direction `"left"` (`-1`) or `"right"` (`+1`), default `"right"`. */
  direction?: "left" | "right";
  /** Optional look-at counter-aim follow (`0` = pure parallel truck, `1` = keep target centered, default `0.78`). */
  aimFollowRatio?: number;
  /** Optional explicit look-at anchor target when keeping subject framed during lateral slide. */
  target?: CameraTargetRef;
};

export type PanTiltOptions = MovementTimingOptions & {
  /** Horizontal pan rotation around world Y in degrees (positive rotates aim right / negative left). */
  panDeg?: number;
  /** Vertical tilt rotation around camera local right in degrees (positive tilts up / negative down). */
  tiltDeg?: number;
  /** Optional smooth target blend from current look-at toward another world/dynamic target. */
  toTarget?: CameraTargetRef;
  /** Optional relative vertical offset added smoothly to the look-at target Y (meters). */
  targetHeightDelta?: number;
  /** Roll compensation or gentle bank angle added in degrees (default `0`). */
  rollDeltaDeg?: number;
};

export type TrackingSide = "front" | "behind" | "side_left" | "side_right" | "custom";

export type TrackingOptions = MovementTimingOptions & {
  /** Moving target reference (e.g. baked character root/torso). */
  target: CameraTargetRef;
  /** Optional facing yaw resolver (radians, 0 = looking +Z) so `"front"` / `"behind"` / `"side_*"` track facing direction. */
  getTargetYaw?: (globalTime: number) => number;
  /** Tracking vantage relative to subject facing yaw (default `"front"`). */
  side?: TrackingSide;
  /** Horizontal follow distance in meters (default `3.4`). */
  distance?: number;
  /** Camera vertical offset above target origin in meters (default `1.65`). */
  heightOffset?: number;
  /** Look-at target vertical offset above target origin in meters (default `1.38`). */
  lookHeightOffset?: number;
  /** Additional local lateral X offset (meters). */
  lateralOffset?: number;
  /** Custom world-space camera offset `[dx, dy, dz]` when `side === "custom"`. */
  customOffset?: Vec3Tuple;
  /** Deterministic causal lag window in seconds (`0` = locked, `0.25..0.6` = organic lag). */
  lagSeconds?: number;
  /** Lens FOV in degrees (default `46`). */
  fov?: number;
  /** Optional depth-of-field aperture override. */
  aperture?: number;
  /** Optional depth-of-field maxBlur override. */
  maxBlur?: number;
};

export type OrbitDirection = "cw" | "ccw";

export type OrbitOptions = MovementTimingOptions & {
  /** Static or dynamic center target to orbit around. */
  target: CameraTargetRef;
  /** Orbit radius in meters (default `3.6`). */
  radius?: number;
  /** Optional ending radius if spiralling cleanly in/out during orbit. */
  endRadius?: number;
  /** Initial azimuth angle in degrees (`0` = +Z in front, `90` = +X right, default `0`). */
  startAngleDeg?: number;
  /** Angular sweep in degrees (e.g. `360` full orbit, `90` partial orbit, default `180`). */
  sweepDeg?: number;
  /** Orbit direction seen from above (`"ccw"` = counter-clockwise, `"cw"` = clockwise, default `"ccw"`). */
  direction?: OrbitDirection;
  /** Starting camera Y offset above target Y (default `0.45`). */
  heightOffset?: number;
  /** Ending camera Y offset above target Y (defaults to `heightOffset`). */
  endHeightOffset?: number;
  /** Vertical offset added to look-at center (default `0`). */
  lookHeightOffset?: number;
  /** Lens FOV in degrees (default `46`). */
  fov?: number;
  /** Smoothly ease angular velocity at start and end using easing curve (default `true`). */
  smoothEnds?: boolean;
};

export type CraneOptions = MovementTimingOptions & {
  /** Vertical elevation change in meters (positive = crane up, negative = crane down). */
  verticalDelta: number;
  /** Horizontal lateral travel in meters for diagonal crane shots (default `0`). */
  horizontalDelta?: number;
  /** Depth travel in meters along camera forward direction (positive moves closer, default `0`). */
  forwardDelta?: number;
  /** Optional target Y shift multiplier (`0` keeps target pinned while camera tilts, `1` lifts target equally, default `0.35`). */
  targetFollowRatio?: number;
  /** Optional target height offset override in meters (added to target Y alongside verticalDelta * targetFollowRatio). */
  targetHeightDelta?: number;
};

export type HandheldOptions = MovementTimingOptions & {
  /** Max subtle positional drift amplitude in meters (default `0.022`, cinematic & non-nauseating). */
  positionIntensity?: number;
  /** Max subtle rotational aim & roll drift in degrees (default `0.55`). */
  rotationIntensityDeg?: number;
  /** Base oscillation rate multiplier in Hz scale (default `1.0`). */
  frequency?: number;
  /** Deterministic phase seed so multiple shots never look identical (default `1`). */
  seed?: number;
  /** Portion of rotation applied to camera optical roll vs aim pan/tilt (`0..1`, default `0.55`). */
  rollShare?: number;
};

export type ShakePreset = "impact" | "landing" | "punch" | "explosion";

export type ShakeOptions = MovementTimingOptions & {
  /** Event trigger timestamp in seconds (usually matches `start`). */
  eventTime: number;
  /** Shake preset tuning frequency/decay character (default `"impact"`). */
  preset?: ShakePreset;
  /** Peak positional amplitude in meters (overrides preset default if provided). */
  amplitude?: number;
  /** Roll impulse amplitude in degrees scaled by primary shake wave (default derived from preset). */
  rollAmplitudeDeg?: number;
};

export type MovementEvalWindow = {
  active: boolean;
  /** Progress in `[0..1]` across active movement window before easing. */
  rawProgress: number;
  /** Eased progress in `[0..1]` using configured `easing`. */
  easedProgress: number;
  /** Envelope multiplier in `[0..1]` applying `fadeIn` / `fadeOut` and `intensity`. */
  envelopeWeight: number;
  localTime: number;
  effectiveDuration: number;
  evalTime: number;
};

export type CameraMovementLayer = {
  id: string;
  start?: number;
  duration?: number;
  fadeIn: number;
  fadeOut: number;
  easing: CameraTransitionType;
  intensity: number;
  blendMode: MovementBlendMode;
  priority: number;
  useGlobalTime: boolean;
  apply: (
    ctx: CameraShotContext,
    pose: CameraPoseState,
    window: MovementEvalWindow,
  ) => void;
};

/** Evaluates deterministic timing progress & fade envelope for any Phase 5B movement. */
export function evaluateMovementWindow(
  ctx: CameraShotContext,
  opts: MovementTimingOptions,
): MovementEvalWindow {
  const useGlobal = opts.useGlobalTime !== false;
  const evalTime = useGlobal ? ctx.globalTime : ctx.localTime;
  const shotStart = ctx.globalTime - ctx.localTime;
  const defaultStart = useGlobal ? shotStart : 0;
  const start = Number.isFinite(opts.start) ? (opts.start as number) : defaultStart;
  const hasExplicitDur = Number.isFinite(opts.duration) && (opts.duration as number) > 0;
  const shotEnd = useGlobal ? shotStart + ctx.duration : ctx.duration;
  const effectiveDuration = hasExplicitDur
    ? Math.max(1e-6, opts.duration as number)
    : Math.max(1e-6, shotEnd - start);

  const localTime = evalTime - start;
  if (localTime < -1e-6 || localTime > effectiveDuration + 1e-6) {
    return {
      active: false,
      rawProgress: localTime < 0 ? 0 : 1,
      easedProgress: localTime < 0 ? 0 : 1,
      envelopeWeight: 0,
      localTime,
      effectiveDuration,
      evalTime,
    };
  }

  const clampedLocal = THREE.MathUtils.clamp(localTime, 0, effectiveDuration);
  const rawProgress = THREE.MathUtils.clamp(clampedLocal / effectiveDuration, 0, 1);

  const profileDefaults: Record<
    CameraMotionProfile,
    { easing: CameraTransitionType; leadInRatio: number; settleRatio: number; dampingRatio: number; strength: number }
  > = {
    subtle: { easing: "gentleDrift", leadInRatio: 0.2, settleRatio: 0.28, dampingRatio: 1.12, strength: 5.5 },
    emotional: { easing: "slowSettle", leadInRatio: 0.22, settleRatio: 0.36, dampingRatio: 1.24, strength: 5.0 },
    weighted: { easing: "cinematicEase", leadInRatio: 0.16, settleRatio: 0.28, dampingRatio: 1.08, strength: 6.2 },
    action: { easing: "smootherstep", leadInRatio: 0.08, settleRatio: 0.18, dampingRatio: 0.96, strength: 7.5 },
  };
  const profile = opts.motionProfile ? profileDefaults[opts.motionProfile] : undefined;
  const easing = opts.easing ?? profile?.easing ?? "smoothstep";
  const usesWeightedShaping =
    Boolean(opts.motionProfile) ||
    Number.isFinite(opts.leadInRatio) ||
    Number.isFinite(opts.settleRatio) ||
    Number.isFinite(opts.dampingRatio) ||
    easing === "cinematicEase" ||
    easing === "slowSettle" ||
    easing === "gentleDrift";

  let easedProgress = evaluateTransitionCurve(rawProgress, easing);
  if (usesWeightedShaping && easing !== "cut") {
    const leadInRatio = THREE.MathUtils.clamp(opts.leadInRatio ?? profile?.leadInRatio ?? 0.16, 0, 0.45);
    const settleRatio = THREE.MathUtils.clamp(opts.settleRatio ?? profile?.settleRatio ?? 0.26, 0, 0.45);
    const dampingRatio = Math.max(0.88, opts.dampingRatio ?? profile?.dampingRatio ?? 1.08);
    // Warp normalized progress asymmetrically by lead-in/settle weights (strictly monotonic on [0..1])
    const biasPower = THREE.MathUtils.clamp(1 + (settleRatio - leadInRatio) * 0.65, 0.72, 1.35);
    const warpedU = 1 - Math.pow(1 - rawProgress, biasPower);
    const curved = evaluateTransitionCurve(warpedU, easing);
    const damped = evaluateDampedApproach(rawProgress, dampingRatio, profile?.strength ?? 6.2);
    // Constant convex combination of two monotonic [0..1] C1/C2 curves preserves monotonicity & zero-vel endpoints
    easedProgress = THREE.MathUtils.clamp(0.58 * curved + 0.42 * damped, 0, 1);
  }

  let fadeIn = Math.max(0, Number.isFinite(opts.fadeIn) ? (opts.fadeIn as number) : 0);
  let fadeOut = Math.max(0, Number.isFinite(opts.fadeOut) ? (opts.fadeOut as number) : 0);
  const sumFade = fadeIn + fadeOut;
  if (sumFade > effectiveDuration && sumFade > 0) {
    const scale = effectiveDuration / sumFade;
    fadeIn *= scale;
    fadeOut *= scale;
  }

  let env = 1;
  if (easing !== "cut") {
    if (fadeIn > 0 && clampedLocal < fadeIn) {
      env = Math.min(env, evaluateTransitionCurve(clampedLocal / fadeIn, easing));
    }
    if (fadeOut > 0 && clampedLocal > effectiveDuration - fadeOut) {
      const rem = Math.max(0, effectiveDuration - clampedLocal);
      env = Math.min(env, evaluateTransitionCurve(rem / fadeOut, easing));
    }
  }

  const intensity = Math.max(0, Number.isFinite(opts.intensity) ? (opts.intensity as number) : 1);
  return {
    active: true,
    rawProgress,
    easedProgress,
    envelopeWeight: env * intensity,
    localTime: clampedLocal,
    effectiveDuration,
    evalTime,
  };
}

/** Deterministic target resolver helper returning a fresh tuple matching pose expectations. */
export function resolveTargetVector(
  targetRef: CameraTargetRef,
  globalTime: number,
  fallback: Vec3Tuple,
): Vec3Tuple {
  return resolveCameraTarget(targetRef, globalTime, fallback);
}
