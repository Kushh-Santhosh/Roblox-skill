import * as crypto from "node:crypto";
import * as dns from "node:dns";
import * as fs from "node:fs";
import * as http from "node:http";
import * as https from "node:https";
import * as net from "node:net";
import * as path from "node:path";

/**
 * Authoritative verified host allowlists for Phase 6C external network access.
 * - Poly Haven API & asset CDN: api.polyhaven.com, polyhaven.com, dl.polyhaven.org, cdn.polyhaven.org, cdn.polyhaven.com
 * - ambientCG API v2 & media CDN: ambientcg.com, cdn.ambientcg.com, acg-media.struffelproductions.com
 */
export const POLYHAVEN_TRUSTED_HOSTS: readonly string[] = [
  "api.polyhaven.com",
  "polyhaven.com",
  "dl.polyhaven.org",
  "cdn.polyhaven.org",
  "cdn.polyhaven.com",
];

export const AMBIENTCG_TRUSTED_HOSTS: readonly string[] = [
  "ambientcg.com",
  "cdn.ambientcg.com",
  "acg-media.struffelproductions.com",
];

export const TRUSTED_ACQUISITION_HOSTS: ReadonlySet<string> = new Set([
  ...POLYHAVEN_TRUSTED_HOSTS,
  ...AMBIENTCG_TRUSTED_HOSTS,
]);

/** Search-only host allowlist for Sketchfab catalog discovery (never permitted for direct asset downloads). */
export const SKETCHFAB_SEARCH_HOSTS: readonly string[] = ["api.sketchfab.com"];
export const SKETCHFAB_VIEWER_HOSTS: readonly string[] = ["sketchfab.com", "www.sketchfab.com"];

/** Verified API and signed artifact hosts for Meshy.ai & Tripo3D AI generation providers. */
export const MESHY_TRUSTED_HOSTS: readonly string[] = ["api.meshy.ai", "assets.meshy.ai"];
export const TRIPO3D_TRUSTED_HOSTS: readonly string[] = ["api.tripo3d.ai", "openapi.tripo3d.ai"];

export type ResolveHostLike = (hostname: string) => Promise<readonly string[]>;

export type PinnedIpAddress = {
  address: string;
  family: 4 | 6;
};

export type ControlledTransportFactory = {
  resolveHostFn?: ResolveHostLike;
  httpModule?: Pick<typeof http, "request">;
  httpsModule?: Pick<typeof https, "request">;
};

export type SecureHttpPolicy = {
  allowedHosts: ReadonlySet<string>;
  requireHttps?: boolean;
  allowIpLiterals?: boolean;
  allowLoopbackForConfiguredHosts?: boolean;
  allowNonPublicIpForConfiguredHosts?: boolean;
  maxRedirects?: number;
  timeoutMs?: number;
  maxBytes?: number;
};

export function normalizeHostname(hostname: string): string {
  return hostname.trim().replace(/^\[|\]$/g, "").replace(/\.+$/, "").toLowerCase();
}

export function isApprovedHost(hostname: string, allowlist: ReadonlySet<string>): boolean {
  const norm = normalizeHostname(hostname);
  if (!norm) return false;
  return allowlist.has(norm);
}

function isNonPublicIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 192 && b === 0 && parts[2] === 2) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && parts[2] === 100) return true;
  if (a === 203 && b === 0 && parts[2] === 113) return true;
  if (a >= 224) return true;
  return false;
}

