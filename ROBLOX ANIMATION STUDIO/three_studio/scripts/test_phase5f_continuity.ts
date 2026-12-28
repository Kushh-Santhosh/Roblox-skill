import * as THREE from "three";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import {
  CameraPoseState,
  CameraShotClip,
  closeUp,
  createCameraAspectInfo,
  createCameraController,
  heroShot,
  overTheShoulderLeft,
  twoShot,
  wideShot,
} from "../src/animation/camera";
import {
  computeInteractionAxis,
  createContinuitySolver,
  evaluateEyelineContinuity,
  evaluateScreenDirectionContinuity,
  type ContinuityCharacterInput,
} from "../src/animation/continuity";
import { createIntelligentDirector, type DirectingSceneInput } from "../src/animation/directing";

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`Phase 5F Assertion Failed: ${msg}`);
}

function makeChar(
  id: string,
  posFn: (t: number) => [number, number, number],
  yawFn: (t: number) => number,
): ContinuityCharacterInput {
  return {
    id,
    position: (t) => posFn(t),
    getYaw: yawFn,
    height: 2.0,
  };
}

function poseDiff(a: CameraPoseState, b: CameraPoseState): number {
  let d = 0;
  for (let i = 0; i < 3; i++) {
    d = Math.max(d, Math.abs(a.position[i] - b.position[i]), Math.abs(a.target[i] - b.target[i]));
  }
  return Math.max(d, Math.abs(a.fov - b.fov), Math.abs(a.rollDeg - b.rollDeg));
}

function testLineOfAction(): void {
  const aspect = createCameraAspectInfo(720, 1280);
  // Noah on left (-1.2, 0, 0), Ben on right (+1.2, 0, 0)
  const noah = makeChar("noah", () => [-1.2, 0, 0], () => Math.PI * 0.5);
  const ben = makeChar("ben", () => [1.2, 0, 0], () => -Math.PI * 0.5);

  const posPose: CameraPoseState = { position: [0, 1.4, 3.2], target: [0, 1.2, 0], rollDeg: 0, fov: 46, focusDistance: 3.2, aperture: 0.0002, maxBlur: 0 };
  const negPose: CameraPoseState = { position: [0, 1.4, -3.2], target: [0, 1.2, 0], rollDeg: 0, fov: 46, focusDistance: 3.2, aperture: 0.0002, maxBlur: 0 };
  const onAxisPose: CameraPoseState = { position: [3.2, 1.4, 0.05], target: [0, 1.2, 0], rollDeg: 0, fov: 46, focusDistance: 3.2, aperture: 0.0002, maxBlur: 0 };

  const aPos = computeInteractionAxis({ actorA: noah, actorB: ben, cameraPose: posPose, aspect, time: 0, preferredPairOrder: ["noah", "ben"] });
  const aNeg = computeInteractionAxis({ actorA: noah, actorB: ben, cameraPose: negPose, aspect, time: 0, preferredPairOrder: ["noah", "ben"] });
  const aOn = computeInteractionAxis({ actorA: noah, actorB: ben, cameraPose: onAxisPose, aspect, time: 0, preferredPairOrder: ["noah", "ben"] });

  assert(aPos.cameraSide === "positive" && aPos.screenOrder === "A_left_B_right", "Camera on +Z must be positive side with Noah left");
  assert(aNeg.cameraSide === "negative" && aNeg.screenOrder === "B_left_A_right", "Camera on -Z must be negative side with screen flip");
  assert(aOn.cameraSide === "on_axis", "Camera along actor axis must classify as on_axis");

  // Moving and passing each other: Noah moves -1 -> +1 over [0..2], coincident at t = 1.0!
  const passA = makeChar("noah", (t) => [-1 + t, 0, 0], () => Math.PI * 0.5);
  const passB = makeChar("ben", (t) => [1 - t, 0, 0], () => -Math.PI * 0.5);
  const aBefore = computeInteractionAxis({ actorA: passA, actorB: passB, cameraPose: posPose, aspect, time: 0.5, preferredPairOrder: ["noah", "ben"] });
  const aCoincident = computeInteractionAxis({ actorA: passA, actorB: passB, cameraPose: posPose, aspect, time: 1.0, preferredPairOrder: ["noah", "ben"] });

  assert(aCoincident.isDegenerate && aCoincident.usedFallbackAxis, "Coincident characters must trigger fallback axis cleanly");
  assert(aCoincident.axisDirXZ[0] === aBefore.axisDirXZ[0] || aCoincident.cameraSide === "positive", "Fallback keeps positive side continuity stably across t=1.0 overlap");
}

