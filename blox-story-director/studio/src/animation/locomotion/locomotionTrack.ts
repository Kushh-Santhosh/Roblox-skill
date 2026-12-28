import * as THREE from "three";
import type { StaticEnvColliderSpec } from "../../envColliders";
import type { BakedActorSample } from "../../physicsRig";
import type { CharacterPhysicsState } from "../../characterPhysics";

export type LocomotionGaitMode =
  | "idle"
  | "walk_forward"
  | "walk_backward"
  | "side_step_left"
  | "side_step_right"
  | "run"
  | "turn_in_place"
  | "stair_climb"
  | "stair_descend"
  | "jump"
  | "fall"
  | "land";

export type LocomotionMotionSample = {
  t: number;
  pos: [number, number, number];
  yaw: number;
  grounded: boolean;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  /** Signed smoothed horizontal acceleration (m/s^2): positive = starting/accelerating, negative = braking/stopping. */
  accel: number;
  /** Signed angular turn rate around +Y in rad/s (positive = turning left / CCW). */
  yawRate: number;
  /** Signed speed projected onto actor facing forward (+Z rotated by yaw). */
  forwardSpeed: number;
  /** Signed speed projected onto actor local right (+X rotated by yaw; positive = strafing left in RH basis? wait: rightX = cos(yaw), rightZ = -sin(yaw)). */
  strafeRightSpeed: number;
  /** Smoothed vertical terrain elevation change rate while grounded (m/s). */
  verticalGroundVel: number;
  isOnStairs: boolean;

  /** Pre-integrated distance-locked stride phase (radians) -> eliminates foot sliding on speed changes. */
  gaitPhase: number;
  /** Pre-integrated turn-in-place step phase (radians). */
  turnPhase: number;
  /** Approximate effective stride length per full 2*PI cycle (meters). */
  strideLength: number;

  gaitMode: LocomotionGaitMode;
  state: CharacterPhysicsState;
  stateElapsed: number;
  fallDuration: number;
  fallDistance: number;
  lastImpactSeverity: number;

  /** Normalized & temporally smoothed blend weights (always >= 0). */
  weights: {
    idle: number;
    walk: number;
    run: number;
    backward: number;
    sidestep: number;
    stairs: number;
    jump: number;
    fall: number;
    land: number;
    turn: number;
  };
  /** Smooth 0..1 gait amplitude factor (`ramps cleanly on start/stop so stance settle never snaps`). */
  strideAmplitude: number;
  /** Direction factor for side step (`-1` = stepping left, `+1` = stepping right, `0` = none). */
  strafeDir: number;
  /** Direction factor for stairs (`+1` = climbing up, `-1` = descending, `0` = flat). */
  stairDir: number;

  /** Queries exact terrain / stair surface Y beneath world XZ within reach of `refY`. */
  sampleGroundY: (wx: number, wz: number, refY?: number) => number;
};

type CachedSupportCuboid = {
  kind: "cuboid";
  role: "floor" | "stairs";
  invMatrix: THREE.Matrix4;
  worldMatrix: THREE.Matrix4;
  halfExtents: [number, number, number];
  minYWorld: number;
  maxYWorld: number;
};

type CachedTri = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  cx: number;
  cy: number;
  cz: number;
};

type CachedSupportTrimesh = {
  kind: "trimesh";
  role: "floor" | "stairs";
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  tris: CachedTri[];
};

export type EnvGroundSampler = {
  sampleGroundY: (wx: number, wz: number, refY?: number) => number;
  isOnStairSurface: (wx: number, wz: number, refY: number) => boolean;
};

const _m4 = new THREE.Matrix4();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s1 = new THREE.Vector3(1, 1, 1);

/**
 * Builds a deterministic, allocation-free ground & stair surface height query
 * directly from Phase 1 `StaticEnvColliderSpec[]` (`floor` and `stairs` roles).
 */
