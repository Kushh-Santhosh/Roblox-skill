import type { StaticEnvColliderSpec } from "../envColliders";
import type { Vec3 } from "../assets/types";
import {
  evaluateSubjectsVisibility,
  resolveCameraCollisionAndOcclusion,
  type DynamicOccludingCharacter,
  type VisibilitySubjectInput,
} from "../animation/camera/cameraCollision";
import type { ScenePlan } from "../story/types";
import {
  DEFAULT_GROUND_TOLERANCE_M,
  DEFAULT_INTERSECTION_TOLERANCE_M,
  DEFAULT_MIN_CHARACTER_SEPARATION_M,
  DEFAULT_WALL_MOUNT_CONTACT_TOLERANCE_M,
  type CameraStagingCheck,
  type ConnectedSpaceZone,
  type DoorwayOpeningSpec,
  type PlacedAssetSpec,
  type PlacedCharacterSpec,
  type SceneAssemblyPlan,
  type SceneAssemblyValidation,
  type SpatialValidationIssue,
  type WorldBoxBounds,
} from "./types";

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** Browser-and-Node-safe deterministic UTF-8 SHA-256 hex digest. */
export function sha256Hex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(utf8);
  buf[utf8.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, "0")).join("");
}

const stable = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function computeWorldBoundsFromLocal(
  local: WorldBoxBounds,
  position: Vec3,
  rotationY: number,
  scale: Vec3,
): WorldBoxBounds {
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];

  for (const lx of [local.min[0] * scale[0], local.max[0] * scale[0]]) {
    for (const ly of [local.min[1] * scale[1], local.max[1] * scale[1]]) {
      for (const lz of [local.min[2] * scale[2], local.max[2] * scale[2]]) {
        const wx = position[0] + lx * c + lz * s;
        const wy = position[1] + ly;
        const wz = position[2] - lx * s + lz * c;
        if (wx < min[0]) min[0] = wx;
        if (wy < min[1]) min[1] = wy;
        if (wz < min[2]) min[2] = wz;
        if (wx > max[0]) max[0] = wx;
        if (wy > max[1]) max[1] = wy;
        if (wz > max[2]) max[2] = wz;
      }
    }
  }
  return {
    min: min.map((v) => Number(v.toFixed(4))) as Vec3,
    max: max.map((v) => Number(v.toFixed(4))) as Vec3,
    size: [
      Number((max[0] - min[0]).toFixed(4)),
      Number((max[1] - min[1]).toFixed(4)),
      Number((max[2] - min[2]).toFixed(4)),
    ],
  };
}

export function aabbOverlapVolume(a: WorldBoxBounds, b: WorldBoxBounds, margin = 0): {
  overlaps: boolean;
  overlapX: number;
  overlapY: number;
  overlapZ: number;
  minPenetration: number;
} {
  const overlapX = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]) - margin;
  const overlapY = Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]) - margin;
  const overlapZ = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]) - margin;
  const overlaps = overlapX > 0 && overlapY > 0 && overlapZ > 0;
  return {
    overlaps,
    overlapX,
    overlapY,
    overlapZ,
    minPenetration: overlaps ? Math.min(overlapX, overlapY, overlapZ) : 0,
  };
}

export function buildCharacterBounds(c: PlacedCharacterSpec): WorldBoxBounds {
  return {
    min: [c.position[0] - c.radius, c.position[1], c.position[2] - c.radius],
    max: [c.position[0] + c.radius, c.position[1] + c.height, c.position[2] + c.radius],
    size: [c.radius * 2, c.height, c.radius * 2],
  };
}

function subtractDoorwaySpans(
  minSpan: number,
  maxSpan: number,
  cuts: Array<{ start: number; end: number; lintelMinY: number; height: number }>,
): Array<{ start: number; end: number }> {
  let intervals: Array<{ start: number; end: number }> = [{ start: minSpan, end: maxSpan }];
  for (const cut of cuts) {
    const next: Array<{ start: number; end: number }> = [];
    for (const seg of intervals) {
      if (cut.end <= seg.start || cut.start >= seg.end) {
        next.push(seg);
        continue;
      }
      if (cut.start > seg.start + 0.05) next.push({ start: seg.start, end: cut.start });
      if (cut.end < seg.end - 0.05) next.push({ start: cut.end, end: seg.end });
    }
    intervals = next;
  }
  return intervals;
}

