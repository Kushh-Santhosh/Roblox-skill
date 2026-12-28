import * as THREE from "three";
import { bindR15Rig, applyBodyPose } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake, applyCharacterPhysicsToRig } from "../src/physicsRig";
import { createObjectTimeline } from "../src/objectPhysics";
import {
  MASK_HEAD_ONLY,
  MASK_UPPER_BODY,
  R15_BONE_KEYS,
  captureApplyBodyPose,
  createNeutralRigPose,
  setBoneEulerDeg,
  type RigPose,
} from "../src/animation/core/poseTypes";
import { blendRigPoses, compositeLayerPose } from "../src/animation/core/poseBlender";
import { createCharacterAnimationController } from "../src/animation/core/animationController";

function buildMockRig(prefix = "RigA") {
  const root = new THREE.Group();
  root.name = `${prefix}_Root`;
  const pelvis = new THREE.Group();
  pelvis.name = `${prefix}_Pelvis`;
  pelvis.position.set(0, 0.94, 0);
  const torsoJ = new THREE.Group();
  torsoJ.name = `${prefix}_TorsoJ`;
  torsoJ.position.set(0, 0.03, 0);
  const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.46));
  tMesh.position.set(0, 0.48, 0);
  torsoJ.add(tMesh);

  const headJ = new THREE.Group();
  headJ.name = `${prefix}_HeadJ`;
  headJ.position.set(0, 0.98, 0);
  headJ.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55)));
  torsoJ.add(headJ);

  for (const side of ["L", "R"] as const) {
    const sx = side === "L" ? 1 : -1;
    const sh = new THREE.Group();
    sh.name = `${prefix}_Shoulder_${side}`;
    sh.position.set(sx * 0.72, 0.82, 0);
    const ua = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42));
    ua.position.set(0, -0.18, 0);
    sh.add(ua);

    const el = new THREE.Group();
    el.name = `${prefix}_Elbow_${side}`;
    el.position.set(0, -0.39, 0);
    const la = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.34, 0.40));
    la.position.set(0, -0.15, 0);
    el.add(la);

    const hd = new THREE.Group();
    hd.name = `${prefix}_Hand_${side}`;
    hd.position.set(0, -0.34, 0);
    hd.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32)));
    el.add(hd);
    sh.add(el);
    torsoJ.add(sh);

    const hip = new THREE.Group();
    hip.name = `${prefix}_Hip_${side}`;
    hip.position.set(sx * 0.24, -0.02, 0);
    const th = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44));
    th.position.set(0, -0.21, 0);
    hip.add(th);

    const knee = new THREE.Group();
    knee.name = `${prefix}_Knee_${side}`;
    knee.position.set(0, -0.43, 0);
    const kn = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44));
    kn.position.set(0, -0.22, 0);
    knee.add(kn);
    hip.add(knee);
    pelvis.add(hip);
  }
  pelvis.add(torsoJ);
  root.add(pelvis);
  return bindR15Rig(root);
}

function maxPoseDiff(a: RigPose, b: RigPose): number {
  let d = 0;
  for (let i = 0; i < 3; i++) d = Math.max(d, Math.abs(a.pelvisOffset[i] - b.pelvisOffset[i]));
  for (const k of R15_BONE_KEYS) {
    for (let i = 0; i < 4; i++) d = Math.max(d, Math.abs(a.quats[k][i] - b.quats[k][i]));
  }
  return d;
}

function quatAngleDeg(qa: readonly [number, number, number, number], qb: readonly [number, number, number, number]): number {
  const a = new THREE.Quaternion(qa[0], qa[1], qa[2], qa[3]);
  const b = new THREE.Quaternion(qb[0], qb[1], qb[2], qb[3]);
  return (a.angleTo(b) * 180) / Math.PI;
}

