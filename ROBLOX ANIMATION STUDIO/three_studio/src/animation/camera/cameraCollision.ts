import * as THREE from "three";
import type { PhysicsRole, StaticEnvColliderSpec } from "../../envColliders";
import type { Vec3Tuple } from "./cameraTypes";

export type CameraColliderFilterOptions = {
  /** Only collide against these physics roles (defaults to wall, floor, furniture, vehicle, prop, stairs). */
  includeRoles?: readonly Exclude<PhysicsRole, "ignore">[];
  /** Exclude colliders matching these substring/regex patterns (decorative override). */
  ignoreNamePattern?: RegExp;
  /** Specific collider IDs to ignore (e.g. a prop carried right in front of POV). */
  ignoreIds?: readonly string[];
};

export type CameraCollisionSettings = {
  /** Camera physical collision sphere radius in meters (default `0.24`). */
  collisionRadius: number;
  /** Extra wall/furniture clearance padding in meters (default `0.10`). */
  padding: number;
  /** Closest distance camera may pull toward target before attempting lateral/elevation offsets (default `0.55`). */
  minTargetDistance: number;
  /** Minimum world Y floor margin above any floor collider directly below camera (default `0.22`). */
  minFloorClearance: number;
  /** Maximum angular deflection explored around intended direction in degrees (default `78`). */
  maxAvoidanceAngleDeg: number;
  /** Maximum upward crane offset tried during obstacle/occlusion evasion in meters (default `1.15`). */
  maxAvoidanceLiftM: number;
  /** Collider filter rules. */
  filter?: CameraColliderFilterOptions;
};

export const DEFAULT_CAMERA_COLLISION_SETTINGS: CameraCollisionSettings = {
  collisionRadius: 0.24,
  padding: 0.1,
  minTargetDistance: 0.55,
  minFloorClearance: 0.22,
  maxAvoidanceAngleDeg: 78,
  maxAvoidanceLiftM: 1.15,
};

export type StaticHitResult = {
  hit: boolean;
  distance: number;
  point: Vec3Tuple;
  normal: Vec3Tuple;
  colliderId: string;
  colliderRole: Exclude<PhysicsRole, "ignore">;
  colliderName: string;
};

export type DynamicOccludingCharacter = {
  id: string;
  position: Vec3Tuple;
  radius?: number;
  height?: number;
};

export type SubjectVisibilityCheck = {
  subjectId: string;
  priority: number;
  worldPoint: Vec3Tuple;
  visible: boolean;
  occludedById: string | null;
  occludedByKind: "environment" | "character" | null;
  occludedByName: string | null;
  hitDistance: number | null;
};

export type CameraCollisionDiagnostic = {
  collided: boolean;
  resolved: boolean;
  usedFallback: boolean;
  strategy: "none" | "pull_in" | "depenetrate" | "orbit_avoid" | "elevate_avoid" | "fallback";
  hitColliderId: string | null;
  hitColliderRole: Exclude<PhysicsRole, "ignore"> | null;
  hitColliderName: string | null;
  adjustmentDistanceM: number;
  safePosition: Vec3Tuple;
  reason: string;
};

export type CameraOcclusionDiagnostic = {
  anyOccluded: boolean;
  primaryOccluded: boolean;
  restored: boolean;
  temporalMinorSkipped: boolean;
  checks: SubjectVisibilityCheck[];
  reason: string;
};

const DEFAULT_BLOCKING_ROLES = new Set<Exclude<PhysicsRole, "ignore">>([
  "wall",
  "floor",
  "stairs",
  "furniture",
  "vehicle",
  "prop",
]);

const DECORATIVE_IGNORE_RE =
  /(poster|curtain|photo|petal|flower|leaf|foliage|grass|tuft|lampglow|dust|particle|decor_small|scarf)/i;

// Reusable math scratch values (zero per-call allocations in inner loops)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);

