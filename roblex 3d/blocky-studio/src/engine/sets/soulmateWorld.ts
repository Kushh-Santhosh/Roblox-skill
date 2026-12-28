// Hyper-detailed 3D sets, weather particles, and props for 'soulmate-stops':
//   - buildRainyTownStreet: wet reflective road, stone curbs, townhouses, cafe awning, streetlamps, trees,
//     flying frozen pigeons/birds, suspended 3D raindrops + puddle ripples, and wind-blown Lucy paper notes.
//   - buildMathClassroom: sunlit classroom, tall brick-facing windows, chalkboard + equations, desks, red apple, frozen chalk puff.
//   - buildOceanBeach: sandy golden summer beach / snowy frost-covered winter bench beach, turquoise foamy ocean shader,
//     sailboats, striped beach umbrellas, swooping seagulls, red winter scarf + fries carton on empty bench spot, falling snow.
//   - buildFestiveBuntingTown: colorful triangle bunting flags overhead, leafy town trees, candy shop window, yellow commuter bus,
//     2nd-floor brick townhouse with flower box, red curtains, and Lucy's glowing bedroom window signs.
//   - buildLucyBedroom: cozy warm wood bedroom, fairy string lights, bookcase, striped bed, taped wall notes,
//     window with bright red curtains, and wheelchair/armchair (or empty chair with scarf + beanie left behind).
import * as THREE from "three";
import { vfx, type Vfx } from "../vfx";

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

const brickTex = (a = "#984a3c", b = "#7d382c", mortar = "#cfc2b4") => {
  const t = ctex(`smBrick:${a}:${b}`, 512, 512, (g) => {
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

const SIGN_LABELS: Record<string, { lines: string[]; arrow?: "up" | "none"; soup?: boolean; heart?: boolean; redText?: boolean }> = {
  UP_HERE: { lines: ["UP HERE,", "LOUD BOY!"], arrow: "up" },
  LOOK_UP: { lines: ["LOOK", "UP!!!"], arrow: "up", redText: true },
  SOUP_TOO: { lines: ["I LIKE SOUP", "TOO!"], soup: true },
  RIGHT_HERE: { lines: ["I'M RIGHT", "HERE"], redText: true },
  HI_MILO: { lines: ["HI MILO!", "I'M LUCY"], redText: true },
  SORRY: { lines: ["SORRY I", "COULDN'T", "COME DOWN."], heart: true },
  WRONG_WAY: { lines: ["WRONG WAY,", "SILLY!"] },
  WAVING: { lines: ["I'M WAVING!", "LOOK!"], redText: true },
  SEE_YOU: { lines: ["SEE YOU", "TOMORROW?"] },
  DONT_GIVE_UP: { lines: ["DON'T", "GIVE UP!"], redText: true },
};

const lucySignTex = (key: string) =>
  ctex(`smSign:${key}`, 512, 360, (g) => {
    const spec = SIGN_LABELS[key] ?? SIGN_LABELS.UP_HERE;
    g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 512, 360);
    g.strokeStyle = "#d8d3c8"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 350);
    g.textAlign = "center"; g.textBaseline = "middle";
    const lines = spec.lines;
    const fsz = lines.length >= 3 ? 58 : lines.length === 2 ? 64 : 76;
    g.font = `900 ${fsz}px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`;
    const totalH = lines.length * (fsz * 1.15);
    const y0 = 180 - totalH * 0.5 + fsz * 0.55;
    lines.forEach((ln, i) => {
      g.fillStyle = spec.redText && i === lines.length - 1 ? "#d42228" : "#1c202a";
      g.fillText(ln, 256, y0 + i * fsz * 1.15);
    });
    if (spec.arrow === "up") {
      g.strokeStyle = "#d92a24"; g.lineWidth = 12; g.lineCap = "round";
      g.beginPath(); g.moveTo(462, 130); g.lineTo(462, 46); g.moveTo(438, 72); g.lineTo(462, 44); g.lineTo(486, 72); g.stroke();
    }
    if (spec.soup) {
      g.strokeStyle = "#d94c24"; g.lineWidth = 6;
      for (const sx of [78, 434]) {
        g.beginPath(); g.arc(sx, 286, 30, 0, Math.PI); g.stroke();
        g.beginPath(); g.moveTo(sx - 12, 244); g.lineTo(sx - 12, 266); g.moveTo(sx, 240); g.lineTo(sx, 266); g.moveTo(sx + 12, 244); g.lineTo(sx + 12, 266); g.stroke();
      }
    }
    if (spec.heart) {
      g.fillStyle = "#d62834";
      g.beginPath();
      g.moveTo(458, 294);
      g.bezierCurveTo(430, 266, 430, 238, 458, 254);
      g.bezierCurveTo(486, 238, 486, 266, 458, 294);
      g.fill();
    }
  });

const chalkTex = () =>
  ctex("sm:chalkboard", 512, 300, (g) => {
    g.fillStyle = "#224a38"; g.fillRect(0, 0, 512, 300);
    g.strokeStyle = "rgba(255,255,255,0.65)"; g.lineWidth = 4;
    g.font = "bold 34px sans-serif"; g.fillStyle = "rgba(245,250,245,0.88)";
    g.fillText("MATHS", 195, 52);
    g.font = "bold 28px sans-serif";
    g.fillText("7 x 8 = 56", 42, 118);
    g.fillText("2x + 5 = 17", 42, 174);
    g.fillText("BE QUIET!", 310, 120);
    g.fillText("a² + b² = c²", 275, 224);
    g.beginPath(); g.moveTo(290, 260); g.lineTo(445, 260); g.lineTo(445, 195); g.closePath(); g.stroke();
  });

// -------------------- Custom Props Attached to Actors --------------------

export const buildUmbrellaProp = (color = "#d63228") => {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.2, 8), std("#22262e", 0.3, 0.7));
  shaft.position.y = 1.5; g.add(shaft);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.55, 8), std("#6b3f20"));
  handle.position.y = -0.1; g.add(handle);
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 0.95, 10, 1, false),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide }),
  );
  canopy.position.y = 2.95; canopy.castShadow = true; g.add(canopy);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.32, 8), std("#cfd4dc", 0.3, 0.7));
  ferrule.position.y = 3.50; g.add(ferrule);
  return g;
};

export const buildWinterScarfProp = (color = "#d93a28", spotted = false) => {
  const g = new THREE.Group();
  const mat = std(color, 0.88);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.34, 18), mat);
  collar.position.set(0, 3.92, 0); g.add(collar);
  // Hanging soft fringed scarf tails on front of torso
  const t1 = box(0.38, 1.25, 0.14, mat, [-0.26, 3.30, 0.56], [0.04, 0, 0.08]);
  const t2 = box(0.34, 1.05, 0.14, mat, [0.22, 3.38, 0.55], [0.04, 0, -0.06]);
  g.add(t1, t2);
  if (spotted) {
    const dotM = std("#ffffff", 0.7);
    for (const [dx, dy, dz] of [[-0.26, 3.60, 0.64], [-0.26, 3.15, 0.64], [0.22, 3.55, 0.63], [0.22, 3.15, 0.63]] as const) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), dotM);
      d.position.set(dx, dy, dz); g.add(d);
    }
  }
  return g;
};

export const buildFriesCartonProp = () => {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.58, 10), std("#f4f2ec", 0.75));
  cup.position.y = 0.29; g.add(cup);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.28, 0.12, 10), std("#e0382e", 0.65));
  rim.position.y = 0.24; g.add(rim);
  const fryM = std("#f5c238", 0.55);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const f = box(0.075, 0.42, 0.075, fryM, [Math.cos(a) * 0.11, 0.62 + (i % 3) * 0.04, Math.sin(a) * 0.11], [Math.sin(a) * 0.18, a, Math.cos(a) * 0.18]);
    g.add(f);
  }
  return g;
};

