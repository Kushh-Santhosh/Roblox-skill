import * as THREE from "three";
import {
  craneUp,
  dollyIn,
  dollyOut,
  slowPullOut,
  slowPushIn,
  tiltMovement,
} from "./cameraMovement";
import { composeCameraShot } from "./movementComposer";
import {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotClip,
  DEFAULT_CAMERA_POSE,
  Vec3Tuple,
  createCameraAspectInfo,
  validateCameraPose,
} from "./cameraTypes";
import {
  AngleShotConfig,
  BaseFramingShotConfig,
  DialogueShotConfig,
  OverTheShoulderConfig,
  PovShotConfig,
  ReactionShotConfig,
  ShotClipTimingOptions,
  ShotSubjectInput,
  ShotTargetPart,
  SpecialRevealShotConfig,
  TwoShotConfig,
  computeAspectAwareDistance,
  resolveShotCharacter,
  selectCharacterAnchor,
} from "./shotTypes";

type FramingPresetProfile = {
  key: string;
  anchorPart: ShotTargetPart;
  /** Fraction of subject full height targeted inside vertical frame (or larger for WS/EWS). */
  verticalSpanFactor: number;
  /** Horizontal span in shoulder-widths ensured within horizontal FOV. */
  widthFactor: number;
  defaultFovPortrait: number;
  defaultFovLandscape: number;
  defaultCameraHeightOffset: number;
  defaultAperture: number;
  defaultMaxBlur: number;
};

const BASIC_PRESETS: Record<
  "ews" | "ws" | "fs" | "mfs" | "ms" | "mcu" | "cu" | "ecu",
  FramingPresetProfile
> = {
  ews: {
    key: "extreme_wide_shot",
    anchorPart: "full",
    verticalSpanFactor: 3.1,
    widthFactor: 7.5,
    defaultFovPortrait: 60,
    defaultFovLandscape: 54,
    defaultCameraHeightOffset: 0.75,
    defaultAperture: 0.00014,
    defaultMaxBlur: 0.0,
  },
  ws: {
    key: "wide_shot",
    anchorPart: "full",
    verticalSpanFactor: 1.85,
    widthFactor: 4.5,
    defaultFovPortrait: 54,
    defaultFovLandscape: 46,
    defaultCameraHeightOffset: 0.35,
    defaultAperture: 0.00016,
    defaultMaxBlur: 0.001,
  },
  fs: {
    key: "full_shot",
    anchorPart: "full",
    verticalSpanFactor: 1.36,
    widthFactor: 2.35,
    defaultFovPortrait: 50,
    defaultFovLandscape: 46,
    defaultCameraHeightOffset: 0.14,
    defaultAperture: 0.00018,
    defaultMaxBlur: 0.0015,
  },
  mfs: {
    key: "medium_full_shot",
    anchorPart: "chest",
    verticalSpanFactor: 1.12,
    widthFactor: 2.05,
    defaultFovPortrait: 48,
    defaultFovLandscape: 44,
    defaultCameraHeightOffset: 0.06,
    defaultAperture: 0.00022,
    defaultMaxBlur: 0.002,
  },
  ms: {
    key: "medium_shot",
    anchorPart: "chest",
    verticalSpanFactor: 0.92,
    widthFactor: 1.85,
    defaultFovPortrait: 46,
    defaultFovLandscape: 42,
    defaultCameraHeightOffset: 0.08,
    defaultAperture: 0.00024,
    defaultMaxBlur: 0.0022,
  },
  mcu: {
    key: "medium_close_up",
    anchorPart: "head",
    verticalSpanFactor: 0.72,
    widthFactor: 1.4,
    defaultFovPortrait: 40,
    defaultFovLandscape: 36,
    defaultCameraHeightOffset: 0.02,
    defaultAperture: 0.00028,
    defaultMaxBlur: 0.0026,
  },
  cu: {
    key: "close_up",
    anchorPart: "head",
    verticalSpanFactor: 0.56,
    widthFactor: 1.0,
    defaultFovPortrait: 35,
    defaultFovLandscape: 32,
    defaultCameraHeightOffset: 0.01,
    defaultAperture: 0.00034,
    defaultMaxBlur: 0.0032,
  },
  ecu: {
    key: "extreme_close_up",
    anchorPart: "head",
    verticalSpanFactor: 0.36,
    widthFactor: 0.72,
    defaultFovPortrait: 28,
    defaultFovLandscape: 26,
    defaultCameraHeightOffset: 0.01,
    defaultAperture: 0.00042,
    defaultMaxBlur: 0.0038,
  },
};

