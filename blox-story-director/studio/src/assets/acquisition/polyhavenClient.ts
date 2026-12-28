import type { AssetCategory } from "../types";
import { normalizeLicenseFromString } from "./licenseValidator";
import type { ExternalAssetCandidate, ExternalSearchQuery } from "./types";
import {
  POLYHAVEN_TRUSTED_HOSTS,
  SecureHttpClient,
  assertNoUnpinnedTransportOverride,
  isApprovedHost,
  isApprovedUrlForHosts,
  type ControlledTransportFactory,
} from "./secureHttpClient";

const POLYHAVEN_API = "https://api.polyhaven.com";
const POLYHAVEN_HOST_SET = new Set(POLYHAVEN_TRUSTED_HOSTS);

function assertPolyHavenClientPolicy(client: SecureHttpClient): void {
  if (client.policy.requireHttps === false || client.policy.allowIpLiterals) {
    throw new Error("SecurityError: PolyHaven client must enforce HTTPS and reject IP literals.");
  }
  for (const h of client.policy.allowedHosts) {
    if (!isApprovedHost(h, POLYHAVEN_HOST_SET)) {
      throw new Error(`SecurityError: Untrusted host "${h}" passed to PolyHavenClient.`);
    }
  }
}

function isSafeRelativeIncludePath(rel: string): boolean {
  if (!rel || rel.includes("\0") || rel.startsWith("/") || rel.startsWith("\\")) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rel)) return false;
  return !rel.split(/[\\/]/).some((seg) => seg === ".." || seg === "");
}

function mapPolyHavenCategory(t: string, tags: readonly string[]): AssetCategory {
  if (t === "hdris") return "lighting";
  if (t === "textures") return "texture";
  const joined = tags.join(" ").toLowerCase();
  if (/chair|table|desk|bench|sofa|cabinet|shelf/.test(joined)) return "furniture";
  if (/lamp|light|lantern|sconce/.test(joined)) return "lighting";
  if (/tree|plant|bush|grass|fern/.test(joined)) return "vegetation";
  return "prop";
}

export class PolyHavenClient {
  private readonly client: SecureHttpClient;

  constructor(options: { client?: SecureHttpClient; transport?: ControlledTransportFactory } = {}) {
    assertNoUnpinnedTransportOverride(options);
    if (options.client) {
      assertPolyHavenClientPolicy(options.client);
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        { allowedHosts: POLYHAVEN_HOST_SET, requireHttps: true, allowIpLiterals: false, maxRedirects: 3, timeoutMs: 20_000 },
        options.transport,
      );
    }
  }

  async search(query: ExternalSearchQuery): Promise<ExternalAssetCandidate[]> {
    const kind = query.kind ?? (query.category === "texture" ? "textures" : query.category === "lighting" ? "hdris" : "models");
    const res = await this.client.requestJson<Record<string, { name?: string; categories?: string[]; tags?: string[] }>>(
      `${POLYHAVEN_API}/assets?t=${encodeURIComponent(kind)}`,
    );
    if (!res.ok || !res.data || typeof res.data !== "object") {
      throw new Error(`PolyHaven catalog lookup failed (${res.status} ${res.statusText})`);
    }
    const raw = res.data;
    const terms = query.keywords.map((k) => k.toLowerCase()).filter(Boolean);
    const scored: Array<{ id: string; meta: any; score: number }> = [];

    for (const [id, meta] of Object.entries(raw)) {
      if (!/^[a-zA-Z0-9_-]+$/.test(id)) continue;
      const hay = `${id} ${meta.name ?? ""} ${(meta.categories ?? []).join(" ")} ${(meta.tags ?? []).join(" ")}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (hay.includes(term)) score += 1;
      }
      if (terms.length === 0 || score > 0) {
        scored.push({ id, meta, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const limit = Math.min(Math.max(1, Math.floor(query.limit ?? 5)), 25);
    const picked = scored.slice(0, limit);
    const out: ExternalAssetCandidate[] = [];

    for (const item of picked) {
      const filesRes = await this.client.requestJson<Record<string, any>>(`${POLYHAVEN_API}/files/${encodeURIComponent(item.id)}`);
      if (!filesRes.ok || !filesRes.data) continue;
      const filesJson = filesRes.data;
      let downloadUrl: string | undefined;
      let companionFiles: Record<string, string> | undefined;
      let format: ExternalAssetCandidate["format"] = "other";

      if (kind === "hdris" && filesJson.hdri?.["1k"]?.hdr?.url) {
        const u = filesJson.hdri["1k"].hdr.url;
        if (typeof u === "string" && isApprovedUrlForHosts(u, POLYHAVEN_HOST_SET)) {
          downloadUrl = u;
          format = "hdr";
        }
      } else if (kind === "textures") {
        const diff = filesJson.Diffuse?.["1k"]?.jpg?.url ?? filesJson.Diffuse?.["2k"]?.jpg?.url;
        const nor = filesJson.nor_gl?.["1k"]?.png?.url ?? filesJson.nor_gl?.["1k"]?.jpg?.url;
        const rough = filesJson.Rough?.["1k"]?.jpg?.url ?? filesJson.Rough?.["1k"]?.png?.url;
        if (typeof diff === "string" && isApprovedUrlForHosts(diff, POLYHAVEN_HOST_SET)) {
          downloadUrl = diff;
          format = diff.endsWith(".png") ? "png" : "jpg";
          companionFiles = {};
          if (typeof nor === "string" && isApprovedUrlForHosts(nor, POLYHAVEN_HOST_SET)) companionFiles[`${item.id}_nor.png`] = nor;
          if (typeof rough === "string" && isApprovedUrlForHosts(rough, POLYHAVEN_HOST_SET)) companionFiles[`${item.id}_rough.jpg`] = rough;
        }
      } else if (kind === "models" && filesJson.gltf?.["1k"]?.gltf?.url) {
        const gltfEntry = filesJson.gltf["1k"].gltf;
        if (typeof gltfEntry.url === "string" && isApprovedUrlForHosts(gltfEntry.url, POLYHAVEN_HOST_SET)) {
          downloadUrl = gltfEntry.url;
          format = "gltf";
          companionFiles = {};
          for (const [rel, info] of Object.entries(gltfEntry.include ?? {}) as Array<[string, any]>) {
            if (
              isSafeRelativeIncludePath(rel) &&
              typeof info?.url === "string" &&
              isApprovedUrlForHosts(info.url, POLYHAVEN_HOST_SET)
            ) {
              companionFiles[rel] = info.url;
            }
          }
        }
      }

      if (!downloadUrl) continue;
      const tags = [...(item.meta.categories ?? []), ...(item.meta.tags ?? [])].map((t: string) => t.toLowerCase());
      out.push({
        externalId: `polyhaven_${item.id}`,
        source: "polyhaven",
        name: String(item.meta.name ?? item.id),
        description: `Poly Haven CC0 ${kind.slice(0, -1)}: ${item.meta.name ?? item.id}`,
        category: query.category ?? mapPolyHavenCategory(kind, tags),
        format,
        tags,
        sourceUrl: `https://polyhaven.com/a/${encodeURIComponent(item.id)}`,
        downloadUrl,
        companionFiles,
        license: normalizeLicenseFromString("CC0", `Poly Haven (${item.id})`),
        estimatedResolutionPx: 1024,
      });
    }

    return out;
  }
}
