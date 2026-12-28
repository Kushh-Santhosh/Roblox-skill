import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type {
  AssetBoundingBox,
  AssetCategory,
  AssetDiagnostic,
  AssetLicenseInfo,
  AssetMaterialSummary,
  AssetQualityReport,
  AssetTextureInfo,
  QualityBudget,
  RigCompatibilityInfo,
  Vec3,
} from "../types";
import { applyQualityBudgetChecks } from "./qualityBudgets";

export const R15_REQUIRED_JOINTS = [
  "Pelvis",
  "TorsoJ",
  "HeadJ",
  "Shoulder_L",
  "Shoulder_R",
  "Elbow_L",
  "Elbow_R",
  "Hip_L",
  "Hip_R",
  "Knee_L",
  "Knee_R",
] as const;

export type GlbInspectionResult = {
  valid: boolean;
  fileSizeBytes: number;
  contentHash: string;
  meshCount: number;
  polyCount: number;
  vertexCount: number;
  hasUvs: boolean;
  hasNormals: boolean;
  hasBrokenNormals: boolean;
  boundingBox?: AssetBoundingBox;
  originGrounded: boolean;
  textureInfo: AssetTextureInfo;
  materialSummary: AssetMaterialSummary;
  rigCompatibility: RigCompatibilityInfo;
  nodeNames: readonly string[];
  dependencies?: readonly string[];
  diagnostics: readonly AssetDiagnostic[];
};

export function resolveSafeRelativeAssetPath(baseDir: string, rawUri: string): { ok: true; absPath: string; relPath: string } | { ok: false; reason: string } {
  if (!rawUri || typeof rawUri !== "string") {
    return { ok: false, reason: "Dependency URI must be a non-empty string." };
  }
  const trimmed = rawUri.trim();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return { ok: false, reason: `Disallowed non-relative URI scheme in "${trimmed}".` };
  }
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return { ok: false, reason: `Malformed URL-encoded URI "${trimmed}".` };
  }
  if (path.isAbsolute(decoded) || decoded.startsWith("\\") || decoded.includes("\0")) {
    return { ok: false, reason: `Disallowed absolute or unsafe path "${trimmed}".` };
  }
  const absBase = path.resolve(baseDir);
  const absTarget = path.resolve(absBase, decoded);
  if (absTarget !== absBase && !absTarget.startsWith(`${absBase}${path.sep}`)) {
    return { ok: false, reason: `Path traversal detected in dependency URI "${trimmed}".` };
  }
  const realBase = fs.existsSync(absBase) ? fs.realpathSync(absBase) : absBase;
  const relNorm = path.relative(absBase, absTarget);
  let walk = absBase;
  for (const seg of relNorm.split(path.sep).filter(Boolean)) {
    walk = path.join(walk, seg);
    if (!fs.existsSync(walk)) continue;
    if (fs.lstatSync(walk).isSymbolicLink()) {
      const targetReal = fs.realpathSync(walk);
      if (targetReal !== realBase && !targetReal.startsWith(`${realBase}${path.sep}`)) {
        return { ok: false, reason: `Symlink escape detected in dependency URI "${trimmed}".` };
      }
    }
  }
  return {
    ok: true,
    absPath: absTarget,
    relPath: path.relative(absBase, absTarget).split(path.sep).join("/"),
  };
}

export function sha256File(filePath: string): string {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

export function sha256String(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function readImageDimensions(buf: Buffer): { width: number; height: number; format: string } | null {
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height at offsets 16..24
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height, format: "png" };
  }
  // JPEG signature: FF D8
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb)) {
        const height = buf.readUInt16BE(i + 5);
        const width = buf.readUInt16BE(i + 7);
        if (width > 0 && height > 0) return { width, height, format: "jpg" };
      }
      i += 2 + len;
    }
  }
  // Radiance HDR header: look for `-Y <H> +X <W>`
  const headerSlice = buf.subarray(0, Math.min(512, buf.length)).toString("latin1");
  const hdrMatch = /-Y\s+(\d+)\s+\+X\s+(\d+)/.exec(headerSlice);
  if (hdrMatch) {
    return { width: Number(hdrMatch[2]), height: Number(hdrMatch[1]), format: "hdr" };
  }
  // WebP RIFF container (`RIFF....WEBP` + VP8X / VP8L / VP8 )
  if (
    buf.length >= 24 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    const chunkId = buf.toString("ascii", 12, 16);
    if (chunkId === "VP8X" && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { width, height, format: "webp" };
    } else if (chunkId === "VP8L" && buf.length >= 25 && buf[20] === 0x2f) {
      const bits = buf[21] | (buf[22] << 8) | (buf[23] << 16) | (buf[24] << 24);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height, format: "webp" };
    } else if (chunkId === "VP8 " && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height, format: "webp" };
    }
  }
  // KTX2 compressed container (`\xABKTX 20\xBB\r\n\x1A\n`, width/height at offsets 20..28)
  if (
    buf.length >= 28 &&
    buf[0] === 0xab &&
    buf.toString("ascii", 1, 7) === "KTX 20" &&
    buf[7] === 0xbb
  ) {
    const width = buf.readUInt32LE(20);
    const height = buf.readUInt32LE(24);
    if (width > 0 && height > 0) return { width, height, format: "ktx2" };
  }
  return null;
}

