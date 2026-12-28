import * as THREE from "three";
import { buildStaticEnvironmentColliders, type StaticEnvColliderSpec } from "../src/envColliders";
import {
  CameraPoseState,
  createCameraAspectInfo,
  createCameraController,
  dollyIn,
  composeCameraShot,
  twoShot,
  closeUp,
  overTheShoulderLeft,
  resolveCameraCollisionAndOcclusion,
  evaluateSubjectsVisibility,
} from "../src/animation/camera";
import {
  createCompositionSolver,
  evaluateScreenSpaceComposition,
  resolveCompositionSettings,
  type CompositionSubjectSpec,
} from "../src/animation/composition";
import {
  createIntelligentDirector,
  type DirectingSceneInput,
} from "../src/animation/directing";

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`Phase 5E Assertion Failed: ${msg}`);
  }
}

function makeRoomColliders(): StaticEnvColliderSpec[] {
  const root = new THREE.Group();
  root.name = "CompTestRoom";

  const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 14));
  floor.name = "TestFloor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 14));
  ceiling.name = "TestCeiling";
  ceiling.userData.physicsRole = "wall";
  ceiling.position.set(0, 3.6, 0);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 0.4));
  backWall.name = "RearWall";
  backWall.userData.physicsRole = "wall";
  backWall.position.set(0, 1.8, -2.5);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 10));
  rightWall.name = "SideWall";
  rightWall.userData.physicsRole = "wall";
  rightWall.position.set(2.4, 1.8, 0);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.8, 0.7));
  pillar.name = "CenterObstructionColumn";
  pillar.userData.physicsRole = "wall";
  pillar.position.set(0.0, 1.4, 2.0);

  const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.9));
  sofa.name = "RoomSofa";
  sofa.userData.physicsRole = "furniture";
  sofa.position.set(-1.5, 0.45, 1.2);

  root.add(floor, ceiling, backWall, rightWall, pillar, sofa);
  return buildStaticEnvironmentColliders(root).specs;
}

function makeCharDescriptor(
  id: string,
  pos: [number, number, number],
  yaw: number,
  height = 2.0,
) {
  return {
    id,
    position: pos,
    height,
    getYaw: () => yaw,
  };
}

function poseMaxDiff(a: CameraPoseState, b: CameraPoseState): number {
  let d = 0;
  for (let i = 0; i < 3; i++) {
    d = Math.max(d, Math.abs(a.position[i] - b.position[i]));
    d = Math.max(d, Math.abs(a.target[i] - b.target[i]));
  }
  d = Math.max(d, Math.abs(a.fov - b.fov), Math.abs(a.rollDeg - b.rollDeg), Math.abs(a.focusDistance - b.focusDistance));
  return d;
}

function assertFinitePose(pose: CameraPoseState, label: string): void {
  for (const v of [...pose.position, ...pose.target, pose.fov, pose.rollDeg, pose.focusDistance]) {
    assert(Number.isFinite(v), `${label} contains non-finite value`);
  }
}

