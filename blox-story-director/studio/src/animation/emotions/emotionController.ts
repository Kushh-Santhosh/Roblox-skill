import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import type { CharacterAnimationController } from "../core/animationController";
import type { TimelineClipSpec } from "../core/animationTimeline";
import { blendRigPoses, compositeLayerPose } from "../core/poseBlender";
import {
  MASK_UPPER_BODY,
  copyRigPose,
  createNeutralRigPose,
  setNeutralRigPose,
  type RigPose,
} from "../core/poseTypes";
import {
  EMOTION_FULL_STANDING_MASK,
  EMOTION_LOCOMOTION_SAFE_MASK,
  evaluateEmotionFacialSample,
  evaluateEmotionRigPose,
  type EmotionFacialSample,
  type EmotionName,
} from "./emotionPoses";

export type EmotionSegmentSpec = {
  id?: string;
  emotion: EmotionName;
  /** Target emotion strength in `[0..1]` (default `1.0`). */
  intensity?: number;
  start: number;
  /** Smooth crossfade duration into this emotion from the preceding emotion segment (default `0.40s`). */
  fadeDuration?: number;
};

export type EmotionStateSnapshot = {
  activeEmotion: EmotionName;
  previousEmotion: EmotionName;
  intensity: number;
  blendAlpha: number;
};

/**
 * Reusable Phase 4D Emotional Acting Controller:
 * - Stateless, deterministic timeline evaluation across arbitrary forward/backward/random frames.
 * - Cross-blends full-body emotion poses cleanly (`0..1` intensity) onto `CharacterAnimationController` Layer 1.
 * - Automatically protects lower-body walking/running strides (`EMOTION_LOCOMOTION_SAFE_MASK`) when moving,
 *   while activating full stance/pelvis/torso/shoulder/arm/hand/head expression when standing.
 * - Outputs synchronized facial acting (`HDFaceMood`, `BrowMode`, pupil `lookX/lookY`, `flushLevel`, `sweat`, `forceTears`).
 */
export class EmotionController {
  private readonly segments: Array<Required<Omit<EmotionSegmentSpec, "id">> & { id: string }> = [];

  private readonly scratchPrev = createNeutralRigPose();
  private readonly scratchCur = createNeutralRigPose();
  private readonly scratchTemp = createNeutralRigPose();
  private readonly scratchTarget = createNeutralRigPose();

  addEmotion(seg: EmotionSegmentSpec): this {
    this.segments.push({
      id: seg.id ?? `emo_${this.segments.length}_${seg.emotion}`,
      emotion: seg.emotion,
      intensity: THREE.MathUtils.clamp(seg.intensity ?? 1.0, 0, 1),
      start: seg.start,
      fadeDuration: Math.max(0, seg.fadeDuration ?? 0.40),
    });
    this.segments.sort((a, b) => a.start - b.start);
    return this;
  }

  sampleState(t: number): EmotionStateSnapshot {
    if (this.segments.length === 0) {
      return {
        activeEmotion: "neutral",
        previousEmotion: "neutral",
        intensity: 0,
        blendAlpha: 1,
      };
    }

    let curIdx = -1;
    for (let i = 0; i < this.segments.length; i++) {
      if (this.segments[i].start <= t + 1e-6) curIdx = i;
      else break;
    }
    if (curIdx < 0) {
      return {
        activeEmotion: "neutral",
        previousEmotion: "neutral",
        intensity: 0,
        blendAlpha: 1,
      };
    }

    const cur = this.segments[curIdx];
    const prev = curIdx > 0 ? this.segments[curIdx - 1] : null;
    const cf = cur.fadeDuration;
    const dt = t - cur.start;

    if (cf > 1e-4 && dt >= 0 && dt < cf) {
      const u = dt / cf;
      const alpha = u * u * (3 - 2 * u);
      const prevInt = prev ? prev.intensity : 0;
      return {
        activeEmotion: cur.emotion,
        previousEmotion: prev ? prev.emotion : "neutral",
        intensity: THREE.MathUtils.lerp(prevInt, cur.intensity, alpha),
        blendAlpha: alpha,
      };
    }

    return {
      activeEmotion: cur.emotion,
      previousEmotion: prev ? prev.emotion : "neutral",
      intensity: cur.intensity,
      blendAlpha: 1,
    };
  }

  /**
   * Evaluates the emotional acting posture at timestamp `t` into `outPose`.
   * Smoothly crossfades transitions between sequential emotions at arbitrary timestamps.
   */
  evaluatePose(
    _rig: R15Rig,
    t: number,
    physicsSample: BakedActorSample | undefined,
    outPose: RigPose = createNeutralRigPose(),
  ): RigPose {
    const snap = this.sampleState(t);
    const isMoving = !!physicsSample && (physicsSample.speed > 0.25 || !physicsSample.grounded);

    if (snap.blendAlpha >= 0.999 || snap.previousEmotion === snap.activeEmotion) {
      return evaluateEmotionRigPose(snap.activeEmotion, snap.intensity, t, isMoving, outPose);
    }

    let curIdx = 0;
    for (let i = 0; i < this.segments.length; i++) {
      if (this.segments[i].start <= t + 1e-6) curIdx = i;
      else break;
    }
    const curSeg = this.segments[curIdx];
    const prevSeg = curIdx > 0 ? this.segments[curIdx - 1] : null;

    evaluateEmotionRigPose(
      prevSeg ? prevSeg.emotion : "neutral",
      prevSeg ? prevSeg.intensity : 0,
      t,
      isMoving,
      this.scratchPrev,
    );
    evaluateEmotionRigPose(
      curSeg.emotion,
      curSeg.intensity,
      t,
      isMoving,
      this.scratchCur,
    );
    return blendRigPoses(this.scratchPrev, this.scratchCur, snap.blendAlpha, undefined, outPose);
  }

