import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import * as THREE from "three";
import { AssetRegistry, loadManifest, seedV2AssetLibrary, verifyManifestDiskIntegrity } from "../src/assets";
import { compileStoryPlan } from "../src/story";
import { bindR15Rig } from "../src/characterAnim";
import { applyStoryActorFrameToRig, StoryTimelineRunner } from "../src/storyReelOrchestrator";
import { raycastStaticColliders } from "../src/animation/camera/cameraCollision";
import {
  buildScenarioBundle,
  buildSceneRuntime,
  planSceneAssembly,
  validateSceneAssembly,
  evaluatePlannedCameraSightlines,
  type AssemblyThreeAssetLoader,
  type PlacedAssetSpec,
} from "../src/sceneAssembly";

function makeRigStub(id: string, opts: { minYOffset?: number; withSeparatePelvis?: boolean } = {}) {
  const root = new THREE.Group();
  root.name = `StubRig_${id}`;
  const yOff = opts.minYOffset ?? 0;

  const hipL = new THREE.Group();
  hipL.name = `${id}_Hip_L`;
  hipL.position.set(0.22, -0.1, 0);
  const kneeL = new THREE.Group();
  kneeL.name = `${id}_Knee_L`;
  kneeL.position.set(0, -0.4, 0);
  const hipR = new THREE.Group();
  hipR.name = `${id}_Hip_R`;
  hipR.position.set(-0.22, -0.1, 0);
  const kneeR = new THREE.Group();
  kneeR.name = `${id}_Knee_R`;
  kneeR.position.set(0, -0.4, 0);
  hipL.add(kneeL);
  hipR.add(kneeR);

  if (opts.withSeparatePelvis !== false) {
    const pelvis = new THREE.Group();
    pelvis.name = `${id}_Pelvis`;
    pelvis.position.set(0, 0.9, 0);
    const bodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.8, 0.4),
      new THREE.MeshStandardMaterial({ color: "#888" }),
    );
    // Mesh local bottom sits at (0.9 + bodyY - 0.9) = bodyY
    bodyMesh.position.set(0, yOff, 0);
    const torso = new THREE.Group();
    torso.name = `${id}_TorsoJ`;
    const head = new THREE.Group();
    head.name = `${id}_HeadJ`;
    const shoulderL = new THREE.Group();
    shoulderL.name = `${id}_Shoulder_L`;
    const shoulderR = new THREE.Group();
    shoulderR.name = `${id}_Shoulder_R`;
    torso.add(head, shoulderL, shoulderR);
    pelvis.add(bodyMesh, torso, hipL, hipR);
    root.add(pelvis);
  } else {
    const bodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.8, 0.4),
      new THREE.MeshStandardMaterial({ color: "#888" }),
    );
    bodyMesh.position.set(0, 0.9 + yOff, 0);
    root.add(bodyMesh, hipL, hipR);
  }
  return bindR15Rig(root);
}

function makeHeadlessLoader(opts: {
  sharedGeo?: THREE.BufferGeometry;
  sharedMat?: THREE.MeshStandardMaterial;
  sharedTex?: THREE.Texture;
  rigOffsets?: Record<string, { minYOffset?: number; withSeparatePelvis?: boolean }>;
} = {}): AssemblyThreeAssetLoader {
  const geo = opts.sharedGeo ?? new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const mat = opts.sharedMat ?? new THREE.MeshStandardMaterial({ color: "#888" });
  return {
    async loadGlb(filePath: string) {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = path.basename(filePath, ".glb");
      g.add(mesh);
      return g;
    },
    async loadCharacterRig(c) {
      const cfg = opts.rigOffsets?.[c.id] ?? {};
      return { rig: makeRigStub(c.id, cfg), face: null };
    },
    ...(opts.sharedTex
      ? {
          async loadPbrTextures() {
            return { map: opts.sharedTex! };
          },
        }
      : {}),
  };
}

