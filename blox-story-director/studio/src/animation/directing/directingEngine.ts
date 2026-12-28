import { CameraAspectInfo, CameraController, cloneCameraPose, createCameraAspectInfo } from "../camera";
import { buildCompositionSubjectsForShot, createCompositionSolver } from "../composition";
import { createContinuitySolver, type ContinuitySolveResult } from "../continuity";
import { analyzeDirectingScene } from "./directingAnalyzer";
import { buildDirectingDecisions } from "./directingRules";
import { compileDirectingTimeline } from "./directingTimeline";
import {
  DirectingCompositionOptions,
  DirectingContinuityOptions,
  DirectingDecision,
  DirectingPlan,
  DirectingSceneInput,
  DirectingSettings,
  DirectedFrameEvaluation,
  UnifiedDirectedEvaluation,
} from "./directingTypes";
import { resolveDirectingSettings } from "./directingUtils";

export type IntelligentDirectorConfig = {
  aspect?: { width: number; height: number } | CameraAspectInfo;
  settings?: Partial<DirectingSettings>;
};

function toAspectInfo(
  aspect?: { width: number; height: number } | CameraAspectInfo,
): CameraAspectInfo {
  if (!aspect) return createCameraAspectInfo(720, 1280);
  if ("isPortrait" in aspect) return aspect;
  return createCameraAspectInfo(aspect.width, aspect.height);
}

/**
 * Phase 5D Intelligent Cinematic Director:
 * Deterministically transforms dialogue, emotion, physics/action interactions, and story beats
 * into a unified multi-shot plan backed by Phases 5A–5C camera primitives.
 *
 * Strictly stateless: every call to `generatePlan(input)` evaluates purely from inputs.
 */
export class IntelligentDirector {
  private readonly aspect: CameraAspectInfo;
  private readonly settings: DirectingSettings;

  constructor(config: IntelligentDirectorConfig = {}) {
    this.aspect = toAspectInfo(config.aspect);
    this.settings = resolveDirectingSettings(config.settings);
  }

  getAspectInfo(): CameraAspectInfo {
    return { ...this.aspect };
  }

  getSettings(): DirectingSettings {
    return { ...this.settings };
  }

  /**
   * Generates a complete, inspectable directing plan (`analyses`, `decisions`, `cameraClips`)
   * deterministically from immutable scene inputs.
   */
  generatePlan(input: DirectingSceneInput): DirectingPlan {
    const effectiveSettings = resolveDirectingSettings({
      ...this.settings,
      ...input.settings,
    });

    // Stage A: Scene moment analysis
    const analyses = analyzeDirectingScene(input, effectiveSettings);

    // Stage B: Cinematic rule-based directing decisions & continuity smoothing
    const decisions = buildDirectingDecisions(
      analyses,
      input,
      effectiveSettings,
      input.preferences,
    );

    // Stage C: Phase 5A–5C CameraShotClip compilation
    const cameraClips = compileDirectingTimeline(
      decisions,
      input.characters,
      input.preferences,
    );

    const inspectAt = (t: number): DirectingDecision | null => {
      if (!Number.isFinite(t) || decisions.length === 0) return null;
      for (let i = 0; i < decisions.length; i++) {
        const d = decisions[i];
        if (t >= d.start && t < d.end) return d;
      }
      if (t >= decisions[decisions.length - 1].end - 1e-4) {
        return decisions[decisions.length - 1];
      }
      return null;
    };

    const formatSummary = (): string =>
      decisions
        .map(
          (d) =>
            `[${d.start.toFixed(2)}..${d.end.toFixed(2)}s] ${d.shotType} (${d.primarySubjectId}${d.secondarySubjectId ? `/${d.secondarySubjectId}` : ""}) mov=${d.movementFlavor} src=${d.triggerSource} — ${d.reason}`,
        )
        .join("\n");

    return {
      aspect: { ...this.aspect },
      settings: effectiveSettings,
      analyses,
      decisions,
      cameraClips,
      inspectAt,
      formatSummary,
    };
  }

  /** Generates a directing plan and immediately registers its clips onto a `CameraController`. */
  compileAndRegister(cameraController: CameraController, input: DirectingSceneInput): DirectingPlan {
    cameraController.setAspect(this.aspect.width, this.aspect.height);
    const plan = this.generatePlan(input);
    cameraController.registerClips(plan.cameraClips);
    return plan;
  }

