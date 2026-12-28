// Custom 3D Church, Confession Booth, Park Flashback & Meteor Suburban Street sets for "confession-booth":
//   - confessionBooth: open-front split two-chamber mahogany confessional with carved lower half-walls,
//     red velvet valance curtains, center lattice grille & brass crosses, and flickering wall candles.
//   - churchInterior: vaulted cathedral nave with timber rafters, stained-glass rose window, glowing altar candles,
//     red runner carpet, oak pews, and openable doorway for arrival/running-out beats.
//   - parkDate: sunny park lawn & trees with gently floating pink hearts for girlfriend flashback.
//   - meteorHouse: sunlit suburban house street with white picket fence and blazing meteor streaking down from the sky.
import * as THREE from "three";
import { rng } from "../core/rng";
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

const std = (color: string, roughness = 0.72, metalness = 0.06) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...p);
  m.rotation.set(...rot);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
};

const woodTex = (tone = "#754126", dark = "#4a2513") => {
  const t = ctex(`mahog2:${tone}:${dark}`, 256, 256, (g) => {
    g.fillStyle = tone; g.fillRect(0, 0, 256, 256);
    g.fillStyle = dark;
    for (let x = 0; x < 256; x += 64) {
      g.fillRect(x, 0, 4, 256);
      g.strokeStyle = dark; g.lineWidth = 3;
      g.strokeRect(x + 10, 12, 44, 232);
    }
    g.fillStyle = "rgba(0,0,0,0.10)";
    for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 256, 2);
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return t;
};

const stoneTileTex = () => {
  const t = ctex("churchStone2", 512, 512, (g) => {
    g.fillStyle = "#cfc5b8"; g.fillRect(0, 0, 512, 512);
    const cols = ["#c4b9ab", "#d6cdc0", "#baafa1", "#dcd4c8"];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = cols[(r * 3 + c) % cols.length];
      g.fillRect(c * 128 + 3, r * 128 + 3, 122, 122);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 8);
  return t;
};

const stainedGlassTex = () =>
  ctex("stainedGlass2", 256, 512, (g) => {
    g.fillStyle = "#1c1f2e"; g.fillRect(0, 0, 256, 512);
    const panes = ["#4298e8", "#e8a838", "#d44b5c", "#5ac47c", "#9866d9"];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
      g.fillStyle = panes[(r * 2 + c) % panes.length];
      g.fillRect(14 + c * 78, 16 + r * 80, 70, 72);
    }
    g.fillStyle = "rgba(255,255,220,0.35)";
    g.beginPath(); g.arc(128, 130, 52, 0, Math.PI * 2); g.fill();
  });

const roseGlassTex = () =>
  ctex("roseGlass", 256, 256, (g) => {
    g.fillStyle = "#222430"; g.fillRect(0, 0, 256, 256);
    const cols = ["#e85c68", "#f0b440", "#4da6eb", "#6cd488", "#a86be0"];
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 112, a0, a1); g.closePath(); g.fill();
    }
    g.fillStyle = "#fff6cf"; g.beginPath(); g.arc(128, 128, 34, 0, Math.PI * 2); g.fill();
  });

export type ConfessionBoothParams = { eerie?: boolean; curtains?: boolean };

