import * as THREE from "three";
import type { AssetDiagnostic } from "../assets/types";
import type { SceneAssetManifest } from "../assets/manifest/assetManifest";
import type { SceneVisualBrief } from "../sceneDirector/types";
import type { StoryRuntimeBindings } from "../story/types";
import type { CompositionSubjectSpec } from "../animation/composition";
import {
  attachDynamicHairToRig,
  createHairGeometryLibrary,
  inferHairPresetForCharacter,
} from "../animation/hair";
import { applyCloudSkyToScene } from "../realismEngine";
import { buildEnvironmentLayout } from "./environmentBuilder";
import { placeSceneCharacters } from "./characterPlacer";
import { buildLightingAndDressingPlan } from "./lightingDresser";
import {
  buildPlannedEnvColliders,
  computeSceneAssemblyHash,
  evaluatePlannedCameraSightlines,
  sha256Hex,
  validateSceneAssembly,
} from "./spatialValidation";
import type {
  AssembleScenePlanInput,
  AssembledSceneRuntime,
  AssemblyThreeAssetLoader,
  BuildSceneRuntimeOptions,
  ConnectedSpaceZone,
  LoadedCharacterRuntime,
  PlacedAssetSpec,
  SceneAssemblyPlan,
} from "./types";

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Browser-safe self-hash verification matching `computeManifestHash` in `src/assets/manifest/assetManifest.ts`.
 */
export function verifyManifestIntegrityBrowserSafe(manifest: SceneAssetManifest): {
  valid: boolean;
  expectedHash: string;
  diagnostics: AssetDiagnostic[];
} {
  const diagnostics: AssetDiagnostic[] = [];
  const sortedEntries = [...manifest.entries]
    .sort((x, y) => stable(x.needId, y.needId))
    .map((e) => ({
      needId: e.needId,
      quantity: e.quantity,
      selectedAssetId: e.selectedAssetId,
      assetVersion: e.assetVersion,
      source: e.source,
      licenseKind: e.licenseKind ?? null,
      sourceUrl: e.sourceUrl ?? null,
      filePath: e.filePath,
      contentHash: e.contentHash,
      processingSettings: e.processingSettings,
      generationSettings: e.generationSettings ?? null,
    }));
  const payload = JSON.stringify({
    storyId: manifest.storyId,
    sceneId: manifest.sceneId,
    environmentType: manifest.environmentType,
    visualMood: manifest.visualMood,
    lightingAndAtmosphere: manifest.lightingAndAtmosphere ?? null,
    coveragePassed: Boolean(manifest.coveragePassed),
    entries: sortedEntries,
  });
  const expectedHash = sha256Hex(payload);
  const expectedId = `${manifest.sceneId}_manifest_${expectedHash.slice(0, 12)}`;

  if (manifest.manifestHash !== expectedHash) {
    diagnostics.push({
      severity: "error",
      code: "manifest.metadata_hash_mismatch",
      message: `Manifest "${manifest.manifestId}" metadata hash mismatch: stored ${manifest.manifestHash}, recomputed ${expectedHash}.`,
      assetId: manifest.manifestId,
    });
  } else if (manifest.manifestId !== expectedId) {
    diagnostics.push({
      severity: "error",
      code: "manifest.metadata_id_mismatch",
      message: `Manifest ID "${manifest.manifestId}" does not match expected "${expectedId}".`,
      assetId: manifest.manifestId,
    });
  }

  return { valid: diagnostics.length === 0, expectedHash, diagnostics };
}