export const buildLucySignMesh = (textId = "UP_HERE", scale = 1.0) => {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: lucySignTex(textId), fog: false, side: THREE.DoubleSide });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.35 * scale, 1.65 * scale), mat);
  card.castShadow = true;
  g.add(card);
  return g;
};

export const buildSeagull = (wingSpread = true, facingYaw = 0) => {
  const g = new THREE.Group();
  const wM = std("#f4f6fa", 0.72), tipM = std("#2b323d", 0.75), bkM = std("#f29d22", 0.5);
  // Plump oval white gull body & head
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), wM);
  body.scale.set(0.85, 0.78, 1.45); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), wM);
  head.position.set(0, 0.28, 0.36); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), bkM);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.26, 0.58); g.add(beak);
  const eyeM = std("#111");
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeM);
    e.position.set(sx * 0.12, 0.32, 0.48); g.add(e);
  }
  if (wingSpread) {
    for (const sx of [-1, 1]) {
      g.add(box(1.15, 0.08, 0.42, wM, [sx * 0.65, 0.18, 0], [0.06, 0, sx * 0.28]));
      g.add(box(0.45, 0.08, 0.36, tipM, [sx * 1.32, 0.36, -0.02], [0.06, 0, sx * 0.42]));
    }
  } else {
    for (const sx of [-1, 1]) g.add(box(0.08, 0.28, 0.55, std("#dce2eb"), [sx * 0.24, 0.04, -0.05]));
    for (const sx of [-1, 1]) g.add(box(0.05, 0.28, 0.05, bkM, [sx * 0.10, -0.26, 0]));
  }
  g.rotation.y = facingYaw;
  return g;
};

const addLeafyTree = (scene: THREE.Scene, x: number, z: number, s = 1.0) => {
  scene.add(box(0.65 * s, 3.2 * s, 0.65 * s, std("#5b3a22"), [x, 1.6 * s, z]));
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * s, 0), std("#3d7d36"));
  c1.position.set(x, 4.4 * s, z); c1.castShadow = true; scene.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * s, 0), std("#529944"));
  c2.position.set(x + 0.7 * s, 5.2 * s, z + 0.4 * s); c2.castShadow = true; scene.add(c2);
};

// -------------------- 5 Rich 3D Environments --------------------

export type RainyTownParams = {
  frozen?: boolean;
  freezeAt?: number;
  scatteredPapers?: boolean;
  rainDensity?: number;
  heldDroplet?: [number, number, number];
  heroCrystalDrop?: [number, number, number];
  zoomCrystalDrop?: boolean;
  splashAt?: [number, number];
  townhouseBehind?: boolean;
  fallingSinglePaper?: boolean;
  swirlBurst?: boolean;
  povNote?: boolean;
};

