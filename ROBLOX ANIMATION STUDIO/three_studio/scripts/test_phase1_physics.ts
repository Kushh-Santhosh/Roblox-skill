import * as THREE from "three";
import { buildStaticEnvironmentColliders } from "../src/envColliders";
import { createScenePhysicsBake } from "../src/physicsRig";

function buildMockEnv() {
  const root = new THREE.Group();
  root.name = "MockRoom";

  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 12));
  floor.name = "MainWoodFloor";
  floor.userData.physicsRole = "floor";
  floor.position.set(0, -0.1, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 1.85));
  wall.name = "DividerWall";
  wall.userData.physicsRole = "wall";
  wall.position.set(1.15, 1.1, 0.55);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.4));
  deck.name = "UpperLandingPlatform";
  deck.userData.physicsRole = "floor";
  deck.position.set(0.38, 0.36, -2.9);

  const stairs = new THREE.Group();
  stairs.name = "DemoStairs";
  stairs.userData.physicsRole = "stairs";
  for (let i = 0; i < 4; i++) {
    const h = (i + 1) * 0.18;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 1.4));
    step.name = `StairStep_${i + 1}`;
    step.position.set(-2.4 + 0.21 + i * 0.42, h * 0.5, -2.9);
    stairs.add(step);
  }

  // Rotated furniture compound group (must produce 1 oriented collider, NOT 2 nested colliders!)
  const sofa = new THREE.Group();
  sofa.name = "LivingSofa";
  sofa.userData.physicsRole = "furniture";
  sofa.position.set(-2.35, 0.0, 0.70);
  sofa.rotation.y = 0.35;
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.85));
  sofaBase.position.y = 0.225;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.82, 0.22));
  sofaBack.position.set(0, 0.41, -0.32);
  sofa.add(sofaBase, sofaBack);

  const sedan = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 1.8));
  sedan.name = "ParkedSedan";
  sedan.userData.physicsRole = "vehicle";
  sedan.position.set(3.25, 0.7, -1.75);
  sedan.rotation.y = 0.22;

  // Should be ignored (lights, visual clutter, foliage)
  const light = new THREE.PointLight("#ffffff", 1);
  const tree = new THREE.Mesh(new THREE.ConeGeometry(1, 3, 6));
  tree.name = "GardenTreeA";
  const decor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2));
  decor.name = "TeaSetDecor";

  root.add(floor, wall, deck, stairs, sofa, sedan, light, tree, decor);
  return root;
}

async function runOnce() {
  const env = buildMockEnv();
  const summary = buildStaticEnvironmentColliders(env);
  const bake = await createScenePhysicsBake({
    duration: 10.0,
    fps: 30,
    floorY: 0.0,
    envColliders: summary.specs,
    actors: [
      {
        id: "noah",
        startPos: [-3.35, 0.0, 1.95],
        startYaw: Math.PI * 0.5,
        radius: 0.36,
        height: 1.58,
        stepHeight: 0.34,
        stepMinWidth: 0.12,
        snapToGround: 0.28,
        getIntent: (t) => {
          if (t < 1.30) return { targetXZ: [-0.95, 1.35], speed: 2.35 };
          if (t < 2.25) return { targetXZ: [-1.10, -0.75], speed: 2.45 };
          if (t < 3.10) return { targetXZ: [-2.85, -2.90], speed: 2.45 };
          if (t < 5.55) return { targetXZ: [0.95, -2.90], speed: 2.20 };
          if (t < 6.45) return { targetXZ: [1.95, -1.85], speed: 2.20, jumpVel: t >= 5.65 && t < 5.85 ? 3.8 : 0 };
          if (t < 7.65) return { targetXZ: [1.75, 2.05], speed: 2.35 };
          return { targetXZ: [-0.35, 2.15], speed: 2.15 };
        },
      },
      {
        id: "ben",
        startPos: [-0.35, 0.0, 2.15],
        startYaw: Math.PI * 0.5,
        radius: 0.36,
        height: 1.58,
        getIntent: () => ({ faceYaw: Math.PI * 0.5 }),
      },
    ],
  });
  return { summary, noahTrack: bake.getActorTrack("noah"), benTrack: bake.getActorTrack("ben") };
}

async function main() {
  const r1 = await runOnce();
  const r2 = await runOnce();

  console.log("Collider counts:", r1.summary.countsByRole, "ignored:", r1.summary.ignoredCount, "dedup:", r1.summary.deduplicatedCount);
  const furnSpec = r1.summary.specs.find((s) => s.sourceName === "LivingSofa");
  console.log("Sofa rotated OBB halfExtents:", furnSpec?.halfExtents?.map((v) => +v.toFixed(3)), "quat:", furnSpec?.rotation.map((v) => +v.toFixed(3)));

  // Assert determinism bit-for-bit
  let maxDiff = 0;
  for (let i = 0; i < r1.noahTrack.length; i++) {
    const a = r1.noahTrack[i];
    const b = r2.noahTrack[i];
    for (let k = 0; k < 3; k++) maxDiff = Math.max(maxDiff, Math.abs(a.pos[k] - b.pos[k]));
    maxDiff = Math.max(maxDiff, Math.abs(a.yaw - b.yaw));
  }
  console.log("Determinism max diff (Run1 vs Run2):", maxDiff);

  const maxY = Math.max(...r1.noahTrack.map((s) => s.pos[1]));
  const minY = Math.min(...r1.noahTrack.map((s) => s.pos[1]));
  const endY = r1.noahTrack[r1.noahTrack.length - 1].pos[1];
  const furnContacts = r1.noahTrack.filter((s) => s.collisions.some((c) => c.startsWith("furniture:") || c.startsWith("wall:"))).length;
  const actorContacts = r1.noahTrack.filter((s) => s.collisions.includes("actor:ben")).length;
  const minActorDist = Math.min(
    ...r1.noahTrack.map((a, i) => {
      const b = r1.benTrack[i];
      return Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
    }),
  );

  console.log(
    JSON.stringify(
      {
        frames: r1.noahTrack.length,
        minY: +minY.toFixed(4),
        maxY: +maxY.toFixed(4),
        endY: +endY.toFixed(4),
        furnOrWallContactFrames: furnContacts,
        actorBenContactFrames: actorContacts,
        minActorSeparationM: +minActorDist.toFixed(4),
        t5_0_pos: r1.noahTrack[150]?.pos.map((v) => +v.toFixed(3)),
        t9_5_pos: r1.noahTrack[285]?.pos.map((v) => +v.toFixed(3)),
      },
      null,
      2,
    ),
  );
  if (maxDiff !== 0) process.exit(1);
  if (minY < -0.02 || maxY < 0.70 || minActorDist < 0.52) process.exit(2);
}

main();