function mat4Identity(): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4Multiply(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function nodeLocalMatrix(node: Record<string, any>): number[] {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    return node.matrix.map(Number);
  }
  const t = Array.isArray(node.translation) ? node.translation.map(Number) : [0, 0, 0];
  const r = Array.isArray(node.rotation) ? node.rotation.map(Number) : [0, 0, 0, 1];
  const s = Array.isArray(node.scale) ? node.scale.map(Number) : [1, 1, 1];
  const [x, y, z, w] = r;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

function transformPoint(m: readonly number[], p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

function computeMeshNodeMatrices(gltf: Record<string, any>): Map<number, number[][]> {
  const nodes: any[] = Array.isArray(gltf.nodes) ? gltf.nodes : [];
  const map = new Map<number, number[][]>();
  const sceneIdx = typeof gltf.scene === "number" ? gltf.scene : 0;
  const roots: number[] = Array.isArray(gltf.scenes?.[sceneIdx]?.nodes)
    ? gltf.scenes[sceneIdx].nodes
    : nodes.map((_, i) => i);

  const visit = (nodeIdx: number, parentMat: readonly number[], seen: Set<number>) => {
    if (seen.has(nodeIdx) || !nodes[nodeIdx]) return;
    seen.add(nodeIdx);
    const node = nodes[nodeIdx];
    const worldMat = mat4Multiply(parentMat, nodeLocalMatrix(node));
    if (typeof node.mesh === "number") {
      (map.get(node.mesh) ?? map.set(node.mesh, []).get(node.mesh)!).push(worldMat);
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) visit(child, worldMat, seen);
    }
    seen.delete(nodeIdx);
  };
  const rootSeen = new Set<number>();
  for (const r of roots) visit(r, mat4Identity(), rootSeen);
  return map;
}

function getBufferViewData(
  gltf: Record<string, any>,
  buffersByIndex: ReadonlyMap<number, Buffer>,
  bufferViewIndex: number,
): { slice: Buffer; viewByteOffset: number } | null {
  const bv = gltf.bufferViews?.[bufferViewIndex];
  if (!bv || typeof bv.byteLength !== "number") return null;
  const bufIdx = typeof bv.buffer === "number" ? bv.buffer : 0;
  const backing = buffersByIndex.get(bufIdx);
  if (!backing) return null;
  const start = bv.byteOffset || 0;
  const end = start + bv.byteLength;
  if (start < 0 || end > backing.length) return null;
  return { slice: backing.subarray(start, end), viewByteOffset: 0 };
}

function readAccessorBounds(
  gltf: Record<string, any>,
  buffersByIndex: ReadonlyMap<number, Buffer>,
  accessorIndex: number,
): { min: Vec3; max: Vec3; count: number; brokenNormals?: boolean } | null {
  const accessor = gltf.accessors?.[accessorIndex];
  if (!accessor || typeof accessor.count !== "number") return null;
  if (Array.isArray(accessor.min) && accessor.min.length === 3 && Array.isArray(accessor.max) && accessor.max.length === 3) {
    const min: Vec3 = [Number(accessor.min[0]), Number(accessor.min[1]), Number(accessor.min[2])];
    const max: Vec3 = [Number(accessor.max[0]), Number(accessor.max[1]), Number(accessor.max[2])];
    if ([...min, ...max].every(Number.isFinite)) return { min, max, count: accessor.count };
  }
  if (accessor.bufferView === undefined || accessor.componentType !== 5126 || accessor.type !== "VEC3") {
    return null;
  }
  const bvData = getBufferViewData(gltf, buffersByIndex, accessor.bufferView);
  const bv = gltf.bufferViews?.[accessor.bufferView];
  if (!bvData || !bv) return null;
  const stride = bv.byteStride || 12;
  const baseOffset = accessor.byteOffset || 0;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < accessor.count; i++) {
    const off = baseOffset + i * stride;
    if (off + 12 > bvData.slice.length) break;
    const x = bvData.slice.readFloatLE(off);
    const y = bvData.slice.readFloatLE(off + 4);
    const z = bvData.slice.readFloatLE(off + 8);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    if (x < min[0]) min[0] = x;
    if (y < min[1]) min[1] = y;
    if (z < min[2]) min[2] = z;
    if (x > max[0]) max[0] = x;
    if (y > max[1]) max[1] = y;
    if (z > max[2]) max[2] = z;
  }
  return Number.isFinite(min[0]) ? { min, max, count: accessor.count } : null;
}