export function planSceneAssembly(input: AssembleScenePlanInput): SceneAssemblyPlan {
  const { storyPlan, brief, manifest, registry, config } = input;
  const targetSceneId = input.sceneId ?? brief.sceneId ?? storyPlan.scenes[0]?.id;
  const scenePlan = storyPlan.scenes.find((s) => s.id === targetSceneId);
  if (!scenePlan) {
    throw new Error(`Scene "${targetSceneId}" not found in StoryPlan "${storyPlan.storyId}".`);
  }

  const diagnostics: AssetDiagnostic[] = [];
  if (!manifest || !Array.isArray(manifest.entries)) {
    throw new Error(`SceneAssembly requires a valid Phase 6C SceneAssetManifest for scene "${scenePlan.id}".`);
  }

  const hashCheck = verifyManifestIntegrityBrowserSafe(manifest);
  diagnostics.push(...hashCheck.diagnostics);

  if (manifest.sceneId !== scenePlan.id) {
    diagnostics.push({
      severity: "error",
      code: "assembly.manifest_scene_mismatch",
      message: `Manifest sceneId "${manifest.sceneId}" does not match target ScenePlan "${scenePlan.id}".`,
      assetId: manifest.manifestId,
    });
  }
  if (!manifest.coveragePassed) {
    diagnostics.push({
      severity: "error",
      code: "assembly.manifest_coverage_failed",
      message: `Manifest "${manifest.manifestId}" did not pass Phase 6C coverage gate.`,
      assetId: manifest.manifestId,
    });
  }
  for (const e of manifest.entries) {
    if (e.validationStatus === "rejected") {
      diagnostics.push({
        severity: "error",
        code: "assembly.rejected_manifest_asset",
        message: `Manifest entry "${e.needId}" points to rejected asset "${e.selectedAssetId}".`,
        assetId: e.selectedAssetId ?? e.needId,
      });
    }
  }

  if (config?.verifyManifestOnDisk) {
    if (typeof config.diskIntegrityVerifier !== "function") {
      diagnostics.push({
        severity: "error",
        code: "assembly.disk_verification_unavailable",
        message: `Manifest disk verification requested (verifyManifestOnDisk: true) cleanly, but no diskIntegrityVerifier callback was provided for runtime "${scenePlan.id}".`,
        assetId: manifest.manifestId,
      });
    } else {
      const diskRes = config.diskIntegrityVerifier(manifest, config.manifestRootDir ?? ".");
      if (!diskRes.ok) {
        diagnostics.push(
          ...(diskRes.diagnostics.length > 0
            ? diskRes.diagnostics
            : [
                {
                  severity: "error" as const,
                  code: "assembly.manifest_disk_integrity_failed",
                  message: `On-disk integrity check failed for manifest "${manifest.manifestId}".`,
                  assetId: manifest.manifestId,
                },
              ]),
        );
      }
    }
  }

  const strict = config?.strict ?? true;
  if (strict && diagnostics.some((d) => d.severity === "error")) {
    throw new Error(
      `SceneAssembly pre-flight manifest validation failed for "${scenePlan.id}": ${diagnostics
        .filter((d) => d.severity === "error")
        .map((d) => `[${d.code}] ${d.message}`)
        .join("; ")}`,
    );
  }

  const seed = config?.seed ?? 104729;
  const layout = buildEnvironmentLayout({ scenePlan, brief, manifest, seed, registry, config });
  diagnostics.push(...layout.diagnostics);

  const charPlacement = placeSceneCharacters({
    scenePlan,
    environmentKind: layout.environmentKind,
    zones: layout.zones,
    furniture: layout.furniture,
    props: layout.props,
    brief,
    manifest,
    registry,
    config,
  });
  const characters = charPlacement.characters;
  diagnostics.push(...charPlacement.diagnostics);

  const allPlacedAssets = [...layout.architecture, ...layout.furniture, ...layout.props];
  const colliders = buildPlannedEnvColliders(layout.zones, allPlacedAssets);
  const cameraChecks = evaluatePlannedCameraSightlines(scenePlan, characters, layout.props, colliders, layout.zones);
  const { lighting, dressing } = buildLightingAndDressingPlan({
    brief,
    scenePlan,
    manifest,
    environmentKind: layout.environmentKind,
    zones: layout.zones,
    props: layout.props,
    characters,
  });

  const validation = validateSceneAssembly({
    zones: layout.zones,
    architecture: layout.architecture,
    furniture: layout.furniture,
    props: layout.props,
    characters,
    cameraChecks,
    tolerances: {
      groundToleranceM: config?.groundToleranceM,
      intersectionToleranceM: config?.intersectionToleranceM,
      minCharacterSeparationM: config?.minCharacterSeparationM,
    },
  });

  for (const issue of validation.issues) {
    diagnostics.push({
      severity: issue.severity,
      code: issue.code,
      message: issue.message,
      assetId: issue.objectIds[0],
    });
  }

  const overallValid = validation.valid && !diagnostics.some((d) => d.severity === "error");
  const normalizedValidation = {
    ...validation,
    clearancePassed:
      validation.clearancePassed && !diagnostics.some((d) => d.code === "spatial.crowded_character_placement"),
    valid: overallValid,
  };

  if (strict && !overallValid) {
    throw new Error(
      `SceneAssembly validation failed for "${scenePlan.id}": ${diagnostics
        .filter((d) => d.severity === "error")
        .map((d) => `[${d.code}] ${d.message}`)
        .join("; ")}`,
    );
  }

  const importantCompositionObjects: SceneAssemblyPlan["importantCompositionObjects"][number][] = [
    ...characters.map((c, idx) => ({
      id: c.id,
      center: [c.position[0], c.position[1] + c.height * 0.55, c.position[2]] as [number, number, number],
      radius: c.radius,
      height: c.height,
      priority: idx === 0 ? 1.0 : 0.85,
    })),
    ...layout.props
      .filter((p) => /notebook|journal|lamp/i.test(p.id))
      .map((p) => ({
        id: p.id,
        center: [
          (p.worldBounds.min[0] + p.worldBounds.max[0]) * 0.5,
          (p.worldBounds.min[1] + p.worldBounds.max[1]) * 0.5,
          (p.worldBounds.min[2] + p.worldBounds.max[2]) * 0.5,
        ] as [number, number, number],
        radius: Math.max(p.worldBounds.size[0], p.worldBounds.size[2]) * 0.5,
        height: p.worldBounds.size[1],
        priority: 0.72,
      })),
  ];

  const basePlan = {
    schemaVersion: "1.0.0" as const,
    storyId: storyPlan.storyId,
    sceneId: scenePlan.id,
    manifestId: manifest.manifestId,
    manifestHash: manifest.manifestHash,
    seed,
    aspect: storyPlan.aspect,
    environmentKind: layout.environmentKind,
    zones: layout.zones,
    architecture: layout.architecture,
    furniture: layout.furniture,
    props: layout.props,
    lighting,
    dressing,
    characters,
    colliders,
    cameraChecks,
    importantCompositionObjects,
    directingPreferences: scenePlan.directingPreferences,
  };

  const assemblyHash = computeSceneAssemblyHash(basePlan);
  const assemblyId = `${scenePlan.id}_asm_${assemblyHash.slice(0, 12)}`;

  return {
    ...basePlan,
    assemblyId,
    assemblyHash,
    validation: normalizedValidation,
    diagnostics,
  };
}

