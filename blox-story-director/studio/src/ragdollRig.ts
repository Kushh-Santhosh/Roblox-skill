import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import type { R15Rig } from "./characterAnim";
import {
  COL_GROUP_OBSTACLE,
  COL_GROUP_PROP,
  COL_GROUP_RAGDOLL,
  COL_GROUP_WORLD,
  COL_MASK_ALL,
  makeCollisionGroups,
} from "./envColliders";
import {
  DEFAULT_CHARACTER_PHYSICS_CONFIG,
  mapR15RigJoints,
  type CharacterPhysicsConfig,
  type R15CanonicalSlot,
  type R15MappedSkeleton,
} from "./characterPhysics";

export type RagdollJointKind = "revolute_knee" | "revolute_elbow" | "spherical";

export type RagdollBoneSpec = {
  slot: R15CanonicalSlot;
  parentSlot: R15CanonicalSlot | null;
  node: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  /** Local center-of-mass offset inside bone's own frame (scaled world meters). */
  comOffsetLocal: THREE.Vector3;
  halfExtents: [number, number, number];
  restRelQuat: THREE.Quaternion;
  maxConeRad: number;
};

export type ActiveRapierRagdoll = {
  actorId: string;
  skeleton: R15MappedSkeleton;
  bones: Map<R15CanonicalSlot, RagdollBoneSpec>;
  orderedSlots: R15CanonicalSlot[];
  joints: RAPIER.ImpulseJoint[];
  pelvisSlot: R15CanonicalSlot;
  rootScaleY: number;
  restPelvisY: number;
  startedAt: number;
  stableAccum: number;
};

export type BakedRagdollPose = {
  rootPos: [number, number, number];
  rootQuat: [number, number, number, number];
  pelvisQuat: [number, number, number, number];
  limbLocalQuats: Partial<Record<R15CanonicalSlot, [number, number, number, number]>>;
  pelvisWorldPos: [number, number, number];
  pelvisLinVel: [number, number, number];
  pelvisAngVel: [number, number, number];
};

const LIMB_ORDER: Array<{
  slot: R15CanonicalSlot;
  parent: R15CanonicalSlot | null;
  kind: RagdollJointKind;
  coneDeg: number;
  density: number;
  fallbackHalf: [number, number, number];
  fallbackComY: number;
}> = [
  { slot: "LowerTorso", parent: null, kind: "spherical", coneDeg: 45, density: 1.4, fallbackHalf: [0.34, 0.12, 0.20], fallbackComY: 0.0 },
  { slot: "UpperTorso", parent: "LowerTorso", kind: "spherical", coneDeg: 38, density: 1.4, fallbackHalf: [0.38, 0.38, 0.21], fallbackComY: 0.42 },
  { slot: "Head", parent: "UpperTorso", kind: "spherical", coneDeg: 42, density: 1.1, fallbackHalf: [0.24, 0.26, 0.24], fallbackComY: 0.28 },
  { slot: "LeftUpperArm", parent: "UpperTorso", kind: "spherical", coneDeg: 105, density: 1.0, fallbackHalf: [0.16, 0.18, 0.16], fallbackComY: -0.16 },
  { slot: "LeftLowerArm", parent: "LeftUpperArm", kind: "revolute_elbow", coneDeg: 95, density: 0.9, fallbackHalf: [0.15, 0.15, 0.15], fallbackComY: -0.14 },
  { slot: "LeftHand", parent: "LeftLowerArm", kind: "spherical", coneDeg: 35, density: 0.8, fallbackHalf: [0.13, 0.08, 0.13], fallbackComY: -0.05 },
  { slot: "RightUpperArm", parent: "UpperTorso", kind: "spherical", coneDeg: 105, density: 1.0, fallbackHalf: [0.16, 0.18, 0.16], fallbackComY: -0.16 },
  { slot: "RightLowerArm", parent: "RightUpperArm", kind: "revolute_elbow", coneDeg: 95, density: 0.9, fallbackHalf: [0.15, 0.15, 0.15], fallbackComY: -0.14 },
  { slot: "RightHand", parent: "RightLowerArm", kind: "spherical", coneDeg: 35, density: 0.8, fallbackHalf: [0.13, 0.08, 0.13], fallbackComY: -0.05 },
  { slot: "LeftUpperLeg", parent: "LowerTorso", kind: "spherical", coneDeg: 78, density: 1.2, fallbackHalf: [0.17, 0.19, 0.17], fallbackComY: -0.19 },
  { slot: "LeftLowerLeg", parent: "LeftUpperLeg", kind: "revolute_knee", coneDeg: 110, density: 1.1, fallbackHalf: [0.17, 0.21, 0.20], fallbackComY: -0.22 },
  { slot: "LeftFoot", parent: "LeftLowerLeg", kind: "spherical", coneDeg: 35, density: 0.9, fallbackHalf: [0.16, 0.08, 0.20], fallbackComY: -0.04 },
  { slot: "RightUpperLeg", parent: "LowerTorso", kind: "spherical", coneDeg: 78, density: 1.2, fallbackHalf: [0.17, 0.19, 0.17], fallbackComY: -0.19 },
  { slot: "RightLowerLeg", parent: "RightUpperLeg", kind: "revolute_knee", coneDeg: 110, density: 1.1, fallbackHalf: [0.17, 0.21, 0.20], fallbackComY: -0.22 },
  { slot: "RightFoot", parent: "RightLowerLeg", kind: "spherical", coneDeg: 35, density: 0.9, fallbackHalf: [0.16, 0.08, 0.20], fallbackComY: -0.04 },
];

