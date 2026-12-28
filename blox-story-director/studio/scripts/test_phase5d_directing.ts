import assert from "node:assert/strict";
import {
  CameraPoseState,
  createCameraController,
} from "../src/animation/camera";
import {
  DirectingCharacterInput,
  DirectingSceneInput,
  createIntelligentDirector,
} from "../src/animation/directing";

function poseMaxDiff(a: CameraPoseState, b: CameraPoseState): number {
  let m = 0;
  for (let i = 0; i < 3; i++) {
    m = Math.max(m, Math.abs(a.position[i] - b.position[i]));
    m = Math.max(m, Math.abs(a.target[i] - b.target[i]));
  }
  return Math.max(
    m,
    Math.abs(a.rollDeg - b.rollDeg),
    Math.abs(a.fov - b.fov),
    Math.abs(a.focusDistance - b.focusDistance),
    Math.abs(a.aperture - b.aperture),
    Math.abs(a.maxBlur - b.maxBlur),
  );
}

function makeActors(): [DirectingCharacterInput, DirectingCharacterInput] {
  return [
    {
      id: "noah",
      role: "protagonist",
      position: [-1.05, 0, 0.2],
      getYaw: () => 1.38,
      height: 2.05,
      headOffsetY: 1.65,
      chestOffsetY: 1.15,
      pelvisOffsetY: 0.96,
    },
    {
      id: "ben",
      role: "partner",
      position: [1.25, 0, -0.35],
      getYaw: () => -1.42,
      height: 2.05,
      headOffsetY: 1.65,
      chestOffsetY: 1.15,
      pelvisOffsetY: 0.96,
    },
  ];
}

function testDialogueDirecting(): void {
  const [noah, ben] = makeActors();
  const dir = createIntelligentDirector({
    aspect: { width: 720, height: 1280 },
    settings: { minimumShotDuration: 1.0, maximumShotDuration: 4.0 },
  });

  // 1. Casual opening dialogue -> two_shot, then speaker close-up + listener reaction + emotional CU
  const plan = dir.generatePlan({
    sceneDuration: 16.0,
    characters: [noah, ben],
    dialogue: [
      {
        id: "casual_line",
        start: 0.0,
        end: 2.5,
        speakerId: "noah",
        listenerId: "ben",
        tone: "casual",
        importance: 0.45,
      },
      {
        id: "tense_with_reaction",
        start: 2.5,
        end: 6.5,
        speakerId: "noah",
        listenerId: "ben",
        tone: "tense",
        importance: 0.72,
        preferShot: "speaker_cu",
        listenerReaction: {
          at: 5.0,
          duration: 1.4,
          emotion: "surprised",
          intensity: 0.85,
          importance: 0.88,
        },
      },
      {
        id: "emotional_line",
        start: 6.5,
        end: 9.5,
        speakerId: "noah",
        listenerId: "ben",
        tone: "emotional",
        emotion: "sad",
        emotionIntensity: 0.86,
        importance: 0.88,
      },
      {
        id: "long_monologue",
        start: 9.5,
        end: 16.0,
        speakerId: "ben",
        listenerId: "noah",
        tone: "tense",
        importance: 0.65,
        preferShot: "speaker_cu",
      },
    ],
  });

  const casualDec = plan.inspectAt(1.0);
  assert.equal(casualDec?.shotType, "two_shot", "Casual dialogue must favor two-shot");

  const spkDec = plan.inspectAt(3.2);
  assert.equal(spkDec?.shotType, "speaker_cu");
  assert.equal(spkDec?.primarySubjectId, "noah");

  const reactDec = plan.inspectAt(5.0);
  assert.equal(reactDec?.shotType, "reaction_cu", "Listener reaction should cut to Ben");
  assert.equal(reactDec?.primarySubjectId, "ben");

  const emoDec = plan.inspectAt(7.8);
  assert.equal(emoDec?.shotType, "emotional_cu", "Emotional dialogue should use emotional_cu");
  assert.equal(emoDec?.primarySubjectId, "noah");

  // Long dialogue alternates cleanly instead of holding a single shot for 6.5s
  const longSlices = plan.decisions.filter((d) => d.start >= 9.4 && d.end <= 16.05);
  assert.ok(longSlices.length >= 2, `Expected long dialogue alternation >= 2 shots, got ${longSlices.length}`);
  assert.ok(
    longSlices.some((d) => d.primarySubjectId === "noah" && (d.shotType === "reaction_cu" || d.shotType === "listener_cu")),
    "Long dialogue should include listener coverage cutaway",
  );
}

