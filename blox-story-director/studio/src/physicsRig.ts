import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import type { R15Rig } from "./characterAnim";
import {
  COL_GROUP_ACTOR,
  COL_GROUP_OBSTACLE,
  COL_GROUP_PROP,
  COL_GROUP_WORLD,
  COL_MASK_ALL,
  addStaticEnvCollidersToWorld,
  makeCollisionGroups,
  type StaticEnvColliderSpec,
} from "./envColliders";
import {
  DEFAULT_HAND_OFFSET,
  computeBallisticThrowVelocity,
  computeHandGripWorldTransform,
  type BakedObjectSample,
  type DynamicObjectSpec,
  type HandSide,
  type ObjectActionEvent,
  type ObjectMode,
  type ObjectTimelineAction,
} from "./objectPhysics";
import {
  DEFAULT_CHARACTER_PHYSICS_CONFIG,
  applyReactionPoseOverlay,
  canTransitionCharacterState,
  classifyImpactDirection,
  computeJumpImpulseFromHeight,
  type ActorPhysicsTrigger,
  type CharacterAnimationMode,
  type CharacterImpactRecord,
  type CharacterPhysicsConfig,
  type CharacterPhysicsState,
  type ImpactDirection,
} from "./characterPhysics";
import {
  applyRagdollOrRecoveryPoseToRig,
  buildRapierRagdoll,
  captureRagdollPose,
  destroyRapierRagdoll,
  enforceRagdollJointLimits,
  findRecoveryGroundY,
  interpolateRagdollPose,
  measureRagdollSpeed,
  type ActiveRapierRagdoll,
  type BakedRagdollPose,
} from "./ragdollRig";

export type BakedTransform = {
  pos: [number, number, number];
  quat: [number, number, number, number];
};

export type RapierPropSpec = {
  id: string;
  halfExtents: [number, number, number];
  pos: [number, number, number];
  vel?: [number, number, number];
  angVel?: [number, number, number];
  density?: number;
  restitution?: number;
  friction?: number;
  activateAt?: number;
};

export type RapierTimelineBake = {
  duration: number;
  fps: number;
  sample: (id: string, t: number, obj?: THREE.Object3D) => BakedTransform | null;
};

let rapierInitPromise: Promise<void> | null = null;

/** Initializes the @dimforge/rapier3d-compat WASM runtime once per tab cleanly. */
export function ensureRapierReady(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init();
  }
  return rapierInitPromise;
}

/**
 * Deterministically pre-simulates rigid-body drops, knockbacks, and clutter collisions
 * across [0..duration] so parallel Remotion Chromium workers read identical physics at any frame `t`.
 */
export async function createRapierTimelineBake(opts: {
  duration: number;
  fps?: number;
  floorY?: number;
  boxes?: Array<{ pos: [number, number, number]; halfExtents: [number, number, number] }>;
  props: RapierPropSpec[];
}): Promise<RapierTimelineBake> {
  await ensureRapierReady();
  const fps = opts.fps ?? 30;
  const totalFrames = Math.ceil(opts.duration * fps) + 2;
  const subSteps = 2; // 60 Hz internal step when fps = 30

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / (fps * subSteps);

  // Static ground plane
  const floorDesc = RAPIER.ColliderDesc.cuboid(120, 0.25, 120).setTranslation(0, (opts.floorY ?? 0) - 0.25, 0);
  world.createCollider(floorDesc);

  for (const b of opts.boxes ?? []) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.halfExtents[0], b.halfExtents[1], b.halfExtents[2]).setTranslation(
        b.pos[0],
        b.pos[1],
        b.pos[2],
      ),
    );
  }

  const bodies = new Map<string, { spec: RapierPropSpec; body: RAPIER.RigidBody; active: boolean }>();
  const tracks = new Map<string, BakedTransform[]>();

  for (const spec of opts.props) {
    const startActive = (spec.activateAt ?? 0) <= 0;
    const rbDesc = startActive ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.kinematicPositionBased();
    rbDesc.setTranslation(spec.pos[0], spec.pos[1], spec.pos[2]);
    if (startActive && spec.vel) rbDesc.setLinvel(spec.vel[0], spec.vel[1], spec.vel[2]);
    if (startActive && spec.angVel) rbDesc.setAngvel({ x: spec.angVel[0], y: spec.angVel[1], z: spec.angVel[2] });
    const body = world.createRigidBody(rbDesc);

    const col = RAPIER.ColliderDesc.cuboid(spec.halfExtents[0], spec.halfExtents[1], spec.halfExtents[2])
      .setDensity(spec.density ?? 1.2)
      .setRestitution(spec.restitution ?? 0.25)
      .setFriction(spec.friction ?? 0.68);
    world.createCollider(col, body);
    bodies.set(spec.id, { spec, body, active: startActive });
    tracks.set(spec.id, []);
  }

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    for (const entry of bodies.values()) {
      if (!entry.active && t >= (entry.spec.activateAt ?? 0)) {
        entry.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        if (entry.spec.vel) entry.body.setLinvel({ x: entry.spec.vel[0], y: entry.spec.vel[1], z: entry.spec.vel[2] }, true);
        if (entry.spec.angVel) entry.body.setAngvel({ x: entry.spec.angVel[0], y: entry.spec.angVel[1], z: entry.spec.angVel[2] }, true);
        entry.active = true;
      }
      const p = entry.body.translation();
      const r = entry.body.rotation();
      tracks.get(entry.spec.id)!.push({
        pos: [p.x, p.y, p.z],
        quat: [r.x, r.y, r.z, r.w],
      });
    }
    for (let s = 0; s < subSteps; s++) world.step();
  }

  return {
    duration: opts.duration,
    fps,
    sample(id: string, t: number, obj?: THREE.Object3D): BakedTransform | null {
      const arr = tracks.get(id);
      if (!arr || arr.length === 0) return null;
      const idxF = THREE.MathUtils.clamp(t * fps, 0, arr.length - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(arr.length - 1, i0 + 1);
      const a = idxF - i0;
      const f0 = arr[i0];
      const f1 = arr[i1];
      const pos: [number, number, number] = [
        THREE.MathUtils.lerp(f0.pos[0], f1.pos[0], a),
        THREE.MathUtils.lerp(f0.pos[1], f1.pos[1], a),
        THREE.MathUtils.lerp(f0.pos[2], f1.pos[2], a),
      ];
      const q0 = new THREE.Quaternion(...f0.quat);
      const q1 = new THREE.Quaternion(...f1.quat);
      q0.slerp(q1, a);
      const quat: [number, number, number, number] = [q0.x, q0.y, q0.z, q0.w];
      if (obj) {
        obj.position.set(pos[0], pos[1], pos[2]);
        obj.quaternion.copy(q0);
      }
      return { pos, quat };
    },
  };
}

/**
 * Deterministic spring-damped secondary motion for hair strands, scarves, hoods,
 * and head impact recoil (`independent of frame-render order`).
 */
export function applySecondaryHairAndHeadSpring(
  rigRoot: THREE.Object3D,
  t: number,
  opts: { walkSpeed?: number; impactTime?: number; impactPitch?: number; windAmp?: number } = {},
) {
  const spd = opts.walkSpeed ?? 0;
  const wind = opts.windAmp ?? 0.025;
  let impactTilt = 0;
  if (opts.impactTime !== undefined) {
    const dt = t - opts.impactTime;
    if (dt >= 0 && dt < 0.65) {
      impactTilt = Math.sin(dt * 18.0) * Math.exp(-dt * 6.5) * (opts.impactPitch ?? 0.24);
    }
  }
  const bounce = Math.sin(t * (spd > 0.1 ? 9.5 : 2.3)) * (spd > 0.1 ? 0.055 : wind);
  rigRoot.traverse((o) => {
    if (/Bang_|HairLock|WaveLock|Ponytail|Pigtail/i.test(o.name)) {
      if (o.userData.__restRotX === undefined) {
        o.userData.__restRotX = o.rotation.x;
        o.userData.__restRotZ = o.rotation.z;
      }
      o.rotation.x = (o.userData.__restRotX as number) + bounce + impactTilt * 0.85;
      o.rotation.z = (o.userData.__restRotZ as number) + Math.cos(t * 2.1 + o.position.x * 3.0) * wind * 0.6;
    }
  });
}

