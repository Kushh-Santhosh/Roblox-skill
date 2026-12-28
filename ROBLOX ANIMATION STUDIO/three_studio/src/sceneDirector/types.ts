import type { AssetCategory, AssetSourceKind, Vec3 } from "../assets/types";
import type { StoryAspect } from "../story/types";

export type CameraUsageTier = "close_up" | "medium" | "wide" | "background";

export type AssetRequirementPriority = "hero" | "supporting" | "dressing";

export type ProceduralRecipeHint =
  | "abandoned_school_desk"
  | "abandoned_school_chair"
  | "damaged_school_locker"
  | "mysterious_notebook"
  | "scattered_papers"
  | "flickering_ceiling_light"
  | "broken_chalkboard_wall"
  | "abandoned_classroom_shell"
  | "custom_prop";

export type AssetNeedSpec = {
  id: string;
  name: string;
  category: AssetCategory;
  priority: AssetRequirementPriority;
  cameraUsage: CameraUsageTier;
  quantity: number;
  keywords: readonly string[];
  requiredTags?: readonly string[];
  excludedTags?: readonly string[];
  conditionTags: readonly string[];
  allowConditionOverride?: boolean;
  visualStyle: "cinematic_roblox";
  detailedDescription: string;
  materialCues: readonly string[];
  targetScaleMeters?: Vec3;
  requireRig?: "r15" | "static";
  requireCommercialLicense: boolean;
  preferredSources: readonly AssetSourceKind[];
  proceduralRecipeHint?: ProceduralRecipeHint;
  generationPrompt?: string;
  sourceEventIds: readonly string[];
};

export type LightingAtmosphereSpec = {
  timeOfDay: "dawn" | "day" | "sunset" | "night" | "midnight" | "overcast";
  mood: string;
  skyPresetSuggestion: string;
  keyLightDescription: string;
  keyLightColorHex: string;
  practicalFixtures: readonly string[];
  volumetricEffects: readonly string[];
  particles: readonly string[];
  fogDensity: number;
};

export type SceneVisualBrief = {
  sceneId: string;
  storyId: string;
  aspect: StoryAspect;
  environmentType: string;
  architectureSummary: string;
  visualMood: string;
  lightingAndAtmosphere: LightingAtmosphereSpec;
  cameraRequirements: {
    hasCloseUps: boolean;
    hasMediumShots: boolean;
    hasWideShots: boolean;
    minimumHeroTexPx: number;
  };
  requirements: readonly AssetNeedSpec[];
  provider: { id: string; version: string; mode: "deterministic_rule" | "model" };
};
