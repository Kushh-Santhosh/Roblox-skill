import assert from "node:assert/strict";
import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { createScenePhysicsBake } from "../src/physicsRig";
import {
  StoryReelRunnerStateError,
  StoryReelValidationError,
  StoryTimelineRunner,
  applyStoryActorFrameToRig,
  validateStoryReelSpec,
  type StoryPhysicsBakeFactory,
  type StoryReelSpec,
} from "../src/storyReelOrchestrator";

function makeRig(seed: string) {
  const root = new THREE.Group();
  root.name = `${seed}_root`;
  const pelvis = new THREE.Group(); pelvis.name = `${seed}_Pelvis`; root.add(pelvis);
  for (const suffix of ["_TorsoJ", "_HeadJ", "_Shoulder_L", "_Shoulder_R", "_Elbow_L", "_Elbow_R", "_Hand_L", "_Hand_R", "_Hip_L", "_Hip_R", "_Knee_L", "_Knee_R"]) {
    const joint = new THREE.Group(); joint.name = `${seed}${suffix}`; pelvis.add(joint);
  }
  return bindR15Rig(root);
}

function makeSpec(): StoryReelSpec {
  return {
    metadata: { id: "phase6a_test", title: "Orchestrator Test" },
    frameRate: 30,
    duration: 4,
    aspect: { width: 720, height: 1280 },
    scene: { id: "test_scene", colliders: [] },
    characters: [
      { id: "a", role: "protagonist", rig: makeRig("a"), startPos: [-0.7, 0, 0], startYaw: Math.PI / 2, emotionSegments: [{ emotion: "nervous", intensity: 0.6, start: 0.5 }] },
      { id: "b", role: "partner", rig: makeRig("b"), startPos: [0.7, 0, 0], startYaw: -Math.PI / 2 },
    ],
    dialogue: [{ id: "line", start: 0.5, end: 2.0, speakerId: "a", listenerId: "b", text: "I found the note.", emotion: "nervous", emotionIntensity: 0.6 }],
    interactions: [{ type: "talk_and_listen", speakerId: "a", listenerId: "b", start: 0.5, duration: 1.5, dialogue: "I found the note.", speakerEmotion: "nervous", speakerFace: "nervous", listenerEmotion: "surprised" }],
    storyBeats: [{ kind: "discovery", start: 2, end: 3.2, primaryCharacterId: "b", secondaryCharacterId: "a", emotionalIntensity: 0.8 }],
    actionEvents: [
      { kind: "point", start: 2, duration: 1, actorId: "a", targetId: "b", worldTarget: [2, 1, 0], intensity: 0.9 },
      { kind: "approach", start: 2.8, duration: 0.9, actorId: "a", targetId: "b" },
      { kind: "fall", start: 3.1, duration: 0.8, actorId: "b", targetId: "a" },
    ],
    composition: { enabled: true },
    continuity: { enabled: true },
  };
}

