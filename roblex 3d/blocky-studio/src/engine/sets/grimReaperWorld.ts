// Custom 3D horror/fantasy worlds, props & atmospheric particle systems for 'grim-reaper':
//   - schoolCourtyard: brick 'MAPLE HIGH' school facade, analog clock, golden awning, courtyard trees + floating dust motes.
//   - hospitalDelivery: tiled hospital ward, pulsing green ECG heart monitor, blue cross, hospital bed, IV pole + mist motes.
//   - cityRooftopCatch: multi-story red-brick facade, blue multi-pane windows, rooftop HVAC unit, parapet + swirling wind particles.
//   - cityCrosswalkTruck: city crosswalk street, teal box truck ('JP 465'), headlights, billboard towers + scythe impact smoke/sparks.
//   - birthdayPatioNight: night rooftop patio, string lights, 18-candle birthday cake, massive double-size golden coffin (with kickOpen lid + glow particles).
//   - goldenSkyAscent: golden cloudscape / city park plaza with drifting golden clouds, swirling gold embers & ground-shake dust.
//   - reaperMacro: upper-58% macro inserts ('hourglass' with falling sand grains & 'openBook' reading AGE 18 / SILAS).
import * as THREE from "three";
import type { Vfx } from "../vfx";

const cache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  let t = cache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d")!);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(key, t);
  }
  return t;
};

const std = (color: string, roughness = 0.78, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const basic = (color: string) =>
  new THREE.MeshBasicMaterial({ color, fog: false });

const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...p); m.rotation.set(...rot);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};

const brickTex = (a = "#8f322a", b = "#6e221b", mortar = "#b8a89a") => {
  const t = ctex(`grBrick:${a}:${b}`, 512, 512, (g) => {
    g.fillStyle = mortar; g.fillRect(0, 0, 512, 512);
    const rows = 12, cols = 6, rh = 512 / rows, cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        g.fillStyle = (r + c) % 3 === 0 ? b : a;
        g.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return t;
};

const schoolSignTex = () =>
  ctex("gr:mapleHigh", 640, 128, (g) => {
    g.fillStyle = "#161a24"; g.fillRect(0, 0, 640, 128);
    g.strokeStyle = "#f2c12e"; g.lineWidth = 6; g.strokeRect(6, 6, 628, 116);
    g.fillStyle = "#ffffff"; g.font = "bold 74px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("MAPLE HIGH", 320, 66);
  });

const clockTex = () =>
  ctex("gr:schoolClock", 256, 256, (g) => {
    g.fillStyle = "#1e222a"; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f8f6f0"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1a1d24";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.arc(128 + Math.sin(a) * 90, 128 - Math.cos(a) * 90, i % 3 === 0 ? 7 : 4, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = "#111"; g.lineWidth = 9; g.lineCap = "round";
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.moveTo(128, 128); g.lineTo(176, 140); g.stroke();
  });

const ecgScreenTex = () =>
  ctex("gr:ecgScreen", 512, 320, (g) => {
    g.fillStyle = "#0b141a"; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = "#162d36"; g.lineWidth = 2;
    for (let x = 0; x < 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke(); }
    for (let y = 0; y < 320; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    // Glowing green ECG heartbeat pulse trace
    g.shadowColor = "#38ff7a"; g.shadowBlur = 14;
    g.strokeStyle = "#4aff8c"; g.lineWidth = 6; g.lineJoin = "round";
    g.beginPath();
    const pts: [number, number][] = [
      [0, 175], [85, 175], [104, 152], [116, 175], [134, 198], [150, 70], [168, 240], [184, 175],
      [255, 175], [272, 152], [285, 175], [304, 198], [320, 70], [338, 240], [354, 175],
      [428, 175], [446, 152], [460, 175], [512, 175],
    ];
    pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.stroke();
    g.shadowBlur = 0;
    // Bottom monitor LED dots
    g.fillStyle = "#c8d0d8"; g.fillRect(0, 276, 512, 44);
    for (const [cx, col] of [[42, "#38404a"], [82, "#38404a"], [122, "#38404a"], [360, "#4ec4ff"], [410, "#ffd84a"], [460, "#ff4d5a"]] as const) {
      g.fillStyle = col; g.beginPath(); g.arc(cx, 298, 10, 0, Math.PI * 2); g.fill();
    }
  });

export const openBookPageTex = () =>
  ctex("gr:openBookPages", 512, 340, (g) => {
    // Rich warm parchment spread framed in gold/crimson leather (dark enough never to bloom out!)
    g.fillStyle = "#7a1a14"; g.fillRect(0, 0, 512, 340);
    g.strokeStyle = "#d4a226"; g.lineWidth = 8; g.strokeRect(4, 4, 504, 332);
    g.fillStyle = "#d9cba8"; g.fillRect(18, 18, 232, 304); g.fillRect(262, 18, 232, 304);
    g.fillStyle = "#9c8b6a"; g.fillRect(248, 18, 16, 304); // center spine shadow

    g.fillStyle = "#160d07"; g.font = "bold 40px Georgia, serif"; g.textAlign = "center";
    g.fillText("AGE 18", 134, 96);
    g.fillText("SILAS", 378, 96);
    g.fillStyle = "#a61c16"; g.fillRect(302, 108, 152, 6); // fate red mark!

    g.fillStyle = "#4d3c2b";
    for (let y = 140; y < 292; y += 26) {
      g.fillRect(38, y, 192, 6);
      g.fillRect(282, y, 192, 6);
    }
  });

/** Animated atmospheric particles / mist / dust / sparks */
const makeParticleVfx = (
  scene: THREE.Scene,
  opts: {
    count: number;
    bounds: [number, number, number];
    centre: [number, number, number];
    color: string;
    size: number;
    riseSpeed?: number;
    drift?: number;
    emissive?: boolean;
    seed: number;
  },
): Vfx => {
  const g = new THREE.Group();
  const mat = opts.emissive
    ? new THREE.MeshBasicMaterial({ color: opts.color, transparent: true, opacity: 0.78, fog: false })
    : new THREE.MeshStandardMaterial({ color: opts.color, roughness: 0.9, transparent: true, opacity: 0.55 });
  const geo = opts.emissive ? new THREE.OctahedronGeometry(opts.size, 0) : new THREE.DodecahedronGeometry(opts.size, 0);
  const items: { m: THREE.Mesh; bx: number; by: number; bz: number; ph: number; sp: number }[] = [];
  let s = opts.seed + 97;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  for (let i = 0; i < opts.count; i++) {
    const m = new THREE.Mesh(geo, mat);
    const bx = opts.centre[0] + (rnd() - 0.5) * opts.bounds[0];
    const by = opts.centre[1] + (rnd() - 0.5) * opts.bounds[1];
    const bz = opts.centre[2] + (rnd() - 0.5) * opts.bounds[2];
    m.position.set(bx, by, bz);
    m.scale.setScalar(0.55 + rnd() * 0.85);
    g.add(m);
    items.push({ m, bx, by, bz, ph: rnd() * 6.28, sp: 0.55 + rnd() * 0.9 });
  }
  scene.add(g);
  const rise = opts.riseSpeed ?? 0.04;
  const drift = opts.drift ?? 0.35;
  return {
    object: g,
    update: (f) => {
      for (const it of items) {
        const yOff = ((f * rise * it.sp + it.ph) % opts.bounds[1]);
        it.m.position.y = opts.centre[1] - opts.bounds[1] * 0.5 + (yOff < 0 ? yOff + opts.bounds[1] : yOff);
        it.m.position.x = it.bx + Math.sin(f * 0.06 * it.sp + it.ph) * drift;
        it.m.position.z = it.bz + Math.cos(f * 0.05 * it.sp + it.ph) * drift;
        it.m.rotation.y = f * 0.04 * it.sp;
      }
    },
  };
};

// -------------------- Reusable Hero Actor Attachments (used by reel.ts) --------------------

export const buildReaperCloakAddon = (): { group: THREE.Group; update: (f: number) => void } => {
  const g = new THREE.Group();
  const blk = std("#090a0e", 0.92, 0.04), dark = std("#141720", 0.85, 0.06);
  // Wide dark shoulder mantle & back cloak drape (`y = 0.2..4.1`)
  g.add(box(2.35, 0.45, 1.32, blk, [0, 3.92, -0.05]));
  g.add(box(2.15, 3.35, 0.22, blk, [0, 2.25, -0.58]));
  // Jagged tattered lower hem points
  for (const [tx, h] of [[-0.85, 0.85], [-0.42, 0.65], [0, 0.92], [0.42, 0.70], [0.85, 0.85]] as const) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.24, h, 4), dark);
    t.position.set(tx, 0.45, -0.58); t.rotation.x = Math.PI; g.add(t);
  }
  // Subtle shadowy smoke wisps swirling around Death's lower cloak
  const smokeMat = new THREE.MeshStandardMaterial({ color: "#1c2029", roughness: 0.95, transparent: true, opacity: 0.48 });
  const wisps: { m: THREE.Mesh; a: number; r: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const w = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.08, 0), smokeMat);
    const a = (i / 8) * Math.PI * 2;
    const r = 1.05 + (i % 2) * 0.25;
    w.position.set(Math.cos(a) * r, 0.3 + (i % 4) * 0.55, Math.sin(a) * r - 0.1);
    g.add(w);
    wisps.push({ m: w, a, r });
  }
  return {
    group: g,
    update: (f) => {
      wisps.forEach((w, idx) => {
        const cyc = ((f * 0.025 + idx * 0.13) % 1);
        w.m.position.y = 0.2 + cyc * 2.2;
        w.m.position.x = Math.cos(w.a + f * 0.02) * w.r;
        w.m.position.z = Math.sin(w.a + f * 0.02) * w.r - 0.12;
        w.m.scale.setScalar(0.65 + Math.sin(cyc * Math.PI) * 0.6);
      });
    },
  };
};

