import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { AssetDiagnostic, AssetRecord } from "../types";
import type { AssetRegistry } from "../registry/assetRegistry";
import { inspectGlbFile, readImageDimensions, sha256File } from "../processing/glbInspector";
import { DEFAULT_ACQUISITION_POLICY, validateExternalLicense } from "./licenseValidator";
import type { AcquisitionPolicy, AcquisitionResult, ExternalAssetCandidate } from "./types";
import {
  TRUSTED_ACQUISITION_HOSTS,
  SecureHttpClient,
  assertNoUnpinnedTransportOverride,
  isApprovedHost,
  isNonPublicIp,
  validateSafeProjectPath,
  type ControlledTransportFactory,
} from "./secureHttpClient";

export { isNonPublicIp };

export function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "asset";
}

function validateFileContent(filePath: string, expectedFormat: string): { valid: boolean; reason?: string; maxWidth?: number; maxHeight?: number } {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 16) return { valid: false, reason: "Downloaded file is empty or truncated." };

  const headAscii = buf.subarray(0, Math.min(256, buf.length)).toString("utf8").trimStart().toLowerCase();
  if (headAscii.startsWith("<!doctype") || headAscii.startsWith("<html") || headAscii.startsWith("<script")) {
    return { valid: false, reason: "Rejected HTML/script payload masquerading as asset file." };
  }

  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".glb") {
    const res = inspectGlbFile(filePath);
    return res.valid ? { valid: true } : { valid: false, reason: res.diagnostics.map((d) => d.message).join("; ") };
  }
  if (ext === ".gltf") {
    try {
      const parsed = JSON.parse(buf.toString("utf8"));
      if (!parsed || typeof parsed !== "object" || !parsed.asset?.version) {
        return { valid: false, reason: "Invalid glTF JSON header." };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "Malformed glTF JSON payload." };
    }
  }
  if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".hdr" || ext === ".webp") {
    const dims = readImageDimensions(buf);
    if (!dims) return { valid: false, reason: `Unrecognized or corrupt image file (${expectedFormat}).` };
    return { valid: true, maxWidth: dims.width, maxHeight: dims.height };
  }
  if (ext === ".bin") {
    return { valid: true };
  }
  return { valid: false, reason: `Unsupported file extension "${ext}".` };
}

function assertClientMeetsAcquisitionSecurityContract(client: SecureHttpClient): void {
  if (client.policy.requireHttps === false) {
    throw new Error("SecurityError: Acquisition client must require HTTPS.");
  }
  if (client.policy.allowIpLiterals) {
    throw new Error("SecurityError: Acquisition client cannot allow direct IP-literal URLs.");
  }
  if (client.policy.allowLoopbackForConfiguredHosts || client.policy.allowNonPublicIpForConfiguredHosts) {
    throw new Error("SecurityError: Acquisition client cannot permit non-public or loopback IPs.");
  }
  for (const h of client.policy.allowedHosts) {
    if (!isApprovedHost(h, TRUSTED_ACQUISITION_HOSTS)) {
      throw new Error(`SecurityError: Acquisition client host "${h}" is outside TRUSTED_ACQUISITION_HOSTS.`);
    }
  }
}

export class ExternalAcquisitionManager {
  private readonly policy: AcquisitionPolicy;
  private readonly rootDir: string;
  private readonly client: SecureHttpClient;

