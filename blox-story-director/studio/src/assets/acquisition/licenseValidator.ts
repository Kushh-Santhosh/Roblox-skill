import type { AssetDiagnostic, AssetLicenseInfo, AssetLicenseKind } from "../types";
import type { AcquisitionPolicy } from "./types";

export const DEFAULT_ACQUISITION_POLICY: AcquisitionPolicy = {
  requireCommercialUse: true,
  allowedLicenses: ["CC0", "CC-BY", "proprietary_internal"],
  maxDownloadBytes: 60 * 1024 * 1024,
  downloadDir: "public/assets_6c/acquired",
  allowedExtensions: [".glb", ".gltf", ".bin", ".png", ".jpg", ".jpeg", ".webp", ".hdr"],
  blockedExtensions: [".exe", ".sh", ".bat", ".cmd", ".ps1", ".py", ".js", ".mjs", ".html", ".php", ".zip"],
};

export function normalizeLicenseFromString(raw: string, attributionText?: string): AssetLicenseInfo {
  const key = raw.trim().toUpperCase();
  if (key.includes("CC0") || key.includes("PUBLIC DOMAIN")) {
    return {
      kind: "CC0",
      commercialUseAllowed: true,
      attributionRequired: false,
      licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    };
  }
  if (key.includes("NC")) {
    return {
      kind: "CC-BY-NC",
      commercialUseAllowed: false,
      attributionRequired: true,
      attributionText,
      licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/",
    };
  }
  if (key.includes("BY-SA") || key.includes("CC-BY-SA")) {
    return {
      kind: "CC-BY-SA",
      commercialUseAllowed: true,
      attributionRequired: true,
      attributionText,
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    };
  }
  if (key.includes("CC-BY") || key === "BY") {
    return {
      kind: "CC-BY",
      commercialUseAllowed: true,
      attributionRequired: true,
      attributionText,
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    };
  }
  return {
    kind: "unknown",
    commercialUseAllowed: false,
    attributionRequired: true,
    attributionText,
  };
}

export function validateExternalLicense(
  license: AssetLicenseInfo,
  policy: { requireCommercialUse: boolean; allowedLicenses: readonly AssetLicenseKind[] } = DEFAULT_ACQUISITION_POLICY,
  assetId = "external_candidate",
): { valid: boolean; diagnostics: AssetDiagnostic[] } {
  const diagnostics: AssetDiagnostic[] = [];
  if (policy.requireCommercialUse && !license.commercialUseAllowed) {
    diagnostics.push({
      severity: "error",
      code: "license.commercial_prohibited",
      message: `License "${license.kind}" does not permit commercial use.`,
      assetId,
    });
  }
  if (!policy.allowedLicenses.includes(license.kind)) {
    diagnostics.push({
      severity: "error",
      code: "license.disallowed",
      message: `License "${license.kind}" is not in allowed policy list [${policy.allowedLicenses.join(", ")}].`,
      assetId,
    });
  }
  if (license.attributionRequired && !license.attributionText?.trim()) {
    diagnostics.push({
      severity: "warning",
      code: "license.attribution_missing",
      message: `License "${license.kind}" requires attribution text, which was empty.`,
      assetId,
    });
  }
  return { valid: !diagnostics.some((d) => d.severity === "error"), diagnostics };
}
