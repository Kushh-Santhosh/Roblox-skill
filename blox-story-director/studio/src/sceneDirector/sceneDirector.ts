import type { CanonicalStory, ScenePlan, StoryPlan } from "../story/types";
import type { AssetNeedSpec, LightingAtmosphereSpec, SceneVisualBrief } from "./types";

export interface SceneVisualDirectorProvider {
  readonly id: string;
  readonly version: string;
  readonly mode: "deterministic_rule" | "model";
  buildSceneBrief(scene: ScenePlan, storyPlan: StoryPlan, canonicalStory?: CanonicalStory): Promise<SceneVisualBrief>;
}

function gatherSceneCorpus(scene: ScenePlan, storyPlan: StoryPlan, canonicalStory?: CanonicalStory): string {
  const parts: string[] = [
    storyPlan.title,
    scene.label,
    scene.timeLabel ?? "",
    scene.environmentRequirement.description,
    ...scene.propRequirements.map((p) => p.description),
    ...scene.dialogue.map((d) => d.text),
    ...(scene.narration ?? []).map((n) => n.text),
    ...scene.actions.map((a) => a.kind),
    ...scene.beats.map((b) => b.kind),
  ];
  if (canonicalStory) {
    for (const block of canonicalStory.sourceInput.blocks) {
      if ("text" in block && block.text) parts.push(block.text);
      if ("location" in block && block.location) parts.push(block.location);
      if ("time" in block && block.time) parts.push(block.time);
      if ("label" in block && block.label) parts.push(block.label);
    }
  }
  return parts.join(" ").toLowerCase();
}

function inferLighting(corpus: string, flashback: boolean): LightingAtmosphereSpec {
  if (/midnight|dark|night|abandoned|shadow|creepy|moon/.test(corpus)) {
    return {
      timeOfDay: /midnight/.test(corpus) ? "midnight" : "night",
      mood: "suspenseful_abandoned_cinematic",
      skyPresetSuggestion: "night_stars",
      keyLightDescription: "Cool moonlight shafts angling through dusty classroom windows with rim shadows",
      keyLightColorHex: "#7fa4d8",
      practicalFixtures: ["flickering ceiling fluorescent tube", "emergency exit/desk glow"],
      volumetricEffects: ["moonlight window shafts", "low cool atmospheric haze"],
      particles: ["floating dust motes"],
      fogDensity: 0.022,
    };
  }
  if (/rain|storm/.test(corpus)) {
    return {
      timeOfDay: "overcast",
      mood: "melancholic_stormy",
      skyPresetSuggestion: "rain_seal",
      keyLightDescription: "Soft diffused cool rain skylight",
      keyLightColorHex: "#b5cbe3",
      practicalFixtures: ["warm interior lamp"],
      volumetricEffects: ["soft window mist"],
      particles: ["light rain droplets"],
      fogDensity: 0.015,
    };
  }
  if (/sunset|evening|warm/.test(corpus) && !flashback) {
    return {
      timeOfDay: "sunset",
      mood: "warm_nostalgic_golden_hour",
      skyPresetSuggestion: "sunset_safari",
      keyLightDescription: "Warm golden-hour directional sunlight casting long soft shadows",
      keyLightColorHex: "#ffd6a0",
      practicalFixtures: ["practical desk lamp warm glow"],
      volumetricEffects: ["golden hour window sunbeams"],
      particles: ["subtle golden dust"],
      fogDensity: 0.01,
    };
  }
  return {
    timeOfDay: "day",
    mood: flashback ? "bright_memory_daylight" : "natural_cinematic_daylight",
    skyPresetSuggestion: "day_quarry",
    keyLightDescription: "Balanced natural daylight with crisp soft shadows",
    keyLightColorHex: "#fff2dd",
    practicalFixtures: [],
    volumetricEffects: ["gentle sun bloom"],
    particles: [],
    fogDensity: 0.006,
  };
}