function testEmotionAndNeutralFallback(): void {
  const [noah, ben] = makeActors();
  const dir = createIntelligentDirector();

  const neutralPlan = dir.generatePlan({
    sceneDuration: 3.0,
    characters: [noah, ben],
    dialogue: [{ start: 0, end: 3.0, speakerId: "noah", listenerId: "ben" }],
  });
  const nd = neutralPlan.inspectAt(1.5)!;
  assert.equal(nd.emotion, "neutral", "Missing emotion must remain neutral without inventing emotion");
  assert.equal(nd.emotionIntensity, 0, "Missing intensity must remain 0");

  const fearVsHappy = dir.generatePlan({
    sceneDuration: 6.0,
    characters: [noah, ben],
    dialogue: [
      {
        start: 0,
        end: 3.0,
        speakerId: "noah",
        listenerId: "ben",
        tone: "emotional",
        emotion: "scared",
        emotionIntensity: 0.85,
      },
      {
        start: 3.0,
        end: 6.0,
        speakerId: "noah",
        listenerId: "ben",
        tone: "casual",
        emotion: "happy",
        emotionIntensity: 0.55,
      },
    ],
  });
  const dFear = fearVsHappy.inspectAt(1.5)!;
  const dHappy = fearVsHappy.inspectAt(4.5)!;
  assert.equal(dFear.shotType, "emotional_cu");
  assert.equal(dFear.movementFlavor, "handheld");
  assert.equal(dHappy.shotType, "two_shot");
}

function testActionAndStoryBeats(): void {
  const [noah, ben] = makeActors();
  const dir = createIntelligentDirector();
  const plan = dir.generatePlan({
    sceneDuration: 15.0,
    characters: [noah, ben],
    interactions: [
      { kind: "entrance", actorId: "noah", start: 0.0, duration: 2.0 },
      { kind: "fall", actorId: "noah", targetId: "ben", start: 2.0, duration: 2.6, importance: 0.92 },
      { kind: "argue", actorId: "noah", targetId: "ben", start: 4.6, duration: 2.4, importance: 0.82 },
      { kind: "discovery", actorId: "ben", worldTarget: [3.2, 0.8, -2.5], start: 7.0, duration: 2.8, importance: 0.85 },
      { kind: "hug", actorId: "ben", targetId: "noah", start: 9.8, duration: 2.4, emotion: "happy", intensity: 0.8 },
      { kind: "reveal", actorId: "ben", start: 12.2, duration: 2.8, emotion: "angry", intensity: 0.9 },
    ],
  });

  assert.equal(plan.inspectAt(0.8)?.shotType, "entrance");
  assert.equal(plan.inspectAt(2.5)?.shotType, "two_shot", "Fall should show wide/two-shot impact");
  assert.equal(plan.inspectAt(4.0)?.shotType, "reaction_cu", "Witness Ben reaction during fall recovery");
  assert.equal(plan.inspectAt(5.5)?.shotType, "ots_left");
  assert.equal(plan.inspectAt(7.5)?.shotType, "reaction_cu", "Discovery opens on character reaction");
  assert.equal(plan.inspectAt(8.8)?.shotType, "wide", "Discovery pivots to reveal target");
  assert.equal(plan.inspectAt(10.8)?.shotType, "two_shot", "Hug requires paired two-shot framing");
  assert.equal(plan.inspectAt(13.5)?.shotType, "villain_reveal");
}

