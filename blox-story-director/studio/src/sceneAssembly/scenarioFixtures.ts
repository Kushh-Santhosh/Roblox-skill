import type { SceneAssetManifest, AssetManifestEntry } from "../assets/manifest/assetManifest";
import { directSceneVisualBriefs, abandonedSchoolDraft, abandonedSchoolStoryInput, type SceneVisualBrief } from "../sceneDirector";
import {
  FixtureInterpretationProvider,
  approveAndCanonicalize,
  interpretStory,
  phase6BInterpretationFixture,
  phase6BStoryInput,
  planActingAndCamera,
  planStory,
  type CanonicalStory,
  type InterpretationDraft,
  type StoryAspect,
  type StoryInput,
  type StoryPlan,
} from "../story";
import { sha256Hex } from "./spatialValidation";

export type Phase6DScenarioId = "abandoned_classroom" | "clubhouse_multi" | "outdoor_courtyard";

const ref = (doc: string, seg: string) => ({ documentId: doc, segmentId: seg, startOffset: 0, endOffset: 24 });
const conf = { value: 0.98, method: "rule" as const, modelId: "phase6d-fixture" };

export const outdoorCourtyardStoryInput: StoryInput = {
  id: "courtyard_sunset_reunion",
  title: "Sunset Reunion at the School Courtyard",
  locale: "en-US",
  constraints: { aspect: "portrait_9_16", frameRate: 30, targetDuration: 5.5, durationRange: { min: 4.5, max: 7 } },
  blocks: [
    {
      kind: "scene_marker",
      id: "courtyard_marker",
      label: "Outdoor school courtyard at sunset",
      location: "Outdoor paved school courtyard with stone benches, trees, bushes, streetlamp at sunset",
      time: "sunset",
      source: ref("courtyard_story", "courtyard_marker"),
    },
    {
      kind: "narration",
      id: "courtyard_open",
      text: "Golden sunset light spilled across the school courtyard as Milo and Amy finally met.",
      timing: { start: 0, end: 2.2, provenance: "explicit" },
      source: ref("courtyard_story", "courtyard_open"),
    },
    {
      kind: "dialogue",
      id: "amy_courtyard_line",
      speakerText: "Amy",
      listenerText: "Milo",
      text: "I brought the notebook outside so nobody would hear us.",
      timing: { start: 2.2, end: 4.3, provenance: "explicit" },
      source: ref("courtyard_story", "amy_courtyard_line"),
    },
    {
      kind: "stage_direction",
      id: "milo_reassures",
      text: "Milo approaches Amy near the courtyard bench.",
      timing: { start: 4.3, end: 5.3, provenance: "explicit" },
      source: ref("courtyard_story", "milo_reassures"),
    },
  ],
};

export const outdoorCourtyardDraft: InterpretationDraft = {
  inputId: outdoorCourtyardStoryInput.id,
  provider: { id: "fixture", version: "1" },
  diagnostics: [],
  characters: [
    { id: "milo", canonicalName: "Milo", aliases: ["Milo"], role: "protagonist", sourceRefs: [ref("courtyard_story", "milo_reassures")], confidence: conf },
    { id: "amy", canonicalName: "Amy", aliases: ["Amy"], role: "partner", sourceRefs: [ref("courtyard_story", "amy_courtyard_line")], confidence: conf },
  ],
  relationships: [
    { id: "allies", fromCharacterId: "milo", toCharacterId: "amy", kind: "friend", description: "Classmates", sourceRefs: [ref("courtyard_story", "courtyard_open")], confidence: conf },
  ],
  sceneCues: [],
  events: [
    {
      id: "courtyard_narr",
      kind: "narration",
      text: "Golden sunset light spilled across the school courtyard as Milo and Amy finally met.",
      timing: { start: 0, end: 2.2, provenance: "explicit" },
      sourceRefs: [ref("courtyard_story", "courtyard_open")],
      confidence: conf,
    },
    {
      id: "amy_speaks_courtyard",
      kind: "dialogue",
      speakerId: "amy",
      listenerIds: ["milo"],
      text: "I brought the notebook outside so nobody would hear us.",
      timing: { start: 2.2, end: 4.3, provenance: "explicit" },
      tone: "emotional",
      emotion: { emotion: "nervous", intensity: 0.72, confidence: conf },
      preferShot: "two_shot",
      sourceRefs: [ref("courtyard_story", "amy_courtyard_line")],
      confidence: conf,
    },
    {
      id: "milo_approach_amy",
      kind: "action",
      action: "approach",
      actorIds: ["milo"],
      targetIds: ["amy"],
      timing: { start: 4.3, end: 5.3, provenance: "explicit" },
      emotion: { emotion: "happy", intensity: 0.7, confidence: conf },
      sourceRefs: [ref("courtyard_story", "milo_reassures")],
      confidence: conf,
    },
  ],
};

