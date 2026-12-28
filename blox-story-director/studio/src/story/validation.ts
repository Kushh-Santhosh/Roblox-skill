import type { ActionEventKind } from "../animation/directing";
import type { InterpretationDraft, StoryDiagnostic, StoryInput, StoryValidation } from "./types";

export const SUPPORTED_PHASE6A_ACTIONS = new Set<ActionEventKind>(["point", "flinch", "hug", "handshake", "argue", "approach", "fall"]);
export const TWO_ACTOR_PHASE6A_ACTIONS = new Set<ActionEventKind>(["hug", "handshake", "argue", "approach", "fall"]);

const obj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const nonempty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

export function validateStoryInput(input: unknown): StoryValidation {
  const diagnostics: StoryDiagnostic[] = [];
  const add = (code: string, message: string, path?: string) => diagnostics.push({ severity: "error", code, message, path });
  if (!obj(input)) return { valid: false, diagnostics: [{ severity: "error", code: "input.object", message: "Story input must be an object." }] };
  for (const key of ["id", "title", "locale"] as const) if (!nonempty(input[key])) add(`input.${key}`, `${key} must be a non-empty string.`, key);
  if (!Array.isArray(input.blocks) || input.blocks.length === 0) add("input.blocks", "At least one script block is required.", "blocks");
  const ids = new Set<string>();
  if (Array.isArray(input.blocks)) input.blocks.forEach((raw, i) => {
    const path = `blocks[${i}]`;
    if (!obj(raw)) { add("block.object", "Script block must be an object.", path); return; }
    if (!nonempty(raw.id)) add("block.id", "Script block id must be non-empty.", `${path}.id`);
    else if (ids.has(raw.id)) add("id.duplicate", `Duplicate id ${raw.id}.`, `${path}.id`); else ids.add(raw.id);
    if (!["scene_marker", "pause", "narration", "dialogue", "stage_direction"].includes(String(raw.kind))) add("block.kind", "Unsupported script block kind.", `${path}.kind`);
    if (["dialogue", "narration", "stage_direction"].includes(String(raw.kind)) && !nonempty(raw.text)) add("block.text", "Text blocks require non-empty original text.", `${path}.text`);
    const src = raw.source;
    if (!obj(src) || !nonempty(src.documentId)) add("source.required", "Every block requires a source document reference.", `${path}.source`);
    else if ((src.startOffset !== undefined && (!finite(src.startOffset) || src.startOffset < 0)) || (src.endOffset !== undefined && (!finite(src.endOffset) || src.endOffset < 0)) || (finite(src.startOffset) && finite(src.endOffset) && src.endOffset < src.startOffset)) add("source.range", "Source offsets must be finite, non-negative and ordered.", `${path}.source`);
    if (raw.timing !== undefined) {
      const t = raw.timing;
      if (!obj(t) || !finite(t.start) || !finite(t.end) || t.start < 0 || t.end <= t.start || !["vo_alignment", "explicit", "planner_estimate"].includes(String(t.provenance))) add("timing.invalid", "Timing needs a positive interval and supported provenance.", `${path}.timing`);
    }
    if (raw.kind === "pause" && raw.timing === undefined && (!finite(raw.duration) || raw.duration <= 0)) add("pause.duration", "Pause requires a positive finite duration or explicit timing.", `${path}.duration`);
  });
  if (input.voiceover !== undefined) {
    const vo = input.voiceover;
    if (!obj(vo) || !Array.isArray(vo.words)) add("voiceover.shape", "Voiceover requires a words array.", "voiceover");
    else {
      if (vo.duration !== undefined && (!finite(vo.duration) || vo.duration <= 0)) add("voiceover.duration", "Voiceover duration must be positive and finite.", "voiceover.duration");
      let previousEnd = -Infinity;
      vo.words.forEach((w, i) => {
        if (!obj(w) || !finite(w.start) || !finite(w.end) || w.start < 0 || w.end <= w.start || !nonempty(w.text)) add("voiceover.word", "Voiceover words need text and a positive finite interval.", `voiceover.words[${i}]`);
        else { if (w.start < previousEnd) add("voiceover.order", "VO word timestamps must be chronological and non-overlapping.", `voiceover.words[${i}]`); previousEnd = w.end; }
      });
    }
  }
  if (input.constraints !== undefined && !obj(input.constraints)) add("constraints.object", "Constraints must be an object.", "constraints");
  if (obj(input.constraints)) {
    const c = input.constraints;
    if (c.aspect !== undefined && !["portrait_9_16", "landscape_16_9"].includes(String(c.aspect))) add("constraints.aspect", "Aspect must be portrait_9_16 or landscape_16_9.", "constraints.aspect");
    if (c.frameRate !== undefined && (!finite(c.frameRate) || c.frameRate <= 0)) add("constraints.frame_rate", "Frame rate must be positive and finite.", "constraints.frameRate");
    if (c.targetDuration !== undefined && (!finite(c.targetDuration) || c.targetDuration <= 0)) add("constraints.duration", "Target duration must be positive and finite.", "constraints.targetDuration");
    if (c.durationRange !== undefined && (!obj(c.durationRange) || !finite(c.durationRange.min) || !finite(c.durationRange.max) || c.durationRange.min <= 0 || c.durationRange.max < c.durationRange.min)) add("constraints.duration_range", "Duration range must have positive ordered min/max values.", "constraints.durationRange");
  }
  return { valid: diagnostics.length === 0, diagnostics };
}

