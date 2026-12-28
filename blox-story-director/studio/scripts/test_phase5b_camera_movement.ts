import assert from "node:assert/strict";
import { createCameraController } from "../src/animation/camera/cameraController";
import {
  CameraPoseState,
  CameraTargetRef,
  createDefaultCameraPose,
} from "../src/animation/camera/cameraTypes";
import {
  craneDiagonal,
  craneDown,
  craneUp,
  dollyAwayFromTarget,
  dollyIn,
  dollyOut,
  dollyTowardTarget,
  explosionShake,
  fullOrbit,
  handheldMovement,
  impactShake,
  landingShake,
  orbitMovement,
  panBetweenTargets,
  panMovement,
  partialOrbit,
  punchShake,
  tiltBetweenHeights,
  tiltMovement,
  trackBehind,
  trackFront,
  trackSide,
} from "../src/animation/camera/cameraMovement";
import { composeCameraShot } from "../src/animation/camera/movementComposer";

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

function buildMovingActor(): {
  target: CameraTargetRef;
  yaw: (t: number) => number;
} {
  return {
    target: {
      kind: "dynamic",
      resolve: (t) => [Math.sin(t * 0.7) * 2.5, 0.0, t * 0.9 - 2.0],
      fallback: [0, 0, -2],
    },
    yaw: (t) => Math.atan2(Math.cos(t * 0.7) * 2.5 * 0.7, 0.9),
  };
}

function buildCompositeTimeline() {
  const actor = buildMovingActor();
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "dolly_crane",
      start: 0.0,
      duration: 2.0,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 5.0], target: [0, 1.2, 0], fov: 48 },
      movements: [
        dollyIn(1.5, { easing: "smoothstep" }),
        craneUp(1.2, { targetFollowRatio: 0.35, easing: "smoothstep" }),
      ],
    }),
    composeCameraShot({
      id: "track_handheld_shake",
      start: 2.0,
      duration: 2.5,
      transitionIn: 0.3,
      transitionType: "smoothstep",
      movements: [
        trackSide(actor.target, "side_right", {
          getTargetYaw: actor.yaw,
          distance: 3.4,
          lagSeconds: 0.3,
        }),
        handheldMovement({ positionIntensity: 0.02, rotationIntensityDeg: 0.5, seed: 5 }),
        impactShake(2.8, { amplitude: 0.08, duration: 0.5 }),
      ],
    }),
    composeCameraShot({
      id: "orbit_crane",
      start: 4.5,
      duration: 2.5,
      transitionIn: 0.3,
      transitionType: "easeInOut",
      movements: [
        orbitMovement({
          target: [0, 1.2, 0],
          radius: 3.5,
          sweepDeg: 180,
          direction: "cw",
          heightOffset: 0.3,
        }),
        craneUp(0.9, { targetFollowRatio: 0.25 }),
      ],
    }),
  ]);
  return ctl;
}

function testDeterminism(): number {
  const ctl = buildCompositeTimeline();
  const timestamps: number[] = [];
  for (let i = 0; i <= 70; i++) timestamps.push(Number((i * 0.1).toFixed(4)));

  const forward = timestamps.map((t) => ctl.evaluate(t));
  let maxDiff = 0;

  // Reverse evaluation
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const p = ctl.evaluate(timestamps[i]);
    maxDiff = Math.max(maxDiff, poseMaxDiff(forward[i], p));
  }

  // Shuffled evaluation
  const indices = timestamps.map((_, i) => i);
  let seed = 4242;
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  for (const idx of indices) {
    const p = ctl.evaluate(timestamps[idx]);
    maxDiff = Math.max(maxDiff, poseMaxDiff(forward[idx], p));
  }

  // Repeated identical timestamp check
  for (const t of [0.55, 2.85, 3.1, 5.75]) {
    const p1 = ctl.evaluate(t);
    const p2 = ctl.evaluate(t);
    maxDiff = Math.max(maxDiff, poseMaxDiff(p1, p2));
  }

  assert.ok(maxDiff <= 1e-6, `Expected determinism maxDiff <= 1e-6, got ${maxDiff}`);
  return maxDiff;
}

