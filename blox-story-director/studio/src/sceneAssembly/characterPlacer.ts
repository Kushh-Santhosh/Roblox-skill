import type { AssetDiagnostic, AssetRecord, Vec3 } from "../assets/types";
import type { SceneAssetManifest } from "../assets/manifest/assetManifest";
import type { SceneVisualBrief } from "../sceneDirector/types";
import type { ScenePlan } from "../story/types";
import { aabbOverlapVolume, buildCharacterBounds } from "./spatialValidation";
import {
  DEFAULT_MIN_CHARACTER_SEPARATION_M,
  type AssemblyEnvironmentKind,
  type ConnectedSpaceZone,
  type DoorwayOpeningSpec,
  type PlacedAssetSpec,
  type PlacedCharacterSpec,
  type SceneAssemblyConfig,
} from "./types";

const DEFAULT_CHARACTER_HEIGHT = 1.75;
const DEFAULT_CHARACTER_RADIUS = 0.34;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function resolveCharacterAssetAndDimensions(
  charId: string,
  manifest: SceneAssetManifest,
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] },
  config?: SceneAssemblyConfig,
): { assetId: string; filePath: string; height: number; radius: number } {
  const norm = charId.toLowerCase();
  const entry = manifest.entries.find(
    (e) =>
      e.selectedAssetId &&
      e.filePath &&
      e.category === "character" &&
      (e.needId.toLowerCase().includes(norm) ||
        e.selectedAssetId.toLowerCase().includes(norm) ||
        e.needName.toLowerCase().includes(norm)),
  );

  let assetId: string | undefined = entry?.selectedAssetId ?? undefined;
  let filePath: string | undefined = entry?.filePath ?? undefined;
  let regRec: AssetRecord | undefined = assetId ? registry?.get(assetId) : undefined;

  if ((!assetId || !filePath) && registry) {
    const candidates = registry
      .list()
      .filter((r) => r.category === "character" && r.validationStatus !== "rejected" && r.id.toLowerCase().includes(norm))
      .sort((a, b) => a.id.localeCompare(b.id));
    if (candidates[0]) {
      regRec = candidates[0];
      assetId = candidates[0].id;
      filePath = candidates[0].filePath;
    }
  }

  if (!assetId || !filePath) {
    const slug = norm === "ben" ? "ben_v3" : norm === "noah" ? "noah_v3" : norm;
    assetId = `v2_char_${slug}`;
    filePath = `public/v2/chars/${slug}_blender.glb`;
    regRec = regRec ?? registry?.get(assetId);
  }

  // Determine natural height & collision radius from explicit config -> registry metadata -> character archetype
  const cfgDim = config?.characterDimensions?.[charId];
  let height = cfgDim?.height ?? DEFAULT_CHARACTER_HEIGHT;
  let radius = cfgDim?.radius ?? DEFAULT_CHARACTER_RADIUS;

  if (cfgDim?.height === undefined) {
    const metaHeight =
      regRec?.metadata && typeof regRec.metadata.targetHeightMeters === "number"
        ? Number(regRec.metadata.targetHeightMeters)
        : undefined;
    if (metaHeight && Number.isFinite(metaHeight) && metaHeight >= 0.8 && metaHeight <= 4.5) {
      height = Number(metaHeight.toFixed(3));
    } else if (/young|child|kid|little/.test(norm) || /young|child|kid|little/.test(assetId.toLowerCase())) {
      height = 1.32;
    } else if (/monster|creature|giant/.test(norm) || /monster|creature|giant/.test(assetId.toLowerCase())) {
      height = 2.35;
    } else if (/teacher|guard|officer|grandpa|grandma|elder|mom|dad|parent|adult|driver/.test(norm) || /teacher|guard|officer|grandpa|grandma|elder|mom|dad|parent|adult|driver/.test(assetId.toLowerCase())) {
      height = 1.9;
    }
  }

  if (cfgDim?.radius === undefined) {
    const metaRad =
      regRec?.metadata && typeof regRec.metadata.targetRadiusMeters === "number"
        ? Number(regRec.metadata.targetRadiusMeters)
        : undefined;
    if (metaRad && Number.isFinite(metaRad) && metaRad >= 0.18 && metaRad <= 1.2) {
      radius = Number(metaRad.toFixed(3));
    } else {
      radius = Number(Math.max(0.24, Math.min(0.65, height * (DEFAULT_CHARACTER_RADIUS / DEFAULT_CHARACTER_HEIGHT))).toFixed(3));
    }
  }

  return { assetId, filePath, height, radius };
}

function isInsideDoorwayBuffer(pos: Vec3, door: DoorwayOpeningSpec): boolean {
  const dx = Math.abs(pos[0] - door.center[0]);
  const dz = Math.abs(pos[2] - door.center[2]);
  return dx < 0.65 && dz < 0.65;
}