function runCompositionTests(colliders: StaticEnvColliderSpec[]): void {
  const portrait = createCameraAspectInfo(720, 1280);
  const landscape = createCameraAspectInfo(1280, 720);
  const settings = resolveCompositionSettings();

  // 1. Rule of thirds positioning + look room + headroom fix
  const noahRightFacing = makeCharDescriptor("noah", [0, 0, 0], Math.PI * 0.42, 2.0);
  const badCroppedPose: CameraPoseState = {
    position: [0.6, 1.55, 1.8],
    target: [0.35, 1.25, 0], // Aims low + off center so head crown is near/above top edge
    rollDeg: 0,
    fov: 38,
    focusDistance: 1.8,
    aperture: 0.0002,
    maxBlur: 0.002,
  };

  const solverP = createCompositionSolver({ aspect: portrait });
  const thirdSubject: CompositionSubjectSpec = {
    id: "noah",
    role: "primary",
    target: noahRightFacing,
    focusPart: "head",
    desiredAnchor: "left_third",
    preserveHeadroom: true,
  };

  const thirdRes = solverP.solve({
    cameraPose: badCroppedPose,
    subjects: [thirdSubject],
    time: 1.0,
  });
  assertFinitePose(thirdRes.correctedPose, "rule_of_thirds");
  assert(
    thirdRes.finalMetrics.totalScore < thirdRes.initialMetrics.totalScore,
    "Solver must improve rule-of-thirds + headroom score",
  );
  assert(
    thirdRes.projections[0].headTopV >= settings.minHeadroomFraction * 0.85,
    `Headroom should be rescued (>= 0.055), got ${thirdRes.projections[0].headTopV}`,
  );
  assert(
    Math.abs(thirdRes.projections[0].screenAnchor.u - 1 / 3) <
      Math.abs(evaluateScreenSpaceComposition(badCroppedPose, [thirdSubject], portrait, 1.0, settings).metrics.meanAnchorError),
    "Subject horizontal screen anchor should converge closer to left_third",
  );

  // 2. Center composition during hero reveal
  const centerSolver = createCompositionSolver({ aspect: portrait });
  const centerRes = centerSolver.solve({
    cameraPose: { ...badCroppedPose, target: [0.55, 1.65, 0] },
    subjects: [
      {
        id: "noah",
        role: "primary",
        target: makeCharDescriptor("noah", [0, 0, 0], 0, 2.0),
        desiredAnchor: "center",
      },
    ],
    time: 1.0,
    shotHint: "hero",
  });
  assert(
    Math.abs(centerRes.projections[0].screenAnchor.u - 0.5) < 0.08,
    `Center anchor should stay centered (~0.5), got ${centerRes.projections[0].screenAnchor.u}`,
  );

  // 3. Two-person balanced framing + Important object kept in frame across 9:16 and 16:9
  const charA = makeCharDescriptor("noah", [-1.3, 0, 0], Math.PI * 0.4, 2.0);
  const charB = makeCharDescriptor("ben", [1.3, 0, 0], -Math.PI * 0.4, 2.0);
  const importantBox: CompositionSubjectSpec = {
    id: "relic",
    role: "object",
    target: [0.1, 0.8, -0.3],
    desiredAnchor: "upper_right",
    keepInsideFrame: true,
  };
  const tightMisalignedPose: CameraPoseState = {
    position: [-0.2, 1.4, 2.8],
    target: [-0.9, 1.45, 0], // Focused too far left, cutting Ben off edge
    rollDeg: 0,
    fov: 44,
    focusDistance: 2.8,
    aperture: 0.0002,
    maxBlur: 0.002,
  };

  for (const asp of [portrait, landscape]) {
    const twoSolver = createCompositionSolver({ aspect: asp });
    const res = twoSolver.solve({
      cameraPose: tightMisalignedPose,
      subjects: [
        { id: "noah", role: "primary", target: charA, focusPart: "head", keepInsideFrame: true },
        { id: "ben", role: "secondary", target: charB, focusPart: "head", keepInsideFrame: true },
        importantBox,
      ],
      time: 2.0,
      shotHint: "two_shot",
    });
    assertFinitePose(res.correctedPose, `two_shot_${asp.isPortrait ? "9x16" : "16x9"}`);
    assert(
      res.allImportantVisible && res.finalMetrics.allRequiredInsideFrame,
      `All two-shot subjects + object must stay inside ${asp.isPortrait ? "9:16" : "16:9"} frame`,
    );
  }

  // 4. OTS framing check + multi-subject priority enforcement
  const otsClip = overTheShoulderLeft({
    subject: charB,
    foreground: charA,
    start: 0,
    duration: 2,
  });
  const camCtl = createCameraController();
  camCtl.registerClips([otsClip]);
  const otsPose = camCtl.evaluate(0.5, landscape);
  const otsSolver = createCompositionSolver({ aspect: landscape });
  const otsRes = otsSolver.solve({
    cameraPose: otsPose,
    subjects: [
      { id: "ben", role: "primary", target: charB, priority: 1.0 },
      { id: "noah", role: "secondary", target: charA, priority: 0.45, keepInsideFrame: false },
    ],
    environmentColliders: colliders,
    time: 0.5,
    shotHint: "ots_left",
  });
  assertFinitePose(otsRes.correctedPose, "ots_left");
  assert(otsRes.projections[0].insideFrame, "Primary OTS speaker must stay framed cleanly");
}

