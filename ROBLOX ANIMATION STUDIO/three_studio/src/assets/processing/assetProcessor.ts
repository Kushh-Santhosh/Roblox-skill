import { execFileSync } from "node:child_process";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type {
  AssetDiagnostic,
  AssetQualityReport,
  AssetRecord,
  QualityBudget,
} from "../types";
import type { AssetRegistry } from "../registry/assetRegistry";
import { resolveBlenderBinary } from "../procedural/blenderRunner";
import {
  buildGlbQualityReport,
  buildGltfQualityReport,
  readImageDimensions,
  resolveSafeRelativeAssetPath,
  sha256File,
} from "./glbInspector";
import { applyQualityBudgetChecks } from "./qualityBudgets";

export type ProcessAssetOptions = {
  rootDir?: string;
  processedRoot?: string;
  targetVersion?: string;
  budgetOverride?: Partial<QualityBudget>;
  preserveOriginal?: boolean;
  gltfMode?: "auto" | "convert_to_glb" | "preserve_tree";
};

export type ProcessAssetResult = {
  ok: boolean;
  record?: AssetRecord;
  report?: AssetQualityReport;
  processedFilePath?: string;
  reusedProcessedCache?: boolean;
  diagnostics: readonly AssetDiagnostic[];
};

/**
 * Non-destructive asset processing & validation pipeline.
 * Preserves `originalFilePath`, validates GLB / image / HDR assets against measured
 * category budgets, computes SHA-256 content hashes, writes versioned processed copies,
 * and updates the AssetRegistry with a full quality report.
 */
export class AssetProcessor {
  private readonly rootDir: string;
  private readonly processedRoot: string;

  constructor(options: { rootDir?: string; processedRoot?: string } = {}) {
    this.rootDir = options.rootDir ?? process.cwd();
    this.processedRoot = options.processedRoot ?? path.resolve(this.rootDir, "public/assets_6c/processed");
  }

