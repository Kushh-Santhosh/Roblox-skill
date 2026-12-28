import assert from "node:assert/strict";
import * as THREE from "three";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createCompositionSolver } from "../src/animation/composition";
import {
  CameraTimeline,
  controlledPushIn,
  createCameraAspectInfo,
  emotionalCloseUp,
  evaluateDampedApproach,
  evaluateTransitionCurve,
  gentleLateral,
  heroShot,
  mediumShot,
  sampleCameraVelocityAndJerk,
  shotScaleTransition,
  slowPullOut,
  slowPushIn,
  staticEmotionalCloseUp,
  wideShot,
} from "../src/animation/camera";
import { createIntelligentDirector } from "../src/animation/directing";

function testEasingCurvesAndDamping() {
  const curves = ["smootherstep", "cinematicEase", "slowSettle", "gentleDrift"] as const;
  for (const curve of curves) {
    assert.equal(evaluateTransitionCurve(0, curve), 0, `${curve}(0) must equal 0`);
    assert.equal(evaluateTransitionCurve(1, curve), 1, `${curve}(1) must equal 1`);

    // Strictly monotonic
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const u = i / 100;
      const val = evaluateTransitionCurve(u, curve);
      assert.ok(val >= prev - 1e-9, `${curve} decreased at u=${u}`);
      prev = val;
    }

    // Soft start & soft end (velocity near endpoints strictly slower than linear peak velocity)
    const startDelta = evaluateTransitionCurve(0.05, curve) - evaluateTransitionCurve(0, curve);
    const midDelta = evaluateTransitionCurve(0.55, curve) - evaluateTransitionCurve(0.5, curve);
    const endDelta = evaluateTransitionCurve(1, curve) - evaluateTransitionCurve(0.95, curve);
    assert.ok(startDelta < midDelta, `${curve} must ease in smoothly`);
    assert.ok(endDelta < midDelta, `${curve} must settle smoothly at end`);
  }

  // `slowSettle` tail should decelerate more gently than `linear` at final 15%
  const settleTail = evaluateTransitionCurve(1, "slowSettle") - evaluateTransitionCurve(0.85, "slowSettle");
  assert.ok(settleTail < 0.1, `slowSettle tail too steep: ${settleTail}`);

  // Stateless analytical damping approach monotonicity & bounds
  let prevDamp = 0;
  for (let i = 0; i <= 50; i++) {
    const val = evaluateDampedApproach(i / 50, 1.1, 6.2);
    assert.ok(val >= prevDamp - 1e-9 && val <= 1 + 1e-9);
    prevDamp = val;
  }
}