/** Open-front two-chamber split confession booth (priest left x=-2.2, sinner right x=+2.2, center lattice & crosses). */
export const buildConfessionBooth = (scene: THREE.Scene, p: ConfessionBoothParams): Vfx[] => {
  const wood = new THREE.MeshStandardMaterial({ map: woodTex("#7c4627", "#4d2714"), roughness: 0.65, metalness: 0.05 });
  const trim = std("#452212", 0.58, 0.10), velvet = std("#8c1e2a", 0.9, 0), gold = std("#e0b648", 0.32, 0.78);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTileTex(), roughness: 0.85, metalness: 0.04 });

  const fl = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), stoneMat);
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  scene.add(fl);
  scene.add(box(12, 0.04, 10, velvet, [0, 0.02, -0.5], [0, 0, 0], false));

  // Back wall, outer side walls, and canopy roof
  scene.add(box(11.0, 9.6, 0.5, wood, [0, 4.8, -4.4]));
  scene.add(box(0.5, 9.6, 7.6, wood, [-5.2, 4.8, -0.8]));
  scene.add(box(0.5, 9.6, 7.6, wood, [5.2, 4.8, -0.8]));
  scene.add(box(11.2, 0.6, 8.2, trim, [0, 9.4, -0.8], [0, 0, 0], false));

  // Ornate center divider wall (z=-4.2..+2.2) with wooden lattice grille window (y=2.6..5.4, z=-2.2..+0.4)
  scene.add(box(0.35, 2.5, 6.8, wood, [0, 1.25, -1.0]));
  scene.add(box(0.35, 4.2, 6.8, wood, [0, 7.3, -1.0]));
  scene.add(box(0.35, 3.0, 2.2, wood, [0, 3.9, -3.3]));
  scene.add(box(0.48, 8.8, 0.55, trim, [0, 4.4, 2.1])); // prominent front divider post
  for (let z = -2.0; z <= 1.6; z += 0.44) scene.add(box(0.08, 2.8, 0.08, trim, [0, 4.0, z]));
  for (let y = 2.85; y <= 5.2; y += 0.44) scene.add(box(0.08, 0.08, 3.8, trim, [0, y, -0.2]));

  // Lower front half-doors (waist height y=0..1.85 so two-shots show both actors + brass crosses clearly!)
  scene.add(box(4.8, 1.85, 0.35, wood, [-2.5, 0.92, 2.1]));
  scene.add(box(4.8, 1.85, 0.35, wood, [2.5, 0.92, 2.1]));
  // Golden crosses mounted on front half-doors AND back walls above each character!
  for (const cx of [-2.4, 2.4]) {
    scene.add(box(0.16, 0.9, 0.1, gold, [cx, 1.15, 2.3], [0, 0, 0], false));
    scene.add(box(0.55, 0.16, 0.1, gold, [cx, 1.32, 2.3], [0, 0, 0], false));
    scene.add(box(0.22, 1.15, 0.12, gold, [cx, 6.4, -4.1], [0, 0, 0], false));
    scene.add(box(0.75, 0.22, 0.12, gold, [cx, 6.62, -4.1], [0, 0, 0], false));
  }

  // Red scalloped velvet valance curtains along top front opening (y = 6.2..7.6, z = 2.0)
  if (p.curtains !== false) {
    scene.add(box(10.8, 1.1, 0.45, velvet, [0, 7.6, 2.05]));
    for (let cx = -4.5; cx <= 4.5; cx += 1.5) {
      if (Math.abs(cx) < 0.4) continue;
      scene.add(box(1.3, 0.55, 0.4, velvet, [cx, 6.9, 2.05]));
    }
    // Side curtain drapes framing outer edges
    scene.add(box(0.75, 7.2, 0.45, velvet, [-4.75, 4.2, 2.05]));
    scene.add(box(0.75, 7.2, 0.45, velvet, [4.75, 4.2, 2.05]));
  }

  // Seating benches inside both chambers
  scene.add(box(3.0, 1.25, 1.8, trim, [-2.4, 0.62, -2.0]));
  scene.add(box(2.9, 0.25, 1.7, velvet, [-2.4, 1.35, -2.0]));
  scene.add(box(3.0, 1.25, 1.8, trim, [2.4, 0.62, -2.0]));
  scene.add(box(2.9, 0.25, 1.7, velvet, [2.4, 1.35, -2.0]));

  // Flickering wall candles
  const flMat1 = new THREE.MeshBasicMaterial({ color: p.eerie ? "#74e8ff" : "#ffba42", fog: false });
  const flMat2 = new THREE.MeshBasicMaterial({ color: p.eerie ? "#74e8ff" : "#ffba42", fog: false });
  for (const [cx, flM] of [[-2.4, flMat1], [2.4, flMat2]] as const) {
    scene.add(box(0.24, 0.65, 0.24, std("#f0eadc"), [cx, 5.1, -4.05]));
    scene.add(box(0.14, 0.28, 0.14, flM, [cx, 5.6, -4.05], [0, 0, 0], false));
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      const fl = 0.86 + 0.14 * Math.sin(f * 0.45);
      flMat1.color.setRGB(p.eerie ? 0.45 * fl : 1.0 * fl, p.eerie ? 0.9 * fl : 0.72 * fl, p.eerie ? 1.0 * fl : 0.26 * fl);
      flMat2.color.copy(flMat1.color);
    },
  }];
};