function buildManifestFromEntries(
  brief: SceneVisualBrief,
  entries: AssetManifestEntry[],
): SceneAssetManifest {
  const sorted = [...entries].sort((a, b) => (a.needId < b.needId ? -1 : a.needId > b.needId ? 1 : 0));
  const payload = JSON.stringify({
    storyId: brief.storyId,
    sceneId: brief.sceneId,
    environmentType: brief.environmentType,
    visualMood: brief.visualMood,
    lightingAndAtmosphere: brief.lightingAndAtmosphere ?? null,
    coveragePassed: true,
    entries: sorted.map((e) => ({
      needId: e.needId,
      quantity: e.quantity,
      selectedAssetId: e.selectedAssetId,
      assetVersion: e.assetVersion,
      source: e.source,
      licenseKind: e.licenseKind ?? null,
      sourceUrl: e.sourceUrl ?? null,
      filePath: e.filePath,
      contentHash: e.contentHash,
      processingSettings: e.processingSettings,
      generationSettings: e.generationSettings ?? null,
    })),
  });
  const manifestHash = sha256Hex(payload);
  return {
    schemaVersion: "1.0.0",
    manifestId: `${brief.sceneId}_manifest_${manifestHash.slice(0, 12)}`,
    storyId: brief.storyId,
    sceneId: brief.sceneId,
    manifestHash,
    environmentType: brief.environmentType,
    visualMood: brief.visualMood,
    lightingAndAtmosphere: brief.lightingAndAtmosphere,
    requiredCount: sorted.length,
    resolvedCount: sorted.length,
    unresolvedCount: 0,
    coveragePassed: true,
    entries: sorted,
    coverageDiagnostics: [],
  };
}

function makeEntry(
  needId: string,
  needName: string,
  category: AssetManifestEntry["category"],
  assetId: string,
  filePath: string,
  format: AssetManifestEntry["format"],
  quantity = 1,
): AssetManifestEntry {
  return {
    needId,
    needName,
    category,
    quantity,
    selectedAssetId: assetId,
    assetVersion: "1.0.0",
    source: filePath.includes("assets_6c") ? "procedural_blender" : "v2_library",
    licenseKind: "proprietary_internal",
    sourceUrl: null,
    format,
    filePath,
    contentHash: null,
    resolutionConfidence: 0.94,
    processingSettings: { textureMaxPx: 1024, preserveOriginal: true },
    validationStatus: "validated",
    qualityScore: 92,
    diagnostics: [],
  };
}

