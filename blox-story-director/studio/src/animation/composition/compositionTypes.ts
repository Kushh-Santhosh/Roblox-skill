import type { StaticEnvColliderSpec } from "../../envColliders";
import type {
  CameraAspectInfo,
  CameraPoseState,
  ShotSubjectInput,
  Vec3Tuple,
} from "../camera";
import type {
  CameraCollisionDiagnostic,
  CameraCollisionSettings,
  CameraOcclusionDiagnostic,
  DynamicOccludingCharacter,
} from "../camera/cameraCollision";

export type CompositionAnchorPreset =
  | "center"
  | "left_third"
  | "right_third"
  | "upper_third"
  | "lower_third"
  | "upper_left"
  | "upper_right"
  | "lower_left"
  | "lower_right";

export type NormalizedScreenPoint = {
  /** Normalized `[0..1]` horizontal screen coord (`0` = left edge, `1` = right edge). */
  u: number;
  /** Normalized `[0..1]` vertical screen coord (`0` = top edge, `1` = bottom edge). */
  v: number;
};

export type CompositionAnchorTarget = CompositionAnchorPreset | NormalizedScreenPoint;

export type CompositionSubjectRole = "primary" | "secondary" | "object" | "background";

export type CompositionFramingPart = "head" | "chest" | "pelvis" | "full" | "custom";

export type CompositionSubjectSpec = {
  id: string;
  role: CompositionSubjectRole;
  target: ShotSubjectInput;
  /** Anatomical region targeted for screen positioning (default `"head"` for primary/secondary, `"custom"` for objects). */
  focusPart?: CompositionFramingPart;
  /** Relative visibility priority (`default`: primary `1.0`, secondary `0.75`, object `0.7`, background `0.25`). */
  priority?: number;
  /** Desired screen-space anchor (e.g. `"left_third"`, `"right_third"`, `"center"`, `"upper_right"`, or `{ u, v }`). */
  desiredAnchor?: CompositionAnchorTarget;
  /** Enforce keeping subject safely inside `[safeMarginX..1-safeMarginX]` x `[safeMarginY..1-safeMarginY]` (default `true` for non-background). */
  keepInsideFrame?: boolean;
  /** Enforce headroom checks on head top crown for characters (default `true` for characters). */
  preserveHeadroom?: boolean;
  /** Bias horizontal screen anchor away from character gaze side so dialogue eye-lines breathe (default `true`). */
  preserveLookRoom?: boolean;
  /** Explicit world radius for important objects when not an R15 character (`default 0.32m`). */
  objectRadius?: number;
  /** Explicit world height for important objects (`default 0.45m`). */
  objectHeight?: number;
};

export type CompositionWeights = {
  mainVisibility: number;
  secondaryVisibility: number;
  headroom: number;
  screenPosition: number;
  subjectScale: number;
  negativeSpace: number;
  lookRoom: number;
};

export type CompositionSolveSettings = {
  enableRuleOfThirds: boolean;
  enableHeadroom: boolean;
  enableLookRoom: boolean;
  enableLeadRoom: boolean;
  enableBalancedTwoShot: boolean;
  enableOcclusionChecks: boolean;
  enableCollisionAvoidance: boolean;
  /** Normalized horizontal inset `[0..0.4]` kept clear of screen edges (default `0.075`). */
  safeMarginX: number;
  /** Normalized vertical inset `[0..0.4]` kept clear of top/bottom edges (default `0.07`). */
  safeMarginY: number;
  /** Minimum headroom gap between character head top and top of frame (`default 0.06`). */
  minHeadroomFraction: number;
  /** Maximum comfortable headroom gap for non-wide shots (`default 0.38`). */
  maxHeadroomFraction: number;
  /** Minimum target screen-height fraction for main subject visibility (`default 0.14`). */
  minSubjectScreenHeight: number;
  /** Maximum target screen-height fraction before subject feels uncomfortably cropped (`default 0.86`). */
  maxSubjectScreenHeight: number;
  /** Maximum camera world shift left/right (`meters`, default `1.25`). */
  maxLateralAdjustM: number;
  /** Maximum camera vertical shift up/down (`meters`, default `0.75`). */
  maxVerticalAdjustM: number;
  /** Maximum camera pull-back / push-in (`meters`, default `1.8`). */
  maxDistanceAdjustM: number;
  /** Maximum look-at target shift (`meters`, default `0.95`). */
  maxTargetShiftM: number;
  /** Temporal probe window (seconds) to distinguish brief secondary grazes from real occlusions (default `0.25s`). */
  occlusionHysteresisSec: number;
  /** Physics collision & occlusion settings. */
  collision: Partial<CameraCollisionSettings>;
  /** Weighted scoring parameters. */
  weights: CompositionWeights;
};