function isColliderActive(
  spec: StaticEnvColliderSpec,
  filter?: CameraColliderFilterOptions,
): boolean {
  if (filter?.ignoreIds && filter.ignoreIds.includes(spec.id)) return false;
  if (filter?.includeRoles) {
    if (!filter.includeRoles.includes(spec.role)) return false;
  } else if (!DEFAULT_BLOCKING_ROLES.has(spec.role)) {
    return false;
  }
  const ignoreRe = filter?.ignoreNamePattern ?? DECORATIVE_IGNORE_RE;
  if (spec.role === "prop" && ignoreRe.test(spec.sourceName)) return false;
  return true;
}

function getSpecHalfExtents(spec: StaticEnvColliderSpec, out: THREE.Vector3): THREE.Vector3 {
  if (spec.halfExtents) {
    return out.set(
      Math.max(0.01, spec.halfExtents[0]),
      Math.max(0.01, spec.halfExtents[1]),
      Math.max(0.01, spec.halfExtents[2]),
    );
  }
  // Fallback bounding box for hull/trimesh specs if halfExtents absent
  let maxX = 0.5;
  let maxY = 0.5;
  let maxZ = 0.5;
  const arr = spec.hullPoints ?? spec.vertices;
  if (arr && arr.length >= 3) {
    maxX = 0.05;
    maxY = 0.05;
    maxZ = 0.05;
    for (let i = 0; i < arr.length; i += 3) {
      maxX = Math.max(maxX, Math.abs(arr[i]));
      maxY = Math.max(maxY, Math.abs(arr[i + 1]));
      maxZ = Math.max(maxZ, Math.abs(arr[i + 2]));
    }
  }
  return out.set(maxX, maxY, maxZ);
}

/**
 * Exact ray vs OBB (or sphere-expanded OBB via `inflate`) slab intersection in local collider space.
 * Returns normalized hit distance along unit `rayDir` if within `[0, maxDist]`.
 */
function intersectRaySpec(
  origin: THREE.Vector3,
  rayDir: THREE.Vector3,
  maxDist: number,
  spec: StaticEnvColliderSpec,
  inflate: number,
  outNormal: THREE.Vector3,
): number | null {
  _qA.set(spec.rotation[0], spec.rotation[1], spec.rotation[2], spec.rotation[3]).normalize();
  _qInv.copy(_qA).invert();

  // Transform origin and direction into collider local frame
  _vA.set(
    origin.x - spec.position[0],
    origin.y - spec.position[1],
    origin.z - spec.position[2],
  ).applyQuaternion(_qInv);

  _vB.copy(rayDir).applyQuaternion(_qInv);
  getSpecHalfExtents(spec, _vC);
  const hx = _vC.x + inflate;
  const hy = _vC.y + inflate;
  const hz = _vC.z + inflate;

  // Skip hits if ray already originates inside an inflated box ONLY when tracing overlap separation separately
  let tMin = 0;
  let tMax = maxDist;
  let hitAxis = -1;
  let hitSign = 0;

  const axes = [
    { o: _vA.x, d: _vB.x, h: hx, idx: 0 },
    { o: _vA.y, d: _vB.y, h: hy, idx: 1 },
    { o: _vA.z, d: _vB.z, h: hz, idx: 2 },
  ];

  for (let i = 0; i < 3; i++) {
    const { o, d, h, idx } = axes[i];
    if (Math.abs(d) < 1e-8) {
      if (o < -h || o > h) return null;
    } else {
      let t1 = (-h - o) / d;
      let t2 = (h - o) / d;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitAxis = idx;
        hitSign = sign;
      }
      if (t2 < tMax) {
        tMax = t2;
      }
      if (tMin > tMax) return null;
    }
  }

  if (tMin < 0 || tMin > maxDist) return null;

  // If ray starts inside the inflated slab (`hitAxis === -1`), compute closest face exit normal
  if (hitAxis === -1) {
    const dx = hx - Math.abs(_vA.x);
    const dy = hy - Math.abs(_vA.y);
    const dz = hz - Math.abs(_vA.z);
    if (dx <= dy && dx <= dz) {
      outNormal.set(_vA.x >= 0 ? 1 : -1, 0, 0);
    } else if (dy <= dz) {
      outNormal.set(0, _vA.y >= 0 ? 1 : -1, 0);
    } else {
      outNormal.set(0, 0, _vA.z >= 0 ? 1 : -1);
    }
  } else {
    outNormal.set(
      hitAxis === 0 ? hitSign : 0,
      hitAxis === 1 ? hitSign : 0,
      hitAxis === 2 ? hitSign : 0,
    );
  }
  outNormal.applyQuaternion(_qA).normalize();
  return tMin;
}

