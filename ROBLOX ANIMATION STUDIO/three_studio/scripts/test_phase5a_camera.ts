import assert from "node:assert/strict";
import * as THREE from "three";
import {
  CameraPoseState,
  CameraShotClip,
  createDefaultCameraPose,
  createCameraAspectInfo,
} from "../src/animation/camera/cameraTypes";
import {
  evaluateTransitionCurve,
  lerpRollDeg,
  interpolateCameraPoses,
} from "../src/animation/camera/cameraTransitions";
import { createCameraTimeline } from "../src/animation/camera/cameraTimeline";
import { createCameraController } from "../src/animation/camera/cameraController";

function poseMaxDiff(a: CameraPoseState, b: CameraPoseState): number {
  let m = 0;
  for (let i = 0; i < 3; i++) {
    m = Math.max(m, Math.abs(a.position[i] - b.position[i]));
    m = Math.max(m, Math.abs(a.target[i] - b.target[i]));
  }
  m = Math.max(
    m,
    Math.abs(a.rollDeg - b.rollDeg),
    Math.abs(a.fov - b.fov),
    Math.abs(a.focusDistance - b.focusDistance),
    Math.abs(a.aperture - b.aperture),
    Math.abs(a.maxBlur - b.maxBlur),
  );
  return m;
}

function buildReferenceShots(): CameraShotClip[] {
  return [
    {
      id: "establish",
      start: 0.0,
      duration: 2.0,
      layer: 0,
      priority: 0,
      transitionType: "cut",
      evaluatePose: (_, out) => {
        out.position = [0, 1.6, 5.0];
        out.target = [0, 1.0, 0];
        out.rollDeg = 0;
        out.fov = 50;
        out.focusDistance = 5.0;
      },
    },
    {
      id: "dolly_in",
      start: 2.0,
      duration: 3.0,
      layer: 0,
      priority: 0,
      transitionIn: 0.8,
      transitionType: "smoothstep",
      evaluatePose: ({ progress }, out) => {
        out.position = [1.5 * progress, 1.4, 3.2 - 0.8 * progress];
        out.target = [0.6 * progress, 1.1, 0];
        out.rollDeg = -10 * progress;
        out.fov = 44 - 12 * progress;
        out.focusDistance = 3.0 - 0.5 * progress;
        out.aperture = 0.00028;
        out.maxBlur = 0.004;
      },
    },
    {
      id: "overlay_low",
      start: 3.0,
      duration: 1.8,
      layer: 1,
      priority: 1,
      transitionIn: 0.25,
      transitionOut: 0.25,
      transitionType: "easeInOut",
      evaluatePose: (_, out) => {
        out.position = [-1.8, 1.5, 2.5];
        out.target = [-0.8, 1.2, 0.1];
        out.rollDeg = 6;
        out.fov = 38;
        out.focusDistance = 2.6;
      },
    },
    {
      id: "overlay_high",
      start: 3.5,
      duration: 0.8,
      layer: 1,
      priority: 5,
      transitionIn: 0.2,
      transitionOut: 0.2,
      transitionType: "easeOut",
      evaluatePose: (_, out) => {
        out.position = [2.2, 1.45, 2.1];
        out.target = [0.9, 1.2, -0.1];
        out.rollDeg = 175;
        out.fov = 30;
        out.focusDistance = 2.1;
      },
    },
  ];
}

function testDeterminism(): number {
  const ctl = createCameraController();
  ctl.registerClips(buildReferenceShots());
  const samples: number[] = [];
  for (let i = 0; i <= 48; i++) {
    samples.push(Number((i * 0.115).toFixed(4)));
  }

  const forward = new Map<number, CameraPoseState>();
  for (const t of samples) {
    forward.set(t, ctl.evaluate(t));
  }

  let worstDiff = 0;
  for (const t of [...samples].reverse()) {
    const p = ctl.evaluate(t);
    worstDiff = Math.max(worstDiff, poseMaxDiff(forward.get(t)!, p));
  }

  // Deterministic pseudo-random permutation
  const shuffled = [...samples];
  let seed = 1337;
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }
  for (const t of shuffled) {
    const p = ctl.evaluate(t);
    worstDiff = Math.max(worstDiff, poseMaxDiff(forward.get(t)!, p));
  }

  assert.ok(worstDiff <= 1e-6, `Expected determinism diff <= 1e-6, got ${worstDiff}`);
  return worstDiff;
}