type OwnedResourceTracker = {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
};

function trackOwnedGeometry<T extends THREE.BufferGeometry>(tracker: OwnedResourceTracker, g: T): T {
  tracker.geometries.add(g);
  return g;
}

function trackOwnedMaterial<T extends THREE.Material>(tracker: OwnedResourceTracker, m: T): T {
  tracker.materials.add(m);
  return m;
}

function createProceduralClubhouseShell(
  zone: ConnectedSpaceZone,
  owned: OwnedResourceTracker,
  floorTex?: { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture },
): THREE.Group {
  const g = new THREE.Group();
  g.name = "ProceduralClubhouseShell";
  const w = zone.boundsMax[0] - zone.boundsMin[0];
  const d = zone.boundsMax[2] - zone.boundsMin[2];
  const h = (zone.ceilingY ?? 3.2) - zone.floorY;
  const cx = (zone.boundsMin[0] + zone.boundsMax[0]) * 0.5;
  const cz = (zone.boundsMin[2] + zone.boundsMax[2]) * 0.5;

  const floorMat = trackOwnedMaterial(
    owned,
    new THREE.MeshStandardMaterial({
      color: floorTex ? "#c8b79e" : "#7c5e42",
      ...(floorTex?.map ? { map: floorTex.map } : {}),
      ...(floorTex?.normalMap ? { normalMap: floorTex.normalMap } : {}),
      ...(floorTex?.roughnessMap ? { roughnessMap: floorTex.roughnessMap } : {}),
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const floorMesh = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w + 0.3, 0.08, d + 0.3)), floorMat);
  floorMesh.name = "ClubhouseFloorSlab";
  floorMesh.position.set(cx, zone.floorY - 0.04, cz);
  floorMesh.receiveShadow = true;
  floorMesh.userData.physicsRole = "floor";
  g.add(floorMesh);

  const wallMat = trackOwnedMaterial(owned, new THREE.MeshStandardMaterial({ color: "#b69878", roughness: 0.88, metalness: 0.02 }));
  const trimMat = trackOwnedMaterial(owned, new THREE.MeshStandardMaterial({ color: "#4e3929", roughness: 0.72, metalness: 0.05 }));

  const rearWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w + 0.24, h, 0.14)), wallMat);
  rearWall.name = "ClubhouseRearWall";
  rearWall.position.set(cx, zone.floorY + h * 0.5, zone.boundsMin[2] - 0.07);
  rearWall.receiveShadow = true;
  rearWall.userData.physicsRole = "wall";
  g.add(rearWall);

  const frontWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w + 0.24, h, 0.14)), wallMat);
  frontWall.name = "ClubhouseFrontWall";
  frontWall.position.set(cx, zone.floorY + h * 0.5, zone.boundsMax[2] + 0.07);
  frontWall.castShadow = false;
  frontWall.receiveShadow = true;
  frontWall.userData.physicsRole = "wall";
  g.add(frontWall);

  const trim = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w, 0.85, 0.05)), trimMat);
  trim.name = "ClubhouseRearWainscot";
  trim.position.set(cx, zone.floorY + 0.425, zone.boundsMin[2] + 0.02);
  trim.receiveShadow = true;
  trim.userData.physicsRole = "ignore";
  g.add(trim);

  const leftTrim = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.05, 0.85, d)), trimMat);
  leftTrim.name = "ClubhouseLeftWainscot";
  leftTrim.position.set(zone.boundsMin[0] + 0.02, zone.floorY + 0.425, cz);
  leftTrim.receiveShadow = true;
  leftTrim.userData.physicsRole = "ignore";
  g.add(leftTrim);

  const ceilingSlab = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w + 0.24, 0.1, d + 0.24)), wallMat);
  ceilingSlab.name = "ClubhouseCeilingDeck";
  ceilingSlab.position.set(cx, zone.floorY + h + 0.05, cz);
  ceilingSlab.castShadow = false;
  ceilingSlab.userData.physicsRole = "ignore";
  g.add(ceilingSlab);

  const leftWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.14, h, d + 0.28)), wallMat);
  leftWall.name = "ClubhouseLeftWall";
  leftWall.position.set(zone.boundsMin[0] - 0.07, zone.floorY + h * 0.5, cz);
  leftWall.receiveShadow = true;
  leftWall.userData.physicsRole = "wall";
  g.add(leftWall);

  const door = zone.doorwayOpenings[0];
  if (door && door.axis === "x") {
    const dMinZ = door.center[2] - door.width * 0.5;
    const dMaxZ = door.center[2] + door.width * 0.5;
    const backLen = Math.max(0.2, dMinZ - zone.boundsMin[2]);
    const backSeg = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.14, h, backLen)), wallMat);
    backSeg.name = "ClubhouseRightWallBack";
    backSeg.position.set(zone.boundsMax[0] + 0.07, zone.floorY + h * 0.5, zone.boundsMin[2] + backLen * 0.5);
    backSeg.userData.physicsRole = "wall";
    g.add(backSeg);

    const frontLen = Math.max(0.2, zone.boundsMax[2] - dMaxZ);
    const frontSeg = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.14, h, frontLen)), wallMat);
    frontSeg.name = "ClubhouseRightWallFront";
    frontSeg.position.set(zone.boundsMax[0] + 0.07, zone.floorY + h * 0.5, dMaxZ + frontLen * 0.5);
    frontSeg.userData.physicsRole = "wall";
    g.add(frontSeg);

    const headerH = Math.max(0.2, zone.floorY + h - (zone.floorY + door.height));
    const headerSeg = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.14, headerH, door.width)), trimMat);
    headerSeg.name = "ClubhouseDoorHeader";
    headerSeg.position.set(zone.boundsMax[0] + 0.07, zone.floorY + door.height + headerH * 0.5, door.center[2]);
    headerSeg.userData.physicsRole = "wall";
    g.add(headerSeg);
  } else {
    const rightWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.14, h, d)), wallMat);
    rightWall.name = "ClubhouseRightWall";
    rightWall.position.set(zone.boundsMax[0] + 0.07, zone.floorY + h * 0.5, cz);
    rightWall.userData.physicsRole = "wall";
    g.add(rightWall);
  }

  return g;
}