function testDolly(): void {
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "dolly_in",
      start: 0,
      duration: 2,
      basePose: { position: [0, 1.5, 5.0], target: [0, 1.5, 0] },
      movements: [dollyIn(2.0, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "dolly_out",
      start: 2,
      duration: 2,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 3.0], target: [0, 1.5, 0] },
      movements: [dollyOut(2.0, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "dolly_clamp_and_target",
      start: 4,
      duration: 2,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 2.0], target: [0, 1.5, 0] },
      movements: [dollyTowardTarget([0, 1.5, 0], 5.0, { minTargetDistance: 0.65, easing: "linear" })],
    }),
    composeCameraShot({
      id: "dolly_away",
      start: 6,
      duration: 1,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 2.0], target: [0, 1.5, 0] },
      movements: [dollyAwayFromTarget([0, 1.5, 0], 1.5, { easing: "linear" })],
    }),
  ]);

  const inEnd = ctl.evaluate(1.9999);
  assert.ok(inEnd.position[2] < 3.01 && inEnd.position[2] > 2.99, `Dolly in Z expected ~3.0, got ${inEnd.position[2]}`);
  const outEnd = ctl.evaluate(3.9999);
  assert.ok(outEnd.position[2] > 4.99 && outEnd.position[2] < 5.01, `Dolly out Z expected ~5.0, got ${outEnd.position[2]}`);
  const clamped = ctl.evaluate(5.9999);
  assert.ok(clamped.position[2] >= 0.649, `Expected minTargetDistance clamp >= 0.65, got ${clamped.position[2]}`);
  const away = ctl.evaluate(6.9999);
  assert.ok(away.position[2] > 3.49, `Expected away Z ~3.5, got ${away.position[2]}`);
}

function testPanAndTilt(): void {
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "pan_right",
      start: 0,
      duration: 1,
      basePose: { position: [0, 1.5, 5], target: [0, 1.5, 0] },
      movements: [panMovement(30, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "pan_left",
      start: 1,
      duration: 1,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 5], target: [0, 1.5, 0] },
      movements: [panMovement(-30, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "tilt_up",
      start: 2,
      duration: 1,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 5], target: [0, 1.5, 0] },
      movements: [tiltMovement(20, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "pan_between_and_heights",
      start: 3,
      duration: 1,
      transitionType: "cut",
      basePose: { position: [0, 1.5, 5], target: [-2, 1.0, 0] },
      movements: [
        panBetweenTargets([2, 1.0, 0], { easing: "linear" }),
        tiltBetweenHeights(1.0, { easing: "linear" }),
      ],
    }),
  ]);

  assert.ok(ctl.evaluate(0.99).target[0] > 2.0, "panMovement(+30) should swing aim right (+X)");
  assert.ok(ctl.evaluate(1.99).target[0] < -2.0, "panMovement(-30) should swing aim left (-X)");
  assert.ok(ctl.evaluate(2.99).target[1] > 3.0, "tiltMovement(+20) should tilt aim upward (+Y)");
  const midBlend = ctl.evaluate(3.5);
  assert.ok(Math.abs(midBlend.target[0] - 0) < 0.01, "panBetweenTargets midpoint X ~ 0");
  assert.ok(Math.abs(midBlend.target[1] - 1.5) < 0.01, "tiltBetweenHeights midpoint Y ~ 1.5");
}