function overlapsObstaclesOrPeers(
  candidate: PlacedCharacterSpec,
  zone: ConnectedSpaceZone,
  obstacles: readonly PlacedAssetSpec[],
  placedPeers: readonly PlacedCharacterSpec[],
  minSep: number,
): boolean {
  const pad = candidate.radius + 0.14;
  if (
    candidate.position[0] < zone.boundsMin[0] + pad ||
    candidate.position[0] > zone.boundsMax[0] - pad ||
    candidate.position[2] < zone.boundsMin[2] + pad ||
    candidate.position[2] > zone.boundsMax[2] - pad
  ) {
    return true;
  }

  const cBounds = buildCharacterBounds(candidate);
  for (const obs of obstacles) {
    if (obs.zoneId !== zone.id || obs.anchor === "ceiling_mount" || obs.anchor === "surface" || obs.kind === "architecture") continue;
    if (obs.physicsRole === "ignore" && obs.anchor !== "under_surface" && obs.worldBounds.size[1] < 0.12) continue;
    if (aabbOverlapVolume(cBounds, obs.worldBounds, -0.08).overlaps) {
      return true;
    }
  }

  for (const door of zone.doorwayOpenings) {
    if (isInsideDoorwayBuffer(candidate.position, door)) return true;
  }

  for (const peer of placedPeers) {
    if (peer.zoneId !== zone.id) continue;
    const dist = Math.hypot(candidate.position[0] - peer.position[0], candidate.position[2] - peer.position[2]);
    if (dist < Math.max(minSep, candidate.radius + peer.radius + 0.12)) {
      return true;
    }
  }

  return false;
}

function findNearestValidPosition(
  baseX: number,
  baseZ: number,
  template: Omit<PlacedCharacterSpec, "position" | "yaw">,
  zone: ConnectedSpaceZone,
  obstacles: readonly PlacedAssetSpec[],
  placedPeers: readonly PlacedCharacterSpec[],
  minSep: number,
): { found: true; position: Vec3 } | { found: false; position: Vec3; reason: string } {
  const minX = zone.boundsMin[0] + template.radius + 0.14;
  const maxX = zone.boundsMax[0] - template.radius - 0.14;
  const minZ = zone.boundsMin[2] + template.radius + 0.14;
  const maxZ = zone.boundsMax[2] - template.radius - 0.14;

  // Deterministic outward spiral up to the full zone diagonal
  const maxSpan = Math.hypot(zone.boundsMax[0] - zone.boundsMin[0], zone.boundsMax[2] - zone.boundsMin[2]);
  const maxRings = Math.max(14, Math.ceil(maxSpan / 0.34));

  for (let ring = 0; ring <= maxRings; ring++) {
    const r = ring * 0.34;
    const steps = ring === 0 ? 1 : 16;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      const x = clamp(baseX + Math.cos(ang) * r, minX, maxX);
      const z = clamp(baseZ + Math.sin(ang) * r, minZ, maxZ);
      const probe: PlacedCharacterSpec = {
        ...template,
        position: [Number(x.toFixed(4)), Number(zone.floorY.toFixed(4)), Number(z.toFixed(4))],
        yaw: 0,
      };
      if (!overlapsObstaclesOrPeers(probe, zone, obstacles, placedPeers, minSep)) {
        return { found: true, position: probe.position };
      }
    }
  }

  return {
    found: false,
    position: [Number(clamp(baseX, minX, maxX).toFixed(4)), Number(zone.floorY.toFixed(4)), Number(clamp(baseZ, minZ, maxZ).toFixed(4))],
    reason: `Zone "${zone.id}" lacks a conflict-free placement slot for "${template.id}" (radius=${template.radius}m, minSep=${minSep}m).`,
  };
}

function deriveRole(index: number, charId: string, scenePlan: ScenePlan): PlacedCharacterSpec["role"] {
  const firstSpeaker = scenePlan.dialogue[0]?.speakerId;
  if (index === 0 || charId === firstSpeaker) return "protagonist";
  if (index === 1) return "partner";
  return "supporting";
}

export type CharacterPlacementResult = {
  characters: PlacedCharacterSpec[];
  diagnostics: AssetDiagnostic[];
};