function testTransitions(): void {
  // Curves & boundaries
  assert.equal(evaluateTransitionCurve(0.2, "cut"), 0);
  assert.equal(evaluateTransitionCurve(1.0, "cut"), 1);
  assert.equal(evaluateTransitionCurve(0.5, "linear"), 0.5);
  assert.equal(evaluateTransitionCurve(0, "smoothstep"), 0);
  assert.equal(evaluateTransitionCurve(1, "smoothstep"), 1);
  assert.equal(evaluateTransitionCurve(0.5, "smoothstep"), 0.5);
  assert.ok(evaluateTransitionCurve(0.25, "easeIn") < 0.25);
  assert.ok(evaluateTransitionCurve(0.25, "easeOut") > 0.25);
  assert.equal(evaluateTransitionCurve(0.5, "easeInOut"), 0.5);

  // Roll shortest-arc wrap-around (170° -> -170° passes through ±180°, never flips backwards through 0°)
  const midRoll = lerpRollDeg(170, -170, 0.5);
  assert.ok(
    Math.abs(Math.abs(midRoll) - 180) < 1e-4,
    `Expected shortest roll mid at ±180°, got ${midRoll}`,
  );

  // Pose interpolation across FOV, focusDistance, position, target
  const from = createDefaultCameraPose({
    position: [0, 1, 5],
    target: [0, 1, 0],
    fov: 50,
    focusDistance: 5,
    rollDeg: -170,
  });
  const to = createDefaultCameraPose({
    position: [2, 2, 3],
    target: [1, 1.5, -1],
    fov: 30,
    focusDistance: 3,
    rollDeg: 170,
  });
  const mid = interpolateCameraPoses(from, to, 0.5, "linear");
  assert.deepEqual(mid.position, [1, 1.5, 4]);
  assert.deepEqual(mid.target, [0.5, 1.25, -0.5]);
  assert.equal(mid.fov, 40);
  assert.equal(mid.focusDistance, 4);
  assert.ok(Math.abs(Math.abs(mid.rollDeg) - 180) < 1e-4);

  // Smooth consecutive cut-boundary continuity (no jump at t = 2.0 when transitionIn = 0.8)
  const tl = createCameraTimeline();
  tl.setClips(buildReferenceShots());
  const before = tl.evaluate(1.9999).pose;
  const exact = tl.evaluate(2.0).pose;
  const after = tl.evaluate(2.005).pose;
  assert.ok(poseMaxDiff(before, exact) < 1e-3, "No position/FOV jump entering smooth transitionIn");
  assert.ok(poseMaxDiff(exact, after) < 0.05, "Smooth progression after transitionIn start");
}

function testTimelineArbitrationAndBoundaries(): void {
  const tl = createCameraTimeline();
  tl.setClips([
    // Zero-duration clip must be ignored safely
    {
      id: "zero_clip",
      start: 1.0,
      duration: 0.0,
      evaluatePose: (_, out) => {
        out.position = [99, 99, 99];
      },
    },
    {
      id: "shot_a",
      start: 0.0,
      duration: 4.0,
      layer: 0,
      priority: 1,
      evaluatePose: (_, out) => {
        out.position = [1, 1, 5];
      },
    },
    {
      id: "shot_b",
      start: 0.0,
      duration: 4.0,
      layer: 0,
      priority: 1,
      transitionType: "cut",
      evaluatePose: (_, out) => {
        out.position = [2, 2, 5];
      },
    },
    {
      id: "shot_later_same_prio",
      start: 1.0,
      duration: 2.0,
      layer: 0,
      priority: 1,
      transitionType: "cut",
      evaluatePose: (_, out) => {
        out.position = [3, 3, 5];
      },
    },
    {
      id: "shot_layer1_override",
      start: 2.0,
      duration: 1.0,
      layer: 1,
      priority: 0,
      transitionIn: 0.2,
      transitionOut: 0.2,
      transitionType: "linear",
      evaluatePose: (_, out) => {
        out.position = [10, 4, 6];
      },
    },
  ]);

  // Zero-duration clip never wins
  assert.notEqual(tl.evaluate(1.0).debug.winningClipId, "zero_clip");
  // Equal layer/priority at t=0.5 breaks deterministically by lexicographic id ("shot_b" > "shot_a")
  const tieId = tl.evaluate(0.5);
  assert.equal(tieId.debug.winningClipId, "shot_b");
  assert.deepEqual(tieId.pose.position, [2, 2, 5]);
  // Later start breaks tie over earlier start on same layer/priority
  const tieLater = tl.evaluate(1.5);
  assert.equal(tieLater.debug.winningClipId, "shot_later_same_prio");
  assert.deepEqual(tieLater.pose.position, [3, 3, 5]);
  // Higher layer overrides lower layer smoothly through transitionIn/Out
  const overlayMid = tl.evaluate(2.5);
  assert.equal(overlayMid.debug.winningClipId, "shot_layer1_override");
  assert.deepEqual(overlayMid.pose.position, [10, 4, 6]);
  // Boundary: t = 2.9 is half-way through 0.2s transitionOut ([2.8..3.0))
  const overlayOutHalf = tl.evaluate(2.9);
  assert.ok(Math.abs(overlayOutHalf.pose.position[0] - 6.5) < 1e-4);
  // Boundary: outside timeline falls back to defaultPose
  const pastEnd = tl.evaluate(4.0);
  assert.equal(pastEnd.debug.winningClipId, null);
  assert.deepEqual(pastEnd.pose, tl.getDefaultPose());
  const beforeStart = tl.evaluate(-2.0);
  assert.equal(beforeStart.debug.winningClipId, null);
}