export function createEnvGroundSampler(
  envColliders: ReadonlyArray<StaticEnvColliderSpec> = [],
  defaultFloorY = 0,
): EnvGroundSampler {
  const supports: Array<CachedSupportCuboid | CachedSupportTrimesh> = [];

  for (const spec of envColliders) {
    if (spec.role !== "floor" && spec.role !== "stairs") continue;
    if (spec.shape === "cuboid" && spec.halfExtents) {
      const worldMatrix = new THREE.Matrix4().compose(
        new THREE.Vector3(spec.position[0], spec.position[1], spec.position[2]),
        new THREE.Quaternion(spec.rotation[0], spec.rotation[1], spec.rotation[2], spec.rotation[3]),
        _s1,
      );
      const invMatrix = worldMatrix.clone().invert();
      const [hx, hy, hz] = spec.halfExtents;
      let maxY = -Infinity;
      let minY = Infinity;
      for (const sx of [-hx, hx]) {
        for (const sy of [-hy, hy]) {
          for (const sz of [-hz, hz]) {
            _v3.set(sx, sy, sz).applyMatrix4(worldMatrix);
            maxY = Math.max(maxY, _v3.y);
            minY = Math.min(minY, _v3.y);
          }
        }
      }
      supports.push({
        kind: "cuboid",
        role: spec.role,
        worldMatrix,
        invMatrix,
        halfExtents: [hx, hy, hz],
        minYWorld: minY,
        maxYWorld: maxY,
      });
    } else if (spec.shape === "trimesh" && spec.vertices && spec.indices) {
      const verts = spec.vertices;
      const idx = spec.indices;
      const tris: CachedTri[] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;

      for (let i = 0; i + 2 < idx.length; i += 3) {
        const ia = idx[i] * 3;
        const ib = idx[i + 1] * 3;
        const ic = idx[i + 2] * 3;
        const ax = verts[ia];
        const ay = verts[ia + 1];
        const az = verts[ia + 2];
        const bx = verts[ib];
        const by = verts[ib + 1];
        const bz = verts[ib + 2];
        const cx = verts[ic];
        const cy = verts[ic + 1];
        const cz = verts[ic + 2];

        // Only keep upward-facing support faces (ignore vertical step risers/sidewalls)
        const e1x = bx - ax;
        const e1y = by - ay;
        const e1z = bz - az;
        const e2x = cx - ax;
        const e2y = cy - ay;
        const e2z = cz - az;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-6 || ny / nLen < 0.25) continue;

        const tMinX = Math.min(ax, bx, cx);
        const tMaxX = Math.max(ax, bx, cx);
        const tMinZ = Math.min(az, bz, cz);
        const tMaxZ = Math.max(az, bz, cz);
        minX = Math.min(minX, tMinX);
        maxX = Math.max(maxX, tMaxX);
        minZ = Math.min(minZ, tMinZ);
        maxZ = Math.max(maxZ, tMaxZ);
        tris.push({
          minX: tMinX,
          maxX: tMaxX,
          minZ: tMinZ,
          maxZ: tMaxZ,
          ax,
          ay,
          az,
          bx,
          by,
          bz,
          cx,
          cy,
          cz,
        });
      }
      if (tris.length > 0) {
        supports.push({
          kind: "trimesh",
          role: spec.role,
          minX,
          maxX,
          minZ,
          maxZ,
          tris,
        });
      }
    }
  }

  const queryAt = (wx: number, wz: number, refY: number): { y: number; isStair: boolean } => {
    const maxStepReachY = refY + 0.62;
    let bestY = defaultFloorY;
    let bestIsStair = false;
    let found = false;

    for (let si = 0; si < supports.length; si++) {
      const sup = supports[si];
      if (sup.kind === "cuboid") {
        if (sup.minYWorld > maxStepReachY) continue;
        // Raycast in cuboid local space from y = maxStepReachY downward
        const [hx, hy, hz] = sup.halfExtents;
        const orig = _v3.set(wx, maxStepReachY, wz).applyMatrix4(sup.invMatrix);
        // Ray direction in world is (0, -1, 0) -> local dir is column 1 negated of invMatrix
        const e = sup.invMatrix.elements;
        const dx = -e[4];
        const dy = -e[5];
        const dz = -e[6];

        let tMin = 0;
        let tMax = 4.0;
        const checkSlab = (oVal: number, dVal: number, h: number): boolean => {
          if (Math.abs(dVal) < 1e-7) return oVal >= -h && oVal <= h;
          let t1 = (-h - oVal) / dVal;
          let t2 = (h - oVal) / dVal;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tMin = Math.max(tMin, t1);
          tMax = Math.min(tMax, t2);
          return tMin <= tMax;
        };

        if (!checkSlab(orig.x, dx, hx + 0.01)) continue;
        if (!checkSlab(orig.y, dy, hy + 0.005)) continue;
        if (!checkSlab(orig.z, dz, hz + 0.01)) continue;

        const hitY = maxStepReachY - tMin;
        if (hitY <= maxStepReachY && (!found || hitY > bestY)) {
          bestY = hitY;
          bestIsStair = sup.role === "stairs";
          found = true;
        }
      } else {
        if (wx < sup.minX - 0.02 || wx > sup.maxX + 0.02 || wz < sup.minZ - 0.02 || wz > sup.maxZ + 0.02) {
          continue;
        }
        const tris = sup.tris;
        for (let ti = 0; ti < tris.length; ti++) {
          const tri = tris[ti];
          if (wx < tri.minX - 0.01 || wx > tri.maxX + 0.01 || wz < tri.minZ - 0.01 || wz > tri.maxZ + 0.01) {
            continue;
          }
          // 2D barycentric check in XZ plane
          const v0x = tri.cx - tri.ax;
          const v0z = tri.cz - tri.az;
          const v1x = tri.bx - tri.ax;
          const v1z = tri.bz - tri.az;
          const v2x = wx - tri.ax;
          const v2z = wz - tri.az;

          const dot00 = v0x * v0x + v0z * v0z;
          const dot01 = v0x * v1x + v0z * v1z;
          const dot02 = v0x * v2x + v0z * v2z;
          const dot11 = v1x * v1x + v1z * v1z;
          const dot12 = v1x * v2x + v1z * v2z;
          const denom = dot00 * dot11 - dot01 * dot01;
          if (Math.abs(denom) < 1e-8) continue;

          const invD = 1 / denom;
          const u = (dot11 * dot02 - dot01 * dot12) * invD;
          const v = (dot00 * dot12 - dot01 * dot02) * invD;
          if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) {
            const hitY = tri.ay + u * (tri.cy - tri.ay) + v * (tri.by - tri.ay);
            if (hitY <= maxStepReachY && (!found || hitY > bestY)) {
              bestY = hitY;
              bestIsStair = sup.role === "stairs";
              found = true;
            }
          }
        }
      }
    }

    return { y: bestY, isStair: bestIsStair };
  };

  return {
    sampleGroundY(wx: number, wz: number, refY = defaultFloorY): number {
      return queryAt(wx, wz, refY).y;
    },
    isOnStairSurface(wx: number, wz: number, refY: number): boolean {
      const res = queryAt(wx, wz, refY);
      return res.isStair && Math.abs(res.y - refY) < 0.14;
    },
  };
}