export type ChurchInteriorParams = { boothDoor?: "closed" | "opening" | "open" | "slamming"; frontDoorsOpen?: boolean };

/** Vaulted cathedral nave with rose stained-glass window, wooden ceiling rafters, oak pews & confession booth facade. */
export const buildChurchInterior = (scene: THREE.Scene, p: ChurchInteriorParams): Vfx[] => {
  const stone = std("#cfc5b6", 0.88, 0.04), floorMat = new THREE.MeshStandardMaterial({ map: stoneTileTex(), roughness: 0.82, metalness: 0.04 });
  const mahog = new THREE.MeshStandardMaterial({ map: woodTex("#7c4627", "#4d2714"), roughness: 0.65, metalness: 0.05 });
  const oak = std("#6b4428", 0.72, 0.06), velvet = std("#8c1e2a", 0.9, 0), gold = std("#e0b648", 0.35, 0.78);

  const fl = new THREE.Mesh(new THREE.PlaneGeometry(44, 66), floorMat);
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  scene.add(fl);
  scene.add(box(4.6, 0.04, 54, velvet, [0, 0.02, -4], [0, 0, 0], false));

  // Side walls + stained-glass tall arched windows
  scene.add(box(1.2, 22, 60, stone, [-15, 11, -8]));
  scene.add(box(1.2, 22, 60, stone, [15, 11, -8]));
  scene.add(box(32, 22, 1.2, stone, [0, 11, -34]));
  const glassMat = new THREE.MeshBasicMaterial({ map: stainedGlassTex(), fog: false });
  for (const wz of [-20, -10, 0, 10]) {
    scene.add(box(0.3, 8.8, 3.6, glassMat, [-14.2, 10.5, wz], [0, 0, 0], false));
    scene.add(box(0.3, 8.8, 3.6, glassMat, [14.2, 10.5, wz], [0, 0, 0], false));
  }

  // Vaulted pitched wood ceiling & timber rafters overhead
  scene.add(box(20, 0.7, 60, std("#4b2e1d", 0.8, 0.05), [-7.5, 20.5, -8], [0, 0, 0.45], false));
  scene.add(box(20, 0.7, 60, std("#4b2e1d", 0.8, 0.05), [7.5, 20.5, -8], [0, 0, -0.45], false));
  for (let bz = -24; bz <= 12; bz += 7) {
    scene.add(box(29, 0.8, 0.9, oak, [0, 17.5, bz], [0, 0, 0], false));
  }

  // Rose stained-glass window + ornate framed altar arch + golden cross + candles at far end (z=-32)
  const rose = new THREE.Mesh(new THREE.CircleGeometry(4.0, 24), new THREE.MeshBasicMaterial({ map: roseGlassTex(), fog: false }));
  rose.position.set(0, 17.0, -33.2);
  scene.add(rose);
  scene.add(box(11.5, 11.8, 0.8, mahog, [0, 6.2, -33.2]));
  scene.add(box(9.6, 2.4, 3.6, std("#eae4d7"), [0, 1.2, -30]));
  scene.add(box(0.55, 6.6, 0.4, gold, [0, 7.2, -32.6], [0, 0, 0], false));
  scene.add(box(3.4, 0.55, 0.4, gold, [0, 8.6, -32.6], [0, 0, 0], false));
  for (const cx of [-3.4, -2.5, 2.5, 3.4]) {
    scene.add(box(0.22, 1.0, 0.22, std("#f7f2e6"), [cx, 2.9, -29.5]));
    scene.add(box(0.14, 0.3, 0.14, new THREE.MeshBasicMaterial({ color: "#ffbe48", fog: false }), [cx, 3.55, -29.5], [0, 0, 0], false));
  }

  // Oak wooden pews flanking the red aisle carpet
  for (let z = -22; z <= 8; z += 4.2) {
    for (const px of [-6.8, 6.8]) {
      scene.add(box(6.4, 1.2, 1.2, oak, [px, 0.6, z]));
      scene.add(box(6.4, 1.8, 0.3, oak, [px, 1.8, z + 0.5]));
    }
  }

  // Carved Confession Booth facade at right side [10.6, 0, -4.5] + backlit front-exit church doorway at z=+18
  const booth = new THREE.Group();
  booth.position.set(10.6, 0, -4.5);
  booth.add(box(5.6, 9.2, 8.6, mahog, [0, 4.6, 0]));
  booth.add(box(0.4, 7.0, 2.4, velvet, [-2.9, 3.5, -2.0]));
  booth.add(box(0.3, 1.2, 0.3, gold, [-2.9, 8.2, 0], [0, 0, 0], false));
  booth.add(box(0.3, 0.3, 0.9, gold, [-2.9, 8.4, 0], [0, 0, 0], false));
  const pivot = new THREE.Group();
  pivot.position.set(-2.9, 0, 0.5);
  pivot.add(box(0.25, 7.2, 2.8, mahog, [0, 3.6, 1.4]));
  pivot.add(box(0.35, 0.25, 0.25, gold, [-0.15, 3.4, 2.3], [0, 0, 0], false));
  booth.add(pivot);
  scene.add(booth);

  // Backlit open church double entrance doorway at z = +18 (for "real priest stepped in" backlit silhouette & running out!)
  if (p.frontDoorsOpen) {
    scene.add(box(12, 16, 1.0, stone, [-9, 8, 18]));
    scene.add(box(12, 16, 1.0, stone, [9, 8, 18]));
    scene.add(box(7.0, 6.5, 1.0, stone, [0, 12.8, 18]));
    scene.add(box(12, 14, 0.4, new THREE.MeshBasicMaterial({ color: "#ccbda6", fog: false }), [0, 6.0, 22], [0, 0, 0], false));
    scene.add(box(0.4, 9.2, 3.4, mahog, [-3.3, 4.6, 16.5], [0, -0.35, 0]));
    scene.add(box(0.4, 9.2, 3.4, mahog, [3.3, 4.6, 16.5], [0, 0.35, 0]));
  }

  const bMode = p.boothDoor ?? "closed";
  if (bMode === "open") pivot.rotation.y = -1.25;

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (bMode === "opening") {
        const u = Math.min(1, f / 18);
        pivot.rotation.y = -1.25 * (1 - (1 - u) * (1 - u));
      } else if (bMode === "slamming") {
        const u = Math.min(1, f / 12);
        pivot.rotation.y = -1.25 * (1 - u * u);
      }
    },
  }];
};

