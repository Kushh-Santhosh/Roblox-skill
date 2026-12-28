import * as fs from "node:fs";
import * as path from "node:path";
import type { AssetDiagnostic } from "../types";
import { buildGlbQualityReport } from "../processing/glbInspector";
import {
  MESHY_TRUSTED_HOSTS,
  SecureHttpClient,
  TRIPO3D_TRUSTED_HOSTS,
  assertNoUnpinnedTransportOverride,
  isApprovedHost,
  normalizeHostname,
  validateSafeProjectPath,
  type ControlledTransportFactory,
} from "../acquisition/secureHttpClient";
import type {
  AssetGenerationProvider,
  GenerationArtifactResult,
  GenerationOptions,
  GenerationProviderCapability,
  GenerationProviderId,
  GenerationRequest,
} from "./types";

const MESHY_HOST_SET = new Set(MESHY_TRUSTED_HOSTS);
const TRIPO3D_HOST_SET = new Set(TRIPO3D_TRUSTED_HOSTS);

function safeOutFileName(raw: string): string {
  return `${raw.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "asset"}.glb`;
}

function assertProviderClientPolicy(client: SecureHttpClient, approvedHosts: ReadonlySet<string>, label: string): void {
  if (client.policy.requireHttps === false || client.policy.allowIpLiterals) {
    throw new Error(`SecurityError: ${label} client must enforce HTTPS and reject IP literals.`);
  }
  if (client.policy.allowLoopbackForConfiguredHosts || client.policy.allowNonPublicIpForConfiguredHosts) {
    throw new Error(`SecurityError: ${label} client cannot enable non-public IP destinations.`);
  }
  for (const h of client.policy.allowedHosts) {
    if (!isApprovedHost(h, approvedHosts)) {
      throw new Error(`SecurityError: Untrusted host "${h}" supplied to ${label}.`);
    }
  }
}

async function withRetries<T>(
  fn: (attempt: number) => Promise<{ ok: boolean; retryable: boolean; value: T }>,
  maxRetries: number,
): Promise<T> {
  let last!: T;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fn(attempt);
    last = res.value;
    if (res.ok || !res.retryable) break;
  }
  return last;
}

/**
 * Meshy.ai Text-to-3D REST provider boundary.
 * Requires `MESHY_API_KEY` env var and routes all API + download traffic
 * strictly through SecureHttpClient (`api.meshy.ai`, `assets.meshy.ai`).
 */
export class MeshyGenerationProvider implements AssetGenerationProvider {
  readonly version = "v2";
  readonly capability: GenerationProviderCapability;
  private readonly apiKey?: string;
  private readonly client: SecureHttpClient;

