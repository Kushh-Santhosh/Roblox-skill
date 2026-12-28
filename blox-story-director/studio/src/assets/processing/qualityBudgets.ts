import type { AssetCategory, AssetDiagnostic, AssetQualityReport, QualityBudget } from "../types";

/**
 * Budgets derived from measured V2 library assets (`classroom_real`: 72k tris,
 * `grandma_house_v5`: 7.4k tris, `bookshelf_worn`: 10.1k tris, `prop_bench`: 39.1k tris,
 * `milo_blender`: 168k tris) so Three.js + Remotion `--gl=angle` stays responsive.
 */
export const DEFAULT_QUALITY_BUDGETS: Record<AssetCategory, QualityBudget> = {
  character: {
    maxTrianglesSoft: 180_000,
    maxTrianglesHard: 260_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 25 * 1024 * 1024,
    requireUvs: false,
    requireNormals: true,
    requireBottomCenterOrigin: true,
  },
  environment: {
    maxTrianglesSoft: 120_000,
    maxTrianglesHard: 250_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 45 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: false,
  },
  building: {
    maxTrianglesSoft: 100_000,
    maxTrianglesHard: 200_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 35 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: false,
  },
  furniture: {
    maxTrianglesSoft: 45_000,
    maxTrianglesHard: 90_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 15 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: true,
  },
  prop: {
    maxTrianglesSoft: 25_000,
    maxTrianglesHard: 60_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 12 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: true,
  },
  vegetation: {
    maxTrianglesSoft: 60_000,
    maxTrianglesHard: 140_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 25 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: true,
  },
  texture: {
    maxTrianglesSoft: 0,
    maxTrianglesHard: 0,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 16 * 1024 * 1024,
    requireUvs: false,
    requireNormals: false,
    requireBottomCenterOrigin: false,
  },
  material: {
    maxTrianglesSoft: 0,
    maxTrianglesHard: 0,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 16 * 1024 * 1024,
    requireUvs: false,
    requireNormals: false,
    requireBottomCenterOrigin: false,
  },
  lighting: {
    maxTrianglesSoft: 25_000,
    maxTrianglesHard: 60_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 15 * 1024 * 1024,
    requireUvs: true,
    requireNormals: true,
    requireBottomCenterOrigin: false,
  },
  vfx: {
    maxTrianglesSoft: 30_000,
    maxTrianglesHard: 80_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 15 * 1024 * 1024,
    requireUvs: false,
    requireNormals: false,
    requireBottomCenterOrigin: false,
  },
  audio_visual: {
    maxTrianglesSoft: 15_000,
    maxTrianglesHard: 40_000,
    maxTextureDimension: 2048,
    maxFileSizeBytes: 10 * 1024 * 1024,
    requireUvs: false,
    requireNormals: false,
    requireBottomCenterOrigin: false,
  },
};

export function getBudgetForCategory(category: AssetCategory, override?: Partial<QualityBudget>): QualityBudget {
  return { ...DEFAULT_QUALITY_BUDGETS[category], ...override };
}

export function applyQualityBudgetChecks(
  report: AssetQualityReport,
  category: AssetCategory,
  fileSizeBytes: number,
  override?: Partial<QualityBudget>,
): AssetQualityReport {
  const budget = getBudgetForCategory(category, override);
  const diagnostics: AssetDiagnostic[] = [...report.diagnostics];
  let score = report.score;

  if (report.polyCount > budget.maxTrianglesHard) {
    diagnostics.push({
      severity: "error",
      code: "budget.poly_hard_exceeded",
      message: `Triangle count ${report.polyCount} exceeds hard ${category} budget (${budget.maxTrianglesHard}).`,
      assetId: report.assetId,
    });
    score -= 0.35;
  } else if (budget.maxTrianglesSoft > 0 && report.polyCount > budget.maxTrianglesSoft) {
    diagnostics.push({
      severity: "warning",
      code: "budget.poly_soft_exceeded",
      message: `Triangle count ${report.polyCount} exceeds soft ${category} budget (${budget.maxTrianglesSoft}).`,
      assetId: report.assetId,
    });
    score -= 0.1;
  }

  if (report.textureInfo.maxWidth > budget.maxTextureDimension || report.textureInfo.maxHeight > budget.maxTextureDimension) {
    diagnostics.push({
      severity: "warning",
      code: "budget.texture_dimension",
      message: `Max texture size ${report.textureInfo.maxWidth}x${report.textureInfo.maxHeight} exceeds ${budget.maxTextureDimension}px budget.`,
      assetId: report.assetId,
    });
    score -= 0.1;
  }

  if (fileSizeBytes > budget.maxFileSizeBytes) {
    diagnostics.push({
      severity: "warning",
      code: "budget.file_size",
      message: `File size ${(fileSizeBytes / (1024 * 1024)).toFixed(2)}MB exceeds ${(budget.maxFileSizeBytes / (1024 * 1024)).toFixed(1)}MB budget.`,
      assetId: report.assetId,
    });
    score -= 0.08;
  }

  if (budget.requireUvs && !report.hasUvs && report.meshCount > 0) {
    diagnostics.push({
      severity: "warning",
      code: "quality.missing_uvs",
      message: `Asset "${report.assetId}" has ${report.meshCount} meshes without UV coordinates.`,
      assetId: report.assetId,
    });
    score -= 0.15;
  }

  if (budget.requireNormals && !report.hasNormals && report.meshCount > 0) {
    diagnostics.push({
      severity: "warning",
      code: "quality.missing_normals",
      message: `Asset "${report.assetId}" lacks surface normals.`,
      assetId: report.assetId,
    });
    score -= 0.15;
  }

  if (budget.requireBottomCenterOrigin && report.boundingBox && !report.originGrounded) {
    diagnostics.push({
      severity: "warning",
      code: "quality.origin_not_grounded",
      message: `Asset "${report.assetId}" min.y=${report.boundingBox.min[1].toFixed(3)} is not resting near floor Y=0.`,
      assetId: report.assetId,
    });
    score -= 0.08;
  }

  const hasError = diagnostics.some((d) => d.severity === "error");
  const hasWarning = diagnostics.some((d) => d.severity === "warning");
  return {
    ...report,
    score: Math.max(0, Math.min(1, Number(score.toFixed(3)))),
    status: hasError ? "rejected" : hasWarning ? "warning" : "validated",
    diagnostics,
  };
}
