import * as THREE from "three";
import type { BrowMode, HDFaceMood } from "../../comicFace2D";
import { blendRigPoses } from "../core/poseBlender";
import {
  createNeutralRigPose,
  setBoneEulerDeg,
  setNeutralRigPose,
  type BoneMask,
  type RigPose,
} from "../core/poseTypes";

export type EmotionName =
  | "neutral"
  | "happy"
  | "sad"
  | "angry"
  | "scared"
  | "nervous"
  | "surprised"
  | "confused"
  | "embarrassed";

export const ALL_EMOTIONS: ReadonlyArray<Exclude<EmotionName, "neutral">> = [
  "happy",
  "sad",
  "angry",
  "scared",
  "nervous",
  "surprised",
  "confused",
  "embarrassed",
];

/** Full-body emotional acting mask used when standing still (`includes torso, shoulders, arms, hands, head & subtle stance`). */
export const EMOTION_FULL_STANDING_MASK: BoneMask = {
  pelvis: 0.45,
  torso: 1,
  head: 1,
  shL: 1,
  shR: 1,
  elL: 1,
  elR: 1,
  handL: 1,
  handR: 1,
  hipL: 0.35,
  hipR: 0.35,
  kneeL: 0.35,
  kneeR: 0.35,
};

/** Safe locomotion mask used automatically while walking/running/jumping so emotional acting shapes upper body without breaking leg IK/planting. */
export const EMOTION_LOCOMOTION_SAFE_MASK: BoneMask = {
  torso: 0.85,
  head: 1,
  shL: 0.9,
  shR: 0.9,
  elL: 0.9,
  elR: 0.9,
  handL: 1,
  handR: 1,
};

export type EmotionFacialSample = {
  emotion: EmotionName;
  intensity: number;
  mood: HDFaceMood;
  browMode: BrowMode;
  lookX: number;
  lookY: number;
  flushLevel: number;
  sweat: boolean;
  forceTears: boolean;
};

const _neutralPose = createNeutralRigPose();
const _rawPose = createNeutralRigPose();

/**
 * Evaluates full-intensity (`1.0`) full-body emotional performance pose (`pelvis, torso, head, shoulders, elbows, hands, stance legs`),
 * then scales cleanly by `intensity` (`0..1`) via shortest-arc quaternion slerp from Neutral.
 */
