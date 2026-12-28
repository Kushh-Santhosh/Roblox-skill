import * as THREE from "three";
import type { R15Rig } from "./characterAnim";

export type CharacterPhysicsState =
  | "idle"
  | "walking"
  | "running"
  | "jumping"
  | "falling"
  | "landing"
  | "stumbling"
  | "knockback"
  | "ragdoll"
  | "recovering";

export type CharacterAnimationMode = "procedural" | "ragdoll" | "recovering";

export type ImpactDirection = "front" | "back" | "left" | "right";

export type CharacterPhysicsConfig = {
  // Gravity & Grounding
  gravity: number;
  groundDetectionDistance: number;
  groundContactTolerance: number;
  maxFallVelocity: number;
  groundFriction: number;
  airResistance: number;

  // Jumping
  defaultJumpHeight: number;
  defaultJumpImpulse: number;
  airControl: number;
  maxAirVelocity: number;
  landingThreshold: number;
  hardLandingSpeed: number;
  criticalLandingSpeed: number;

  // Impact & Knockback
  characterMass: number;
  minImpactMomentum: number;
  stumbleImpactThreshold: number;
  ragdollImpactThreshold: number;
  knockbackGain: number;
  stumbleDuration: number;
  knockbackDuration: number;

  // Ragdoll & Recovery
  ragdollLinearDamping: number;
  ragdollAngularDamping: number;
  ragdollMinDuration: number;
  stableLinearSpeed: number;
  stableAngularSpeed: number;
  stableHoldDuration: number;
  recoveryDuration: number;
  allowRecovery: boolean;
  /** Maximum fall-out-of-world recovery safety Y (`below this, stay ragdoll cleanly`). */
  minRecoverableFloorY: number;
};

export const DEFAULT_CHARACTER_PHYSICS_CONFIG: CharacterPhysicsConfig = {
  gravity: -9.81,
  groundDetectionDistance: 0.34,
  groundContactTolerance: 0.04,
  maxFallVelocity: -28.0,
  groundFriction: 0.85,
  airResistance: 0.08,

  defaultJumpHeight: 0.95,
  defaultJumpImpulse: 4.32,
  airControl: 0.72,
  maxAirVelocity: 6.5,
  landingThreshold: 1.4,
  hardLandingSpeed: 6.8,
  criticalLandingSpeed: 11.2,

  characterMass: 45.0,
  minImpactMomentum: 1.2,
  stumbleImpactThreshold: 3.0,
  ragdollImpactThreshold: 9.0,
  knockbackGain: 1.0,
  stumbleDuration: 0.68,
  knockbackDuration: 0.55,

  ragdollLinearDamping: 0.55,
  ragdollAngularDamping: 1.85,
  ragdollMinDuration: 0.75,
  stableLinearSpeed: 0.55,
  stableAngularSpeed: 1.4,
  stableHoldDuration: 0.42,
  recoveryDuration: 0.85,
  allowRecovery: true,
  minRecoverableFloorY: -12.0,
};

export type ActorPhysicsTrigger =
  | {
      kind: "impact";
      at: number;
      /** World-space impulse vector `[ix, iy, iz]` in N*s (divided by characterMass or used directly to evaluate severity). */
      impulse: [number, number, number];
      /** Optional impact origin point for directional (`front`/`back`/`left`/`right`) stumble classification. */
      origin?: [number, number, number];
      /** Force immediate ragdoll regardless of threshold if `true`. */
      forceRagdoll?: boolean;
    }
  | {
      kind: "ragdoll";
      at: number;
      initialImpulse?: [number, number, number];
      initialSpin?: [number, number, number];
    }
  | {
      kind: "recover";
      at: number;
      duration?: number;
    };

export type CharacterImpactRecord = {
  actorId: string;
  at: number;
  source: string;
  momentum: number;
  severity: "minor" | "moderate" | "severe";
  direction: ImpactDirection;
  knockbackVel: [number, number, number];
  triggeredState: CharacterPhysicsState;
};

export type R15CanonicalSlot =
  | "HumanoidRootPart"
  | "LowerTorso"
  | "UpperTorso"
  | "Head"
  | "LeftUpperArm"
  | "LeftLowerArm"
  | "LeftHand"
  | "RightUpperArm"
  | "RightLowerArm"
  | "RightHand"
  | "LeftUpperLeg"
  | "LeftLowerLeg"
  | "LeftFoot"
  | "RightUpperLeg"
  | "RightLowerLeg"
  | "RightFoot";

