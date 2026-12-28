import type { StoryInteractionEvent, StoryReelSpec } from "../storyReelOrchestrator";
import { validateStoryReelSpec } from "../storyReelOrchestrator";
import { ALL_EMOTIONS } from "../animation/emotions";
import type { ActionEventKind } from "../animation/directing";
import { TWO_ACTOR_PHASE6A_ACTIONS } from "./validation";
import type { CompilationBundle, ScenePlan, StoryDiagnostic, StoryPlan, StoryRuntimeBindings, StoryAspect } from "./types";

export type CompilationResult = { bundle: CompilationBundle | null; diagnostics: readonly StoryDiagnostic[] };
const stable = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const aspectSize = (aspect: StoryAspect) => aspect === "portrait_9_16" ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const frameTime = (time: number, fps: number) => Math.round(time * fps) / fps;
const toLocalTime = (time: number, start: number, fps: number) => (Math.round(time * fps) - Math.round(start * fps)) / fps;
const supportedEmotions = new Set<string>(["neutral", ...ALL_EMOTIONS]);

function checkedInterval(
  diagnostics: StoryDiagnostic[],
  scene: ScenePlan,
  eventId: string,
  globalStart: number,
  globalEnd: number,
  fps: number,
): { start: number; end: number } | null {
  const start = toLocalTime(globalStart, scene.start, fps);
  const end = toLocalTime(globalEnd, scene.start, fps);
  if (end <= 0) {
    diagnostics.push({
      severity: "error",
      code: "compile.timing_before_scene_start",
      message: `Event "${eventId}" (${globalStart.toFixed(2)}s–${globalEnd.toFixed(2)}s) ends at or before scene "${scene.id}" starts (${scene.start.toFixed(2)}s); negative scene-local timing was not clamped.`,
      relatedIds: [scene.id, eventId],
    });
    return null;
  }
  if (start < 0) {
    diagnostics.push({
      severity: "error",
      code: "compile.timing_scene_spillover",
      message: `Event "${eventId}" (${globalStart.toFixed(2)}s–${globalEnd.toFixed(2)}s) starts before scene "${scene.id}" boundary (${scene.start.toFixed(2)}s); local start (${start.toFixed(2)}s) was not clamped.`,
      relatedIds: [scene.id, eventId],
    });
    return null;
  }
  if (end <= start) {
    diagnostics.push({
      severity: "error",
      code: "compile.timing_invalid_duration",
      message: `Event "${eventId}" in scene "${scene.id}" has non-positive frame-aligned duration (${start.toFixed(2)}s–${end.toFixed(2)}s).`,
      relatedIds: [scene.id, eventId],
    });
    return null;
  }
  return { start, end };
}

function compileInteraction(scene: ScenePlan, it: NonNullable<ScenePlan["interactions"]>[number], fps: number, diagnostics: StoryDiagnostic[]): StoryInteractionEvent | null {
  const span = checkedInterval(diagnostics, scene, it.id, it.start, it.start + it.duration, fps);
  if (!span) return null;
  const start = span.start;
  const duration = span.end - span.start;
  if (it.type === "talk_and_listen") return { ...it, start, duration };
  if (it.type === "comfort_hug") return { ...it, start, duration };
  if (it.type === "handshake") return { ...it, start, duration };
  if (it.type === "argue_and_flinch") return { ...it, start, duration };
  if (it.type === "approach_and_react") return { ...it, start, duration };
  const fallAt = toLocalTime(it.fallAt, scene.start, fps);
  if (fallAt < 0) {
    diagnostics.push({
      severity: "error",
      code: "compile.timing_scene_spillover",
      message: `Fall trigger "${it.id}" (${it.fallAt.toFixed(2)}s) occurs before scene "${scene.id}" start (${scene.start.toFixed(2)}s); negative local timing was not clamped.`,
      relatedIds: [scene.id, it.id],
    });
    return null;
  }
  return { ...it, start, duration, fallAt };
}