export const buildReaperScytheProp = () => {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 5.7, 10), std("#1b1f27", 0.50, 0.38));
  handle.position.set(0, 1.0, 0.10);
  handle.rotation.x = 0.08;
  g.add(handle);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), std("#444a58", 0.35, 0.7));
  pom.position.set(0, -1.85, -0.13); g.add(pom);

  // Seamless continuous extruded crescent scythe blade + glowing crimson outer edge!
  const steel = new THREE.MeshStandardMaterial({ color: "#dce4ee", roughness: 0.22, metalness: 0.85 });
  const trim = basic("#e02028");
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.48, 10), std("#2c323e", 0.35, 0.7));
  collar.position.set(0, 3.65, 0.32); collar.rotation.x = 0.15; g.add(collar);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.28, 3.88);
  bladeShape.quadraticCurveTo(2.15, 3.92, 3.35, 2.08);
  bladeShape.quadraticCurveTo(2.18, 3.32, 0.32, 3.44);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  bladeGeo.rotateY(-Math.PI / 2);
  bladeGeo.translate(0.05, 0, 0);
  const bladeMesh = new THREE.Mesh(bladeGeo, steel);
  bladeMesh.castShadow = true;
  g.add(bladeMesh);

  const rimShape = new THREE.Shape();
  rimShape.moveTo(0.28, 3.92);
  rimShape.quadraticCurveTo(2.22, 3.98, 3.40, 2.06);
  rimShape.quadraticCurveTo(2.16, 3.74, 0.28, 3.80);
  rimShape.closePath();
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.12, bevelEnabled: false });
  rimGeo.rotateY(-Math.PI / 2);
  rimGeo.translate(0.06, 0, 0);
  g.add(new THREE.Mesh(rimGeo, trim));
  return g;
};

