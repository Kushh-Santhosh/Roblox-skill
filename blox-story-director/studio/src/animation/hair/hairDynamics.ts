import * as THREE from "three";
import type { Vec3Tuple } from "../camera/cameraTypes";
import type {
  HairMotionConfig,
  HairMotionSample,
  HairStylePreset,
  HeadKinematicsSample,
} from "./hairTypes";

const _qNow = new THREE.Quaternion();
const _qPrev = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _eulerDelta = new THREE.Euler(0, 0, 0, "YXZ");
const _worldVec = new THREE.Vector3();

type StyleDynTuning = {
  lengthMobility: number; // how much back/sides swing (short=0.45, long=1.18)
  fringeMobility: number;
  maxBackSwingRad: number;
  gravityDroopBias: number;
};

const STYLE_DYN_TUNING: Record<HairStylePreset, StyleDynTuning> = {
  short_layered: { lengthMobility: 0.42, fringeMobility: 0.62, maxBackSwingRad: 0.48, gravityDroopBias: 0.04 },
  spiky_hero: { lengthMobility: 0.36, fringeMobility: 0.52, maxBackSwingRad: 0.42, gravityDroopBias: 0.02 },
  side_parted: { lengthMobility: 0.56, fringeMobility: 0.72, maxBackSwingRad: 0.58, gravityDroopBias: 0.05 },
  messy_fringe: { lengthMobility: 0.76, fringeMobility: 0.92, maxBackSwingRad: 0.76, gravityDroopBias: 0.07 },
  curly_stylized: { lengthMobility: 0.84, fringeMobility: 0.82, maxBackSwingRad: 0.82, gravityDroopBias: 0.08 },
  medium_tousled: { lengthMobility: 0.95, fringeMobility: 0.88, maxBackSwingRad: 0.92, gravityDroopBias: 0.1 },
  long_layered: { lengthMobility: 1.18, fringeMobility: 0.95, maxBackSwingRad: 1.12, gravityDroopBias: 0.14 },
};

function computeSampleWindowStep(
  sampleHeadAt: (time: number) => HeadKinematicsSample,
  tau: number,
  dt: number,
): {
  velWorld: [number, number, number];
  yawVel: number;
  pitchVel: number;
  rollVel: number;
} {
  const t0 = Math.max(0, tau - dt);
  const s0 = sampleHeadAt(t0);
  const s1 = sampleHeadAt(tau);
  const invDt = tau - t0 > 1e-5 ? 1 / (tau - t0) : 0;

  const velWorld: [number, number, number] = [
    (s1.headPosition[0] - s0.headPosition[0]) * invDt,
    (s1.headPosition[1] - s0.headPosition[1]) * invDt,
    (s1.headPosition[2] - s0.headPosition[2]) * invDt,
  ];

  _qPrev.set(s0.headQuaternion[0], s0.headQuaternion[1], s0.headQuaternion[2], s0.headQuaternion[3]).normalize();
  _qNow.set(s1.headQuaternion[0], s1.headQuaternion[1], s1.headQuaternion[2], s1.headQuaternion[3]).normalize();
  _qDelta.copy(_qPrev).invert().multiply(_qNow);
  if (_qDelta.w < 0) _qDelta.set(-_qDelta.x, -_qDelta.y, -_qDelta.z, -_qDelta.w);
  _eulerDelta.setFromQuaternion(_qDelta, "YXZ");

  return {
    velWorld,
    yawVel: _eulerDelta.y * invDt,
    pitchVel: _eulerDelta.x * invDt,
    rollVel: _eulerDelta.z * invDt,
  };
}

/**
 * 100% Stateless, deterministic, direct-timestamp hair secondary-motion evaluator.
 * Evaluates causal finite-difference history taps in `[max(0, time - 0.48s), time]`
 * through a critically-damped lag & overshoot impulse filter so arbitrary frame jumps,
 * forward/reverse scrubbing, and parallel Remotion workers agree down to bit equality.
 */
