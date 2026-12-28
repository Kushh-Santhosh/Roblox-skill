import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type {
  AssetCategory,
  AssetDiagnostic,
  AssetFormat,
  AssetLicenseKind,
  AssetQualityReport,
  AssetSourceKind,
  AssetValidationStatus,
} from "../types";
import { inspectGltfFile, sha256File } from "../processing/glbInspector";
import type { AssetNeedSpec, LightingAtmosphereSpec, SceneVisualBrief } from "../../sceneDirector/types";
import type { SceneResolutionResult } from "../resolver/assetResolver";

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export type AssetManifestEntry = {
  needId: string;
  needName: string;
  category: AssetCategory;
  quantity: number;
  selectedAssetId: string | null;
  assetVersion: string | null;
  source: AssetSourceKind | null;
  licenseKind?: AssetLicenseKind | null;
  sourceUrl?: string | null;
  format: AssetFormat | null;
  filePath: string | null;
  originalFilePath?: string | null;
  previewPath?: string | null;
  contentHash: string | null;
  resolutionConfidence: number;
  processingSettings: {
    polyBudgetMax?: number;
    textureMaxPx: number;
    preserveOriginal: boolean;
  };
  generationSettings?: {
    providerId: string;
    method: string;
    prompt: string;
    seed?: number;
  };
  validationStatus: AssetValidationStatus | "unresolved";
  qualityScore?: number;
  diagnostics: readonly AssetDiagnostic[];
};

export type SceneAssetManifest = {
  schemaVersion: "1.0.0";
  manifestId: string;
  storyId: string;
  sceneId: string;
  manifestHash: string;
  environmentType: string;
  visualMood: string;
  lightingAndAtmosphere?: LightingAtmosphereSpec;
  requiredCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  coveragePassed: boolean;
  entries: readonly AssetManifestEntry[];
  coverageDiagnostics: readonly AssetDiagnostic[];
};

export function evaluateSceneCoverage(
  brief: SceneVisualBrief,
  entries: readonly AssetManifestEntry[],
): { passed: boolean; diagnostics: AssetDiagnostic[] } {
  const diagnostics: AssetDiagnostic[] = [];
  const heroNeeds = brief.requirements.filter((r) => r.priority === "hero");
  for (const hero of heroNeeds) {
    const entry = entries.find((e) => e.needId === hero.id);
    if (!entry || !entry.selectedAssetId) {
      diagnostics.push({
        severity: "error",
        code: "coverage.missing_hero_asset",
        message: `Hero requirement "${hero.name}" (${hero.id}) has no resolved asset.`,
        assetId: hero.id,
      });
    } else if (entry.validationStatus === "rejected") {
      diagnostics.push({
        severity: "error",
        code: "coverage.rejected_hero_asset",
        message: `Hero asset "${entry.selectedAssetId}" failed validation.`,
        assetId: hero.id,
      });
    }
  }

  const envEntry = entries.find((e) => e.category === "environment" || e.category === "building");
  if (!envEntry || !envEntry.selectedAssetId) {
    diagnostics.push({
      severity: "error",
      code: "coverage.empty_placeholder_environment",
      message: `Scene "${brief.sceneId}" lacks a resolved environment or architectural set.`,
      assetId: brief.sceneId,
    });
  }

  return {
    passed: !diagnostics.some((d) => d.severity === "error"),
    diagnostics,
  };
}

export function canonicalManifestPayload(
  input: Pick<
    SceneAssetManifest,
    "storyId" | "sceneId" | "environmentType" | "visualMood" | "lightingAndAtmosphere" | "coveragePassed" | "entries"
  >,
): string {
  const sortedEntries = [...input.entries]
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
  return JSON.stringify({
    storyId: input.storyId,
    sceneId: input.sceneId,
    environmentType: input.environmentType,
    visualMood: input.visualMood,
    lightingAndAtmosphere: input.lightingAndAtmosphere ?? null,
    coveragePassed: Boolean(input.coveragePassed),
    entries: sortedEntries,
  });
}

export function computeManifestHash(
  manifest: Pick<
    SceneAssetManifest,
    "storyId" | "sceneId" | "environmentType" | "visualMood" | "lightingAndAtmosphere" | "coveragePassed" | "entries"
  >,
): string {
  return crypto.createHash("sha256").update(canonicalManifestPayload(manifest)).digest("hex");
}

