import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import { resolveActorHeadWorldPos } from "../interactions/lookAtTarget";
import type { CameraMovementLayer } from "./cameraMovementTypes";
import {
  CameraAspectInfo,
  CameraPoseState,
  CameraTargetRef,
  CameraTransitionType,
  DEFAULT_CAMERA_POSE,
  Vec3Tuple,
  resolveCameraTarget,
} from "./cameraTypes";

export type ShotTargetPart = "head" | "chest" | "pelvis" | "feet" | "full" | "custom";

export type ShotCharacterDescriptor = {
  id?: string;
  /** Root/world position reference (or explicit world point if rig/sample omitted). */
  position?: CameraTargetRef;
  /** Optional explicit head/face center override. */
  headPosition?: CameraTargetRef;
  /** Optional deterministic Physics sample provider (Phase 1–4). */
  getSample?: (globalTime: number) => BakedActorSample | null | undefined;
  /** Optional bound R15 rig used to measure exact pelvis/head elevation. */
  rig?: R15Rig;
  /** Optional yaw getter (radians, 0 = facing +Z). */
  getYaw?: (globalTime: number) => number;
  /** Approximate full character height in meters (auto-detected if `rig` present, default `2.15`). */
  height?: number;
  /** Approximate shoulder width in meters (default `0.42 * height`). */
  shoulderWidth?: number;
  /** Optional direct offset from root origin to eye/face center (meters). */
  headOffsetY?: number;
  /** Optional direct offset from root origin to chest center (meters). */
  chestOffsetY?: number;
  /** Optional direct offset from root origin to pelvis center (meters). */
  pelvisOffsetY?: number;
};

export type ShotSubjectInput = CameraTargetRef | ShotCharacterDescriptor;

export type ResolvedShotCharacter = {
  rootPos: Vec3Tuple;
  headPos: Vec3Tuple;
  chestPos: Vec3Tuple;
  pelvisPos: Vec3Tuple;
  feetPos: Vec3Tuple;
  yaw: number;
  height: number;
  shoulderWidth: number;
};

export type ShotClipTimingOptions = {
  id?: string;
  start?: number;
  duration?: number;
  layer?: number;
  priority?: number;
  /** Convenience transition duration applied to `transitionIn` when specified. */
  transitionDuration?: number;
  transitionIn?: number;
  transitionOut?: number;
  transitionType?: CameraTransitionType;
  /** Optional Phase 5B movements layered onto the preset framing. */
  movements?: readonly CameraMovementLayer[];
};

export type BaseFramingShotConfig = ShotClipTimingOptions & {
  target: ShotSubjectInput;
  part?: ShotTargetPart;
  /** Explicit distance override in meters; if omitted, derived from FOV, aspect ratio & subject proportions. */
  distance?: number;
  /** Multiplier applied to derived distance (`default 1.0`). */
  distanceScale?: number;
  /** Camera vertical offset relative to framed anchor (`meters`). */
  cameraHeight?: number;
  /** Additional camera azimuth angle around subject relative to subject forward (`degrees`, `0` = front). */
  azimuthDeg?: number;
  /** Horizontal offset on camera-right axis for look target / composition (`meters`). */
  horizontalOffset?: number;
  /** Vertical offset added to look-at anchor (`meters`). */
  verticalOffset?: number;
  /** Lens vertical FOV in degrees (defaults adapt smoothly by shot type & aspect ratio). */
  fov?: number;
  /** Optional focus distance override; defaults to camera-to-subject distance. */
  focusDistance?: number;
  aperture?: number;
  maxBlur?: number;
  rollDeg?: number;
  /** Scales framing tightness `[0..1]` where lower pulls slightly wider/gentler (`default 1.0`). */
  framingIntensity?: number;
  /** Optional aspect hint when constructing standalone evaluations. */
  aspect?: CameraAspectInfo;
};

export type OverTheShoulderConfig = ShotClipTimingOptions & {
  /** Primary character being framed / speaking. */
  subject: ShotSubjectInput;
  /** Foreground character whose shoulder frames the edge of view. */
  foreground: ShotSubjectInput;
  /** Which shoulder side of foreground character (`"left"` or `"right"`, default `"left"`). */
  side?: "left" | "right";
  /** Flip foreground & subject roles quickly to inspect reverse OTS angle. */
  reverse?: boolean;
  /** Distance behind foreground shoulder in meters (optional override). */
  backDistance?: number;
  /** Lateral shoulder clearance in meters (auto-adapted for portrait/landscape when omitted). */
  shoulderOffset?: number;
  /** Framing bias shifting look target slightly away from foreground head so face stays unobstructed. */
  framingBias?: number;
  fov?: number;
  aperture?: number;
  maxBlur?: number;
  rollDeg?: number;
};

