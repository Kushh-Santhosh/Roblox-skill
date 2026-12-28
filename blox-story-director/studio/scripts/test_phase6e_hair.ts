import assert from "node:assert/strict";
import * as THREE from "three";
import { applyBodyPose, bindR15Rig, type R15Rig } from "../src/characterAnim";
import {
  ALL_HAIR_STYLE_PRESETS,
  attachDynamicHairToRig,
  createHairGeometryLibrary,
  evaluateHairDynamicsAt,
  type HeadKinematicsSample,
} from "../src/animation/hair";

/** Builds a clean headless mock R15Rig with legacy block hair matching V2 Blender structure. */
function buildMockR15CharacterRig(name: string, hairHex = "#4b3122"): R15Rig {
  const root = new THREE.Group();
  root.name = name;

  const pelvis = new THREE.Group();
  pelvis.name = `${name}_Pelvis`;
  pelvis.position.set(0, 0.9, 0);
  root.add(pelvis);

  const torsoJ = new THREE.Group();
  torsoJ.name = `${name}_TorsoJ`;
  pelvis.add(torsoJ);

  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.72, 0.36),
    new THREE.MeshStandardMaterial({ color: "#3b5998" }),
  );
  torsoMesh.name = `${name}_Torso`;
  torsoMesh.position.set(0, 0.36, 0);
  torsoJ.add(torsoMesh);

  const headJ = new THREE.Group();
  headJ.name = `${name}_HeadJ`;
  headJ.position.set(0, 0.96, 0);
  torsoJ.add(headJ);

  const headMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.61, 0.68),
    new THREE.MeshStandardMaterial({ color: "#efbe9f" }),
  );
  headMesh.name = `${name}_Head`;
  headMesh.position.set(0, 0.39, 0);
  headJ.add(headMesh);

  const legacyHair = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.35, 0.72),
    new THREE.MeshStandardMaterial({ color: hairHex }),
  );
  legacyHair.name = `${name}_HairTopDome`;
  legacyHair.position.set(0, 0.6, 0);
  headJ.add(legacyHair);

  const rig = bindR15Rig(root);
  rig.headJ = headJ;
  rig.torsoJ = torsoJ;
  rig.pelvis = pelvis;
  rig.restPelvisY = pelvis.position.y;
  root.updateMatrixWorld(true);
  return rig;
}

function testAllSevenHairPresetsAndLegacyHiding() {
  const lib = createHairGeometryLibrary();
  for (const preset of ALL_HAIR_STYLE_PRESETS) {
    const rig = buildMockR15CharacterRig(`char_${preset}`, "#583a28");
    const hairRig = attachDynamicHairToRig(rig, { preset, library: lib });
    const stats = hairRig.getStats();

    assert.equal(stats.preset, preset);
    assert.ok(stats.strandCount >= 10, `Preset ${preset} should generate multi-strand silhouette (${stats.strandCount})`);
    assert.ok(stats.totalTriangles >= 250, `Preset ${preset} triangle count too low (${stats.totalTriangles})`);
    assert.equal(stats.legacyHiddenCount, 1, "Legacy block hair must be hidden cleanly");

    const legacyNode = rig.headJ!.getObjectByName(`char_${preset}_HairTopDome`);
    assert.equal(legacyNode?.visible, false);

    // Every generated hair mesh marks physicsRole="ignore"
    hairRig.root.traverse((obj) => {
      assert.equal(obj.userData.physicsRole, "ignore");
    });

    hairRig.dispose();
    // Legacy mesh visibility restores cleanly on dispose
    assert.equal(legacyNode?.visible, true);
  }
  assert.equal(lib.getStats().activeBundles, 0, "Shared bundle ref-counts must clean up to zero after disposal");
  lib.disposeAll();
}

function testSharedOwnershipDisposalIndependence() {
  const lib = createHairGeometryLibrary();
  const rigA = buildMockR15CharacterRig("milo", "#583a28");
  const rigB = buildMockR15CharacterRig("milo_twin", "#241914");

  const hairA = attachDynamicHairToRig(rigA, { preset: "messy_fringe", library: lib });
  const hairB = attachDynamicHairToRig(rigB, { preset: "messy_fringe", library: lib });

  assert.equal(lib.getStats().activeBundles, 1, "Twin rigs share 1 geometry bundle");
  assert.equal(lib.getStats().refTotal, 4, "2 bundle refs + 2 texture refs expected");

  // Disposing character A must NOT dispose shared geometries while B is alive
  hairA.dispose();
  assert.equal(lib.getStats().activeBundles, 1, "Bundle must stay alive for B after A disposes");
  const crownB = hairB.pivots.crown.children[0] as THREE.Mesh;
  assert.ok(crownB.geometry.attributes.position.count > 0);

  hairB.dispose();
  assert.equal(lib.getStats().activeBundles, 0, "Last consumer release frees bundle cleanly");
  lib.disposeAll();
}