function testTimelineConstraintsAndContinuity(): void {
  const [noah, ben] = makeActors();
  const dir = createIntelligentDirector({
    settings: {
      minimumShotDuration: 1.2,
      maximumShotDuration: 4.0,
      cutImportanceThreshold: 0.85,
    },
  });

  // Low-importance 0.4s micro-blip must get absorbed (`no jittery micro-cuts`),
  // while high-importance 0.8s cut (`importance: 0.92`) IS allowed to cut!
  const plan = dir.generatePlan({
    sceneDuration: 10.0,
    characters: [noah, ben],
    dialogue: [
      { start: 0, end: 2.0, speakerId: "noah", listenerId: "ben", tone: "tense", preferShot: "speaker_cu", importance: 0.6 },
      { start: 2.0, end: 2.4, speakerId: "ben", listenerId: "noah", tone: "tense", preferShot: "medium_close_up", importance: 0.4 },
      { start: 2.4, end: 3.25, speakerId: "ben", listenerId: "noah", tone: "emotional", emotion: "surprised", emotionIntensity: 0.9, importance: 0.92 },
      { start: 3.25, end: 10.0, speakerId: "noah", listenerId: "ben", tone: "casual", importance: 0.5 },
    ],
  });

  // Verify zero gaps, valid strictly ordered intervals, and maxShotDuration respected
  assert.equal(plan.decisions[0].start, 0);
  assert.equal(plan.decisions[plan.decisions.length - 1].end, 10.0);
  for (let i = 0; i < plan.decisions.length; i++) {
    const d = plan.decisions[i];
    assert.ok(d.duration <= 4.05, `Shot ${d.id} exceeded maximumShotDuration: ${d.duration}`);
    if (d.importance < 0.85) {
      assert.ok(d.duration >= 1.19, `Low-importance micro-cut leaked through: ${d.id} (${d.duration}s)`);
    }
    if (i > 0) {
      assert.ok(Math.abs(d.start - plan.decisions[i - 1].end) < 1e-4, "Contiguous boundary mismatch");
    }
  }
}

function testDeterminism(): number {
  const [noah, ben] = makeActors();
  const input: DirectingSceneInput = {
    sceneDuration: 14.0,
    characters: [noah, ben],
    storyBeats: [
      { kind: "establishing", start: 0, end: 2.0, primaryCharacterId: "noah", secondaryCharacterId: "ben" },
      { kind: "emotional_reveal", start: 6.5, end: 10.0, primaryCharacterId: "noah", secondaryCharacterId: "ben", emotionalIntensity: 0.85 },
      { kind: "resolution", start: 10.0, end: 14.0, primaryCharacterId: "noah", secondaryCharacterId: "ben" },
    ],
    dialogue: [
      {
        start: 2.0,
        end: 6.5,
        speakerId: "noah",
        listenerId: "ben",
        tone: "tense",
        preferShot: "speaker_cu",
        listenerReaction: { at: 4.9, duration: 1.4, emotion: "surprised", intensity: 0.85, importance: 0.9 },
      },
      {
        start: 6.5,
        end: 10.0,
        speakerId: "noah",
        listenerId: "ben",
        tone: "emotional",
        emotion: "sad",
        emotionIntensity: 0.88,
      },
    ],
    interactions: [{ kind: "hug", actorId: "ben", targetId: "noah", start: 10.0, duration: 2.5 }],
  };

  const dir1 = createIntelligentDirector({ aspect: { width: 720, height: 1280 } });
  const dir2 = createIntelligentDirector({ aspect: { width: 720, height: 1280 } });
  const plan1 = dir1.generatePlan(input);
  const plan2 = dir2.generatePlan(input);
  assert.deepEqual(
    plan1.decisions,
    plan2.decisions,
    "Repeated plan generation with identical inputs must yield identical decisions",
  );

  const ctl = createCameraController({ defaultAspect: plan1.aspect });
  ctl.registerClips(plan1.cameraClips);

  const ts: number[] = [];
  for (let i = 0; i <= 140; i++) ts.push(Number((i * 0.1).toFixed(4)));
  const fwd = ts.map((t) => ctl.evaluate(t));

  let maxDiff = 0;
  for (let i = ts.length - 1; i >= 0; i--) {
    maxDiff = Math.max(maxDiff, poseMaxDiff(fwd[i], ctl.evaluate(ts[i])));
  }

  const idx = ts.map((_, i) => i);
  let seed = 777;
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }
  for (const k of idx) {
    maxDiff = Math.max(maxDiff, poseMaxDiff(fwd[k], ctl.evaluate(ts[k])));
  }

  assert.ok(maxDiff <= 1e-6, `Phase 5D determinism exceeded tolerance: ${maxDiff}`);
  return maxDiff;
}

function main(): void {
  testDialogueDirecting();
  testEmotionAndNeutralFallback();
  testActionAndStoryBeats();
  testTimelineConstraintsAndContinuity();
  const detMaxDiff = testDeterminism();
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5D",
        determinismMaxDiff: detMaxDiff,
        checks: [
          "dialogue_casual_speaker_listener_long_emotional",
          "emotion_intensity_scaling_and_neutral_fallback",
          "actions_entrance_fall_argue_discovery_hug_reveal",
          "timeline_min_max_duration_continuity_and_overrides",
          "determinism_plan_and_forward_reverse_shuffled_poses",
        ],
      },
      null,
      2,
    ),
  );
}

main();
