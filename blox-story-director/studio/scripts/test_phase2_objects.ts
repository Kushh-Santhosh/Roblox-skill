import * as THREE from "three";
import { bindR15Rig, applyBodyPose } from "../src/characterAnim";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";
import { createObjectTimeline, computeBallisticThrowVelocity } from "../src/objectPhysics";

function buildMockR15Rig(prefix: string) {
  const root = new THREE.Group();
  root.name = `${prefix}_Root`;
  const pelvis = new THREE.Group();
  pelvis.name = `${prefix}_Pelvis`;
  pelvis.position.set(0, 0.78, 0);
  const torsoJ = new THREE.Group();
  torsoJ.name = `${prefix}_TorsoJ`;
  const shL = new THREE.Group();
  shL.name = `${prefix}_Shoulder_L`;
  shL.position.set(0.55, 0.60, 0);
  const elL = new THREE.Group();
  elL.name = `${prefix}_Elbow_L`;
  elL.position.set(0, -0.35, 0);
  const handL = new THREE.Group();
  handL.name = `${prefix}_Hand_L`;
  handL.position.set(0, -0.32, 0);
  elL.add(handL);
  shL.add(elL);

  const shR = new THREE.Group();
  shR.name = `${prefix}_Shoulder_R`;
  shR.position.set(-0.55, 0.60, 0);
  const elR = new THREE.Group();
  elR.name = `${prefix}_Elbow_R`;
  elR.position.set(0, -0.35, 0);
  const handR = new THREE.Group();
  handR.name = `${prefix}_Hand_R`;
  handR.position.set(0, -0.32, 0);
  elR.add(handR);
  shR.add(elR);

  torsoJ.add(shL, shR);
  pelvis.add(torsoJ);
  root.add(pelvis);
  return bindR15Rig(root);
}

async function runSim() {
  const env = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 12));
  floor.name = "MainFloor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 0.3));
  wall.name = "BackWall";
  wall.userData.physicsRole = "wall";
  wall.position.set(0, 1.5, -2.5);
  env.add(floor, wall);
  const sum = buildStaticEnvironmentColliders(env);

  const noahRig = buildMockR15Rig("Noah");
  const benRig = buildMockR15Rig("Ben");

  const parcelTL = createObjectTimeline()
    .attachObject({ at: 0, actorId: "noah", hand: "left" })
    .dropObject({ at: 1.5 })
    .build();

  const bookTL = createObjectTimeline()
    .attachObject({ at: 0.5, actorId: "noah", hand: "right", maxReachDistance: 1.5 })
    .throwObject({ at: 2.5, targetPos: [2.4, 1.1, 0.0], flightDuration: 0.6 })
    .catchObject({ at: 3.1, actorId: "ben", hand: "left", maxCatchDistance: 0.95 })
    .build();

  // Out-of-reach object for catch validation test
  const farBallTL = createObjectTimeline()
    .catchObject({ at: 1.0, actorId: "ben", hand: "right", maxCatchDistance: 1.0 })
    .build();

  // Object-to-object direct collision test (`ballA` collides straight into resting `boxB`)
  const hitBallTL = createObjectTimeline()
    .attachObject({ at: 0, actorId: "noah", hand: "right" })
    .throwObject({ at: 0.5, targetPos: [1.0, 0.16, 1.8], flightDuration: 0.4 })
    .build();

  const bake = await createScenePhysicsBake({
    duration: 5.0,
    fps: 30,
    envColliders: sum.specs,
    actors: [
      {
        id: "noah",
        startPos: [-2.0, 0, 0],
        startYaw: Math.PI * 0.5,
        rig: noahRig,
        evaluatePose: (rig, t, s) => applyBodyPose(rig, s.speed > 0.3 ? "walk" : "idle", t, 1, false),
        getIntent: (t) => (t < 2.2 ? { targetXZ: [2.0, 0.0], speed: 2.0 } : { faceYaw: Math.PI * 0.5 }),
      },
      {
        id: "ben",
        startPos: [2.4, 0, 0],
        startYaw: -Math.PI * 0.5,
        rig: benRig,
        evaluatePose: (rig, t) => applyBodyPose(rig, "idle", t, 2, false),
        getIntent: () => ({ faceYaw: -Math.PI * 0.5 }),
      },
    ],
    objects: [
      { id: "parcel", shape: "cuboid", halfExtents: [0.15, 0.15, 0.15], initialPos: [-2, 1, 0], actions: parcelTL },
      { id: "book", shape: "cuboid", halfExtents: [0.14, 0.03, 0.19], initialPos: [-1.1, 0.5, 0], actions: bookTL },
      { id: "farBall", shape: "ball", halfExtents: [0.14, 0.14, 0.14], initialPos: [-3.5, 0.14, -1.5], actions: farBallTL },
      { id: "hitBall", shape: "ball", halfExtents: [0.15, 0.15, 0.15], initialPos: [-2, 1, 0], actions: hitBallTL },
      { id: "targetBox", shape: "cuboid", halfExtents: [0.18, 0.18, 0.18], initialPos: [1.0, 0.18, 1.8], density: 0.8 },
    ],
  });
  return bake;
}

(async () => {
  const b1 = await runSim();
  const b2 = await runSim();

  let maxDiff = 0;
  for (const id of ["parcel", "book", "farBall", "hitBall", "targetBox"]) {
    const t1 = b1.getObjectTrack(id);
    const t2 = b2.getObjectTrack(id);
    for (let i = 0; i < t1.length; i++) {
      for (let k = 0; k < 3; k++) maxDiff = Math.max(maxDiff, Math.abs(t1[i].pos[k] - t2[i].pos[k]));
      for (let k = 0; k < 4; k++) maxDiff = Math.max(maxDiff, Math.abs(t1[i].quat[k] - t2[i].quat[k]));
    }
  }

  const events = b1.getObjectEvents();
  const boxStart = b1.getObjectTrack("targetBox")[0].pos;
  const boxEnd = b1.getObjectTrack("targetBox")[b1.getObjectTrack("targetBox").length - 1].pos;
  const boxMoved = Math.hypot(boxEnd[0] - boxStart[0], boxEnd[2] - boxStart[2]);
  const parcelDrop = events.find((e) => e.objectId === "parcel" && e.action === "drop");
  const bookCatch = events.find((e) => e.objectId === "book" && e.action === "catch");
  const farCatch = events.find((e) => e.objectId === "farBall" && e.action === "catch");

  console.log("Determinism maxDiff:", maxDiff);
  console.log("Events:", JSON.stringify(events, null, 2));
  console.log("targetBox pushed dist by hitBall (m):", +boxMoved.toFixed(4));
  console.log("ballistic sanity:", computeBallisticThrowVelocity([0, 1, 0], [3, 1, 0], 1).map((v) => +v.toFixed(3)));

  if (maxDiff !== 0) throw new Error("Non-deterministic object bake!");
  if (!parcelDrop?.releaseVel || parcelDrop.releaseVel[0] < 1.0) throw new Error("Walking momentum not transferred on drop!");
  if (!bookCatch?.succeeded) throw new Error("Valid catch failed!");
  if (farCatch?.succeeded !== false) throw new Error("Out-of-reach catch should have been rejected!");
  if (boxMoved < 0.15) throw new Error("Object-to-object impact did not move targetBox!");
  console.log("ALL_PHASE2_HEADLESS_TESTS_OK");
})();