function resolveClipTransitions(cfg: ShotClipTimingOptions): {
  id: string;
  start: number;
  duration: number;
  layer: number;
  priority: number;
  transitionIn?: number;
  transitionOut?: number;
  transitionType: NonNullable<ShotClipTimingOptions["transitionType"]>;
} {
  const transDur = cfg.transitionIn ?? cfg.transitionDuration;
  return {
    id: cfg.id ?? "shot",
    start: Number.isFinite(cfg.start) ? (cfg.start as number) : 0,
    duration: Number.isFinite(cfg.duration) && (cfg.duration as number) > 0 ? (cfg.duration as number) : 2.0,
    layer: cfg.layer ?? 0,
    priority: cfg.priority ?? 0,
    transitionIn: transDur,
    transitionOut: cfg.transitionOut,
    transitionType: cfg.transitionType ?? "smoothstep",
  };
}

function makeClip(
  cfg: ShotClipTimingOptions,
  defaultId: string,
  evaluatePoseFn: (aspect: CameraAspectInfo, globalTime: number, outPose: CameraPoseState) => CameraPoseState,
): CameraShotClip {
  const timing = resolveClipTransitions({ ...cfg, id: cfg.id ?? defaultId });
  const extraMoves = cfg.movements ?? [];
  return composeCameraShot({
    id: timing.id,
    start: timing.start,
    duration: timing.duration,
    layer: timing.layer,
    priority: timing.priority,
    transitionIn: timing.transitionIn,
    transitionOut: timing.transitionOut,
    transitionType: timing.transitionType,
    basePose: (ctx, outPose) => evaluatePoseFn(ctx.aspect, ctx.globalTime, outPose),
    movements: extraMoves,
  });
}

/** Shared deterministic pose builder for the 8 basic framing shots (EWS through ECU). */
export function evaluateBasicFramingPose(
  presetKey: keyof typeof BASIC_PRESETS,
  cfg: BaseFramingShotConfig,
  aspect: CameraAspectInfo,
  globalTime: number,
  outPose: CameraPoseState = {
    position: [...DEFAULT_CAMERA_POSE.position],
    target: [...DEFAULT_CAMERA_POSE.target],
    rollDeg: 0,
    fov: 46,
    focusDistance: 4.5,
    aperture: 0.0002,
    maxBlur: 0.002,
  },
): CameraPoseState {
  const prof = BASIC_PRESETS[presetKey];
  const char = resolveShotCharacter(cfg.target, globalTime);
  const anchor = selectCharacterAnchor(char, cfg.part ?? prof.anchorPart);

  const fov = cfg.fov ?? (aspect.isPortrait ? prof.defaultFovPortrait : prof.defaultFovLandscape);
  const intensity = THREE.MathUtils.clamp(cfg.framingIntensity ?? 1.0, 0.25, 1.5);
  const reqH = (char.height * prof.verticalSpanFactor) / intensity;
  const reqW = (char.shoulderWidth * prof.widthFactor) / intensity;
  const autoDist = computeAspectAwareDistance(reqH, reqW, fov, aspect);
  const dist = Math.max(0.55, (cfg.distance ?? autoDist) * (cfg.distanceScale ?? 1.0));

  const azRad = char.yaw + THREE.MathUtils.degToRad(cfg.azimuthDeg ?? 0);
  const fwdX = Math.sin(azRad);
  const fwdZ = Math.cos(azRad);
  const rightX = Math.cos(azRad);
  const rightZ = -Math.sin(azRad);

  const hOff = cfg.horizontalOffset ?? 0;
  const vOff = cfg.verticalOffset ?? (prof.anchorPart === "head" ? -0.02 : 0.0);
  const camHeightOff = cfg.cameraHeight ?? prof.defaultCameraHeightOffset;

  const tgtX = anchor[0] + rightX * hOff;
  const tgtY = anchor[1] + vOff;
  const tgtZ = anchor[2] + rightZ * hOff;

  outPose.target[0] = tgtX;
  outPose.target[1] = tgtY;
  outPose.target[2] = tgtZ;

  outPose.position[0] = tgtX + fwdX * dist;
  outPose.position[1] = Math.max(0.18, tgtY + camHeightOff);
  outPose.position[2] = tgtZ + fwdZ * dist;
  outPose.rollDeg = cfg.rollDeg ?? 0;
  outPose.fov = fov;
  outPose.focusDistance =
    cfg.focusDistance ??
    Math.hypot(
      outPose.position[0] - tgtX,
      outPose.position[1] - tgtY,
      outPose.position[2] - tgtZ,
    );
  outPose.aperture = cfg.aperture ?? prof.defaultAperture;
  outPose.maxBlur = cfg.maxBlur ?? prof.defaultMaxBlur;

  return validateCameraPose(outPose, DEFAULT_CAMERA_POSE);
}