export type ActorStepIntent = {
  /** Desired XZ world destination toward which the actor steers cleanly around/along obstacles. */
  targetXZ?: [number, number];
  /** Desired movement speed in m/s when steering toward `targetXZ` (default 2.0). */
  speed?: number;
  /** Explicit world XZ velocity in m/s (overrides `targetXZ` if set). */
  velXZ?: [number, number];
  /** Optional instantaneous upward jump velocity in m/s when grounded. */
  jumpVel?: number;
  /** Optional target jump height in meters (converted cleanly via `sqrt(2*|g|*h)` when grounded). */
  jumpHeight?: number;
  /** Optional fixed facing yaw (radians); when omitted, smoothly tracks actual horizontal motion. */
  faceYaw?: number;
  /** Hard teleport placement at a beat cut (resets capsule position & vertical velocity cleanly). */
  teleportTo?: [number, number, number];
};

export type ActorPhysicsSpec = {
  id: string;
  startPos: [number, number, number];
  startYaw?: number;
  radius?: number;
  height?: number;
  stepHeight?: number;
  stepMinWidth?: number;
  snapToGround?: number;
  maxSlopeDeg?: number;
  /** Optional bound R15 rig + pose evaluator so Phase 2 hand attachments & Phase 3 ragdoll/recovery track `R15Rig` accurately. */
  rig?: R15Rig;
  evaluatePose?: (rig: R15Rig, t: number, sample: BakedActorSample) => void;
  /** Optional Phase 3 per-character physics tuning overrides. */
  physicsConfig?: Partial<CharacterPhysicsConfig>;
  /** Optional scripted Phase 3 triggers (`impact`, `ragdoll`, `recover`). */
  triggers?: ActorPhysicsTrigger[];
  /** Evaluated deterministically at every 60 Hz substep during pre-bake. */
  getIntent: (t: number, currentPos: [number, number, number], grounded: boolean) => ActorStepIntent;
};

export type BakedActorSample = {
  pos: [number, number, number];
  yaw: number;
  grounded: boolean;
  speed: number;
  blocked: boolean;
  collisions: string[];
  // Phase 3 Character Physics Telemetry & Ragdoll/Recovery Blend Data
  state: CharacterPhysicsState;
  mode: CharacterAnimationMode;
  vy: number;
  fallDistance: number;
  fallDuration: number;
  lastImpactSeverity: number;
  impactDirection: ImpactDirection;
  stateElapsed: number;
  recoveryAlpha: number;
  ragdollPose?: BakedRagdollPose;
};

export type ScenePhysicsBake = {
  duration: number;
  fps: number;
  sampleProp: (id: string, t: number, obj?: THREE.Object3D) => BakedTransform | null;
  sampleActor: (id: string, t: number, rig?: R15Rig) => BakedActorSample | null;
  sampleObject: (id: string, t: number, obj?: THREE.Object3D) => BakedObjectSample | null;
  /** Raw sampled actor track (`30 fps`) useful for deterministic repeatability tests. */
  getActorTrack: (id: string) => ReadonlyArray<BakedActorSample>;
  /** Raw sampled object track (`30 fps`) useful for deterministic repeatability tests. */
  getObjectTrack: (id: string) => ReadonlyArray<BakedObjectSample>;
  /** Chronological log of attach, drop, throw, release, and catch outcomes (distances, release speeds, failures). */
  getObjectEvents: (id?: string) => ReadonlyArray<ObjectActionEvent>;
  /** Chronological log of Phase 3 impact detections, knockbacks, stumbles, and ragdoll triggers. */
  getImpactEvents: (actorId?: string) => ReadonlyArray<CharacterImpactRecord>;
};

/**
 * Applies a sampled Phase 3 actor state cleanly onto `rig` without animation/physics conflicts:
 * - Mode A (`procedural`): sets root pos/yaw, calls `evaluateProceduralPose`, and overlays stumble/jump/landing cues.
 * - Mode B (`ragdoll`): writes simulated per-limb Rapier physics transforms directly onto `rig`.
 * - Mode C (`recovering`): evaluates upright procedural pose, then blends smoothly from ragdoll end snapshot.
 */
export function applyCharacterPhysicsToRig(
  rig: R15Rig,
  sample: BakedActorSample,
  t: number,
  evaluateProceduralPose: (rig: R15Rig, t: number, sample: BakedActorSample) => void,
) {
  if (sample.mode === "ragdoll" && sample.ragdollPose) {
    applyRagdollOrRecoveryPoseToRig(rig, "ragdoll", sample.ragdollPose, 0);
    return;
  }

  rig.root.position.set(sample.pos[0], sample.pos[1], sample.pos[2]);
  rig.root.rotation.set(0, sample.yaw, 0);
  evaluateProceduralPose(rig, t, sample);

  if (sample.mode === "recovering" && sample.ragdollPose) {
    applyRagdollOrRecoveryPoseToRig(rig, "recovering", sample.ragdollPose, sample.recoveryAlpha);
    return;
  }

  applyReactionPoseOverlay(
    rig,
    sample.state,
    sample.stateElapsed,
    sample.impactDirection,
    sample.lastImpactSeverity,
  );
}