async function runTests() {
  const rig = buildMockRig();
  const ctl = createCharacterAnimationController()
    .addBaseSegment({ start: 0.0, state: "idle", phaseOffset: 0.5 })
    .addBaseSegment({ start: 1.0, state: "walk", phaseOffset: 0.5, crossfadeDuration: 0.30 })
    .addBaseSegment({ start: 4.5, state: "sit", phaseOffset: 0.5, crossfadeDuration: 0.36 })
    .addAction({
      id: "wave_low_prio",
      layer: 2,
      priority: 1,
      blendMode: "override",
      mask: MASK_UPPER_BODY,
      start: 1.4,
      duration: 2.4,
      fadeIn: 0.2,
      fadeOut: 0.2,
      evaluatePose: (_r, lt, _gt, _s, out) => {
        setBoneEulerDeg(out, "shR", -140, 0, Math.sin(lt * 8) * 20);
        setBoneEulerDeg(out, "elR", -25, 0, 0);
      },
    })
    .addAction({
      id: "point_high_prio",
      layer: 2,
      priority: 5,
      blendMode: "override",
      mask: MASK_UPPER_BODY,
      start: 2.1,
      duration: 1.0,
      fadeIn: 0.15,
      fadeOut: 0.15,
      evaluatePose: (_r, _lt, _gt, _s, out) => {
        setBoneEulerDeg(out, "shR", -85, 0, 0);
        setBoneEulerDeg(out, "elR", 0, 0, 0);
      },
    })
    .addAction({
      id: "nod_additive",
      layer: 3,
      priority: 1,
      blendMode: "additive",
      mask: MASK_HEAD_ONLY,
      start: 4.8,
      duration: 1.0,
      fadeIn: 0.15,
      fadeOut: 0.15,
      evaluatePose: (_r, _lt, _gt, _s, out) => {
        setBoneEulerDeg(out, "head", 18, 0, 0);
      },
    });

  // 1) Forward vs Backward vs Shuffled timestamp determinism
  const times = Array.from({ length: 181 }, (_, i) => +(i / 30).toFixed(5));
  const forward = times.map((t) => ctl.evaluateToPose(rig, t));
  const reverseMap = new Map<number, RigPose>();
  for (const t of [...times].reverse()) {
    reverseMap.set(t, ctl.evaluateToPose(rig, t));
  }
  const shuffled = [...times].sort((a, b) => Math.sin(a * 97) - Math.sin(b * 97));
  let maxOrderDiff = 0;
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    const rPose = reverseMap.get(t)!;
    const sPose = ctl.evaluateToPose(rig, shuffled[i]);
    const origIdx = times.indexOf(shuffled[i]);
    maxOrderDiff = Math.max(maxOrderDiff, maxPoseDiff(forward[i], rPose), maxPoseDiff(forward[origIdx], sPose));
  }
  console.log("[Determinism Order Independence] maxDiff:", maxOrderDiff);
  if (maxOrderDiff > 1e-10) throw new Error(`Order-dependent output detected: ${maxOrderDiff}`);

  // 2) Upper-body mask isolation + Lower-body locomotion preservation
  const tWaveWalk = 1.75;
  const layeredPose = ctl.evaluateToPose(rig, tWaveWalk);
  const pureWalkPose = captureApplyBodyPose(rig, "walk", tWaveWalk, 0.5, false, 0);
  const legKeys = ["pelvis", "hipL", "hipR", "kneeL", "kneeR"] as const;
  let maxLegDiff = 0;
  for (const k of legKeys) {
    for (let i = 0; i < 4; i++) maxLegDiff = Math.max(maxLegDiff, Math.abs(layeredPose.quats[k][i] - pureWalkPose.quats[k][i]));
  }
  for (let i = 0; i < 3; i++) maxLegDiff = Math.max(maxLegDiff, Math.abs(layeredPose.pelvisOffset[i] - pureWalkPose.pelvisOffset[i]));
  const armDeltaDeg = quatAngleDeg(layeredPose.quats.shR, pureWalkPose.quats.shR);
  console.log("[Mask Isolation]", { maxLegDiff, waveShRDeltaDeg: +armDeltaDeg.toFixed(2) });
  if (maxLegDiff > 1e-7) throw new Error(`Upper-body wave modified lower body: ${maxLegDiff}`);
  if (armDeltaDeg < 45) throw new Error(`Upper-body wave did not affect shR: ${armDeltaDeg}`);

  // 3) Quaternion shortest-arc blending check (flipping sign q vs -q must still slerp cleanly!)
  const qPoseA = createNeutralRigPose();
  const qPoseB = createNeutralRigPose();
  setBoneEulerDeg(qPoseA, "shR", 20, 0, 0);
  setBoneEulerDeg(qPoseB, "shR", -120, 0, 0);
  qPoseB.quats.shR = [-qPoseB.quats.shR[0], -qPoseB.quats.shR[1], -qPoseB.quats.shR[2], -qPoseB.quats.shR[3]];
  const midQ = blendRigPoses(qPoseA, qPoseB, 0.5);
  const angA = quatAngleDeg(qPoseA.quats.shR, midQ.quats.shR);
  const angB = quatAngleDeg(midQ.quats.shR, [-qPoseB.quats.shR[0], -qPoseB.quats.shR[1], -qPoseB.quats.shR[2], -qPoseB.quats.shR[3]]);
  console.log("[Shortest-Arc Slerp]", { angA: +angA.toFixed(2), angB: +angB.toFixed(2) });
  if (Math.abs(angA - 70) > 0.5 || Math.abs(angB - 70) > 0.5) {
    throw new Error(`Shortest-arc slerp failed: angA=${angA}, angB=${angB}`);
  }

  // 4) Crossfade continuity check (smoothstep 140-deg 0.2s arm raise peaks ~38.4 deg/frame vs 140 deg unblended snap!)
  let maxCrossfadeStepDeg = 0;
  let maxBaseCrossfadeStepDeg = 0;
  for (let i = 1; i < forward.length; i++) {
    const t = times[i];
    for (const k of R15_BONE_KEYS) {
      const step = quatAngleDeg(forward[i - 1].quats[k], forward[i].quats[k]);
      maxCrossfadeStepDeg = Math.max(maxCrossfadeStepDeg, step);
      if ((t >= 0.95 && t <= 1.35) || (t >= 4.45 && t <= 4.95)) {
        maxBaseCrossfadeStepDeg = Math.max(maxBaseCrossfadeStepDeg, step);
      }
    }
  }
  console.log("[Crossfade Continuity]", {
    maxBaseCrossfadeStepDeg: +maxBaseCrossfadeStepDeg.toFixed(2),
    maxOverallStepDeg: +maxCrossfadeStepDeg.toFixed(2),
  });
  if (maxBaseCrossfadeStepDeg > 20 || maxCrossfadeStepDeg > 42) {
    throw new Error(`Crossfade discontinuity spike: base=${maxBaseCrossfadeStepDeg}, overall=${maxCrossfadeStepDeg}`);
  }

  // 5) Priority + overlapping clips + additive check
  // At t = 2.60 (inside overlap), point_high_prio (prio 5, shR = -85 deg) must completely dominate wave_low_prio!
  const tOverlap = 2.60;
  const overlapPose = ctl.evaluateToPose(rig, tOverlap);
  const targetPoint = createNeutralRigPose();
  setBoneEulerDeg(targetPoint, "shR", -85, 0, 0);
  const errToHighPrioDeg = quatAngleDeg(overlapPose.quats.shR, targetPoint.quats.shR);
  // After point ends (t = 3.35), wave_low_prio re-emerges smoothly!
  const tPostOverlap = 3.35;
  const postPose = ctl.evaluateToPose(rig, tPostOverlap);
  const reemergeDiff = quatAngleDeg(postPose.quats.shR, overlapPose.quats.shR);
  // Additive head nod check
  const addTestBase = captureApplyBodyPose(rig, "sit", 5.3, 0.5, false, 0);
  const addTestDelta = createNeutralRigPose();
  setBoneEulerDeg(addTestDelta, "head", 18, 0, 0);
  const addRes = compositeLayerPose(addTestBase, addTestDelta, 1.0, "additive", MASK_HEAD_ONLY, createNeutralRigPose());
  const addHeadDiff = quatAngleDeg(addTestBase.quats.head, addRes.quats.head);
  console.log("[Priority & Additive]", {
    errToHighPrioDeg: +errToHighPrioDeg.toFixed(3),
    reemergeFromOverlapDeg: +reemergeDiff.toFixed(2),
    additiveHeadDeltaDeg: +addHeadDiff.toFixed(2),
  });
  if (errToHighPrioDeg > 0.2 || reemergeDiff < 20 || Math.abs(addHeadDiff - 18) > 0.5) {
    throw new Error("Priority or additive check failed!");
  }

  // 6) Physics compatibility check: Phase 2 hand attach + Phase 3 ragdoll Mode B yield + Mode C recover!
  const env = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 16));
  floor.name = "Floor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.8));
  table.name = "BookTable";
  table.userData.physicsRole = "furniture";
  table.position.set(1.2, 0.5, 0);
  env.add(floor, table);
  const sum = buildStaticEnvironmentColliders(env);
  const physRig = buildMockRig("PhysTest");

  const physCtl = createCharacterAnimationController()
    .addBaseSegment({ start: 0, state: "idle" })
    .addBaseSegment({ start: 0.5, state: "walk", crossfadeDuration: 0.25 })
    .addAction({
      id: "reach",
      layer: 2,
      priority: 3,
      blendMode: "override",
      mask: MASK_UPPER_BODY,
      start: 0.9,
      duration: 1.0,
      fadeIn: 0.15,
      fadeOut: 0.15,
      evaluatePose: (r, _lt, gt, _s, out) => captureApplyBodyPose(r, "reach", gt, 0, false, 0, out),
    });

  const bookTL = createObjectTimeline()
    .attachObject({ at: 1.15, actorId: "noah", hand: "right", maxReachDistance: 1.3 })
    .build();

  const bake = await createScenePhysicsBake({
    duration: 7.5,
    fps: 30,
    envColliders: sum.specs,
    actors: [
      {
        id: "noah",
        startPos: [0, 0, 0],
        startYaw: Math.PI * 0.5,
        rig: physRig,
        evaluatePose: physCtl.toPoseEvaluator(),
        physicsConfig: { ragdollMinDuration: 0.8, stableHoldDuration: 0.35, recoveryDuration: 0.7 },
        triggers: [{ kind: "impact", at: 2.0, impulse: [-12, 0, 0], forceRagdoll: true }],
        getIntent: (t) => (t >= 0.5 && t < 1.0 ? { targetXZ: [0.45, 0], speed: 1.5 } : { faceYaw: Math.PI * 0.5 }),
      },
    ],
    objects: [
      { id: "book", shape: "cuboid", halfExtents: [0.14, 0.03, 0.18], initialPos: [1.05, 1.04, 0], actions: bookTL },
    ],
  });

  const evAttach = bake.getObjectEvents("book").find((e) => e.action === "attach");
  const track = bake.getActorTrack("noah");
  const ragSample = track.find((s) => s.mode === "ragdoll")!;
  const recSample = track.find((s) => s.mode === "recovering" && s.recoveryAlpha > 0.2)!;
  const endSample = track[track.length - 1];

  // Confirm Mode B doesn't clobber ragdoll transforms when calling applyCharacterPhysicsToRig!
  applyCharacterPhysicsToRig(physRig, ragSample, 2.5, physCtl.toPoseEvaluator());
  const modeBPelvisQ: [number, number, number, number] = [
    physRig.pelvis.quaternion.x,
    physRig.pelvis.quaternion.y,
    physRig.pelvis.quaternion.z,
    physRig.pelvis.quaternion.w,
  ];
  const ragQuatDiff = quatAngleDeg(modeBPelvisQ, ragSample.ragdollPose!.pelvisQuat);

  console.log("[Physics Integration]", {
    bookAttachSucceeded: evAttach?.succeeded,
    sawRagdoll: !!ragSample,
    sawRecovering: !!recSample,
    modeBPelvisPreservedDiffDeg: +ragQuatDiff.toFixed(4),
    finalMode: endSample.mode,
  });

  if (!evAttach?.succeeded || !ragSample || !recSample || ragQuatDiff > 0.1 || endSample.mode !== "procedural") {
    throw new Error("Phase 4A physics compatibility check failed!");
  }

  console.log("ALL_PHASE4A_CORE_TESTS_OK");
}

runTests();