// ============================================================================
// A. BASIC FRAMING SHOTS (EWS, WS, FS, MFS, MS, MCU, CU, ECU)
// ============================================================================

export function extremeWideShot(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_ews", (a, t, out) => evaluateBasicFramingPose("ews", cfg, a, t, out));
}
export function wideShot(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_ws", (a, t, out) => evaluateBasicFramingPose("ws", cfg, a, t, out));
}
export function fullShot(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_fs", (a, t, out) => evaluateBasicFramingPose("fs", cfg, a, t, out));
}
export function mediumFullShot(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_mfs", (a, t, out) => evaluateBasicFramingPose("mfs", cfg, a, t, out));
}
export function mediumShot(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_ms", (a, t, out) => evaluateBasicFramingPose("ms", cfg, a, t, out));
}
export function mediumCloseUp(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_mcu", (a, t, out) => evaluateBasicFramingPose("mcu", cfg, a, t, out));
}
export function closeUp(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_cu", (a, t, out) => evaluateBasicFramingPose("cu", cfg, a, t, out));
}
export function extremeCloseUp(cfg: BaseFramingShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_ecu", (a, t, out) => evaluateBasicFramingPose("ecu", cfg, a, t, out));
}

// ============================================================================
// B. CONVERSATION & TWO-CHARACTER SHOTS
// ============================================================================

export function evaluateOverTheShoulderPose(
  cfg: OverTheShoulderConfig,
  aspect: CameraAspectInfo,
  globalTime: number,
  outPose: CameraPoseState,
): CameraPoseState {
  const primaryInput = cfg.reverse ? cfg.foreground : cfg.subject;
  const fgInput = cfg.reverse ? cfg.subject : cfg.foreground;
  const primary = resolveShotCharacter(primaryInput, globalTime);
  const fg = resolveShotCharacter(fgInput, globalTime);

  const rawDx = primary.headPos[0] - fg.headPos[0];
  const rawDz = primary.headPos[2] - fg.headPos[2];
  const horizLen = Math.hypot(rawDx, rawDz);

  let dirX = 0;
  let dirZ = -1;
  if (horizLen > 0.25) {
    dirX = rawDx / horizLen;
    dirZ = rawDz / horizLen;
  } else {
    dirX = Math.sin(fg.yaw);
    dirZ = Math.cos(fg.yaw);
  }
  // Camera-right looking along (dirX, dirZ) -> cross(dir, UP) = (-dirZ, dirX)
  const rightX = -dirZ;
  const rightZ = dirX;

  const sideSign = (cfg.side ?? "left") === "left" ? -1 : 1;
  const backDist = cfg.backDistance ?? (aspect.isPortrait ? 1.25 : 1.05);
  const shoulderOff =
    cfg.shoulderOffset ?? (aspect.isPortrait ? fg.shoulderWidth * 0.70 : fg.shoulderWidth * 0.88);
  const framingBias = cfg.framingBias ?? (aspect.isPortrait ? -0.10 : -0.16);
  const fov = cfg.fov ?? (aspect.isPortrait ? 44 : 38);

  // Camera sits cleanly behind foreground's chosen shoulder so foreground silhouette frames edge
  // while primary speaker face stays centered-clear in open frame
  outPose.position[0] = fg.headPos[0] - dirX * backDist + rightX * (shoulderOff * sideSign);
  outPose.position[1] = Math.max(0.35, fg.headPos[1] - 0.04);
  outPose.position[2] = fg.headPos[2] - dirZ * backDist + rightZ * (shoulderOff * sideSign);

  outPose.target[0] = primary.headPos[0] + rightX * (framingBias * sideSign);
  outPose.target[1] = primary.headPos[1] - 0.04;
  outPose.target[2] = primary.headPos[2] + rightZ * (framingBias * sideSign);

  outPose.rollDeg = cfg.rollDeg ?? 0;
  outPose.fov = fov;
  outPose.focusDistance = Math.hypot(
    outPose.position[0] - primary.headPos[0],
    outPose.position[1] - primary.headPos[1],
    outPose.position[2] - primary.headPos[2],
  );
  outPose.aperture = cfg.aperture ?? 0.00034;
  outPose.maxBlur = cfg.maxBlur ?? 0.003;

  return validateCameraPose(outPose, DEFAULT_CAMERA_POSE);
}

