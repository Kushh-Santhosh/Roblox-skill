import {
  buildActionClipSpec,
  setBoneEulerDeg,
  type BaseActionClipConfig,
} from "./actionTypes";
import type { TimelineClipSpec } from "../core/animationTimeline";

/**
 * Celebratory / Approving Hand Clap (`both` hands meet cleanly in front of chest).
 */
export function createClapAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 2.0, fadeIn: 0.20, fadeOut: 0.22, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      // Half-rectified impact bounce: hands open briefly (`sep`) then clap shut (`sep -> 0`)
      const osc = Math.abs(Math.sin(lt * 8.8 * speed));
      const openSep = osc * 16 * intensity;
      const elbowBounce = osc * 12 * intensity;

      setBoneEulerDeg(out, "torso", -3 * intensity + osc * 2, 0, 0);
      setBoneEulerDeg(out, "head", -4 * intensity + osc * 3.5, Math.sin(lt * 2.2) * 5, 0);

      setBoneEulerDeg(out, "shL", -56 * intensity, -34 + openSep * 0.7, 10 + openSep * 0.45);
      setBoneEulerDeg(out, "elL", -72 + elbowBounce, 0, 0);
      setBoneEulerDeg(out, "shR", -56 * intensity, 34 - openSep * 0.7, -10 - openSep * 0.45);
      setBoneEulerDeg(out, "elR", -72 + elbowBounce, 0, 0);
    },
  );
}

/**
 * Guarded / Confident / Impatient Arms Crossed Posture (`L stacked over R smoothly in front of chest`).
 */
export function createArmsCrossedAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 2.4, fadeIn: 0.26, fadeOut: 0.26, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const breath = Math.sin(lt * 2.4 * speed) * 2.0 * intensity;
      setBoneEulerDeg(out, "torso", -4 * intensity + breath * 0.4, 0, 0);
      setBoneEulerDeg(out, "head", 2 * intensity + breath * 0.5, 0, 0);

      // Forward clearance (`shX = -40..-46`) keeps forearms in front of torso before crossing inward (`shY ±58`)
      setBoneEulerDeg(out, "shL", -40 * intensity, -58 * intensity, 10);
      setBoneEulerDeg(out, "elL", -86 * intensity, 0, 0);
      setBoneEulerDeg(out, "shR", -46 * intensity, 58 * intensity, -10);
      setBoneEulerDeg(out, "elR", -82 * intensity, 0, 0);
    },
  );
}

/**
 * Assertive / Expectant Hands on Hips Posture (`akimbo`).
 */
export function createHandsOnHipsAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 2.2, fadeIn: 0.24, fadeOut: 0.24, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const shift = Math.sin(lt * 2.0 * speed) * 2.5 * intensity;
      setBoneEulerDeg(out, "torso", -5 * intensity, shift * 0.6, shift * 0.5);
      setBoneEulerDeg(out, "head", -3 * intensity, -shift, 0);

      // Upper arm slightly rear/outward + inward shoulder yaw directs bent forearm cleanly to front-side waist
      setBoneEulerDeg(out, "shL", 14 * intensity, -52 * intensity, 28 * intensity);
      setBoneEulerDeg(out, "elL", -74 * intensity, 0, 0);
      setBoneEulerDeg(out, "shR", 14 * intensity, 52 * intensity, -28 * intensity);
      setBoneEulerDeg(out, "elR", -74 * intensity, 0, 0);
    },
  );
}

/**
 * Uncertain / Helpless / "I Don't Know" Shrug (`raised shoulders, splayed forearms, head tilt`).
 */
export function createShrugAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 1.45, fadeIn: 0.20, fadeOut: 0.24, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const bounce = Math.sin(lt * 4.0 * speed) * 3 * intensity;
      setBoneEulerDeg(out, "torso", -6 * intensity, 0, 0);
      setBoneEulerDeg(out, "head", 4 * intensity + bounce * 0.3, 6 * intensity, 12 * intensity);

      setBoneEulerDeg(out, "shL", (-24 + bounce) * intensity, 18 * intensity, 28 * intensity);
      setBoneEulerDeg(out, "elL", -78 * intensity, 0, 0);
      setBoneEulerDeg(out, "shR", (-24 + bounce) * intensity, -18 * intensity, -28 * intensity);
      setBoneEulerDeg(out, "elR", -78 * intensity, 0, 0);
    },
  );
}

/**
 * Forward Two-Handed Shove / Push Action (`brace crouch -> forceful extension -> follow-through`).
 */
