export type AssetCategory =
  | "character"
  | "environment"
  | "building"
  | "furniture"
  | "prop"
  | "vegetation"
  | "texture"
  | "material"
  | "lighting"
  | "vfx"
  | "audio_visual";

export type AssetSourceKind =
  | "v2_library"
  | "polyhaven"
  | "ambientcg"
  | "sketchfab"
  | "ai_generated"
  | "procedural_blender"
  | "local_custom";

export type AssetFormat =
  | "glb"
  | "gltf"
  | "png"
  | "jpg"
  | "hdr"
  | "json"
  | "blend"
  | "other";

export type AssetLicenseKind =
  | "CC0"
  | "CC-BY"
  | "CC-BY-SA"
  | "CC-BY-NC"
  | "proprietary_internal"
  | "unknown";

export type AssetLicenseInfo = {
  kind: AssetLicenseKind;
  commercialUseAllowed: boolean;
  attributionRequired: boolean;
  attributionText?: string;
  licenseUrl?: string;
};

export type AssetValidationStatus = "validated" | "warning" | "rejected" | "pending";

export type Vec3 = [number, number, number];

export type AssetBoundingBox = {
  min: Vec3;
  max: Vec3;
  size: Vec3;
  center: Vec3;
};

export type AssetTextureInfo = {
  count: number;
  maxWidth: number;
  maxHeight: number;
  hasBaseColor: boolean;
  hasNormalMap: boolean;
  hasRoughnessMap: boolean;
  formats: readonly string[];
  missingReferences: readonly string[];
};

export type AssetMaterialSummary = {
  count: number;
  names: readonly string[];
  pbrCount: number;
  emissiveCount: number;
};

export type RigCompatibilityInfo = {
  compatible: boolean;
  kind: "r15" | "rigged_other" | "static";
  matchedJoints: readonly string[];
  missingJoints: readonly string[];
};

export type AssetDiagnostic = {
  severity: "error" | "warning" | "info";
  code: string;
  message: string;
  assetId?: string;
  path?: string;
};

export type QualityBudget = {
  maxTrianglesSoft: number;
  maxTrianglesHard: number;
  maxTextureDimension: number;
  maxFileSizeBytes: number;
  requireUvs: boolean;
  requireNormals: boolean;
  requireBottomCenterOrigin: boolean;
};

export type AssetQualityReport = {
  assetId: string;
  status: AssetValidationStatus;
  score: number;
  measuredAtHash: string;
  polyCount: number;
  meshCount: number;
  vertexCount: number;
  textureInfo: AssetTextureInfo;
  materialSummary: AssetMaterialSummary;
  boundingBox?: AssetBoundingBox;
  hasUvs: boolean;
  hasNormals: boolean;
  hasBrokenNormals: boolean;
  originGrounded: boolean;
  licenseCompliant: boolean;
  renderingCompatible: boolean;
  diagnostics: readonly AssetDiagnostic[];
};

export type AssetRecord = {
  id: string;
  name: string;
  category: AssetCategory;
  tags: readonly string[];
  description: string;
  filePath: string;
  originalFilePath?: string;
  format: AssetFormat;
  source: AssetSourceKind;
  sourceUrl?: string;
  license: AssetLicenseInfo;
  polyCount: number;
  textureInfo: AssetTextureInfo;
  boundingBox?: AssetBoundingBox;
  scale: Vec3;
  origin: "bottom_center" | "center" | "custom" | "unknown";
  materials: AssetMaterialSummary;
  rigCompatibility: RigCompatibilityInfo;
  previewPath?: string;
  contentHash: string;
  version: string;
  validationStatus: AssetValidationStatus;
  qualityReport?: AssetQualityReport;
  styleTags?: readonly string[];
  metadata?: Readonly<Record<string, string | number | boolean>>;
};

export type AssetSearchQuery = {
  text?: string;
  category?: AssetCategory;
  categories?: readonly AssetCategory[];
  tags?: readonly string[];
  sources?: readonly AssetSourceKind[];
  formats?: readonly AssetFormat[];
  requireValidated?: boolean;
  requireCommercialLicense?: boolean;
  requireRigKind?: RigCompatibilityInfo["kind"];
  maxTriangles?: number;
  limit?: number;
};

export type AssetRegistryDocument = {
  schemaVersion: "1.0.0";
  assets: readonly AssetRecord[];
};
