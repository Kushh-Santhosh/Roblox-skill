import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { BakedActorSample } from "../../physicsRig";

export type EyeTargetSpec = {
  id?: string;
  start: number;
  end?: number;
  /** World point `[x, y, z]` to look toward; mutually exclusive with fixed `lookOffset`. */
  targetWorld?: readonly [number, number, number];
  /** Optional dynamic deterministic world target resolver `(t) => [x, y, z] | null`. */
  targetResolver?: (t: number) => readonly [number, number, number] | null;
  /** Explicit direct `(lookX, lookY)` override in `[-1..+1]` (takes priority if `targetWorld` omitted). */
  lookOffset?: readonly [number, number];
  weight?: number;
};

export type BlinkEventSpec = {
  at: number;
  duration?: number;
  /** Optional double-blink (`closes -> partial open -> closes -> opens cleanly`). */
  double?: boolean;
};

export type EyeStateSample = {
  lookX: number;
  lookY: number;
  blinkAmount: number; // 0 (open) .. 1 (shut)
  eyesClosed: boolean;
};

const _qYawInv = new THREE.Quaternion();
const _vDir = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

/**
 * Deterministic Phase 4E Eye Target Tracker & Blinking Controller:
 * - Converts world targets `[x, y, z]` into horizontal/vertical pupil offsets `[-1..1]` cleanly.
 * - Supports scheduled manual/double blinks plus organic deterministic auto-blinking with micro-saccades.
 */
export class EyeController {
  private readonly targets: EyeTargetSpec[] = [];
  private readonly explicitBlinks: BlinkEventSpec[] = [];
  private autoBlinkEnabled = true;
  private autoBlinkInterval = 2.85;
  private blinkSeed = 0.0;
  private saccadeAmplitude = 0.08;

  setAutoBlink(opts: { enabled?: boolean; interval?: number; seed?: number }): this {
    if (opts.enabled !== undefined) this.autoBlinkEnabled = opts.enabled;
    if (opts.interval !== undefined) this.autoBlinkInterval = Math.max(0.6, opts.interval);
    if (opts.seed !== undefined) this.blinkSeed = opts.seed;
    return this;
  }

  setSaccadeAmplitude(amp: number): this {
    this.saccadeAmplitude = THREE.MathUtils.clamp(amp, 0, 0.35);
    return this;
  }

  lookAtWorld(targetWorld: readonly [number, number, number], start: number, end?: number, weight = 1.0): this {
    this.targets.push({ targetWorld, start, end, weight });
    this.targets.sort((a, b) => a.start - b.start);
    return this;
  }

  /** Tracks a dynamic world position deterministically (e.g. walking, pointing, or falling partner). */
  lookAtDynamic(
    targetResolver: (t: number) => readonly [number, number, number] | null,
    start: number,
    end?: number,
    weight = 1.0,
  ): this {
    this.targets.push({ targetResolver, start, end, weight });
    this.targets.sort((a, b) => a.start - b.start);
    return this;
  }

  setGazeOffset(lookX: number, lookY: number, start: number, end?: number, weight = 1.0): this {
    this.targets.push({ lookOffset: [lookX, lookY], start, end, weight });
    this.targets.sort((a, b) => a.start - b.start);
    return this;
  }

  scheduleBlink(spec: BlinkEventSpec): this {
    this.explicitBlinks.push(spec);
    this.explicitBlinks.sort((a, b) => a.at - b.at);
    return this;
  }

  private evalSingleBlinkCurve(u: number): number {
    if (u <= 0 || u >= 1) return 0;
    // Asymmetric natural eyelid blink: brisk closure `[0..0.32]`, softer opening `[0.32..1.0]`
    if (u < 0.32) {
      const k = u / 0.32;
      return k * k * (3 - 2 * k);
    }
    const k = (u - 0.32) / 0.68;
    return 1 - k * k * (3 - 2 * k);
  }

  evaluateBlink(t: number, forceEyesClosed = false): number {
    if (forceEyesClosed) return 1.0;

    let maxBlink = 0;

    for (let i = 0; i < this.explicitBlinks.length; i++) {
      const b = this.explicitBlinks[i];
      const dur = Math.max(0.08, b.duration ?? (b.double ? 0.34 : 0.16));
      if (t >= b.at && t <= b.at + dur) {
        const u = (t - b.at) / dur;
        if (b.double) {
          const b1 = u < 0.45 ? this.evalSingleBlinkCurve(u / 0.45) : 0;
          const b2 = u > 0.50 ? this.evalSingleBlinkCurve((u - 0.50) / 0.50) : 0;
          maxBlink = Math.max(maxBlink, b1, b2);
        } else {
          maxBlink = Math.max(maxBlink, this.evalSingleBlinkCurve(u));
        }
      }
    }

    if (this.autoBlinkEnabled) {
      const period = this.autoBlinkInterval;
      const cycleIdx = Math.floor((t + this.blinkSeed) / period);
      const localCycleT = ((t + this.blinkSeed) % period + period) % period;
      // Deterministic tiny jitter per blink cycle without stateful history
      const jitter = Math.abs(Math.sin(cycleIdx * 17.13 + this.blinkSeed * 5.7)) * Math.min(0.45, period * 0.2);
      const blinkDur = 0.16;
      const startB = 0.15 + jitter;
      if (localCycleT >= startB && localCycleT <= startB + blinkDur) {
        maxBlink = Math.max(maxBlink, this.evalSingleBlinkCurve((localCycleT - startB) / blinkDur));
      }
    }

    return THREE.MathUtils.clamp(maxBlink, 0, 1);
  }

