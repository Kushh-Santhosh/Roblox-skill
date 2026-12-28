import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";

export type PhysicsRole =
  | "floor"
  | "wall"
  | "stairs"
  | "furniture"
  | "vehicle"
  | "prop"
  | "ignore";

export type PhysicsShapeKind = "cuboid" | "trimesh" | "convexHull";

export type PhysicsUserData = {
  physicsRole?: PhysicsRole;
  physicsShape?: PhysicsShapeKind;
  physicsFriction?: number;
  physicsRestitution?: number;
  physicsMargin?: number;
};

export const COL_GROUP_WORLD = 0x0001;
export const COL_GROUP_OBSTACLE = 0x0002;
export const COL_GROUP_ACTOR = 0x0004;
export const COL_GROUP_PROP = 0x0008;
export const COL_GROUP_RAGDOLL = 0x0010;
export const COL_MASK_ALL = 0xffff;

export function makeCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

export type StaticEnvColliderSpec = {
  id: string;
  role: Exclude<PhysicsRole, "ignore">;
  shape: PhysicsShapeKind;
  sourceName: string;
  sourceUuid: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  halfExtents?: [number, number, number];
  vertices?: Float32Array;
  indices?: Uint32Array;
  hullPoints?: Float32Array;
  friction: number;
  restitution: number;
  collisionGroups: number;
};

export type EnvColliderBuildOptions = {
  /** Also recurse into invisible nodes (default false: ignores hidden props). */
  includeHidden?: boolean;
  /** Optional custom role resolver; returning a PhysicsRole overrides built-in rules. */
  classifyObject?: (obj: THREE.Object3D) => PhysicsRole | undefined;
  /** Optional extra patterns to classify as ignore. */
  extraIgnorePattern?: RegExp;
  /** Default friction for walkable floors/stairs (default 0.72). */
  floorFriction?: number;
  /** Default friction for walls/furniture/vehicles (default 0.45). */
  obstacleFriction?: number;
  /** Margin shrunk/expanded on furniture/wall cuboids in meters (default 0). */
  obstaclePadding?: number;
};

export type EnvColliderSummary = {
  specs: StaticEnvColliderSpec[];
  countsByRole: Record<Exclude<PhysicsRole, "ignore">, number>;
  ignoredCount: number;
  deduplicatedCount: number;
};

const IGNORE_NAME_RE =
  /(sky|cloud|volumetric|shaft|mote|dust|snow|rain|particle|aura|glow|halo|tendril|trail|spark|smoke|tree|leaf|leaves|foliage|bush|grass|tuft|flower|petal|hair|bang|lock|ponytail|pigtail|brow|lash|eye|face|pupil|curtain|poster|clockhand|photo|frame_hanging|lampGlow|sun|moon|star|reflector|waterSurface|debug)/i;

const STAIRS_NAME_RE = /(stair|stairs|step|steps|ramp|slope)/i;
const FLOOR_NAME_RE =
  /(floor|ground|yardground|road|asphalt|sidewalk|walkway|plaza|deck|platform|bridge_span|bridge_deck)/i;
const WALL_NAME_RE =
  /(wall|pillar|column|fence|gate|doorframe|door_frame|curb|railing|partition|facade|building)/i;
const FURNITURE_NAME_RE =
  /(sofa|couch|armchair|chair|table|desk|bench|bed|shelf|bookshelf|cabinet|counter|nightstand|stool|dresser)/i;
const VEHICLE_NAME_RE = /(^car$|sedan|bus|truck|van|vehicle|cityliftcar)/i;

function markSubtreeVisited(obj: THREE.Object3D, visited: Set<string>) {
  obj.traverse((child) => {
    visited.add(child.uuid);
  });
}

function hasAnyVisibleMesh(obj: THREE.Object3D, includeHidden: boolean): boolean {
  let found = false;
  obj.traverse((child) => {
    if (!includeHidden && !child.visible) return;
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.geometry && m.geometry.getAttribute("position")) found = true;
    }
  });
  return found;
}

