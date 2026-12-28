import {
  buildActionClipSpec,
  setBoneEulerDeg,
  type BaseActionClipConfig,
} from "./actionTypes";
import type { TimelineClipSpec } from "../core/animationTimeline";

export type HugRole = "giver" | "receiver" | "comfort";

export type HugActionConfig = BaseActionClipConfig & {
  role?: HugRole;
  /** Subtle warm squeeze / shoulder pat pulse during embrace (default `true`). */
  patSqueeze?: boolean;
};

/**
 * Reusable Hug / Comforting Embrace (`"giver"`, `"receiver"`, or `"comfort"`):
 * Asymmetric head tuck & arm stagger prevent face and forearm overlap when two R15 characters hug.
 */
export function createHugAction(cfg: HugActionConfig): TimelineClipSpec {
  const role = cfg.role ?? "giver";
  const pat = cfg.patSqueeze ?? true;

  return buildActionClipSpec(
    cfg,
    { duration: 2.2, fadeIn: 0.28, fadeOut: 0.30, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const breathe = Math.sin(lt * 2.8 * speed) * 2.5 * intensity;
      const squeeze = pat ? Math.sin(lt * 5.2 * speed) * 4.5 * intensity : 0;

      // Offset head & slight torso bank in opposite directions so hugging pair fit cheek-to-shoulder cleanly
      const headYaw = role === "receiver" ? -20 : 20;
      const headRoll = role === "receiver" ? -10 : 10;
      const torsoBank = role === "receiver" ? 4 : -4;
      const torsoLean = role === "comfort" ? 12 : 9;

      setBoneEulerDeg(out, "torso", torsoLean * intensity + breathe * 0.4, 0, torsoBank * intensity);
      setBoneEulerDeg(out, "head", 8 * intensity, headYaw * intensity, headRoll * intensity);

      // Left arm wraps high, right arm wraps slightly lower (or mirrored by role)
      const highPitch = (role === "receiver" ? -56 : -68) * intensity;
      const lowPitch = (role === "receiver" ? -68 : -56) * intensity;

      setBoneEulerDeg(out, "shL", highPitch + squeeze * 0.4, -24 * intensity, 15);
      setBoneEulerDeg(out, "elL", -54 - Math.max(0, squeeze), 0, 0);
      setBoneEulerDeg(out, "shR", lowPitch + squeeze * 0.4, 24 * intensity, -15);
      setBoneEulerDeg(out, "elR", -54 - Math.max(0, -squeeze), 0, 0);
    },
  );
}

export type HandshakeActionConfig = BaseActionClipConfig;

/**
 * Reusable Greeting / Agreement Handshake (`right` arm reach + rhythmic clasp pumps + clean retract).
 */
export function createHandshakeAction(cfg: HandshakeActionConfig): TimelineClipSpec {
  const side = cfg.side === "left" ? "left" : "right";

  return buildActionClipSpec(
    { ...cfg, side },
    { duration: 1.9, fadeIn: 0.26, fadeOut: 0.26, defaultSide: side },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const pump = Math.sin(lt * 8.2 * speed) * 11 * intensity;
      setBoneEulerDeg(out, "torso", 6 * intensity, side === "right" ? 8 : -8, 0);
      setBoneEulerDeg(out, "head", 3 * intensity + pump * 0.2, 0, 0);

      if (side === "right") {
        setBoneEulerDeg(out, "shR", (-52 + pump * 0.55) * intensity, 14, -6);
        setBoneEulerDeg(out, "elR", -42 - pump * 0.85, 0, 0);
      } else {
        setBoneEulerDeg(out, "shL", (-52 + pump * 0.55) * intensity, -14, 6);
        setBoneEulerDeg(out, "elL", -42 - pump * 0.85, 0, 0);
      }
    },
  );
}