export const buildHourglassMesh = (scale = 1.0): { group: THREE.Group; update: (f: number) => void } => {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: "#f0be38", roughness: 0.28, metalness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({ color: "#88c2d8", roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.38 });
  const sandM = basic("#ffe28a");

  // Ornate carved golden top & bottom caps + 4 pillars
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.22, 0.26, 20), gold));
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.15, 0.26, 20), gold);
  topCap.position.y = 3.10; g.add(topCap);
  for (const [px, pz] of [[-0.95, -0.55], [0.95, -0.55], [-0.95, 0.55], [0.95, 0.55]]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 2.9, 8), gold);
    col.position.set(px, 1.55, pz); g.add(col);
  }
  // Upper & lower crystal bulbs
  const topBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.14, 1.35, 18), glass);
  topBulb.position.y = 2.26; g.add(topBulb);
  const botBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.88, 1.35, 18), glass);
  botBulb.position.y = 0.84; g.add(botBulb);
  // Bottom growing golden sand cone + top shrinking sand layer + falling grains!
  const botSand = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.75, 16), sandM);
  botSand.position.y = 0.52; g.add(botSand);
  const topSand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.12, 0.22, 14), sandM);
  topSand.position.y = 1.72; g.add(topSand);

  const grains: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.10, 0.07), sandM);
    gr.position.set(0, 1.5 - i * 0.16, 0);
    g.add(gr);
    grains.push(gr);
  }
  g.scale.setScalar(scale);
  return {
    group: g,
    update: (f) => {
      const p = Math.min(1, f / 34);
      topSand.scale.set(1 - p * 0.75, 1 - p * 0.7, 1 - p * 0.75);
      botSand.scale.setScalar(0.88 + p * 0.18);
      grains.forEach((gr, idx) => {
        const drop = ((f * 0.07 + idx * 0.17) % 1);
        gr.position.y = 1.52 - drop * 0.82;
        gr.position.x = Math.sin(f * 0.4 + idx) * 0.025;
      });
    },
  };
};

/** Sweeping multi-layered feathered angel wing (arched shoulder ridge + 10 tapered primary feathers + 6 covert feathers) */
const buildFeatheredWing = (
  sx: -1 | 1,
  scaleW: number,
  baseRotZ: number,
  featherMat: THREE.Material,
  covertMat: THREE.Material,
  tipMat: THREE.Material,
) => {
  const w = new THREE.Group();
  const fGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.0, 6);
  fGeo.scale(1, 1, 0.22);
  // Curved shoulder wing ridge (3 overlapping arched structural struts from spine toward wingtip)
  for (let b = 0; b < 3; b++) {
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13 - b * 0.025, 0.15 - b * 0.025, 0.85 * scaleW, 8), covertMat);
    ridge.rotation.z = sx * (-Math.PI / 2 + 0.34 - b * 0.18);
    ridge.position.set(sx * (0.42 + b * 0.68) * scaleW, (0.36 + b * 0.22) * scaleW, 0);
    w.add(ridge);
  }
  // 10 individually fanned, tapered, overlapping primary & secondary feathers arcing gracefully
  for (let i = 0; i < 10; i++) {
    const u = i / 9; // 0 inner secondary -> 1 outer primary wingtip
    const fLen = (1.10 + Math.sin(u * Math.PI * 0.78) * 1.45 + u * 0.35) * scaleW;
    const fAng = (-0.58 + u * 1.12); // radiates cleanly from downward inner feathers to upward outer primaries!
    const rootX = sx * (0.32 + u * 1.72) * scaleW;
    const rootY = (0.16 + Math.sin(u * Math.PI * 0.65) * 0.42) * scaleW;
    const fMesh = new THREE.Mesh(fGeo, i >= 7 ? tipMat : featherMat);
    fMesh.scale.set(0.85 + (1 - u * 0.25), fLen, 1);
    fMesh.rotation.set(0.06 * (i % 2 ? 1 : -1), sx * -0.14, sx * (-Math.PI / 2 + fAng));
    fMesh.position.set(
      rootX + Math.sin(Math.PI / 2 - fAng) * sx * fLen * 0.46,
      rootY + Math.cos(Math.PI / 2 - fAng) * fLen * 0.46 * -0.15 + Math.sin(fAng) * fLen * 0.46,
      (i % 2 === 0 ? 0.03 : -0.03),
    );
    fMesh.castShadow = true;
    w.add(fMesh);
  }
  // 6 overlapping lush inner shoulder covert feathers
  for (let c = 0; c < 6; c++) {
    const u = c / 5;
    const cLen = (0.72 + Math.sin(u * Math.PI) * 0.42) * scaleW;
    const cAng = (-0.36 + u * 0.78);
    const cov = new THREE.Mesh(fGeo, covertMat);
    cov.scale.set(0.95, cLen, 1);
    cov.rotation.set(0.10, sx * -0.10, sx * (-Math.PI / 2 + cAng));
    cov.position.set(
      sx * (0.36 + u * 1.15) * scaleW + Math.cos(cAng) * sx * cLen * 0.42,
      (0.22 + Math.sin(u * Math.PI * 0.6) * 0.26) * scaleW + Math.sin(cAng) * cLen * 0.42,
      0.08,
    );
    w.add(cov);
  }
  w.rotation.set(0.08, sx * -0.22, sx * baseRotZ);
  return w;
};

export const buildAngelKit = (sixGolden: boolean) => {
  const g = new THREE.Group();
  const haloM = basic("#ffeb6e");
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 12, 28), haloM);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, sixGolden ? 5.62 : 5.48, -0.04);
  g.add(halo);

  if (sixGolden) {
    // Jewelled faceted Gold Crown sitting proudly OUTSIDE parted hairline so crown & gems never clip forehead!
    const gold = new THREE.MeshStandardMaterial({ color: "#f5c438", roughness: 0.24, metalness: 0.68 });
    const ruby = new THREE.MeshStandardMaterial({ color: "#8c1018", roughness: 0.22, metalness: 0.35 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.73, 0.22, 20), gold);
    band.position.set(0, 5.15, 0); g.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pk = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), gold);
      pk.position.set(Math.sin(a) * 0.71, 5.36, Math.cos(a) * 0.71); g.add(pk);
      const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), ruby);
      gm.position.set(Math.sin(a) * 0.77, 5.16, Math.cos(a) * 0.77);
      gm.scale.set(0.9, 1.0, 0.55);
      gm.rotation.y = a;
      g.add(gm);
    }
    // SIX lush multi-layered arched golden feathered wings (3 distinctly tiered feathered pairs per side!)
    const wingG = new THREE.MeshStandardMaterial({ color: "#e8b32e", roughness: 0.32, metalness: 0.42 });
    const wingCov = new THREE.MeshStandardMaterial({ color: "#f7cf54", roughness: 0.28, metalness: 0.45 });
    const wingTip = new THREE.MeshStandardMaterial({ color: "#ffec99", roughness: 0.25, emissive: "#ffd55c", emissiveIntensity: 0.22 });
    for (const sx of [-1, 1] as const) {
      const upper = buildFeatheredWing(sx, 1.05, 0.42, wingG, wingCov, wingTip);
      upper.position.set(sx * 0.55, 3.85, -0.58);
      const mid = buildFeatheredWing(sx, 1.12, 0.04, wingG, wingCov, wingTip);
      mid.position.set(sx * 0.62, 3.15, -0.66);
      const lower = buildFeatheredWing(sx, 0.96, -0.34, wingG, wingCov, wingTip);
      lower.position.set(sx * 0.52, 2.45, -0.60);
      g.add(upper, mid, lower);
    }
  } else {
    // Classic layered pearl-white feathered guardian wings
    const wMain = std("#f7f8fb", 0.62, 0.06);
    const wCov = std("#ffffff", 0.52, 0.05);
    const wTip = std("#edf2f9", 0.55, 0.08);
    for (const sx of [-1, 1] as const) {
      const w = buildFeatheredWing(sx, 0.96, 0.12, wMain, wCov, wTip);
      w.position.set(sx * 0.55, 3.35, -0.62);
      g.add(w);
    }
  }
  return g;
};