export function overTheShoulder(cfg: OverTheShoulderConfig): CameraShotClip {
  return makeClip(cfg, `shot_ots_${cfg.side ?? "left"}`, (a, t, out) =>
    evaluateOverTheShoulderPose(cfg, a, t, out),
  );
}

export function overTheShoulderLeft(cfg: Omit<OverTheShoulderConfig, "side">): CameraShotClip {
  return overTheShoulder({ ...cfg, side: "left" });
}

export function overTheShoulderRight(cfg: Omit<OverTheShoulderConfig, "side">): CameraShotClip {
  return overTheShoulder({ ...cfg, side: "right" });
}

export function reverseOverTheShoulder(cfg: OverTheShoulderConfig): CameraShotClip {
  return overTheShoulder({
    ...cfg,
    reverse: !cfg.reverse,
    side: cfg.side === "right" ? "left" : "right",
  });
}

export function dialogueShot(cfg: DialogueShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_dialogue", (aspect, t, out) => {
    const preset = cfg.tightness === "close" ? "cu" : "mcu";
    const subj = resolveShotCharacter(cfg.target, t);
    let az = cfg.azimuthDeg;
    if (az === undefined && cfg.partner) {
      const part = resolveShotCharacter(cfg.partner, t);
      const lineYaw = Math.atan2(part.rootPos[0] - subj.rootPos[0], part.rootPos[2] - subj.rootPos[2]);
      const sideSign = (cfg.eyeLineSide ?? "right") === "right" ? 1 : -1;
      const worldAngle = lineYaw + sideSign * THREE.MathUtils.degToRad(cfg.eyeLineAngleDeg ?? 22);
      az = THREE.MathUtils.radToDeg(worldAngle - subj.yaw);
    } else if (az === undefined) {
      az = (cfg.eyeLineSide ?? "right") === "right" ? 20 : -20;
    }
    return evaluateBasicFramingPose(preset, { ...cfg, azimuthDeg: az }, aspect, t, out);
  });
}

export function speakerCloseUp(cfg: DialogueShotConfig): CameraShotClip {
  return dialogueShot({ ...cfg, id: cfg.id ?? "shot_speaker_cu", tightness: "close" });
}

export function listenerCloseUp(cfg: DialogueShotConfig): CameraShotClip {
  return dialogueShot({
    ...cfg,
    id: cfg.id ?? "shot_listener_cu",
    tightness: "close",
    eyeLineSide: cfg.eyeLineSide ?? "left",
  });
}

export function evaluateTwoShotPose(
  cfg: TwoShotConfig,
  aspect: CameraAspectInfo,
  globalTime: number,
  outPose: CameraPoseState,
): CameraPoseState {
  const c0 = resolveShotCharacter(cfg.characters[0], globalTime);
  const c1 = resolveShotCharacter(cfg.characters[1], globalTime);

  const midX = (c0.chestPos[0] + c1.chestPos[0]) * 0.5;
  const midY = (c0.chestPos[1] + c1.chestPos[1]) * 0.5;
  const midZ = (c0.chestPos[2] + c1.chestPos[2]) * 0.5;

  const dx = c1.rootPos[0] - c0.rootPos[0];
  const dz = c1.rootPos[2] - c0.rootPos[2];
  const pairDist = Math.hypot(dx, dz);

  // Camera sits perpendicular to the chord connecting both characters (`0` if coincident -> +Z)
  let baseYaw = 0;
  if (pairDist > 0.2) {
    baseYaw = Math.atan2(-dz, dx);
    // Keep camera predominantly on the positive-Z viewer hemisphere unless explicit angle overrides
    if (Math.cos(baseYaw) < 0) baseYaw += Math.PI;
  }
  const viewYaw = baseYaw + THREE.MathUtils.degToRad(cfg.angleDeg ?? (aspect.isPortrait ? 18 : 6));
  const fwdX = Math.sin(viewYaw);
  const fwdZ = Math.cos(viewYaw);

  const maxH = Math.max(c0.height, c1.height);
  const maxW = Math.max(c0.shoulderWidth, c1.shoulderWidth);
  const projSpanWidth =
    Math.abs(dx * Math.cos(viewYaw) - dz * Math.sin(viewYaw)) + maxW * 2.15;

  const fov = cfg.fov ?? (aspect.isPortrait ? 52 : 44);
  const distScale = cfg.distanceScale ?? 1.0;
  const dist =
    Math.max(
      2.2,
      computeAspectAwareDistance(maxH * 0.92, projSpanWidth, fov, aspect) * distScale,
    );

  const vBias = cfg.verticalOffset ?? (aspect.isPortrait ? (cfg.portraitVerticalBias ?? 0.14) : 0.06);
  const hBias = cfg.horizontalOffset ?? 0;

  const tgtX = midX + Math.cos(viewYaw) * hBias;
  const tgtY = midY + vBias;
  const tgtZ = midZ - Math.sin(viewYaw) * hBias;

  outPose.target[0] = tgtX;
  outPose.target[1] = tgtY;
  outPose.target[2] = tgtZ;

  outPose.position[0] = tgtX + fwdX * dist;
  outPose.position[1] = Math.max(0.35, tgtY + (aspect.isPortrait ? 0.18 : 0.10));
  outPose.position[2] = tgtZ + fwdZ * dist;
  outPose.rollDeg = cfg.rollDeg ?? 0;
  outPose.fov = fov;
  outPose.focusDistance = dist;
  outPose.aperture = cfg.aperture ?? 0.0002;
  outPose.maxBlur = cfg.maxBlur ?? 0.0018;

  return validateCameraPose(outPose, DEFAULT_CAMERA_POSE);
}

