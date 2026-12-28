import type { InterpretationDraft, StoryInput } from "../story/types";

const ref = (segmentId: string, startOffset = 0, endOffset = 40) => ({ documentId: "abandoned_school_story", segmentId, startOffset, endOffset });
const conf = { value: 0.98, method: "rule" as const, modelId: "human-authored-demo" };

export const abandonedSchoolStoryInput: StoryInput = {
  id: "abandoned_school_midnight",
  title: "The Abandoned Classroom at Midnight",
  locale: "en-US",
  constraints: { aspect: "portrait_9_16", frameRate: 30, targetDuration: 6.5, durationRange: { min: 5, max: 8 } },
  blocks: [
    {
      kind: "scene_marker",
      id: "school_midnight_marker",
      label: "Abandoned school classroom, midnight",
      location: "An abandoned school at midnight with broken desks, dusty floor, damaged lockers, flickering lights, moonlight through windows, dust particles",
      time: "midnight",
      source: ref("school_midnight_marker", 0, 10),
    },
    {
      kind: "narration",
      id: "school_intro",
      text: "At midnight, Milo crept into the abandoned classroom where broken desks and a mysterious notebook waited.",
      timing: { start: 0, end: 2.8, provenance: "explicit" },
      source: ref("school_intro", 11, 118),
    },
    {
      kind: "stage_direction",
      id: "milo_enters_dir",
      text: "Frightened Milo shines his gaze past damaged lockers toward a mysterious leather notebook on a broken desk.",
      timing: { start: 2.8, end: 4.4, provenance: "explicit" },
      source: ref("milo_enters_dir", 119, 224),
    },
    {
      kind: "dialogue",
      id: "milo_whisper",
      speakerText: "Milo",
      text: "Who left this notebook here?",
      timing: { start: 4.4, end: 6.2, provenance: "explicit" },
      source: ref("milo_whisper", 225, 260),
    },
  ],
};

export const abandonedSchoolDraft: InterpretationDraft = {
  inputId: abandonedSchoolStoryInput.id,
  provider: { id: "fixture", version: "1" },
  diagnostics: [],
  characters: [
    { id: "milo", canonicalName: "Milo", aliases: ["Milo"], role: "protagonist", sourceRefs: [ref("milo_enters_dir")], confidence: conf },
  ],
  relationships: [],
  sceneCues: [],
  events: [
    {
      id: "narration_midnight",
      kind: "narration",
      text: "At midnight, Milo crept into the abandoned classroom where broken desks and a mysterious notebook waited.",
      timing: { start: 0, end: 2.8, provenance: "explicit" },
      sourceRefs: [ref("school_intro")],
      confidence: conf,
    },
    {
      id: "beat_establish_classroom",
      kind: "beat",
      label: "establishing",
      participantIds: ["milo"],
      timing: { start: 0.2, end: 2.7, provenance: "explicit" },
      preferredShot: "wide",
      sourceRefs: [ref("school_intro")],
      confidence: conf,
    },
    {
      id: "action_milo_point_notebook",
      kind: "action",
      action: "point",
      actorIds: ["milo"],
      timing: { start: 2.8, end: 4.4, provenance: "explicit" },
      emotion: { emotion: "scared", intensity: 0.85, confidence: conf },
      sourceRefs: [ref("milo_enters_dir")],
      confidence: conf,
    },
    {
      id: "beat_notebook_discovery",
      kind: "beat",
      label: "discovery",
      participantIds: ["milo"],
      timing: { start: 4.4, end: 6.2, provenance: "explicit" },
      preferredShot: "close_up",
      sourceRefs: [ref("milo_whisper")],
      confidence: conf,
    },
    {
      id: "milo_dialogue_midnight",
      kind: "dialogue",
      speakerId: "milo",
      text: "Who left this notebook here?",
      timing: { start: 4.4, end: 6.2, provenance: "explicit" },
      tone: "tense",
      emotion: { emotion: "scared", intensity: 0.8, confidence: conf },
      preferShot: "close_up",
      sourceRefs: [ref("milo_whisper")],
      confidence: conf,
    },
  ],
};