function testSlowVsLegacyPushInSmoothness() {
  const aspect = createCameraAspectInfo(720, 1280);
  const actorTarget = { kind: "static" as const, position: [0, 0, 0] as [number, number, number], height: 1.65 };

  // Legacy fast linear transition + harsh dolly
  const legacyTl = new CameraTimeline();
  legacyTl.setClips([
    wideShot({ id: "w", start: 0, duration: 2.0, target: actorTarget, transitionDuration: 0 }),
    emotionalCloseUp({
      id: "cu_fast",
      start: 2.0,
      duration: 2.5,
      target: actorTarget,
      transitionType: "linear",
      transitionDuration: 0.3,
    }),
  ]);

  // Phase 6E weighted wide -> medium -> close-up + slow emotional push-in
  const p6eTl = new CameraTimeline();
  p6eTl.setClips([
    wideShot({
      id: "w6e",
      start: 0,
      duration: 2.0,
      target: actorTarget,
      movements: [gentleLateral(0.4, { direction: "right", motionProfile: "subtle" })],
    }),
    shotScaleTransition({
      id: "w_to_cu",
      start: 2.0,
      duration: 2.5,
      target: actorTarget,
      fromScale: "wide",
      toScale: "close_up",
      transitionType: "slowSettle",
      transitionDuration: 1.05,
    }),
    staticEmotionalCloseUp({
      id: "static_cu",
      start: 4.5,
      duration: 2.0,
      target: actorTarget,
    }),
  ]);

  // Measure peak speed during wide->CU transition [1.95..3.5]
  let legacyPeakSpeed = 0;
  let p6ePeakSpeed = 0;
  for (let t = 2.02; t <= 3.6; t += 0.04) {
    legacyPeakSpeed = Math.max(legacyPeakSpeed, sampleCameraVelocityAndJerk((x) => legacyTl.evaluate(x, aspect).pose, t, 4.5).speedMps);
    p6ePeakSpeed = Math.max(p6ePeakSpeed, sampleCameraVelocityAndJerk((x) => p6eTl.evaluate(x, aspect).pose, t, 6.5).speedMps);
  }
  assert.ok(p6ePeakSpeed < legacyPeakSpeed * 0.65, `Phase 6E transition peak speed (${p6ePeakSpeed.toFixed(2)}) must be substantially calmer than legacy (${legacyPeakSpeed.toFixed(2)})`);

  // Verify standalone slowPushIn, slowPullOut, controlledPushIn, gentleLateral
  const moveShot = (move: ReturnType<typeof slowPushIn>) => {
    const tl = new CameraTimeline();
    tl.addClip(
      mediumShot({
        id: "m",
        start: 0,
        duration: 2.4,
        target: actorTarget,
        movements: [move],
      }),
    );
    return tl;
  };
  const tlPush = moveShot(slowPushIn(0.45));
  const tlPull = moveShot(slowPullOut(0.5));
  const tlCtrl = moveShot(controlledPushIn(0.65));
  const tlLat = moveShot(gentleLateral(0.4));

  const distToTarget = (p: ReturnType<typeof tlPush.evaluate>["pose"]) =>
    Math.hypot(p.position[0] - p.target[0], p.position[1] - p.target[1], p.position[2] - p.target[2]);

  const d0 = distToTarget(tlPush.evaluate(0.0, aspect).pose);
  const d1 = distToTarget(tlPush.evaluate(2.38, aspect).pose);
  assert.ok(d1 < d0 - 0.2, `slowPushIn must move camera closer toward target (${d0.toFixed(2)} -> ${d1.toFixed(2)})`);
  assert.ok(
    distToTarget(tlPull.evaluate(2.38, aspect).pose) > distToTarget(tlPull.evaluate(0.0, aspect).pose) + 0.2,
    "slowPullOut widens distance",
  );
  assert.ok(
    distToTarget(tlCtrl.evaluate(2.38, aspect).pose) < distToTarget(tlCtrl.evaluate(0.0, aspect).pose) - 0.2,
    "controlledPushIn moves closer smoothly",
  );
  assert.ok(
    Math.hypot(
      tlLat.evaluate(2.38, aspect).pose.position[0] - tlLat.evaluate(0.0, aspect).pose.position[0],
      tlLat.evaluate(2.38, aspect).pose.position[2] - tlLat.evaluate(0.0, aspect).pose.position[2],
    ) > 0.2,
    "gentleLateral translates sideways",
  );

  // Slow push-in start/stop speed near endpoints must be very small (smooth acceleration/deceleration)
  const startVel = sampleCameraVelocityAndJerk((x) => tlPush.evaluate(x, aspect).pose, 0.05, 2.38).speedMps;
  const midVel = sampleCameraVelocityAndJerk((x) => tlPush.evaluate(x, aspect).pose, 1.0, 2.38).speedMps;
  const endVel = sampleCameraVelocityAndJerk((x) => tlPush.evaluate(x, aspect).pose, 2.33, 2.38).speedMps;
  assert.ok(startVel < midVel && endVel < midVel * 0.5, `slowPushIn must accelerate & settle softly (start=${startVel.toFixed(3)}, mid=${midVel.toFixed(3)}, end=${endVel.toFixed(3)})`);
}

