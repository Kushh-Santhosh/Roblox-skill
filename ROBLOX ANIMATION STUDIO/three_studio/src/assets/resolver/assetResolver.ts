import type { AssetDiagnostic, AssetQualityReport, AssetRecord, AssetSourceKind } from "../types";
import type { AssetRegistry } from "../registry/assetRegistry";
import type { AssetNeedSpec, SceneVisualBrief } from "../../sceneDirector/types";

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export type CandidateScoreBreakdown = {
  semanticRelevance: number;
  visualStyleFit: number;
  categoryMatch: number;
  geometryQuality: number;
  textureQuality: number;
  scaleFit: number;
  formatCompatibility: number;
  rigCompatibility: number;
  licenseCompliance: number;
  performanceFit: number;
  sourcePriorityBonus: number;
};

export type CandidateEvaluation = {
  asset: AssetRecord;
  suitable: boolean;
  totalScore: number;
  breakdown: CandidateScoreBreakdown;
  reasons: readonly string[];
  rejectionReasons: readonly string[];
};

export type UnresolvedFallbackPlan = {
  needId: string;
  strategy: "external_acquisition" | "ai_generation" | "procedural_blender";
  reason: string;
  externalSearchTerms: readonly string[];
  proceduralRecipe?: string;
  generationPrompt?: string;
};

export type ResolvedAssetItem = {
  need: AssetNeedSpec;
  status: "resolved" | "fallback_required";
  selectedAsset?: AssetRecord;
  selectedConfidence: number;
  candidates: readonly CandidateEvaluation[];
  fallbackPlan?: UnresolvedFallbackPlan;
};

export type SceneResolutionResult = {
  sceneId: string;
  items: readonly ResolvedAssetItem[];
  diagnostics: readonly AssetDiagnostic[];
};

const SOURCE_ORDER_DEFAULT: readonly AssetSourceKind[] = [
  "v2_library",
  "procedural_blender",
  "polyhaven",
  "ambientcg",
  "sketchfab",
  "ai_generated",
  "local_custom",
];

