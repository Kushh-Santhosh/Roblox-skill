import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  Vec3Tuple,
  cloneCameraPose,
  resolveShotCharacter,
  validateCameraPose,
} from "../camera";
import { applyPoseToTempCamera, projectWorldPoint } from "../composition/compositionUtils";
import {
  ContinuityCharacterInput,
  InteractionAxisState,
  LineSide,
} from "./continuityTypes";

const _scratchCam = new THREE.PerspectiveCamera(45, 9 / 16, 0.08, 600);
const _camRight = new THREE.Vector3();

/**
 * Computes instantaneous character kinematics (position, head/chest, yaw, velocity vector, speed)
 * strictly via stateless central differences around absolute time `t`.
 */
export function evaluateCharacterKinematics(
  char: ContinuityCharacterInput,
  time: number,
  sceneDuration = 60,
): {
  pos: Vec3Tuple;
  headPos: Vec3Tuple;
  chestPos: Vec3Tuple;
  yaw: number;
  velocity: Vec3Tuple;
  speed: number;
} {
  const sample = char.getSample ? char.getSample(time) : undefined;
  const resolved = resolveShotCharacter(char, time);
  const dt = 0.08;
  const tPrev = Math.max(0, time - dt);
  const tNext = Math.min(Math.max(time + dt, tPrev + 1e-4), Math.max(sceneDuration, time + dt));
  const span = Math.max(1e-4, tNext - tPrev);

  const pPrev = resolveShotCharacter(char, tPrev).rootPos;
  const pNext = resolveShotCharacter(char, tNext).rootPos;
  const vx = (pNext[0] - pPrev[0]) / span;
  const vy = (pNext[1] - pPrev[1]) / span;
  const vz = (pNext[2] - pPrev[2]) / span;

  const speed = sample?.speed ?? Math.hypot(vx, vz);

  return {
    pos: resolved.rootPos,
    headPos: resolved.headPos,
    chestPos: resolved.chestPos,
    yaw: resolved.yaw,
    velocity: [vx, vy, vz],
    speed,
  };
}

/**
 * Canonicalizes the interaction pair `[A, B]` so line orientation stays deterministic regardless of
 * which character is speaker or listener across reverse cuts.
 */
export function canonicalizeAxisPair(
  id1: string,
  id2: string,
  preferredOrder?: readonly [string, string] | null,
): [string, string] {
  if (preferredOrder) {
    const [p0, p1] = preferredOrder;
    if ((p0 === id1 && p1 === id2) || (p0 === id2 && p1 === id1)) {
      return [p0, p1];
    }
  }
  return id1 <= id2 ? [id1, id2] : [id2, id1];
}

function normalizeXZ(dx: number, dz: number): [number, number] | null {
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return null;
  return [dx / len, dz / len];
}

/**
 * Computes the deterministic line of action between two characters at absolute timestamp `time`,
 * including signed camera side and screen-left/right order.
 * When actors pass very close or nearly overlap (`< minAxisDistM`), falls back cleanly to
 * nearby timeline separation or relative facing-orthogonal axis rather than flipping wildly.
 */