function test180DegreeAndCrossings(): void {
  const aspect = createCameraAspectInfo(1280, 720);
  const noah = makeChar("noah", () => [-1.2, 0, 0], () => Math.PI * 0.5);
  const ben = makeChar("ben", () => [1.2, 0, 0], () => -Math.PI * 0.5);

  const clips: CameraShotClip[] = [
    twoShot({ id: "c0_two", characters: [noah, ben], start: 0, duration: 2 }),
    // Reverse OTS with same "left" side crosses line onto -Z unless fixed
    overTheShoulderLeft({ id: "c1_ots_bad", subject: ben, foreground: noah, start: 2, duration: 2 }),
    // Hero reveal exempted
    heroShot({ id: "c2_hero_reveal", target: noah, start: 4, duration: 2 }),
    // Explicit allowed crossing
    twoShot({ id: "c3_cross_ok", characters: [ben, noah], angleDeg: 175, start: 6, duration: 2 }),
    // Continuous shot after crossing (stays on newly established side with no needless correction)
    twoShot({ id: "c4_same_side_after", characters: [ben, noah], angleDeg: 172, start: 8, duration: 2 }),
  ];

  // Make c3/c4 explicitly sit on -Z side
  clips[3] = {
    ...clips[3],
    evaluatePose: (_ctx, out) => ({ ...out, position: [0, 1.5, -4.0], target: [0, 1.2, 0], fov: 46, focusDistance: 4 }),
  };
  clips[4] = {
    ...clips[4],
    evaluatePose: (_ctx, out) => ({ ...out, position: [0.3, 1.5, -4.0], target: [0, 1.2, 0], fov: 46, focusDistance: 4 }),
  };

  const solver = createContinuitySolver({ aspect });
  const res = solver.solveSequence({
    cameraClips: clips,
    characters: [noah, ben],
    crossingInstructions: [
      { id: "allow_c3", time: 6.0, endTime: 7.9, mode: "allow_crossing", reason: "Story twist crossing" },
    ],
    sceneDuration: 10,
  });

  const b1 = res.inspectBoundary(2.0);
  const b2 = res.inspectBoundary(4.0);
  const b3 = res.inspectBoundary(6.0);
  const b4 = res.inspectBoundary(8.0);

  assert(b1 !== null && b1.violationDetected && b1.correctionStrategy === "mirror_across_axis", "Unintended 180° crossing on OTS must be corrected via mirror_across_axis");
  assert(b1!.nextSideAfter === b1!.prevSide, "Corrected side must match established side");
  assert(b2 !== null && b2.correctionStrategy === "reveal_exempted", "Hero reveal must be exempted cleanly");
  assert(b3 !== null && b3.crossingAuthorized && !b3.correctionApplied, "Explicit allow_crossing must be permitted without forcing mirror");
  assert(b4 !== null && !b4.violationDetected && b4.correctionStrategy === "none", "Continuous shot on newly established side must need zero changes");

  // Also verify crossing_transition & reestablish_axis
  const resTrans = solver.solveSequence({
    cameraClips: [clips[0], clips[3], clips[4]],
    characters: [noah, ben],
    crossingInstructions: [
      { id: "ct1", time: 6.0, mode: "crossing_transition" },
      { id: "re1", time: 8.0, mode: "reestablish_axis" },
    ],
    sceneDuration: 10,
  });
  const trBoundary = resTrans.inspectBoundary(6.0);
  const reBoundary = resTrans.inspectBoundary(8.0);
  assert(trBoundary?.correctionStrategy === "crossing_transition_blend", "crossing_transition strategy expected");
  assert(reBoundary?.correctionStrategy === "reestablish_axis_accepted", "reestablish_axis strategy expected");
}