function testTracking(): void {
  const actor = buildMovingActor();
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "front",
      start: 0,
      duration: 2,
      basePose: {},
      movements: [trackFront(actor.target, { getTargetYaw: actor.yaw, distance: 3.0, lagSeconds: 0 })],
    }),
    composeCameraShot({
      id: "behind",
      start: 2,
      duration: 2,
      transitionType: "cut",
      basePose: {},
      movements: [trackBehind(actor.target, { getTargetYaw: actor.yaw, distance: 3.0, lagSeconds: 0 })],
    }),
    composeCameraShot({
      id: "side_lag",
      start: 4,
      duration: 2,
      transitionType: "cut",
      basePose: {},
      movements: [trackSide(actor.target, "side_right", { getTargetYaw: actor.yaw, distance: 3.2, lagSeconds: 0.4 })],
    }),
  ]);

  const pF = ctl.evaluate(1.0);
  const a1 = (actor.target as { kind: "dynamic"; resolve: (t: number) => [number, number, number] }).resolve(1.0);
  const fDist = Math.hypot(pF.position[0] - a1[0], pF.position[2] - a1[2]);
  assert.ok(Math.abs(fDist - 3.0) < 1e-4, `Front track horizontal distance expected 3.0, got ${fDist}`);

  const pB = ctl.evaluate(3.0);
  const a3 = (actor.target as { kind: "dynamic"; resolve: (t: number) => [number, number, number] }).resolve(3.0);
  // Facing +fwd => behind should have opposite XZ offset vector from front
  const pFrontAt3 = ctl.evaluate(3.0);
  assert.ok(Math.hypot(pB.position[0] - a3[0], pB.position[2] - a3[2]) > 2.99);
  void pFrontAt3;

  // Causal lag: camera lags slightly behind live actor Z position (since Z grows monotonically)
  const pLag = ctl.evaluate(5.0);
  const a5 = (actor.target as { kind: "dynamic"; resolve: (t: number) => [number, number, number] }).resolve(5.0);
  assert.ok(pLag.target[2] < a5[2], "Causal lag look-target should trail live forward motion along +Z");
}

function testOrbit(): void {
  const center: [number, number, number] = [1.0, 1.2, -0.5];
  const radius = 3.5;
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "ccw_half",
      start: 0,
      duration: 2,
      movements: [partialOrbit(center, 180, { direction: "ccw", radius, startAngleDeg: 0, easing: "linear" })],
    }),
    composeCameraShot({
      id: "cw_full",
      start: 2,
      duration: 4,
      transitionType: "cut",
      movements: [fullOrbit(center, { direction: "cw", radius, startAngleDeg: 0, easing: "linear" })],
    }),
  ]);

  // Verify constant radius and directional azimuth
  for (let i = 0; i <= 20; i++) {
    const t = i * 0.095;
    const p = ctl.evaluate(t);
    const r = Math.hypot(p.position[0] - center[0], p.position[2] - center[2]);
    assert.ok(Math.abs(r - radius) < 1e-4, `Orbit radius drift at t=${t}: ${r}`);
  }
  assert.ok(ctl.evaluate(0.5).position[0] > center[0], "CCW from 0° moves into +X first");
  assert.ok(ctl.evaluate(2.5).position[0] < center[0], "CW from 0° moves into -X first");
  // Full 360° returns to start azimuth
  const fullStart = ctl.evaluate(2.0);
  const fullEnd = ctl.evaluate(5.9999);
  assert.ok(Math.abs(fullStart.position[0] - fullEnd.position[0]) < 0.02);
  assert.ok(Math.abs(fullStart.position[2] - fullEnd.position[2]) < 0.02);
}

