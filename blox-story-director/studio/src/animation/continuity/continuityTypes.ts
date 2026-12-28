import type {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotClip,
  ShotCharacterDescriptor,
  Vec3Tuple,
} from "../camera";
import type { CompositionSolveResult } from "../composition";
import type {
  ActionInteractionEvent,
  DialogueEvent,
  DirectingDecision,
  DirectingShotFamily,
} from "../directing";
import type { FacialController } from "../facial/facialController";

export type LineSide = "positive" | "negative" | "on_axis";

export type CrossingMode =
  | "preserve_side"
  | "allow_crossing"
  | "crossing_transition"
  | "reestablish_axis";

export type ScreenHorizontalSide = "left" | "center" | "right";

export type ScreenMoveDirection =
  | "left_to_right"
  | "right_to_left"
  | "toward_camera"
  | "away_from_camera"
  | "stationary";

export type EyelineDirection =
  | "looking_right"
  | "looking_left"
  | "looking_at_camera"
  | "looking_away";

export type ContinuityCharacterInput = ShotCharacterDescriptor & {
  id: string;
  role?: "protagonist" | "partner" | "antagonist" | "supporting";
  facialCtl?: FacialController;
  partnerId?: string;
};

export type ExplicitCrossingInstruction = {
  id: string;
  time: number;
  endTime?: number;
  mode: CrossingMode;
  /** Optional explicit destination side (`"flip"` reverses the currently established side). */
  targetSide?: "positive" | "negative" | "flip";
  actorAId?: string;
  actorBId?: string;
  reason?: string;
};

export type DirectionChangeEvent = {
  id?: string;
  actorId: string;
  time: number;
  endTime?: number;
  description?: string;
};

export type ContinuitySettings = {
  enforce180DegreeRule: boolean;
  enforceScreenDirection: boolean;
  enforceEyelineMatching: boolean;
  defaultCrossingMode: CrossingMode;
  /** Perpendicular distance within which camera sits `"on_axis"` (`meters`, default `0.28`). */
  nearAxisThresholdM: number;
  /** Character world speed threshold to treat character as moving (`m/s`, default `0.22`). */
  movingSpeedThreshold: number;
  /** Minimum character separation before triggering temporal/facing axis fallback (`meters`, default `0.28`). */
  degenerateAxisMinDistM: number;
  /** Exempt intentional hero/villain/silhouette reveals and wide establishing resets from forced mirroring (`default true`). */
  respectRevealExemptions: boolean;
};

export const DEFAULT_CONTINUITY_SETTINGS: ContinuitySettings = {
  enforce180DegreeRule: true,
  enforceScreenDirection: true,
  enforceEyelineMatching: true,
  defaultCrossingMode: "preserve_side",
  nearAxisThresholdM: 0.28,
  movingSpeedThreshold: 0.22,
  degenerateAxisMinDistM: 0.28,
  respectRevealExemptions: true,
};

export type InteractionAxisState = {
  actorAId: string;
  actorBId: string;
  anchorA: Vec3Tuple;
  anchorB: Vec3Tuple;
  midpoint: Vec3Tuple;
  axisDirXZ: [number, number];
  /** Left-hand normal `[-axisDirZ, axisDirX]` defining the `"positive"` side of the line of action. */
  normalXZ: [number, number];
  axisLengthM: number;
  isDegenerate: boolean;
  usedFallbackAxis: boolean;
  cameraSide: LineSide;
  signedOffsetM: number;
  screenOrder: "A_left_B_right" | "B_left_A_right" | "overlapping";
};

export type CharacterContinuitySnapshot = {
  id: string;
  position: Vec3Tuple;
  headPos: Vec3Tuple;
  chestPos: Vec3Tuple;
  yaw: number;
  facingDirWorld: Vec3Tuple;
  velocityWorld: Vec3Tuple;
  speed: number;
  isMoving: boolean;
  screenU: number;
  screenV: number;
  screenSide: ScreenHorizontalSide;
  screenMoveDirection: ScreenMoveDirection;
  eyelineDirection: EyelineDirection;
  screenGazeX: number;
  gazeSource: "facial_controller" | "interaction_partner" | "facing_yaw_fallback";
};