function emitZonePerimeterWalls(
  zone: ConnectedSpaceZone,
  wallGroupMask: number,
  colliders: StaticEnvColliderSpec[],
): void {
  const floorWidth = Math.max(0.5, zone.boundsMax[0] - zone.boundsMin[0]);
  const floorDepth = Math.max(0.5, zone.boundsMax[2] - zone.boundsMin[2]);
  const floorCx = (zone.boundsMin[0] + zone.boundsMax[0]) * 0.5;
  const floorCz = (zone.boundsMin[2] + zone.boundsMax[2]) * 0.5;
  const wallH = Math.max(2.4, (zone.ceilingY ?? zone.floorY + 3.2) - zone.floorY);
  const wallY = zone.floorY + wallH * 0.5;
  const halfThick = 0.12;

  const walls: Array<{
    name: string;
    doorAxis: "x" | "z";
    fixedPlaneCoord: number;
    spanMin: number;
    spanMax: number;
    isXAlignedSpan: boolean;
  }> = [
    {
      name: `${zone.id}_RearWall`,
      doorAxis: "z",
      fixedPlaneCoord: zone.boundsMin[2] - halfThick,
      spanMin: zone.boundsMin[0] - halfThick * 2,
      spanMax: zone.boundsMax[0] + halfThick * 2,
      isXAlignedSpan: true,
    },
    {
      name: `${zone.id}_FrontWall`,
      doorAxis: "z",
      fixedPlaneCoord: zone.boundsMax[2] + halfThick,
      spanMin: zone.boundsMin[0] - halfThick * 2,
      spanMax: zone.boundsMax[0] + halfThick * 2,
      isXAlignedSpan: true,
    },
    {
      name: `${zone.id}_LeftWall`,
      doorAxis: "x",
      fixedPlaneCoord: zone.boundsMin[0] - halfThick,
      spanMin: zone.boundsMin[2],
      spanMax: zone.boundsMax[2],
      isXAlignedSpan: false,
    },
    {
      name: `${zone.id}_RightWall`,
      doorAxis: "x",
      fixedPlaneCoord: zone.boundsMax[0] + halfThick,
      spanMin: zone.boundsMin[2],
      spanMax: zone.boundsMax[2],
      isXAlignedSpan: false,
    },
  ];

  for (const wSpec of walls) {
    const matchingDoors = zone.doorwayOpenings.filter((d) => {
      if (d.axis !== wSpec.doorAxis) return false;
      const dCoord = d.axis === "x" ? d.center[0] : d.center[2];
      return Math.abs(dCoord - wSpec.fixedPlaneCoord) <= 0.45;
    });

    const cuts = matchingDoors.map((d) => {
      const alongCenter = wSpec.isXAlignedSpan ? d.center[0] : d.center[2];
      const halfW = d.width * 0.5;
      return {
        start: alongCenter - halfW,
        end: alongCenter + halfW,
        lintelMinY: zone.floorY + d.height,
        height: d.height,
      };
    });

    const spans = subtractDoorwaySpans(wSpec.spanMin, wSpec.spanMax, cuts);
    spans.forEach((seg, idx) => {
      const len = seg.end - seg.start;
      if (len < 0.04) return;
      const mid = (seg.start + seg.end) * 0.5;
      const suffix = spans.length > 1 ? `_seg${idx}` : "";
      const pos: Vec3 = wSpec.isXAlignedSpan
        ? [mid, wallY, wSpec.fixedPlaneCoord]
        : [wSpec.fixedPlaneCoord, wallY, mid];
      const he: Vec3 = wSpec.isXAlignedSpan
        ? [len * 0.5, wallH * 0.5, halfThick]
        : [halfThick, wallH * 0.5, len * 0.5];
      colliders.push({
        id: `${wSpec.name}${suffix}_col`,
        role: "wall",
        shape: "cuboid",
        sourceName: `${wSpec.name}${suffix}`,
        sourceUuid: `${wSpec.name}${suffix}_uuid`,
        position: [Number(pos[0].toFixed(4)), Number(pos[1].toFixed(4)), Number(pos[2].toFixed(4))],
        rotation: [0, 0, 0, 1],
        halfExtents: [Number(he[0].toFixed(4)), Number(he[1].toFixed(4)), Number(he[2].toFixed(4))],
        friction: 0.45,
        restitution: 0.05,
        collisionGroups: wallGroupMask,
      });
    });

    // Overhead doorway lintels so wall barrier remains above door frame height without blocking characters
    for (let i = 0; i < cuts.length; i++) {
      const cut = cuts[i];
      const topY = zone.floorY + wallH;
      const lintelH = topY - cut.lintelMinY;
      if (lintelH < 0.08) continue;
      const mid = (cut.start + cut.end) * 0.5;
      const spanLen = cut.end - cut.start;
      const pos: Vec3 = wSpec.isXAlignedSpan
        ? [mid, cut.lintelMinY + lintelH * 0.5, wSpec.fixedPlaneCoord]
        : [wSpec.fixedPlaneCoord, cut.lintelMinY + lintelH * 0.5, mid];
      const he: Vec3 = wSpec.isXAlignedSpan
        ? [spanLen * 0.5, lintelH * 0.5, halfThick]
        : [halfThick, lintelH * 0.5, spanLen * 0.5];
      colliders.push({
        id: `${wSpec.name}_lintel${i}_col`,
        role: "wall",
        shape: "cuboid",
        sourceName: `${wSpec.name}_lintel${i}`,
        sourceUuid: `${wSpec.name}_lintel${i}_uuid`,
        position: [Number(pos[0].toFixed(4)), Number(pos[1].toFixed(4)), Number(pos[2].toFixed(4))],
        rotation: [0, 0, 0, 1],
        halfExtents: [Number(he[0].toFixed(4)), Number(he[1].toFixed(4)), Number(he[2].toFixed(4))],
        friction: 0.45,
        restitution: 0.05,
        collisionGroups: wallGroupMask,
      });
    }
  }

  // Indoor ceiling collider stops upward camera crane moves cleanly beneath ceiling slab
  if (zone.ceilingY !== undefined) {
    colliders.push({
      id: `${zone.id}_Ceiling_col`,
      role: "wall",
      shape: "cuboid",
      sourceName: `${zone.id}_Ceiling`,
      sourceUuid: `${zone.id}_Ceiling_uuid`,
      position: [Number(floorCx.toFixed(4)), Number((zone.ceilingY + 0.06).toFixed(4)), Number(floorCz.toFixed(4))],
      rotation: [0, 0, 0, 1],
      halfExtents: [Number((floorWidth * 0.5 + 0.24).toFixed(4)), 0.06, Number((floorDepth * 0.5 + 0.24).toFixed(4))],
      friction: 0.45,
      restitution: 0.05,
      collisionGroups: wallGroupMask,
    });
  }
}

