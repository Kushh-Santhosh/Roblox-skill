import * as THREE from "three";
import { bindR15Rig, applyBodyPose } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";
import { createObjectTimeline } from "../src/objectPhysics";
import { classifyImpactDirection } from "../src/characterPhysics";

function buildTestR15Rig(prefix: string) {
  const root = new THREE.Group();
  root.name = `${prefix}_Root`;
  root.scale.setScalar(0.9);

  const pelvis = new THREE.Group();
  pelvis.name = `${prefix}_Pelvis`;
  pelvis.position.set(0, 0.94, 0);

  const torsoJ = new THREE.Group();
  torsoJ.name = `${prefix}_TorsoJ`;
  torsoJ.position.set(0, 0.03, 0);
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.48));
  torsoMesh.position.set(0, 0.49, 0);
  torsoJ.add(torsoMesh);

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

function buildTestEnv() {
  const root = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 20));
  floor.name = "MainFloor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 3));
  wall.name = "EastWall";
  wall.userData.physicsRole = "wall";
  wall.position.set(1.6, 1.5, 2.5);

  root.add(floor, wall);
  return buildStaticEnvironmentColliders(root);
}

async function testGravityAndJump() {
  const env = buildTestEnv();
  const noahRig = buildTestR15Rig("NoahGJ");

  const bake = await createScenePhysicsBake({
    duration: 4.5,
    fps: 30,
    floorY: 0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [0, 2.0, 0], // Starts airborne at Y = 2.0m!
        rig: noahRig,
        evaluatePose: (r, t, s) => applyBodyPose(r, s.speed > 0.3 ? "walk" : "idle", t, 0, false),
        getIntent: (t) => {
          // Try jumping mid-air at 0.1s (must be ignored until grounded!) then jump cleanly on ground at 2.0s
          if (t >= 0.05 && t < 0.25) return { jumpHeight: 1.0 };
          if (t >= 2.00 && t < 2.20) return { jumpHeight: 1.0 };
          return {};
        },
      },
    ],
  });

  const track = bake.getActorTrack("noah");
  const landedEarly = track.find((s, i) => i > 10 && s.grounded);
  const preJumpMax = Math.max(...track.slice(5, 55).map((s) => s.pos[1]));
  const postJumpMax = Math.max(...track.slice(60, 105).map((s) => s.pos[1]));
  const sawJumpState = track.some((s) => s.state === "jumping");
  const sawFallState = track.some((s) => s.state === "falling");
  const endState = track[track.length - 1];

  console.log("[Gravity & Jump]", {
    landedY: landedEarly?.pos[1].toFixed(4),
    preJumpMaxAfterFall: +preJumpMax.toFixed(3),
    jumpPeakM: +postJumpMax.toFixed(3),
    sawJumpState,
    sawFallState,
    endGrounded: endState.grounded,
    endY: +endState.pos[1].toFixed(4),
  });

  if (!landedEarly || Math.abs(landedEarly.pos[1]) > 0.02) throw new Error("Gravity landing failed!");
  if (postJumpMax < 0.88 || postJumpMax > 1.12) throw new Error(`Jump height mismatch: ${postJumpMax}`);
  if (!sawJumpState || !sawFallState) throw new Error("Missing jumping/falling states!");
  if (!endState.grounded || Math.abs(endState.pos[1]) > 0.02) throw new Error("Final floor grounding failed!");
}