export function validateInterpretationDraft(draft: unknown, input: StoryInput): StoryValidation {
  const inputValidation = validateStoryInput(input);
  if (!inputValidation.valid) return inputValidation;
  const diagnostics: StoryDiagnostic[] = [];
  if (!obj(draft)) return { valid: false, diagnostics: [{ severity: "error", code: "draft.object", message: "Interpretation draft must be an object." }] };
  if (draft.inputId !== input.id) diagnostics.push({ severity: "error", code: "draft.input_mismatch", message: "Draft inputId does not match source input.", path: "inputId" });
  const seen = new Set<string>();
  const blockIds = new Set(input.blocks.map((b) => b.id));
  const documentIds = new Set(input.blocks.map((b) => b.source.documentId));
  for (const key of ["characters", "relationships", "events", "sceneCues"] as const) {
    const list = draft[key];
    if (!Array.isArray(list)) { diagnostics.push({ severity: "error", code: "draft.array", message: `${key} must be an array.`, path: key }); continue; }
    list.forEach((entry, i) => {
      const path = `${key}[${i}]`;
      if (!obj(entry)) { diagnostics.push({ severity: "error", code: "draft.entry", message: "Draft entry must be an object.", path }); return; }
      if (!nonempty(entry.id)) diagnostics.push({ severity: "error", code: "draft.id", message: "Draft id must be a non-empty string.", path: `${path}.id` });
      else if (seen.has(entry.id)) diagnostics.push({ severity: "error", code: "draft.duplicate_id", message: `Duplicate draft id ${entry.id}.`, path: `${path}.id` });
      else seen.add(entry.id);
      if (key === "characters" && (!nonempty(entry.canonicalName) || (entry.aliases !== undefined && (!Array.isArray(entry.aliases) || entry.aliases.some((a) => !nonempty(a)))))) diagnostics.push({ severity: "error", code: "draft.character_shape", message: "Character claims require a canonical name and string aliases.", path });
      if (key === "relationships" && (!nonempty(entry.fromCharacterId) || !nonempty(entry.toCharacterId) || !nonempty(entry.kind))) diagnostics.push({ severity: "error", code: "draft.relationship_shape", message: "Relationship claims require from/to IDs and kind.", path });
      if (key === "events") {
        const kind = entry.kind;
        if (!["dialogue", "narration", "action", "beat", "pause"].includes(String(kind))) diagnostics.push({ severity: "error", code: "draft.event_kind", message: "Unsupported event claim kind.", path: `${path}.kind` });
        if ((kind === "dialogue" || kind === "narration") && !nonempty(entry.text)) diagnostics.push({ severity: "error", code: "draft.event_text", message: "Dialogue and narration require text.", path: `${path}.text` });
        if (kind === "action") {
          if (!nonempty(entry.action) || !Array.isArray(entry.actorIds) || entry.actorIds.length === 0 || entry.actorIds.some((id) => !nonempty(id))) diagnostics.push({ severity: "error", code: "draft.action_shape", message: "Action claims require a kind and at least one actor ID.", path });
          if (entry.targetIds !== undefined && (!Array.isArray(entry.targetIds) || entry.targetIds.some((id) => !nonempty(id)))) diagnostics.push({ severity: "error", code: "draft.action_target_shape", message: "Action targetIds must be non-empty strings when provided.", path: `${path}.targetIds` });
        }
        if (kind === "beat" && (!nonempty(entry.label) || !Array.isArray(entry.participantIds))) diagnostics.push({ severity: "error", code: "draft.beat_shape", message: "Beat claims require a label and participant list.", path });
        if (kind === "pause" && (!finite(entry.duration) || entry.duration <= 0)) diagnostics.push({ severity: "error", code: "draft.pause_duration", message: "Pause claims require a positive finite duration.", path: `${path}.duration` });
        if (entry.timing !== undefined && (!obj(entry.timing) || !finite(entry.timing.start) || !finite(entry.timing.end) || entry.timing.start < 0 || entry.timing.end <= entry.timing.start || !["vo_alignment", "explicit", "planner_estimate"].includes(String(entry.timing.provenance)))) diagnostics.push({ severity: "error", code: "draft.event_timing", message: "Event timing is malformed.", path: `${path}.timing` });
      }
      if (key === "sceneCues" && (!nonempty(entry.label) || !nonempty(entry.afterBlockId) || !blockIds.has(String(entry.afterBlockId)))) diagnostics.push({ severity: "error", code: "draft.scene_block", message: "Scene cue must refer to an existing source block with a non-empty label.", path: `${path}.afterBlockId` });
      const confidence = entry.confidence;
      if (!obj(confidence) || !finite(confidence.value) || confidence.value < 0 || confidence.value > 1 || !["human", "model", "rule"].includes(String(confidence.method))) diagnostics.push({ severity: "error", code: "draft.confidence", message: "Confidence must be in [0,1] with a supported method.", path: `${path}.confidence` });
      const refs = entry.sourceRefs;
      if (!Array.isArray(refs) || refs.length === 0 || refs.some((r) => !obj(r) || !nonempty(r.documentId))) diagnostics.push({ severity: "error", code: "draft.provenance", message: "Draft entries require valid source references.", path: `${path}.sourceRefs` });
      else refs.forEach((r, ri) => {
        if (!documentIds.has(String(r.documentId))) diagnostics.push({ severity: "error", code: "draft.source_document", message: `Unknown source document ${String(r.documentId)}.`, path: `${path}.sourceRefs[${ri}]` });
        if (r.segmentId !== undefined && !blockIds.has(String(r.segmentId))) diagnostics.push({ severity: "error", code: "draft.source_segment", message: `Unknown source segment ${String(r.segmentId)}.`, path: `${path}.sourceRefs[${ri}]` });
        if ((r.startOffset !== undefined && (!finite(r.startOffset) || r.startOffset < 0)) || (r.endOffset !== undefined && (!finite(r.endOffset) || r.endOffset < 0)) || (finite(r.startOffset) && finite(r.endOffset) && r.endOffset < r.startOffset)) diagnostics.push({ severity: "error", code: "draft.source_range", message: "Source offsets must be finite, non-negative and ordered.", path: `${path}.sourceRefs[${ri}]` });
      });
    });
  }
  return { valid: diagnostics.length === 0, diagnostics };
}