function testScreenDirectionAndEyelines(): void {
  const aspect = createCameraAspectInfo(1280, 720);
  const camFront: CameraPoseState = { position: [0, 1.5, 4.0], target: [0, 1.2, 0], rollDeg: 0, fov: 46, focusDistance: 4, aperture: 0.0002, maxBlur: 0 };
  const camBack: CameraPoseState = { position: [0, 1.5, -4.0], target: [0, 1.2, 0], rollDeg: 0, fov: 46, focusDistance: 4, aperture: 0.0002, maxBlur: 0 };

  // Character walking +X (`left_to_right` under camFront)
  const continuousMove = evaluateScreenDirectionContinuity({
    actorId: "noah",
    prevVelWorld: [1.2, 0, 0],
    nextVelWorld: [1.2, 0, 0],
    prevCameraPose: camFront,
    nextCameraPose: camBack, // Cut jumped across axis without turn!
    aspect,
    boundaryTime: 2.0,
  });
  assert(!continuousMove.consistent && !continuousMove.genuineWorldTurn, "Camera jump reversal of L->R motion must flag inconsistent screen direction");

  const genuineTurn = evaluateScreenDirectionContinuity({
    actorId: "noah",
    prevVelWorld: [1.2, 0, 0],
    nextVelWorld: [-1.2, 0, 0], // Actor genuinely turned around in world!
    prevCameraPose: camFront,
    nextCameraPose: camFront,
    aspect,
    boundaryTime: 4.0,
    directionChanges: [{ actorId: "noah", time: 4.0 }],
  });
  assert(genuineTurn.consistent && genuineTurn.genuineWorldTurn, "Genuine world turn must be accepted accurately");

  // Eyelines: Noah looks right (+X), Ben looks left (-X) -> under same front cam they match opposite directions; under opposite cam they contradict!
  const noah = makeChar("noah", () => [-1, 0, 0], () => Math.PI * 0.5);
  const ben = makeChar("ben", () => [1, 0, 0], () => -Math.PI * 0.5);

  const eyeGood = evaluateEyelineContinuity({
    prevSpeaker: noah,
    prevSpeakerCamera: camFront,
    nextListener: ben,
    nextListenerCamera: camFront,
    aspect,
    prevTime: 1.0,
    nextTime: 2.0,
  });
  assert(eyeGood.consistent && eyeGood.usedFallback, "Opposite eyelines on same side match cleanly & report yaw fallback when facialCtl absent");

  const eyeBad = evaluateEyelineContinuity({
    prevSpeaker: noah,
    prevSpeakerCamera: camFront,
    nextListener: ben,
    nextListenerCamera: camBack, // Looking same screen direction -> mismatch!
    aspect,
    prevTime: 1.0,
    nextTime: 2.0,
  });
  assert(!eyeBad.consistent, "Opposite camera cut causing both speakers to look screen-right must detect eyeline mismatch");
}

