import * as THREE from "three";
import {
  buildActionClipSpec,
  computeArmAimEulerDeg,
  resolveActorPosAndYaw,
  setBoneEulerDeg,
  type BaseActionClipConfig,
  type WorldVec3,
} from "./actionTypes";
import type { TimelineClipSpec } from "../core/animationTimeline";

export type PointDirection = "front" | "left" | "right" | "up" | "down" | "forward_left" | "forward_right";

export type PointActionConfig = BaseActionClipConfig & {
  direction?: PointDirection;
  /** Optional world-space point `[x, y, z]` to aim arm & head directly at (`overrides direction`). */
  targetWorld?: WorldVec3;
  /** Look toward the pointed direction/target while pointing (default `true`). */
  lookAtTarget?: boolean;
};

const DIR_TARGET_OFFSET: Record<PointDirection, [number, number, number]> = {
  front: [0.0, 1.35, 2.2],
  left: [2.2, 1.35, 0.4],
  right: [-2.2, 1.35, 0.4],
  forward_left: [1.5, 1.38, 1.7],
  forward_right: [-1.5, 1.38, 1.7],
  up: [0.0, 3.2, 1.1],
  down: [0.0, 0.25, 1.6],
};

/**
 * Directional or World-Target Pointing Gesture (`left`, `right`, or dominant hand):
 * Automatically picks right/left arm cleanly when pointing across sides, or respects explicit `side`.
 */
export function createPointAction(cfg: PointActionConfig): TimelineClipSpec {
  const dir = cfg.direction ?? "front";
  const lookAtTarget = cfg.lookAtTarget ?? true;
  const preferredSide =
    cfg.side === "left" || cfg.side === "right"
      ? cfg.side
      : dir === "left" || dir === "forward_left"
        ? "left"
        : "right";

  return buildActionClipSpec(
    { ...cfg, side: cfg.side ?? preferredSide },
    { duration: 1.8, fadeIn: 0.20, fadeOut: 0.24, defaultSide: preferredSide },
    (rig, lt, _gt, sample, out, { intensity, speed }) => {
      const { pos, yaw } = resolveActorPosAndYaw(rig, sample);
      const useLeft = preferredSide === "left";

      let targetW: WorldVec3;
      if (cfg.targetWorld) {
        targetW = cfg.targetWorld;
      } else {
        const off = DIR_TARGET_OFFSET[dir];
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        targetW = [
          pos[0] + off[0] * cosY + off[2] * sinY,
          pos[1] + off[1],
          pos[2] - off[0] * sinY + off[2] * cosY,
        ];
      }

      const aim = computeArmAimEulerDeg(rig, useLeft ? "left" : "right", pos, yaw, targetW, {
        elbowBendDeg: -8,
        maxPitchUpDeg: 152,
        reachExtension: 1.0,
      });

      const pulse = Math.sin(lt * 5.2 * speed) * 2.5 * intensity;
      setBoneEulerDeg(out, "torso", 5 * intensity, aim.torsoYawDeg * intensity, 0);
      if (lookAtTarget) {
        setBoneEulerDeg(
          out,
          "head",
          aim.headPitchDeg * intensity,
          aim.headYawDeg * intensity,
          0,
        );
      }

      if (useLeft) {
        setBoneEulerDeg(
          out,
          "shL",
          aim.shEulerDeg[0] * intensity + pulse,
          aim.shEulerDeg[1] * intensity,
          aim.shEulerDeg[2],
        );
        setBoneEulerDeg(out, "elL", aim.elEulerDeg[0], 0, 0);
      } else {
        setBoneEulerDeg(
          out,
          "shR",
          aim.shEulerDeg[0] * intensity + pulse,
          aim.shEulerDeg[1] * intensity,
          aim.shEulerDeg[2],
        );
        setBoneEulerDeg(out, "elR", aim.elEulerDeg[0], 0, 0);
      }
    },
  );
}

export type ReachActionConfig = BaseActionClipConfig & {
  pose?: "front" | "high" | "low";
  targetWorld?: WorldVec3;
};

/**
 * Single-arm or two-arm Reaching Gesture compatible with Phase 2 `attachObject` / pickup timing.
 */