export const buildGoldenBookMesh = (open: boolean) => {
  const g = new THREE.Group();
  if (!open) {
    const cov = new THREE.MeshStandardMaterial({ color: "#b5251e", roughness: 0.45, metalness: 0.25 });
    const trim = new THREE.MeshStandardMaterial({ color: "#f5c93d", roughness: 0.28, metalness: 0.6 });
    g.add(box(1.20, 0.28, 1.52, cov, [0, 0, 0]));
    g.add(box(1.26, 0.30, 0.12, trim, [0, 0, 0.72], [0, 0, 0], false));
    g.add(box(1.26, 0.30, 0.12, trim, [0, 0, -0.72], [0, 0, 0], false));
    g.add(box(0.55, 0.32, 0.55, basic("#ffe66d"), [0, 0.02, 0], [0, Math.PI / 4, 0], false));
  } else {
    g.add(new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 0.14, 1.48),
      [std("#b5251e"), std("#b5251e"), new THREE.MeshBasicMaterial({ map: openBookPageTex(), fog: false }), std("#b5251e"), std("#b5251e"), std("#b5251e")],
    ));
  }
  return g;
};

export const buildGoldenSwordMesh = () => {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: "#f2c138", roughness: 0.25, metalness: 0.7 });
  const blade = basic("#ffeb75");
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), gold)); // grip
  g.add(box(1.05, 0.16, 0.22, gold, [0, 0.45, 0])); // crossguard
  g.add(box(0.24, 3.25, 0.08, blade, [0, 2.10, 0], [0, 0, 0], false)); // glowing blade
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 4), blade);
  tip.position.set(0, 3.92, 0); tip.rotation.y = Math.PI / 4; g.add(tip);
  return g;
};

export const buildBabyBundleMesh = () => {
  const g = new THREE.Group();
  const blank = std("#7cb6e8", 0.80), trim = std("#cfe2f2", 0.90), skin = std("#f6c724", 0.65);
  // Smooth cozy capsule-shaped blue blanket swaddle
  const swaddle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 1.15, 16), blank);
  swaddle.rotation.x = Math.PI / 2; swaddle.position.set(0, 0, 0.05); g.add(swaddle);
  const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.40, 0.30, 16), trim);
  fold.rotation.x = Math.PI / 2; fold.position.set(0, 0.04, -0.28); g.add(fold);
  // Rounded matte yellow LEGO baby head + pastel blue-grey knit cap + crisp closed eyes
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.54, 18), skin);
  head.position.set(0, 0.22, -0.58); g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std("#9ec4e6", 0.92));
  cap.position.set(0, 0.44, -0.58); g.add(cap);
  const eyeM = std("#111");
  g.add(box(0.13, 0.045, 0.05, eyeM, [-0.14, 0.24, -0.90], [0, 0, 0], false));
  g.add(box(0.13, 0.045, 0.05, eyeM, [0.14, 0.24, -0.90], [0, 0, 0], false));
  g.add(box(0.11, 0.04, 0.05, eyeM, [0, 0.09, -0.90], [0, 0, 0], false));
  return g;
};

// -------------------- 6 Custom 3D Sets for 'grim-reaper' --------------------

/** 1. Maple High Brick School Entrance Courtyard + Clock + Floating Dust Motes */
export const buildSchoolCourtyard = (scene: THREE.Scene, _p: Record<string, unknown>, seed: number): Vfx[] => {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), std("#4f7a44", 0.95));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  scene.add(box(18, 0.12, 16, std("#b4b8bf", 0.85), [0, 0.06, 1.5])); // courtyard plaza
  scene.add(box(12, 0.28, 3.2, std("#cfc8bc", 0.8), [0, 0.14, -4.6])); // entry steps

  // Brick school facade + tan stone pilasters
  const brkMat = new THREE.MeshStandardMaterial({ map: brickTex("#8c3228", "#6b2018"), roughness: 0.82 });
  scene.add(box(24, 14, 4, brkMat, [0, 7, -8.5]));
  for (const px of [-6.8, 6.8]) scene.add(box(1.4, 14, 4.4, std("#e0d6c2"), [px, 7, -8.4]));
  // Double glass entrance doors & dark window mullions
  scene.add(box(4.8, 5.2, 0.4, std("#222a36", 0.4, 0.4), [0, 2.8, -6.4]));
  scene.add(box(0.22, 5.2, 0.5, std("#d4d8df"), [0, 2.8, -6.35], [0, 0, 0], false));
  // Golden canopy awning (`y = 5.9`) + MAPLE HIGH dark banner + working round clock (`y = 9.2`)
  scene.add(box(11.6, 0.75, 2.4, std("#f2be29", 0.5), [0, 5.85, -5.6]));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.85), new THREE.MeshBasicMaterial({ map: schoolSignTex(), fog: false }));
  sign.position.set(0, 7.15, -6.35); scene.add(sign);
  const clk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.22, 24), [std("#1e222a"), new THREE.MeshBasicMaterial({ map: clockTex(), fog: false }), std("#1e222a")]);
  clk.rotation.x = Math.PI / 2; clk.position.set(0, 9.45, -6.35); scene.add(clk);

  // Ornate street lamp posts, courtyard hedges, iron fence posts & brick facade detail
  for (const fx of [-8.2, 8.2]) {
    scene.add(box(0.24, 5.2, 0.24, std("#1b1f28"), [fx, 2.6, -2.5]));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), basic("#ffe9a6"));
    lamp.position.set(fx, 5.4, -2.5); scene.add(lamp);
    scene.add(box(2.8, 0.9, 1.0, std("#2d682c"), [fx - Math.sign(fx) * 2.2, 0.45, -5.0]));
  }
  for (const wx of [-4.6, 4.6]) {
    scene.add(box(2.2, 2.4, 0.25, std("#2b364a", 0.35), [wx, 8.4, -6.38]));
    scene.add(box(2.4, 0.18, 0.35, std("#e0d6c2"), [wx, 7.2, -6.34]));
  }
  // Decorative leafy trees framing courtyard
  for (const tx of [-11.5, 11.5]) {
    scene.add(box(0.85, 4.2, 0.85, std("#5b3b22"), [tx, 2.1, -3.5]));
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), std("#2f692e"));
    cr.position.set(tx, 5.6, -3.5); scene.add(cr);
  }
  return [makeParticleVfx(scene, { count: 28, bounds: [18, 8, 14], centre: [0, 4.5, 0], color: "#ffe99e", size: 0.08, riseSpeed: 0.03, emissive: true, seed })];
};