/**
 * Generates deterministic static collider specs for Phase 6A & 5E from placed architectural walls
 * (segmented cleanly around `DoorwayOpeningSpec`), walkable decks, and local-space rotated OBBs
 * for furniture, vehicles, and collidable props.
 */
export function buildPlannedEnvColliders(
  zones: readonly ConnectedSpaceZone[],
  assets: readonly PlacedAssetSpec[],
): StaticEnvColliderSpec[] {
  const colliders: StaticEnvColliderSpec[] = [];
  const defaultCollisionGroup = (isSupport: boolean) => ((isSupport ? 0x0001 : 0x0002) << 16) | 0xffff;

  const zoneHasShellWalls = new Set<string>();

  // 1. Zone floor slabs & enclosed indoor perimeter walls (split cleanly around DoorwayOpeningSpec)
  for (const z of zones) {
    const floorWidth = Math.max(0.5, z.boundsMax[0] - z.boundsMin[0]);
    const floorDepth = Math.max(0.5, z.boundsMax[2] - z.boundsMin[2]);
    const floorCx = (z.boundsMin[0] + z.boundsMax[0]) * 0.5;
    const floorCz = (z.boundsMin[2] + z.boundsMax[2]) * 0.5;
    colliders.push({
      id: `${z.id}_floor_col`,
      role: "floor",
      shape: "cuboid",
      sourceName: `${z.id}_Floor`,
      sourceUuid: `${z.id}_floor_uuid`,
      position: [floorCx, z.floorY - 0.05, floorCz],
      rotation: [0, 0, 0, 1],
      halfExtents: [floorWidth * 0.5, 0.05, floorDepth * 0.5],
      friction: 0.72,
      restitution: 0.05,
      collisionGroups: defaultCollisionGroup(true),
    });

    if (z.kind === "indoor") {
      zoneHasShellWalls.add(z.id);
      emitZonePerimeterWalls(z, defaultCollisionGroup(false), colliders);
    }
  }

  // 2. Placed architectural walls (non-shell), furniture, vehicles, stairs & collidable props
  for (const item of assets) {
    // Hollow shell bounds define the room perimeter already handled per zone above; never emit a solid outer box
    if (item.kind === "architecture" && item.relationshipTag === "enclosed_shell") {
      if (!zoneHasShellWalls.has(item.zoneId)) {
        const z = zones.find((zz) => zz.id === item.zoneId);
        if (z && z.kind === "indoor") {
          zoneHasShellWalls.add(z.id);
          emitZonePerimeterWalls(z, defaultCollisionGroup(false), colliders);
        }
      }
      continue;
    }

    if (item.physicsRole === "ignore" || item.physicsRole === "floor") continue;

    // Derive OBB half-extents directly from UNROTATED local bounds * scale before applying rotationY once
    const sx = Math.abs(item.scale[0]);
    const sy = Math.abs(item.scale[1]);
    const sz = Math.abs(item.scale[2]);
    const heX = Math.max(0.03, item.localBounds.size[0] * sx * 0.5);
    const heY = Math.max(0.03, item.localBounds.size[1] * sy * 0.5);
    const heZ = Math.max(0.03, item.localBounds.size[2] * sz * 0.5);

    const lcX = ((item.localBounds.min[0] + item.localBounds.max[0]) * 0.5) * sx;
    const lcY = ((item.localBounds.min[1] + item.localBounds.max[1]) * 0.5) * sy;
    const lcZ = ((item.localBounds.min[2] + item.localBounds.max[2]) * 0.5) * sz;

    const c = Math.cos(item.rotationY);
    const s = Math.sin(item.rotationY);
    const cx = item.position[0] + lcX * c + lcZ * s;
    const cy = item.position[1] + lcY;
    const cz = item.position[2] - lcX * s + lcZ * c;

    const cY = Math.cos(item.rotationY * 0.5);
    const sY = Math.sin(item.rotationY * 0.5);
    const isSupport = item.physicsRole === "stairs";

    colliders.push({
      id: `${item.id}_col`,
      role: item.physicsRole,
      shape: "cuboid",
      sourceName: item.id,
      sourceUuid: `${item.id}_uuid`,
      position: [Number(cx.toFixed(4)), Number(cy.toFixed(4)), Number(cz.toFixed(4))],
      rotation: [0, Number(sY.toFixed(6)), 0, Number(cY.toFixed(6))],
      halfExtents: [Number(heX.toFixed(4)), Number(heY.toFixed(4)), Number(heZ.toFixed(4))],
      friction: isSupport ? 0.72 : 0.45,
      restitution: 0.05,
      collisionGroups: defaultCollisionGroup(isSupport),
    });
  }

  return colliders;
}