  /**
   * Composites the emotional performance layer onto an existing Layer 0 pose cleanly:
   * preserves legs during walking/running (`EMOTION_LOCOMOTION_SAFE_MASK`), and includes gentle stance/knees when idle.
   */
  applyEmotionOverlay(
    rig: R15Rig,
    t: number,
    physicsSample: BakedActorSample | undefined,
    targetPose: RigPose,
  ): RigPose {
    const snap = this.sampleState(t);
    if (snap.intensity <= 0.002 && snap.blendAlpha >= 0.999) return targetPose;

    const emoPose = this.evaluatePose(rig, t, physicsSample, this.scratchTemp);
    const isMoving = !!physicsSample && (physicsSample.speed > 0.25 || !physicsSample.grounded);
    const mask = isMoving ? EMOTION_LOCOMOTION_SAFE_MASK : EMOTION_FULL_STANDING_MASK;

    // Preserve standing pelvis vertical lift (`idle breath` + emotion posture) while shifting torso/head/arms cleanly
    return compositeLayerPose(targetPose, emoPose, 1.0, "additive", mask, targetPose);
  }

  /** Returns synchronized `comicFace2D` mood, eyebrow mode, eye look, blush & sweat flags for timestamp `t`. */
  sampleFacialState(t: number): EmotionFacialSample {
    const snap = this.sampleState(t);
    const prevSample = evaluateEmotionFacialSample(snap.previousEmotion, snap.intensity, t);
    const curSample = evaluateEmotionFacialSample(snap.activeEmotion, snap.intensity, t);

    if (snap.blendAlpha >= 0.999) return curSample;

    const pickCur = snap.blendAlpha >= 0.45;
    return {
      emotion: pickCur ? curSample.emotion : prevSample.emotion,
      intensity: snap.intensity,
      mood: pickCur ? curSample.mood : prevSample.mood,
      browMode: pickCur ? curSample.browMode : prevSample.browMode,
      lookX: THREE.MathUtils.lerp(prevSample.lookX, curSample.lookX, snap.blendAlpha),
      lookY: THREE.MathUtils.lerp(prevSample.lookY, curSample.lookY, snap.blendAlpha),
      flushLevel: THREE.MathUtils.lerp(prevSample.flushLevel, curSample.flushLevel, snap.blendAlpha),
      sweat: pickCur ? curSample.sweat : prevSample.sweat,
      forceTears: pickCur ? curSample.forceTears : prevSample.forceTears,
    };
  }

  /**
   * Builds a single Phase 4A `TimelineClipSpec` (`layer: 1, blendMode: "additive"`) that sits cleanly
   * above Phase 4B locomotion (`layer 0`) and beneath Phase 4C discrete upper-body actions (`layer 2+`).
   */
  toTimelineClip(opts: {
    id?: string;
    start?: number;
    duration?: number;
    layer?: number;
    priority?: number;
  } = {}): TimelineClipSpec {
    const start = opts.start ?? 0;
    const duration =
      opts.duration ??
      (this.segments.length > 0 ? this.segments[this.segments.length - 1].start + 120 : 120);

    return {
      id: opts.id ?? "emotion_performance_layer",
      layer: opts.layer ?? 1,
      priority: opts.priority ?? 1,
      blendMode: "additive",
      mask: EMOTION_FULL_STANDING_MASK,
      start,
      duration,
      fadeIn: 0,
      fadeOut: 0,
      evaluatePose: (rig, _localT, globalT, sample, outPose) => {
        setNeutralRigPose(this.scratchTarget);
        const raw = this.evaluatePose(rig, globalT, sample, this.scratchTarget);
        // Zero out pelvis & leg deltas automatically whenever character is walking/running/airborne
        const isMoving = !!sample && (sample.speed > 0.25 || !sample.grounded);
        if (isMoving) {
          raw.pelvisOffset = [0, 0, 0];
          raw.quats.pelvis = [0, 0, 0, 1];
          raw.quats.hipL = [0, 0, 0, 1];
          raw.quats.hipR = [0, 0, 0, 1];
          raw.quats.kneeL = [0, 0, 0, 1];
          raw.quats.kneeR = [0, 0, 0, 1];
        }
        copyRigPose(outPose, raw);
      },
    };
  }

  /** Registers this `EmotionController` cleanly onto a `CharacterAnimationController` as Layer 1. */
  attachToController(
    ctl: CharacterAnimationController,
    opts?: { id?: string; start?: number; duration?: number; layer?: number; priority?: number },
  ): this {
    ctl.addAction(this.toTimelineClip(opts));
    return this;
  }
}

export function createEmotionController(): EmotionController {
  return new EmotionController();
}