function compileScene(scene: ScenePlan, plan: StoryPlan, bindings: StoryRuntimeBindings, diagnostics: StoryDiagnostic[]): StoryReelSpec | null {
  const sceneBinding = bindings?.scenes?.[scene.id];
  if (sceneBinding !== undefined && (!sceneBinding || typeof sceneBinding !== "object")) { diagnostics.push({ severity: "error", code: "binding.scene_invalid", message: `Scene binding for ${scene.id} must be an object.`, relatedIds: [scene.id] }); return null; }
  if (!sceneBinding) { diagnostics.push({ severity: "error", code: "binding.scene_missing", message: `No explicit runtime environment/collider binding was provided for scene ${scene.id}.`, relatedIds: [scene.id] }); return null; }
  if (!sceneBinding.environmentRoot && !sceneBinding.colliders) { diagnostics.push({ severity: "error", code: "binding.environment_missing", message: `Scene ${scene.id} requires an environment root or collider array.`, relatedIds: [scene.id] }); return null; }
  const sceneDiagnostics: StoryDiagnostic[] = [];
  const characters: StoryReelSpec["characters"][number][] = [];
  for (const id of scene.characterIds) {
    const binding = bindings?.characters?.[id];
    if (!binding) { sceneDiagnostics.push({ severity: "error", code: "binding.character_missing", message: `No pre-resolved R15 rig binding was provided for character ${id}.`, relatedIds: [scene.id, id] }); continue; }
    if (!binding.rig || !Array.isArray(binding.startPos) || binding.startPos.length !== 3 || binding.startPos.some((v) => !Number.isFinite(v))) { sceneDiagnostics.push({ severity: "error", code: "binding.character_invalid", message: `Character ${id} needs an R15 rig and finite three-value start position.`, relatedIds: [scene.id, id] }); continue; }
    const emotionSegments = (scene.emotionSegments?.[id] ?? []).flatMap((e) => {
      const localStart = toLocalTime(e.start, scene.start, plan.frameRate);
      if (localStart < 0) {
        sceneDiagnostics.push({
          severity: "error",
          code: "compile.timing_scene_spillover",
          message: `Emotion segment "${e.id ?? id}" (${e.start.toFixed(2)}s) starts before scene "${scene.id}" (${scene.start.toFixed(2)}s); negative local timing was not clamped.`,
          relatedIds: [scene.id, id],
        });
        return [];
      }
      return [{ ...e, start: localStart }];
    });
    characters.push({ id, rig: binding.rig, assetRef: binding.assetRef, startPos: [...binding.startPos], startYaw: binding.startYaw, height: binding.height, emotionSegments });
  }
  for (const [actorId, segs] of Object.entries(scene.emotionSegments ?? {})) {
    if (segs.length && !scene.characterIds.includes(actorId)) {
      sceneDiagnostics.push({
        severity: "error",
        code: "compile.emotion_actor_unbound",
        message: `Emotion segments for "${actorId}" in scene "${scene.id}" cannot be applied because "${actorId}" is not in scene.characterIds.`,
        relatedIds: [scene.id, actorId],
      });
    }
  }
  const dialogue: NonNullable<StoryReelSpec["dialogue"]>[number][] = [];
  for (const d of scene.dialogue) {
    const span = checkedInterval(sceneDiagnostics, scene, d.id, d.timing.start, d.timing.end, plan.frameRate);
    if (!span) continue;
    dialogue.push({ id: d.id, start: span.start, end: span.end, speakerId: d.speakerId, listenerId: d.listenerId, text: d.text, tone: d.tone, emotion: d.emotion && supportedEmotions.has(d.emotion.emotion) ? d.emotion.emotion : undefined, emotionIntensity: d.emotion && supportedEmotions.has(d.emotion.emotion) ? d.emotion.intensity : undefined, preferShot: d.preferShot });
  }
  // Dialogue interactions are explicit 4F instructions. Action interactions flow through the 6A action adapter once.
  const interactions: StoryInteractionEvent[] = [];
  for (const it of (scene.interactions ?? []).filter((i) => i.type === "talk_and_listen")) {
    const compiled = compileInteraction(scene, it, plan.frameRate, sceneDiagnostics);
    if (compiled) interactions.push(compiled);
  }
  const actions: NonNullable<StoryReelSpec["actionEvents"]>[number][] = [];
  for (const a of scene.actions) {
    if (!a.supportedByPhase6A) {
      sceneDiagnostics.push({ severity: "warning", code: "compile.action_omitted", message: `Unsupported action ${a.kind} was retained in the plan but omitted from Phase 6A playback data.`, relatedIds: [scene.id, a.id], sourceRefs: a.sourceRefs });
      continue;
    }
    if (TWO_ACTOR_PHASE6A_ACTIONS.has(a.kind as ActionEventKind)) {
      if (!a.targetId) {
        sceneDiagnostics.push({ severity: "error", code: "compile.action_target_required", message: `Supported two-actor action "${a.kind}" (${a.id}) requires targetId in scene "${scene.id}".`, relatedIds: [scene.id, a.id, a.actorId], sourceRefs: a.sourceRefs });
        continue;
      }
      if (a.targetId === a.actorId) {
        sceneDiagnostics.push({ severity: "error", code: "compile.action_self_target", message: `Two-actor action "${a.kind}" (${a.id}) cannot target "${a.actorId}" itself.`, relatedIds: [scene.id, a.id, a.actorId], sourceRefs: a.sourceRefs });
        continue;
      }
    }
    const span = checkedInterval(sceneDiagnostics, scene, a.id, a.timing.start, a.timing.end, plan.frameRate);
    if (!span) continue;
    let worldTarget = a.worldTarget ? ([...a.worldTarget] as [number, number, number]) : undefined;
    if (a.kind === "point" && a.targetId && !worldTarget) {
      const targetBinding = bindings?.characters?.[a.targetId];
      if (!targetBinding || !Array.isArray(targetBinding.startPos) || targetBinding.startPos.length !== 3 || targetBinding.startPos.some((v) => !Number.isFinite(v))) {
        sceneDiagnostics.push({ severity: "error", code: "binding.character_missing", message: `Point target character "${a.targetId}" has no valid runtime binding for "${a.id}" in scene "${scene.id}".`, relatedIds: [scene.id, a.id, a.targetId], sourceRefs: a.sourceRefs });
        continue;
      }
      const targetHeight = targetBinding.height ?? 1.75;
      worldTarget = [targetBinding.startPos[0], targetBinding.startPos[1] + targetHeight * 0.72, targetBinding.startPos[2]];
    }
    actions.push({ id: a.id, kind: a.kind as NonNullable<StoryReelSpec["actionEvents"]>[number]["kind"], start: span.start, end: span.end, duration: span.end - span.start, actorId: a.actorId, targetId: a.targetId, worldTarget, emotion: a.emotion?.emotion, intensity: a.emotion?.intensity });
  }
  const storyBeats: NonNullable<StoryReelSpec["storyBeats"]>[number][] = [];
  for (const b of scene.beats) {
    const span = checkedInterval(sceneDiagnostics, scene, b.id, b.start, b.end, plan.frameRate);
    if (!span) continue;
    const shot = scene.shotIntents.find((s) => s.sourceEventIds.includes(b.id));
    storyBeats.push({ id: b.id, kind: b.kind, start: span.start, end: span.end, primaryCharacterId: b.primaryCharacterId, secondaryCharacterId: b.secondaryCharacterId, preferredShot: shot?.preferredShot ?? b.preferredShot, preferredMovement: shot?.preferredMovement ?? b.preferredMovement });
  }
  for (const item of scene.narration ?? []) checkedInterval(sceneDiagnostics, scene, item.id, item.timing.start, item.timing.end, plan.frameRate);
  for (const item of scene.pauses ?? []) checkedInterval(sceneDiagnostics, scene, item.id, item.timing.start, item.timing.end, plan.frameRate);
  const sceneStartFrame = Math.round(scene.start * plan.frameRate);
  const durationFrames = Math.max(1, Math.round(scene.end * plan.frameRate) - sceneStartFrame);
  const duration = durationFrames / plan.frameRate;
  const spec: StoryReelSpec = {
    metadata: { id: scene.id, title: `${plan.title} — ${scene.label}`, description: `Compiled from approved story ${plan.storyId}` },
    frameRate: plan.frameRate,
    duration,
    aspect: aspectSize(plan.aspect),
    scene: { id: scene.id, environmentRef: sceneBinding.environmentRef, environmentRoot: sceneBinding.environmentRoot, colliders: sceneBinding.colliders },
    characters: characters.sort((a, b) => stable(a.id, b.id)),
    dialogue: dialogue.sort((a, b) => a.start - b.start || stable(a.id ?? "", b.id ?? "")),
    interactions: interactions.sort((a, b) => a.start - b.start || stable(a.id ?? "", b.id ?? "")),
    actionEvents: actions.sort((a, b) => a.start - b.start || stable(a.id ?? "", b.id ?? "")),
    storyBeats: storyBeats.sort((a, b) => a.start - b.start || stable(a.id ?? "", b.id ?? "")),
    directingPreferences: scene.directingPreferences,
    continuity: { enabled: true },
    composition: {
      enabled: true,
      ...(sceneBinding.importantObjects?.length ? { importantObjects: [...sceneBinding.importantObjects] } : {}),
    },
  };
  if (sceneDiagnostics.some((d) => d.severity === "error")) {
    diagnostics.push(...sceneDiagnostics);
    return null;
  }
  diagnostics.push(...sceneDiagnostics);
  const validation = validateStoryReelSpec(spec);
  for (const d of validation.diagnostics) diagnostics.push({ severity: d.severity, code: `phase6a.${d.code}`, message: d.message, path: d.path, relatedIds: [scene.id] });
  return validation.valid ? spec : null;
}