export function placeSceneCharacters(params: {
  scenePlan: ScenePlan;
  environmentKind: AssemblyEnvironmentKind;
  zones: readonly ConnectedSpaceZone[];
  furniture: readonly PlacedAssetSpec[];
  props: readonly PlacedAssetSpec[];
  brief: SceneVisualBrief;
  manifest: SceneAssetManifest;
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] };
  config?: SceneAssemblyConfig;
}): CharacterPlacementResult {
  const { scenePlan, environmentKind, zones, furniture, props, manifest, registry, config } = params;
  const minSep = Math.max(0.5, config?.minCharacterSeparationM ?? DEFAULT_MIN_CHARACTER_SEPARATION_M);
  const primaryZone = zones[0];
  if (!primaryZone) return { characters: [], diagnostics: [] };

  const obstacles = [...furniture, ...props];
  const diagnostics: AssetDiagnostic[] = [];
  const heroProp =
    props.find((p) => /notebook|journal/i.test(p.id) || /notebook|journal/i.test(p.assetId)) ??
    furniture.find((f) => /desk_hero|bench_anchor/i.test(f.relationshipTag ?? ""));

  const charIds = scenePlan.characterIds.length > 0 ? [...scenePlan.characterIds] : ["milo"];

  const slotTableForKind = (): Array<{ x: number; z: number; zone: ConnectedSpaceZone; stance: PlacedCharacterSpec["stance"] }> => {
    if (environmentKind === "abandoned_classroom" || environmentKind === "classroom" || environmentKind === "hallway_connected") {
      const z1 = primaryZone;
      const z2 = zones[1] ?? primaryZone;
      if (charIds.length === 1) {
        return [{ x: -0.45, z: 0.35, zone: z1, stance: "standing" }];
      }
      return [
        { x: -0.45, z: 0.4, zone: z1, stance: "standing" },
        {
          x: environmentKind === "hallway_connected" ? Number(((z2.boundsMin[0] + z2.boundsMax[0]) * 0.5).toFixed(3)) : 1.35,
          z: environmentKind === "hallway_connected" ? 0.15 : 0.75,
          zone: environmentKind === "hallway_connected" ? z2 : z1,
          stance: environmentKind === "hallway_connected" ? "entering" : "conversing",
        },
        { x: -1.75, z: 1.35, zone: z1, stance: "standing" },
      ];
    }
    if (environmentKind === "clubhouse_interior") {
      if (charIds.length === 1) {
        return [{ x: -0.25, z: 0.45, zone: primaryZone, stance: "standing" }];
      }
      if (charIds.length === 2) {
        return [
          { x: -0.75, z: 0.45, zone: primaryZone, stance: "conversing" },
          { x: 0.75, z: 0.45, zone: primaryZone, stance: "conversing" },
        ];
      }
      return [
        { x: -1.15, z: -0.25, zone: primaryZone, stance: "conversing" },
        { x: 0.05, z: -0.95, zone: primaryZone, stance: "conversing" },
        { x: 1.05, z: 0.25, zone: primaryZone, stance: "conversing" },
      ];
    }
    if (charIds.length === 1) {
      return [{ x: -0.4, z: 0.8, zone: primaryZone, stance: "standing" }];
    }
    return [
      { x: -0.95, z: 0.85, zone: primaryZone, stance: "conversing" },
      { x: 0.95, z: 0.75, zone: primaryZone, stance: "conversing" },
      { x: 0.0, z: -0.55, zone: primaryZone, stance: "conversing" },
    ];
  };

  const slots = slotTableForKind();
  const placed: PlacedCharacterSpec[] = [];

  for (let i = 0; i < charIds.length; i++) {
    const id = charIds[i];
    const slot = slots[i] ?? {
      x: clamp((i - 1) * 1.15, primaryZone.boundsMin[0] + 0.7, primaryZone.boundsMax[0] - 0.7),
      z: 0.95,
      zone: primaryZone,
      stance: "standing" as const,
    };
    const resolved = resolveCharacterAssetAndDimensions(id, manifest, registry, config);
    const role = deriveRole(i, id, scenePlan);
    const template: Omit<PlacedCharacterSpec, "position" | "yaw"> = {
      id,
      role,
      assetId: resolved.assetId,
      filePath: resolved.filePath,
      zoneId: slot.zone.id,
      height: resolved.height,
      radius: resolved.radius,
      stance: slot.stance,
    };
    const search = findNearestValidPosition(slot.x, slot.z, template, slot.zone, obstacles, placed, minSep);
    if (!search.found) {
      diagnostics.push({
        severity: "error",
        code: "spatial.crowded_character_placement",
        message: search.reason,
        assetId: id,
      });
    }
    placed.push({ ...template, position: search.position, yaw: 0 });
  }

  for (let i = 0; i < placed.length; i++) {
    const c = placed[i];
    const pointAction = scenePlan.actions.find((a) => a.actorId === c.id && (a.kind === "point" || a.kind === "inspect" || a.kind === "look_at"));
    let targetPoint: Vec3 | undefined;
    let facingTargetId: string | undefined;

    if (pointAction?.worldTarget) {
      targetPoint = [...pointAction.worldTarget];
    } else if (pointAction && heroProp) {
      targetPoint = [...heroProp.position];
      facingTargetId = heroProp.id;
    } else if (pointAction?.targetId) {
      const peerTarget = placed.find((p) => p.id === pointAction.targetId);
      if (peerTarget) {
        targetPoint = [...peerTarget.position];
        facingTargetId = peerTarget.id;
      }
    } else if (placed.length === 1 && heroProp) {
      targetPoint = [heroProp.position[0] * 0.65, c.position[1], Math.max(c.position[2] + 1.4, heroProp.position[2])];
      facingTargetId = heroProp.id;
    } else if (placed.length > 1) {
      const partner = placed[(i + 1) % placed.length];
      facingTargetId = partner.id;
      targetPoint = [partner.position[0], partner.position[1], partner.position[2] + 0.45];
    }

    if (targetPoint) {
      const dx = targetPoint[0] - c.position[0];
      const dz = targetPoint[2] - c.position[2];
      c.yaw = Number(Math.atan2(dx, dz).toFixed(4));
      c.lookAtWorld = targetPoint;
      c.facingTargetId = facingTargetId;
    }
  }

  return { characters: placed, diagnostics };
}