  constructor(options: { apiKey?: string; client?: SecureHttpClient; transport?: ControlledTransportFactory } = {}) {
    assertNoUnpinnedTransportOverride(options);
    this.apiKey = options.apiKey ?? process.env.MESHY_API_KEY;
    if (options.client) {
      assertProviderClientPolicy(options.client, MESHY_HOST_SET, "MeshyGenerationProvider");
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        { allowedHosts: MESHY_HOST_SET, requireHttps: true, allowIpLiterals: false, maxRedirects: 2, timeoutMs: 20_000 },
        options.transport,
      );
    }
    this.capability = {
      id: "meshy",
      displayName: "Meshy Text-to-3D API",
      outputFormats: ["glb"],
      pbrSupported: true,
      costModel: "paid_api",
      hardwareRequirement: "Remote cloud GPU API",
      configured: Boolean(this.apiKey?.trim()),
      setupRequirements: "Set MESHY_API_KEY in environment (never commit keys).",
    };
  }

  async isAvailable(): Promise<boolean> {
    return Boolean(this.apiKey?.trim());
  }

  async generate(
    request: GenerationRequest,
    outputDir: string,
    options: GenerationOptions = {},
  ): Promise<GenerationArtifactResult> {
    const provenance = {
      providerId: "meshy" as const,
      providerVersion: this.version,
      method: "external_ai_api" as const,
      prompt: request.prompt,
      seed: request.seed,
      requiresCredentials: true,
      setupInstructions: this.capability.setupRequirements,
    };

    if (!this.apiKey?.trim()) {
      return {
        ok: false,
        providerId: "meshy",
        status: "unavailable",
        provenance,
        diagnostics: [{
          severity: "error",
          code: "generation.credentials_missing",
          message: `Meshy provider unavailable: ${this.capability.setupRequirements}`,
          assetId: request.needId,
        }],
      };
    }

    const maxRetries = options.maxRetries ?? 1;
    const timeoutMs = options.timeoutMs ?? 20_000;
    const pollAttempts = options.pollAttempts ?? 12;
    const pollIntervalMs = options.pollIntervalMs ?? 500;
    return withRetries<GenerationArtifactResult>(async (attempt): Promise<{ ok: boolean; retryable: boolean; value: GenerationArtifactResult }> => {
      try {
        const res = await this.client.requestJson<{ result?: string; status?: string; model_urls?: { glb?: string } }>(
          "https://api.meshy.ai/openapi/v2/text-to-3d",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${this.apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              mode: "preview",
              prompt: request.prompt,
              art_style: "realistic",
              target_polycount: request.polyBudget ?? 20_000,
            }),
            timeoutMs,
          },
        );
        if (!res.ok) {
          const retryable = res.status >= 500 || res.status === 429;
          return {
            ok: false,
            retryable,
            value: {
              ok: false,
              providerId: "meshy",
              status: "failed",
              provenance,
              diagnostics: [{
                severity: "error",
                code: "generation.http_error",
                message: `Meshy API returned HTTP ${res.status} (attempt ${attempt + 1}).`,
                assetId: request.needId,
              }],
            },
          };
        }
        const taskJson = res.data ?? {};
        let glbUrl = taskJson.model_urls?.glb;
        const taskId = taskJson.result;
        if (!glbUrl && taskId) {
          for (let p = 0; p < pollAttempts; p++) {
            if (pollIntervalMs > 0 && p > 0) {
              await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
            }
            const pollRes = await this.client.requestJson<{
              status?: string;
              model_urls?: { glb?: string };
              task_error?: { message?: string };
            }>(`https://api.meshy.ai/openapi/v2/text-to-3d/${encodeURIComponent(taskId)}`, {
              headers: { Authorization: `Bearer ${this.apiKey}` },
              timeoutMs,
            });
            if (!pollRes.ok) {
              return {
                ok: false,
                retryable: pollRes.status >= 500 || pollRes.status === 429,
                value: {
                  ok: false,
                  providerId: "meshy",
                  status: "failed",
                  provenance,
                  diagnostics: [{
                    severity: "error",
                    code: "generation.poll_http_error",
                    message: `Meshy task poll failed with HTTP ${pollRes.status}.`,
                    assetId: request.needId,
                  }],
                },
              };
            }
            const pollJson = pollRes.data ?? {};
            if (pollJson.status === "FAILED" || pollJson.status === "EXPIRED") {
              return {
                ok: false,
                retryable: false,
                value: {
                  ok: false,
                  providerId: "meshy",
                  status: "failed",
                  provenance,
                  diagnostics: [{
                    severity: "error",
                    code: "generation.remote_failed",
                    message: pollJson.task_error?.message ?? `Meshy job ${taskId} ended with status ${pollJson.status}.`,
                    assetId: request.needId,
                  }],
                },
              };
            }
            if (pollJson.model_urls?.glb) {
              glbUrl = pollJson.model_urls.glb;
              break;
            }
          }
        }
        if (!glbUrl) {
          return {
            ok: false,
            retryable: false,
            value: {
              ok: false,
              providerId: "meshy",
              status: "queued",
              provenance,
              diagnostics: [{
                severity: "warning",
                code: "generation.poll_timeout",
                message: `Meshy task (${taskId ?? "pending"}) did not produce a GLB URL within ${pollAttempts} poll attempts.`,
                assetId: request.needId,
              }],
            },
          };
        }
        fs.mkdirSync(outputDir, { recursive: true });
        const outPath = validateSafeProjectPath(outputDir, safeOutFileName(request.needId));
        const dlRes = await this.client.downloadToFile(glbUrl, outPath, { timeoutMs, maxBytes: 60 * 1024 * 1024 });
        if (!dlRes.ok) throw new Error(`GLB download failed (${dlRes.status})`);
        const { report } = buildGlbQualityReport(outPath, request.needId, request.category, {
          kind: "proprietary_internal",
          commercialUseAllowed: true,
          attributionRequired: false,
        });
        return {
          ok: report.status !== "rejected",
          retryable: false,
          value: {
            ok: report.status !== "rejected",
            providerId: "meshy",
            status: report.status !== "rejected" ? "succeeded" : "failed",
            outputPath: outPath,
            format: "glb",
            qualityReport: report,
            provenance,
            diagnostics: report.diagnostics,
          },
        };
      } catch (err) {
        const code = (err as { code?: string })?.code ?? "generation.network_error";
        return {
          ok: false,
          retryable: code === "generation.network_error",
          value: {
            ok: false,
            providerId: "meshy",
            status: "failed",
            provenance,
            diagnostics: [{
              severity: "error",
              code,
              message: err instanceof Error ? err.message : String(err),
              assetId: request.needId,
            }],
          },
        };
      }
    }, maxRetries);
  }
}

