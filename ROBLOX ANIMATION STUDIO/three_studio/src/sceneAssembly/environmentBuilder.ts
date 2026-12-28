import type { AssetDiagnostic, AssetRecord, Vec3 } from "../assets/types";
import type { AssetManifestEntry, SceneAssetManifest } from "../assets/manifest/assetManifest";
import type { SceneVisualBrief } from "../sceneDirector/types";
import type { ScenePlan } from "../story/types";
import { aabbOverlapVolume, computeWorldBoundsFromLocal } from "./spatialValidation";
import {
  DEFAULT_GROUND_TOLERANCE_M,
  type AssemblyEnvironmentKind,
  type ConnectedSpaceZone,
  type DoorwayOpeningSpec,
  type PlacedAssetSpec,
  type PlacementAnchorType,
  type SceneAssemblyConfig,
  type WorldBoxBounds,
} from "./types";

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBounds(min: Vec3, max: Vec3): WorldBoxBounds {
  return {
    min,
    max,
    size: [
      Number((max[0] - min[0]).toFixed(4)),
      Number((max[1] - min[1]).toFixed(4)),
      Number((max[2] - min[2]).toFixed(4)),
    ],
  };
}

/**
 * Real GLB bounding boxes measured from existing V2 & Phase 6C procedural GLB assets.
 * Used as deterministic bounds when running in browser/Remotion without Node `fs`.
 * When `registry` is supplied with `qualityReport.boundingBox`, registry bounds win.
 */
export const KNOWN_GLB_LOCAL_BOUNDS: Readonly<Record<string, WorldBoxBounds>> = {
  proc_abandoned_classroom_shell_abandoned: makeBounds([-4.2, 0, -3.2775], [4.2, 3.35, 4.3225]),
  proc_abandoned_school_desk_abandoned: makeBounds([-0.4301, 0, -0.29], [0.4301, 0.771, 0.29]),
  proc_abandoned_school_chair_abandoned: makeBounds([-0.23, 0, -0.23], [0.23, 0.8805, 0.23]),
  proc_damaged_school_locker_abandoned: makeBounds([-0.7, 0, -0.25], [0.7, 2.01, 0.3929]),
  proc_mysterious_notebook_abandoned: makeBounds([-0.1284, 0, -0.155], [0.115, 0.081, 0.2275]),
  proc_scattered_papers_abandoned: makeBounds([-0.3053, 0.0014, -0.3242], [0.3128, 0.0258, 0.309]),
  proc_flickering_ceiling_light_abandoned: makeBounds([-0.71, 0.015, -0.17], [0.71, 0.36, 0.17]),
  proc_broken_chalkboard_wall_abandoned: makeBounds([-1.81, 0, -0.12], [1.81, 2.5, 0.205]),
  classroom_real: makeBounds([-4.656, -0.0709, -8.0688], [5.8181, 4.9866, 7.7712]),
  school_hallway_v2: makeBounds([-3, -0.2, -24], [3, 4.6, 21.175]),
  school_exterior_v2: makeBounds([-27, -0.305, -10.7], [27, 10, 29.5]),
  hero_apartment_v2: makeBounds([-4.8, -0.03, -4.1], [4.8, 11.525, 2.69]),
  grandma_house_v5: makeBounds([-4.75, -0.2, -12.2], [4.62, 4.8, 4.0]),
  bush_real: makeBounds([-0.5154, 0, -0.587], [0.5154, 1.15, 0.587]),
  prop_bench: makeBounds([-0.4634, 0, -0.925], [0.4634, 0.8184, 0.925]),
  bookshelf_worn: makeBounds([-0.6492, 0, -0.2747], [0.6492, 1.95, 0.2747]),
  coffee_table_modern: makeBounds([-0.9093, 0, -0.9097], [0.9093, 0.56, 0.9097]),
  desk_lamp: makeBounds([-0.1794, 0, -0.2068], [0.4496, 0.55, 0.1864]),
  ceiling_lamp: makeBounds([-0.1021, 0, -0.1021], [0.1021, 0.45, 0.1021]),
  armchair_modern: makeBounds([-0.409, 0, -0.4919], [0.409, 1.02, 0.4919]),
  sofa_03: makeBounds([-1.2822, 0, -0.4343], [1.2822, 1.05, 0.4343]),
  prop_tree_a: makeBounds([-2.5951, 0, -2.8654], [2.5951, 7.2, 2.8654]),
  prop_streetlamp: makeBounds([-0.2746, 0, -0.3057], [0.2746, 3.9, 0.3057]),
  iron_gate: makeBounds([-1.3095, 0, -0.0432], [1.3095, 2.6, 0.0432]),
  cardboard_box: makeBounds([-0.2831, 0, -0.3773], [0.2831, 0.5, 0.3773]),
};

export function resolveLocalBounds(
  assetId: string,
  filePath: string,
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] },
  fallbackSize: Vec3 = [0.6, 0.6, 0.6],
  isProceduralSupplement = false,
): WorldBoxBounds & { known: boolean } {
  const rec = registry?.get(assetId);
  if (rec?.qualityReport?.boundingBox) {
    const bb = rec.qualityReport.boundingBox;
    return { min: [...bb.min], max: [...bb.max], size: [...bb.size], known: true };
  }
  if (KNOWN_GLB_LOCAL_BOUNDS[assetId]) {
    const k = KNOWN_GLB_LOCAL_BOUNDS[assetId];
    return { min: [...k.min], max: [...k.max], size: [...k.size], known: true };
  }
  const baseName = filePath.split("/").pop()?.replace(/\.glb$/i, "") ?? "";
  if (KNOWN_GLB_LOCAL_BOUNDS[baseName]) {
    const k = KNOWN_GLB_LOCAL_BOUNDS[baseName];
    return { min: [...k.min], max: [...k.max], size: [...k.size], known: true };
  }
  for (const [key, val] of Object.entries(KNOWN_GLB_LOCAL_BOUNDS)) {
    if (assetId.includes(key) || baseName.includes(key)) {
      return { min: [...val.min], max: [...val.max], size: [...val.size], known: true };
    }
  }
  return {
    ...makeBounds(
      [-fallbackSize[0] * 0.5, 0, -fallbackSize[2] * 0.5],
      [fallbackSize[0] * 0.5, fallbackSize[1], fallbackSize[2] * 0.5],
    ),
    known: isProceduralSupplement,
  };
}