export type LocomotionTrackOptions = {
  /** Static environment colliders used for per-foot stair & ground surface queries. */
  envColliders?: ReadonlyArray<StaticEnvColliderSpec>;
  defaultFloorY?: number;
  /** Effective full-stride travel distance in meters per 2*PI cycle at walk pace (default `1.28`). */
  walkStrideLength?: number;
  /** Effective full-stride travel distance in meters per 2*PI cycle at run pace (default `2.25`). */
  runStrideLength?: number;
  /** Horizontal speed threshold (m/s) where walk starts (default `0.22`). */
  walkThreshold?: number;
  /** Horizontal speed threshold (m/s) where run blends in (default `2.95`). */
  runThreshold?: number;
  /** Angular yaw rate threshold (rad/s) for turn-in-place stepping when stationary (default `0.65`). */
  turnThreshold?: number;
  /** Phase offset added to integrated stride clock (useful for multiple walkers starting out of sync). */
  initialPhaseOffset?: number;
};

export type BakedLocomotionTrack = {
  fps: number;
  duration: number;
  sampleGroundY: (wx: number, wz: number, refY?: number) => number;
  sample: (t: number) => LocomotionMotionSample;
  getSamples: () => ReadonlyArray<LocomotionMotionSample>;
};

function shortestAngleDiff(prev: number, next: number): number {
  return Math.atan2(Math.sin(next - prev), Math.cos(next - prev));
}

