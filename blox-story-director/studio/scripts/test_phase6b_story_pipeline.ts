import assert from "node:assert/strict";
import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { StoryTimelineRunner } from "../src/storyReelOrchestrator";
import {
  FixtureInterpretationProvider, approveAndCanonicalize, compileStoryPlan, interpretStory, planActingAndCamera, planStory,
  phase6BInterpretationFixture, phase6BStoryInput, validateCanonicalStory, validateInterpretationDraft, validateStoryInput,
} from "../src/story";
import type { CanonicalStory, StoryInput, StoryRuntimeBindings } from "../src/story";

function rig(seed: string) {
  const root = new THREE.Group(); root.name = `${seed}_root`;
  const pelvis = new THREE.Group(); pelvis.name = `${seed}_Pelvis`; root.add(pelvis);
  for (const suffix of ["_TorsoJ", "_HeadJ", "_Shoulder_L", "_Shoulder_R", "_Elbow_L", "_Elbow_R", "_Hand_L", "_Hand_R", "_Hip_L", "_Hip_R", "_Knee_L", "_Knee_R"]) { const joint = new THREE.Group(); joint.name = `${seed}${suffix}`; pelvis.add(joint); }
  return bindR15Rig(root);
}

async function main() {
  assert.equal(validateStoryInput(phase6BStoryInput).valid, true);
  assert.equal(validateStoryInput(null).valid, false);
  assert.equal(validateStoryInput({ ...phase6BStoryInput, blocks: [null] }).valid, false);
  assert.equal(validateStoryInput({ ...phase6BStoryInput, blocks: [phase6BStoryInput.blocks[0], phase6BStoryInput.blocks[0]] }).valid, false, "duplicate source IDs rejected");
  const provider = new FixtureInterpretationProvider(phase6BInterpretationFixture);
  const interpreted = await interpretStory(phase6BStoryInput, provider);
  assert.ok(interpreted.draft, "fixture provider returns a typed draft");
  const failedProvider = await interpretStory(phase6BStoryInput, { id: "fake-failure", version: "1", interpret: async () => { throw new Error("fixture provider failure"); } });
  assert.equal(failedProvider.draft, null);
  assert.ok(failedProvider.diagnostics.some((d) => d.code === "interpretation.provider_failed"));
  assert.equal(approveAndCanonicalize(phase6BStoryInput, interpreted.draft!, { approved: false, approvedBy: "", revision: "" }).story, null, "approval is mandatory");
  assert.equal(approveAndCanonicalize(phase6BStoryInput, interpreted.draft!, null as any).story, null, "malformed approval returns diagnostics");
  const canonical = approveAndCanonicalize(phase6BStoryInput, interpreted.draft!, { approved: true, approvedBy: "QA reviewer", revision: "fixture-1" });
  assert.ok(canonical.story, JSON.stringify(canonical.diagnostics));
  assert.equal(canonical.story!.characters.length, 3);
  assert.equal(canonical.story!.events.some((e) => e.kind === "narration"), true);
  const shuffledDraft = structuredClone(interpreted.draft!);
  (shuffledDraft.characters as any).reverse(); (shuffledDraft.events as any).reverse(); (shuffledDraft.relationships as any).reverse();
  const shuffledCanonical = approveAndCanonicalize(phase6BStoryInput, shuffledDraft, { approved: true, approvedBy: "QA reviewer", revision: "fixture-1" });
  assert.ok(shuffledCanonical.story);
  assert.equal(JSON.stringify(canonical.story), JSON.stringify(shuffledCanonical.story), "canonical IDs and ordering ignore semantically irrelevant draft array order");
  const missingSpeakerDraft = structuredClone(interpreted.draft!);
  (missingSpeakerDraft.events.find((e) => e.kind === "dialogue") as any).speakerId = undefined;
  const missingSpeaker = approveAndCanonicalize(phase6BStoryInput, missingSpeakerDraft, { approved: true, approvedBy: "reviewer", revision: "missing-speaker" });
  assert.equal(missingSpeaker.story, null);
  assert.ok(missingSpeaker.diagnostics.some((d) => d.code === "dialogue.speaker_missing"));
  const invalidConfidenceDraft = structuredClone(interpreted.draft!);
  (invalidConfidenceDraft.characters[0] as any).confidence.value = 1.5;
  assert.equal((await interpretStory(phase6BStoryInput, new FixtureInterpretationProvider(invalidConfidenceDraft))).draft, null, "out of range confidence rejected");

  const ambiguousDraft = structuredClone(interpreted.draft!);
  (ambiguousDraft.characters[1] as any).aliases = ["Milo"];
  (ambiguousDraft.events[1] as any).speakerId = "Milo";
  const ambiguous = approveAndCanonicalize(phase6BStoryInput, ambiguousDraft, { approved: true, approvedBy: "reviewer", revision: "bad-alias" });
  assert.equal(ambiguous.story, null);
  assert.ok(ambiguous.diagnostics.some((d) => d.code === "identity.ambiguous"));

  const planner = planStory(canonical.story!);
  assert.ok(planner.plan, JSON.stringify(planner.diagnostics));
  assert.equal(planner.plan!.scenes.length, 2);
  assert.equal(planner.plan!.scenes[1].flashback, true);
  assert.equal(planner.plan!.scenes[1].dialogue.length, 2);
  assert.ok(planner.plan!.scenes[1].dialogue[0].timing.start < planner.plan!.scenes[1].dialogue[1].timing.end && planner.plan!.scenes[1].dialogue[1].timing.start < planner.plan!.scenes[1].dialogue[0].timing.end, "simultaneous dialogue is preserved");
  assert.ok(planner.diagnostics.some((d) => d.code === "timing.vo_script_conflict"), "VO is authoritative while explicit interval conflict is diagnosed");
  assert.equal(planner.plan!.scenes[0].dialogue[0].timing.provenance, "vo_alignment");
  assert.equal(planner.plan!.scenes[0].dialogue[0].scriptTiming?.provenance, "explicit", "original explicit timing is retained alongside authoritative VO timing");
  assert.ok(planner.diagnostics.some((d) => d.code === "action.unsupported"), "unsupported action remains represented as a warning");
  assert.equal(planner.plan!.scenes[1].actions.some((a) => a.kind === "point" && a.supportedByPhase6A), true);
  assert.equal(planner.plan!.scenes[1].actions.some((a) => a.kind === "entrance" && !a.supportedByPhase6A), true);
  assert.ok(planner.plan!.scenes[1].actions.some((a) => a.kind === "point" && a.timing.start < planner.plan!.scenes[1].dialogue[0].timing.end && a.timing.end > planner.plan!.scenes[1].dialogue[0].timing.start), "concurrent action/dialogue timing is preserved");
  const acting = planActingAndCamera(planner.plan!);
  assert.ok(acting.plan);
  assert.ok(acting.plan!.scenes[0].interactions?.some((i) => i.type === "talk_and_listen"));
  assert.ok(acting.plan!.scenes[1].interactions?.some((i) => i.type === "comfort_hug"));
  assert.ok(acting.plan!.scenes[1].shotIntents.some((s) => s.preferredShot === "two_shot"));
  const mappingScene = acting.plan!.scenes[1];
  const extraActions = [
    { id: "map_handshake", kind: "handshake", actorId: "milo", targetId: "ben", timing: { start: 7, end: 8, provenance: "explicit" }, supportedByPhase6A: true },
    { id: "map_argue", kind: "argue", actorId: "amy", targetId: "ben", timing: { start: 8, end: 9, provenance: "explicit" }, supportedByPhase6A: true },
    { id: "map_approach", kind: "approach", actorId: "milo", targetId: "amy", timing: { start: 9, end: 10, provenance: "explicit" }, supportedByPhase6A: true },
    { id: "map_fall", kind: "fall", actorId: "ben", targetId: "milo", timing: { start: 10, end: 11, provenance: "explicit" }, supportedByPhase6A: true },
  ] as any;
  const mapping = planActingAndCamera({ ...acting.plan!, scenes: [{ ...mappingScene, actions: extraActions }] });
  for (const kind of ["handshake", "argue_and_flinch", "approach_and_react", "fall_and_concern"]) assert.ok(mapping.plan!.scenes[0].interactions?.some((i) => i.type === kind));

  const noBindings = compileStoryPlan(acting.plan!, { characters: {}, scenes: {} });
  assert.equal(noBindings.bundle, null);
  assert.ok(noBindings.diagnostics.some((d) => d.code === "binding.scene_missing"));
  const bindings: StoryRuntimeBindings = { characters: {}, scenes: {} };
  for (const id of ["milo", "amy", "ben"]) bindings.characters[id] = { rig: rig(id), startPos: [id === "milo" ? -0.8 : id === "amy" ? 0.8 : 0, 0, 0], startYaw: 0 };
  for (const scene of acting.plan!.scenes) bindings.scenes[scene.id] = { colliders: [] };
  const badBindings: StoryRuntimeBindings = { ...bindings, characters: { ...bindings.characters, milo: { rig: rig("bad"), startPos: [] as any } } };
  assert.ok(compileStoryPlan(acting.plan!, badBindings).diagnostics.some((d) => d.code === "binding.character_invalid"));
  const compiled = compileStoryPlan(acting.plan!, bindings);
  assert.ok(compiled.bundle, JSON.stringify(compiled.diagnostics));
  assert.equal(compileStoryPlan({ ...acting.plan!, frameRate: 0 }, bindings).bundle, null, "generated Phase 6A specs are validated before returning");
  assert.equal(compiled.bundle!.segments.length, 2);
  assert.equal(compiled.bundle!.segments[0].spec.aspect.width, 720);
  assert.equal(compiled.bundle!.narration.length, 1, "narration remains in the bundle for an audio layer outside Phase 6A");
  assert.equal(compiled.bundle!.pauses.length, 1, "explicit pause remains in the scene bundle");
  for (const segment of compiled.bundle!.segments) for (const line of segment.spec.dialogue ?? []) assert.equal(Math.abs(line.start * segment.spec.frameRate - Math.round(line.start * segment.spec.frameRate)) < 1e-8, true, "compiled timing is frame-quantized");
  assert.equal(compiled.bundle!.pauses.length, 1, "explicit pause remains in the scene bundle");
  assert.equal(compiled.bundle!.transitions[0].kind, "flashback");
  assert.equal(Math.abs(compiled.bundle!.segments[1].globalStart * compiled.bundle!.frameRate - Math.round(compiled.bundle!.segments[1].globalStart * compiled.bundle!.frameRate)) < 1e-8, true, "bundle offsets are frame-quantized");
  const repeated = compileStoryPlan(acting.plan!, bindings);
  const signature = (bundle: typeof compiled.bundle) => JSON.stringify(bundle?.segments.map((s) => ({ id: s.spec.metadata.id, duration: s.spec.duration, dialogue: s.spec.dialogue, interactions: s.spec.interactions, actions: s.spec.actionEvents, beats: s.spec.storyBeats, width: s.spec.aspect.width, height: s.spec.aspect.height })));
  assert.equal(signature(compiled.bundle), signature(repeated.bundle), "compilation is repeatable");
  assert.ok(!compiled.bundle!.segments[1].spec.actionEvents?.some((a) => a.kind === "entrance"), "unsupported action omitted from executable spec");

  for (const segment of compiled.bundle!.segments) {
    const runner = await StoryTimelineRunner.prepare(segment.spec);
    const times = [0, segment.spec.duration * 0.35, segment.spec.duration * 0.7, segment.spec.duration];
    const frameSignature = (t: number) => {
      const f = runner.evaluateAt(t);
      return JSON.stringify({ frame: f.frame, actors: Object.fromEntries(Object.entries(f.actors).map(([id, a]) => [id, { pos: a.sample.pos, mode: a.sample.mode, pose: a.pose?.torso, face: a.facial.expression }])), camera: { pos: f.camera.position, target: f.camera.target }, shot: f.decision?.shotType });
    };
    const forward = new Map(times.map((t) => [t, frameSignature(t)]));
    for (const t of [...times].reverse()) assert.equal(frameSignature(t), forward.get(t), "reverse timestamp evaluation matches");
    for (const t of [times[2], times[0], times[3], times[1]]) assert.equal(frameSignature(t), forward.get(t), "shuffled timestamp evaluation matches");
    runner.dispose();
  }

  const landscapeInput = { ...phase6BStoryInput, id: "landscape_story", constraints: { ...phase6BStoryInput.constraints!, aspect: "landscape_16_9" as const } };
  const landscapeDraft = { ...phase6BInterpretationFixture, inputId: landscapeInput.id };
  const landscapeStory = approveAndCanonicalize(landscapeInput, landscapeDraft, { approved: true, approvedBy: "reviewer", revision: "landscape" });
  assert.ok(landscapeStory.story);
  const landscapePlan = planActingAndCamera(planStory(landscapeStory.story!).plan!).plan!;
  const landscapeBindings: StoryRuntimeBindings = { characters: bindings.characters, scenes: Object.fromEntries(landscapePlan.scenes.map((scene) => [scene.id, { colliders: [] }])) };
  const landscape = compileStoryPlan(landscapePlan, landscapeBindings);
  assert.ok(landscape.bundle);
  assert.equal(landscape.bundle!.segments[0].spec.aspect.width, 1280);
  assert.equal(landscape.bundle!.segments[0].spec.aspect.height, 720);
  const landscapeRunner = await StoryTimelineRunner.prepare(landscape.bundle!.segments[0].spec);
  assert.equal(landscapeRunner.aspectInfo.isLandscape, true);
  landscapeRunner.evaluateAt(0);
  landscapeRunner.dispose();
  const tooShortInput = { ...phase6BStoryInput, id: "too_short", constraints: { ...phase6BStoryInput.constraints!, targetDuration: 2 } };
  const tooShortStory = approveAndCanonicalize(tooShortInput, { ...phase6BInterpretationFixture, inputId: tooShortInput.id }, { approved: true, approvedBy: "reviewer", revision: "too-short" });
  assert.ok(tooShortStory.story);
  const durationFailure = planStory(tooShortStory.story!);
  assert.equal(durationFailure.plan, null);
  assert.ok(durationFailure.diagnostics.some((d) => d.code === "duration.overflow"), "content beyond target duration is reported and not truncated");

  // --- Hardening Regression Tests (Steps 2–6) ---
  const ref = (segmentId: string, startOffset = 0, endOffset = 10) => ({ documentId: "hardening_doc", segmentId, startOffset, endOffset });
  const conf = { value: 0.95, method: "rule" as const };
  const baseHardeningInput: StoryInput = {
    id: "hardening_story", title: "Hardening", locale: "en-US",
    blocks: [
      { kind: "scene_marker", id: "s1", label: "Scene 1", source: ref("s1") },
      { kind: "dialogue", id: "d1", text: "Watch out.", timing: { start: 0, end: 1.2, provenance: "explicit" }, source: ref("d1") },
    ],
  };
  const baseHardeningChars = [
    { id: "milo", canonicalName: "Milo", sourceRefs: [ref("d1")], confidence: conf },
    { id: "amy", canonicalName: "Amy", sourceRefs: [ref("d1")], confidence: conf },
  ];

  // Step 2: Critical two-actor action validation (solo fall, solo hug, multi-actor missing targets, unknown targets).
  for (const kind of ["fall", "hug"] as const) {
    const soloDraft = {
      inputId: baseHardeningInput.id, provider: { id: "fixture", version: "1" }, diagnostics: [],
      characters: baseHardeningChars, relationships: [], sceneCues: [],
      events: [{ id: `solo_${kind}`, kind: "action" as const, action: kind, actorIds: ["milo"], targetIds: [], timing: { start: 1.3, end: 2.3, provenance: "explicit" as const }, sourceRefs: [ref("d1")], confidence: conf }],
    };
    const soloCanon = approveAndCanonicalize(baseHardeningInput, soloDraft, { approved: true, approvedBy: "qa", revision: "r1" });
    assert.ok(soloCanon.story);
    const soloPlan = planStory(soloCanon.story!);
    assert.equal(soloPlan.plan, null, `solo ${kind} must fail before producing a plan`);
    assert.ok(soloPlan.diagnostics.some((d) => d.severity === "error" && d.code === "action.target_required"), `solo ${kind} emits action.target_required`);

    // Defensive check if someone bypasses planStory into planActingAndCamera or compileStoryPlan directly:
    const forgedPlan = structuredClone(acting.plan!);
    forgedPlan.scenes[0].actions = [{ id: `forged_${kind}`, kind, actorId: "milo", timing: { start: 0.2, end: 1.2, provenance: "explicit" }, sourceRefs: [ref("d1")], supportedByPhase6A: true }];
    assert.equal(planActingAndCamera(forgedPlan).plan, null, `acting rejects forged solo ${kind}`);
    assert.equal(compileStoryPlan(forgedPlan, bindings).bundle, null, `compiler rejects forged solo ${kind}`);
  }

  const multiActorDraft = {
    inputId: baseHardeningInput.id, provider: { id: "fixture", version: "1" }, diagnostics: [],
    characters: baseHardeningChars, relationships: [], sceneCues: [],
    events: [{ id: "multi_hug", kind: "action" as const, action: "hug", actorIds: ["milo", "amy"], targetIds: [], timing: { start: 1.2, end: 2.2, provenance: "explicit" as const }, sourceRefs: [ref("d1")], confidence: conf }],
  };
  const multiCanon = approveAndCanonicalize(baseHardeningInput, multiActorDraft, { approved: true, approvedBy: "qa", revision: "r1" });
  assert.ok(multiCanon.story);
  const multiPlan = planStory(multiCanon.story!);
  assert.equal(multiPlan.plan, null, "multiple actors with missing targets must fail clearly");
  assert.ok(multiPlan.diagnostics.some((d) => d.severity === "error" && d.code === "action.multiple_actors"));
  assert.ok(multiPlan.diagnostics.some((d) => d.severity === "error" && d.code === "action.target_required"));

  const unknownTargetDraft = {
    inputId: baseHardeningInput.id, provider: { id: "fixture", version: "1" }, diagnostics: [],
    characters: baseHardeningChars, relationships: [], sceneCues: [],
    events: [{ id: "ghost_hug", kind: "action" as const, action: "hug", actorIds: ["milo"], targetIds: ["ghost_npc"], timing: { start: 1.2, end: 2.2, provenance: "explicit" as const }, sourceRefs: [ref("d1")], confidence: conf }],
  };
  const unknownTargetCanon = approveAndCanonicalize(baseHardeningInput, unknownTargetDraft, { approved: true, approvedBy: "qa", revision: "r1" });
  assert.equal(unknownTargetCanon.story, null, "unknown targetId rejected at canonicalization");
  assert.ok(unknownTargetCanon.diagnostics.some((d) => d.code === "identity.unresolved"));

  // Unknown target passed directly in CanonicalStory is also rejected by validateCanonicalStory / planStory:
  const forgedUnknownTargetStory: CanonicalStory = structuredClone(canonical.story!);
  forgedUnknownTargetStory.events = [{ id: "bad_target_fall", kind: "action", action: "fall", actorIds: ["milo"], targetIds: ["nobody"], timing: { start: 0.2, end: 1.2, provenance: "explicit" }, sourceRefs: [ref("milo_line")] }];
  assert.equal(validateCanonicalStory(forgedUnknownTargetStory).valid, false);
  assert.equal(planStory(forgedUnknownTargetStory).plan, null);

  // Step 3: VO spillover across explicit Scene 2 start (3.85s vs 3.60..4.30s) & event ending before scene starts.
  const spilloverInput = structuredClone(phase6BStoryInput);
  spilloverInput.voiceover = {
    duration: 6.6,
    words: spilloverInput.voiceover!.words.map((w) => w.text === "here." ? { ...w, end: 3.85 } : w),
  };
  const spilloverStory = approveAndCanonicalize(spilloverInput, { ...phase6BInterpretationFixture, inputId: spilloverInput.id }, { approved: true, approvedBy: "qa", revision: "spill" });
  assert.ok(spilloverStory.story);
  const spilloverPlan = planStory(spilloverStory.story!);
  assert.equal(spilloverPlan.plan, null, "VO spillover across Scene 2 action must block planning rather than truncating");
  assert.ok(spilloverPlan.diagnostics.some((d) => d.severity === "error" && d.code === "timing.scene_spillover" && d.message.includes("ben_points") && d.message.includes("clubhouse_journal_scene_02") && d.message.includes("3.60") && d.message.includes("3.85")), JSON.stringify(spilloverPlan.diagnostics));

  // Direct compiler check: negative local start (3.60..4.30 when scene starts at 3.85) AND event ending before scene starts (3.20..3.70 when scene starts at 3.85).
  const directSpillPlan = structuredClone(acting.plan!);
  directSpillPlan.scenes[1] = { ...directSpillPlan.scenes[1], start: 3.85 };
  const directSpillCompile = compileStoryPlan(directSpillPlan, bindings);
  assert.equal(directSpillCompile.bundle, null, "compiler must reject negative scene-local start rather than clamping");
  assert.ok(directSpillCompile.diagnostics.some((d) => d.code === "compile.timing_scene_spillover" && d.message.includes("ben_points") && d.message.includes("clubhouse_journal_scene_02")));

  const beforeStartPlan = structuredClone(acting.plan!);
  beforeStartPlan.scenes[1] = {
    ...beforeStartPlan.scenes[1],
    start: 3.85,
    actions: [{ id: "ended_early", kind: "point", actorId: "ben", targetId: "milo", timing: { start: 3.2, end: 3.7, provenance: "explicit" }, sourceRefs: [ref("ben_points")], supportedByPhase6A: true }],
    dialogue: [],
    interactions: [],
    beats: [],
    emotionSegments: {},
    shotIntents: [],
  };
  const beforeStartCompile = compileStoryPlan(beforeStartPlan, bindings);
  assert.equal(beforeStartCompile.bundle, null);
  assert.ok(beforeStartCompile.diagnostics.some((d) => d.code === "compile.timing_before_scene_start" && d.message.includes("ended_early")));

  // Step 4: Cursor advancement on timed actions/beats, pause duration preservation inside longer blocks, consecutive & mixed pauses.
  assert.equal(compiled.bundle!.pauses.length, 1);
  assert.ok(Math.abs((compiled.bundle!.pauses[0].globalEnd - compiled.bundle!.pauses[0].globalStart) - 0.25) < 0.04, "clubhouse reflective_pause retains 0.25s duration instead of inheriting reveal_beat's 0.8s span");
  assert.ok(compiled.bundle!.pauses[0].globalStart >= 6.3, "reflective_pause starts after timed reveal action/beat advances cursor");

  const cursorInput: StoryInput = {
    id: "cursor_story", title: "Cursor Test", locale: "en-US",
    blocks: [
      { kind: "stage_direction", id: "act_blk", text: "Ben points.", timing: { start: 0.5, end: 2.0, provenance: "explicit" }, source: { documentId: "doc", segmentId: "act_blk" } },
      { kind: "pause", id: "p1_blk", duration: 0.3, source: { documentId: "doc", segmentId: "p1_blk" } },
      { kind: "pause", id: "p2_blk", duration: 0.45, source: { documentId: "doc", segmentId: "p2_blk" } },
      { kind: "stage_direction", id: "beat_blk", text: "Dramatic reveal.", timing: { start: 2.8, end: 4.1, provenance: "explicit" }, source: { documentId: "doc", segmentId: "beat_blk" } },
      { kind: "pause", id: "p3_blk", duration: 0.25, source: { documentId: "doc", segmentId: "p3_blk" } },
      { kind: "dialogue", id: "dlg_blk", speakerText: "Milo", text: "Look!", source: { documentId: "doc", segmentId: "dlg_blk" } },
    ],
  };
  const dRef = (segmentId: string) => [{ documentId: "doc", segmentId }];
  const cursorDraft = {
    inputId: "cursor_story", provider: { id: "fixture", version: "1" }, diagnostics: [],
    characters: [
      { id: "ben", canonicalName: "Ben", sourceRefs: dRef("act_blk"), confidence: conf },
      { id: "milo", canonicalName: "Milo", sourceRefs: dRef("dlg_blk"), confidence: conf },
    ],
    relationships: [], sceneCues: [],
    events: [
      { id: "e_act", kind: "action" as const, action: "point", actorIds: ["ben"], targetIds: ["milo"], timing: { start: 0.5, end: 2.0, provenance: "explicit" as const }, sourceRefs: dRef("act_blk"), confidence: conf },
      { id: "e_p1", kind: "pause" as const, duration: 0.3, sourceRefs: dRef("p1_blk"), confidence: conf },
      { id: "e_p2", kind: "pause" as const, duration: 0.45, sourceRefs: dRef("p2_blk"), confidence: conf },
      { id: "e_beat", kind: "beat" as const, label: "emotional_reveal", participantIds: ["milo", "ben"], timing: { start: 2.8, end: 4.1, provenance: "explicit" as const }, sourceRefs: dRef("beat_blk"), confidence: conf },
      { id: "e_p3", kind: "pause" as const, duration: 0.25, sourceRefs: dRef("p3_blk"), confidence: conf },
      { id: "e_dlg", kind: "dialogue" as const, speakerId: "milo", text: "Look!", sourceRefs: dRef("dlg_blk"), confidence: conf },
    ],
  };
  const cursorCanon = approveAndCanonicalize(cursorInput, cursorDraft, { approved: true, approvedBy: "qa", revision: "r1" });
  assert.ok(cursorCanon.story);
  const cursorPlan = planStory(cursorCanon.story!);
  assert.ok(cursorPlan.plan, JSON.stringify(cursorPlan.diagnostics));
  const pauses = cursorPlan.plan!.scenes[0].pauses!;
  assert.equal(pauses.length, 3);
  assert.ok(Math.abs(pauses[0].timing.start - 2.0) < 1e-6 && Math.abs(pauses[0].timing.end - 2.3) < 1e-6, "untimed pause starts after timed action");
  assert.ok(Math.abs(pauses[1].timing.start - 2.3) < 1e-6 && Math.abs(pauses[1].timing.end - 2.75) < 1e-6, "consecutive pauses advance without overlapping");
  assert.ok(Math.abs(pauses[2].timing.start - 4.1) < 1e-6 && Math.abs(pauses[2].timing.end - 4.35) < 1e-6, "untimed pause starts after timed beat");
  assert.ok(cursorPlan.plan!.scenes[0].dialogue[0].timing.start >= 4.35 - 1e-6, "subsequent untimed dialogue starts after beat + pause");

  // Step 5: Point worldTarget resolution & unsupported action emotion preservation/diagnostics.
  const compiledPoint = compiled.bundle!.segments[1].spec.actionEvents!.find((a) => a.id === "ben_points");
  assert.ok(compiledPoint?.worldTarget, "point action with targetId compiles resolved worldTarget");
  assert.deepEqual(compiledPoint!.worldTarget, [-0.8, 1.75 * 0.72, 0]);
  const oppositeBindings: StoryRuntimeBindings = {
    ...bindings,
    characters: { ...bindings.characters, milo: { ...bindings.characters.milo, startPos: [2.2, 0, -0.5] } },
  };
  const oppositeCompiled = compileStoryPlan(acting.plan!, oppositeBindings);
  const runnerA = await StoryTimelineRunner.prepare(compiled.bundle!.segments[1].spec);
  const runnerB = await StoryTimelineRunner.prepare(oppositeCompiled.bundle!.segments[1].spec);
  const poseA = runnerA.evaluateAt(0.4).actors.ben.pose!;
  const poseB = runnerB.evaluateAt(0.4).actors.ben.pose!;
  runnerA.dispose();
  runnerB.dispose();
  assert.ok(
    Math.abs((poseA.quats.shR?.[1] ?? 0) - (poseB.quats.shR?.[1] ?? 0)) + Math.abs((poseA.quats.head?.[1] ?? 0) - (poseB.quats.head?.[1] ?? 0)) > 0.05,
    "resolved worldTarget changes Ben's actual Phase 6A pointing orientation when Milo moves",
  );

  const emotionUnsupPlan = structuredClone(planner.plan!);
  const benEntersAction = emotionUnsupPlan.scenes[1].actions.find((a) => a.id === "ben_enters")!;
  benEntersAction.emotion = { emotion: "nervous", intensity: 0.7, confidence: conf };
  const emotionActing = planActingAndCamera(emotionUnsupPlan);
  assert.ok(emotionActing.plan);
  assert.ok(emotionActing.diagnostics.some((d) => d.code === "emotion.preserved_on_unsupported_action"));
  assert.ok(emotionActing.plan!.scenes[1].emotionSegments?.ben?.some((e) => e.emotion === "nervous"));
  const emotionBadAction = structuredClone(planner.plan!);
  emotionBadAction.scenes[1].actions.find((a) => a.id === "ben_enters")!.emotion = { emotion: "envious" as any, intensity: 0.7, confidence: conf };
  const badEmotionActing = planActingAndCamera(emotionBadAction);
  assert.ok(badEmotionActing.diagnostics.some((d) => d.code === "emotion.unsupported"), "unsupported emotion on unsupported action still diagnosed");

  // Step 6: Validation improvements (sceneCues.afterBlockId, draft claim ids, approval bypass rejection, VO mismatch diagnostics).
  const missingIdDraft = structuredClone(interpreted.draft!);
  delete (missingIdDraft.characters[0] as any).id;
  assert.ok(validateInterpretationDraft(missingIdDraft, phase6BStoryInput).diagnostics.some((d) => d.code === "draft.id"));

  const badCueStory: CanonicalStory = structuredClone(canonical.story!);
  badCueStory.sceneCues[0] = { ...badCueStory.sceneCues[0], afterBlockId: "missing_block" };
  assert.ok(validateCanonicalStory(badCueStory).diagnostics.some((d) => d.code === "canonical.scene_cue_block"));

  assert.equal(approveAndCanonicalize(phase6BStoryInput, interpreted.draft!, { approved: "yes" as any, approvedBy: "x", revision: "1" }).story, null, "truthy non-boolean approval rejected");
  const forgedUnapproved: any = structuredClone(canonical.story!);
  delete forgedUnapproved.approved.approved;
  assert.ok(validateCanonicalStory(forgedUnapproved).diagnostics.some((d) => d.code === "canonical.approval"), "missing explicit approved:true rejected");

  const voMismatchInput: StoryInput = {
    id: "vo_mismatch", title: "VO Mismatch", locale: "en-US",
    blocks: [
      { kind: "dialogue", id: "line1", speakerText: "Milo", text: "Ben never walked home alone.", source: ref("line1") },
    ],
    voiceover: {
      duration: 2.2,
      words: [
        { start: 0, end: 0.4, text: "Ben" }, { start: 0.4, end: 0.8, text: "never" },
        { start: 0.8, end: 1.3, text: "came" }, { start: 1.3, end: 2.0, text: "here." },
      ],
    },
  };
  const voMismatchDraft = {
    inputId: "vo_mismatch", provider: { id: "fixture", version: "1" }, diagnostics: [],
    characters: [{ id: "milo", canonicalName: "Milo", sourceRefs: [ref("line1")], confidence: conf }],
    relationships: [], sceneCues: [],
    events: [{ id: "d_mismatch", kind: "dialogue" as const, speakerId: "milo", text: "Ben never walked home alone.", sourceRefs: [ref("line1")], confidence: conf }],
  };
  const voMismatchCanon = approveAndCanonicalize(voMismatchInput, voMismatchDraft, { approved: true, approvedBy: "qa", revision: "r1" });
  const voMismatchPlan = planStory(voMismatchCanon.story!);
  assert.ok(voMismatchPlan.plan);
  assert.equal(voMismatchPlan.plan!.scenes[0].dialogue[0].timing.provenance, "planner_estimate", "non-matching VO falls back to planner_estimate rather than claiming vo_alignment");
  assert.ok(voMismatchPlan.diagnostics.some((d) => d.code === "timing.vo_alignment_mismatch"));

  console.log("Phase 6B story pipeline: foundation, approval, planning, action/camera mapping, compilation, runner integration, and determinism passed.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
