import type { EmotionController } from "../emotions/emotionController";
import type { EmotionName } from "../emotions/emotionPoses";
import type { FacialController } from "../facial/facialController";
import type {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotClip,
  CameraTransitionType,
  ShotCharacterDescriptor,
  Vec3Tuple,
} from "../camera";
import type { StaticEnvColliderSpec } from "../../envColliders";
import type {
  CompositionSolveResult,
  CompositionSolveSettings,
  CompositionSubjectSpec,
} from "../composition/compositionTypes";
import type {
  ContinuityInstantInspection,
  ContinuitySettings,
  ContinuitySolveResult,
  DirectionChangeEvent,
  ExplicitCrossingInstruction,
} from "../continuity/continuityTypes";

export type DirectingShotFamily =
  | "extreme_wide"
  | "wide"
  | "full"
  | "medium_full"
  | "medium"
  | "medium_close_up"
  | "close_up"
  | "extreme_close_up"
  | "ots_left"
  | "ots_right"
  | "dialogue"
  | "speaker_cu"
  | "listener_cu"
  | "two_shot"
  | "reaction_cu"
  | "pov"
  | "low_angle"
  | "high_angle"
  | "dutch_angle"
  | "hero"
  | "villain_reveal"
  | "entrance"
  | "silhouette"
  | "emotional_cu"
  | "track_front"
  | "track_side";

export type DirectingMovementFlavor =
  | "none"
  | "push_in"
  | "pull_out"
  | "crane_up"
  | "orbit"
  | "handheld"
  | "track_front"
  | "track_side"
  | "pan_to_target";

export type DialogueTone =
  | "casual"
  | "emotional"
  | "tense"
  | "confrontational"
  | "intimate";

export type ActionEventKind =
  | "entrance"
  | "approach"
  | "turn"
  | "point"
  | "hug"
  | "handshake"
  | "argue"
  | "flinch"
  | "fall"
  | "knockback"
  | "ragdoll"
  | "recover"
  | "object_interaction"
  | "discovery"
  | "reveal";

export type StoryBeatKind =
  | "establishing"
  | "introduction"
  | "dialogue"
  | "discovery"
  | "suspicion"
  | "conflict"
  | "escalation"
  | "surprise"
  | "emotional_reveal"
  | "climax"
  | "resolution";

export type DirectingCharacterInput = ShotCharacterDescriptor & {
  id: string;
  role?: "protagonist" | "partner" | "antagonist" | "supporting";
  /** Optional Phase 4D controller inspected deterministically for emotion trends when inline event emotion is omitted. */
  emotionCtl?: EmotionController;
  /** Optional Phase 4E facial controller reference. */
  facialCtl?: FacialController;
  /** Optional neutral/base fallback emotion (`default: "neutral"`). */
  defaultEmotion?: EmotionName;
};

export type DialogueListenerReactionHint = {
  /** Timestamp when listener reaction peaks (defaults around 58% through dialogue). */
  at?: number;
  /** Desired reaction window duration in seconds (default `1.35`). */
  duration?: number;
  emotion?: EmotionName;
  intensity?: number;
  importance?: number;
  targetId?: string;
};

export type DialogueEvent = {
  id?: string;
  start: number;
  end: number;
  speakerId: string;
  listenerId?: string;
  text?: string;
  tone?: DialogueTone;
  emotion?: EmotionName;
  /** Normalized `[0..1]` emotion strength (`undefined` falls back cleanly to neutral 0). */
  emotionIntensity?: number;
  /** Event narrative importance `[0..1]` (`default: 0.55`). */
  importance?: number;
  /** Optional embedded listener reaction moment within or right at the end of this line. */
  listenerReaction?: DialogueListenerReactionHint;
  /** Optional manual shot family preference for this line. */
  preferShot?: DirectingShotFamily;
};

export type ActionInteractionEvent = {
  id?: string;
  kind: ActionEventKind;
  start: number;
  end?: number;
  duration?: number;
  actorId: string;
  targetId?: string;
  worldTarget?: Vec3Tuple;
  emotion?: EmotionName;
  intensity?: number;
  importance?: number;
  preferShot?: DirectingShotFamily;
  description?: string;
};

export type StoryBeatEvent = {
  id?: string;
  kind: StoryBeatKind;
  start: number;
  end: number;
  primaryCharacterId?: string;
  secondaryCharacterId?: string;
  preferredShot?: DirectingShotFamily;
  preferredMovement?: DirectingMovementFlavor;
  emotionalIntensity?: number;
  priority?: number;
  transitionType?: CameraTransitionType;
  transitionDuration?: number;
};

export type DirectingSettings = {
  /** Minimum shot hold before cutting unless overridden by high importance (default `1.1s`). */
  minimumShotDuration: number;
  /** Maximum hold before breaking long static stretches cleanly (default `4.5s`). */
  maximumShotDuration: number;
  /** Default smooth transition duration between shots (default `0.42s`). */
  defaultTransitionDuration: number;
  /** Minimum importance/intensity for listener reactions to pull camera off speaker (default `0.55`). */
  reactionShotThreshold: number;
  /** Minimum emotional intensity required for `emotional_cu` (default `0.68`). */
  emotionalCloseUpThreshold: number;
  /** Importance threshold `[0..1]` allowing urgent cuts sooner than `minimumShotDuration` (default `0.78`). */
  cutImportanceThreshold: number;
  /** Prefer balanced two-shots for low-stakes casual banter opening/segments (default `true`). */
  preferTwoShotForCasualDialogue: boolean;
  /** Enable cutting to listener reactions when reactions occur (default `true`). */
  enableListenerReactions: boolean;
  /** Allow emotions to modulate framing tightness, pacing & subtle motion (default `true`). */
  enableEmotionAwareDirecting: boolean;
  /** Allow physical interactions & physics state to guide camera coverage (default `true`). */
  enableActionAwareDirecting: boolean;
  /** Long single-line duration above which alternating coverage/reaction triggers cleanly (default `3.2s`). */
  longDialogueSplitDuration: number;
  /** Safety cap on handheld/movement intensity `[0..1]` so emotions stay subtle (default `0.75`). */
  maxMovementIntensity: number;
  /** Add an establishing opening shot if `t=0` has no higher-priority explicit beat (default `true`). */
  allowOpeningEstablishing: boolean;
};