export type R15MappedSkeleton = {
  slots: Partial<Record<R15CanonicalSlot, THREE.Object3D>>;
  presentSlots: R15CanonicalSlot[];
  missingOptionalSlots: R15CanonicalSlot[];
};

const SLOT_ALIAS_MAP: Record<R15CanonicalSlot, string[]> = {
  HumanoidRootPart: ["HumanoidRootPart"],
  LowerTorso: ["LowerTorso", "_Pelvis"],
  UpperTorso: ["UpperTorso", "_TorsoJ"],
  Head: ["Head", "_HeadJ"],
  LeftUpperArm: ["LeftUpperArm", "_Shoulder_L"],
  LeftLowerArm: ["LeftLowerArm", "_Elbow_L"],
  LeftHand: ["LeftHand", "_Hand_L"],
  RightUpperArm: ["RightUpperArm", "_Shoulder_R"],
  RightLowerArm: ["RightLowerArm", "_Elbow_R"],
  RightHand: ["RightHand", "_Hand_R"],
  LeftUpperLeg: ["LeftUpperLeg", "_Hip_L"],
  LeftLowerLeg: ["LeftLowerLeg", "_Knee_L"],
  LeftFoot: ["LeftFoot", "_Foot_L", "_Ankle_L"],
  RightUpperLeg: ["RightUpperLeg", "_Hip_R"],
  RightLowerLeg: ["RightLowerLeg", "_Knee_R"],
  RightFoot: ["RightFoot", "_Foot_R", "_Ankle_R"],
};

const ALL_R15_SLOTS: R15CanonicalSlot[] = [
  "HumanoidRootPart",
  "LowerTorso",
  "UpperTorso",
  "Head",
  "LeftUpperArm",
  "LeftLowerArm",
  "LeftHand",
  "RightUpperArm",
  "RightLowerArm",
  "RightHand",
  "LeftUpperLeg",
  "LeftLowerLeg",
  "LeftFoot",
  "RightUpperLeg",
  "RightLowerLeg",
  "RightFoot",
];

function findByExactOrSuffix(root: THREE.Object3D, candidates: string[]): THREE.Object3D | undefined {
  for (const cand of candidates) {
    let found: THREE.Object3D | undefined;
    root.traverse((o) => {
      if (found) return;
      if (o.name === cand || o.name.endsWith(cand)) found = o;
    });
    if (found) return found;
  }
  return undefined;
}

/**
 * Robust bone mapper connecting both standard Roblox R15 names (`UpperTorso`, `LeftUpperArm`, ...)
 * and our existing Blender R15 suffixes (`_Pelvis`, `_TorsoJ`, `_Shoulder_L`, ...) safely.
 */
export function mapR15RigJoints(rig: R15Rig): R15MappedSkeleton {
  const slots: Partial<Record<R15CanonicalSlot, THREE.Object3D>> = {
    HumanoidRootPart: rig.root,
    LowerTorso: rig.pelvis,
    UpperTorso: rig.torsoJ,
    Head: rig.headJ,
    LeftUpperArm: rig.shL,
    LeftLowerArm: rig.elL,
    LeftHand: rig.handL,
    RightUpperArm: rig.shR,
    RightLowerArm: rig.elR,
    RightHand: rig.handR,
    LeftUpperLeg: rig.hipL,
    LeftLowerLeg: rig.kneeL,
    RightUpperLeg: rig.hipR,
    RightLowerLeg: rig.kneeR,
  };

  for (const slot of ALL_R15_SLOTS) {
    if (!slots[slot]) {
      slots[slot] = findByExactOrSuffix(rig.root, SLOT_ALIAS_MAP[slot]);
    }
  }

  const presentSlots: R15CanonicalSlot[] = [];
  const missingOptionalSlots: R15CanonicalSlot[] = [];
  for (const slot of ALL_R15_SLOTS) {
    if (slots[slot]) presentSlots.push(slot);
    else missingOptionalSlots.push(slot);
  }

  return { slots, presentSlots, missingOptionalSlots };
}

export function computeJumpImpulseFromHeight(jumpHeight: number, gravity = -9.81): number {
  const g = Math.max(0.5, Math.abs(gravity));
  return Math.sqrt(2 * g * Math.max(0.05, jumpHeight));
}

