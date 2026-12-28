import type { AssetCategory, AssetDiagnostic, AssetFormat, AssetLicenseInfo, AssetQualityReport } from "../types";

export type GenerationProviderId = "meshy" | "tripo3d" | "local_triposr" | "procedural_blender";

export type GenerationRequest = {
  requestId: string;
  needId: string;
  name: string;
  prompt: string;
  category: AssetCategory;
  targetFormat: "glb";
  pbrTextures: boolean;
  polyBudget?: number;
  style: "cinematic_roblox";
  seed?: number;
};

export type GenerationJobStatus = "queued" | "running" | "succeeded" | "failed" | "unavailable";

export type GenerationStatusResult = {
  jobId: string;
  providerId: GenerationProviderId;
  status: GenerationJobStatus;
  progress?: number;
  error?: string;
  retryable?: boolean;
};

export type GenerationArtifactResult = {
  ok: boolean;
  providerId: GenerationProviderId;
  status: GenerationJobStatus;
  outputPath?: string;
  previewPath?: string;
  format?: AssetFormat;
  license?: AssetLicenseInfo;
  qualityReport?: AssetQualityReport;
  provenance: {
    providerId: GenerationProviderId;
    providerVersion: string;
    method: "external_ai_api" | "local_neural_model" | "procedural_blender";
    prompt: string;
    seed?: number;
    requiresCredentials: boolean;
    setupInstructions?: string;
  };
  diagnostics: readonly AssetDiagnostic[];
};

export type GenerationProviderCapability = {
  id: GenerationProviderId;
  displayName: string;
  outputFormats: readonly AssetFormat[];
  pbrSupported: boolean;
  costModel: "paid_api" | "open_weights_local" | "free_local_procedural";
  hardwareRequirement: string;
  configured: boolean;
  setupRequirements: string;
};

export type GenerationOptions = {
  maxRetries?: number;
  timeoutMs?: number;
  pollAttempts?: number;
  pollIntervalMs?: number;
};

export interface AssetGenerationProvider {
  readonly capability: GenerationProviderCapability;
  readonly version: string;
  isAvailable(): Promise<boolean>;
  generate(request: GenerationRequest, outputDir: string, options?: GenerationOptions): Promise<GenerationArtifactResult>;
}