/**
 * Measures meshes belonging directly to `boneNode` (stopping before child mapped joint pivots)
 * so ragdoll limb cuboids match each character's actual proportions without overlapping.
 */
function measureBoneOwnBounds(
  boneNode: THREE.Object3D,
  allBoneNodes: Set<THREE.Object3D>,
  fallbackHalf: [number, number, number],
  fallbackComY: number,
  rootScale: number,
): { comOffset: THREE.Vector3; halfExtents: [number, number, number] } {
  const bPos = new THREE.Vector3();
  const bQuat = new THREE.Quaternion();
  const bScale = new THREE.Vector3();
  boneNode.matrixWorld.decompose(bPos, bQuat, bScale);

  const metricFrame = new THREE.Matrix4().compose(bPos, bQuat, new THREE.Vector3(1, 1, 1));
  const invMetric = metricFrame.clone().invert();
  const relMat = new THREE.Matrix4();
  const localBox = new THREE.Box3();
  const v = new THREE.Vector3();
  let count = 0;

  const visitMeshOnly = (obj: THREE.Object3D, isRoot: boolean) => {
    if (!isRoot && allBoneNodes.has(obj)) return;
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const posAttr = m.geometry?.getAttribute("position");
      if (posAttr && posAttr.count > 0 && !/hair|bang|lock|eye|face/i.test(m.name || "")) {
        relMat.multiplyMatrices(invMetric, m.matrixWorld);
        for (let i = 0; i < posAttr.count; i += Math.max(1, Math.floor(posAttr.count / 64))) {
          v.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
          localBox.expandByPoint(v);
          count++;
        }
      }
    }
    for (const ch of obj.children) visitMeshOnly(ch, false);
  };

  visitMeshOnly(boneNode, true);

  if (count === 0 || localBox.isEmpty()) {
    return {
      comOffset: new THREE.Vector3(0, fallbackComY * rootScale, 0),
      halfExtents: [
        fallbackHalf[0] * rootScale,
        fallbackHalf[1] * rootScale,
        fallbackHalf[2] * rootScale,
      ],
    };
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  localBox.getSize(size);
  localBox.getCenter(center);
  return {
    comOffset: center,
    // Shrink slightly vs visual mesh so adjoining bevels do not collide or pop on entry
    halfExtents: [
      Math.max(0.05, size.x * 0.42),
      Math.max(0.05, size.y * 0.44),
      Math.max(0.05, size.z * 0.42),
    ],
  };
}

/**
 * Spawns connected per-limb Rapier dynamic rigid bodies + constrained impulse joints
 * preserving `rig`'s exact live world-space pose and linear/angular momentum.
 */