/** 2. Hospital Delivery Ward + Pulsing Green ECG Monitor + White Bed + Mist Motes */
export const buildHospitalDelivery = (scene: THREE.Scene, _p: Record<string, unknown>, seed: number): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), std("#d2dde6", 0.6));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(box(28, 14, 0.8, std("#eef4f8"), [0, 7, -6.5]));
  scene.add(box(28, 3.6, 0.85, std("#72b5d6"), [0, 1.8, -6.45]));
  scene.add(box(0.8, 14, 24, std("#e2ebf2"), [-9.5, 7, 0]));
  scene.add(box(0.8, 14, 24, std("#e2ebf2"), [9.5, 7, 0]));
  // Glowing hospital cross emblem `+`
  const crossM = basic("#4ca8db");
  scene.add(box(1.5, 0.42, 0.12, crossM, [2.6, 6.2, -6.0], [0, 0, 0], false));
  scene.add(box(0.42, 1.5, 0.12, crossM, [2.6, 6.2, -6.0], [0, 0, 0], false));

  // Crisp ECG heart-rate monitor on stand (`x = -2.6, z = -3.8`) + pulsing green beat dot
  scene.add(box(3.4, 2.3, 0.35, std("#2a323d", 0.4, 0.4), [-2.4, 3.6, -4.5]));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 2.0), new THREE.MeshBasicMaterial({ map: ecgScreenTex(), fog: false }));
  scr.position.set(-2.4, 3.6, -4.31); scene.add(scr);
  const pulseDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), basic("#66ff9e"));
  pulseDot.position.set(-2.4, 3.6, -4.28); scene.add(pulseDot);
  scene.add(box(0.32, 2.8, 0.32, std("#687482"), [-2.4, 1.4, -4.5]));

  // White steel hospital bed (`[1.2, 1.0, -3.0]`) + crisp linen sheet & pillow
  scene.add(box(5.0, 0.9, 2.8, std("#c4ced6", 0.4, 0.4), [1.2, 0.55, -3.0]));
  scene.add(box(4.8, 0.45, 2.6, std("#f7fafc"), [1.2, 1.15, -3.0]));
  scene.add(box(1.1, 0.32, 1.8, std("#ffffff"), [2.8, 1.45, -3.0]));
  // Rolling stainless IV stand
  scene.add(box(0.12, 5.2, 0.12, std("#98a4b0", 0.3, 0.8), [3.8, 2.6, -3.8]));
  scene.add(box(0.45, 0.65, 0.18, std("#a8e0ff", 0.2), [3.55, 4.7, -3.8]));

  return [
    makeParticleVfx(scene, { count: 22, bounds: [14, 7, 10], centre: [0, 3.8, -2], color: "#cfefff", size: 0.06, riseSpeed: 0.025, emissive: true, seed }),
    {
      object: new THREE.Group(),
      update: (f) => {
        const u = ((f % 24) / 24);
        pulseDot.position.x = -3.8 + u * 2.8;
        pulseDot.position.y = u > 0.35 && u < 0.52 ? 4.15 : 3.55;
      },
    },
  ];
};

/** 3. Red-Brick Apartment Rooftop & Facade Catch Set + Wind Motes */
export const buildCityRooftopCatch = (scene: THREE.Scene, _p: Record<string, unknown>, seed: number): Vfx[] => {
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std("#2a323f", 0.95));
  skyPlane.rotation.x = -Math.PI / 2; skyPlane.position.y = -12; scene.add(skyPlane);
  const brkMat = new THREE.MeshStandardMaterial({ map: brickTex("#87332b", "#642019"), roughness: 0.85 });
  // Red-brick building wall rising from street below up to rooftop edge at `y = 6.2, z = -3.0`
  scene.add(box(12, 18, 8, brkMat, [0, -2.8, -7.0]));
  scene.add(box(12.6, 0.55, 8.6, std("#d4cfc5", 0.75), [0, 6.25, -7.0])); // stone roof coping ledge!
  // Blue multi-pane brick apartment windows (`y = 2.6`)
  for (const wx of [-3.2, 2.2]) {
    scene.add(box(2.6, 3.2, 0.3, std("#223a5e", 0.3), [wx, 2.4, -2.95]));
    scene.add(box(2.8, 0.24, 0.45, std("#e8e4da"), [wx, 0.85, -2.85]));
    scene.add(box(0.14, 3.2, 0.36, std("#f0ede6"), [wx, 2.4, -2.88], [0, 0, 0], false));
    scene.add(box(2.6, 0.14, 0.36, std("#f0ede6"), [wx, 2.4, -2.88], [0, 0, 0], false));
  }
  // Rooftop HVAC AC vent unit (`[-3.2, 7.3, -4.4]`) + distant city skyline blocks
  scene.add(box(2.6, 1.8, 2.2, std("#687c94", 0.5, 0.4), [-3.2, 7.3, -4.4]));
  scene.add(box(2.0, 1.1, 0.15, std("#242b36"), [-3.2, 7.3, -3.28]));
  for (const [bx, bz, bh, col] of [[-12, -16, 20, "#3b475c"], [11, -18, 24, "#4b4358"], [15, -14, 15, "#2f3e52"]] as const) {
    scene.add(box(5.5, bh, 5.5, std(col, 0.8), [bx, bh * 0.5 - 8, bz]));
  }
  return [makeParticleVfx(scene, { count: 34, bounds: [14, 12, 10], centre: [0, 4.0, -1.5], color: "#d6e2f2", size: 0.08, riseSpeed: 0.05, drift: 0.7, emissive: true, seed })];
};