  processRecord(
    record: AssetRecord,
    registry?: AssetRegistry,
    options: ProcessAssetOptions = {},
  ): ProcessAssetResult {
    const diagnostics: AssetDiagnostic[] = [];
    const sourceRel = record.originalFilePath ?? record.filePath;
    const sourceAbs = path.resolve(this.rootDir, sourceRel);

    if (!fs.existsSync(sourceAbs)) {
      diagnostics.push({
        severity: "error",
        code: "processing.source_missing",
        message: `Source asset file does not exist: ${sourceAbs}`,
        assetId: record.id,
      });
      return { ok: false, diagnostics };
    }

    const version = options.targetVersion ?? record.version ?? "1.0.0";
    const fileSizeBytes = fs.statSync(sourceAbs).size;
    let sourceHash = sha256File(sourceAbs);

    let report: AssetQualityReport;
    let processedRecord: AssetRecord;
    let gltfDependencies: readonly string[] = [];

    if (record.format === "glb") {
      const glbRes = buildGlbQualityReport(sourceAbs, record.id, record.category, record.license, options.budgetOverride);
      report = glbRes.report;
      if (!glbRes.inspection.valid) {
        diagnostics.push(...report.diagnostics);
        return { ok: false, report, diagnostics };
      }

      processedRecord = {
        ...record,
        originalFilePath: sourceRel,
        polyCount: glbRes.inspection.polyCount,
        textureInfo: glbRes.inspection.textureInfo,
        boundingBox: glbRes.inspection.boundingBox,
        materials: glbRes.inspection.materialSummary,
        rigCompatibility: glbRes.inspection.rigCompatibility,
        origin: glbRes.inspection.originGrounded ? "bottom_center" : record.origin,
        contentHash: sourceHash,
        version,
        validationStatus: report.status,
        qualityReport: report,
      };
    } else if (record.format === "gltf") {
      const gltfRes = buildGltfQualityReport(sourceAbs, record.id, record.category, record.license, options.budgetOverride);
      report = gltfRes.report;
      if (!gltfRes.inspection.valid) {
        diagnostics.push(...report.diagnostics);
        return { ok: false, report, diagnostics };
      }
      sourceHash = gltfRes.inspection.contentHash;
      gltfDependencies = gltfRes.inspection.dependencies ?? [];
      processedRecord = {
        ...record,
        originalFilePath: sourceRel,
        polyCount: gltfRes.inspection.polyCount,
        textureInfo: gltfRes.inspection.textureInfo,
        boundingBox: gltfRes.inspection.boundingBox,
        materials: gltfRes.inspection.materialSummary,
        rigCompatibility: gltfRes.inspection.rigCompatibility,
        origin: gltfRes.inspection.originGrounded ? "bottom_center" : record.origin,
        contentHash: sourceHash,
        version,
        validationStatus: report.status,
        qualityReport: report,
      };
    } else if (record.format === "png" || record.format === "jpg" || record.format === "hdr" || (record.format as string) === "webp") {
      const dims = readImageDimensions(fs.readFileSync(sourceAbs));
      if (!dims) {
        diagnostics.push({
          severity: "error",
          code: "processing.invalid_image",
          message: `Asset "${record.id}" failed ${record.format.toUpperCase()} header validation.`,
          assetId: record.id,
        });
        return { ok: false, diagnostics };
      }
      const texInfo = {
        ...record.textureInfo,
        count: Math.max(1, record.textureInfo.count),
        maxWidth: dims.width,
        maxHeight: dims.height,
      };
      const baseReport: AssetQualityReport = {
        assetId: record.id,
        status: "validated",
        score: 1.0,
        measuredAtHash: sourceHash,
        polyCount: 0,
        meshCount: 0,
        vertexCount: 0,
        textureInfo: texInfo,
        materialSummary: record.materials,
        hasUvs: false,
        hasNormals: false,
        hasBrokenNormals: false,
        originGrounded: false,
        licenseCompliant: record.license.kind !== "unknown",
        renderingCompatible: true,
        diagnostics: [],
      };
      report = applyQualityBudgetChecks(baseReport, record.category, fileSizeBytes, options.budgetOverride);
      processedRecord = {
        ...record,
        originalFilePath: sourceRel,
        textureInfo: texInfo,
        contentHash: sourceHash,
        version,
        validationStatus: report.status,
        qualityReport: report,
      };
    } else {
      diagnostics.push({
        severity: "error",
        code: "processing.unsupported_format",
        message: `Format "${record.format}" is not supported by automated processing.`,
        assetId: record.id,
      });
      return { ok: false, diagnostics };
    }

    // Store non-destructive versioned copy under processedRoot (never overwriting original source files)
    const preserveOriginal = options.preserveOriginal ?? true;
    let processedAbs = sourceAbs;
    let reusedProcessedCache = false;

    if (preserveOriginal && !sourceRel.startsWith("public/v2/")) {
      const safeId = record.id.replace(/[^a-zA-Z0-9._-]+/g, "_");
      const safeVer = version.replace(/[^a-zA-Z0-9._-]+/g, "_");
      const targetDir = path.join(this.processedRoot, safeId, safeVer);
      fs.mkdirSync(targetDir, { recursive: true });

      if (record.format === "gltf") {
        const gltfMode = options.gltfMode ?? "auto";
        const blenderBin = gltfMode === "preserve_tree" ? null : resolveBlenderBinary();
        const builderScript = path.resolve(this.rootDir, "scripts/procedural_6c_builder.py");
        const canConvertWithBlender = Boolean(blenderBin && fs.existsSync(builderScript));

        if (gltfMode === "convert_to_glb" && !canConvertWithBlender) {
          diagnostics.push({
            severity: "error",
            code: "processing.blender_unavailable",
            message: `Cannot convert glTF "${record.id}" to GLB because Blender binary or builder script was not found.`,
            assetId: record.id,
          });
          return { ok: false, report, diagnostics };
        }

        if (canConvertWithBlender && blenderBin) {
          processedAbs = path.join(targetDir, `${safeId}.glb`);
          const stampPath = `${processedAbs}.sourcehash`;
          if (fs.existsSync(processedAbs) && fs.existsSync(stampPath) && fs.readFileSync(stampPath, "utf8").trim() === sourceHash) {
            reusedProcessedCache = true;
          } else {
            const tmpGlb = `${processedAbs}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp.glb`;
            try {
              execFileSync(
                blenderBin,
                [
                  "--background",
                  "--python",
                  builderScript,
                  "--",
                  "--convert-gltf",
                  sourceAbs,
                  "--out",
                  tmpGlb,
                ],
                { cwd: this.rootDir, encoding: "utf8", timeout: 90_000, maxBuffer: 4 * 1024 * 1024 },
              );
              if (!fs.existsSync(tmpGlb)) {
                throw new Error("Blender completed without producing output GLB.");
              }
              fs.renameSync(tmpGlb, processedAbs);
              fs.writeFileSync(stampPath, sourceHash, "utf8");
            } catch (err) {
              if (fs.existsSync(tmpGlb)) {
                try {
                  fs.unlinkSync(tmpGlb);
                } catch {
                  // Ignore temp cleanup
                }
              }
              diagnostics.push({
                severity: "error",
                code: "processing.gltf_conversion_failed",
                message: `Failed converting glTF "${record.id}" to self-contained GLB: ${err instanceof Error ? err.message : String(err)}`,
                assetId: record.id,
              });
              return { ok: false, report, diagnostics };
            }
          }

          const convertedRes = buildGlbQualityReport(processedAbs, record.id, record.category, record.license, options.budgetOverride);
          report = convertedRes.report;
          if (!convertedRes.inspection.valid) {
            diagnostics.push(...report.diagnostics);
            return { ok: false, report, processedFilePath: processedAbs, diagnostics };
          }
          const relProcessed = path.relative(this.rootDir, processedAbs).split(path.sep).join("/");
          processedRecord = {
            ...processedRecord,
            format: "glb",
            filePath: relProcessed,
            polyCount: convertedRes.inspection.polyCount,
            textureInfo: convertedRes.inspection.textureInfo,
            boundingBox: convertedRes.inspection.boundingBox,
            materials: convertedRes.inspection.materialSummary,
            rigCompatibility: convertedRes.inspection.rigCompatibility,
            origin: convertedRes.inspection.originGrounded ? "bottom_center" : processedRecord.origin,
            contentHash: convertedRes.inspection.contentHash,
            qualityReport: report,
            metadata: {
              ...processedRecord.metadata,
              processedFromHash: sourceHash,
              processedFromFormat: "gltf",
              preservedDependenciesCount: gltfDependencies.length,
            },
          };
        } else {
          // Preserve complete validated glTF dependency directory with safe relative paths
          const sourceDir = path.dirname(sourceAbs);
          processedAbs = path.join(targetDir, `${safeId}.gltf`);
          const stampPath = `${processedAbs}.sourcehash`;
          const allExist = fs.existsSync(processedAbs) && gltfDependencies.every((d) => {
            const safe = resolveSafeRelativeAssetPath(targetDir, d);
            return safe.ok && fs.existsSync(safe.absPath);
          });
          if (allExist && fs.existsSync(stampPath) && fs.readFileSync(stampPath, "utf8").trim() === sourceHash) {
            reusedProcessedCache = true;
          } else {
            for (const depRel of gltfDependencies) {
              const safeSrc = resolveSafeRelativeAssetPath(sourceDir, depRel);
              const safeDst = resolveSafeRelativeAssetPath(targetDir, depRel);
              if (!safeSrc.ok || !safeDst.ok) {
                diagnostics.push({ severity: "error", code: "processing.unsafe_gltf_dep", message: `Unsafe glTF dependency path: ${depRel}`, assetId: record.id });
                return { ok: false, report, diagnostics };
              }
              fs.mkdirSync(path.dirname(safeDst.absPath), { recursive: true });
              const depTmp = `${safeDst.absPath}.${process.pid}.tmp`;
              fs.copyFileSync(safeSrc.absPath, depTmp);
              fs.renameSync(depTmp, safeDst.absPath);
            }
            const mainTmp = `${processedAbs}.${process.pid}.tmp`;
            fs.copyFileSync(sourceAbs, mainTmp);
            fs.renameSync(mainTmp, processedAbs);
            fs.writeFileSync(stampPath, sourceHash, "utf8");
          }

          const verifyTree = buildGltfQualityReport(processedAbs, record.id, record.category, record.license, options.budgetOverride);
          report = verifyTree.report;
          if (!verifyTree.inspection.valid) {
            diagnostics.push(...report.diagnostics);
            return { ok: false, report, processedFilePath: processedAbs, diagnostics };
          }
          const relProcessed = path.relative(this.rootDir, processedAbs).split(path.sep).join("/");
          processedRecord = {
            ...processedRecord,
            format: "gltf",
            filePath: relProcessed,
            contentHash: verifyTree.inspection.contentHash,
            qualityReport: report,
            metadata: {
              ...processedRecord.metadata,
              processedFromHash: sourceHash,
              processedFromFormat: "gltf",
              preservedDependenciesCount: gltfDependencies.length,
            },
          };
        }
      } else {
        const ext = path.extname(sourceAbs);
        processedAbs = path.join(targetDir, `${safeId}${ext}`);
        if (fs.existsSync(processedAbs) && sha256File(processedAbs) === sourceHash) {
          reusedProcessedCache = true;
        } else {
          const tmp = `${processedAbs}.${process.pid}.tmp`;
          fs.copyFileSync(sourceAbs, tmp);
          fs.renameSync(tmp, processedAbs);
        }
        const relProcessed = path.relative(this.rootDir, processedAbs).split(path.sep).join("/");
        processedRecord = {
          ...processedRecord,
          filePath: relProcessed,
          metadata: {
            ...processedRecord.metadata,
            processedFromHash: sourceHash,
          },
        };
      }
    }

    diagnostics.push(...report.diagnostics);
    if (report.status === "rejected") {
      return { ok: false, record: processedRecord, report, processedFilePath: processedAbs, diagnostics };
    }

    if (registry) {
      registry.register(processedRecord, { overwrite: true, allowDuplicateHash: true });
    }

    return {
      ok: true,
      record: processedRecord,
      report,
      processedFilePath: processedAbs,
      reusedProcessedCache,
      diagnostics,
    };
  }
}