/** 1. Rain-soaked European Town Street + Frosted Raindrops + Puddle Ripples + Townhouses + Trees + Frozen Birds + Wind Papers */
export const buildRainyTownStreet = (scene: THREE.Scene, p: RainyTownParams, seed: number): Vfx[] => {
  // Glossy rain-wet dark asphalt road + smooth concrete curbs & stone sidewalks
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), std("#262b34", 0.22, 0.28));
  road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
  for (let lz = -30; lz <= 22; lz += 4.2) {
    scene.add(box(0.28, 0.04, 2.1, std("#c8ced8"), [0, 0.02, lz], [0, 0, 0], false));
  }
  for (const sx of [-1, 1]) {
    scene.add(box(14, 0.26, 90, std("#686f7c", 0.55), [sx * 12.2, 0.13, -6]));
    // Wrought-iron streetlamps casting warm puddles of light!
    for (const lz of [-2, -14, -26]) {
      scene.add(box(0.22, 6.4, 0.22, std("#1b1f27"), [sx * 6.4, 3.2, lz]));
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), basic("#ffe694"));
      gl.position.set(sx * 6.4, 6.5, lz); scene.add(gl);
    }
  }

  // Row of colorful brick/stucco townhouses + pitched roofs + glowing windows + blue cafe awning
  const houses: [number, number, number, string, string, boolean][] = [
    [-9.8, -4, 9.5, "#d8cfc2", "#3a4559", true],
    [-10.2, -15, 11.0, "#a84a3d", "#2c3442", false],
    [-9.8, -26, 10.0, "#637994", "#28303e", false],
    [9.8, -4, 10.5, "#9c4738", "#353e4d", false],
    [10.2, -15, 12.0, "#d4c3aa", "#2d3847", false],
    [9.8, -26, 10.0, "#4a637c", "#2b323e", false],
  ];
  const brkMat = new THREE.MeshStandardMaterial({ map: brickTex("#913d30", "#6e2a20"), roughness: 0.82 });
  for (const [hx, hz, hh, col, roofCol, isCafe] of houses) {
    scene.add(box(7.4, hh, 8.8, col === "#9c4738" ? brkMat : std(col, 0.82), [hx, hh * 0.5, hz]));
    scene.add(box(8.0, 1.8, 9.2, std(roofCol), [hx, hh + 0.85, hz])); // slate roof cornice
    const fx = hx < 0 ? hx + 3.74 : hx - 3.74;
    for (const wy of [3.2, 6.4]) {
      if (wy < hh - 1.2) {
        for (const wz of [hz - 1.9, hz + 1.9]) {
          scene.add(box(0.14, 1.9, 1.5, basic("#ffd87a"), [fx, wy, wz], [0, 0, 0], false));
        }
      }
    }
    if (isCafe) {
      // Bright CAFE storefront with blue-white awning, double doors & crisp CAFE signage (`t_05.5`)
      scene.add(box(2.4, 0.50, 7.6, std("#2474b8"), [fx + 1.0, 4.1, hz], [0, 0, -0.32]));
      scene.add(box(0.20, 3.4, 3.2, basic("#eaf6ff"), [fx, 1.85, hz], [0, 0, 0], false));
      scene.add(box(0.24, 3.1, 1.8, std("#1f4e78"), [fx + 0.04, 1.65, hz], [0, 0, 0], false));
      const cTex = ctex("sm:cafeSign", 256, 96, (g) => {
        g.fillStyle = "#1c62a4"; g.fillRect(0, 0, 256, 96);
        g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.strokeRect(4, 4, 248, 88);
        g.fillStyle = "#ffffff"; g.font = "900 54px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("CAFE", 128, 48);
      });
      const cSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.90), new THREE.MeshBasicMaterial({ map: cTex, fog: false }));
      cSign.rotation.y = Math.PI / 2;
      cSign.position.set(fx + 0.16, 5.35, hz + 2.2);
      scene.add(cSign);
    }
  }
  for (const [tx, tz] of [[-6.8, -9.5], [6.8, -9.5], [-6.8, -20.5], [6.8, -20.5]] as const) addLeafyTree(scene, tx, tz, 1.15);

  // Animated or frozen overhead birds (gliding until `p.freezeAt`, locking mid-flap high above characters!)
  const b1 = buildSeagull(true, 0.35); b1.position.set(-4.2, 10.6, -12); scene.add(b1);
  const b2 = buildSeagull(true, -0.45); b2.position.set(4.4, 11.2, -15); scene.add(b2);

  // Translucent raindrops: crisp small spherical water beads (`r=0.042, 12x10`) or pouring streaks until `p.freezeAt`
  const drops: { m: THREE.Mesh; bx: number; by: number; bz: number; sp: number; fg: boolean }[] = [];
  const cnt = p.rainDensity ?? 150;
  const dropM = new THREE.MeshStandardMaterial({ color: "#d6edff", roughness: 0.08, metalness: 0.18, transparent: true, opacity: 0.72 });
  const rGeo = new THREE.SphereGeometry(0.042, 12, 10);
  let s = seed + 404;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < cnt; i++) {
    const fg = i < 24 && !p.frozen;
    const bx = fg ? -2.2 + rnd() * 2.2 : (rnd() - 0.5) * 14.5;
    const by = 0.6 + rnd() * 9.5;
    let bz = fg ? 0.5 + rnd() * 2.1 : -15 + rnd() * 14.8; // never spawn background drops in camera lens path (z > -0.2)!
    if (p.frozen && bz > -0.4) bz = -1.2 - rnd() * 10;
    const m = new THREE.Mesh(rGeo, dropM);
    m.position.set(bx, by, bz);
    if (p.frozen) m.scale.set(1.1, 1.3, 1.1);
    else m.scale.set(0.65, 6.8, 0.65);
    scene.add(m);
    drops.push({ m, bx, by, bz, sp: 0.65 + rnd() * 0.40, fg });
  }
  // Concentric circular raindrop ripples on wet dark asphalt!
  const ripM = basic("#98bcd8");
  for (let r = 0; r < 16; r++) {
    const rx = (rnd() - 0.5) * 10.5, rz = -12 + rnd() * 16;
    const rad = 0.22 + rnd() * 0.42;
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + 0.045, 20), ripM);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(rx, 0.03, rz);
    scene.add(ring);
  }

  // Delicate miniature splash beads & concentric ring beneath mid-air jumping pedestrian (`t_04.0`!)
  const splashGrp = new THREE.Group();
  if (p.splashAt) {
    const [sx, sz] = p.splashAt;
    const splashMat = new THREE.MeshStandardMaterial({ color: "#cde8ff", roughness: 0.10, transparent: true, opacity: 0.78 });
    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI * 2 + rnd() * 0.3;
      const dist = 0.22 + rnd() * 0.95;
      const sb = new THREE.Mesh(rGeo, splashMat);
      sb.scale.setScalar(0.55 + rnd() * 0.45);
      sb.position.set(sx + Math.cos(ang) * dist, 0.06 + rnd() * 0.36, sz + Math.sin(ang) * dist);
      splashGrp.add(sb);
    }
    const sRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.51, 22), ripM);
    sRing.rotation.x = -Math.PI / 2; sRing.position.set(sx, 0.035, sz); splashGrp.add(sRing);
    scene.add(splashGrp);
  }

  // Optional delicate crystal droplet near gloved hand (`02_only_two_move`) or large translucent teardrop (`03b_never_seen_her`)
  let orbRef: THREE.Mesh | null = null;
  if (p.heldDroplet) {
    const orbMat = new THREE.MeshStandardMaterial({ color: "#dff2ff", roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.84 });
    orbRef = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), orbMat);
    orbRef.scale.set(1.0, 1.18, 1.0);
    orbRef.position.set(...p.heldDroplet);
    scene.add(orbRef);
  }
  let bigDropGrp: THREE.Group | null = null;
  if (p.heroCrystalDrop) {
    const orbMat = new THREE.MeshStandardMaterial({ color: "#dff2ff", roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.80 });
    bigDropGrp = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), orbMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 20), orbMat);
    tip.position.y = 0.35;
    bigDropGrp.add(bulb, tip);
    bigDropGrp.position.set(...p.heroCrystalDrop);
    scene.add(bigDropGrp);
  }

  // Optional terracotta townhouse right behind Milo for the climax wind burst & street shouting (`#57..#66`)
  if (p.townhouseBehind) {
    const brk = new THREE.MeshStandardMaterial({ map: brickTex("#a86a5e", "#8f554a"), roughness: 0.78 });
    scene.add(box(18, 15, 6, brk, [0, 7.5, -7.2]));
    scene.add(box(18.6, 0.45, 6.4, std("#dcd6cc"), [0, 14.8, -7.2]));
    scene.add(box(2.2, 4.2, 0.28, std("#2e5846"), [-3.6, 2.1, -4.15]));
    scene.add(box(3.4, 2.6, 0.25, std("#5f748c"), [3.4, 2.5, -4.15]));
    scene.add(box(5.2, 4.4, 0.4, basic("#26222e"), [0, 8.4, -4.22], [0, 0, 0], false));
    scene.add(box(5.6, 0.30, 0.65, std("#f4f2ec"), [0, 6.15, -4.00]));
    scene.add(box(5.0, 4.2, 0.2, std("#e8b89a"), [0, 8.4, -4.45]));
    const cMat = std("#d93224", 0.72);
    scene.add(box(0.85, 4.2, 0.18, cMat, [-2.08, 8.4, -4.16]));
    scene.add(box(0.85, 4.2, 0.18, cMat, [2.08, 8.4, -4.16]));
  }

  // Single fluttering `"UP HERE, LOUD BOY!"` paper dropping right onto Milo's sneakers (`#59..#61`)
  let singleDropPaper: THREE.Group | null = null;
  if (p.fallingSinglePaper) {
    singleDropPaper = buildLucySignMesh("UP_HERE", 0.72);
    singleDropPaper.rotation.x = -Math.PI / 2;
    singleDropPaper.position.set(0.0, 4.2, 1.45);
    scene.add(singleDropPaper);
  }

  // Hero POV trembling close-up holding `"SORRY I COULDN'T COME DOWN. ❤️"` (`#67`)
  if (p.povNote) {
    const noteCard = buildLucySignMesh("SORRY", 0.88);
    noteCard.position.set(0, 3.15, 1.85);
    scene.add(noteCard);
    const gloveM = std("#f6c724", 0.6);
    scene.add(box(0.32, 0.34, 0.30, gloveM, [-1.14, 2.56, 1.92], [0, 0, -0.12]));
    scene.add(box(0.32, 0.34, 0.30, gloveM, [1.14, 2.56, 1.92], [0, 0, 0.12]));
  }

  // Wind-swept torn Lucy paper posters scattered along road & sidewalk + dramatic 26-sheet 2nd-floor window swirl burst (`#63..#66`)!
  const swirlPapers: { m: THREE.Object3D; bx: number; by: number; bz: number; rot: number; vx: number; vy: number }[] = [];
  if (p.scatteredPapers || p.swirlBurst) {
    const scatteredList: [string, number, number, number, number][] = [
      ["UP_HERE", 0.75, 1.55, -0.05, 0.70],
      ["SORRY", -1.65, 2.25, 0.08, 0.80],
      ["HI_MILO", 2.25, -0.7, -0.35, 0.70],
      ["SOUP_TOO", -2.55, -1.6, 0.42, 0.72],
      ["RIGHT_HERE", 1.25, -3.6, -0.22, 0.72],
      ["UP_HERE", -1.85, -5.2, 0.58, 0.68],
      ["HI_MILO", -4.2, -3.2, -0.62, 0.68],
      ["LOOK_UP", 3.4, -2.4, 0.30, 0.68],
      ["SEE_YOU", -0.2, -2.3, 0.18, 0.68],
      ["DONT_GIVE_UP", 3.2, 0.9, -0.45, 0.70],
      ["SOUP_TOO", -3.3, 0.6, 0.25, 0.68],
      ["HI_MILO", 1.1, 3.3, -0.18, 0.68],
    ];
    for (const [id, px, pz, ry, sc] of scatteredList) {
      const m = buildLucySignMesh(id, sc);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = ry;
      m.position.set(px, 0.045, pz);
      scene.add(m);
    }
    const burstIds = ["HI_MILO", "UP_HERE", "SOUP_TOO", "LOOK_UP", "DONT_GIVE_UP", "SEE_YOU", "RIGHT_HERE"];
    const bCount = p.swirlBurst ? 24 : 2;
    for (let i = 0; i < bCount; i++) {
      const fp = p.swirlBurst ? buildLucySignMesh(burstIds[i % burstIds.length], 0.52 + (i % 3) * 0.08) : box(0.95, 0.02, 0.7, basic("#f2efe8"), [0, 0, 0]);
      const bx = p.swirlBurst ? -3.4 + (i % 7) * 1.15 : -2.2 + i * 4.4;
      const by = p.swirlBurst ? 7.8 - (i % 5) * 1.15 : 2.2 + i * 0.7;
      const bz = p.swirlBurst ? -3.6 + (i % 6) * 0.95 : -5.8 - i * 1.4;
      fp.position.set(bx, by, bz);
      fp.rotation.set(0.35 + (i % 4) * 0.25, (i * 0.6) % Math.PI, 0.25 * (i % 2 ? 1 : -1));
      scene.add(fp);
      swirlPapers.push({ m: fp, bx, by, bz, rot: i, vx: (i % 2 ? 1 : -1) * 0.8, vy: p.swirlBurst ? 0.095 : 0 });
    }
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      const fLock = p.freezeAt;
      const isFrozenNow = Boolean(p.frozen) || (fLock !== undefined && f >= fLock);
      const effF = isFrozenNow ? (fLock ?? 0) : f;
      if (!p.frozen) {
        for (const d of drops) {
          const y = ((d.by - effF * d.sp) % 9.5 + 9.5) % 9.5 + 0.5;
          d.m.position.y = y;
          if (d.fg) d.m.visible = !isFrozenNow; // hide lens-close fg streaks once camera pulls back & freezes!
          if (isFrozenNow) d.m.scale.set(1.1, 1.3, 1.1);
          else d.m.scale.set(0.65, 6.8, 0.65);
        }
        b1.position.x = -4.2 + Math.min(effF * 0.018, 2.2);
        b2.position.x = 4.4 - Math.min(effF * 0.018, 2.0);
        b1.rotation.z = Math.sin(effF * 0.28) * 0.14;
        b2.rotation.z = -Math.sin(effF * 0.28) * 0.14;
      }
      if (orbRef && p.heldDroplet) {
        orbRef.position.y = p.heldDroplet[1] + Math.sin(f * 0.12) * 0.06;
      }
      if (bigDropGrp && p.heroCrystalDrop && p.zoomCrystalDrop) {
        const u = Math.min(1, f / 56);
        bigDropGrp.position.z = p.heroCrystalDrop[2] + u * 2.2;
        bigDropGrp.scale.setScalar(0.85 + u * 0.55);
      }
      if (singleDropPaper) {
        const u = Math.min(1, f / 34);
        singleDropPaper.position.y = 3.8 * (1 - u) + 0.045;
        singleDropPaper.position.x = Math.sin(f * 0.16) * (1 - u) * 0.6;
        singleDropPaper.rotation.z = Math.sin(f * 0.14) * (1 - u) * 0.5;
      }
      if (p.splashAt) {
        splashGrp.visible = isFrozenNow;
      }
      swirlPapers.forEach((sp, i) => {
        sp.m.position.x = sp.bx + Math.sin(f * 0.09 + i) * 1.1;
        sp.m.position.y = p.swirlBurst ? Math.max(0.15, sp.by - f * sp.vy) : 0.8 + Math.abs(Math.sin(f * 0.08 + i)) * 1.5;
        sp.m.rotation.z = f * 0.07 + sp.rot;
      });
    },
  }];
};