export const DEFAULT_DIRECTING_SETTINGS: DirectingSettings = {
  minimumShotDuration: 1.1,
  maximumShotDuration: 4.5,
  defaultTransitionDuration: 0.42,
  reactionShotThreshold: 0.55,
  emotionalCloseUpThreshold: 0.68,
  cutImportanceThreshold: 0.78,
  preferTwoShotForCasualDialogue: true,
  enableListenerReactions: true,
  enableEmotionAwareDirecting: true,
  enableActionAwareDirecting: true,
  longDialogueSplitDuration: 4.2,
  maxMovementIntensity: 0.75,
  allowOpeningEstablishing: true,
};

export type DirectingPreferences = {
  dialogueCoverage?: "auto" | "ots" | "dialogue" | "two_shot";
  otsSide?: "left" | "right";
  disallowedShots?: readonly DirectingShotFamily[];
  maxRollDeg?: number;
};

export type DirectingSceneInput = {
  characters: readonly DirectingCharacterInput[];
  dialogue?: readonly DialogueEvent[];
  interactions?: readonly ActionInteractionEvent[];
  storyBeats?: readonly StoryBeatEvent[];
  sceneDuration: number;
  settings?: Partial<DirectingSettings>;
  preferences?: DirectingPreferences;
};

/** Stage A Output: Snapshot summarizing all active scene semantics during `[start, end)`. */
export type SceneMomentAnalysis = {
  start: number;
  end: number;
  midTime: number;
  duration: number;
  speakerId: string | null;
  listenerId: string | null;
  dialogueId: string | null;
  dialogueTone: DialogueTone | null;
  isLongDialogueSpan: boolean;
  dialogueElapsed: number;
  dialogueTotal: number;
  listenerReactionActive: boolean;
  listenerReactionEmotion: EmotionName | null;
  listenerReactionIntensity: number;
  actionKind: ActionEventKind | null;
  actionActorId: string | null;
  actionTargetId: string | null;
  actionWorldTarget: Vec3Tuple | null;
  actionSubPhase: "lead" | "peak" | "target_reveal" | "recovery" | null;
  actionId: string | null;
  beatKind: StoryBeatKind | null;
  beatId: string | null;
  beatPrimaryId: string | null;
  beatSecondaryId: string | null;
  beatPreferredShot: DirectingShotFamily | null;
  beatPreferredMovement: DirectingMovementFlavor | null;
  dominantEmotion: EmotionName;
  emotionIntensity: number;
  importance: number;
  physicsRagdollActorIds: string[];
  physicsMovingActorIds: string[];
};

/** Stage B Output: Explicit camera directing decision ready for Phase 5A–5C compilation. */
export type DirectingDecision = {
  id: string;
  start: number;
  end: number;
  duration: number;
  shotType: DirectingShotFamily;
  primarySubjectId: string;
  secondarySubjectId: string | null;
  worldTarget: Vec3Tuple | null;
  movementFlavor: DirectingMovementFlavor;
  movementIntensity: number;
  transitionType: CameraTransitionType;
  transitionDuration: number;
  priority: number;
  importance: number;
  emotion: EmotionName;
  emotionIntensity: number;
  reason: string;
  triggerSource: "story_beat" | "dialogue" | "listener_reaction" | "action" | "establishing" | "hold";
  triggerId: string | null;
};

/** Stage C Output: Full inspectable plan + Phase 5A–5C `CameraShotClip[]`. */
export type DirectingPlan = {
  aspect: CameraAspectInfo;
  settings: DirectingSettings;
  analyses: SceneMomentAnalysis[];
  decisions: DirectingDecision[];
  cameraClips: CameraShotClip[];
  inspectAt: (t: number) => DirectingDecision | null;
  formatSummary: () => string;
};

/** Optional Phase 5E evaluation configuration when opting in to composition & collision refinement. */
export type DirectingCompositionOptions = {
  enabled?: boolean;
  environmentColliders?: readonly StaticEnvColliderSpec[];
  importantObjects?: readonly CompositionSubjectSpec[];
  settings?: Partial<CompositionSolveSettings>;
};

export type DirectedFrameEvaluation = {
  time: number;
  decision: DirectingDecision | null;
  originalPose: CameraPoseState;
  correctedPose: CameraPoseState;
  compositionApplied: boolean;
  compositionResult: CompositionSolveResult | null;
};

/** Optional Phase 5F spatial continuity & 180-degree rule configuration. */
export type DirectingContinuityOptions = {
  enabled?: boolean;
  crossingInstructions?: readonly ExplicitCrossingInstruction[];
  directionChanges?: readonly DirectionChangeEvent[];
  settings?: Partial<ContinuitySettings>;
};

export type UnifiedDirectedEvaluation = DirectedFrameEvaluation & {
  continuityPose: CameraPoseState;
  continuityApplied: boolean;
  continuityInspection: ContinuityInstantInspection | null;
  continuityResult: ContinuitySolveResult | null;
};
