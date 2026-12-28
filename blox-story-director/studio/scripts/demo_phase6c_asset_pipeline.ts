import * as path from "node:path";
import type { CanonicalStory } from "../src/story";
import { approveAndCanonicalize, interpretStory, planActingAndCamera, planStory, FixtureInterpretationProvider } from "../src/story";
import { abandonedSchoolDraft, abandonedSchoolStoryInput } from "../src/sceneDirector";
import {
  AssetRegistry,
  BlenderProceduralRunner,
  GenerationRouter,
  LocalTripoSRProvider,
  MeshyGenerationProvider,
  PolyHavenClient,
  Tripo3DGenerationProvider,
  prepareAssetsForStoryPlan,
  seedV2AssetLibrary,
} from "../src/assets";

async function main() {
  const rootDir = process.cwd();
  const useLiveExternal = process.argv.includes("--live");

  const registry = new AssetRegistry(path.resolve(rootDir, "public/assets_6c/registry.json"));
  const seedStats = seedV2AssetLibrary(registry, path.resolve(rootDir, "public"));

  const interpreted = await interpretStory(abandonedSchoolStoryInput, new FixtureInterpretationProvider(abandonedSchoolDraft));
  if (!interpreted.draft) throw new Error(JSON.stringify(interpreted.diagnostics));
  const canonical = approveAndCanonicalize(abandonedSchoolStoryInput, interpreted.draft, {
    approved: true,
    approvedBy: "Phase 6C Demo",
    revision: "p6c-abandoned-school-1",
  });
  if (!canonical.story) throw new Error(JSON.stringify(canonical.diagnostics));
  const planned = planStory(canonical.story);
  if (!planned.plan) throw new Error(JSON.stringify(planned.diagnostics));
  const acted = planActingAndCamera(planned.plan);
  if (!acted.plan) throw new Error(JSON.stringify(acted.diagnostics));

  const router = new GenerationRouter([
    new LocalTripoSRProvider(),
    new MeshyGenerationProvider(),
    new Tripo3DGenerationProvider(),
  ]);

  const prepared = await prepareAssetsForStoryPlan(acted.plan, canonical.story as CanonicalStory, {
    rootDir,
    registry,
    enableProceduralBlender: true,
    enableExternalAcquisition: useLiveExternal,
    externalSearchers: useLiveExternal ? [new PolyHavenClient()] : [],
    generationRouter: router,
    blenderRunner: new BlenderProceduralRunner({ rootDir }),
    manifestDir: path.resolve(rootDir, "public/assets_6c/manifests"),
    renderPreviews: true,
  });

  registry.save();

  const summary = {
    v2SeedStats: seedStats,
    registryTotal: registry.size,
    liveExternalEnabled: useLiveExternal,
    scenes: prepared.map((p) => ({
      sceneId: p.sceneId,
      environmentType: p.brief.environmentType,
      visualMood: p.brief.visualMood,
      skyPreset: p.brief.lightingAndAtmosphere.skyPresetSuggestion,
      manifestId: p.manifest.manifestId,
      manifestHash: p.manifest.manifestHash,
      coveragePassed: p.manifest.coveragePassed,
      resolvedCount: p.manifest.resolvedCount,
      requiredCount: p.manifest.requiredCount,
      assets: p.manifest.entries.map((e) => ({
        need: e.needName,
        assetId: e.selectedAssetId,
        source: e.source,
        filePath: e.filePath,
        previewPath: e.previewPath,
        status: e.validationStatus,
        confidence: e.resolutionConfidence,
      })),
    })),
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
