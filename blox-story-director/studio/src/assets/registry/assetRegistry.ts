import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type {
  AssetDiagnostic,
  AssetRecord,
  AssetRegistryDocument,
  AssetSearchQuery,
  AssetValidationStatus,
} from "../types";

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export type RegistryMutationResult = {
  ok: boolean;
  record?: AssetRecord;
  duplicateOfId?: string;
  diagnostics: readonly AssetDiagnostic[];
};

/**
 * Persistent JSON-backed typed asset registry supporting indexing, search,
 * versioned updates, and SHA-256 content-hash duplicate detection.
 */
export class AssetRegistry {
  private readonly records = new Map<string, AssetRecord>();
  private readonly hashIndex = new Map<string, string>();
  private readonly filePath: string | null;
  private saveNonce = 0;

  constructor(storagePath?: string | null) {
    this.filePath = storagePath === undefined ? path.resolve(process.cwd(), "public/assets_6c/registry.json") : storagePath;
    if (this.filePath && fs.existsSync(this.filePath)) {
      this.load();
    }
  }

  get storagePath(): string | null {
    return this.filePath;
  }

  get size(): number {
    return this.records.size;
  }

  load(): readonly AssetDiagnostic[] {
    if (!this.filePath || !fs.existsSync(this.filePath)) return [];
    const diagnostics: AssetDiagnostic[] = [];
    const raw = fs.readFileSync(this.filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AssetRegistryDocument>;
    if (!parsed || !Array.isArray(parsed.assets)) {
      throw new Error(`Invalid asset registry file format at ${this.filePath}`);
    }
    this.records.clear();
    this.hashIndex.clear();
    for (const rec of parsed.assets) {
      const res = this.register(rec, { allowDuplicateHash: true });
      if (!res.ok) diagnostics.push(...res.diagnostics);
    }
    return diagnostics;
  }

  save(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const doc: AssetRegistryDocument = {
      schemaVersion: "1.0.0",
      assets: this.list(),
    };
    const lockPath = `${this.filePath}.lock`;
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${this.saveNonce++}.${crypto.randomBytes(4).toString("hex")}.tmp`;

    let lockFd: number | null = null;
    const deadline = Date.now() + 2500;
    while (lockFd === null) {
      try {
        lockFd = fs.openSync(lockPath, "wx");
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code !== "EEXIST") throw err;
        try {
          const st = fs.statSync(lockPath);
          if (Date.now() - st.mtimeMs > 30_000) {
            fs.unlinkSync(lockPath);
            continue;
          }
        } catch {
          // Lock vanished before stat/unlink; retry immediately
        }
        if (Date.now() >= deadline) {
          throw new Error(`Timed out waiting for asset registry write lock: ${lockPath}`);
        }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15);
      }
    }

    try {
      fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
      fs.renameSync(tmp, this.filePath);
    } finally {
      if (fs.existsSync(tmp)) {
        try {
          fs.unlinkSync(tmp);
        } catch {
          // Ignore best-effort temp cleanup
        }
      }
      if (lockFd !== null) {
        try {
          fs.closeSync(lockFd);
        } catch {
          // Ignore close error
        }
      }
      if (fs.existsSync(lockPath)) {
        try {
          fs.unlinkSync(lockPath);
        } catch {
          // Ignore best-effort lock cleanup
        }
      }
    }
  }

  validateRecord(record: AssetRecord): readonly AssetDiagnostic[] {
    const diagnostics: AssetDiagnostic[] = [];
    const add = (code: string, message: string, severity: AssetDiagnostic["severity"] = "error") =>
      diagnostics.push({ severity, code, message, assetId: record?.id });
    if (!record || typeof record !== "object") {
      add("registry.invalid_record", "Asset record must be an object.");
      return diagnostics;
    }
    if (!record.id?.trim()) add("registry.missing_id", "Asset id must be a non-empty string.");
    if (!record.name?.trim()) add("registry.missing_name", "Asset name must be a non-empty string.");
    if (!record.filePath?.trim()) add("registry.missing_filepath", "Asset filePath must be non-empty.");
    if (!record.contentHash?.trim()) add("registry.missing_hash", "Asset contentHash is required.");
    if (!record.version?.trim()) add("registry.missing_version", "Asset version is required.");
    if (!record.license || typeof record.license.commercialUseAllowed !== "boolean") {
      add("registry.missing_license", "Asset license metadata is required.");
    }
    if (!Number.isFinite(record.polyCount) || record.polyCount < 0) {
      add("registry.invalid_polycount", "Polygon count must be non-negative finite.");
    }
    if (!Array.isArray(record.scale) || record.scale.length !== 3 || record.scale.some((v) => !Number.isFinite(v) || v <= 0)) {
      add("registry.invalid_scale", "Asset scale must be three positive finite numbers.");
    }
    return diagnostics;
  }

  register(
    record: AssetRecord,
    options: { overwrite?: boolean; allowDuplicateHash?: boolean } = {},
  ): RegistryMutationResult {
    const diagnostics = [...this.validateRecord(record)];
    if (diagnostics.some((d) => d.severity === "error")) {
      return { ok: false, diagnostics };
    }
    const existing = this.records.get(record.id);
    if (existing && !options.overwrite) {
      diagnostics.push({
        severity: "error",
        code: "registry.duplicate_id",
        message: `Asset ID "${record.id}" already exists in registry.`,
        assetId: record.id,
      });
      return { ok: false, duplicateOfId: record.id, diagnostics };
    }
    const hashOwner = this.hashIndex.get(record.contentHash);
    if (hashOwner && hashOwner !== record.id && !options.allowDuplicateHash) {
      diagnostics.push({
        severity: "warning",
        code: "registry.duplicate_hash",
        message: `Asset "${record.id}" matches contentHash of existing asset "${hashOwner}".`,
        assetId: record.id,
      });
      return { ok: false, duplicateOfId: hashOwner, diagnostics };
    }
    if (existing && existing.contentHash && existing.contentHash !== record.contentHash && this.hashIndex.get(existing.contentHash) === existing.id) {
      this.hashIndex.delete(existing.contentHash);
    }
    const normalized: AssetRecord = {
      ...structuredClone(record),
      tags: [...new Set(record.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].sort(stable),
      styleTags: record.styleTags ? [...new Set(record.styleTags.map((t) => t.trim().toLowerCase()).filter(Boolean))].sort(stable) : undefined,
    };
    this.records.set(normalized.id, normalized);
    this.hashIndex.set(normalized.contentHash, normalized.id);
    return { ok: true, record: normalized, diagnostics };
  }

  update(id: string, patch: Partial<AssetRecord>): RegistryMutationResult {
    const existing = this.records.get(id);
    if (!existing) {
      return {
        ok: false,
        diagnostics: [{ severity: "error", code: "registry.not_found", message: `Cannot update unknown asset "${id}".`, assetId: id }],
      };
    }
    if (existing.contentHash && patch.contentHash && existing.contentHash !== patch.contentHash) {
      this.hashIndex.delete(existing.contentHash);
    }
    const merged: AssetRecord = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    return this.register(merged, { overwrite: true, allowDuplicateHash: true });
  }

  remove(id: string): boolean {
    const existing = this.records.get(id);
    if (!existing) return false;
    if (this.hashIndex.get(existing.contentHash) === id) {
      this.hashIndex.delete(existing.contentHash);
    }
    return this.records.delete(id);
  }

  get(id: string): AssetRecord | undefined {
    const rec = this.records.get(id);
    return rec ? structuredClone(rec) : undefined;
  }

  findByHash(contentHash: string): AssetRecord | undefined {
    const id = this.hashIndex.get(contentHash);
    return id ? this.get(id) : undefined;
  }

  list(): AssetRecord[] {
    return [...this.records.values()]
      .sort((a, b) => stable(a.id, b.id))
      .map((r) => structuredClone(r));
  }

  search(query: AssetSearchQuery = {}): AssetRecord[] {
    const terms = (query.text ?? "")
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter(Boolean);
    const reqTags = (query.tags ?? []).map((t) => t.toLowerCase());
    const allowedCats = query.categories ?? (query.category ? [query.category] : null);
    const matches = this.list().filter((rec) => {
      if (allowedCats && !allowedCats.includes(rec.category)) return false;
      if (query.sources && !query.sources.includes(rec.source)) return false;
      if (query.formats && !query.formats.includes(rec.format)) return false;
      if (query.requireValidated && rec.validationStatus !== "validated" && rec.validationStatus !== "warning") return false;
      if (query.requireCommercialLicense && !rec.license.commercialUseAllowed) return false;
      if (query.requireRigKind && rec.rigCompatibility.kind !== query.requireRigKind) return false;
      if (query.maxTriangles !== undefined && rec.polyCount > query.maxTriangles) return false;
      if (reqTags.length && !reqTags.every((t) => rec.tags.includes(t) || rec.name.toLowerCase().includes(t) || rec.description.toLowerCase().includes(t))) {
        return false;
      }
      if (terms.length) {
        const haystack = `${rec.id} ${rec.name} ${rec.description} ${rec.tags.join(" ")} ${(rec.styleTags ?? []).join(" ")}`.toLowerCase();
        if (!terms.some((term) => haystack.includes(term))) return false;
      }
      return true;
    });

    const scored = matches.map((rec) => {
      let relevance = 0;
      const hay = `${rec.id} ${rec.name} ${rec.description} ${rec.tags.join(" ")}`.toLowerCase();
      for (const t of terms) if (hay.includes(t)) relevance += rec.tags.includes(t) ? 2 : 1;
      return { rec, relevance };
    });
    scored.sort((a, b) => b.relevance - a.relevance || stable(a.rec.id, b.rec.id));
    const result = scored.map((s) => s.rec);
    return query.limit !== undefined ? result.slice(0, query.limit) : result;
  }

  setValidationStatus(id: string, status: AssetValidationStatus): RegistryMutationResult {
    return this.update(id, { validationStatus: status });
  }
}