export function evaluateEmotionRigPose(
  emotion: EmotionName,
  intensity: number,
  t: number,
  isMoving: boolean,
  outPose: RigPose,
): RigPose {
  const amp = THREE.MathUtils.clamp(intensity, 0, 1);
  if (emotion === "neutral" || amp <= 0.001) {
    return setNeutralRigPose(outPose);
  }

  setNeutralRigPose(_rawPose);

  switch (emotion) {
    case "happy": {
      const bounce = Math.abs(Math.sin(t * 5.2)) * 0.022;
      const sway = Math.sin(t * 2.6);
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = bounce;
        setBoneEulerDeg(_rawPose, "pelvis", -2, sway * 3, 0);
        setBoneEulerDeg(_rawPose, "kneeL", 4, 0, 0);
        setBoneEulerDeg(_rawPose, "kneeR", 4, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", -7 + Math.sin(t * 5.2) * 2.5, sway * 5, sway * 2);
      setBoneEulerDeg(_rawPose, "head", -8 + Math.sin(t * 5.2) * 4, sway * 7, -sway * 4);
      setBoneEulerDeg(_rawPose, "shL", -20 - Math.sin(t * 5.2) * 6, 6, 18);
      setBoneEulerDeg(_rawPose, "elL", -44 - Math.cos(t * 5.2) * 8, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", -10, 0, 12);
      setBoneEulerDeg(_rawPose, "shR", -20 + Math.sin(t * 5.2) * 6, -6, -18);
      setBoneEulerDeg(_rawPose, "elR", -44 + Math.cos(t * 5.2) * 8, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", -10, 0, -12);
      break;
    }

    case "sad": {
      const sob = Math.sin(t * 2.4) * 1.8;
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = -0.026;
        setBoneEulerDeg(_rawPose, "pelvis", 4, 0, 0);
        setBoneEulerDeg(_rawPose, "hipL", -4, 0, -1);
        setBoneEulerDeg(_rawPose, "kneeL", 8, 0, 0);
        setBoneEulerDeg(_rawPose, "hipR", -4, 0, 1);
        setBoneEulerDeg(_rawPose, "kneeR", 8, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", 15 + sob, 0, 0);
      setBoneEulerDeg(_rawPose, "head", 22 + sob * 0.8, Math.sin(t * 1.1) * 5, 5);
      setBoneEulerDeg(_rawPose, "shL", 8, 12, 3);
      setBoneEulerDeg(_rawPose, "elL", -14, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", 12, 0, 0);
      setBoneEulerDeg(_rawPose, "shR", 8, -12, -3);
      setBoneEulerDeg(_rawPose, "elR", -14, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", 12, 0, 0);
      break;
    }

    case "angry": {
      const breath = Math.sin(t * 4.8) * 2.2;
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = -0.032;
        setBoneEulerDeg(_rawPose, "pelvis", 3, -5, 0);
        setBoneEulerDeg(_rawPose, "hipL", -8, 0, 5);
        setBoneEulerDeg(_rawPose, "kneeL", 16, 0, 0);
        setBoneEulerDeg(_rawPose, "hipR", 4, 0, -5);
        setBoneEulerDeg(_rawPose, "kneeR", 12, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", 13 + breath * 0.6, 5, 0);
      setBoneEulerDeg(_rawPose, "head", 8, -4, -3);
      setBoneEulerDeg(_rawPose, "shL", -26, -12, 16);
      setBoneEulerDeg(_rawPose, "elL", -56 - breath * 1.5, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", -24, 0, -10);
      setBoneEulerDeg(_rawPose, "shR", -26, 12, -16);
      setBoneEulerDeg(_rawPose, "elR", -56 - breath * 1.5, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", -24, 0, 10);
      break;
    }

    case "scared": {
      const tremble = Math.sin(t * 20.0) * 1.8;
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = -0.055;
        _rawPose.pelvisOffset[2] = -0.04;
        setBoneEulerDeg(_rawPose, "pelvis", -4, 0, 0);
        setBoneEulerDeg(_rawPose, "hipL", -14, 0, 3);
        setBoneEulerDeg(_rawPose, "kneeL", 28, 0, 0);
        setBoneEulerDeg(_rawPose, "hipR", -14, 0, -3);
        setBoneEulerDeg(_rawPose, "kneeR", 28, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", -12 + tremble * 0.4, tremble * 0.6, tremble * 0.5);
      setBoneEulerDeg(_rawPose, "head", -10, Math.sin(t * 7.5) * 12 + tremble, tremble * 0.7);
      // Defensive forearms pulled up across upper chest
      setBoneEulerDeg(_rawPose, "shL", -54, -22, 14 + tremble);
      setBoneEulerDeg(_rawPose, "elL", -92, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", 16, 0, 0);
      setBoneEulerDeg(_rawPose, "shR", -54, 22, -14 - tremble);
      setBoneEulerDeg(_rawPose, "elR", -92, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", 16, 0, 0);
      break;
    }

    case "nervous": {
      const fidget = Math.sin(t * 6.5) * 3.5;
      const glance = Math.sin(t * 2.2) * 14;
      if (!isMoving) {
        _rawPose.pelvisOffset[0] = Math.sin(t * 2.8) * 0.014;
        _rawPose.pelvisOffset[1] = -0.015;
        setBoneEulerDeg(_rawPose, "kneeL", 7, 0, 0);
        setBoneEulerDeg(_rawPose, "kneeR", 5, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", 6, fidget * 0.4, 2);
      setBoneEulerDeg(_rawPose, "head", 7, glance, 5);
      // Clasping hands awkwardly in front of lower torso
      setBoneEulerDeg(_rawPose, "shL", -30 + fidget * 0.5, -30, 8);
      setBoneEulerDeg(_rawPose, "elL", -68, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", -14, 12, 0);
      setBoneEulerDeg(_rawPose, "shR", -32 - fidget * 0.5, 30, -8);
      setBoneEulerDeg(_rawPose, "elR", -70, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", -14, -12, 0);
      break;
    }

    case "surprised": {
      const pulse = Math.sin(t * 3.8) * 2.2;
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = -0.018;
        _rawPose.pelvisOffset[2] = -0.03;
        setBoneEulerDeg(_rawPose, "kneeL", 10, 0, 0);
        setBoneEulerDeg(_rawPose, "kneeR", 10, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", -12 + pulse * 0.3, 0, 0);
      setBoneEulerDeg(_rawPose, "head", -14 + pulse * 0.5, 0, 0);
      setBoneEulerDeg(_rawPose, "shL", -44 + pulse, 8, 28);
      setBoneEulerDeg(_rawPose, "elL", -64, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", 22, 0, 14);
      setBoneEulerDeg(_rawPose, "shR", -44 + pulse, -8, -28);
      setBoneEulerDeg(_rawPose, "elR", -64, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", 22, 0, -14);
      break;
    }

    case "confused": {
      const scratch = Math.sin(t * 4.5) * 3.5;
      if (!isMoving) {
        _rawPose.pelvisOffset[0] = 0.015;
        setBoneEulerDeg(_rawPose, "pelvis", 0, -4, -2);
        setBoneEulerDeg(_rawPose, "kneeL", 4, 0, 0);
        setBoneEulerDeg(_rawPose, "kneeR", 6, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", 3, -6, 4);
      setBoneEulerDeg(_rawPose, "head", 4, 10, 16); // distinct curious head tilt!
      // Left arm puzzled open slightly, right arm touching chin/cheek!
      setBoneEulerDeg(_rawPose, "shL", -24, 10, 16);
      setBoneEulerDeg(_rawPose, "elL", -56, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", 12, 0, 10);
      setBoneEulerDeg(_rawPose, "shR", -80 + scratch * 0.3, 30, 8);
      setBoneEulerDeg(_rawPose, "elR", -106 + scratch, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", -18, 0, 0);
      break;
    }

    case "embarrassed": {
      const rub = Math.sin(t * 4.8) * 4.0;
      if (!isMoving) {
        _rawPose.pelvisOffset[1] = -0.012;
        setBoneEulerDeg(_rawPose, "pelvis", 2, 10, 0);
        setBoneEulerDeg(_rawPose, "hipL", -2, -6, -2);
        setBoneEulerDeg(_rawPose, "kneeL", 6, 0, 0);
        setBoneEulerDeg(_rawPose, "hipR", -2, 6, 2);
        setBoneEulerDeg(_rawPose, "kneeR", 6, 0, 0);
      }
      setBoneEulerDeg(_rawPose, "torso", 7, 10, -4);
      // Shy head turned slightly away & tucked downward
      setBoneEulerDeg(_rawPose, "head", 16, -20, 10);
      // Left arm hangs shyly in front/side; right hand rubs side/back of head nervously!
      setBoneEulerDeg(_rawPose, "shL", -12, -16, 4);
      setBoneEulerDeg(_rawPose, "elL", -28, 0, 0);
      setBoneEulerDeg(_rawPose, "handL", 8, 0, 0);
      setBoneEulerDeg(_rawPose, "shR", -98 + rub * 0.5, 16, -24);
      setBoneEulerDeg(_rawPose, "elR", -114 + rub, 0, 0);
      setBoneEulerDeg(_rawPose, "handR", 14, 0, 0);
      break;
    }
  }

  return blendRigPoses(_neutralPose, _rawPose, amp, undefined, outPose);
}

/** Maps any active emotion + `0..1` intensity onto `comicFace2D.ts` (`HDFaceMood`, `BrowMode`, gaze & flush). */
export function evaluateEmotionFacialSample(
  emotion: EmotionName,
  intensity: number,
  t: number,
): EmotionFacialSample {
  const amp = THREE.MathUtils.clamp(intensity, 0, 1);
  if (emotion === "neutral" || amp < 0.08) {
    return {
      emotion: "neutral",
      intensity: amp,
      mood: "friendly",
      browMode: "auto",
      lookX: 0,
      lookY: 0,
      flushLevel: 0,
      sweat: false,
      forceTears: false,
    };
  }

  switch (emotion) {
    case "happy":
      return {
        emotion,
        intensity: amp,
        mood: amp > 0.72 ? "glee" : "smile",
        browMode: "hopeful",
        lookX: 0,
        lookY: 0.08 * amp,
        flushLevel: 0.15 * amp,
        sweat: false,
        forceTears: false,
      };
    case "sad":
      return {
        emotion,
        intensity: amp,
        mood: amp > 0.85 ? "crying" : "sad",
        browMode: "worried",
        lookX: 0,
        lookY: -0.35 * amp,
        flushLevel: 0.25 * amp,
        sweat: false,
        forceTears: amp > 0.78,
      };
    case "angry":
      return {
        emotion,
        intensity: amp,
        mood: "angry",
        browMode: "angry",
        lookX: 0,
        lookY: 0.05 * amp,
        flushLevel: 0.42 * amp,
        sweat: false,
        forceTears: false,
      };
    case "scared":
      return {
        emotion,
        intensity: amp,
        mood: amp > 0.65 ? "shocked" : "nervous",
        browMode: "shocked",
        lookX: Math.sin(t * 6.5) * 0.45 * amp,
        lookY: 0.10 * amp,
        flushLevel: 0,
        sweat: amp > 0.50,
        forceTears: false,
      };
    case "nervous":
      return {
        emotion,
        intensity: amp,
        mood: "nervous",
        browMode: "worried",
        lookX: Math.sin(t * 2.4) * 0.48 * amp,
        lookY: -0.10 * amp,
        flushLevel: 0.12 * amp,
        sweat: amp > 0.42,
        forceTears: false,
      };
    case "surprised":
      return {
        emotion,
        intensity: amp,
        mood: amp > 0.72 ? "shocked" : "surprise",
        browMode: "shocked",
        lookX: 0,
        lookY: 0.15 * amp,
        flushLevel: 0,
        sweat: false,
        forceTears: false,
      };
    case "confused":
      return {
        emotion,
        intensity: amp,
        mood: "huh",
        browMode: "worried",
        lookX: 0.34 * amp,
        lookY: 0.16 * amp,
        flushLevel: 0,
        sweat: false,
        forceTears: false,
      };
    case "embarrassed":
      return {
        emotion,
        intensity: amp,
        mood: "nervous",
        browMode: "worried",
        lookX: -0.45 * amp,
        lookY: -0.28 * amp,
        flushLevel: 0.90 * amp,
        sweat: amp > 0.60,
        forceTears: false,
      };
  }
}