/**
 * Exact ray vs static environment collider array.
 */
export function raycastStaticColliders(
  origin: Vec3Tuple,
  direction: Vec3Tuple,
  maxDistance: number,
  colliders: readonly StaticEnvColliderSpec[],
  options?: { inflate?: number; filter?: CameraColliderFilterOptions },
): StaticHitResult {
  const ox = origin[0];
  const oy = origin[1];
  const oz = origin[2];
  _vD.set(ox, oy, oz);
  _vE.set(direction[0], direction[1], direction[2]);
  const dirLen = _vE.length();
  if (dirLen < 1e-8 || maxDistance <= 0 || colliders.length === 0) {
    return {
      hit: false,
      distance: maxDistance,
      point: [ox, oy, oz],
      normal: [0, 1, 0],
      colliderId: "",
      colliderRole: "wall",
      colliderName: "",
    };
  }
  _vE.divideScalar(dirLen);
  const inflate = Math.max(0, options?.inflate ?? 0);

  let bestDist = Infinity;
  let bestSpec: StaticEnvColliderSpec | null = null;
  const bestNorm = new THREE.Vector3(0, 1, 0);
  const candNorm = new THREE.Vector3();

  for (let i = 0; i < colliders.length; i++) {
    const spec = colliders[i];
    if (!isColliderActive(spec, options?.filter)) continue;
    const hitT = intersectRaySpec(_vD, _vE, maxDistance, spec, inflate, candNorm);
    if (hitT !== null && hitT < bestDist) {
      bestDist = hitT;
      bestSpec = spec;
      bestNorm.copy(candNorm);
    }
  }

  if (!bestSpec || !Number.isFinite(bestDist)) {
    return {
      hit: false,
      distance: maxDistance,
      point: [
        ox + _vE.x * maxDistance,
        oy + _vE.y * maxDistance,
        oz + _vE.z * maxDistance,
      ],
      normal: [0, 1, 0],
      colliderId: "",
      colliderRole: "wall",
      colliderName: "",
    };
  }

  return {
    hit: true,
    distance: bestDist,
    point: [
      ox + _vE.x * bestDist,
      oy + _vE.y * bestDist,
      oz + _vE.z * bestDist,
    ],
    normal: [bestNorm.x, bestNorm.y, bestNorm.z],
    colliderId: bestSpec.id,
    colliderRole: bestSpec.role,
    colliderName: bestSpec.sourceName,
  };
}

/**
 * Closest-point sphere overlap test against oriented environment colliders.
 * Returns push-out vector if overlapping.
 */