/**
 * Evaluates planned shot cameras against indoor zone wall/ceiling bounds and Phase 5E
 * `resolveCameraCollisionAndOcclusion()` visibility across static colliders & character capsules.
 */
export function evaluatePlannedCameraSightlines(
  scenePlan: ScenePlan,
  characters: readonly PlacedCharacterSpec[],
  props: readonly PlacedAssetSpec[],
  colliders: readonly StaticEnvColliderSpec[],
  zones: readonly ConnectedSpaceZone[],
): CameraStagingCheck[] {
  const checks: CameraStagingCheck[] = [];
  const charById = new Map(characters.map((c) => [c.id, c]));
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const primaryZone = zones[0];
  const dynamicChars: DynamicOccludingCharacter[] = characters.map((c) => ({
    id: c.id,
    position: c.position,
    radius: c.radius,
    height: c.height,
  }));

  const shots: Array<{ id: string; shotType: CameraStagingCheck["shotType"]; subjectIds: string[] }> = [];
  if (scenePlan.beats.length) {
    for (const beat of scenePlan.beats) {
      const subIds = [beat.primaryCharacterId, beat.secondaryCharacterId].filter((v): v is string => Boolean(v));
      shots.push({
        id: beat.id,
        shotType: beat.preferredShot ?? (subIds.length > 1 ? "two_shot" : "wide"),
        subjectIds: subIds.length ? subIds : characters.slice(0, 2).map((c) => c.id),
      });
    }
  } else {
    shots.push({
      id: `${scenePlan.id}_establish`,
      shotType: characters.length > 1 ? "two_shot" : "wide",
      subjectIds: characters.map((c) => c.id),
    });
  }

  const heroProp = props.find((p) => /notebook|journal|book/i.test(p.assetId) || /notebook|journal/i.test(p.needId));

  for (const shot of shots) {
    const subs = shot.subjectIds.map((id) => charById.get(id)).filter((c): c is PlacedCharacterSpec => Boolean(c));
    const anchor = subs[0] ?? characters[0];
    if (!anchor) continue;
    const anchorZone = zoneById.get(anchor.zoneId) ?? primaryZone;

    let tx = subs.reduce((acc, s) => acc + s.position[0], 0) / Math.max(1, subs.length);
    let ty = anchor.position[1] + anchor.height * 0.65;
    let tz = subs.reduce((acc, s) => acc + s.position[2], 0) / Math.max(1, subs.length);

    if ((shot.shotType === "close_up" || shot.id.includes("discovery")) && heroProp) {
      tx = (tx + heroProp.position[0]) * 0.5;
      ty = (ty + heroProp.worldBounds.max[1]) * 0.5;
      tz = (tz + heroProp.position[2]) * 0.5;
    }

    const camDist = shot.shotType === "wide" ? 4.4 : shot.shotType === "two_shot" ? 2.85 : 2.15;
    const desiredCam: Vec3 = [tx + 0.15, anchor.position[1] + 1.38, tz + camDist];

    const subjectsForCheck: VisibilitySubjectInput[] = subs.map((s, idx) => ({
      id: s.id,
      point: [s.position[0], s.position[1] + s.height * 0.78, s.position[2]],
      priority: idx === 0 ? 1 : 0.7,
    }));

    const solved = resolveCameraCollisionAndOcclusion({
      desiredPosition: desiredCam,
      targetPosition: [tx, ty, tz],
      subjects: subjectsForCheck,
      colliders,
      characters: dynamicChars,
      settings: {
        filter: { includeRoles: ["wall", "furniture", "building" as any, "vehicle"] },
      },
    });

    const vis = evaluateSubjectsVisibility(
      solved.safePosition,
      subjectsForCheck,
      colliders,
      dynamicChars,
      { includeRoles: ["wall", "furniture", "building" as any, "vehicle"] },
    );

    const safePos = solved.safePosition;
    const visibleSubjects = vis.checks.filter((c) => c.visible).map((c) => c.subjectId);
    const occludedSubjects = vis.checks.filter((c) => !c.visible).map((c) => c.subjectId);

    // Check if an indoor solved camera still sits outside the zone bounds (must trigger sightline/containment failure cleanly)
    if (anchorZone?.kind === "indoor") {
      if (
        safePos[0] <= anchorZone.boundsMin[0] + 0.05 ||
        safePos[0] >= anchorZone.boundsMax[0] - 0.05 ||
        safePos[2] <= anchorZone.boundsMin[2] + 0.05 ||
        safePos[2] >= anchorZone.boundsMax[2] - 0.05 ||
        (anchorZone.ceilingY !== undefined && safePos[1] >= anchorZone.ceilingY - 0.05)
      ) {
        for (const s of subs) {
          if (!occludedSubjects.includes(s.id)) occludedSubjects.push(s.id);
        }
      }
    }

    checks.push({
      shotId: shot.id,
      shotType: shot.shotType,
      subjectIds: shot.subjectIds,
      estimatedCameraPos: [
        Number(safePos[0].toFixed(3)),
        Number(safePos[1].toFixed(3)),
        Number(safePos[2].toFixed(3)),
      ],
      targetPos: [Number(tx.toFixed(3)), Number(ty.toFixed(3)), Number(tz.toFixed(3))],
      visibleSubjects,
      occludedSubjects,
      adjustedForSightline: solved.collision.collided,
    });
  }

  return checks;
}