export function twoShot(cfg: TwoShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_two_shot", (a, t, out) => evaluateTwoShotPose(cfg, a, t, out));
}
export const balancedTwoShot = twoShot;

export function twoPersonConversationShot(cfg: TwoShotConfig): CameraShotClip {
  return twoShot({
    ...cfg,
    id: cfg.id ?? "shot_two_person_convo",
    angleDeg: cfg.angleDeg ?? 20,
    distanceScale: cfg.distanceScale ?? 0.96,
  });
}

export function reactionShot(cfg: ReactionShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_reaction", (aspect, t, out) => {
    const preset = cfg.tightness === "mcu" ? "mcu" : "cu";
    let az = cfg.azimuthDeg;
    if (az === undefined && cfg.reactTo) {
      const subj = resolveShotCharacter(cfg.target, t);
      const stim = resolveShotCharacter(cfg.reactTo, t);
      const stimYaw = Math.atan2(stim.rootPos[0] - subj.rootPos[0], stim.rootPos[2] - subj.rootPos[2]);
      az = THREE.MathUtils.radToDeg(stimYaw - subj.yaw) * 0.45 + 16;
    } else if (az === undefined) {
      az = 18;
    }
    return evaluateBasicFramingPose(
      preset,
      { ...cfg, azimuthDeg: az, transitionDuration: cfg.transitionDuration ?? 0.35 },
      aspect,
      t,
      out,
    );
  });
}

// ============================================================================
// C. SPECIAL CINEMATIC SHOTS
// ============================================================================

export function povShot(cfg: PovShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_pov", (aspect, t, out) => {
    const viewer = resolveShotCharacter(cfg.viewer, t);
    const dest = resolveShotCharacter(cfg.lookAt, t);
    const tgtPos: Vec3Tuple = dest.headPos;

    const dx = tgtPos[0] - viewer.headPos[0];
    const dy = tgtPos[1] - viewer.headPos[1];
    const dz = tgtPos[2] - viewer.headPos[2];
    const len = Math.max(0.25, Math.hypot(dx, dy, dz));
    const fwd = cfg.eyeForwardOffset ?? 0.20;

    out.position[0] = viewer.headPos[0] + (dx / len) * fwd;
    out.position[1] = viewer.headPos[1] + (dy / len) * fwd;
    out.position[2] = viewer.headPos[2] + (dz / len) * fwd;
    out.target[0] = tgtPos[0];
    out.target[1] = tgtPos[1];
    out.target[2] = tgtPos[2];
    out.rollDeg = cfg.rollDeg ?? 0;
    out.fov = cfg.fov ?? (aspect.isPortrait ? 56 : 50);
    out.focusDistance = Math.max(0.4, len - fwd);
    out.aperture = cfg.aperture ?? 0.00024;
    out.maxBlur = cfg.maxBlur ?? 0.0022;
    return validateCameraPose(out, DEFAULT_CAMERA_POSE);
  });
}

