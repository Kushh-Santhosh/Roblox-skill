import { CameraShotClip, validateCameraPose } from "../camera";
import {
  ContinuityCharacterInput,
  ContinuitySettings,
  ContinuityTimelineClipRule,
} from "./continuityTypes";
import { computeInteractionAxis, mirrorCameraPoseAcrossAxis } from "./lineOfAction";

/**
 * Compiles continuity-corrected `CameraShotClip[]` statelessly without modifying the input clips.
 * Any clip requiring side-preservation mirrors its evaluated `CameraPoseState` across the live
 * canonical interaction axis at arbitrary timestamp `t` (100% forward/reverse/shuffle deterministic).
 */
export function compileContinuityClips(params: {
  originalClips: readonly CameraShotClip[];
  clipRules: readonly ContinuityTimelineClipRule[];
  characters: readonly ContinuityCharacterInput[];
  sceneDuration: number;
  settings: ContinuitySettings;
}): CameraShotClip[] {
  const { originalClips, clipRules, characters, sceneDuration, settings } = params;
  const byClipId = new Map<string, ContinuityTimelineClipRule>();
  for (const r of clipRules) byClipId.set(r.clipId, r);

  const charById = new Map<string, ContinuityCharacterInput>();
  for (const c of characters) charById.set(c.id, c);

  const sorted = [...originalClips].sort((a, b) => a.start - b.start);

  return sorted.map((clip) => {
    const rule = byClipId.get(clip.id);
    if (!rule) return clip;

    // Preserve clips that are already continuous unless crossing_transition explicitly adds a smooth move
    if (!rule.mirrorEnabled && rule.strategy !== "crossing_transition_blend") {
      return clip;
    }

    if (rule.strategy === "crossing_transition_blend") {
      return {
        ...clip,
        transitionIn: Math.max(clip.transitionIn ?? 0, 0.72),
        transitionType:
          !clip.transitionType || clip.transitionType === "cut" ? "easeInOut" : clip.transitionType,
      };
    }

    const pairA = rule.axisActors ? charById.get(rule.axisActors[0]) : characters[0];
    const pairB = rule.axisActors ? charById.get(rule.axisActors[1]) : characters[1];
    if (!pairA || !pairB || !rule.requiredSide || rule.requiredSide === "on_axis") {
      return clip;
    }

    const requiredSide = rule.requiredSide;
    const origEval = clip.evaluatePose;

    return {
      ...clip,
      evaluatePose: (ctx, outPose) => {
        const ret = origEval(ctx, outPose);
        const origPose = validateCameraPose(ret ?? outPose, outPose);

        const axis = computeInteractionAxis({
          actorA: pairA,
          actorB: pairB,
          cameraPose: origPose,
          aspect: ctx.aspect,
          time: ctx.globalTime,
          sceneDuration,
          nearAxisThresholdM: settings.nearAxisThresholdM,
          minAxisDistM: settings.degenerateAxisMinDistM,
          preferredPairOrder: [pairA.id, pairB.id],
        });

        // Apply geometric axis mirror only when evaluated pose falls on the wrong side
        const finalPose =
          axis.cameraSide !== "on_axis" && axis.cameraSide !== requiredSide
            ? mirrorCameraPoseAcrossAxis(origPose, axis)
            : origPose;

        outPose.position = [...finalPose.position];
        outPose.target = [...finalPose.target];
        outPose.rollDeg = finalPose.rollDeg;
        outPose.fov = finalPose.fov;
        outPose.focusDistance = finalPose.focusDistance;
        outPose.aperture = finalPose.aperture;
        outPose.maxBlur = finalPose.maxBlur;
        return outPose;
      },
    };
  });
}