export function buildRapierRagdoll(
  world: RAPIER.World,
  actorId: string,
  rig: R15Rig,
  startedAt: number,
  config: CharacterPhysicsConfig = DEFAULT_CHARACTER_PHYSICS_CONFIG,
  opts: {
    initialVel?: [number, number, number];
    initialAngVel?: [number, number, number];
    strikeImpulse?: [number, number, number];
    strikeTargetSlot?: R15CanonicalSlot;
  } = {},
): ActiveRapierRagdoll {
  rig.root.updateMatrixWorld(true);
  const skeleton = mapR15RigJoints(rig);
  const rootScale = rig.root.scale.y || 1.0;

  const allNodes = new Set<THREE.Object3D>();
  for (const s of skeleton.presentSlots) {
    if (s === "HumanoidRootPart") continue;
    const n = skeleton.slots[s];
    if (n) allNodes.add(n);
  }

  // Ragdoll limbs collide with floors, walls, furniture, vehicles, dynamic props & active actors,
  // while disabling COL_GROUP_RAGDOLL self-collisions so limbs never explode against each other.
  const ragdollGroups = makeCollisionGroups(
    COL_GROUP_RAGDOLL,
    COL_MASK_ALL & ~COL_GROUP_RAGDOLL,
  );

  const bones = new Map<R15CanonicalSlot, RagdollBoneSpec>();
  const orderedSlots: R15CanonicalSlot[] = [];
  const joints: RAPIER.ImpulseJoint[] = [];

  const iv = opts.initialVel ?? [0, 0, 0];
  const av = opts.initialAngVel ?? [0, 0, 0];

  for (const cfg of LIMB_ORDER) {
    const node = skeleton.slots[cfg.slot];
    if (!node) continue;

    const bounds = measureBoneOwnBounds(node, allNodes, cfg.fallbackHalf, cfg.fallbackComY, rootScale);
    const jPos = new THREE.Vector3();
    const jQuat = new THREE.Quaternion();
    const jScale = new THREE.Vector3();
    node.matrixWorld.decompose(jPos, jQuat, jScale);

    const comWorld = jPos.clone().add(bounds.comOffset.clone().applyQuaternion(jQuat));

    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(comWorld.x, comWorld.y, comWorld.z)
      .setRotation({ x: jQuat.x, y: jQuat.y, z: jQuat.z, w: jQuat.w })
      .setCcdEnabled(true)
      .setLinearDamping(config.ragdollLinearDamping)
      .setAngularDamping(config.ragdollAngularDamping);

    const body = world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(
      bounds.halfExtents[0],
      bounds.halfExtents[1],
      bounds.halfExtents[2],
    )
      .setDensity(cfg.density)
      .setFriction(0.75)
      .setRestitution(0.12)
      .setCollisionGroups(ragdollGroups);
    const collider = world.createCollider(colDesc, body);

    body.setLinvel({ x: iv[0], y: iv[1], z: iv[2] }, true);
    body.setAngvel({ x: av[0], y: av[1], z: av[2] }, true);

    const restRelQuat = new THREE.Quaternion();
    if (cfg.parent && bones.has(cfg.parent)) {
      const pNode = bones.get(cfg.parent)!.node;
      const pQuat = new THREE.Quaternion();
      pNode.getWorldQuaternion(pQuat);
      restRelQuat.copy(pQuat).invert().multiply(jQuat);
    }

    bones.set(cfg.slot, {
      slot: cfg.slot,
      parentSlot: cfg.parent && bones.has(cfg.parent) ? cfg.parent : null,
      node,
      body,
      collider,
      comOffsetLocal: bounds.comOffset,
      halfExtents: bounds.halfExtents,
      restRelQuat,
      maxConeRad: (cfg.coneDeg * Math.PI) / 180,
    });
    orderedSlots.push(cfg.slot);

    // Connect joint to parent bone at child joint's world pivot
    if (cfg.parent && bones.has(cfg.parent)) {
      const parentSpec = bones.get(cfg.parent)!;
      const pWorldPos = parentSpec.body.translation();
      const pWorldRot = parentSpec.body.rotation();
      const pQuat = new THREE.Quaternion(pWorldRot.x, pWorldRot.y, pWorldRot.z, pWorldRot.w);
      const pPos = new THREE.Vector3(pWorldPos.x, pWorldPos.y, pWorldPos.z);

      const anchor1 = jPos.clone().sub(pPos).applyQuaternion(pQuat.clone().invert());
      const anchor2 = bounds.comOffset.clone().negate();

      let jointData: RAPIER.JointData;
      if (cfg.kind === "revolute_knee" || cfg.kind === "revolute_elbow") {
        jointData = RAPIER.JointData.revolute(
          { x: anchor1.x, y: anchor1.y, z: anchor1.z },
          { x: anchor2.x, y: anchor2.y, z: anchor2.z },
          { x: 1, y: 0, z: 0 },
        );
      } else {
        jointData = RAPIER.JointData.spherical(
          { x: anchor1.x, y: anchor1.y, z: anchor1.z },
          { x: anchor2.x, y: anchor2.y, z: anchor2.z },
        );
      }
      const joint = world.createImpulseJoint(jointData, parentSpec.body, body, true);
      joint.setContactsEnabled(false);

      if (cfg.kind === "revolute_knee") {
        (joint as RAPIER.RevoluteImpulseJoint).setLimits(0.0, 2.05);
      } else if (cfg.kind === "revolute_elbow") {
        (joint as RAPIER.RevoluteImpulseJoint).setLimits(-2.05, 0.05);
      }
      joints.push(joint);
    }
  }

  // Apply localized impact velocity impulse on the struck limb (`UpperTorso` default) using whole-body inertia
  if (opts.strikeImpulse) {
    const targetSlot = opts.strikeTargetSlot && bones.has(opts.strikeTargetSlot)
      ? opts.strikeTargetSlot
      : bones.has("UpperTorso")
        ? "UpperTorso"
        : "LowerTorso";
    const struck = bones.get(targetSlot);
    if (struck) {
      let totalMass = 0;
      for (const b of bones.values()) totalMass += b.body.mass();
      const effectiveMass = Math.max(8.0, totalMass * 0.75);
      const dv = new THREE.Vector3(
        opts.strikeImpulse[0] / effectiveMass,
        opts.strikeImpulse[1] / effectiveMass,
        opts.strikeImpulse[2] / effectiveMass,
      );
      if (dv.length() > 4.2) dv.setLength(4.2);
      const curV = struck.body.linvel();
      struck.body.setLinvel(
        {
          x: curV.x + dv.x,
          y: curV.y + dv.y,
          z: curV.z + dv.z,
        },
        true,
      );
    }
  }

  return {
    actorId,
    skeleton,
    bones,
    orderedSlots,
    joints,
    pelvisSlot: "LowerTorso",
    rootScaleY: rootScale,
    restPelvisY: rig.restPelvisY,
    startedAt,
    stableAccum: 0,
  };
}

