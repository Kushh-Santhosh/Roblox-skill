import {
  CameraPoseState,
  CameraShotClip,
  CameraShotContext,
  CameraTransitionType,
  DEFAULT_CAMERA_POSE,
  copyCameraPose,
  createDefaultCameraPose,
  validateCameraPose,
} from "./cameraTypes";
import {
  CameraMovementLayer,
  evaluateMovementWindow,
} from "./cameraMovementTypes";

export type BasePoseProvider =
  | Partial<CameraPoseState>
  | ((ctx: CameraShotContext, outPose: CameraPoseState) => Partial<CameraPoseState> | void);

export type ComposedCameraShotConfig = {
  id: string;
  start: number;
  duration: number;
  layer?: number;
  priority?: number;
  transitionIn?: number;
  transitionOut?: number;
  transitionType?: CameraTransitionType;
  /** Static base pose or dynamic base evaluator before movement layers apply. */
  basePose?: BasePoseProvider;
  /** Ordered movement layers combined deterministically at arbitrary timestamps. */
  movements: readonly CameraMovementLayer[];
};

function resolveBasePose(
  basePose: BasePoseProvider | undefined,
  ctx: CameraShotContext,
  outPose: CameraPoseState,
): CameraPoseState {
  copyCameraPose(outPose, DEFAULT_CAMERA_POSE);
  if (!basePose) return outPose;
  if (typeof basePose === "function") {
    const ret = basePose(ctx, outPose);
    const validated = validateCameraPose(ret ?? outPose, DEFAULT_CAMERA_POSE);
    return copyCameraPose(outPose, validated);
  }
  const validated = validateCameraPose(basePose, DEFAULT_CAMERA_POSE);
  return copyCameraPose(outPose, validated);
}

/**
 * Deterministically evaluates a base camera pose plus any number of composable Phase 5B movements.
 *
 * Conflict & blending order:
 * 1. Evaluate `basePose` cleanly into `outPose`.
 * 2. Partition active movements into `"override"` layers (such as tracking/orbit trajectory setters)
 *    and `"additive"` layers (dolly, crane, pan/tilt, handheld, shake).
 * 3. Sort active `"override"` layers deterministically by `(priority ascending, start ascending, id ascending)`
 *    and evaluate them first so higher-priority trajectory overrides resolve cleanly without
 *    suppressing additive modifiers.
 * 4. Evaluate active `"additive"` layers in registration order on top of the trajectory pose,
 *    never allowing additive layers to clobber the base trajectory or each other.
 * 5. Clamp & validate the resulting `CameraPoseState`.
 */
export function evaluateComposedMovements(
  ctx: CameraShotContext,
  basePose: BasePoseProvider | undefined,
  movements: readonly CameraMovementLayer[],
  outPose: CameraPoseState = createDefaultCameraPose(),
): CameraPoseState {
  resolveBasePose(basePose, ctx, outPose);

  const activeOverrides: Array<{
    layer: CameraMovementLayer;
    win: ReturnType<typeof evaluateMovementWindow>;
    index: number;
  }> = [];
  const activeAdditives: Array<{
    layer: CameraMovementLayer;
    win: ReturnType<typeof evaluateMovementWindow>;
  }> = [];

  for (let i = 0; i < movements.length; i++) {
    const layer = movements[i];
    const win = evaluateMovementWindow(ctx, layer);
    if (!win.active || win.envelopeWeight <= 0) continue;
    if (layer.blendMode === "override") {
      activeOverrides.push({ layer, win, index: i });
    } else {
      activeAdditives.push({ layer, win });
    }
  }

  activeOverrides.sort((a, b) => {
    const pDiff = a.layer.priority - b.layer.priority;
    if (pDiff !== 0) return pDiff;
    const sA = a.layer.start ?? ctx.globalTime - ctx.localTime;
    const sB = b.layer.start ?? ctx.globalTime - ctx.localTime;
    if (sA !== sB) return sA - sB;
    if (a.layer.id < b.layer.id) return -1;
    if (a.layer.id > b.layer.id) return 1;
    return a.index - b.index;
  });

  for (let i = 0; i < activeOverrides.length; i++) {
    const item = activeOverrides[i];
    item.layer.apply(ctx, outPose, item.win);
  }

  for (let i = 0; i < activeAdditives.length; i++) {
    const item = activeAdditives[i];
    item.layer.apply(ctx, outPose, item.win);
  }

  const finalPose = validateCameraPose(outPose, DEFAULT_CAMERA_POSE);
  return copyCameraPose(outPose, finalPose);
}

/**
 * Builds a Phase 5A-compatible `CameraShotClip` from a base pose and a list of composable
 * Phase 5B movements (e.g. dolly + crane, tracking + handheld, orbit + crane, follow + shake).
 */
export function composeCameraShot(config: ComposedCameraShotConfig): CameraShotClip {
  const movementSnapshot = [...config.movements];
  return {
    id: config.id,
    start: config.start,
    duration: config.duration,
    layer: config.layer,
    priority: config.priority,
    transitionIn: config.transitionIn,
    transitionOut: config.transitionOut,
    transitionType: config.transitionType ?? "smoothstep",
    evaluatePose: (ctx, outPose) =>
      evaluateComposedMovements(ctx, config.basePose, movementSnapshot, outPose),
  };
}

export const composeCameraMovements = composeCameraShot;

/** Convenience helper wrapping a single primary movement layer into a Phase 5A `CameraShotClip`. */
export function createMovementShot(
  clipConfig: Omit<ComposedCameraShotConfig, "movements">,
  movement: CameraMovementLayer,
): CameraShotClip {
  return composeCameraShot({
    ...clipConfig,
    movements: [movement],
  });
}