export function resolveSphereEnvironmentOverlap(
  center: Vec3Tuple,
  radius: number,
  colliders: readonly StaticEnvColliderSpec[],
  filter?: CameraColliderFilterOptions,
): {
  overlapping: boolean;
  resolvedCenter: Vec3Tuple;
  penetrationDepth: number;
  pushNormal: Vec3Tuple;
  collider: StaticEnvColliderSpec | null;
} {
  if (colliders.length === 0 || radius <= 0) {
    return {
      overlapping: false,
      resolvedCenter: [...center],
      penetrationDepth: 0,
      pushNormal: [0, 1, 0],
      collider: null,
    };
  }

  const pos = new THREE.Vector3(center[0], center[1], center[2]);
  let anyOverlap = false;
  let maxDepth = 0;
  let bestSpec: StaticEnvColliderSpec | null = null;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  // Two relaxation passes clear corners cleanly without jitter
  for (let pass = 0; pass < 2; pass++) {
    let passMoved = false;
    for (let i = 0; i < colliders.length; i++) {
      const spec = colliders[i];
      if (!isColliderActive(spec, filter)) continue;

      _qA.set(spec.rotation[0], spec.rotation[1], spec.rotation[2], spec.rotation[3]).normalize();
      _qInv.copy(_qA).invert();
      _vA.set(
        pos.x - spec.position[0],
        pos.y - spec.position[1],
        pos.z - spec.position[2],
      ).applyQuaternion(_qInv);
      getSpecHalfExtents(spec, _vC);

      const cx = THREE.MathUtils.clamp(_vA.x, -_vC.x, _vC.x);
      const cy = THREE.MathUtils.clamp(_vA.y, -_vC.y, _vC.y);
      const cz = THREE.MathUtils.clamp(_vA.z, -_vC.z, _vC.z);

      const dx = _vA.x - cx;
      const dy = _vA.y - cy;
      const dz = _vA.z - cz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq >= radius * radius) continue;

      anyOverlap = true;
      passMoved = true;
      let pen = 0;
      const localN = new THREE.Vector3();

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        pen = radius - dist;
        localN.set(dx / dist, dy / dist, dz / dist);
      } else {
        // Sphere center is strictly inside the box: exit along shallowest face
        const px = _vC.x - Math.abs(_vA.x);
        const py = _vC.y - Math.abs(_vA.y);
        const pz = _vC.z - Math.abs(_vA.z);
        if (px <= py && px <= pz) {
          pen = px + radius;
          localN.set(_vA.x >= 0 ? 1 : -1, 0, 0);
        } else if (py <= pz) {
          pen = py + radius;
          localN.set(0, _vA.y >= 0 ? 1 : -1, 0);
        } else {
          pen = pz + radius;
          localN.set(0, 0, _vA.z >= 0 ? 1 : -1);
        }
      }

      localN.applyQuaternion(_qA).normalize();
      pos.addScaledVector(localN, pen + 1e-3);
      if (pen > maxDepth) {
        maxDepth = pen;
        bestSpec = spec;
        bestNormal.copy(localN);
      }
    }
    if (!passMoved) break;
  }

  return {
    overlapping: anyOverlap,
    resolvedCenter: [pos.x, pos.y, pos.z],
    penetrationDepth: maxDepth,
    pushNormal: [bestNormal.x, bestNormal.y, bestNormal.z],
    collider: bestSpec,
  };
}

/**
 * Computes minimum safe floor Y beneath `(x, z)` so camera never clips under a walkable floor slab.
 */
function clampAboveFloor(
  pos: Vec3Tuple,
  colliders: readonly StaticEnvColliderSpec[],
  minClearance: number,
  filter?: CameraColliderFilterOptions,
): Vec3Tuple {
  // Cast short upward/downward vertical ray from above camera position to detect floor directly beneath
  const floorHit = raycastStaticColliders(
    [pos[0], pos[1] + 0.85, pos[2]],
    [0, -1, 0],
    1.5,
    colliders,
    {
      filter: {
        ...filter,
        includeRoles: ["floor", "stairs"],
      },
    },
  );
  if (floorHit.hit && floorHit.normal[1] > 0.5) {
    const floorTopY = floorHit.point[1];
    if (pos[1] < floorTopY + minClearance) {
      return [pos[0], floorTopY + minClearance, pos[2]];
    }
  }
  return pos;
}

