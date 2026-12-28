import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import {
  updateBlenderHDFace,
  type BlenderHDFaceRig,
  type FaceCinemaOpts,
  type HDFaceMood,
  type WordCue,
} from "../../comicFace2D";
import type { BakedActorSample } from "../../physicsRig";
import type { EmotionController } from "../emotions/emotionController";
import type { EmotionName } from "../emotions/emotionPoses";
import { createEyeController, type EyeController } from "./eyeController";
import {
  FACIAL_EXPRESSION_PROFILES,
  blendFacialProfiles,
  type FacialExpressionName,
  type FacialExpressionProfile,
} from "./expressions";
import { createLipSyncTimeline, type LipSyncTimeline } from "./lipSync";
import type { ExtendedViseme, ParametricMouthShape } from "./visemes";

export type ExpressionSegmentSpec = {
  expression: FacialExpressionName;
  intensity?: number;
  start: number;
  fadeDuration?: number;
};

export type FacialEvaluation = {
  t: number;
  expression: FacialExpressionName;
  mood: HDFaceMood;
  activeWord: WordCue | null;
  viseme: ExtendedViseme;
  speechActivity: number;
  blinkAmount: number;
  eyesClosed: boolean;
  sweat: boolean;
  forceTears: boolean;
  cinema: FaceCinemaOpts;
  mouthShape: ParametricMouthShape;
};

function mapEmotionToExpression(e: EmotionName): FacialExpressionName {
  switch (e) {
    case "happy":
      return "smiling";
    case "sad":
      return "sad";
    case "angry":
      return "angry";
    case "scared":
      return "fear";
    case "nervous":
      return "nervous";
    case "surprised":
      return "surprise";
    case "confused":
      return "confused";
    case "embarrassed":
      return "nervous";
    default:
      return "neutral";
  }
}

/**
 * Unified Phase 4E Facial Animation & Lip-Sync Controller:
 * - Combines smooth expression blending (`smiling`, `laughing`, `crying`, `surprise`, `fear`, etc. — OR syncs directly with Phase 4D `EmotionController`),
 * - Co-articulated dialogue viseme lip-sync (`LipSyncTimeline`),
 * - 3D target eye tracking, micro-saccades & natural blinking (`EyeController`),
 * - Outputs directly to `updateBlenderHDFace(...)`.
 */
export class FacialController {
  readonly lipSync: LipSyncTimeline;
  readonly eyes: EyeController;
  private readonly expressionSegs: Array<Required<ExpressionSegmentSpec>> = [];
  private syncedEmotionCtl: EmotionController | null = null;
  private eyeStyle: "png" | "cinema_brown" | "cinema_emerald" | "cinema_blue" = "cinema_brown";
  private speakerId = "actor";

  constructor(opts: {
    speakerId?: string;
    eyeStyle?: "png" | "cinema_brown" | "cinema_emerald" | "cinema_blue";
    blinkSeed?: number;
  } = {}) {
    this.lipSync = createLipSyncTimeline();
    this.eyes = createEyeController().setAutoBlink({ seed: opts.blinkSeed ?? 0 });
    if (opts.eyeStyle) this.eyeStyle = opts.eyeStyle;
    if (opts.speakerId) this.speakerId = opts.speakerId;
  }

  /** Optionally sync base facial mood & tears seamlessly from a Phase 4D `EmotionController`. */
  syncWithEmotionController(emoCtl: EmotionController | null): this {
    this.syncedEmotionCtl = emoCtl;
    return this;
  }

  addExpression(spec: ExpressionSegmentSpec): this {
    this.expressionSegs.push({
      expression: spec.expression,
      intensity: THREE.MathUtils.clamp(spec.intensity ?? 1.0, 0, 1),
      start: spec.start,
      fadeDuration: Math.max(0, spec.fadeDuration ?? 0.25),
    });
    this.expressionSegs.sort((a, b) => a.start - b.start);
    return this;
  }

