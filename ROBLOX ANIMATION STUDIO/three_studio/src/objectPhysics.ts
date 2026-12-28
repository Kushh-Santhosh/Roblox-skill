import * as THREE from "three";
import type { R15Rig } from "./characterAnim";

export type HandSide = "left" | "right";

export type ObjectShapeKind = "cuboid" | "ball" | "capsule";

export type ObjectMode = "dynamic" | "held" | "blending";

export type HandAttachmentConfig = {
  actorId: string;
  hand: HandSide;
  /** Local offset relative to the character's `_Hand_L` / `_Hand_R` joint (in meters, scaled character space). */
  offset?: [number, number, number];
  /** Local Euler rotation [rx, ry, rz] in radians relative to hand joint orientation. */
  rotEuler?: [number, number, number];
};

export type AttachObjectAction = HandAttachmentConfig & {
  kind: "attach";
  at: number;
  /** Smooth transition time from dynamic world pose into palm grip (`0` for immediate hold from frame 0, default `0.12s`). */
  blendDuration?: number;
  /** Max allowed distance from object center to palm grip when picking up from dynamic state (default `1.25m`, ignored if `at <= 0`). */
  maxReachDistance?: number;
};

export type DropObjectAction = {
  kind: "drop";
  at: number;
  /** Scale factor applied to computed hand linear velocity (default `1.0`). */
  inheritVelocityScale?: number;
  /** Scale factor applied to computed hand angular velocity (default `0.75`). */
  angularVelocityScale?: number;
  /** Optional extra linear impulse/velocity added in world space on drop `[vx, vy, vz]`. */
  extraVel?: [number, number, number];
};

export type ThrowObjectAction = {
  kind: "throw";
  at: number;
  /** World-space throw direction (normalized internally) combined with `speed`. */
  dir?: [number, number, number];
  /** Throw speed in m/s when using `dir` (default `6.5`). */
  speed?: number;
  /** Alternative ballistic aiming target in world space; computes exact arc under `-9.81` gravity! */
  targetPos?: [number, number, number];
  /** Desired ballistic flight time in seconds when `targetPos` is given (default `0.75`). */
  flightDuration?: number;
  /** Extra world angular velocity `[wx, wy, wz]` in rad/s added on release. */
  spin?: [number, number, number];
  /** How much of the throwing hand's linear velocity is blended into the throw (default `0.55`). */
  inheritHandVelocity?: number;
};

export type ReleaseObjectAction = (DropObjectAction | ThrowObjectAction) | {
  kind: "release";
  at: number;
  extraVel?: [number, number, number];
  spin?: [number, number, number];
  inheritHandVelocity?: number;
};

export type CatchObjectAction = HandAttachmentConfig & {
  kind: "catch";
  at: number;
  /** Max distance in meters between dynamic object and target hand grip to allow catching (default `1.20m`). */
  maxCatchDistance?: number;
  /** Smooth damping window from catch world pose into palm grip without teleportation (default `0.14s`). */
  blendDuration?: number;
};

export type ObjectTimelineAction =
  | AttachObjectAction
  | DropObjectAction
  | ThrowObjectAction
  | ReleaseObjectAction
  | CatchObjectAction;

export type DynamicObjectSpec = {
  id: string;
  shape?: ObjectShapeKind;
  /** Half extents `[hx, hy, hz]` for `"cuboid"`, radius `[r, r, r]` for `"ball"`, or `[r, halfH, r]` for `"capsule"`. */
  halfExtents: [number, number, number];
  initialPos: [number, number, number];
  initialQuat?: [number, number, number, number];
  initialVel?: [number, number, number];
  initialAngVel?: [number, number, number];
  /** Start sleeping / non-colliding until `activateAt` if `> 0` (optional). */
  density?: number;
  friction?: number;
  restitution?: number;
  linearDamping?: number;
  angularDamping?: number;
  /** Enable Continuous Collision Detection to prevent fast thrown objects from tunnelling (default `true`). */
  ccd?: boolean;
  /** Timeline instructions (`attach`, `drop`, `throw`, `release`, `catch`), sorted automatically by timestamp. */
  actions?: ObjectTimelineAction[];
};

export type BakedObjectSample = {
  pos: [number, number, number];
  quat: [number, number, number, number];
  speed: number;
  mode: ObjectMode;
  holderActorId: string | null;
  holderHand: HandSide | null;
};