/**
 * Deterministic rule-based visual director translating approved Phase 6B plans into
 * detailed cinematic Roblox asset specifications (environments, furniture, hero props,
 * textures, lighting, and atmosphere).
 */
export class RuleBasedSceneDirectorProvider implements SceneVisualDirectorProvider {
  readonly id = "storoblox-rule-scene-director";
  readonly version = "1.0.0";
  readonly mode = "deterministic_rule" as const;

  async buildSceneBrief(scene: ScenePlan, storyPlan: StoryPlan, canonicalStory?: CanonicalStory): Promise<SceneVisualBrief> {
    const corpus = gatherSceneCorpus(scene, storyPlan, canonicalStory);
    const lighting = inferLighting(corpus, scene.flashback);
    const isAbandoned = /abandoned|broken|dusty|damaged|flicker|creepy|midnight|ruin/.test(corpus);
    const isSchool = /school|classroom|locker|desk|chalkboard/.test(corpus);
    const isClubhouse = /clubhouse|bench|journal/.test(corpus);

    const hasCloseUps = scene.shotIntents.some((s) => s.preferredShot?.includes("cu") || s.preferredShot === "close_up") || scene.actions.length > 0;
    const hasMediumShots = scene.dialogue.length > 0 || scene.shotIntents.some((s) => s.preferredShot === "two_shot" || s.preferredShot === "medium");
    const hasWideShots = scene.beats.some((b) => b.kind === "establishing") || scene.shotIntents.some((s) => s.preferredShot === "wide");

    const conditionTags = isAbandoned
      ? ["abandoned", "damaged", "aged", "dusty", "weathered"]
      : ["clean", "lived_in", "detailed"];

    const requirements: AssetNeedSpec[] = [];

    // 1. Characters (always R15 blocky Roblox compatibility)
    for (const charId of scene.characterIds) {
      const canonChar = canonicalStory?.characters.find((c) => c.id === charId);
      const role = canonChar?.role ?? "supporting";
      const hasEmotion = Boolean(scene.emotionSegments?.[charId]?.length || scene.dialogue.some((d) => d.speakerId === charId));
      requirements.push({
        id: `${scene.id}_char_${charId}`,
        name: `Character: ${canonChar?.canonicalName ?? charId}`,
        category: "character",
        priority: role === "protagonist" || role === "partner" ? "hero" : "supporting",
        cameraUsage: hasEmotion ? "close_up" : "medium",
        quantity: 1,
        keywords: [charId.toLowerCase(), canonChar?.canonicalName.toLowerCase() ?? charId, "roblox", "r15", ...(hasEmotion ? ["expressive"] : [])],
        conditionTags: hasAbandonedStyle(corpus) ? ["frightened", "casual"] : ["casual"],
        visualStyle: "cinematic_roblox",
        detailedDescription: `R15 Roblox character rig for ${canonChar?.canonicalName ?? charId} supporting HD facial expressions and close-up dialogue.`,
        materialCues: ["fabric sheen", "layered hair", "warm stylized skin"],
        targetScaleMeters: [0.9, 1.75, 0.5],
        requireRig: "r15",
        requireCommercialLicense: true,
        preferredSources: ["v2_library", "ai_generated", "procedural_blender"],
        sourceEventIds: [charId],
      });
    }

    // 2. Environment & Architecture
    if (isSchool) {
      requirements.push({
        id: `${scene.id}_env_classroom`,
        name: isAbandoned ? "Abandoned School Classroom Set" : "School Classroom Set",
        category: "environment",
        priority: "hero",
        cameraUsage: "wide",
        quantity: 1,
        keywords: isAbandoned ? ["classroom", "school", "abandoned", "damaged"] : ["classroom", "school"],
        requiredTags: ["classroom"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: isAbandoned
          ? "Enclosed abandoned classroom interior with 4 cracked plaster walls, ceiling beams, dusty floor, recessed moonlight-framed windows, chalkboard, and battered trim."
          : "Detailed school classroom interior with floorboards, desks, and chalkboard.",
        materialCues: ["dusty worn wood floor", "cracked dirty concrete plaster", "scuffed slate chalkboard"],
        targetScaleMeters: [8.4, 3.35, 7.6],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: isAbandoned ? ["procedural_blender", "polyhaven", "v2_library"] : ["v2_library", "procedural_blender", "polyhaven"],
        proceduralRecipeHint: "abandoned_classroom_shell",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });

      requirements.push({
        id: `${scene.id}_furn_desks`,
        name: isAbandoned ? "Broken Classroom Desks" : "Classroom Student Desks",
        category: "furniture",
        priority: "hero",
        cameraUsage: "medium",
        quantity: 6,
        keywords: isAbandoned ? ["desk", "school", "broken", "abandoned"] : ["desk", "school"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Wooden student desk with steel tubular frame, book cubby, beveled scarred edges, and realistic damage/tilt.",
        materialCues: ["chipped painted metal legs", "scratched worn timber top"],
        targetScaleMeters: [0.85, 0.78, 0.58],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library", "polyhaven", "sketchfab"],
        proceduralRecipeHint: "abandoned_school_desk",
        generationPrompt: "Damaged vintage wooden and tubular metal school student desk, beveled edges, dusty worn texture, Roblox cinematic scale",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });

      requirements.push({
        id: `${scene.id}_furn_chairs`,
        name: isAbandoned ? "Damaged School Chairs" : "School Chairs",
        category: "furniture",
        priority: "supporting",
        cameraUsage: "medium",
        quantity: 6,
        keywords: ["chair", "school", "wooden", "classroom", ...(isAbandoned ? ["broken", "aged"] : [])],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Beveled wooden seat and backrest school chair mounted on weathered steel legs.",
        materialCues: ["aged varnish wood", "oxidized steel"],
        targetScaleMeters: [0.52, 0.84, 0.52],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library", "polyhaven"],
        proceduralRecipeHint: "abandoned_school_chair",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });

      if (/locker/.test(corpus) || isAbandoned) {
        requirements.push({
          id: `${scene.id}_furn_lockers`,
          name: isAbandoned ? "Damaged School Lockers" : "School Corridor Lockers",
          category: "furniture",
          priority: "hero",
          cameraUsage: "medium",
          quantity: 1,
          keywords: ["locker", "school", "metal", ...(isAbandoned ? ["damaged", "abandoned", "rusted"] : [])],
          conditionTags,
          visualStyle: "cinematic_roblox",
          detailedDescription: "Three-bay steel school locker bank with louvered vents, padlock hasps, and a bent slightly ajar door.",
          materialCues: ["rusted painted steel", "scuffed chrome handles"],
          targetScaleMeters: [1.65, 2.05, 0.52],
          requireRig: "static",
          requireCommercialLicense: true,
          preferredSources: ["procedural_blender", "polyhaven", "sketchfab", "ai_generated"],
          proceduralRecipeHint: "damaged_school_locker",
          generationPrompt: "Damaged 3-door industrial metal school lockers with louvers and one ajar dented door",
          sourceEventIds: scene.environmentRequirement.sourceEventIds,
        });
      }

      requirements.push({
        id: `${scene.id}_light_fluorescent`,
        name: "Flickering Fluorescent Ceiling Fixture",
        category: "lighting",
        priority: "supporting",
        cameraUsage: "wide",
        quantity: 2,
        keywords: ["fluorescent", "ceiling", "lamp", "light", "flicker", "school"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Suspended classroom dual-tube fluorescent troffer with weathered metal shroud and emissive flickering tubes.",
        materialCues: ["aged painted aluminum housing", "emissive glass tubes"],
        targetScaleMeters: [1.45, 0.18, 0.34],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library", "polyhaven"],
        proceduralRecipeHint: "flickering_ceiling_light",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });

      requirements.push({
        id: `${scene.id}_arch_chalkboard_wall`,
        name: "Damaged Chalkboard Wall Panel",
        category: "building",
        priority: "supporting",
        cameraUsage: "wide",
        quantity: 1,
        keywords: ["chalkboard", "blackboard", "wall", "classroom", "school"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Classroom wall segment featuring framed slate chalkboard with chalk tray, scuffed slate patina, and baseboard trim.",
        materialCues: ["dirty plaster", "chalk-dusted slate", "aged oak trim"],
        targetScaleMeters: [3.6, 2.4, 0.25],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library"],
        proceduralRecipeHint: "broken_chalkboard_wall",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });
    } else if (isClubhouse) {
      requirements.push({
        id: `${scene.id}_env_clubhouse`,
        name: "Clubhouse Interior Stage",
        category: "environment",
        priority: "hero",
        cameraUsage: "wide",
        quantity: 1,
        keywords: ["clubhouse", "apartment", "house", "hero", "interior"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Warm timber/brick clubhouse interior perimeter with framed walls, plank floor, and cozy seating zone.",
        materialCues: ["brick masonry wall", "warm wood planks floor"],
        targetScaleMeters: [8, 3.2, 8],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["v2_library", "procedural_blender"],
        proceduralRecipeHint: "broken_chalkboard_wall",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });

      requirements.push({
        id: `${scene.id}_furn_bench`,
        name: "Clubhouse Wooden Bench",
        category: "furniture",
        priority: "hero",
        cameraUsage: "medium",
        quantity: 1,
        keywords: ["bench", "clubhouse", "wood"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Textured wooden park/clubhouse bench suitable for seating and tucking props beneath.",
        materialCues: ["warm oak slats", "wrought iron frame"],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["v2_library", "polyhaven", "procedural_blender"],
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });
    } else {
      requirements.push({
        id: `${scene.id}_env_stage`,
        name: "Story Environment Architecture",
        category: "environment",
        priority: "hero",
        cameraUsage: "wide",
        quantity: 1,
        keywords: ["house", "classroom", "hallway", "apartment", "interior"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: `Grounded architectural set matching brief: ${scene.environmentRequirement.description}`,
        materialCues: ["textured wall", "pbr flooring"],
        targetScaleMeters: [8, 3.2, 8],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["v2_library", "procedural_blender"],
        proceduralRecipeHint: "broken_chalkboard_wall",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });
    }

    // 3. Story-Specific Hero & Dressing Props
    if (/notebook|journal|diary|book/.test(corpus)) {
      const heroLabel = /journal/.test(corpus) ? "Journal" : "Mysterious Old Notebook";
      requirements.push({
        id: `${scene.id}_prop_notebook`,
        name: heroLabel,
        category: "prop",
        priority: "hero",
        cameraUsage: "close_up",
        quantity: 1,
        keywords: ["notebook", "journal", "book", "old", "leather", "mysterious"],
        conditionTags: [...conditionTags, "close_up_ready"],
        visualStyle: "cinematic_roblox",
        detailedDescription: "Close-up hero bound notebook with creased leather cover, stitched spine, frayed bookmark ribbon, and layered parchment pages.",
        materialCues: ["aged brown leather", "creased cream paper", "cloth binding"],
        targetScaleMeters: [0.24, 0.055, 0.32],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library", "ai_generated", "polyhaven"],
        proceduralRecipeHint: "mysterious_notebook",
        generationPrompt: "Old mysterious weathered leather notebook with slightly open layered yellowed pages and ribbon bookmark",
        sourceEventIds: scene.propRequirements.flatMap((p) => p.sourceEventIds),
      });
    }

    if (/paper|notes|books|abandoned|classroom/.test(corpus)) {
      requirements.push({
        id: `${scene.id}_prop_papers`,
        name: "Scattered Classroom Papers & Books",
        category: "prop",
        priority: "dressing",
        cameraUsage: "medium",
        quantity: 4,
        keywords: ["papers", "sheets", "documents", "book", "scattered", "clutter"],
        conditionTags,
        visualStyle: "cinematic_roblox",
        detailedDescription: "Organic stack and loose curled sheets of aged lined classroom paper for environmental floor/desk storytelling.",
        materialCues: ["aged parchment paper", "faded ink"],
        targetScaleMeters: [0.35, 0.04, 0.42],
        requireRig: "static",
        requireCommercialLicense: true,
        preferredSources: ["procedural_blender", "v2_library"],
        proceduralRecipeHint: "scattered_papers",
        sourceEventIds: scene.environmentRequirement.sourceEventIds,
      });
    }

    // 4. Surfaces / Textures / Lighting / Atmosphere
    requirements.push({
      id: `${scene.id}_tex_floor`,
      name: isAbandoned ? "Dusty Concrete / Worn Wood Floor Surface" : "Timber Floor PBR Surface",
      category: "texture",
      priority: "supporting",
      cameraUsage: "wide",
      quantity: 1,
      keywords: isAbandoned ? ["dirty_concrete", "dirty", "concrete", "dusty", "wood_planks", "floor"] : ["wood_planks", "wood_floor", "floor"],
      conditionTags,
      visualStyle: "cinematic_roblox",
      detailedDescription: "Tileable 2K PBR floor maps with diffuse, normal, and roughness channels.",
      materialCues: ["albedo", "normal", "roughness"],
      requireCommercialLicense: true,
      preferredSources: ["v2_library", "ambientcg", "polyhaven"],
      sourceEventIds: scene.environmentRequirement.sourceEventIds,
    });

    requirements.push({
      id: `${scene.id}_sky_hdri`,
      name: `${lighting.timeOfDay} Cloudy Sky HDRI`,
      category: "lighting",
      priority: "supporting",
      cameraUsage: "wide",
      quantity: 1,
      keywords: [lighting.skyPresetSuggestion, lighting.timeOfDay, "sky", "hdr", "clouds"],
      conditionTags: [lighting.timeOfDay, "clouds", "sky_dome"],
      visualStyle: "cinematic_roblox",
      detailedDescription: `360 HDRI lighting environment (${lighting.skyPresetSuggestion}) matching ${lighting.mood}.`,
      materialCues: ["hdr_env", "sky_clouds"],
      requireCommercialLicense: true,
      preferredSources: ["v2_library", "polyhaven"],
      sourceEventIds: [scene.id],
    });

    return {
      sceneId: scene.id,
      storyId: storyPlan.storyId,
      aspect: storyPlan.aspect,
      environmentType: isSchool ? (isAbandoned ? "abandoned_school_classroom" : "school_classroom") : isClubhouse ? "clubhouse_interior" : "custom_story_stage",
      architectureSummary: isSchool
        ? "Enclosed classroom architecture with plank/concrete deck, chalkboard wall, moonlight-framed windows, desk grid, and locker wall."
        : "Grounded interior/exterior narrative stage with solid architectural perimeter and detailed prop corners.",
      visualMood: lighting.mood,
      lightingAndAtmosphere: lighting,
      cameraRequirements: {
        hasCloseUps,
        hasMediumShots,
        hasWideShots,
        minimumHeroTexPx: hasCloseUps ? 1024 : 512,
      },
      requirements,
      provider: { id: this.id, version: this.version, mode: this.mode },
    };
  }
}

function hasAbandonedStyle(corpus: string): boolean {
  return /fright|scared|midnight|abandoned|dark|nervous|afraid/.test(corpus);
}

export async function directSceneVisualBriefs(
  storyPlan: StoryPlan,
  canonicalStory?: CanonicalStory,
  provider: SceneVisualDirectorProvider = new RuleBasedSceneDirectorProvider(),
): Promise<SceneVisualBrief[]> {
  const briefs: SceneVisualBrief[] = [];
  for (const scene of storyPlan.scenes) {
    briefs.push(await provider.buildSceneBrief(scene, storyPlan, canonicalStory));
  }
  return briefs;
}