export type CrosswalkTruckParams = { phase?: "approach" | "impact" | "after"; };

/** 4. City Crosswalk + Teal Box Truck ('JP 465') + Scythe Impact Smoke & Sparks */
export const buildCityCrosswalkTruck = (scene: THREE.Scene, p: CrosswalkTruckParams, seed: number): Vfx[] => {
  const rd = new THREE.Mesh(new THREE.PlaneGeometry(75, 75), std("#2e343e", 0.85));
  rd.rotation.x = -Math.PI / 2; rd.receiveShadow = true; scene.add(rd);
  // Curbs & sidewalks
  scene.add(box(75, 0.22, 6, std("#9ca2ac"), [0, 0.11, -7.2]));
  scene.add(box(75, 0.22, 6, std("#9ca2ac"), [0, 0.11, 7.2]));
  // Crisp white zebra crosswalk stripes (`z = -3.8..+3.8`)
  for (let zx = -6; zx <= 6; zx += 2.2) {
    scene.add(box(1.1, 0.04, 7.6, std("#eef2f6"), [zx, 0.02, 0.0], [0, 0, 0], false));
  }
  // City buildings framing sunset skyline
  for (const [bx, bz, w, h, col] of [[-13, -15, 7, 18, "#3e4859"], [-4, -18, 6.5, 22, "#4a4052"], [7, -17, 7, 20, "#384654"], [14, -14, 6.5, 16, "#4d3c47"]] as const) {
    scene.add(box(w, h, 6, std(col, 0.8), [bx, h * 0.5, bz]));
  }

  // Detailed Teal Box Truck (`JP 465`) racing from left (`-X`) toward right (`+X`)!
  const truck = new THREE.Group();
  const teal = std("#18788c", 0.45, 0.25), dark = std("#1a1e26", 0.8), silver = std("#cfd6df", 0.3, 0.75);
  // Cargo box + cab facing `+X`
  truck.add(box(6.2, 4.2, 3.8, std("#22687a", 0.55), [-3.6, 2.8, 0]));
  truck.add(box(2.8, 3.2, 3.6, teal, [0.8, 2.3, 0]));
  truck.add(box(0.25, 1.4, 3.1, basic("#9ccce0"), [2.15, 3.0, 0], [0, 0, 0], false)); // windshield
  for (const wx of [-0.6, 0.5]) truck.add(box(0.08, 0.55, 0.08, dark, [2.29, 2.55, wx], [0.45, 0, 0], false)); // windshield wipers
  truck.add(box(0.32, 0.95, 2.4, silver, [2.20, 1.65, 0])); // front grille
  for (let gz = -0.9; gz <= 0.9; gz += 0.36) truck.add(box(0.36, 0.72, 0.08, dark, [2.22, 1.65, gz])); // grille vertical bars
  for (const sz of [-1.92, 1.92]) truck.add(box(0.18, 0.65, 0.25, silver, [1.55, 2.95, sz])); // side mirrors
  truck.add(box(0.35, 0.55, 3.8, silver, [2.22, 0.85, 0])); // steel front bumper
  for (const lz of [-1.25, 1.25]) truck.add(box(0.25, 0.45, 0.55, basic("#fff3b0"), [2.22, 1.55, lz], [0, 0, 0], false)); // headlights
  // Plate `JP 465`
  const plateTex = ctex("gr:plate", 192, 64, (g) => {
    g.fillStyle = "#f2efe8"; g.fillRect(0, 0, 192, 64);
    g.fillStyle = "#182230"; g.font = "bold 38px monospace"; g.textAlign = "center"; g.fillText("JP 465", 96, 44);
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.38), new THREE.MeshBasicMaterial({ map: plateTex, fog: false }));
  plate.rotation.y = Math.PI / 2; plate.position.set(2.41, 0.88, 0); truck.add(plate);
  // Heavy rubber tires
  for (const [wx, wz] of [[-5.0, 1.9], [-5.0, -1.9], [-2.2, 1.9], [-2.2, -1.9], [0.9, 1.9], [0.9, -1.9]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 14), dark);
    wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.75, wz); truck.add(wh);
  }
  const baseTruckX = p.phase === "after" ? -3.0 : -3.4;
  truck.position.set(p.phase === "approach" ? -7.2 : baseTruckX, 0, -0.4);
  if (p.phase !== "after") scene.add(truck);

  // Rich billowing tire smoke & golden metallic impact sparks when stopping the truck!
  const puffs: THREE.Mesh[] = [];
  if (p.phase === "impact") {
    const smM = new THREE.MeshStandardMaterial({ color: "#e6ecf2", roughness: 0.92, transparent: true, opacity: 0.78 });
    const spM = basic("#ffdc62");
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(i < 11 ? new THREE.DodecahedronGeometry(0.68 + (i % 4) * 0.22, 0) : new THREE.OctahedronGeometry(0.20, 0), i < 11 ? smM : spM);
      m.position.set(-1.3 + (i % 5) * 0.36, 0.65 + (i % 4) * 0.72, -0.4 + ((i % 5) - 2) * 0.52);
      scene.add(m);
      puffs.push(m);
    }
  }
  const ambient = makeParticleVfx(scene, { count: 24, bounds: [16, 6, 12], centre: [0, 3.0, 0], color: "#ffd89e", size: 0.07, riseSpeed: 0.03, emissive: true, seed });
  return [
    ambient,
    {
      object: new THREE.Group(),
      update: (f) => {
        if (p.phase === "approach") {
          const u = Math.min(1, f / 22);
          truck.position.x = -8.5 + u * 4.8;
        } else if (p.phase === "impact") {
          const jolt = f < 8 ? Math.sin(f * 1.4) * 0.14 * (1 - f / 8) : 0;
          truck.position.x = -3.3 + jolt;
          puffs.forEach((pf, idx) => {
            const cyc = ((f * 0.04 + idx * 0.09) % 1);
            pf.position.y = 0.5 + cyc * 2.8;
            pf.scale.setScalar(0.6 + Math.sin(cyc * Math.PI) * 1.0);
          });
        }
      },
    },
  ];
};