/**
 * Tripo3D REST API adapter boundary (requires `TRIPO_API_KEY`).
 */
export class Tripo3DGenerationProvider implements AssetGenerationProvider {
  readonly version = "v2";
  readonly capability: GenerationProviderCapability;
  private readonly apiKey?: string;
  private readonly client: SecureHttpClient;

  constructor(
    options: {
      apiKey?: string;
      extraApprovedHosts?: readonly string[];
      client?: SecureHttpClient;
      transport?: ControlledTransportFactory;
    } = {},
  ) {
    assertNoUnpinnedTransportOverride(options);
    this.apiKey = options.apiKey ?? process.env.TRIPO_API_KEY;
    const hostSet = new Set([
      ...TRIPO3D_HOST_SET,
      ...(options.extraApprovedHosts ?? []).map((h) => normalizeHostname(h)).filter(Boolean),
    ]);
    if (options.client) {
      assertProviderClientPolicy(options.client, hostSet, "Tripo3DGenerationProvider");
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        { allowedHosts: hostSet, requireHttps: true, allowIpLiterals: false, maxRedirects: 2, timeoutMs: 20_000 },
        options.transport,
      );
    }
    this.capability = {
      id: "tripo3d",
      displayName: "Tripo3D Text-to-3D API",
      outputFormats: ["glb"],
      pbrSupported: true,
      costModel: "paid_api",
      hardwareRequirement: "Remote cloud GPU API",
      configured: Boolean(this.apiKey?.trim()),
      setupRequirements: "Set TRIPO_API_KEY in environment.",
    };
  }

  async isAvailable(): Promise<boolean> {
    return Boolean(this.apiKey?.trim());
  }

  async generate(
    request: GenerationRequest,
    outputDir: string,
    options: GenerationOptions = {},
  ): Promise<GenerationArtifactResult> {
    const provenance = {
      providerId: "tripo3d" as const,
      providerVersion: this.version,
      method: "external_ai_api" as const,
      prompt: request.prompt,
      seed: request.seed,
      requiresCredentials: true,
      setupInstructions: this.capability.setupRequirements,
    };
    if (!this.apiKey?.trim()) {
      return {
        ok: false,
        providerId: "tripo3d",
        status: "unavailable",
        provenance,
        diagnostics: [{
          severity: "error",
          code: "generation.credentials_missing",
          message: `Tripo3D provider unavailable: ${this.capability.setupRequirements}`,
          assetId: request.needId,
        }],
      };
    }

    const timeoutMs = options.timeoutMs ?? 20_000;
    const pollAttempts = options.pollAttempts ?? 12;
    const pollIntervalMs = options.pollIntervalMs ?? 500;
    try {
      const createRes = await this.client.requestJson<{ data?: { task_id?: string; model_url?: string } }>(
        "https://api.tripo3d.ai/v2/openapi/task",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ type: "text_to_model", prompt: request.prompt }),
          timeoutMs,
        },
      );
      if (!createRes.ok) {
        return {
          ok: false,
          providerId: "tripo3d",
          status: "failed",
          provenance,
          diagnostics: [{ severity: "error", code: "generation.http_error", message: `Tripo3D API HTTP ${createRes.status}.`, assetId: request.needId }],
        };
      }
      const created = createRes.data ?? {};
      const taskId = created.data?.task_id;
      let glbUrl = created.data?.model_url;
      if (!glbUrl && taskId) {
        for (let p = 0; p < pollAttempts; p++) {
          if (pollIntervalMs > 0 && p > 0) {
            await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
          }
          const pollRes = await this.client.requestJson<{
            data?: { status?: string; output?: { pbr_model?: string; model?: string } };
          }>(`https://api.tripo3d.ai/v2/openapi/task/${encodeURIComponent(taskId)}`, {
            headers: { Authorization: `Bearer ${this.apiKey}` },
            timeoutMs,
          });
          if (!pollRes.ok) break;
          const pollJson = pollRes.data ?? {};
          const status = pollJson.data?.status;
          if (status === "failed" || status === "cancelled") {
            return {
              ok: false,
              providerId: "tripo3d",
              status: "failed",
              provenance,
              diagnostics: [{ severity: "error", code: "generation.remote_failed", message: `Tripo3D job ${taskId} ended with status ${status}.`, assetId: request.needId }],
            };
          }
          const candidateUrl = pollJson.data?.output?.pbr_model ?? pollJson.data?.output?.model;
          if (candidateUrl) {
            glbUrl = candidateUrl;
            break;
          }
        }
      }
      if (!glbUrl) {
        return {
          ok: false,
          providerId: "tripo3d",
          status: "queued",
          provenance,
          diagnostics: [{ severity: "warning", code: "generation.poll_timeout", message: `Tripo3D task (${taskId ?? "pending"}) did not complete within poll window.`, assetId: request.needId }],
        };
      }
      fs.mkdirSync(outputDir, { recursive: true });
      const outPath = validateSafeProjectPath(outputDir, safeOutFileName(request.needId));
      const dlRes = await this.client.downloadToFile(glbUrl, outPath, { timeoutMs, maxBytes: 60 * 1024 * 1024 });
      if (!dlRes.ok) {
        return {
          ok: false,
          providerId: "tripo3d",
          status: "failed",
          provenance,
          diagnostics: [{ severity: "error", code: "generation.download_failed", message: `Tripo3D GLB download failed (HTTP ${dlRes.status}).`, assetId: request.needId }],
        };
      }
      const { report } = buildGlbQualityReport(outPath, request.needId, request.category, {
        kind: "proprietary_internal",
        commercialUseAllowed: true,
        attributionRequired: false,
      });
      return {
        ok: report.status !== "rejected",
        providerId: "tripo3d",
        status: report.status !== "rejected" ? "succeeded" : "failed",
        outputPath: outPath,
        format: "glb",
        qualityReport: report,
        provenance,
        diagnostics: report.diagnostics,
      };
    } catch (err) {
      return {
        ok: false,
        providerId: "tripo3d",
        status: "failed",
        provenance,
        diagnostics: [{
          severity: "error",
          code: (err as { code?: string })?.code ?? "generation.network_error",
          message: err instanceof Error ? err.message : String(err),
          assetId: request.needId,
        }],
      };
    }
  }
}

