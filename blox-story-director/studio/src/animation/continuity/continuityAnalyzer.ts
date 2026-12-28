import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotContext,
  createDefaultCameraPose,
  validateCameraPose,
} from "../camera";
import { applyPoseToTempCamera, projectWorldPoint } from "../composition/compositionUtils";
import {
  CharacterContinuitySnapshot,
  ContinuityCharacterInput,
  ContinuityCorrectionStrategy,
  ContinuitySettings,
  ContinuitySolveSequenceInput,
  ContinuityTimelineClipRule,
  CrossingMode,
  InteractionAxisState,
  LineSide,
  ShotBoundaryDiagnostic,
} from "./continuityTypes";
import {
  findDecisionForClip,
  findExplicitCrossingAtBoundary,
  inferShotFamily,
  isRevealExemptShot,
  resolveActiveInteractionPair,
} from "./continuityRules";
import {
  computeInteractionAxis,
  evaluateCharacterKinematics,
  mirrorCameraPoseAcrossAxis,
} from "./lineOfAction";
import { classifyScreenMoveDirection, evaluateScreenDirectionContinuity } from "./screenDirection";
import {
  classifyScreenEyeline,
  evaluateEyelineContinuity,
  resolveCharacterGazeWorld,
} from "./eyelineContinuity";

const _scratchCam = new THREE.PerspectiveCamera(45, 9 / 16, 0.08, 600);

function evalClipPose(
  clip: ContinuitySolveSequenceInput["cameraClips"][number],
  globalTime: number,
  aspect: CameraAspectInfo,
): CameraPoseState {
  const out = createDefaultCameraPose();
  const dur = Math.max(1e-4, clip.duration);
  const localTime = THREE.MathUtils.clamp(globalTime - clip.start, 0, clip.duration);
  const ctx: CameraShotContext = {
    globalTime,
    localTime,
    duration: clip.duration,
    progress: clip.duration > 0 ? THREE.MathUtils.clamp(localTime / dur, 0, 1) : 1,
    aspect,
  };
  const ret = clip.evaluatePose(ctx, out);
  return validateCameraPose(ret ?? out, out);
}

export function buildCharacterSnapshots(params: {
  characters: readonly ContinuityCharacterInput[];
  cameraPose: CameraPoseState;
  aspect: CameraAspectInfo;
  time: number;
  sceneDuration: number;
  settings: ContinuitySettings;
  primaryPartnerMap?: Map<string, ContinuityCharacterInput>;
}): CharacterContinuitySnapshot[] {
  const { characters, cameraPose, aspect, time, sceneDuration, settings, primaryPartnerMap } = params;
  applyPoseToTempCamera(_scratchCam, cameraPose, aspect);

  return characters.map((ch) => {
    const kin = evaluateCharacterKinematics(ch, time, sceneDuration);
    const proj = projectWorldPoint(_scratchCam, kin.headPos);
    let screenSide: CharacterContinuitySnapshot["screenSide"] = "center";
    if (proj.inFront) {
      if (proj.u < 0.44) screenSide = "left";
      else if (proj.u > 0.56) screenSide = "right";
    }
    const move = classifyScreenMoveDirection(
      kin.velocity,
      cameraPose,
      aspect,
      settings.movingSpeedThreshold,
    );
    const partner =
      primaryPartnerMap?.get(ch.id) ??
      characters.find((other) => other.id === (ch.partnerId ?? "")) ??
      (characters.length === 2 ? characters.find((o) => o.id !== ch.id) : null);

    const gaze = resolveCharacterGazeWorld(ch, time, partner);
    const eyeline = classifyScreenEyeline(gaze.gazeDirWorld, cameraPose, aspect);

    return {
      id: ch.id,
      position: kin.pos,
      headPos: kin.headPos,
      chestPos: kin.chestPos,
      yaw: kin.yaw,
      facingDirWorld: [Math.sin(kin.yaw), 0, Math.cos(kin.yaw)],
      velocityWorld: kin.velocity,
      speed: kin.speed,
      isMoving: kin.speed >= settings.movingSpeedThreshold,
      screenU: proj.u,
      screenV: proj.v,
      screenSide,
      screenMoveDirection: move.direction,
      eyelineDirection: eyeline.direction,
      screenGazeX: eyeline.screenGazeX,
      gazeSource: gaze.source,
    };
  });
}

/**
 * Evaluates a complete shot sequence across all cut boundaries and derives continuity rules & diagnostics.
 */
