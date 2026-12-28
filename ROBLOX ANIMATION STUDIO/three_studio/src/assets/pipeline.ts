import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { CanonicalStory, StoryPlan } from "../story/types";
import { directSceneVisualBriefs, type SceneVisualDirectorProvider } from "../sceneDirector/sceneDirector";
import type { AssetNeedSpec, SceneVisualBrief } from "../sceneDirector/types";
import type { AssetDiagnostic, AssetRecord } from "./types";
import { AssetRegistry } from "./registry/assetRegistry";
import { resolveSceneAssets, type SceneResolutionResult } from "./resolver/assetResolver";
import { ExternalAcquisitionManager } from "./acquisition/acquisitionManager";
import type { ExternalAssetCandidate, ExternalSearchQuery } from "./acquisition/types";
import { GenerationRouter } from "./generation/providers";
import type { GenerationArtifactResult, GenerationProviderId } from "./generation/types";
import { BlenderProceduralRunner } from "./procedural/blenderRunner";
import { buildGlbQualityReport } from "./processing/glbInspector";
import { AssetProcessor } from "./processing/assetProcessor";
import { buildSceneAssetManifest, saveManifest, type AssetManifestEntry, type SceneAssetManifest } from "./manifest/assetManifest";

export type ExternalCatalogSearcher = {
  search(query: ExternalSearchQuery): Promise<ExternalAssetCandidate[]>;
};

export type PrepareSceneAssetsOptions = {
  rootDir?: string;
  registry: AssetRegistry;
  directorProvider?: SceneVisualDirectorProvider;
  enableProceduralBlender?: boolean;
  enableExternalAcquisition?: boolean;
  externalSearchers?: readonly ExternalCatalogSearcher[];
  acquisitionManager?: ExternalAcquisitionManager;
  generationRouter?: GenerationRouter;
  preferredGenerationOrder?: readonly GenerationProviderId[];
  blenderRunner?: BlenderProceduralRunner;
  processor?: AssetProcessor;
  manifestDir?: string;
  generatedDir?: string;
  renderPreviews?: boolean;
};

export type PreparedSceneAssetsResult = {
  sceneId: string;
  brief: SceneVisualBrief;
  resolution: SceneResolutionResult;
  manifest: SceneAssetManifest;
  manifestPath?: string;
  diagnostics: readonly AssetDiagnostic[];
};

function selectRecipeForNeed(need: AssetNeedSpec) {
  return need.proceduralRecipeHint ?? "custom_prop";
}

function buildMissingFallbackProcedural(
  need: AssetNeedSpec,
  blender: BlenderProceduralRunner,
  registry: AssetRegistry,
  renderPreview: boolean,
) {
  const isAbandoned = need.conditionTags.some((t) => /abandoned|damaged|broken|dusty|rusted/.test(t));
  const id = `proc_${need.proceduralRecipeHint ?? need.id}_${isAbandoned ? "abandoned" : "clean"}`;
  return blender.buildAsset(
    {
      id,
      recipe: selectRecipeForNeed(need),
      category: need.category,
      name: need.name,
      description: need.detailedDescription,
      tags: [...need.keywords, ...need.conditionTags],
      abandoned: isAbandoned,
      seed: 11,
      variant: 0,
      targetScaleMeters: need.targetScaleMeters,
      renderPreview,
      textureMaxPx: need.cameraUsage === "close_up" ? 1024 : 512,
    },
    registry,
  );
}

/**
 * Integrated Phase 6C orchestrator:
 * Phase 6B ScenePlan -> AI Scene Director -> Asset Intelligence & Resolver ->
 * External Acquisition / AI Generation / Blender Procedural Builder ->
 * Non-destructive Processing & Validation -> Reproducible Asset Manifest.
 */