/** 2. Sunlit School Math Classroom + Green Chalkboard + Red Apple + Desks + Frozen Chalk Puff */
export const buildMathClassroom = (scene: THREE.Scene, p: { frozen?: boolean; droppingChalk?: boolean }): Vfx[] => {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), std("#b88856", 0.68));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  scene.add(box(28, 13, 0.6, std("#e8e4da"), [0, 6.5, -5.5])); // front chalkboard wall
  scene.add(box(0.6, 13, 24, std("#dfd9cd"), [-8.5, 6.5, 0]));
  scene.add(box(0.6, 13, 24, std("#dfd9cd"), [8.5, 6.5, 0]));
  scene.add(box(0.4, 7.0, 9.5, basic("#c8e2f5"), [8.3, 6.4, -1.0], [0, 0, 0], false));
  // Chalkboard + wooden tray + math formulas
  scene.add(box(10.6, 5.4, 0.25, std("#6b4428"), [0, 5.5, -5.18]));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 4.9), new THREE.MeshBasicMaterial({ map: chalkTex(), fog: false }));
  board.position.set(0, 5.5, -5.03); scene.add(board);
  // Teacher desk & glossy red apple + student wooden desks cleanly forward of seated kids (`z = -0.55`)
  scene.add(box(4.2, 1.8, 2.0, std("#784d2a"), [2.8, 0.9, -2.5]));
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), std("#d42422", 0.25));
  apple.position.set(3.4, 2.02, -2.2); scene.add(apple);
  for (const [dx, dz] of [[-1.65, -0.55], [1.65, -0.55]] as const) {
    scene.add(box(2.0, 1.25, 1.15, std("#c49662"), [dx, 0.62, dz]));
    scene.add(box(0.95, 0.04, 0.75, basic("#f7f5f0"), [dx, 1.27, dz], [0, 0.08, 0], false));
  }
  const cMat = std("#f5f8fc", 0.9);
  for (const [cx, cy, cz, r] of [[-0.2, 3.6, -2.2, 0.14], [0.25, 3.85, -2.0, 0.10], [-0.45, 3.4, -2.3, 0.12], [0.42, 3.55, -2.1, 0.09], [0.1, 4.1, -2.2, 0.11]] as const) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cMat);
    m.position.set(cx, cy, cz); scene.add(m);
  }
  // Chalk tumbling down onto floor for chalk->fry beach transition (#9B -> #10)
  let dropChalk: THREE.Mesh | null = null;
  if (p.droppingChalk) {
    dropChalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), basic("#f2d06b"));
    dropChalk.position.set(0.2, 2.2, -1.5);
    scene.add(dropChalk);
  }
  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (dropChalk) {
        const u = Math.min(1, f / 22);
        dropChalk.position.y = 2.4 * (1 - u) + 0.08;
        dropChalk.rotation.z = u * 1.45;
      }
    },
  }];
};

export type OceanBeachParams = {
  winter?: boolean;
  seagulls?: boolean;
  grandmaScarfOnBench?: boolean;
  benchInSummer?: boolean;
  fryOnSand?: boolean;
  beeBetween?: boolean;
  wrestlingGull?: boolean;
  gullOnBench?: boolean;
  gullFlyingUp?: boolean;
  handOnScarf?: boolean;
};