export function resolveEnvironmentKind(
  brief: SceneVisualBrief,
  scenePlan: ScenePlan,
  config?: SceneAssemblyConfig,
): AssemblyEnvironmentKind {
  if (config?.environmentKindOverride) return config.environmentKindOverride;
  const text = `${brief.environmentType} ${brief.architectureSummary} ${scenePlan.label} ${scenePlan.environmentRequirement.description}`.toLowerCase();
  if (config?.connectedHallway || (text.includes("hallway") && (text.includes("classroom") || text.includes("school")))) {
    return "hallway_connected";
  }
  if (text.includes("abandoned") && (text.includes("classroom") || text.includes("school"))) {
    return "abandoned_classroom";
  }
  if (text.includes("classroom") || text.includes("school interior")) {
    return "classroom";
  }
  if (text.includes("courtyard") || text.includes("outdoor") || text.includes("park") || text.includes("exterior") || text.includes("street")) {
    return "courtyard_outdoor";
  }
  if (text.includes("clubhouse") || text.includes("cabin") || text.includes("room") || text.includes("apartment") || text.includes("house")) {
    return "clubhouse_interior";
  }
  return "classroom";
}

function findManifestEntry(
  manifest: SceneAssetManifest,
  matchers: RegExp[],
  categories?: readonly AssetManifestEntry["category"][],
): AssetManifestEntry | undefined {
  for (const rx of matchers) {
    const hit = manifest.entries.find(
      (e) =>
        e.selectedAssetId &&
        e.filePath &&
        e.validationStatus !== "rejected" &&
        (!categories || categories.includes(e.category)) &&
        (rx.test(e.needId) || rx.test(e.needName) || rx.test(e.selectedAssetId)),
    );
    if (hit) return hit;
  }
  return undefined;
}

function placeGrounded(params: {
  id: string;
  needId: string;
  assetId: string;
  filePath: string;
  kind: PlacedAssetSpec["kind"];
  physicsRole: PlacedAssetSpec["physicsRole"];
  zoneId: string;
  x: number;
  surfaceY: number;
  z: number;
  rotationY?: number;
  scale?: Vec3;
  anchor: PlacementAnchorType;
  parentId?: string;
  relationshipTag?: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
  isProceduralSupplement?: boolean;
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] };
  fallbackSize?: Vec3;
  diagnostics?: AssetDiagnostic[];
  allowSyntheticBoundsFallback?: boolean;
}): PlacedAssetSpec {
  const scale: Vec3 = params.scale ?? [1, 1, 1];
  const rotY = params.rotationY ?? 0;
  const boundsInfo = resolveLocalBounds(
    params.assetId,
    params.filePath,
    params.registry,
    params.fallbackSize,
    Boolean(params.isProceduralSupplement),
  );
  if (!boundsInfo.known && params.diagnostics) {
    params.diagnostics.push({
      severity: params.allowSyntheticBoundsFallback ? "warning" : "error",
      code: "assembly.unknown_asset_bounds",
      message: `No measured GLB bounds in AssetRegistry or local catalog for asset "${params.assetId}" (${params.filePath}).`,
      assetId: params.assetId,
      path: params.filePath,
    });
  }
  const localBounds: WorldBoxBounds = { min: boundsInfo.min, max: boundsInfo.max, size: boundsInfo.size };
  const posY =
    params.anchor === "ceiling_mount"
      ? params.surfaceY - localBounds.max[1] * scale[1]
      : params.surfaceY - localBounds.min[1] * scale[1];
  const position: Vec3 = [Number(params.x.toFixed(4)), Number(posY.toFixed(4)), Number(params.z.toFixed(4))];
  const worldBounds = computeWorldBoundsFromLocal(localBounds, position, rotY, scale);
  return {
    id: params.id,
    needId: params.needId,
    assetId: params.assetId,
    filePath: params.filePath,
    kind: params.kind,
    physicsRole: params.physicsRole,
    zoneId: params.zoneId,
    position,
    rotationY: Number(rotY.toFixed(4)),
    scale,
    localBounds,
    worldBounds,
    anchor: params.anchor,
    parentId: params.parentId,
    relationshipTag: params.relationshipTag,
    castShadow: params.castShadow ?? true,
    receiveShadow: params.receiveShadow ?? true,
    isProceduralSupplement: params.isProceduralSupplement,
  };
}

function overlapsExisting(candidate: WorldBoxBounds, existing: readonly PlacedAssetSpec[], margin = 0.04): boolean {
  for (const item of existing) {
    if (item.anchor === "ceiling_mount" || item.kind === "architecture") continue;
    if (aabbOverlapVolume(candidate, item.worldBounds, -margin).overlaps) {
      return true;
    }
  }
  return false;
}

function isInsideZoneXZ(bounds: WorldBoxBounds, zone: ConnectedSpaceZone, pad = 0.12): boolean {
  return (
    bounds.min[0] >= zone.boundsMin[0] + pad &&
    bounds.max[0] <= zone.boundsMax[0] - pad &&
    bounds.min[2] >= zone.boundsMin[2] + pad &&
    bounds.max[2] <= zone.boundsMax[2] - pad
  );
}

