import * as THREE from "three";
import type { BrowMode, HDFaceMood } from "../../comicFace2D";

export type FacialExpressionName =
  | "neutral"
  | "smiling"
  | "laughing"
  | "crying"
  | "surprise"
  | "fear"
  | "angry"
  | "sad"
  | "nervous"
  | "confused"
  | "love";

export type FacialExpressionProfile = {
  mood: HDFaceMood;
  browMode: BrowMode;
  browRaise: number; // -1 (low/scowl) .. +1 (high surprise)
  browTilt: number; // -1 (worried inner-up) .. +1 (angry inner-down)
  squintLevel: number; // 0 .. 1 (smiling/laughing eye crescent)
  pupilScale: number; // 0.65 .. 1.35
  smileBias: number; // -1 (frown) .. +1 (wide grin)
  restOpenness: number; // 0 .. 1 default mouth aperture when not speaking
  flushLevel: number; // 0 .. 1
  sweat: boolean;
  tears: boolean;
  tremble: number; // 0 .. 1 lip quiver for crying/fear
};

export const FACIAL_EXPRESSION_PROFILES: Record<FacialExpressionName, FacialExpressionProfile> = {
  neutral: {
    mood: "friendly",
    browMode: "auto",
    browRaise: 0.0,
    browTilt: 0.0,
    squintLevel: 0.0,
    pupilScale: 1.0,
    smileBias: 0.20,
    restOpenness: 0.0,
    flushLevel: 0.0,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
  smiling: {
    mood: "glee",
    browMode: "hopeful",
    browRaise: 0.28,
    browTilt: -0.10,
    squintLevel: 0.22,
    pupilScale: 1.06,
    smileBias: 0.82,
    restOpenness: 0.10,
    flushLevel: 0.16,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
  laughing: {
    mood: "laugh",
    browMode: "hopeful",
    browRaise: 0.45,
    browTilt: -0.15,
    squintLevel: 0.82,
    pupilScale: 1.08,
    smileBias: 1.0,
    restOpenness: 0.62,
    flushLevel: 0.28,
    sweat: false,
    tears: false,
    tremble: 0.12,
  },
  crying: {
    mood: "crying",
    browMode: "worried",
    browRaise: 0.15,
    browTilt: -0.85,
    squintLevel: 0.35,
    pupilScale: 1.12,
    smileBias: -0.85,
    restOpenness: 0.32,
    flushLevel: 0.38,
    sweat: false,
    tears: true,
    tremble: 0.55,
  },
  surprise: {
    mood: "surprise",
    browMode: "shocked",
    browRaise: 0.88,
    browTilt: -0.12,
    squintLevel: 0.0,
    pupilScale: 0.82,
    smileBias: -0.10,
    restOpenness: 0.64,
    flushLevel: 0.0,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
  fear: {
    mood: "shocked",
    browMode: "shocked",
    browRaise: 0.72,
    browTilt: -0.68,
    squintLevel: 0.0,
    pupilScale: 0.70,
    smileBias: -0.68,
    restOpenness: 0.46,
    flushLevel: 0.0,
    sweat: true,
    tears: false,
    tremble: 0.75,
  },
  angry: {
    mood: "angry",
    browMode: "angry",
    browRaise: -0.35,
    browTilt: 0.90,
    squintLevel: 0.28,
    pupilScale: 0.86,
    smileBias: -0.72,
    restOpenness: 0.08,
    flushLevel: 0.42,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
  sad: {
    mood: "sad",
    browMode: "worried",
    browRaise: -0.10,
    browTilt: -0.72,
    squintLevel: 0.08,
    pupilScale: 1.08,
    smileBias: -0.68,
    restOpenness: 0.0,
    flushLevel: 0.18,
    sweat: false,
    tears: false,
    tremble: 0.12,
  },
  nervous: {
    mood: "nervous",
    browMode: "worried",
    browRaise: 0.12,
    browTilt: -0.58,
    squintLevel: 0.06,
    pupilScale: 0.88,
    smileBias: -0.45,
    restOpenness: 0.04,
    flushLevel: 0.12,
    sweat: true,
    tears: false,
    tremble: 0.25,
  },
  confused: {
    mood: "huh",
    browMode: "worried",
    browRaise: 0.25,
    browTilt: -0.38,
    squintLevel: 0.05,
    pupilScale: 1.0,
    smileBias: -0.15,
    restOpenness: 0.06,
    flushLevel: 0.0,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
  love: {
    mood: "love",
    browMode: "hopeful",
    browRaise: 0.30,
    browTilt: -0.20,
    squintLevel: 0.25,
    pupilScale: 1.24,
    smileBias: 0.88,
    restOpenness: 0.08,
    flushLevel: 0.55,
    sweat: false,
    tears: false,
    tremble: 0.0,
  },
};

/** Scales or smoothly interpolates between two `FacialExpressionProfile` states (`0..1`). */
export function blendFacialProfiles(
  a: FacialExpressionProfile,
  b: FacialExpressionProfile,
  alpha: number,
): FacialExpressionProfile {
  const u = THREE.MathUtils.clamp(alpha, 0, 1);
  if (u <= 0.001) return { ...a };
  if (u >= 0.999) return { ...b };
  const pickB = u >= 0.5;
  return {
    mood: pickB ? b.mood : a.mood,
    browMode: pickB ? b.browMode : a.browMode,
    browRaise: THREE.MathUtils.lerp(a.browRaise, b.browRaise, u),
    browTilt: THREE.MathUtils.lerp(a.browTilt, b.browTilt, u),
    squintLevel: THREE.MathUtils.lerp(a.squintLevel, b.squintLevel, u),
    pupilScale: THREE.MathUtils.lerp(a.pupilScale, b.pupilScale, u),
    smileBias: THREE.MathUtils.lerp(a.smileBias, b.smileBias, u),
    restOpenness: THREE.MathUtils.lerp(a.restOpenness, b.restOpenness, u),
    flushLevel: THREE.MathUtils.lerp(a.flushLevel, b.flushLevel, u),
    sweat: pickB ? b.sweat : a.sweat,
    tears: pickB ? b.tears : a.tears,
    tremble: THREE.MathUtils.lerp(a.tremble, b.tremble, u),
  };
}
