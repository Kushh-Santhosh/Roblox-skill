import * as THREE from "three";
import type { Vec3Tuple } from "../camera/cameraTypes";
import type {
  HairGeometryLibraryLike,
  HairGeometryPart,
  HairPresetGeometryBundle,
  HairStrandPartRole,
  HairStylePreset,
} from "./hairTypes";

export type StrandCurveSpec = {
  role: HairStrandPartRole;
  name: string;
  /** Cubic Bezier spine control points relative to its parent pivot. */
  p0: Vec3Tuple;
  p1: Vec3Tuple;
  p2: Vec3Tuple;
  p3: Vec3Tuple;
  /** Base half-width (m) & thickness (m) tapering to tip. */
  baseWidth: number;
  tipWidth: number;
  baseThickness: number;
  tipThickness: number;
  /** Lengthwise segments (`>= 5`) and ridge arch factor (`0.15..0.5`). */
  lengthSegments?: number;
  ridgeArch?: number;
  /** Helical S-wave / curl amplitude (m) and cycles along strand. */
  curlAmplitude?: number;
  curlCycles?: number;
  /** Roll twist (rad) from root to tip. */
  twistRad?: number;
  isHighlightLayer?: boolean;
};

function cubicBezierVec(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  p2: Vec3Tuple,
  p3: Vec3Tuple,
  t: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const it = 1 - t;
  const b0 = it * it * it;
  const b1 = 3 * it * it * t;
  const b2 = 3 * it * t * t;
  const b3 = t * t * t;
  return out.set(
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
    b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2],
  );
}

/**
 * Generates a stylized Roblox-compatible beveled hair lock geometry swept along a 3D Bezier spine.
 * Cross-section is a sculpted 6-vertex almond/ridge prism so stylized clumps catch crisp rim highlights
 * and root-to-tip vertex AO shading without noisy micro-tubes.
 */