function hasZeroLengthNormal(
  gltf: Record<string, any>,
  buffersByIndex: ReadonlyMap<number, Buffer>,
  accessorIndex: number,
): boolean {
  const accessor = gltf.accessors?.[accessorIndex];
  if (!accessor || accessor.bufferView === undefined || accessor.componentType !== 5126 || accessor.type !== "VEC3") {
    return false;
  }
  const bvData = getBufferViewData(gltf, buffersByIndex, accessor.bufferView);
  const bv = gltf.bufferViews?.[accessor.bufferView];
  if (!bvData || !bv) return false;
  const stride = bv.byteStride || 12;
  const baseOffset = accessor.byteOffset || 0;
  const sampleStep = Math.max(1, Math.floor(accessor.count / 128));
  for (let i = 0; i < accessor.count; i += sampleStep) {
    const off = baseOffset + i * stride;
    if (off + 12 > bvData.slice.length) break;
    const x = bvData.slice.readFloatLE(off);
    const y = bvData.slice.readFloatLE(off + 4);
    const z = bvData.slice.readFloatLE(off + 8);
    const len = Math.hypot(x, y, z);
    if (!Number.isFinite(len) || len < 0.05) return true;
  }
  return false;
}

function decodeDataUri(uri: string): Buffer | null {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/i.exec(uri);
  if (!m) return null;
  const isBase64 = Boolean(m[2]);
  return isBase64 ? Buffer.from(m[3], "base64") : Buffer.from(decodeURIComponent(m[3]), "utf8");
}

export function inspectGlbFile(filePath: string, assetId = path.basename(filePath)): GlbInspectionResult {
  const diagnostics: AssetDiagnostic[] = [];
  const emptyTexture: AssetTextureInfo = {
    count: 0,
    maxWidth: 0,
    maxHeight: 0,
    hasBaseColor: false,
    hasNormalMap: false,
    hasRoughnessMap: false,
    formats: [],
    missingReferences: [],
  };
  const emptyMats: AssetMaterialSummary = { count: 0, names: [], pbrCount: 0, emissiveCount: 0 };
  const emptyRig: RigCompatibilityInfo = { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] };

  const emptyInspectResult = (hash = "", size = 0): GlbInspectionResult => ({
    valid: false,
    fileSizeBytes: size,
    contentHash: hash,
    meshCount: 0,
    polyCount: 0,
    vertexCount: 0,
    hasUvs: false,
    hasNormals: false,
    hasBrokenNormals: false,
    originGrounded: false,
    textureInfo: emptyTexture,
    materialSummary: emptyMats,
    rigCompatibility: emptyRig,
    nodeNames: [],
    dependencies: [],
    diagnostics,
  });

  if (!fs.existsSync(filePath)) {
    diagnostics.push({ severity: "error", code: "glb.missing_file", message: `GLB file not found: ${filePath}`, assetId });
    return emptyInspectResult();
  }

  const buf = fs.readFileSync(filePath);
  const contentHash = crypto.createHash("sha256").update(buf).digest("hex");
  const fileSizeBytes = buf.length;

  if (buf.length < 20 || buf.toString("ascii", 0, 4) !== "glTF") {
    diagnostics.push({ severity: "error", code: "glb.invalid_header", message: `Invalid GLB magic header in ${filePath}.`, assetId });
    return emptyInspectResult(contentHash, fileSizeBytes);
  }

  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  if (version !== 2 || totalLen > buf.length || totalLen < 20) {
    diagnostics.push({ severity: "error", code: "glb.corrupt_container", message: `GLB container version/length mismatch (${version}, ${totalLen}/${buf.length}).`, assetId });
    return emptyInspectResult(contentHash, fileSizeBytes);
  }

  let offset = 12;
  let gltf: Record<string, any> | null = null;
  let binChunk: Buffer | null = null;
  while (offset + 8 <= totalLen) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLen;
    if (chunkEnd > buf.length) {
      diagnostics.push({ severity: "error", code: "glb.truncated_chunk", message: `GLB chunk extends beyond EOF (${chunkEnd} > ${buf.length}).`, assetId });
      return emptyInspectResult(contentHash, fileSizeBytes);
    }
    if (chunkType === 0x4e4f534a && !gltf) {
      try {
        gltf = JSON.parse(buf.subarray(chunkStart, chunkEnd).toString("utf8"));
      } catch (err) {
        diagnostics.push({ severity: "error", code: "glb.invalid_json", message: `Malformed GLB JSON chunk: ${String(err)}`, assetId });
        return emptyInspectResult(contentHash, fileSizeBytes);
      }
    } else if (chunkType === 0x004e4942 && !binChunk) {
      binChunk = buf.subarray(chunkStart, chunkEnd);
    }
    offset = chunkEnd;
  }

  if (!gltf || typeof gltf !== "object") {
    diagnostics.push({ severity: "error", code: "glb.missing_json", message: `GLB file has no JSON chunk.`, assetId });
    return emptyInspectResult(contentHash, fileSizeBytes);
  }

  const buffersByIndex = new Map<number, Buffer>();
  if (binChunk) buffersByIndex.set(0, binChunk);
  return inspectGltfDocument(gltf, buffersByIndex, path.dirname(filePath), fileSizeBytes, contentHash, assetId, diagnostics);
}