  /**
   * Phase 5E Opt-In Pipeline:
   * Evaluates Phase 5A–5D intended camera pose from `cameraController` + `plan` at timestamp `t`,
   * then optionally refines it via Phase 5E screen-space composition & camera collision/occlusion avoidance.
   * When `options?.enabled !== true`, returns `originalPose` untouched (strict backwards compatibility).
   */
  evaluateDirectedPose(
    cameraController: CameraController,
    plan: DirectingPlan,
    input: DirectingSceneInput,
    t: number,
    options?: DirectingCompositionOptions,
  ): DirectedFrameEvaluation {
    const decision = plan.inspectAt(t);
    const intendedPose = cameraController.evaluate(t, this.aspect);

    if (!options?.enabled) {
      return {
        time: t,
        decision,
        originalPose: intendedPose,
        correctedPose: cloneCameraPose(intendedPose),
        compositionApplied: false,
        compositionResult: null,
      };
    }

    const { subjects, sceneCharacters } = buildCompositionSubjectsForShot({
      shotType: decision?.shotType,
      primaryId: decision?.primarySubjectId ?? input.characters[0]?.id,
      secondaryId: decision?.secondarySubjectId ?? null,
      worldTarget: decision?.worldTarget ?? null,
      characters: input.characters.map((c) => ({
        id: c.id,
        target: c,
        height: c.height,
      })),
      importantObjects: options.importantObjects,
      time: t,
    });

    const solver = createCompositionSolver({
      aspect: this.aspect,
      settings: options.settings,
    });
    const compResult = solver.solve({
      cameraPose: intendedPose,
      subjects,
      environmentColliders: options.environmentColliders,
      sceneCharacters,
      time: t,
      aspect: this.aspect,
      shotHint: decision?.shotType,
    });

    return {
      time: t,
      decision,
      originalPose: compResult.originalPose,
      correctedPose: compResult.correctedPose,
      compositionApplied: true,
      compositionResult: compResult,
    };
  }

  /**
   * Phase 5F Opt-In Continuity Stage:
   * Analyzes a generated Phase 5D `DirectingPlan`, enforces 180-degree side / screen-direction / eyeline continuity
   * cleanly while respecting explicit crossings, and optionally registers corrected clips onto `cameraController`.
   */
  applyContinuityToPlan(
    cameraController: CameraController | null,
    plan: DirectingPlan,
    input: DirectingSceneInput,
    options?: DirectingContinuityOptions,
  ): ContinuitySolveResult {
    const solver = createContinuitySolver({
      aspect: this.aspect,
      settings: options?.settings,
    });
    const contResult = solver.solveSequence({
      cameraClips: plan.cameraClips,
      decisions: plan.decisions,
      characters: input.characters.map((c) => ({
        ...c,
        facialCtl: c.facialCtl,
      })),
      dialogue: input.dialogue,
      interactions: input.interactions,
      crossingInstructions: options?.crossingInstructions,
      directionChanges: options?.directionChanges,
      sceneDuration: input.sceneDuration,
      aspect: this.aspect,
      settings: options?.settings,
    });
    if (cameraController) {
      cameraController.setAspect(this.aspect.width, this.aspect.height);
      cameraController.registerClips(
        options?.enabled === false ? plan.cameraClips : contResult.cameraClips,
      );
    }
    return contResult;
  }

  /**
   * Unified Full Phase 5 Pipeline (5D Directing -> 5C Shots -> 5B Movements -> 5A Base Pose -> 5F Continuity -> 5E Composition/Collision):
   * Both `continuity` and `composition` remain strictly opt-in; disabling either preserves prior behavior bit-for-bit.
   */
  evaluateUnifiedFrame(
    originalCameraCtl: CameraController,
    plan: DirectingPlan,
    input: DirectingSceneInput,
    t: number,
    options?: {
      continuityResult?: ContinuitySolveResult | null;
      continuityCameraCtl?: CameraController | null;
      enableContinuity?: boolean;
      composition?: DirectingCompositionOptions;
    },
  ): UnifiedDirectedEvaluation {
    const decision = plan.inspectAt(t);
    const originalPose = originalCameraCtl.evaluate(t, this.aspect);

    const useCont = Boolean(options?.enableContinuity && options?.continuityResult);
    const continuityPose =
      useCont && options?.continuityCameraCtl
        ? options.continuityCameraCtl.evaluate(t, this.aspect)
        : cloneCameraPose(originalPose);
    const continuityInspection =
      useCont && options?.continuityResult ? options.continuityResult.inspectAt(t) : null;

    if (!options?.composition?.enabled) {
      return {
        time: t,
        decision,
        originalPose,
        continuityPose,
        correctedPose: cloneCameraPose(continuityPose),
        continuityApplied: useCont,
        continuityInspection,
        continuityResult: options?.continuityResult ?? null,
        compositionApplied: false,
        compositionResult: null,
      };
    }

    const { subjects, sceneCharacters } = buildCompositionSubjectsForShot({
      shotType: decision?.shotType,
      primaryId: decision?.primarySubjectId ?? input.characters[0]?.id,
      secondaryId: decision?.secondarySubjectId ?? null,
      worldTarget: decision?.worldTarget ?? null,
      characters: input.characters.map((c) => ({
        id: c.id,
        target: c,
        height: c.height,
      })),
      importantObjects: options.composition.importantObjects,
      time: t,
    });

    const compSolver = createCompositionSolver({
      aspect: this.aspect,
      settings: options.composition.settings,
    });
    const compResult = compSolver.solve({
      cameraPose: continuityPose,
      subjects,
      environmentColliders: options.composition.environmentColliders,
      sceneCharacters,
      time: t,
      aspect: this.aspect,
      shotHint: decision?.shotType,
    });

    return {
      time: t,
      decision,
      originalPose,
      continuityPose,
      correctedPose: compResult.correctedPose,
      continuityApplied: useCont,
      continuityInspection,
      continuityResult: options?.continuityResult ?? null,
      compositionApplied: true,
      compositionResult: compResult,
    };
  }
}

export function createIntelligentDirector(config?: IntelligentDirectorConfig): IntelligentDirector {
  return new IntelligentDirector(config);
}