  constructor(
    options: {
      policy?: Partial<AcquisitionPolicy>;
      rootDir?: string;
      client?: SecureHttpClient;
      transport?: ControlledTransportFactory;
    } = {},
  ) {
    assertNoUnpinnedTransportOverride(options);
    this.policy = { ...DEFAULT_ACQUISITION_POLICY, ...options.policy };
    this.rootDir = options.rootDir ?? process.cwd();
    if (options.client) {
      assertClientMeetsAcquisitionSecurityContract(options.client);
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        {
          allowedHosts: TRUSTED_ACQUISITION_HOSTS,
          requireHttps: true,
          allowIpLiterals: false,
          maxRedirects: 5,
          timeoutMs: 30_000,
          maxBytes: this.policy.maxDownloadBytes,
        },
        options.transport,
      );
    }
  }

  async acquire(candidate: ExternalAssetCandidate, registry: AssetRegistry): Promise<AcquisitionResult> {
    const diagnostics: AssetDiagnostic[] = [];
    const licenseCheck = validateExternalLicense(candidate.license, this.policy, candidate.externalId);
    diagnostics.push(...licenseCheck.diagnostics);
    if (!licenseCheck.valid) {
      return { ok: false, fromCache: false, diagnostics };
    }

    // Keep Sketchfab search-only; never permit direct downloads from non-allowlisted third-party sources
    if (candidate.source === "sketchfab") {
      diagnostics.push({
        severity: "error",
        code: "acquisition.source_not_downloadable",
        message: "Sketchfab is search-only under trusted acquisition policy; direct downloads are prohibited.",
        assetId: candidate.externalId,
      });
      return { ok: false, fromCache: false, diagnostics };
    }

    if (candidate.requiresCredentials || !candidate.downloadUrl) {
      diagnostics.push({
        severity: "error",
        code: candidate.requiresCredentials ? "acquisition.credentials_required" : "acquisition.missing_download_url",
        message: candidate.requiresCredentials
          ? `Source "${candidate.source}" requires valid credentials (not bypassed).`
          : `Candidate "${candidate.externalId}" has no direct permitted download URL.`,
        assetId: candidate.externalId,
      });
      return { ok: false, fromCache: false, diagnostics };
    }

    // Check existing registry entry by ID AND verify disk SHA-256 integrity before hitting cache
    const existingById = registry.get(candidate.externalId);
    let cacheOverwrite = false;
    if (existingById) {
      const cachedAbs = validateSafeProjectPath(this.rootDir, existingById.filePath);
      if (fs.existsSync(cachedAbs)) {
        const assetFolderCached = path.dirname(cachedAbs);
        const primaryHash = sha256File(cachedAbs);
        const companionList = candidate.companionFiles ? Object.keys(candidate.companionFiles) : [];
        let companionsOk = true;
        const compHashes: string[] = [];
        for (const rel of companionList) {
          const safeComp = validateSafeProjectPath(assetFolderCached, rel);
          if (!fs.existsSync(safeComp)) {
            companionsOk = false;
            break;
          }
          compHashes.push(sha256File(safeComp));
        }
        const computedHash = compHashes.length
          ? crypto.createHash("sha256").update([primaryHash, ...compHashes].join(":")).digest("hex")
          : primaryHash;
        if (companionsOk && computedHash === existingById.contentHash) {
          return {
            ok: true,
            fromCache: true,
            record: existingById,
            filePath: cachedAbs,
            diagnostics: [{ severity: "info", code: "acquisition.cache_hit", message: `Reused verified cached asset "${existingById.id}".`, assetId: existingById.id }],
          };
        }
        cacheOverwrite = true;
        diagnostics.push({
          severity: "warning",
          code: "acquisition.cache_hash_mismatch",
          message: `Cached file for "${existingById.id}" failed SHA-256 verification on disk; reacquiring from source.`,
          assetId: existingById.id,
        });
        try {
          fs.unlinkSync(cachedAbs);
        } catch {
          // Overwritten cleanly below
        }
      } else {
        cacheOverwrite = true;
      }
    }

    let urlPathName: string;
    try {
      urlPathName = new URL(candidate.downloadUrl).pathname;
    } catch {
      diagnostics.push({ severity: "error", code: "acquisition.invalid_url", message: `Malformed downloadUrl "${candidate.downloadUrl}".`, assetId: candidate.externalId });
      return { ok: false, fromCache: false, diagnostics };
    }

    const rawExt = path.extname(urlPathName).toLowerCase() || `.${candidate.format}`;
    if (this.policy.blockedExtensions.includes(rawExt) || !this.policy.allowedExtensions.includes(rawExt)) {
      diagnostics.push({
        severity: "error",
        code: "acquisition.blocked_extension",
        message: `File extension "${rawExt}" is blocked or not allowed by policy.`,
        assetId: candidate.externalId,
      });
      return { ok: false, fromCache: false, diagnostics };
    }

    const relDownloadDir = path.join(this.policy.downloadDir, sanitizeSegment(candidate.source), sanitizeSegment(candidate.externalId));
    const assetFolder = validateSafeProjectPath(this.rootDir, relDownloadDir);
    const destName = `${sanitizeSegment(candidate.externalId)}${rawExt}`;
    const destPath = validateSafeProjectPath(assetFolder, destName);

    // Download primary file using centralized SecureHttpClient (host allowlist + pinned socket lookup + atomic .part write)
    if (!fs.existsSync(destPath)) {
      try {
        const dl = await this.client.downloadToFile(candidate.downloadUrl, destPath, { maxBytes: this.policy.maxDownloadBytes });
        if (!dl.ok) {
          diagnostics.push({
            severity: "error",
            code: "acquisition.download_failed",
            message: `HTTP ${dl.status} ${dl.statusText} downloading ${dl.finalUrl}`,
            assetId: candidate.externalId,
          });
          return { ok: false, fromCache: false, diagnostics };
        }
      } catch (err) {
        diagnostics.push({
          severity: "error",
          code: (err as { code?: string })?.code ?? "acquisition.download_failed",
          message: err instanceof Error ? err.message : String(err),
          assetId: candidate.externalId,
        });
        return { ok: false, fromCache: false, diagnostics };
      }
    }

    // Download companion files (e.g. .bin or PBR maps) strictly through the same SecureHttpClient & path sandbox
    const companionHashes: string[] = [];
    if (candidate.companionFiles) {
      for (const [relPath, compUrl] of Object.entries(candidate.companionFiles)) {
        const compExt = path.extname(relPath).toLowerCase();
        if (this.policy.blockedExtensions.includes(compExt) || !this.policy.allowedExtensions.includes(compExt)) {
          diagnostics.push({ severity: "warning", code: "acquisition.skipped_companion", message: `Skipped disallowed companion ${relPath}.`, assetId: candidate.externalId });
          continue;
        }
        const compDest = validateSafeProjectPath(assetFolder, relPath);
        if (cacheOverwrite || !fs.existsSync(compDest)) {
          try {
            const cdl = await this.client.downloadToFile(compUrl, compDest, { maxBytes: this.policy.maxDownloadBytes });
            if (!cdl.ok) {
              diagnostics.push({
                severity: "error",
                code: "acquisition.companion_download_failed",
                message: `HTTP ${cdl.status} ${cdl.statusText} fetching companion ${relPath}`,
                assetId: candidate.externalId,
              });
              return { ok: false, fromCache: false, diagnostics };
            }
          } catch (err) {
            diagnostics.push({
              severity: "error",
              code: (err as { code?: string })?.code ?? "acquisition.companion_download_failed",
              message: err instanceof Error ? err.message : String(err),
              assetId: candidate.externalId,
            });
            return { ok: false, fromCache: false, diagnostics };
          }
        }
        companionHashes.push(sha256File(compDest));
      }
    }

    const integrity = validateFileContent(destPath, candidate.format);
    if (!integrity.valid) {
      try {
        fs.unlinkSync(destPath);
      } catch {
        // Ignore cleanup failure
      }
      diagnostics.push({
        severity: "error",
        code: "acquisition.invalid_file",
        message: integrity.reason ?? "Downloaded file failed validation.",
        assetId: candidate.externalId,
      });
      return { ok: false, fromCache: false, diagnostics };
    }

    const primaryHash = sha256File(destPath);
    const contentHash = companionHashes.length
      ? crypto.createHash("sha256").update([primaryHash, ...companionHashes].join(":")).digest("hex")
      : primaryHash;

    const dup = registry.findByHash(contentHash);
    if (dup && (!cacheOverwrite || dup.id !== candidate.externalId) && fs.existsSync(path.resolve(this.rootDir, dup.filePath))) {
      return {
        ok: true,
        fromCache: true,
        record: dup,
        filePath: path.resolve(this.rootDir, dup.filePath),
        diagnostics: [{ severity: "info", code: "acquisition.deduplicated_by_hash", message: `Matched existing asset "${dup.id}" by contentHash.`, assetId: dup.id }],
      };
    }

    const glbInfo = rawExt === ".glb" ? inspectGlbFile(destPath, candidate.externalId) : null;
    const relStorePath = path.relative(this.rootDir, destPath).split(path.sep).join("/");
    const record: AssetRecord = {
      id: candidate.externalId,
      name: candidate.name,
      category: candidate.category,
      tags: [...candidate.tags, candidate.source],
      description: candidate.description,
      filePath: relStorePath,
      originalFilePath: relStorePath,
      format: candidate.format,
      source: candidate.source,
      sourceUrl: candidate.sourceUrl,
      license: candidate.license,
      polyCount: glbInfo?.polyCount ?? 0,
      textureInfo: glbInfo?.textureInfo ?? {
        count: 1 + companionHashes.length,
        maxWidth: integrity.maxWidth ?? candidate.estimatedResolutionPx ?? 1024,
        maxHeight: integrity.maxHeight ?? candidate.estimatedResolutionPx ?? 1024,
        hasBaseColor: candidate.category === "texture",
        hasNormalMap: Object.keys(candidate.companionFiles ?? {}).some((k) => k.includes("nor")),
        hasRoughnessMap: Object.keys(candidate.companionFiles ?? {}).some((k) => k.includes("rough")),
        formats: [rawExt.slice(1)],
        missingReferences: [],
      },
      boundingBox: glbInfo?.boundingBox,
      scale: [1, 1, 1],
      origin: glbInfo?.originGrounded ? "bottom_center" : "unknown",
      materials: glbInfo?.materialSummary ?? { count: 1, names: [candidate.name], pbrCount: 1, emissiveCount: 0 },
      rigCompatibility: glbInfo?.rigCompatibility ?? { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] },
      contentHash,
      version: "1.0.0",
      validationStatus: "validated",
      styleTags: ["external_cc0", "pbr"],
    };

    const regRes = registry.register(record, { overwrite: cacheOverwrite, allowDuplicateHash: false });
    diagnostics.push(...regRes.diagnostics);
    return {
      ok: regRes.ok,
      fromCache: false,
      record: regRes.record,
      filePath: destPath,
      diagnostics,
    };
  }
}
