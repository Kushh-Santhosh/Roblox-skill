import * as THREE from "three";

export type BodyState =
  | "idle"
  | "frozen"
  | "walk"
  | "run"
  | "talk"
  | "sit"
  | "sit_hold_board"
  | "cry_stand"
  | "cry_sit"
  | "kneel_hold"
  | "reach"
  | "laugh";

export type R15Rig = {
  root: THREE.Object3D;
  pelvis: THREE.Object3D;
  torsoJ: THREE.Object3D;
  headJ: THREE.Object3D;
  shL?: THREE.Object3D;
  shR?: THREE.Object3D;
  elL?: THREE.Object3D;
  elR?: THREE.Object3D;
  handL?: THREE.Object3D;
  handR?: THREE.Object3D;
  hipL?: THREE.Object3D;
  hipR?: THREE.Object3D;
  kneeL?: THREE.Object3D;
  kneeR?: THREE.Object3D;
  restPelvisY: number;
  restShLX: number;
  restShRX: number;
};

const D2R = Math.PI / 180;

export function bindR15Rig(root: THREE.Object3D): R15Rig {
  const find = (suffix: string) => {
    let found: THREE.Object3D | undefined;
    root.traverse((o) => {
      if (!found && o.name.endsWith(suffix)) found = o;
    });
    return found;
  };
  const pelvis = find("_Pelvis") ?? root;
  const shL = find("_Shoulder_L");
  const shR = find("_Shoulder_R");
  // Gently tuck R15 shoulders inward (`±0.68 -> ±0.60`) so sleeves connect seamlessly to torso with zero air gap!
  if (shL) shL.position.x *= 0.88;
  if (shR) shR.position.x *= 0.88;
  return {
    root,
    pelvis,
    torsoJ: find("_TorsoJ") ?? pelvis,
    headJ: find("_HeadJ") ?? pelvis,
    shL,
    shR,
    elL: find("_Elbow_L"),
    elR: find("_Elbow_R"),
    handL: find("_Hand_L"),
    handR: find("_Hand_R"),
    hipL: find("_Hip_L"),
    hipR: find("_Hip_R"),
    kneeL: find("_Knee_L"),
    kneeR: find("_Knee_R"),
    restPelvisY: pelvis.position.y,
    restShLX: shL ? shL.position.x : 0.60,
    restShRX: shR ? shR.position.x : -0.60,
  };
}

