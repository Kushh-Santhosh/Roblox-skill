import {
  buildActionClipSpec,
  setBoneEulerDeg,
  type BaseActionClipConfig,
} from "./actionTypes";
import type { TimelineClipSpec } from "../core/animationTimeline";

export type TalkStyle = "calm" | "emphatic" | "pleading" | "explaining";

export type TalkHandsActionConfig = BaseActionClipConfig & {
  style?: TalkStyle;
  /** Optional conversational beat frequency multiplier (default `1.0`). */
  cadence?: number;
};

/**
 * Reusable conversational hand-talking clip (`MASK_UPPER_BODY` by default).
 * Blends naturally over walking, sitting, or standing without interrupting legs.
 */
export function createTalkHandsAction(cfg: TalkHandsActionConfig): TimelineClipSpec {
  const style = cfg.style ?? "explaining";
  const cadence = Math.max(0.25, cfg.cadence ?? 1.0);

  return buildActionClipSpec(
    cfg,
    { duration: 2.2, fadeIn: 0.22, fadeOut: 0.24, defaultSide: "both" },
    (_rig, lt, _gt, _sample, out, { intensity, speed, side }) => {
      const f = lt * 4.4 * speed * cadence;
      const b1 = Math.sin(f);
      const b2 = Math.cos(f * 0.72 + 0.8);
      const emphasis = 0.5 + 0.5 * Math.sin(f * 0.45);
      const amp = intensity * (style === "emphatic" ? 1.25 : style === "calm" ? 0.68 : 1.0);

      if (style === "pleading") {
        // Open two-hand pleading / sincere appeal
        const pulse = Math.sin(f * 0.9) * 8 * amp;
        setBoneEulerDeg(out, "torso", 8 * amp + pulse * 0.25, b2 * 5 * amp, 0);
        setBoneEulerDeg(out, "head", -4 * amp + b1 * 4 * amp, b2 * 10 * amp, 4 * amp);
        setBoneEulerDeg(out, "shL", -46 * amp + pulse, -14, 16 * amp);
        setBoneEulerDeg(out, "elL", -64 - b1 * 12 * amp, 0, 0);
        setBoneEulerDeg(out, "shR", -46 * amp - pulse * 0.6, 14, -16 * amp);
        setBoneEulerDeg(out, "elR", -64 + b1 * 12 * amp, 0, 0);
        return;
      }

      const torsoLean = style === "emphatic" ? 7 : 3;
      setBoneEulerDeg(
        out,
        "torso",
        torsoLean * amp + b1 * 2.4 * amp,
        b2 * 6.5 * amp,
        b1 * 1.6 * amp,
      );
      setBoneEulerDeg(
        out,
        "head",
        b1 * 5.2 * amp - 2,
        b2 * 11 * amp,
        Math.sin(f * 0.5) * 4 * amp,
      );

      const activeL = side === "left" || side === "both";
      const activeR = side === "right" || side === "both";

      if (activeL) {
        const lLift = (-32 - (14 + b1 * 16 + emphasis * 10) * amp);
        const lYaw = (-14 + b2 * 12) * amp;
        setBoneEulerDeg(out, "shL", lLift, lYaw, 10 + Math.max(0, b1) * 10 * amp);
        setBoneEulerDeg(out, "elL", -56 - Math.max(0, -b2) * 28 * amp, 0, 0);
      }
      if (activeR) {
        const rLift = (-34 - (14 - b1 * 16 + emphasis * 10) * amp);
        const rYaw = (14 + b2 * 12) * amp;
        setBoneEulerDeg(out, "shR", rLift, rYaw, -10 - Math.max(0, -b1) * 10 * amp);
        setBoneEulerDeg(out, "elR", -58 - Math.max(0, b2) * 28 * amp, 0, 0);
      }
    },
  );
}