export type DialogueShotConfig = BaseFramingShotConfig & {
  /** Conversation partner used to align eye-line screen direction naturally. */
  partner?: ShotSubjectInput;
  /** Side offset relative to partner line (`"left"` or `"right"`, default `"right"`). */
  eyeLineSide?: "left" | "right";
  /** Screen-space eye-line angle offset in degrees (`default 20`). */
  eyeLineAngleDeg?: number;
  /** Tightness (`"close"` | `"medium"`, default `"medium"`). */
  tightness?: "close" | "medium";
};

export type TwoShotConfig = ShotClipTimingOptions & {
  /** Both subjects `[leftOrFirst, rightOrSecond]` to frame cleanly together. */
  characters: readonly [ShotSubjectInput, ShotSubjectInput];
  /** Camera viewing side offset in degrees relative to midpoint normal (`default 8`). */
  angleDeg?: number;
  /** Extra padding multiplier around combined span (`default 1.0`). */
  distanceScale?: number;
  /** Vertical stagger factor for portrait 9:16 over-shoulder/stepped two-shot readability (`default 0.14`). */
  portraitVerticalBias?: number;
  horizontalOffset?: number;
  verticalOffset?: number;
  fov?: number;
  rollDeg?: number;
  aperture?: number;
  maxBlur?: number;
};

export type ReactionShotConfig = BaseFramingShotConfig & {
  /** Actor triggering the reaction (aligns look bias cleanly toward stimulus). */
  reactTo?: ShotSubjectInput;
  /** Shot tightness preset (`"mcu"` | `"cu"`, default `"cu"`). */
  tightness?: "mcu" | "cu";
};

export type PovShotConfig = ShotClipTimingOptions & {
  /** Character whose eyes anchor the POV camera. */
  viewer: ShotSubjectInput;
  /** Target or world look destination viewed from `viewer` eyes. */
  lookAt: ShotSubjectInput;
  /** Forward clearance in front of viewer face (`default 0.18m` so hair/head does not clip near plane). */
  eyeForwardOffset?: number;
  fov?: number;
  rollDeg?: number;
  aperture?: number;
  maxBlur?: number;
};

export type AngleShotConfig = BaseFramingShotConfig & {
  /** Effect strength in `[0..1]` scaling pitch/roll intensity (`default 0.75`). */
  intensity?: number;
  /** Tilt pitch override in degrees when applicable. */
  pitchDeg?: number;
};

export type SpecialRevealShotConfig = BaseFramingShotConfig & {
  /** Effect strength in `[0..1]` scaling framing drama and built-in subtle motion (`default 0.75`). */
  intensity?: number;
  /** Optional subtle push-in/reveal dolly travel distance (`meters`). */
  revealMoveDistance?: number;
  /** Optional silhouette/sky pitch drop (`meters`). */
  horizonDrop?: number;
};

function isCharacterDescriptor(input: ShotSubjectInput): input is ShotCharacterDescriptor {
  return (
    typeof input === "object" &&
    input !== null &&
    !Array.isArray(input) &&
    !("kind" in input)
  );
}

/**
 * Resolves full character anatomical anchors (`root`, `head`, `chest`, `pelvis`, `feet`, `yaw`, `height`)
 * deterministically at any timestamp `globalTime`, reusing Phase 4 `resolveActorHeadWorldPos` when a rig
 * or physics sample is available and falling back safely if any input is missing.
 */