/** Applies gentle anatomical swing-cone resistance to spherical ragdoll joints so limbs don't flip backward. */
export function enforceRagdollJointLimits(ragdoll: ActiveRapierRagdoll, dt: number) {
  for (const slot of ragdoll.orderedSlots) {
    const spec = ragdoll.bones.get(slot);
    if (!spec || !spec.parentSlot) continue;
    if (slot.endsWith("LowerLeg") || slot.endsWith("LowerArm")) continue; // revolute limits handle hinges natively

    const parent = ragdoll.bones.get(spec.parentSlot);
    if (!parent) continue;

    const pq = parent.body.rotation();
    const cq = spec.body.rotation();
    const qP = new THREE.Quaternion(pq.x, pq.y, pq.z, pq.w);
    const qC = new THREE.Quaternion(cq.x, cq.y, cq.z, cq.w);

    const curRel = qP.clone().invert().multiply(qC);
    const delta = spec.restRelQuat.clone().invert().multiply(curRel).normalize();
    if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);

    const sinHalf = Math.sqrt(Math.max(0, 1 - delta.w * delta.w));
    const angle = 2 * Math.atan2(sinHalf, THREE.MathUtils.clamp(delta.w, -1, 1));
    if (angle <= spec.maxConeRad || sinHalf < 1e-5) continue;

    const excess = angle - spec.maxConeRad;
    const worldAxis = new THREE.Vector3(delta.x / sinHalf, delta.y / sinHalf, delta.z / sinHalf)
      .applyQuaternion(qP)
      .normalize();

    const cav = spec.body.angvel();
    const push = Math.min(10.0, excess * 28.0 * dt * 60);
    spec.body.setAngvel(
      {
        x: cav.x * 0.85 - worldAxis.x * push,
        y: cav.y * 0.85 - worldAxis.y * push,
        z: cav.z * 0.85 - worldAxis.z * push,
      },
      true,
    );
  }
}