export function lowAngleShot(cfg: AngleShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  return makeClip(cfg, "shot_low_angle", (aspect, t, out) => {
    evaluateBasicFramingPose(
      "mfs",
      {
        ...cfg,
        cameraHeight: cfg.cameraHeight ?? -(0.65 + 0.45 * intensity),
        verticalOffset: cfg.verticalOffset ?? 0.14 * intensity,
        fov: cfg.fov ?? (aspect.isPortrait ? 46 : 40),
      },
      aspect,
      t,
      out,
    );
    return out;
  });
}
export const lowAngle = lowAngleShot;

export function highAngleShot(cfg: AngleShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  return makeClip(cfg, "shot_high_angle", (aspect, t, out) => {
    evaluateBasicFramingPose(
      "mfs",
      {
        ...cfg,
        cameraHeight: cfg.cameraHeight ?? 0.95 + 0.85 * intensity,
        verticalOffset: cfg.verticalOffset ?? -0.10 * intensity,
        fov: cfg.fov ?? (aspect.isPortrait ? 50 : 44),
      },
      aspect,
      t,
      out,
    );
    return out;
  });
}
export const highAngle = highAngleShot;

export function dutchAngleShot(cfg: AngleShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  return makeClip(cfg, "shot_dutch_angle", (aspect, t, out) =>
    evaluateBasicFramingPose(
      "mcu",
      {
        ...cfg,
        rollDeg: cfg.rollDeg ?? -15 * intensity,
        fov: cfg.fov ?? (aspect.isPortrait ? 42 : 36),
      },
      aspect,
      t,
      out,
    ),
  );
}
export const dutchAngle = dutchAngleShot;

export function groundLevelShot(cfg: AngleShotConfig): CameraShotClip {
  return makeClip(cfg, "shot_ground_level", (aspect, t, out) => {
    const char = resolveShotCharacter(cfg.target, t);
    evaluateBasicFramingPose("fs", cfg, aspect, t, out);
    out.position[1] = char.feetPos[1] + 0.24;
    out.target[1] = char.chestPos[1] * 0.65 + char.feetPos[1] * 0.35;
    return validateCameraPose(out, DEFAULT_CAMERA_POSE);
  });
}

export function lookingUpShot(cfg: AngleShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.8, 0.1, 1.0);
  return makeClip(cfg, "shot_looking_up", (aspect, t, out) => {
    const char = resolveShotCharacter(cfg.target, t);
    evaluateBasicFramingPose(
      "mfs",
      { ...cfg, distanceScale: cfg.distanceScale ?? 0.88, azimuthDeg: cfg.azimuthDeg ?? 14 },
      aspect,
      t,
      out,
    );
    out.position[1] = char.feetPos[1] + 0.55;
    out.target[1] = char.headPos[1] + 0.10 * intensity;
    return validateCameraPose(out, DEFAULT_CAMERA_POSE);
  });
}

/** Hero shot combining low-angle framing with a gradual Phase 5B push-in movement. */
export function heroShot(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  const pushDist = cfg.revealMoveDistance ?? 0.55 * intensity;
  return composeCameraShot({
    ...resolveClipTransitions({ ...cfg, id: cfg.id ?? "shot_hero" }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "mfs",
        {
          ...cfg,
          cameraHeight: cfg.cameraHeight ?? -(0.72 * intensity),
          verticalOffset: cfg.verticalOffset ?? 0.16 * intensity,
          azimuthDeg: cfg.azimuthDeg ?? 14,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 46 : 40),
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      slowPushIn(pushDist, { motionProfile: "weighted", fovDeltaDeg: -1.4 }),
      ...(cfg.movements ?? []),
    ],
  });
}

/** Villain reveal combining dramatic low-to-upward tilt reveal and slow push-in. */
export function villainRevealShot(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.8, 0.1, 1.0);
  return composeCameraShot({
    ...resolveClipTransitions({ ...cfg, id: cfg.id ?? "shot_villain_reveal" }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "mfs",
        {
          ...cfg,
          part: "chest",
          cameraHeight: cfg.cameraHeight ?? -(0.65 * intensity),
          verticalOffset: cfg.verticalOffset ?? 0.05 * intensity,
          azimuthDeg: cfg.azimuthDeg ?? -18,
          rollDeg: cfg.rollDeg ?? 6 * intensity,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 44 : 40),
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      tiltMovement(6.5 * intensity, { easing: "cinematicEase" }),
      slowPushIn(cfg.revealMoveDistance ?? 0.45 * intensity, { motionProfile: "weighted", fovDeltaDeg: -1.2 }),
      ...(cfg.movements ?? []),
    ],
  });
}