async function runImpactRagdollRecoverySim() {
  const env = buildTestEnv();
  const noahRig = buildTestR15Rig("Noah");
  const benRig = buildTestR15Rig("Ben");

  // 1) Tiny ball -> minor/ignored impact (no exaggerated ragdoll)
  const tinyBallTL = createObjectTimeline()
    .attachObject({ at: 0, actorId: "ben", hand: "left" })
    .throwObject({ at: 0.4, targetPos: [0, 0.9, 0], flightDuration: 0.35 })
    .build();

  // 2) Moderate crate -> stumble
  const medCrateTL = createObjectTimeline()
    .attachObject({ at: 0, actorId: "ben", hand: "right" })
    .throwObject({ at: 1.5, targetPos: [0, 0.95, 0], flightDuration: 0.40 })
    .build();

  // 3) Heavy boulder -> severe ragdoll + automatic settlement & recovery -> walk to wall!
  const heavyCrateTL = createObjectTimeline()
    .attachObject({ at: 0, actorId: "ben", hand: "right" })
    .throwObject({ at: 3.3, targetPos: [-0.25, 1.0, 0], flightDuration: 0.38 })
    .build();

  const bake = await createScenePhysicsBake({
    duration: 11.5,
    fps: 30,
    floorY: 0,
    envColliders: env.specs,
    actors: [
      {
        id: "noah",
        startPos: [0, 0, 0],
        startYaw: Math.PI * 0.5,
        rig: noahRig,
        evaluatePose: (r, t, s) => applyBodyPose(r, s.speed > 0.3 ? "walk" : "idle", t, 0, false),
        physicsConfig: {
          minImpactMomentum: 1.2,
          stumbleImpactThreshold: 2.2,
          ragdollImpactThreshold: 8.5,
          ragdollMinDuration: 1.1,
          stableHoldDuration: 0.40,
          recoveryDuration: 0.85,
        },
        getIntent: (t) => {
          if (t > 7.4) return { targetXZ: [3.2, 2.5], speed: 2.5 }; // Walk straight into EastWall (z=1..4) post-recovery!
          return { faceYaw: Math.PI * 0.5 };
        },
      },
      {
        id: "ben",
        startPos: [3.2, 0, 0],
        startYaw: -Math.PI * 0.5,
        rig: benRig,
        evaluatePose: (r, t) => applyBodyPose(r, "idle", t, 1, false),
        getIntent: () => ({ faceYaw: -Math.PI * 0.5 }),
      },
    ],
    objects: [
      { id: "tinyBall", shape: "ball", halfExtents: [0.12, 0.12, 0.12], initialPos: [3.2, 1, 0], density: 0.8, actions: tinyBallTL },
      { id: "medCrate", shape: "cuboid", halfExtents: [0.18, 0.18, 0.18], initialPos: [3.2, 1, 0], density: 14.0, actions: medCrateTL },
      { id: "heavyCrate", shape: "cuboid", halfExtents: [0.25, 0.25, 0.25], initialPos: [3.2, 1, 0], density: 30.0, actions: heavyCrateTL },
    ],
  });

  return bake;
}