export function resolveShotCharacter(
  input: ShotSubjectInput | null | undefined,
  globalTime: number,
  fallbackPos: Vec3Tuple = DEFAULT_CAMERA_POSE.target,
): ResolvedShotCharacter {
  const defaultH = 2.05;
  if (!input) {
    return {
      rootPos: [...fallbackPos],
      headPos: [fallbackPos[0], fallbackPos[1] + 0.62, fallbackPos[2]],
      chestPos: [fallbackPos[0], fallbackPos[1] + 0.25, fallbackPos[2]],
      pelvisPos: [...fallbackPos],
      feetPos: [fallbackPos[0], fallbackPos[1] - 1.0, fallbackPos[2]],
      yaw: 0,
      height: defaultH,
      shoulderWidth: defaultH * 0.44,
    };
  }

  if (!isCharacterDescriptor(input)) {
    const pos = resolveCameraTarget(input, globalTime, fallbackPos);
    const h = defaultH;
    return {
      rootPos: [...pos],
      headPos: [pos[0], pos[1] + 0.28, pos[2]],
      chestPos: [pos[0], pos[1] - 0.12, pos[2]],
      pelvisPos: [pos[0], pos[1] - 0.55, pos[2]],
      feetPos: [pos[0], pos[1] - 1.25, pos[2]],
      yaw: 0,
      height: h,
      shoulderWidth: h * 0.44,
    };
  }

  const sample = input.getSample ? input.getSample(globalTime) : undefined;
  const yaw = input.getYaw
    ? input.getYaw(globalTime)
    : sample
      ? sample.yaw
      : input.rig
        ? input.rig.root.rotation.y
        : 0;

  let rootPos: Vec3Tuple;
  if (sample) {
    rootPos = [sample.pos[0], sample.pos[1], sample.pos[2]];
  } else if (input.position) {
    rootPos = resolveCameraTarget(input.position, globalTime, fallbackPos);
  } else if (input.rig) {
    rootPos = [
      input.rig.root.position.x,
      input.rig.root.position.y,
      input.rig.root.position.z,
    ];
  } else {
    rootPos = [...fallbackPos];
  }

  // Infer character vertical scale cleanly from rig rest pelvis height when present
  const rigRestPelvis = input.rig ? Math.max(0.5, input.rig.restPelvisY) : 0.96;
  const estHeight =
    input.height && Number.isFinite(input.height) && input.height > 0.3
      ? input.height
      : input.rig
        ? Math.max(1.4, rigRestPelvis * 2.15)
        : defaultH;
  const shoulderWidth = input.shoulderWidth ?? estHeight * 0.44;

  let headPos: Vec3Tuple;
  if (input.headPosition) {
    headPos = resolveCameraTarget(input.headPosition, globalTime, rootPos);
  } else if (input.headOffsetY !== undefined) {
    headPos = [rootPos[0], rootPos[1] + input.headOffsetY, rootPos[2]];
  } else if (sample || input.rig) {
    const hp = resolveActorHeadWorldPos(sample, input.rig);
    headPos = [hp[0], hp[1], hp[2]];
  } else {
    headPos = [rootPos[0], rootPos[1] + estHeight * 0.80, rootPos[2]];
  }

  const pelvisY =
    input.pelvisOffsetY !== undefined
      ? rootPos[1] + input.pelvisOffsetY
      : sample?.mode === "ragdoll" && sample.ragdollPose
        ? sample.ragdollPose.pelvisWorldPos[1]
        : rootPos[1] + (input.rig ? input.rig.restPelvisY : estHeight * 0.47);

  const chestY =
    input.chestOffsetY !== undefined
      ? rootPos[1] + input.chestOffsetY
      : pelvisY + (headPos[1] - pelvisY) * 0.56;

  const feetY =
    sample?.mode === "ragdoll" && sample.ragdollPose
      ? Math.max(0, pelvisY - 0.15)
      : rootPos[1];

  return {
    rootPos,
    headPos,
    chestPos: [rootPos[0], chestY, rootPos[2]],
    pelvisPos: [rootPos[0], pelvisY, rootPos[2]],
    feetPos: [rootPos[0], feetY, rootPos[2]],
    yaw: Number.isFinite(yaw) ? yaw : 0,
    height: estHeight,
    shoulderWidth,
  };
}

/** Selects the framing point on a resolved character given a semantic `ShotTargetPart`. */
export function selectCharacterAnchor(
  char: ResolvedShotCharacter,
  part: ShotTargetPart = "chest",
): Vec3Tuple {
  switch (part) {
    case "head":
      return [...char.headPos];
    case "pelvis":
      return [...char.pelvisPos];
    case "feet":
      return [...char.feetPos];
    case "full":
      return [
        (char.headPos[0] + char.feetPos[0]) * 0.5,
        char.feetPos[1] + (char.headPos[1] - char.feetPos[1]) * 0.54,
        (char.headPos[2] + char.feetPos[2]) * 0.5,
      ];
    case "chest":
    case "custom":
    default:
      return [...char.chestPos];
  }
}

/**
 * Computes distance from a camera with vertical `fovDeg` and `aspect` so a bounding box
 * of `(requiredHeightM, requiredWidthM)` fits comfortably without horizontal/vertical clipping.
 */
export function computeAspectAwareDistance(
  requiredHeightM: number,
  requiredWidthM: number,
  fovDeg: number,
  aspect: CameraAspectInfo,
): number {
  const safeFovRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(fovDeg, 12, 120));
  const tanHalfV = Math.max(0.05, Math.tan(safeFovRad * 0.5));
  const tanHalfH = Math.max(0.05, tanHalfV * Math.max(0.25, aspect.aspect));
  const distV = (Math.max(0.15, requiredHeightM) * 0.5) / tanHalfV;
  const distH = (Math.max(0.15, requiredWidthM) * 0.5) / tanHalfH;
  return Math.max(distV, distH);
}

export type ShotFramingPoseProvider = (
  aspect: CameraAspectInfo,
  globalTime: number,
  outPose: CameraPoseState,
) => CameraPoseState;