function testIntegrationAndDeterminism(): void {
  const aspect = createCameraAspectInfo(720, 1280);
  const env = new THREE.Group();
  env.name = "ContIntEnv";
  const fl = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 12));
  fl.name = "StudioGroundTile";
  fl.userData.physicsRole = "floor";
  fl.position.y = -0.1;
  env.add(fl);
  const colliders = buildStaticEnvironmentColliders(env).specs;

  const noah = makeChar("noah", () => [-1.1, 0, 0], () => Math.PI * 0.5);
  const ben = makeChar("ben", () => [1.1, 0, 0], () => -Math.PI * 0.5);

  const sceneInput: DirectingSceneInput = {
    sceneDuration: 10,
    characters: [
      { id: "noah", role: "protagonist", ...noah },
      { id: "ben", role: "partner", ...ben },
    ],
    dialogue: [
      { id: "d1", start: 0.5, end: 4.5, speakerId: "noah", listenerId: "ben", tone: "casual", preferShot: "ots_left" },
      { id: "d2", start: 4.8, end: 9.2, speakerId: "ben", listenerId: "noah", tone: "tense", preferShot: "ots_left" },
    ],
  };

  const director = createIntelligentDirector({ aspect });
  const origCtl = createCameraController({ defaultAspect: aspect });
  const plan = director.compileAndRegister(origCtl, sceneInput);

  // Disabled continuity preserves Phase 5D pose identically
  const disabledEval = director.evaluateUnifiedFrame(origCtl, plan, sceneInput, 5.5, { enableContinuity: false });
  assert(!disabledEval.continuityApplied && poseDiff(disabledEval.originalPose, disabledEval.continuityPose) === 0, "Disabled continuity must preserve Phase 5D pose bit-for-bit");

  // Enabled continuity + Phase 5E unified pipeline
  const contCtl = createCameraController({ defaultAspect: aspect });
  const contRes = director.applyContinuityToPlan(contCtl, plan, sceneInput, { enabled: true });

  const times = [0.6, 1.8, 3.2, 5.1, 6.4, 8.5];
  const fwd = times.map((t) =>
    director.evaluateUnifiedFrame(origCtl, plan, sceneInput, t, {
      continuityResult: contRes,
      continuityCameraCtl: contCtl,
      enableContinuity: true,
      composition: { enabled: true, environmentColliders: colliders },
    }),
  );
  const rev = [...times]
    .reverse()
    .map((t) =>
      director.evaluateUnifiedFrame(origCtl, plan, sceneInput, t, {
        continuityResult: contRes,
        continuityCameraCtl: contCtl,
        enableContinuity: true,
        composition: { enabled: true, environmentColliders: colliders },
      }),
    )
    .reverse();

  const shufIdx = [3, 0, 4, 1, 5, 2];
  const shuf: typeof fwd = new Array(times.length);
  for (const idx of shufIdx) {
    shuf[idx] = director.evaluateUnifiedFrame(origCtl, plan, sceneInput, times[idx], {
      continuityResult: contRes,
      continuityCameraCtl: contCtl,
      enableContinuity: true,
      composition: { enabled: true, environmentColliders: colliders },
    });
  }

  let maxDetDiff = 0;
  for (let i = 0; i < times.length; i++) {
    maxDetDiff = Math.max(
      maxDetDiff,
      poseDiff(fwd[i].correctedPose, rev[i].correctedPose),
      poseDiff(fwd[i].correctedPose, shuf[i].correctedPose),
    );
    assert(fwd[i].decision !== null && fwd[i].compositionResult !== null, "Unified frame must include decision + composition result");
  }
  assert(maxDetDiff <= 1e-6, `Determinism failed: maxDiff=${maxDetDiff}`);

  // Verify basic Phase 5C clip preserved when already continuous
  const cleanClip = closeUp({ id: "cu_clean", target: noah, start: 0, duration: 2 });
  const cleanSolve = createContinuitySolver({ aspect }).solveSequence({
    cameraClips: [cleanClip],
    characters: [noah, ben],
    sceneDuration: 2,
  });
  assert(cleanSolve.violationCount === 0 && cleanSolve.correctionCount === 0, "Single clean CU clip must remain unchanged");

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5F",
        determinismMaxDiff: maxDetDiff,
        checks: [
          "line_of_action_sides_moving_and_coincident_fallback",
          "180_degree_mirror_reveal_exemption_and_crossings",
          "screen_direction_turns_and_cut_reversal",
          "eyeline_matching_contradiction_and_fallback",
          "unified_5d_5f_5e_optin_and_determinism",
        ],
      },
      null,
      2,
    ),
  );
}

testLineOfAction();
test180DegreeAndCrossings();
testScreenDirectionAndEyelines();
testIntegrationAndDeterminism();