(async () => {
  // Check directional classifier directly
  const dirs = {
    front: classifyImpactDirection(0, [0, 0, -5]), // Actor faces +Z -> hit pushing toward -Z came from +Z front
    back: classifyImpactDirection(0, [0, 0, 5]),
    left: classifyImpactDirection(0, [-5, 0, 0]),
    right: classifyImpactDirection(0, [5, 0, 0]),
  };
  console.log("[Directional Classifier]", dirs);
  if (dirs.front !== "front" || dirs.back !== "back" || dirs.left !== "left" || dirs.right !== "right") {
    throw new Error("Impact direction classification error!");
  }

  await testGravityAndJump();

  const sim1 = await runImpactRagdollRecoverySim();
  const sim2 = await runImpactRagdollRecoverySim();

  const t1 = sim1.getActorTrack("noah");
  const t2 = sim2.getActorTrack("noah");
  const impacts = sim1.getImpactEvents("noah");
  console.log("[Impact Events]", JSON.stringify(impacts, null, 2));

  // Verify determinism across position, yaw, velocity, state, mode, recoveryAlpha, and ragdoll limb quaternions!
  let maxRootDiff = 0;
  let maxLimbQuatDiff = 0;
  let stateMismatch = 0;
  for (let i = 0; i < t1.length; i++) {
    const a = t1[i];
    const b = t2[i];
    if (a.state !== b.state || a.mode !== b.mode) stateMismatch++;
    for (let k = 0; k < 3; k++) maxRootDiff = Math.max(maxRootDiff, Math.abs(a.pos[k] - b.pos[k]));
    maxRootDiff = Math.max(maxRootDiff, Math.abs(a.yaw - b.yaw), Math.abs(a.vy - b.vy), Math.abs(a.recoveryAlpha - b.recoveryAlpha));
    if (a.ragdollPose && b.ragdollPose) {
      for (let k = 0; k < 3; k++) {
        maxRootDiff = Math.max(maxRootDiff, Math.abs(a.ragdollPose.pelvisWorldPos[k] - b.ragdollPose.pelvisWorldPos[k]));
        maxRootDiff = Math.max(maxRootDiff, Math.abs(a.ragdollPose.pelvisLinVel[k] - b.ragdollPose.pelvisLinVel[k]));
      }
      for (const slot of Object.keys(a.ragdollPose.limbLocalQuats) as Array<keyof typeof a.ragdollPose.limbLocalQuats>) {
        const qa = a.ragdollPose.limbLocalQuats[slot];
        const qb = b.ragdollPose.limbLocalQuats[slot];
        if (qa && qb) {
          for (let k = 0; k < 4; k++) maxLimbQuatDiff = Math.max(maxLimbQuatDiff, Math.abs(qa[k] - qb[k]));
        }
      }
    }
  }

  const sawStumble = t1.some((s) => s.state === "stumbling");
  const firstRagIdx = t1.findIndex((s) => s.state === "ragdoll");
  const ragFrames = t1.filter((s) => s.state === "ragdoll");
  const recFrames = t1.filter((s) => s.state === "recovering");
  const lastFrame = t1[t1.length - 1];
  const wallHitPostRecovery = t1.slice(230).some((s) => s.collisions.some((c) => c.includes("EastWall")));

  // Check zero teleportation into ragdoll & out of recovery
  const preRag = firstRagIdx > 0 ? t1[firstRagIdx - 1] : t1[0];
  const enterRag = t1[firstRagIdx];
  const ragPelvisDist = enterRag.ragdollPose
    ? Math.hypot(
        enterRag.ragdollPose.pelvisWorldPos[0] - preRag.pos[0],
        enterRag.ragdollPose.pelvisWorldPos[2] - preRag.pos[2],
      )
    : 999;

  console.log("[Ragdoll & Recovery Summary]", {
    sawStumble,
    ragdollFrames: ragFrames.length,
    recoveringFrames: recFrames.length,
    ragdollEntryHorizDeltaM: +ragPelvisDist.toFixed(4),
    limbJointCount: Object.keys(ragFrames[0]?.ragdollPose?.limbLocalQuats ?? {}).length,
    finalState: lastFrame.state,
    finalMode: lastFrame.mode,
    finalPos: lastFrame.pos.map((v) => +v.toFixed(3)),
    wallCollisionRestoredAfterRecovery: wallHitPostRecovery,
    determinismMaxRootDiff: maxRootDiff,
    determinismMaxLimbQuatDiff: maxLimbQuatDiff,
    stateMismatch,
  });

  if (impacts.some((e) => e.source === "object:tinyBall" && e.triggeredState === "ragdoll")) {
    throw new Error("Tiny ball caused exaggerated ragdoll!");
  }
  if (!sawStumble) throw new Error("Moderate crate did not trigger stumbling!");
  if (ragFrames.length < 20) throw new Error("Heavy crate did not simulate ragdoll!");
  if (ragPelvisDist > 0.25) throw new Error(`Ragdoll entry snapped (${ragPelvisDist}m)!`);
  if (recFrames.length < 15) throw new Error("Recovery blending did not run!");
  if (lastFrame.mode !== "procedural") throw new Error("Character did not return to procedural mode!");
  if (!wallHitPostRecovery) throw new Error("Character wall collisions not restored after recovery!");
  if (maxRootDiff > 1e-6 || maxLimbQuatDiff > 1e-6 || stateMismatch > 0) {
    throw new Error(`Determinism mismatch: root=${maxRootDiff} limb=${maxLimbQuatDiff} stateMismatch=${stateMismatch}`);
  }

  console.log("ALL_PHASE3_HEADLESS_TESTS_OK");
})();
