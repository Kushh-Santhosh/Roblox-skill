import { normalizeLicenseFromString } from "./licenseValidator";
import type { ExternalAssetCandidate, ExternalSearchQuery } from "./types";
import {
  AMBIENTCG_TRUSTED_HOSTS,
  SecureHttpClient,
  assertNoUnpinnedTransportOverride,
  isApprovedHost,
  isApprovedUrlForHosts,
  type ControlledTransportFactory,
} from "./secureHttpClient";

const AMBIENTCG_API = "https://ambientcg.com/api/v2/full_json";
const AMBIENTCG_HOST_SET = new Set(AMBIENTCG_TRUSTED_HOSTS);

function assertAmbientCgClientPolicy(client: SecureHttpClient): void {
  if (client.policy.requireHttps === false || client.policy.allowIpLiterals) {
    throw new Error("SecurityError: ambientCG client must enforce HTTPS and reject IP literals.");
  }
  for (const h of client.policy.allowedHosts) {
    if (!isApprovedHost(h, AMBIENTCG_HOST_SET)) {
      throw new Error(`SecurityError: Untrusted host "${h}" passed to AmbientCGClient.`);
    }
  }
}

export class AmbientCGClient {
  private readonly client: SecureHttpClient;

  constructor(options: { client?: SecureHttpClient; transport?: ControlledTransportFactory } = {}) {
    assertNoUnpinnedTransportOverride(options);
    if (options.client) {
      assertAmbientCgClientPolicy(options.client);
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        { allowedHosts: AMBIENTCG_HOST_SET, requireHttps: true, allowIpLiterals: false, maxRedirects: 3, timeoutMs: 20_000 },
        options.transport,
      );
    }
  }

  async search(query: ExternalSearchQuery): Promise<ExternalAssetCandidate[]> {
    const q = encodeURIComponent(query.keywords.join(" "));
    const limit = Math.min(Math.max(1, Math.floor(query.limit ?? 5)), 25);
    const type = query.category === "texture" ? "Material" : "";
    const url = `${AMBIENTCG_API}?q=${q}&limit=${limit}&include=downloadData,tagData${type ? `&type=${type}` : ""}`;
    const res = await this.client.requestJson<{ foundAssets?: any[] }>(url);
    if (!res.ok || !res.data) {
      throw new Error(`ambientCG lookup failed (${res.status} ${res.statusText})`);
    }
    const found = Array.isArray(res.data.foundAssets) ? res.data.foundAssets : [];
    const results: ExternalAssetCandidate[] = [];

    for (const asset of found) {
      const id = String(asset.assetId ?? "");
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) continue;
      const previewUrl = asset.previewImage?.["256-PNG"] ?? asset.previewImage?.["256-JPG"];
      const dlCats = asset.downloadFolders?.default?.downloadFiletypeCategories ?? {};
      // Enforce host allowlist & HTTPS on response URLs; never download zips or arbitrary CDN URLs
      const directPreview =
        typeof previewUrl === "string" &&
        previewUrl.endsWith(".png") &&
        isApprovedUrlForHosts(previewUrl, AMBIENTCG_HOST_SET)
          ? previewUrl
          : undefined;
      const rawShortLink = typeof asset.shortLink === "string" ? asset.shortLink : "";
      const safeSourceUrl = isApprovedUrlForHosts(rawShortLink, AMBIENTCG_HOST_SET)
        ? rawShortLink
        : `https://ambientcg.com/view?id=${encodeURIComponent(id)}`;
      const tags: string[] = Array.isArray(asset.tags) ? asset.tags.map((t: string) => t.toLowerCase()) : [];
      results.push({
        externalId: `ambientcg_${id}`,
        source: "ambientcg",
        name: id,
        description: `ambientCG CC0 material/asset ${id}${dlCats.zip ? " (archive endpoint skipped under direct-file policy)" : ""}`,
        category: query.category ?? "texture",
        format: directPreview ? "png" : "other",
        tags: [...tags, "ambientcg", "cc0"],
        sourceUrl: safeSourceUrl,
        downloadUrl: directPreview,
        license: normalizeLicenseFromString("CC0", `ambientCG (${id})`),
        estimatedResolutionPx: directPreview ? 256 : 1024,
      });
    }
    return results;
  }
}