function overlapsDoorways(bounds: WorldBoxBounds, doorways: readonly DoorwayOpeningSpec[]): boolean {
  for (const d of doorways) {
    const hw = d.axis === "x" ? 0.6 : d.width * 0.5;
    const hd = d.axis === "z" ? 0.6 : d.width * 0.5;
    const doorBox = makeBounds(
      [d.center[0] - hw, d.center[1] - d.height * 0.5, d.center[2] - hd],
      [d.center[0] + hw, d.center[1] + d.height * 0.5, d.center[2] + hd],
    );
    if (aabbOverlapVolume(bounds, doorBox, -0.05).overlaps) return true;
  }
  return false;
}

function resolveFreeXZSlot(
  baseX: number,
  baseZ: number,
  rotY: number,
  scale: Vec3,
  localBounds: WorldBoxBounds,
  surfaceY: number,
  anchor: PlacementAnchorType,
  zone: ConnectedSpaceZone,
  existing: readonly PlacedAssetSpec[],
  rng: () => number,
): [number, number] {
  const candidates: Array<[number, number]> = [[baseX, baseZ]];
  for (let ring = 1; ring <= 10; ring++) {
    const dist = ring * 0.48;
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2 + rng() * 0.05;
      candidates.push([baseX + Math.cos(ang) * dist, baseZ + Math.sin(ang) * dist]);
    }
  }
  for (const [cx, cz] of candidates) {
    const posY = anchor === "ceiling_mount" ? surfaceY - localBounds.max[1] * scale[1] : surfaceY - localBounds.min[1] * scale[1];
    const wb = computeWorldBoundsFromLocal(localBounds, [cx, posY, cz], rotY, scale);
    if (!isInsideZoneXZ(wb, zone, 0.14)) continue;
    if (overlapsDoorways(wb, zone.doorwayOpenings)) continue;
    if (!overlapsExisting(wb, existing, 0.05)) {
      return [cx, cz];
    }
  }
  return [baseX, baseZ];
}

export type EnvironmentLayoutResult = {
  environmentKind: AssemblyEnvironmentKind;
  zones: ConnectedSpaceZone[];
  architecture: PlacedAssetSpec[];
  furniture: PlacedAssetSpec[];
  props: PlacedAssetSpec[];
  diagnostics: AssetDiagnostic[];
};

