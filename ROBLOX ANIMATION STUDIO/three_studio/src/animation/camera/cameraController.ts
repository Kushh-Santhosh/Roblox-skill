import * as THREE from "three";
import type { RealismComposerHandle } from "../../realismEngine";
import {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotClip,
  CameraTargetRef,
  CameraTimelineConfig,
  cloneCameraPose,
  createCameraAspectInfo,
  createDefaultCameraPose,
  resolveCameraTarget,
  validateCameraPose,
} from "./cameraTypes";
import { CameraTimeline, CameraTimelineEvaluation } from "./cameraTimeline";

export type ApplyCameraOptions = {
  composer?: RealismComposerHandle | null;
  aspectInfo?: CameraAspectInfo;
};

/**
 * Stateless camera evaluator & applicator wrapping CameraTimeline and Three.js PerspectiveCamera.
 *
 * Evaluation is kept strictly separate from applying the pose to the renderer,
 * and roll is applied around the camera's local forward axis (+Z in camera space,
 * looking down -Z) AFTER look-at orientation so aim remains exact.
 */
export class CameraController {
  private readonly timeline: CameraTimeline;
  private aspectInfo: CameraAspectInfo;

  // Reusable scratch objects (never accumulate cross-frame state)
  private readonly _pos = new THREE.Vector3();
  private readonly _target = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _lookMat = new THREE.Matrix4();
  private readonly _lookQuat = new THREE.Quaternion();
  private readonly _rollQuat = new THREE.Quaternion();
  private readonly _rollAxis = new THREE.Vector3(0, 0, 1);

  constructor(config?: CameraTimelineConfig) {
    this.timeline = new CameraTimeline(config);
    this.aspectInfo = config?.defaultAspect
      ? { ...config.defaultAspect }
      : createCameraAspectInfo(720, 1280);
  }

  setAspect(width: number, height: number): CameraAspectInfo {
    this.aspectInfo = createCameraAspectInfo(width, height);
    return this.aspectInfo;
  }

  getAspectInfo(): CameraAspectInfo {
    return { ...this.aspectInfo };
  }

  registerClips(clips: readonly CameraShotClip[]): void {
    this.timeline.setClips(clips);
  }

  addShot(clip: CameraShotClip): void {
    this.timeline.addClip(clip);
  }

  removeShot(id: string): boolean {
    return this.timeline.removeClip(id);
  }

  clearShots(): void {
    this.timeline.clearClips();
  }

  getShots(): readonly CameraShotClip[] {
    return this.timeline.getClips();
  }

  resolveTarget(targetRef: CameraTargetRef, globalTime: number): [number, number, number] {
    const defPose = this.timeline.getDefaultPose();
    return resolveCameraTarget(targetRef, globalTime, defPose.target);
  }

  evaluateWithDebug(
    globalTime: number,
    aspectOverride?: CameraAspectInfo,
    outPose?: CameraPoseState,
  ): CameraTimelineEvaluation {
    return this.timeline.evaluate(
      globalTime,
      aspectOverride ?? this.aspectInfo,
      outPose ?? createDefaultCameraPose(),
    );
  }

  evaluate(
    globalTime: number,
    aspectOverride?: CameraAspectInfo,
    outPose?: CameraPoseState,
  ): CameraPoseState {
    return this.evaluateWithDebug(globalTime, aspectOverride, outPose).pose;
  }

  /**
   * Apply a validated CameraPoseState to a Three.js PerspectiveCamera (and optional RealismComposerHandle).
   * Safe for any look direction including near-vertical pitches.
   */
  applyPose(
    camera: THREE.PerspectiveCamera,
    rawPose: CameraPoseState,
    options?: ApplyCameraOptions,
  ): CameraPoseState {
    const pose = validateCameraPose(rawPose, cloneCameraPose(rawPose));

    this._pos.set(pose.position[0], pose.position[1], pose.position[2]);
    this._target.set(pose.target[0], pose.target[1], pose.target[2]);

    // Ensure non-zero look vector
    const dx = this._target.x - this._pos.x;
    const dy = this._target.y - this._pos.y;
    const dz = this._target.z - this._pos.z;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq < 1e-8) {
      this._target.set(this._pos.x, this._pos.y, this._pos.z - 1);
    }

    // Choose safe up vector when looking straight up/down
    const dirX = (this._target.x - this._pos.x) / Math.max(1e-4, Math.sqrt(Math.max(1e-8, lenSq)));
    const dirY = (this._target.y - this._pos.y) / Math.max(1e-4, Math.sqrt(Math.max(1e-8, lenSq)));
    const dirZ = (this._target.z - this._pos.z) / Math.max(1e-4, Math.sqrt(Math.max(1e-8, lenSq)));
    void dirX;
    void dirZ;
    if (Math.abs(dirY) > 0.995) {
      this._up.set(0, 0, dirY > 0 ? 1 : -1);
    } else {
      this._up.set(0, 1, 0);
    }

    camera.position.copy(this._pos);
    this._lookMat.lookAt(this._pos, this._target, this._up);
    this._lookQuat.setFromRotationMatrix(this._lookMat);

    // Apply optical roll AFTER look-at so aim direction does not drift
    if (Math.abs(pose.rollDeg) > 1e-6) {
      this._rollQuat.setFromAxisAngle(this._rollAxis, THREE.MathUtils.degToRad(pose.rollDeg));
      this._lookQuat.multiply(this._rollQuat);
    }

    camera.quaternion.copy(this._lookQuat);
    camera.updateMatrixWorld(true);

    const targetAspect = options?.aspectInfo?.aspect ?? this.aspectInfo.aspect;
    let projectionDirty = false;
    if (Math.abs(camera.fov - pose.fov) > 1e-5) {
      camera.fov = pose.fov;
      projectionDirty = true;
    }
    if (Number.isFinite(targetAspect) && targetAspect > 0 && Math.abs(camera.aspect - targetAspect) > 1e-5) {
      camera.aspect = targetAspect;
      projectionDirty = true;
    }
    if (projectionDirty) {
      camera.updateProjectionMatrix();
    }

    if (options?.composer) {
      options.composer.setDepthOfField(pose.focusDistance, pose.aperture, pose.maxBlur);
    }

    return pose;
  }

  evaluateAndApply(
    camera: THREE.PerspectiveCamera,
    globalTime: number,
    options?: ApplyCameraOptions,
  ): CameraTimelineEvaluation {
    const evaluation = this.evaluateWithDebug(globalTime, options?.aspectInfo);
    this.applyPose(camera, evaluation.pose, options);
    return evaluation;
  }
}

export function createCameraController(config?: CameraTimelineConfig): CameraController {
  return new CameraController(config);
}
