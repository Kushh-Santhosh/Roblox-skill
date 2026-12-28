import type { ActionEventKind, DirectingShotFamily, DirectingMovementFlavor, DialogueTone, StoryBeatKind } from "../animation/directing";
import type { EmotionName, EmotionSegmentSpec } from "../animation/emotions";

export type StorySourceRef = { documentId: string; startOffset?: number; endOffset?: number; line?: number; segmentId?: string };
export type StoryConfidence = { value: number; method: "human" | "model" | "rule"; modelId?: string };
export type StoryTiming = { start: number; end: number; provenance: "vo_alignment" | "explicit" | "planner_estimate"; confidence?: StoryConfidence };
export type StoryAspect = "portrait_9_16" | "landscape_16_9";

export type StoryScriptBlock =
  | { kind: "scene_marker"; id: string; label: string; location?: string; time?: string; flashback?: boolean; source: StorySourceRef }
  | { kind: "pause"; id: string; duration?: number; timing?: StoryTiming; source: StorySourceRef }
  | { kind: "narration"; id: string; text: string; timing?: StoryTiming; source: StorySourceRef }
  | { kind: "dialogue"; id: string; speakerText?: string; listenerText?: string; text: string; timing?: StoryTiming; source: StorySourceRef }
  | { kind: "stage_direction"; id: string; text: string; timing?: StoryTiming; source: StorySourceRef };

export type StoryInput = {
  id: string; title: string; locale: string; blocks: readonly StoryScriptBlock[];
  voiceover?: { duration?: number; words: readonly { start: number; end: number; text: string; speakerText?: string }[] };
  constraints?: { aspect?: StoryAspect; frameRate?: number; targetDuration?: number; durationRange?: { min: number; max: number } };
};

export type StoryDiagnostic = {
  severity: "error" | "warning" | "info"; code: string; message: string; path?: string;
  sourceRefs?: readonly StorySourceRef[]; relatedIds?: readonly string[];
};
export type StoryValidation = { valid: boolean; diagnostics: StoryDiagnostic[] };

export type CharacterClaim = { id: string; canonicalName: string; aliases?: readonly string[]; role?: "protagonist" | "partner" | "antagonist" | "supporting"; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence };
export type RelationshipClaim = { id: string; fromCharacterId: string; toCharacterId: string; kind: string; description?: string; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence };
export type EmotionClaim = { emotion: EmotionName; intensity: number; confidence: StoryConfidence };
export type StoryEventClaim =
  | { id: string; kind: "dialogue" | "narration"; speakerId?: string; listenerIds?: readonly string[]; text: string; timing?: StoryTiming; emotion?: EmotionClaim; tone?: DialogueTone; preferShot?: DirectingShotFamily; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence }
  | { id: string; kind: "action"; action: string; actorIds: readonly string[]; targetIds?: readonly string[]; timing?: StoryTiming; emotion?: EmotionClaim; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence }
  | { id: string; kind: "beat"; label: string; participantIds: readonly string[]; timing?: StoryTiming; preferredShot?: DirectingShotFamily; preferredMovement?: DirectingMovementFlavor; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence }
  | { id: string; kind: "pause"; duration: number; timing?: StoryTiming; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence };
export type SceneCueClaim = { id: string; afterBlockId: string; label: string; location?: string; time?: string; flashback?: boolean; sourceRefs: readonly StorySourceRef[]; confidence: StoryConfidence };
export type InterpretationDraft = { inputId: string; characters: readonly CharacterClaim[]; relationships: readonly RelationshipClaim[]; events: readonly StoryEventClaim[]; sceneCues: readonly SceneCueClaim[]; diagnostics: readonly StoryDiagnostic[]; provider: { id: string; version: string } };

export type StoryCharacter = { id: string; canonicalName: string; aliases: readonly string[]; role?: CharacterClaim["role"]; sourceRefs: readonly StorySourceRef[] };
export type StoryRelationship = Omit<RelationshipClaim, "confidence">;
export type StoryEvent =
  | { id: string; kind: "dialogue" | "narration"; speakerId?: string; listenerIds?: readonly string[]; text: string; timing?: StoryTiming; emotion?: EmotionClaim; tone?: DialogueTone; preferShot?: DirectingShotFamily; sourceRefs: readonly StorySourceRef[] }
  | { id: string; kind: "action"; action: string; actorIds: readonly string[]; targetIds?: readonly string[]; timing?: StoryTiming; emotion?: EmotionClaim; sourceRefs: readonly StorySourceRef[] }
  | { id: string; kind: "beat"; label: string; participantIds: readonly string[]; timing?: StoryTiming; preferredShot?: DirectingShotFamily; preferredMovement?: DirectingMovementFlavor; sourceRefs: readonly StorySourceRef[] }
  | { id: string; kind: "pause"; duration: number; timing?: StoryTiming; sourceRefs: readonly StorySourceRef[] };
export type CanonicalStory = { id: string; title: string; locale: string; aspect: StoryAspect; frameRate: number; characters: readonly StoryCharacter[]; relationships: readonly StoryRelationship[]; events: readonly StoryEvent[]; sceneCues: readonly SceneCueClaim[]; approved: { approved: true; by: string; revision: string }; sourceInput: StoryInput };

