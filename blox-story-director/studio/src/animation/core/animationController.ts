import * as THREE from "three";
import type { BodyState, R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import {
  applyRigPoseToR15,
  captureApplyBodyPose,
  copyRigPose,
  createNeutralRigPose,
  setNeutralRigPose,
  type RigPose,
} from "./poseTypes";
import {
  blendRigPoses,
  compositeAnimationLayers,
  type EvaluatedAnimationLayer,
} from "./poseBlender";
import {
  applyEnvelopeEasing,
  resolveActiveTimelineClips,
  type EnvelopeEasing,
  type TimelineClipSpec,
} from "./animationTimeline";

export type BasePoseStateSpec = {
  state: BodyState;
  phaseOffset?: number;
  isSpeaking?: boolean;
  frozenVariant?: number;
};

export type BasePoseSegment = BasePoseStateSpec & {
  start: number;
  /** Crossfade blend duration from previous base segment into this segment (default `0.26s`). */
  crossfadeDuration?: number;
  easing?: EnvelopeEasing;
};

export type BasePoseSelector = (
  t: number,
  physicsSample?: BakedActorSample,
) => BasePoseStateSpec & { crossfadeDuration?: number };

export type CustomBasePoseEvaluator = (
  rig: R15Rig,
  t: number,
  physicsSample: BakedActorSample | undefined,
  outPose: RigPose,
) => RigPose;

/**
 * Central deterministic Phase 4A character animation controller:
 * - Preserves `applyBodyPose()` untouched as the crossfadable Layer 0 base pose foundation.
 * - Also accepts an optional Phase 4B+ `CustomBasePoseEvaluator` (`setCustomBaseEvaluator`) when driving full locomotion.
 * - Composites priority-ordered masked override and additive clips (`Layers 1+`) using shortest-arc slerp.
 * - Integrates seamlessly with Phase 1/2/3 (`ActorPhysicsSpec.evaluatePose` + `applyCharacterPhysicsToRig`).
 */
export class CharacterAnimationController {
  private readonly baseSegments: BasePoseSegment[] = [];
  private baseSelector: BasePoseSelector | null = null;
  private customBaseEvaluator: CustomBasePoseEvaluator | null = null;
  private readonly clips: TimelineClipSpec[] = [];

  // Pre-allocated scratch RigPoses reused cleanly across evaluations
  private readonly scratchPrevBase: RigPose = createNeutralRigPose();
  private readonly scratchCurBase: RigPose = createNeutralRigPose();
  private readonly scratchBase: RigPose = createNeutralRigPose();
  private readonly scratchFinal: RigPose = createNeutralRigPose();
  private readonly clipScratchPool: RigPose[] = [];

  private getClipScratch(idx: number): RigPose {
    while (this.clipScratchPool.length <= idx) {
      this.clipScratchPool.push(createNeutralRigPose());
    }
    return setNeutralRigPose(this.clipScratchPool[idx]);
  }

  /** Registers an ordered base locomotion/posture segment with automatic stateless crossfading. */
  addBaseSegment(seg: BasePoseSegment): this {
    this.baseSegments.push({ ...seg });
    this.baseSegments.sort((a, b) => a.start - b.start);
    return this;
  }

  /** Registers a dynamic stateless selector (alternative or fallback to fixed segments). */
  setBaseSelector(selector: BasePoseSelector): this {
    this.baseSelector = selector;
    return this;
  }

  /** Registers a custom quaternion-native Layer 0 evaluator (such as Phase 4B LocomotionController). */
  setCustomBaseEvaluator(evaluator: CustomBasePoseEvaluator | null): this {
    this.customBaseEvaluator = evaluator;
    return this;
  }

  /** Adds a timeline clip (`override` or `additive`, masked & prioritized). */
  addAction(clip: TimelineClipSpec): this {
    this.clips.push(clip);
    return this;
  }

  /** Removes a clip by id if reconfiguring before pre-bake. */
  removeAction(id: string): this {
    const idx = this.clips.findIndex((c) => c.id === id);
    if (idx >= 0) this.clips.splice(idx, 1);
    return this;
  }

  /** Evaluates Layer 0 base pose with smooth stateless crossfading between segment changes. */
  evaluateBasePose(
    rig: R15Rig,
    t: number,
    physicsSample: BakedActorSample | undefined,
    outPose: RigPose = this.scratchBase,
  ): RigPose {
    if (this.baseSegments.length > 0) {
      let curIdx = 0;
      for (let i = 0; i < this.baseSegments.length; i++) {
        if (this.baseSegments[i].start <= t + 1e-6) curIdx = i;
        else break;
      }
      const cur = this.baseSegments[curIdx];
      const cf = Math.max(0, cur.crossfadeDuration ?? 0.26);

      if (curIdx > 0 && cf > 1e-4) {
        const dt = t - cur.start;
        if (dt >= 0 && dt < cf) {
          const prev = this.baseSegments[curIdx - 1];
          captureApplyBodyPose(
            rig,
            prev.state,
            t,
            prev.phaseOffset ?? 0,
            prev.isSpeaking ?? false,
            prev.frozenVariant ?? 0,
            this.scratchPrevBase,
          );
          captureApplyBodyPose(
            rig,
            cur.state,
            t,
            cur.phaseOffset ?? 0,
            cur.isSpeaking ?? false,
            cur.frozenVariant ?? 0,
            this.scratchCurBase,
          );
          const alpha = applyEnvelopeEasing(dt / cf, cur.easing ?? "smoothstep");
          return blendRigPoses(this.scratchPrevBase, this.scratchCurBase, alpha, undefined, outPose);
        }
      }

      return captureApplyBodyPose(
        rig,
        cur.state,
        t,
        cur.phaseOffset ?? 0,
        cur.isSpeaking ?? false,
        cur.frozenVariant ?? 0,
        outPose,
      );
    }

    if (this.customBaseEvaluator) {
      return this.customBaseEvaluator(rig, t, physicsSample, outPose);
    }

    if (this.baseSelector) {
      const sel = this.baseSelector(t, physicsSample);
      return captureApplyBodyPose(
        rig,
        sel.state,
        t,
        sel.phaseOffset ?? 0,
        sel.isSpeaking ?? false,
        sel.frozenVariant ?? 0,
        outPose,
      );
    }

    // Default idle / walk fallback driven seamlessly from Phase 1/3 physics sample
    const autoState: BodyState =
      physicsSample && physicsSample.speed > 3.2
        ? "run"
        : physicsSample && physicsSample.speed > 0.30
          ? "walk"
          : "idle";
    return captureApplyBodyPose(rig, autoState, t, 0, false, 0, outPose);
  }

  /**
   * Computes the complete composited `RigPose` at arbitrary timestamp `t` without side effects beyond
   * temporary `applyBodyPose` capture, and applies final pose onto `rig` (unless Mode B `ragdoll`).
   */
  evaluateToPose(
    rig: R15Rig,
    t: number,
    physicsSample?: BakedActorSample,
    outPose: RigPose = createNeutralRigPose(),
  ): RigPose {
    const base = this.evaluateBasePose(rig, t, physicsSample, this.scratchBase);
    const active = resolveActiveTimelineClips(this.clips, t);
    if (active.length === 0) {
      return copyRigPose(outPose, base);
    }

    const evaluatedLayers: EvaluatedAnimationLayer[] = [];
    for (let i = 0; i < active.length; i++) {
      const inst = active[i];
      const clipPose = this.getClipScratch(i);
      if (inst.blendMode === "override") {
        copyRigPose(clipPose, base);
      }
      inst.spec.evaluatePose(rig, inst.localTime, t, physicsSample, clipPose);
      evaluatedLayers.push({
        id: inst.spec.id,
        layer: inst.layer,
        priority: inst.priority,
        blendMode: inst.blendMode,
        weight: inst.effectiveWeight,
        mask: inst.spec.mask,
        pose: clipPose,
      });
    }

    return compositeAnimationLayers(base, evaluatedLayers, outPose);
  }

  /** Evaluates all active layers deterministically and applies final transforms to `rig`. */
  evaluate(rig: R15Rig, t: number, physicsSample?: BakedActorSample): RigPose {
    // Mode B safeguard: never fight Rapier ragdoll physics over R15 transforms
    if (physicsSample?.mode === "ragdoll") {
      return this.scratchFinal;
    }
    const pose = this.evaluateToPose(rig, t, physicsSample, this.scratchFinal);
    applyRigPoseToR15(rig, pose);
    return pose;
  }

  /** Returns a callback compatible with both `ActorPhysicsSpec.evaluatePose` and `applyCharacterPhysicsToRig()`. */
  toPoseEvaluator(): (rig: R15Rig, t: number, sample: BakedActorSample) => void {
    return (rig, t, sample) => {
      this.evaluate(rig, t, sample);
    };
  }
}

export function createCharacterAnimationController(): CharacterAnimationController {
  return new CharacterAnimationController();
}