/** 3. Golden Sunny Ocean Beach OR Snowy Winter Ocean Bench + Beach Match-Cuts + Gulls + Snow */
export const buildOceanBeach = (scene: THREE.Scene, p: OceanBeachParams, seed: number): Vfx[] => {
  const sandCol = p.winter ? "#e8edf5" : "#e6cf98";
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), std(sandCol, 0.88));
  sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; sand.position.set(0, 0, 14); scene.add(sand);

  scene.add(box(80, 0.06, 1.6, std(p.winter ? "#d6e2ed" : "#f2f8fa"), [0, 0.04, -7.8], [0, 0, 0], false));
  const sea = vfx.get("water")({
    size: [90, 60], pos: [0, 0.02, -36],
    deep: p.winter ? "#6c87a0" : "#228fa6",
    light: p.winter ? "#8fa8bf" : "#4ec0d4",
    line: p.winter ? "#dce8f2" : "#e8fcff",
    foamAmount: p.winter ? 0.06 : 0.18,
  }, seed);
  scene.add(sea.object);

  if (!p.winter) {
    for (const [bx, bz, c1] of [[-5.2, 2.2, "#e03a32"], [5.8, -1.4, "#2476c8"]] as const) {
      scene.add(box(0.16, 4.6, 0.16, std("#b08652"), [bx, 2.3, bz]));
      const um = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.15, 10), std(c1, 0.65));
      um.position.set(bx, 4.7, bz); um.castShadow = true; scene.add(um);
    }
    for (const [sx, sz, sCol] of [[-9.5, -18, "#e63b2e"], [7.5, -22, "#f0bd34"]] as const) {
      scene.add(box(2.2, 0.5, 0.9, std("#f2efe8"), [sx, 0.28, sz]));
      scene.add(box(0.12, 3.0, 0.12, std("#6e4624"), [sx, 1.8, sz]));
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.5, 3), std(sCol, 0.7));
      sail.position.set(sx, 2.0, sz); sail.scale.set(0.25, 1, 1.1); scene.add(sail);
    }
    if (p.fryOnSand) {
      scene.add(box(0.14, 0.12, 0.55, std("#f5c238"), [0, 0.08, -0.5], [0, 0.35, 0]));
    }
    if (p.beeBetween) {
      const bee = new THREE.Group();
      bee.add(box(0.36, 0.24, 0.44, std("#f5c624"), [0, 0, 0]));
      bee.add(box(0.38, 0.25, 0.10, std("#181a20"), [0, 0, 0.10]));
      bee.add(box(0.38, 0.25, 0.10, std("#181a20"), [0, 0, -0.08]));
      bee.add(box(0.06, 0.06, 0.05, std("#181a20"), [-0.09, 0.04, 0.22]));
      bee.add(box(0.06, 0.06, 0.05, std("#181a20"), [0.09, 0.04, 0.22]));
      bee.add(box(0.34, 0.03, 0.22, basic("#ffffff"), [-0.28, 0.14, 0], [0, 0, 0.32]));
      bee.add(box(0.34, 0.03, 0.22, basic("#ffffff"), [0.28, 0.14, 0], [0, 0, -0.32]));
      bee.position.set(0, 4.18, -0.35); scene.add(bee);
    }
    if (p.wrestlingGull) {
      const wg = buildSeagull(true, -0.4);
      wg.scale.setScalar(1.35);
      wg.position.set(-0.25, 4.25, 0.45);
      scene.add(wg);
    } else if (p.seagulls !== false) {
      const g1 = buildSeagull(true, 0.3); g1.position.set(-2.8, 7.6, -2.2); scene.add(g1);
      const g2 = buildSeagull(true, -0.4); g2.position.set(3.0, 8.2, -4.4); scene.add(g2);
    }
  }

  let gullMover: THREE.Group | null = null;
  if (p.winter || p.benchInSummer) {
    // Wooden beach bench (7.8u wide) + Grandma's iconic fringed red scarf & fries cup (`winter` OR `benchInSummer`!)
    const wood = std("#915b2c", 0.72), legM = std("#1f232b", 0.5);
    scene.add(box(7.8, 0.22, 1.55, wood, [0, 1.12, -2.0]));
    scene.add(box(7.8, 1.25, 0.20, wood, [0, 2.08, -2.72]));
    for (const lx of [-3.3, 3.3]) scene.add(box(0.22, 1.12, 1.45, legM, [lx, 0.56, -2.0]));

    if (p.grandmaScarfOnBench) {
      const scf = std("#e03c28", 0.85);
      scene.add(box(0.75, 0.18, 1.55, scf, [-1.05, 1.28, -2.02]));
      scene.add(box(0.75, 0.95, 0.16, scf, [-1.05, 0.82, -1.26]));
      for (let fi = -2; fi <= 2; fi++) {
        scene.add(box(0.08, 0.22, 0.08, std("#f4f2ec"), [-1.05 + fi * 0.14, 0.24, -1.26], [0, 0, 0], false));
      }
      const fr = buildFriesCartonProp();
      fr.position.set(p.handOnScarf ? 0.32 : -0.25, 1.24, -1.85); fr.scale.setScalar(1.05); scene.add(fr);
    }
    if (p.handOnScarf) {
      // Grandpa's warm hand & brown sleeve reaching gently onto Grandma's red scarf on sunny bench (#53)
      const skin = std("#ecc2a8", 0.72), coat = std("#8a5d3b", 0.78);
      scene.add(box(0.42, 0.24, 0.38, skin, [-0.62, 1.38, -1.78]));
      scene.add(box(0.55, 0.32, 0.46, coat, [-0.14, 1.42, -1.82], [0, -0.1, 0]));
    }
    if (p.gullOnBench) {
      gullMover = buildSeagull(false, 1.25);
      gullMover.scale.setScalar(1.30);
      gullMover.position.set(-2.45, 1.65, -1.85);
      scene.add(gullMover);
    } else if (p.gullFlyingUp) {
      gullMover = buildSeagull(true, 0.25);
      gullMover.scale.setScalar(1.35);
      gullMover.position.set(-2.0, 3.2, -1.5);
      scene.add(gullMover);
    } else if (p.seagulls && p.winter) {
      gullMover = buildSeagull(false, 0.55);
      gullMover.scale.setScalar(1.45);
      gullMover.position.set(-2.6, 0.52, -0.5);
      scene.add(gullMover);
    }
  }

  const flakes: { m: THREE.Mesh; bx: number; by: number; bz: number; sp: number }[] = [];
  if (p.winter) {
    const flM = basic("#ffffff");
    const flGeo = new THREE.SphereGeometry(0.085, 6, 6);
    let s = seed + 303;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 95; i++) {
      const bx = (rnd() - 0.5) * 18, by = 0.4 + rnd() * 9.5, bz = -9 + rnd() * 16;
      const m = new THREE.Mesh(flGeo, flM);
      m.position.set(bx, by, bz); m.scale.setScalar(0.55 + rnd() * 0.85);
      scene.add(m);
      flakes.push({ m, bx, by, bz, sp: 0.04 + rnd() * 0.04 });
    }
  }

  return [
    sea,
    {
      object: new THREE.Group(),
      update: (f) => {
        flakes.forEach((fl, i) => {
          fl.m.position.y = ((fl.by - f * fl.sp) % 9.5 + 9.5) % 9.5 + 0.3;
          fl.m.position.x = fl.bx + Math.sin(f * 0.05 + i) * 0.4;
        });
        if (gullMover) {
          if (p.gullOnBench) {
            const hop = Math.min(1, f / 36);
            gullMover.position.x = -2.35 + hop * 1.15;
            gullMover.position.y = 1.65 + Math.abs(Math.sin(f * 0.25)) * 0.14;
          } else if (p.gullFlyingUp) {
            gullMover.position.x = -2.0 + f * 0.11;
            gullMover.position.y = 3.2 + f * 0.24;
            gullMover.rotation.z = Math.sin(f * 0.42) * 0.22;
          } else if (p.winter) {
            const hop = Math.min(1, f / 32);
            gullMover.position.x = -2.6 + hop * 1.15;
            gullMover.position.y = 0.52 + Math.abs(Math.sin(f * 0.22)) * 0.12;
          }
        }
      },
    },
  ];
};

export type FestiveTownParams = {
  mode?: "street" | "shopWindow" | "bus" | "busInside" | "houseOutside";
  curtains?: "open" | "closing" | "closed" | "closingAnim" | "billowing" | "emptyWind";
  curtainStartF?: number;
  windowSign?: "none" | "UP_HERE" | "LOOK_UP" | "RIGHT_HERE" | "I_MIL";
  skyGullsOnly?: boolean;
  scatteredPapers?: boolean;
};