export function inspectGltfFile(filePath: string, assetId = path.basename(filePath)): GlbInspectionResult {
  const diagnostics: AssetDiagnostic[] = [];
  const emptyTexture: AssetTextureInfo = {
    count: 0,
    maxWidth: 0,
    maxHeight: 0,
    hasBaseColor: false,
    hasNormalMap: false,
    hasRoughnessMap: false,
    formats: [],
    missingReferences: [],
  };
  const emptyMats: AssetMaterialSummary = { count: 0, names: [], pbrCount: 0, emissiveCount: 0 };
  const emptyRig: RigCompatibilityInfo = { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] };
  const fail = (hash = "", size = 0): GlbInspectionResult => ({
    valid: false,
    fileSizeBytes: size,
    contentHash: hash,
    meshCount: 0,
    polyCount: 0,
    vertexCount: 0,
    hasUvs: false,
    hasNormals: false,
    hasBrokenNormals: false,
    originGrounded: false,
    textureInfo: emptyTexture,
    materialSummary: emptyMats,
    rigCompatibility: emptyRig,
    nodeNames: [],
    dependencies: [],
    diagnostics,
  });

  if (!fs.existsSync(filePath)) {
    diagnostics.push({ severity: "error", code: "gltf.missing_file", message: `glTF file not found: ${filePath}`, assetId });
    return fail();
  }

  const rawJson = fs.readFileSync(filePath);
  const fileSizeBytes = rawJson.length;
  let gltf: Record<string, any>;
  try {
    gltf = JSON.parse(rawJson.toString("utf8"));
  } catch (err) {
    diagnostics.push({ severity: "error", code: "gltf.invalid_json", message: `Malformed glTF JSON: ${String(err)}`, assetId });
    return fail(crypto.createHash("sha256").update(rawJson).digest("hex"), fileSizeBytes);
  }

  if (!gltf || typeof gltf !== "object" || !String(gltf.asset?.version ?? "").startsWith("2.")) {
    diagnostics.push({ severity: "error", code: "gltf.invalid_version", message: `glTF 2.0 header missing or unsupported version.`, assetId });
    return fail(crypto.createHash("sha256").update(rawJson).digest("hex"), fileSizeBytes);
  }

  const baseDir = path.dirname(filePath);
  const buffers: any[] = Array.isArray(gltf.buffers) ? gltf.buffers : [];
  const buffersByIndex = new Map<number, Buffer>();
  const deps = new Set<string>();
  const hashParts: string[] = [crypto.createHash("sha256").update(rawJson).digest("hex")];
  let totalBytes = fileSizeBytes;

  buffers.forEach((b, idx) => {
    const uri = b?.uri;
    if (typeof uri !== "string") {
      diagnostics.push({ severity: "error", code: "gltf.missing_buffer_uri", message: `Buffer #${idx} lacks URI in external glTF.`, assetId });
      return;
    }
    if (uri.startsWith("data:")) {
      const dec = decodeDataUri(uri);
      if (!dec) {
        diagnostics.push({ severity: "error", code: "gltf.invalid_buffer_data_uri", message: `Buffer #${idx} has malformed data URI.`, assetId });
      } else {
        buffersByIndex.set(idx, dec);
      }
      return;
    }
    const safe = resolveSafeRelativeAssetPath(baseDir, uri);
    if (!safe.ok) {
      diagnostics.push({ severity: "error", code: "gltf.unsafe_buffer_path", message: safe.reason, assetId });
      return;
    }
    if (!fs.existsSync(safe.absPath)) {
      diagnostics.push({ severity: "error", code: "gltf.missing_buffer_file", message: `Referenced buffer missing: ${uri}`, assetId });
      return;
    }
    const binBuf = fs.readFileSync(safe.absPath);
    if (typeof b.byteLength === "number" && binBuf.length < b.byteLength) {
      diagnostics.push({ severity: "error", code: "gltf.truncated_buffer_file", message: `Referenced buffer ${uri} shorter than byteLength (${binBuf.length} < ${b.byteLength}).`, assetId });
      return;
    }
    buffersByIndex.set(idx, binBuf);
    deps.add(safe.relPath);
    totalBytes += binBuf.length;
    hashParts.push(`${safe.relPath}:${crypto.createHash("sha256").update(binBuf).digest("hex")}`);
  });

  const combinedHash = crypto.createHash("sha256").update(hashParts.sort().join("|")).digest("hex");
  const inspected = inspectGltfDocument(gltf, buffersByIndex, baseDir, totalBytes, combinedHash, assetId, diagnostics);
  const allDepHashes = [...hashParts];
  for (const relDep of inspected.dependencies ?? []) {
    if (deps.has(relDep)) continue;
    const depAbs = path.resolve(baseDir, relDep);
    if (fs.existsSync(depAbs)) {
      const st = fs.statSync(depAbs);
      totalBytes += st.size;
      allDepHashes.push(`${relDep}:${sha256File(depAbs)}`);
      deps.add(relDep);
    }
  }
  return {
    ...inspected,
    fileSizeBytes: totalBytes,
    contentHash: crypto.createHash("sha256").update(allDepHashes.sort().join("|")).digest("hex"),
    dependencies: [...deps].sort(),
  };
}