export function buildStylizedStrandGeometry(spec: StrandCurveSpec): THREE.BufferGeometry {
  const segs = Math.max(5, Math.round(spec.lengthSegments ?? 8));
  const ringVerts = 6; // closed ring seam index = 0..6 (7 vertices per ring for clean UVs)
  const ringStride = ringVerts + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const ptNext = new THREE.Vector3();
  const ptPrev = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 0, 1);
  const altUp = new THREE.Vector3(1, 0, 0);

  const arch = spec.ridgeArch ?? 0.32;
  const curlAmp = spec.curlAmplitude ?? 0;
  const curlCycles = spec.curlCycles ?? 1.2;
  const twistRad = spec.twistRad ?? 0;

  // Cross-section ring: sculpted diamond-ribbon profile with central crown ridge
  const baseProfile: [number, number][] = [
    [-1.0, 0.0], // left edge
    [-0.45, 0.88 + arch * 0.35], // top-left facet
    [0.0, 1.0 + arch], // top ridge crest
    [0.45, 0.88 + arch * 0.35], // top-right facet
    [1.0, 0.0], // right edge
    [0.0, -0.68], // underside bevel
  ];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const tPrev = Math.max(0, v - 0.02);
    const tNext = Math.min(1, v + 0.02);
    cubicBezierVec(spec.p0, spec.p1, spec.p2, spec.p3, v, pt);
    cubicBezierVec(spec.p0, spec.p1, spec.p2, spec.p3, tPrev, ptPrev);
    cubicBezierVec(spec.p0, spec.p1, spec.p2, spec.p3, tNext, ptNext);

    tangent.subVectors(ptNext, ptPrev);
    if (tangent.lengthSq() < 1e-8) tangent.set(0, -1, 0);
    tangent.normalize();

    const upSeed = Math.abs(tangent.dot(refUp)) > 0.9 ? altUp : refUp;
    side.crossVectors(upSeed, tangent).normalize();
    normal.crossVectors(tangent, side).normalize();

    if (curlAmp !== 0) {
      const wavePhase = v * Math.PI * 2 * curlCycles;
      const env = Math.sin(Math.min(1, v * 1.15) * (Math.PI / 2));
      pt.addScaledVector(side, Math.sin(wavePhase) * curlAmp * env);
      pt.addScaledVector(normal, Math.cos(wavePhase) * curlAmp * 0.45 * env);
    }

    if (twistRad !== 0) {
      const ang = twistRad * v;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const sx = side.x;
      const sy = side.y;
      const sz = side.z;
      const nx = normal.x;
      const ny = normal.y;
      const nz = normal.z;
      side.set(sx * cosA + nx * sinA, sy * cosA + ny * sinA, sz * cosA + nz * sinA).normalize();
      normal.set(nx * cosA - sx * sinA, ny * cosA - sy * sinA, nz * cosA - sz * sinA).normalize();
    }

    // Smooth taper: fuller mid-body, sharp stylized tip
    const midSwelling = 1 + 0.14 * Math.sin(v * Math.PI);
    const tipPinch = v < 0.78 ? 1 : 1 - Math.pow((v - 0.78) / 0.22, 1.45) * 0.88;
    const w = THREE.MathUtils.lerp(spec.baseWidth, spec.tipWidth, v) * midSwelling * tipPinch;
    const th = THREE.MathUtils.lerp(spec.baseThickness, spec.tipThickness, v) * midSwelling * tipPinch;

    // Stylized AO root-to-tip vertex shade (richer root, brighter mid/tip specular band)
    const ao = 0.74 + 0.34 * Math.pow(v, 0.75) - (v > 0.88 ? (v - 0.88) * 0.4 : 0);

    for (let j = 0; j < ringStride; j++) {
      const prof = baseProfile[j % ringVerts];
      const vx = pt.x + side.x * (prof[0] * w) + normal.x * (prof[1] * th);
      const vy = pt.y + side.y * (prof[0] * w) + normal.y * (prof[1] * th);
      const vz = pt.z + side.z * (prof[0] * w) + normal.z * (prof[1] * th);
      positions.push(vx, vy, vz);
      uvs.push(j / ringVerts, v);
      const facetLift = j % ringVerts === 2 ? 1.08 : j % ringVerts === 5 ? 0.86 : 1.0;
      const c = THREE.MathUtils.clamp(ao * facetLift, 0.55, 1.12);
      colors.push(c, c, c);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * ringStride;
    const r1 = (i + 1) * ringStride;
    for (let j = 0; j < ringVerts; j++) {
      const a = r0 + j;
      const b = r0 + j + 1;
      const c = r1 + j;
      const d = r1 + j + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap root and tip cleanly
  const tipCenterIdx = positions.length / 3;
  const lastRingStart = segs * ringStride;
  cubicBezierVec(spec.p0, spec.p1, spec.p2, spec.p3, 1, pt);
  if (curlAmp !== 0) {
    const wavePhase = Math.PI * 2 * curlCycles;
    pt.addScaledVector(side, Math.sin(wavePhase) * curlAmp);
  }
  positions.push(pt.x, pt.y, pt.z);
  uvs.push(0.5, 1);
  colors.push(0.96, 0.96, 0.96);
  for (let j = 0; j < ringVerts; j++) {
    indices.push(lastRingStart + j, tipCenterIdx, lastRingStart + j + 1);
  }

  const rootCenterIdx = positions.length / 3;
  positions.push(spec.p0[0], spec.p0[1], spec.p0[2]);
  uvs.push(0.5, 0);
  colors.push(0.68, 0.68, 0.68);
  for (let j = 0; j < ringVerts; j++) {
    indices.push(j + 1, rootCenterIdx, j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a tailored Roblox superellipsoid sculpted crown shell matching rounded-block head bounds
 * (`(x^4 + y^4 + z^4)^(-1/4)` norm) so top-front/top-back skull corners NEVER poke through,
 * while carving an open front face window over eyes/cheeks and hugging the nape cleanly.
 */
function buildSculptedCrownShell(rx: number, ry: number, rz: number, napeDropScale = 1.0): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 28, 20);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    // Map unit sphere point onto rounded-cube superellipsoid matching Roblox R15 head geometry
    const pNorm = Math.pow(Math.pow(Math.abs(ux), 4.0) + Math.pow(Math.abs(uy), 4.0) + Math.pow(Math.abs(uz), 4.0), 0.25);
    const bx = pNorm > 1e-6 ? ux / pNorm : ux;
    const by = pNorm > 1e-6 ? uy / pNorm : uy;
    const bz = pNorm > 1e-6 ? uz / pNorm : uz;

    let sx = bx * rx * 1.11;
    let sy = by * ry * 1.11;
    let sz = bz * rz * 1.11;

    // Front face window opening smoothly below hairline (`by < 0.38, bz > 0.22`) so curtain bangs & fringes blend seamlessly
    if (by < 0.38) {
      const belowBrow = THREE.MathUtils.clamp((0.38 - by) / 1.38, 0, 1);
      const frontMask = THREE.MathUtils.clamp((bz - 0.16) / 0.84, 0, 1);
      const smoothFront = frontMask * frontMask * (3 - 2 * frontMask);
      if (smoothFront > 0.01) {
        sy = THREE.MathUtils.lerp(sy, ry * 0.42, smoothFront * Math.pow(belowBrow, 0.78));
        sz = THREE.MathUtils.lerp(sz, rz * 0.08, smoothFront * Math.pow(belowBrow, 0.85));
      } else {
        // Back nape & sideburns wrap smoothly down behind neck
        const backWeight = THREE.MathUtils.clamp((-bz + 0.18) / 1.18, 0, 1);
        sy -= backWeight * 0.22 * ry * napeDropScale * belowBrow;
      }
    }

    // Gentle organic sculpted top thickness crest
    if (by > 0.45) {
      sy += 0.06 * ry * (by - 0.45) * (1 - Math.abs(bx) * 0.3);
    }

    pos.setXYZ(i, sx, sy, sz);
    const shade = THREE.MathUtils.clamp(0.56 + (by + 1) * 0.17, 0.50, 0.90);
    col[i * 3] = shade;
    col[i * 3 + 1] = shade;
    col[i * 3 + 2] = shade;
  }

  geom.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geom.computeVertexNormals();
  return geom;
}

/** Deterministic CPU-side anisotropic hair strand DataTexture (Node + Browser safe, zero DOM required). */
export function makeStylizedHairStrandDataTexture(): THREE.DataTexture {
  const width = 96;
  const height = 96;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const verticalSheen = 0.78 + 0.22 * Math.sin(v * Math.PI);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const hash = Math.sin((x + 1) * 12.9898 + (y * 0.04) * 78.233) * 43758.5453;
      const noise = hash - Math.floor(hash);
      const streak =
        0.5 +
        0.28 * Math.sin(u * Math.PI * 24 + v * 3.2) +
        0.14 * Math.sin(u * Math.PI * 52 - v * 2.1) +
        0.08 * (noise - 0.5);
      const val = THREE.MathUtils.clamp(Math.round(streak * verticalSheen * 255), 25, 255);
      const idx = (y * width + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function buildPresetSpecs(
  preset: HairStylePreset,
  rx: number,
  ry: number,
  rz: number,
): {
  strands: StrandCurveSpec[];
  napeDropScale: number;
  pivots: HairPresetGeometryBundle["pivots"];
} {
  // Pivot anchors nested cleanly inside crown perimeter so swing/lag never leaves hairline skin gaps
  const pivots: HairPresetGeometryBundle["pivots"] = {
    fringe: [0, ry * 0.56, rz * 0.92],
    sideLeft: [rx * 0.98, ry * 0.52, rz * 0.14],
    sideRight: [-rx * 0.98, ry * 0.52, rz * 0.14],
    backUpper: [0, ry * 0.56, -rz * 0.92],
    backLowerRelativeToUpper: [0, -ry * 0.72, -rz * 0.04],
    topAccent: [0, ry * 0.96, -rz * 0.05],
  };

  const strands: StrandCurveSpec[] = [];
  const add = (s: StrandCurveSpec) => strands.push(s);

  const napeDropScale = preset === "long_layered" ? 1.25 : preset === "short_layered" ? 0.75 : 1.0;

  if (preset === "messy_fringe") {
    // Swept layered teenage bangs nested seamlessly inside the forehead crown (zero jutting root corners)
    const bangDefs = [
      { x0: -0.74, x1: -0.44, yEnd: -0.62, zOut: 0.30, w: 0.23 },
      { x0: -0.46, x1: -0.16, yEnd: -0.58, zOut: 0.34, w: 0.23 },
      { x0: -0.18, x1: 0.10, yEnd: -0.50, zOut: 0.36, w: 0.22 },
      { x0: 0.10, x1: 0.38, yEnd: -0.56, zOut: 0.34, w: 0.23 },
      { x0: 0.36, x1: 0.66, yEnd: -0.64, zOut: 0.28, w: 0.22 },
      { x0: 0.60, x1: 0.84, yEnd: -0.70, zOut: 0.18, w: 0.19 },
    ];
    bangDefs.forEach((b, idx) =>
      add({
        role: "fringe",
        name: `Fringe_${idx}`,
        p0: [b.x0 * rx * 0.78, ry * 0.05, -rz * 0.34],
        p1: [THREE.MathUtils.lerp(b.x0, b.x1, 0.32) * rx * 0.88, ry * 0.01, rz * (b.zOut * 0.65)],
        p2: [THREE.MathUtils.lerp(b.x0, b.x1, 0.74) * rx * 0.96, ry * b.yEnd * 0.56, rz * (b.zOut * 0.82)],
        p3: [b.x1 * rx * 0.99, ry * b.yEnd, rz * 0.17],
        baseWidth: rx * b.w,
        tipWidth: rx * 0.04,
        baseThickness: rz * 0.08,
        tipThickness: rz * 0.022,
        lengthSegments: 9,
        isHighlightLayer: idx % 2 === 1,
      }),
    );

    // Soft organic crown parting strands hugged onto the top dome (zero flat spikes sticking straight up)
    for (let i = -2; i <= 2; i++) {
      add({
        role: "topAccent",
        name: `TopTuft_${i + 2}`,
        p0: [i * rx * 0.26, -ry * 0.14, -rz * 0.36],
        p1: [i * rx * 0.30 + rx * 0.05, ry * 0.12, rz * 0.02],
        p2: [i * rx * 0.34 + rx * 0.10, ry * 0.08, rz * 0.44],
        p3: [i * rx * 0.36 + rx * 0.14, -ry * 0.16, rz * 0.76],
        baseWidth: rx * 0.22,
        tipWidth: rx * 0.04,
        baseThickness: ry * 0.08,
        tipThickness: ry * 0.022,
      });
    }
  } else if (preset === "long_layered") {
    // Graceful parted face-framing curtain bangs + subtle top forehead sweep (zero horizontal crown lip)
    for (const sgn of [-1, 1]) {
      add({
        role: "fringe",
        name: sgn > 0 ? "CurtainL_0" : "CurtainR_0",
        p0: [sgn * rx * 0.05, ry * 0.22, -rz * 0.18],
        p1: [sgn * rx * 0.36, ry * 0.04, rz * 0.22],
        p2: [sgn * rx * 0.82, -ry * 0.42, rz * 0.14],
        p3: [sgn * rx * 0.98, -ry * 0.98, rz * 0.02],
        baseWidth: rx * 0.24,
        tipWidth: rx * 0.045,
        baseThickness: rz * 0.09,
        tipThickness: rz * 0.024,
        twistRad: sgn * 0.24,
        lengthSegments: 10,
      });
      add({
        role: "fringe",
        name: sgn > 0 ? "CurtainL_1" : "CurtainR_1",
        p0: [sgn * rx * 0.16, ry * 0.24, -rz * 0.24],
        p1: [sgn * rx * 0.52, ry * 0.06, rz * 0.16],
        p2: [sgn * rx * 0.92, -ry * 0.48, rz * 0.06],
        p3: [sgn * rx * 1.04, -ry * 1.16, -rz * 0.06],
        baseWidth: rx * 0.23,
        tipWidth: rx * 0.042,
        baseThickness: rz * 0.09,
        tipThickness: rz * 0.024,
        isHighlightLayer: true,
        lengthSegments: 10,
      });
    }
  } else if (preset === "side_parted") {
    // Neat 70/30 side-swept stylization (Ben / Noah vibe without rigid brick bangs)
    const sweep = [-0.52, -0.22, 0.08, 0.36, 0.62];
    sweep.forEach((x0, idx) =>
      add({
        role: "fringe",
        name: `SidePartBang_${idx}`,
        p0: [rx * (x0 * 0.82 - 0.15), ry * 0.05, -rz * 0.28],
        p1: [rx * (x0 * 0.88 + 0.10), ry * 0.0, rz * 0.24],
        p2: [rx * (x0 + 0.24), -ry * (0.40 + idx * 0.04), rz * 0.22],
        p3: [rx * (x0 + 0.32), -ry * (0.60 + (idx % 2) * 0.07), rz * 0.10],
        baseWidth: rx * 0.24,
        tipWidth: rx * 0.045,
        baseThickness: rz * 0.09,
        tipThickness: rz * 0.024,
        isHighlightLayer: idx % 2 === 0,
      }),
    );
  } else if (preset === "spiky_hero") {
    // Sharp dynamic upward & forward heroic spikes
    for (let i = -3; i <= 3; i++) {
      const f = i / 3;
      add({
        role: "topAccent",
        name: `HeroSpike_${i + 3}`,
        p0: [f * rx * 0.72, -ry * 0.12, -rz * 0.22],
        p1: [f * rx * 0.88, ry * 0.38, rz * 0.1],
        p2: [f * rx * 1.06, ry * 0.68, rz * (0.35 - Math.abs(f) * 0.15)],
        p3: [f * rx * 1.24, ry * (0.58 - Math.abs(f) * 0.18), rz * 0.66],
        baseWidth: rx * 0.24,
        tipWidth: rx * 0.03,
        baseThickness: ry * 0.15,
        tipThickness: ry * 0.025,
        isHighlightLayer: Math.abs(i) % 2 === 1,
      });
    }
    for (let i = -2; i <= 2; i++) {
      add({
        role: "fringe",
        name: `HeroBang_${i + 2}`,
        p0: [i * rx * 0.34, ry * 0.14, -rz * 0.08],
        p1: [i * rx * 0.4, -ry * 0.05, rz * 0.38],
        p2: [i * rx * 0.48, -ry * 0.44, rz * 0.44],
        p3: [i * rx * 0.54, -ry * 0.62, rz * 0.26],
        baseWidth: rx * 0.22,
        tipWidth: rx * 0.035,
        baseThickness: rz * 0.13,
        tipThickness: rz * 0.025,
      });
    }
  } else if (preset === "curly_stylized") {
    // Bouncy S-curl locks forming textured volume
    for (let i = -2; i <= 2; i++) {
      add({
        role: "fringe",
        name: `CurlFringe_${i + 2}`,
        p0: [i * rx * 0.35, ry * 0.16, -rz * 0.06],
        p1: [i * rx * 0.42, ry * 0.08, rz * 0.34],
        p2: [i * rx * 0.48, -ry * 0.36, rz * 0.28],
        p3: [i * rx * 0.44, -ry * 0.68, rz * 0.14],
        baseWidth: rx * 0.24,
        tipWidth: rx * 0.08,
        baseThickness: rz * 0.15,
        tipThickness: rz * 0.05,
        curlAmplitude: rx * 0.13,
        curlCycles: 1.8,
        lengthSegments: 10,
        isHighlightLayer: Math.abs(i) === 1,
      });
      add({
        role: "topAccent",
        name: `CurlCrown_${i + 2}`,
        p0: [i * rx * 0.32, -ry * 0.08, -rz * 0.4],
        p1: [i * rx * 0.42, ry * 0.3, -rz * 0.08],
        p2: [i * rx * 0.45, ry * 0.34, rz * 0.28],
        p3: [i * rx * 0.42, ry * 0.12, rz * 0.54],
        baseWidth: rx * 0.25,
        tipWidth: rx * 0.09,
        baseThickness: ry * 0.16,
        tipThickness: ry * 0.05,
        curlAmplitude: rx * 0.11,
        curlCycles: 1.6,
        lengthSegments: 9,
      });
    }
  } else {
    // `short_layered` & `medium_tousled`: crisp layered eyebrow-skimming fringe
    const count = preset === "medium_tousled" ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const f = (i / (count - 1)) * 2 - 1;
      const drop = preset === "medium_tousled" ? 0.72 : 0.54;
      add({
        role: "fringe",
        name: `LayeredFringe_${i}`,
        p0: [f * rx * 0.74, ry * 0.18, -rz * 0.1],
        p1: [f * rx * 0.82, ry * 0.02, rz * 0.3],
        p2: [f * rx * 0.9, -ry * drop * 0.65, rz * 0.24],
        p3: [f * rx * 0.94 + rx * 0.08, -ry * drop, rz * 0.1],
        baseWidth: rx * 0.26,
        tipWidth: rx * 0.05,
        baseThickness: rz * 0.14,
        tipThickness: rz * 0.03,
        isHighlightLayer: i % 2 === 1,
      });
    }
  }

  // Side temple & cheek-framing locks (all presets get calibrated side locks, longer on long/medium/curly)
  const sideDrop =
    preset === "long_layered"
      ? 2.2
      : preset === "medium_tousled" || preset === "curly_stylized"
        ? 1.48
        : preset === "messy_fringe"
          ? 1.25
          : 0.98;
  const sideCurl = preset === "curly_stylized" ? rx * 0.12 : preset === "long_layered" ? rx * 0.05 : 0;

  for (const [role, sgn] of [
    ["sideLeft", 1],
    ["sideRight", -1],
  ] as const) {
    for (let k = 0; k < 2; k++) {
      const zOff = k === 0 ? 0.20 : -0.18;
      add({
        role,
        name: `${role}_${k}`,
        p0: [-sgn * rx * 0.06, ry * 0.18, rz * zOff],
        p1: [sgn * rx * 0.09, -ry * (sideDrop * 0.26), rz * (zOff + 0.06)],
        p2: [sgn * rx * 0.08, -ry * (sideDrop * 0.68), rz * (zOff - 0.04)],
        p3: [sgn * rx * 0.03, -ry * sideDrop, rz * (zOff - 0.12)],
        baseWidth: rz * 0.24,
        tipWidth: rz * 0.04,
        baseThickness: rx * 0.10,
        tipThickness: rx * 0.025,
        curlAmplitude: sideCurl,
        curlCycles: 1.7,
        lengthSegments: preset === "long_layered" ? 10 : 8,
        isHighlightLayer: k === 1,
      });
    }
  }

  // Upper Back Tier (sleek layered shingle locks draping cleanly down nape without bulky lumps)
  const upperCols = [-0.72, -0.36, 0, 0.36, 0.72];
  const upperDrop = preset === "short_layered" ? 0.90 : preset === "long_layered" ? 1.15 : 1.02;
  upperCols.forEach((xf, idx) => {
    const edgeBend = Math.abs(xf) * 0.14;
    add({
      role: "backUpper",
      name: `BackUpper_${idx}`,
      p0: [xf * rx * 0.90, ry * 0.22, rz * 0.22],
      p1: [xf * rx * 1.05, -ry * (upperDrop * 0.28), -rz * (0.10 - edgeBend)],
      p2: [xf * rx * 1.08, -ry * (upperDrop * 0.70), -rz * (0.14 - edgeBend)],
      p3: [xf * rx * 1.00, -ry * upperDrop, -rz * (0.06 - edgeBend)],
      baseWidth: rx * 0.34,
      tipWidth: rx * 0.06,
      baseThickness: rz * 0.095,
      tipThickness: rz * 0.024,
      curlAmplitude: preset === "curly_stylized" ? rx * 0.10 : 0,
      curlCycles: 1.5,
      lengthSegments: 9,
      isHighlightLayer: idx === 1 || idx === 3,
    });
  });

  // Lower Back Tier (second articulated cascade pivot — drapes dramatically on long/medium styles, shorter nape locks otherwise)
  const lowerDrop =
    preset === "long_layered"
      ? 1.92
      : preset === "medium_tousled" || preset === "curly_stylized"
        ? 0.98
        : preset === "messy_fringe"
          ? 0.68
          : 0.48;
  const lowerCols = [-0.66, -0.32, 0, 0.32, 0.66];
  lowerCols.forEach((xf, idx) => {
    const centerExtra = (1 - Math.abs(xf)) * (preset === "long_layered" ? 0.28 : 0.10);
    add({
      role: "backLower",
      name: `BackLower_${idx}`,
      p0: [xf * rx * 0.92, ry * 0.14, rz * 0.06],
      p1: [xf * rx * 1.00, -ry * (lowerDrop * 0.32), -rz * 0.12],
      p2: [xf * rx * 0.96, -ry * (lowerDrop * 0.72), -rz * (0.18 - Math.abs(xf) * 0.05)],
      p3: [xf * rx * 0.86, -ry * (lowerDrop + centerExtra), -rz * 0.12],
      baseWidth: rx * (preset === "long_layered" ? 0.35 : 0.30),
      tipWidth: rx * 0.05,
      baseThickness: rz * 0.10,
      tipThickness: rz * 0.025,
      curlAmplitude: preset === "curly_stylized" ? rx * 0.12 : preset === "long_layered" ? rx * 0.045 : 0,
      curlCycles: 2.0,
      lengthSegments: preset === "long_layered" ? 11 : 8,
      isHighlightLayer: idx % 2 === 0,
    });
  });

  return { strands, napeDropScale, pivots };
}

/**
 * Ref-counted library of static stylized hair BufferGeometries and anisotropic fiber DataTextures.
 * Integrates with Phase 6D resource ownership so disposing one character never tears down
 * shared static templates still active on sibling characters.
 */
export class HairGeometryLibrary implements HairGeometryLibraryLike {
  private readonly bundles = new Map<string, { bundle: HairPresetGeometryBundle; refs: number }>();
  private strandTex: THREE.DataTexture | null = null;
  private strandTexRefs = 0;

  acquireStrandTexture(): THREE.DataTexture {
    if (!this.strandTex) {
      this.strandTex = makeStylizedHairStrandDataTexture();
    }
    this.strandTexRefs++;
    return this.strandTex;
  }

  releaseStrandTexture(): void {
    if (this.strandTexRefs > 0) this.strandTexRefs--;
    if (this.strandTexRefs === 0 && this.strandTex) {
      this.strandTex.dispose();
      this.strandTex = null;
    }
  }

  acquirePresetGeometries(
    preset: HairStylePreset,
    headScaleKey: string,
    headHalfExtents: Vec3Tuple,
  ): HairPresetGeometryBundle {
    const cacheKey = `${preset}::${headScaleKey}`;
    const existing = this.bundles.get(cacheKey);
    if (existing) {
      existing.refs++;
      return existing.bundle;
    }

    const [rx, ry, rz] = headHalfExtents;
    const { strands, napeDropScale, pivots } = buildPresetSpecs(preset, rx, ry, rz);
    const parts: HairGeometryPart[] = [
      {
        role: "crown",
        name: "E6Hair_Crown",
        geometry: buildSculptedCrownShell(rx, ry, rz, napeDropScale),
        localOffset: [0, 0, 0],
        localEuler: [0, 0, 0],
      },
    ];

    for (const s of strands) {
      parts.push({
        role: s.role,
        name: `E6Hair_${s.name}`,
        geometry: buildStylizedStrandGeometry(s),
        localOffset: [0, 0, 0],
        localEuler: [0, 0, 0],
        isHighlightLayer: s.isHighlightLayer,
      });
    }

    const bundle: HairPresetGeometryBundle = {
      cacheKey,
      preset,
      headScaleKey,
      parts,
      pivots,
    };
    this.bundles.set(cacheKey, { bundle, refs: 1 });
    return bundle;
  }

  releasePresetGeometries(cacheKey: string): void {
    const entry = this.bundles.get(cacheKey);
    if (!entry) return;
    entry.refs--;
    if (entry.refs <= 0) {
      for (const p of entry.bundle.parts) {
        p.geometry.dispose();
      }
      this.bundles.delete(cacheKey);
    }
  }

  getStats(): { activeBundles: number; activeTextures: number; refTotal: number } {
    let refTotal = this.strandTexRefs;
    for (const entry of this.bundles.values()) refTotal += entry.refs;
    return {
      activeBundles: this.bundles.size,
      activeTextures: this.strandTex ? 1 : 0,
      refTotal,
    };
  }

  disposeAll(): void {
    for (const entry of this.bundles.values()) {
      for (const p of entry.bundle.parts) p.geometry.dispose();
    }
    this.bundles.clear();
    if (this.strandTex) {
      this.strandTex.dispose();
      this.strandTex = null;
    }
    this.strandTexRefs = 0;
  }
}

export function createHairGeometryLibrary(): HairGeometryLibrary {
  return new HairGeometryLibrary();
}
