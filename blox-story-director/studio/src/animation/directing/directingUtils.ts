import type { EmotionName } from "../emotions/emotionPoses";
import {
  ActionInteractionEvent,
  DEFAULT_DIRECTING_SETTINGS,
  DialogueEvent,
  DirectingCharacterInput,
  DirectingPreferences,
  DirectingSettings,
  DirectingShotFamily,
  StoryBeatEvent,
} from "./directingTypes";

export function clamp01(v: number | undefined, fallback = 0): number {
  if (v === undefined || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

export function resolveDirectingSettings(
  overrides?: Partial<DirectingSettings>,
): DirectingSettings {
  if (!overrides) return { ...DEFAULT_DIRECTING_SETTINGS };
  return {
    minimumShotDuration: Math.max(0.25, overrides.minimumShotDuration ?? DEFAULT_DIRECTING_SETTINGS.minimumShotDuration),
    maximumShotDuration: Math.max(1.0, overrides.maximumShotDuration ?? DEFAULT_DIRECTING_SETTINGS.maximumShotDuration),
    defaultTransitionDuration: Math.max(0, overrides.defaultTransitionDuration ?? DEFAULT_DIRECTING_SETTINGS.defaultTransitionDuration),
    reactionShotThreshold: clamp01(overrides.reactionShotThreshold, DEFAULT_DIRECTING_SETTINGS.reactionShotThreshold),
    emotionalCloseUpThreshold: clamp01(overrides.emotionalCloseUpThreshold, DEFAULT_DIRECTING_SETTINGS.emotionalCloseUpThreshold),
    cutImportanceThreshold: clamp01(overrides.cutImportanceThreshold, DEFAULT_DIRECTING_SETTINGS.cutImportanceThreshold),
    preferTwoShotForCasualDialogue: overrides.preferTwoShotForCasualDialogue ?? DEFAULT_DIRECTING_SETTINGS.preferTwoShotForCasualDialogue,
    enableListenerReactions: overrides.enableListenerReactions ?? DEFAULT_DIRECTING_SETTINGS.enableListenerReactions,
    enableEmotionAwareDirecting: overrides.enableEmotionAwareDirecting ?? DEFAULT_DIRECTING_SETTINGS.enableEmotionAwareDirecting,
    enableActionAwareDirecting: overrides.enableActionAwareDirecting ?? DEFAULT_DIRECTING_SETTINGS.enableActionAwareDirecting,
    longDialogueSplitDuration: Math.max(1.5, overrides.longDialogueSplitDuration ?? DEFAULT_DIRECTING_SETTINGS.longDialogueSplitDuration),
    maxMovementIntensity: clamp01(overrides.maxMovementIntensity, DEFAULT_DIRECTING_SETTINGS.maxMovementIntensity),
    allowOpeningEstablishing: overrides.allowOpeningEstablishing ?? DEFAULT_DIRECTING_SETTINGS.allowOpeningEstablishing,
  };
}

export function normalizeInteractionWindow(
  ev: ActionInteractionEvent,
  sceneDuration: number,
): { start: number; end: number; duration: number } {
  const s = Math.max(0, Math.min(sceneDuration, Number.isFinite(ev.start) ? ev.start : 0));
  const rawEnd =
    ev.end !== undefined && Number.isFinite(ev.end)
      ? ev.end
      : ev.duration !== undefined && Number.isFinite(ev.duration)
        ? s + Math.max(0.1, ev.duration)
        : s + 1.8;
  const e = Math.max(s, Math.min(sceneDuration, rawEnd));
  return { start: s, end: e, duration: e - s };
}

export function normalizeDialogueEvents(
  dialogue: readonly DialogueEvent[] | undefined,
  sceneDuration: number,
): Array<DialogueEvent & { id: string; start: number; end: number }> {
  if (!dialogue) return [];
  return dialogue
    .map((d, i) => {
      const start = Math.max(0, Math.min(sceneDuration, Number.isFinite(d.start) ? d.start : 0));
      const end = Math.max(start, Math.min(sceneDuration, Number.isFinite(d.end) ? d.end : start + 1.5));
      return {
        ...d,
        id: d.id ?? `dlg_${i}_${d.speakerId}`,
        start,
        end,
      };
    })
    .filter((d) => d.end - d.start > 1e-4)
    .sort((a, b) => a.start - b.start || a.end - b.end || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function normalizeActionEvents(
  actions: readonly ActionInteractionEvent[] | undefined,
  sceneDuration: number,
): Array<ActionInteractionEvent & { id: string; start: number; end: number }> {
  if (!actions) return [];
  return actions
    .map((a, i) => {
      const win = normalizeInteractionWindow(a, sceneDuration);
      return {
        ...a,
        id: a.id ?? `act_${i}_${a.kind}_${a.actorId}`,
        start: win.start,
        end: win.end,
      };
    })
    .filter((a) => a.end - a.start > 1e-4)
    .sort((a, b) => a.start - b.start || a.end - b.end || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function normalizeStoryBeats(
  beats: readonly StoryBeatEvent[] | undefined,
  sceneDuration: number,
): Array<StoryBeatEvent & { id: string; start: number; end: number }> {
  if (!beats) return [];
  return beats
    .map((b, i) => {
      const start = Math.max(0, Math.min(sceneDuration, Number.isFinite(b.start) ? b.start : 0));
      const end = Math.max(start, Math.min(sceneDuration, Number.isFinite(b.end) ? b.end : start + 2.0));
      return {
        ...b,
        id: b.id ?? `beat_${i}_${b.kind}`,
        start,
        end,
      };
    })
    .filter((b) => b.end - b.start > 1e-4)
    .sort((a, b) => a.start - b.start || (a.priority ?? 0) - (b.priority ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Deduplicates timestamps cleanly with 1ms rounding tolerance so float drift doesn't spawn micro-slivers. */
export function buildSortedBoundaryPoints(
  points: readonly number[],
  sceneDuration: number,
): number[] {
  const rounded = points
    .filter((p) => Number.isFinite(p) && p >= 0 && p <= sceneDuration)
    .map((p) => Math.round(p * 1000) / 1000);
  rounded.push(0, Math.round(sceneDuration * 1000) / 1000);
  const unique = Array.from(new Set(rounded)).sort((a, b) => a - b);
  return unique.filter((t, i) => i === 0 || t - unique[i - 1] > 1e-3);
}

/** Samples a character's emotion deterministically, falling back safely to neutral (`intensity: 0`). */
export function sampleCharacterEmotion(
  char: DirectingCharacterInput | undefined,
  t: number,
  explicitEmotion?: EmotionName,
  explicitIntensity?: number,
): { emotion: EmotionName; intensity: number } {
  if (explicitEmotion !== undefined) {
    return {
      emotion: explicitEmotion,
      intensity: explicitIntensity !== undefined ? clamp01(explicitIntensity) : 0.72,
    };
  }
  if (char?.emotionCtl) {
    const snap = char.emotionCtl.sampleState(t);
    if (snap && snap.intensity > 0.05) {
      return {
        emotion: snap.activeEmotion,
        intensity: clamp01(snap.intensity),
      };
    }
  }
  return {
    emotion: char?.defaultEmotion ?? "neutral",
    intensity: explicitIntensity !== undefined ? clamp01(explicitIntensity) : 0,
  };
}

/** Applies disallow preferences cleanly with deterministic fallback shot choice. */
export function enforceAllowedShot(
  chosen: DirectingShotFamily,
  prefs?: DirectingPreferences,
): DirectingShotFamily {
  const disallowed = prefs?.disallowedShots;
  if (!disallowed || disallowed.length === 0) return chosen;
  if (!disallowed.includes(chosen)) return chosen;
  const fallbacks: DirectingShotFamily[] = [
    "medium",
    "medium_close_up",
    "two_shot",
    "close_up",
    "wide",
  ];
  for (const fb of fallbacks) {
    if (!disallowed.includes(fb)) return fb;
  }
  return chosen;
}