export function evaluateHairDynamicsAt(
  sampleHeadAt: (time: number) => HeadKinematicsSample,
  time: number,
  config: HairMotionConfig,
): HairMotionSample {
  const t = Math.max(0, Number.isFinite(time) ? time : 0);
  const tuning = STYLE_DYN_TUNING[config.preset];
  const stiffness = THREE.MathUtils.clamp(config.stiffness ?? 1.0, 0.4, 2.2);
  const damping = THREE.MathUtils.clamp(config.damping ?? 1.05, 0.72, 1.9);
  const invStiff = 1 / Math.sqrt(stiffness);

  const now = sampleHeadAt(t);
  const tapDt = 0.045;
  const tapCount = 10; // ~0.45s causal history

  // Accumulate critically-damped impulse-weighted velocity & angular lag over causal window
  const omega = 9.5 * Math.sqrt(stiffness);
  const zeta = 0.92 * damping;

  let filtVelWorldX = 0;
  let filtVelWorldY = 0;
  let filtVelWorldZ = 0;
  let filtYawVel = 0;
  let filtPitchVel = 0;
  let filtRollVel = 0;
  let filtAccelWorldX = 0;
  let filtAccelWorldY = 0;
  let filtAccelWorldZ = 0;
  let wSum = 0;
  let accelWSum = 0;

  // Instantaneous velocity near `t`
  const currStep = computeSampleWindowStep(sampleHeadAt, t, tapDt);

  let prevStepVel = currStep.velWorld;
  for (let i = 0; i < tapCount; i++) {
    const age = i * tapDt;
    const tau = t - age;
    if (tau <= 0 && i > 0) break;
    const step = i === 0 ? currStep : computeSampleWindowStep(sampleHeadAt, tau, tapDt);

    // Causal spring lag weight: peaks around 0.07-0.14s ago for realistic follow-through
    const lagWeight = Math.exp(-age * omega * zeta * 0.42);
    filtVelWorldX += step.velWorld[0] * lagWeight;
    filtVelWorldY += step.velWorld[1] * lagWeight;
    filtVelWorldZ += step.velWorld[2] * lagWeight;
    filtYawVel += step.yawVel * lagWeight;
    filtPitchVel += step.pitchVel * lagWeight;
    filtRollVel += step.rollVel * lagWeight;
    wSum += lagWeight;

    // Acceleration / sudden-stop overshoot kernel (exponentially damped, zero sustained oscillation)
    if (i > 0) {
      const decelX = (prevStepVel[0] - step.velWorld[0]) / tapDt;
      const decelY = (prevStepVel[1] - step.velWorld[1]) / tapDt;
      const decelZ = (prevStepVel[2] - step.velWorld[2]) / tapDt;
      const impKernel = Math.exp(-age * omega * zeta * 0.55) * (0.25 + age * omega * 0.9);
      filtAccelWorldX += decelX * impKernel;
      filtAccelWorldY += decelY * impKernel;
      filtAccelWorldZ += decelZ * impKernel;
      accelWSum += impKernel;
    }
    prevStepVel = step.velWorld;
  }

  const invWSum = wSum > 1e-6 ? 1 / wSum : 1;
  filtVelWorldX *= invWSum;
  filtVelWorldY *= invWSum;
  filtVelWorldZ *= invWSum;
  filtYawVel *= invWSum;
  filtPitchVel *= invWSum;
  filtRollVel *= invWSum;

  if (accelWSum > 1e-6) {
    filtAccelWorldX /= accelWSum;
    filtAccelWorldY /= accelWSum;
    filtAccelWorldZ /= accelWSum;
  }

  // Transform world velocity & acceleration impulses into CURRENT head local axes (+Z = front face, +X = head left/right)
  _qNow.set(now.headQuaternion[0], now.headQuaternion[1], now.headQuaternion[2], now.headQuaternion[3]).normalize();
  _qInv.copy(_qNow).invert();

  _worldVec.set(filtVelWorldX, filtVelWorldY, filtVelWorldZ).applyQuaternion(_qInv);
  const localVelX = _worldVec.x;
  const localVelY = _worldVec.y;
  const localVelZ = _worldVec.z;

  _worldVec.set(filtAccelWorldX, filtAccelWorldY, filtAccelWorldZ).applyQuaternion(_qInv);
  const localAccX = _worldVec.x;
  const localAccY = _worldVec.y;
  const localAccZ = _worldVec.z;

  // Deterministic environmental wind vector transformed into head-local frame
  let localWindX = 0;
  let localWindY = 0;
  let localWindZ = 0;
  let windMag = 0;
  if (config.wind && config.wind.speedMps > 1e-4) {
    const dirLen = Math.hypot(config.wind.directionX, config.wind.directionZ);
    const wx = dirLen > 1e-5 ? config.wind.directionX / dirLen : 1;
    const wz = dirLen > 1e-5 ? config.wind.directionZ / dirLen : 0;
    const gustFreq = config.wind.gustFrequencyHz ?? 0.68;
    const gustAmp = config.wind.gustAmplitude ?? 0.35;
    const turb = config.wind.turbulence ?? 1.0;
    const seed = config.characterSeed ?? 0;
    const gust =
      1 +
      gustAmp *
        (0.65 * Math.sin((t + seed) * Math.PI * 2 * gustFreq) +
          0.35 * Math.sin((t * 1.9 + seed * 1.7) * Math.PI * 2 * gustFreq * turb));
    windMag = Math.max(0, config.wind.speedMps * gust);
    const flutterLift = 0.08 * windMag * Math.sin((t * 2.7 + seed) * Math.PI * 2 * turb);
    _worldVec.set(wx * windMag, flutterLift, wz * windMag).applyQuaternion(_qInv);
    localWindX = _worldVec.x;
    localWindY = _worldVec.y;
    localWindZ = _worldVec.z;
  }

  // Stride / walk / run cadence bounce — strictly ZERO when stationary!
  const speedHoriz = now.locomotionSpeedMps ?? Math.hypot(currStep.velWorld[0], currStep.velWorld[2]);
  const isMoving = speedHoriz > 0.06 || Math.abs(localVelY) > 0.08;
  const strideAmp = isMoving ? THREE.MathUtils.clamp((speedHoriz - 0.06) / 3.4, 0, 1.0) : 0;
  const stridePhase = now.stridePhaseRad ?? t * (speedHoriz > 2.2 ? 9.4 : 6.6);
  const strideWave = strideAmp > 0 ? Math.sin(stridePhase * 2) * strideAmp : 0;
  const strideSideWave = strideAmp > 0 ? Math.cos(stridePhase) * strideAmp : 0;

  // Combine forces acting ON hair (inertial reaction is opposite head velocity + deceleration overshoot + wind)
  const deadzone = (val: number, thresh: number) =>
    Math.abs(val) <= thresh ? 0 : val - Math.sign(val) * thresh;
  const microBreathSuppression = strideAmp === 0 && windMag === 0 ? 0.025 : 0;
  const dVelX = deadzone(localVelX, microBreathSuppression);
  const dVelY = deadzone(localVelY, microBreathSuppression);
  const dVelZ = deadzone(localVelZ, microBreathSuppression);
  const dAccX = deadzone(localAccX, microBreathSuppression * 2.5);
  const dAccY = deadzone(localAccY, microBreathSuppression * 2.5);
  const dAccZ = deadzone(localAccZ, microBreathSuppression * 2.5);
  const netForceX = (-dVelX * 0.88 + dAccX * 0.24 + localWindX * 0.95) * invStiff;
  const netForceY = (-dVelY * 0.72 + dAccY * 0.20 + localWindY * 0.55) * invStiff;
  const netForceZ = (-dVelZ * 0.92 + dAccZ * 0.28 + localWindZ * 0.95) * invStiff;

  // Angular centrifugal & trailing inertia from head turns (positive yawVel = turning left -> hair trails right)
  const yawGate = deadzone(filtYawVel, microBreathSuppression * 2.5);
  const pitchGate = deadzone(filtPitchVel, microBreathSuppression * 2.5);
  const rollGate = deadzone(filtRollVel, microBreathSuppression * 2.5);
  const yawLag = THREE.MathUtils.clamp(yawGate * 0.14 * invStiff, -0.7, 0.7);
  const pitchLag = THREE.MathUtils.clamp(pitchGate * 0.11 * invStiff, -0.45, 0.45);
  const rollLag = THREE.MathUtils.clamp(rollGate * 0.10 * invStiff, -0.4, 0.4);

  const mob = tuning.lengthMobility;
  const fMob = tuning.fringeMobility;
  const maxBack = tuning.maxBackSwingRad;

  // Back Upper & Back Lower cascade (tips hang along -Y at -Z):
  // Right-hand rule around +X: +rotX rotates -Y tips toward -Z (trailing OUTWARD behind neck);
  // -rotX pushes tips toward +Z (toward neck/torso, clamped near 0).
  const backTrailer =
    (Math.max(0, -netForceZ) * 0.28 - // moving forward pushes back locks backward (+rotX flares out behind head)
      Math.max(0, netForceZ) * 0.06 + // wind from behind presses gently toward shoulders (clamped)
      Math.abs(strideWave) * 0.07 +
      Math.max(0, netForceY) * 0.10 +
      Math.abs(yawLag) * 0.18 +
      pitchLag * 0.45) *
    mob;

  const backUpperPitch = THREE.MathUtils.clamp(backTrailer * 0.74, -0.05, maxBack * 0.82);
  // Second tier lags further and S-curves slightly deeper
  const backLowerPitch = THREE.MathUtils.clamp(
    backTrailer * 0.96 + Math.abs(strideWave) * 0.085 + Math.abs(yawLag) * 0.22 * mob,
    -0.04,
    maxBack,
  );

  const backUpperYaw = THREE.MathUtils.clamp(-yawLag * 0.75 * mob + netForceX * 0.12 * mob, -0.52, 0.52);
  const backLowerYaw = THREE.MathUtils.clamp(
    -yawLag * 1.05 * mob + netForceX * 0.18 * mob + strideSideWave * 0.07,
    -0.72,
    0.72,
  );
  const backUpperRoll = THREE.MathUtils.clamp(netForceX * 0.14 * mob - rollLag * 0.5, -0.42, 0.42);
  const backLowerRoll = THREE.MathUtils.clamp(netForceX * 0.20 * mob - yawLag * 0.24 * mob, -0.58, 0.58);

  // Side temple locks flair slightly outward with speed, wind, & turns without slicing into head cheeks
  const sideLift = THREE.MathUtils.clamp(
    (Math.abs(netForceZ) * 0.09 + Math.abs(yawLag) * 0.16 + Math.abs(localWindX) * 0.08) * mob,
    0,
    0.42,
  );
  const sideLeftRoll = THREE.MathUtils.clamp(sideLift + Math.max(0, netForceX) * 0.18 * mob - yawLag * 0.15, -0.03, 0.52);
  const sideRightRoll = THREE.MathUtils.clamp(-sideLift + Math.min(0, netForceX) * 0.18 * mob - yawLag * 0.15, -0.52, 0.03);
  const sideLeftPitch = THREE.MathUtils.clamp(-netForceZ * 0.16 * mob + strideWave * 0.05, -0.35, 0.45);
  const sideRightPitch = THREE.MathUtils.clamp(-netForceZ * 0.16 * mob + strideWave * 0.05, -0.35, 0.45);

  // Front fringe hangs -Y at +Z: negative rotX lifts tips OUTWARD (+Z) away from forehead/eyes
  const fringeLift =
    Math.max(0, -netForceZ) * 0.06 +
    Math.max(0, netForceZ) * 0.22 +
    Math.max(0, netForceY) * 0.14 +
    Math.abs(strideWave) * 0.075;
  const fringePitch = THREE.MathUtils.clamp(-fringeLift * fMob, -0.44, 0.04);
  const fringeRoll = THREE.MathUtils.clamp((netForceX * 0.11 - yawLag * 0.22) * fMob, -0.32, 0.32);
  const fringeYaw = THREE.MathUtils.clamp(-yawLag * 0.34 * fMob, -0.3, 0.3);

  const topAccentPitch = THREE.MathUtils.clamp((-netForceZ * 0.12 + netForceY * 0.1 + strideWave * 0.05) * fMob, -0.25, 0.32);
  const topAccentRoll = THREE.MathUtils.clamp((netForceX * 0.1 - yawLag * 0.18) * fMob, -0.28, 0.28);

  const verticalBounceY = THREE.MathUtils.clamp(strideWave * 0.012 * mob + netForceY * 0.008 * mob, -0.02, 0.022);

  const nz = (v: number) => (Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v);
  return {
    time: t,
    headLinearVel: [nz(currStep.velWorld[0]), nz(currStep.velWorld[1]), nz(currStep.velWorld[2])],
    headLinearAccel: [nz(filtAccelWorldX), nz(filtAccelWorldY), nz(filtAccelWorldZ)],
    headYawVelRad: nz(filtYawVel),
    headPitchVelRad: nz(filtPitchVel),
    headRollVelRad: nz(filtRollVel),
    strideAmplitude: nz(strideAmp),
    strideWave: nz(strideWave),
    fringePitch: nz(fringePitch),
    fringeRoll: nz(fringeRoll),
    fringeYaw: nz(fringeYaw),
    sideLeftPitch: nz(sideLeftPitch),
    sideLeftRoll: nz(sideLeftRoll),
    sideRightPitch: nz(sideRightPitch),
    sideRightRoll: nz(sideRightRoll),
    backUpperPitch: nz(backUpperPitch),
    backUpperYaw: nz(backUpperYaw),
    backUpperRoll: nz(backUpperRoll),
    backLowerPitch: nz(backLowerPitch),
    backLowerYaw: nz(backLowerYaw),
    backLowerRoll: nz(backLowerRoll),
    topAccentPitch: nz(topAccentPitch),
    topAccentRoll: nz(topAccentRoll),
    verticalBounceY: nz(verticalBounceY),
    windMagnitude: nz(windMag),
  };
}

