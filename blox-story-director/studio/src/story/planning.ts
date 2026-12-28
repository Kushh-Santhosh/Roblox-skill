import type { ActionEventKind, StoryBeatKind } from "../animation/directing";
import { SUPPORTED_PHASE6A_ACTIONS, TWO_ACTOR_PHASE6A_ACTIONS, validateCanonicalStory } from "./validation";
import type { CanonicalStory, PlannedAction, PlannedBeat, PlannedDialogue, PlannedNarration, PlannedPause, Requirement, ScenePlan, StoryDiagnostic, StoryEvent, StoryPlan, StoryTiming, TransitionIntent } from "./types";

const beatKinds = new Set<StoryBeatKind>(["establishing", "introduction", "dialogue", "discovery", "suspicion", "conflict", "escalation", "surprise", "emotional_reveal", "climax", "resolution"]);
const stable = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const words = (s: string) => s.toLocaleLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
const eventBlock = (e: StoryEvent) => e.sourceRefs[0]?.segmentId;

export type PlanningOptions = { wordsPerMinuteEstimate?: number; transitionDuration?: number; conflictToleranceSeconds?: number };
export type PlanningResult = { plan: StoryPlan | null; diagnostics: readonly StoryDiagnostic[] };

function estimateTiming(text: string, cursor: number, wpm: number): StoryTiming {
  const count = Math.max(1, words(text).length);
  const duration = Math.max(0.6, count / (wpm / 60));
  return { start: cursor, end: cursor + duration, provenance: "planner_estimate", confidence: { value: 0.35, method: "rule", modelId: `reading-rate-${wpm}wpm` } };
}

function alignVoiceover(
  text: string,
  voice: CanonicalStory["sourceInput"]["voiceover"],
  fromIndex: number,
): { timing?: StoryTiming; nextIndex: number; partialHint?: string } {
  if (!voice?.words.length) return { nextIndex: fromIndex };
  const target = words(text);
  if (!target.length) return { nextIndex: fromIndex };
  const source = voice.words.map((w) => words(w.text)[0] ?? "");
  for (let i = fromIndex; i <= source.length - target.length; i++) {
    if (target.every((token, j) => token === source[i + j])) return { timing: { start: voice.words[i].start, end: voice.words[i + target.length - 1].end, provenance: "vo_alignment", confidence: { value: 1, method: "rule", modelId: "exact-word-sequence" } }, nextIndex: i + target.length };
  }
  const targetSet = new Set(target);
  let bestScore = 0;
  let bestSnippet = "";
  const remaining = source.length - fromIndex;
  const win = Math.min(target.length, remaining);
  if (win > 0) {
    for (let i = fromIndex; i <= source.length - win; i++) {
      let score = 0;
      for (let j = 0; j < win; j++) if (source[i + j] && targetSet.has(source[i + j])) score++;
      if (score > bestScore) {
        bestScore = score;
        bestSnippet = voice.words.slice(i, i + win).map((w) => w.text).join(" ");
      }
    }
  }
  const partialHint = bestScore >= Math.min(2, target.length) ? `nearest VO excerpt "${bestSnippet}"` : undefined;
  return { nextIndex: fromIndex, partialHint };
}

function beatKind(label: string): StoryBeatKind {
  const key = label.trim().toLowerCase().replace(/[^a-z_]+/g, "_");
  if (beatKinds.has(key as StoryBeatKind)) return key as StoryBeatKind;
  if (/twist|reveal|secret/.test(key)) return "emotional_reveal";
  if (/discover|find/.test(key)) return "discovery";
  if (/fight|argument|conflict/.test(key)) return "conflict";
  return "dialogue";
}

