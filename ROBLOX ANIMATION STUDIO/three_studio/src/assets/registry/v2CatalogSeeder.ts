import * as fs from "node:fs";
import * as path from "node:path";
import type { AssetCategory, AssetLicenseInfo, AssetRecord, AssetTextureInfo } from "../types";
import { buildGlbQualityReport, readImageDimensions, sha256File } from "../processing/glbInspector";
import type { AssetRegistry } from "./assetRegistry";

const V2_INTERNAL_LICENSE: AssetLicenseInfo = {
  kind: "proprietary_internal",
  commercialUseAllowed: true,
  attributionRequired: false,
  attributionText: "Storoblox V2 Studio Asset",
};

function inferV2Category(subdir: "chars" | "props" | "town", fileName: string): AssetCategory {
  if (subdir === "chars") {
    if (/(chips_cone|fry_single)/.test(fileName)) return "prop";
    return "character";
  }
  if (subdir === "town") {
    if (/(bush)/.test(fileName)) return "vegetation";
    if (/(lamp)/.test(fileName)) return "lighting";
    if (/(sedan)/.test(fileName)) return "prop";
    if (/(classroom|house|hallway|staircase|apartment|kitchen)/.test(fileName)) return "environment";
    if (/(shop|bridge|school_exterior)/.test(fileName)) return "building";
    return "environment";
  }
  if (/(sofa|armchair|coffee_table|bookshelf|bench)/.test(fileName)) return "furniture";
  if (/(lamp|lantern)/.test(fileName)) return "lighting";
  if (/(tree|bush|foliage|grass)/.test(fileName)) return "vegetation";
  return "prop";
}