/** Ray-vs-capsule/cylinder check used for character-to-character occlusion. */
function rayHitsCharacterBody(
  origin: Vec3Tuple,
  target: Vec3Tuple,
  char: DynamicOccludingCharacter,
): number | null {
  const baseRx = char.radius ?? 0.46;
  const h = char.height ?? 1.95;
  const ox = origin[0];
  const oy = origin[1];
  const oz = origin[2];
  const dx = target[0] - ox;
  const dy = target[1] - oy;
  const dz = target[2] - oz;
  const segLen = Math.hypot(dx, dy, dz);
  if (segLen < 1e-4) return null;

  // Give generous clearance if a non-target character sits close to the lens so hair/shoulders never photobomb CUs
  const distToChar = Math.hypot(char.position[0] - ox, char.position[2] - oz);
  const rx = distToChar < 1.45 ? baseRx + 0.36 : baseRx + 0.08;

  // Approximate character with AABB/cylinder in XZ and [y, y + h] in Y
  const cx = char.position[0];
  const cy = char.position[1];
  const cz = char.position[2];

  const a = dx * dx + dz * dz;
  if (a < 1e-8) return null;
  const fx = ox - cx;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - rx * rx;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t0 = (-b - sqrtDisc) / (2 * a);
  const t1 = (-b + sqrtDisc) / (2 * a);
  // Check entry hit, OR exit hit when camera sits right inside/against the character cylinder (`t0 <= 0 < t1`)
  const hits = [t0, t1];
  for (let i = 0; i < 2; i++) {
    const u = hits[i];
    if (u > 0.0 && u < 0.94) {
      const hy = oy + dy * u;
      if (hy >= cy - 0.1 && hy <= cy + h + 0.15) {
        return u * segLen;
      }
    }
  }
  return null;
}

export type VisibilitySubjectInput = {
  id: string;
  priority: number;
  point: Vec3Tuple;
};

/**
 * Checks line-of-sight visibility from `cameraPos` to all active subjects against static
 * environment colliders and optional non-target blocking character bodies.
 */
export function evaluateSubjectsVisibility(
  cameraPos: Vec3Tuple,
  subjects: readonly VisibilitySubjectInput[],
  colliders: readonly StaticEnvColliderSpec[],
  otherCharacters: readonly DynamicOccludingCharacter[] = [],
  filter?: CameraColliderFilterOptions,
): CameraOcclusionDiagnostic {
  const checks: SubjectVisibilityCheck[] = [];
  let anyOccluded = false;
  let primaryOccluded = false;

  const sortedByPrio = [...subjects].sort((a, b) => b.priority - a.priority);
  const highestPrio = sortedByPrio.length > 0 ? sortedByPrio[0].priority : 0;

  for (let i = 0; i < subjects.length; i++) {
    const subj = subjects[i];
    const dir: Vec3Tuple = [
      subj.point[0] - cameraPos[0],
      subj.point[1] - cameraPos[1],
      subj.point[2] - cameraPos[2],
    ];
    const dist = Math.hypot(dir[0], dir[1], dir[2]);
    let occludedById: string | null = null;
    let occludedByKind: "environment" | "character" | null = null;
    let occludedByName: string | null = null;
    let hitDistance: number | null = null;

    if (dist > 0.05) {
      // Check static env up to `dist - 0.14` with generous half-body clearance so pillars/walls never half-clip subjects
      const envHit = raycastStaticColliders(cameraPos, dir, Math.max(0.01, dist - 0.22), colliders, {
        inflate: subj.priority >= highestPrio - 1e-6 ? 0.18 : 0.04,
        filter,
      });
      if (envHit.hit) {
        occludedById = envHit.colliderId;
        occludedByKind = "environment";
        occludedByName = envHit.colliderName;
        hitDistance = envHit.distance;
      }

      // Check character-to-character blocking (ignoring self)
      for (let c = 0; c < otherCharacters.length; c++) {
        const ch = otherCharacters[c];
        if (ch.id === subj.id) continue;
        const cDist = rayHitsCharacterBody(cameraPos, subj.point, ch);
        if (cDist !== null && (hitDistance === null || cDist < hitDistance)) {
          occludedById = ch.id;
          occludedByKind = "character";
          occludedByName = ch.id;
          hitDistance = cDist;
        }
      }
    }

    const visible = occludedById === null;
    if (!visible) {
      anyOccluded = true;
      if (subj.priority >= highestPrio - 1e-6) {
        primaryOccluded = true;
      }
    }

    checks.push({
      subjectId: subj.id,
      priority: subj.priority,
      worldPoint: [...subj.point],
      visible,
      occludedById,
      occludedByKind,
      occludedByName,
      hitDistance,
    });
  }

  return {
    anyOccluded,
    primaryOccluded,
    restored: !anyOccluded,
    temporalMinorSkipped: false,
    checks,
    reason: primaryOccluded
      ? "primary_subject_occluded"
      : anyOccluded
        ? "secondary_subject_occluded"
        : "clear_sightlines",
  };
}

