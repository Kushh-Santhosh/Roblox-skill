// Hair and hats: separate faceted low-poly meshes sitting on the head (head: radius 0.6, height 1.2, origin at the chin).
import * as THREE from "three";

export type HairStyle = "sidePart" | "bob" | "long" | "ponytail" | "tufts" | "bun" | "curly" | "spikyTop" | "bald" | "beanie" | "rainHat" | "messyBangs" | "handsomeFlow" | "reaperHood" | "angelFlow" | "pomBeanie" | "boaterHat" | "grandmaBun";

const cap = (r: number, h: number, seg = 9) => {
  // faceted dome covering the top of the head
  const g = new THREE.SphereGeometry(r, seg, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, h / r, 1);
  return g;
};

/** Smoothly curved, tapered 3D hair strand (root at origin, curving toward +Z/-Y tip) with silky vertex normals. */
const curvedStrand = (len: number, width: number, thick: number, bend = 0.35, sweep = 0, segs = 10) => {
  const rings = segs + 1, ptsPerRing = 6;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < rings; i++) {
    const t = i / segs;
    const w = width * Math.sin(Math.pow(t, 0.42) * Math.PI * 0.94 + 0.14);
    const th = thick * (1 - t * 0.86) * (t < 0.08 ? 0.75 + t * 3 : 1);
    const cz = Math.sin(t * Math.PI * 0.5) * len * 0.36 + t * bend * 0.18;
    const cy = -t * len + Math.sin(t * Math.PI) * len * 0.14;
    const cx = sweep * t * t;
    // diamond-almond 6-point cross-section oriented along strand flow
    const tangent = new THREE.Vector3(sweep * 2 * t, -len + Math.cos(t * Math.PI) * Math.PI * len * 0.14, Math.cos(t * Math.PI * 0.5) * (Math.PI * 0.5) * len * 0.36 + bend * 0.18).normalize();
    const side = new THREE.Vector3(1, 0, 0).cross(tangent);
    const normal = side.lengthSq() > 1e-4 ? side.normalize() : new THREE.Vector3(0, 0, 1);
    const binorm = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    const ring: [number, number][] = [
      [w * 0.5, 0], [w * 0.25, th * 0.5], [-w * 0.25, th * 0.5],
      [-w * 0.5, 0], [-w * 0.22, -th * 0.35], [w * 0.22, -th * 0.35],
    ];
    for (const [u, v] of ring) {
      pos.push(
        cx + binorm.x * u + normal.x * v,
        cy + binorm.y * u + normal.y * v,
        cz + binorm.z * u + normal.z * v,
      );
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * ptsPerRing, b = (i + 1) * ptsPerRing;
    for (let j = 0; j < ptsPerRing; j++) {
      const jn = (j + 1) % ptsPerRing;
      idx.push(a + j, b + j, b + jn, a + j, b + jn, a + jn);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
const add = (grp: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...rot); m.scale.set(...s);
  m.castShadow = true;
  grp.add(m);
  return m;
};

export const buildHair = (style: HairStyle, color: string) => {
  const grp = new THREE.Group();
  if (style === "bald") return grp;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true });
  const R = 0.66;
  const spike = new THREE.ConeGeometry(0.16, 0.42, 4);
  const box = new THREE.BoxGeometry(1, 1, 1);
  switch (style) {
    case "sidePart": { // H01: smooth swept cap sitting low on the forehead, lower on one side, short pointed sideburns
      const smooth = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
      // hairline: high over the forehead (tilted back), lower at the back; tilted sideways so one side sits lower
      const dome = new THREE.SphereGeometry(0.71, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      add(grp, dome, smooth, [0, 0.8, -0.05], [-0.3, 0, -0.14], [1, 0.86, 1.03]);
      add(grp, new THREE.SphereGeometry(0.3, 10, 6), smooth, [0.22, 1.0, 0.34], [0, 0, -0.3], [1.25, 0.5, 1]); // the swept fringe bulge
      for (const sx of [-1, 1]) add(grp, spike, smooth, [sx * 0.59, 0.72, 0.1], [Math.PI, 0, 0], [0.3, 0.6, 0.8]);
      break;
    }
    case "bob": // H02: shoulder-length straight bob with a straight fringe
      add(grp, cap(R + 0.03, 0.46, 14), mat, [0, 0.89, 0]);
      add(grp, box, mat, [0, 0.42, -0.34], [0, 0, 0], [1.34, 1.05, 0.66]);
      for (const sx of [-1, 1]) add(grp, box, mat, [sx * 0.6, 0.45, 0], [0, 0, 0], [0.16, 1.0, 0.9]);
      add(grp, box, mat, [0, 0.98, 0.52], [0, 0, 0], [1.1, 0.2, 0.16]);
      break;
    case "long": // H03: long layered hair, one thick lock in front of the shoulder
      add(grp, cap(R + 0.04, 0.48), mat, [0, 0.9, 0]);
      add(grp, box, mat, [0, 0.1, -0.4], [0.08, 0, 0], [1.4, 1.9, 0.6]);
      add(grp, box, mat, [0.62, 0.0, 0.2], [0, 0, 0.08], [0.34, 1.8, 0.4]);
      add(grp, box, mat, [-0.62, 0.45, 0.05], [0, 0, 0], [0.18, 1.0, 0.8]);
      add(grp, spike, mat, [0.2, 0.98, 0.5], [1.75, 0, 0.9], [1.1, 1.1, 0.6]);
      break;
    case "ponytail": // H04
      add(grp, cap(R + 0.02, 0.46), mat, [0, 0.9, 0]);
      add(grp, box, mat, [0, 0.65, -0.3], [0, 0, 0], [1.3, 0.6, 0.7]);
      add(grp, box, mat, [0.5, -0.1, -0.2], [0, 0, 0.12], [0.36, 1.7, 0.36]);
      break;
    case "tufts": // H05
      add(grp, cap(R, 0.36), mat, [0, 0.92, 0]);
      for (let i = 0; i < 6; i++) add(grp, spike, mat, [Math.cos(i * 1.05) * 0.36, 1.2, Math.sin(i * 1.05) * 0.36], [Math.sin(i) * 0.5, 0, Math.cos(i * 2) * 0.5], [0.8, 0.7, 0.8]);
      break;
    case "bun": // H06
      add(grp, cap(R, 0.4), mat, [0, 0.9, 0]);
      add(grp, new THREE.IcosahedronGeometry(0.26, 0), mat, [0, 1.42, -0.1]);
      break;
    case "curly": // H07
      for (let i = 0; i < 9; i++) add(grp, new THREE.IcosahedronGeometry(0.3, 0), mat, [Math.cos(i * 0.7) * 0.42 * (i < 8 ? 1 : 0), 0.95 + (i % 3) * 0.13, Math.sin(i * 0.7) * 0.42 * (i < 8 ? 1 : 0) - 0.05]);
      break;
    case "spikyTop": // H08
      add(grp, cap(R, 0.3), mat, [0, 0.92, 0]);
      for (let i = 0; i < 7; i++) add(grp, spike, mat, [Math.cos(i * 0.9) * 0.3, 1.32, Math.sin(i * 0.9) * 0.3], [0, i, 0], [0.9, 1.3, 0.9]);
      break;
    case "rainHat": // a domed hat with a wide brim, lower at the back
      mat.flatShading = false;
      add(grp, cap(R + 0.04, 0.6, 20), mat, [0, 0.8, 0]);
      add(grp, new THREE.CylinderGeometry(R + 0.42, R + 0.5, 0.09, 24), mat, [0, 0.82, -0.06], [-0.12, 0, 0]);
      break;
    case "beanie": // H11
      mat.flatShading = false;
      add(grp, cap(R + 0.03, 0.62, 20), mat, [0, 0.78, 0]);
      add(grp, new THREE.CylinderGeometry(R + 0.06, R + 0.06, 0.2, 20), mat, [0, 0.82, 0]);
      break;
    case "messyBangs": { // sculpted shaggy LEGO hair: smooth layered crown + clean triangular bangs over forehead
      const hairMat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.03, flatShading: true });
      const domeMat = new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.02, flatShading: false });
      const lock = new THREE.ConeGeometry(0.18, 0.42, 4);
      // smooth main hair dome tilted gently back so bangs flow seamlessly out of the front curve
      add(grp, cap(R + 0.055, 0.56, 22), domeMat, [0, 0.89, -0.02], [-0.12, 0, 0], [1.03, 1.0, 1.04]);
      // back & side hair wrap hugging the head closely down to ear level (no dangling edge)
      add(grp, new THREE.CylinderGeometry(R - 0.01, R - 0.02, 0.42, 20, 1, false, Math.PI * 0.42, Math.PI * 1.16), domeMat, [0, 0.73, -0.02]);
      // soft sculpted crown layers hugging the dome (no square cone bases sticking up)
      add(grp, new THREE.SphereGeometry(0.56, 16, 10), domeMat, [-0.08, 1.09, -0.03], [0, 0, 0.14], [1.14, 0.58, 1.12]);
      add(grp, new THREE.SphereGeometry(0.46, 14, 8), domeMat, [0.18, 1.12, -0.04], [0, 0, -0.18], [1.12, 0.52, 1.08]);
      // top messy crest locks lying flat along the crown curve
      add(grp, lock, hairMat, [0.04, 1.38, -0.04], [-1.35, 0.25, -0.15], [1.15, 0.9, 0.45]);
      add(grp, lock, hairMat, [-0.16, 1.34, 0.06], [-1.25, -0.35, 0.18], [1.0, 0.85, 0.42]);
      // overlapping forehead bangs with bases tucked inside the dome, crisp tips pointing down just above brows
      const frontLocks: [number, number, number, number, number, number, number][] = [
        [-0.49, 0.97, 0.35, 2.72, -0.78, 0.26, 0.92],
        [-0.33, 0.99, 0.48, 2.75, -0.42, 0.16, 1.04],
        [-0.15, 1.00, 0.54, 2.76, -0.16, 0.08, 1.08],
        [ 0.04, 1.00, 0.55, 2.77,  0.06, -0.04, 1.10],
        [ 0.23, 0.99, 0.51, 2.75,  0.28, -0.14, 1.05],
        [ 0.39, 0.98, 0.43, 2.72,  0.52, -0.22, 0.98],
        [ 0.51, 0.96, 0.31, 2.68,  0.80, -0.30, 0.90],
      ];
      for (const [x, y, z, rx, ry, rz, sc] of frontLocks) {
        add(grp, lock, hairMat, [x, y, z], [rx, ry, rz], [sc * 0.95, sc * 0.95, 0.62]);
      }
      // clean thick sideburns hugging the temples seamlessly into the back shell
      for (const sx of [-1, 1]) {
        add(grp, lock, hairMat, [sx * 0.59, 0.80, 0.18], [2.85, sx * 0.42, sx * -0.16], [0.85, 0.95, 0.68]);
      }
      break;
    }
    case "handsomeFlow": { // natural layered textured hair: full crown coverage + silky curved overlapping strands
      const smooth = new THREE.MeshStandardMaterial({ color, roughness: 0.50, metalness: 0.04 });
      const strandMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05 });
      // full natural dome wrapping cleanly outside the yellow skull (r=0.64 > head r=0.60, zero yellow forehead gap!)
      add(grp, cap(0.645, 0.46, 28), smooth, [0, 0.90, -0.02], [-0.05, 0, 0], [1.01, 1.0, 1.02]);
      // tapered back & sides fade wrapping neatly from temple to temple behind the cheeks
      add(grp, new THREE.CylinderGeometry(0.64, 0.61, 0.44, 28, 1, false, Math.PI * 0.48, Math.PI * 1.04), smooth, [0, 0.72, -0.02]);
      add(grp, new THREE.CylinderGeometry(0.61, 0.54, 0.20, 24, 1, false, Math.PI * 0.58, Math.PI * 0.84), smooth, [0, 0.44, -0.03]);
      // soft asymmetrical top lift blended smoothly into crown (no spiky horn on top)
      add(grp, new THREE.SphereGeometry(0.50, 20, 12), smooth, [-0.08, 1.09, 0.02], [0.08, 0.15, 0.14], [1.18, 0.48, 1.12]);
      add(grp, new THREE.SphereGeometry(0.44, 18, 12), smooth, [0.16, 1.07, 0.00], [0.06, -0.15, -0.14], [1.12, 0.44, 1.08]);

      // smooth flowing top strands hugging the curved crown (flowing forward & slightly left)
      const crownStrands: [number, number, number, number, number, number, number, number, number, number][] = [
        [ 0.18, 1.24,  0.04,  0.22, -0.24,  0.14, 0.50, 0.36, 0.14, -0.16],
        [-0.04, 1.26,  0.06,  0.22, -0.06,  0.08, 0.52, 0.38, 0.14, -0.14],
        [-0.24, 1.23,  0.02,  0.20,  0.22, -0.08, 0.50, 0.34, 0.14, -0.08],
        [ 0.34, 1.18,  0.00,  0.18, -0.50,  0.18, 0.46, 0.32, 0.13, -0.10],
      ];
      for (const [x, y, z, rx, ry, rz, l, w, t, sw] of crownStrands) {
        add(grp, curvedStrand(l, w, t, 0.42, sw), strandMat, [x, y, z], [rx, ry, rz]);
      }

      // front feathered textured bangs flowing from the upper hairline (y~1.16) cleanly above the eyebrows (y~0.85)
      const bangs: [number, number, number, number, number, number, number, number, number, number][] = [
        [-0.48, 1.07, 0.32, -0.04, -0.80,  0.16, 0.38, 0.24, 0.12, -0.06],
        [-0.35, 1.12, 0.42, -0.02, -0.50,  0.12, 0.36, 0.25, 0.12, -0.08],
        [-0.21, 1.15, 0.48,  0.00, -0.25,  0.10, 0.34, 0.26, 0.12, -0.10],
        [-0.06, 1.16, 0.50,  0.00, -0.06,  0.08, 0.32, 0.25, 0.12, -0.10],
        [ 0.09, 1.16, 0.50,  0.00,  0.10,  0.06, 0.30, 0.24, 0.12, -0.08],
        [ 0.22, 1.15, 0.47,  0.00,  0.28, -0.06, 0.28, 0.22, 0.11, -0.02],
        [ 0.34, 1.12, 0.42, -0.02,  0.50, -0.12, 0.33, 0.23, 0.11,  0.06],
        [ 0.46, 1.07, 0.33, -0.04,  0.78, -0.16, 0.37, 0.23, 0.12,  0.08],
      ];
      for (const [x, y, z, rx, ry, rz, l, w, t, sw] of bangs) {
        const m = add(grp, curvedStrand(l, w, t, 0.22, sw), strandMat, [x, y, z], [rx, ry, rz]);
        m.castShadow = false;
      }

      // sleek tapered side wisps & sideburns framing the temples cleanly
      for (const sx of [-1, 1]) {
        const s1 = add(grp, curvedStrand(0.36, 0.20, 0.09, 0.06, sx * -0.03), strandMat, [sx * 0.57, 0.96, 0.14], [0.02, sx * 1.48, sx * -0.06]);
        const s2 = add(grp, curvedStrand(0.30, 0.18, 0.08, 0.04, 0), strandMat, [sx * 0.59, 0.88, -0.02], [0.01, sx * 1.60, sx * -0.04]);
        s1.castShadow = false; s2.castShadow = false;
      }
      break;
    }
    case "reaperHood": { // 100% watertight solid cloth Reaper hood (`DoubleSide` curved cowl + thick solid cheek/back walls)
      const hoodMat = new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide });
      const innerMat = new THREE.MeshStandardMaterial({ color: "#050608", roughness: 0.95, side: THREE.DoubleSide });
      // Seamless DoubleSide cowl wrapping snugly forward around +Z eyes without backside culling holes!
      add(grp, new THREE.SphereGeometry(0.84, 24, 18, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.88), hoodMat, [0, 0.68, -0.04]);
      add(grp, new THREE.CylinderGeometry(0.82, 0.90, 1.30, 24, 1, false, Math.PI * 0.24, Math.PI * 1.52), hoodMat, [0, 0.54, -0.04]);
      // Thick physical cheek & rear walls sealing every possible side/back angle against bright backgrounds
      for (const sx of [-1, 1]) {
        add(grp, new THREE.BoxGeometry(0.28, 1.30, 0.96), hoodMat, [sx * 0.69, 0.56, -0.02]);
        add(grp, new THREE.BoxGeometry(0.14, 1.18, 0.62), innerMat, [sx * 0.62, 0.56, 0.08]);
      }
      add(grp, new THREE.BoxGeometry(1.56, 1.34, 0.44), hoodMat, [0, 0.56, -0.58]);
      // Peaked pointed top cloth arch + draped throat cowl collar (zero floating thin brow ring)
      add(grp, cap(0.84, 0.68, 24), hoodMat, [0, 0.92, -0.02], [-0.14, 0, 0], [1.02, 1.0, 1.16]);
      add(grp, new THREE.ConeGeometry(0.46, 0.90, 14), hoodMat, [0, 1.12, -0.62], [-1.32, 0, 0]);
      add(grp, new THREE.CylinderGeometry(0.76, 1.02, 0.36, 20), hoodMat, [0, -0.06, -0.02]);
      break;
    }
    case "angelFlow": { // Clean center-parted flowing locks framing cheeks cleanly outside eyes
      const smooth = new THREE.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.06 });
      const highlight = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.08 });
      add(grp, cap(0.66, 0.48, 28), smooth, [0, 0.90, -0.02], [-0.04, 0, 0], [1.02, 1.0, 1.04]);
      // Flowing back hair veil behind shoulders
      add(grp, new THREE.CylinderGeometry(0.66, 0.80, 1.85, 24, 1, false, Math.PI * 0.56, Math.PI * 0.88), smooth, [0, 0.10, -0.08]);
      // Graceful parted curtain bangs positioned cleanly outside eyes (`x >= +/-0.42`)
      for (const sx of [-1, 1]) {
        const b1 = add(grp, curvedStrand(0.92, 0.30, 0.14, 0.12, sx * 0.24), highlight, [sx * 0.38, 1.18, 0.40], [0.05, sx * 0.52, sx * -0.28]);
        const b2 = add(grp, curvedStrand(1.38, 0.38, 0.18, 0.08, sx * 0.12), smooth, [sx * 0.46, 1.08, 0.26], [0.04, sx * 0.96, sx * -0.14]);
        const b3 = add(grp, curvedStrand(1.74, 0.42, 0.20, 0.05, sx * 0.06), smooth, [sx * 0.56, 0.98, 0.08], [0.02, sx * 1.44, sx * -0.08]);
        b1.castShadow = false; b2.castShadow = true; b3.castShadow = true;
      }
      break;
    }
    case "pomBeanie": { // Lucy's cozy yellow knitted brimmed beanie + white pom-pom + brown side locks
      const knit = new THREE.MeshStandardMaterial({ color: "#f4d254", roughness: 0.85 });
      const pom = new THREE.MeshStandardMaterial({ color: "#f8f7f2", roughness: 0.9 });
      const hairM = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
      // Dark brown shoulder-bob locks framing cheeks cleanly outside eyes
      add(grp, new THREE.CylinderGeometry(0.66, 0.72, 1.02, 20, 1, false, Math.PI * 0.48, Math.PI * 1.04), hairM, [0, 0.45, -0.04]);
      for (const sx of [-1, 1]) add(grp, curvedStrand(0.78, 0.24, 0.12, 0.08, sx * 0.12), hairM, [sx * 0.48, 0.96, 0.28], [0.02, sx * 0.9, sx * -0.14]);
      add(grp, cap(0.69, 0.55, 22), knit, [0, 0.88, 0]);
      add(grp, new THREE.CylinderGeometry(0.73, 0.73, 0.22, 22), knit, [0, 0.86, 0]);
      add(grp, new THREE.SphereGeometry(0.18, 12, 10), pom, [0, 1.48, -0.02]);
      break;
    }
    case "boaterHat": { // Grandpa's woven straw boater sun hat + navy ribbon + sculpted white temple/back locks
      const straw = new THREE.MeshStandardMaterial({ color: "#d6ba88", roughness: 0.82 });
      const band = new THREE.MeshStandardMaterial({ color: "#2b4260", roughness: 0.7 });
      const hairM = new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
      add(grp, new THREE.CylinderGeometry(0.65, 0.68, 0.68, 20, 1, false, Math.PI * 0.42, Math.PI * 1.16), hairM, [0, 0.58, -0.03]);
      add(grp, new THREE.CylinderGeometry(0.96, 0.98, 0.07, 24), straw, [0, 0.95, 0]);
      add(grp, new THREE.CylinderGeometry(0.68, 0.70, 0.34, 24), straw, [0, 1.14, 0]);
      add(grp, new THREE.CylinderGeometry(0.705, 0.705, 0.10, 24), band, [0, 1.03, 0]);
      break;
    }
    case "grandmaBun": { // Coiled top bun + clean full cap + soft parted side strands (no scalp poke-through)
      const hairM = new THREE.MeshStandardMaterial({ color, roughness: 0.60 });
      add(grp, cap(0.68, 0.50, 22), hairM, [0, 0.92, -0.02]);
      add(grp, new THREE.CylinderGeometry(0.66, 0.67, 0.62, 20, 1, false, Math.PI * 0.46, Math.PI * 1.08), hairM, [0, 0.60, -0.03]);
      for (const sx of [-1, 1]) add(grp, curvedStrand(0.62, 0.24, 0.12, 0.08, sx * 0.14), hairM, [sx * 0.42, 1.06, 0.34], [0.02, sx * 0.85, sx * -0.14]);
      add(grp, new THREE.SphereGeometry(0.30, 14, 10), hairM, [0, 1.46, -0.10]);
      break;
    }
  }
  return grp;
};
