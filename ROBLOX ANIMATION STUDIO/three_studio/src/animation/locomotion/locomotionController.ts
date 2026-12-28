import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import { blendRigPoses, compositeLayerPose } from "../core/poseBlender";
import {
  copyRigPose,
  createNeutralRigPose,
  type RigPose,
} from "../core/poseTypes";
import { applyFootPlantingAndGrounding, type FootPlantingOptions } from "./footPlanting";
import { evaluateIdlePose, type IdleEvalOptions } from "./idle";
import { evaluateJumpFallLandPose, evaluateStairClimbPose } from "./jump";
import {
  analyzeLocomotionTrack,
  type BakedLocomotionTrack,
  type LocomotionMotionSample,
  type LocomotionTrackOptions,
} from "./locomotionTrack";
import { evaluateRunPose } from "./run";
import { evaluateTurningAdditiveLayer } from "./turning";
import {
  evaluateBackwardWalkPose,
  evaluateSideStepPose,
  evaluateWalkPose,
} from "./walk";

export type LocomotionControllerOptions = LocomotionTrackOptions & {
  actorTrack: ReadonlyArray<BakedActorSample>;
  fps?: number;
  idleOptions?: IdleEvalOptions;
  turnGain?: number;
  footPlanting?: FootPlantingOptions;
};

export type LocomotionController = {
  readonly bakedTrack: BakedLocomotionTrack;
  sampleMotion: (t: number) => LocomotionMotionSample;
  /** Evaluates the complete Phase 4B locomotion `RigPose` at arbitrary timestamp `t` into `outPose`. */
  evaluatePose: (
    rig: R15Rig,
    t: number,
    physicsSample: BakedActorSample | undefined,
    outPose?: RigPose,
  ) => RigPose;
};

/**
 * Reusable Phase 4B Locomotion Controller:
 * - Pre-analyzes an immutable Phase 1–3 physics track (`distance-locked gaitPhase`, `yawRate`, `accel`, stairs, directional velocity).
 * - Smoothly cross-blends `idle`, `walk`, `run`, `backward`, `side-step`, `stairs`, `jump`, `fall`, and `land` via shortest-arc slerp.
 * - Overlays turning look/bank and runs deterministic R15 2-bone IK `footPlanting` to eliminate ground penetration & sliding.
 * - Plugs directly into `CharacterAnimationController.setCustomBaseEvaluator(loco.evaluatePose)` so Phase 4A gestures layer cleanly!
 */
export function createLocomotionController(
  opts: LocomotionControllerOptions,
): LocomotionController {
  const bakedTrack = analyzeLocomotionTrack(opts.actorTrack, opts.fps ?? 30, opts);

  // Reusable scratch RigPoses (zero allocations per frame)
  const scratchIdle = createNeutralRigPose();
  const scratchWalk = createNeutralRigPose();
  const scratchRun = createNeutralRigPose();
  const scratchBack = createNeutralRigPose();
  const scratchSide = createNeutralRigPose();
  const scratchStairs = createNeutralRigPose();
  const scratchAir = createNeutralRigPose();
  const scratchTurn = createNeutralRigPose();
  const scratchAccum = createNeutralRigPose();

  const evaluatePose = (
    rig: R15Rig,
    t: number,
    physicsSample: BakedActorSample | undefined,
    outPose: RigPose = createNeutralRigPose(),
  ): RigPose => {
    const motion = bakedTrack.sample(t);
    const w = motion.weights;

    // 1. Blend ground gait candidates smoothly (skip evaluating near-zero branches for speed)
    let totalW = 0;
    const accumulate = (candidatePose: RigPose, weight: number) => {
      if (weight <= 0.002) return;
      if (totalW <= 0) {
        copyRigPose(scratchAccum, candidatePose);
        totalW = weight;
      } else {
        const nextTotal = totalW + weight;
        blendRigPoses(scratchAccum, candidatePose, weight / nextTotal, undefined, scratchAccum);
        totalW = nextTotal;
      }
    };

    if (w.idle > 0.002) {
      evaluateIdlePose(rig, t, motion, scratchIdle, opts.idleOptions);
      accumulate(scratchIdle, w.idle);
    }
    if (w.walk > 0.002) {
      evaluateWalkPose(rig, t, motion, scratchWalk);
      accumulate(scratchWalk, w.walk);
    }
    if (w.run > 0.002) {
      evaluateRunPose(rig, t, motion, scratchRun);
      accumulate(scratchRun, w.run);
    }
    if (w.backward > 0.002) {
      evaluateBackwardWalkPose(rig, t, motion, scratchBack);
      accumulate(scratchBack, w.backward);
    }
    if (w.sidestep > 0.002) {
      evaluateSideStepPose(rig, t, motion, scratchSide);
      accumulate(scratchSide, w.sidestep);
    }
    if (w.stairs > 0.002) {
      evaluateStairClimbPose(rig, t, motion, scratchStairs);
      accumulate(scratchStairs, w.stairs);
    }

    const airOrLandW = Math.max(w.jump, w.fall, w.land);
    if (airOrLandW > 0.002) {
      evaluateJumpFallLandPose(rig, t, motion, scratchAir);
      accumulate(scratchAir, airOrLandW);
    }

    if (totalW <= 0.001) {
      evaluateIdlePose(rig, t, motion, scratchAccum, opts.idleOptions);
    }

    copyRigPose(outPose, scratchAccum);

    // 2. Additive turning look-ahead & body banking layer (skip when airborne/ragdolled)
    if (motion.grounded && w.turn > 0.002) {
      evaluateTurningAdditiveLayer(motion, scratchTurn, opts.turnGain ?? 1.0);
      compositeLayerPose(outPose, scratchTurn, 1.0, "additive", undefined, outPose);
    }

    // 3. Terrain & stair foot-planting + anti-penetration grounding
    const plantOpts: FootPlantingOptions =
      physicsSample && (physicsSample.state === "stumbling" || physicsSample.state === "knockback")
        ? { ...opts.footPlanting, enabled: false }
        : (opts.footPlanting ?? {});
    applyFootPlantingAndGrounding(rig, outPose, motion, plantOpts);

    return outPose;
  };

  return {
    bakedTrack,
    sampleMotion: (t: number) => bakedTrack.sample(t),
    evaluatePose,
  };
}