export type CameraAvoidanceOptions = {
  desiredPosition: Vec3Tuple;
  targetPosition: Vec3Tuple;
  colliders: readonly StaticEnvColliderSpec[];
  subjects?: readonly VisibilitySubjectInput[];
  characters?: readonly DynamicOccludingCharacter[];
  settings?: Partial<CameraCollisionSettings>;
  /** Ignore tiny instantaneous secondary-only grazing unless persistent across deterministic probe window. */
  isMinorTemporaryOcclusion?: boolean;
};

export type CameraAvoidanceResult = {
  safePosition: Vec3Tuple;
  collision: CameraCollisionDiagnostic;
  occlusion: CameraOcclusionDiagnostic;
};

/**
 * Deterministic collision & occlusion resolver:
 * 1. Validates camera body clearance (`resolveSphereEnvironmentOverlap` + floor clamp).
 * 2. Sweeps target -> desiredPosition using `collisionRadius + padding` so walls/furniture/props never block the camera-to-target sightline.
 * 3. Pulls along view axis when safe distance >= `minTargetDistance`; otherwise explores bounded angular/vertical offsets preferring smallest deviation from desired view.
 * 4. Checks primary/multi-subject occlusion and resolves clear sightline if obstructed, returning a safe finite position and full diagnostics.
 */
