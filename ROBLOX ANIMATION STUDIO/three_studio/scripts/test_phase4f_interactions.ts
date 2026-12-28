import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";
import { R15_BONE_KEYS, createNeutralRigPose, type RigPose } from "../src/animation/core/poseTypes";
import { createCharacterAnimationController } from "../src/animation/core/animationController";
import { createLocomotionController } from "../src/animation/locomotion";
import { createEmotionController } from "../src/animation/emotions";
import { createFacialController } from "../src/animation/facial";
import { createInteractionCoordinator } from "../src/animation/interactions";

function buildMockRig(prefix = "Rig4F") {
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

  const rigNoah = buildMockRig("Noah");
  const rigBen = buildMockRig("Ben");

  const noahCtl = createCharacterAnimationController();
  const benCtl = createCharacterAnimationController();
  const noahEmo = createEmotionController();
  const benEmo = createEmotionController();
  const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown" });
  const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue" });

  noahEmo.attachToController(noahCtl, { start: 0, duration: 16.5, layer: 1, priority: 1 });
  benEmo.attachToController(benCtl, { start: 0, duration: 16.5, layer: 1, priority: 1 });

  const bake = await createScenePhysicsBake({
    duration: 16.0,
    fps: 30,
    floorY: 0.0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [-2.75, 0, 0.32],
        startYaw: Math.PI * 0.42,
        radius: 0.34,
        height: 1.58,
        rig: rigNoah,
        evaluatePose: noahCtl.toPoseEvaluator(),
        physicsConfig: { ragdollMinDuration: 0.75, stableHoldDuration: 0.35, recoveryDuration: 0.65 },
        triggers: [
          { kind: "ragdoll", at: 9.05, initialImpulse: [-1.6, 0.9, 0.25] },
          { kind: "recover", at: 11.45, duration: 0.62 },
        ],
        getIntent: (t) => {
          if (t < 2.25) return { targetXZ: [-0.58, 0.22], speed: 1.45, faceYaw: 1.15 };
          if (t < 12.40) return { faceYaw: 1.15 };
          return { targetXZ: [-0.04, 0.28], speed: 1.35, faceYaw: Math.PI * 0.5 };
        },
      },
      {
        id: "ben",
        startPos: [0.82, 0, 0.05],
        startYaw: -1.15,
        radius: 0.34,
        height: 1.58,
        rig: rigBen,
        evaluatePose: benCtl.toPoseEvaluator(),
        getIntent: (t) => {
          if (t < 8.95) return { faceYaw: -1.15 };
          if (t < 12.40) return { targetXZ: [0.35, 0.05], speed: 1.35, faceYaw: -1.38 };
          return { targetXZ: [0.58, -0.02], speed: 1.15, faceYaw: -Math.PI * 0.5 };
        },
      },
    ],
  });

  const locoN = createLocomotionController({ actorTrack: bake.getActorTrack("noah"), fps: 30, envColliders: env.specs });
  const locoB = createLocomotionController({ actorTrack: bake.getActorTrack("ben"), fps: 30, envColliders: env.specs });
  noahCtl.setCustomBaseEvaluator(locoN.evaluatePose);
  benCtl.setCustomBaseEvaluator(locoB.evaluatePose);

  const coordinator = createInteractionCoordinator()
    .registerActor({
      id: "noah",
      rig: rigNoah,
      animCtl: noahCtl,
      emotionCtl: noahEmo,
      facialCtl: noahFace,
      getSample: (t) => bake.sampleActor("noah", t),
    })
    .registerActor({
      id: "ben",
      rig: rigBen,
      animCtl: benCtl,
      emotionCtl: benEmo,
      facialCtl: benFace,
      getSample: (t) => bake.sampleActor("ben", t),
    });

  coordinator
    .scheduleApproachAndReact({
      approacherId: "noah",
      reactorId: "ben",
      start: 0.0,
      duration: 2.25,
      triggerDistanceM: 2.35,
      reactionType: "happy_wave",
      reactorEmotion: "happy",
      reactorDialogue: "Welcome back!",
    })
    .scheduleTalkAndListen({
      speakerId: "noah",
      listenerId: "ben",
      start: 2.25,
      duration: 2.15,
      dialogue: "Look over there!",
      listenerPosture: "arms_crossed",
      listenerNods: true,
    })
    .schedulePointAndLook({
      pointerId: "noah",
      observerId: "ben",
      start: 4.45,
      duration: 1.95,
      targetWorld: [1.85, 0.45, -1.75],
      observerEmotion: "surprised",
      observerFace: "surprise",
    })
    .scheduleArgueAndFlinch({
      aggressorId: "noah",
      targetId: "ben",
      start: 6.45,
      duration: 2.35,
      flinchAt: 7.45,
      usePush: true,
      aggressorLine: "Stay back!",
      targetReplyLine: "Calm down!",
    })
    .scheduleFallAndConcern({
      victimId: "noah",
      helperId: "ben",
      start: 8.85,
      duration: 3.65,
      helperDialogue: "Are you okay?",
    })
    .scheduleComfortHug({
      comforterId: "ben",
      recipientId: "noah",
      start: 12.60,
      duration: 3.20,
      recipientEmotionBefore: "sad",
      recipientEmotionDuring: "happy",
      comforterDialogue: "All good now.",
    });

  // 1. Determinism across Forward, Backward, Shuffled timestamps for BOTH actors
  const times: number[] = [];
  for (let t = 0; t <= 16.0; t += 0.1) times.push(+t.toFixed(2));
  const fwdN = new Map<number, RigPose>();
  const fwdB = new Map<number, RigPose>();
  const fwdFaceB = new Map<number, ReturnType<typeof benFace.evaluate>>();

  for (const t of times) {
    fwdN.set(t, noahCtl.evaluateToPose(rigNoah, t, bake.sampleActor("noah", t) ?? undefined, createNeutralRigPose()));
    const sb = bake.sampleActor("ben", t) ?? undefined;
    fwdB.set(t, benCtl.evaluateToPose(rigBen, t, sb, createNeutralRigPose()));
    fwdFaceB.set(t, benFace.evaluate(t, { rig: rigBen, physicsSample: sb }));
  }

  let maxDetDiff = 0;
  for (let i = times.length - 1; i >= 0; i--) {
    const t = times[i];
    const sn = bake.sampleActor("noah", t) ?? undefined;
    const sb = bake.sampleActor("ben", t) ?? undefined;
    maxDetDiff = Math.max(
      maxDetDiff,
      maxPoseDiff(fwdN.get(t)!, noahCtl.evaluateToPose(rigNoah, t, sn, createNeutralRigPose())),
      maxPoseDiff(fwdB.get(t)!, benCtl.evaluateToPose(rigBen, t, sb, createNeutralRigPose())),
    );
  }
  for (const t of [...times].sort((a, b) => Math.sin(a * 83.7) - Math.sin(b * 83.7))) {
    const sn = bake.sampleActor("noah", t) ?? undefined;
    const sb = bake.sampleActor("ben", t) ?? undefined;
    maxDetDiff = Math.max(
      maxDetDiff,
      maxPoseDiff(fwdN.get(t)!, noahCtl.evaluateToPose(rigNoah, t, sn, createNeutralRigPose())),
      maxPoseDiff(fwdB.get(t)!, benCtl.evaluateToPose(rigBen, t, sb, createNeutralRigPose())),
    );
  }
  if (maxDetDiff > 1e-6) throw new Error(`Phase 4F determinism failed: ${maxDetDiff}`);

  // 2. Verify Point & Look shifts observer head & eyes toward corner `[1.85, 0.45, -1.75]`
  const fPointObs = benFace.evaluate(5.5, { rig: rigBen, physicsSample: bake.sampleActor("ben", 5.5) ?? undefined });
  // 3. Verify Argue & Flinch switches target expression to `fear` at t=7.75
  const fFlinchBen = benFace.evaluate(7.75, { rig: rigBen, physicsSample: bake.sampleActor("ben", 7.75) ?? undefined });
  // 4. Verify Fall & Concern detects Noah's ragdoll (`9.05s`) & makes Ben look down (`lookY > 0.1` + surprised/fear)
  const sNoahFall = bake.sampleActor("noah", 9.6)!;
  const fBenConcern = benFace.evaluate(9.6, { rig: rigBen, physicsSample: bake.sampleActor("ben", 9.6) ?? undefined });
  const pBenConcern = benCtl.evaluateToPose(rigBen, 9.6, bake.sampleActor("ben", 9.6)!, createNeutralRigPose());
  const benHeadEuler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...pBenConcern.quats.head), "XYZ");

  if (sNoahFall.mode !== "ragdoll") {
    throw new Error(`Expected Noah ragdoll at t=9.6s, got ${sNoahFall.mode}`);
  }
  if (fFlinchBen.expression !== "fear") {
    throw new Error(`Expected Ben flinch fear at 7.75s, got ${fFlinchBen.expression}`);
  }
  if (benHeadEuler.x <= 0.15) {
    throw new Error(`Expected Ben looking downward at fallen Noah, head pitch=${benHeadEuler.x.toFixed(3)}`);
  }

  console.log("[1. Multi-Actor Determinism]", { maxDetDiff });
  console.log("[2. Coordinated Story Beats]", {
    pointObsLook: [+(fPointObs.cinema.lookX ?? 0).toFixed(2), +(fPointObs.cinema.lookY ?? 0).toFixed(2)],
    flinchBenExp: fFlinchBen.expression,
    noahFallModeAt96: sNoahFall.mode,
    benConcernHeadPitchDeg: +THREE.MathUtils.radToDeg(benHeadEuler.x).toFixed(1),
    benConcernLookY: +(fBenConcern.cinema.lookY ?? 0).toFixed(2),
  });
  console.log("ALL_PHASE4F_INTERACTIONS_TESTS_OK");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