function expandIpv6Words(rawIp: string): number[] | null {
  const noZone = rawIp.split("%")[0].toLowerCase();
  const halves = noZone.split("::");
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const v4 = tok.split(".").map((p) => Number(p));
        if (v4.length !== 4 || v4.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
        out.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const right = parseSide(halves[1]);
  if (!right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function wordsToIpv4(wHigh: number, wLow: number): string {
  return `${(wHigh >> 8) & 0xff}.${wHigh & 0xff}.${(wLow >> 8) & 0xff}.${wLow & 0xff}`;
}

export function isNonPublicIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, "");
  if (cleaned.includes("%")) return true;
  const v = net.isIP(cleaned);
  if (v === 4) return isNonPublicIpv4(cleaned);
  if (v === 6) {
    const words = expandIpv6Words(cleaned);
    if (!words) return true;
    const allZeroExceptLast = words.slice(0, 7).every((w) => w === 0);
    if (allZeroExceptLast && (words[7] === 0 || words[7] === 1)) return true;
    if ((words[0] & 0xfe00) === 0xfc00) return true;
    if ((words[0] & 0xffc0) === 0xfe80) return true;
    if ((words[0] & 0xffc0) === 0xfec0) return true;
    if ((words[0] & 0xff00) === 0xff00) return true;
    if (words[0] === 0x0100 && words.slice(1, 4).every((w) => w === 0)) return true;
    if (words[0] === 0x2001 && words[1] === 0x0db8) return true;
    const isMapped = words.slice(0, 5).every((w) => w === 0) && words[5] === 0xffff;
    const isCompatible = words.slice(0, 6).every((w) => w === 0) && (words[6] !== 0 || words[7] > 1);
    const isTranslated = words.slice(0, 4).every((w) => w === 0) && words[4] === 0xffff && words[5] === 0;
    if (isMapped || isCompatible || isTranslated) {
      return isNonPublicIpv4(wordsToIpv4(words[6], words[7]));
    }
    if (words[0] === 0x2002 && isNonPublicIpv4(wordsToIpv4(words[1], words[2]))) return true;
    if (words[0] === 0x0064 && words[1] === 0xff9b && words[2] === 0x0001) return true;
    return false;
  }
  return true;
}

/**
 * Prevents callers from injecting arbitrary unpinned `fetch` overrides that would
 * bypass DNS pinning, host allowlisting, or socket-level security enforcement.
 */
export function assertNoUnpinnedTransportOverride(options: unknown): void {
  if (!options || typeof options !== "object") return;
  const obj = options as Record<string, unknown>;
  for (const forbidden of ["fetchFn", "fetch", "customFetch", "unsafeFetch"]) {
    if (obj[forbidden] !== undefined) {
      throw new Error(
        `SecurityError: Arbitrary "${forbidden}" transport override is prohibited because it bypasses trusted-host policy and socket-level IP pinning. Use SecureHttpClient or ControlledTransportFactory.`,
      );
    }
  }
}

/**
 * Verifies a relative path resolves strictly inside `baseDir` and contains no symlink
 * components escaping `baseDir`.
 */
export function validateSafeProjectPath(baseDir: string, rel: string): string {
  if (!rel || typeof rel !== "string" || rel.includes("\0") || path.isAbsolute(rel)) {
    throw new Error(`Unsafe path "${rel}": must be non-empty relative path inside ${baseDir}.`);
  }
  const absBase = path.resolve(baseDir);
  const resolved = path.resolve(absBase, rel);
  if (resolved !== absBase && !resolved.startsWith(`${absBase}${path.sep}`)) {
    throw new Error(`Unsafe relative path "${rel}" escapes destination directory.`);
  }

  const realBase = fs.existsSync(absBase) ? fs.realpathSync(absBase) : absBase;
  const relNormalized = path.relative(absBase, resolved);
  const segments = relNormalized.split(path.sep).filter(Boolean);
  let walk = absBase;
  for (const seg of segments) {
    walk = path.join(walk, seg);
    if (!fs.existsSync(walk)) continue;
    const lst = fs.lstatSync(walk);
    if (lst.isSymbolicLink()) {
      const targetReal = fs.realpathSync(walk);
      if (targetReal !== realBase && !targetReal.startsWith(`${realBase}${path.sep}`)) {
        throw new Error(`Symlink escape blocked: "${rel}" points outside allowed root "${absBase}".`);
      }
    }
  }
  return resolved;
}

export type SecureUrlValidation =
  | { ok: true; url: URL; hostname: string; pinned?: PinnedIpAddress }
  | { ok: false; code: string; reason: string };

export async function validateSecureOutboundUrl(
  rawUrl: string,
  policy: SecureHttpPolicy,
  resolveHostFn?: ResolveHostLike,
): Promise<SecureUrlValidation> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, code: "acquisition.invalid_url", reason: `Invalid URL "${rawUrl}".` };
  }

  const requireHttps = policy.requireHttps !== false;
  if (requireHttps && parsed.protocol !== "https:") {
    return {
      ok: false,
      code: "acquisition.unsafe_url",
      reason: `HTTPS is required for external requests (rejected "${parsed.protocol}" in ${parsed.hostname}).`,
    };
  }
  if (!requireHttps && parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, code: "acquisition.unsafe_url", reason: `Unsupported URL scheme "${parsed.protocol}".` };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: "acquisition.unsafe_url",
      reason: `URL credentials are not permitted ("${parsed.hostname}").`,
    };
  }

  const bareHost = normalizeHostname(parsed.hostname);
  if (!bareHost) {
    return { ok: false, code: "acquisition.invalid_url", reason: `Missing hostname in "${rawUrl}".` };
  }

  const hostIpType = net.isIP(bareHost.split("%")[0]);
  if (hostIpType !== 0 && !policy.allowIpLiterals) {
    return {
      ok: false,
      code: "acquisition.untrusted_host",
      reason: `Direct IP-literal URL "${bareHost}" is blocked by trusted-source allowlist.`,
    };
  }

  if (!isApprovedHost(bareHost, policy.allowedHosts)) {
    return {
      ok: false,
      code: "acquisition.untrusted_host",
      reason: `Host "${bareHost}" is not in the approved allowlist; requires explicit security verification.`,
    };
  }

  const isLocalHostSuffix =
    bareHost === "localhost" ||
    bareHost.endsWith(".localhost") ||
    bareHost.startsWith("localhost.") ||
    bareHost === "ip6-localhost" ||
    bareHost === "ip6-loopback" ||
    bareHost.endsWith(".local") ||
    bareHost.endsWith(".internal") ||
    bareHost.endsWith(".localdomain");
  if (isLocalHostSuffix && !policy.allowLoopbackForConfiguredHosts) {
    return { ok: false, code: "acquisition.unsafe_redirect", reason: `Blocked local/internal host "${bareHost}".` };
  }

  if (hostIpType !== 0) {
    if (isNonPublicIp(bareHost) && !policy.allowNonPublicIpForConfiguredHosts) {
      return { ok: false, code: "acquisition.unsafe_redirect", reason: `Blocked non-public IP destination "${bareHost}".` };
    }
    return {
      ok: true,
      url: parsed,
      hostname: bareHost,
      pinned: { address: bareHost, family: hostIpType === 6 ? 6 : 4 },
    };
  }

  if (!resolveHostFn) {
    return {
      ok: false,
      code: "acquisition.transport_misconfigured",
      reason: "DNS resolver unavailable; failing closed.",
    };
  }

  const resolvedIps = await resolveHostFn(bareHost);
  if (!resolvedIps.length) {
    return {
      ok: false,
      code: "acquisition.dns_failed",
      reason: `DNS resolution returned no addresses for "${bareHost}".`,
    };
  }
  const candidates: PinnedIpAddress[] = [];
  for (const rawIp of resolvedIps) {
    const cleaned = rawIp.trim().replace(/^\[|\]$/g, "");
    const fam = net.isIP(cleaned);
    if (fam !== 4 && fam !== 6) {
      return { ok: false, code: "acquisition.dns_failed", reason: `Invalid resolved IP "${rawIp}" for "${bareHost}".` };
    }
    if (isNonPublicIp(cleaned) && !policy.allowNonPublicIpForConfiguredHosts) {
      return {
        ok: false,
        code: "acquisition.unsafe_redirect",
        reason: `Hostname "${bareHost}" resolved to non-public IP "${rawIp}".`,
      };
    }
    candidates.push({ address: cleaned, family: fam });
  }

  return { ok: true, url: parsed, hostname: bareHost, pinned: candidates[0] };
}