export type BirthdayPatioParams = {
  cakeVisible?: boolean;
  coffinState?: "none" | "closed" | "open" | "kickOpen";
  goldSky?: boolean;
};

/** 5. 18th Birthday Night Rooftop Patio + 18-Candle Cake + Huge Double-Size Golden Coffin */
export const buildBirthdayPatioNight = (scene: THREE.Scene, p: BirthdayPatioParams, seed: number): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), std(p.goldSky ? "#4d382c" : "#3a343c", 0.78));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(box(24, 1.3, 0.35, std("#2b303a"), [0, 0.65, -7.8])); // rooftop railing wall

  // Distant lit city skyscraper silhouettes across night skyline
  for (const [bx, bz, bh, col] of [[-11, -18, 22, "#1c2538"], [-3.5, -20, 26, "#242c42"], [4.5, -19, 20, "#1c263b"], [11.5, -17, 24, "#282238"]] as const) {
    scene.add(box(5.2, bh, 5.2, std(col, 0.8), [bx, bh * 0.5 - 4, bz]));
    for (let wy = 3; wy < bh - 5; wy += 2.6) {
      scene.add(box(0.55, 0.55, 0.1, basic("#ffd870"), [bx - 0.9, wy, bz + 2.65], [0, 0, 0], false));
      scene.add(box(0.55, 0.55, 0.1, basic("#7ac6ff"), [bx + 0.9, wy, bz + 2.65], [0, 0, 0], false));
    }
  }
  // Overhead festoon party string bulbs (`y = 6.2`)
  for (const fx of [-6.0, -3.6, -1.2, 1.2, 3.6, 6.0]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), basic("#ffe682"));
    bulb.position.set(fx, 6.3 + Math.abs(fx) * 0.06, -5.2);
    scene.add(bulb);
  }

  // Round birthday cake with 18 glowing candles!
  const flames: THREE.Mesh[] = [];
  if (p.cakeVisible) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.2, 1.8, 18), std("#8a1e28"));
    tbl.position.set(0, 0.9, -1.2); scene.add(tbl);
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.95, 22), std("#f8f4ec"));
    cake.position.set(0, 2.28, -1.2); scene.add(cake);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(1.50, 1.50, 0.20, 22), std("#d94c68"));
    trim.position.set(0, 1.90, -1.2); scene.add(trim);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i < 12 ? 1.08 : 0.52;
      const ang = i < 12 ? (i / 12) * Math.PI * 2 : ((i - 12) / 6) * Math.PI * 2;
      const cx = Math.cos(ang) * r, cz = -1.2 + Math.sin(ang) * r;
      scene.add(box(0.08, 0.58, 0.08, std(i % 2 ? "#6ec6ff" : "#ffd257"), [cx, 3.04, cz]));
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), basic("#ffeb6e"));
      fl.position.set(cx, 3.38, cz); scene.add(fl);
      flames.push(fl);
    }
  }

  // Double-Size Ornate Gold & Crimson Coffin (`[0.3, 0.8, -1.8]`, width 7.4 studs — visually twice Silas's height!)
  let lidPivot: THREE.Group | null = null;
  if (p.coffinState && p.coffinState !== "none") {
    const goldM = new THREE.MeshStandardMaterial({ color: "#f5c236", roughness: 0.24, metalness: 0.72 });
    const crimM = std("#961c22", 0.55, 0.15);
    const cG = new THREE.Group();
    cG.position.set(0.3, 0.78, -1.8);
    cG.add(box(7.4, 0.98, 3.1, goldM, [0, 0.49, 0])); // heavy golden bottom casket (twice hero size!)
    cG.add(box(7.58, 0.18, 3.28, goldM, [0, 0.12, 0])); // lower stepped gold plinth mold
    for (const hx of [-2.8, 0, 2.8]) cG.add(box(0.55, 0.20, 0.20, goldM, [hx, 0.54, 1.60])); // brass carry handles
    cG.add(box(6.8, 0.65, 2.55, crimM, [0, 0.76, 0], [0, 0, 0], false)); // plush crimson velvet interior
    cG.add(box(1.15, 0.36, 1.85, std("#b5232b"), [2.5, 0.95, 0])); // tufted velvet pillow inside!

    lidPivot = new THREE.Group();
    lidPivot.position.set(0, 1.04, -1.52);
    lidPivot.add(box(7.4, 0.34, 3.1, crimM, [0, 0.18, 1.52]));
    lidPivot.add(box(7.6, 0.18, 3.28, goldM, [0, 0.06, 1.52])); // thick gold molding rim
    lidPivot.add(box(5.8, 0.08, 0.28, goldM, [0, 0.36, 1.52])); // long gold spine trim bar
    lidPivot.add(box(1.10, 0.12, 1.10, goldM, [0, 0.37, 1.52], [0, Math.PI / 4, 0])); // embossed golden crest plate
    lidPivot.add(box(0.65, 0.14, 0.65, basic("#ffd84a"), [0, 0.41, 1.52], [0, Math.PI / 4, 0], false)); // jewel centerpiece!
    if (p.coffinState === "open") lidPivot.rotation.x = -1.42;
    cG.add(lidPivot);
    scene.add(cG);
  }

  return [
    makeParticleVfx(scene, { count: 32, bounds: [18, 9, 14], centre: [0, 4.2, -2], color: p.goldSky ? "#ffe375" : "#ffd896", size: 0.08, riseSpeed: 0.05, emissive: true, seed }),
    {
      object: new THREE.Group(),
      update: (f) => {
        flames.forEach((fl, i) => fl.scale.setScalar(0.85 + 0.28 * Math.sin(f * 0.45 + i)));
        if (lidPivot && p.coffinState === "kickOpen") {
          const u = Math.min(1, f / 12);
          lidPivot.rotation.x = -(u * (2 - u)) * 1.45; // snappy dramatic kick-open!
        }
      },
    },
  ];
};

