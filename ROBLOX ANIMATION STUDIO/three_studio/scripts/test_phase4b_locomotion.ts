import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { applyCharacterPhysicsToRig, createScenePhysicsBake } from "../src/physicsRig";
import {
  MASK_UPPER_BODY,
  R15_BONE_KEYS,
  createNeutralRigPose,
  setBoneEulerDeg,
  type RigPose,
} from "../src/animation/core/poseTypes";
import { createCharacterAnimationController } from "../src/animation/core/animationController";
import {
  computeFootPositionsWorld,
  createLocomotionController,
  solveLeg2BoneIKToWorld,
  type LocomotionGaitMode,
} from "../src/animation/locomotion";

function buildMockRig(prefix = "RigLoco") {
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

function buildTestEnvironment() {
  const root = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, 14));
  floor.name = "MainFloor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);
  root.add(floor);

  const stairs = new THREE.Group();
  stairs.name = "TestStairs";
  stairs.userData.physicsRole = "stairs";
  for (let i = 0; i < 5; i++) {
    const h = (i + 1) * 0.16;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.40, h, 1.40));
    step.name = `Step_${i + 1}`;
    step.position.set(0.60 + 0.20 + i * 0.40, h * 0.5, -0.10);
    stairs.add(step);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.80, 1.40));
  deck.name = "UpperDeck";
  deck.userData.physicsRole = "floor";
  deck.position.set(0.60 + 5 * 0.40 + 0.80, 0.40, -0.10);
  stairs.add(deck);
  root.add(stairs);

  return buildStaticEnvironmentColliders(root);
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
  const env = buildTestEnvironment();
  const rig = buildMockRig();

  const bake = await createScenePhysicsBake({
    duration: 14.0,
    fps: 30,
    floorY: 0.0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [-3.10, 0.0, 1.05],
        startYaw: 0.0,
        radius: 0.34,
        height: 1.58,
        stepHeight: 0.22,
        snapToGround: 0.32,
        rig,
        getIntent: (t) => {
          if (t < 0.35) return { faceYaw: 0.0 };
          if (t < 0.90) return { faceYaw: ((t - 0.35) / 0.50) * Math.PI * 0.5 };
          if (t < 2.75) {
            const u = (t - 0.90) / 1.85;
            const spd = 1.65 * Math.min(Math.min(1, u / 0.25), Math.min(1, (1 - u) / 0.22));
            return { velXZ: [spd, 0], faceYaw: Math.PI * 0.5 };
          }
          if (t < 3.65) return { velXZ: [0, -1.35], faceYaw: 0.0 };
          if (t < 4.15) return { velXZ: [-1.45, 0], faceYaw: 0.0 };
          if (t < 4.65) return { velXZ: [1.45, 0], faceYaw: 0.0 };
          if (t < 6.00) {
            const u = (t - 4.65) / 1.35;
            const ang = u * Math.PI * 1.15 - Math.PI * 0.20;
            return { velXZ: [Math.cos(ang) * 4.05, Math.sin(ang) * 4.05] };
          }
          if (t < 7.05) return { targetXZ: [0.15, -0.10], speed: 3.45 };
          if (t < 8.75) return { targetXZ: [3.10, -0.10], speed: 1.85, faceYaw: Math.PI * 0.5 };
          if (t < 10.15) return { targetXZ: [0.85, -0.10], speed: 1.65, faceYaw: -Math.PI * 0.5 };
          if (t < 11.15) {
            return {
              velXZ: [-2.15, 0.95],
              jumpHeight: t >= 10.22 && t < 10.40 ? 0.80 : 0,
            };
          }
          return { velXZ: [0, 0], faceYaw: 0.0 };
        },
      },
    ],
  });

  const loco = createLocomotionController({
    actorTrack: bake.getActorTrack("noah"),
    fps: 30,
    envColliders: env.specs,
    defaultFloorY: 0.0,
  });

  const ctlBaseOnly = createCharacterAnimationController().setCustomBaseEvaluator(loco.evaluatePose);
  const ctlLayered = createCharacterAnimationController()
    .setCustomBaseEvaluator(loco.evaluatePose)
    .addAction({
      id: "walk_wave",
      layer: 2,
      priority: 1,
      blendMode: "override",
      mask: MASK_UPPER_BODY,
      start: 1.4,
      duration: 0.9,
      fadeIn: 0.15,
      fadeOut: 0.15,
      evaluatePose: (_r, lt, _gt, _s, out) => {
        setBoneEulerDeg(out, "shR", -140, 0, Math.sin(lt * 9) * 20);
        setBoneEulerDeg(out, "elR", -25, 0, 0);
      },
    });

  // 1. Determinism & Timestamp Order Independence
  const timestamps: number[] = [];
  for (let i = 0; i <= 280; i++) timestamps.push(+(i * 0.05).toFixed(3));
  const fwdPoses = new Map<number, RigPose>();
  for (const t of timestamps) {
    const s = bake.sampleActor("noah", t) ?? undefined;
    fwdPoses.set(t, ctlLayered.evaluateToPose(rig, t, s, createNeutralRigPose()));
  }

  let detMaxDiff = 0;
  for (let i = timestamps.length - 1; i >= 0; i--) {
    const t = timestamps[i];
    const s = bake.sampleActor("noah", t) ?? undefined;
    const p = ctlLayered.evaluateToPose(rig, t, s, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }
  const shuffled = [...timestamps].sort((a, b) => Math.sin(a * 97.3) - Math.sin(b * 97.3));
  for (const t of shuffled) {
    const s = bake.sampleActor("noah", t) ?? undefined;
    const p = ctlLayered.evaluateToPose(rig, t, s, createNeutralRigPose());
    detMaxDiff = Math.max(detMaxDiff, maxPoseDiff(fwdPoses.get(t)!, p));
  }
  if (detMaxDiff > 1e-6) throw new Error(`Phase 4B determinism failed: ${detMaxDiff}`);
  console.log("[1. Determinism]", { maxDiff: detMaxDiff });

  // 2. Gait Modes, Climbing Elevation, Ground Penetration & Floating Check
  const seenModes = new Set<LocomotionGaitMode>();
  let maxGroundPenetration = 0;
  let maxIdleFloat = 0;
  let maxWalkLowFootFloat = 0;
  let peakY = 0;
  let maxStairKneeDeg = 0;
  let walkLegLayerDiff = 0;

  for (const t of timestamps) {
    const sample = bake.sampleActor("noah", t);
    if (!sample) continue;
    const motion = loco.sampleMotion(t);
    seenModes.add(motion.gaitMode);
    peakY = Math.max(peakY, sample.pos[1]);

    const poseBase = ctlBaseOnly.evaluateToPose(rig, t, sample, createNeutralRigPose());
    const poseLayered = ctlLayered.evaluateToPose(rig, t, sample, createNeutralRigPose());

    // Check leg isolation during masked wave
    for (const legKey of ["pelvis", "hipL", "hipR", "kneeL", "kneeR"] as const) {
      for (let k = 0; k < 4; k++) {
        walkLegLayerDiff = Math.max(walkLegLayerDiff, Math.abs(poseBase.quats[legKey][k] - poseLayered.quats[legKey][k]));
      }
    }

    if (motion.grounded) {
      const feet = computeFootPositionsWorld(rig, poseBase, sample.pos, sample.yaw);
      const surfL = motion.sampleGroundY(feet.left[0], feet.left[2], sample.pos[1]);
      const surfR = motion.sampleGroundY(feet.right[0], feet.right[2], sample.pos[1]);
      const penL = surfL - feet.left[1];
      const penR = surfR - feet.right[1];
      maxGroundPenetration = Math.max(maxGroundPenetration, penL, penR);

      const minGap = Math.min(feet.left[1] - surfL, feet.right[1] - surfR);
      if (motion.gaitMode === "idle") {
        maxIdleFloat = Math.max(maxIdleFloat, Math.max(feet.left[1] - surfL, feet.right[1] - surfR));
      } else if (motion.gaitMode === "walk_forward") {
        maxWalkLowFootFloat = Math.max(maxWalkLowFootFloat, minGap);
      }
    }

    if (motion.gaitMode === "stair_climb") {
      const qL = new THREE.Quaternion(...poseBase.quats.kneeL);
      const qR = new THREE.Quaternion(...poseBase.quats.kneeR);
      const id = new THREE.Quaternion();
      const deg = (Math.max(qL.angleTo(id), qR.angleTo(id)) * 180) / Math.PI;
      maxStairKneeDeg = Math.max(maxStairKneeDeg, deg);
    }
  }

  const requiredModes: LocomotionGaitMode[] = [
    "idle",
    "turn_in_place",
    "walk_forward",
    "walk_backward",
    "side_step_left",
    "side_step_right",
    "run",
    "stair_climb",
    "stair_descend",
    "jump",
    "fall",
    "land",
  ];
  const missingModes = requiredModes.filter((m) => !seenModes.has(m));
  if (missingModes.length > 0) {
    throw new Error(`Missing gait modes: ${missingModes.join(", ")}`);
  }
  if (maxGroundPenetration > 0.012) {
    throw new Error(`Excessive ground penetration detected: ${maxGroundPenetration.toFixed(4)}m`);
  }
  if (maxIdleFloat > 0.025 || maxWalkLowFootFloat > 0.03) {
    throw new Error(`Floating feet detected: idle=${maxIdleFloat.toFixed(4)} walk=${maxWalkLowFootFloat.toFixed(4)}`);
  }
  if (peakY < 0.78) {
    throw new Error(`Actor did not climb onto 0.80m stair platform cleanly: peakY=${peakY.toFixed(3)}`);
  }
  if (walkLegLayerDiff > 1e-6) {
    throw new Error(`Upper body clip bled into legs: diff=${walkLegLayerDiff}`);
  }
  if (maxStairKneeDeg < 42) {
    throw new Error(`Insufficient stair-climb knee lift: ${maxStairKneeDeg.toFixed(1)} deg`);
  }

  console.log("[2. Gait Coverage & Grounding]", {
    modesDetected: seenModes.size,
    peakStairY: +peakY.toFixed(3),
    maxStairKneeDeg: +maxStairKneeDeg.toFixed(1),
    maxGroundPenetrationM: +maxGroundPenetration.toFixed(4),
    maxIdleFloatM: +maxIdleFloat.toFixed(4),
    maxWalkLowFootFloatM: +maxWalkLowFootFloat.toFixed(4),
    walkLegLayerDiff,
  });

  // 3. Stance Foot Slide Check during steady walk (t = 1.40 .. 2.20s)
  let totalSlideM = 0;
  let totalBodyTravelM = 0;
  let prevSample = bake.sampleActor("noah", 1.40)!;
  let prevPose = ctlBaseOnly.evaluateToPose(rig, 1.40, prevSample, createNeutralRigPose());
  let prevFeet = computeFootPositionsWorld(rig, prevPose, prevSample.pos, prevSample.yaw);

  for (let t = 1.45; t <= 2.20; t += 0.05) {
    const curSample = bake.sampleActor("noah", t)!;
    const curPose = ctlBaseOnly.evaluateToPose(rig, t, curSample, createNeutralRigPose());
    const curFeet = computeFootPositionsWorld(rig, curPose, curSample.pos, curSample.yaw);

    const bodyDx = Math.hypot(curSample.pos[0] - prevSample.pos[0], curSample.pos[2] - prevSample.pos[2]);
    totalBodyTravelM += bodyDx;

    // Track whichever foot was lower (planted stance foot)
    const lLower = prevFeet.left[1] <= prevFeet.right[1];
    const footDx = lLower
      ? Math.hypot(curFeet.left[0] - prevFeet.left[0], curFeet.left[2] - prevFeet.left[2])
      : Math.hypot(curFeet.right[0] - prevFeet.right[0], curFeet.right[2] - prevFeet.right[2]);
    totalSlideM += footDx;

    prevSample = curSample;
    prevFeet = curFeet;
  }
  const slideRatio = totalSlideM / Math.max(0.01, totalBodyTravelM);
  if (slideRatio > 0.38) {
    throw new Error(`Excessive stance foot sliding during walk: ratio=${slideRatio.toFixed(3)}`);
  }
  console.log("[3. Anti-Foot-Slide Check]", {
    bodyTravelM: +totalBodyTravelM.toFixed(3),
    stanceFootShiftM: +totalSlideM.toFixed(3),
    slideRatio: +slideRatio.toFixed(3),
  });

  // 4. Direct 2-Bone Leg IK Solver Verification
  const ikPose = createNeutralRigPose();
  const rootPos: [number, number, number] = [0, 0, 0];
  const targetL: [number, number, number] = [0.24, 0.22, 0.26];
  solveLeg2BoneIKToWorld(rig, ikPose, "L", rootPos, 0, targetL, 1.0);
  const solvedFeet = computeFootPositionsWorld(rig, ikPose, rootPos, 0);
  const ikErr = Math.hypot(
    solvedFeet.left[0] - targetL[0],
    solvedFeet.left[1] - targetL[1],
    solvedFeet.left[2] - targetL[2],
  );
  // Check knee angle is positive flexion (forward knee bend, not hyperextended)
  const kneeEuler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...ikPose.quats.kneeL), "XYZ");
  if (ikErr > 0.025 || kneeEuler.x <= 0.05) {
    throw new Error(`2-Bone Leg IK inaccuracy: err=${ikErr.toFixed(4)}m kneeRad=${kneeEuler.x.toFixed(3)}`);
  }
  console.log("[4. 2-Bone Leg IK]", {
    targetErrorM: +ikErr.toFixed(5),
    kneeFlexionDeg: +THREE.MathUtils.radToDeg(kneeEuler.x).toFixed(1),
  });

  // 5. Phase 3 Physics Mode Check (applyCharacterPhysicsToRig cleanly wraps ctlBaseOnly)
  applyCharacterPhysicsToRig(rig, bake.sampleActor("noah", 8.2)!, 8.2, ctlBaseOnly.toPoseEvaluator());
  rig.root.updateMatrixWorld(true);
  if (rig.root.position.y < 0.5) {
    throw new Error(`Expected Noah elevated on stairs at t=8.2s, got y=${rig.root.position.y}`);
  }
  console.log("[5. Rig Integration]", { elevatedRootYAt82s: +rig.root.position.y.toFixed(3) });
  console.log("ALL_PHASE4B_LOCOMOTION_TESTS_OK");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
