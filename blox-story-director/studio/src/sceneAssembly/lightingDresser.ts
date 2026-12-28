import type { AssetManifestEntry, SceneAssetManifest } from "../assets/manifest/assetManifest";
import type { SceneVisualBrief } from "../sceneDirector/types";
import type { ScenePlan } from "../story/types";
import type {
  AssemblyEnvironmentKind,
  ConnectedSpaceZone,
  EnvironmentDressingPlan,
  LightingRigPlan,
  PlacedAssetSpec,
  PlacedCharacterSpec,
  PracticalLightSpec,
} from "./types";

function resolveSkyFromManifestOrMood(
  manifest: SceneAssetManifest,
  brief: SceneVisualBrief,
  envKind: AssemblyEnvironmentKind,
): { preset: string; filePath: string } {
  const skyEntry = manifest.entries.find(
    (e) =>
      e.selectedAssetId &&
      e.filePath &&
      e.validationStatus !== "rejected" &&
      (/sky|hdri/i.test(e.needId) || /sky|hdri/i.test(e.needName) || e.format === "hdr"),
  );
  if (skyEntry?.filePath) {
    const preset = skyEntry.filePath.split("/").pop()?.replace(/\.hdr$/i, "") ?? brief.lightingAndAtmosphere.skyPresetSuggestion;
    return { preset, filePath: skyEntry.filePath };
  }

  const tod = brief.lightingAndAtmosphere.timeOfDay;
  const suggestion = brief.lightingAndAtmosphere.skyPresetSuggestion.toLowerCase();
  if (tod === "midnight" || tod === "night" || suggestion.includes("night")) {
    const p = suggestion.includes("trees") ? "night_trees" : "night";
    return { preset: p, filePath: `public/v2/hdr/${p}.hdr` };
  }
  if (tod === "sunset" || tod === "dawn" || suggestion.includes("sunset") || envKind === "courtyard_outdoor") {
    return { preset: "sunset_clouds", filePath: "public/v2/hdr/sunset_clouds.hdr" };
  }
  if (tod === "overcast" || suggestion.includes("rain")) {
    return { preset: "rain", filePath: "public/v2/hdr/rain.hdr" };
  }
  return { preset: "day_clouds", filePath: "public/v2/hdr/day_clouds.hdr" };
}

function resolveFloorSurface(
  manifest: SceneAssetManifest,
  envKind: AssemblyEnvironmentKind,
): { assetId: string; filePath: string; repeat: [number, number] } {
  const texEntry: AssetManifestEntry | undefined = manifest.entries.find(
    (e) =>
      e.selectedAssetId &&
      e.filePath &&
      e.validationStatus !== "rejected" &&
      (e.category === "texture" || e.category === "material" || /tex_floor|floor/i.test(e.needId)),
  );
  if (texEntry?.selectedAssetId && texEntry.filePath) {
    return {
      assetId: texEntry.selectedAssetId,
      filePath: texEntry.filePath,
      repeat: envKind === "courtyard_outdoor" ? [8, 8] : [5, 5],
    };
  }
  if (envKind === "clubhouse_interior") {
    return {
      assetId: "v2_tex_wood_floor",
      filePath: "public/v2/tex/wood_floor_diff.jpg",
      repeat: [4, 4],
    };
  }
  if (envKind === "courtyard_outdoor") {
    return {
      assetId: "v2_tex_cobble_floor",
      filePath: "public/v2/tex/cobble_floor_diff.jpg",
      repeat: [7, 7],
    };
  }
  return {
    assetId: "v2_tex_dirty_concrete",
    filePath: "public/v2/tex/dirty_concrete_diff.jpg",
    repeat: [6, 6],
  };
}

