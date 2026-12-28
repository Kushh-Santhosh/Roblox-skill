import type { AssetCategory, AssetDiagnostic, AssetRecord, Vec3 } from "../types";
import type { ProceduralRecipeHint } from "../../sceneDirector/types";

export type ProceduralBuildRequest = {
  id: string;
  recipe: ProceduralRecipeHint;
  category: AssetCategory;
  name: string;
  description: string;
  tags: readonly string[];
  abandoned?: boolean;
  seed?: number;
  variant?: number;
  targetScaleMeters?: Vec3;
  materialPreset?: "weathered_wood" | "rusted_metal" | "aged_leather" | "aged_paper" | "slate_plaster" | "fluorescent";
  renderPreview?: boolean;
  previewSize?: number;
  textureMaxPx?: number;
};

export type ProceduralBuildResult = {
  ok: boolean;
  outputGlbPath?: string;
  previewPngPath?: string;
  record?: AssetRecord;
  blenderVersion?: string;
  diagnostics: readonly AssetDiagnostic[];
};