function parseConfiguredLocalEndpoint(raw?: string): { url: URL; host: string; isHttps: boolean } | null {
  if (!raw?.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) {
    return null;
  }
  const host = normalizeHostname(parsed.hostname);
  if (!host) return null;
  return { url: parsed, host, isHttps: parsed.protocol === "https:" };
}

/**
 * Local open-weights TripoSR / TRELLIS inference server boundary (`LOCAL_3D_GEN_ENDPOINT`).
 * Uses SecureHttpClient locked exclusively to the explicitly configured endpoint host with
 * zero redirects allowed (`maxRedirects: 0`).
 */
export class LocalTripoSRProvider implements AssetGenerationProvider {
  readonly version = "1.0.0";
  readonly capability: GenerationProviderCapability;
  private readonly endpoint?: string;
  private readonly client?: SecureHttpClient;

  constructor(options: { endpoint?: string; transport?: ControlledTransportFactory } = {}) {
    assertNoUnpinnedTransportOverride(options);
    this.endpoint = options.endpoint ?? process.env.LOCAL_3D_GEN_ENDPOINT;
    const parsedEndpoint = parseConfiguredLocalEndpoint(this.endpoint);
    if (parsedEndpoint) {
      this.client = new SecureHttpClient(
        {
          allowedHosts: new Set([parsedEndpoint.host]),
          requireHttps: parsedEndpoint.isHttps,
          allowIpLiterals: true,
          allowLoopbackForConfiguredHosts: true,
          allowNonPublicIpForConfiguredHosts: true,
          maxRedirects: 0,
          timeoutMs: 30_000,
          maxBytes: 60 * 1024 * 1024,
        },
        options.transport,
      );
    }
    this.capability = {
      id: "local_triposr",
      displayName: "Local Open-Weights 3D Server (TripoSR / TRELLIS)",
      outputFormats: ["glb"],
      pbrSupported: true,
      costModel: "open_weights_local",
      hardwareRequirement: "Local GPU/MPS Python inference service (16GB+ VRAM/Unified RAM recommended)",
      configured: Boolean(parsedEndpoint),
      setupRequirements: "Start local TripoSR/TRELLIS FastAPI worker and set LOCAL_3D_GEN_ENDPOINT.",
    };
  }

  async isAvailable(): Promise<boolean> {
    if (!this.endpoint?.trim() || !this.client) return false;
    try {
      const res = await this.client.requestBytes(`${this.endpoint.replace(/\/$/, "")}/health`, { timeoutMs: 3_000 });
      return res.ok;
    } catch {
      return false;
    }
  }

