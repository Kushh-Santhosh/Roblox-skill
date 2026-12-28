import { ALL_EMOTIONS, type EmotionName } from "../animation/emotions";
import type { ActionEventKind } from "../animation/directing";
import { TWO_ACTOR_PHASE6A_ACTIONS } from "./validation";
import type { PlannedInteraction, ScenePlan, StoryDiagnostic, StoryPlan } from "./types";

export type ActingPlanResult = { plan: StoryPlan | null; diagnostics: readonly StoryDiagnostic[] };
const supportedEmotions = new Set<string>(["neutral", ...ALL_EMOTIONS]);
const isEmotion = (value: string): value is EmotionName => supportedEmotions.has(value);
const stable = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Converts semantic intent to existing 4C/4D/4E/4F and 5D vocabulary without executing those systems. */
export function planActingAndCamera(input: StoryPlan): ActingPlanResult {
  const diagnostics: StoryDiagnostic[] = [];
  const scenes: ScenePlan[] = input.scenes.map((scene) => {
    const interactions: PlannedInteraction[] = [];
    const emotions: Record<string, Array<{ id: string; emotion: EmotionName; intensity: number; start: number; fadeDuration: number }>> = {};
    const addEmotion = (actorId: string, id: string, emotion: string, intensity: number, start: number): boolean => {
      if (!isEmotion(emotion)) { diagnostics.push({ severity: "warning", code: "emotion.unsupported", message: `Emotion ${emotion} for ${id} is not supported by Phase 4D and was not compiled.`, relatedIds: [id, actorId] }); return false; }
      if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1) { diagnostics.push({ severity: "error", code: "emotion.intensity", message: `Emotion intensity for ${id} must be within [0,1].`, relatedIds: [id, actorId] }); return false; }
      if (!actorId) { diagnostics.push({ severity: "warning", code: "emotion.actor_missing", message: `Emotion ${emotion} for ${id} could not be applied because actorId is missing.`, relatedIds: [id] }); return false; }
      (emotions[actorId] ??= []).push({ id: `${id}_${actorId}_emotion`, emotion, intensity, start, fadeDuration: 0.35 });
      return true;
    };
    for (const dialogue of scene.dialogue) {
      if (dialogue.listenerId) interactions.push({ type: "talk_and_listen", id: `${dialogue.id}_talk`, speakerId: dialogue.speakerId, listenerId: dialogue.listenerId, start: dialogue.timing.start, duration: dialogue.timing.end - dialogue.timing.start, dialogue: dialogue.text, speakerEmotion: dialogue.emotion?.emotion });
      // Dialogue emotion is forwarded on DialogueEvent; Phase 6A schedules it with the lip-sync line.
      if (dialogue.emotion && !isEmotion(dialogue.emotion.emotion)) diagnostics.push({ severity: "warning", code: "emotion.unsupported", message: `Emotion ${dialogue.emotion.emotion} for ${dialogue.id} is not supported by Phase 4D and will be omitted.`, relatedIds: [dialogue.id] });
      if (dialogue.emotion && (!Number.isFinite(dialogue.emotion.intensity) || dialogue.emotion.intensity < 0 || dialogue.emotion.intensity > 1)) diagnostics.push({ severity: "error", code: "emotion.intensity", message: `Emotion intensity for ${dialogue.id} must be within [0,1].`, relatedIds: [dialogue.id] });
    }
    for (const action of scene.actions) {
      const start = action.timing.start, duration = action.timing.end - action.timing.start;
      if (action.emotion) {
        const applied = addEmotion(action.actorId, action.id, action.emotion.emotion, action.emotion.intensity, start);
        if (applied && !action.supportedByPhase6A) {
          diagnostics.push({
            severity: "info",
            code: "emotion.preserved_on_unsupported_action",
            message: `Action "${action.kind}" (${action.id}) is not played back by Phase 6A, so emotion "${action.emotion.emotion}" was preserved on character "${action.actorId}".`,
            relatedIds: [action.id, action.actorId],
            sourceRefs: action.sourceRefs,
          });
        }
      }
      if (!action.supportedByPhase6A) continue;
      const target = action.targetId;
      if (TWO_ACTOR_PHASE6A_ACTIONS.has(action.kind as ActionEventKind)) {
        if (!target) {
          diagnostics.push({ severity: "error", code: "action.target_required", message: `Two-actor action "${action.kind}" (${action.id}) requires a valid targetId.`, relatedIds: [action.id, action.actorId], sourceRefs: action.sourceRefs });
          continue;
        }
        if (target === action.actorId) {
          diagnostics.push({ severity: "error", code: "action.self_target", message: `Two-actor action "${action.kind}" (${action.id}) cannot target "${action.actorId}" itself.`, relatedIds: [action.id, action.actorId], sourceRefs: action.sourceRefs });
          continue;
        }
        if (!scene.characterIds.includes(target)) {
          diagnostics.push({ severity: "error", code: "action.unknown_target", message: `Two-actor action "${action.kind}" (${action.id}) references unknown scene character "${target}".`, relatedIds: [action.id, target], sourceRefs: action.sourceRefs });
          continue;
        }
        if (action.kind === "hug") interactions.push({ type: "comfort_hug", id: action.id, comforterId: action.actorId, recipientId: target, start, duration, comforterEmotion: action.emotion?.emotion });
        else if (action.kind === "handshake") interactions.push({ type: "handshake", id: action.id, actorAId: action.actorId, actorBId: target, start, duration });
        else if (action.kind === "argue") interactions.push({ type: "argue_and_flinch", id: action.id, aggressorId: action.actorId, targetId: target, start, duration });
        else if (action.kind === "approach") interactions.push({ type: "approach_and_react", id: action.id, approacherId: action.actorId, reactorId: target, start, duration });
        else if (action.kind === "fall") interactions.push({ type: "fall_and_concern", id: action.id, victimId: action.actorId, helperId: target, start, duration, fallAt: start });
      }
    }
    const participants = (it: PlannedInteraction): string[] => it.type === "talk_and_listen" ? [it.speakerId, it.listenerId] : it.type === "comfort_hug" ? [it.comforterId, it.recipientId] : it.type === "handshake" ? [it.actorAId, it.actorBId] : it.type === "argue_and_flinch" ? [it.aggressorId, it.targetId] : it.type === "approach_and_react" ? [it.approacherId, it.reactorId] : [it.victimId, it.helperId];
    for (let i = 0; i < interactions.length; i++) for (let j = i + 1; j < interactions.length; j++) {
      const a = interactions[i], b = interactions[j];
      if (a.start < b.start + b.duration && b.start < a.start + a.duration) {
        const shared = participants(a).filter((id) => participants(b).includes(id));
        if (shared.length) diagnostics.push({ severity: "warning", code: "interaction.actor_overlap", message: `Concurrent interactions ${a.id} and ${b.id} share actors ${shared.join(", ")}; both remain scheduled for review.`, relatedIds: [a.id, b.id, ...shared] });
      }
    }
    const emotionSegments = Object.fromEntries(Object.entries(emotions).map(([id, list]) => [id, list.sort((a, b) => a.start - b.start || stable(a.id, b.id))]));
    const shotIntents = scene.shotIntents.map((shot) => ({ ...shot }));
    return { ...scene, interactions, emotionSegments, shotIntents, directingPreferences: { dialogueCoverage: scene.dialogue.length > 0 ? "auto" as const : undefined } };
  });
  const plan: StoryPlan = { ...input, scenes, diagnostics: [...input.diagnostics, ...diagnostics] };
  return { plan: diagnostics.some((d) => d.severity === "error") ? null : plan, diagnostics };
}
