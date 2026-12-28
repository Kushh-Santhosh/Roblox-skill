import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";
import {
  R15_BONE_KEYS,
  createNeutralRigPose,
  type RigPose,
} from "../src/animation/core/poseTypes";
import { createCharacterAnimationController } from "../src/animation/core/animationController";
import { createLocomotionController } from "../src/animation/locomotion";
import { createWaveAction } from "../src/animation/actions";
import {
  ALL_EMOTIONS,
  createEmotionController,
  evaluateEmotionRigPose,
} from "../src/animation/emotions";

function buildMockRig(prefix = "Rig4D") {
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

function maxAngleStepDeg(a: RigPose, b: RigPose): number {
  let maxDeg = 0;
  for (const k of R15_BONE_KEYS) {
    const qa = new THREE.Quaternion(...a.quats[k]);
    const qb = new THREE.Quaternion(...b.quats[k]);
    maxDeg = Math.max(maxDeg, (qa.angleTo(qb) * 180) / Math.PI);
  }
  return maxDeg;
}

async function runTests() {
  const rig = buildMockRig();
  const idQ = new THREE.Quaternion();

  // 1. All 8 emotions + intensity 0 -> 1 scaling check + whole-character coverage (including hands & knees)
  const emoVectors: Record<string, { torsoDeg: number; headDeg: number; handDeg: number; pelvisDy: number }> = {};
  for (const emo of ALL_EMOTIONS) {
    const p0 = evaluateEmotionRigPose(emo, 0.0, 1.0, false, createNeutralRigPose());
    const pHalf = evaluateEmotionRigPose(emo, 0.5, 1.0, false, createNeutralRigPose());
    const p1 = evaluateEmotionRigPose(emo, 1.0, 1.0, false, createNeutralRigPose());

    const neutral = createNeutralRigPose();
    if (maxPoseDiff(p0, neutral) > 1e-6) {
      throw new Error(`Intensity 0 for ${emo} was not neutral`);
    }

    const headFull = (new THREE.Quaternion(...p1.quats.head).angleTo(idQ) * 180) / Math.PI;
    const headHalf = (new THREE.Quaternion(...pHalf.quats.head).angleTo(idQ) * 180) / Math.PI;
    if (Math.abs(headHalf - headFull * 0.5) > 0.25) {
      throw new Error(`Non-linear slerp scaling for ${emo}: half=${headHalf.toFixed(2)} vs full=${headFull.toFixed(2)}`);
    }

    const torsoDeg = (new THREE.Quaternion(...p1.quats.torso).angleTo(idQ) * 180) / Math.PI;
    const handDeg = Math.max(
      (new THREE.Quaternion(...p1.quats.handL).angleTo(idQ) * 180) / Math.PI,
      (new THREE.Quaternion(...p1.quats.handR).angleTo(idQ) * 180) / Math.PI,
    );
    if (torsoDeg < 2 || headFull < 2 || handDeg < 5) {
      throw new Error(`Emotion ${emo} missing whole-body affect: torso=${torsoDeg}, head=${headFull}, hand=${handDeg}`);
    }

    emoVectors[emo] = {
      torsoDeg: +torsoDeg.toFixed(1),
      headDeg: +headFull.toFixed(1),
      handDeg: +handDeg.toFixed(1),
      pelvisDy: +p1.pelvisOffset[1].toFixed(3),
    };
  }
  console.log("[1. All 8 Emotions Whole-Body & 0..1 Scaling]", emoVectors);

  // 2. Full timeline integration: Phase 4B locomotion + Phase 4D EmotionController + Phase 4C Wave
  const envRoot = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 14));
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);
  envRoot.add(floor);
  const env = buildStaticEnvironmentColliders(envRoot);

  const bake = await createScenePhysicsBake({
    duration: 14.0,
    fps: 30,
    floorY: 0.0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [-1.45, 0, 0.35],
        startYaw: Math.PI * 0.35,
        radius: 0.34,
        height: 1.58,
        rig,
        getIntent: (t) => (t < 1.15 ? { targetXZ: [-0.05, 0.35], speed: 1.35 } : { faceYaw: 0.1 }),
      },
    ],
  });

  const loco = createLocomotionController({
    actorTrack: bake.getActorTrack("noah"),
    fps: 30,
    envColliders: env.specs,
  });

  const emoCtl = createEmotionController()
    .addEmotion({ emotion: "happy", intensity: 0.9, start: 0.0, fadeDuration: 0.25 })
    .addEmotion({ emotion: "sad", intensity: 0.95, start: 1.75, fadeDuration: 0.36 })
    .addEmotion({ emotion: "angry", intensity: 0.95, start: 3.35, fadeDuration: 0.32 })
    .addEmotion({ emotion: "scared", intensity: 0.95, start: 4.95, fadeDuration: 0.30 })
    .addEmotion({ emotion: "nervous", intensity: 0.92, start: 6.55, fadeDuration: 0.34 })
    .addEmotion({ emotion: "surprised", intensity: 1.0, start: 8.15, fadeDuration: 0.22 })
    .addEmotion({ emotion: "confused", intensity: 0.95, start: 9.75, fadeDuration: 0.34 })
    .addEmotion({ emotion: "embarrassed", intensity: 0.95, start: 11.35, fadeDuration: 0.34 })
    .addEmotion({ emotion: "happy", intensity: 1.0, start: 12.95, fadeDuration: 0.32 });

  const baseOnly = createCharacterAnimationController().setCustomBaseEvaluator(loco.evaluatePose);
  const fullCtl = createCharacterAnimationController().setCustomBaseEvaluator(loco.evaluatePose);
  emoCtl.attachToController(fullCtl, { start: 0, duration: 15.0, layer: 1, priority: 1 });
  fullCtl.addAction(
    createWaveAction({ id: "happy_wave", start: 13.05, duration: 0.95, fadeIn: 0.18, fadeOut: 0.18, layer: 2, priority: 2 }),
  );

  const timestamps: number[] = [];
  for (let t = 0; t <= 14.0; t += 0.05) timestamps.push(+t.toFixed(2));
  const fwdPoses = new Map<number, RigPose>();

  let walkLegDiff = 0;
  let maxFadeStepDeg = 0;
  let prevFadePose: RigPose | null = null;
  const seenMoods = new Set<string>();

  for (const t of timestamps) {
    const sample = bake.sampleActor("noah", t)!;
    const pBase = baseOnly.evaluateToPose(rig, t, sample, createNeutralRigPose());
    const pFull = fullCtl.evaluateToPose(rig, t, sample, createNeutralRigPose());
    fwdPoses.set(t, pFull);

    const face = emoCtl.sampleFacialState(t);
    seenMoods.add(`${face.emotion}:${face.mood}:${face.browMode}`);

    // While walking (t <= 1.0), verify legs are 100% isolated from emotional overlay
    if (sample.speed > 0.35) {
      for (const legK of ["pelvis", "hipL", "hipR", "kneeL", "kneeR"] as const) {
        for (let i = 0; i < 4; i++) {
          walkLegDiff = Math.max(walkLegDiff, Math.abs(pBase.quats[legK][i] - pFull.quats[legK][i]));
        }
      }
    }

    // Measure smooth continuity across emotion crossfade `sad -> angry` (3.25 .. 3.75)
    if (t >= 3.25 && t <= 3.75) {
      if (prevFadePose) {
        maxFadeStepDeg = Math.max(maxFadeStepDeg, maxAngleStepDeg(prevFadePose, pFull));
      }
      prevFadePose = pFull;
    }
  }

  let detMaxDiff = 0;
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const t = timestamps[i];
    const p = fullCtl.evaluateToPose(rig, t, bake.sampleActor("noah", t)!, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }
  const shuffled = [...timestamps].sort((a, b) => Math.sin(a * 57.1) - Math.sin(b * 57.1));
  for (const t of shuffled) {
    const p = fullCtl.evaluateToPose(rig, t, bake.sampleActor("noah", t)!, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }

  // Embarrassed facial flush & scared sweat checks
  const embFace = emoCtl.sampleFacialState(12.0);
  const scaredFace = emoCtl.sampleFacialState(5.6);
  if (embFace.flushLevel < 0.7 || !scaredFace.sweat) {
    throw new Error(`Facial acting properties missing: embFlush=${embFace.flushLevel}, scaredSweat=${scaredFace.sweat}`);
  }
  if (detMaxDiff > 1e-6) throw new Error(`Phase 4D determinism failed: ${detMaxDiff}`);
  if (walkLegDiff > 1e-6) throw new Error(`Emotion modified walking legs: ${walkLegDiff}`);
  if (maxFadeStepDeg > 14.0) throw new Error(`Abrupt emotion transition jump: ${maxFadeStepDeg.toFixed(2)} deg`);

  console.log("[2. Timeline Determinism & Smooth Crossfades]", {
    detMaxDiff,
    walkLegDiff,
    maxSadToAngryFadeStepDeg: +maxFadeStepDeg.toFixed(2),
    embFlush: +embFace.flushLevel.toFixed(2),
    scaredSweat: scaredFace.sweat,
    uniqueFaceProfiles: seenMoods.size,
  });
  console.log("ALL_PHASE4D_EMOTIONS_TESTS_OK");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