export function buildSceneAssetManifest(
  brief: SceneVisualBrief,
  resolution: SceneResolutionResult,
  options: {
    generationMeta?: Readonly<Record<string, AssetManifestEntry["generationSettings"]>>;
    preserveOriginal?: boolean;
  } = {},
): SceneAssetManifest {
  const entries: AssetManifestEntry[] = resolution.items
    .map((item): AssetManifestEntry => {
      const a = item.selectedAsset;
      const report: AssetQualityReport | undefined = a?.qualityReport;
      const derivedGenerationSettings: AssetManifestEntry["generationSettings"] | undefined =
        options.generationMeta?.[item.need.id] ??
        (a?.metadata && typeof a.metadata.providerId === "string" && typeof a.metadata.method === "string"
          ? {
              providerId: String(a.metadata.providerId),
              method: String(a.metadata.method),
              prompt: String(a.metadata.prompt ?? a.description),
              ...(typeof a.metadata.seed === "number" ? { seed: a.metadata.seed } : {}),
            }
          : undefined);
      return {
        needId: item.need.id,
        needName: item.need.name,
        category: item.need.category,
        quantity: item.need.quantity,
        selectedAssetId: a?.id ?? null,
        assetVersion: a?.version ?? null,
        source: a?.source ?? null,
        licenseKind: a?.license?.kind ?? null,
        sourceUrl: a?.sourceUrl ?? null,
        format: a?.format ?? null,
        filePath: a?.filePath ?? null,
        originalFilePath: a?.originalFilePath ?? null,
        previewPath: a?.previewPath ?? null,
        contentHash: a?.contentHash ?? null,
        resolutionConfidence: Number(item.selectedConfidence.toFixed(3)),
        processingSettings: {
          polyBudgetMax: report?.polyCount,
          textureMaxPx: brief.cameraRequirements.minimumHeroTexPx,
          preserveOriginal: options.preserveOriginal ?? true,
        },
        generationSettings: derivedGenerationSettings,
        validationStatus: a?.validationStatus ?? "unresolved",
        qualityScore: report?.score,
        diagnostics: report?.diagnostics ?? [],
      };
    })
    .sort((x, y) => stable(x.needId, y.needId));

  const coverage = evaluateSceneCoverage(brief, entries);
  const manifestHash = computeManifestHash({
    storyId: brief.storyId,
    sceneId: brief.sceneId,
    environmentType: brief.environmentType,
    visualMood: brief.visualMood,
    lightingAndAtmosphere: brief.lightingAndAtmosphere,
    coveragePassed: coverage.passed,
    entries,
  });
  const manifestId = `${brief.sceneId}_manifest_${manifestHash.slice(0, 12)}`;
  const resolvedCount = entries.filter((e) => e.selectedAssetId !== null).length;

  return {
    schemaVersion: "1.0.0",
    manifestId,
    storyId: brief.storyId,
    sceneId: brief.sceneId,
    manifestHash,
    environmentType: brief.environmentType,
    visualMood: brief.visualMood,
    lightingAndAtmosphere: brief.lightingAndAtmosphere,
    requiredCount: entries.length,
    resolvedCount,
    unresolvedCount: entries.length - resolvedCount,
    coveragePassed: coverage.passed,
    entries,
    coverageDiagnostics: coverage.diagnostics,
  };
}