export function validateCanonicalStory(story: unknown): StoryValidation {
  if (!obj(story)) return { valid: false, diagnostics: [{ severity: "error", code: "canonical.object", message: "Canonical story must be an object." }] };
  const diagnostics: StoryDiagnostic[] = [];
  for (const key of ["id", "title", "locale"] as const) if (!nonempty(story[key])) diagnostics.push({ severity: "error", code: `canonical.${key}`, message: `Canonical ${key} must be a non-empty string.`, path: key });
  if (!["portrait_9_16", "landscape_16_9"].includes(String(story.aspect))) diagnostics.push({ severity: "error", code: "canonical.aspect", message: "Canonical story aspect must be portrait_9_16 or landscape_16_9.", path: "aspect" });
  if (!finite(story.frameRate) || story.frameRate <= 0) diagnostics.push({ severity: "error", code: "canonical.frame_rate", message: "Canonical frameRate must be positive and finite.", path: "frameRate" });
  const charIds = new Set<string>();
  const validRefs = (refs: unknown) => Array.isArray(refs) && refs.length > 0 && refs.every((r) => obj(r) && nonempty(r.documentId));
  if (!Array.isArray(story.characters) || !story.characters.length) diagnostics.push({ severity: "error", code: "canonical.characters", message: "Canonical story requires characters.", path: "characters" });
  else story.characters.forEach((c, i) => {
    if (!obj(c) || !nonempty(c.id) || !nonempty(c.canonicalName)) diagnostics.push({ severity: "error", code: "canonical.character", message: "Canonical character is malformed.", path: `characters[${i}]` });
    else if (charIds.has(c.id)) diagnostics.push({ severity: "error", code: "canonical.duplicate_character", message: `Duplicate character ID ${c.id}.`, path: `characters[${i}].id` });
    else charIds.add(c.id);
    if (obj(c) && !validRefs(c.sourceRefs)) diagnostics.push({ severity: "error", code: "canonical.provenance", message: "Canonical character requires valid sourceRefs.", path: `characters[${i}].sourceRefs` });
  });
  if (!Array.isArray(story.relationships)) diagnostics.push({ severity: "error", code: "canonical.relationships", message: "Canonical relationships must be an array.", path: "relationships" });
  else story.relationships.forEach((r, i) => { if (!obj(r) || !nonempty(r.id) || !charIds.has(String(r.fromCharacterId)) || !charIds.has(String(r.toCharacterId)) || !nonempty(r.kind)) diagnostics.push({ severity: "error", code: "canonical.relationship", message: "Relationship requires known character references and a kind.", path: `relationships[${i}]` }); });
  if (!Array.isArray(story.events)) diagnostics.push({ severity: "error", code: "canonical.events", message: "Canonical events must be an array.", path: "events" });
  else {
    const eventIds = new Set<string>();
    story.events.forEach((e, i) => {
    const path = `events[${i}]`;
    if (!obj(e) || !nonempty(e.id)) { diagnostics.push({ severity: "error", code: "canonical.event", message: "Canonical event is malformed.", path }); return; }
    if (eventIds.has(e.id)) diagnostics.push({ severity: "error", code: "canonical.duplicate_event", message: `Duplicate event ID ${e.id}.`, path: `${path}.id` }); else eventIds.add(e.id);
    if (!validRefs(e.sourceRefs)) diagnostics.push({ severity: "error", code: "canonical.provenance", message: "Canonical event requires valid sourceRefs.", path: `${path}.sourceRefs` });
    const ids = e.kind === "dialogue" || e.kind === "narration" ? [e.speakerId, ...(Array.isArray(e.listenerIds) ? e.listenerIds : [])].filter((x) => x !== undefined) : e.kind === "action" ? [...(Array.isArray(e.actorIds) ? e.actorIds : []), ...(Array.isArray(e.targetIds) ? e.targetIds : [])] : e.kind === "beat" ? (Array.isArray(e.participantIds) ? e.participantIds : []) : [];
    for (const id of ids) if (typeof id !== "string" || !charIds.has(id)) diagnostics.push({ severity: "error", code: "canonical.reference", message: `Unknown character reference ${String(id)}.`, path });
    if (!["dialogue", "narration", "action", "beat", "pause"].includes(String(e.kind))) diagnostics.push({ severity: "error", code: "canonical.event_kind", message: "Unsupported canonical event kind.", path });
    if ((e.kind === "dialogue" || e.kind === "narration") && !nonempty(e.text)) diagnostics.push({ severity: "error", code: "canonical.event_text", message: "Canonical dialogue and narration require non-empty text.", path: `${path}.text` });
    if (e.kind === "dialogue" && !nonempty(e.speakerId)) diagnostics.push({ severity: "error", code: "canonical.dialogue_speaker", message: "Canonical dialogue requires speakerId.", path: `${path}.speakerId` });
    if (e.kind === "action" && (!nonempty(e.action) || !Array.isArray(e.actorIds) || e.actorIds.length === 0)) diagnostics.push({ severity: "error", code: "canonical.action_shape", message: "Canonical action requires action name and non-empty actorIds.", path });
    if (e.kind === "beat" && (!nonempty(e.label) || !Array.isArray(e.participantIds))) diagnostics.push({ severity: "error", code: "canonical.beat_shape", message: "Canonical beat requires label and participantIds array.", path });
    if (e.timing !== undefined && (!obj(e.timing) || !finite(e.timing.start) || !finite(e.timing.end) || e.timing.start < 0 || e.timing.end <= e.timing.start || !["vo_alignment", "explicit", "planner_estimate"].includes(String(e.timing.provenance)))) diagnostics.push({ severity: "error", code: "canonical.timing", message: "Canonical timing is malformed.", path: `${path}.timing` });
    if (e.kind === "pause" && (!finite(e.duration) || e.duration <= 0)) diagnostics.push({ severity: "error", code: "canonical.pause", message: "Pause duration must be positive and finite.", path: `${path}.duration` });
    });
  }
  const sourceInputValidation = validateStoryInput(story.sourceInput);
  if (!sourceInputValidation.valid) diagnostics.push(...sourceInputValidation.diagnostics.map((d) => ({ ...d, code: `canonical.source.${d.code}` })));
  else if (obj(story.sourceInput) && story.id !== story.sourceInput.id) diagnostics.push({ severity: "error", code: "canonical.source_mismatch", message: "Canonical story id does not match sourceInput.id.", path: "id" });
  const blockIds = new Set<string>(obj(story.sourceInput) && Array.isArray(story.sourceInput.blocks) ? story.sourceInput.blocks.map((b) => obj(b) && nonempty(b.id) ? b.id : "").filter(Boolean) : []);
  if (!Array.isArray(story.sceneCues)) diagnostics.push({ severity: "error", code: "canonical.scene_cues", message: "Canonical sceneCues must be an array.", path: "sceneCues" });
  else {
    const cueIds = new Set<string>();
    story.sceneCues.forEach((cue, i) => {
      const path = `sceneCues[${i}]`;
      if (!obj(cue) || !nonempty(cue.id)) { diagnostics.push({ severity: "error", code: "canonical.scene_cue", message: "Canonical scene cue must have a non-empty id.", path }); return; }
      if (cueIds.has(cue.id)) diagnostics.push({ severity: "error", code: "canonical.duplicate_scene_cue", message: `Duplicate scene cue id ${cue.id}.`, path: `${path}.id` });
      else cueIds.add(cue.id);
      if (!nonempty(cue.label)) diagnostics.push({ severity: "error", code: "canonical.scene_cue_label", message: `Scene cue ${cue.id} requires a non-empty label.`, path: `${path}.label` });
      if (!nonempty(cue.afterBlockId) || !blockIds.has(String(cue.afterBlockId))) diagnostics.push({ severity: "error", code: "canonical.scene_cue_block", message: `Scene cue ${cue.id} refers to missing source block ${String(cue.afterBlockId)}.`, path: `${path}.afterBlockId` });
      if (!validRefs(cue.sourceRefs)) diagnostics.push({ severity: "error", code: "canonical.provenance", message: `Scene cue ${cue.id} requires valid sourceRefs.`, path: `${path}.sourceRefs` });
    });
  }
  if (!obj(story.approved) || story.approved.approved !== true || !nonempty(story.approved.by) || !nonempty(story.approved.revision)) diagnostics.push({ severity: "error", code: "canonical.approval", message: "Canonical story requires explicit human approval (approved: true, non-empty approver and revision).", path: "approved" });
  return { valid: diagnostics.length === 0, diagnostics };
}