/**
 * Convenience sampler factory reading world position & world quaternion of `headJ` from any
 * callback `(t) => void` that poses a rig cleanly at timestamp `t`.
 */
export function buildHeadKinematicsSampler(
  poseRigAt: (time: number) => THREE.Object3D | null | undefined,
  locomotionSpeedAt?: (time: number) => { speedMps: number; stridePhaseRad?: number },
): (time: number) => HeadKinematicsSample {
  const wPos = new THREE.Vector3();
  const wQuat = new THREE.Quaternion();
  return (time: number): HeadKinematicsSample => {
    const headJ = poseRigAt(time);
    if (!headJ) {
      return { headPosition: [0, 1.35, 0], headQuaternion: [0, 0, 0, 1], locomotionSpeedMps: 0 };
    }
    headJ.updateWorldMatrix(true, false);
    headJ.getWorldPosition(wPos);
    headJ.getWorldQuaternion(wQuat);
    const loco = locomotionSpeedAt ? locomotionSpeedAt(time) : undefined;
    return {
      headPosition: [wPos.x, wPos.y, wPos.z],
      headQuaternion: [wQuat.x, wQuat.y, wQuat.z, wQuat.w],
      locomotionSpeedMps: loco?.speedMps,
      stridePhaseRad: loco?.stridePhaseRad,
    };
  };
}