function createProceduralHallwayBay(zone: ConnectedSpaceZone, owned: OwnedResourceTracker): THREE.Group {
  const g = new THREE.Group();
  g.name = "ProceduralHallwayBay";
  const w = zone.boundsMax[0] - zone.boundsMin[0];
  const d = zone.boundsMax[2] - zone.boundsMin[2];
  const h = (zone.ceilingY ?? 3.25) - zone.floorY;
  const cx = (zone.boundsMin[0] + zone.boundsMax[0]) * 0.5;
  const cz = (zone.boundsMin[2] + zone.boundsMax[2]) * 0.5;

  const floorMesh = new THREE.Mesh(
    trackOwnedGeometry(owned, new THREE.BoxGeometry(w, 0.08, d)),
    trackOwnedMaterial(owned, new THREE.MeshStandardMaterial({ color: "#5f646d", roughness: 0.9 })),
  );
  floorMesh.name = "HallwayBayFloor";
  floorMesh.position.set(cx, zone.floorY - 0.04, cz);
  floorMesh.receiveShadow = true;
  floorMesh.userData.physicsRole = "floor";
  g.add(floorMesh);

  const wallMat = trackOwnedMaterial(owned, new THREE.MeshStandardMaterial({ color: "#767d87", roughness: 0.88 }));
  const trimMat = trackOwnedMaterial(owned, new THREE.MeshStandardMaterial({ color: "#444952", roughness: 0.78 }));

  const northWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w, h, 0.12)), wallMat);
  northWall.name = "HallwayNorthWall";
  northWall.position.set(cx, zone.floorY + h * 0.5, zone.boundsMin[2] - 0.06);
  northWall.userData.physicsRole = "wall";
  g.add(northWall);

  const southWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w, h, 0.12)), wallMat);
  southWall.name = "HallwaySouthWall";
  southWall.position.set(cx, zone.floorY + h * 0.5, zone.boundsMax[2] + 0.06);
  southWall.castShadow = false;
  southWall.userData.physicsRole = "wall";
  g.add(southWall);

  const westWall = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.12, h, d)), wallMat);
  westWall.name = "HallwayWestWall";
  westWall.position.set(zone.boundsMin[0] - 0.06, zone.floorY + h * 0.5, cz);
  westWall.userData.physicsRole = "wall";
  g.add(westWall);

  const ceilingSlab = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(w + 0.16, 0.1, d + 0.16)), wallMat);
  ceilingSlab.name = "HallwayCeilingDeck";
  ceilingSlab.position.set(cx, zone.floorY + h + 0.05, cz);
  ceilingSlab.castShadow = false;
  ceilingSlab.userData.physicsRole = "ignore";
  g.add(ceilingSlab);

  // Segmented east wall connecting cleanly around DoorwayOpeningSpec to classroom
  const door = zone.doorwayOpenings[0];
  if (door && door.axis === "x") {
    const dMinZ = door.center[2] - door.width * 0.5;
    const dMaxZ = door.center[2] + door.width * 0.5;
    const backLen = Math.max(0.2, dMinZ - zone.boundsMin[2]);
    const backSeg = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.12, h, backLen)), wallMat);
    backSeg.name = "HallwayEastWallBack";
    backSeg.position.set(zone.boundsMax[0] + 0.06, zone.floorY + h * 0.5, zone.boundsMin[2] + backLen * 0.5);
    backSeg.userData.physicsRole = "wall";
    g.add(backSeg);

    const frontLen = Math.max(0.2, zone.boundsMax[2] - dMaxZ);
    const frontSeg = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.12, h, frontLen)), wallMat);
    frontSeg.name = "HallwayEastWallFront";
    frontSeg.position.set(zone.boundsMax[0] + 0.06, zone.floorY + h * 0.5, dMaxZ + frontLen * 0.5);
    frontSeg.userData.physicsRole = "wall";
    g.add(frontSeg);

    const headerH = Math.max(0.2, zone.floorY + h - (zone.floorY + door.height));
    const lintel = new THREE.Mesh(trackOwnedGeometry(owned, new THREE.BoxGeometry(0.12, headerH, door.width)), trimMat);
    lintel.name = "HallwayEastDoorLintel";
    lintel.position.set(zone.boundsMax[0] + 0.06, zone.floorY + door.height + headerH * 0.5, door.center[2]);
    lintel.userData.physicsRole = "wall";
    g.add(lintel);
  }

  return g;
}