export function createReachAction(cfg: ReachActionConfig): TimelineClipSpec {
  const poseKind = cfg.pose ?? "front";
  const side = cfg.side ?? "right";

  return buildActionClipSpec(
    cfg,
    { duration: 1.5, fadeIn: 0.22, fadeOut: 0.22, defaultSide: side },
    (rig, lt, _gt, sample, out, { intensity, speed }) => {
      const { pos, yaw } = resolveActorPosAndYaw(rig, sample);
      const subtleStretch = Math.sin(lt * 2.8 * speed) * 3.5 * intensity;

      if (cfg.targetWorld) {
        const useLeft = side === "left";
        const useBoth = side === "both";
        const aimR = computeArmAimEulerDeg(rig, "right", pos, yaw, cfg.targetWorld, {
          elbowBendDeg: -16,
          maxPitchUpDeg: 148,
        });
        const aimL = computeArmAimEulerDeg(rig, "left", pos, yaw, cfg.targetWorld, {
          elbowBendDeg: -16,
          maxPitchUpDeg: 148,
        });

        const baseAim = useLeft ? aimL : aimR;
        setBoneEulerDeg(out, "torso", 10 * intensity, baseAim.torsoYawDeg * 0.85, 0);
        setBoneEulerDeg(out, "head", baseAim.headPitchDeg, baseAim.headYawDeg, 0);

        if (useBoth || !useLeft) {
          setBoneEulerDeg(
            out,
            "shR",
            aimR.shEulerDeg[0] * intensity + subtleStretch,
            aimR.shEulerDeg[1],
            aimR.shEulerDeg[2],
          );
          setBoneEulerDeg(out, "elR", aimR.elEulerDeg[0], 0, 0);
        }
        if (useBoth || useLeft) {
          setBoneEulerDeg(
            out,
            "shL",
            aimL.shEulerDeg[0] * intensity + subtleStretch,
            aimL.shEulerDeg[1],
            aimL.shEulerDeg[2],
          );
          setBoneEulerDeg(out, "elL", aimL.elEulerDeg[0], 0, 0);
        }
        return;
      }

      const pitch = poseKind === "high" ? -128 : poseKind === "low" ? -52 : -84;
      const torsoLean = poseKind === "high" ? -8 : poseKind === "low" ? 22 : 12;
      const headPitch = poseKind === "high" ? -16 : poseKind === "low" ? 14 : -4;
      setBoneEulerDeg(out, "torso", torsoLean * intensity, side === "left" ? -10 : 10, 0);
      setBoneEulerDeg(out, "head", headPitch * intensity, side === "left" ? 8 : -8, 0);

      if (side === "left" || side === "both") {
        setBoneEulerDeg(out, "shL", pitch * intensity + subtleStretch, -8, 10);
        setBoneEulerDeg(out, "elL", -14, 0, 0);
      }
      if (side === "right" || side === "both") {
        setBoneEulerDeg(out, "shR", pitch * intensity + subtleStretch, 8, -10);
        setBoneEulerDeg(out, "elR", -14, 0, 0);
      }
    },
  );
}

export type WaveActionConfig = BaseActionClipConfig & {
  style?: "friendly" | "urgent" | "subtle";
};

/**
 * Reusable Greeting / Farewell / Flag-Down Wave (`left`, `right`, or `both` arms).
 */
export function createWaveAction(cfg: WaveActionConfig): TimelineClipSpec {
  const style = cfg.style ?? "friendly";
  const side = cfg.side ?? "right";

  return buildActionClipSpec(
    cfg,
    { duration: 1.85, fadeIn: 0.22, fadeOut: 0.24, defaultSide: side },
    (_rig, lt, _gt, _sample, out, { intensity, speed }) => {
      const freq = style === "urgent" ? 13.0 : style === "subtle" ? 6.5 : 9.4;
      const swingAmp = style === "urgent" ? 26 : style === "subtle" ? 14 : 22;
      const waveSwing = Math.sin(lt * freq * speed) * swingAmp * intensity;

      const baseRaise = style === "urgent" ? -156 : style === "subtle" ? -96 : -140;
      const elbowBend = style === "subtle" ? -42 : -26;

      setBoneEulerDeg(out, "torso", style === "urgent" ? -4 : 3, side === "left" ? 8 : -8, 0);
      setBoneEulerDeg(out, "head", -4 * intensity, side === "left" ? -10 : 10, waveSwing * 0.14);

      if (side === "right" || side === "both") {
        setBoneEulerDeg(out, "shR", baseRaise * intensity, 0, -16 - waveSwing);
        setBoneEulerDeg(out, "elR", elbowBend + waveSwing * 0.22, 0, 0);
      }
      if (side === "left" || side === "both") {
        setBoneEulerDeg(out, "shL", baseRaise * intensity, 0, 16 + waveSwing);
        setBoneEulerDeg(out, "elL", elbowBend + waveSwing * 0.22, 0, 0);
      }
    },
  );
}
