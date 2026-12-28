import type { InterpretationDraft, StoryInput } from "./types";

const ref = (segmentId: string, startOffset: number, endOffset: number) => ({ documentId: "clubhouse_story", segmentId, startOffset, endOffset });
const confidence = { value: 0.98, method: "rule" as const, modelId: "human-authored-fixture" };

export const phase6BStoryInput: StoryInput = {
  id: "clubhouse_journal", title: "The Journal in the Clubhouse", locale: "en-US",
  constraints: { aspect: "portrait_9_16", frameRate: 30, targetDuration: 6.6, durationRange: { min: 5.5, max: 8 } },
  blocks: [
    { kind: "scene_marker", id: "clubhouse_now", label: "Clubhouse, evening", location: "clubhouse", source: ref("clubhouse_now", 0, 1) },
    { kind: "narration", id: "opening_narration", text: "At the clubhouse, three friends found a journal.", timing: { start: 0, end: 1.5, provenance: "explicit" }, source: ref("opening_narration", 2, 51) },
    { kind: "dialogue", id: "milo_line", speakerText: "Milo", listenerText: "Amy", text: "Ben never came here.", timing: { start: 1.5, end: 3.1, provenance: "explicit" }, source: ref("milo_line", 52, 74) },
    { kind: "scene_marker", id: "memory_scene", label: "Earlier that day", time: "afternoon", flashback: true, source: ref("memory_scene", 75, 91) },
    { kind: "stage_direction", id: "ben_points", text: "Ben points to the journal tucked beneath a clubhouse bench.", timing: { start: 3.6, end: 4.3, provenance: "explicit" }, source: ref("ben_points", 92, 149) },
    { kind: "dialogue", id: "amy_line", speakerText: "Amy", listenerText: "Milo", text: "The journal has his name.", timing: { start: 4.0, end: 5.4, provenance: "explicit" }, source: ref("amy_line", 150, 179) },
    { kind: "dialogue", id: "ben_line", speakerText: "Ben", text: "I left it for you.", timing: { start: 4.45, end: 5.05, provenance: "explicit" }, source: ref("ben_line", 180, 200) },
    { kind: "stage_direction", id: "reveal_beat", text: "They realize Ben left it for them.", timing: { start: 5.4, end: 6.2, provenance: "explicit" }, source: ref("reveal_beat", 180, 219) },
  ],
  voiceover: { duration: 6.25, words: [
    { start: 0, end: 0.18, text: "At" }, { start: 0.18, end: 0.5, text: "the" }, { start: 0.5, end: 0.92, text: "clubhouse," }, { start: 0.92, end: 1.17, text: "three" }, { start: 1.17, end: 1.5, text: "friends" }, { start: 1.5, end: 1.75, text: "found" }, { start: 1.75, end: 1.9, text: "a" }, { start: 1.9, end: 2.45, text: "journal." },
    { start: 2.55, end: 2.78, text: "Ben" }, { start: 2.78, end: 3.02, text: "never" }, { start: 3.02, end: 3.35, text: "came" }, { start: 3.35, end: 3.55, text: "here." },
    { start: 4.0, end: 4.25, text: "The" }, { start: 4.25, end: 4.52, text: "journal" }, { start: 4.52, end: 4.68, text: "has" }, { start: 4.68, end: 4.82, text: "his" }, { start: 4.82, end: 5.25, text: "name." },
  ] },
};

export const phase6BInterpretationFixture: InterpretationDraft = {
  inputId: phase6BStoryInput.id, provider: { id: "fixture", version: "1" }, diagnostics: [],
  characters: [
    { id: "milo", canonicalName: "Milo", aliases: ["Milo the Builder"], role: "protagonist", sourceRefs: [ref("milo_line", 52, 56)], confidence },
    { id: "amy", canonicalName: "Amy", aliases: ["Amy"], role: "supporting", sourceRefs: [ref("amy_line", 150, 153)], confidence },
    { id: "ben", canonicalName: "Ben", aliases: ["Benny"], role: "partner", sourceRefs: [ref("ben_points", 92, 95)], confidence },
  ],
  relationships: [{ id: "friends", fromCharacterId: "milo", toCharacterId: "amy", kind: "friend", description: "Clubhouse friends", sourceRefs: [ref("opening_narration", 2, 51)], confidence }],
  sceneCues: [{ id: "cue_flashback", afterBlockId: "milo_line", label: "Earlier that day", location: "clubhouse", time: "afternoon", flashback: true, sourceRefs: [ref("memory_scene", 75, 91)], confidence }],
  events: [
    { id: "narration_open", kind: "narration", text: "At the clubhouse, three friends found a journal.", timing: { start: 0, end: 1.5, provenance: "explicit" }, sourceRefs: [ref("opening_narration", 2, 51)], confidence },
    { id: "milo_dialogue", kind: "dialogue", speakerId: "milo", listenerIds: ["amy"], text: "Ben never came here.", timing: { start: 1.5, end: 3.1, provenance: "explicit" }, tone: "tense", emotion: { emotion: "nervous", intensity: 0.65, confidence }, sourceRefs: [ref("milo_line", 52, 74)], confidence },
    { id: "ben_points", kind: "action", action: "point", actorIds: ["ben"], targetIds: ["milo"], timing: { start: 3.6, end: 4.3, provenance: "explicit" }, sourceRefs: [ref("ben_points", 92, 149)], confidence },
    { id: "amy_dialogue", kind: "dialogue", speakerId: "amy", listenerIds: ["milo"], text: "The journal has his name.", timing: { start: 4, end: 5.4, provenance: "explicit" }, tone: "emotional", emotion: { emotion: "surprised", intensity: 0.8, confidence }, sourceRefs: [ref("amy_line", 150, 179)], confidence },
    { id: "ben_dialogue", kind: "dialogue", speakerId: "ben", text: "I left it for you.", timing: { start: 4.45, end: 5.05, provenance: "explicit" }, tone: "intimate", emotion: { emotion: "happy", intensity: 0.6, confidence }, sourceRefs: [ref("ben_line", 180, 200)], confidence },
    { id: "journal_reveal", kind: "beat", label: "emotional_reveal", participantIds: ["amy", "milo", "ben"], timing: { start: 5.4, end: 6.2, provenance: "explicit" }, preferredShot: "two_shot", sourceRefs: [ref("reveal_beat", 180, 219)], confidence },
    { id: "friends_reassure", kind: "action", action: "hug", actorIds: ["milo"], targetIds: ["amy"], timing: { start: 5.5, end: 6.35, provenance: "explicit" }, sourceRefs: [ref("reveal_beat", 180, 219)], confidence },
    { id: "reflective_pause", kind: "pause", duration: 0.25, sourceRefs: [ref("reveal_beat", 180, 219)], confidence },
    { id: "ben_enters", kind: "action", action: "entrance", actorIds: ["ben"], timing: { start: 3.6, end: 4.3, provenance: "explicit" }, sourceRefs: [ref("ben_points", 92, 149)], confidence },
  ],
};