export const DEFAULT_COMPOSITION_SETTINGS: CompositionSolveSettings = {
  enableRuleOfThirds: true,
  enableHeadroom: true,
  enableLookRoom: true,
  enableLeadRoom: true,
  enableBalancedTwoShot: true,
  enableOcclusionChecks: true,
  enableCollisionAvoidance: true,
  safeMarginX: 0.075,
  safeMarginY: 0.07,
  minHeadroomFraction: 0.065,
  maxHeadroomFraction: 0.38,
  minSubjectScreenHeight: 0.14,
  maxSubjectScreenHeight: 0.86,
  maxLateralAdjustM: 1.25,
  maxVerticalAdjustM: 0.75,
  maxDistanceAdjustM: 1.8,
  maxTargetShiftM: 0.95,
  occlusionHysteresisSec: 0.25,
  collision: {
    collisionRadius: 0.24,
    padding: 0.1,
    minTargetDistance: 0.55,
    minFloorClearance: 0.22,
  },
  weights: {
    mainVisibility: 4.5,
    secondaryVisibility: 2.6,
    headroom: 2.4,
    screenPosition: 1.5,
    subjectScale: 1.1,
    negativeSpace: 0.8,
    lookRoom: 1.0,
  },
};

export type SubjectScreenProjection = {
  id: string;
  role: CompositionSubjectRole;
  priority: number;
  worldAnchor: Vec3Tuple;
  worldHeadTop: Vec3Tuple;
  worldFeet: Vec3Tuple;
  facingDirWorld: Vec3Tuple;
  /** Normalized `[0..1]` anchor coordinates (`u=0.5, v=0.5` is frame center). */
  screenAnchor: NormalizedScreenPoint;
  /** Normalized `[0..1]` vertical position of top of head (`<0` means head cropped!). */
  headTopV: number;
  /** Normalized `[0..1]` vertical position of feet/base (`>1` means cropped bottom). */
  feetV: number;
  /** Estimated vertical fraction of frame height occupied by subject `[0..~2]`. */
  screenHeightFraction: number;
  /** Horizontal gaze direction sign in screen space (`+1` looking right, `-1` looking left, `0` toward/away from camera). */
  screenGazeX: number;
  inFrontOfCamera: boolean;
  insideFrame: boolean;
  insideSafeMargins: boolean;
  edgeViolationAmount: number;
  headroomError: number;
  anchorError: number;
  desiredScreenAnchor: NormalizedScreenPoint;
};

export type CompositionErrorMetrics = {
  totalScore: number;
  meanAnchorError: number;
  headroomError: number;
  edgeViolationError: number;
  scaleError: number;
  lookRoomError: number;
  allRequiredInsideFrame: boolean;
  anyHeadCropped: boolean;
};

export type CompositionSolveInput = {
  cameraPose: CameraPoseState;
  subjects: readonly CompositionSubjectSpec[];
  environmentColliders?: readonly StaticEnvColliderSpec[];
  /** Optional all scene characters for dynamic character-to-character occlusion checks. */
  sceneCharacters?: readonly DynamicOccludingCharacter[];
  /** Absolute timeline timestamp (seconds). Statelessly evaluates targets and hysteresis. */
  time: number;
  /** Optional aspect override (otherwise solver instance's configured aspect applies). */
  aspect?: CameraAspectInfo;
  /** Optional override settings for this solve call. */
  settings?: Partial<CompositionSolveSettings>;
  /** Optional shot label hint (`"two_shot"`, `"close_up"`, `"ots_left"`, etc.) from Phase 5C/5D. */
  shotHint?: string;
};

export type CompositionSolveResult = {
  aspect: CameraAspectInfo;
  originalPose: CameraPoseState;
  correctedPose: CameraPoseState;
  projections: SubjectScreenProjection[];
  initialMetrics: CompositionErrorMetrics;
  finalMetrics: CompositionErrorMetrics;
  collision: CameraCollisionDiagnostic;
  occlusion: CameraOcclusionDiagnostic;
  allImportantVisible: boolean;
  adjustmentMagnitudeM: number;
  targetShiftM: number;
  adjustmentReason: string;
};
