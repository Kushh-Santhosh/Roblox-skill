import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  Vec3Tuple,
  createCameraAspectInfo,
  validateCameraPose,
} from "../camera";
import type {
  CompositionAnchorTarget,
  CompositionSolveSettings,
  CompositionSubjectSpec,
  NormalizedScreenPoint,
} from "./compositionTypes";
import { DEFAULT_COMPOSITION_SETTINGS } from "./compositionTypes";

const _pos = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _up = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _rollAxis = new THREE.Vector3(0, 0, 1);
const _projVec = new THREE.Vector3();

/** Merges partial composition settings cleanly without dropping nested `weights` or `collision`. */
export function resolveCompositionSettings(
  overrides?: Partial<CompositionSolveSettings>,
): CompositionSolveSettings {
  if (!overrides) {
    return {
      ...DEFAULT_COMPOSITION_SETTINGS,
      collision: { ...DEFAULT_COMPOSITION_SETTINGS.collision },
      weights: { ...DEFAULT_COMPOSITION_SETTINGS.weights },
    };
  }
  return {
    ...DEFAULT_COMPOSITION_SETTINGS,
    ...overrides,
    collision: {
      ...DEFAULT_COMPOSITION_SETTINGS.collision,
      ...overrides.collision,
    },
    weights: {
      ...DEFAULT_COMPOSITION_SETTINGS.weights,
      ...overrides.weights,
    },
  };
}

export function normalizeAspect(
  aspect?: { width: number; height: number } | CameraAspectInfo,
): CameraAspectInfo {
  if (!aspect) return createCameraAspectInfo(720, 1280);
  if ("isPortrait" in aspect) return aspect;
  return createCameraAspectInfo(aspect.width, aspect.height);
}

/** Resolves named composition anchors or explicit `{ u, v }` points. */
export function resolveAnchorTarget(
  anchor: CompositionAnchorTarget | undefined,
): NormalizedScreenPoint {
  if (!anchor) return { u: 0.5, v: 0.38 };
  if (typeof anchor !== "string") {
    return {
      u: THREE.MathUtils.clamp(anchor.u, 0.05, 0.95),
      v: THREE.MathUtils.clamp(anchor.v, 0.05, 0.95),
    };
  }
  switch (anchor) {
    case "center":
      return { u: 0.5, v: 0.46 };
    case "left_third":
      return { u: 1 / 3, v: 0.42 };
    case "right_third":
      return { u: 2 / 3, v: 0.42 };
    case "upper_third":
      return { u: 0.5, v: 1 / 3 };
    case "lower_third":
      return { u: 0.5, v: 2 / 3 };
    case "upper_left":
      return { u: 1 / 3, v: 1 / 3 };
    case "upper_right":
      return { u: 2 / 3, v: 1 / 3 };
    case "lower_left":
      return { u: 1 / 3, v: 2 / 3 };
    case "lower_right":
      return { u: 2 / 3, v: 2 / 3 };
  }
}

/**
 * Configures a reusable `THREE.PerspectiveCamera` with exact `CameraController.applyPose` optics
 * (safe up vector, Z-roll after lookAt, FOV & aspect projection matrix) for projection queries.
 */
export function applyPoseToTempCamera(
  cam: THREE.PerspectiveCamera,
  rawPose: CameraPoseState,
  aspectInfo: CameraAspectInfo,
): CameraPoseState {
  const pose = validateCameraPose(rawPose);
  _pos.set(pose.position[0], pose.position[1], pose.position[2]);
  _tgt.set(pose.target[0], pose.target[1], pose.target[2]);

  const dir = _tgt.clone().sub(_pos);
  if (dir.lengthSq() < 1e-8) {
    _tgt.set(_pos.x, _pos.y, _pos.z - 1);
    dir.set(0, 0, -1);
  } else {
    dir.normalize();
  }

  if (Math.abs(dir.y) > 0.995) {
    _up.set(0, 0, dir.y > 0 ? 1 : -1);
  } else {
    _up.set(0, 1, 0);
  }

  cam.position.copy(_pos);
  _mat.lookAt(_pos, _tgt, _up);
  _quat.setFromRotationMatrix(_mat);
  if (Math.abs(pose.rollDeg) > 1e-6) {
    _rollQuat.setFromAxisAngle(_rollAxis, THREE.MathUtils.degToRad(pose.rollDeg));
    _quat.multiply(_rollQuat);
  }
  cam.quaternion.copy(_quat);
  cam.fov = pose.fov;
  cam.aspect = aspectInfo.aspect;
  cam.near = 0.08;
  cam.far = 600;
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return pose;
}

/**
 * Projects a world point into normalized screen space (`u, v in [0..1]`, `u=0 left`, `v=0 top`).
 */
export function projectWorldPoint(
  cam: THREE.PerspectiveCamera,
  worldPoint: Vec3Tuple,
): { u: number; v: number; ndcX: number; ndcY: number; depth: number; inFront: boolean } {
  _projVec.set(worldPoint[0], worldPoint[1], worldPoint[2]);
  // Check camera-space Z (camera looks down -Z)
  const camLocal = _projVec.clone().applyMatrix4(cam.matrixWorldInverse);
  const depth = -camLocal.z;
  const inFront = depth > 0.04;

  _projVec.project(cam);
  const ndcX = _projVec.x;
  const ndcY = _projVec.y;
  const u = (ndcX + 1) * 0.5;
  const v = (1 - ndcY) * 0.5;
  return { u, v, ndcX, ndcY, depth, inFront };
}

export function defaultPriorityForRole(subj: CompositionSubjectSpec): number {
  if (subj.priority !== undefined && Number.isFinite(subj.priority)) return subj.priority;
  switch (subj.role) {
    case "primary":
      return 1.0;
    case "secondary":
      return 0.78;
    case "object":
      return 0.7;
    case "background":
      return 0.25;
  }
}

export function clampVec3Delta(
  current: Vec3Tuple,
  origin: Vec3Tuple,
  maxDelta: number,
): Vec3Tuple {
  const dx = current[0] - origin[0];
  const dy = current[1] - origin[1];
  const dz = current[2] - origin[2];
  const d = Math.hypot(dx, dy, dz);
  if (d <= maxDelta || d < 1e-8) return current;
  const scale = maxDelta / d;
  return [origin[0] + dx * scale, origin[1] + dy * scale, origin[2] + dz * scale];
}