export type SecureHttpResponse = {
  ok: boolean;
  status: number;
  statusText: string;
  finalUrl: string;
  headers: Headers;
  bodyBytes?: Buffer;
  fileBytes?: number;
};

/**
 * Centralized Phase 6C outbound HTTPS/HTTP client guaranteeing:
 * - Exact trusted-host allowlist enforcement & HTTPS-only default
 * - Single-shot DNS validation rejecting mixed public/non-public answers
 * - Socket-level IP pinning via Node `http`/`https` `lookup` + `agent: false`
 * - Hostname preservation for `Host` headers, TLS SNI, and certificate checks
 * - Per-hop `redirect: "manual"` re-validation & re-pinning
 * - Request timeouts and streaming maxBytes enforcement
 */
export class SecureHttpClient {
  readonly policy: SecureHttpPolicy;
  private readonly resolveHostFn: ResolveHostLike;
  private readonly httpModule: Pick<typeof http, "request">;
  private readonly httpsModule: Pick<typeof https, "request">;

  constructor(policy: SecureHttpPolicy, transport: ControlledTransportFactory = {}) {
    assertNoUnpinnedTransportOverride(transport);
    this.policy = policy;
    this.resolveHostFn =
      transport.resolveHostFn ??
      (async (host: string) => {
        const addrs = await dns.promises.lookup(host, { all: true });
        return addrs.map((a) => a.address);
      });
    this.httpModule = transport.httpModule ?? http;
    this.httpsModule = transport.httpsModule ?? https;
    if (typeof this.httpsModule.request !== "function" || typeof this.httpModule.request !== "function") {
      throw new Error("SecurityError: Controlled transport must expose standard http/https request functions.");
    }
  }