function resolveRole(obj: THREE.Object3D, opts: EnvColliderBuildOptions): PhysicsRole | null {
  if ((obj as THREE.Light).isLight || (obj as THREE.Camera).isCamera) return "ignore";
  if ((obj as THREE.Points).isPoints || (obj as THREE.Line).isLine || (obj as THREE.Sprite).isSprite) {
    return "ignore";
  }

  const ud = obj.userData as PhysicsUserData | undefined;
  if (ud?.physicsRole) return ud.physicsRole;

  if (opts.classifyObject) {
    const custom = opts.classifyObject(obj);
    if (custom) return custom;
  }

  const nm = obj.name || "";
  if (IGNORE_NAME_RE.test(nm) || opts.extraIgnorePattern?.test(nm)) return "ignore";
  if (STAIRS_NAME_RE.test(nm)) return "stairs";
  if (FLOOR_NAME_RE.test(nm)) return "floor";
  if (WALL_NAME_RE.test(nm)) return "wall";
  if (FURNITURE_NAME_RE.test(nm)) return "furniture";
  if (VEHICLE_NAME_RE.test(nm)) return "vehicle";
  return null;
}

/**
 * Computes an oriented world-metric bounding box aligned to `target.matrixWorld`'s orientation,
 * handling nested rotations and non-uniform scales accurately without inflating diagonally rotated props.
 */
function computeOrientedWorldBounds(
  target: THREE.Object3D,
  includeHidden: boolean,
): {
  center: THREE.Vector3;
  quat: THREE.Quaternion;
  halfExtents: THREE.Vector3;
  isFlatPlane: boolean;
} | null {
  const worldPos = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();
  const worldScale = new THREE.Vector3();
  target.matrixWorld.decompose(worldPos, worldQuat, worldScale);

  const orientedFrame = new THREE.Matrix4().compose(worldPos, worldQuat, new THREE.Vector3(1, 1, 1));
  const invOriented = orientedFrame.clone().invert();

  const localBox = new THREE.Box3();
  const v = new THREE.Vector3();
  const relMat = new THREE.Matrix4();
  let pointCount = 0;

  target.traverse((child) => {
    if (!includeHidden && !child.visible) return;
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const posAttr = mesh.geometry?.getAttribute("position");
    if (!posAttr || posAttr.count === 0) return;
    if (IGNORE_NAME_RE.test(mesh.name || "")) return;

    relMat.multiplyMatrices(invOriented, mesh.matrixWorld);
    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      localBox.expandByPoint(v);
      pointCount++;
    }
  });

  if (pointCount === 0 || localBox.isEmpty()) return null;

  const size = new THREE.Vector3();
  const localCenter = new THREE.Vector3();
  localBox.getSize(size);
  localBox.getCenter(localCenter);

  const isFlatPlane = size.y < 0.015;
  const hy = isFlatPlane ? 0.05 : Math.max(0.02, size.y * 0.5);
  if (isFlatPlane) {
    // Keep top surface of flat PlaneGeometry floors flush with visual Y instead of protruding upward
    localCenter.y -= hy;
  }

  const worldCenter = worldPos.clone().add(localCenter.clone().applyQuaternion(worldQuat));
  const halfExtents = new THREE.Vector3(
    Math.max(0.02, size.x * 0.5),
    hy,
    Math.max(0.02, size.z * 0.5),
  );

  return { center: worldCenter, quat: worldQuat, halfExtents, isFlatPlane };
}

/** Extracts world-space triangle soup from all visible child meshes under `target` for accurate step/slope trimeshes. */
function extractWorldTrimesh(
  target: THREE.Object3D,
  includeHidden: boolean,
): { vertices: Float32Array; indices: Uint32Array } | null {
  const verts: number[] = [];
  const inds: number[] = [];
  const v = new THREE.Vector3();
  let vertexOffset = 0;

  target.traverse((child) => {
    if (!includeHidden && !child.visible) return;
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const geom = mesh.geometry;
    const posAttr = geom?.getAttribute("position");
    if (!posAttr || posAttr.count < 3) return;
    if (IGNORE_NAME_RE.test(mesh.name || "")) return;

    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      verts.push(v.x, v.y, v.z);
    }

    const indexAttr = geom.getIndex();
    if (indexAttr) {
      for (let i = 0; i + 2 < indexAttr.count; i += 3) {
        inds.push(
          vertexOffset + indexAttr.getX(i),
          vertexOffset + indexAttr.getX(i + 1),
          vertexOffset + indexAttr.getX(i + 2),
        );
      }
    } else {
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        inds.push(vertexOffset + i, vertexOffset + i + 1, vertexOffset + i + 2);
      }
    }

    vertexOffset += posAttr.count;
  });

  if (verts.length < 9 || inds.length < 3) return null;
  return {
    vertices: new Float32Array(verts),
    indices: new Uint32Array(inds),
  };
}