function runCollisionAndOcclusionTests(colliders: StaticEnvColliderSpec[]): void {
  const portrait = createCameraAspectInfo(720, 1280);
  const noah = makeCharDescriptor("noah", [0, 0, 0], 0, 2.0);
  const targetPoint: [number, number, number] = [0, 1.45, 0];

  // 1. Camera behind RearWall (`z = -2.5` wall between camera `z = -3.6` and target `z = 0`)
  const behindWall = resolveCameraCollisionAndOcclusion({
    desiredPosition: [0.0, 1.5, -3.6],
    targetPosition: targetPoint,
    colliders,
    subjects: [{ id: "noah", priority: 1, point: targetPoint }],
  });
  assert(behindWall.collision.collided, "Wall behind camera should trigger collision");
  assert(behindWall.collision.resolved, "Wall collision must resolve cleanly");
  assert(behindWall.safePosition[2] > -2.3, `Safe camera Z must move inside wall boundary (-2.3), got ${behindWall.safePosition[2]}`);

  // 2. Camera approaching SideWall (`x = 2.4`, inside thickness +/-0.2 -> wall inner edge `2.2`)
  const nearSideWall = resolveCameraCollisionAndOcclusion({
    desiredPosition: [2.38, 1.5, 0.2],
    targetPosition: [1.3, 1.45, 0.2],
    colliders,
  });
  assert(nearSideWall.collision.collided && nearSideWall.collision.resolved, "SideWall sphere clearance must push camera inside");
  assert(nearSideWall.safePosition[0] < 2.2, `SideWall clearance failed: x=${nearSideWall.safePosition[0]}`);

  // 3. Camera close to furniture (`sofa` at `[-1.5, 0.45, 1.2]`) and floor/ceiling bounds
  const insideSofaFloor = resolveCameraCollisionAndOcclusion({
    desiredPosition: [-1.5, 0.05, 1.2],
    targetPosition: targetPoint,
    colliders,
  });
  assert(insideSofaFloor.collision.collided, "Furniture/floor proximity must resolve safely");
  assert(insideSofaFloor.safePosition[1] >= 0.21, `Floor clearance must keep cam >= 0.21m, got ${insideSofaFloor.safePosition[1]}`);

  // 4. Subject behind BlockingPillar (`pillar` at `[0, 1.4, 2.0]` between cam `[0, 1.45, 3.8]` and target `[0, 1.45, 0]`)
  const behindPillar = resolveCameraCollisionAndOcclusion({
    desiredPosition: [0.0, 1.45, 3.8],
    targetPosition: targetPoint,
    colliders,
    subjects: [{ id: "noah", priority: 1, point: targetPoint }],
  });
  assert(
    behindPillar.occlusion.restored && !behindPillar.occlusion.primaryOccluded,
    "Camera must laterally/vertically clear BlockingPillar to restore primary subject visibility",
  );
  assert(
    Math.hypot(behindPillar.safePosition[0], behindPillar.safePosition[1] - 1.45) > 0.35,
    "Camera should move away from blocked centerline around pillar",
  );

  // 5. Character-to-character occlusion detection
  const blockerCharOcc = evaluateSubjectsVisibility(
    [0, 1.45, 3.8],
    [{ id: "noah", priority: 1, point: targetPoint }],
    [],
    [{ id: "blocker", position: [0, 0, 1.8], radius: 0.4, height: 2.0 }],
  );
  assert(blockerCharOcc.primaryOccluded && blockerCharOcc.checks[0].occludedByKind === "character", "Character-to-character occlusion must be detected");

  // 6. Temporary minor secondary-only occlusion hysteresis behavior
  const minorSkip = resolveCameraCollisionAndOcclusion({
    desiredPosition: [0.0, 1.45, 3.8],
    targetPosition: targetPoint,
    colliders: colliders.filter((c) => c.sourceName !== "CenterObstructionColumn"),
    subjects: [
      { id: "noah", priority: 1.0, point: [0.9, 1.45, 0] },
      { id: "secondary", priority: 0.5, point: [-1.5, 0.45, 1.2] },
    ],
    isMinorTemporaryOcclusion: true,
  });
  assert(minorSkip.occlusion.temporalMinorSkipped, "Minor temporary secondary occlusion should respect hysteresis stability");

  // 7. Sealed enclosed box safe fallback verification (guaranteed finite coordinates)
  const sealedBoxEnv = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    face.name = `SealWall_${i}`;
    face.userData.physicsRole = "wall";
    face.position.set(0, 1.45, 0);
    sealedBoxEnv.add(face);
  }
  const sealedSpecs = buildStaticEnvironmentColliders(sealedBoxEnv).specs;
  const fallbackRes = resolveCameraCollisionAndOcclusion({
    desiredPosition: [0, 1.45, 1.5],
    targetPosition: [0, 1.45, 0],
    colliders: sealedSpecs,
  });
  assert(fallbackRes.collision.usedFallback, "Sealed enclosure must cleanly report usedFallback");
  assert(
    fallbackRes.safePosition.every((v) => Number.isFinite(v)),
    "Fallback camera position must remain finite",
  );

  // Also test solver preserving primary character inside portrait aspect under wall constraint
  const solver = createCompositionSolver({ aspect: portrait });
  const wallSolve = solver.solve({
    cameraPose: {
      position: [0, 1.45, -3.5],
      target: targetPoint,
      rollDeg: 0,
      fov: 46,
      focusDistance: 3.5,
      aperture: 0.0002,
      maxBlur: 0.002,
    },
    subjects: [{ id: "noah", role: "primary", target: noah }],
    environmentColliders: colliders,
    time: 1.0,
  });
  assert(wallSolve.collision.collided && wallSolve.allImportantVisible, "Solver must clear RearWall while keeping subject visible");
}