/** Sunny Park Flashback Set (for "girlfriend, Emily"): lush green lawn, park trees, bench & floating pink hearts. */
export const buildParkDate = (scene: THREE.Scene, _p: Record<string, unknown>, seed: number): Vfx[] => {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), std("#4fa84b", 0.92, 0));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  scene.add(fl);
  scene.add(box(6.5, 0.05, 80, std("#c9bfb0", 0.9, 0), [0, 0.025, 0], [0, 0, 0], false));
  const trunk = std("#6b4428", 0.9, 0), leaf = std("#398b3f", 0.85, 0);
  const r = rng(seed);
  for (let i = 0; i < 14; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * (5.5 + r() * 9), z = -22 + i * 3.0;
    scene.add(box(1.3, 4.2, 1.3, trunk, [x, 2.1, z]));
    scene.add(box(4.6, 4.4, 4.6, leaf, [x, 5.8, z]));
  }

  // Animated floating pink hearts gently bobbing upward
  const hMat = new THREE.MeshBasicMaterial({ color: "#ff729f", fog: false });
  const hearts: { m: THREE.Group; base: [number, number, number]; sp: number; ph: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const hg = new THREE.Group();
    hg.add(box(0.55, 0.55, 0.25, hMat, [-0.22, 0.18, 0], [0, 0, 0.2], false));
    hg.add(box(0.55, 0.55, 0.25, hMat, [0.22, 0.18, 0], [0, 0, -0.2], false));
    hg.add(box(0.58, 0.58, 0.25, hMat, [0, -0.06, 0], [0, 0, Math.PI / 4], false));
    const bx = (r() - 0.5) * 6.5, by = 5.4 + r() * 2.6, bz = -3.0 + (r() - 0.5) * 4.0;
    hg.scale.setScalar(0.82);
    hg.position.set(bx, by, bz);
    scene.add(hg);
    hearts.push({ m: hg, base: [bx, by, bz], sp: 0.04 + r() * 0.03, ph: r() * 6.28 });
  }
  return [{
    object: new THREE.Group(),
    update: (f) => {
      for (const h of hearts) {
        h.m.position.y = h.base[1] + Math.sin(f * h.sp + h.ph) * 0.55;
        h.m.rotation.y = Math.sin(f * 0.05 + h.ph) * 0.25;
      }
    },
  }];
};