export type ObjectActionEvent = {
  objectId: string;
  action: ObjectTimelineAction["kind"];
  at: number;
  succeeded: boolean;
  distanceM?: number;
  reason?: string;
  releaseVel?: [number, number, number];
};

/** Default R15 palm grip offset below `_Hand_L / _Hand_R` wrist pivot. */
export const DEFAULT_HAND_OFFSET: [number, number, number] = [0.0, -0.09, 0.11];

/** Mutable builder for assembling clean timeline actions per prop (`attachObject`, `throwObject`, `dropObject`, `catchObject`). */
export class ObjectTimelineBuilder {
  readonly actions: ObjectTimelineAction[] = [];

  attachObject(opts: Omit<AttachObjectAction, "kind">): this {
    this.actions.push({ kind: "attach", ...opts });
    return this;
  }

  dropObject(opts: Omit<DropObjectAction, "kind">): this {
    this.actions.push({ kind: "drop", ...opts });
    return this;
  }

  throwObject(opts: Omit<ThrowObjectAction, "kind">): this {
    this.actions.push({ kind: "throw", ...opts });
    return this;
  }

  releaseObject(opts: {
    at: number;
    extraVel?: [number, number, number];
    spin?: [number, number, number];
    inheritHandVelocity?: number;
  }): this {
    this.actions.push({ kind: "release", ...opts });
    return this;
  }

  catchObject(opts: Omit<CatchObjectAction, "kind">): this {
    this.actions.push({ kind: "catch", ...opts });
    return this;
  }

  build(): ObjectTimelineAction[] {
    return [...this.actions].sort((a, b) => a.at - b.at);
  }
}

export function createObjectTimeline(): ObjectTimelineBuilder {
  return new ObjectTimelineBuilder();
}

/** Measures visual mesh half-extents accurately in local object space so GLBs don't require manual sizing. */
export function measureObjectHalfExtents(obj: THREE.Object3D, minHalf = 0.025): [number, number, number] {
  obj.updateMatrixWorld(true);
  const savedPos = obj.position.clone();
  const savedQuat = obj.quaternion.clone();
  obj.position.set(0, 0, 0);
  obj.quaternion.identity();
  obj.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);

  obj.position.copy(savedPos);
  obj.quaternion.copy(savedQuat);
  obj.updateMatrixWorld(true);

  return [
    Math.max(minHalf, size.x * 0.5),
    Math.max(minHalf, size.y * 0.5),
    Math.max(minHalf, size.z * 0.5),
  ];
}

/** Computes world-space palm grip position and quaternion for an actor's left or right R15 hand node. */
export function computeHandGripWorldTransform(
  rig: R15Rig,
  hand: HandSide,
  offset: [number, number, number] = DEFAULT_HAND_OFFSET,
  rotEuler: [number, number, number] = [0, 0, 0],
): { pos: THREE.Vector3; quat: THREE.Quaternion } | null {
  const handNode = hand === "left" ? rig.handL : rig.handR;
  if (!handNode) return null;

  rig.root.updateMatrixWorld(true);
  const handWorldPos = new THREE.Vector3();
  const handWorldQuat = new THREE.Quaternion();
  handNode.getWorldPosition(handWorldPos);
  handNode.getWorldQuaternion(handWorldQuat);

  const localOff = new THREE.Vector3(offset[0], offset[1], offset[2]).applyQuaternion(handWorldQuat);
  const gripPos = handWorldPos.add(localOff);

  const localRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotEuler[0], rotEuler[1], rotEuler[2], "XYZ"));
  const gripQuat = handWorldQuat.multiply(localRot);

  return { pos: gripPos, quat: gripQuat };
}

/**
 * Computes exact ballistic launch velocity `[vx, vy, vz]` to carry an object from `fromPos` to `targetPos`
 * over `flightDuration` seconds under standard gravity `g = -9.81 m/s^2`.
 */
export function computeBallisticThrowVelocity(
  fromPos: [number, number, number],
  targetPos: [number, number, number],
  flightDuration = 0.75,
  gravityY = -9.81,
): [number, number, number] {
  const T = Math.max(0.12, flightDuration);
  const vx = (targetPos[0] - fromPos[0]) / T;
  const vz = (targetPos[2] - fromPos[2]) / T;
  const vy = (targetPos[1] - fromPos[1] - 0.5 * gravityY * T * T) / T;
  return [vx, vy, vz];
}