function resetJoints(rig: R15Rig) {
  rig.pelvis.position.set(0, rig.restPelvisY, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  for (const j of [rig.torsoJ, rig.headJ, rig.shL, rig.shR, rig.elL, rig.elR, rig.handL, rig.handR, rig.hipL, rig.hipR, rig.kneeL, rig.kneeR]) {
    if (j) j.rotation.set(0, 0, 0);
  }
}

/** Smooth continuous full-body short-film animation (`no frozen mannequins unless explicitly "frozen"`). */
export function applyBodyPose(
  rig: R15Rig,
  state: BodyState,
  t: number,
  phaseOffset = 0,
  isSpeaking = false,
  frozenVariant = 0,
) {
  resetJoints(rig);
  const tm = t + phaseOffset;
  const breath = Math.sin(tm * 2.2) * 0.014;
  const headBreath = Math.sin(tm * 1.4) * 0.03;

  if (state === "frozen") {
    // Freeze expressive mid-action silhouette for stopped-time NPCs
    if (frozenVariant === 1) {
      if (rig.shR) rig.shR.rotation.set(-55 * D2R, 0, -10 * D2R);
      if (rig.elR) rig.elR.rotation.x = -75 * D2R;
      if (rig.shL) rig.shL.rotation.set(-15 * D2R, 0, 12 * D2R);
      rig.headJ.rotation.set(-4 * D2R, 14 * D2R, 0);
    } else if (frozenVariant === 2) {
      // Mid-step freeze!
      if (rig.hipL) rig.hipL.rotation.x = -24 * D2R;
      if (rig.kneeL) rig.kneeL.rotation.x = 28 * D2R;
      if (rig.hipR) rig.hipR.rotation.x = 18 * D2R;
      if (rig.shR) rig.shR.rotation.x = -24 * D2R;
      if (rig.shL) rig.shL.rotation.x = 18 * D2R;
      rig.torsoJ.rotation.x = 6 * D2R;
    } else if (frozenVariant === 3) {
      // Frozen holding umbrella upright
      if (rig.shR) rig.shR.rotation.set(-62 * D2R, 0, 0);
      if (rig.elR) rig.elR.rotation.x = -48 * D2R;
      rig.headJ.rotation.x = 8 * D2R;
    }
    return;
  }

  if (state === "idle" || state === "talk") {
    rig.pelvis.position.y = rig.restPelvisY + breath * 0.4;
    rig.torsoJ.rotation.set(breath * 0.8, Math.sin(tm * 0.9) * 0.03, 0);
    rig.headJ.rotation.set(headBreath + (isSpeaking ? Math.sin(tm * 6.0) * 0.055 : 0), Math.sin(tm * 0.8) * 0.08, 0);
    const gest = isSpeaking ? Math.sin(tm * 5.2) : 0;
    if (rig.shL) rig.shL.rotation.set((-10 - (isSpeaking ? 12 + gest * 10 : 0)) * D2R, 0, 6 * D2R);
    if (rig.elL) rig.elL.rotation.x = (-18 - (isSpeaking ? 26 + gest * 12 : 0)) * D2R;
    if (rig.shR) rig.shR.rotation.set((-10 - (isSpeaking ? 14 - gest * 10 : 0)) * D2R, 0, -6 * D2R);
    if (rig.elR) rig.elR.rotation.x = (-18 - (isSpeaking ? 28 - gest * 12 : 0)) * D2R;
    return;
  }

  if (state === "reach") {
    rig.torsoJ.rotation.x = 12 * D2R;
    rig.headJ.rotation.set(-6 * D2R, -12 * D2R, 0);
    if (rig.shR) rig.shR.rotation.set((-78 + Math.sin(tm * 2.2) * 5) * D2R, 0, -8 * D2R);
    if (rig.elR) rig.elR.rotation.x = -16 * D2R;
    if (rig.shL) rig.shL.rotation.set(-14 * D2R, 0, 10 * D2R);
    if (rig.elL) rig.elL.rotation.x = -24 * D2R;
    return;
  }

  if (state === "walk" || state === "run") {
    const isRun = state === "run";
    const freq = isRun ? 9.5 : 6.2;
    const stride = isRun ? 48 : 30;
    const s = Math.sin(tm * freq);
    const c = Math.cos(tm * freq);
    const bob = Math.abs(Math.sin(tm * freq)) * (isRun ? 0.08 : 0.038);

    rig.pelvis.position.y = rig.restPelvisY + bob - (isRun ? 0.04 : 0.0);
    rig.pelvis.rotation.y = s * (isRun ? 8 : 5) * D2R;
    rig.torsoJ.rotation.set((isRun ? 16 : 6) * D2R, -s * (isRun ? 10 : 6) * D2R, 0);
    rig.headJ.rotation.set((isRun ? -10 : -3) * D2R, s * 4 * D2R, 0);

    // Legs (`HIP_L/R opposite phase -> zero foot clipping, natural knee fold on lift!`)
    if (rig.hipL) rig.hipL.rotation.x = -s * stride * D2R;
    if (rig.kneeL) rig.kneeL.rotation.x = Math.max(0, c * (isRun ? 72 : 44)) * D2R;
    if (rig.hipR) rig.hipR.rotation.x = s * stride * D2R;
    if (rig.kneeR) rig.kneeR.rotation.x = Math.max(0, -c * (isRun ? 72 : 44)) * D2R;

    // Natural counter-swinging arms (`elbow bends forward smoothly on forward swing, relaxes on backswing!`)
    const armAmp = isRun ? 42 : 24;
    if (rig.shL) rig.shL.rotation.set(s * armAmp * D2R, 0, 5 * D2R);
    if (rig.elL) rig.elL.rotation.x = (isRun ? (-38 + s * 22) : -18) * D2R;
    if (rig.shR) rig.shR.rotation.set(-s * armAmp * D2R, 0, -5 * D2R);
    if (rig.elR) rig.elR.rotation.x = (isRun ? (-38 - s * 22) : -18) * D2R;
    return;
  }

  if (state === "sit" || state === "sit_hold_board" || state === "cry_sit") {
    // Grounded natural sitting on bench or chair (`legs bend clean 90 deg DOWN over seat edge!`)
    rig.pelvis.position.set(0, rig.restPelvisY - 0.36, 0.04);
    const slump = state === "cry_sit" ? 18 : 5;
    rig.torsoJ.rotation.set((slump + Math.sin(tm * 2.0) * 1.4) * D2R, 0, 0);
    rig.headJ.rotation.set((state === "cry_sit" ? 14 : 2 + Math.sin(tm * 1.6) * 2) * D2R + (isSpeaking ? Math.sin(tm * 5.0) * 0.04 : 0), 0, 0);
    if (rig.hipL) rig.hipL.rotation.set(-84 * D2R, 0, -4 * D2R);
    if (rig.kneeL) rig.kneeL.rotation.x = 86 * D2R;
    if (rig.hipR) rig.hipR.rotation.set(-84 * D2R, 0, 4 * D2R);
    if (rig.kneeR) rig.kneeR.rotation.x = 86 * D2R;

    if (state === "sit_hold_board") {
      // Arms bent cleanly outward holding wooden board handles (`never overlapping front lettering!`)
      const bobB = Math.sin(tm * 2.4) * 3;
      if (rig.shL) rig.shL.rotation.set((-54 + bobB) * D2R, 0, 8 * D2R);
      if (rig.elL) rig.elL.rotation.x = -38 * D2R;
      if (rig.shR) rig.shR.rotation.set((-54 + bobB) * D2R, 0, -8 * D2R);
      if (rig.elR) rig.elR.rotation.x = -38 * D2R;
    } else if (state === "cry_sit") {
      // Arms rest naturally downward on thighs/lap (`keeps cream sleeves tucked to torso, never splayed out!`)
      const sob = Math.sin(tm * 4.5) * 2.5;
      rig.torsoJ.rotation.x = (14 + sob) * D2R;
      if (rig.shL) rig.shL.rotation.set(-20 * D2R, 0, -4 * D2R);
      if (rig.elL) rig.elL.rotation.x = -26 * D2R;
      if (rig.shR) rig.shR.rotation.set(-20 * D2R, 0, 4 * D2R);
      if (rig.elR) rig.elR.rotation.x = -26 * D2R;
    } else {
      const gest = isSpeaking ? Math.sin(tm * 4.8) * 12 : 0;
      if (rig.shL) rig.shL.rotation.set((-20 - gest) * D2R, 0, 2 * D2R);
      if (rig.elL) rig.elL.rotation.x = -30 * D2R;
      if (rig.shR) rig.shR.rotation.set((-20 + gest) * D2R, 0, -2 * D2R);
      if (rig.elR) rig.elR.rotation.x = -30 * D2R;
    }
    return;
  }

  if (state === "cry_stand") {
    const sob = Math.sin(tm * 4.2) * 2.5;
    rig.pelvis.position.y = rig.restPelvisY - 0.03;
    rig.torsoJ.rotation.set((10 + sob) * D2R, 0, 0);
    rig.headJ.rotation.set((12 + (isSpeaking ? Math.sin(tm * 5.4) * 4 : 0)) * D2R, Math.sin(tm * 1.4) * 0.08, 0);
    const gest = isSpeaking ? Math.sin(tm * 5.0) * 18 : 0;
    if (rig.shL) rig.shL.rotation.set((-28 - gest) * D2R, 0, 4 * D2R);
    if (rig.elL) rig.elL.rotation.x = -46 * D2R;
    if (rig.shR) rig.shR.rotation.set((-28 + gest) * D2R, 0, -4 * D2R);
    if (rig.elR) rig.elR.rotation.x = -46 * D2R;
    return;
  }

  if (state === "kneel_hold") {
    rig.pelvis.position.set(0, rig.restPelvisY - 0.42, 0);
    rig.torsoJ.rotation.set((10 + Math.sin(tm * 3.5) * 2) * D2R, 0, 0);
    rig.headJ.rotation.set(4 * D2R, 0, 0);
    if (rig.hipR) rig.hipR.rotation.x = -46 * D2R;
    if (rig.kneeR) rig.kneeR.rotation.x = 92 * D2R;
    if (rig.hipL) rig.hipL.rotation.x = 18 * D2R;
    if (rig.kneeL) rig.kneeL.rotation.x = 92 * D2R;
    if (rig.shL) rig.shL.rotation.set(-38 * D2R, 0, -10 * D2R);
    if (rig.elL) rig.elL.rotation.x = -34 * D2R;
    if (rig.shR) rig.shR.rotation.set(-38 * D2R, 0, 10 * D2R);
    if (rig.elR) rig.elR.rotation.x = -34 * D2R;
    return;
  }

  if (state === "laugh") {
    const bnc = Math.abs(Math.sin(tm * 7.2)) * 0.05;
    rig.pelvis.position.y = rig.restPelvisY + bnc;
    rig.torsoJ.rotation.x = (-8 + Math.sin(tm * 7.2) * 5) * D2R;
    rig.headJ.rotation.x = (-10 + Math.sin(tm * 7.2) * 6) * D2R;
    if (rig.shL) rig.shL.rotation.set(-36 * D2R, 0, 18 * D2R);
    if (rig.elL) rig.elL.rotation.x = -72 * D2R;
    if (rig.shR) rig.shR.rotation.set(-36 * D2R, 0, -18 * D2R);
    if (rig.elR) rig.elR.rotation.x = -72 * D2R;
  }
}

/** Places a moving actor along `(x0, z0) -> (x1, z1)` and locks yaw strictly to forward travel! */
export function moveActorForward(
  rig: R15Rig,
  t: number,
  t0: number,
  t1: number,
  p0: [number, number, number],
  p1: [number, number, number],
) {
  const u = THREE.MathUtils.clamp((t - t0) / Math.max(0.001, t1 - t0), 0, 1);
  rig.root.position.set(
    THREE.MathUtils.lerp(p0[0], p1[0], u),
    THREE.MathUtils.lerp(p0[1], p1[1], u),
    THREE.MathUtils.lerp(p0[2], p1[2], u),
  );
  const dx = p1[0] - p0[0];
  const dz = p1[2] - p0[2];
  if (dx * dx + dz * dz > 0.0001) {
    rig.root.rotation.y = Math.atan2(dx, dz);
  }
}
