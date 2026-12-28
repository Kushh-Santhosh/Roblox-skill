import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";
import { createObjectTimeline } from "../src/objectPhysics";
import {
  R15_BONE_KEYS,
  createNeutralRigPose,
  type RigPose,
} from "../src/animation/core/poseTypes";
import { computeClipEnvelopeWeight } from "../src/animation/core/animationTimeline";
import { createCharacterAnimationController } from "../src/animation/core/animationController";
import { createLocomotionController } from "../src/animation/locomotion";
import {
  createArmsCrossedAction,
  createBeckonAction,
  createClapAction,
  createFlinchAction,
  createHandsOnHipsAction,
  createHandshakeAction,
  createHeadShakeAction,
  createHugAction,
  createLookAtAction,
  createNodAction,
  createObjectGestureAction,
  createPointAction,
  createPullAction,
  createPushAction,
  createReachAction,
  createShrugAction,
  createSighAction,
  createStartleAction,
  createTalkHandsAction,
  createWaveAction,
} from "../src/animation/actions";

function buildMockRig(prefix = "Rig4C") {
  const root = new THREE.Group();
  root.name = `${prefix}_Root`;
  const pelvis = new THREE.Group();
  pelvis.name = `${prefix}_Pelvis`;
  pelvis.position.set(0, 0.94, 0);
  const torsoJ = new THREE.Group();
  torsoJ.name = `${prefix}_TorsoJ`;
  torsoJ.position.set(0, 0.03, 0);
  const headJ = new THREE.Group();
  headJ.name = `${prefix}_HeadJ`;
  headJ.position.set(0, 0.98, 0);
  torsoJ.add(headJ);

  for (const side of ["L", "R"] as const) {
    const sx = side === "L" ? 1 : -1;
    const sh = new THREE.Group();
    sh.name = `${prefix}_Shoulder_${side}`;
    sh.position.set(sx * 0.72, 0.82, 0);
    const el = new THREE.Group();
    el.name = `${prefix}_Elbow_${side}`;
    el.position.set(0, -0.39, 0);
    const hd = new THREE.Group();
    hd.name = `${prefix}_Hand_${side}`;
    hd.position.set(0, -0.34, 0);
    el.add(hd);
    sh.add(el);
    torsoJ.add(sh);

    const hip = new THREE.Group();
    hip.name = `${prefix}_Hip_${side}`;
    hip.position.set(sx * 0.24, -0.02, 0);
    const knee = new THREE.Group();
    knee.name = `${prefix}_Knee_${side}`;
    knee.position.set(0, -0.43, 0);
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

async function runTests() {
  const envRoot = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 14));
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);
  envRoot.add(floor);
  const env = buildStaticEnvironmentColliders(envRoot);

  const rigA = buildMockRig("Noah");
  const rigB = buildMockRig("Ben");

  // 1. All 20 reusable Phase 4C gesture factories + configurable holdDuration check
  const allClips = [
    createWaveAction({ id: "wave", start: 0.2, holdDuration: 0.8, fadeIn: 0.2, fadeOut: 0.2, style: "friendly" }),
    createTalkHandsAction({ id: "talk", start: 1.5, holdDuration: 0.8, fadeIn: 0.2, fadeOut: 0.2, style: "explaining" }),
    createPointAction({ id: "pt_left", start: 2.8, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15, direction: "left" }),
    createPointAction({ id: "pt_right", start: 3.8, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15, direction: "right" }),
    createPointAction({ id: "pt_world", start: 4.8, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15, targetWorld: [2.2, 1.5, 0.5] }),
    createHandshakeAction({ id: "shake", start: 5.8, holdDuration: 0.7, fadeIn: 0.2, fadeOut: 0.2 }),
    createHugAction({ id: "hug", start: 7.0, holdDuration: 0.8, fadeIn: 0.2, fadeOut: 0.2, role: "giver" }),
    createClapAction({ id: "clap", start: 8.3, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15 }),
    createArmsCrossedAction({ id: "crossed", start: 9.3, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15 }),
    createHandsOnHipsAction({ id: "hips", start: 10.3, holdDuration: 0.6, fadeIn: 0.15, fadeOut: 0.15 }),
    createShrugAction({ id: "shrug", start: 11.3, holdDuration: 0.5, fadeIn: 0.15, fadeOut: 0.15 }),
    createPushAction({ id: "push", start: 12.2, holdDuration: 0.4, fadeIn: 0.15, fadeOut: 0.15 }),
    createPullAction({ id: "pull", start: 13.0, holdDuration: 0.5, fadeIn: 0.15, fadeOut: 0.15 }),
    createNodAction({ id: "nod", start: 13.9, holdDuration: 0.4, layer: 3 }),
    createHeadShakeAction({ id: "hshake", start: 14.7, holdDuration: 0.4, layer: 3 }),
    createFlinchAction({ id: "flinch", start: 15.5, holdDuration: 0.4, from: "left" }),
    createStartleAction({ id: "startle", start: 16.3, holdDuration: 0.4 }),
    createBeckonAction({ id: "beckon", start: 17.1, holdDuration: 0.5 }),
    createSighAction({ id: "sigh", start: 18.0, holdDuration: 0.5 }),
    createLookAtAction({ id: "look", start: 18.9, holdDuration: 0.5, targetWorld: [2.0, 1.5, 2.0], layer: 3 }),
    createReachAction({ id: "reach_book", start: 19.7, holdDuration: 0.6, fadeIn: 0.2, fadeOut: 0.2, targetWorld: [1.62, 0.72, 0.0], side: "right" }),
    createObjectGestureAction({ id: "obj_present", start: 20.8, holdDuration: 0.5, gesture: "present", side: "right" }),
  ];

  // Verify configurable hold plateau math on wave clip (`start=0.2, fadeIn=0.2, holdDuration=0.8, fadeOut=0.2 -> duration=1.2`)
  const waveClip = allClips[0];
  if (
    Math.abs(waveClip.duration - 1.2) > 1e-6 ||
    computeClipEnvelopeWeight(waveClip, 0.20) > 1e-6 ||
    Math.abs(computeClipEnvelopeWeight(waveClip, 0.60) - 1.0) > 1e-6 ||
    Math.abs(computeClipEnvelopeWeight(waveClip, 1.15) - 1.0) > 1e-6 ||
    computeClipEnvelopeWeight(waveClip, 1.45) > 1e-6
  ) {
    throw new Error("Action holdDuration envelope timing failed");
  }
  console.log("[1. Envelope Hold Timing]", { clipCount: allClips.length, waveDuration: waveClip.duration });

  const ctlNoah = createCharacterAnimationController();
  for (const c of allClips) ctlNoah.addAction(c);

  const bookTimeline = createObjectTimeline()
    .attachObject({
      at: 20.1,
      actorId: "noah",
      hand: "right",
      offset: [0.02, -0.09, 0.14],
      maxReachDistance: 1.35,
    })
    .build();

  const bake = await createScenePhysicsBake({
    duration: 21.6,
    fps: 30,
    floorY: 0.0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [-2.0, 0, 0],
        startYaw: Math.PI * 0.5,
        radius: 0.34,
        height: 1.58,
        rig: rigA,
        evaluatePose: ctlNoah.toPoseEvaluator(),
        getIntent: (t) => {
          if (t < 19.3) return { velXZ: [0.15, 0], faceYaw: Math.PI * 0.5 };
          if (t < 20.0) return { targetXZ: [1.05, 0.0], speed: 1.5, faceYaw: Math.PI * 0.5 };
          return { faceYaw: Math.PI * 0.5 };
        },
      },
      {
        id: "ben",
        startPos: [3.2, 0, 0],
        startYaw: -Math.PI * 0.5,
        radius: 0.34,
        height: 1.58,
        rig: rigB,
        getIntent: () => ({ faceYaw: -Math.PI * 0.5 }),
      },
    ],
    objects: [
      {
        id: "book",
        shape: "cuboid",
        halfExtents: [0.14, 0.03, 0.18],
        initialPos: [1.62, 0.72, 0.0],
        actions: bookTimeline,
      },
    ],
  });

  const locoNoah = createLocomotionController({
    actorTrack: bake.getActorTrack("noah"),
    fps: 30,
    envColliders: env.specs,
  });
  const ctlBaseOnly = createCharacterAnimationController().setCustomBaseEvaluator(locoNoah.evaluatePose);
  ctlNoah.setCustomBaseEvaluator(locoNoah.evaluatePose);

  // 2. Determinism & Lower-Body Leg Isolation across ALL 22 action clips while walking!
  const timestamps: number[] = [];
  for (let t = 0; t <= 21.5; t += 0.1) timestamps.push(+t.toFixed(2));
  const fwdPoses = new Map<number, RigPose>();
  let maxLegDiffWhileActing = 0;

  for (const t of timestamps) {
    const sample = bake.sampleActor("noah", t)!;
    const pBase = ctlBaseOnly.evaluateToPose(rigA, t, sample, createNeutralRigPose());
    const pAct = ctlNoah.evaluateToPose(rigA, t, sample, createNeutralRigPose());
    fwdPoses.set(t, pAct);

    for (const k of ["pelvis", "hipL", "hipR", "kneeL", "kneeR"] as const) {
      for (let j = 0; j < 4; j++) {
        maxLegDiffWhileActing = Math.max(maxLegDiffWhileActing, Math.abs(pBase.quats[k][j] - pAct.quats[k][j]));
      }
    }
  }

  let detMaxDiff = 0;
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const t = timestamps[i];
    const p = ctlNoah.evaluateToPose(rigA, t, bake.sampleActor("noah", t)!, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }
  const shuffled = [...timestamps].sort((a, b) => Math.sin(a * 41.7) - Math.sin(b * 41.7));
  for (const t of shuffled) {
    const p = ctlNoah.evaluateToPose(rigA, t, bake.sampleActor("noah", t)!, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }

  if (detMaxDiff > 1e-6) throw new Error(`Phase 4C determinism failed: ${detMaxDiff}`);
  if (maxLegDiffWhileActing > 1e-6) throw new Error(`Upper-body action polluted legs: ${maxLegDiffWhileActing}`);
  console.log("[2. Determinism & Leg Isolation]", { detMaxDiff, maxLegDiffWhileActing });

  // 3. Directional Pointing Symmetry Check (`pt_left` vs `pt_right`)
  const pLeft = ctlNoah.evaluateToPose(rigA, 3.1, bake.sampleActor("noah", 3.1)!, createNeutralRigPose());
  const pRight = ctlNoah.evaluateToPose(rigA, 4.1, bake.sampleActor("noah", 4.1)!, createNeutralRigPose());
  const idQ = new THREE.Quaternion();
  const shLDelta = (new THREE.Quaternion(...pLeft.quats.shL).angleTo(idQ) * 180) / Math.PI;
  const shRDelta = (new THREE.Quaternion(...pRight.quats.shR).angleTo(idQ) * 180) / Math.PI;
  if (shLDelta < 40 || shRDelta < 40) {
    throw new Error(`Pointing arm extension too small: L=${shLDelta.toFixed(1)} R=${shRDelta.toFixed(1)}`);
  }
  console.log("[3. Directional Pointing]", { shLAngleDeg: +shLDelta.toFixed(1), shRAngleDeg: +shRDelta.toFixed(1) });

  // 4. Phase 2 Book Attachment during 4C Reach
  const ev = bake.getObjectEvents("book");
  const attached = ev.some((e) => e.action === "attach" && e.succeeded);
  if (!attached) throw new Error(`Book attach during 4C reach failed: ${JSON.stringify(ev)}`);
  console.log("[4. Phase 2 Object Reach Integration]", { attached: true, sampleAfterHold: bake.sampleObject("book", 21.0)?.mode });

  console.log("ALL_PHASE4C_ACTIONS_TESTS_OK");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
