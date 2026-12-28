import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  Vec3Tuple,
  resolveShotCharacter,
} from "../camera";
import { applyPoseToTempCamera } from "../composition/compositionUtils";
import {
  CharacterContinuitySnapshot,
  ContinuityCharacterInput,
  EyelineDirection,
  EyelineMatchResult,
} from "./continuityTypes";

const _scratchCam = new THREE.PerspectiveCamera(45, 9 / 16, 0.08, 600);
const _camRight = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

/**
 * Resolves a character's gaze vector honestly from:
 * 1) `facialCtl.eyeController` world target if actively focused, else
 * 2) active interaction partner head position if partner is specified, else
 * 3) character facing/head yaw (flagged explicitly as `facing_yaw_fallback`).
 * Never invents arbitrary synthetic gaze data.
 */
export function resolveCharacterGazeWorld(
  char: ContinuityCharacterInput,
  time: number,
  partner?: ContinuityCharacterInput | null,
): {
  gazeDirWorld: Vec3Tuple;
  source: CharacterContinuitySnapshot["gazeSource"];
} {
  const selfResolved = resolveShotCharacter(char, time);

  if (char.facialCtl) {
    const sample = char.getSample ? char.getSample(time) : undefined;
    const faceEval = char.facialCtl.evaluate(time, { rig: char.rig, physicsSample: sample ?? undefined });
    const lookX = faceEval.cinema.lookX ?? 0;
    // Transform local eye offset (+X left in Roblox rig, +Z forward) into world direction
    const localLook = new THREE.Vector3(lookX * 0.45, 0, 1).normalize();
    localLook.applyAxisAngle(new THREE.Vector3(0, 1, 0), selfResolved.yaw);
    if (Math.abs(lookX) > 0.08 || partner == null) {
      return {
        gazeDirWorld: [localLook.x, localLook.y, localLook.z],
        source: "facial_controller",
      };
    }
  }

  const hasExplicitYaw =
    Boolean(char.getYaw) ||
    Boolean(char.rig) ||
    Boolean(char.getSample && char.getSample(time));

  if (hasExplicitYaw) {
    return {
      gazeDirWorld: [Math.sin(selfResolved.yaw), 0, Math.cos(selfResolved.yaw)],
      source: "facing_yaw_fallback",
    };
  }

  if (partner) {
    const partResolved = resolveShotCharacter(partner, time);
    const dx = partResolved.headPos[0] - selfResolved.headPos[0];
    const dy = partResolved.headPos[1] - selfResolved.headPos[1];
    const dz = partResolved.headPos[2] - selfResolved.headPos[2];
    const len = Math.hypot(dx, dy, dz);
    if (len > 0.15) {
      return {
        gazeDirWorld: [dx / len, dy / len, dz / len],
        source: "interaction_partner",
      };
    }
  }

  return {
    gazeDirWorld: [Math.sin(selfResolved.yaw), 0, Math.cos(selfResolved.yaw)],
    source: "facing_yaw_fallback",
  };
}

export function classifyScreenEyeline(
  gazeDirWorld: Vec3Tuple,
  cameraPose: CameraPoseState,
  aspect: CameraAspectInfo,
): { direction: EyelineDirection; screenGazeX: number } {
  applyPoseToTempCamera(_scratchCam, cameraPose, aspect);
  _camRight.set(1, 0, 0).applyQuaternion(_scratchCam.quaternion).normalize();
  _camFwd.set(0, 0, -1).applyQuaternion(_scratchCam.quaternion).normalize();

  const gx = gazeDirWorld[0];
  const gz = gazeDirWorld[2];
  const rightProj = gx * _camRight.x + gz * _camRight.z;
  const fwdProj = gx * _camFwd.x + gz * _camFwd.z; // <0 means looking toward camera, >0 away

  if (Math.abs(rightProj) > 0.24) {
    return {
      direction: rightProj > 0 ? "looking_right" : "looking_left",
      screenGazeX: rightProj,
    };
  }
  return {
    direction: fwdProj <= 0 ? "looking_at_camera" : "looking_away",
    screenGazeX: rightProj,
  };
}

/**
 * Checks reverse-shot eyeline consistency: when two interacting characters face each other
 * across consecutive shots (`speaker` in shot 1 vs `listener` in shot 2), one looking screen-right
 * requires the other to look screen-left cleanly (never both pointing the same direction).
 */
export function evaluateEyelineContinuity(params: {
  prevSpeaker: ContinuityCharacterInput | null;
  prevSpeakerCamera: CameraPoseState;
  nextListener: ContinuityCharacterInput | null;
  nextListenerCamera: CameraPoseState;
  aspect: CameraAspectInfo;
  prevTime: number;
  nextTime: number;
}): EyelineMatchResult {
  const { prevSpeaker, nextListener, prevSpeakerCamera, nextListenerCamera, aspect, prevTime, nextTime } =
    params;

  if (!prevSpeaker || !nextListener || prevSpeaker.id === nextListener.id) {
    return {
      consistent: true,
      speakerId: prevSpeaker?.id ?? null,
      listenerId: nextListener?.id ?? null,
      speakerGaze: null,
      listenerGaze: null,
      usedFallback: false,
      reason: "same_subject_or_non_dialogue_cut",
    };
  }

  const gA = resolveCharacterGazeWorld(prevSpeaker, prevTime, nextListener);
  const gB = resolveCharacterGazeWorld(nextListener, nextTime, prevSpeaker);
  const usedFallback = gA.source === "facing_yaw_fallback" || gB.source === "facing_yaw_fallback";

  const eA = classifyScreenEyeline(gA.gazeDirWorld, prevSpeakerCamera, aspect);
  const eB = classifyScreenEyeline(gB.gazeDirWorld, nextListenerCamera, aspect);

  const aLR = eA.direction === "looking_right" || eA.direction === "looking_left";
  const bLR = eB.direction === "looking_right" || eB.direction === "looking_left";

  if (!aLR || !bLR) {
    return {
      consistent: true,
      speakerId: prevSpeaker.id,
      listenerId: nextListener.id,
      speakerGaze: eA.direction,
      listenerGaze: eB.direction,
      usedFallback,
      reason: "non_lateral_eyeline_acceptable",
    };
  }

  const opposing = eA.direction !== eB.direction;
  return {
    consistent: opposing,
    speakerId: prevSpeaker.id,
    listenerId: nextListener.id,
    speakerGaze: eA.direction,
    listenerGaze: eB.direction,
    usedFallback,
    reason: opposing
      ? `eyelines_matched_${eA.direction}_vs_${eB.direction}`
      : `eyeline_contradiction_both_${eA.direction}`,
  };
}