function inspectGltfDocument(
  gltf: Record<string, any>,
  buffersByIndex: ReadonlyMap<number, Buffer>,
  baseDir: string,
  fileSizeBytes: number,
  contentHash: string,
  assetId: string,
  diagnostics: AssetDiagnostic[],
): GlbInspectionResult {

  const extensionsUsed: string[] = Array.isArray(gltf.extensionsUsed) ? gltf.extensionsUsed.map(String) : [];
  const extensionsRequired: string[] = Array.isArray(gltf.extensionsRequired) ? gltf.extensionsRequired.map(String) : [];
  if (extensionsUsed.includes("KHR_draco_mesh_compression") || extensionsRequired.includes("KHR_draco_mesh_compression")) {
    diagnostics.push({
      severity: "warning",
      code: "glb.draco_compressed",
      message: "Asset uses KHR_draco_mesh_compression; triangle/vertex bounds may rely on compressed payloads unless decoded.",
      assetId,
    });
  }
  const hasBasisuExt = extensionsUsed.includes("KHR_texture_basisu") || extensionsRequired.includes("KHR_texture_basisu");
  if (hasBasisuExt) {
    diagnostics.push({
      severity: "warning",
      code: "glb.compressed_texture_extension",
      message: "Asset uses untranscoded KHR_texture_basisu compressed textures; pixel dimensions and GPU payload cannot be decoded without transcoding.",
      assetId,
    });
  }
  if (extensionsUsed.includes("EXT_meshopt_compression")) {
    diagnostics.push({
      severity: "info",
      code: "glb.compressed_extension",
      message: "Asset declares compressed glTF extension(s): EXT_meshopt_compression.",
      assetId,
    });
  }

  const meshes: any[] = Array.isArray(gltf.meshes) ? gltf.meshes : [];
  const accessors: any[] = Array.isArray(gltf.accessors) ? gltf.accessors : [];
  const materials: any[] = Array.isArray(gltf.materials) ? gltf.materials : [];
  const images: any[] = Array.isArray(gltf.images) ? gltf.images : [];
  const nodes: any[] = Array.isArray(gltf.nodes) ? gltf.nodes : [];

  let polyCount = 0;
  let vertexCount = 0;
  let hasUvs = false;
  let hasNormals = false;
  let hasBrokenNormals = false;
  const gMin: Vec3 = [Infinity, Infinity, Infinity];
  const gMax: Vec3 = [-Infinity, -Infinity, -Infinity];
  const meshMatrices = computeMeshNodeMatrices(gltf);

  meshes.forEach((mesh, meshIndex) => {
    const matrices = meshMatrices.get(meshIndex) ?? [mat4Identity()];
    const primitives: any[] = Array.isArray(mesh?.primitives) ? mesh.primitives : [];
    for (const prim of primitives) {
      const attrs = prim?.attributes ?? {};
      const posIdx = attrs.POSITION;
      if (typeof posIdx === "number" && accessors[posIdx]) {
        const posAcc = accessors[posIdx];
        vertexCount += Number(posAcc.count || 0);
        const b = readAccessorBounds(gltf, buffersByIndex, posIdx);
        if (b) {
          for (const mat of matrices) {
            for (const cx of [b.min[0], b.max[0]]) {
              for (const cy of [b.min[1], b.max[1]]) {
                for (const cz of [b.min[2], b.max[2]]) {
                  const wp = transformPoint(mat, [cx, cy, cz]);
                  gMin[0] = Math.min(gMin[0], wp[0]); gMin[1] = Math.min(gMin[1], wp[1]); gMin[2] = Math.min(gMin[2], wp[2]);
                  gMax[0] = Math.max(gMax[0], wp[0]); gMax[1] = Math.max(gMax[1], wp[1]); gMax[2] = Math.max(gMax[2], wp[2]);
                }
              }
            }
          }
        }
        const idxCount = typeof prim.indices === "number" && accessors[prim.indices]
          ? Number(accessors[prim.indices].count || 0)
          : Number(posAcc.count || 0);
        polyCount += Math.round(idxCount / 3);
      } else {
        diagnostics.push({ severity: "error", code: "glb.missing_position", message: `Mesh "${mesh.name ?? "?"}" has a primitive without POSITION accessor.`, assetId });
      }
      if (typeof attrs.TEXCOORD_0 === "number") hasUvs = true;
      if (typeof attrs.NORMAL === "number") {
        hasNormals = true;
        if (hasZeroLengthNormal(gltf, buffersByIndex, attrs.NORMAL)) hasBrokenNormals = true;
      }
    }
  });

  if (meshes.length === 0) {
    diagnostics.push({ severity: "error", code: "glb.no_meshes", message: `GLB contains zero meshes.`, assetId });
  }
  if (hasBrokenNormals) {
    diagnostics.push({ severity: "warning", code: "glb.broken_normals", message: `GLB contains near-zero or invalid normals.`, assetId });
  }

  const missingReferences: string[] = [];
  const externalDeps: string[] = [];
  let maxWidth = 0;
  let maxHeight = 0;
  const imgFormats = new Set<string>();

  images.forEach((img, idx) => {
    if (typeof img?.uri === "string") {
      if (img.uri.startsWith("data:")) {
        const dec = decodeDataUri(img.uri);
        const dims = dec ? readImageDimensions(dec) : null;
        if (dims) {
          maxWidth = Math.max(maxWidth, dims.width);
          maxHeight = Math.max(maxHeight, dims.height);
          imgFormats.add(dims.format);
        } else {
          diagnostics.push({ severity: "warning", code: "glb.unreadable_data_image", message: `Image #${idx} data URI has unrecognized format.`, assetId });
        }
        return;
      }
      const safe = resolveSafeRelativeAssetPath(baseDir, img.uri);
      if (!safe.ok) {
        missingReferences.push(img.uri);
        diagnostics.push({ severity: "error", code: "glb.unsafe_texture_uri", message: safe.reason, assetId });
        return;
      }
      if (!fs.existsSync(safe.absPath)) {
        missingReferences.push(img.uri);
        diagnostics.push({ severity: "error", code: "glb.missing_texture_uri", message: `Referenced external texture missing: ${img.uri}`, assetId });
        return;
      }
      const imgBuf = fs.readFileSync(safe.absPath);
      const dims = readImageDimensions(imgBuf);
      if (!dims) {
        missingReferences.push(img.uri);
        diagnostics.push({ severity: "error", code: "glb.corrupt_texture_uri", message: `Referenced external texture is corrupt or unsupported: ${img.uri}`, assetId });
        return;
      }
      externalDeps.push(safe.relPath);
      maxWidth = Math.max(maxWidth, dims.width);
      maxHeight = Math.max(maxHeight, dims.height);
      imgFormats.add(dims.format);
    } else if (typeof img?.bufferView === "number") {
      const imgLabel = img.name ? `Texture #${idx} (${img.name})` : `Texture #${idx}`;
      const mimeType = typeof img.mimeType === "string" ? img.mimeType : "unknown";
      const bvData = getBufferViewData(gltf, buffersByIndex, img.bufferView);
      if (bvData) {
        const dims = readImageDimensions(bvData.slice);
        if (dims && dims.format === "ktx2") {
          // Do not claim decoded texture pixel dimensions for untranscoded KTX2/BasisU payloads
          imgFormats.add("ktx2");
          diagnostics.push({
            severity: "warning",
            code: "glb.compressed_texture_untranscoded",
            message: `${imgLabel} (bufferView ${img.bufferView}, mimeType "${mimeType}") uses untranscoded KTX2/BasisU (KHR_texture_basisu); pixel dimensions cannot be verified without transcoding.`,
            assetId,
          });
        } else if (dims) {
          maxWidth = Math.max(maxWidth, dims.width);
          maxHeight = Math.max(maxHeight, dims.height);
          imgFormats.add(dims.format);
        } else if (mimeType === "image/ktx2") {
          imgFormats.add("ktx2");
          diagnostics.push({
            severity: "warning",
            code: "glb.compressed_texture_untranscoded",
            message: `${imgLabel} (bufferView ${img.bufferView}, mimeType "image/ktx2") uses untranscoded KTX2/BasisU (KHR_texture_basisu); texture payload and dimensions cannot be inspected without transcoding.`,
            assetId,
          });
        } else {
          diagnostics.push({
            severity: "warning",
            code: "glb.unsupported_image_mime",
            message: `${imgLabel} (bufferView ${img.bufferView}, mimeType "${mimeType}") has an unsupported or undecodable embedded image format; dimensions are unknown.`,
            assetId,
          });
        }
      } else {
        missingReferences.push(`bufferView:${img.bufferView}`);
        diagnostics.push({ severity: "error", code: "glb.corrupt_image_bv", message: `Image #${idx} bufferView extends past backing buffer.`, assetId });
      }
    }
  });

  let pbrCount = 0;
  let emissiveCount = 0;
  let hasBaseColor = false;
  let hasNormalMap = false;
  let hasRoughnessMap = false;
  const matNames: string[] = [];
  for (const mat of materials) {
    matNames.push(String(mat?.name ?? `mat_${matNames.length}`));
    if (mat?.pbrMetallicRoughness) {
      pbrCount++;
      if (mat.pbrMetallicRoughness.baseColorTexture !== undefined) hasBaseColor = true;
      if (mat.pbrMetallicRoughness.metallicRoughnessTexture !== undefined) hasRoughnessMap = true;
    }
    if (mat?.normalTexture !== undefined) hasNormalMap = true;
    if (Array.isArray(mat?.emissiveFactor) && mat.emissiveFactor.some((v: number) => v > 0.01)) emissiveCount++;
    else if (mat?.emissiveTexture !== undefined) emissiveCount++;
  }

  const nodeNames = nodes.map((n) => String(n?.name ?? "")).filter(Boolean);
  const matchedJoints = R15_REQUIRED_JOINTS.filter((j) => nodeNames.some((nm) => nm.endsWith(`_${j}`) || nm === j));
  const missingJoints = R15_REQUIRED_JOINTS.filter((j) => !matchedJoints.includes(j));
  const isR15 = matchedJoints.length >= 9;
  const hasSkin = Array.isArray(gltf.skins) && gltf.skins.length > 0;
  const rigCompatibility: RigCompatibilityInfo = isR15
    ? { compatible: missingJoints.length === 0, kind: "r15", matchedJoints, missingJoints }
    : hasSkin
      ? { compatible: true, kind: "rigged_other", matchedJoints, missingJoints }
      : { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] };

  let boundingBox: AssetBoundingBox | undefined;
  let originGrounded = false;
  if (Number.isFinite(gMin[0]) && Number.isFinite(gMax[0])) {
    const size: Vec3 = [gMax[0] - gMin[0], gMax[1] - gMin[1], gMax[2] - gMin[2]];
    const center: Vec3 = [(gMin[0] + gMax[0]) * 0.5, (gMin[1] + gMax[1]) * 0.5, (gMin[2] + gMax[2]) * 0.5];
    boundingBox = { min: gMin, max: gMax, size, center };
    originGrounded = Math.abs(gMin[1]) <= 0.12;
  }

  const hasError = diagnostics.some((d) => d.severity === "error");
  return {
    valid: !hasError,
    fileSizeBytes,
    contentHash,
    meshCount: meshes.length,
    polyCount,
    vertexCount,
    hasUvs,
    hasNormals,
    hasBrokenNormals,
    boundingBox,
    originGrounded,
    textureInfo: {
      count: images.length,
      maxWidth,
      maxHeight,
      hasBaseColor,
      hasNormalMap,
      hasRoughnessMap,
      formats: [...imgFormats].sort(),
      missingReferences,
    },
    materialSummary: {
      count: materials.length,
      names: matNames,
      pbrCount,
      emissiveCount,
    },
    rigCompatibility,
    nodeNames,
    dependencies: externalDeps.sort(),
    diagnostics,
  };
}

