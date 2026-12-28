import type { AssetCategory, AssetDiagnostic, AssetFormat, AssetLicenseInfo, AssetLicenseKind, AssetRecord } from "../types";

export type ExternalSourceName = "polyhaven" | "ambientcg" | "sketchfab";

export type ExternalSearchQuery = {
  keywords: readonly string[];
  category?: AssetCategory;
  kind?: "models" | "textures" | "hdris";
  requireCommercialUse?: boolean;
  limit?: number;
};

export type ExternalAssetCandidate = {
  externalId: string;
  source: ExternalSourceName;
  name: string;
  description: string;
  category: AssetCategory;
  format: AssetFormat;
  tags: readonly string[];
  sourceUrl: string;
  downloadUrl?: string;
  companionFiles?: Readonly<Record<string, string>>;
  license: AssetLicenseInfo;
  estimatedResolutionPx?: number;
  requiresCredentials?: boolean;
};

export type AcquisitionPolicy = {
  requireCommercialUse: boolean;
  allowedLicenses: readonly AssetLicenseKind[];
  maxDownloadBytes: number;
  downloadDir: string;
  allowedExtensions: readonly string[];
  blockedExtensions: readonly string[];
};

export type AcquisitionResult = {
  ok: boolean;
  fromCache: boolean;
  record?: AssetRecord;
  filePath?: string;
  diagnostics: readonly AssetDiagnostic[];
};