async function main() {
  const validSpec = makeSpec();
  assert.equal(validateStoryReelSpec(validSpec).valid, true, "valid story spec accepted");
  const invalid = makeSpec();
  invalid.frameRate = 0;
  invalid.dialogue = [{ start: 5, end: 6, speakerId: "missing", text: "bad" }];
  const invalidResult = validateStoryReelSpec(invalid);
  assert.equal(invalidResult.valid, false, "invalid story spec rejected");
  assert.ok(invalidResult.diagnostics.length >= 3, "validation reports useful diagnostics");
  await assert.rejects(() => StoryTimelineRunner.prepare(invalid), StoryReelValidationError);

  const malformed = makeSpec() as any;
  malformed.characters = [null, { id: "a", startPos: [] }];
  malformed.dialogue = [null, { id: "dup", start: 0, end: 1, speakerId: "a" }, { id: "dup", start: 0.5, end: 1.5, speakerId: "a" }];
  malformed.storyBeats = [null, { id: "beat", kind: "discovery", start: 1, end: 2, primaryCharacterId: "a", secondaryCharacterId: "absent" }];
  malformed.actionEvents = [{ id: "bad", kind: "point", start: 3.5, duration: 1, actorId: "a" }];
  const malformedResult = validateStoryReelSpec(malformed);
  assert.equal(malformedResult.valid, false);
  assert.ok(malformedResult.diagnostics.some((d) => d.code === "entry.invalid"));
  assert.ok(malformedResult.diagnostics.some((d) => d.code === "event.duplicate"));
  assert.ok(malformedResult.diagnostics.some((d) => d.code === "dialogue.overlap"));
  assert.ok(malformedResult.diagnostics.some((d) => d.code === "event.actor" && d.path?.includes("secondaryCharacterId")));
  assert.ok(malformedResult.diagnostics.some((d) => d.code === "event.time"));
  const warningSpec = makeSpec(); warningSpec.actionEvents = [{ kind: "reveal", start: 1, actorId: "a" }];
  assert.equal(validateStoryReelSpec(warningSpec).valid, true, "directing-only actions are warnings");

  let bakeCount = 0;
  const bakeRates: Array<[number | undefined, number | undefined]> = [];
  const countedFactory: StoryPhysicsBakeFactory = async (opts) => {
    bakeCount++;
    bakeRates.push([opts.fps, opts.subSteps]);
    return createScenePhysicsBake(opts);
  };
  const runner = await StoryTimelineRunner.prepare(validSpec, { physicsBakeFactory: countedFactory });
  assert.equal(bakeCount, 1, "physics is baked once during async preparation");
  assert.equal(runner.physicsBake.duration, validSpec.duration);
  assert.deepEqual(bakeRates[0], [60, 1], "physics bake frequency is independent of output fps");
  assert.equal(runner.physicsBake.fps, 60);
  assert.equal(runner.directingPlan.decisions.length > 0, true, "directing plan compiled");
  const midpoint = runner.evaluateAt(1.25);
  assert.deepEqual(Object.keys(midpoint.actors).sort(), ["a", "b"], "all actor controllers are connected");
  assert.ok(midpoint.camera.position.every(Number.isFinite), "camera evaluation is finite");
  assert.ok(midpoint.actors.a.facial.activeWord, "dialogue produced a facial/lip-sync evaluation");
  assert.equal(midpoint.actors.a.facial.expression, "nervous", "interaction facial expression is wired into frame output");
  assert.notDeepEqual(midpoint.actors.a.pose?.quats.torso, [0, 0, 0, 1], "interaction animation layers are wired into frame pose");
  assert.notDeepEqual(runner.evaluateAt(2.4).actors.a.pose?.quats.shR, [0, 0, 0, 1], "Phase 4C point action is compiled into actor animation");
  assert.ok(runner.evaluateAt(2.4).directing.continuityInspection, "continuity evaluation is integrated");

  const timestamps = [0, 0.5, 1.25, 2, 3.1, 3.9];
  const baseline = new Map(timestamps.map((t) => [t, JSON.stringify(runner.evaluateAt(t))]));
  for (const t of [...timestamps].reverse()) assert.equal(JSON.stringify(runner.evaluateAt(t)), baseline.get(t), `reverse evaluation differs at ${t}`);
  for (const t of [2, 0, 3.9, 1.25, 0.5, 3.1, 1.25, 2]) assert.equal(JSON.stringify(runner.evaluateAt(t)), baseline.get(t), `shuffled or repeated evaluation differs at ${t}`);
  assert.equal(bakeCount, 1, "timestamp evaluation never rebakes physics");
  const isolated = runner.evaluateAt(1.25);
  const baselinePosition = [...isolated.actors.a.sample.pos];
  isolated.actors.a.sample.pos[0] = 999;
  isolated.actors.a.sample.collisions.push("consumer mutation");
  assert.deepEqual(runner.evaluateAt(1.25).actors.a.sample.pos, baselinePosition, "returned sample position is isolated");
  assert.ok(!runner.evaluateAt(1.25).actors.a.sample.collisions.includes("consumer mutation"), "returned collisions are isolated");
  assert.throws(() => runner.evaluateAt(-0.01), RangeError, "out-of-range evaluation fails clearly");
  runner.dispose();
  runner.dispose();
  assert.equal(runner.isDisposed, true);
  assert.throws(() => runner.evaluateAt(1), StoryReelRunnerStateError, "disposed runner rejects evaluation");

  await assert.rejects(
    () => StoryTimelineRunner.prepare(makeSpec(), { physicsBakeFactory: (async () => { throw new Error("injected bake failure"); }) as StoryPhysicsBakeFactory }),
    /injected bake failure/,
    "physics initialization errors remain observable",
  );

  for (const frameRate of [24, 30, 60]) {
    const rateSpec = makeSpec(); rateSpec.frameRate = frameRate;
    const rateRunner = await StoryTimelineRunner.prepare(rateSpec);
    assert.equal(rateRunner.physicsBake.fps, 60, `physics remains 60 Hz at ${frameRate} fps output`);
    rateRunner.dispose();
  }
  const modeSpec = makeSpec();
  modeSpec.duration = 3;
  modeSpec.characters = [
    { id: "a", rig: makeRig("mode_a"), startPos: [0, 0, 0], physicsTriggers: [{ kind: "ragdoll", at: 0.3 }, { kind: "recover", at: 1.5, duration: 0.8 }] },
    { id: "b", rig: makeRig("mode_b"), startPos: [2, 0, 0] },
  ];
  modeSpec.dialogue = []; modeSpec.interactions = []; modeSpec.storyBeats = []; modeSpec.actionEvents = [];
  const modeRunner = await StoryTimelineRunner.prepare(modeSpec);
  const normal = modeRunner.evaluateAt(0.1).actors.a;
  const ragdoll = modeRunner.evaluateAt(0.8).actors.a;
  const recovering = modeRunner.evaluateAt(1.7).actors.a;
  assert.equal(normal.sample.mode, "procedural");
  assert.ok(normal.pose, "normal mode has procedural pose");
  assert.equal(ragdoll.sample.mode, "ragdoll");
  assert.equal(ragdoll.pose, null, "ragdoll mode delegates pose to physics");
  assert.ok(ragdoll.sample.ragdollPose, "ragdoll pose data is present");
  const bakedRootPos = [...ragdoll.sample.ragdollPose!.rootPos];
  const bakedLimbQuat = [...(ragdoll.sample.ragdollPose!.limbLocalQuats.torso ?? [0, 0, 0, 1])];
  ragdoll.sample.ragdollPose!.rootPos[0] = 500;
  if (ragdoll.sample.ragdollPose!.limbLocalQuats.torso) ragdoll.sample.ragdollPose!.limbLocalQuats.torso![0] = 500;
  const ragdollAgain = modeRunner.evaluateAt(0.8).actors.a.sample.ragdollPose!;
  assert.deepEqual(ragdollAgain.rootPos, bakedRootPos, "ragdoll root position is isolated from frame mutation");
  assert.deepEqual(ragdollAgain.limbLocalQuats.torso ?? [0, 0, 0, 1], bakedLimbQuat, "ragdoll limb quaternions are isolated from frame mutation");
  assert.equal(recovering.sample.mode, "recovering");
  assert.ok(recovering.pose, "recovery blends toward the procedural pose");
  const modeRig = makeRig("apply_mode");
  applyStoryActorFrameToRig(modeRig, ragdoll, 0.8);
  assert.ok(Number.isFinite(modeRig.root.position.y), "mode-aware application handles ragdoll");
  applyStoryActorFrameToRig(modeRig, recovering, 1.7);
  applyStoryActorFrameToRig(modeRig, normal, 0.1);
  modeRunner.dispose();
  console.log("PHASE6A_ORCHESTRATOR_OK");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