export function createPushAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 1.15, fadeIn: 0.16, fadeOut: 0.24, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed, duration }) => {
      const u = Math.min(1, (lt * speed) / Math.max(0.25, duration));
      // Wind-up [0..0.28] -> thrust [0.28..0.65] -> follow-through settle [0.65..1]
      const thrust = u < 0.28 ? -0.35 * (u / 0.28) : Math.sin(Math.min(1, (u - 0.28) / 0.52) * Math.PI * 0.5);

      const torsoLean = (thrust >= 0 ? 18 * thrust : -10 * -thrust) * intensity;
      const shPitch = (-44 - 52 * thrust) * intensity;
      const elBend = (-82 + 66 * Math.max(0, thrust)) * intensity;

      setBoneEulerDeg(out, "torso", torsoLean, 0, 0);
      setBoneEulerDeg(out, "head", -torsoLean * 0.45, 0, 0);
      setBoneEulerDeg(out, "shL", shPitch, -8, 10);
      setBoneEulerDeg(out, "elL", elBend, 0, 0);
      setBoneEulerDeg(out, "shR", shPitch, 8, -10);
      setBoneEulerDeg(out, "elR", elBend, 0, 0);
    },
  );
}

/**
 * Heavy Object / Rope / Door Pulling Action (`reach grip forward -> rhythmic lean-back tug`).
 */
export function createPullAction(cfg: BaseActionClipConfig): TimelineClipSpec {
  return buildActionClipSpec(
    cfg,
    { duration: 1.65, fadeIn: 0.20, fadeOut: 0.24, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const tug = Math.max(0, Math.sin(lt * 4.8 * speed));
      const torsoBack = (-14 * tug + 6 * (1 - tug)) * intensity;
      const shPitch = (-82 + 46 * tug) * intensity;
      const elBend = (-22 - 70 * tug) * intensity;

      setBoneEulerDeg(out, "torso", torsoBack, 0, 0);
      setBoneEulerDeg(out, "head", -torsoBack * 0.55, 0, 0);
      setBoneEulerDeg(out, "shL", shPitch, -10, 10);
      setBoneEulerDeg(out, "elL", elBend, 0, 0);
      setBoneEulerDeg(out, "shR", shPitch, 10, -10);
      setBoneEulerDeg(out, "elR", elBend, 0, 0);
    },
  );
}

export type ObjectGestureKind = "cradle_hold" | "present" | "examine" | "hand_over";

export type ObjectGestureConfig = BaseActionClipConfig & {
  gesture?: ObjectGestureKind;
};

/**
 * Reusable Object Interaction Gestures paired cleanly with Phase 2 hand attachments (`hold`, `present`, `examine`, `hand_over`).
 */
export function createObjectGestureAction(cfg: ObjectGestureConfig): TimelineClipSpec {
  const kind = cfg.gesture ?? "cradle_hold";
  const side = cfg.side ?? (kind === "present" || kind === "hand_over" ? "right" : "both");

  return buildActionClipSpec(
    cfg,
    { duration: 2.0, fadeIn: 0.22, fadeOut: 0.22, defaultSide: side },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const subtle = Math.sin(lt * 3.0 * speed) * 3.5 * intensity;

      if (kind === "examine") {
        setBoneEulerDeg(out, "torso", 8 * intensity, -6, 0);
        setBoneEulerDeg(out, "head", 18 * intensity + subtle * 0.5, -10, 6);
        if (side === "left") {
          setBoneEulerDeg(out, "shL", -56 * intensity, -18, 6);
          setBoneEulerDeg(out, "elL", -68 * intensity + subtle, 0, 0);
        } else {
          setBoneEulerDeg(out, "shR", -56 * intensity, 18, -6);
          setBoneEulerDeg(out, "elR", -68 * intensity + subtle, 0, 0);
        }
        return;
      }

      if (kind === "present" || kind === "hand_over") {
        const ext = kind === "hand_over" ? -78 : -64;
        const elbow = kind === "hand_over" ? -24 : -42;
        setBoneEulerDeg(out, "torso", 7 * intensity, side === "left" ? -6 : 6, 0);
        setBoneEulerDeg(out, "head", 3 * intensity, 0, 0);
        if (side === "left" || side === "both") {
          setBoneEulerDeg(out, "shL", ext * intensity + subtle * 0.4, -12, 8);
          setBoneEulerDeg(out, "elL", elbow, 0, 0);
        }
        if (side === "right" || side === "both") {
          setBoneEulerDeg(out, "shR", ext * intensity + subtle * 0.4, 12, -8);
          setBoneEulerDeg(out, "elR", elbow, 0, 0);
        }
        return;
      }

      // Default `cradle_hold` (carrying box / photo album / book comfortably in front)
      setBoneEulerDeg(out, "torso", -4 * intensity, 0, 0);
      setBoneEulerDeg(out, "head", 4 * intensity + subtle * 0.3, 0, 0);
      setBoneEulerDeg(out, "shL", -44 * intensity + subtle * 0.3, -18, 8);
      setBoneEulerDeg(out, "elL", -64 * intensity, 0, 0);
      setBoneEulerDeg(out, "shR", -44 * intensity + subtle * 0.3, 18, -8);
      setBoneEulerDeg(out, "elR", -64 * intensity, 0, 0);
    },
  );
}