async function main() {
  const rootDir = process.cwd();
  const registry = new AssetRegistry(path.resolve(rootDir, "public/assets_6c/registry.json"));
  seedV2AssetLibrary(registry, path.resolve(rootDir, "public"));

  const diskManifestPath = path.resolve(rootDir, "public/assets_6c/manifests/abandoned_school_midnight_scene_01.manifest.json");
  assert.ok(fs.existsSync(diskManifestPath), "Expected Phase 6C disk manifest for abandoned school scenario.");
  const classroomManifest = loadManifest(diskManifestPath);
  const diskCheck = verifyManifestDiskIntegrity(classroomManifest, rootDir);
  assert.equal(diskCheck.ok, true, `Expected valid disk manifest: ${JSON.stringify(diskCheck.mismatches)}`);

  // 1. Abandoned classroom manifest-driven assembly + disk verification + wall colliders + determinism
  const classroomBundle = await buildScenarioBundle("abandoned_classroom", {
    aspect: "portrait_9_16",
    overrideManifest: classroomManifest,
  });
  const asm1 = planSceneAssembly({
    storyPlan: classroomBundle.storyPlan,
    sceneId: classroomBundle.sceneId,
    brief: classroomBundle.brief,
    manifest: classroomBundle.manifest,
    registry,
    config: {
      verifyManifestOnDisk: true,
      manifestRootDir: rootDir,
      diskIntegrityVerifier: (m, r) => verifyManifestDiskIntegrity(m, r),
    },
  });
  const asm2 = planSceneAssembly({
    storyPlan: classroomBundle.storyPlan,
    sceneId: classroomBundle.sceneId,
    brief: classroomBundle.brief,
    manifest: classroomBundle.manifest,
    registry,
    config: {
      verifyManifestOnDisk: true,
      manifestRootDir: rootDir,
      diskIntegrityVerifier: (m, r) => verifyManifestDiskIntegrity(m, r),
    },
  });

  assert.equal(asm1.validation.valid, true, `Classroom validation failed: ${JSON.stringify(asm1.validation.issues)}`);
  assert.equal(asm1.environmentKind, "abandoned_classroom");
  assert.equal(asm1.assemblyId, asm2.assemblyId);
  assert.equal(asm1.assemblyHash, asm2.assemblyHash);
  assert.equal(JSON.stringify(asm1), JSON.stringify(asm2), "Scene assembly must be bit-for-bit deterministic.");

  // Seed determinism check
  const asmDifferentSeed = planSceneAssembly({
    storyPlan: classroomBundle.storyPlan,
    sceneId: classroomBundle.sceneId,
    brief: classroomBundle.brief,
    manifest: classroomBundle.manifest,
    registry,
    config: { seed: 99991 },
  });
  assert.notEqual(asm1.assemblyHash, asmDifferentSeed.assemblyHash, "Different seed should affect seeded layout variation cleanly.");

  // Audit Fix 1 check: classroom MUST have real perimeter wall + ceiling colliders (not skipped by enclosed_shell!)
  const wallColliders = asm1.colliders.filter((c) => c.role === "wall");
  assert.ok(wallColliders.some((c) => c.id.includes("RearWall")), "Missing RearWall collider in classroom.");
  assert.ok(wallColliders.some((c) => c.id.includes("FrontWall")), "Missing FrontWall collider in classroom.");
  assert.ok(wallColliders.some((c) => c.id.includes("LeftWall")), "Missing LeftWall collider in classroom.");
  assert.ok(wallColliders.some((c) => c.id.includes("RightWall")), "Missing RightWall collider in classroom.");
  assert.ok(wallColliders.some((c) => c.id.includes("Ceiling")), "Missing Ceiling collider in classroom.");

  const heroDesk = asm1.furniture.find((f) => f.id === "furn_desk_hero")!;
  const heroNotebook = asm1.props.find((p) => p.id === "prop_hero_notebook")!;
  const ceilingLight = asm1.props.find((p) => p.id === "light_ceiling_fixture_01")!;
  const chalkboard = asm1.architecture.find((a) => a.id === "arch_chalkboard_wall")!;
  assert.equal(chalkboard.anchor, "wall_mount");
  assert.ok(Math.abs(heroNotebook.worldBounds.min[1] - heroDesk.worldBounds.max[1]) <= 0.01);
  assert.ok(Math.abs(ceilingLight.worldBounds.max[1] - (asm1.zones[0].ceilingY ?? 3.25)) <= 0.01);

  // 2. Multi-room connected hallway: doorway passage is unobstructed while adjacent solid wall segments block passage
  const hallwayAsm = planSceneAssembly({
    storyPlan: classroomBundle.storyPlan,
    sceneId: classroomBundle.sceneId,
    brief: classroomBundle.brief,
    manifest: classroomBundle.manifest,
    registry,
    config: { connectedHallway: true },
  });
  assert.equal(hallwayAsm.environmentKind, "hallway_connected");
  assert.equal(hallwayAsm.zones.length, 2);
  assert.equal(hallwayAsm.validation.valid, true, `Hallway validation failed: ${JSON.stringify(hallwayAsm.validation.issues)}`);

  const door = hallwayAsm.zones[0].doorwayOpenings[0];
  assert.ok(door, "Expected doorway opening between classroom and hallway.");
  // Ray straight through center of doorway (z = 0.15, y = 1.1) from hallway (-5.2) to classroom (-2.0) MUST NOT hit any wall!
  const doorRayHit = raycastStaticColliders(
    [-5.2, 1.1, door.center[2]],
    [1, 0, 0],
    3.2,
    hallwayAsm.colliders,
    { inflate: 0.05, filter: { includeRoles: ["wall"] } },
  );
  assert.equal(doorRayHit.hit, false, `Doorway passage blocked by collider: ${doorRayHit.colliderId}`);

  // Ray across closed wall portion away from doorway (z = 1.8, y = 1.1) MUST hit wall!
  const wallRayHit = raycastStaticColliders(
    [-5.2, 1.1, 1.8],
    [1, 0, 0],
    3.2,
    hallwayAsm.colliders,
    { inflate: 0.05, filter: { includeRoles: ["wall"] } },
  );
  assert.equal(wallRayHit.hit, true, "Solid wall adjacent to doorway must block raycast.");

  // Hallway runtime 3D enclosure check
  const hallRuntime = await buildSceneRuntime(hallwayAsm, makeHeadlessLoader());
  const hallShell = hallRuntime.objectsById.get("arch_hallway_shell");
  assert.ok(hallShell, "Expected Hallway 3D shell.");
  const hallParts: string[] = [];
  hallShell.traverse((o) => hallParts.push(o.name));
  for (const reqPart of ["HallwayNorthWall", "HallwaySouthWall", "HallwayWestWall", "HallwayCeilingDeck", "HallwayEastWallBack", "HallwayEastWallFront"]) {
    assert.ok(hallParts.includes(reqPart), `Missing hallway enclosure wall part: ${reqPart}`);
  }
  hallRuntime.dispose();

  // 3. Audit Fix 2: Rotated OBB collider dimensions match localBounds * scale with rotation applied once
  const clubhouseBundle = await buildScenarioBundle("clubhouse_multi", { aspect: "landscape_16_9" });
  const clubAsm = planSceneAssembly({
    storyPlan: clubhouseBundle.storyPlan,
    sceneId: clubhouseBundle.sceneId,
    brief: clubhouseBundle.brief,
    manifest: clubhouseBundle.manifest,
    registry,
  });
  assert.equal(clubAsm.validation.valid, true, `Clubhouse validation failed: ${JSON.stringify(clubAsm.validation.issues)}`);
  const bench = clubAsm.furniture.find((f) => f.id === "furn_clubhouse_bench")!;
  const benchCol = clubAsm.colliders.find((c) => c.id === "furn_clubhouse_bench_col")!;
  const expectedHeX = Number((bench.localBounds.size[0] * bench.scale[0] * 0.5).toFixed(4));
  const expectedHeY = Number((bench.localBounds.size[1] * bench.scale[1] * 0.5).toFixed(4));
  const expectedHeZ = Number((bench.localBounds.size[2] * bench.scale[2] * 0.5).toFixed(4));
  assert.ok(Math.abs(benchCol.halfExtents[0] - expectedHeX) < 1e-3, `Expected local-scaled heX ${expectedHeX}, got ${benchCol.halfExtents[0]}`);
  assert.ok(Math.abs(benchCol.halfExtents[1] - expectedHeY) < 1e-3);
  assert.ok(Math.abs(benchCol.halfExtents[2] - expectedHeZ) < 1e-3, `Expected local-scaled heZ ${expectedHeZ}, got ${benchCol.halfExtents[2]}`);

  // 4. Outdoor courtyard test
  const courtyardBundle = await buildScenarioBundle("outdoor_courtyard", { aspect: "portrait_9_16" });
  const yardAsm = planSceneAssembly({
    storyPlan: courtyardBundle.storyPlan,
    sceneId: courtyardBundle.sceneId,
    brief: courtyardBundle.brief,
    manifest: courtyardBundle.manifest,
    registry,
  });
  assert.equal(yardAsm.environmentKind, "courtyard_outdoor");
  assert.equal(yardAsm.lighting.skyPreset, "sunset_clouds");
  assert.equal(yardAsm.validation.valid, true);

  // 5. Audit Fix 3 & Fix 4 & Fix 5: Real StoryTimelineRunner foot grounding, composition propagation, and indoor camera bounds (no QA clamp!)
  const targetClassroomScene = classroomBundle.storyPlan.scenes[0];
  const clsRuntime = await buildSceneRuntime(
    asm1,
    makeHeadlessLoader({
      rigOffsets: {
        // Negative local minY (-0.12m) simulates milo_blender/amy_blender offset
        milo: { minYOffset: -0.12, withSeparatePelvis: true },
      },
    }),
  );
  const clsImportant = clsRuntime.runtimeBindings.scenes[asm1.sceneId].importantObjects ?? [];
  assert.ok(clsImportant.some((o) => o.id === "prop_hero_notebook"), "StoryRuntimeBindings must forward prop_hero_notebook to importantObjects.");

  const clsCompiled = compileStoryPlan({ ...classroomBundle.storyPlan, scenes: [targetClassroomScene] }, clsRuntime.runtimeBindings);
  assert.ok(clsCompiled.bundle, `Classroom compilation failed: ${JSON.stringify(clsCompiled.diagnostics)}`);
  const clsSpec = clsCompiled.bundle.segments[0].spec;
  assert.ok(clsSpec.composition?.importantObjects?.some((o) => o.id === "prop_hero_notebook"), "Compiled StoryReelSpec must receive importantObjects.");

  const clsRunner = await StoryTimelineRunner.prepare(clsSpec);
  const clsZone = asm1.zones[0];
  for (const t of [0, 0.5, 1.5, 2.5, 4.0, 5.5, clsSpec.duration]) {
    const f = clsRunner.evaluateAt(t);
    const camPos = f.camera.position;
    // Camera must stay cleanly inside classroom walls and below ceiling WITHOUT any external React clamp!
    assert.ok(
      camPos[0] > clsZone.boundsMin[0] && camPos[0] < clsZone.boundsMax[0] && camPos[2] > clsZone.boundsMin[2] && camPos[2] < clsZone.boundsMax[2],
      `Camera exited classroom indoor walls at t=${t}: ${JSON.stringify(camPos)}`,
    );
    assert.ok(camPos[1] <= (clsZone.ceilingY ?? 3.25), `Camera pierced ceiling at t=${t}: y=${camPos[1]}`);
    applyStoryActorFrameToRig(clsRuntime.charactersById.get("milo")!.rig, f.actors.milo, f.time);
    clsRuntime.charactersById.get("milo")!.rig.root.updateMatrixWorld(true);
    const miloRig = clsRuntime.charactersById.get("milo")!.rig;
    const miloWorldBox = new THREE.Box3().setFromObject(miloRig.root);
    assert.ok(
      Math.abs(miloRig.root.position.y - clsZone.floorY) <= 0.005,
      `Milo root.position.y drifted from floorY=${clsZone.floorY} at t=${t}: rootY=${miloRig.root.position.y}`,
    );
    if (t === 0) {
      assert.ok(
        Math.abs(miloWorldBox.min.y - clsZone.floorY) <= 0.01,
        `Milo frame-0 mesh bottom not grounded to floorY=${clsZone.floorY}: minY=${miloWorldBox.min.y}`,
      );
    } else {
      assert.ok(
        Math.abs(miloWorldBox.min.y - clsZone.floorY) <= 0.05,
        `Milo animated mesh bottom deviated excessively from floorY=${clsZone.floorY} at t=${t}: minY=${miloWorldBox.min.y}`,
      );
    }
  }
  clsRunner.dispose();
  clsRuntime.dispose();

  // Also test positive local minY (+0.18m) and stub rig with pelvis===root & mixed character heights
  const clubRuntimeForFeet = await buildSceneRuntime(
    clubAsm,
    makeHeadlessLoader({
      rigOffsets: {
        amy: { minYOffset: 0.18, withSeparatePelvis: true },
        ben: { minYOffset: -0.09, withSeparatePelvis: false },
        milo: { minYOffset: 0.0, withSeparatePelvis: true },
      },
    }),
  );
  for (const cid of ["amy", "ben", "milo"]) {
    const rig = clubRuntimeForFeet.charactersById.get(cid)!.rig;
    assert.notEqual(rig.pelvis, rig.root, `Custom rig "${cid}" must isolate pelvis child from root.`);
    rig.root.updateMatrixWorld(true);
    const spawnBox = new THREE.Box3().setFromObject(rig.root);
    assert.ok(Math.abs(spawnBox.min.y - clubAsm.zones[0].floorY) <= 0.002, `Spawn foot offset incorrect for ${cid}: ${spawnBox.min.y}`);
  }
  const clubTargetScene = clubhouseBundle.storyPlan.scenes.find((s) => s.id === clubhouseBundle.sceneId)!;
  const clubCompiled = compileStoryPlan({ ...clubhouseBundle.storyPlan, scenes: [clubTargetScene] }, clubRuntimeForFeet.runtimeBindings);
  assert.ok(clubCompiled.bundle);
  const clubRunner = await StoryTimelineRunner.prepare(clubCompiled.bundle.segments[0].spec);
  for (const t of [0, clubCompiled.bundle.segments[0].spec.duration * 0.5]) {
    const f = clubRunner.evaluateAt(t);
    for (const cid of ["amy", "ben", "milo"]) {
      const rig = clubRuntimeForFeet.charactersById.get(cid)!.rig;
      applyStoryActorFrameToRig(rig, f.actors[cid], f.time);
      rig.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(rig.root);
      assert.ok(Math.abs(rig.root.position.y - clubAsm.zones[0].floorY) <= 0.005, `Actor "${cid}" rootY drifted at t=${t}`);
      assert.ok(
        Math.abs(b.min.y - clubAsm.zones[0].floorY) <= 0.16,
        `Actor "${cid}" drifted beyond pose tolerance at t=${t}: minY=${b.min.y}`,
      );
    }
    const checkIds = f.directing.compositionResult?.occlusion.checks.map((c) => c.subjectId) ?? [];
    assert.ok(checkIds.includes("prop_clubhouse_journal"), "Phase 5E occlusion check must track assembled story props.");
  }
  clubRunner.dispose();
  clubRuntimeForFeet.dispose();

  // 6. Audit Fix 6: Ownership-safe disposal across two scene runtimes sharing cached GPU assets
  let sharedGeoDisposed = 0;
  let sharedMatDisposed = 0;
  let sharedTexDisposed = 0;
  const sharedGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const origGeoDispose = sharedGeo.dispose.bind(sharedGeo);
  sharedGeo.dispose = () => {
    sharedGeoDisposed++;
    origGeoDispose();
  };
  const sharedMat = new THREE.MeshStandardMaterial({ color: "#999" });
  const origMatDispose = sharedMat.dispose.bind(sharedMat);
  sharedMat.dispose = () => {
    sharedMatDisposed++;
    origMatDispose();
  };
  const sharedTex = new THREE.Texture();
  const origTexDispose = sharedTex.dispose.bind(sharedTex);
  sharedTex.dispose = () => {
    sharedTexDisposed++;
    origTexDispose();
  };

  const sharedLoader = makeHeadlessLoader({ sharedGeo, sharedMat, sharedTex });
  const r1 = await buildSceneRuntime(clubAsm, sharedLoader);
  const r2 = await buildSceneRuntime(clubAsm, sharedLoader);
  r1.dispose();
  assert.equal(sharedGeoDisposed, 0, "Disposing scene 1 must NOT dispose caller-shared GLB geometry.");
  assert.equal(sharedMatDisposed, 0, "Disposing scene 1 must NOT dispose caller-shared GLB material.");
  assert.equal(sharedTexDisposed, 0, "Disposing scene 1 must NOT dispose caller-shared PBR texture.");
  assert.ok(r2.objectsById.size > 0 && r2.charactersById.size === 3, "Scene 2 resources must remain intact after Scene 1 disposes.");
  r2.dispose();
  assert.equal(sharedGeoDisposed, 0);
  assert.equal(sharedMatDisposed, 0);
  assert.equal(sharedTexDisposed, 0);
  origGeoDispose();
  origMatDispose();
  origTexDispose();

  // 7. Audit Fix 1, 7, 8, 9 Negative Validation Tests
  // 7a. Unknown bounds asset rejected when allowSyntheticBoundsFallback is not set
  const unknownPropManifest = {
    ...classroomManifest,
    entries: [
      ...classroomManifest.entries.slice(0, -1),
      {
        ...classroomManifest.entries[classroomManifest.entries.length - 1],
      },
    ],
  };
  const customPropEntry = {
    ...classroomManifest.entries.find((e) => e.category === "prop")!,
    needId: "prop_unmeasured_custom",
    needName: "Unmeasured Custom Prop",
    selectedAssetId: "prop_unmeasured_mystery_box",
    filePath: "public/v2/props/nonexistent_mystery_box.glb",
  };
  // Re-sign manifest hash for clean isolated unknown-bounds check
  const unknownBundle = await buildScenarioBundle("clubhouse_multi");
  const modManifest = {
    ...unknownBundle.manifest,
    entries: [...unknownBundle.manifest.entries, customPropEntry],
  };
  const { computeManifestHash } = await import("../src/assets/manifest/assetManifest");
  const modHash = computeManifestHash(modManifest);
  const signedUnknownManifest = {
    ...modManifest,
    manifestHash: modHash,
    manifestId: `${modManifest.sceneId}_manifest_${modHash.slice(0, 12)}`,
  };
  assert.throws(
    () =>
      planSceneAssembly({
        storyPlan: unknownBundle.storyPlan,
        sceneId: unknownBundle.sceneId,
        brief: unknownBundle.brief,
        manifest: signedUnknownManifest,
        registry,
      }),
    /unknown_asset_bounds/i,
  );

  // 7b. Disk verification config tests: missing root & missing verifier fail clearly
  assert.throws(
    () =>
      planSceneAssembly({
        storyPlan: classroomBundle.storyPlan,
        brief: classroomBundle.brief,
        manifest: classroomManifest,
        config: { verifyManifestOnDisk: true },
      }),
    /disk_verification_unavailable/i,
  );
  assert.throws(
    () =>
      planSceneAssembly({
        storyPlan: classroomBundle.storyPlan,
        brief: classroomBundle.brief,
        manifest: classroomManifest,
        config: {
          verifyManifestOnDisk: true,
          manifestRootDir: "/nonexistent_root_xyz",
          diskIntegrityVerifier: (m, r) => verifyManifestDiskIntegrity(m, r),
        },
      }),
    /missing_disk_file/i,
  );

  // 7c. Surface X/Z overhang, oversized surface prop, wall_mount floating, and character overlap with non-flat "ignore" prop
  const overhangLamp: PlacedAssetSpec = {
    ...heroNotebook,
    id: "bad_overhang_prop",
    position: [heroDesk.position[0] + 2.0, heroDesk.worldBounds.max[1], heroDesk.position[2]],
    worldBounds: {
      min: [heroDesk.position[0] + 1.85, heroDesk.worldBounds.max[1], heroDesk.position[2] - 0.15],
      max: [heroDesk.position[0] + 2.15, heroDesk.worldBounds.max[1] + 0.1, heroDesk.position[2] + 0.15],
      size: [0.3, 0.1, 0.3],
    },
  };
  const overhangVal = validateSceneAssembly({
    zones: asm1.zones,
    architecture: asm1.architecture,
    furniture: asm1.furniture,
    props: [...asm1.props, overhangLamp],
    characters: asm1.characters,
    cameraChecks: asm1.cameraChecks,
  });
  assert.equal(overhangVal.groundingPassed, false);
  assert.ok(overhangVal.issues.some((i) => i.code === "spatial.surface_overhang"));

  const oversizedProp: PlacedAssetSpec = {
    ...heroNotebook,
    id: "bad_oversized_prop",
    worldBounds: {
      min: [heroDesk.position[0] - 1.5, heroDesk.worldBounds.max[1], heroDesk.position[2] - 1.5],
      max: [heroDesk.position[0] + 1.5, heroDesk.worldBounds.max[1] + 0.2, heroDesk.position[2] + 1.5],
      size: [3.0, 0.2, 3.0],
    },
  };
  const oversizedVal = validateSceneAssembly({
    zones: asm1.zones,
    architecture: asm1.architecture,
    furniture: asm1.furniture,
    props: [...asm1.props, oversizedProp],
    characters: asm1.characters,
    cameraChecks: asm1.cameraChecks,
  });
  assert.ok(oversizedVal.issues.some((i) => i.code === "spatial.oversized_surface_prop"));

  const floatingWallFrame: PlacedAssetSpec = {
    ...chalkboard,
    id: "bad_floating_wall_mount",
    position: [0, 1.0, 0.5],
    worldBounds: {
      min: [-0.5, 1.0, 0.45],
      max: [0.5, 2.0, 0.55],
      size: [1.0, 1.0, 0.1],
    },
  };
  const wallVal = validateSceneAssembly({
    zones: asm1.zones,
    architecture: asm1.architecture,
    furniture: asm1.furniture,
    props: [...asm1.props, floatingWallFrame],
    characters: asm1.characters,
    cameraChecks: asm1.cameraChecks,
  });
  assert.ok(wallVal.issues.some((i) => i.code === "spatial.invalid_wall_mount"));

  const tallIgnoredPropOverChar: PlacedAssetSpec = {
    ...ceilingLight,
    id: "tall_ignored_statue",
    anchor: "ground",
    physicsRole: "ignore",
    position: [...asm1.characters[0].position],
    worldBounds: {
      min: [asm1.characters[0].position[0] - 0.25, asm1.zones[0].floorY, asm1.characters[0].position[2] - 0.25],
      max: [asm1.characters[0].position[0] + 0.25, asm1.zones[0].floorY + 1.2, asm1.characters[0].position[2] + 0.25],
      size: [0.5, 1.2, 0.5],
    },
  };
  const charIgnoredVal = validateSceneAssembly({
    zones: asm1.zones,
    architecture: asm1.architecture,
    furniture: asm1.furniture,
    props: [...asm1.props, tallIgnoredPropOverChar],
    characters: asm1.characters,
    cameraChecks: asm1.cameraChecks,
  });
  assert.equal(charIgnoredVal.intersectionPassed, false);
  assert.ok(charIgnoredVal.issues.some((i) => i.code === "spatial.character_furniture_collision"));

  // 8. Mixed character dimensions & crowded placement rejection
  const mixedDimAsm = planSceneAssembly({
    storyPlan: clubhouseBundle.storyPlan,
    sceneId: clubhouseBundle.sceneId,
    brief: clubhouseBundle.brief,
    manifest: clubhouseBundle.manifest,
    registry,
    config: {
      characterDimensions: {
        amy: { height: 1.32 },
        ben: { height: 1.98 },
      },
    },
  });
  assert.equal(mixedDimAsm.characters.find((c) => c.id === "amy")?.height, 1.32);
  assert.equal(mixedDimAsm.characters.find((c) => c.id === "ben")?.height, 1.98);

  // Impossible minimum separation (minCharacterSeparationM = 12.0m inside 7.6m room) must throw crowded diagnostic loudly
  assert.throws(
    () =>
      planSceneAssembly({
        storyPlan: clubhouseBundle.storyPlan,
        sceneId: clubhouseBundle.sceneId,
        brief: clubhouseBundle.brief,
        manifest: clubhouseBundle.manifest,
        registry,
        config: { minCharacterSeparationM: 12.0 },
      }),
    /crowded_character_placement/i,
  );

  // Tampered manifest metadata self-hash rejection
  const tamperedManifest = { ...classroomManifest, visualMood: "tampered_mood_without_rehash" };
  assert.throws(
    () =>
      planSceneAssembly({
        storyPlan: classroomBundle.storyPlan,
        brief: classroomBundle.brief,
        manifest: tamperedManifest,
      }),
    /metadata_hash_mismatch/i,
  );

  console.log("Phase 6D Hardened Scene Assembly tests PASSED (all fixes + regression assertions + ownership-safe disposal).");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