/** Classifies whether a strike arrives from the character's `front`, `back`, `left`, or `right` in local facing space. */
export function classifyImpactDirection(
  actorYaw: number,
  impactDirWorld: [number, number, number],
): ImpactDirection {
  const forwardX = Math.sin(actorYaw);
  const forwardZ = Math.cos(actorYaw);
  const rightX = Math.cos(actorYaw);
  const rightZ = -Math.sin(actorYaw);

  // Direction FROM which the hit came is opposite to knockback impulse vector
  const fromX = -impactDirWorld[0];
  const fromZ = -impactDirWorld[2];
  const len = Math.hypot(fromX, fromZ);
  if (len < 1e-4) return "front";

  const nx = fromX / len;
  const nz = fromZ / len;
  const fwdDot = nx * forwardX + nz * forwardZ;
  const rightDot = nx * rightX + nz * rightZ;

  if (Math.abs(fwdDot) >= Math.abs(rightDot)) {
    return fwdDot >= 0 ? "front" : "back";
  }
  return rightDot >= 0 ? "left" : "right";
}

/** Validated state transition helper preventing impossible transitions (e.g., jumping while ragdolled). */
export function canTransitionCharacterState(
  from: CharacterPhysicsState,
  to: CharacterPhysicsState,
): boolean {
  if (from === to) return true;
  if (from === "ragdoll") {
    return to === "recovering";
  }
  if (from === "recovering") {
    return to === "idle" || to === "walking" || to === "ragdoll" || to === "knockback";
  }
  if (from === "jumping" || from === "falling") {
    return to !== "jumping";
  }
  return true;
}

/** Evaluates procedural impact stumble/landing reaction overlays smoothly on top of `applyBodyPose`. */
export function applyReactionPoseOverlay(
  rig: R15Rig,
  state: CharacterPhysicsState,
  stateElapsed: number,
  direction: ImpactDirection,
  severity: number,
) {
  const D2R = Math.PI / 180;
  const amp = THREE.MathUtils.clamp(severity, 0.25, 1.0);

  if (state === "jumping" || state === "falling") {
    const airRaise = state === "falling" ? 1.0 : 0.75;
    if (rig.shL) rig.shL.rotation.x -= 28 * airRaise * D2R;
    if (rig.shL) rig.shL.rotation.z += 22 * airRaise * D2R;
    if (rig.shR) rig.shR.rotation.x -= 28 * airRaise * D2R;
    if (rig.shR) rig.shR.rotation.z -= 22 * airRaise * D2R;
    if (rig.hipL) rig.hipL.rotation.x -= 18 * airRaise * D2R;
    if (rig.kneeL) rig.kneeL.rotation.x += 26 * airRaise * D2R;
    if (rig.hipR) rig.hipR.rotation.x += 10 * airRaise * D2R;
    if (rig.kneeR) rig.kneeR.rotation.x += 14 * airRaise * D2R;
    return;
  }

  if (state === "landing") {
    const env = Math.sin(THREE.MathUtils.clamp(stateElapsed / 0.26, 0, 1) * Math.PI);
    rig.pelvis.position.y -= 0.14 * env * amp;
    rig.torsoJ.rotation.x += 16 * env * amp * D2R;
    if (rig.hipL) rig.hipL.rotation.x -= 26 * env * amp * D2R;
    if (rig.kneeL) rig.kneeL.rotation.x += 48 * env * amp * D2R;
    if (rig.hipR) rig.hipR.rotation.x -= 26 * env * amp * D2R;
    if (rig.kneeR) rig.kneeR.rotation.x += 48 * env * amp * D2R;
    return;
  }

  if (state === "stumbling" || state === "knockback") {
    const u = THREE.MathUtils.clamp(stateElapsed / 0.60, 0, 1);
    const wave = Math.sin(u * Math.PI) * Math.exp(-u * 1.1);
    const pitch = direction === "front" ? -34 : direction === "back" ? 30 : 12;
    const roll = direction === "left" ? 24 : direction === "right" ? -24 : 0;

    rig.pelvis.position.y -= 0.10 * wave * amp;
    rig.torsoJ.rotation.x += pitch * wave * amp * D2R;
    rig.torsoJ.rotation.z += roll * wave * amp * D2R;
    rig.headJ.rotation.x -= pitch * 0.45 * wave * amp * D2R;
    if (rig.shL) rig.shL.rotation.z += 42 * wave * amp * D2R;
    if (rig.shR) rig.shR.rotation.z -= 42 * wave * amp * D2R;
    if (rig.hipL) rig.hipL.rotation.x -= 16 * wave * amp * D2R;
    if (rig.hipR) rig.hipR.rotation.x += 18 * wave * amp * D2R;
  }
}
