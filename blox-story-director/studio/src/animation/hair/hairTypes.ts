import type * as THREE from "three";
import type { Vec3Tuple } from "../camera/cameraTypes";

export type HairStylePreset =
  | "short_layered"
  | "medium_tousled"
  | "long_layered"
  | "spiky_hero"
  | "messy_fringe"
  | "side_parted"
  | "curly_stylized";

export const ALL_HAIR_STYLE_PRESETS: readonly HairStylePreset[] = [
  "short_layered",
  "medium_tousled",
  "long_layered",
  "spiky_hero",
  "messy_fringe",
  "side_parted",
  "curly_stylized",
] as const;

export type HairWindConfig = {
  /** World-space normalized wind X direction. */
  directionX: number;
  /** World-space normalized wind Z direction. */
  directionZ: number;
  /** Steady wind speed in m/s (0 = calm). */
  speedMps: number;
  /** Peak gust multiplier (0..1.5, default 0.35). */
  gustAmplitude?: number;
  /** Gust oscillation frequency in Hz (default 0.65). */
  gustFrequencyHz?: number;
  /** Secondary flutter frequency multiplier (default 1.0). */
  turbulence?: number;
};

export type HairMotionConfig = {
  preset: HairStylePreset;
  /** Relative stiffness multiplier (`0.4..2.0`, higher = crisper settle, less lag). */
  stiffness?: number;
  /** Relative damping multiplier (`0.75..1.8`, higher = less overshoot). */
  damping?: number;
  /** Gravity response scale (default `1.0`). */
  gravityScale?: number;
  /** Optional environmental wind field. */
  wind?: HairWindConfig;
  /** Phase offset in seconds for de-syncing ambient breeze across characters. */
  characterSeed?: number;
};

export type HeadKinematicsSample = {
  /** World position of the head joint (`headJ` world origin) at timestamp `t`. */
  headPosition: Vec3Tuple;
  /** World orientation quaternion of `headJ` (`[x, y, z, w]`) at timestamp `t`. */
  headQuaternion: [number, number, number, number];
  /** Optional horizontal locomotion speed in m/s if known from character locomotion/physics. */
  locomotionSpeedMps?: number;
  /** Optional gait phase in radians if known; derived from vertical/horizontal bob when omitted. */
  stridePhaseRad?: number;
};

export type HairMotionSample = {
  time: number;
  headLinearVel: Vec3Tuple;
  headLinearAccel: Vec3Tuple;
  headYawVelRad: number;
  headPitchVelRad: number;
  headRollVelRad: number;
  strideAmplitude: number;
  strideWave: number;
  /** Filtered spring/drag deflection in head-local coordinates (+X right, +Y up, +Z face/front). */
  fringePitch: number;
  fringeRoll: number;
  fringeYaw: number;
  sideLeftPitch: number;
  sideLeftRoll: number;
  sideRightPitch: number;
  sideRightRoll: number;
  backUpperPitch: number;
  backUpperYaw: number;
  backUpperRoll: number;
  backLowerPitch: number;
  backLowerYaw: number;
  backLowerRoll: number;
  topAccentPitch: number;
  topAccentRoll: number;
  verticalBounceY: number;
  windMagnitude: number;
};

export type HeadMeasuredBounds = {
  center: Vec3Tuple;
  halfExtents: Vec3Tuple;
  min: Vec3Tuple;
  max: Vec3Tuple;
};

export type HairPivotGroupMap = {
  crown: THREE.Group;
  fringe: THREE.Group;
  sideLeft: THREE.Group;
  sideRight: THREE.Group;
  backUpper: THREE.Group;
  backLower: THREE.Group;
  topAccent: THREE.Group;
};

export type HairMeshStats = {
  preset: HairStylePreset;
  meshCount: number;
  strandCount: number;
  totalTriangles: number;
  legacyHiddenCount: number;
  sharedGeometryCount: number;
};

export type HairRigAttachmentOptions = {
  preset?: HairStylePreset;
  /** Explicit hex tint overriding GLB hair color detection. */
  colorHex?: string;
  /** Optional subtle specular highlight tint hex. */
  highlightColorHex?: string;
  stiffness?: number;
  damping?: number;
  wind?: HairWindConfig;
  characterSeed?: number;
  hideLegacyHair?: boolean;
  /** Optional shared geometry library; caller controls disposal of shared templates. */
  library?: HairGeometryLibraryLike;
  /** Optional torso collider clearance clamp (default `true`). */
  enableCollisionClamp?: boolean;
};

export type HairGeometryLibraryLike = {
  acquireStrandTexture(): THREE.DataTexture;
  releaseStrandTexture(): void;
  acquirePresetGeometries(
    preset: HairStylePreset,
    headScaleKey: string,
    headHalfExtents: Vec3Tuple,
  ): HairPresetGeometryBundle;
  releasePresetGeometries(cacheKey: string): void;
  getStats(): { activeBundles: number; activeTextures: number; refTotal: number };
  disposeAll(): void;
};

export type HairStrandPartRole =
  | "crown"
  | "fringe"
  | "sideLeft"
  | "sideRight"
  | "backUpper"
  | "backLower"
  | "topAccent";

export type HairGeometryPart = {
  role: HairStrandPartRole;
  name: string;
  geometry: THREE.BufferGeometry;
  localOffset: Vec3Tuple;
  localEuler: Vec3Tuple;
  isHighlightLayer?: boolean;
};

export type HairPresetGeometryBundle = {
  cacheKey: string;
  preset: HairStylePreset;
  headScaleKey: string;
  parts: readonly HairGeometryPart[];
  /** Default pivot local positions relative to head center `[0, 0, 0]`. */
  pivots: {
    fringe: Vec3Tuple;
    sideLeft: Vec3Tuple;
    sideRight: Vec3Tuple;
    backUpper: Vec3Tuple;
    backLowerRelativeToUpper: Vec3Tuple;
    topAccent: Vec3Tuple;
  };
};

export type CharacterHairRig = {
  readonly preset: HairStylePreset;
  readonly root: THREE.Group;
  readonly pivots: HairPivotGroupMap;
  readonly baseColorHex: string;
  applyMotionSample(sample: HairMotionSample): void;
  evaluateAndApply(
    sampleHeadAt: (time: number) => HeadKinematicsSample,
    time: number,
  ): HairMotionSample;
  setWind(wind: HairWindConfig | undefined): void;
  setVisible(visible: boolean): void;
  getStats(): HairMeshStats;
  dispose(): void;
};