function testCameraApplicationAndComposer(): void {
  const ctl = createCameraController({
    defaultAspect: createCameraAspectInfo(720, 1280),
  });
  const cam = new THREE.PerspectiveCamera(50, 720 / 1280, 0.1, 100);
  const initialProj = [...cam.projectionMatrix.elements];

  let dofArgs: [number, number, number] | null = null;
  const mockComposer = {
    setDepthOfField(focusDist: number, aperture = 0.00022, maxblur = 0.008) {
      dofArgs = [focusDist, aperture, maxblur];
    },
  };

  const pose: CameraPoseState = {
    position: [1.2, 2.0, 4.5],
    target: [-0.4, 1.1, 0.2],
    rollDeg: 25,
    fov: 32,
    focusDistance: 4.7,
    aperture: 0.00031,
    maxBlur: 0.0042,
  };

  ctl.applyPose(cam, pose, {
    composer: mockComposer as unknown as import("../src/realismEngine").RealismComposerHandle,
    aspectInfo: createCameraAspectInfo(1280, 720),
  });

  // 1. Position exact
  assert.ok(Math.abs(cam.position.x - 1.2) < 1e-5);
  assert.ok(Math.abs(cam.position.y - 2.0) < 1e-5);
  assert.ok(Math.abs(cam.position.z - 4.5) < 1e-5);

  // 2. Forward aim matches target direction even after +25° optical roll!
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
  const expectedDir = new THREE.Vector3(
    pose.target[0] - pose.position[0],
    pose.target[1] - pose.position[1],
    pose.target[2] - pose.position[2],
  ).normalize();
  const dot = forward.dot(expectedDir);
  assert.ok(dot > 0.99999, `Look-at forward dot expected ~1.0, got ${dot}`);

  // 3. Camera local up reflects 25° roll around optical forward axis
  const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const camRightNoRoll = new THREE.Vector3().crossVectors(expectedDir, worldUp).normalize();
  const camUpNoRoll = new THREE.Vector3().crossVectors(camRightNoRoll, expectedDir).normalize();
  const cosAngle = THREE.MathUtils.clamp(camUp.dot(camUpNoRoll), -1, 1);
  const measuredRollDeg = THREE.MathUtils.radToDeg(Math.acos(cosAngle));
  assert.ok(
    Math.abs(measuredRollDeg - 25) < 0.01,
    `Expected 25° camera roll, measured ${measuredRollDeg.toFixed(3)}°`,
  );

  // 4. FOV, aspect & projectionMatrix updated
  assert.equal(cam.fov, 32);
  assert.ok(Math.abs(cam.aspect - 16 / 9) < 1e-5);
  const updatedProj = [...cam.projectionMatrix.elements];
  const projChanged = updatedProj.some((v, idx) => Math.abs(v - initialProj[idx]) > 1e-5);
  assert.ok(projChanged, "Expected PerspectiveCamera.projectionMatrix to update");

  // 5. RealismComposerHandle DOF updated
  assert.deepEqual(dofArgs, [4.7, 0.00031, 0.0042]);
}

function main(): void {
  const maxDiff = testDeterminism();
  testTransitions();
  testTimelineArbitrationAndBoundaries();
  testCameraApplicationAndComposer();
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5A",
        determinismMaxDiff: maxDiff,
        checks: [
          "determinism_forward_reverse_shuffled",
          "transitions_cut_curves_roll_continuity",
          "timeline_priority_tiebreak_overlap_boundaries",
          "camera_apply_aim_roll_projection_dof",
        ],
      },
      null,
      2,
    ),
  );
}

main();
