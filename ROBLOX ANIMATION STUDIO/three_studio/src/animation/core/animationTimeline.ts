import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";
import { R15_BONE_KEYS, type BoneMask, type R15BoneKey, type RigPose } from "./poseTypes";
import type { LayerBlendMode } from "./poseBlender";

export type EnvelopeEasing = "linear" | "smoothstep" | "cubic";

export type ClipPoseEvaluator = (
  rig: R15Rig,
  localTime: number,
  globalTime: number,
  physicsSample: BakedActorSample | undefined,
  outPose: RigPose,
) => void;

export type TimelineClipSpec = {
  id: string;
  /** Render/layer band (0 = base, 1 = posture/emotion, 2 = upper-body gestures, 3 = head/reactions). */
  layer?: number;
  /** Priority within the same layer when multiple clips touch overlapping bones (`higher dominates`). */
  priority?: number;
  blendMode?: LayerBlendMode;
  mask?: BoneMask;
  start: number;
  duration: number;
  fadeIn?: number;
  /** Optional explicit hold duration; when omitted uses `duration - fadeIn - fadeOut`. */
  hold?: number;
  fadeOut?: number;
  weight?: number;
  easing?: EnvelopeEasing;
  evaluatePose: ClipPoseEvaluator;
};

export function applyEnvelopeEasing(u: number, easing: EnvelopeEasing = "smoothstep"): number {
  const c = THREE.MathUtils.clamp(u, 0, 1);
  if (easing === "linear") return c;
  if (easing === "cubic") {
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }
  return c * c * (3 - 2 * c);
}

/**
 * Pure stateless envelope weight `[0..peakWeight]` for `clip` at timestamp `t`.
 * Automatically scales `fadeIn` / `fadeOut` proportionally if their sum exceeds `duration` (never pops).
 */
export function computeClipEnvelopeWeight(clip: TimelineClipSpec, t: number): number {
  const dur = Math.max(0.001, clip.duration);
  const localT = t - clip.start;
  if (localT < 0 || localT > dur) return 0;

  let fi = Math.max(0, clip.fadeIn ?? Math.min(0.18, dur * 0.25));
  let fo = Math.max(0, clip.fadeOut ?? Math.min(0.20, dur * 0.25));
  if (clip.hold !== undefined) {
    const rem = Math.max(0, dur - Math.max(0, clip.hold));
    if (fi + fo > rem && fi + fo > 0) {
      const s = rem / (fi + fo);
      fi *= s;
      fo *= s;
    }
  } else if (fi + fo > dur && fi + fo > 0) {
    const s = dur / (fi + fo);
    fi *= s;
    fo *= s;
  }

  let env = 1;
  if (fi > 1e-5 && localT < fi) {
    env = applyEnvelopeEasing(localT / fi, clip.easing ?? "smoothstep");
  } else if (fo > 1e-5 && localT > dur - fo) {
    env = applyEnvelopeEasing((dur - localT) / fo, clip.easing ?? "smoothstep");
  }

  return THREE.MathUtils.clamp(env * (clip.weight ?? 1), 0, 1);
}

export type ActiveClipInstance = {
  spec: TimelineClipSpec;
  layer: number;
  priority: number;
  blendMode: LayerBlendMode;
  effectiveWeight: number;
  localTime: number;
};

/**
 * Resolves all active clips at `t`, arbitrates overlapping override priorities on shared bones cleanly
 * (suppressing lower-priority overrides proportionally as a higher-priority override fades in/out),
 * and returns a deterministic evaluation list.
 */
export function resolveActiveTimelineClips(
  clips: ReadonlyArray<TimelineClipSpec>,
  t: number,
): ActiveClipInstance[] {
  const raw: ActiveClipInstance[] = [];
  for (let i = 0; i < clips.length; i++) {
    const spec = clips[i];
    const w = computeClipEnvelopeWeight(spec, t);
    if (w <= 0.0001) continue;
    raw.push({
      spec,
      layer: spec.layer ?? 2,
      priority: spec.priority ?? 0,
      blendMode: spec.blendMode ?? "override",
      effectiveWeight: w,
      localTime: t - spec.start,
    });
  }

  raw.sort((a, b) => {
    if (a.layer !== b.layer) return a.layer - b.layer;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.spec.start !== b.spec.start) return a.spec.start - b.spec.start;
    return a.spec.id < b.spec.id ? -1 : a.spec.id > b.spec.id ? 1 : 0;
  });

  // Check if any higher-priority override within the same layer dominates a lower-priority override on a bone:
  // Because `compositeAnimationLayers` applies higher priorities AFTER lower priorities via `slerp(lower, higher, higherWeight)`,
  // when `higherWeight -> 1.0`, the higher-priority clip naturally takes 100% control, and when fading out (`1 -> 0`),
  // the lower-priority clip smoothly re-emerges without any jump!
  // We also clamp out completely occluded lower clips (`higherWeight >= 0.999` covering every bone in `lower.mask`) as an optimization.
  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    if (cur.blendMode !== "override") continue;
    const curMask = cur.spec.mask;
    let occluded = false;
    for (let j = i + 1; j < raw.length; j++) {
      const hi = raw[j];
      if (hi.layer !== cur.layer || hi.blendMode !== "override" || hi.priority <= cur.priority) continue;
      if (hi.effectiveWeight < 0.999) continue;
      const hiMask = hi.spec.mask;
      if (!hiMask) {
        occluded = true;
        break;
      }
      let coversAll = true;
      for (let b = 0; b < R15_BONE_KEYS.length; b++) {
        const key: R15BoneKey = R15_BONE_KEYS[b];
        const cw = curMask ? (curMask[key] ?? 0) : 1;
        if (cw > 0.001 && (hiMask[key] ?? 0) < 0.999) {
          coversAll = false;
          break;
        }
      }
      if (coversAll) {
        occluded = true;
        break;
      }
    }
    if (occluded) cur.effectiveWeight = 0;
  }

  return raw.filter((c) => c.effectiveWeight > 0.0001);
}