/** Reads simulated dynamic limb transforms and converts them cleanly into local R15 joint quaternions. */
export function captureRagdollPose(ragdoll: ActiveRapierRagdoll): BakedRagdollPose {
  const pelvis = ragdoll.bones.get(ragdoll.pelvisSlot)!;
  const pt = pelvis.body.translation();
  const pr = pelvis.body.rotation();
  const plv = pelvis.body.linvel();
  const pav = pelvis.body.angvel();

  const pQuat = new THREE.Quaternion(pr.x, pr.y, pr.z, pr.w);
  const pelvisPivotWorld = new THREE.Vector3(pt.x, pt.y, pt.z).sub(
    pelvis.comOffsetLocal.clone().applyQuaternion(pQuat),
  );

  // Align Three.js root position with identity root rotation so pelvis world pivot hits pelvisPivotWorld
  const rootPos: [number, number, number] = [
    pelvisPivotWorld.x,
    pelvisPivotWorld.y - ragdoll.restPelvisY * ragdoll.rootScaleY,
    pelvisPivotWorld.z,
  ];

  const limbLocalQuats: Partial<Record<R15CanonicalSlot, [number, number, number, number]>> = {};
  for (const slot of ragdoll.orderedSlots) {
    if (slot === ragdoll.pelvisSlot) continue;
    const spec = ragdoll.bones.get(slot);
    if (!spec || !spec.parentSlot) continue;
    const parent = ragdoll.bones.get(spec.parentSlot);
    if (!parent) continue;

    const pq = parent.body.rotation();
    const cq = spec.body.rotation();
    const qP = new THREE.Quaternion(pq.x, pq.y, pq.z, pq.w);
    const qC = new THREE.Quaternion(cq.x, cq.y, cq.z, cq.w);
    const qLoc = qP.invert().multiply(qC).normalize();
    limbLocalQuats[slot] = [qLoc.x, qLoc.y, qLoc.z, qLoc.w];
  }

  return {
    rootPos,
    rootQuat: [0, 0, 0, 1],
    pelvisQuat: [pQuat.x, pQuat.y, pQuat.z, pQuat.w],
    limbLocalQuats,
    pelvisWorldPos: [pelvisPivotWorld.x, pelvisPivotWorld.y, pelvisPivotWorld.z],
    pelvisLinVel: [plv.x, plv.y, plv.z],
    pelvisAngVel: [pav.x, pav.y, pav.z],
  };
}

/** Measures maximum linear and angular speed across all ragdoll limbs for recovery stability gating. */
export function measureRagdollSpeed(ragdoll: ActiveRapierRagdoll): { maxLin: number; maxAng: number } {
  let maxLin = 0;
  let maxAng = 0;
  for (const spec of ragdoll.bones.values()) {
    const lv = spec.body.linvel();
    const av = spec.body.angvel();
    maxLin = Math.max(maxLin, Math.hypot(lv.x, lv.y, lv.z));
    maxAng = Math.max(maxAng, Math.hypot(av.x, av.y, av.z));
  }
  return { maxLin, maxAng };
}

/** Finds deterministic static ground Y under fallen pelvis before blending back to standing. */
export function findRecoveryGroundY(
  world: RAPIER.World,
  x: number,
  y: number,
  z: number,
  fallbackY = 0,
): number {
  const ray = new RAPIER.Ray({ x, y: y + 1.2, z }, { x: 0, y: -1, z: 0 });
  const envMask = makeCollisionGroups(COL_GROUP_WORLD | COL_GROUP_OBSTACLE | COL_GROUP_PROP, COL_MASK_ALL);
  const hit = world.castRay(ray, 16.0, true, undefined, envMask);
  if (!hit) return fallbackY;
  return y + 1.2 - hit.toi;
}

/** Frees all dynamic bodies & joints when ragdoll ends cleanly upon recovery completion. */
export function destroyRapierRagdoll(world: RAPIER.World, ragdoll: ActiveRapierRagdoll) {
  for (const j of ragdoll.joints) {
    if (j.isValid()) world.removeImpulseJoint(j, true);
  }
  for (const spec of ragdoll.bones.values()) {
    world.removeRigidBody(spec.body);
  }
}

export function interpolateRagdollPose(a: BakedRagdollPose, b: BakedRagdollPose, t: number): BakedRagdollPose {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  const pA = new THREE.Quaternion(...a.pelvisQuat);
  const pB = new THREE.Quaternion(...b.pelvisQuat);
  pA.slerp(pB, u);

  const rA = new THREE.Quaternion(...a.rootQuat);
  const rB = new THREE.Quaternion(...b.rootQuat);
  rA.slerp(rB, u);

  const limbLocalQuats: Partial<Record<R15CanonicalSlot, [number, number, number, number]>> = {};
  for (const slot of Object.keys(a.limbLocalQuats) as R15CanonicalSlot[]) {
    const qa = a.limbLocalQuats[slot];
    const qb = b.limbLocalQuats[slot];
    if (qa && qb) {
      const q = new THREE.Quaternion(...qa).slerp(new THREE.Quaternion(...qb), u);
      limbLocalQuats[slot] = [q.x, q.y, q.z, q.w];
    } else if (qa ?? qb) {
      limbLocalQuats[slot] = qa ?? qb;
    }
  }

  return {
    rootPos: [
      THREE.MathUtils.lerp(a.rootPos[0], b.rootPos[0], u),
      THREE.MathUtils.lerp(a.rootPos[1], b.rootPos[1], u),
      THREE.MathUtils.lerp(a.rootPos[2], b.rootPos[2], u),
    ],
    rootQuat: [rA.x, rA.y, rA.z, rA.w],
    pelvisQuat: [pA.x, pA.y, pA.z, pA.w],
    limbLocalQuats,
    pelvisWorldPos: [
      THREE.MathUtils.lerp(a.pelvisWorldPos[0], b.pelvisWorldPos[0], u),
      THREE.MathUtils.lerp(a.pelvisWorldPos[1], b.pelvisWorldPos[1], u),
      THREE.MathUtils.lerp(a.pelvisWorldPos[2], b.pelvisWorldPos[2], u),
    ],
    pelvisLinVel: u < 0.5 ? a.pelvisLinVel : b.pelvisLinVel,
    pelvisAngVel: u < 0.5 ? a.pelvisAngVel : b.pelvisAngVel,
  };
}