function applyMeshTagging(
  obj: THREE.Object3D,
  item: PlacedAssetSpec,
  owned: OwnedResourceTracker,
  floorTex?: { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture },
) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.receiveShadow = item.receiveShadow;
    mesh.castShadow = item.castShadow;
    if (item.assetId.includes("classroom_shell") || /ClassroomShellFloor/i.test(mesh.name)) {
      mesh.castShadow = /WindowMullion|Baseboard|DoorFrame/i.test(mesh.name);
      if (/ClassroomShellFloor/i.test(mesh.name)) {
        mesh.userData.physicsRole = "floor";
        if (floorTex) {
          mesh.material = trackOwnedMaterial(
            owned,
            new THREE.MeshStandardMaterial({
              map: floorTex.map,
              ...(floorTex.normalMap ? { normalMap: floorTex.normalMap } : {}),
              ...(floorTex.roughnessMap ? { roughnessMap: floorTex.roughnessMap } : {}),
              color: "#9a968b",
              roughness: 0.9,
            }),
          );
        }
      } else if (/ShellRearWall|ShellRightWall|ShellFrontWall|ShellLeftApron|ShellLeftHeader|ShellLeftPillar/i.test(mesh.name)) {
        mesh.userData.physicsRole = "wall";
      } else {
        mesh.userData.physicsRole = "ignore";
      }
    } else {
      mesh.userData.physicsRole = item.physicsRole;
    }
  });
}

