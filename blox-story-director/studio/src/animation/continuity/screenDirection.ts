import * as THREE from "three";
import { CameraAspectInfo, CameraPoseState, Vec3Tuple } from "../camera";
import { applyPoseToTempCamera } from "../composition/compositionUtils";
import {
  DirectionChangeEvent,
  ScreenDirectionTransitionCheck,
  ScreenMoveDirection,
} from "./continuityTypes";

const _scratchCam = new THREE.PerspectiveCamera(45, 9 / 16, 0.08, 600);
const _camRight = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

/**
 * Classifies projected horizontal / depth movement in camera screen space from a world velocity vector.
 */
export function classifyScreenMoveDirection(
  velocityWorld: Vec3Tuple,
  cameraPose: CameraPoseState,
  aspect: CameraAspectInfo,
  movingThreshold = 0.22,
): {
  direction: ScreenMoveDirection;
  screenVelX: number;
  screenVelZ: number;
  worldSpeedXZ: number;
} {
  const speedXZ = Math.hypot(velocityWorld[0], velocityWorld[2]);
  if (speedXZ < movingThreshold) {
    return {
      direction: "stationary",
      screenVelX: 0,
      screenVelZ: 0,
      worldSpeedXZ: speedXZ,
    };
  }

  applyPoseToTempCamera(_scratchCam, cameraPose, aspect);
  _camRight.set(1, 0, 0).applyQuaternion(_scratchCam.quaternion).normalize();
  _camFwd.set(0, 0, -1).applyQuaternion(_scratchCam.quaternion);
  _camFwd.y = 0;
  if (_camFwd.lengthSq() > 1e-6) _camFwd.normalize();

  const camRightX = _camRight.x;
  const camRightZ = _camRight.z;
  const rightLen = Math.hypot(camRightX, camRightZ) || 1;
  const screenVelX = (velocityWorld[0] * camRightX + velocityWorld[2] * camRightZ) / rightLen;
  const screenVelZ = velocityWorld[0] * _camFwd.x + velocityWorld[2] * _camFwd.z;

  if (Math.abs(screenVelX) >= Math.abs(screenVelZ) * 0.52 && Math.abs(screenVelX) > movingThreshold * 0.45) {
    return {
      direction: screenVelX > 0 ? "left_to_right" : "right_to_left",
      screenVelX,
      screenVelZ,
      worldSpeedXZ: speedXZ,
    };
  }

  return {
    direction: screenVelZ < 0 ? "toward_camera" : "away_from_camera",
    screenVelX,
    screenVelZ,
    worldSpeedXZ: speedXZ,
  };
}

/**
 * Evaluates screen-direction continuity across a cut `[prevVel -> nextVel]` with `[prevCam -> nextCam]`.
 * Distinguishes true character turns in world space (or authorized `DirectionChangeEvent`) from
 * camera-induced screen-direction reversals.
 */
export function evaluateScreenDirectionContinuity(params: {
  actorId: string | null;
  prevVelWorld: Vec3Tuple;
  nextVelWorld: Vec3Tuple;
  prevCameraPose: CameraPoseState;
  nextCameraPose: CameraPoseState;
  aspect: CameraAspectInfo;
  boundaryTime: number;
  movingThreshold?: number;
  directionChanges?: readonly DirectionChangeEvent[];
}): ScreenDirectionTransitionCheck {
  const thresh = params.movingThreshold ?? 0.22;
  const prevClass = classifyScreenMoveDirection(params.prevVelWorld, params.prevCameraPose, params.aspect, thresh);
  const nextClass = classifyScreenMoveDirection(params.nextVelWorld, params.nextCameraPose, params.aspect, thresh);

  const prevLR =
    prevClass.direction === "left_to_right" || prevClass.direction === "right_to_left";
  const nextLR =
    nextClass.direction === "left_to_right" || nextClass.direction === "right_to_left";

  if (!prevLR || !nextLR) {
    return {
      consistent: true,
      actorId: params.actorId,
      prevDirection: prevClass.direction,
      nextDirection: nextClass.direction,
      genuineWorldTurn: false,
      reason: "stationary_or_depth_motion_no_lr_flip",
    };
  }

  if (prevClass.direction === nextClass.direction) {
    return {
      consistent: true,
      actorId: params.actorId,
      prevDirection: prevClass.direction,
      nextDirection: nextClass.direction,
      genuineWorldTurn: false,
      reason: `preserved_${nextClass.direction}`,
    };
  }

  // Screen L/R flipped! Check whether actor genuinely turned in world space or has explicit turn event.
  const worldDot =
    (params.prevVelWorld[0] * params.nextVelWorld[0] +
      params.prevVelWorld[2] * params.nextVelWorld[2]) /
    (Math.max(1e-4, prevClass.worldSpeedXZ) * Math.max(1e-4, nextClass.worldSpeedXZ));

  const explicitTurn = (params.directionChanges ?? []).some((ev) => {
    if (params.actorId && ev.actorId !== params.actorId) return false;
    const end = ev.endTime ?? ev.time + 0.65;
    return params.boundaryTime >= ev.time - 0.35 && params.boundaryTime <= end;
  });

  const genuineWorldTurn = worldDot < 0.25 || explicitTurn;
  if (genuineWorldTurn) {
    return {
      consistent: true,
      actorId: params.actorId,
      prevDirection: prevClass.direction,
      nextDirection: nextClass.direction,
      genuineWorldTurn: true,
      reason: explicitTurn ? "explicit_direction_change_allowed" : "genuine_world_turn_detected",
    };
  }

  return {
    consistent: false,
    actorId: params.actorId,
    prevDirection: prevClass.direction,
    nextDirection: nextClass.direction,
    genuineWorldTurn: false,
    reason: `camera_cut_reversed_screen_direction_${prevClass.direction}_to_${nextClass.direction}`,
  };
}