/** Collects sampled unique world points for optional `convexHull` vehicle/prop colliders. */
function extractWorldPoints(target: THREE.Object3D, includeHidden: boolean): Float32Array | null {
  const pts: number[] = [];
  const v = new THREE.Vector3();
  target.traverse((child) => {
    if (!includeHidden && !child.visible) return;
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const posAttr = mesh.geometry?.getAttribute("position");
    if (!posAttr || posAttr.count === 0) return;
    if (IGNORE_NAME_RE.test(mesh.name || "")) return;
    const stride = Math.max(1, Math.floor(posAttr.count / 128));
    for (let i = 0; i < posAttr.count; i += stride) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      pts.push(v.x, v.y, v.z);
    }
  });
  return pts.length >= 12 ? new Float32Array(pts) : null;
}

function defaultShapeForRole(role: Exclude<PhysicsRole, "ignore">, obj: THREE.Object3D): PhysicsShapeKind {
  const explicit = (obj.userData as PhysicsUserData | undefined)?.physicsShape;
  if (explicit) return explicit;
  if (role === "stairs") return "trimesh";
  return "cuboid";
}

function signatureForSpec(spec: StaticEnvColliderSpec): string {
  const r = (n: number) => Math.round(n * 200);
  const p = spec.position.map(r).join(",");
  const q = spec.rotation.map((n) => Math.round(n * 500)).join(",");
  const he = spec.halfExtents ? spec.halfExtents.map(r).join(",") : `tri:${spec.vertices?.length ?? 0}`;
  return `${spec.role}|${spec.shape}|${p}|${q}|${he}`;
}

/**
 * Generates validated, deduplicated static Rapier collider specs from one or more Three.js environment roots.
 * Ignores visual-only geometry, prevents nested duplicate colliders, and computes oriented world bounds.
 */
export function buildStaticEnvironmentColliders(
  roots: THREE.Object3D | THREE.Object3D[],
  opts: EnvColliderBuildOptions = {},
): EnvColliderSummary {
  const rootList = Array.isArray(roots) ? roots : [roots];
  const includeHidden = opts.includeHidden ?? false;
  const visited = new Set<string>();
  const dedup = new Set<string>();
  const specs: StaticEnvColliderSpec[] = [];
  const countsByRole: Record<Exclude<PhysicsRole, "ignore">, number> = {
    floor: 0,
    wall: 0,
    stairs: 0,
    furniture: 0,
    vehicle: 0,
    prop: 0,
  };
  let ignoredCount = 0;
  let deduplicatedCount = 0;

  const visit = (obj: THREE.Object3D) => {
    if (visited.has(obj.uuid)) return;
    if (!includeHidden && !obj.visible) {
      markSubtreeVisited(obj, visited);
      ignoredCount++;
      return;
    }

    const role = resolveRole(obj, opts);
    if (role === "ignore") {
      markSubtreeVisited(obj, visited);
      ignoredCount++;
      return;
    }

    if (role !== null && hasAnyVisibleMesh(obj, includeHidden)) {
      const ud = (obj.userData ?? {}) as PhysicsUserData;
      const shape = defaultShapeForRole(role, obj);
      const isWorldSupport = role === "floor" || role === "stairs";
      const friction =
        ud.physicsFriction ?? (isWorldSupport ? (opts.floorFriction ?? 0.72) : (opts.obstacleFriction ?? 0.45));
      const restitution = ud.physicsRestitution ?? 0.08;
      const collisionGroups = makeCollisionGroups(
        isWorldSupport ? COL_GROUP_WORLD : COL_GROUP_OBSTACLE,
        COL_MASK_ALL,
      );

      let spec: StaticEnvColliderSpec | null = null;
      if (shape === "trimesh") {
        const tri = extractWorldTrimesh(obj, includeHidden);
        if (tri) {
          spec = {
            id: `${role}_${specs.length}`,
            role,
            shape: "trimesh",
            sourceName: obj.name || obj.uuid.slice(0, 8),
            sourceUuid: obj.uuid,
            position: [0, 0, 0],
            rotation: [0, 0, 0, 1],
            vertices: tri.vertices,
            indices: tri.indices,
            friction,
            restitution,
            collisionGroups,
          };
        }
      } else if (shape === "convexHull") {
        const pts = extractWorldPoints(obj, includeHidden);
        if (pts) {
          spec = {
            id: `${role}_${specs.length}`,
            role,
            shape: "convexHull",
            sourceName: obj.name || obj.uuid.slice(0, 8),
            sourceUuid: obj.uuid,
            position: [0, 0, 0],
            rotation: [0, 0, 0, 1],
            hullPoints: pts,
            friction,
            restitution,
            collisionGroups,
          };
        }
      } else {
        const obb = computeOrientedWorldBounds(obj, includeHidden);
        if (obb) {
          const pad = ud.physicsMargin ?? (isWorldSupport ? 0 : (opts.obstaclePadding ?? 0));
          spec = {
            id: `${role}_${specs.length}`,
            role,
            shape: "cuboid",
            sourceName: obj.name || obj.uuid.slice(0, 8),
            sourceUuid: obj.uuid,
            position: [obb.center.x, obb.center.y, obb.center.z],
            rotation: [obb.quat.x, obb.quat.y, obb.quat.z, obb.quat.w],
            halfExtents: [
              Math.max(0.02, obb.halfExtents.x + pad),
              Math.max(0.02, obb.halfExtents.y),
              Math.max(0.02, obb.halfExtents.z + pad),
            ],
            friction,
            restitution,
            collisionGroups,
          };
        }
      }

      // Consume the entire subtree so child cushions/trim meshes cannot generate duplicate colliders
      markSubtreeVisited(obj, visited);

      if (spec) {
        const sig = signatureForSpec(spec);
        if (dedup.has(sig)) {
          deduplicatedCount++;
        } else {
          dedup.add(sig);
          specs.push(spec);
          countsByRole[role]++;
        }
      }
      return;
    }

    visited.add(obj.uuid);
    for (const child of obj.children) {
      visit(child);
    }
  };

  for (const root of rootList) {
    root.updateMatrixWorld(true);
    visit(root);
  }

  return { specs, countsByRole, ignoredCount, deduplicatedCount };
}