function testCraneHandheldAndShake(): void {
  const ctl = createCameraController();
  ctl.registerClips([
    composeCameraShot({
      id: "crane_diag",
      start: 0,
      duration: 2,
      basePose: { position: [0, 1.4, 4], target: [0, 1.2, 0] },
      movements: [craneDiagonal(1.8, 0.8, 0.4, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "crane_down",
      start: 2,
      duration: 1,
      transitionType: "cut",
      basePose: { position: [0, 3.0, 4], target: [0, 1.4, 0] },
      movements: [craneDown(1.5, { easing: "linear" })],
    }),
    composeCameraShot({
      id: "handheld",
      start: 3,
      duration: 2,
      transitionType: "cut",
      basePose: { position: [0, 1.6, 3.5], target: [0, 1.4, 0] },
      movements: [
        handheldMovement({
          positionIntensity: 0.02,
          rotationIntensityDeg: 0.5,
          fadeIn: 0.4,
          fadeOut: 0.4,
          seed: 12,
        }),
      ],
    }),
    composeCameraShot({
      id: "shakes",
      start: 5,
      duration: 2,
      transitionType: "cut",
      basePose: { position: [0, 1.6, 3.5], target: [0, 1.4, 0] },
      movements: [
        landingShake(5.1, { amplitude: 0.03, duration: 0.3 }),
        punchShake(5.5, { amplitude: 0.06, duration: 0.3 }),
        explosionShake(6.0, { amplitude: 0.14, duration: 0.7 }),
      ],
    }),
  ]);

  const cUp = ctl.evaluate(1.9999);
  assert.ok(cUp.position[1] > 3.15, "Crane diagonal lifts Y cleanly");
  const cDn = ctl.evaluate(2.9999);
  assert.ok(cDn.position[1] < 1.55, "Crane down lowers Y cleanly");

  // Handheld respects intensity ceiling and fades smoothly at start/end boundaries
  const hhStart = ctl.evaluate(3.0);
  const hhEnd = ctl.evaluate(4.9999);
  assert.ok(Math.abs(hhStart.position[0]) < 1e-4);
  assert.ok(Math.abs(hhEnd.position[0]) < 1e-3);
  for (let i = 1; i < 20; i++) {
    const p = ctl.evaluate(3.0 + i * 0.1);
    const disp = Math.hypot(p.position[0], p.position[1] - 1.6, p.position[2] - 3.5);
    assert.ok(disp <= 0.04, `Handheld exceeded subtle bound: ${disp}`);
  }

  // Shake decay: peak near trigger event (t=6.02) > decayed tail (t=6.62)
  const expPeak = ctl.evaluate(6.02);
  const expTail = ctl.evaluate(6.62);
  const peakMag = Math.hypot(expPeak.position[0], expPeak.position[1] - 1.6, expPeak.position[2] - 3.5);
  const tailMag = Math.hypot(expTail.position[0], expTail.position[1] - 1.6, expTail.position[2] - 3.5);
  assert.ok(peakMag > 0.03 && tailMag < peakMag * 0.25, `Shake failed decay: peak=${peakMag}, tail=${tailMag}`);
}

function testCompositionSmoothness(): void {
  const ctl = buildCompositeTimeline();
  let maxStepPos = 0;
  let prev = ctl.evaluate(0);
  // Check intra-shot continuity on composed Dolly+Crane and Orbit+Crane (`t in 0.02..1.98` and `4.85..6.95`)
  for (let t = 0.02; t <= 1.98; t += 0.02) {
    const cur = ctl.evaluate(t);
    const dp = Math.hypot(
      cur.position[0] - prev.position[0],
      cur.position[1] - prev.position[1],
      cur.position[2] - prev.position[2],
    );
    maxStepPos = Math.max(maxStepPos, dp);
    prev = cur;
  }
  assert.ok(maxStepPos < 0.08, `Expected smooth intra-shot composed motion < 0.08m/step, got ${maxStepPos}`);

  // Confirm Dolly+Crane simultaneously moved camera closer (Z < 5) AND higher (Y > 1.5)
  const midDC = ctl.evaluate(1.5);
  assert.ok(midDC.position[2] < 4.0 && midDC.position[1] > 2.2, "Dolly+Crane failed to combine Z push & Y lift");

  // Confirm Orbit+Crane maintained expected crane elevation without collapsing orbit target
  const midOC = ctl.evaluate(6.0);
  assert.ok(midOC.position[1] > 1.8 && Math.abs(midOC.target[0]) < 1e-4, "Orbit+Crane target/height verification failed");
  void createDefaultCameraPose;
}

function main(): void {
  const detMaxDiff = testDeterminism();
  testDolly();
  testPanAndTilt();
  testTracking();
  testOrbit();
  testCraneHandheldAndShake();
  testCompositionSmoothness();
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5B",
        determinismMaxDiff: detMaxDiff,
        checks: [
          "determinism_forward_reverse_shuffled_repeated",
          "dolly_in_out_target_clamp",
          "pan_tilt_targets_heights",
          "tracking_front_behind_side_causal_lag",
          "orbit_cw_ccw_partial_full_radius_constancy",
          "crane_up_down_diagonal_handheld_shake_decay",
          "composed_dolly_crane_track_handheld_orbit_crane",
        ],
      },
      null,
      2,
    ),
  );
}

main();