function testScaleAwareDirectingAndDeterminism() {
  const aspectPortrait = createCameraAspectInfo(720, 1280);
  const aspectLandscape = createCameraAspectInfo(1280, 720);
  const director = createIntelligentDirector({ aspect: aspectPortrait });
  const plan = director.generatePlan({
    duration: 8.0,
    characters: [
      { id: "hero", position: [0, 0, 0], yaw: 0, height: 1.65 },
      { id: "friend", position: [1.3, 0, 0.2], yaw: Math.PI, height: 1.65 },
    ],
    storyBeats: [
      { kind: "establishing", start: 0, duration: 2.2, primarySubjectId: "hero", preferredShot: "wide", importance: 0.9 },
      { kind: "reveal", start: 2.2, duration: 3.0, primarySubjectId: "hero", emotion: "sad", emotionIntensity: 0.85, preferredShot: "emotional_cu", importance: 0.92 },
      { kind: "payoff", start: 5.2, duration: 2.8, primarySubjectId: "hero", preferredShot: "wide", importance: 0.85 },
    ],
  });

  const cuDecision = plan.decisions.find((d) => d.shotType === "emotional_cu");
  assert.ok(cuDecision, "Expected emotional_cu directing decision");
  assert.ok(
    cuDecision.transitionDuration >= 0.85,
    `Wide->emotional_cu transition duration must be paced smoothly (>= 0.85s), got ${cuDecision.transitionDuration}`,
  );
  assert.ok(
    cuDecision.transitionType === "slowSettle" || cuDecision.transitionType === "cinematicEase",
    `Expected weighted transitionType, got ${cuDecision.transitionType}`,
  );

  const tl = new CameraTimeline();
  tl.setClips(plan.cameraClips);

  const times = [0.2, 1.5, 2.8, 3.9, 5.5, 7.6];
  const fwdPortrait = times.map((t) => tl.evaluate(t, aspectPortrait).pose);
  const revPortrait = [...times].reverse().map((t) => tl.evaluate(t, aspectPortrait).pose).reverse();
  assert.deepEqual(fwdPortrait, revPortrait, "Camera timeline must be 100% deterministic under forward vs reverse sampling");

  // Portrait & landscape both adapt without NaN or zero focus
  for (const asp of [aspectPortrait, aspectLandscape]) {
    for (const t of times) {
      const p = tl.evaluate(t, asp).pose;
      assert.ok(Number.isFinite(p.position[0]) && Number.isFinite(p.fov) && p.focusDistance > 0.1);
    }
  }
}

function testIndoorRoomCollisionSafety() {
  const aspect = createCameraAspectInfo(720, 1280);
  const solver = createCompositionSolver({ aspect });
  const clip = heroShot({
    id: "indoor_hero",
    start: 0,
    duration: 2.5,
    target: { kind: "static", position: [0, 0, 3.5], yaw: 0, height: 1.65 },
  });
  const tl = new CameraTimeline();
  tl.addClip(clip);

  // Build real StaticEnvColliderSpec via buildStaticEnvironmentColliders with a solid back wall at z=5.0
  const room = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.6, 0.4));
  wall.name = "IndoorBackWall";
  wall.userData.physicsRole = "wall";
  wall.position.set(0, 1.8, 5.0);
  room.add(wall);
  room.updateMatrixWorld(true);
  const colliders = buildStaticEnvironmentColliders(room).specs;

  const rawPose = tl.evaluate(1.0, aspect).pose;
  const res = solver.solve({
    cameraPose: rawPose,
    subjects: [{ id: "hero", role: "primary", target: { kind: "static", position: [0, 0, 3.5] }, focusPart: "head", priority: 1 }],
    environmentColliders: colliders,
    time: 1.0,
    aspect,
  });
  assert.ok(
    res.correctedPose.position[2] < 4.9,
    `Composition collision solver must pull camera inside wall (got z=${res.correctedPose.position[2].toFixed(2)})`,
  );
}

function main() {
  testEasingCurvesAndDamping();
  testSlowVsLegacyPushInSmoothness();
  testScaleAwareDirectingAndDeterminism();
  testIndoorRoomCollisionSafety();
  console.log(JSON.stringify({ status: "PASS", phase: "6E_CAMERA", checks: 4 }));
}

main();