function normalizeCharacterRigFootGrounding(root: THREE.Object3D, rig: LoadedCharacterRuntime["rig"], targetHeight: number): void {
  root.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(root);
  const rawMinY = Number.isFinite(rawBox.min.y) ? rawBox.min.y : 0;
  const rawMaxY = Number.isFinite(rawBox.max.y) ? rawBox.max.y : 0;
  const rawH = rawMaxY - rawMinY;

  if (rig.pelvis === root) {
    // Isolate an inner pelvis group when a custom rig lacked `_Pelvis` so procedural pelvis motion never overwrites `root.position`
    const innerPelvis = new THREE.Group();
    innerPelvis.name = `${root.name || "Character"}_AssemblyPelvis`;
    const children = [...root.children];
    for (const ch of children) innerPelvis.add(ch);
    root.add(innerPelvis);
    innerPelvis.position.y = -rawMinY;
    rig.pelvis = innerPelvis;
    rig.restPelvisY = innerPelvis.position.y;
    if (rig.torsoJ === root) rig.torsoJ = innerPelvis;
    if (rig.headJ === root) rig.headJ = innerPelvis;
  } else if (Math.abs(rawMinY) > 1e-4) {
    // Shift pelvis cleanly inside root space and update restPelvisY so resetJoints() preserves exact grounding across every frame
    rig.pelvis.position.y -= rawMinY;
    rig.restPelvisY = rig.pelvis.position.y;
  }

  if (Number.isFinite(rawH) && rawH > 0.25 && targetHeight > 0.25) {
    const uniformScale = targetHeight / rawH;
    root.scale.setScalar(uniformScale);
  }
  root.updateMatrixWorld(true);
}