function testHairDynamicsStatesAndDeterminism() {
  const preset = "long_layered";

  // 1. Stationary calm with no wind -> zero jitter / exact zero rotation
  const stationarySampler = (): HeadKinematicsSample => ({
    headPosition: [0, 1.35, 0],
    headQuaternion: [0, 0, 0, 1],
    locomotionSpeedMps: 0,
  });
  for (const t of [0, 0.25, 0.8, 1.5]) {
    const s = evaluateHairDynamicsAt(stationarySampler, t, { preset });
    assert.equal(s.backLowerPitch, 0);
    assert.equal(s.backUpperYaw, 0);
    assert.equal(s.fringePitch, 0);
    assert.equal(s.verticalBounceY, 0);
  }

  // 2. Head turn -> clear trailing yaw follow-through & settle back toward zero after turn stops
  const turnQuat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const headTurnSampler = (t: number): HeadKinematicsSample => {
    const yaw = t < 0.4 ? (t / 0.4) * 0.9 : 0.9;
    euler.set(0, yaw, 0, "YXZ");
    turnQuat.setFromEuler(euler);
    return {
      headPosition: [0, 1.35, 0],
      headQuaternion: [turnQuat.x, turnQuat.y, turnQuat.z, turnQuat.w],
      locomotionSpeedMps: 0,
    };
  };
  const duringTurn = evaluateHairDynamicsAt(headTurnSampler, 0.35, { preset });
  const settledTurn = evaluateHairDynamicsAt(headTurnSampler, 1.5, { preset });
  assert.ok(duringTurn.backLowerYaw < -0.1, `Turning +Y should trail hair opposite (${duringTurn.backLowerYaw})`);
  assert.ok(Math.abs(settledTurn.backLowerYaw) < 0.02, `Hair should settle cleanly after turn finishes (${settledTurn.backLowerYaw})`);

  // 3. Running forward + sudden stop -> drag back during sprint, deceleration settle after stopping
  const sprintStopSampler = (t: number): HeadKinematicsSample => {
    const z = t < 1.0 ? t * 3.4 : 3.4;
    const speed = t < 1.0 ? 3.4 : 0;
    return {
      headPosition: [0, 1.35 + (t < 1.0 ? Math.sin(t * 14) * 0.03 : 0), z],
      headQuaternion: [0, 0, 0, 1],
      locomotionSpeedMps: speed,
    };
  };
  const duringRun = evaluateHairDynamicsAt(sprintStopSampler, 0.85, { preset });
  const justStopped = evaluateHairDynamicsAt(sprintStopSampler, 1.12, { preset });
  const afterSettle = evaluateHairDynamicsAt(sprintStopSampler, 2.2, { preset });
  assert.ok(duringRun.backLowerPitch > 0.25, `Running must sweep back hair backward (+rotX), got ${duringRun.backLowerPitch}`);
  assert.ok(afterSettle.backLowerPitch < justStopped.backLowerPitch * 0.2, "Hair must decay & settle after stopping without endless oscillation");

  // 4. Wind deflection even when stationary
  const withWind = evaluateHairDynamicsAt(stationarySampler, 0.7, {
    preset,
    wind: { directionX: 0.8, directionZ: -0.6, speedMps: 3.5, gustAmplitude: 0.25 },
  });
  assert.ok(withWind.windMagnitude > 1.5 && (Math.abs(withWind.backLowerPitch) > 0.05 || Math.abs(withWind.backLowerRoll) > 0.05));

  // 5. Order-independent forward vs reverse vs arbitrary timestamp determinism
  const ts = [0.1, 0.35, 0.85, 1.12, 1.8];
  const fwd = ts.map((t) => evaluateHairDynamicsAt(sprintStopSampler, t, { preset }));
  const rev = [...ts].reverse().map((t) => evaluateHairDynamicsAt(sprintStopSampler, t, { preset })).reverse();
  assert.deepEqual(fwd, rev, "Hair evaluation must be 100% order-independent and stateless");
}

function testMultiCharacterIndependence() {
  const lib = createHairGeometryLibrary();
  const rigA = buildMockR15CharacterRig("amy", "#4b3122");
  const rigB = buildMockR15CharacterRig("milo", "#583a28");
  const hairA = attachDynamicHairToRig(rigA, { preset: "long_layered", library: lib });
  const hairB = attachDynamicHairToRig(rigB, { preset: "messy_fringe", library: lib });

  const sampleA = (t: number): HeadKinematicsSample => {
    applyBodyPose(rigA, "idle", t);
    rigA.root.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    rigA.headJ!.getWorldPosition(p);
    rigA.headJ!.getWorldQuaternion(q);
    return { headPosition: [p.x, p.y, p.z], headQuaternion: [q.x, q.y, q.z, q.w], locomotionSpeedMps: 0 };
  };
  const sampleB = (t: number): HeadKinematicsSample => {
    rigB.root.position.set(1.5, 0, t * 3.0);
    applyBodyPose(rigB, "run", t);
    rigB.root.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    rigB.headJ!.getWorldPosition(p);
    rigB.headJ!.getWorldQuaternion(q);
    return { headPosition: [p.x, p.y, p.z], headQuaternion: [q.x, q.y, q.z, q.w], locomotionSpeedMps: 3.0 };
  };

  const outA = hairA.evaluateAndApply(sampleA, 0.9);
  const outB = hairB.evaluateAndApply(sampleB, 0.9);
  assert.ok(Math.abs(outA.backLowerPitch) < 0.01, `Idle breathing character A hair stays calm (${outA.backLowerPitch})`);
  assert.ok(outB.backLowerPitch > 0.15, "Running character B hair responds independently");

  hairA.dispose();
  hairB.dispose();
  lib.disposeAll();
}

function main() {
  testAllSevenHairPresetsAndLegacyHiding();
  testSharedOwnershipDisposalIndependence();
  testHairDynamicsStatesAndDeterminism();
  testMultiCharacterIndependence();
  console.log(JSON.stringify({ status: "PASS", phase: "6E_HAIR", checks: 4 }));
}

main();