  evaluateGaze(
    t: number,
    opts: {
      rig?: R15Rig;
      actorPos?: readonly [number, number, number];
      actorYaw?: number;
      physicsSample?: BakedActorSample;
      baseLookX?: number;
      baseLookY?: number;
    } = {},
  ): { lookX: number; lookY: number } {
    let lx = opts.baseLookX ?? 0;
    let ly = opts.baseLookY ?? 0;

    // Micro-saccadic eye-scan life so pupils never stare completely frozen
    if (this.saccadeAmplitude > 0.001) {
      lx += Math.sin(t * 2.1 + this.blinkSeed * 3.1) * this.saccadeAmplitude;
      ly += Math.cos(t * 1.45 + this.blinkSeed * 1.9) * this.saccadeAmplitude * 0.55;
    }

    let active: EyeTargetSpec | null = null;
    for (let i = 0; i < this.targets.length; i++) {
      const spec = this.targets[i];
      if (spec.start <= t + 1e-6 && (spec.end === undefined || t <= spec.end + 1e-6)) {
        active = spec;
      }
    }

    if (active) {
      const w = THREE.MathUtils.clamp(active.weight ?? 1.0, 0, 1);
      if (active.lookOffset) {
        lx = THREE.MathUtils.lerp(lx, active.lookOffset[0], w);
        ly = THREE.MathUtils.lerp(ly, active.lookOffset[1], w);
      } else {
        const dynamicTarget = active.targetResolver ? active.targetResolver(t) : null;
        const resolvedTarget = dynamicTarget ?? active.targetWorld ?? null;
        if (resolvedTarget) {
          const pos =
            opts.actorPos ??
            (opts.physicsSample
              ? opts.physicsSample.pos
              : opts.rig
                ? [opts.rig.root.position.x, opts.rig.root.position.y, opts.rig.root.position.z]
                : [0, 0, 0]);
          const yaw =
            opts.actorYaw ??
            (opts.physicsSample ? opts.physicsSample.yaw : opts.rig ? opts.rig.root.rotation.y : 0);

          const eyeWorldY = pos[1] + (opts.rig ? opts.rig.restPelvisY + 1.05 : 1.95);
          _vDir.set(
            resolvedTarget[0] - pos[0],
            resolvedTarget[1] - eyeWorldY,
            resolvedTarget[2] - pos[2],
          );
          _qYawInv.setFromAxisAngle(_yAxis, -yaw);
          _vDir.applyQuaternion(_qYawInv);

          // CylinderGeometry UV wraps (-X -> +X), so positive +X target maps directly to positive +lookX!
          const horizYaw = Math.atan2(_vDir.x, Math.max(0.15, _vDir.z));
          const pitchRad = Math.atan2(_vDir.y, Math.max(0.2, Math.hypot(_vDir.x, _vDir.z)));
          const targetLx = THREE.MathUtils.clamp(horizYaw / 0.75, -1, 1);
          const targetLy = THREE.MathUtils.clamp(-pitchRad / 0.55, -1, 1);
          lx = THREE.MathUtils.lerp(lx, targetLx, w);
          ly = THREE.MathUtils.lerp(ly, targetLy, w);
        }
      }
    }

    return {
      lookX: THREE.MathUtils.clamp(lx, -1, 1),
      lookY: THREE.MathUtils.clamp(ly, -1, 1),
    };
  }

  evaluate(
    t: number,
    opts?: {
      rig?: R15Rig;
      actorPos?: readonly [number, number, number];
      actorYaw?: number;
      physicsSample?: BakedActorSample;
      baseLookX?: number;
      baseLookY?: number;
      forceEyesClosed?: boolean;
    },
  ): EyeStateSample {
    const gaze = this.evaluateGaze(t, opts);
    const blinkAmount = this.evaluateBlink(t, opts?.forceEyesClosed);
    return {
      lookX: gaze.lookX,
      lookY: gaze.lookY,
      blinkAmount,
      eyesClosed: blinkAmount > 0.72,
    };
  }
}

export function createEyeController(): EyeController {
  return new EyeController();
}