export type Requirement = { id: string; kind: "environment" | "prop" | "character"; description: string; assetRef?: string; sourceEventIds: readonly string[] };
export type PlannedDialogue = { id: string; speakerId: string; listenerId?: string; text: string; timing: StoryTiming; scriptTiming?: StoryTiming; emotion?: EmotionClaim; tone?: DialogueTone; preferShot?: DirectingShotFamily; sourceRefs: readonly StorySourceRef[] };
export type PlannedNarration = { id: string; text: string; timing: StoryTiming; sourceRefs: readonly StorySourceRef[] };
export type PlannedPause = { id: string; timing: StoryTiming; sourceRefs: readonly StorySourceRef[] };
export type PlannedAction = { id: string; kind: string; actorId: string; targetId?: string; worldTarget?: [number, number, number]; timing: StoryTiming; scriptTiming?: StoryTiming; emotion?: EmotionClaim; sourceRefs: readonly StorySourceRef[]; supportedByPhase6A: boolean };
export type PlannedBeat = { id: string; kind: StoryBeatKind; start: number; end: number; primaryCharacterId?: string; secondaryCharacterId?: string; preferredShot?: DirectingShotFamily; preferredMovement?: DirectingMovementFlavor; sourceRefs: readonly StorySourceRef[] };
export type PlannedInteraction =
  | { type: "talk_and_listen"; id: string; speakerId: string; listenerId: string; start: number; duration: number; dialogue: string; speakerEmotion?: EmotionName; listenerEmotion?: EmotionName }
  | { type: "comfort_hug"; id: string; comforterId: string; recipientId: string; start: number; duration: number; comforterEmotion?: EmotionName; recipientEmotionDuring?: EmotionName }
  | { type: "handshake"; id: string; actorAId: string; actorBId: string; start: number; duration: number }
  | { type: "argue_and_flinch"; id: string; aggressorId: string; targetId: string; start: number; duration: number }
  | { type: "approach_and_react"; id: string; approacherId: string; reactorId: string; start: number; duration: number }
  | { type: "fall_and_concern"; id: string; victimId: string; helperId: string; start: number; duration: number; fallAt: number };
export type ShotIntent = { id: string; start: number; end: number; preferredShot?: DirectingShotFamily; preferredMovement?: DirectingMovementFlavor; dialogueCoverage?: "auto" | "ots" | "dialogue" | "two_shot"; sourceEventIds: readonly string[] };
export type TransitionIntent = { kind: "cut" | "dissolve" | "fade" | "flashback"; duration: number; fromSceneId?: string; toSceneId: string; reason?: string };
export type ScenePlan = { id: string; label: string; index: number; start: number; end: number; flashback: boolean; timeLabel?: string; characterIds: readonly string[]; dialogue: readonly PlannedDialogue[]; narration?: readonly PlannedNarration[]; pauses?: readonly PlannedPause[]; actions: readonly PlannedAction[]; interactions?: readonly PlannedInteraction[]; emotionSegments?: Readonly<Record<string, readonly EmotionSegmentSpec[]>>; beats: readonly PlannedBeat[]; shotIntents: readonly ShotIntent[]; directingPreferences?: { dialogueCoverage?: "auto" | "ots" | "dialogue" | "two_shot" }; environmentRequirement: Requirement; propRequirements: readonly Requirement[]; incomingTransition?: TransitionIntent; diagnostics: readonly StoryDiagnostic[] };
export type StoryPlan = { storyId: string; title: string; aspect: StoryAspect; frameRate: number; duration: number; scenes: readonly ScenePlan[]; diagnostics: readonly StoryDiagnostic[] };

export type RuntimeCharacterBinding = { rig: import("../characterAnim").R15Rig; assetRef?: string; startPos: [number, number, number]; startYaw?: number; height?: number };
export type RuntimeSceneBinding = { environmentRef?: string; environmentRoot?: import("three").Object3D; colliders?: readonly import("../envColliders").StaticEnvColliderSpec[]; importantObjects?: readonly import("../animation/composition").CompositionSubjectSpec[] };
export type StoryRuntimeBindings = { characters: Readonly<Record<string, RuntimeCharacterBinding>>; scenes: Readonly<Record<string, RuntimeSceneBinding>> };
export type CompiledStorySegment = { sceneId: string; globalStart: number; globalEnd: number; spec: import("../storyReelOrchestrator").StoryReelSpec };
export type CompiledNarration = { sceneId: string; globalStart: number; globalEnd: number; text: string; sourceRefs: readonly StorySourceRef[] };
export type CompiledPause = { sceneId: string; globalStart: number; globalEnd: number; sourceRefs: readonly StorySourceRef[] };
export type CompilationBundle = { storyId: string; aspect: StoryAspect; frameRate: number; duration: number; segments: readonly CompiledStorySegment[]; narration: readonly CompiledNarration[]; pauses: readonly CompiledPause[]; transitions: readonly TransitionIntent[]; diagnostics: readonly StoryDiagnostic[] };