export async function buildScenarioBundle(
  scenario: Phase6DScenarioId,
  options: { aspect?: StoryAspect; frameRate?: number; overrideManifest?: SceneAssetManifest } = {},
): Promise<{
  scenario: Phase6DScenarioId;
  storyPlan: StoryPlan;
  canonicalStory: CanonicalStory;
  sceneId: string;
  brief: SceneVisualBrief;
  manifest: SceneAssetManifest;
}> {
  const aspect = options.aspect ?? "portrait_9_16";
  const frameRate = options.frameRate ?? 30;

  let rawInput: StoryInput;
  let draft: InterpretationDraft;
  let targetSceneIndex = 0;

  if (scenario === "abandoned_classroom") {
    rawInput = abandonedSchoolStoryInput;
    draft = abandonedSchoolDraft;
    targetSceneIndex = 0;
  } else if (scenario === "clubhouse_multi") {
    rawInput = phase6BStoryInput;
    draft = phase6BInterpretationFixture;
    targetSceneIndex = 1; // 3-character clubhouse journal reveal (Milo, Amy, Ben)
  } else {
    rawInput = outdoorCourtyardStoryInput;
    draft = outdoorCourtyardDraft;
    targetSceneIndex = 0;
  }

  const input: StoryInput = {
    ...rawInput,
    constraints: { ...rawInput.constraints, aspect, frameRate },
  };

  const interpreted = await interpretStory(input, new FixtureInterpretationProvider(draft));
  if (!interpreted.draft) throw new Error(`Scenario "${scenario}" interpretation failed: ${JSON.stringify(interpreted.diagnostics)}`);
  const canonical = approveAndCanonicalize(input, interpreted.draft, {
    approved: true,
    approvedBy: "Phase 6D Scene Assembly",
    revision: `p6d-${scenario}`,
  });
  if (!canonical.story) throw new Error(`Scenario "${scenario}" canonicalization failed: ${JSON.stringify(canonical.diagnostics)}`);
  const planned = planStory(canonical.story);
  if (!planned.plan) throw new Error(`Scenario "${scenario}" planning failed: ${JSON.stringify(planned.diagnostics)}`);
  const acted = planActingAndCamera(planned.plan);
  if (!acted.plan) throw new Error(`Scenario "${scenario}" acting planning failed: ${JSON.stringify(acted.diagnostics)}`);

  const scenePlan = acted.plan.scenes[targetSceneIndex] ?? acted.plan.scenes[0];
  const briefs = await directSceneVisualBriefs(acted.plan, canonical.story as CanonicalStory);
  const generatedBrief = briefs[targetSceneIndex] ?? briefs[0];

  if (options.overrideManifest) {
    return {
      scenario,
      storyPlan: acted.plan,
      canonicalStory: canonical.story,
      sceneId: scenePlan.id,
      brief: generatedBrief,
      manifest: options.overrideManifest,
    };
  }

  if (scenario === "clubhouse_multi") {
    const brief: SceneVisualBrief = {
      ...generatedBrief,
      environmentType: "clubhouse_interior",
      architectureSummary: "Warm cozy clubhouse interior with timber flooring, reading corner, and wooden bench",
      visualMood: "warm_investigative_afternoon",
      lightingAndAtmosphere: {
        ...generatedBrief.lightingAndAtmosphere,
        timeOfDay: "sunset",
        mood: "warm_investigative_afternoon",
        skyPresetSuggestion: "sunset",
        keyLightColorHex: "#ffd6a0",
        fogDensity: 0.008,
      },
    };
    const manifest = buildManifestFromEntries(brief, [
      makeEntry(`${scenePlan.id}_env_clubhouse`, "Clubhouse Interior Set", "environment", "hero_apartment_v2", "public/v2/town/hero_apartment_v2.glb", "glb"),
      makeEntry(`${scenePlan.id}_furn_bench`, "Clubhouse Wooden Bench", "furniture", "prop_bench", "public/v2/props/prop_bench.glb", "glb"),
      makeEntry(`${scenePlan.id}_furn_bookshelf`, "Worn Wooden Bookshelf", "furniture", "bookshelf_worn", "public/v2/props/bookshelf_worn.glb", "glb"),
      makeEntry(`${scenePlan.id}_furn_table`, "Clubhouse Coffee Table", "furniture", "coffee_table_modern", "public/v2/props/coffee_table_modern.glb", "glb"),
      makeEntry(`${scenePlan.id}_furn_armchair`, "Clubhouse Armchair", "furniture", "armchair_modern", "public/v2/props/armchair_modern.glb", "glb"),
      makeEntry(
        `${scenePlan.id}_prop_journal`,
        "Mysterious Leather Journal",
        "prop",
        "proc_mysterious_notebook_abandoned",
        "public/assets_6c/processed/proc_mysterious_notebook_abandoned/1.0.0/proc_mysterious_notebook_abandoned.glb",
        "glb",
      ),
      makeEntry(`${scenePlan.id}_light_desk_lamp`, "Practical Desk Lamp", "lighting", "desk_lamp", "public/v2/props/desk_lamp.glb", "glb"),
      makeEntry(`${scenePlan.id}_tex_floor`, "Warm Timber Floor PBR", "texture", "v2_tex_wood_floor", "public/v2/tex/wood_floor_diff.jpg", "jpg"),
      makeEntry(`${scenePlan.id}_sky_hdri`, "Sunset HDR Sky", "lighting", "v2_hdr_sunset", "public/v2/hdr/sunset.hdr", "hdr"),
      makeEntry(`${scenePlan.id}_char_milo`, "Milo R15 Character", "character", "v2_char_milo", "public/v2/chars/milo_blender.glb", "glb"),
      makeEntry(`${scenePlan.id}_char_amy`, "Amy R15 Character", "character", "v2_char_amy", "public/v2/chars/amy_blender.glb", "glb"),
      makeEntry(`${scenePlan.id}_char_ben`, "Ben R15 Character", "character", "v2_char_ben_v3", "public/v2/chars/ben_v3_blender.glb", "glb"),
    ]);
    return { scenario, storyPlan: acted.plan, canonicalStory: canonical.story, sceneId: scenePlan.id, brief, manifest };
  }

  if (scenario === "outdoor_courtyard") {
    const brief: SceneVisualBrief = {
      ...generatedBrief,
      environmentType: "courtyard_outdoor",
      architectureSummary: "Outdoor school courtyard at golden sunset with perimeter trees, bushes, stone benches, and streetlamp",
      visualMood: "golden_hour_reunion",
      lightingAndAtmosphere: {
        ...generatedBrief.lightingAndAtmosphere,
        timeOfDay: "sunset",
        mood: "golden_hour_reunion",
        skyPresetSuggestion: "sunset_clouds",
        keyLightColorHex: "#ffbd78",
        fogDensity: 0.008,
      },
    };
    const manifest = buildManifestFromEntries(brief, [
      makeEntry(`${scenePlan.id}_env_courtyard`, "School Exterior Backdrop", "environment", "school_exterior_v2", "public/v2/town/school_exterior_v2.glb", "glb"),
      makeEntry(`${scenePlan.id}_furn_bench`, "Courtyard Park Bench", "furniture", "prop_bench", "public/v2/props/prop_bench.glb", "glb", 2),
      makeEntry(`${scenePlan.id}_veg_tree`, "Courtyard Maple Tree", "vegetation", "prop_tree_a", "public/v2/props/prop_tree_a.glb", "glb", 2),
      makeEntry(`${scenePlan.id}_veg_bush`, "Courtyard Shrubs", "vegetation", "bush_real", "public/v2/town/bush_real.glb", "glb", 2),
      makeEntry(`${scenePlan.id}_light_streetlamp`, "Courtyard Streetlamp", "lighting", "prop_streetlamp", "public/v2/props/prop_streetlamp.glb", "glb"),
      makeEntry(
        `${scenePlan.id}_prop_notebook`,
        "Mysterious Notebook",
        "prop",
        "proc_mysterious_notebook_abandoned",
        "public/assets_6c/processed/proc_mysterious_notebook_abandoned/1.0.0/proc_mysterious_notebook_abandoned.glb",
        "glb",
      ),
      makeEntry(`${scenePlan.id}_tex_floor`, "Courtyard Cobble Floor PBR", "texture", "v2_tex_cobble_floor", "public/v2/tex/cobble_floor_diff.jpg", "jpg"),
      makeEntry(`${scenePlan.id}_sky_hdri`, "Sunset Clouds HDR Sky", "lighting", "v2_hdr_sunset_clouds", "public/v2/hdr/sunset_clouds.hdr", "hdr"),
      makeEntry(`${scenePlan.id}_char_milo`, "Milo R15 Character", "character", "v2_char_milo", "public/v2/chars/milo_blender.glb", "glb"),
      makeEntry(`${scenePlan.id}_char_amy`, "Amy R15 Character", "character", "v2_char_amy", "public/v2/chars/amy_blender.glb", "glb"),
    ]);
    return { scenario, storyPlan: acted.plan, canonicalStory: canonical.story, sceneId: scenePlan.id, brief, manifest };
  }

  // Fallback synthetic abandoned_classroom manifest if disk manifest wasn't passed explicitly
  const fallbackManifest = buildManifestFromEntries(generatedBrief, [
    makeEntry(`${scenePlan.id}_env_classroom`, "Abandoned Classroom Shell", "environment", "proc_abandoned_classroom_shell_abandoned", "public/assets_6c/processed/proc_abandoned_classroom_shell_abandoned/1.0.0/proc_abandoned_classroom_shell_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_arch_chalkboard_wall`, "Broken Chalkboard Wall", "building", "proc_broken_chalkboard_wall_abandoned", "public/assets_6c/processed/proc_broken_chalkboard_wall_abandoned/1.0.0/proc_broken_chalkboard_wall_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_furn_desks`, "Abandoned School Desk", "furniture", "proc_abandoned_school_desk_abandoned", "public/assets_6c/processed/proc_abandoned_school_desk_abandoned/1.0.0/proc_abandoned_school_desk_abandoned.glb", "glb", 2),
    makeEntry(`${scenePlan.id}_furn_chairs`, "Abandoned School Chair", "furniture", "proc_abandoned_school_chair_abandoned", "public/assets_6c/processed/proc_abandoned_school_chair_abandoned/1.0.0/proc_abandoned_school_chair_abandoned.glb", "glb", 2),
    makeEntry(`${scenePlan.id}_furn_lockers`, "Damaged School Lockers", "furniture", "proc_damaged_school_locker_abandoned", "public/assets_6c/processed/proc_damaged_school_locker_abandoned/1.0.0/proc_damaged_school_locker_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_prop_notebook`, "Mysterious Notebook", "prop", "proc_mysterious_notebook_abandoned", "public/assets_6c/processed/proc_mysterious_notebook_abandoned/1.0.0/proc_mysterious_notebook_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_prop_papers`, "Scattered Papers", "prop", "proc_scattered_papers_abandoned", "public/assets_6c/processed/proc_scattered_papers_abandoned/1.0.0/proc_scattered_papers_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_light_fluorescent`, "Flickering Ceiling Light", "lighting", "proc_flickering_ceiling_light_abandoned", "public/assets_6c/processed/proc_flickering_ceiling_light_abandoned/1.0.0/proc_flickering_ceiling_light_abandoned.glb", "glb"),
    makeEntry(`${scenePlan.id}_tex_floor`, "Dirty Concrete Floor PBR", "texture", "v2_tex_dirty_concrete", "public/v2/tex/dirty_concrete_diff.jpg", "jpg"),
    makeEntry(`${scenePlan.id}_sky_hdri`, "Night Stars HDR Sky", "lighting", "v2_hdr_night_stars", "public/v2/hdr/night_stars.hdr", "hdr"),
    makeEntry(`${scenePlan.id}_char_milo`, "Milo R15 Character", "character", "v2_char_milo", "public/v2/chars/milo_blender.glb", "glb"),
  ]);
  return { scenario, storyPlan: acted.plan, canonicalStory: canonical.story, sceneId: scenePlan.id, brief: generatedBrief, manifest: fallbackManifest };
}