/** Character entrance combining wide/full framing with a gentle crane lift & push-in. */
export function characterEntranceShot(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.7, 0.1, 1.0);
  return composeCameraShot({
    ...resolveClipTransitions({ ...cfg, id: cfg.id ?? "shot_character_entrance" }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "fs",
        {
          ...cfg,
          azimuthDeg: cfg.azimuthDeg ?? 24,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 52 : 44),
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      craneUp(0.45 * intensity, { targetFollowRatio: 0.45, easing: "cinematicEase" }),
      slowPushIn(cfg.revealMoveDistance ?? 0.40 * intensity, { motionProfile: "subtle", fovDeltaDeg: -1.0 }),
      ...(cfg.movements ?? []),
    ],
  });
}

/** Silhouette reveal dropping camera horizon low with a slow pull-out to accentuate sky contrast. */
export function silhouetteRevealShot(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  return composeCameraShot({
    ...resolveClipTransitions({ ...cfg, id: cfg.id ?? "shot_silhouette_reveal" }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "ws",
        {
          ...cfg,
          part: "full",
          cameraHeight: cfg.cameraHeight ?? -(0.85 * intensity),
          verticalOffset: cfg.verticalOffset ?? 0.25 * intensity,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 54 : 46),
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      slowPullOut(cfg.revealMoveDistance ?? 0.50 * intensity, { motionProfile: "weighted" }),
      ...(cfg.movements ?? []),
    ],
  });
}

export function reactionCloseUp(cfg: ReactionShotConfig): CameraShotClip {
  return reactionShot({ ...cfg, id: cfg.id ?? "shot_reaction_cu", tightness: "cu" });
}

/** Emotional close-up pairing face close-up framing with an intimate slow Phase 6E push-in. */
export function emotionalCloseUp(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.75, 0.1, 1.0);
  return composeCameraShot({
    ...resolveClipTransitions({ ...cfg, id: cfg.id ?? "shot_emotional_cu" }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "cu",
        {
          ...cfg,
          azimuthDeg: cfg.azimuthDeg ?? 10,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 36 : 32),
          aperture: cfg.aperture ?? 0.00038,
          maxBlur: cfg.maxBlur ?? 0.0036,
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      slowPushIn(cfg.revealMoveDistance ?? 0.28 * intensity, {
        motionProfile: "emotional",
        fovDeltaDeg: -1.4,
        verticalTargetShift: 0.025,
      }),
      ...(cfg.movements ?? []),
    ],
  });
}

/**
 * Phase 6E Static Emotional Close-Up: locks onto the subject's face with minimal breathing drift
 * and ultra-gentle lens focus settle so emotional dialogue reads without camera distraction.
 */
export function staticEmotionalCloseUp(cfg: SpecialRevealShotConfig): CameraShotClip {
  const intensity = THREE.MathUtils.clamp(cfg.intensity ?? 0.5, 0.05, 1.0);
  return composeCameraShot({
    ...resolveClipTransitions({
      ...cfg,
      id: cfg.id ?? "shot_static_emotional_cu",
      transitionType: cfg.transitionType ?? "slowSettle",
    }),
    basePose: (ctx, out) =>
      evaluateBasicFramingPose(
        "cu",
        {
          ...cfg,
          azimuthDeg: cfg.azimuthDeg ?? 12,
          fov: cfg.fov ?? (ctx.aspect.isPortrait ? 35 : 31),
          aperture: cfg.aperture ?? 0.00042,
          maxBlur: cfg.maxBlur ?? 0.004,
        },
        ctx.aspect,
        ctx.globalTime,
        out,
      ),
    movements: [
      slowPushIn(0.08 * intensity, {
        motionProfile: "emotional",
        fovDeltaDeg: -0.6 * intensity,
      }),
      ...(cfg.movements ?? []),
    ],
  });
}

export type ShotScaleLevel = "wide" | "medium" | "close_up";

/**
 * Phase 6E controlled transition shot between framing scales (`wide <-> medium <-> close_up`),
 * evaluating start and end basic framing poses and gliding between them with cinematic easing.
 */