/** Compiles each scene independently. It does not resolve assets or implement continuous scene switching. */
export function compileStoryPlan(plan: StoryPlan, bindings: StoryRuntimeBindings): CompilationResult {
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.scenes)) return { bundle: null, diagnostics: [{ severity: "error", code: "compile.plan_invalid", message: "A validated StoryPlan object is required." }] };
  if (!bindings || typeof bindings !== "object") return { bundle: null, diagnostics: [{ severity: "error", code: "compile.bindings_invalid", message: "An explicit runtime bindings object is required." }] };
  const diagnostics: StoryDiagnostic[] = [...plan.diagnostics];
  if (!plan.scenes.length) diagnostics.push({ severity: "error", code: "compile.no_scenes", message: "Cannot compile a story plan without scenes." });
  const segments: CompilationBundle["segments"][number][] = [];
  const narration: CompilationBundle["narration"][number][] = [];
  const pauses: CompilationBundle["pauses"][number][] = [];
  for (const scene of [...plan.scenes].sort((a, b) => a.index - b.index || stable(a.id, b.id))) {
    for (const item of scene.narration ?? []) narration.push({ sceneId: scene.id, globalStart: frameTime(item.timing.start, plan.frameRate), globalEnd: frameTime(item.timing.end, plan.frameRate), text: item.text, sourceRefs: item.sourceRefs });
    for (const item of scene.pauses ?? []) pauses.push({ sceneId: scene.id, globalStart: frameTime(item.timing.start, plan.frameRate), globalEnd: frameTime(item.timing.end, plan.frameRate), sourceRefs: item.sourceRefs });
    const spec = compileScene(scene, plan, bindings, diagnostics);
    if (spec) segments.push({ sceneId: scene.id, globalStart: frameTime(scene.start, plan.frameRate), globalEnd: frameTime(scene.end, plan.frameRate), spec });
  }
  const errors = diagnostics.some((d) => d.severity === "error");
  if (errors || segments.length !== plan.scenes.length) return { bundle: null, diagnostics };
  if (narration.length) diagnostics.push({ severity: "info", code: "compile.narration_external", message: "Narration timing and text are preserved in the bundle; Phase 6A has no narration audio playback field." });
  const bundle: CompilationBundle = { storyId: plan.storyId, aspect: plan.aspect, frameRate: plan.frameRate, duration: frameTime(plan.duration, plan.frameRate), segments, narration, pauses, transitions: plan.scenes.map((s) => s.incomingTransition).filter((t): t is NonNullable<typeof t> => Boolean(t)).map((t) => ({ ...t, duration: frameTime(t.duration, plan.frameRate) })), diagnostics };
  return { bundle, diagnostics };
}