/** Applies a ragdoll or recovery-blended pose cleanly onto an existing `R15Rig` (`Mode B` & `Mode C`). */
export function applyRagdollOrRecoveryPoseToRig(
  rig: R15Rig,
  mode: "ragdoll" | "recovering",
  ragdollPose: BakedRagdollPose,
  recoveryAlpha: number,
) {
  const skeleton = mapR15RigJoints(rig);
  if (mode === "ragdoll") {
    rig.root.position.set(ragdollPose.rootPos[0], ragdollPose.rootPos[1], ragdollPose.rootPos[2]);
    rig.root.quaternion.set(
      ragdollPose.rootQuat[0],
      ragdollPose.rootQuat[1],
      ragdollPose.rootQuat[2],
      ragdollPose.rootQuat[3],
    );
    rig.pelvis.position.set(0, rig.restPelvisY, 0);
    rig.pelvis.quaternion.set(
      ragdollPose.pelvisQuat[0],
      ragdollPose.pelvisQuat[1],
      ragdollPose.pelvisQuat[2],
      ragdollPose.pelvisQuat[3],
    );
    for (const [slot, qArr] of Object.entries(ragdollPose.limbLocalQuats) as Array<
      [R15CanonicalSlot, [number, number, number, number]]
    >) {
      const node = skeleton.slots[slot];
      if (node && qArr) node.quaternion.set(qArr[0], qArr[1], qArr[2], qArr[3]);
    }
    return;
  }

  // Mode C: `recoveryAlpha` runs `0 -> 1` (0 = frozen ragdoll end pose, 1 = procedural target pose already on rig!)
  const s = recoveryAlpha * recoveryAlpha * (3 - 2 * recoveryAlpha);
  const procRootPos = rig.root.position.clone();
  const procRootQuat = rig.root.quaternion.clone();
  const procPelvisQuat = rig.pelvis.quaternion.clone();

  const startRootPos = new THREE.Vector3(...ragdollPose.rootPos);
  const startRootQuat = new THREE.Quaternion(...ragdollPose.rootQuat);
  const startPelvisQuat = new THREE.Quaternion(...ragdollPose.pelvisQuat);

  // Subtle get-up crouch arc mid-recovery so knees/torso tuck cleanly rather than passing stiffly through ground
  const getupArc = Math.sin(s * Math.PI);
  const blendedRoot = new THREE.Vector3().lerpVectors(startRootPos, procRootPos, s);
  blendedRoot.y = Math.max(Math.min(startRootPos.y, procRootPos.y), blendedRoot.y - 0.14 * getupArc * (1 - s));

  rig.root.position.copy(blendedRoot);
  rig.root.quaternion.copy(startRootQuat.slerp(procRootQuat, s));
  rig.pelvis.position.set(0, rig.restPelvisY - 0.18 * getupArc, 0);
  rig.pelvis.quaternion.copy(startPelvisQuat.slerp(procPelvisQuat, s));

  for (const [slot, qArr] of Object.entries(ragdollPose.limbLocalQuats) as Array<
    [R15CanonicalSlot, [number, number, number, number]]
  >) {
    const node = skeleton.slots[slot];
    if (!node || !qArr) continue;
    const ragQ = new THREE.Quaternion(qArr[0], qArr[1], qArr[2], qArr[3]);
    const procQ = node.quaternion.clone();
    node.quaternion.copy(ragQ.slerp(procQ, s));
  }
}