export function analyzeShotSequenceContinuity(
  input: ContinuitySolveSequenceInput,
  settings: ContinuitySettings,
  aspect: CameraAspectInfo,
): {
  diagnostics: ShotBoundaryDiagnostic[];
  clipRules: ContinuityTimelineClipRule[];
} {
  const clips = [...input.cameraClips].sort((a, b) => a.start - b.start);
  const sceneDur =
    input.sceneDuration ??
    (clips.length > 0 ? Math.max(...clips.map((c) => c.start + Math.max(0.1, c.duration))) : 20);
  const chars = input.characters;
  const byId = new Map<string, ContinuityCharacterInput>();
  for (const c of chars) byId.set(c.id, c);

  // Establish a deterministic canonical interaction pair if >= 2 actors exist
  const defaultCanonicalOrder: [string, string] | null =
    chars.length >= 2 ? [chars[0].id, chars[1].id] : null;

  const diagnostics: ShotBoundaryDiagnostic[] = [];
  const clipRules: ContinuityTimelineClipRule[] = [];

  let establishedSide: LineSide | null = null;
  let prevFinalPose: CameraPoseState | null = null;
  let prevExitTime = 0;
  let prevClipId: string | null = null;
  let prevShotFamily: string | null = null;
  let prevSpeakerChar: ContinuityCharacterInput | null = null;
  let prevMoveActor: ContinuityCharacterInput | null = null;
  let prevMoveVel: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const dur = Math.max(0.02, clip.duration);
    const eps = Math.min(0.05, dur * 0.2);
    const entryTime = clip.start + eps;
    const midTime = clip.start + dur * 0.5;
    const exitTime = clip.start + Math.max(eps, dur - eps);

    const decision = findDecisionForClip(clip, input.decisions);
    const shotFamily = inferShotFamily(clip, decision);
    const isExempt = isRevealExemptShot(shotFamily, decision, settings);

    const rawEntryPose = evalClipPose(clip, entryTime, aspect);
    const activePairInfo = resolveActiveInteractionPair({
      time: midTime,
      decision,
      dialogue: input.dialogue,
      interactions: input.interactions,
      characters: chars,
      preferredPairOrder: defaultCanonicalOrder,
    });

    const axisBefore: InteractionAxisState | null = activePairInfo.pair
      ? computeInteractionAxis({
          actorA: activePairInfo.pair[0],
          actorB: activePairInfo.pair[1],
          cameraPose: rawEntryPose,
          aspect,
          time: entryTime,
          sceneDuration: sceneDur,
          nearAxisThresholdM: settings.nearAxisThresholdM,
          minAxisDistM: settings.degenerateAxisMinDistM,
          preferredPairOrder: [activePairInfo.pair[0].id, activePairInfo.pair[1].id],
        })
      : null;

    const axisActors: [string, string] | null = activePairInfo.pair
      ? [activePairInfo.pair[0].id, activePairInfo.pair[1].id]
      : null;

    const prevSideBeforeCut: LineSide | null = establishedSide;
    const nextSideBefore = axisBefore?.cameraSide ?? "on_axis";

    const crossingInstr = findExplicitCrossingAtBoundary(
      clip.start,
      clip.start,
      clip.start + dur,
      input.crossingInstructions,
    );
    const modeApplied: CrossingMode = crossingInstr?.mode ?? settings.defaultCrossingMode;

    // Pick moving / primary subject for screen direction analysis
    const primaryMoveChar =
      (activePairInfo.speakerId ? byId.get(activePairInfo.speakerId) : undefined) ??
      chars[0] ??
      null;
    const currMoveKin = primaryMoveChar
      ? evaluateCharacterKinematics(primaryMoveChar, entryTime, sceneDur)
      : null;

    // Screen direction continuity check vs previous clip
    const screenDirCheckBefore =
      i > 0 && prevFinalPose && currMoveKin && prevMoveActor
        ? evaluateScreenDirectionContinuity({
            actorId: primaryMoveChar?.id ?? null,
            prevVelWorld: prevMoveVel,
            nextVelWorld: currMoveKin.velocity,
            prevCameraPose: prevFinalPose,
            nextCameraPose: rawEntryPose,
            aspect,
            boundaryTime: clip.start,
            movingThreshold: settings.movingSpeedThreshold,
            directionChanges: input.directionChanges,
          })
        : {
            consistent: true,
            actorId: primaryMoveChar?.id ?? null,
            prevDirection: null,
            nextDirection: null,
            genuineWorldTurn: false,
            reason: "first_clip_or_stationary",
          };

    // Eyeline continuity check vs previous speaker
    const currSubjectChar =
      (activePairInfo.speakerId ? byId.get(activePairInfo.speakerId) : undefined) ??
      (activePairInfo.pair ? activePairInfo.pair[1] : null);
    const eyelineBefore =
      i > 0 && prevFinalPose
        ? evaluateEyelineContinuity({
            prevSpeaker: prevSpeakerChar,
            prevSpeakerCamera: prevFinalPose,
            nextListener: currSubjectChar,
            nextListenerCamera: rawEntryPose,
            aspect,
            prevTime: prevExitTime,
            nextTime: entryTime,
          })
        : {
            consistent: true,
            speakerId: null,
            listenerId: null,
            speakerGaze: null,
            listenerGaze: null,
            usedFallback: false,
            reason: "first_clip",
          };

    // Evaluate 180-degree crossing status
    const crossingDetected =
      prevSideBeforeCut !== null &&
      nextSideBefore !== "on_axis" &&
      prevSideBeforeCut !== nextSideBefore;

    let crossingAuthorized = false;
    let targetSide: LineSide | null = prevSideBeforeCut;
    let strategy: ContinuityCorrectionStrategy = "none";
    let mirrorEnabled = false;
    let reason = "continuous_with_established_axis";

    const violations: string[] = [];

    if (i === 0 || prevSideBeforeCut === null) {
      if (nextSideBefore !== "on_axis") {
        establishedSide = nextSideBefore;
      }
      targetSide = establishedSide;
      reason = "established_initial_axis_side";
    } else if (isExempt) {
      strategy = "reveal_exempted";
      crossingAuthorized = crossingDetected;
      reason = `reveal_exempted_${shotFamily}`;
    } else if (modeApplied === "allow_crossing") {
      crossingAuthorized = true;
      const desiredTarget: LineSide =
        crossingInstr?.targetSide === "flip"
          ? prevSideBeforeCut === "positive"
            ? "negative"
            : "positive"
          : crossingInstr?.targetSide ?? nextSideBefore;
      targetSide = desiredTarget === "on_axis" ? nextSideBefore : desiredTarget;
      if (
        axisBefore &&
        desiredTarget !== "on_axis" &&
        nextSideBefore !== "on_axis" &&
        nextSideBefore !== desiredTarget
      ) {
        mirrorEnabled = true;
        strategy = "mirror_across_axis";
      } else {
        strategy = "none";
      }
      if (targetSide !== "on_axis") establishedSide = targetSide;
      reason = crossingInstr?.reason ?? "explicit_crossing_allowed";
    } else if (modeApplied === "crossing_transition") {
      crossingAuthorized = true;
      const desiredTarget: LineSide =
        crossingInstr?.targetSide === "flip"
          ? prevSideBeforeCut === "positive"
            ? "negative"
            : "positive"
          : crossingInstr?.targetSide ?? nextSideBefore;
      targetSide = desiredTarget === "on_axis" ? nextSideBefore : desiredTarget;
      strategy = "crossing_transition_blend";
      if (targetSide !== "on_axis") establishedSide = targetSide;
      reason = crossingInstr?.reason ?? "smooth_crossing_transition_authorized";
    } else if (modeApplied === "reestablish_axis") {
      crossingAuthorized = true;
      strategy = "reestablish_axis_accepted";
      if (nextSideBefore !== "on_axis") establishedSide = nextSideBefore;
      targetSide = establishedSide;
      reason = crossingInstr?.reason ?? "reestablished_new_axis";
    } else {
      // `preserve_side`: enforce 180-degree side, screen direction, and eyeline match
      if (settings.enforce180DegreeRule && crossingDetected) {
        violations.push(`crossed_180_axis_${prevSideBeforeCut}_to_${nextSideBefore}`);
      }
      if (settings.enforceScreenDirection && !screenDirCheckBefore.consistent) {
        violations.push(screenDirCheckBefore.reason);
      }
      if (settings.enforceEyelineMatching && !eyelineBefore.consistent) {
        violations.push(eyelineBefore.reason);
      }

      if (violations.length > 0 && axisBefore) {
        mirrorEnabled = true;
        targetSide = prevSideBeforeCut;
        strategy = "mirror_across_axis";
        reason = `corrected_${violations.join("+")}`;
      } else {
        targetSide = nextSideBefore !== "on_axis" ? nextSideBefore : prevSideBeforeCut;
      }
    }

    // Evaluate final pose and post-correction checks for diagnostics
    const finalEntryPose =
      mirrorEnabled && axisBefore ? mirrorCameraPoseAcrossAxis(rawEntryPose, axisBefore) : rawEntryPose;

    const axisAfter =
      activePairInfo.pair && finalEntryPose !== rawEntryPose
        ? computeInteractionAxis({
            actorA: activePairInfo.pair[0],
            actorB: activePairInfo.pair[1],
            cameraPose: finalEntryPose,
            aspect,
            time: entryTime,
            sceneDuration: sceneDur,
            nearAxisThresholdM: settings.nearAxisThresholdM,
            minAxisDistM: settings.degenerateAxisMinDistM,
            preferredPairOrder: [activePairInfo.pair[0].id, activePairInfo.pair[1].id],
          })
        : axisBefore;

    const nextSideAfter = axisAfter?.cameraSide ?? nextSideBefore;

    const screenDirCheckAfter =
      mirrorEnabled && prevFinalPose && currMoveKin && prevMoveActor
        ? evaluateScreenDirectionContinuity({
            actorId: primaryMoveChar?.id ?? null,
            prevVelWorld: prevMoveVel,
            nextVelWorld: currMoveKin.velocity,
            prevCameraPose: prevFinalPose,
            nextCameraPose: finalEntryPose,
            aspect,
            boundaryTime: clip.start,
            movingThreshold: settings.movingSpeedThreshold,
            directionChanges: input.directionChanges,
          })
        : screenDirCheckBefore;

    const eyelineAfter =
      mirrorEnabled && prevFinalPose
        ? evaluateEyelineContinuity({
            prevSpeaker: prevSpeakerChar,
            prevSpeakerCamera: prevFinalPose,
            nextListener: currSubjectChar,
            nextListenerCamera: finalEntryPose,
            aspect,
            prevTime: prevExitTime,
            nextTime: entryTime,
          })
        : eyelineBefore;

    const correctionSucceeded =
      !mirrorEnabled ||
      ((!settings.enforce180DegreeRule ||
        targetSide === null ||
        targetSide === "on_axis" ||
        nextSideAfter === targetSide) &&
        (!settings.enforceScreenDirection || screenDirCheckAfter.consistent));

    const rule: ContinuityTimelineClipRule = {
      clipId: clip.id,
      start: clip.start,
      end: clip.start + dur,
      requiredSide: targetSide,
      axisActors,
      crossingMode: modeApplied,
      mirrorEnabled,
      isRevealExempt: isExempt,
      strategy,
      reason,
    };
    clipRules.push(rule);

    if (i > 0) {
      diagnostics.push({
        clipIndex: i,
        prevClipId,
        nextClipId: clip.id,
        boundaryTime: clip.start,
        prevShotFamily,
        nextShotFamily: shotFamily,
        axisActors,
        prevSide: prevSideBeforeCut,
        nextSideBefore,
        nextSideAfter,
        crossingDetected,
        crossingAuthorized,
        crossingModeApplied: modeApplied,
        screenDirectionCheck: screenDirCheckAfter,
        eyelineCheck: eyelineAfter,
        violationDetected: violations.length > 0,
        violationReasons: violations,
        correctionStrategy: strategy,
        correctionApplied: mirrorEnabled || strategy === "crossing_transition_blend",
        correctionSucceeded,
        usedFallback: axisAfter?.usedFallbackAxis ?? false,
        reason,
      });
    }

    // Track exit pose & velocity cleanly for next cut boundary
    const rawExitPose = evalClipPose(clip, exitTime, aspect);
    const axisExit =
      activePairInfo.pair && mirrorEnabled
        ? computeInteractionAxis({
            actorA: activePairInfo.pair[0],
            actorB: activePairInfo.pair[1],
            cameraPose: rawExitPose,
            aspect,
            time: exitTime,
            sceneDuration: sceneDur,
            nearAxisThresholdM: settings.nearAxisThresholdM,
            minAxisDistM: settings.degenerateAxisMinDistM,
            preferredPairOrder: [activePairInfo.pair[0].id, activePairInfo.pair[1].id],
          })
        : null;

    prevFinalPose =
      mirrorEnabled && axisExit && targetSide && axisExit.cameraSide !== targetSide
        ? mirrorCameraPoseAcrossAxis(rawExitPose, axisExit)
        : rawExitPose;
    prevExitTime = exitTime;
    prevClipId = clip.id;
    prevShotFamily = shotFamily;
    prevSpeakerChar = currSubjectChar;
    prevMoveActor = primaryMoveChar;
    prevMoveVel = primaryMoveChar
      ? evaluateCharacterKinematics(primaryMoveChar, exitTime, sceneDur).velocity
      : [0, 0, 0];
  }

  return { diagnostics, clipRules };
}