/** 4. Sunny Bunting Town Street + Sky Gulls + Shop Window + Yellow Bus Interior + 2nd-Floor Brick House w/ Billowing/Closing Curtains */
export const buildFestiveBuntingTown = (scene: THREE.Scene, p: FestiveTownParams, _seed: number): Vfx[] => {
  if (p.skyGullsOnly) {
    // Upward shot matching #21: sunny bunting pennants + 5 gulls soaring overhead!
    const flagCols = ["#e83a30", "#f2c438", "#3886e0", "#42b868", "#f0689a"];
    scene.add(box(16, 0.06, 0.06, std("#222"), [0, 8.2, -4]));
    for (let fi = 0; fi < 10; fi++) {
      const flg = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.78, 3), basic(flagCols[fi % flagCols.length]));
      flg.rotation.x = Math.PI; flg.position.set(-6.0 + fi * 1.35, 7.8, -4); scene.add(flg);
    }
    const gulls: THREE.Group[] = [];
    for (const [gx, gy, gz, sc] of [[0, 9.8, -5, 1.3], [-3.2, 11.2, -10, 1.0], [3.1, 11.6, -12, 1.0], [-1.5, 12.8, -16, 0.9], [2.4, 13.4, -18, 0.85]] as const) {
      const g = buildSeagull(true, 0); g.scale.setScalar(sc); g.position.set(gx, gy, gz); scene.add(g); gulls.push(g);
    }
    return [{ object: new THREE.Group(), update: (f) => { gulls.forEach((g, i) => { g.position.y += Math.sin(f * 0.25 + i) * 0.015; }); } }];
  }

  const rd = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), std("#5b6370", 0.78));
  rd.rotation.x = -Math.PI / 2; rd.receiveShadow = true; scene.add(rd);
  for (let lz = -34; lz <= 18; lz += 4.5) scene.add(box(0.30, 0.04, 2.2, std("#eceef2"), [0, 0.02, lz], [0, 0, 0], false));
  for (const sx of [-1, 1]) scene.add(box(14, 0.25, 90, std("#aeb4bf", 0.72), [sx * 12.2, 0.12, -8]));

  let leftC: THREE.Group | null = null, rightC: THREE.Group | null = null;
  if (p.mode === "shopWindow") {
    scene.add(box(16, 13, 3, std("#e8dfc8"), [0, 6.5, -5.2]));
    scene.add(box(8.8, 5.4, 0.2, basic("#fff3da"), [0, 3.8, -3.55], [0, 0, 0], false));
    for (const mx of [-4.2, -1.4, 1.4, 4.2]) scene.add(box(0.16, 5.4, 0.26, std("#ffffff"), [mx, 3.8, -3.42], [0, 0, 0], false));
    scene.add(box(8.8, 0.16, 0.26, std("#ffffff"), [0, 3.8, -3.42], [0, 0, 0], false));
    scene.add(box(9.4, 0.85, 2.0, std("#d63a2f"), [0, 7.1, -2.6], [0.28, 0, 0]));
    const candyTex = ctex("sm:candySign", 512, 128, (g) => {
      g.fillStyle = "#e84a68"; g.fillRect(0, 0, 512, 128);
      g.strokeStyle = "#fff4d8"; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
      g.fillStyle = "#fffef8"; g.font = "900 58px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("CANDY SHOP", 256, 66);
    });
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: candyTex, fog: false }));
    signBoard.position.set(0, 5.95, -3.28); scene.add(signBoard);
    scene.add(box(8.0, 0.22, 1.1, std("#d89c6a"), [0, 1.75, -2.9]));
    scene.add(box(8.0, 0.20, 0.9, std("#d89c6a"), [0, 3.65, -2.9]));
    for (const [jx, jy, jc] of [[-2.6, 2.45, "#6662c4"], [-0.9, 2.45, "#e85896"], [0.9, 2.45, "#f0bd34"], [2.6, 2.45, "#42b868"], [-1.6, 4.25, "#e85896"], [1.6, 4.25, "#58a6e8"]] as const) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.10, 14), new THREE.MeshStandardMaterial({ color: "#dff2ff", roughness: 0.12, transparent: true, opacity: 0.36 }));
      jar.position.set(jx, jy, -2.9); scene.add(jar);
      const candy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), std(jc, 0.45));
      candy.position.set(jx, jy - 0.10, -2.9); scene.add(candy);
    }
  } else if (p.mode === "busInside") {
    // Bus interior foreground frame looking OUT wide central glass window at Milo outside (#26)
    const busY = std("#f0b428", 0.35);
    scene.add(box(16, 12, 4, std("#b05644"), [-3, 6, -9]));
    scene.add(box(14, 1.5, 0.4, busY, [0, 0.75, 1.5])); // lower yellow sill inside bus
    scene.add(box(14, 1.8, 0.4, busY, [0, 5.8, 1.5])); // upper bus header
    for (const px of [-3.9, -2.05, 2.05, 3.9]) scene.add(box(0.45, 5.0, 0.42, busY, [px, 3.3, 1.5]));
  } else if (p.mode === "bus") {
    scene.add(box(16, 12, 4, std("#b05644"), [-3, 6, -9]));
    const bus = new THREE.Group();
    bus.add(box(9.2, 4.6, 3.6, std("#f0b428", 0.35), [0, 3.0, -1.8]));
    for (const wx of [-2.8, -0.6, 1.6, 3.4]) bus.add(box(1.75, 1.9, 3.7, basic("#729ab5"), [wx, 3.6, -1.8], [0, 0, 0], false));
    for (const px of [-2.4, 1.8]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 14), std("#1c2026"));
      w.rotation.x = Math.PI / 2; w.position.set(px, 0.72, 0.05); bus.add(w);
    }
    scene.add(bus);
  } else if (p.mode === "houseOutside") {
    const brk = new THREE.MeshStandardMaterial({ map: brickTex("#a86a5e", "#8f554a"), roughness: 0.78 });
    scene.add(box(18, 15, 6, brk, [0, 7.5, -7.2]));
    scene.add(box(18.6, 0.45, 6.4, std("#dcd6cc"), [0, 14.8, -7.2]));
    scene.add(box(2.2, 4.2, 0.28, std("#2e5846"), [-3.6, 2.1, -4.15]));
    scene.add(box(2.5, 0.22, 0.5, std("#dcd6cc"), [-3.6, 0.11, -4.0]));
    scene.add(box(3.4, 2.6, 0.25, std("#5f748c"), [3.4, 2.5, -4.15]));
    scene.add(box(3.8, 0.35, 0.55, std("#f4f2ec"), [3.4, 1.15, -4.00]));
    for (const [fx, fc] of [[2.5, "#3e8c38"], [3.2, "#e64a78"], [3.9, "#3e8c38"], [4.4, "#f5cc38"]] as const) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), std(fc, 0.65));
      fl.position.set(fx, 1.45, -3.90); scene.add(fl);
    }
    scene.add(box(5.2, 4.4, 0.4, basic("#26222e"), [0, 8.4, -4.22], [0, 0, 0], false));
    scene.add(box(5.6, 0.25, 0.5, std("#dcd6cc"), [0, 10.6, -4.05]));
    scene.add(box(5.6, 0.30, 0.65, std("#f4f2ec"), [0, 6.15, -4.00]));
    scene.add(box(0.25, 4.6, 0.45, std("#dcd6cc"), [-2.65, 8.4, -4.05]));
    scene.add(box(0.25, 4.6, 0.45, std("#dcd6cc"), [2.65, 8.4, -4.05]));
    scene.add(box(5.0, 4.2, 0.2, std("#e8b89a"), [0, 8.4, -4.45]));
    for (const bx of [-1.8, -0.9, 0, 0.9, 1.8]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), basic("#ffe688"));
      b.position.set(bx, 10.0, -4.30); scene.add(b);
    }
    const cMat = std("#d93224", 0.72);
    if (p.curtains === "closed") {
      scene.add(box(2.55, 4.2, 0.16, cMat, [-1.25, 8.4, -3.96]));
      scene.add(box(2.55, 4.2, 0.16, cMat, [1.25, 8.4, -3.96]));
    } else if (p.curtains === "closingAnim") {
      leftC = new THREE.Group();
      leftC.add(box(2.6, 4.2, 0.18, cMat, [-1.3, 8.4, -3.96]), box(0.22, 4.2, 0.24, std("#a62016"), [-0.5, 8.4, -3.93]), box(0.22, 4.2, 0.24, std("#a62016"), [-1.3, 8.4, -3.93]));
      scene.add(leftC);
      rightC = new THREE.Group();
      rightC.add(box(2.6, 4.2, 0.18, cMat, [1.3, 8.4, -3.96]), box(0.22, 4.2, 0.24, std("#a62016"), [0.5, 8.4, -3.93]), box(0.22, 4.2, 0.24, std("#a62016"), [1.3, 8.4, -3.93]));
      scene.add(rightC);
      leftC.position.x = -0.85; rightC.position.x = 0.85;
    } else if (p.curtains === "billowing") {
      // Warm interior + empty blue wheelchair top + billowing bright red pleated curtains (#67)
      scene.add(box(4.8, 4.0, 0.16, basic("#e8c3a5"), [0, 8.4, -4.00], [0, 0, 0], false));
      scene.add(box(1.5, 1.9, 0.18, std("#387bc4"), [0, 7.25, -3.90]));
      scene.add(box(0.95, 1.15, 0.18, std("#7cb8e8"), [0, 7.55, -3.80]));
      const bn = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 6), std("#f5d452"));
      bn.position.set(0.35, 6.55, -3.82); scene.add(bn);
      leftC = new THREE.Group();
      leftC.add(box(1.25, 4.2, 0.18, cMat, [-1.85, 8.4, -3.86]), box(0.24, 4.2, 0.26, std("#a62016"), [-1.45, 8.4, -3.82]));
      scene.add(leftC);
      rightC = new THREE.Group();
      rightC.add(box(1.25, 4.2, 0.18, cMat, [1.85, 8.4, -3.86]), box(0.24, 4.2, 0.26, std("#a62016"), [1.45, 8.4, -3.82]));
      scene.add(rightC);
    } else {
      const wCurt = p.curtains === "closing" ? 1.85 : 0.85;
      scene.add(box(wCurt, 4.2, 0.18, cMat, [-2.5 + wCurt * 0.5, 8.4, -3.96]));
      scene.add(box(wCurt, 4.2, 0.18, cMat, [2.5 - wCurt * 0.5, 8.4, -3.96]));
    }
    if (p.curtains === "emptyWind") {
      scene.add(box(4.8, 4.0, 0.16, basic("#e8c3a5"), [0, 8.4, -4.00], [0, 0, 0], false));
      scene.add(box(1.1, 1.4, 0.18, std("#3b7ec2"), [0, 7.2, -3.88]));
      const bn = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 6), std("#f2d04b"));
      bn.position.set(0, 8.05, -3.86); scene.add(bn);
    }
    if (p.windowSign && p.windowSign !== "none") {
      const sm = buildLucySignMesh(p.windowSign, 1.15);
      sm.position.set(0, 7.1, -3.88);
      scene.add(sm);
    }
    addLeafyTree(scene, -7.2, -3.5, 1.0);
    addLeafyTree(scene, 7.2, -3.5, 1.0);
  } else {
    const streetHouses: [number, number, number, string, string][] = [
      [-10.0, -6, 10, "#d8cfbe", "#364459"], [-10.2, -17, 12, "#a3473c", "#2d3544"], [-10.0, -28, 10, "#5c7a99", "#28303d"],
      [10.0, -6, 11, "#9a4b3d", "#323d4d"], [10.2, -17, 12, "#cfc0a8", "#2d3848"], [10.0, -28, 10, "#466985", "#293340"],
    ];
    for (const [hx, hz, hh, col, rCol] of streetHouses) {
      scene.add(box(7.2, hh, 9.0, std(col), [hx, hh * 0.5, hz]));
      scene.add(box(7.8, 1.8, 9.4, std(rCol), [hx, hh + 0.85, hz]));
      const fx = hx < 0 ? hx + 3.65 : hx - 3.65;
      for (const wy of [3.2, 6.4]) {
        for (const wz of [hz - 2.0, hz + 2.0]) scene.add(box(0.14, 1.8, 1.4, std("#8eb8d6"), [fx, wy, wz]));
      }
    }
    for (const [tx, tz] of [[-6.8, -11], [6.8, -11], [-6.8, -22], [6.8, -22]] as const) addLeafyTree(scene, tx, tz, 1.15);
    const flagCols = ["#e83a30", "#f2c438", "#3886e0", "#42b868", "#f0689a"];
    for (const fz of [-4, -13, -23]) {
      scene.add(box(14.8, 0.06, 0.06, std("#222"), [0, 8.6, fz]));
      for (let fi = 0; fi < 9; fi++) {
        const fx = -5.6 + fi * 1.4;
        const flg = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.72, 3), basic(flagCols[fi % flagCols.length]));
        flg.rotation.x = Math.PI; flg.position.set(fx, 8.2, fz); scene.add(flg);
      }
    }
    const sg1 = buildSeagull(true, 0.25); sg1.position.set(-2.4, 10.2, -12); scene.add(sg1);
    const sg2 = buildSeagull(true, -0.35); sg2.position.set(3.1, 11.2, -18); scene.add(sg2);
  }
  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (leftC && rightC) {
        if (p.curtains === "closingAnim") {
          const f0 = p.curtainStartF ?? 0;
          const u = Math.min(1, Math.max(0, (f - f0) / 22));
          leftC.position.x = -0.85 * (1 - u);
          rightC.position.x = 0.85 * (1 - u);
        } else {
          const sw = 0.20 + Math.sin(f * 0.22) * 0.22;
          leftC.rotation.z = sw * 0.65; leftC.position.z = Math.abs(sw) * 1.4;
          rightC.rotation.z = -sw * 0.65; rightC.position.z = Math.abs(sw) * 1.4;
        }
      }
    },
  }];
};