export function shotScaleTransition(opts: BaseFramingShotConfig & {
  fromScale: ShotScaleLevel;
  toScale: ShotScaleLevel;
  settleDurationRatio?: number;
}): CameraShotClip {
  const mapScale = (s: ShotScaleLevel): keyof typeof BASIC_PRESETS =>
    s === "wide" ? "ws" : s === "medium" ? "ms" : "cu";
  const fromPreset = mapScale(opts.fromScale);
  const toPreset = mapScale(opts.toScale);
  const ratio = THREE.MathUtils.clamp(opts.settleDurationRatio ?? 0.85, 0.25, 1.0);

  return composeCameraShot({
    ...resolveClipTransitions({
      ...opts,
      id: opts.id ?? `shot_scale_${opts.fromScale}_to_${opts.toScale}`,
      transitionType: opts.transitionType ?? (opts.toScale === "close_up" ? "slowSettle" : "cinematicEase"),
    }),
    basePose: (ctx, out) => {
      const a = evaluateBasicFramingPose(fromPreset, opts, ctx.aspect, ctx.globalTime);
      const b = evaluateBasicFramingPose(toPreset, opts, ctx.aspect, ctx.globalTime);
      const rawU = ctx.duration > 1e-5 ? THREE.MathUtils.clamp(ctx.localTime / (ctx.duration * ratio), 0, 1) : 1;
      const curveType = opts.toScale === "close_up" ? "slowSettle" : "cinematicEase";
      // Direct smooth interpolation using Phase 6E weighted curves
      const eased =
        curveType === "slowSettle"
          ? 1 - Math.pow(1 - rawU * rawU * rawU * (rawU * (rawU * 6 - 15) + 10), 1.65)
          : (() => {
              const q = rawU * rawU * rawU * (rawU * (rawU * 6 - 15) + 10);
              return 1 - Math.pow(1 - Math.pow(q, 0.88), 1.38);
            })();
      out.position[0] = THREE.MathUtils.lerp(a.position[0], b.position[0], eased);
      out.position[1] = THREE.MathUtils.lerp(a.position[1], b.position[1], eased);
      out.position[2] = THREE.MathUtils.lerp(a.position[2], b.position[2], eased);
      out.target[0] = THREE.MathUtils.lerp(a.target[0], b.target[0], eased);
      out.target[1] = THREE.MathUtils.lerp(a.target[1], b.target[1], eased);
      out.target[2] = THREE.MathUtils.lerp(a.target[2], b.target[2], eased);
      out.fov = THREE.MathUtils.lerp(a.fov, b.fov, eased);
      out.focusDistance = THREE.MathUtils.lerp(a.focusDistance, b.focusDistance, eased);
      out.aperture = THREE.MathUtils.lerp(a.aperture, b.aperture, eased);
      out.maxBlur = THREE.MathUtils.lerp(a.maxBlur, b.maxBlur, eased);
      out.rollDeg = THREE.MathUtils.lerp(a.rollDeg, b.rollDeg, eased);
      return out;
    },
    movements: opts.movements ?? [],
  });
}

/**
 * Helper to create a clean alternating conversation sequence between two characters
 * using OTS or close dialogue shots without jump cuts.
 */
export function createConversationAlternation(opts: {
  speakerA: ShotSubjectInput;
  speakerB: ShotSubjectInput;
  turns: ReadonlyArray<{
    speaker: "A" | "B";
    start: number;
    duration: number;
    style?: "ots" | "cu";
    transitionDuration?: number;
  }>;
  side?: "left" | "right";
}): CameraShotClip[] {
  const baseSide = opts.side ?? "left";
  return opts.turns.map((turn, i) => {
    const subject = turn.speaker === "A" ? opts.speakerA : opts.speakerB;
    const foreground = turn.speaker === "A" ? opts.speakerB : opts.speakerA;
    const trans = turn.transitionDuration ?? 0.35;
    if (turn.style === "cu") {
      return closeUp({
        id: `conv_${i}_${turn.speaker}_cu`,
        start: turn.start,
        duration: turn.duration,
        transitionDuration: trans,
        target: subject,
        azimuthDeg: turn.speaker === "A" ? 18 : -18,
      });
    }
    return overTheShoulder({
      id: `conv_${i}_${turn.speaker}_ots`,
      start: turn.start,
      duration: turn.duration,
      transitionDuration: trans,
      subject,
      foreground,
      side: turn.speaker === "A" ? baseSide : baseSide === "left" ? "right" : "left",
    });
  });
}

export { createCameraAspectInfo };