export function planStory(story: CanonicalStory, options: PlanningOptions = {}): PlanningResult {
  const diagnostics: StoryDiagnostic[] = [];
  const canonicalValidation = validateCanonicalStory(story);
  if (!canonicalValidation.valid) return { plan: null, diagnostics: canonicalValidation.diagnostics };
  const wpm = options.wordsPerMinuteEstimate ?? 150;
  if (!Number.isFinite(wpm) || wpm < 60 || wpm > 300) return { plan: null, diagnostics: [{ severity: "error", code: "planner.wpm", message: "Estimated reading rate must be between 60 and 300 words per minute." }] };
  const blockOrder = new Map(story.sourceInput.blocks.map((b, i) => [b.id, i]));
  const explicitCues = [...story.sceneCues];
  const authoredMarkers = story.sourceInput.blocks.flatMap((block, i) => block.kind === "scene_marker" && i > 0 ? [{ id: `${block.id}_source_scene`, afterBlockId: story.sourceInput.blocks[i - 1].id, label: block.label, location: block.location, time: block.time, flashback: block.flashback, sourceRefs: [block.source], confidence: { value: 1, method: "rule" as const } }] : []);
  const cueByBoundary = new Map<string, (typeof explicitCues)[number]>();
  for (const cue of [...authoredMarkers, ...explicitCues]) if (!cueByBoundary.has(cue.afterBlockId)) cueByBoundary.set(cue.afterBlockId, cue);
  const cueOrder = [...cueByBoundary.values()].sort((a, b) => (blockOrder.get(a.afterBlockId) ?? Number.MAX_SAFE_INTEGER) - (blockOrder.get(b.afterBlockId) ?? Number.MAX_SAFE_INTEGER) || stable(a.id, b.id));
  for (const cue of cueOrder) if (!blockOrder.has(cue.afterBlockId)) diagnostics.push({ severity: "error", code: "scene_cue.block_missing", message: `Scene cue refers to missing block ${cue.afterBlockId}.`, relatedIds: [cue.id, cue.afterBlockId], sourceRefs: cue.sourceRefs });
  const orderedEvents = [...story.events].sort((a, b) => {
    const ai = blockOrder.get(eventBlock(a) ?? "") ?? Number.MAX_SAFE_INTEGER, bi = blockOrder.get(eventBlock(b) ?? "") ?? Number.MAX_SAFE_INTEGER;
    return ai - bi || stable(a.id, b.id);
  });
  let cursor = 0;
  let voIndex = 0;
  const charIds = new Set(story.characters.map((c) => c.id));
  const timings = new Map<string, StoryTiming>();
  const plannedDialogue = new Map<string, PlannedDialogue>();
  const plannedActions = new Map<string, PlannedAction>();
  const plannedBeats = new Map<string, PlannedBeat>();
  const explicitVoiceConflicts = options.conflictToleranceSeconds ?? 0.12;
  for (const event of orderedEvents) {
    let timing = event.timing;
    if (event.kind === "dialogue" || event.kind === "narration") {
      const aligned = alignVoiceover(event.text, story.sourceInput.voiceover, voIndex);
      if (aligned.timing) {
        voIndex = aligned.nextIndex;
        if (timing && (Math.abs(timing.start - aligned.timing.start) > explicitVoiceConflicts || Math.abs(timing.end - aligned.timing.end) > explicitVoiceConflicts)) diagnostics.push({ severity: "warning", code: "timing.vo_script_conflict", message: `VO timestamps are authoritative; explicit script timing is preserved in source and differs for ${event.id}.`, relatedIds: [event.id], sourceRefs: event.sourceRefs });
        timing = aligned.timing;
      } else {
        if (!timing) timing = estimateTiming(event.text, cursor, wpm);
        if (story.sourceInput.voiceover?.words.length) {
          const hint = aligned.partialHint ? ` (${aligned.partialHint})` : "";
          diagnostics.push({
            severity: "warning",
            code: "timing.vo_alignment_mismatch",
            message: `Exact VO word sequence did not match "${event.id}" ("${event.text}")${hint}; using "${timing.provenance}" (${timing.start.toFixed(2)}–${timing.end.toFixed(2)}s).`,
            relatedIds: [event.id],
            sourceRefs: event.sourceRefs,
          });
        }
      }
      if (timing) {
        timings.set(event.id, timing); cursor = Math.max(cursor, timing.end);
        if (event.kind === "dialogue" && event.speakerId) plannedDialogue.set(event.id, { id: event.id, speakerId: event.speakerId, listenerId: event.listenerIds?.[0], text: event.text, timing, scriptTiming: event.timing, emotion: event.emotion, tone: event.tone, preferShot: event.preferShot, sourceRefs: event.sourceRefs });
        if (event.kind === "dialogue" && !event.speakerId) diagnostics.push({ severity: "error", code: "dialogue.speaker_missing", message: `Dialogue ${event.id} has no speaker and cannot be scheduled.`, relatedIds: [event.id], sourceRefs: event.sourceRefs });
      }
    } else if (event.kind === "pause") {
      timing ??= { start: cursor, end: cursor + event.duration, provenance: "explicit", confidence: { value: 1, method: "rule", modelId: "explicit-pause-duration" } };
      timings.set(event.id, timing); cursor = Math.max(cursor, timing.end);
    } else if (!timing) {
      timing = estimateTiming("action" in event ? event.action : "label" in event ? event.label : event.text, cursor, wpm);
      timings.set(event.id, timing); cursor = Math.max(cursor, timing.end);
    } else {
      timings.set(event.id, timing); cursor = Math.max(cursor, timing.end);
    }
    if (event.kind === "action" && timing) {
      const known = SUPPORTED_PHASE6A_ACTIONS.has(event.action as ActionEventKind);
      const requiresTarget = TWO_ACTOR_PHASE6A_ACTIONS.has(event.action as ActionEventKind);
      const actorId = event.actorIds[0] ?? "";
      const targetIds = event.targetIds ?? [];
      const targetId = targetIds[0];
      let actionError = false;
      if (!known) diagnostics.push({ severity: "warning", code: "action.unsupported", message: `Action "${event.action}" is represented as a requirement only; Phase 6A has no verified playback mapping.`, relatedIds: [event.id], sourceRefs: event.sourceRefs });
      if (event.actorIds.length > 1) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.multiple_actors", message: `Action ${event.id} specifies multiple actors (${event.actorIds.join(", ")}); Phase 6A supports a single actorId and requires explicit pairing instead of discarding actors.`, relatedIds: [event.id, ...event.actorIds], sourceRefs: event.sourceRefs });
      } else if (!actorId || !charIds.has(actorId)) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.unknown_actor", message: `Action ${event.id} references unknown actor "${actorId}".`, relatedIds: [event.id, actorId], sourceRefs: event.sourceRefs });
      }
      if (targetIds.length > 1) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.multiple_targets", message: `Action ${event.id} specifies multiple targetIds (${targetIds.join(", ")}); Phase 6A supports at most one target.`, relatedIds: [event.id, ...targetIds], sourceRefs: event.sourceRefs });
      }
      if (requiresTarget && !targetId) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.target_required", message: `Two-actor action "${event.action}" (${event.id}) requires a valid targetId.`, relatedIds: [event.id, actorId], sourceRefs: event.sourceRefs });
      } else if (targetId && !charIds.has(targetId)) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.unknown_target", message: `Action "${event.action}" (${event.id}) references unknown targetId "${targetId}".`, relatedIds: [event.id, targetId], sourceRefs: event.sourceRefs });
      } else if (requiresTarget && targetId && targetId === actorId) {
        actionError = true;
        diagnostics.push({ severity: "error", code: "action.self_target", message: `Two-actor action "${event.action}" (${event.id}) cannot target actor "${actorId}" itself.`, relatedIds: [event.id, actorId], sourceRefs: event.sourceRefs });
      }
      plannedActions.set(event.id, { id: event.id, kind: event.action, actorId, targetId, timing, scriptTiming: event.timing, emotion: event.emotion, sourceRefs: event.sourceRefs, supportedByPhase6A: known && !actionError });
    } else if (event.kind === "beat" && timing) plannedBeats.set(event.id, { id: event.id, kind: beatKind(event.label), start: timing.start, end: timing.end, primaryCharacterId: event.participantIds[0], secondaryCharacterId: event.participantIds[1], preferredShot: event.preferredShot, preferredMovement: event.preferredMovement, sourceRefs: event.sourceRefs });
  }
  const maxEnd = Math.max(0, ...[...timings.values()].map((t) => t.end), story.sourceInput.voiceover?.duration ?? 0);
  let duration = story.sourceInput.constraints?.targetDuration ?? maxEnd;
  const range = story.sourceInput.constraints?.durationRange;
  if (range && (duration < range.min || duration > range.max)) diagnostics.push({ severity: "error", code: "duration.constraint", message: `Planned duration ${duration.toFixed(2)}s is outside requested range ${range.min}-${range.max}s.` });
  if (maxEnd > duration + 1e-6) { diagnostics.push({ severity: "error", code: "duration.overflow", message: `Planned event ends at ${maxEnd.toFixed(2)}s beyond requested duration ${duration.toFixed(2)}s; content was not truncated.` }); duration = maxEnd; }
  if (duration <= 0) diagnostics.push({ severity: "error", code: "duration.empty", message: "Story has no positive planned duration." });

  // A source scene marker starts a new scene after its referenced block; scene cuts are planning metadata only.
  const boundaries = cueOrder.map((cue) => ({ cue, order: (blockOrder.get(cue.afterBlockId) ?? -1) + 1 })).filter((x) => x.order > 0 && x.order < story.sourceInput.blocks.length);
  const firstMarker = story.sourceInput.blocks[0]?.kind === "scene_marker" ? story.sourceInput.blocks[0] : undefined;
  const initialCue = firstMarker ? { id: `${firstMarker.id}_initial_scene`, afterBlockId: firstMarker.id, label: firstMarker.label, location: firstMarker.location, time: firstMarker.time, flashback: firstMarker.flashback, sourceRefs: [firstMarker.source], confidence: { value: 1, method: "rule" as const } } : undefined;
  const groups: Array<{ cue?: typeof cueOrder[number]; events: StoryEvent[] }> = [{ cue: initialCue, events: [] }];
  let boundaryIndex = 0;
  for (let i = 0; i < story.sourceInput.blocks.length; i++) {
    while (boundaryIndex < boundaries.length && boundaries[boundaryIndex].order === i) { groups.push({ cue: boundaries[boundaryIndex].cue, events: [] }); boundaryIndex++; }
    for (const e of orderedEvents) if (eventBlock(e) === story.sourceInput.blocks[i].id) groups[groups.length - 1].events.push(e);
  }
  // Events without a block segment reference remain in the opening scene.
  for (const e of orderedEvents) if (!eventBlock(e) && !groups[0].events.some((x) => x.id === e.id)) groups[0].events.push(e);
  const scenes: ScenePlan[] = [];
  let globalCursor = 0;
  groups.forEach((group, index) => {
    const ids = group.events;
    const localTimes = ids.map((e) => timings.get(e.id)).filter((t): t is StoryTiming => Boolean(t));
    const start = index === 0 ? 0 : globalCursor;
    const end = index === groups.length - 1 ? duration : Math.max(start, ...localTimes.map((t) => t.end));
    globalCursor = end;
    const sceneId = index === 0 ? `${story.id}_scene_01` : `${story.id}_scene_${String(index + 1).padStart(2, "0")}`;
    for (const ev of ids) {
      const t = timings.get(ev.id);
      if (!t) continue;
      if (t.end <= start + 1e-6) {
        diagnostics.push({
          severity: "error",
          code: "timing.event_before_scene_start",
          message: `Event "${ev.id}" (${t.start.toFixed(2)}s–${t.end.toFixed(2)}s) ends at or before scene "${sceneId}" starts at ${start.toFixed(2)}s.`,
          relatedIds: [sceneId, ev.id],
          sourceRefs: ev.sourceRefs,
        });
      } else if (t.start < start - 1e-6) {
        diagnostics.push({
          severity: "error",
          code: "timing.scene_spillover",
          message: `Event "${ev.id}" (${t.start.toFixed(2)}s–${t.end.toFixed(2)}s) starts before scene "${sceneId}" boundary at ${start.toFixed(2)}s due to prior scene overrun.`,
          relatedIds: [sceneId, ev.id],
          sourceRefs: ev.sourceRefs,
        });
      }
    }
    const sceneDialogue = ids.map((e) => plannedDialogue.get(e.id)).filter((e): e is PlannedDialogue => Boolean(e));
    const sceneNarration: PlannedNarration[] = ids.filter((e): e is StoryEvent & { kind: "narration" } => e.kind === "narration").map((e) => ({ id: e.id, text: e.text, timing: timings.get(e.id) ?? estimateTiming(e.text, start, wpm), sourceRefs: e.sourceRefs }));
    const scenePauses: PlannedPause[] = ids.filter((e): e is StoryEvent & { kind: "pause" } => e.kind === "pause").map((e) => ({ id: e.id, timing: timings.get(e.id)!, sourceRefs: e.sourceRefs }));
    const sceneActions = ids.map((e) => plannedActions.get(e.id)).filter((e): e is PlannedAction => Boolean(e));
    const sceneBeats = ids.map((e) => plannedBeats.get(e.id)).filter((e): e is PlannedBeat => Boolean(e));
    const characterIds = [...new Set([...sceneDialogue.flatMap((d) => [d.speakerId, ...(d.listenerId ? [d.listenerId] : [])]), ...sceneActions.flatMap((a) => [a.actorId, ...(a.targetId ? [a.targetId] : [])]), ...sceneBeats.flatMap((b) => [b.primaryCharacterId, b.secondaryCharacterId].filter((v): v is string => Boolean(v)))])].sort(stable);
    const propRequirements: Requirement[] = sceneActions.filter((a) => a.kind === "object_interaction").map((a) => ({ id: `${a.id}_prop`, kind: "prop", description: `Prop required for ${a.kind} event ${a.id}`, sourceEventIds: [a.id] }));
    const environmentRequirement: Requirement = { id: `${sceneId}_environment`, kind: "environment", description: group.cue?.location ?? "Environment not specified; bind a suitable scene explicitly.", sourceEventIds: ids.map((e) => e.id) };
    const shotIntents = [
      ...sceneBeats.map((b) => ({ id: `${b.id}_shot`, start: b.start, end: b.end, preferredShot: b.preferredShot ?? (b.kind === "establishing" ? "wide" as const : b.kind === "emotional_reveal" ? "emotional_cu" as const : undefined), preferredMovement: b.preferredMovement, dialogueCoverage: "auto" as const, sourceEventIds: [b.id] })),
      ...sceneDialogue.filter((d) => d.preferShot).map((d) => ({ id: `${d.id}_shot`, start: d.timing.start, end: d.timing.end, preferredShot: d.preferShot, dialogueCoverage: "dialogue" as const, sourceEventIds: [d.id] })),
    ];
    const incomingTransition: TransitionIntent | undefined = index > 0 ? { kind: group.cue?.flashback ? "flashback" : "cut", duration: group.cue?.flashback ? (options.transitionDuration ?? 0.35) : 0, fromSceneId: scenes[index - 1]?.id, toSceneId: sceneId, reason: group.cue?.label } : undefined;
    scenes.push({ id: sceneId, label: group.cue?.label ?? "Opening scene", index, start, end, flashback: Boolean(group.cue?.flashback), timeLabel: group.cue?.time, characterIds, dialogue: sceneDialogue, narration: sceneNarration, pauses: scenePauses, actions: sceneActions, beats: sceneBeats, shotIntents, environmentRequirement, propRequirements, incomingTransition, diagnostics: [] });
  });
  // Preserve concurrency and surface only same-actor overlapping physical action conflicts.
  for (const scene of scenes) for (let i = 0; i < scene.actions.length; i++) for (let j = i + 1; j < scene.actions.length; j++) {
    const a = scene.actions[i], b = scene.actions[j];
    if (a.actorId && a.actorId === b.actorId && a.timing.start < b.timing.end && b.timing.start < a.timing.end) diagnostics.push({ severity: "warning", code: "action.actor_overlap", message: `Actions ${a.id} and ${b.id} overlap on actor ${a.actorId}; both are preserved for review.`, relatedIds: [a.id, b.id, a.actorId] });
  }
  if (!scenes.length) diagnostics.push({ severity: "error", code: "scene.none", message: "No scene could be planned." });
  const plan: StoryPlan = { storyId: story.id, title: story.title, aspect: story.aspect, frameRate: story.frameRate, duration, scenes, diagnostics };
  return { plan: diagnostics.some((d) => d.severity === "error") ? null : plan, diagnostics };
}