function lerpAngleShortest(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

const COL_MASK_NO_ACTORS = COL_GROUP_WORLD | COL_GROUP_OBSTACLE | COL_GROUP_PROP;

type TrackedHandKinematics = {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  linVel: THREE.Vector3;
  angVel: THREE.Vector3;
  valid: boolean;
};

function computeQuatAngularVel(
  prevQ: THREE.Quaternion,
  curQ: THREE.Quaternion,
  dt: number,
  out: THREE.Vector3,
) {
  const deltaQ = curQ.clone().multiply(prevQ.clone().invert()).normalize();
  if (deltaQ.w < 0) deltaQ.set(-deltaQ.x, -deltaQ.y, -deltaQ.z, -deltaQ.w);
  const sinHalf = Math.sqrt(Math.max(0, 1 - deltaQ.w * deltaQ.w));
  if (sinHalf < 1e-5 || dt <= 1e-6) {
    out.set(0, 0, 0);
    return;
  }
  const angle = 2 * Math.atan2(sinHalf, THREE.MathUtils.clamp(deltaQ.w, -1, 1));
  const rate = Math.min(20, angle / dt) / sinHalf;
  out.set(deltaQ.x * rate, deltaQ.y * rate, deltaQ.z * rate);
}

/**
 * Deterministic pre-baked Phase 1 + Phase 2 physics simulator:
 * - Combines validated static environment colliders (`floor`, `wall`, `stairs`, `furniture`, `vehicle`),
 *   `KinematicCharacterController` actor capsules, rigid-body props, and Phase 2 hand-held/thrown/caught objects.
 * - Steps identically at `60 Hz` substeps during setup and stores `fps` (`30 Hz`) snapshots so
 *   parallel Remotion Chromium workers read identical, jitter-free transforms at any `t`.
 */
export async function createScenePhysicsBake(opts: {
  duration: number;
  fps?: number;
  subSteps?: number;
  floorY?: number;
  envColliders?: StaticEnvColliderSpec[];
  props?: RapierPropSpec[];
  actors?: ActorPhysicsSpec[];
  objects?: DynamicObjectSpec[];
}): Promise<ScenePhysicsBake> {
  await ensureRapierReady();
  const fps = opts.fps ?? 30;
  const subSteps = opts.subSteps ?? 2;
  const totalFrames = Math.ceil(opts.duration * fps) + 2;
  const dt = 1 / (fps * subSteps);

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = dt;

  // Fallback infinite safety floor only below scene so characters never fall infinitely if outside set bounds
  const safetyFloorY = (opts.floorY ?? 0) - 0.5;
  const safetyFloor = RAPIER.ColliderDesc.cuboid(250, 0.25, 250)
    .setTranslation(0, safetyFloorY - 0.25, 0)
    .setFriction(0.75);
  world.createCollider(safetyFloor);

  const envByHandle = addStaticEnvCollidersToWorld(world, opts.envColliders ?? []);

  // Optional dynamic props
  const propBodies = new Map<string, { spec: RapierPropSpec; body: RAPIER.RigidBody; active: boolean }>();
  const propTracks = new Map<string, BakedTransform[]>();
  for (const spec of opts.props ?? []) {
    const startActive = (spec.activateAt ?? 0) <= 0;
    const rbDesc = startActive ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.kinematicPositionBased();
    rbDesc.setTranslation(spec.pos[0], spec.pos[1], spec.pos[2]);
    if (startActive && spec.vel) rbDesc.setLinvel(spec.vel[0], spec.vel[1], spec.vel[2]);
    if (startActive && spec.angVel) rbDesc.setAngvel({ x: spec.angVel[0], y: spec.angVel[1], z: spec.angVel[2] });
    const body = world.createRigidBody(rbDesc);

    const col = RAPIER.ColliderDesc.cuboid(spec.halfExtents[0], spec.halfExtents[1], spec.halfExtents[2])
      .setDensity(spec.density ?? 1.2)
      .setRestitution(spec.restitution ?? 0.25)
      .setFriction(spec.friction ?? 0.68)
      .setCollisionGroups(makeCollisionGroups(COL_GROUP_PROP, COL_MASK_ALL));
    world.createCollider(col, body);
    propBodies.set(spec.id, { spec, body, active: startActive });
    propTracks.set(spec.id, []);
  }

  // Deterministic character capsule controllers + Phase 3 state machine, impact & ragdoll tracking
  const actorStates: Array<{
    spec: ActorPhysicsSpec;
    cfg: CharacterPhysicsConfig;
    triggers: ActorPhysicsTrigger[];
    nextTriggerIdx: number;
    body: RAPIER.RigidBody;
    collider: RAPIER.Collider;
    controller: RAPIER.KinematicCharacterController;
    radius: number;
    height: number;
    centerToFeet: number;
    vy: number;
    yaw: number;
    grounded: boolean;
    lastSpeed: number;
    lastVx: number;
    lastVz: number;
    blocked: boolean;
    collisions: string[];
    hands: Record<HandSide, TrackedHandKinematics>;
    // Phase 3 fields
    state: CharacterPhysicsState;
    mode: CharacterAnimationMode;
    stateElapsed: number;
    knockbackVel: THREE.Vector3;
    fallDistance: number;
    fallDuration: number;
    peakFallVy: number;
    lastImpactSeverity: number;
    impactDirection: ImpactDirection;
    ragdoll: ActiveRapierRagdoll | null;
    lastRagdollPose: BakedRagdollPose | undefined;
    recoverySnapshot: BakedRagdollPose | null;
    recoveryStartTime: number;
    recoveryDuration: number;
    recoveryAlpha: number;
    lastObjectHitTimes: Map<string, number>;
  }> = [];
  const actorTracks = new Map<string, BakedActorSample[]>();
  const impactEvents: CharacterImpactRecord[] = [];

  const makeEmptyHand = (): TrackedHandKinematics => ({
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    linVel: new THREE.Vector3(),
    angVel: new THREE.Vector3(),
    valid: false,
  });

  const controllerOffset = 0.01;
  for (const spec of opts.actors ?? []) {
    const cfg: CharacterPhysicsConfig = {
      ...DEFAULT_CHARACTER_PHYSICS_CONFIG,
      ...(spec.physicsConfig ?? {}),
    };
    const radius = spec.radius ?? 0.36;
    const height = spec.height ?? 1.58;
    const halfHeight = Math.max(0.12, height * 0.5 - radius);
    const centerToBottom = halfHeight + radius;
    const centerToFeet = centerToBottom + controllerOffset * 0.5;

    const rbDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spec.startPos[0],
      spec.startPos[1] + centerToFeet,
      spec.startPos[2],
    );
    const body = world.createRigidBody(rbDesc);
    const collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeight, radius)
        .setFriction(0.0)
        .setRestitution(0.0)
        .setCollisionGroups(makeCollisionGroups(COL_GROUP_ACTOR, COL_MASK_ALL)),
      body,
    );

    const controller = world.createCharacterController(controllerOffset);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setSlideEnabled(true);
    controller.setMaxSlopeClimbAngle(((spec.maxSlopeDeg ?? 48) * Math.PI) / 180);
    controller.setMinSlopeSlideAngle(((spec.maxSlopeDeg ?? 48) + 4) * (Math.PI / 180));
    controller.enableAutostep(spec.stepHeight ?? 0.34, spec.stepMinWidth ?? 0.12, false);
    controller.enableSnapToGround(spec.snapToGround ?? cfg.groundDetectionDistance);

    const sortedTriggers = [...(spec.triggers ?? [])].sort((a, b) => a.at - b.at);
    actorStates.push({
      spec,
      cfg,
      triggers: sortedTriggers,
      nextTriggerIdx: 0,
      body,
      collider,
      controller,
      radius,
      height,
      centerToFeet,
      vy: 0,
      yaw: spec.startYaw ?? 0,
      grounded: true,
      lastSpeed: 0,
      lastVx: 0,
      lastVz: 0,
      blocked: false,
      collisions: [],
      hands: { left: makeEmptyHand(), right: makeEmptyHand() },
      state: "idle",
      mode: "procedural",
      stateElapsed: 0,
      knockbackVel: new THREE.Vector3(),
      fallDistance: 0,
      fallDuration: 0,
      peakFallVy: 0,
      lastImpactSeverity: 0,
      impactDirection: "front",
      ragdoll: null,
      lastRagdollPose: undefined,
      recoverySnapshot: null,
      recoveryStartTime: 0,
      recoveryDuration: cfg.recoveryDuration,
      recoveryAlpha: 0,
      lastObjectHitTimes: new Map(),
    });
    actorTracks.set(spec.id, []);
  }

  const actorById = new Map(actorStates.map((a) => [a.spec.id, a]));

  const buildSampleSnapshot = (st: (typeof actorStates)[number]): BakedActorSample => {
    const p = st.body.translation();
    const feetPos: [number, number, number] =
      st.mode === "ragdoll" && st.lastRagdollPose
        ? [...st.lastRagdollPose.rootPos]
        : [p.x, p.y - st.centerToFeet, p.z];
    return {
      pos: feetPos,
      yaw: st.yaw,
      grounded: st.grounded,
      speed: st.lastSpeed,
      blocked: st.blocked,
      collisions: [...st.collisions],
      state: st.state,
      mode: st.mode,
      vy: st.vy,
      fallDistance: st.fallDistance,
      fallDuration: st.fallDuration,
      lastImpactSeverity: st.lastImpactSeverity,
      impactDirection: st.impactDirection,
      stateElapsed: st.stateElapsed,
      recoveryAlpha: st.recoveryAlpha,
      ragdollPose: st.lastRagdollPose,
    };
  };

  const updateActorHands = (
    st: (typeof actorStates)[number],
    tSample: number,
    resetVelocity: boolean,
  ) => {
    if (!st.spec.rig || !st.spec.evaluatePose || st.mode !== "procedural") return;
    const p = st.body.translation();
    const feetPos: [number, number, number] = [p.x, p.y - st.centerToFeet, p.z];
    st.spec.rig.root.position.set(feetPos[0], feetPos[1], feetPos[2]);
    st.spec.rig.root.rotation.set(0, st.yaw, 0);
    st.spec.evaluatePose(st.spec.rig, tSample, buildSampleSnapshot(st));
    st.spec.rig.root.updateMatrixWorld(true);

    for (const side of ["left", "right"] as const) {
      const node = side === "left" ? st.spec.rig.handL : st.spec.rig.handR;
      const hk = st.hands[side];
      if (!node) continue;
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      node.getWorldPosition(wp);
      node.getWorldQuaternion(wq);
      if (!hk.valid || resetVelocity || dt <= 1e-6) {
        hk.linVel.set(0, 0, 0);
        hk.angVel.set(0, 0, 0);
      } else {
        hk.linVel.copy(wp).sub(hk.pos).divideScalar(dt);
        if (hk.linVel.length() > 22) hk.linVel.setLength(22);
        computeQuatAngularVel(hk.quat, wq, dt, hk.angVel);
      }
      hk.pos.copy(wp);
      hk.quat.copy(wq);
      hk.valid = true;
    }
  };

  // Phase 2 Dynamic & Hand-Held Object Bodies
  type ObjectSimState = {
    spec: DynamicObjectSpec;
    actions: ObjectTimelineAction[];
    nextActionIdx: number;
    body: RAPIER.RigidBody;
    collider: RAPIER.Collider;
    mode: ObjectMode;
    holder: {
      actorId: string;
      hand: HandSide;
      offset: [number, number, number];
      rotEuler: [number, number, number];
    } | null;
    blend: {
      startTime: number;
      duration: number;
      startPos: THREE.Vector3;
      startQuat: THREE.Quaternion;
    } | null;
    ignoreActorsUntil: number;
  };

  const objectStates: ObjectSimState[] = [];
  const objectTracks = new Map<string, BakedObjectSample[]>();
  const objectEvents: ObjectActionEvent[] = [];
  const heldColliderHandles = new Set<number>();

  const makeColliderDescForObject = (spec: DynamicObjectSpec, groups: number): RAPIER.ColliderDesc => {
    const hx = spec.halfExtents[0];
    const hy = spec.halfExtents[1];
    const hz = spec.halfExtents[2];
    const shape = spec.shape ?? "cuboid";
    const colDesc =
      shape === "ball"
        ? RAPIER.ColliderDesc.ball(Math.max(0.02, hx))
        : shape === "capsule"
          ? RAPIER.ColliderDesc.capsule(Math.max(0.02, hy), Math.max(0.02, hx))
          : RAPIER.ColliderDesc.cuboid(Math.max(0.02, hx), Math.max(0.02, hy), Math.max(0.02, hz));

    return colDesc
      .setDensity(spec.density ?? 1.2)
      .setFriction(spec.friction ?? 0.65)
      .setRestitution(spec.restitution ?? 0.25)
      .setCollisionGroups(groups);
  };

  const createObjectBodyAndCollider = (
    spec: DynamicObjectSpec,
    isDynamic: boolean,
    pos: { x: number; y: number; z: number },
    rot: { x: number; y: number; z: number; w: number },
    linVel: { x: number; y: number; z: number },
    angVel: { x: number; y: number; z: number },
    groups: number,
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } => {
    const rbDesc = (
      isDynamic ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.kinematicPositionBased()
    )
      .setTranslation(pos.x, pos.y, pos.z)
      .setRotation(rot)
      .setCcdEnabled(spec.ccd ?? true)
      .setLinearDamping(spec.linearDamping ?? 0.04)
      .setAngularDamping(spec.angularDamping ?? 0.08);
    if (isDynamic) {
      rbDesc.setLinvel(linVel.x, linVel.y, linVel.z).setAngvel(angVel);
    }
    const body = world.createRigidBody(rbDesc);
    const collider = world.createCollider(makeColliderDescForObject(spec, groups), body);
    return { body, collider };
  };

  for (const spec of opts.objects ?? []) {
    const initPos = { x: spec.initialPos[0], y: spec.initialPos[1], z: spec.initialPos[2] };
    const initRot = spec.initialQuat
      ? { x: spec.initialQuat[0], y: spec.initialQuat[1], z: spec.initialQuat[2], w: spec.initialQuat[3] }
      : { x: 0, y: 0, z: 0, w: 1 };
    const initLv = spec.initialVel
      ? { x: spec.initialVel[0], y: spec.initialVel[1], z: spec.initialVel[2] }
      : { x: 0, y: 0, z: 0 };
    const initAv = spec.initialAngVel
      ? { x: spec.initialAngVel[0], y: spec.initialAngVel[1], z: spec.initialAngVel[2] }
      : { x: 0, y: 0, z: 0 };

    const { body, collider } = createObjectBodyAndCollider(
      spec,
      true,
      initPos,
      initRot,
      initLv,
      initAv,
      makeCollisionGroups(COL_GROUP_PROP, COL_MASK_ALL),
    );

    const sortedActions = [...(spec.actions ?? [])].sort((a, b) => a.at - b.at);
    objectStates.push({
      spec,
      actions: sortedActions,
      nextActionIdx: 0,
      body,
      collider,
      mode: "dynamic",
      holder: null,
      blend: null,
      ignoreActorsUntil: -1,
    });
    objectTracks.set(spec.id, []);
  }

  const resolveGripTarget = (
    actorId: string,
    hand: HandSide,
    offset: [number, number, number],
    rotEuler: [number, number, number],
  ): { pos: THREE.Vector3; quat: THREE.Quaternion; handKin: TrackedHandKinematics } | null => {
    const holderActor = actorById.get(actorId);
    if (!holderActor?.spec.rig) return null;
    const tr = computeHandGripWorldTransform(holderActor.spec.rig, hand, offset, rotEuler);
    if (!tr) return null;
    return { pos: tr.pos, quat: tr.quat, handKin: holderActor.hands[hand] };
  };

  const applyObjectKinematicPose = (ost: ObjectSimState, tNow: number) => {
    if (!ost.holder) return;
    const grip = resolveGripTarget(ost.holder.actorId, ost.holder.hand, ost.holder.offset, ost.holder.rotEuler);
    if (!grip) return;

    let finalPos = grip.pos;
    let finalQuat = grip.quat;
    if (ost.blend) {
      const u = THREE.MathUtils.clamp((tNow - ost.blend.startTime) / Math.max(0.001, ost.blend.duration), 0, 1);
      const s = u * u * (3 - 2 * u);
      finalPos = new THREE.Vector3().lerpVectors(ost.blend.startPos, grip.pos, s);
      finalQuat = new THREE.Quaternion().slerpQuaternions(ost.blend.startQuat, grip.quat, s);
      if (u >= 1) {
        ost.blend = null;
        ost.mode = "held";
      } else {
        ost.mode = "blending";
      }
    } else {
      ost.mode = "held";
    }

    ost.body.setTranslation({ x: finalPos.x, y: finalPos.y, z: finalPos.z }, true);
    ost.body.setRotation({ x: finalQuat.x, y: finalQuat.y, z: finalQuat.z, w: finalQuat.w }, true);
  };

  const processObjectActionsAt = (ost: ObjectSimState, tNow: number) => {
    while (ost.nextActionIdx < ost.actions.length && ost.actions[ost.nextActionIdx].at <= tNow + 1e-6) {
      const act = ost.actions[ost.nextActionIdx++];
      const curP = ost.body.translation();
      const curQ = ost.body.rotation();
      const curPosVec = new THREE.Vector3(curP.x, curP.y, curP.z);
      const curQuatObj = new THREE.Quaternion(curQ.x, curQ.y, curQ.z, curQ.w);

      if (act.kind === "attach") {
        const off = act.offset ?? DEFAULT_HAND_OFFSET;
        const rot = act.rotEuler ?? [0, 0, 0];
        const target = resolveGripTarget(act.actorId, act.hand, off, rot);
        if (!target) {
          objectEvents.push({
            objectId: ost.spec.id,
            action: "attach",
            at: act.at,
            succeeded: false,
            reason: `missing_rig_or_hand:${act.actorId}.${act.hand}`,
          });
          continue;
        }
        const dist = curPosVec.distanceTo(target.pos);
        const maxReach = act.maxReachDistance ?? 1.25;
        if (act.at > 0 && ost.mode === "dynamic" && dist > maxReach) {
          objectEvents.push({
            objectId: ost.spec.id,
            action: "attach",
            at: act.at,
            succeeded: false,
            distanceM: +dist.toFixed(4),
            reason: "out_of_reach",
          });
          continue;
        }
        // Rebuild as clean kinematic body in Rapier 0.12.0 so IslandManager state stays valid across transitions
        heldColliderHandles.delete(ost.collider.handle);
        handleLabelMap.delete(ost.collider.handle);
        world.removeRigidBody(ost.body);
        const rebuilt = createObjectBodyAndCollider(
          ost.spec,
          false,
          curP,
          curQ,
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 0 },
          makeCollisionGroups(COL_GROUP_PROP, 0),
        );
        ost.body = rebuilt.body;
        ost.collider = rebuilt.collider;
        handleLabelMap.set(ost.collider.handle, `object:${ost.spec.id}`);
        heldColliderHandles.add(ost.collider.handle);
        ost.holder = { actorId: act.actorId, hand: act.hand, offset: off, rotEuler: rot };
        const blendDur = act.at <= 0 ? 0 : (act.blendDuration ?? 0.12);
        if (blendDur > 0 && dist > 0.005) {
          ost.blend = { startTime: tNow, duration: blendDur, startPos: curPosVec, startQuat: curQuatObj };
          ost.mode = "blending";
        } else {
          ost.blend = null;
          ost.mode = "held";
        }
        applyObjectKinematicPose(ost, tNow);
        objectEvents.push({
          objectId: ost.spec.id,
          action: "attach",
          at: act.at,
          succeeded: true,
          distanceM: +dist.toFixed(4),
        });
      } else if (act.kind === "catch") {
        const off = act.offset ?? DEFAULT_HAND_OFFSET;
        const rot = act.rotEuler ?? [0, 0, 0];
        const target = resolveGripTarget(act.actorId, act.hand, off, rot);
        if (!target) {
          objectEvents.push({
            objectId: ost.spec.id,
            action: "catch",
            at: act.at,
            succeeded: false,
            reason: `missing_rig_or_hand:${act.actorId}.${act.hand}`,
          });
          continue;
        }
        const dist = curPosVec.distanceTo(target.pos);
        const maxCatch = act.maxCatchDistance ?? 1.20;
        if (dist > maxCatch) {
          objectEvents.push({
            objectId: ost.spec.id,
            action: "catch",
            at: act.at,
            succeeded: false,
            distanceM: +dist.toFixed(4),
            reason: `exceeds_maxCatchDistance_${maxCatch.toFixed(2)}`,
          });
          continue;
        }
        // Rebuild as clean kinematic body in Rapier 0.12.0 so IslandManager state stays valid across transitions
        heldColliderHandles.delete(ost.collider.handle);
        handleLabelMap.delete(ost.collider.handle);
        world.removeRigidBody(ost.body);
        const rebuilt = createObjectBodyAndCollider(
          ost.spec,
          false,
          curP,
          curQ,
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 0 },
          makeCollisionGroups(COL_GROUP_PROP, 0),
        );
        ost.body = rebuilt.body;
        ost.collider = rebuilt.collider;
        handleLabelMap.set(ost.collider.handle, `object:${ost.spec.id}`);
        heldColliderHandles.add(ost.collider.handle);
        ost.holder = { actorId: act.actorId, hand: act.hand, offset: off, rotEuler: rot };
        const blendDur = act.blendDuration ?? 0.14;
        if (blendDur > 0 && dist > 0.005) {
          ost.blend = { startTime: tNow, duration: blendDur, startPos: curPosVec, startQuat: curQuatObj };
          ost.mode = "blending";
        } else {
          ost.blend = null;
          ost.mode = "held";
        }
        applyObjectKinematicPose(ost, tNow);
        objectEvents.push({
          objectId: ost.spec.id,
          action: "catch",
          at: act.at,
          succeeded: true,
          distanceM: +dist.toFixed(4),
        });
      } else {
        // drop / throw / release -> Dynamic physics with accurate hand velocity handoff
        let handLin = new THREE.Vector3();
        let handAng = new THREE.Vector3();
        if (ost.holder) {
          const holderActor = actorById.get(ost.holder.actorId);
          if (holderActor) {
            const hk = holderActor.hands[ost.holder.hand];
            handLin.copy(hk.linVel);
            handAng.copy(hk.angVel);
          }
        }

        const relVel = new THREE.Vector3();
        const relAng = new THREE.Vector3();

        if (act.kind === "drop") {
          relVel.copy(handLin).multiplyScalar(act.inheritVelocityScale ?? 1.0);
          if (act.extraVel) relVel.add(new THREE.Vector3(...act.extraVel));
          relAng.copy(handAng).multiplyScalar(act.angularVelocityScale ?? 0.75);
        } else if (act.kind === "throw") {
          if (act.targetPos) {
            const [vx, vy, vz] = computeBallisticThrowVelocity(
              [curP.x, curP.y, curP.z],
              act.targetPos,
              act.flightDuration ?? 0.75,
            );
            relVel.set(vx, vy, vz);
            relVel.addScaledVector(handLin, act.inheritHandVelocity ?? 0.0);
          } else {
            const d = new THREE.Vector3(...(act.dir ?? [0, 0.35, 1]));
            if (d.lengthSq() > 1e-6) d.normalize();
            else d.set(0, 0.35, 1).normalize();
            relVel.copy(d).multiplyScalar(act.speed ?? 6.5);
            relVel.addScaledVector(handLin, act.inheritHandVelocity ?? 0.55);
          }
          relAng.copy(handAng).multiplyScalar(0.5);
          if (act.spin) relAng.add(new THREE.Vector3(...act.spin));
        } else {
          // generic release
          relVel.copy(handLin).multiplyScalar(act.inheritHandVelocity ?? 1.0);
          if (act.extraVel) relVel.add(new THREE.Vector3(...act.extraVel));
          relAng.copy(handAng);
          if (act.spin) relAng.add(new THREE.Vector3(...act.spin));
        }

        heldColliderHandles.delete(ost.collider.handle);
        handleLabelMap.delete(ost.collider.handle);
        ost.holder = null;
        ost.blend = null;
        ost.mode = "dynamic";
        ost.ignoreActorsUntil = tNow + 0.18;
        // Recreate as fresh Dynamic body so Rapier 0.12.0 IslandManager integrates gravity & velocity cleanly
        world.removeRigidBody(ost.body);
        const rebuiltDyn = createObjectBodyAndCollider(
          ost.spec,
          true,
          curP,
          curQ,
          { x: relVel.x, y: relVel.y, z: relVel.z },
          { x: relAng.x, y: relAng.y, z: relAng.z },
          makeCollisionGroups(COL_GROUP_PROP, COL_MASK_NO_ACTORS),
        );
        ost.body = rebuiltDyn.body;
        ost.collider = rebuiltDyn.collider;
        handleLabelMap.set(ost.collider.handle, `object:${ost.spec.id}`);
        objectEvents.push({
          objectId: ost.spec.id,
          action: act.kind,
          at: act.at,
          succeeded: true,
          releaseVel: [+relVel.x.toFixed(3), +relVel.y.toFixed(3), +relVel.z.toFixed(3)],
        });
      }
    }
  };

  const handleLabelMap = new Map<number, string>();
  for (const [h, env] of envByHandle.entries()) {
    handleLabelMap.set(h, `${env.role}:${env.sourceName}`);
  }
  for (const st of actorStates) {
    handleLabelMap.set(st.collider.handle, `actor:${st.spec.id}`);
  }
  for (const ost of objectStates) {
    handleLabelMap.set(ost.collider.handle, `object:${ost.spec.id}`);
  }

  // Initialize actor hand poses and process any frame-0 (`at <= 0`) object attachments cleanly
  for (const st of actorStates) {
    updateActorHands(st, 0, true);
  }
  for (const ost of objectStates) {
    processObjectActionsAt(ost, 0);
  }

  // Initial query sync before frame 0 sampling
  world.propagateModifiedBodyPositionsToColliders();
  world.updateSceneQueries();

  const enterActorRagdoll = (
    st: (typeof actorStates)[number],
    subT: number,
    strikeImpulse?: [number, number, number],
    initialSpin?: [number, number, number],
  ) => {
    if (st.mode === "ragdoll" || !st.spec.rig) {
      if (!st.spec.rig) {
        st.state = "knockback";
        st.stateElapsed = 0;
      }
      return;
    }

    // Evaluate live procedural pose right before ragdoll transition so world-space bone poses match 1:1
    const p = st.body.translation();
    const feetPos: [number, number, number] = [p.x, p.y - st.centerToFeet, p.z];
    st.spec.rig.root.position.set(feetPos[0], feetPos[1], feetPos[2]);
    st.spec.rig.root.rotation.set(0, st.yaw, 0);
    if (st.spec.evaluatePose) {
      st.spec.evaluatePose(st.spec.rig, subT, buildSampleSnapshot(st));
    }
    st.spec.rig.root.updateMatrixWorld(true);

    // Disable capsule collision while dynamic limbs control the actor so capsule never self-blocks
    st.collider.setCollisionGroups(makeCollisionGroups(COL_GROUP_ACTOR, 0));
    heldColliderHandles.add(st.collider.handle);

    const ragdoll = buildRapierRagdoll(world, st.spec.id, st.spec.rig, subT, st.cfg, {
      initialVel: [st.lastVx + st.knockbackVel.x, st.vy, st.lastVz + st.knockbackVel.z],
      initialAngVel: initialSpin ?? [0, 0, 0],
      strikeImpulse,
      strikeTargetSlot: "UpperTorso",
    });
    st.ragdoll = ragdoll;
    st.mode = "ragdoll";
    st.state = "ragdoll";
    st.stateElapsed = 0;
    st.grounded = false;
    st.lastSpeed = 0;
    st.lastRagdollPose = captureRagdollPose(ragdoll);
  };

  const beginActorRecovery = (
    st: (typeof actorStates)[number],
    subT: number,
    durationOverride?: number,
  ) => {
    if (st.mode !== "ragdoll" || !st.ragdoll) return;
    const snap = captureRagdollPose(st.ragdoll);
    const [px, py, pz] = snap.pelvisWorldPos;
    if (py < st.cfg.minRecoverableFloorY) return; // unsafe / fell out of bounds

    const groundY = findRecoveryGroundY(world, px, py, pz, opts.floorY ?? 0);
    destroyRapierRagdoll(world, st.ragdoll);
    st.ragdoll = null;

    // Restore kinematic capsule smoothly at grounded pelvis XZ without popping
    heldColliderHandles.delete(st.collider.handle);
    st.collider.setCollisionGroups(makeCollisionGroups(COL_GROUP_ACTOR, COL_MASK_ALL));
    st.body.setTranslation({ x: px, y: groundY + st.centerToFeet, z: pz }, true);
    world.propagateModifiedBodyPositionsToColliders();
    world.updateSceneQueries();

    // Gentle obstacle clearance check on capsule placement
    st.controller.computeColliderMovement(
      st.collider,
      { x: 0, y: -0.02, z: 0 },
      undefined,
      undefined,
      (col) => col.handle !== st.collider.handle && !heldColliderHandles.has(col.handle),
    );
    const adjust = st.controller.computedMovement();
    const curB = st.body.translation();
    st.body.setTranslation({ x: curB.x + adjust.x, y: curB.y + adjust.y, z: curB.z + adjust.z }, true);
    world.propagateModifiedBodyPositionsToColliders();
    world.updateSceneQueries();

    st.recoverySnapshot = snap;
    st.lastRagdollPose = snap;
    st.recoveryStartTime = subT;
    st.recoveryDuration = Math.max(0.15, durationOverride ?? st.cfg.recoveryDuration);
    st.recoveryAlpha = 0;
    st.mode = "recovering";
    st.state = "recovering";
    st.stateElapsed = 0;
    st.vy = 0;
    st.grounded = true;
    st.fallDistance = 0;
    st.fallDuration = 0;
    st.peakFallVy = 0;
    st.knockbackVel.set(0, 0, 0);
    st.hands.left.valid = false;
    st.hands.right.valid = false;
  };

  const applyActorImpact = (
    st: (typeof actorStates)[number],
    subT: number,
    source: string,
    impulseVec: [number, number, number],
    forceRagdoll = false,
  ) => {
    const momentum = Math.hypot(impulseVec[0], impulseVec[1], impulseVec[2]);
    if (!forceRagdoll && momentum < st.cfg.minImpactMomentum) return;

    const dir = classifyImpactDirection(st.yaw, impulseVec);
    const scale = st.cfg.knockbackGain / Math.max(1.0, st.cfg.characterMass * 0.14);
    const kbVel: [number, number, number] = [
      THREE.MathUtils.clamp(impulseVec[0] * scale, -9.5, 9.5),
      THREE.MathUtils.clamp(Math.max(0, impulseVec[1] * scale * 0.45), 0, 4.5),
      THREE.MathUtils.clamp(impulseVec[2] * scale, -9.5, 9.5),
    ];

    const isSevere = forceRagdoll || momentum >= st.cfg.ragdollImpactThreshold;
    const isModerate = !isSevere && momentum >= st.cfg.stumbleImpactThreshold;
    const severityLevel: "minor" | "moderate" | "severe" = isSevere
      ? "severe"
      : isModerate
        ? "moderate"
        : "minor";

    st.impactDirection = dir;
    st.lastImpactSeverity = THREE.MathUtils.clamp(momentum / st.cfg.ragdollImpactThreshold, 0.2, 1.0);
    st.knockbackVel.set(kbVel[0], 0, kbVel[2]);
    if (kbVel[1] > 0.4 && st.grounded) {
      st.vy = Math.max(st.vy, kbVel[1]);
      st.grounded = false;
    }

    if (isSevere && canTransitionCharacterState(st.state, "ragdoll")) {
      enterActorRagdoll(st, subT, impulseVec);
    } else if (isModerate && canTransitionCharacterState(st.state, "stumbling")) {
      st.state = "stumbling";
      st.stateElapsed = 0;
    } else if (canTransitionCharacterState(st.state, "knockback")) {
      st.state = "knockback";
      st.stateElapsed = 0;
    }

    impactEvents.push({
      actorId: st.spec.id,
      at: +subT.toFixed(4),
      source,
      momentum: +momentum.toFixed(3),
      severity: severityLevel,
      direction: dir,
      knockbackVel: [+kbVel[0].toFixed(3), +kbVel[1].toFixed(3), +kbVel[2].toFixed(3)],
      triggeredState: st.state,
    });
  };

  for (let f = 0; f < totalFrames; f++) {
    const frameTime = f / fps;

    // Record exact state at start of frame `f`
    for (const entry of propBodies.values()) {
      if (!entry.active && frameTime >= (entry.spec.activateAt ?? 0)) {
        entry.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        if (entry.spec.vel) {
          entry.body.setLinvel({ x: entry.spec.vel[0], y: entry.spec.vel[1], z: entry.spec.vel[2] }, true);
        }
        if (entry.spec.angVel) {
          entry.body.setAngvel({ x: entry.spec.angVel[0], y: entry.spec.angVel[1], z: entry.spec.angVel[2] }, true);
        }
        entry.active = true;
      }
      const p = entry.body.translation();
      const r = entry.body.rotation();
      propTracks.get(entry.spec.id)!.push({
        pos: [p.x, p.y, p.z],
        quat: [r.x, r.y, r.z, r.w],
      });
    }

    for (const ost of objectStates) {
      const p = ost.body.translation();
      const r = ost.body.rotation();
      let speed = 0;
      if (ost.mode === "dynamic") {
        const lv = ost.body.linvel();
        speed = Math.hypot(lv.x, lv.y, lv.z);
      } else if (ost.holder) {
        const holderActor = actorById.get(ost.holder.actorId);
        if (holderActor) speed = holderActor.hands[ost.holder.hand].linVel.length();
      }
      objectTracks.get(ost.spec.id)!.push({
        pos: [p.x, p.y, p.z],
        quat: [r.x, r.y, r.z, r.w],
        speed,
        mode: ost.mode,
        holderActorId: ost.holder?.actorId ?? null,
        holderHand: ost.holder?.hand ?? null,
      });
    }

    for (const st of actorStates) {
      actorTracks.get(st.spec.id)!.push(buildSampleSnapshot(st));
      st.collisions = [];
    }

    const frameHitSets = actorStates.map(() => new Set<string>());

    // Advance substeps toward frame f+1
    for (let s = 0; s < subSteps; s++) {
      const subT = frameTime + s * dt;

      // Process scheduled actor Phase 3 triggers (impact, ragdoll, recover)
      for (const st of actorStates) {
        while (st.nextTriggerIdx < st.triggers.length && st.triggers[st.nextTriggerIdx].at <= subT + 1e-6) {
          const trig = st.triggers[st.nextTriggerIdx++];
          if (trig.kind === "impact") {
            applyActorImpact(st, subT, "script_impact", trig.impulse, trig.forceRagdoll ?? false);
          } else if (trig.kind === "ragdoll") {
            enterActorRagdoll(st, subT, trig.initialImpulse, trig.initialSpin);
          } else if (trig.kind === "recover") {
            beginActorRecovery(st, subT, trig.duration);
          }
        }
      }

      for (let ai = 0; ai < actorStates.length; ai++) {
        const st = actorStates[ai];
        const hitSet = frameHitSets[ai];
        st.stateElapsed += dt;

        // Mode B (Ragdoll) or Mode C (Recovery Blending) bypass kinematic walk intent
        if (st.mode === "ragdoll" && st.ragdoll) {
          enforceRagdollJointLimits(st.ragdoll, dt);
          st.lastRagdollPose = captureRagdollPose(st.ragdoll);
          const { maxLin, maxAng } = measureRagdollSpeed(st.ragdoll);
          st.lastSpeed = maxLin;
          const ragElapsed = subT - st.ragdoll.startedAt;
          if (maxLin <= st.cfg.stableLinearSpeed && maxAng <= st.cfg.stableAngularSpeed) {
            st.ragdoll.stableAccum += dt;
          } else {
            st.ragdoll.stableAccum = 0;
          }
          if (
            st.cfg.allowRecovery &&
            ragElapsed >= st.cfg.ragdollMinDuration &&
            st.ragdoll.stableAccum >= st.cfg.stableHoldDuration
          ) {
            beginActorRecovery(st, subT);
          }
          continue;
        }

        if (st.mode === "recovering") {
          st.recoveryAlpha = THREE.MathUtils.clamp(
            (subT - st.recoveryStartTime) / st.recoveryDuration,
            0,
            1,
          );
          st.lastSpeed = 0;
          st.lastVx = 0;
          st.lastVz = 0;
          if (st.recoveryAlpha >= 1.0) {
            st.mode = "procedural";
            st.state = "idle";
            st.stateElapsed = 0;
            st.recoverySnapshot = null;
            st.lastRagdollPose = undefined;
          }
          continue;
        }

        const cur = st.body.translation();
        const feetPos: [number, number, number] = [cur.x, cur.y - st.centerToFeet, cur.z];
        const intent = st.spec.getIntent(subT, feetPos, st.grounded);

        if (intent.teleportTo) {
          st.body.setTranslation(
            {
              x: intent.teleportTo[0],
              y: intent.teleportTo[1] + st.centerToFeet,
              z: intent.teleportTo[2],
            },
            true,
          );
          st.vy = 0;
          st.lastSpeed = 0;
          st.lastVx = 0;
          st.lastVz = 0;
          st.knockbackVel.set(0, 0, 0);
          st.blocked = false;
          st.collisions = [];
          st.hands.left.valid = false;
          st.hands.right.valid = false;
          world.propagateModifiedBodyPositionsToColliders();
          world.updateSceneQueries();
          continue;
        }

        let desiredVx = 0;
        let desiredVz = 0;
        // Suppress voluntary movement briefly during stumble/knockback recoil
        const controlGain =
          st.state === "stumbling" || st.state === "knockback"
            ? 0.25
            : st.grounded
              ? 1.0
              : st.cfg.airControl;

        if (intent.velXZ) {
          desiredVx = intent.velXZ[0] * controlGain;
          desiredVz = intent.velXZ[1] * controlGain;
        } else if (intent.targetXZ) {
          const dx = intent.targetXZ[0] - cur.x;
          const dz = intent.targetXZ[1] - cur.z;
          const dist = Math.hypot(dx, dz);
          const maxSpd = (intent.speed ?? 2.0) * controlGain;
          if (dist > 0.015) {
            const clampedSpd = Math.min(maxSpd, dist / dt);
            desiredVx = (dx / dist) * clampedSpd;
            desiredVz = (dz / dist) * clampedSpd;
          }
        }

        // Apply horizontal knockback decay via ground friction / air drag
        const dampRate = st.grounded ? st.cfg.groundFriction * 7.5 : st.cfg.airResistance * 3.0;
        st.knockbackVel.multiplyScalar(Math.max(0, 1 - dampRate * dt));
        desiredVx += st.knockbackVel.x;
        desiredVz += st.knockbackVel.z;

        if (!st.grounded) {
          const horizSpd = Math.hypot(desiredVx, desiredVz);
          if (horizSpd > st.cfg.maxAirVelocity) {
            const sAir = st.cfg.maxAirVelocity / horizSpd;
            desiredVx *= sAir;
            desiredVz *= sAir;
          }
        }

        // Grounded Jump Validation (`jumpVel` or `jumpHeight`!)
        const reqJumpVel =
          intent.jumpVel && intent.jumpVel > 0
            ? intent.jumpVel
            : intent.jumpHeight && intent.jumpHeight > 0
              ? computeJumpImpulseFromHeight(intent.jumpHeight, st.cfg.gravity)
              : 0;
        if (reqJumpVel > 0 && st.grounded && canTransitionCharacterState(st.state, "jumping")) {
          st.vy = reqJumpVel;
          st.grounded = false;
          st.state = "jumping";
          st.stateElapsed = 0;
          st.fallDistance = 0;
          st.fallDuration = 0;
          st.peakFallVy = 0;
        }

        st.vy = Math.max(st.cfg.maxFallVelocity, st.vy + st.cfg.gravity * dt);

        if (st.vy > 0.05) {
          st.controller.disableSnapToGround();
        } else {
          st.controller.enableSnapToGround(st.spec.snapToGround ?? st.cfg.groundDetectionDistance);
        }

        const desiredDelta = { x: desiredVx * dt, y: st.vy * dt, z: desiredVz * dt };
        const selfHandle = st.collider.handle;
        st.controller.computeColliderMovement(
          st.collider,
          desiredDelta,
          undefined,
          undefined,
          (col) => col.handle !== selfHandle && !heldColliderHandles.has(col.handle),
        );

        const moved = st.controller.computedMovement();
        const nextPos = { x: cur.x + moved.x, y: cur.y + moved.y, z: cur.z + moved.z };
        st.body.setTranslation(nextPos, true);
        world.propagateModifiedBodyPositionsToColliders();
        world.updateSceneQueries();

        const wasGrounded = st.grounded;
        const newGrounded = st.controller.computedGrounded();
        if (!newGrounded) {
          if (st.vy < -0.25 && st.state !== "falling") {
            st.state = "falling";
            st.stateElapsed = 0;
          }
          if (st.vy < 0) {
            st.fallDuration += dt;
            st.fallDistance += Math.max(0, -moved.y);
            st.peakFallVy = Math.max(st.peakFallVy, -st.vy);
          }
        } else {
          if (!wasGrounded) {
            const impactSpd = st.peakFallVy;
            if (impactSpd >= st.cfg.criticalLandingSpeed && st.spec.rig) {
              enterActorRagdoll(st, subT, [st.lastVx * 2, -impactSpd * 3, st.lastVz * 2]);
            } else if (impactSpd >= st.cfg.hardLandingSpeed) {
              st.state = "stumbling";
              st.stateElapsed = 0;
              st.impactDirection = "front";
              st.lastImpactSeverity = THREE.MathUtils.clamp(impactSpd / st.cfg.criticalLandingSpeed, 0.4, 0.95);
            } else if (impactSpd >= st.cfg.landingThreshold) {
              st.state = "landing";
              st.stateElapsed = 0;
              st.lastImpactSeverity = THREE.MathUtils.clamp(impactSpd / st.cfg.hardLandingSpeed, 0.25, 0.75);
            } else {
              st.state = "idle";
              st.stateElapsed = 0;
            }
          }
          if (st.vy < 0) st.vy = 0;
        }
        st.grounded = newGrounded;

        const desiredHorizSpd = Math.hypot(desiredVx, desiredVz);
        const actualVx = moved.x / dt;
        const actualVz = moved.z / dt;
        const actualHorizSpd = Math.hypot(actualVx, actualVz);
        st.lastSpeed = actualHorizSpd;
        st.lastVx = actualVx;
        st.lastVz = actualVz;
        st.blocked = desiredHorizSpd > 0.25 && actualHorizSpd < desiredHorizSpd * 0.22;

        // Update steady locomotion states cleanly when grounded and not in reaction lock
        if (st.grounded && st.mode === "procedural") {
          const inLanding = st.state === "landing" && st.stateElapsed < 0.24;
          const inStumble = st.state === "stumbling" && st.stateElapsed < st.cfg.stumbleDuration;
          const inKnockback = st.state === "knockback" && st.stateElapsed < st.cfg.knockbackDuration;
          if (!inLanding && !inStumble && !inKnockback) {
            st.state =
              actualHorizSpd > 3.2
                ? "running"
                : actualHorizSpd > 0.28
                  ? "walking"
                  : "idle";
            st.fallDistance = 0;
            st.fallDuration = 0;
            st.peakFallVy = 0;
          }
        }

        // Accumulate unique non-floor obstacle collision labels across substeps for this frame
        const nCol = st.controller.numComputedCollisions();
        for (let ci = 0; ci < nCol; ci++) {
          const hit = st.controller.computedCollision(ci);
          if (!hit?.collider) continue;
          const label = handleLabelMap.get(hit.collider.handle) ?? `collider_${hit.collider.handle}`;
          if (!label.startsWith("floor:")) {
            hitSet.add(label);
            if (label.startsWith("actor:")) {
              const otherId = label.slice("actor:".length);
              const otherIdx = actorStates.findIndex((o) => o.spec.id === otherId);
              if (otherIdx >= 0) frameHitSets[otherIdx].add(`actor:${st.spec.id}`);
            }
          }
        }

        // Smooth deterministic facing toward resolved motion (ignores tiny numerical slides when blocked)
        if (intent.faceYaw !== undefined) {
          st.yaw = lerpAngleShortest(st.yaw, intent.faceYaw, Math.min(1, 14 * dt));
        } else if (actualHorizSpd > 0.14 && st.state !== "knockback" && st.state !== "stumbling") {
          const targetYaw = Math.atan2(moved.x, moved.z);
          st.yaw = lerpAngleShortest(st.yaw, targetYaw, Math.min(1, 12 * dt));
        } else if (desiredHorizSpd > 0.25 && intent.targetXZ) {
          const dx = intent.targetXZ[0] - cur.x;
          const dz = intent.targetXZ[1] - cur.z;
          if (dx * dx + dz * dz > 0.002) {
            st.yaw = lerpAngleShortest(st.yaw, Math.atan2(dx, dz), Math.min(1, 8 * dt));
          }
        }
      }

      const nextSubT = subT + dt;
      for (const st of actorStates) {
        updateActorHands(st, nextSubT, false);
      }
      for (const ost of objectStates) {
        processObjectActionsAt(ost, nextSubT);
        if (ost.mode !== "dynamic") {
          applyObjectKinematicPose(ost, nextSubT);
        } else if (ost.ignoreActorsUntil > 0 && nextSubT >= ost.ignoreActorsUntil) {
          ost.ignoreActorsUntil = -1;
          ost.collider.setCollisionGroups(makeCollisionGroups(COL_GROUP_PROP, COL_MASK_ALL));
        }
      }

      world.propagateModifiedBodyPositionsToColliders();
      world.step();

      // Phase 2 -> Phase 3 Dynamic Object-vs-Character Impact Detection (contactPair + proximity guard)
      for (let ai = 0; ai < actorStates.length; ai++) {
        const st = actorStates[ai];
        if (st.mode !== "procedural") continue;
        const ap = st.body.translation();
        const actorFeetY = ap.y - st.centerToFeet;

        for (const ost of objectStates) {
          if (ost.mode !== "dynamic" || ost.ignoreActorsUntil > nextSubT) continue;
          const prevHit = st.lastObjectHitTimes.get(ost.spec.id) ?? -10;
          if (nextSubT - prevHit < 0.28) continue;

          let touched = false;
          world.contactPair(st.collider, ost.collider, () => {
            touched = true;
          });

          const op = ost.body.translation();
          const ov = ost.body.linvel();
          const objSpd = Math.hypot(ov.x, ov.y, ov.z);
          if (!touched && objSpd >= 2.2) {
            const maxObjR = Math.max(...ost.spec.halfExtents);
            const horizDist = Math.hypot(op.x - ap.x, op.z - ap.z);
            const inHeight = op.y >= actorFeetY - maxObjR && op.y <= actorFeetY + st.height + maxObjR;
            if (inHeight && horizDist <= st.radius + maxObjR + 0.14) {
              touched = true;
            }
          }

          if (!touched) continue;

          const relVx = ov.x - st.lastVx;
          const relVy = ov.y - st.vy;
          const relVz = ov.z - st.lastVz;
          const objMass = Math.max(0.1, ost.body.mass());
          const impulse: [number, number, number] = [objMass * relVx, objMass * relVy, objMass * relVz];
          const mom = Math.hypot(impulse[0], impulse[1], impulse[2]);
          if (mom >= st.cfg.minImpactMomentum) {
            st.lastObjectHitTimes.set(ost.spec.id, nextSubT);
            frameHitSets[ai].add(`object:${ost.spec.id}`);
            applyActorImpact(st, nextSubT, `object:${ost.spec.id}`, impulse, false);
            // Realistic rebound bounce on striking dynamic object
            ost.body.setLinvel({ x: -ov.x * 0.35, y: Math.max(1.2, ov.y * 0.4), z: -ov.z * 0.35 }, true);
          }
        }
      }
    }

    for (let ai = 0; ai < actorStates.length; ai++) {
      actorStates[ai].collisions = Array.from(frameHitSets[ai]);
    }
  }

  for (const st of actorStates) {
    if (st.ragdoll) {
      destroyRapierRagdoll(world, st.ragdoll);
      st.ragdoll = null;
    }
    world.removeCharacterController(st.controller);
  }
  world.free();

  return {
    duration: opts.duration,
    fps,
    sampleProp(id: string, t: number, obj?: THREE.Object3D): BakedTransform | null {
      const arr = propTracks.get(id);
      if (!arr || arr.length === 0) return null;
      const idxF = THREE.MathUtils.clamp(t * fps, 0, arr.length - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(arr.length - 1, i0 + 1);
      const a = idxF - i0;
      const f0 = arr[i0];
      const f1 = arr[i1];
      const pos: [number, number, number] = [
        THREE.MathUtils.lerp(f0.pos[0], f1.pos[0], a),
        THREE.MathUtils.lerp(f0.pos[1], f1.pos[1], a),
        THREE.MathUtils.lerp(f0.pos[2], f1.pos[2], a),
      ];
      const q0 = new THREE.Quaternion(...f0.quat);
      const q1 = new THREE.Quaternion(...f1.quat);
      q0.slerp(q1, a);
      const quat: [number, number, number, number] = [q0.x, q0.y, q0.z, q0.w];
      if (obj) {
        obj.position.set(pos[0], pos[1], pos[2]);
        obj.quaternion.copy(q0);
      }
      return { pos, quat };
    },
    sampleActor(id: string, t: number, rig?: R15Rig): BakedActorSample | null {
      const arr = actorTracks.get(id);
      if (!arr || arr.length === 0) return null;
      const idxF = THREE.MathUtils.clamp(t * fps, 0, arr.length - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(arr.length - 1, i0 + 1);
      const a = idxF - i0;
      const f0 = arr[i0];
      const f1 = arr[i1];
      const pos: [number, number, number] = [
        THREE.MathUtils.lerp(f0.pos[0], f1.pos[0], a),
        THREE.MathUtils.lerp(f0.pos[1], f1.pos[1], a),
        THREE.MathUtils.lerp(f0.pos[2], f1.pos[2], a),
      ];
      const yaw = lerpAngleShortest(f0.yaw, f1.yaw, a);
      const chooseSecond = a >= 0.5;
      const ragdollPose =
        f0.ragdollPose && f1.ragdollPose
          ? interpolateRagdollPose(f0.ragdollPose, f1.ragdollPose, a)
          : chooseSecond
            ? f1.ragdollPose
            : f0.ragdollPose;

      const sample: BakedActorSample = {
        pos,
        yaw,
        grounded: chooseSecond ? f1.grounded : f0.grounded,
        speed: THREE.MathUtils.lerp(f0.speed, f1.speed, a),
        blocked: chooseSecond ? f1.blocked : f0.blocked,
        collisions: chooseSecond ? f1.collisions : f0.collisions,
        state: chooseSecond ? f1.state : f0.state,
        mode: chooseSecond ? f1.mode : f0.mode,
        vy: THREE.MathUtils.lerp(f0.vy, f1.vy, a),
        fallDistance: THREE.MathUtils.lerp(f0.fallDistance, f1.fallDistance, a),
        fallDuration: THREE.MathUtils.lerp(f0.fallDuration, f1.fallDuration, a),
        lastImpactSeverity: THREE.MathUtils.lerp(f0.lastImpactSeverity, f1.lastImpactSeverity, a),
        impactDirection: chooseSecond ? f1.impactDirection : f0.impactDirection,
        stateElapsed: THREE.MathUtils.lerp(f0.stateElapsed, f1.stateElapsed, a),
        recoveryAlpha: THREE.MathUtils.lerp(f0.recoveryAlpha, f1.recoveryAlpha, a),
        ragdollPose,
      };
      if (rig && sample.mode === "procedural") {
        rig.root.position.set(sample.pos[0], sample.pos[1], sample.pos[2]);
        rig.root.rotation.set(0, sample.yaw, 0);
      }
      return sample;
    },
    sampleObject(id: string, t: number, obj?: THREE.Object3D): BakedObjectSample | null {
      const arr = objectTracks.get(id);
      if (!arr || arr.length === 0) return null;
      const idxF = THREE.MathUtils.clamp(t * fps, 0, arr.length - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(arr.length - 1, i0 + 1);
      const a = idxF - i0;
      const f0 = arr[i0];
      const f1 = arr[i1];
      const pos: [number, number, number] = [
        THREE.MathUtils.lerp(f0.pos[0], f1.pos[0], a),
        THREE.MathUtils.lerp(f0.pos[1], f1.pos[1], a),
        THREE.MathUtils.lerp(f0.pos[2], f1.pos[2], a),
      ];
      const q0 = new THREE.Quaternion(...f0.quat);
      const q1 = new THREE.Quaternion(...f1.quat);
      q0.slerp(q1, a);
      const quat: [number, number, number, number] = [q0.x, q0.y, q0.z, q0.w];
      if (obj) {
        obj.position.set(pos[0], pos[1], pos[2]);
        obj.quaternion.copy(q0);
      }
      const chooseSecond = a >= 0.5;
      return {
        pos,
        quat,
        speed: THREE.MathUtils.lerp(f0.speed, f1.speed, a),
        mode: chooseSecond ? f1.mode : f0.mode,
        holderActorId: chooseSecond ? f1.holderActorId : f0.holderActorId,
        holderHand: chooseSecond ? f1.holderHand : f0.holderHand,
      };
    },
    getActorTrack(id: string): ReadonlyArray<BakedActorSample> {
      return actorTracks.get(id) ?? [];
    },
    getObjectTrack(id: string): ReadonlyArray<BakedObjectSample> {
      return objectTracks.get(id) ?? [];
    },
    getObjectEvents(id?: string): ReadonlyArray<ObjectActionEvent> {
      return id ? objectEvents.filter((e) => e.objectId === id) : [...objectEvents];
    },
    getImpactEvents(actorId?: string): ReadonlyArray<CharacterImpactRecord> {
      return actorId ? impactEvents.filter((e) => e.actorId === actorId) : [...impactEvents];
    },
  };
}