function computeSemanticRelevance(need: AssetNeedSpec, rec: AssetRecord): { score: number; matched: string[] } {
  const recTokens = new Set(
    `${rec.id} ${rec.name} ${rec.description} ${rec.tags.join(" ")}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2),
  );
  const matched: string[] = [];
  let hits = 0;
  for (let idx = 0; idx < need.keywords.length; idx++) {
    const kw = need.keywords[idx];
    const parts = kw.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const partialHit = parts.every((p) => recTokens.has(p)) || parts.some((p) => rec.tags.includes(p));
    if (partialHit) {
      // Early keywords and exact phrase/ID matches carry higher weight than generic tails
      const exactBonus = rec.id.toLowerCase().includes(kw.toLowerCase()) || parts.every((p) => recTokens.has(p)) ? 1.0 : 0.75;
      hits += exactBonus * (idx === 0 ? 1.35 : 1.0);
      matched.push(kw);
    }
  }
  let conditionHits = 0;
  for (const cond of need.conditionTags) {
    const c = cond.toLowerCase();
    if (recTokens.has(c) || rec.tags.includes(c)) conditionHits++;
  }
  const kwRatio = need.keywords.length ? hits / need.keywords.length : 0.5;
  const condRatio = need.conditionTags.length ? conditionHits / need.conditionTags.length : 0.5;
  return { score: Math.min(1, kwRatio * 0.78 + condRatio * 0.22), matched };
}

function computeScaleFit(need: AssetNeedSpec, rec: AssetRecord): { score: number; compatible: boolean } {
  if (!need.targetScaleMeters || !rec.boundingBox) return { score: 0.75, compatible: true };
  const targetMax = Math.max(...need.targetScaleMeters, 0.05);
  const actualMax = Math.max(...rec.boundingBox.size, 0.05);
  const ratio = Math.max(targetMax / actualMax, actualMax / targetMax);
  // Tolerate reasonable scaling up to 4x; reject egregious 10x scale category mismatches
  if (ratio > 10) return { score: 0, compatible: false };
  return { score: Math.max(0.2, 1 - Math.log10(ratio) * 0.6), compatible: true };
}

export function evaluateAssetCandidate(
  need: AssetNeedSpec,
  rec: AssetRecord,
  preferredOrder: readonly AssetSourceKind[] = need.preferredSources.length ? need.preferredSources : SOURCE_ORDER_DEFAULT,
): CandidateEvaluation {
  const rejectionReasons: string[] = [];
  const reasons: string[] = [];

  // Hard compatibility gates
  const categoryMatch = rec.category === need.category ? 1 : 0;
  if (categoryMatch === 0) rejectionReasons.push(`Category mismatch (${rec.category} !== ${need.category}).`);

  if (rec.validationStatus === "rejected" || rec.validationStatus === "pending") {
    rejectionReasons.push(`Asset validation status is "${rec.validationStatus}".`);
  }

  const licenseCompliance = !need.requireCommercialLicense || rec.license.commercialUseAllowed ? 1 : 0;
  if (licenseCompliance === 0) {
    rejectionReasons.push(`License "${rec.license.kind}" does not permit commercial usage.`);
  }

  if (need.excludedTags?.some((t) => rec.tags.includes(t.toLowerCase()))) {
    rejectionReasons.push(`Contains excluded tag.`);
  }

  if (need.requiredTags?.length) {
    const hay = `${rec.id} ${rec.name} ${rec.tags.join(" ")}`.toLowerCase();
    const missingReq = need.requiredTags.filter((t) => !hay.includes(t.toLowerCase()));
    if (missingReq.length > 0) {
      rejectionReasons.push(`Missing required tag(s): ${missingReq.join(", ")}.`);
    }
  }

  // Never select an asset simply because a noisy filename happened to contain a partial token; demand semantic + condition alignment
  const semantic = computeSemanticRelevance(need, rec);
  if (semantic.score < 0.25) {
    rejectionReasons.push(`Low semantic relevance (${semantic.score.toFixed(2)} < 0.25).`);
  } else {
    reasons.push(`Semantic keyword matches: ${semantic.matched.join(", ") || "general"}.`);
  }

  // Enforce damaged / abandoned / flickering condition suitability unless explicitly overridden by caller
  const wantsDamaged = need.conditionTags.some((t) => /abandoned|broken|damaged|rusted|flicker/.test(t));
  const hasDamaged = rec.tags.some((t) => /abandoned|broken|damaged|aged|worn|dirty|rusted|flicker/.test(t));
  const isPhysicalDamagedLighting =
    rec.category === "lighting" && need.keywords.some((k) => /flicker|broken|damaged|abandoned|rusted/.test(k));
  const checkConditionGate =
    rec.category === "environment" ||
    rec.category === "building" ||
    rec.category === "furniture" ||
    rec.category === "prop" ||
    isPhysicalDamagedLighting;

  if (wantsDamaged && !hasDamaged && checkConditionGate && !need.allowConditionOverride) {
    rejectionReasons.push(
      `rejection.condition_mismatch: Brief requires abandoned/damaged/flickering ${need.category}, whereas "${rec.name}" (${rec.source}) is clean/unmodified.`,
    );
  }

  let rigCompatibility = 1;
  if (need.requireRig === "r15") {
    if (!rec.rigCompatibility.compatible || rec.rigCompatibility.kind !== "r15") {
      rigCompatibility = 0;
      rejectionReasons.push(`Requires R15 compatible rig (got "${rec.rigCompatibility.kind}").`);
    }
  }

  const scaleEval = computeScaleFit(need, rec);
  if (!scaleEval.compatible) {
    rejectionReasons.push(`Scale mismatch vs target [${need.targetScaleMeters?.join(", ")}]m.`);
  }

  const expectedFormats = need.category === "texture" ? ["png", "jpg", "webp"] : need.category === "lighting" && need.keywords.includes("hdr") ? ["hdr", "glb"] : ["glb", "gltf"];
  const formatCompatibility = expectedFormats.includes(rec.format) ? 1 : rec.format === "glb" ? 0.85 : 0.2;
  if (formatCompatibility < 0.5) rejectionReasons.push(`Format "${rec.format}" unsuitable for ${need.category}.`);

  const qReport: AssetQualityReport | undefined = rec.qualityReport;
  const isImageAsset = rec.format === "hdr" || rec.format === "png" || rec.format === "jpg" || (rec.format as string) === "webp";
  const geometryQuality = isImageAsset
    ? 0.95
    : qReport
      ? (qReport.hasNormals ? 0.65 : 0.3) + (qReport.hasUvs || need.category === "character" ? 0.35 : 0)
      : rec.polyCount > 0
        ? 0.85
        : 0.4;
  const texMin = need.cameraUsage === "close_up" ? 1024 : 512;
  const textureQuality =
    rec.textureInfo.count === 0
      ? (need.category === "character" ? 0.78 : 0.45)
      : rec.textureInfo.maxWidth >= texMin
        ? 1.0
        : 0.65;
  const visualStyleFit = rec.styleTags?.includes("cinematic_roblox") || rec.tags.includes("roblox") ? 1 : 0.72;
  const performanceFit = qReport ? qReport.score : 0.8;

  const prefIdx = preferredOrder.indexOf(rec.source);
  const sourcePriorityBonus = prefIdx >= 0 ? Math.max(0, (preferredOrder.length - prefIdx) / preferredOrder.length) * 0.12 : 0;

  if (reasons.length === 0 && rejectionReasons.length === 0) {
    reasons.push(`Validated ${rec.source} ${rec.category} with score-compatible quality.`);
  }

  const totalScore = Number(
    (
      semantic.score * 0.34 +
      categoryMatch * 0.15 +
      visualStyleFit * 0.08 +
      geometryQuality * 0.11 +
      textureQuality * 0.08 +
      scaleEval.score * 0.06 +
      formatCompatibility * 0.06 +
      rigCompatibility * 0.06 +
      licenseCompliance * 0.03 +
      performanceFit * 0.03 +
      sourcePriorityBonus
    ).toFixed(4),
  );

  const suitable = rejectionReasons.length === 0;
  return {
    asset: rec,
    suitable,
    totalScore: suitable ? totalScore : Math.min(totalScore, 0.25),
    breakdown: {
      semanticRelevance: Number(semantic.score.toFixed(3)),
      visualStyleFit,
      categoryMatch,
      geometryQuality: Number(geometryQuality.toFixed(3)),
      textureQuality,
      scaleFit: Number(scaleEval.score.toFixed(3)),
      formatCompatibility,
      rigCompatibility,
      licenseCompliance,
      performanceFit: Number(performanceFit.toFixed(3)),
      sourcePriorityBonus: Number(sourcePriorityBonus.toFixed(3)),
    },
    reasons,
    rejectionReasons,
  };
}

export function resolveSceneAssets(
  brief: SceneVisualBrief,
  registry: AssetRegistry,
  options: { maxCandidatesPerNeed?: number } = {},
): SceneResolutionResult {
  const maxCand = options.maxCandidatesPerNeed ?? 5;
  const allAssets = registry.list();
  const diagnostics: AssetDiagnostic[] = [];
  const items: ResolvedAssetItem[] = [];

  for (const need of brief.requirements) {
    const evaluated = allAssets
      .filter((a) => a.category === need.category || (need.category === "lighting" && a.category === "texture" && a.format === "hdr"))
      .map((rec) => evaluateAssetCandidate(need, rec))
      .sort((a, b) => Number(b.suitable) - Number(a.suitable) || b.totalScore - a.totalScore || stable(a.asset.id, b.asset.id));

    const best = evaluated.find((e) => e.suitable);
    if (best) {
      items.push({
        need,
        status: "resolved",
        selectedAsset: best.asset,
        selectedConfidence: Math.min(1, best.totalScore),
        candidates: evaluated.slice(0, maxCand),
      });
    } else {
      const nextPreferred = need.preferredSources.find((s) => s !== "v2_library") ?? "procedural_blender";
      const strategy: UnresolvedFallbackPlan["strategy"] = need.proceduralRecipeHint
        ? "procedural_blender"
        : nextPreferred === "ai_generated"
          ? "ai_generation"
          : "external_acquisition";
      diagnostics.push({
        severity: "info",
        code: "resolver.fallback_needed",
        message: `No suitable registry asset found for "${need.name}" (${need.id}); planning "${strategy}".`,
        assetId: need.id,
      });
      items.push({
        need,
        status: "fallback_required",
        selectedConfidence: 0,
        candidates: evaluated.slice(0, maxCand),
        fallbackPlan: {
          needId: need.id,
          strategy,
          reason: evaluated[0]?.rejectionReasons.join(" ") || `No registered asset matched category=${need.category}.`,
          externalSearchTerms: need.keywords,
          proceduralRecipe: need.proceduralRecipeHint,
          generationPrompt: need.generationPrompt ?? need.detailedDescription,
        },
      });
    }
  }

  return {
    sceneId: brief.sceneId,
    items,
    diagnostics,
  };
}
