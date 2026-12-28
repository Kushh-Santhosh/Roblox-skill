import * as THREE from "three";
import {
  R15_BONE_KEYS,
  copyRigPose,
  createNeutralRigPose,
  type BoneMask,
  type RigPose,
} from "./poseTypes";

export type LayerBlendMode = "override" | "additive";

export type EvaluatedAnimationLayer = {
  id: string;
  layer: number;
  priority: number;
  blendMode: LayerBlendMode;
  weight: number;
  mask?: BoneMask;
  pose: RigPose;
};

// Reusable scratch objects (zero per-frame heap allocations)
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qId = new THREE.Quaternion(0, 0, 0, 1);
const _qAdd = new THREE.Quaternion();

function slerpShortestArc(
  ax: number,
  ay: number,
  az: number,
  aw: number,
  bx: number,
  by: number,
  bz: number,
  bw: number,
  t: number,
  outArr: [number, number, number, number],
) {
  // Flip sign if dot < 0 so Three.js always interpolates along the shortest 3D arc
  const dot = ax * bx + ay * by + az * bz + aw * bw;
  _qA.set(ax, ay, az, aw);
  if (dot < 0) _qB.set(-bx, -by, -bz, -bw);
  else _qB.set(bx, by, bz, bw);
  _qA.slerp(_qB, t);
  outArr[0] = _qA.x;
  outArr[1] = _qA.y;
  outArr[2] = _qA.z;
  outArr[3] = _qA.w;
}

/**
 * Shortest-arc quaternion slerp + linear pelvis delta interpolation between two `RigPose` snapshots.
 * Optional `mask` restricts blending strictly to masked bones (`0` leaves `a` untouched).
 */
export function blendRigPoses(
  a: RigPose,
  b: RigPose,
  alpha: number,
  mask?: BoneMask,
  out: RigPose = createNeutralRigPose(),
): RigPose {
  const u = THREE.MathUtils.clamp(alpha, 0, 1);
  if (u <= 0) return copyRigPose(out, a);

  const wPelvis = mask ? THREE.MathUtils.clamp((mask.pelvis ?? 0) * u, 0, 1) : u;
  out.pelvisOffset[0] = THREE.MathUtils.lerp(a.pelvisOffset[0], b.pelvisOffset[0], wPelvis);
  out.pelvisOffset[1] = THREE.MathUtils.lerp(a.pelvisOffset[1], b.pelvisOffset[1], wPelvis);
  out.pelvisOffset[2] = THREE.MathUtils.lerp(a.pelvisOffset[2], b.pelvisOffset[2], wPelvis);

  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const mW = mask ? (mask[k] ?? 0) : 1;
    const w = THREE.MathUtils.clamp(u * mW, 0, 1);
    const qa = a.quats[k];
    const qb = b.quats[k];
    const dst = out.quats[k];
    if (w <= 0) {
      dst[0] = qa[0];
      dst[1] = qa[1];
      dst[2] = qa[2];
      dst[3] = qa[3];
    } else if (w >= 1) {
      dst[0] = qb[0];
      dst[1] = qb[1];
      dst[2] = qb[2];
      dst[3] = qb[3];
    } else {
      slerpShortestArc(qa[0], qa[1], qa[2], qa[3], qb[0], qb[1], qb[2], qb[3], w, dst);
    }
  }
  return out;
}

/**
 * Composites a single layer (`"override"` or `"additive"`) onto `target` in-place (or into `out`).
 * In `"additive"` mode, `layerPose` represents delta rotations relative to identity rest pose.
 */
export function compositeLayerPose(
  target: RigPose,
  layerPose: RigPose,
  weight: number,
  blendMode: LayerBlendMode,
  mask?: BoneMask,
  out: RigPose = target,
): RigPose {
  const wGlobal = THREE.MathUtils.clamp(weight, 0, 1);
  if (wGlobal <= 0.0001) {
    if (out !== target) copyRigPose(out, target);
    return out;
  }

  if (out !== target) copyRigPose(out, target);

  if (blendMode === "override") {
    return blendRigPoses(out, layerPose, wGlobal, mask, out);
  }

  // Additive composition: scales pelvis offset & applies `baseQ * slerp(id, deltaQ, w)` per masked bone
  const wPelvis = (mask ? (mask.pelvis ?? 0) : 1) * wGlobal;
  if (wPelvis > 0.0001) {
    out.pelvisOffset[0] += layerPose.pelvisOffset[0] * wPelvis;
    out.pelvisOffset[1] += layerPose.pelvisOffset[1] * wPelvis;
    out.pelvisOffset[2] += layerPose.pelvisOffset[2] * wPelvis;
  }

  for (let i = 0; i < R15_BONE_KEYS.length; i++) {
    const k = R15_BONE_KEYS[i];
    const w = THREE.MathUtils.clamp((mask ? (mask[k] ?? 0) : 1) * wGlobal, 0, 1);
    if (w <= 0.0001) continue;

    const base = out.quats[k];
    const delta = layerPose.quats[k];
    _qA.set(base[0], base[1], base[2], base[3]);
    const dot = delta[3];
    if (dot < 0) _qB.set(-delta[0], -delta[1], -delta[2], -delta[3]);
    else _qB.set(delta[0], delta[1], delta[2], delta[3]);

    _qAdd.copy(_qId).slerp(_qB, w);
    _qA.multiply(_qAdd).normalize();

    base[0] = _qA.x;
    base[1] = _qA.y;
    base[2] = _qA.z;
    base[3] = _qA.w;
  }

  return out;
}

/**
 * Deterministically composites sorted animation layers onto `basePose` into `out`.
 * Ordering rule: `layer ASC`, then `priority ASC`, then `id ASC` so arbitrary frame order is identical.
 */
export function compositeAnimationLayers(
  basePose: RigPose,
  layers: ReadonlyArray<EvaluatedAnimationLayer>,
  out: RigPose = createNeutralRigPose(),
): RigPose {
  copyRigPose(out, basePose);
  if (layers.length === 0) return out;

  const sorted = [...layers].sort((a, b) => {
    if (a.layer !== b.layer) return a.layer - b.layer;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  for (let i = 0; i < sorted.length; i++) {
    const l = sorted[i];
    if (l.weight <= 0.0001) continue;
    compositeLayerPose(out, l.pose, l.weight, l.blendMode, l.mask, out);
  }
  return out;
}