  evaluateExpression(t: number): { expression: FacialExpressionName; profile: FacialExpressionProfile } {
    if (this.expressionSegs.length > 0) {
      let idx = -1;
      for (let i = 0; i < this.expressionSegs.length; i++) {
        if (this.expressionSegs[i].start <= t + 1e-6) idx = i;
        else break;
      }
      if (idx < 0) {
        return { expression: "neutral", profile: { ...FACIAL_EXPRESSION_PROFILES.neutral } };
      }

      const cur = this.expressionSegs[idx];
      const prev = idx > 0 ? this.expressionSegs[idx - 1] : null;
      const curTarget = blendFacialProfiles(
        FACIAL_EXPRESSION_PROFILES.neutral,
        FACIAL_EXPRESSION_PROFILES[cur.expression],
        cur.intensity,
      );
      const dt = t - cur.start;
      if (cur.fadeDuration > 1e-4 && dt >= 0 && dt < cur.fadeDuration) {
        const prevTarget = prev
          ? blendFacialProfiles(
              FACIAL_EXPRESSION_PROFILES.neutral,
              FACIAL_EXPRESSION_PROFILES[prev.expression],
              prev.intensity,
            )
          : FACIAL_EXPRESSION_PROFILES.neutral;
        const u = dt / cur.fadeDuration;
        const alpha = u * u * (3 - 2 * u);
        return {
          expression: alpha >= 0.5 ? cur.expression : prev?.expression ?? "neutral",
          profile: blendFacialProfiles(prevTarget, curTarget, alpha),
        };
      }
      return { expression: cur.expression, profile: curTarget };
    }

    if (this.syncedEmotionCtl) {
      const emoFace = this.syncedEmotionCtl.sampleFacialState(t);
      const exp = mapEmotionToExpression(emoFace.emotion);
      const prof = blendFacialProfiles(
        FACIAL_EXPRESSION_PROFILES.neutral,
        FACIAL_EXPRESSION_PROFILES[exp],
        emoFace.intensity,
      );
      prof.mood = emoFace.mood;
      prof.browMode = emoFace.browMode;
      prof.flushLevel = emoFace.flushLevel;
      prof.sweat = emoFace.sweat;
      prof.tears = emoFace.forceTears;
      return { expression: exp, profile: prof };
    }

    return { expression: "neutral", profile: { ...FACIAL_EXPRESSION_PROFILES.neutral } };
  }

  /** Computes complete deterministic facial pose (`expression + eye gaze + blink + lip-sync mouth`) at time `t`. */
  evaluate(
    t: number,
    opts?: {
      rig?: R15Rig;
      physicsSample?: BakedActorSample;
      bruiseLevel?: number;
      forceEyesClosed?: boolean;
    },
  ): FacialEvaluation {
    const { expression, profile } = this.evaluateExpression(t);
    const restingMouth: ParametricMouthShape = {
      openness: profile.restOpenness,
      width: profile.smileBias >= 0 ? 0.92 + profile.smileBias * 0.25 : 0.85,
      roundness: expression === "surprise" ? 0.82 : expression === "fear" ? 0.65 : 0.12,
      smile: profile.smileBias,
      teeth: profile.restOpenness > 0.45 && expression !== "surprise" && expression !== "crying",
      tongue: expression === "laughing" || expression === "crying",
      tremble: profile.tremble,
    };

    const lip = this.lipSync.evaluate(t, this.speakerId, restingMouth);
    // Preserve lip quiver / emotional smile tint even while speaking
    const mouthShape: ParametricMouthShape = {
      ...lip.mouthShape,
      smile: THREE.MathUtils.clamp(lip.mouthShape.smile * 0.72 + profile.smileBias * 0.28, -1, 1),
      tremble: profile.tremble,
    };

    const emoLook = this.syncedEmotionCtl ? this.syncedEmotionCtl.sampleFacialState(t) : null;
    const eyeState = this.eyes.evaluate(t, {
      rig: opts?.rig,
      physicsSample: opts?.physicsSample,
      baseLookX: emoLook?.lookX ?? 0,
      baseLookY: emoLook?.lookY ?? 0,
      forceEyesClosed: opts?.forceEyesClosed,
    });

    const cinema: FaceCinemaOpts = {
      eyeStyle: this.eyeStyle,
      lookX: eyeState.lookX,
      lookY: eyeState.lookY,
      browMode: profile.browMode,
      browRaise: profile.browRaise,
      browTilt: profile.browTilt,
      squintLevel: profile.squintLevel,
      pupilScale: profile.pupilScale,
      flushLevel: profile.flushLevel,
      bruiseLevel: opts?.bruiseLevel ?? 0,
      blinkOverride: eyeState.blinkAmount,
      mouthShape,
    };

    return {
      t,
      expression,
      mood: profile.mood,
      activeWord: lip.activeWord,
      viseme: lip.viseme,
      speechActivity: lip.speechActivity,
      blinkAmount: eyeState.blinkAmount,
      eyesClosed: eyeState.eyesClosed,
      sweat: profile.sweat,
      forceTears: profile.tears,
      cinema,
      mouthShape,
    };
  }

  /** Renders evaluated Phase 4E facial state directly onto `BlenderHDFaceRig` via `updateBlenderHDFace`. */
  applyToFaceRig(
    faceRig: BlenderHDFaceRig | null,
    t: number,
    opts?: {
      rig?: R15Rig;
      physicsSample?: BakedActorSample;
      bruiseLevel?: number;
      forceEyesClosed?: boolean;
    },
  ): FacialEvaluation {
    const ev = this.evaluate(t, opts);
    updateBlenderHDFace(
      faceRig,
      t,
      ev.mood,
      ev.activeWord,
      0,
      ev.sweat,
      ev.forceTears,
      ev.eyesClosed,
      ev.cinema,
    );
    return ev;
  }
}

export function createFacialController(opts?: {
  speakerId?: string;
  eyeStyle?: "png" | "cinema_brown" | "cinema_emerald" | "cinema_blue";
  blinkSeed?: number;
}): FacialController {
  return new FacialController(opts);
}