export function saveManifest(manifest: SceneAssetManifest, filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    fs.renameSync(tmp, filePath);
  } finally {
    if (fs.existsSync(tmp)) {
      try {
        fs.unlinkSync(tmp);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

export function loadManifest(filePath: string): SceneAssetManifest {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as SceneAssetManifest;
}

export function verifyManifestReproducibility(a: SceneAssetManifest, b: SceneAssetManifest): boolean {
  return a.manifestId === b.manifestId && a.manifestHash === b.manifestHash && JSON.stringify(a.entries) === JSON.stringify(b.entries);
}

export type ManifestSelfHashResult = {
  valid: boolean;
  expectedManifestHash: string;
  actualManifestHash: string;
  expectedManifestId: string;
  actualManifestId: string;
  diagnostics: readonly AssetDiagnostic[];
};

export function verifyManifestSelfHash(manifest: SceneAssetManifest): ManifestSelfHashResult {
  const diagnostics: AssetDiagnostic[] = [];
  const expectedManifestHash = computeManifestHash(manifest);
  const expectedManifestId = `${manifest.sceneId}_manifest_${expectedManifestHash.slice(0, 12)}`;
  const hashMatches = manifest.manifestHash === expectedManifestHash;
  const idMatches = manifest.manifestId === expectedManifestId;

  if (!hashMatches) {
    diagnostics.push({
      severity: "error",
      code: "manifest.metadata_hash_mismatch",
      message: `Manifest metadata hash mismatch: stored ${manifest.manifestHash}, recomputed ${expectedManifestHash}.`,
      assetId: manifest.manifestId,
    });
  } else if (!idMatches) {
    diagnostics.push({
      severity: "error",
      code: "manifest.metadata_id_mismatch",
      message: `Manifest ID mismatch: stored "${manifest.manifestId}", expected "${expectedManifestId}".`,
      assetId: manifest.manifestId,
    });
  }

  return {
    valid: hashMatches && idMatches,
    expectedManifestHash,
    actualManifestHash: manifest.manifestHash,
    expectedManifestId,
    actualManifestId: manifest.manifestId,
    diagnostics,
  };
}

export type ManifestDiskVerificationResult = {
  ok: boolean;
  manifestHashValid: boolean;
  expectedManifestHash?: string;
  actualManifestHash?: string;
  checkedCount: number;
  mismatches: readonly {
    kind?: "manifest_metadata" | "asset_file";
    needId: string;
    assetId: string | null;
    filePath: string | null;
    reason: string;
  }[];
  diagnostics: readonly AssetDiagnostic[];
};

/**
 * Verifies both standalone manifest metadata integrity (`manifestHash` recomputed against
 * canonical manifest fields) and every entry's on-disk asset SHA-256 hash.
 */
export function verifyManifestDiskIntegrity(
  manifest: SceneAssetManifest,
  rootDir = process.cwd(),
): ManifestDiskVerificationResult {
  const mismatches: {
    kind?: "manifest_metadata" | "asset_file";
    needId: string;
    assetId: string | null;
    filePath: string | null;
    reason: string;
  }[] = [];
  const diagnostics: AssetDiagnostic[] = [];
  let checkedCount = 0;

  const selfCheck = verifyManifestSelfHash(manifest);
  if (!selfCheck.valid) {
    diagnostics.push(...selfCheck.diagnostics);
    mismatches.push({
      kind: "manifest_metadata",
      needId: "__manifest__",
      assetId: manifest.manifestId,
      filePath: null,
      reason: selfCheck.diagnostics.map((d) => d.message).join("; "),
    });
  }

  for (const entry of manifest.entries) {
    if (!entry.selectedAssetId || !entry.filePath) {
      mismatches.push({
        kind: "asset_file",
        needId: entry.needId,
        assetId: entry.selectedAssetId,
        filePath: entry.filePath,
        reason: "Unresolved manifest entry has no filePath.",
      });
      diagnostics.push({
        severity: "error",
        code: "manifest.unresolved_entry",
        message: `Manifest entry "${entry.needId}" is unresolved.`,
        assetId: entry.needId,
      });
      continue;
    }

    const abs = path.resolve(rootDir, entry.filePath);
    checkedCount++;
    if (!fs.existsSync(abs)) {
      mismatches.push({
        kind: "asset_file",
        needId: entry.needId,
        assetId: entry.selectedAssetId,
        filePath: entry.filePath,
        reason: `Manifest file missing on disk: ${abs}`,
      });
      diagnostics.push({
        severity: "error",
        code: "manifest.missing_disk_file",
        message: `Asset file missing on disk for "${entry.needId}": ${entry.filePath}`,
        assetId: entry.selectedAssetId,
      });
      continue;
    }

    if (entry.contentHash) {
      const actualHash =
        entry.format === "gltf" || abs.toLowerCase().endsWith(".gltf")
          ? inspectGltfFile(abs, entry.selectedAssetId ?? entry.needId).contentHash
          : sha256File(abs);
      if (actualHash !== entry.contentHash) {
        mismatches.push({
          kind: "asset_file",
          needId: entry.needId,
          assetId: entry.selectedAssetId,
          filePath: entry.filePath,
          reason: `SHA-256 mismatch (expected ${entry.contentHash}, actual ${actualHash}).`,
        });
        diagnostics.push({
          severity: "error",
          code: "manifest.hash_mismatch",
          message: `SHA-256 integrity mismatch for "${entry.selectedAssetId}" at ${entry.filePath}.`,
          assetId: entry.selectedAssetId,
        });
      }
    }
  }

  return {
    ok: selfCheck.valid && mismatches.length === 0,
    manifestHashValid: selfCheck.valid,
    expectedManifestHash: selfCheck.expectedManifestHash,
    actualManifestHash: selfCheck.actualManifestHash,
    checkedCount,
    mismatches,
    diagnostics,
  };
}
