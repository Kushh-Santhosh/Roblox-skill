import * as fs from "node:fs";
import * as path from "node:path";
import * as THREE from "three";
import { AssetRegistry, loadManifest, seedV2AssetLibrary, verifyManifestDiskIntegrity } from "../src/assets";
import { compileStoryPlan, type StoryRuntimeBindings } from "../src/story";
import { bindR15Rig } from "../src/characterAnim";
import { buildScenarioBundle, planSceneAssembly, type Phase6DScenarioId } from "../src/sceneAssembly";

function createHeadlessPlaceholderRig(id: string) {
  const root = new THREE.Group();
  root.name = `HeadlessChar_${id}`;
  const pelvis = new THREE.Group();
  pelvis.name = "Pelvis";
  const torso = new THREE.Group();
  torso.name = "TorsoJ";
  const head = new THREE.Group();
  head.name = "HeadJ";
  pelvis.add(torso);
  torso.add(head);
  root.add(pelvis);
  return bindR15Rig(root);
}

async function main() {
  const rootDir = process.cwd();
  const registry = new AssetRegistry(path.resolve(rootDir, "public/assets_6c/registry.json"));
  seedV2AssetLibrary(registry, path.resolve(rootDir, "public"));

  const classroomManifestPath = path.resolve(rootDir, "public/assets_6c/manifests/abandoned_school_midnight_scene_01.manifest.json");
  const diskClassroomManifest = fs.existsSync(classroomManifestPath) ? loadManifest(classroomManifestPath) : undefined;
  if (diskClassroomManifest) {
    const diskCheck = verifyManifestDiskIntegrity(diskClassroomManifest, rootDir);
    if (!diskCheck.ok) {
      throw new Error(`Disk manifest integrity check failed: ${JSON.stringify(diskCheck.mismatches)}`);
    }
  }

  const scenarios: Phase6DScenarioId[] = ["abandoned_classroom", "clubhouse_multi", "outdoor_courtyard"];
  const output: Array<Record<string, unknown>> = [];

  for (const scenario of scenarios) {
    const bundle = await buildScenarioBundle(scenario, {
      aspect: "portrait_9_16",
      frameRate: 30,
      overrideManifest: scenario === "abandoned_classroom" ? diskClassroomManifest : undefined,
    });

    const asm = planSceneAssembly({
      storyPlan: bundle.storyPlan,
      sceneId: bundle.sceneId,
      brief: bundle.brief,
      manifest: bundle.manifest,
      registry,
      config: {
        connectedHallway: scenario === "abandoned_classroom",
        ...(scenario === "abandoned_classroom" && diskClassroomManifest
          ? {
              verifyManifestOnDisk: true,
              manifestRootDir: rootDir,
              diskIntegrityVerifier: (m, r) => verifyManifestDiskIntegrity(m, r),
            }
          : {}),
      },
    });

    const bindings: StoryRuntimeBindings = {
      scenes: {
        [bundle.sceneId]: {
          environmentRef: asm.assemblyId,
          environmentRoot: new THREE.Group(),
          colliders: [...asm.colliders],
        },
      },
      characters: Object.fromEntries(
        asm.characters.map((c) => [
          c.id,
          {
            rig: createHeadlessPlaceholderRig(c.id),
            assetRef: c.filePath,
            startPos: [...c.position] as [number, number, number],
            startYaw: c.yaw,
            height: c.height,
          },
        ]),
      ),
    };

    const targetScene = bundle.storyPlan.scenes.find((s) => s.id === bundle.sceneId)!;
    const compiled = compileStoryPlan({ ...bundle.storyPlan, scenes: [targetScene] }, bindings);
    const segment = compiled.bundle?.segments.find((s) => s.sceneId === bundle.sceneId);

    output.push({
      scenario,
      sceneId: asm.sceneId,
      environmentKind: asm.environmentKind,
      assemblyId: asm.assemblyId,
      assemblyHash: asm.assemblyHash,
      zones: asm.zones.map((z) => ({ id: z.id, kind: z.kind, doorways: z.doorwayOpenings.length })),
      architectureCount: asm.architecture.length,
      furnitureCount: asm.furniture.length,
      propsCount: asm.props.length,
      characters: asm.characters.map((c) => ({ id: c.id, zone: c.zoneId, pos: c.position, yaw: c.yaw })),
      colliderCount: asm.colliders.length,
      cameraChecks: asm.cameraChecks.length,
      validation: asm.validation,
      phase6ACompilationPassed: Boolean(segment),
      compiledSpecDuration: segment?.spec.duration ?? null,
    });
  }

  console.log(JSON.stringify({ scenarios: output }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