/** Instantiates validated `StaticEnvColliderSpec[]` into an active Rapier `World` cleanly. */
export function addStaticEnvCollidersToWorld(
  world: RAPIER.World,
  specs: StaticEnvColliderSpec[],
): Map<number, StaticEnvColliderSpec> {
  const byHandle = new Map<number, StaticEnvColliderSpec>();

  for (const spec of specs) {
    let desc: RAPIER.ColliderDesc | null = null;
    if (spec.shape === "trimesh" && spec.vertices && spec.indices) {
      desc = RAPIER.ColliderDesc.trimesh(spec.vertices, spec.indices);
    } else if (spec.shape === "convexHull" && spec.hullPoints) {
      desc = RAPIER.ColliderDesc.convexHull(spec.hullPoints);
    } else if (spec.halfExtents) {
      desc = RAPIER.ColliderDesc.cuboid(spec.halfExtents[0], spec.halfExtents[1], spec.halfExtents[2]);
      desc.setTranslation(spec.position[0], spec.position[1], spec.position[2]);
      desc.setRotation({
        x: spec.rotation[0],
        y: spec.rotation[1],
        z: spec.rotation[2],
        w: spec.rotation[3],
      });
    }

    if (!desc) continue;
    desc.setFriction(spec.friction);
    desc.setRestitution(spec.restitution);
    desc.setCollisionGroups(spec.collisionGroups);
    const col = world.createCollider(desc);
    byHandle.set(col.handle, spec);
  }

  return byHandle;
}

/** Optional Three.js wireframe debug group to visually audit collider bounds, positions, and rotations. */
export function createColliderDebugWireframes(specs: StaticEnvColliderSpec[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "PhysicsColliderDebugWireframes";

  const colorByRole: Record<Exclude<PhysicsRole, "ignore">, string> = {
    floor: "#38d9a9",
    wall: "#ff6b6b",
    stairs: "#ffd43b",
    furniture: "#4dabf7",
    vehicle: "#da77f2",
    prop: "#ffa94d",
  };

  for (const spec of specs) {
    const color = colorByRole[spec.role];
    if (spec.shape === "cuboid" && spec.halfExtents) {
      const box = new THREE.BoxGeometry(
        spec.halfExtents[0] * 2,
        spec.halfExtents[1] * 2,
        spec.halfExtents[2] * 2,
      );
      const edges = new THREE.EdgesGeometry(box);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 }),
      );
      line.position.set(spec.position[0], spec.position[1], spec.position[2]);
      line.quaternion.set(spec.rotation[0], spec.rotation[1], spec.rotation[2], spec.rotation[3]);
      group.add(line);
      box.dispose();
    } else if (spec.shape === "trimesh" && spec.vertices && spec.indices) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute("position", new THREE.BufferAttribute(spec.vertices, 3));
      geom.setIndex(new THREE.BufferAttribute(spec.indices, 1));
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(geom),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 }),
      );
      group.add(wire);
      geom.dispose();
    }
  }

  return group;
}