/** Sunny Suburban Street & House with a flaming Meteor streaking across the sky toward the house ("A meteor is hitting your house tomorrow!"). */
export const buildMeteorHouse = (scene: THREE.Scene): Vfx[] => {
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), std("#52a84b", 0.92, 0));
  lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true;
  scene.add(lawn);
  scene.add(box(120, 0.06, 12, std("#434852", 0.85, 0.05), [0, 0.03, 14], [0, 0, 0], false)); // street road
  scene.add(box(120, 0.08, 3.2, std("#d6d0c6", 0.88, 0), [0, 0.04, 7.2], [0, 0, 0], false)); // sidewalk

  // Hero family house (`x = -2, z = -10`) + red door + pitched roof + picket fence
  const wall = std("#f2d87c", 0.82, 0), roof = std("#54433b", 0.85, 0), win = new THREE.MeshBasicMaterial({ color: "#bfe8ff", fog: false });
  scene.add(box(16, 10, 11, wall, [-1.5, 5, -10]));
  scene.add(box(17.5, 2.2, 12.2, roof, [-1.5, 11.1, -10]));
  scene.add(box(12.0, 2.4, 9.0, roof, [-1.5, 13.0, -10]));
  scene.add(box(2.4, 4.4, 0.35, std("#d42e2e", 0.55, 0.1), [-1.5, 2.2, -4.4])); // bold red front door
  for (const wx of [-6.0, 3.0]) for (const wy of [3.2, 7.4]) scene.add(box(2.4, 2.1, 0.25, win, [wx, wy, -4.42], [0, 0, 0], false));
  // Neighbor house to right
  scene.add(box(13, 9, 10, std("#c8b6a2", 0.85, 0), [16, 4.5, -11]));
  scene.add(box(14.5, 2.5, 11.5, roof, [16, 10.2, -11]));
  // White picket fence
  for (let x = -14; x <= 10; x += 1.4) scene.add(box(0.45, 1.9, 0.2, std("#f6f4ee"), [x, 0.95, 5.2]));
  scene.add(box(25, 0.28, 0.2, std("#f6f4ee"), [-2, 1.3, 5.2]));

  // Flaming meteor boulder descending across the bright sky toward the house!
  const meteor = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), std("#4a2d24", 0.9, 0.1));
  const aura = new THREE.Mesh(new THREE.SphereGeometry(2.75, 16, 12), new THREE.MeshBasicMaterial({ color: "#ff7828", transparent: true, opacity: 0.72, fog: false }));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(2.4, 9.5, 12), new THREE.MeshBasicMaterial({ color: "#ffae34", transparent: true, opacity: 0.55, fog: false }));
  tail.position.set(2.8, 3.8, -1.5);
  tail.rotation.z = -0.62;
  meteor.add(rock, aura, tail);
  meteor.position.set(7, 21, -11);
  scene.add(meteor);

  return [{
    object: new THREE.Group(),
    update: (f) => {
      const u = Math.min(1, f / 45);
      meteor.position.set(7 - u * 7, 21 - u * 9, -11);
      rock.rotation.x = f * 0.12;
      rock.rotation.y = f * 0.09;
      aura.scale.setScalar(1 + 0.08 * Math.sin(f * 0.8));
    },
  }];
};