export function buildLightingAndDressingPlan(params: {
  brief: SceneVisualBrief;
  scenePlan: ScenePlan;
  manifest: SceneAssetManifest;
  environmentKind: AssemblyEnvironmentKind;
  zones: readonly ConnectedSpaceZone[];
  props: readonly PlacedAssetSpec[];
  characters: readonly PlacedCharacterSpec[];
}): { lighting: LightingRigPlan; dressing: EnvironmentDressingPlan } {
  const { brief, manifest, environmentKind, zones, props, characters } = params;
  const atm = brief.lightingAndAtmosphere;
  const sky = resolveSkyFromManifestOrMood(manifest, brief, environmentKind);
  const floor = resolveFloorSurface(manifest, environmentKind);
  const primaryZone = zones[0];
  const heroChar = characters[0];

  const isMidnight = atm.timeOfDay === "midnight" || atm.timeOfDay === "night";
  const isSunset = atm.timeOfDay === "sunset" || atm.timeOfDay === "dawn";

  const practicalLights: PracticalLightSpec[] = [];
  for (const p of props) {
    if (p.kind !== "lighting") continue;
    const isStreetlamp = /streetlamp/i.test(p.assetId);
    const isTableLamp = /desk_lamp|lamp/i.test(p.assetId) && p.anchor === "surface";
    const isFluorescent = /fluorescent|flicker/i.test(p.assetId) || /flicker/i.test(p.needId);

    const ly = isStreetlamp
      ? p.worldBounds.max[1] - 0.35
      : p.anchor === "ceiling_mount"
      ? p.worldBounds.min[1] - 0.08
      : p.worldBounds.max[1] - 0.12;

    practicalLights.push({
      id: `pl_${p.id}`,
      attachedAssetId: p.id,
      kind: "point",
      position: [p.position[0], Number(ly.toFixed(3)), p.position[2]],
      colorHex: isFluorescent ? "#d9ebff" : isStreetlamp ? "#ffc97d" : "#ffd29b",
      intensity: isFluorescent ? 1.55 : isTableLamp ? 1.35 : isStreetlamp ? 2.6 : 1.35,
      distance: isStreetlamp ? 12 : 8.5,
      decay: 1.4,
      castShadow: false,
      flickerSpeed: isFluorescent ? 17.5 : undefined,
    });
  }

  // Secondary hallway light if connected zone exists
  if (zones.length > 1) {
    const hall = zones[1];
    practicalLights.push({
      id: `pl_${hall.id}_corridor`,
      attachedAssetId: "arch_hallway_shell",
      kind: "point",
      position: [
        Number(((hall.boundsMin[0] + hall.boundsMax[0]) * 0.5).toFixed(3)),
        Number(((hall.ceilingY ?? hall.floorY + 3.0) - 0.35).toFixed(3)),
        Number(((hall.boundsMin[2] + hall.boundsMax[2]) * 0.5).toFixed(3)),
      ],
      colorHex: isMidnight ? "#9cb7e8" : "#ffe2b8",
      intensity: isMidnight ? 1.35 : 1.6,
      distance: 10,
      decay: 1.4,
      castShadow: false,
      flickerSpeed: isMidnight ? 9.5 : undefined,
    });
  }

  const keyTarget: [number, number, number] = heroChar
    ? [heroChar.position[0], heroChar.position[1] + 0.85, heroChar.position[2]]
    : [0, 0.85, 0];

  const lighting: LightingRigPlan = {
    timeOfDay: atm.timeOfDay,
    mood: brief.visualMood,
    skyPreset: sky.preset,
    skyFilePath: sky.filePath,
    fogColorHex: isMidnight ? "#0d1522" : isSunset ? "#d79f78" : "#cad8e8",
    fogDensity: Math.max(0.004, Math.min(0.032, atm.fogDensity || (isMidnight ? 0.022 : 0.01))),
    exposure: isMidnight ? 1.12 : isSunset ? 1.06 : 1.02,
    skyBgIntensity: isMidnight ? 0.48 : isSunset ? 0.95 : 0.88,
    skyEnvIntensity: isMidnight ? 0.42 : isSunset ? 0.65 : 0.6,
    ambientSkyHex: isMidnight ? "#6b88bd" : isSunset ? "#ffcf9e" : "#cfe2ff",
    ambientGroundHex: isMidnight ? "#2c2420" : "#5e4a3b",
    ambientIntensity: isMidnight ? 0.58 : 0.72,
    keyLight: {
      colorHex: atm.keyLightColorHex || (isMidnight ? "#9cbdff" : isSunset ? "#ffbf7d" : "#fff1dc"),
      intensity: isMidnight ? 2.35 : isSunset ? 2.45 : 2.15,
      position:
        environmentKind === "abandoned_classroom" || environmentKind === "classroom" || environmentKind === "hallway_connected"
          ? [-8.5, 4.6, 1.35] // Moonlight angled cleanly through left classroom windows
          : isSunset
          ? [7.2, 5.4, 6.2]
          : [4.8, 7.5, 5.5],
      target: keyTarget,
      castShadow: true,
    },
    fillLight: {
      colorHex: isMidnight ? "#3c547d" : "#c7daf5",
      intensity: isMidnight ? 0.65 : 0.75,
      position: [4.5, 3.2, 4.8],
    },
    rimLight: heroChar
      ? {
          colorHex: isMidnight ? "#86b4ff" : "#ffd6a1",
          intensity: isMidnight ? 1.8 : 1.55,
          position: [heroChar.position[0] - 0.6, 2.75, heroChar.position[2] - 2.3],
          target: [heroChar.position[0], 0.95, heroChar.position[2]],
          angleRad: 0.72,
          penumbra: 0.68,
        }
      : undefined,
    practicalLights,
  };

  const boundsMin = primaryZone?.boundsMin ?? [-4, 0, -4];
  const boundsMax = primaryZone?.boundsMax ?? [4, 3, 4];
  const particleMode: EnvironmentDressingPlan["particleMode"] =
    atm.particles.some((p) => /ember|spark/i.test(p))
      ? "embers"
      : atm.particles.length > 0 || environmentKind === "abandoned_classroom" || environmentKind === "hallway_connected"
      ? "dust"
      : "none";

  const dressing: EnvironmentDressingPlan = {
    floorSurfaceAssetId: floor.assetId,
    floorTexturePath: floor.filePath,
    floorRepeat: floor.repeat,
    particleMode,
    particleCount: particleMode === "none" ? 0 : isMidnight ? 90 : 45,
    particleColorHex: particleMode === "embers" ? "#ff9f54" : isMidnight ? "#b8cee6" : "#fff1d6",
    particleBoundsMin: [boundsMin[0] + 0.3, (primaryZone?.floorY ?? 0) + 0.25, boundsMin[2] + 0.3],
    particleBoundsMax: [boundsMax[0] - 0.3, (primaryZone?.ceilingY ?? 3.0) - 0.25, boundsMax[2] - 0.3],
  };

  return { lighting, dressing };
}