  private openSocketRequest(
    validated: Extract<SecureUrlValidation, { ok: true }>,
    init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
    streamToTmpPath?: string,
    maxBytes?: number,
  ): Promise<{ status: number; statusText: string; headers: Headers; body?: Buffer; fileBytes?: number }> {
    const parsed = validated.url;
    const pinned = validated.pinned;
    const bareHost = validated.hostname;
    const isHttps = parsed.protocol === "https:";
    const port = parsed.port ? Number(parsed.port) : (isHttps ? 443 : 80);
    const pathWithQuery = `${parsed.pathname || "/"}${parsed.search || ""}`;

    const outHeaders: Record<string, string> = {
      "User-Agent": "StorobloxStudio/6C",
      ...(init.headers ?? {}),
    };
    if (!Object.keys(outHeaders).some((k) => k.toLowerCase() === "host")) {
      outHeaders.Host = parsed.host;
    }
    const payloadBuf = init.body !== undefined ? Buffer.from(init.body, "utf8") : undefined;
    if (payloadBuf && !Object.keys(outHeaders).some((k) => k.toLowerCase() === "content-length")) {
      outHeaders["Content-Length"] = String(payloadBuf.byteLength);
    }

    return new Promise((resolve, reject) => {
      const customLookup = pinned
        ? (
            _reqHost: string,
            lookupOpts: unknown,
            cb: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void,
          ) => {
            if (lookupOpts && typeof lookupOpts === "object" && "all" in lookupOpts && (lookupOpts as { all?: boolean }).all) {
              cb(null, [{ address: pinned.address, family: pinned.family }]);
            } else {
              cb(null, pinned.address, pinned.family);
            }
          }
        : undefined;

      const reqOpts: https.RequestOptions = {
        protocol: parsed.protocol,
        hostname: bareHost,
        port,
        path: pathWithQuery,
        method: init.method ?? "GET",
        headers: outHeaders,
        agent: false,
        signal: init.signal,
        ...(customLookup ? { lookup: customLookup as unknown as http.ClientRequestArgs["lookup"] } : {}),
        ...(isHttps && net.isIP(bareHost) === 0 ? { servername: bareHost } : {}),
      };

      let req: http.ClientRequest;
      try {
        req = isHttps ? this.httpsModule.request(reqOpts) : this.httpModule.request(reqOpts);
      } catch (err) {
        reject(err);
        return;
      }

      let done = false;
      const fail = (err: unknown) => {
        if (done) return;
        done = true;
        reject(err);
      };

      req.on("error", fail);
      req.on("response", (res) => {
        const status = res.statusCode ?? 500;
        const statusText = res.statusMessage ?? "";
        const headers = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (Array.isArray(v)) {
            for (const item of v) headers.append(k, item);
          } else if (typeof v === "string") {
            headers.set(k, v);
          }
        }

        if (status >= 300 && status < 400) {
          res.destroy();
          done = true;
          resolve({ status, statusText, headers });
          return;
        }

        const byteLimit = maxBytes ?? this.policy.maxBytes ?? 60 * 1024 * 1024;
        const contentLen = Number(headers.get("content-length") ?? 0);
        if (contentLen > byteLimit) {
          res.destroy();
          fail(Object.assign(new Error(`Remote payload ${contentLen} exceeds max limit ${byteLimit}.`), { code: "acquisition.download_failed" }));
          return;
        }

        if (status < 200 || status >= 300) {
          res.destroy();
          done = true;
          resolve({ status, statusText, headers });
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;
        let ended = false;
        let fd: number | null = null;
        if (streamToTmpPath) {
          fs.mkdirSync(path.dirname(streamToTmpPath), { recursive: true });
          fd = fs.openSync(streamToTmpPath, "w");
        }

        const closeFd = () => {
          if (fd !== null) {
            try {
              fs.closeSync(fd);
            } catch {
              // Ignore close failure
            }
            fd = null;
          }
        };

        res.on("data", (chunk: Buffer) => {
          if (done) return;
          received += chunk.byteLength;
          if (received > byteLimit) {
            closeFd();
            res.destroy();
            fail(
              Object.assign(new Error(`Streaming payload (${received} bytes) exceeds max limit ${byteLimit}.`), {
                code: "acquisition.download_failed",
              }),
            );
            return;
          }
          if (fd !== null) {
            fs.writeSync(fd, chunk);
          } else {
            chunks.push(chunk);
          }
        });

        res.on("error", (err) => {
          ended = true;
          closeFd();
          fail(err);
        });

        res.on("end", () => {
          ended = true;
          closeFd();
          if (done) return;
          if (contentLen > 0 && received !== contentLen) {
            fail(
              Object.assign(new Error(`Interrupted transfer: received ${received} of ${contentLen} bytes.`), {
                code: "acquisition.download_failed",
              }),
            );
            return;
          }
          done = true;
          resolve({
            status,
            statusText,
            headers,
            ...(fd === null ? { body: Buffer.concat(chunks) } : { fileBytes: received }),
          });
        });

        res.on("close", () => {
          if (!ended && !done) {
            closeFd();
            fail(Object.assign(new Error("Connection closed before transfer completed."), { code: "acquisition.download_failed" }));
          }
        });
      });

      if (payloadBuf) req.write(payloadBuf);
      req.end();
    });
  }