function inferTags(subdir: string, slug: string): string[] {
  const tokens = slug
    .replace(/_blender|_v\d+|prop_/g, " ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  const extra: string[] = [subdir, "roblox", "cinematic"];
  if (/milo|amy|ben|noah|lucy/.test(slug)) extra.push("kid", "student", "r15");
  if (/classroom|school/.test(slug)) extra.push("school", "classroom", "education");
  if (/worn|dirty|fracture|trash/.test(slug)) extra.push("aged", "damaged");
  if (/lamp|lantern/.test(slug)) extra.push("light", "emissive");
  return [...new Set([...tokens, ...extra])].sort();
}

export function seedV2AssetLibrary(
  registry: AssetRegistry,
  studioPublicDir = path.resolve(process.cwd(), "public"),
): { added: number; skipped: number; totalScanned: number } {
  const v2Root = path.join(studioPublicDir, "v2");
  let added = 0;
  let skipped = 0;
  let totalScanned = 0;

  for (const subdir of ["chars", "props", "town"] as const) {
    const dir = path.join(v2Root, subdir);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".glb")).sort();
    for (const file of files) {
      totalScanned++;
      const fullPath = path.join(dir, file);
      const relPath = `public/v2/${subdir}/${file}`;
      const slug = file.replace(/\.glb$/i, "");
      const id = `v2_${subdir}_${slug}`;
      const category = inferV2Category(subdir, slug);
      const { inspection, report } = buildGlbQualityReport(fullPath, id, category, V2_INTERNAL_LICENSE);
      const tags = inferTags(subdir, slug);
      const record: AssetRecord = {
        id,
        name: slug.replace(/_/g, " "),
        category,
        tags,
        description: `V2 ${subdir} asset (${slug}) inspected directly from ${relPath}.`,
        filePath: relPath,
        format: "glb",
        source: "v2_library",
        license: V2_INTERNAL_LICENSE,
        polyCount: inspection.polyCount,
        textureInfo: inspection.textureInfo,
        boundingBox: inspection.boundingBox,
        scale: [1, 1, 1],
        origin: inspection.originGrounded ? "bottom_center" : "custom",
        materials: inspection.materialSummary,
        rigCompatibility: inspection.rigCompatibility,
        contentHash: inspection.contentHash,
        version: "2.0.0",
        validationStatus: report.status,
        qualityReport: report,
        styleTags: ["cinematic_roblox", subdir === "chars" ? "r15_blocky" : "pbr_detailed"],
      };
      const res = registry.register(record, { overwrite: false, allowDuplicateHash: true });
      if (res.ok) added++;
      else skipped++;
    }
  }

  // Seed PBR texture packs from public/v2/tex
  const texDir = path.join(v2Root, "tex");
  if (fs.existsSync(texDir)) {
    const groups = new Map<string, string[]>();
    for (const f of fs.readdirSync(texDir).sort()) {
      const m = /^(.+)_(diff|nor|rough|disp)\.(jpg|png)$/i.exec(f);
      if (!m) continue;
      (groups.get(m[1]) ?? groups.set(m[1], []).get(m[1])!).push(f);
    }
    for (const [pack, files] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      totalScanned++;
      const id = `v2_tex_${pack}`;
      const diffFile = files.find((f) => f.includes("_diff.")) ?? files[0];
      const fullDiff = path.join(texDir, diffFile);
      const dims = readImageDimensions(fs.readFileSync(fullDiff));
      const hash = sha256File(fullDiff);
      const texInfo: AssetTextureInfo = {
        count: files.length,
        maxWidth: dims?.width ?? 1024,
        maxHeight: dims?.height ?? 1024,
        hasBaseColor: files.some((f) => f.includes("_diff")),
        hasNormalMap: files.some((f) => f.includes("_nor")),
        hasRoughnessMap: files.some((f) => f.includes("_rough")),
        formats: [...new Set(files.map((f) => path.extname(f).slice(1).toLowerCase()))].sort(),
        missingReferences: [],
      };
      const rec: AssetRecord = {
        id,
        name: `${pack.replace(/_/g, " ")} PBR texture`,
        category: "texture",
        tags: [...pack.split("_"), "pbr", "surface", "v2"],
        description: `V2 converted PBR material maps (${files.join(", ")}).`,
        filePath: `public/v2/tex/${diffFile}`,
        format: diffFile.endsWith(".png") ? "png" : "jpg",
        source: "v2_library",
        license: V2_INTERNAL_LICENSE,
        polyCount: 0,
        textureInfo: texInfo,
        scale: [1, 1, 1],
        origin: "unknown",
        materials: { count: 1, names: [pack], pbrCount: 1, emissiveCount: 0 },
        rigCompatibility: { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] },
        contentHash: hash,
        version: "2.0.0",
        validationStatus: "validated",
        styleTags: ["pbr_2k", "cinematic_roblox"],
      };
      if (registry.register(rec, { overwrite: false, allowDuplicateHash: true }).ok) added++;
      else skipped++;
    }
  }

  // Seed HDR cloudy skies from public/v2/hdr
  const hdrDir = path.join(v2Root, "hdr");
  if (fs.existsSync(hdrDir)) {
    for (const f of fs.readdirSync(hdrDir).filter((x) => x.endsWith(".hdr")).sort()) {
      totalScanned++;
      const slug = f.replace(/\.hdr$/i, "");
      const fullHdr = path.join(hdrDir, f);
      const dims = readImageDimensions(fs.readFileSync(fullHdr));
      const hash = sha256File(fullHdr);
      const rec: AssetRecord = {
        id: `v2_hdr_${slug}`,
        name: `${slug.replace(/_/g, " ")} sky HDRI`,
        category: "lighting",
        tags: [...slug.split("_"), "sky", "hdr", "hdri", "environment_light", "clouds"],
        description: `V2 HDRI sky environment lighting (${slug}).`,
        filePath: `public/v2/hdr/${f}`,
        format: "hdr",
        source: "v2_library",
        license: V2_INTERNAL_LICENSE,
        polyCount: 0,
        textureInfo: {
          count: 1,
          maxWidth: dims?.width ?? 2048,
          maxHeight: dims?.height ?? 1024,
          hasBaseColor: false,
          hasNormalMap: false,
          hasRoughnessMap: false,
          formats: ["hdr"],
          missingReferences: [],
        },
        scale: [1, 1, 1],
        origin: "unknown",
        materials: { count: 0, names: [], pbrCount: 0, emissiveCount: 0 },
        rigCompatibility: { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] },
        contentHash: hash,
        version: "2.0.0",
        validationStatus: "validated",
        styleTags: ["hdr_sky", "clouds"],
      };
      if (registry.register(rec, { overwrite: false, allowDuplicateHash: true }).ok) added++;
      else skipped++;
    }
  }

  return { added, skipped, totalScanned };
}