export type EyelineMatchResult = {
  consistent: boolean;
  speakerId: string | null;
  listenerId: string | null;
  speakerGaze: EyelineDirection | null;
  listenerGaze: EyelineDirection | null;
  usedFallback: boolean;
  reason: string;
};

export type ScreenDirectionTransitionCheck = {
  consistent: boolean;
  actorId: string | null;
  prevDirection: ScreenMoveDirection | null;
  nextDirection: ScreenMoveDirection | null;
  genuineWorldTurn: boolean;
  reason: string;
};

export type ContinuityCorrectionStrategy =
  | "none"
  | "mirror_across_axis"
  | "preserve_side_reposition"
  | "crossing_transition_blend"
  | "reestablish_axis_accepted"
  | "reveal_exempted"
  | "unresolved_fallback";

export type ShotBoundaryDiagnostic = {
  clipIndex: number;
  prevClipId: string | null;
  nextClipId: string;
  boundaryTime: number;
  prevShotFamily: DirectingShotFamily | string | null;
  nextShotFamily: DirectingShotFamily | string;
  axisActors: [string, string] | null;
  prevSide: LineSide | null;
  nextSideBefore: LineSide;
  nextSideAfter: LineSide;
  crossingDetected: boolean;
  crossingAuthorized: boolean;
  crossingModeApplied: CrossingMode;
  screenDirectionCheck: ScreenDirectionTransitionCheck;
  eyelineCheck: EyelineMatchResult;
  violationDetected: boolean;
  violationReasons: string[];
  correctionStrategy: ContinuityCorrectionStrategy;
  correctionApplied: boolean;
  correctionSucceeded: boolean;
  usedFallback: boolean;
  reason: string;
};

export type ContinuityTimelineClipRule = {
  clipId: string;
  start: number;
  end: number;
  requiredSide: LineSide | null;
  axisActors: [string, string] | null;
  crossingMode: CrossingMode;
  mirrorEnabled: boolean;
  isRevealExempt: boolean;
  strategy: ContinuityCorrectionStrategy;
  reason: string;
};

export type ContinuitySolveSequenceInput = {
  cameraClips: readonly CameraShotClip[];
  decisions?: readonly DirectingDecision[];
  characters: readonly ContinuityCharacterInput[];
  dialogue?: readonly DialogueEvent[];
  interactions?: readonly ActionInteractionEvent[];
  crossingInstructions?: readonly ExplicitCrossingInstruction[];
  directionChanges?: readonly DirectionChangeEvent[];
  sceneDuration?: number;
  aspect?: CameraAspectInfo;
  settings?: Partial<ContinuitySettings>;
};

export type ContinuityInstantInspection = {
  time: number;
  activeClipId: string | null;
  activeShotFamily: string | null;
  axis: InteractionAxisState | null;
  characters: CharacterContinuitySnapshot[];
  requiredSide: LineSide | null;
  crossingMode: CrossingMode;
  correctionStrategy: ContinuityCorrectionStrategy;
  correctionApplied: boolean;
  reason: string;
};

export type ContinuitySolveResult = {
  settings: ContinuitySettings;
  aspect: CameraAspectInfo;
  cameraClips: CameraShotClip[];
  clipRules: ContinuityTimelineClipRule[];
  diagnostics: ShotBoundaryDiagnostic[];
  violationCount: number;
  correctionCount: number;
  inspectBoundary: (time: number, toleranceSec?: number) => ShotBoundaryDiagnostic | null;
  inspectAt: (time: number) => ContinuityInstantInspection;
  formatSummary: () => string;
};

export type UnifiedDirectedFrameResult = {
  time: number;
  decision: DirectingDecision | null;
  originalPose: CameraPoseState;
  continuityPose: CameraPoseState;
  correctedPose: CameraPoseState;
  continuityApplied: boolean;
  continuityInspection: ContinuityInstantInspection | null;
  compositionApplied: boolean;
  compositionResult: CompositionSolveResult | null;
};