export function buildGltfQualityReport(
  filePath: string,
  assetId: string,
  category: AssetCategory,
  license: AssetLicenseInfo,
  budgetOverride?: Partial<QualityBudget>,
): { inspection: GlbInspectionResult; report: AssetQualityReport } {
  const inspection = inspectGltfFile(filePath, assetId);
  const diagnostics: AssetDiagnostic[] = [...inspection.diagnostics];
  const licenseCompliant = license.kind !== "unknown";
  if (!licenseCompliant) {
    diagnostics.push({ severity: "warning", code: "license.unknown", message: `Asset "${assetId}" has unknown license.`, assetId });
  }
  const baseReport: AssetQualityReport = {
    assetId,
    status: inspection.valid ? "validated" : "rejected",
    score: inspection.valid ? 1.0 : 0.1,
    measuredAtHash: inspection.contentHash,
    polyCount: inspection.polyCount,
    meshCount: inspection.meshCount,
    vertexCount: inspection.vertexCount,
    textureInfo: inspection.textureInfo,
    materialSummary: inspection.materialSummary,
    boundingBox: inspection.boundingBox,
    hasUvs: inspection.hasUvs,
    hasNormals: inspection.hasNormals,
    hasBrokenNormals: inspection.hasBrokenNormals,
    originGrounded: inspection.originGrounded,
    licenseCompliant,
    renderingCompatible: inspection.valid && inspection.meshCount > 0,
    diagnostics,
  };
  return {
    inspection,
    report: applyQualityBudgetChecks(baseReport, category, inspection.fileSizeBytes, budgetOverride),
  };
}