export function resolveCameraCollisionAndOcclusion(
  opts: CameraAvoidanceOptions,
): CameraAvoidanceResult {
  const cfg: CameraCollisionSettings = {
    ...DEFAULT_CAMERA_COLLISION_SETTINGS,
    ...opts.settings,
  };
  const clearance = Math.max(0.05, cfg.collisionRadius + cfg.padding);
  const colliders = opts.colliders;
  const target = opts.targetPosition;
  const desired = opts.desiredPosition;
  const subjects: readonly VisibilitySubjectInput[] =
    opts.subjects && opts.subjects.length > 0
      ? opts.subjects
      : [{ id: "target", priority: 1, point: target }];
  const chars = opts.characters ?? [];

  const desiredDirVec = new THREE.Vector3(
    desired[0] - target[0],
    desired[1] - target[1],
    desired[2] - target[2],
  );
  const desiredDist = Math.max(0.25, desiredDirVec.length());
  if (desiredDirVec.lengthSq() < 1e-8) {
    desiredDirVec.set(0, 0, 1);
  } else {
    desiredDirVec.normalize();
  }

  // Initial check: sightline from target -> desired AND camera body clearance at desired
  const sweep = raycastStaticColliders(
    target,
    [desiredDirVec.x, desiredDirVec.y, desiredDirVec.z],
    desiredDist,
    colliders,
    { inflate: clearance, filter: cfg.filter },
  );
  const bodyOverlap = resolveSphereEnvironmentOverlap(desired, clearance, colliders, cfg.filter);
  const initialOcclusion = evaluateSubjectsVisibility(desired, subjects, colliders, chars, cfg.filter);

  const needsCollisionFix = sweep.hit || bodyOverlap.overlapping;
  const needsOcclusionFix =
    initialOcclusion.primaryOccluded ||
    (initialOcclusion.anyOccluded && !opts.isMinorTemporaryOcclusion);

  if (!needsCollisionFix && !needsOcclusionFix) {
    const safePos = clampAboveFloor(desired, colliders, cfg.minFloorClearance, cfg.filter);
    const adj = Math.hypot(safePos[0] - desired[0], safePos[1] - desired[1], safePos[2] - desired[2]);
    return {
      safePosition: safePos,
      collision: {
        collided: adj > 1e-3,
        resolved: true,
        usedFallback: false,
        strategy: adj > 1e-3 ? "depenetrate" : "none",
        hitColliderId: null,
        hitColliderRole: null,
        hitColliderName: null,
        adjustmentDistanceM: adj,
        safePosition: safePos,
        reason: adj > 1e-3 ? "floor_clearance_adjusted" : "clear",
      },
      occlusion: {
        ...initialOcclusion,
        temporalMinorSkipped: initialOcclusion.anyOccluded && Boolean(opts.isMinorTemporaryOcclusion),
      },
    };
  }

  // Step A: Build deterministic candidate positions preserving target and minimizing angular/distance error
  const candidates: Array<{
    pos: Vec3Tuple;
    strategy: CameraCollisionDiagnostic["strategy"];
    deviationPenalty: number;
  }> = [];

  // 1) Pull-in directly along intended ray if collision hit beyond minTargetDistance
  if (sweep.hit) {
    const pulledDist = Math.max(cfg.minTargetDistance, Math.min(desiredDist, sweep.distance - 0.04));
    const pullPos: Vec3Tuple = [
      target[0] + desiredDirVec.x * pulledDist,
      target[1] + desiredDirVec.y * pulledDist,
      target[2] + desiredDirVec.z * pulledDist,
    ];
    candidates.push({
      pos: pullPos,
      strategy: "pull_in",
      deviationPenalty: Math.abs(desiredDist - pulledDist) * 0.65,
    });
  }

  // 2) Depenetration push-out if overlap directly without long wall crossing
  if (bodyOverlap.overlapping) {
    candidates.push({
      pos: bodyOverlap.resolvedCenter,
      strategy: "depenetrate",
      deviationPenalty: bodyOverlap.penetrationDepth * 0.8 + 0.2,
    });
  }

  // 3) Bounded lateral & elevation exploration (prefers small lifts & small yaw arcs first)
  const rightVec = new THREE.Vector3().crossVectors(_worldUp, desiredDirVec);
  if (rightVec.lengthSq() < 1e-6) rightVec.set(1, 0, 0);
  else rightVec.normalize();

  const yawAnglesDeg = [0, 14, -14, 28, -28, 44, -44, 62, -62, cfg.maxAvoidanceAngleDeg, -cfg.maxAvoidanceAngleDeg];
  const lifts = [0, 0.3, 0.65, Math.min(cfg.maxAvoidanceLiftM, 1.15)];
  const distScales = [1.0, 0.72, 0.5];

  for (let lIdx = 0; lIdx < lifts.length; lIdx++) {
    const lift = lifts[lIdx];
    for (let yIdx = 0; yIdx < yawAnglesDeg.length; yIdx++) {
      const yawDeg = yawAnglesDeg[yIdx];
      if (Math.abs(yawDeg) > cfg.maxAvoidanceAngleDeg + 1e-4) continue;
      if (lift === 0 && yawDeg === 0) continue;

      const rad = THREE.MathUtils.degToRad(yawDeg);
      const rotDir = desiredDirVec.clone().applyAxisAngle(_worldUp, rad).normalize();

      for (let dIdx = 0; dIdx < distScales.length; dIdx++) {
        const testDist = Math.max(cfg.minTargetDistance, desiredDist * distScales[dIdx]);
        const candRaw: Vec3Tuple = [
          target[0] + rotDir.x * testDist,
          target[1] + rotDir.y * testDist + lift,
          target[2] + rotDir.z * testDist,
        ];
        const angPenalty = (Math.abs(yawDeg) / 45) * 1.4;
        const liftPenalty = (lift / 0.8) * 0.9;
        const distPenalty = Math.abs(1 - distScales[dIdx]) * 1.1;
        candidates.push({
          pos: candRaw,
          strategy: Math.abs(yawDeg) > 1e-3 ? "orbit_avoid" : "elevate_avoid",
          deviationPenalty: angPenalty + liftPenalty + distPenalty + 0.35,
        });
      }
    }
  }

  let bestScore = Infinity;
  let bestPos: Vec3Tuple | null = null;
  let bestStrategy: CameraCollisionDiagnostic["strategy"] = "fallback";
  let bestOcc: CameraOcclusionDiagnostic | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    const floored = clampAboveFloor(cand.pos, colliders, cfg.minFloorClearance, cfg.filter);
    const bodyCheck = resolveSphereEnvironmentOverlap(floored, cfg.collisionRadius * 0.92, colliders, cfg.filter);
    const testedPos = bodyCheck.resolvedCenter;

    const seg = [
      testedPos[0] - target[0],
      testedPos[1] - target[1],
      testedPos[2] - target[2],
    ] as Vec3Tuple;
    const segDist = Math.hypot(seg[0], seg[1], seg[2]);
    if (segDist < 0.25) continue;

    // Ensure no wall intersects between target and candidate position
    const targetToCand = raycastStaticColliders(target, seg, Math.max(0.05, segDist - 0.08), colliders, {
      inflate: cfg.collisionRadius * 0.72,
      filter: cfg.filter,
    });
    if (targetToCand.hit) continue;

    const occ = evaluateSubjectsVisibility(testedPos, subjects, colliders, chars, cfg.filter);
    const occludedCount = occ.checks.filter((c) => !c.visible).length;
    const occPenalty = (occ.primaryOccluded ? 50 : 0) + occludedCount * 8;
    const totalScore = cand.deviationPenalty + occPenalty;

    if (totalScore < bestScore) {
      bestScore = totalScore;
      bestPos = testedPos;
      bestStrategy = cand.strategy;
      bestOcc = occ;
      if (!occ.primaryOccluded && occludedCount === 0 && cand.deviationPenalty < 0.5) {
        break;
      }
    }
  }

  const hitColliderId = sweep.hit ? sweep.colliderId : bodyOverlap.collider?.id ?? null;
  const hitColliderRole = sweep.hit ? sweep.colliderRole : bodyOverlap.collider?.role ?? null;
  const hitColliderName = sweep.hit ? sweep.colliderName : bodyOverlap.collider?.sourceName ?? null;

  if (!bestPos || !bestOcc) {
    // Guaranteed bounded safe fallback close to target elevation above floor
    const safeFallback = clampAboveFloor(
      [
        target[0] + desiredDirVec.x * cfg.minTargetDistance,
        target[1] + Math.max(0.35, desiredDirVec.y * cfg.minTargetDistance),
        target[2] + desiredDirVec.z * cfg.minTargetDistance,
      ],
      colliders,
      cfg.minFloorClearance,
      cfg.filter,
    );
    const adj = Math.hypot(
      safeFallback[0] - desired[0],
      safeFallback[1] - desired[1],
      safeFallback[2] - desired[2],
    );
    const finalOcc = evaluateSubjectsVisibility(safeFallback, subjects, colliders, chars, cfg.filter);
    return {
      safePosition: safeFallback,
      collision: {
        collided: needsCollisionFix,
        resolved: false,
        usedFallback: true,
        strategy: "fallback",
        hitColliderId,
        hitColliderRole,
        hitColliderName,
        adjustmentDistanceM: adj,
        safePosition: safeFallback,
        reason: "no_clear_candidate_used_min_distance_fallback",
      },
      occlusion: {
        ...finalOcc,
        restored: !finalOcc.primaryOccluded,
      },
    };
  }

  const adjDist = Math.hypot(bestPos[0] - desired[0], bestPos[1] - desired[1], bestPos[2] - desired[2]);
  return {
    safePosition: bestPos,
    collision: {
      collided: needsCollisionFix,
      resolved: true,
      usedFallback: false,
      strategy: needsCollisionFix ? bestStrategy : "orbit_avoid",
      hitColliderId,
      hitColliderRole,
      hitColliderName,
      adjustmentDistanceM: adjDist,
      safePosition: bestPos,
      reason: needsCollisionFix
        ? `avoided_${hitColliderRole ?? "obstacle"}:${bestStrategy}`
        : `restored_visibility:${bestStrategy}`,
    },
    occlusion: {
      ...bestOcc,
      restored: !bestOcc.primaryOccluded,
    },
  };
}
