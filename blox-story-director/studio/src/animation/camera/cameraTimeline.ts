import {
  CameraAspectInfo,
  CameraPoseState,
  CameraShotClip,
  CameraShotContext,
  CameraTimelineConfig,
  DEFAULT_CAMERA_POSE,
  cloneCameraPose,
  copyCameraPose,
  createCameraAspectInfo,
  createDefaultCameraPose,
  validateCameraPose,
} from "./cameraTypes";
import { interpolateCameraPoses } from "./cameraTransitions";

export type CameraTimelineEvalDebug = {
  activeClipIds: string[];
  winningClipId: string | null;
  blendedFromClipId: string | null;
  blendAlpha: number | null;
};

export type CameraTimelineEvaluation = {
  pose: CameraPoseState;
  debug: CameraTimelineEvalDebug;
};

function compareClipsDeterministic(a: CameraShotClip, b: CameraShotClip): number {
  const layerDiff = (a.layer ?? 0) - (b.layer ?? 0);
  if (layerDiff !== 0) return layerDiff;
  const prioDiff = (a.priority ?? 0) - (b.priority ?? 0);
  if (prioDiff !== 0) return prioDiff;
  const startDiff = a.start - b.start;
  if (startDiff !== 0) return startDiff;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function clampTransitionWindows(clip: CameraShotClip): {
  transIn: number;
  transOut: number;
} {
  const duration = Math.max(0, clip.duration);
  let transIn = Math.max(0, Number.isFinite(clip.transitionIn) ? (clip.transitionIn as number) : 0);
  let transOut = Math.max(0, Number.isFinite(clip.transitionOut) ? (clip.transitionOut as number) : 0);
  const sum = transIn + transOut;
  if (sum > duration && sum > 0) {
    const scale = duration / sum;
    transIn *= scale;
    transOut *= scale;
  }
  return { transIn, transOut };
}

function evaluateSingleClip(
  clip: CameraShotClip,
  globalTime: number,
  aspect: CameraAspectInfo,
  outPose: CameraPoseState,
): CameraPoseState {
  const safeDuration = Math.max(1e-6, clip.duration);
  const localTime = globalTime - clip.start;
  const progress = Math.min(1, Math.max(0, localTime / safeDuration));
  const ctx: CameraShotContext = {
    globalTime,
    localTime,
    duration: clip.duration,
    progress,
    aspect,
  };
  const ret = clip.evaluatePose(ctx, outPose);
  const validated = validateCameraPose(ret ?? outPose, DEFAULT_CAMERA_POSE);
  return copyCameraPose(outPose, validated);
}

/**
 * Stateless, deterministic camera shot timeline.
 *
 * Arbitration & blending rules:
 * 1. Valid clips have finite start and duration > 0, active over half-open [start, start + duration).
 * 2. Active clips sort ascending by (layer ?? 0), (priority ?? 0), start, id.
 *    Later elements in the sorted stack override earlier ones; equal (layer, priority) ties
 *    break deterministically by later start time, then lexicographically greater id.
 * 3. If the bottom-most active clip (stack[0]) is inside its transitionIn window and an
 *    immediately preceding clip abuts its start (prevEnd === cur.start within 1e-4s on the same
 *    or lower layer), the timeline blends smoothly from prev(globalTime) into cur(globalTime).
 * 4. Each higher-precedence active clip stack[i] (i >= 1) blends smoothly over the accumulated
 *    pose using its transitionIn / transitionOut envelope and transitionType (or instant 1.0 for "cut").
 * 5. No frame-dependent accumulated state is stored; any timestamp order produces identical results.
 */
export class CameraTimeline {
  private readonly defaultPose: CameraPoseState;
  private readonly defaultAspect: CameraAspectInfo;
  private clips: CameraShotClip[] = [];

  constructor(config?: CameraTimelineConfig) {
    this.defaultPose = createDefaultCameraPose(config?.defaultPose);
    this.defaultAspect = config?.defaultAspect
      ? { ...config.defaultAspect }
      : createCameraAspectInfo(720, 1280);
  }

  setClips(clips: readonly CameraShotClip[]): void {
    this.clips = clips.map((clip) => ({ ...clip }));
  }

  addClip(clip: CameraShotClip): void {
    const idx = this.clips.findIndex((c) => c.id === clip.id);
    if (idx >= 0) {
      this.clips[idx] = { ...clip };
    } else {
      this.clips.push({ ...clip });
    }
  }

  removeClip(id: string): boolean {
    const idx = this.clips.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    this.clips.splice(idx, 1);
    return true;
  }

  clearClips(): void {
    this.clips = [];
  }

  getClips(): readonly CameraShotClip[] {
    return this.clips;
  }

  getDefaultPose(outPose?: CameraPoseState): CameraPoseState {
    return copyCameraPose(outPose ?? createDefaultCameraPose(), this.defaultPose);
  }

  evaluate(
    globalTime: number,
    aspect: CameraAspectInfo = this.defaultAspect,
    outPose?: CameraPoseState,
  ): CameraTimelineEvaluation {
    const targetPose = outPose ?? cloneCameraPose(this.defaultPose);
    const t = Number.isFinite(globalTime) ? globalTime : 0;

    const validClips = this.clips.filter(
      (c) => Number.isFinite(c.start) && Number.isFinite(c.duration) && c.duration > 0,
    );

    const active = validClips
      .filter((c) => t >= c.start && t < c.start + c.duration)
      .sort(compareClipsDeterministic);

    if (active.length === 0) {
      copyCameraPose(targetPose, this.defaultPose);
      return {
        pose: targetPose,
        debug: {
          activeClipIds: [],
          winningClipId: null,
          blendedFromClipId: null,
          blendAlpha: null,
        },
      };
    }

    const baseClip = active[0];
    const basePose = cloneCameraPose(this.defaultPose);
    evaluateSingleClip(baseClip, t, aspect, basePose);

    let blendedFromClipId: string | null = null;
    let lastBlendAlpha: number | null = null;

    // Handle smooth transition-in from an immediately abutting preceding shot on base/lower layer
    const { transIn: baseTransIn, transOut: baseTransOut } = clampTransitionWindows(baseClip);
    const baseLocalTime = t - baseClip.start;
    if (
      baseTransIn > 0 &&
      baseLocalTime >= 0 &&
      baseLocalTime < baseTransIn &&
      baseClip.transitionType !== "cut"
    ) {
      const baseLayer = baseClip.layer ?? 0;
      const precedingCandidates = validClips
        .filter((c) => {
          if (c.id === baseClip.id) return false;
          if ((c.layer ?? 0) > baseLayer) return false;
          const end = c.start + c.duration;
          return Math.abs(end - baseClip.start) <= 1e-4;
        })
        .sort(compareClipsDeterministic);

      const prevClip = precedingCandidates.length > 0
        ? precedingCandidates[precedingCandidates.length - 1]
        : null;

      if (prevClip) {
        const prevPose = cloneCameraPose(this.defaultPose);
        evaluateSingleClip(prevClip, t, aspect, prevPose);
        const alpha = baseLocalTime / baseTransIn;
        interpolateCameraPoses(
          prevPose,
          basePose,
          alpha,
          baseClip.transitionType ?? "smoothstep",
          basePose,
        );
        blendedFromClipId = prevClip.id;
        lastBlendAlpha = alpha;
      }
    } else if (
      active.length === 1 &&
      baseTransOut > 0 &&
      baseLocalTime > baseClip.duration - baseTransOut &&
      baseClip.transitionType !== "cut"
    ) {
      const baseLayer = baseClip.layer ?? 0;
      const baseEnd = baseClip.start + baseClip.duration;
      const hasImmediateSuccessor = validClips.some(
        (c) => c.id !== baseClip.id && (c.layer ?? 0) <= baseLayer && Math.abs(c.start - baseEnd) <= 1e-4,
      );
      if (!hasImmediateSuccessor) {
        const rem = Math.max(0, baseClip.duration - baseLocalTime);
        const alpha = rem / baseTransOut;
        interpolateCameraPoses(
          this.defaultPose,
          basePose,
          alpha,
          baseClip.transitionType ?? "smoothstep",
          basePose,
        );
        blendedFromClipId = "default";
        lastBlendAlpha = alpha;
      }
    }

    // Apply higher-layer / higher-priority active shots in deterministic sorted order
    const scratchPose = cloneCameraPose(this.defaultPose);
    for (let i = 1; i < active.length; i++) {
      const overlay = active[i];
      copyCameraPose(scratchPose, this.defaultPose);
      evaluateSingleClip(overlay, t, aspect, scratchPose);

      const transType = overlay.transitionType ?? "smoothstep";
      let weight = 1;
      if (transType !== "cut") {
        const { transIn, transOut } = clampTransitionWindows(overlay);
        const local = t - overlay.start;
        if (transIn > 0 && local < transIn) {
          weight = local / transIn;
        } else if (transOut > 0 && local > overlay.duration - transOut) {
          weight = Math.max(0, (overlay.duration - local) / transOut);
        }
      }

      interpolateCameraPoses(basePose, scratchPose, weight, transType, basePose);
      blendedFromClipId = active[i - 1].id;
      lastBlendAlpha = weight;
    }

    copyCameraPose(targetPose, basePose);
    return {
      pose: targetPose,
      debug: {
        activeClipIds: active.map((c) => c.id),
        winningClipId: active[active.length - 1].id,
        blendedFromClipId,
        blendAlpha: lastBlendAlpha,
      },
    };
  }
}

export function createCameraTimeline(config?: CameraTimelineConfig): CameraTimeline {
  return new CameraTimeline(config);
}