  private async executeWithRedirects(
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number; maxBytes?: number },
    streamDestPath?: string,
  ): Promise<SecureHttpResponse> {
    const timeoutMs = init.timeoutMs ?? this.policy.timeoutMs ?? 30_000;
    const maxRedirects = this.policy.maxRedirects ?? 5;
    const tmpPath = streamDestPath
      ? `${streamDestPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.part`
      : undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let currentUrl = url;
      let validated = await validateSecureOutboundUrl(currentUrl, this.policy, this.resolveHostFn);
      if (!validated.ok) {
        throw Object.assign(new Error(validated.reason), { code: validated.code });
      }

      for (let hop = 0; hop <= maxRedirects; hop++) {
        const res = await this.openSocketRequest(
          validated,
          { method: init.method, headers: init.headers, body: init.body, signal: controller.signal },
          tmpPath,
          init.maxBytes,
        );

        if (res.status >= 300 && res.status < 400) {
          const loc = res.headers.get("location");
          if (!loc) {
            throw Object.assign(new Error(`Redirect response (HTTP ${res.status}) missing Location header.`), {
              code: "acquisition.unsafe_redirect",
            });
          }
          if (hop === maxRedirects) {
            throw Object.assign(new Error(`Exceeded maximum redirects (${maxRedirects}) starting from ${url}.`), {
              code: "acquisition.unsafe_redirect",
            });
          }
          let nextUrl: string;
          try {
            nextUrl = new URL(loc, currentUrl).toString();
          } catch {
            throw Object.assign(new Error(`Invalid redirect Location "${loc}".`), {
              code: "acquisition.unsafe_redirect",
            });
          }
          const nextValidated = await validateSecureOutboundUrl(nextUrl, this.policy, this.resolveHostFn);
          if (!nextValidated.ok) {
            throw Object.assign(new Error(`Blocked redirect to "${nextUrl}": ${nextValidated.reason}`), {
              code: nextValidated.code,
            });
          }
          currentUrl = nextUrl;
          validated = nextValidated;
          continue;
        }

        if (tmpPath && streamDestPath && res.status >= 200 && res.status < 300) {
          fs.renameSync(tmpPath, streamDestPath);
        }
        return {
          ok: res.status >= 200 && res.status < 300,
          status: res.status,
          statusText: res.statusText,
          finalUrl: currentUrl,
          headers: res.headers,
          bodyBytes: res.body,
          fileBytes: res.fileBytes,
        };
      }

      throw Object.assign(new Error(`Redirect loop aborted for ${url}.`), { code: "acquisition.unsafe_redirect" });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw Object.assign(new Error(`Request timed out after ${timeoutMs}ms fetching ${url}.`), {
          code: "acquisition.timeout",
        });
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (tmpPath && fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore best-effort cleanup failure
        }
      }
    }
  }

  async requestJson<T = unknown>(
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number; maxBytes?: number } = {},
  ): Promise<{ ok: boolean; status: number; statusText: string; finalUrl: string; data?: T }> {
    const res = await this.executeWithRedirects(url, { ...init, maxBytes: init.maxBytes ?? 16 * 1024 * 1024 });
    if (!res.ok) {
      return { ok: false, status: res.status, statusText: res.statusText, finalUrl: res.finalUrl };
    }
    const data = JSON.parse((res.bodyBytes ?? Buffer.alloc(0)).toString("utf8")) as T;
    return { ok: true, status: res.status, statusText: res.statusText, finalUrl: res.finalUrl, data };
  }

  async requestBytes(
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number; maxBytes?: number } = {},
  ): Promise<{ ok: boolean; status: number; statusText: string; finalUrl: string; bytes?: Buffer }> {
    const res = await this.executeWithRedirects(url, init);
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      finalUrl: res.finalUrl,
      bytes: res.bodyBytes,
    };
  }

  async downloadToFile(
    url: string,
    destPath: string,
    init: { maxBytes?: number; timeoutMs?: number; headers?: Record<string, string> } = {},
  ): Promise<{ ok: boolean; status: number; statusText: string; finalUrl: string; bytes: number }> {
    const res = await this.executeWithRedirects(url, init, destPath);
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      finalUrl: res.finalUrl,
      bytes: res.fileBytes ?? 0,
    };
  }
}

export function isApprovedUrlForHosts(rawUrl: string, allowlist: ReadonlySet<string>): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = normalizeHostname(parsed.hostname);
    if (net.isIP(host.split("%")[0]) !== 0) return false;
    return isApprovedHost(host, allowlist);
  } catch {
    return false;
  }
}