function smoothstep01(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Analyzes an immutable Phase 1–3 `BakedActorSample[]` track once and builds a deterministic,
 * distance-locked `BakedLocomotionTrack`. Sampling at arbitrary forward/backward/shuffled timestamps
 * yields identical locomotion telemetry, weights, and phase without frame-order drift.
 */
export function analyzeLocomotionTrack(
  actorTrack: ReadonlyArray<BakedActorSample>,
  fps = 30,
  opts: LocomotionTrackOptions = {},
): BakedLocomotionTrack {
  const ground = createEnvGroundSampler(opts.envColliders ?? [], opts.defaultFloorY ?? 0);
  const n = actorTrack.length;
  const walkStride = Math.max(0.4, opts.walkStrideLength ?? 1.28);
  const runStride = Math.max(walkStride, opts.runStrideLength ?? 2.25);
  const walkThresh = opts.walkThreshold ?? 0.22;
  const runThresh = opts.runThreshold ?? 2.95;
  const turnThresh = opts.turnThreshold ?? 0.65;
  const dt = 1 / Math.max(1, fps);

  if (n === 0) {
    const empty: LocomotionMotionSample = {
      t: 0,
      pos: [0, 0, 0],
      yaw: 0,
      grounded: true,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      accel: 0,
      yawRate: 0,
      forwardSpeed: 0,
      strafeRightSpeed: 0,
      verticalGroundVel: 0,
      isOnStairs: false,
      gaitPhase: opts.initialPhaseOffset ?? 0,
      turnPhase: 0,
      strideLength: walkStride,
      gaitMode: "idle",
      state: "idle",
      stateElapsed: 0,
      fallDuration: 0,
      fallDistance: 0,
      lastImpactSeverity: 0,
      weights: {
        idle: 1,
        walk: 0,
        run: 0,
        backward: 0,
        sidestep: 0,
        stairs: 0,
        jump: 0,
        fall: 0,
        land: 0,
        turn: 0,
      },
      strideAmplitude: 0,
      strafeDir: 0,
      stairDir: 0,
      sampleGroundY: ground.sampleGroundY,
    };
    return {
      fps,
      duration: 0,
      sampleGroundY: ground.sampleGroundY,
      sample: () => empty,
      getSamples: () => [empty],
    };
  }

  // Pass 1: central finite-difference kinematics across track
  const rawVx = new Float64Array(n);
  const rawVz = new Float64Array(n);
  const rawGroundDy = new Float64Array(n);
  const rawYawRate = new Float64Array(n);
  const rawSpeed = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(n - 1, i + 1);
    const spanT = Math.max(1e-4, (i1 - i0) * dt);
    const a = actorTrack[i0];
    const b = actorTrack[i1];
    rawVx[i] = (b.pos[0] - a.pos[0]) / spanT;
    rawVz[i] = (b.pos[2] - a.pos[2]) / spanT;
    rawSpeed[i] = Math.hypot(rawVx[i], rawVz[i]);
    rawGroundDy[i] = a.grounded && b.grounded ? (b.pos[1] - a.pos[1]) / spanT : 0;
    rawYawRate[i] = shortestAngleDiff(a.yaw, b.yaw) / spanT;
  }

  // Pass 2: symmetric temporal smoothing (radius=3 frames ≈ 0.1s) for jerk-free acceleration & turn lean
  const smoothAccel = new Float64Array(n);
  const smoothYawRate = new Float64Array(n);
  const smoothGroundDy = new Float64Array(n);
  const smoothFwd = new Float64Array(n);
  const smoothRight = new Float64Array(n);
  const smoothSpd = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const s0 = Math.max(0, i - 2);
    const s1 = Math.min(n - 1, i + 2);
    let sumYaw = 0;
    let sumDy = 0;
    let sumVx = 0;
    let sumVz = 0;
    let sumSpd = 0;
    const cnt = s1 - s0 + 1;
    for (let k = s0; k <= s1; k++) {
      sumYaw += rawYawRate[k];
      sumDy += rawGroundDy[k];
      sumVx += rawVx[k];
      sumVz += rawVz[k];
      sumSpd += rawSpeed[k];
    }
    const avgVx = sumVx / cnt;
    const avgVz = sumVz / cnt;
    smoothYawRate[i] = sumYaw / cnt;
    smoothGroundDy[i] = sumDy / cnt;
    smoothSpd[i] = sumSpd / cnt;

    const yaw = actorTrack[i].yaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    smoothFwd[i] = avgVx * fx + avgVz * fz;
    smoothRight[i] = avgVx * rx + avgVz * rz;
  }

  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 2);
    const i1 = Math.min(n - 1, i + 2);
    const spanT = Math.max(1e-4, (i1 - i0) * dt);
    smoothAccel[i] = (smoothSpd[i1] - smoothSpd[i0]) / spanT;
  }

  // Pass 3: cumulative distance-locked stride phase & raw per-frame mode weights
  const samples: LocomotionMotionSample[] = [];
  let gaitPhase = opts.initialPhaseOffset ?? 0;
  let turnPhase = 0;

  for (let i = 0; i < n; i++) {
    const st = actorTrack[i];
    const t = i * dt;
    const spd = smoothSpd[i];
    const fwd = smoothFwd[i];
    const right = smoothRight[i];
    const yawRate = smoothYawRate[i];
    const dy = smoothGroundDy[i];

    const runAlpha = st.grounded
      ? smoothstep01((spd - (runThresh - 0.55)) / 0.85)
      : 0;
    const curStride = THREE.MathUtils.lerp(walkStride, runStride, runAlpha);

    // Distance traveled -> radians of stride (signed negative if walking backward)
    const dirSign = fwd < -0.18 && Math.abs(fwd) >= Math.abs(right) * 0.75 ? -1 : 1;
    const activePhaseSpeed = st.grounded ? spd : spd * 0.15;
    if (i > 0 && st.mode === "procedural") {
      gaitPhase += dirSign * (activePhaseSpeed / curStride) * Math.PI * 2 * dt;
      // Turn phase increments whenever rotating in place (or pivoting sharply)
      const turnPivotSpeed = spd < walkThresh ? Math.abs(yawRate) : 0;
      if (turnPivotSpeed > turnThresh * 0.5) {
        turnPhase += (turnPivotSpeed / 1.4) * Math.PI * dt;
      }
    }

    const onStairsSurface =
      st.grounded &&
      spd < runThresh * 0.95 &&
      (ground.isOnStairSurface(st.pos[0], st.pos[2], st.pos[1]) || Math.abs(dy) > 0.18);
    const stairUpAlpha = onStairsSurface && spd > 0.12 ? smoothstep01((dy - 0.05) / 0.26) : 0;
    const stairDownAlpha = onStairsSurface && spd > 0.12 ? smoothstep01((-dy - 0.08) / 0.26) : 0;
    const stairW = Math.max(stairUpAlpha, stairDownAlpha, onStairsSurface && spd > 0.12 ? 0.55 : 0);

    const airborne = !st.grounded && (st.state === "jumping" || st.state === "falling");
    const isLand = st.grounded && st.state === "landing";
    const moveBlend = st.grounded ? smoothstep01((spd - walkThresh * 0.65) / (walkThresh * 1.1)) : 0;

    // Directional locomotion style breakdown when moving on ground
    const absFwd = Math.abs(fwd);
    const absRight = Math.abs(right);
    const isBackward = fwd < -0.14 && absFwd >= absRight * 0.72;
    const isSidestep = absRight > absFwd * 1.08 && absRight > 0.18;

    const backwardW = moveBlend * (isBackward ? smoothstep01((-fwd - 0.14) / 0.4) : 0);
    const sidestepW =
      moveBlend *
      (1 - stairW * 0.5) *
      (isSidestep ? smoothstep01((absRight - absFwd * 0.75) / 0.45) : 0);
    const forwardMoveW = Math.max(0, moveBlend - Math.max(backwardW, sidestepW));
    const runW = forwardMoveW * runAlpha * (1 - stairW * 0.7);
    const walkW = Math.max(0, forwardMoveW * (1 - stairW * 0.85) - runW);
    const stairsW = moveBlend * stairW;

    const jumpW = st.state === "jumping" ? 1 : 0;
    const fallW = st.state === "falling" ? 1 : 0;
    const landW = isLand ? 1 : 0;
    const airW = Math.max(jumpW, fallW);
    const groundRestW = Math.max(0, 1 - airW - landW * 0.85);
    const turnInPlaceW =
      st.grounded && spd < walkThresh ? smoothstep01((Math.abs(yawRate) - turnThresh * 0.55) / 0.7) : 0;
    const idleW = groundRestW * Math.max(0, 1 - moveBlend);

    // Choose readable dominant LocomotionGaitMode label
    let gaitMode: LocomotionGaitMode = "idle";
    if (st.state === "jumping") gaitMode = "jump";
    else if (st.state === "falling") gaitMode = "fall";
    else if (isLand) gaitMode = "land";
    else if (stairsW >= 0.42) gaitMode = dy >= -0.05 ? "stair_climb" : "stair_descend";
    else if (runW >= 0.45) gaitMode = "run";
    else if (sidestepW >= 0.42) gaitMode = right >= 0 ? "side_step_right" : "side_step_left";
    else if (backwardW >= 0.42) gaitMode = "walk_backward";
    else if (moveBlend >= 0.4) gaitMode = "walk_forward";
    else if (turnInPlaceW >= 0.4) gaitMode = "turn_in_place";

    samples.push({
      t,
      pos: [st.pos[0], st.pos[1], st.pos[2]],
      yaw: st.yaw,
      grounded: st.grounded,
      vx: rawVx[i],
      vy: st.vy,
      vz: rawVz[i],
      speed: spd,
      accel: THREE.MathUtils.clamp(smoothAccel[i], -12, 12),
      yawRate,
      forwardSpeed: fwd,
      strafeRightSpeed: right,
      verticalGroundVel: dy,
      isOnStairs: onStairsSurface,
      gaitPhase,
      turnPhase,
      strideLength: curStride,
      gaitMode,
      state: st.state,
      stateElapsed: st.stateElapsed,
      fallDuration: st.fallDuration,
      fallDistance: st.fallDistance,
      lastImpactSeverity: st.lastImpactSeverity,
      weights: {
        idle: idleW,
        walk: walkW,
        run: runW,
        backward: backwardW,
        sidestep: sidestepW,
        stairs: stairsW,
        jump: jumpW,
        fall: fallW,
        land: landW,
        turn: smoothstep01((Math.abs(yawRate) - 0.35) / 2.2),
      },
      strideAmplitude: moveBlend,
      strafeDir: isSidestep ? (right >= 0 ? 1 : -1) : 0,
      stairDir: onStairsSurface ? (dy >= -0.04 ? 1 : -1) : 0,
      sampleGroundY: ground.sampleGroundY,
    });
  }

  // Pass 4: mild 3-frame symmetric box filter over locomotion blend weights to prevent single-frame pops
  const finalSamples: LocomotionMotionSample[] = samples.map((s, i) => {
    const k0 = Math.max(0, i - 1);
    const k1 = Math.min(n - 1, i + 1);
    const wAvg = {
      idle: 0,
      walk: 0,
      run: 0,
      backward: 0,
      sidestep: 0,
      stairs: 0,
      jump: s.weights.jump,
      fall: s.weights.fall,
      land: s.weights.land,
      turn: 0,
    };
    let ampSum = 0;
    const c = k1 - k0 + 1;
    for (let k = k0; k <= k1; k++) {
      const sw = samples[k].weights;
      wAvg.idle += sw.idle;
      wAvg.walk += sw.walk;
      wAvg.run += sw.run;
      wAvg.backward += sw.backward;
      wAvg.sidestep += sw.sidestep;
      wAvg.stairs += sw.stairs;
      wAvg.turn += sw.turn;
      ampSum += samples[k].strideAmplitude;
    }
    wAvg.idle /= c;
    wAvg.walk /= c;
    wAvg.run /= c;
    wAvg.backward /= c;
    wAvg.sidestep /= c;
    wAvg.stairs /= c;
    wAvg.turn /= c;
    return {
      ...s,
      strideAmplitude: ampSum / c,
      weights: wAvg,
    };
  });

  const lerpSample = (a: LocomotionMotionSample, b: LocomotionMotionSample, alpha: number, t: number): LocomotionMotionSample => {
    const pickB = alpha >= 0.5;
    return {
      t,
      pos: [
        THREE.MathUtils.lerp(a.pos[0], b.pos[0], alpha),
        THREE.MathUtils.lerp(a.pos[1], b.pos[1], alpha),
        THREE.MathUtils.lerp(a.pos[2], b.pos[2], alpha),
      ],
      yaw: a.yaw + shortestAngleDiff(a.yaw, b.yaw) * alpha,
      grounded: pickB ? b.grounded : a.grounded,
      vx: THREE.MathUtils.lerp(a.vx, b.vx, alpha),
      vy: THREE.MathUtils.lerp(a.vy, b.vy, alpha),
      vz: THREE.MathUtils.lerp(a.vz, b.vz, alpha),
      speed: THREE.MathUtils.lerp(a.speed, b.speed, alpha),
      accel: THREE.MathUtils.lerp(a.accel, b.accel, alpha),
      yawRate: THREE.MathUtils.lerp(a.yawRate, b.yawRate, alpha),
      forwardSpeed: THREE.MathUtils.lerp(a.forwardSpeed, b.forwardSpeed, alpha),
      strafeRightSpeed: THREE.MathUtils.lerp(a.strafeRightSpeed, b.strafeRightSpeed, alpha),
      verticalGroundVel: THREE.MathUtils.lerp(a.verticalGroundVel, b.verticalGroundVel, alpha),
      isOnStairs: pickB ? b.isOnStairs : a.isOnStairs,
      gaitPhase: THREE.MathUtils.lerp(a.gaitPhase, b.gaitPhase, alpha),
      turnPhase: THREE.MathUtils.lerp(a.turnPhase, b.turnPhase, alpha),
      strideLength: THREE.MathUtils.lerp(a.strideLength, b.strideLength, alpha),
      gaitMode: pickB ? b.gaitMode : a.gaitMode,
      state: pickB ? b.state : a.state,
      stateElapsed: THREE.MathUtils.lerp(a.stateElapsed, b.stateElapsed, alpha),
      fallDuration: THREE.MathUtils.lerp(a.fallDuration, b.fallDuration, alpha),
      fallDistance: THREE.MathUtils.lerp(a.fallDistance, b.fallDistance, alpha),
      lastImpactSeverity: THREE.MathUtils.lerp(a.lastImpactSeverity, b.lastImpactSeverity, alpha),
      weights: {
        idle: THREE.MathUtils.lerp(a.weights.idle, b.weights.idle, alpha),
        walk: THREE.MathUtils.lerp(a.weights.walk, b.weights.walk, alpha),
        run: THREE.MathUtils.lerp(a.weights.run, b.weights.run, alpha),
        backward: THREE.MathUtils.lerp(a.weights.backward, b.weights.backward, alpha),
        sidestep: THREE.MathUtils.lerp(a.weights.sidestep, b.weights.sidestep, alpha),
        stairs: THREE.MathUtils.lerp(a.weights.stairs, b.weights.stairs, alpha),
        jump: THREE.MathUtils.lerp(a.weights.jump, b.weights.jump, alpha),
        fall: THREE.MathUtils.lerp(a.weights.fall, b.weights.fall, alpha),
        land: THREE.MathUtils.lerp(a.weights.land, b.weights.land, alpha),
        turn: THREE.MathUtils.lerp(a.weights.turn, b.weights.turn, alpha),
      },
      strideAmplitude: THREE.MathUtils.lerp(a.strideAmplitude, b.strideAmplitude, alpha),
      strafeDir: pickB ? b.strafeDir : a.strafeDir,
      stairDir: pickB ? b.stairDir : a.stairDir,
      sampleGroundY: ground.sampleGroundY,
    };
  };

  return {
    fps,
    duration: Math.max(0, (n - 1) * dt),
    sampleGroundY: ground.sampleGroundY,
    sample(t: number): LocomotionMotionSample {
      const idxF = THREE.MathUtils.clamp(t * fps, 0, n - 1);
      const i0 = Math.floor(idxF);
      const i1 = Math.min(n - 1, i0 + 1);
      const a = idxF - i0;
      if (i0 === i1 || a < 1e-6) return finalSamples[i0];
      return lerpSample(finalSamples[i0], finalSamples[i1], a, t);
    },
    getSamples: () => finalSamples,
  };
}
