import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import type { WorldVec3 } from "../actions/actionTypes";
import type { TalkStyle } from "../actions/talking";
import type { PointDirection } from "../actions/pointing";
import type { CharacterAnimationController } from "../core/animationController";
import type { EmotionController } from "../emotions/emotionController";
import type { EmotionName } from "../emotions/emotionPoses";
import type { FacialController } from "../facial/facialController";
import type { FacialExpressionName } from "../facial/expressions";

export type ActorSampleResolver = (t: number) => BakedActorSample | null;

export type InteractionParticipant = {
  id: string;
  rig: R15Rig;
  animCtl: CharacterAnimationController;
  emotionCtl?: EmotionController;
  facialCtl?: FacialController;
  getSample?: ActorSampleResolver;
};

export type TalkAndListenInstruction = {
  id?: string;
  speakerId: string;
  listenerId: string;
  start: number;
  duration: number;
  dialogue?: string;
  talkStyle?: TalkStyle;
  speakerEmotion?: EmotionName;
  listenerEmotion?: EmotionName;
  speakerFace?: FacialExpressionName;
  listenerFace?: FacialExpressionName;
  /** Listener nods periodically while listening (`default: true`). */
  listenerNods?: boolean;
  /** Listener listens with relaxed/crossed/hips posture (`default: "neutral"`). */
  listenerPosture?: "neutral" | "arms_crossed" | "hands_on_hips";
};

export type PointAndLookInstruction = {
  id?: string;
  pointerId: string;
  observerId: string;
  start: number;
  duration: number;
  direction?: PointDirection;
  targetWorld?: WorldVec3;
  dialogue?: string;
  /** Delay before observer finishes glancing at pointer and looks toward pointed world target (`default: 0.28s`). */
  observerReactionDelay?: number;
  observerFace?: FacialExpressionName;
  observerEmotion?: EmotionName;
};

export type ApproachAndReactInstruction = {
  id?: string;
  approacherId: string;
  reactorId: string;
  start: number;
  duration: number;
  /** Triggers reactor wave, startle, flinch, or look reaction smoothly around `reactAt` (or auto-proximity threshold). */
  reactAt?: number;
  /** Distance threshold in meters if `reactAt` omitted and physics samples are provided (`default: 2.35m`). */
  triggerDistanceM?: number;
  reactionType?: "happy_wave" | "startle" | "flinch" | "look_only";
  reactorEmotion?: EmotionName;
  reactorFace?: FacialExpressionName;
  approacherDialogue?: string;
  reactorDialogue?: string;
};

export type ComfortHugInstruction = {
  id?: string;
  comforterId: string;
  recipientId: string;
  start: number;
  duration: number;
  comforterDialogue?: string;
  recipientDialogue?: string;
  comforterEmotion?: EmotionName;
  recipientEmotionBefore?: EmotionName;
  recipientEmotionDuring?: EmotionName;
};

export type ArgueAndFlinchInstruction = {
  id?: string;
  aggressorId: string;
  targetId: string;
  start: number;
  duration: number;
  aggressorLine?: string;
  targetReplyLine?: string;
  /** Specific timestamp when sharp shout/shove causes opponent flinch (`default: start + duration * 0.48`). */
  flinchAt?: number;
  usePush?: boolean;
};

export type FallAndConcernInstruction = {
  id?: string;
  victimId: string;
  helperId: string;
  start: number;
  duration: number;
  /** Explicit fall reaction timestamp; if omitted, monitors live physics `falling/ragdoll/stumbling` state when available. */
  fallAt?: number;
  helperDialogue?: string;
  victimDialogue?: string;
};

export type HandshakeInstruction = {
  id?: string;
  actorAId: string;
  actorBId: string;
  start: number;
  duration: number;
  dialogueA?: string;
  dialogueB?: string;
};