function runPhase5DIntegrationAndDeterminismTests(colliders: StaticEnvColliderSpec[]): void {
  const aspect = createCameraAspectInfo(720, 1280);
  const sceneInput: DirectingSceneInput = {
    sceneDuration: 10.0,
    characters: [
      { id: "noah", role: "protagonist", ...makeCharDescriptor("noah", [-0.8, 0, 0.2], 1.2, 2.0) },
      { id: "ben", role: "partner", ...makeCharDescriptor("ben", [0.8, 0, 0.1], -1.2, 2.0) },
    ],
    dialogue: [
      {
        id: "d1",
        start: 1.2,
        end: 4.5,
        speakerId: "noah",
        listenerId: "ben",
        tone: "casual",
        preferShot: "two_shot",
      },
      {
        id: "d2",
        start: 4.8,
        end: 8.8,
        speakerId: "ben",
        listenerId: "noah",
        tone: "emotional",
        emotion: "sad",
        emotionIntensity: 0.85,
        preferShot: "emotional_cu",
      },
    ],
  };

  const camCtl = createCameraController();
  const director = createIntelligentDirector({ aspect });
  const plan = director.compileAndRegister(camCtl, sceneInput);

  // Disabled integration leaves Phase 5D pose completely unchanged bit-for-bit
  const rawPose = camCtl.evaluate(2.5, aspect);
  const disabledEval = director.evaluateDirectedPose(camCtl, plan, sceneInput, 2.5, { enabled: false });
  assert(!disabledEval.compositionApplied, "Disabled composition must report compositionApplied=false");
  assert(poseMaxDiff(rawPose, disabledEval.correctedPose) === 0, "Disabled Phase 5E must not modify Phase 5D camera poses");

  // Enabled integration preserves intended shot metadata and runs deterministic evaluation across timestamps
  const times = [0.2, 1.8, 2.9, 5.4, 7.6, 9.4];
  const evalFwd = times.map((t) =>
    director.evaluateDirectedPose(camCtl, plan, sceneInput, t, {
      enabled: true,
      environmentColliders: colliders,
    }),
  );
  const evalRev = [...times]
    .reverse()
    .map((t) =>
      director.evaluateDirectedPose(camCtl, plan, sceneInput, t, {
        enabled: true,
        environmentColliders: colliders,
      }),
    )
    .reverse();
  const shuffledIdx = [3, 0, 5, 1, 4, 2];
  const evalShuf: typeof evalFwd = new Array(times.length);
  for (const idx of shuffledIdx) {
    evalShuf[idx] = director.evaluateDirectedPose(camCtl, plan, sceneInput, times[idx], {
      enabled: true,
      environmentColliders: colliders,
    });
  }

  let maxDetDiff = 0;
  for (let i = 0; i < times.length; i++) {
    maxDetDiff = Math.max(
      maxDetDiff,
      poseMaxDiff(evalFwd[i].correctedPose, evalRev[i].correctedPose),
      poseMaxDiff(evalFwd[i].correctedPose, evalShuf[i].correctedPose),
    );
    assert(evalFwd[i].decision !== null, `Decision must remain identifiable at t=${times[i]}`);
    assertFinitePose(evalFwd[i].correctedPose, `integrated_t_${times[i]}`);
  }
  assert(maxDetDiff <= 1e-6, `Determinism failed: maxDiff=${maxDetDiff}`);

  // Verify Phase 5B movement composition still works intact when evaluated alongside solver
  const moveClip = composeCameraShot({
    ...twoShot({ characters: [sceneInput.characters[0], sceneInput.characters[1]], start: 0, duration: 4 }),
    movements: [dollyIn(0.4)],
  });
  const mCtl = createCameraController();
  mCtl.registerClips([moveClip]);
  const m0 = mCtl.evaluate(0.2, aspect);
  const m1 = mCtl.evaluate(3.2, aspect);
  assert(
    Math.hypot(m0.position[0] - m1.position[0], m0.position[2] - m1.position[2]) > 0.15,
    "Phase 5B dollyIn movement must still apply over shot clip",
  );

  // Also test basic framing clip stays sane with solver
  const cuClip = closeUp({ target: sceneInput.characters[0], start: 0, duration: 2 });
  mCtl.registerClips([cuClip]);
  const cuPose = mCtl.evaluate(1.0, aspect);
  const cuSolve = createCompositionSolver({ aspect }).solve({
    cameraPose: cuPose,
    subjects: [{ id: "noah", role: "primary", target: sceneInput.characters[0] }],
    environmentColliders: colliders,
    time: 1.0,
    shotHint: "close_up",
  });
  assert(cuSolve.projections[0].insideFrame, "CU shot after Phase 5E solve remains framed");

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5E",
        determinismMaxDiff: maxDetDiff,
        checks: [
          "rule_of_thirds_center_headroom_lookroom",
          "portrait_9x16_and_landscape_16x9_twoshot_object",
          "ots_and_multi_subject_priorities",
          "collision_wall_behind_sidewall_furniture_floor_fallback",
          "occlusion_pillar_character_hysteresis",
          "phase5d_integration_optin_and_determinism",
        ],
      },
      null,
      2,
    ),
  );
}

const roomColliders = makeRoomColliders();
runCompositionTests(roomColliders);
runCollisionAndOcclusionTests(roomColliders);
runPhase5DIntegrationAndDeterminismTests(roomColliders);