  async generate(request: GenerationRequest, outputDir: string): Promise<GenerationArtifactResult> {
    const provenance = {
      providerId: "local_triposr" as const,
      providerVersion: this.version,
      method: "local_neural_model" as const,
      prompt: request.prompt,
      seed: request.seed,
      requiresCredentials: false,
      setupInstructions: this.capability.setupRequirements,
    };
    if (!this.endpoint?.trim() || !this.client) {
      return {
        ok: false,
        providerId: "local_triposr",
        status: "unavailable",
        provenance,
        diagnostics: [{
          severity: "error",
          code: "generation.local_server_missing",
          message: `Local TripoSR/TRELLIS server not configured or invalid endpoint: ${this.capability.setupRequirements}`,
          assetId: request.needId,
        }],
      };
    }

    try {
      fs.mkdirSync(outputDir, { recursive: true });
      const outPath = validateSafeProjectPath(outputDir, safeOutFileName(request.needId));
      const res = await this.client.requestBytes(`${this.endpoint.replace(/\/$/, "")}/generate-glb`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: request.prompt, seed: request.seed ?? 0, format: "glb" }),
        timeoutMs: 30_000,
        maxBytes: 60 * 1024 * 1024,
      });
      if (!res.ok || !res.bytes) {
        return {
          ok: false,
          providerId: "local_triposr",
          status: "failed",
          provenance,
          diagnostics: [{ severity: "error", code: "generation.local_http_error", message: `Local server HTTP ${res.status}`, assetId: request.needId }],
        };
      }
      const tmp = `${outPath}.${process.pid}.part`;
      try {
        fs.writeFileSync(tmp, res.bytes);
        fs.renameSync(tmp, outPath);
      } finally {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      }
      const { report } = buildGlbQualityReport(outPath, request.needId, request.category, {
        kind: "CC0",
        commercialUseAllowed: true,
        attributionRequired: false,
      });
      return {
        ok: report.status !== "rejected",
        providerId: "local_triposr",
        status: report.status !== "rejected" ? "succeeded" : "failed",
        outputPath: outPath,
        format: "glb",
        qualityReport: report,
        provenance,
        diagnostics: report.diagnostics,
      };
    } catch (err) {
      return {
        ok: false,
        providerId: "local_triposr",
        status: "failed",
        provenance,
        diagnostics: [{
          severity: "error",
          code: "generation.local_connection_failed",
          message: err instanceof Error ? err.message : String(err),
          assetId: request.needId,
        }],
      };
    }
  }
}

export class GenerationRouter {
  private readonly providers = new Map<GenerationProviderId, AssetGenerationProvider>();

  constructor(providers: readonly AssetGenerationProvider[]) {
    for (const p of providers) this.providers.set(p.capability.id, p);
  }

  listCapabilities(): GenerationProviderCapability[] {
    return [...this.providers.values()].map((p) => p.capability);
  }

  async selectProvider(preferredOrder: readonly GenerationProviderId[]): Promise<AssetGenerationProvider | null> {
    for (const id of preferredOrder) {
      const p = this.providers.get(id);
      if (p && (await p.isAvailable())) return p;
    }
    return null;
  }

  async generateWithFallback(
    request: GenerationRequest,
    preferredOrder: readonly GenerationProviderId[],
    outputDir: string,
  ): Promise<GenerationArtifactResult> {
    const diagnostics: AssetDiagnostic[] = [];
    for (const id of preferredOrder) {
      const p = this.providers.get(id);
      if (!p) continue;
      if (!(await p.isAvailable())) {
        diagnostics.push({
          severity: "info",
          code: "generation.provider_unavailable",
          message: `Provider "${id}" skipped (${p.capability.setupRequirements}).`,
          assetId: request.needId,
        });
        continue;
      }
      const res = await p.generate(request, outputDir);
      if (res.ok) {
        return { ...res, diagnostics: [...diagnostics, ...res.diagnostics] };
      }
      diagnostics.push(...res.diagnostics);
    }
    return {
      ok: false,
      providerId: preferredOrder[0] ?? "meshy",
      status: "unavailable",
      provenance: {
        providerId: preferredOrder[0] ?? "meshy",
        providerVersion: "none",
        method: "external_ai_api",
        prompt: request.prompt,
        seed: request.seed,
        requiresCredentials: true,
      },
      diagnostics: diagnostics.length ? diagnostics : [{ severity: "error", code: "generation.no_available_provider", message: "No configured generation provider succeeded.", assetId: request.needId }],
    };
  }
}
