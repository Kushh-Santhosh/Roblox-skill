import { normalizeLicenseFromString } from "./licenseValidator";
import type { ExternalAssetCandidate, ExternalSearchQuery } from "./types";
import {
  SKETCHFAB_SEARCH_HOSTS,
  SKETCHFAB_VIEWER_HOSTS,
  SecureHttpClient,
  assertNoUnpinnedTransportOverride,
  isApprovedHost,
  isApprovedUrlForHosts,
  type ControlledTransportFactory,
} from "./secureHttpClient";

const SKETCHFAB_API = "https://api.sketchfab.com/v3";
const SKETCHFAB_SEARCH_SET = new Set(SKETCHFAB_SEARCH_HOSTS);
const SKETCHFAB_VIEWER_SET = new Set(SKETCHFAB_VIEWER_HOSTS);

function assertSketchfabClientPolicy(client: SecureHttpClient): void {
  if (client.policy.requireHttps === false || client.policy.allowIpLiterals) {
    throw new Error("SecurityError: Sketchfab search client must enforce HTTPS and reject IP literals.");
  }
  for (const h of client.policy.allowedHosts) {
    if (!isApprovedHost(h, SKETCHFAB_SEARCH_SET)) {
      throw new Error(`SecurityError: Untrusted host "${h}" passed to SketchfabAdapter.`);
    }
  }
}

/**
 * Credential-aware Sketchfab API v3 catalog search adapter.
 * Requests are strictly restricted to read-only metadata discovery against `api.sketchfab.com`
 * through SecureHttpClient. Direct arbitrary Sketchfab file downloads are prohibited;
 * `downloadUrl` stays unset so ExternalAcquisitionManager cannot fetch third-party signed buckets.
 */
export class SketchfabAdapter {
  private readonly client: SecureHttpClient;
  private readonly explicitToken?: string;

  constructor(
    options: {
      apiToken?: string;
      client?: SecureHttpClient;
      transport?: ControlledTransportFactory;
    } = {},
  ) {
    assertNoUnpinnedTransportOverride(options);
    this.explicitToken = options.apiToken;
    if (options.client) {
      assertSketchfabClientPolicy(options.client);
      this.client = options.client;
    } else {
      this.client = new SecureHttpClient(
        { allowedHosts: SKETCHFAB_SEARCH_SET, requireHttps: true, allowIpLiterals: false, maxRedirects: 2, timeoutMs: 20_000 },
        options.transport,
      );
    }
  }

  private get token(): string | undefined {
    return this.explicitToken ?? process.env.SKETCHFAB_API_TOKEN;
  }

  get hasCredentials(): boolean {
    return Boolean(this.token?.trim());
  }

  async search(query: ExternalSearchQuery): Promise<ExternalAssetCandidate[]> {
    const q = encodeURIComponent(query.keywords.join(" "));
    const count = Math.min(Math.max(1, Math.floor(query.limit ?? 5)), 24);
    const url = `${SKETCHFAB_API}/search?type=models&q=${q}&downloadable=true&count=${count}`;
    const headers: Record<string, string> = {};
    if (this.token) headers.Authorization = `Token ${this.token}`;
    const res = await this.client.requestJson<{ results?: any[] }>(url, { headers });
    if (!res.ok || !res.data) {
      throw new Error(`Sketchfab search failed (${res.status} ${res.statusText})`);
    }
    const items = Array.isArray(res.data.results) ? res.data.results : [];
    const candidates: ExternalAssetCandidate[] = [];

    for (const item of items) {
      const uid = String(item.uid ?? "");
      if (!uid || !/^[a-zA-Z0-9_-]+$/.test(uid)) continue;
      const licenseSlug = String(item.license?.slug ?? item.license?.label ?? "unknown");
      const author = String(item.user?.displayName ?? item.user?.username ?? "Sketchfab Creator");
      const license = normalizeLicenseFromString(licenseSlug, `${item.name} by ${author} via Sketchfab`);
      if (query.requireCommercialUse && !license.commercialUseAllowed) continue;

      const rawViewerUrl = typeof item.viewerUrl === "string" ? item.viewerUrl : "";
      const safeViewerUrl = isApprovedUrlForHosts(rawViewerUrl, SKETCHFAB_VIEWER_SET)
        ? rawViewerUrl
        : `https://sketchfab.com/models/${encodeURIComponent(uid)}`;

      candidates.push({
        externalId: `sketchfab_${uid}`,
        source: "sketchfab",
        name: String(item.name ?? uid),
        description: String(item.description ?? item.name ?? ""),
        category: query.category ?? "prop",
        format: "glb",
        tags: Array.isArray(item.tags) ? item.tags.map((t: any) => String(t.name ?? t).toLowerCase()) : [],
        sourceUrl: safeViewerUrl,
        downloadUrl: undefined,
        license,
        // Sketchfab stays gated/search-only even when a token is configured
        requiresCredentials: true,
      });
    }

    return candidates;
  }
}