export function buildGlbQualityReport(
  filePath: string,
  assetId: string,
  category: AssetCategory,
  license: AssetLicenseInfo,
  budgetOverride?: Partial<QualityBudget>,
): { inspection: GlbInspectionResult; report: AssetQualityReport } {
  const inspection = inspectGlbFile(filePath, assetId);
  const diagnostics: AssetDiagnostic[] = [...inspection.diagnostics];
  const licenseCompliant = license.kind !== "unknown";
  if (!licenseCompliant) {
    diagnostics.push({ severity: "warning", code: "license.unknown", message: `Asset "${assetId}" has unknown license.`, assetId });
  }
  const baseReport: AssetQualityReport = {
    assetId,
    status: inspection.valid ? "validated" : "rejected",
    score: inspection.valid ? 1.0 : 0.1,
    measuredAtHash: inspection.contentHash,
    polyCount: inspection.polyCount,
    meshCount: inspection.meshCount,
    vertexCount: inspection.vertexCount,
    textureInfo: inspection.textureInfo,
    materialSummary: inspection.materialSummary,
    boundingBox: inspection.boundingBox,
    hasUvs: inspection.hasUvs,
    hasNormals: inspection.hasNormals,
    hasBrokenNormals: inspection.hasBrokenNormals,
    originGrounded: inspection.originGrounded,
    licenseCompliant,
    renderingCompatible: inspection.valid && inspection.meshCount > 0,
    diagnostics,
  };
  return {
    inspection,
    report: applyQualityBudgetChecks(baseReport, category, inspection.fileSizeBytes, budgetOverride),
  };
}
