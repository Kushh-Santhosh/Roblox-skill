import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  Vec3Tuple,
  resolveShotCharacter,
  selectCharacterAnchor,
} from "../camera";
import type {
  CompositionErrorMetrics,
  CompositionSolveSettings,
  CompositionSubjectSpec,
  SubjectScreenProjection,
} from "./compositionTypes";
import {
  applyPoseToTempCamera,
  defaultPriorityForRole,
  projectWorldPoint,
} from "./compositionUtils";
import { resolveSubjectDesiredAnchor } from "./compositionRules";

const _scratchCam = new THREE.PerspectiveCamera(45, 9 / 16, 0.08, 600);
const _camRight = new THREE.Vector3();

function isExplicitPointTarget(subj: CompositionSubjectSpec): boolean {
  if (subj.role === "object" || subj.focusPart === "custom") return true;
  const t = subj.target;
  return (
    Array.isArray(t) ||
    typeof t === "function" ||
    (typeof t === "object" && t !== null && "kind" in t)
  );
}

/**
 * Evaluates normalized screen-space composition for every subject through `cameraPose` at time `time`.
 */
export function evaluateScreenSpaceComposition(
  cameraPose: CameraPoseState,
  subjects: readonly CompositionSubjectSpec[],
  aspectInfo: CameraAspectInfo,
  time: number,
  settings: CompositionSolveSettings,
  shotHint?: string,
): {
  projections: SubjectScreenProjection[];
  metrics: CompositionErrorMetrics;
} {
  applyPoseToTempCamera(_scratchCam, cameraPose, aspectInfo);
  _camRight.set(1, 0, 0).applyQuaternion(_scratchCam.quaternion).normalize();

  const hint = (shotHint ?? "").toLowerCase();
  const isCloseOrTight =
    hint.includes("close") ||
    hint.includes("ots") ||
    hint.includes("reaction") ||
    hint.includes("speaker") ||
    hint.includes("listener");

  const projections: SubjectScreenProjection[] = [];

  for (let i = 0; i < subjects.length; i++) {
    const subj = subjects[i];
    const priority = defaultPriorityForRole(subj);
    const pointOnly = isExplicitPointTarget(subj);

    let worldAnchor: Vec3Tuple;
    let worldHeadTop: Vec3Tuple;
    let worldFeet: Vec3Tuple;
    let facingDirWorld: Vec3Tuple = [0, 0, 1];
    let screenGazeX = 0;

    if (pointOnly) {
      const charResolved = resolveShotCharacter(subj.target, time, cameraPose.target);
      const h = subj.objectHeight ?? 0.45;
      worldAnchor = [...charResolved.rootPos];
      worldHeadTop = [worldAnchor[0], worldAnchor[1] + h * 0.5, worldAnchor[2]];
      worldFeet = [worldAnchor[0], worldAnchor[1] - h * 0.5, worldAnchor[2]];
    } else {
      const ch = resolveShotCharacter(subj.target, time, cameraPose.target);
      const part =
        subj.focusPart ??
        (hint.includes("wide") || hint.includes("full") ? "chest" : "head");
      worldAnchor = selectCharacterAnchor(ch, part);
      const headCrownOffset = ch.height * 0.14;
      worldHeadTop = [ch.headPos[0], ch.headPos[1] + headCrownOffset, ch.headPos[2]];
      worldFeet = [...ch.feetPos];
      facingDirWorld = [Math.sin(ch.yaw), 0, Math.cos(ch.yaw)];
      screenGazeX =
        facingDirWorld[0] * _camRight.x +
        facingDirWorld[1] * _camRight.y +
        facingDirWorld[2] * _camRight.z;
    }

    const pAnchor = projectWorldPoint(_scratchCam, worldAnchor);
    const pTop = projectWorldPoint(_scratchCam, worldHeadTop);
    const pFeet = projectWorldPoint(_scratchCam, worldFeet);

    const desiredScreenAnchor = resolveSubjectDesiredAnchor(
      subj,
      screenGazeX,
      subjects,
      settings,
      shotHint,
    );

    const inFront = pAnchor.inFront && pTop.inFront;
    const minU = settings.safeMarginX;
    const maxU = 1 - settings.safeMarginX;
    const minV = settings.safeMarginY;
    const maxV = 1 - settings.safeMarginY;

    const insideFrame =
      inFront &&
      pAnchor.u >= 0 &&
      pAnchor.u <= 1 &&
      pAnchor.v >= 0 &&
      pAnchor.v <= 1 &&
      (pointOnly || pTop.v >= -0.02);

    const checkU = pAnchor.u;
    const checkV = pAnchor.v;
    const insideSafeMargins =
      inFront &&
      checkU >= minU &&
      checkU <= maxU &&
      checkV >= minV &&
      checkV <= maxV &&
      (pointOnly || pTop.v >= settings.minHeadroomFraction * 0.85);

    let edgeViolation = 0;
    if (!inFront) {
      edgeViolation = 2.0;
    } else {
      if (checkU < minU) edgeViolation += minU - checkU;
      if (checkU > maxU) edgeViolation += checkU - maxU;
      if (checkV < minV) edgeViolation += minV - checkV;
      if (checkV > maxV) edgeViolation += checkV - maxV;
      if (!pointOnly && pTop.v < settings.minHeadroomFraction) {
        edgeViolation += (settings.minHeadroomFraction - pTop.v) * 1.4;
      }
      if ((subj.focusPart === "full" || hint.includes("full")) && pFeet.v > maxV) {
        edgeViolation += (pFeet.v - maxV) * 0.7;
      }
    }

    let headroomError = 0;
    const checkHeadroom =
      settings.enableHeadroom && !pointOnly && (subj.preserveHeadroom ?? true);
    if (checkHeadroom) {
      if (!pTop.inFront || pTop.v < settings.minHeadroomFraction) {
        headroomError = pTop.inFront
          ? (settings.minHeadroomFraction - pTop.v) * 2.2
          : 1.5;
      } else if (isCloseOrTight && pTop.v > settings.maxHeadroomFraction) {
        headroomError = (pTop.v - settings.maxHeadroomFraction) * 0.8;
      }
    }

    const screenHeightFraction =
      pTop.inFront && pFeet.inFront ? Math.max(0.01, pFeet.v - pTop.v) : 0.01;
    const anchorError = inFront
      ? Math.hypot(pAnchor.u - desiredScreenAnchor.u, pAnchor.v - desiredScreenAnchor.v)
      : 1.5;

    projections.push({
      id: subj.id,
      role: subj.role,
      priority,
      worldAnchor,
      worldHeadTop,
      worldFeet,
      facingDirWorld,
      screenAnchor: { u: pAnchor.u, v: pAnchor.v },
      headTopV: pTop.v,
      feetV: pFeet.v,
      screenHeightFraction,
      screenGazeX,
      inFrontOfCamera: inFront,
      insideFrame,
      insideSafeMargins,
      edgeViolationAmount: edgeViolation,
      headroomError,
      anchorError,
      desiredScreenAnchor,
    });
  }

  // Aggregate weighted composition score (lower is better)
  const w = settings.weights;
  let totalScore = 0;
  let meanAnchorErr = 0;
  let totalHeadroomErr = 0;
  let totalEdgeErr = 0;
  let totalScaleErr = 0;
  let totalLookErr = 0;
  let allRequiredInside = true;
  let anyHeadCropped = false;
  let weightSum = 0;

  for (let i = 0; i < projections.length; i++) {
    const p = projections[i];
    const subj = subjects[i];
    const visWeight =
      p.role === "primary"
        ? w.mainVisibility
        : p.role === "secondary" || p.role === "object"
          ? w.secondaryVisibility
          : 0.4;

    const keepInside = subj.keepInsideFrame ?? subj.role !== "background";
    if (keepInside && !p.insideFrame) {
      allRequiredInside = false;
    }
    if (subj.role !== "object" && subj.role !== "background" && (!p.inFrontOfCamera || p.headTopV < 0.01)) {
      anyHeadCropped = true;
    }

    // Subject scale comfort check
    let scaleErr = 0;
    if (subj.role === "primary" || subj.role === "secondary") {
      if (p.screenHeightFraction < settings.minSubjectScreenHeight) {
        scaleErr = (settings.minSubjectScreenHeight - p.screenHeightFraction) * 2.0;
      } else if (
        !hint.includes("extreme_close_up") &&
        p.screenHeightFraction > settings.maxSubjectScreenHeight
      ) {
        scaleErr = (p.screenHeightFraction - settings.maxSubjectScreenHeight) * 1.4;
      }
    }

    // Look room check: ensure gaze points toward open side of screen rather than cramped edge
    let lookErr = 0;
    if (
      settings.enableLookRoom &&
      (subj.preserveLookRoom ?? true) &&
      subjects.length === 1 &&
      Math.abs(p.screenGazeX) > 0.35
    ) {
      const openSpaceOnGazeSide = p.screenGazeX > 0 ? 1 - p.screenAnchor.u : p.screenAnchor.u;
      if (openSpaceOnGazeSide < 0.36) {
        lookErr = 0.36 - openSpaceOnGazeSide;
      }
    }

    // Subtle negative-space penalty if top or bottom half becomes heavily empty on tight shots
    const negSpaceErr =
      p.role === "primary" && isCloseOrTight && p.headTopV > 0.45 ? (p.headTopV - 0.45) * 0.6 : 0;

    const subjWeight = Math.max(0.1, p.priority);
    weightSum += subjWeight;

    meanAnchorErr += p.anchorError * subjWeight;
    totalHeadroomErr += p.headroomError * subjWeight;
    totalEdgeErr += p.edgeViolationAmount * visWeight;
    totalScaleErr += scaleErr * w.subjectScale;
    totalLookErr += lookErr * w.lookRoom;

    totalScore +=
      p.edgeViolationAmount * visWeight +
      p.headroomError * w.headroom * subjWeight +
      p.anchorError * w.screenPosition * subjWeight +
      scaleErr * w.subjectScale * subjWeight +
      lookErr * w.lookRoom * subjWeight +
      negSpaceErr * w.negativeSpace;
  }

  if (weightSum > 0) {
    meanAnchorErr /= weightSum;
  }

  return {
    projections,
    metrics: {
      totalScore,
      meanAnchorError: meanAnchorErr,
      headroomError: totalHeadroomErr,
      edgeViolationError: totalEdgeErr,
      scaleError: totalScaleErr,
      lookRoomError: totalLookErr,
      allRequiredInsideFrame: allRequiredInside,
      anyHeadCropped,
    },
  };
}