export type LucyBedroomParams = {
  curtains?: "open" | "closing" | "closed" | "closingAnim";
  curtainStartF?: number;
  curtainDur?: number;
  chairEmpty?: boolean;
  wallNotes?: boolean;
  posterOnSill?: boolean;
  overShoulderSignDown?: boolean;
};

/** 5. Lucy's Cozy Upstairs Bedroom + Fairy String Lights + Wall Notes + Animated Red Curtains + Wheelchair/Armchair */
export const buildLucyBedroom = (scene: THREE.Scene, p: LucyBedroomParams): Vfx[] => {
  if (p.overShoulderSignDown) {
    // 2nd-floor window POV looking DOWN past brick ledge & "UP HERE, LOUD BOY!" sign onto tiny street Milo below (#37)
    scene.add(box(28, 0.5, 28, std("#5b6370"), [0, -5.2, 4.0]));
    scene.add(box(28, 0.35, 10, std("#aeb4bf"), [0, -5.05, 0.8])); // stone sidewalk below
    const brk = new THREE.MeshStandardMaterial({ map: brickTex("#a86a5e", "#8f554a"), roughness: 0.78 });
    scene.add(box(20, 10.5, 1.2, brk, [0, -0.2, -3.2])); // brick wall below window
    scene.add(box(7.5, 0.45, 1.1, std("#f4f2ec"), [0, 5.2, -2.5])); // white window sill
    scene.add(box(1.1, 7.0, 0.35, std("#d93224"), [-2.9, 8.2, -2.3])); // red left curtain
    scene.add(box(1.1, 7.0, 0.35, std("#d93224"), [2.9, 8.2, -2.3])); // red right curtain
    const sg = buildLucySignMesh("UP_HERE", 0.54);
    sg.rotation.set(-1.15, 0, Math.PI);
    sg.position.set(0, 4.45, -0.45);
    scene.add(sg);
    return [];
  }
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), std("#b88254", 0.65));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  scene.add(box(24, 13, 0.6, std("#e8c3a5"), [0, 6.5, -5.8])); // warm peach wood wall
  scene.add(box(24, 0.5, 0.65, std("#f4f2ec"), [0, 0.25, -5.75]));
  scene.add(box(0.6, 13, 20, std("#dfbaa0"), [-8.2, 6.5, 0]));
  scene.add(box(0.6, 13, 20, std("#dfbaa0"), [8.2, 6.5, 0]));

  // Glowing fairy string bulbs draped across wall (`y = 7.4`)
  for (let i = -5; i <= 5; i++) {
    const blb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), basic("#ffe88e"));
    blb.position.set(i * 1.3, 7.2 + Math.abs(i) * 0.08, -5.35); scene.add(blb);
  }
  // Striped pastel bed on left & colorful bookcase on right!
  scene.add(box(3.8, 1.3, 5.2, std("#8a5834"), [-5.4, 0.65, -2.2]));
  scene.add(box(3.5, 0.55, 4.9, std("#f2d0a8"), [-5.4, 1.48, -2.2]));
  scene.add(box(3.6, 0.45, 2.8, std("#72a6d8"), [-5.4, 1.60, -1.2]));
  scene.add(box(3.2, 6.2, 1.6, std("#6e4426"), [5.4, 3.1, -4.6]));
  for (const [by, bc] of [[1.8, "#d94238"], [2.9, "#4886c8"], [4.0, "#f0bd34"], [5.1, "#48a668"]] as const) {
    scene.add(box(2.4, 0.72, 0.9, std(bc), [5.4, by, -4.2]));
  }
  // Wall notes (`WRONG WAY, SILLY!`, `I'M WAVING! LOOK!`, `I LIKE SOUP TOO!`) inset cleanly inside 9:16 margins even on close-ups!
  if (p.wallNotes !== false) {
    for (const [id, nx, ny] of [["WRONG_WAY", 1.32, 5.85], ["WAVING", 1.34, 4.45], ["SOUP_TOO", -1.28, 5.65]] as const) {
      const m = buildLucySignMesh(id, 0.45);
      m.position.set(nx, ny, -5.42); scene.add(m);
    }
  }
  // Large Window Frame facing forward / pleated red curtains (optionally sliding shut!)
  const cMat = std("#d93224", 0.68), darkFold = std("#a62016", 0.72);
  scene.add(box(9.6, 0.22, 0.22, std("#5a3b22"), [0, 7.6, 2.75])); // curtain rod
  let cLeft: THREE.Group | null = null, cRight: THREE.Group | null = null;
  if (p.curtains === "closed") {
    scene.add(box(3.8, 8.6, 0.32, cMat, [-1.92, 4.0, 2.8]));
    scene.add(box(3.8, 8.6, 0.32, cMat, [1.92, 4.0, 2.8]));
    for (const px of [-3.1, -1.9, -0.8, 0.8, 1.9, 3.1]) scene.add(box(0.28, 8.6, 0.44, darkFold, [px, 4.0, 2.82]));
  } else if (p.curtains === "closingAnim") {
    cLeft = new THREE.Group(); cLeft.add(box(3.2, 8.6, 0.32, cMat, [-2.75, 4.0, 1.55]), box(0.24, 8.6, 0.42, darkFold, [-1.55, 4.0, 1.57]));
    cRight = new THREE.Group(); cRight.add(box(3.2, 8.6, 0.32, cMat, [2.75, 4.0, 1.55]), box(0.24, 8.6, 0.42, darkFold, [1.55, 4.0, 1.57]));
    cLeft.position.x = 0; cRight.position.x = 0;
    scene.add(cLeft, cRight);
  } else if (p.curtains === "closing") {
    scene.add(box(2.2, 8.6, 0.32, cMat, [-2.4, 4.0, 2.8]));
    scene.add(box(2.2, 8.6, 0.32, cMat, [2.4, 4.0, 2.8]));
  } else {
    scene.add(box(1.1, 8.6, 0.32, cMat, [-3.6, 4.0, 2.8]));
    scene.add(box(1.1, 8.6, 0.32, cMat, [3.6, 4.0, 2.8]));
  }

  if (p.posterOnSill) {
    // White posterboard + red felt marker resting on bedroom desk/windowsill (#32..#34)
    scene.add(box(2.4, 0.14, 1.4, basic("#f4f2ec"), [0, 1.95, -0.75]));
    scene.add(box(0.55, 0.12, 0.12, std("#d62828"), [0.35, 2.08, -0.65], [0, 0.4, 0]));
  }
  if (p.overShoulderSignDown) {
    // Bottom edge of "UP HERE, LOUD BOY!" cardboard held at top of 2nd-floor window frame looking DOWN to sidewalk (#37)
    const sg = buildLucySignMesh("UP_HERE", 0.92);
    sg.rotation.x = 0.45;
    sg.position.set(0, 6.45, -1.65);
    scene.add(sg);
    // Brick outer facade & street below visible down at y = -5..0
    scene.add(box(18, 12, 0.8, std("#a86a5e"), [0, 0.5, -2.2]));
    scene.add(box(24, 0.5, 24, std("#5b6370"), [0, -5.2, 4.0]));
    scene.add(box(5.0, 0.45, 0.75, std("#f4f2ec"), [0, 0.8, -1.8]));
  }

  // Empty armchair / wheelchair centerpiece for emotional 114.8s reveal (`chairEmpty: true`)
  if (p.chairEmpty) {
    const wood = std("#7a4a24"), bluePad = std("#387bc4", 0.78);
    scene.add(box(2.6, 0.35, 2.4, wood, [0, 1.35, -1.6]));
    scene.add(box(2.3, 0.25, 2.1, bluePad, [0, 1.62, -1.6]));
    scene.add(box(2.6, 2.8, 0.32, wood, [0, 2.85, -2.75]));
    scene.add(box(2.2, 2.4, 0.24, bluePad, [0, 2.85, -2.55]));
    for (const ax of [-1.25, 1.25]) {
      scene.add(box(0.24, 1.4, 0.24, wood, [ax, 0.68, -0.55]));
      scene.add(box(0.24, 1.4, 0.24, wood, [ax, 0.68, -2.65]));
      scene.add(box(0.28, 0.22, 2.3, wood, [ax, 2.25, -1.6]));
    }
    scene.add(box(1.25, 1.65, 0.16, std("#7cb8e8", 0.85), [0, 3.25, -2.40]));
    scene.add(box(1.25, 0.24, 0.95, std("#7cb8e8", 0.85), [0, 3.92, -2.62]));
    scene.add(box(1.15, 0.18, 0.80, std("#7cb8e8", 0.85), [-0.45, 1.72, -1.35], [0, 0.18, 0]));
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), std("#f5d452", 0.82));
    hat.position.set(0.48, 1.75, -1.4); scene.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), std("#ffffff"));
    pom.position.set(0.48, 2.24, -1.4); scene.add(pom);
    const rimM = std("#2b323d", 0.45);
    for (const wx of [-1.42, 1.42]) {
      const wh = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 22), rimM);
      wh.rotation.y = Math.PI / 2; wh.position.set(wx, 1.0, -1.65); scene.add(wh);
    }
  }
  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (cLeft && cRight) {
        const f0 = p.curtainStartF ?? 0;
        const dur = p.curtainDur ?? 26;
        const u = Math.min(1, Math.max(0, (f - f0) / dur));
        cLeft.position.x = u * 1.15;
        cRight.position.x = -u * 1.15;
      }
    },
  }];
};