export function computeInteractionAxis(params: {
  actorA: ContinuityCharacterInput;
  actorB: ContinuityCharacterInput;
  cameraPose: CameraPoseState;
  aspect: CameraAspectInfo;
  time: number;
  sceneDuration?: number;
  nearAxisThresholdM?: number;
  minAxisDistM?: number;
  preferredPairOrder?: readonly [string, string] | null;
}): InteractionAxisState {
  const minDist = params.minAxisDistM ?? 0.28;
  const nearThresh = params.nearAxisThresholdM ?? 0.28;
  const sceneDur = params.sceneDuration ?? 60;

  // Enforce canonical ordering `[A, B]` unless explicit pair order was provided
  const [idA, idB] = canonicalizeAxisPair(params.actorA.id, params.actorB.id, params.preferredPairOrder);
  const chA = idA === params.actorA.id ? params.actorA : params.actorB;
  const chB = idB === params.actorB.id ? params.actorB : params.actorA;

  const rA = resolveShotCharacter(chA, params.time);
  const rB = resolveShotCharacter(chB, params.time);

  const dx = rB.rootPos[0] - rA.rootPos[0];
  const dz = rB.rootPos[2] - rA.rootPos[2];
  const rawDist = Math.hypot(dx, dz);

  let axisDir = rawDist >= minDist ? normalizeXZ(dx, dz) : null;
  let isDegenerate = false;
  let usedFallbackAxis = false;

  // Stateless pure temporal probe before crossing/overlap (keeps axis stable while characters pass)
  if (!axisDir) {
    isDegenerate = true;
    const probeOffsets = [-0.4, -0.8, 0.4, -1.5, 0.8];
    for (let i = 0; i < probeOffsets.length; i++) {
      const pt = THREE.MathUtils.clamp(params.time + probeOffsets[i], 0, sceneDur);
      const pA = resolveShotCharacter(chA, pt);
      const pB = resolveShotCharacter(chB, pt);
      const pd = normalizeXZ(pB.rootPos[0] - pA.rootPos[0], pB.rootPos[2] - pA.rootPos[2]);
      const pLen = Math.hypot(pB.rootPos[0] - pA.rootPos[0], pB.rootPos[2] - pA.rootPos[2]);
      if (pd && pLen >= minDist) {
        axisDir = pd;
        usedFallbackAxis = true;
        break;
      }
    }
  }

  // Final deterministic fallback from A's facing or world +X
  if (!axisDir) {
    usedFallbackAxis = true;
    const faceDir = normalizeXZ(Math.sin(rA.yaw), Math.cos(rA.yaw));
    axisDir = faceDir ?? [1, 0];
  }

  // Left-hand normal in XZ: if A=(0,0) -> B=(1,0) (+X), normalXZ = (0, +1) (+Z)
  const normalXZ: [number, number] = [-axisDir[1], axisDir[0]];

  const mid: Vec3Tuple = [
    (rA.chestPos[0] + rB.chestPos[0]) * 0.5,
    (rA.chestPos[1] + rB.chestPos[1]) * 0.5,
    (rA.chestPos[2] + rB.chestPos[2]) * 0.5,
  ];

  const camOffsetX = params.cameraPose.position[0] - mid[0];
  const camOffsetZ = params.cameraPose.position[2] - mid[2];
  const signedOffsetM = camOffsetX * normalXZ[0] + camOffsetZ * normalXZ[1];

  let cameraSide: LineSide = "on_axis";
  if (signedOffsetM > nearThresh) cameraSide = "positive";
  else if (signedOffsetM < -nearThresh) cameraSide = "negative";

  applyPoseToTempCamera(_scratchCam, params.cameraPose, params.aspect);
  const projA = projectWorldPoint(_scratchCam, rA.headPos);
  const projB = projectWorldPoint(_scratchCam, rB.headPos);
  _camRight.set(1, 0, 0).applyQuaternion(_scratchCam.quaternion).normalize();

  let screenOrder: InteractionAxisState["screenOrder"] = "overlapping";
  if (projA.inFront && projB.inFront) {
    const du = projB.u - projA.u;
    if (du > 0.03) screenOrder = "A_left_B_right";
    else if (du < -0.03) screenOrder = "B_left_A_right";
  }

  return {
    actorAId: chA.id,
    actorBId: chB.id,
    anchorA: rA.chestPos,
    anchorB: rB.chestPos,
    midpoint: mid,
    axisDirXZ: axisDir,
    normalXZ,
    axisLengthM: rawDist,
    isDegenerate,
    usedFallbackAxis,
    cameraSide,
    signedOffsetM,
    screenOrder,
  };
}

/**
 * Mirrors a `CameraPoseState` across the vertical plane passing through `axis.midpoint` along `axis.axisDirXZ`,
 * keeping camera distance, elevation, pitch, and framing angle identical on the opposite 180-degree side.
 */
export function mirrorCameraPoseAcrossAxis(
  pose: CameraPoseState,
  axis: InteractionAxisState,
): CameraPoseState {
  const mirrored = cloneCameraPose(pose);
  const nx = axis.normalXZ[0];
  const nz = axis.normalXZ[1];

  // Reflect camera position across plane `(P - mid) . n = 0`
  const px = pose.position[0] - axis.midpoint[0];
  const pz = pose.position[2] - axis.midpoint[2];
  const pDotN = px * nx + pz * nz;
  mirrored.position = [
    pose.position[0] - 2 * pDotN * nx,
    pose.position[1],
    pose.position[2] - 2 * pDotN * nz,
  ];

  // Reflect target across the same axis plane so aim relative to characters stays symmetrical
  const tx = pose.target[0] - axis.midpoint[0];
  const tz = pose.target[2] - axis.midpoint[2];
  const tDotN = tx * nx + tz * nz;
  mirrored.target = [
    pose.target[0] - 2 * tDotN * nx,
    pose.target[1],
    pose.target[2] - 2 * tDotN * nz,
  ];

  // Preserve tilted aesthetic chirality under spatial mirror
  mirrored.rollDeg = -pose.rollDeg;
  return validateCameraPose(mirrored, pose);
}