export async function prepareAssetsForStoryPlan(
  storyPlan: StoryPlan,
  canonicalStory: CanonicalStory | undefined,
  options: PrepareSceneAssetsOptions,
): Promise<PreparedSceneAssetsResult[]> {
  const rootDir = options.rootDir ?? process.cwd();
  const blender = options.blenderRunner ?? new BlenderProceduralRunner({ rootDir });
  const processor = options.processor ?? new AssetProcessor({ rootDir });
  const acq = options.acquisitionManager ?? new ExternalAcquisitionManager({ rootDir });
  const renderPreviews = options.renderPreviews ?? true;

  const briefs = await directSceneVisualBriefs(storyPlan, canonicalStory, options.directorProvider);
  const results: PreparedSceneAssetsResult[] = [];

  for (const brief of briefs) {
    const diagnostics: AssetDiagnostic[] = [];
    const generationMeta: Record<string, AssetManifestEntry["generationSettings"]> = {};
    let resolution = resolveSceneAssets(brief, options.registry);
    diagnostics.push(...resolution.diagnostics);

    // Fulfill unresolved items via (1) external open catalogs, (2) configured AI providers, (3) Blender procedural construction
    for (const item of resolution.items) {
      if (item.status === "resolved") continue;
      const need = item.need;
      let acquiredRecord: AssetRecord | undefined;

      // 1. Try external acquisition if explicitly enabled with searchers
      if (!acquiredRecord && options.enableExternalAcquisition && options.externalSearchers?.length) {
        for (const searcher of options.externalSearchers) {
          try {
            const extCandidates = await searcher.search({
              keywords: need.keywords,
              category: need.category,
              requireCommercialUse: need.requireCommercialLicense,
              limit: 3,
            });
            for (const cand of extCandidates) {
              const acqRes = await acq.acquire(cand, options.registry);
              diagnostics.push(...acqRes.diagnostics);
              if (acqRes.ok && acqRes.record) {
                acquiredRecord = acqRes.record;
                break;
              }
            }
          } catch (err) {
            diagnostics.push({
              severity: "warning",
              code: "acquisition.search_failed",
              message: err instanceof Error ? err.message : String(err),
              assetId: need.id,
            });
          }
          if (acquiredRecord) break;
        }
      }

      // 2. Try AI 3D generation provider if configured & available
      if (!acquiredRecord && options.generationRouter && (item.fallbackPlan?.strategy === "ai_generation" || need.preferredSources[0] === "ai_generated")) {
        const genPrompt = need.generationPrompt ?? need.detailedDescription;
        const genRes: GenerationArtifactResult = await options.generationRouter.generateWithFallback(
          {
            requestId: `gen_${need.id}`,
            needId: need.id,
            name: need.name,
            prompt: genPrompt,
            category: need.category,
            targetFormat: "glb",
            pbrTextures: true,
            style: "cinematic_roblox",
          },
          options.preferredGenerationOrder ?? ["local_triposr", "meshy", "tripo3d"],
          options.generatedDir ?? path.resolve(rootDir, "public/assets_6c/generated"),
        );
        diagnostics.push(...genRes.diagnostics);
        if (genRes.ok && genRes.outputPath && fs.existsSync(genRes.outputPath)) {
          const promptDigest = crypto.createHash("sha256").update(genPrompt).digest("hex").slice(0, 8);
          const safeProvider = genRes.provenance.providerId.replace(/[^a-zA-Z0-9_-]+/g, "_");
          const safeNeedId = need.id.replace(/[^a-zA-Z0-9_-]+/g, "_");
          const genId = `ai_${safeProvider}_${safeNeedId}_${promptDigest}`;
          const genLicense = genRes.license ?? {
            kind: "proprietary_internal" as const,
            commercialUseAllowed: true,
            attributionRequired: false,
            attributionText: `AI-generated by ${genRes.provenance.providerId} (${genRes.provenance.providerVersion})`,
          };
          const { inspection, report } = buildGlbQualityReport(genRes.outputPath, genId, need.category, genLicense);
          diagnostics.push(...report.diagnostics);
          if (inspection.valid && report.status !== "rejected") {
            const relGen = path.relative(rootDir, genRes.outputPath).split(path.sep).join("/");
            const relPrev = genRes.previewPath && fs.existsSync(genRes.previewPath)
              ? path.relative(rootDir, genRes.previewPath).split(path.sep).join("/")
              : undefined;
            const genRecord: AssetRecord = {
              id: genId,
              name: need.name,
              category: need.category,
              tags: [...new Set([...need.keywords, ...need.conditionTags, "ai_generated", genRes.provenance.providerId])],
              description: `${need.detailedDescription} (AI-generated via ${genRes.provenance.providerId})`,
              filePath: relGen,
              originalFilePath: relGen,
              previewPath: relPrev,
              format: "glb",
              source: "ai_generated",
              license: genLicense,
              polyCount: inspection.polyCount,
              textureInfo: inspection.textureInfo,
              boundingBox: inspection.boundingBox,
              scale: [1, 1, 1],
              origin: inspection.originGrounded ? "bottom_center" : "unknown",
              materials: inspection.materialSummary,
              rigCompatibility: inspection.rigCompatibility,
              contentHash: inspection.contentHash,
              version: "1.0.0",
              validationStatus: report.status,
              qualityReport: report,
              styleTags: ["cinematic_roblox", "ai_generated"],
              metadata: {
                providerId: genRes.provenance.providerId,
                providerVersion: genRes.provenance.providerVersion,
                method: genRes.provenance.method,
                prompt: genRes.provenance.prompt,
                ...(genRes.provenance.seed !== undefined ? { seed: genRes.provenance.seed } : {}),
              },
            };
            const regRes = options.registry.register(genRecord, { overwrite: true, allowDuplicateHash: true });
            diagnostics.push(...regRes.diagnostics);
            if (regRes.ok && regRes.record) {
              acquiredRecord = regRes.record;
              generationMeta[need.id] = {
                providerId: genRes.provenance.providerId,
                method: genRes.provenance.method,
                prompt: genRes.provenance.prompt,
                seed: genRes.provenance.seed,
              };
            }
          } else {
            diagnostics.push({
              severity: "error",
              code: "generation.validation_failed",
              message: `Generated asset for "${need.id}" failed GLB quality validation.`,
              assetId: genId,
            });
          }
        }
      }

      // 3. Fall back to detailed Blender procedural construction
      if (!acquiredRecord && options.enableProceduralBlender !== false && need.proceduralRecipeHint && blender.available) {
        const procRes = await buildMissingFallbackProcedural(need, blender, options.registry, renderPreviews);
        diagnostics.push(...procRes.diagnostics);
        if (procRes.ok && procRes.record) {
          acquiredRecord = procRes.record;
          generationMeta[need.id] = {
            providerId: "procedural_blender",
            method: `blender_${procRes.blenderVersion ?? "5"}:${need.proceduralRecipeHint}`,
            prompt: need.detailedDescription,
            seed: 11,
          };
        }
      }
    }

    // Re-resolve deterministically against updated registry
    resolution = resolveSceneAssets(brief, options.registry);

    // Run non-destructive processing & quality verification over selected non-V2 assets (and validate V2 entries)
    for (const item of resolution.items) {
      if (!item.selectedAsset) continue;
      const proc = processor.processRecord(item.selectedAsset, options.registry, { preserveOriginal: true });
      diagnostics.push(...proc.diagnostics);
    }

    // Final resolve after processing so manifest references final validated/processed versions & hashes
    resolution = resolveSceneAssets(brief, options.registry);
    const manifest = buildSceneAssetManifest(brief, resolution, { generationMeta, preserveOriginal: true });
    diagnostics.push(...manifest.coverageDiagnostics);

    let manifestPath: string | undefined;
    if (options.manifestDir) {
      manifestPath = path.resolve(options.manifestDir, `${brief.sceneId}.manifest.json`);
      saveManifest(manifest, manifestPath);
    }

    results.push({
      sceneId: brief.sceneId,
      brief,
      resolution,
      manifest,
      manifestPath,
      diagnostics,
    });
  }

  return results;
}