export function buildEnvironmentLayout(params: {
  scenePlan: ScenePlan;
  brief: SceneVisualBrief;
  manifest: SceneAssetManifest;
  seed: number;
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] };
  config?: SceneAssemblyConfig;
}): EnvironmentLayoutResult {
  const { scenePlan, brief, manifest, seed, registry, config } = params;
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const environmentKind = resolveEnvironmentKind(brief, scenePlan, config);
  const allowSynth = Boolean(config?.allowSyntheticBoundsFallback);
  const diagnostics: AssetDiagnostic[] = [];

  const zones: ConnectedSpaceZone[] = [];
  const architecture: PlacedAssetSpec[] = [];
  const furniture: PlacedAssetSpec[] = [];
  const props: PlacedAssetSpec[] = [];

  if (environmentKind === "abandoned_classroom" || environmentKind === "classroom" || environmentKind === "hallway_connected") {
    const connected = environmentKind === "hallway_connected";
    const envEntry = findManifestEntry(manifest, [/env_classroom|shell|classroom/i], ["environment", "building"]);
    const shellAssetId = envEntry?.selectedAssetId ?? "proc_abandoned_classroom_shell_abandoned";
    const shellPath =
      envEntry?.filePath ??
      "public/assets_6c/processed/proc_abandoned_classroom_shell_abandoned/1.0.0/proc_abandoned_classroom_shell_abandoned.glb";
    const shellBounds = resolveLocalBounds(shellAssetId, shellPath, registry);

    // Derive interior room bounds from resolved shell GLB while preserving proc_abandoned_classroom deck thickness (`0.04m`)
    const isProcClassroomShell = shellAssetId.includes("proc_abandoned_classroom_shell");
    const classroomFloorY = isProcClassroomShell ? DEFAULT_GROUND_TOLERANCE_M : 0.0;
    const classroomCeilingY = isProcClassroomShell ? 3.25 : Number(Math.max(2.9, shellBounds.size[1] - 0.14).toFixed(3));
    const roomMinX = isProcClassroomShell ? -3.95 : Number((shellBounds.min[0] + 0.35).toFixed(3));
    const roomMaxX = isProcClassroomShell ? 3.95 : Number((shellBounds.max[0] - 0.35).toFixed(3));
    const roomMinZ = isProcClassroomShell ? -3.05 : Number((shellBounds.min[2] + 0.35).toFixed(3));
    const roomMaxZ = isProcClassroomShell ? 4.05 : Number((shellBounds.max[2] - 0.35).toFixed(3));

    const doorway: DoorwayOpeningSpec | undefined = connected
      ? {
          id: "door_classroom_hallway",
          zoneAId: "classroom_main",
          zoneBId: "hallway_west",
          center: [Number((roomMinX - 0.05).toFixed(3)), Number((classroomFloorY + 1.15).toFixed(3)), 0.15],
          width: 1.4,
          height: 2.3,
          axis: "x",
        }
      : undefined;

    const classroomZone: ConnectedSpaceZone = {
      id: "classroom_main",
      label: connected ? "Classroom Interior" : "Abandoned Classroom",
      kind: "indoor",
      boundsMin: [roomMinX, classroomFloorY, roomMinZ],
      boundsMax: [roomMaxX, classroomCeilingY, roomMaxZ],
      floorY: classroomFloorY,
      ceilingY: classroomCeilingY,
      enclosedShellAssetId: shellAssetId,
      doorwayOpenings: doorway ? [doorway] : [],
    };
    zones.push(classroomZone);

    architecture.push(
      placeGrounded({
        id: "arch_classroom_shell",
        needId: envEntry?.needId ?? "env_classroom",
        assetId: shellAssetId,
        filePath: shellPath,
        kind: "architecture",
        physicsRole: "floor",
        zoneId: classroomZone.id,
        x: 0,
        surfaceY: isProcClassroomShell ? 0 : classroomFloorY,
        z: 0,
        rotationY: 0,
        anchor: "ground",
        relationshipTag: "enclosed_shell",
        castShadow: false,
        receiveShadow: true,
        registry,
        diagnostics,
        allowSyntheticBoundsFallback: allowSynth,
      }),
    );

    if (connected && doorway) {
      const hallMaxX = Number((roomMinX - 0.1).toFixed(3));
      const hallMinX = Number((hallMaxX - 5.15).toFixed(3));
      const hallZone: ConnectedSpaceZone = {
        id: "hallway_west",
        label: "Connected School Hallway",
        kind: "indoor",
        boundsMin: [hallMinX, classroomFloorY, -2.1],
        boundsMax: [hallMaxX, classroomCeilingY, 2.3],
        floorY: classroomFloorY,
        ceilingY: classroomCeilingY,
        doorwayOpenings: [doorway],
      };
      zones.push(hallZone);
      architecture.push(
        placeGrounded({
          id: "arch_hallway_shell",
          needId: "env_hallway_connected",
          assetId: "procedural_hallway_bay",
          filePath: "procedural://hallway_bay",
          kind: "architecture",
          physicsRole: "floor",
          zoneId: hallZone.id,
          x: Number(((hallMinX + hallMaxX) * 0.5).toFixed(3)),
          surfaceY: 0,
          z: 0.1,
          rotationY: 0,
          anchor: "ground",
          relationshipTag: "enclosed_shell",
          castShadow: false,
          receiveShadow: true,
          isProceduralSupplement: true,
          fallbackSize: [5.15, classroomCeilingY, 4.4],
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }

    // Chalkboard wall-mounted flush along rear wall (-Z chalkboard wall)
    const chalkEntry = findManifestEntry(manifest, [/chalkboard/i]);
    if (chalkEntry?.selectedAssetId && chalkEntry.filePath) {
      architecture.push(
        placeGrounded({
          id: "arch_chalkboard_wall",
          needId: chalkEntry.needId,
          assetId: chalkEntry.selectedAssetId,
          filePath: chalkEntry.filePath,
          kind: "architecture",
          physicsRole: "wall",
          zoneId: classroomZone.id,
          x: -0.25,
          surfaceY: classroomFloorY,
          z: Number((roomMinZ + 0.15).toFixed(3)),
          rotationY: 0,
          anchor: "wall_mount",
          relationshipTag: "rear_wall_fixture",
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }

    // Lockers placed cleanly along right-rear wall or connected hallway north wall
    const lockerEntry = findManifestEntry(manifest, [/locker/i], ["furniture", "prop"]);
    if (lockerEntry?.selectedAssetId && lockerEntry.filePath) {
      const targetZone = connected ? zones[1] : classroomZone;
      const baseX = connected ? Number(((targetZone.boundsMin[0] + targetZone.boundsMax[0]) * 0.5).toFixed(3)) : Number((roomMaxX - 1.4).toFixed(3));
      const baseZ = connected ? -1.65 : Number((roomMinZ + 0.77).toFixed(3));
      const rotY = connected ? 0 : -0.45;
      furniture.push(
        placeGrounded({
          id: "furn_locker_bank_01",
          needId: lockerEntry.needId,
          assetId: lockerEntry.selectedAssetId,
          filePath: lockerEntry.filePath,
          kind: "furniture",
          physicsRole: "furniture",
          zoneId: targetZone.id,
          x: baseX,
          surfaceY: targetZone.floorY,
          z: baseZ,
          rotationY: rotY,
          anchor: "ground",
          relationshipTag: "wall_bank",
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }

    // Desks + paired chairs (Hero desk + optional background row)
    const deskEntry = findManifestEntry(manifest, [/desk/i], ["furniture", "prop"]);
    const chairEntry = findManifestEntry(manifest, [/chair/i], ["furniture", "prop"]);
    const deskSlots: Array<{ id: string; x: number; z: number; rotY: number; isHero: boolean }> = [
      { id: "furn_desk_hero", x: 0.62, z: -0.18, rotY: -0.14, isHero: true },
      { id: "furn_desk_back_left", x: -1.68, z: -1.35, rotY: 0.12, isHero: false },
      { id: "furn_desk_back_right", x: 2.15, z: 0.85, rotY: -0.22, isHero: false },
    ];
    const requestedDesks = Math.max(1, Math.min(3, deskEntry?.quantity ?? 2));
    let heroDeskPlaced: PlacedAssetSpec | undefined;

    if (deskEntry?.selectedAssetId && deskEntry.filePath) {
      const deskBounds = resolveLocalBounds(deskEntry.selectedAssetId, deskEntry.filePath, registry);
      for (let idx = 0; idx < requestedDesks; idx++) {
        const slot = deskSlots[idx];
        const [dx, dz] = resolveFreeXZSlot(
          slot.x,
          slot.z,
          slot.rotY,
          [1, 1, 1],
          deskBounds,
          classroomFloorY,
          "ground",
          classroomZone,
          furniture,
          rng,
        );
        const placedDesk = placeGrounded({
          id: slot.id,
          needId: deskEntry.needId,
          assetId: deskEntry.selectedAssetId,
          filePath: deskEntry.filePath,
          kind: "furniture",
          physicsRole: "furniture",
          zoneId: classroomZone.id,
          x: dx,
          surfaceY: classroomFloorY,
          z: dz,
          rotationY: slot.rotY,
          anchor: "ground",
          relationshipTag: slot.isHero ? "hero_workstation" : "classroom_row",
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        });
        furniture.push(placedDesk);
        if (slot.isHero) heroDeskPlaced = placedDesk;

        if (chairEntry?.selectedAssetId && chairEntry.filePath) {
          const chairBounds = resolveLocalBounds(chairEntry.selectedAssetId, chairEntry.filePath, registry);
          const chairOffsetLocalZ = -0.62;
          const cxBase = dx + Math.sin(slot.rotY) * chairOffsetLocalZ;
          const czBase = dz + Math.cos(slot.rotY) * chairOffsetLocalZ;
          const chairRot = slot.rotY + (idx === 1 ? -0.28 : 0.24);
          const [cx, cz] = resolveFreeXZSlot(
            cxBase,
            czBase,
            chairRot,
            [1, 1, 1],
            chairBounds,
            classroomFloorY,
            "ground",
            classroomZone,
            furniture,
            rng,
          );
          furniture.push(
            placeGrounded({
              id: `furn_chair_${idx + 1}`,
              needId: chairEntry.needId,
              assetId: chairEntry.selectedAssetId,
              filePath: chairEntry.filePath,
              kind: "furniture",
              physicsRole: "furniture",
              zoneId: classroomZone.id,
              x: cx,
              surfaceY: classroomFloorY,
              z: cz,
              rotationY: chairRot,
              anchor: "ground",
              parentId: placedDesk.id,
              relationshipTag: "paired_with_desk",
              registry,
              diagnostics,
              allowSyntheticBoundsFallback: allowSynth,
            }),
          );
        }
      }
    }

    // Hero prop (mysterious notebook) squarely on hero_desk surface
    const notebookEntry = findManifestEntry(manifest, [/notebook|journal|book/i], ["prop"]);
    if (notebookEntry?.selectedAssetId && notebookEntry.filePath) {
      if (heroDeskPlaced) {
        props.push(
          placeGrounded({
            id: "prop_hero_notebook",
            needId: notebookEntry.needId,
            assetId: notebookEntry.selectedAssetId,
            filePath: notebookEntry.filePath,
            kind: "prop",
            physicsRole: "ignore",
            zoneId: classroomZone.id,
            x: heroDeskPlaced.position[0] - 0.14,
            surfaceY: heroDeskPlaced.worldBounds.max[1],
            z: heroDeskPlaced.position[2] - 0.02,
            rotationY: -0.38,
            anchor: "surface",
            parentId: heroDeskPlaced.id,
            relationshipTag: "resting_on_desk",
            registry,
            diagnostics,
            allowSyntheticBoundsFallback: allowSynth,
          }),
        );
      } else {
        props.push(
          placeGrounded({
            id: "prop_hero_notebook",
            needId: notebookEntry.needId,
            assetId: notebookEntry.selectedAssetId,
            filePath: notebookEntry.filePath,
            kind: "prop",
            physicsRole: "ignore",
            zoneId: classroomZone.id,
            x: 0.45,
            surfaceY: classroomFloorY,
            z: -0.1,
            rotationY: -0.38,
            anchor: "ground",
            relationshipTag: "hero_discovery",
            registry,
            diagnostics,
            allowSyntheticBoundsFallback: allowSynth,
          }),
        );
      }
    }

    // Scattered papers placed with seed-driven variation in conflict-free floor slot
    const papersEntry = findManifestEntry(manifest, [/paper|notes/i], ["prop"]);
    if (papersEntry?.selectedAssetId && papersEntry.filePath) {
      const pBounds = resolveLocalBounds(papersEntry.selectedAssetId, papersEntry.filePath, registry);
      const paperRot = Number((0.15 + rng() * 0.45).toFixed(4));
      const [px, pz] = resolveFreeXZSlot(
        -0.42 + (rng() - 0.5) * 0.12,
        0.48 + (rng() - 0.5) * 0.12,
        paperRot,
        [1, 1, 1],
        pBounds,
        classroomFloorY,
        "ground",
        classroomZone,
        [...furniture, ...props],
        rng,
      );
      props.push(
        placeGrounded({
          id: "prop_scattered_papers_floor",
          needId: papersEntry.needId,
          assetId: papersEntry.selectedAssetId,
          filePath: papersEntry.filePath,
          kind: "prop",
          physicsRole: "ignore",
          zoneId: classroomZone.id,
          x: px,
          surfaceY: classroomFloorY,
          z: pz,
          rotationY: paperRot,
          anchor: "ground",
          relationshipTag: "floor_dressing",
          castShadow: false,
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }

    // Ceiling light mounted cleanly under ceiling
    const lightEntry = findManifestEntry(manifest, [/light|lamp|fluorescent/i], ["lighting", "prop"]);
    if (lightEntry?.selectedAssetId && lightEntry.filePath) {
      props.push(
        placeGrounded({
          id: "light_ceiling_fixture_01",
          needId: lightEntry.needId,
          assetId: lightEntry.selectedAssetId,
          filePath: lightEntry.filePath,
          kind: "lighting",
          physicsRole: "ignore",
          zoneId: classroomZone.id,
          x: 0.05,
          surfaceY: classroomCeilingY,
          z: -0.45,
          rotationY: 0,
          anchor: "ceiling_mount",
          relationshipTag: "overhead_fixture",
          castShadow: false,
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }
  } else if (environmentKind === "clubhouse_interior") {
    const floorY = 0.0;
    const ceilingY = 3.2;
    const doorway: DoorwayOpeningSpec = {
      id: "door_clubhouse_entry",
      zoneAId: "clubhouse_main",
      zoneBId: "clubhouse_porch",
      center: [3.8, 1.1, 1.4],
      width: 1.25,
      height: 2.2,
      axis: "x",
    };
    const clubZone: ConnectedSpaceZone = {
      id: "clubhouse_main",
      label: "Clubhouse Interior",
      kind: "indoor",
      boundsMin: [-3.8, floorY, -3.4],
      boundsMax: [3.8, ceilingY, 3.6],
      floorY,
      ceilingY,
      doorwayOpenings: [doorway],
    };
    zones.push(clubZone);

    // Procedural enclosed timber/brick clubhouse interior matching clubZone perimeter cleanly
    architecture.push(
      placeGrounded({
        id: "arch_clubhouse_shell",
        needId: manifest.entries.find((e) => e.category === "environment" || e.category === "building")?.needId ?? "env_clubhouse",
        assetId: "procedural_clubhouse_shell",
        filePath: "procedural://clubhouse_shell",
        kind: "architecture",
        physicsRole: "floor",
        zoneId: clubZone.id,
        x: 0,
        surfaceY: 0,
        z: 0.1,
        rotationY: 0,
        anchor: "ground",
        relationshipTag: "enclosed_shell",
        castShadow: false,
        receiveShadow: true,
        isProceduralSupplement: true,
        fallbackSize: [7.6, ceilingY, 7.0],
      }),
    );

    const benchEntry = findManifestEntry(manifest, [/bench|sofa|seat/i], ["furniture", "prop"]);
    const shelfEntry = findManifestEntry(manifest, [/shelf|bookcase|locker/i], ["furniture", "prop"]);
    const tableEntry = findManifestEntry(manifest, [/table|desk/i], ["furniture", "prop"]);
    const armchairEntry = findManifestEntry(manifest, [/armchair|chair/i], ["furniture", "prop"]);
    const lampEntry = findManifestEntry(manifest, [/desk_lamp|lamp|lantern|light/i], ["lighting", "prop"]);
    const journalEntry = findManifestEntry(manifest, [/journal|notebook|book/i], ["prop"]);

    const benchPlaced = placeGrounded({
      id: "furn_clubhouse_bench",
      needId: benchEntry?.needId ?? "furn_bench",
      assetId: benchEntry?.selectedAssetId ?? "prop_bench",
      filePath: benchEntry?.filePath ?? "public/v2/props/prop_bench.glb",
      kind: "furniture",
      physicsRole: "furniture",
      zoneId: clubZone.id,
      x: -1.35,
      surfaceY: floorY,
      z: -2.05,
      rotationY: Math.PI * 0.48,
      scale: [0.92, 0.92, 0.92],
      anchor: "ground",
      relationshipTag: "bench_anchor",
      registry,
      diagnostics,
      allowSyntheticBoundsFallback: allowSynth,
    });
    furniture.push(benchPlaced);

    const shelfPlaced = placeGrounded({
      id: "furn_clubhouse_bookshelf",
      needId: shelfEntry?.needId ?? "furn_bookshelf",
      assetId: shelfEntry?.selectedAssetId ?? "bookshelf_worn",
      filePath: shelfEntry?.filePath ?? "public/v2/props/bookshelf_worn.glb",
      kind: "furniture",
      physicsRole: "furniture",
      zoneId: clubZone.id,
      x: 2.15,
      surfaceY: floorY,
      z: -2.85,
      rotationY: -0.18,
      scale: [1, 1, 1],
      anchor: "ground",
      relationshipTag: "rear_storage",
      registry,
      diagnostics,
      allowSyntheticBoundsFallback: allowSynth,
    });
    furniture.push(shelfPlaced);

    const tablePlaced = placeGrounded({
      id: "furn_clubhouse_table",
      needId: tableEntry?.needId ?? "furn_table",
      assetId: tableEntry?.selectedAssetId ?? "coffee_table_modern",
      filePath: tableEntry?.filePath ?? "public/v2/props/coffee_table_modern.glb",
      kind: "furniture",
      physicsRole: "furniture",
      zoneId: clubZone.id,
      x: 1.85,
      surfaceY: floorY,
      z: -1.25,
      rotationY: -0.22,
      scale: [0.72, 0.85, 0.72],
      anchor: "ground",
      relationshipTag: "centerpiece_table",
      registry,
      diagnostics,
      allowSyntheticBoundsFallback: allowSynth,
    });
    furniture.push(tablePlaced);

    if (armchairEntry?.selectedAssetId || !tableEntry) {
      furniture.push(
        placeGrounded({
          id: "furn_clubhouse_armchair",
          needId: armchairEntry?.needId ?? "furn_armchair",
          assetId: armchairEntry?.selectedAssetId ?? "armchair_modern",
          filePath: armchairEntry?.filePath ?? "public/v2/props/armchair_modern.glb",
          kind: "furniture",
          physicsRole: "furniture",
          zoneId: clubZone.id,
          x: -2.85,
          surfaceY: floorY,
          z: -0.65,
          rotationY: Math.PI * 0.44,
          scale: [0.9, 0.9, 0.9],
          anchor: "ground",
          relationshipTag: "reading_corner",
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }

    // Journal tucked beneath/beside the clubhouse bench overhang in clear camera line
    props.push(
      placeGrounded({
        id: "prop_clubhouse_journal",
        needId: journalEntry?.needId ?? "prop_journal",
        assetId: journalEntry?.selectedAssetId ?? "proc_mysterious_notebook_abandoned",
        filePath:
          journalEntry?.filePath ??
          "public/assets_6c/processed/proc_mysterious_notebook_abandoned/1.0.0/proc_mysterious_notebook_abandoned.glb",
        kind: "prop",
        physicsRole: "ignore",
        zoneId: clubZone.id,
        x: benchPlaced.position[0] + 0.14,
        surfaceY: floorY,
        z: benchPlaced.position[2] + 0.24,
        rotationY: -0.35,
        scale: [1.15, 1.15, 1.15],
        anchor: "under_surface",
        parentId: benchPlaced.id,
        relationshipTag: "tucked_beneath_bench",
        registry,
        diagnostics,
        allowSyntheticBoundsFallback: allowSynth,
      }),
    );

    // Desk lamp resting cleanly on coffee table surface
    props.push(
      placeGrounded({
        id: "light_clubhouse_table_lamp",
        needId: lampEntry?.needId ?? "light_lamp",
        assetId: lampEntry?.selectedAssetId ?? "desk_lamp",
        filePath: lampEntry?.filePath ?? "public/v2/props/desk_lamp.glb",
        kind: "lighting",
        physicsRole: "ignore",
        zoneId: clubZone.id,
        x: tablePlaced.position[0] + 0.15,
        surfaceY: tablePlaced.worldBounds.max[1],
        z: tablePlaced.position[2] - 0.1,
        rotationY: -0.5,
        scale: [0.9, 0.9, 0.9],
        anchor: "surface",
        parentId: tablePlaced.id,
        relationshipTag: "tabletop_practical_light",
        registry,
        diagnostics,
        allowSyntheticBoundsFallback: allowSynth,
      }),
    );

    // Overhead ceiling pendant
    props.push(
      placeGrounded({
        id: "light_clubhouse_ceiling",
        needId: "light_overhead",
        assetId: "ceiling_lamp",
        filePath: "public/v2/props/ceiling_lamp.glb",
        kind: "lighting",
        physicsRole: "ignore",
        zoneId: clubZone.id,
        x: 0.0,
        surfaceY: ceilingY,
        z: -0.25,
        rotationY: 0,
        anchor: "ceiling_mount",
        relationshipTag: "overhead_fixture",
        castShadow: false,
        registry,
      }),
    );
  } else {
    // courtyard_outdoor
    const floorY = 0.0;
    const courtyardZone: ConnectedSpaceZone = {
      id: "courtyard_main",
      label: "School Courtyard",
      kind: "outdoor",
      boundsMin: [-9.5, floorY, -9.5],
      boundsMax: [9.5, floorY, 9.5],
      floorY,
      doorwayOpenings: [],
    };
    zones.push(courtyardZone);

    const extEntry = findManifestEntry(manifest, [/school_exterior|courtyard|exterior|building/i], ["environment", "building"]);
    architecture.push(
      placeGrounded({
        id: "arch_courtyard_school_exterior",
        needId: extEntry?.needId ?? "env_courtyard",
        assetId: extEntry?.selectedAssetId ?? "school_exterior_v2",
        filePath: extEntry?.filePath ?? "public/v2/town/school_exterior_v2.glb",
        kind: "architecture",
        physicsRole: "floor",
        zoneId: courtyardZone.id,
        x: 0,
        surfaceY: floorY,
        z: -22.5,
        rotationY: 0,
        scale: [0.78, 0.78, 0.78],
        anchor: "ground",
        relationshipTag: "enclosed_shell",
        castShadow: true,
        receiveShadow: true,
        registry,
      }),
    );

    const benchEntry = findManifestEntry(manifest, [/bench/i], ["furniture", "prop"]);
    const benchL = placeGrounded({
      id: "furn_courtyard_bench_l",
      needId: benchEntry?.needId ?? "furn_bench",
      assetId: benchEntry?.selectedAssetId ?? "prop_bench",
      filePath: benchEntry?.filePath ?? "public/v2/props/prop_bench.glb",
      kind: "furniture",
      physicsRole: "furniture",
      zoneId: courtyardZone.id,
      x: -2.55,
      surfaceY: floorY,
      z: -1.75,
      rotationY: Math.PI * 0.25,
      anchor: "ground",
      relationshipTag: "courtyard_seating",
      registry,
    });
    const benchR = placeGrounded({
      id: "furn_courtyard_bench_r",
      needId: benchEntry?.needId ?? "furn_bench",
      assetId: benchEntry?.selectedAssetId ?? "prop_bench",
      filePath: benchEntry?.filePath ?? "public/v2/props/prop_bench.glb",
      kind: "furniture",
      physicsRole: "furniture",
      zoneId: courtyardZone.id,
      x: 2.55,
      surfaceY: floorY,
      z: -1.75,
      rotationY: -Math.PI * 0.25,
      anchor: "ground",
      relationshipTag: "courtyard_seating",
      registry,
    });
    furniture.push(benchL, benchR);

    const treeEntry = findManifestEntry(manifest, [/tree/i], ["vegetation", "prop"]);
    const bushEntry = findManifestEntry(manifest, [/bush|shrub|foliage/i], ["vegetation", "prop"]);
    const lampEntry = findManifestEntry(manifest, [/streetlamp|lamp|light/i], ["lighting", "prop"]);
    const noteEntry = findManifestEntry(manifest, [/notebook|journal|box/i], ["prop"]);

    // Perimeter trees & shrubs clear of central staging & camera sightlines
    props.push(
      placeGrounded({
        id: "veg_courtyard_tree_l",
        needId: treeEntry?.needId ?? "veg_tree",
        assetId: treeEntry?.selectedAssetId ?? "prop_tree_a",
        filePath: treeEntry?.filePath ?? "public/v2/props/prop_tree_a.glb",
        kind: "vegetation",
        physicsRole: "prop",
        zoneId: courtyardZone.id,
        x: -6.15,
        surfaceY: floorY,
        z: -5.85,
        rotationY: 0.4,
        scale: [0.62, 0.62, 0.62],
        anchor: "ground",
        relationshipTag: "perimeter_foliage",
        registry,
      }),
      placeGrounded({
        id: "veg_courtyard_tree_r",
        needId: treeEntry?.needId ?? "veg_tree",
        assetId: treeEntry?.selectedAssetId ?? "prop_tree_a",
        filePath: treeEntry?.filePath ?? "public/v2/props/prop_tree_a.glb",
        kind: "vegetation",
        physicsRole: "prop",
        zoneId: courtyardZone.id,
        x: 6.15,
        surfaceY: floorY,
        z: -5.85,
        rotationY: -0.9,
        scale: [0.6, 0.6, 0.6],
        anchor: "ground",
        relationshipTag: "perimeter_foliage",
        registry,
      }),
      placeGrounded({
        id: "veg_courtyard_bush_l",
        needId: bushEntry?.needId ?? "veg_bush",
        assetId: bushEntry?.selectedAssetId ?? "bush_real",
        filePath: bushEntry?.filePath ?? "public/v2/town/bush_real.glb",
        kind: "vegetation",
        physicsRole: "ignore",
        zoneId: courtyardZone.id,
        x: -4.85,
        surfaceY: floorY,
        z: -0.25,
        rotationY: 0.7,
        scale: [1.0, 1.0, 1.0],
        anchor: "ground",
        relationshipTag: "perimeter_foliage",
        registry,
      }),
      placeGrounded({
        id: "veg_courtyard_bush_r",
        needId: bushEntry?.needId ?? "veg_bush",
        assetId: bushEntry?.selectedAssetId ?? "bush_real",
        filePath: bushEntry?.filePath ?? "public/v2/town/bush_real.glb",
        kind: "vegetation",
        physicsRole: "ignore",
        zoneId: courtyardZone.id,
        x: 4.85,
        surfaceY: floorY,
        z: -0.25,
        rotationY: -0.5,
        scale: [1.0, 1.0, 1.0],
        anchor: "ground",
        relationshipTag: "perimeter_foliage",
        registry,
      }),
      placeGrounded({
        id: "light_courtyard_streetlamp_l",
        needId: lampEntry?.needId ?? "light_streetlamp",
        assetId: lampEntry?.selectedAssetId ?? "prop_streetlamp",
        filePath: lampEntry?.filePath ?? "public/v2/props/prop_streetlamp.glb",
        kind: "lighting",
        physicsRole: "prop",
        zoneId: courtyardZone.id,
        x: -3.75,
        surfaceY: floorY,
        z: 1.75,
        rotationY: 0.4,
        scale: [0.9, 0.9, 0.9],
        anchor: "ground",
        relationshipTag: "outdoor_practical_light",
        registry,
      }),
    );

    if (noteEntry?.selectedAssetId && noteEntry.filePath) {
      const noteBounds = resolveLocalBounds(noteEntry.selectedAssetId, noteEntry.filePath, registry);
      const [nx, nz] = resolveFreeXZSlot(
        -1.2,
        -0.35,
        -0.25,
        [1, 1, 1],
        noteBounds,
        floorY,
        "ground",
        courtyardZone,
        [...furniture, ...props],
        rng,
      );
      props.push(
        placeGrounded({
          id: "prop_courtyard_notebook",
          needId: noteEntry.needId,
          assetId: noteEntry.selectedAssetId,
          filePath: noteEntry.filePath,
          kind: "prop",
          physicsRole: "ignore",
          zoneId: courtyardZone.id,
          x: nx,
          surfaceY: floorY,
          z: nz,
          rotationY: -0.25,
          anchor: "ground",
          relationshipTag: "bench_adjacent",
          registry,
          diagnostics,
          allowSyntheticBoundsFallback: allowSynth,
        }),
      );
    }
  }

  // Generic pass for any remaining manifest props/furniture not consumed by explicit archetype slots
  const placedNeedIds = new Set([...architecture, ...furniture, ...props].map((a) => a.needId));
  const primaryZone = zones[0];
  if (primaryZone) {
    let extraIdx = 0;
    for (const entry of manifest.entries) {
      if (
        !entry.selectedAssetId ||
        !entry.filePath ||
        entry.validationStatus === "rejected" ||
        placedNeedIds.has(entry.needId)
      ) {
        continue;
      }
      if (entry.category !== "furniture" && entry.category !== "prop" && entry.category !== "vegetation") {
        continue;
      }
      const bInfo = resolveLocalBounds(entry.selectedAssetId, entry.filePath, registry);
      const rotY = Number(((rng() - 0.5) * 0.4).toFixed(4));
      const [px, pz] = resolveFreeXZSlot(
        -2.2 + (extraIdx % 3) * 1.6,
        -1.8 + Math.floor(extraIdx / 3) * 1.4,
        rotY,
        [1, 1, 1],
        bInfo,
        primaryZone.floorY,
        "ground",
        primaryZone,
        [...furniture, ...props],
        rng,
      );
      const placed = placeGrounded({
        id: `extra_${entry.category}_${++extraIdx}`,
        needId: entry.needId,
        assetId: entry.selectedAssetId,
        filePath: entry.filePath,
        kind: entry.category === "furniture" ? "furniture" : entry.category === "vegetation" ? "vegetation" : "prop",
        physicsRole: entry.category === "furniture" ? "furniture" : "prop",
        zoneId: primaryZone.id,
        x: px,
        surfaceY: primaryZone.floorY,
        z: pz,
        rotationY: rotY,
        anchor: "ground",
        relationshipTag: "manifest_supplement",
        registry,
        diagnostics,
        allowSyntheticBoundsFallback: allowSynth,
      });
      if (entry.category === "furniture") furniture.push(placed);
      else props.push(placed);
    }
  }

  return {
    environmentKind,
    zones: zones.sort((a, b) => stable(a.id, b.id)),
    architecture: architecture.sort((a, b) => stable(a.id, b.id)),
    furniture: furniture.sort((a, b) => stable(a.id, b.id)),
    props: props.sort((a, b) => stable(a.id, b.id)),
    diagnostics,
  };
}