export type GoldenSkyParams = { mode?: "sky" | "plazaKneel" | "battle"; };

/** 6. Golden Sky Cloudscape, City Angel Kneeling Plaza & Battle Clouds + Swirling Embers */
export const buildGoldenSkyAscent = (scene: THREE.Scene, p: GoldenSkyParams, seed: number): Vfx[] => {
  if (p.mode === "plazaKneel") {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std("#a89b84", 0.85));
    fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
    scene.add(box(24, 0.06, 24, std("#b8ac98"), [0, 0.03, 0], [0, 0, 0], false));
    scene.add(box(3.6, 0.65, 1.4, std("#784824"), [3.6, 0.55, -2.5])); // park bench
    // Colorful park playground slide & lamp post silhouette (`ref4_sheet_02.jpg 40.5s`)
    scene.add(box(1.8, 3.2, 1.8, std("#d63a2f"), [5.4, 1.6, -7.2]));
    scene.add(box(2.2, 0.45, 2.6, std("#2e66b8"), [4.8, 3.2, -7.2], [0, 0, 0.45]));
    scene.add(box(0.24, 5.2, 0.24, std("#1f2630"), [-4.8, 2.6, -6.2]));
    const plamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), basic("#ffe682"));
    plamp.position.set(-4.8, 5.4, -6.2); scene.add(plamp);
    for (const [bx, bz, bh, col] of [[-11, -13, 18, "#4c5468"], [-2, -16, 22, "#59485a"], [9, -14, 17, "#425263"]] as const) {
      scene.add(box(6, bh, 6, std(col, 0.8), [bx, bh * 0.5, bz]));
    }
  } else {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std("#423026", 0.85));
    fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
    // Volumetric golden clouds tucked wide to outer horizon edges (`|x| >= 12.5`) so center halos & hoods remain unobstructed!
    const cldM = std("#f5cf78", 0.9);
    for (const [cx, cy, cz, sc] of [[-13.5, 11.5, -18, 2.0], [13.5, 12.0, -18, 2.1], [-12.0, 2.0, -13, 1.4], [12.0, 2.2, -13, 1.5]] as const) {
      const cl = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), cldM);
      cl.scale.set(1.8, 0.7, 1.1); cl.position.set(cx, cy, cz); scene.add(cl);
    }
    // Glowing golden coffin present in battle foreground right/left if fighting on rooftop
    if (p.mode === "battle") {
      scene.add(box(5.4, 0.9, 2.5, new THREE.MeshStandardMaterial({ color: "#f2c138", roughness: 0.25, metalness: 0.65 }), [-2.2, 0.45, -1.0]));
    }
  }
  return [makeParticleVfx(scene, { count: 44, bounds: [18, 12, 16], centre: [0, 4.8, -3], color: "#ffdf6b", size: 0.11, riseSpeed: 0.06, drift: 0.65, emissive: true, seed })];
};

export type ReaperMacroParams = { item: "hourglass" | "openBook"; };

/** 7. Upper-58% Crisp Macro Inserts ('hourglass' with Death's crimson eyes behind + 'openBook' AGE 18 / SILAS) */
export const buildReaperMacro = (scene: THREE.Scene, p: ReaperMacroParams, seed: number): Vfx[] => {
  if (p.item === "hourglass") {
    // Dark midnight backdrop + softly silhouetted looming cloak hood + sculpted almond crimson eyes behind upper glass!
    scene.add(box(16, 16, 0.5, basic("#07090f"), [0, 5, -5.4], [0, 0, 0], false));
    const hoodSil = std("#1c2233", 0.85);
    const hoodArch = new THREE.Mesh(new THREE.SphereGeometry(2.7, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hoodSil);
    hoodArch.position.set(0, 4.6, -3.9); hoodArch.scale.set(1.08, 1.30, 0.65); scene.add(hoodArch);
    const hoodFace = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.8, 18), basic("#030407"));
    hoodFace.position.set(0, 4.2, -3.95); scene.add(hoodFace);
    const eyeGlow = basic("#ff242c");
    const eyeCore = basic("#ff9e8a");
    for (const sx of [-1, 1] as const) {
      const eShape = new THREE.Shape();
      eShape.moveTo(-0.32, 0);
      eShape.quadraticCurveTo(0, 0.16, 0.32, 0.02);
      eShape.quadraticCurveTo(0, -0.10, -0.32, 0);
      const eGeo = new THREE.ShapeGeometry(eShape);
      const eMesh = new THREE.Mesh(eGeo, eyeGlow);
      eMesh.position.set(sx * 0.82, 4.82, -2.18);
      eMesh.rotation.z = -sx * 0.24;
      scene.add(eMesh);
      const cMesh = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), eyeCore);
      cMesh.position.set(sx * 0.78, 4.82, -2.16);
      scene.add(cMesh);
    }
    const hg = buildHourglassMesh(1.45);
    hg.group.position.set(0, 1.8, 0.0);
    scene.add(hg.group);
    return [
      makeParticleVfx(scene, { count: 24, bounds: [8, 7, 6], centre: [0, 4.2, -1], color: "#ffe37a", size: 0.07, riseSpeed: 0.04, emissive: true, seed }),
      { object: new THREE.Group(), update: (f) => hg.update(f) },
    ];
  } else {
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), std("#452b18", 0.7));
    desk.rotation.x = -Math.PI / 2; scene.add(desk);
    const bk = buildGoldenBookMesh(true);
    bk.scale.setScalar(1.45);
    bk.position.set(0, 0.15, -0.35);
    scene.add(bk);
    return [makeParticleVfx(scene, { count: 20, bounds: [8, 4, 8], centre: [0, 2.0, 0], color: "#ffe88c", size: 0.06, riseSpeed: 0.03, emissive: true, seed })];
  }
};