export function validateSceneAssembly(
  params: {
    zones: readonly ConnectedSpaceZone[];
    architecture: readonly PlacedAssetSpec[];
    furniture: readonly PlacedAssetSpec[];
    props: readonly PlacedAssetSpec[];
    characters: readonly PlacedCharacterSpec[];
    cameraChecks: readonly CameraStagingCheck[];
    tolerances?: {
      groundToleranceM?: number;
      intersectionToleranceM?: number;
      minCharacterSeparationM?: number;
      wallMountContactToleranceM?: number;
    };
  },
): SceneAssemblyValidation {
  const issues: SpatialValidationIssue[] = [];
  const groundTol = params.tolerances?.groundToleranceM ?? DEFAULT_GROUND_TOLERANCE_M;
  const interTol = params.tolerances?.intersectionToleranceM ?? DEFAULT_INTERSECTION_TOLERANCE_M;
  const minCharSep = params.tolerances?.minCharacterSeparationM ?? DEFAULT_MIN_CHARACTER_SEPARATION_M;
  const wallMountTol = params.tolerances?.wallMountContactToleranceM ?? DEFAULT_WALL_MOUNT_CONTACT_TOLERANCE_M;

  const zoneById = new Map(params.zones.map((z) => [z.id, z]));
  const allAssets = [...params.architecture, ...params.furniture, ...params.props];
  const assetById = new Map(allAssets.map((a) => [a.id, a]));

  let groundingPassed = true;
  let intersectionPassed = true;
  let containmentPassed = true;
  let clearancePassed = true;
  let cameraSightlinesPassed = true;

  // 1. Validate Asset Grounding, Support Surfaces, Wall/Ceiling Mounts & Containment
  for (const item of allAssets) {
    const z = zoneById.get(item.zoneId);
    if (!z) {
      containmentPassed = false;
      issues.push({
        severity: "error",
        code: "spatial.unknown_zone",
        message: `Asset "${item.id}" references missing zone "${item.zoneId}".`,
        objectIds: [item.id],
      });
      continue;
    }

    if (item.kind !== "architecture" && item.relationshipTag !== "enclosed_shell") {
      if (
        item.worldBounds.min[0] < z.boundsMin[0] - 0.15 ||
        item.worldBounds.max[0] > z.boundsMax[0] + 0.15 ||
        item.worldBounds.min[2] < z.boundsMin[2] - 0.15 ||
        item.worldBounds.max[2] > z.boundsMax[2] + 0.15
      ) {
        containmentPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.out_of_bounds",
          message: `Asset "${item.id}" extends outside zone "${z.id}" perimeter.`,
          objectIds: [item.id, z.id],
        });
      }
    }

    if (item.anchor === "ground" || item.anchor === "under_surface") {
      const diff = Math.abs(item.worldBounds.min[1] - z.floorY);
      if (diff > groundTol) {
        groundingPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.ungrounded_object",
          message: `Asset "${item.id}" minY (${item.worldBounds.min[1].toFixed(3)}m) differs from floorY (${z.floorY.toFixed(3)}m) by ${diff.toFixed(3)}m.`,
          objectIds: [item.id],
        });
      }
      if (item.anchor === "under_surface") {
        const parent = item.parentId ? assetById.get(item.parentId) : undefined;
        if (!parent || item.worldBounds.max[1] > parent.worldBounds.max[1] + groundTol) {
          groundingPassed = false;
          issues.push({
            severity: "error",
            code: "spatial.invalid_under_surface_prop",
            message: `Under-surface prop "${item.id}" must reference an existing parent and stay below parent top.`,
            objectIds: parent ? [item.id, parent.id] : [item.id],
          });
        } else {
          // Ensure under-surface prop sits beneath or beside parent horizontal reach (not stranded 2m away)
          const horizClear = 0.35;
          const nearHoriz =
            item.worldBounds.max[0] >= parent.worldBounds.min[0] - horizClear &&
            item.worldBounds.min[0] <= parent.worldBounds.max[0] + horizClear &&
            item.worldBounds.max[2] >= parent.worldBounds.min[2] - horizClear &&
            item.worldBounds.min[2] <= parent.worldBounds.max[2] + horizClear;
          if (!nearHoriz) {
            groundingPassed = false;
            issues.push({
              severity: "error",
              code: "spatial.under_surface_detached",
              message: `Under-surface prop "${item.id}" is outside horizontal proximity of parent "${parent.id}".`,
              objectIds: [item.id, parent.id],
            });
          }
        }
      }
    } else if (item.anchor === "surface") {
      const parent = item.parentId ? assetById.get(item.parentId) : undefined;
      if (!parent) {
        groundingPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.missing_support_surface",
          message: `Surface-placed prop "${item.id}" lacks valid parent support "${item.parentId ?? ""}".`,
          objectIds: [item.id],
        });
      } else {
        const diff = Math.abs(item.worldBounds.min[1] - parent.worldBounds.max[1]);
        if (diff > groundTol) {
          groundingPassed = false;
          issues.push({
            severity: "error",
            code: "spatial.floating_surface_prop",
            message: `Prop "${item.id}" bottom (${item.worldBounds.min[1].toFixed(3)}m) does not sit on "${parent.id}" top (${parent.worldBounds.max[1].toFixed(3)}m).`,
            objectIds: [item.id, parent.id],
          });
        }
        const edgeTol = 0.04;
        if (
          item.worldBounds.size[0] > parent.worldBounds.size[0] + edgeTol * 2 ||
          item.worldBounds.size[2] > parent.worldBounds.size[2] + edgeTol * 2
        ) {
          groundingPassed = false;
          issues.push({
            severity: "error",
            code: "spatial.oversized_surface_prop",
            message: `Prop "${item.id}" footprint (${item.worldBounds.size[0].toFixed(2)}x${item.worldBounds.size[2].toFixed(2)}m) exceeds parent "${parent.id}" support surface (${parent.worldBounds.size[0].toFixed(2)}x${parent.worldBounds.size[2].toFixed(2)}m).`,
            objectIds: [item.id, parent.id],
          });
        } else if (
          item.worldBounds.min[0] < parent.worldBounds.min[0] - edgeTol ||
          item.worldBounds.max[0] > parent.worldBounds.max[0] + edgeTol ||
          item.worldBounds.min[2] < parent.worldBounds.min[2] - edgeTol ||
          item.worldBounds.max[2] > parent.worldBounds.max[2] + edgeTol
        ) {
          groundingPassed = false;
          issues.push({
            severity: "error",
            code: "spatial.surface_overhang",
            message: `Prop "${item.id}" extends past the horizontal X/Z boundary of parent "${parent.id}".`,
            objectIds: [item.id, parent.id],
          });
        }
      }
    } else if (item.anchor === "wall_mount") {
      const ceilTop = z.ceilingY ?? z.floorY + 4.0;
      if (item.worldBounds.min[1] < z.floorY - groundTol || item.worldBounds.max[1] > ceilTop + groundTol) {
        groundingPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.invalid_wall_mount",
          message: `Wall-mounted asset "${item.id}" vertical bounds (${item.worldBounds.min[1].toFixed(2)}..${item.worldBounds.max[1].toFixed(2)}m) fall outside zone vertical envelope.`,
          objectIds: [item.id],
        });
      } else {
        const parentWall = item.parentId ? assetById.get(item.parentId) : undefined;
        const contactsParentWall =
          Boolean(parentWall) && aabbOverlapVolume(item.worldBounds, parentWall!.worldBounds, -wallMountTol).overlaps;
        const contactsZonePerimeter =
          z.kind === "indoor" &&
          (Math.abs(item.worldBounds.min[0] - z.boundsMin[0]) <= wallMountTol ||
            Math.abs(item.worldBounds.max[0] - z.boundsMax[0]) <= wallMountTol ||
            Math.abs(item.worldBounds.min[2] - z.boundsMin[2]) <= wallMountTol ||
            Math.abs(item.worldBounds.max[2] - z.boundsMax[2]) <= wallMountTol);
        if (!contactsParentWall && !contactsZonePerimeter) {
          groundingPassed = false;
          issues.push({
            severity: "error",
            code: "spatial.invalid_wall_mount",
            message: `Wall-mounted asset "${item.id}" is floating away from all zone walls and parent wall structures.`,
            objectIds: [item.id, z.id],
          });
        }
      }
    } else if (item.anchor === "ceiling_mount" && z.ceilingY !== undefined) {
      if (item.worldBounds.max[1] > z.ceilingY + 0.12 || item.worldBounds.min[1] < z.floorY + 2.0) {
        groundingPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.invalid_ceiling_mount",
          message: `Ceiling fixture "${item.id}" (${item.worldBounds.min[1].toFixed(2)}..${item.worldBounds.max[1].toFixed(2)}m) violates ceilingY=${z.ceilingY.toFixed(2)}m or head clearance.`,
          objectIds: [item.id],
        });
      }
    }
  }

  // 2. Pairwise Non-Intersection among Furniture & Floor/Surface Props
  const collidablePropsAndFurn = [...params.furniture, ...params.props];
  for (let i = 0; i < collidablePropsAndFurn.length; i++) {
    const a = collidablePropsAndFurn[i];
    for (let j = i + 1; j < collidablePropsAndFurn.length; j++) {
      const b = collidablePropsAndFurn[j];
      // Direct parent-child support contact (e.g., lamp on table, notebook on desk, journal tucked under bench)
      if (a.parentId === b.id || b.parentId === a.id) continue;
      if (a.anchor === "ceiling_mount" || b.anchor === "ceiling_mount") continue;
      const ov = aabbOverlapVolume(a.worldBounds, b.worldBounds, interTol);
      if (ov.overlaps) {
        intersectionPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.object_intersection",
          message: `Objects "${a.id}" and "${b.id}" intersect (${ov.minPenetration.toFixed(3)}m overlap).`,
          objectIds: [a.id, b.id],
        });
      }
    }
  }

  // 3. Doorway / Passage Clearance Checks
  const doorwayClearance = (door: DoorwayOpeningSpec): WorldBoxBounds => {
    const hw = door.axis === "x" ? 0.55 : door.width * 0.45;
    const hd = door.axis === "z" ? 0.55 : door.width * 0.45;
    return {
      min: [door.center[0] - hw, door.center[1] - door.height * 0.5, door.center[2] - hd],
      max: [door.center[0] + hw, door.center[1] + door.height * 0.5, door.center[2] + hd],
      size: [hw * 2, door.height, hd * 2],
    };
  };
  for (const z of params.zones) {
    for (const door of z.doorwayOpenings) {
      const doorBox = doorwayClearance(door);
      for (const obs of params.furniture) {
        if (aabbOverlapVolume(doorBox, obs.worldBounds, 0.01).overlaps) {
          clearancePassed = false;
          issues.push({
            severity: "error",
            code: "spatial.doorway_blocked",
            message: `Furniture "${obs.id}" blocks doorway opening "${door.id}".`,
            objectIds: [obs.id, door.id],
          });
        }
      }
    }
  }

  // 4. Character Placement, Foot Grounding, Separation & Furniture/Prop Collision Checks
  for (let i = 0; i < params.characters.length; i++) {
    const c = params.characters[i];
    const z = zoneById.get(c.zoneId);
    if (!z) {
      containmentPassed = false;
      issues.push({
        severity: "error",
        code: "spatial.character_unknown_zone",
        message: `Character "${c.id}" assigned to unknown zone "${c.zoneId}".`,
        objectIds: [c.id],
      });
      continue;
    }

    const footErr = Math.abs(c.position[1] - z.floorY);
    if (footErr > groundTol) {
      groundingPassed = false;
      issues.push({
        severity: "error",
        code: "spatial.character_ungrounded",
        message: `Character "${c.id}" feet Y=${c.position[1].toFixed(3)}m misaligned from zone floorY=${z.floorY.toFixed(3)}m.`,
        objectIds: [c.id],
      });
    }

    if (
      c.position[0] - c.radius < z.boundsMin[0] ||
      c.position[0] + c.radius > z.boundsMax[0] ||
      c.position[2] - c.radius < z.boundsMin[2] ||
      c.position[2] + c.radius > z.boundsMax[2]
    ) {
      containmentPassed = false;
      issues.push({
        severity: "error",
        code: "spatial.character_out_of_bounds",
        message: `Character "${c.id}" capsule intersects zone "${z.id}" perimeter boundary.`,
        objectIds: [c.id, z.id],
      });
    }

    const cBounds = buildCharacterBounds(c);
    // Include substantial props (even if physicsRole==="ignore" such as bushes/boulders >= 0.12m) while excluding ceiling mounts and thin paper sheets on floor
    const characterObstacles = [
      ...params.furniture,
      ...params.props.filter(
        (p) =>
          p.anchor !== "ceiling_mount" &&
          p.anchor !== "surface" &&
          (p.physicsRole !== "ignore" || p.worldBounds.size[1] >= 0.12),
      ),
    ];
    for (const obs of characterObstacles) {
      if (obs.zoneId !== c.zoneId) continue;
      if (c.stance === "seated_at_desk" && obs.id === c.anchorObjectId) continue;
      const ov = aabbOverlapVolume(cBounds, obs.worldBounds, 0.02);
      if (ov.overlaps) {
        intersectionPassed = false;
        issues.push({
          severity: "error",
          code: "spatial.character_furniture_collision",
          message: `Character "${c.id}" intersects "${obs.id}" (${ov.minPenetration.toFixed(3)}m).`,
          objectIds: [c.id, obs.id],
        });
      }
    }

    for (let j = i + 1; j < params.characters.length; j++) {
      const other = params.characters[j];
      if (other.zoneId !== c.zoneId) continue;
      const dist = Math.hypot(c.position[0] - other.position[0], c.position[2] - other.position[2]);
      const requiredDist = Math.max(minCharSep, c.radius + other.radius + 0.12);
      if (dist < requiredDist) {
        clearancePassed = false;
        issues.push({
          severity: "error",
          code: "spatial.character_overlap",
          message: `Characters "${c.id}" and "${other.id}" separation (${dist.toFixed(2)}m) is below minimum (${requiredDist.toFixed(2)}m).`,
          objectIds: [c.id, other.id],
        });
      }
    }
  }

  // 5. Camera Sightline Obstruction Check
  for (const check of params.cameraChecks) {
    if (check.occludedSubjects.length > 0) {
      cameraSightlinesPassed = false;
      issues.push({
        severity: "error",
        code: "camera.subject_occluded",
        message: `Planned shot "${check.shotId}" (${check.shotType}) has occluded subjects: ${check.occludedSubjects.join(", ")}.`,
        objectIds: check.occludedSubjects,
      });
    }
  }

  return {
    valid: !issues.some((i) => i.severity === "error"),
    groundingPassed,
    intersectionPassed,
    containmentPassed,
    clearancePassed,
    cameraSightlinesPassed,
    issues,
  };
}

export function computeSceneAssemblyHash(
  plan: Omit<SceneAssemblyPlan, "assemblyHash" | "assemblyId" | "validation" | "diagnostics">,
): string {
  const canonical = JSON.stringify({
    schemaVersion: plan.schemaVersion,
    storyId: plan.storyId,
    sceneId: plan.sceneId,
    manifestId: plan.manifestId,
    manifestHash: plan.manifestHash,
    seed: plan.seed,
    aspect: plan.aspect,
    environmentKind: plan.environmentKind,
    zones: [...plan.zones].sort((a, b) => stable(a.id, b.id)),
    architecture: [...plan.architecture].sort((a, b) => stable(a.id, b.id)),
    furniture: [...plan.furniture].sort((a, b) => stable(a.id, b.id)),
    props: [...plan.props].sort((a, b) => stable(a.id, b.id)),
    lighting: plan.lighting,
    dressing: plan.dressing,
    characters: [...plan.characters].sort((a, b) => stable(a.id, b.id)),
    colliders: [...plan.colliders].sort((a, b) => stable(a.id, b.id)),
    cameraChecks: [...plan.cameraChecks].sort((a, b) => stable(a.shotId, b.shotId)),
  });
  return sha256Hex(canonical);
}