export async function buildSceneRuntime(
  plan: SceneAssemblyPlan,
  loader: AssemblyThreeAssetLoader,
  options: BuildSceneRuntimeOptions = {},
): Promise<AssembledSceneRuntime> {
  const owned: OwnedResourceTracker = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const threeScene = new THREE.Scene();
  threeScene.fog = new THREE.FogExp2(plan.lighting.fogColorHex, plan.lighting.fogDensity);

  const environmentRoot = new THREE.Group();
  environmentRoot.name = "SceneAssemblyEnvironmentRoot";
  const architectureGroup = new THREE.Group();
  architectureGroup.name = "SceneAssemblyArchitecture";
  const furnitureGroup = new THREE.Group();
  furnitureGroup.name = "SceneAssemblyFurniture";
  const propsGroup = new THREE.Group();
  propsGroup.name = "SceneAssemblyProps";
  const lightingGroup = new THREE.Group();
  lightingGroup.name = "SceneAssemblyLighting";
  const dressingGroup = new THREE.Group();
  dressingGroup.name = "SceneAssemblyDressing";

  environmentRoot.add(architectureGroup, furnitureGroup, propsGroup, lightingGroup, dressingGroup);
  threeScene.add(environmentRoot);

  const skyHandle = loader.loadHdrSky ? await loader.loadHdrSky(plan.lighting.skyFilePath) : null;
  if (skyHandle) {
    applyCloudSkyToScene(threeScene, skyHandle, {
      bgIntensity: plan.lighting.skyBgIntensity,
      envIntensity: plan.lighting.skyEnvIntensity,
      skyYawRad: 0.35,
    });
  }

  const floorTex = loader.loadPbrTextures
    ? await loader.loadPbrTextures(
        plan.dressing.floorTexturePath,
        plan.dressing.floorRepeat[0],
        plan.dressing.floorRepeat[1],
      )
    : undefined;

  const objectsById = new Map<string, THREE.Object3D>();
  const zoneById = new Map(plan.zones.map((z) => [z.id, z]));

  const instantiateGroup = async (items: readonly PlacedAssetSpec[], targetGroup: THREE.Group) => {
    for (const item of items) {
      let obj: THREE.Object3D;
      if (item.isProceduralSupplement && item.assetId === "procedural_clubhouse_shell") {
        obj = createProceduralClubhouseShell(zoneById.get(item.zoneId) ?? plan.zones[0], owned, floorTex);
      } else if (item.isProceduralSupplement && item.assetId === "procedural_hallway_bay") {
        obj = createProceduralHallwayBay(zoneById.get(item.zoneId) ?? plan.zones[0], owned);
      } else {
        // Defer cloning/caching policy to caller's `loader.loadGlb`; clone safely here without disposing shared external assets
        const rawLoaded = await loader.loadGlb(item.filePath);
        obj = rawLoaded.clone(true);
        obj.position.set(item.position[0], item.position[1], item.position[2]);
        obj.rotation.y = item.rotationY;
        obj.scale.set(item.scale[0], item.scale[1], item.scale[2]);
      }
      obj.name = item.id;
      applyMeshTagging(obj, item, owned, floorTex);
      targetGroup.add(obj);
      objectsById.set(item.id, obj);
    }
  };

  await instantiateGroup(plan.architecture, architectureGroup);
  await instantiateGroup(plan.furniture, furnitureGroup);
  await instantiateGroup(plan.props, propsGroup);

  if (plan.environmentKind === "courtyard_outdoor") {
    const z0 = plan.zones[0];
    const deck = new THREE.Mesh(
      trackOwnedGeometry(owned, new THREE.BoxGeometry(z0.boundsMax[0] - z0.boundsMin[0] + 6, 0.08, z0.boundsMax[2] - z0.boundsMin[2] + 6)),
      trackOwnedMaterial(
        owned,
        new THREE.MeshStandardMaterial({
          color: floorTex ? "#bfb8ac" : "#807a72",
          ...(floorTex?.map ? { map: floorTex.map } : {}),
          ...(floorTex?.normalMap ? { normalMap: floorTex.normalMap } : {}),
          ...(floorTex?.roughnessMap ? { roughnessMap: floorTex.roughnessMap } : {}),
          roughness: 0.92,
        }),
      ),
    );
    deck.name = "CourtyardPavedDeck";
    deck.position.set(0, z0.floorY - 0.035, 0);
    deck.receiveShadow = true;
    deck.userData.physicsRole = "floor";
    dressingGroup.add(deck);
  }

  lightingGroup.add(
    new THREE.HemisphereLight(plan.lighting.ambientSkyHex, plan.lighting.ambientGroundHex, plan.lighting.ambientIntensity),
  );

  const keyLight = new THREE.DirectionalLight(plan.lighting.keyLight.colorHex, plan.lighting.keyLight.intensity);
  keyLight.position.set(...plan.lighting.keyLight.position);
  keyLight.target.position.set(...plan.lighting.keyLight.target);
  keyLight.castShadow = plan.lighting.keyLight.castShadow;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -6.5;
  keyLight.shadow.camera.right = 6.5;
  keyLight.shadow.camera.top = 6.5;
  keyLight.shadow.camera.bottom = -6.5;
  keyLight.shadow.bias = -0.0005;
  lightingGroup.add(keyLight, keyLight.target);

  const fillLight = new THREE.DirectionalLight(plan.lighting.fillLight.colorHex, plan.lighting.fillLight.intensity);
  fillLight.position.set(...plan.lighting.fillLight.position);
  lightingGroup.add(fillLight);

  if (plan.lighting.rimLight) {
    const rim = new THREE.SpotLight(
      plan.lighting.rimLight.colorHex,
      plan.lighting.rimLight.intensity,
      14,
      plan.lighting.rimLight.angleRad,
      plan.lighting.rimLight.penumbra,
      1.2,
    );
    rim.position.set(...plan.lighting.rimLight.position);
    rim.target.position.set(...plan.lighting.rimLight.target);
    lightingGroup.add(rim, rim.target);
  }

  const flickerLights: { light: THREE.PointLight; baseIntensity: number; speed: number; seed: number }[] = [];
  plan.lighting.practicalLights.forEach((pl, idx) => {
    const pt = new THREE.PointLight(pl.colorHex, pl.intensity, pl.distance, pl.decay);
    pt.position.set(...pl.position);
    pt.name = pl.id;
    lightingGroup.add(pt);
    if (pl.flickerSpeed !== undefined) {
      flickerLights.push({ light: pt, baseIntensity: pl.intensity, speed: pl.flickerSpeed, seed: idx + 1 });
    }
  });

  let dustSystem: AssembledSceneRuntime["dustSystem"];
  if (plan.dressing.particleCount > 0) {
    const rng = mulberry32(plan.seed ^ 0x517cc1b7);
    const count = plan.dressing.particleCount;
    const posArr = new Float32Array(count * 3);
    const baseY = new Float32Array(count);
    const min = plan.dressing.particleBoundsMin;
    const max = plan.dressing.particleBoundsMax;
    for (let i = 0; i < count; i++) {
      posArr[i * 3] = min[0] + rng() * (max[0] - min[0]);
      baseY[i] = min[1] + rng() * Math.max(0.5, max[1] - min[1]);
      posArr[i * 3 + 1] = baseY[i];
      posArr[i * 3 + 2] = min[2] + rng() * (max[2] - min[2]);
    }
    const geo = trackOwnedGeometry(owned, new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    const mat = trackOwnedMaterial(
      owned,
      new THREE.PointsMaterial({
        color: plan.dressing.particleColorHex,
        size: 0.032,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const points = new THREE.Points(geo, mat);
    points.name = "SceneAssemblyParticles";
    dressingGroup.add(points);
    dustSystem = { points, baseY };
  }

  const charactersById = new Map<string, LoadedCharacterRuntime>();
  const runtimeChars: Record<string, StoryRuntimeBindings["characters"][string]> = {};
  const hairLibrary = options.enableDynamicHair ? createHairGeometryLibrary() : undefined;

  for (let charIdx = 0; charIdx < plan.characters.length; charIdx++) {
    const cSpec = plan.characters[charIdx];
    const loaded = await loader.loadCharacterRig(cSpec);
    normalizeCharacterRigFootGrounding(loaded.rig.root, loaded.rig, cSpec.height);
    loaded.rig.root.position.set(cSpec.position[0], cSpec.position[1], cSpec.position[2]);
    loaded.rig.root.rotation.y = cSpec.yaw;
    if (options.enableDynamicHair && !loaded.hair) {
      loaded.hair = attachDynamicHairToRig(loaded.rig, {
        preset: options.hairPresetsByCharacter?.[cSpec.id] ?? inferHairPresetForCharacter(`${cSpec.id}_${cSpec.filePath}`),
        wind: options.hairWind,
        characterSeed: (charIdx + 1) * 1.37,
        library: hairLibrary,
      });
    }
    threeScene.add(loaded.rig.root);
    charactersById.set(cSpec.id, loaded);
    runtimeChars[cSpec.id] = {
      rig: loaded.rig,
      assetRef: cSpec.filePath,
      startPos: [...cSpec.position],
      startYaw: cSpec.yaw,
      height: cSpec.height,
    };
  }

  // Forward non-character hero story props into Phase 6A/5E CompositionSubjectSpec[]
  const characterIdsSet = new Set(plan.characters.map((c) => c.id));
  const importantObjects: CompositionSubjectSpec[] = plan.importantCompositionObjects
    .filter((obj) => !characterIdsSet.has(obj.id))
    .map((obj) => ({
      id: obj.id,
      role: "object" as const,
      target: { kind: "static" as const, position: [...obj.center] as [number, number, number] },
      focusPart: "custom" as const,
      priority: obj.priority,
      objectRadius: obj.radius,
      objectHeight: obj.height,
      keepInsideFrame: false,
    }));

  const runtimeBindings: StoryRuntimeBindings = {
    characters: runtimeChars,
    scenes: {
      [plan.sceneId]: {
        environmentRef: plan.assemblyId,
        environmentRoot,
        colliders: [...plan.colliders],
        ...(importantObjects.length > 0 ? { importantObjects } : {}),
      },
    },
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;

    // Only dispose GPU resources directly owned/created by this runtime; external cached GLBs/textures remain intact
    for (const geo of owned.geometries) geo.dispose();
    for (const mat of owned.materials) mat.dispose();
    for (const tex of owned.textures) tex.dispose();
    owned.geometries.clear();
    owned.materials.clear();
    owned.textures.clear();

    skyHandle?.dispose?.();
    floorTex?.dispose?.();

    for (const c of charactersById.values()) {
      c.hair?.dispose();
      threeScene.remove(c.rig.root);
    }
    hairLibrary?.disposeAll();
    threeScene.background = null;
    threeScene.environment = null;
    threeScene.fog = null;
    threeScene.remove(environmentRoot);
    threeScene.clear();
    objectsById.clear();
    charactersById.clear();
  };

  return {
    plan,
    threeScene,
    environmentRoot,
    architectureGroup,
    furnitureGroup,
    propsGroup,
    lightingGroup,
    dressingGroup,
    colliders: plan.colliders,
    objectsById,
    charactersById,
    flickerLights,
    dustSystem,
    hairLibrary,
    runtimeBindings,
    dispose,
  };
}
