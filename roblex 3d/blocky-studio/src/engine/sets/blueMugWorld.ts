// High-detail custom sets & narrative textures for 'blue-mug' ("The Blue Mug Dinner"):
//   - familyDiningDinner: warm family dining room with walnut table, place settings, hero cobalt-blue mug dead center, sliding open Asch study book, Paris wall art, kitchen archway, and smoking burnt pie.
//   - blueMugMacro: crisp upper-58% tabletop macro inserts ('cobaltMugCU', 'aschBook', 'burntPieCU').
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

const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...p); m.rotation.set(...rot);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};

const woodTex = (a = "#c49468", b = "#8a5a32") => {
  const t = ctex(`bmWood:${a}:${b}`, 512, 512, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? a : b;
      g.globalAlpha = i % 2 === 0 ? 1 : 0.16;
      g.fillRect(0, i * 64, 512, 62);
      g.globalAlpha = 1;
      g.fillStyle = b;
      g.fillRect(0, i * 64 + 62, 512, 2);
      g.fillRect(((i * 151 + 44) % 420) + 40, i * 64, 2, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  return t;
};

const parisArtTex = () =>
  ctex("bm:parisArt", 256, 320, (g) => {
    g.fillStyle = "#f2ebe0"; g.fillRect(0, 0, 256, 320);
    g.fillStyle = "#dbe4f0"; g.fillRect(20, 20, 216, 230);
    // Simple stylized Eiffel Tower silhouette
    g.fillStyle = "#3c4352";
    g.beginPath();
    g.moveTo(128, 46); g.lineTo(146, 178); g.lineTo(182, 238); g.lineTo(154, 238);
    g.lineTo(128, 198); g.lineTo(102, 238); g.lineTo(74, 238); g.lineTo(110, 178);
    g.closePath(); g.fill();
    g.fillStyle = "#7a2c38"; g.font = "bold 26px Georgia, serif"; g.textAlign = "center";
    g.fillText("PARIS", 128, 286);
  });

export const aschBookTex = () =>
  ctex("bm:aschBook", 720, 480, (g) => {
    // Cream open book spread with spine shadow
    g.fillStyle = "#fbf7ed"; g.fillRect(0, 0, 720, 480);
    g.fillStyle = "#dfd7c5"; g.fillRect(354, 0, 12, 480);
    g.strokeStyle = "#b8ab92"; g.lineWidth = 4; g.strokeRect(10, 10, 700, 460);

    // Left page: Solomon Asch (1951) Line Conformity Diagram
    g.fillStyle = "#1f344d"; g.font = "bold 22px sans-serif"; g.textAlign = "center";
    g.fillText("PSYCHOLOGY ARCHIVES", 180, 56);
    g.fillStyle = "#5c6675"; g.font = "17px sans-serif";
    g.fillText("Asch (1951) Experiment", 180, 86);

    g.strokeStyle = "#1b2738"; g.lineWidth = 2; g.strokeRect(36, 114, 288, 280);
    g.fillStyle = "#1862c7";
    g.fillRect(70, 175, 16, 160);   // Target line X
    g.fillStyle = "#222";
    g.fillRect(156, 235, 14, 100);  // Line A (short)
    g.fillRect(210, 175, 14, 160);  // Line B (exact match!)
    g.fillRect(264, 210, 14, 125);  // Line C
    g.fillStyle = "#333"; g.font = "bold 16px sans-serif";
    g.fillText("TARGET", 78, 365); g.fillText("A", 163, 365); g.fillText("B", 217, 365); g.fillText("C", 271, 365);
    g.fillStyle = "#777"; g.font = "15px sans-serif";
    g.fillText("Group pressure overrides sight.", 180, 428);

    // Right page: Highlighted punchline box matching user's script line!
    g.fillStyle = "#8a1f2d"; g.font = "bold 28px Georgia, serif"; g.textAlign = "center";
    g.fillText("ASCH CONFORMITY", 538, 78);
    g.fillText("STUDY", 538, 114);

    // Bright yellow highlighter strips behind bold key stat
    g.fillStyle = "#ffe866";
    g.fillRect(392, 168, 292, 152);
    g.strokeStyle = "#e0b71f"; g.lineWidth = 3; g.strokeRect(392, 168, 292, 152);

    g.fillStyle = "#c4162c"; g.font = "bold 62px sans-serif";
    g.fillText("75%", 538, 236);
    g.fillStyle = "#191c22"; g.font = "bold 25px sans-serif";
    g.fillText("LIE JUST TO FIT IN", 538, 286);

    g.fillStyle = "#474f5c"; g.font = "18px Georgia, serif";
    g.fillText("Social pressure makes people", 538, 374);
    g.fillText("deny obvious reality.", 538, 404);
  });

/** Helper: vivid bright cobalt-blue ceramic mug (impossibly bright blue!) */
export const buildCobaltMug = (scale = 1.0): THREE.Group => {
  const g = new THREE.Group();
  const cobalt = new THREE.MeshStandardMaterial({ color: "#0b63ff", roughness: 0.24, metalness: 0.08, emissive: "#052a7a", emissiveIntensity: 0.28 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#e6f0ff", roughness: 0.2 });
  const coffeeMat = std("#382012", 0.3, 0.1);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.92, 20), cobalt);
  body.position.y = 0.46; body.castShadow = true; body.receiveShadow = true;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.038, 10, 22), rimMat);
  lip.rotation.x = Math.PI / 2; lip.position.y = 0.91;
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.04, 18), coffeeMat);
  coffee.position.y = 0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 10, 18, Math.PI * 1.15), cobalt);
  handle.rotation.z = -Math.PI * 0.58;
  handle.position.set(0.44, 0.48, 0);
  g.add(body, lip, coffee, handle);
  g.scale.setScalar(scale);
  return g;
};

/** Helper: Pitch-black charred pie pan + animated rising smoke puffs */
export const buildBurntPie = (scale = 1.0): { group: THREE.Group; puffs: THREE.Mesh[] } => {
  const group = new THREE.Group();
  const foil = std("#cdd3db", 0.28, 0.82);
  const charMat = std("#111216", 0.96, 0.02);
  const emberMat = new THREE.MeshBasicMaterial({ color: "#6e2214", fog: false });
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.72, 0.24, 20), foil);
  pan.position.y = 0.12; pan.castShadow = true;
  const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.78, 0.18, 20), charMat);
  filling.position.y = 0.22; filling.castShadow = true;
  group.add(pan, filling);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 2) * 0.08, 0), charMat);
    lump.position.set(Math.cos(a) * 0.36, 0.30, Math.sin(a) * 0.36);
    group.add(lump);
  }
  const crack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.06), emberMat);
  crack.position.set(0.08, 0.33, 0.05); crack.rotation.y = 0.5;
  group.add(crack);

  const puffs: THREE.Mesh[] = [];
  const pMat = new THREE.MeshBasicMaterial({ color: "#d5d8de", transparent: true, opacity: 0.48, fog: false });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.08, 10, 10), pMat.clone());
    p.position.set(((i % 2) - 0.5) * 0.28, 0.55 + i * 0.28, ((i % 3) - 1) * 0.18);
    group.add(p);
    puffs.push(p);
  }
  group.scale.setScalar(scale);
  return { group, puffs };
};

export type FamilyDiningParams = {
  mugGlow?: boolean;
  bookMode?: "hidden" | "sliding" | "open";
  pieOnTable?: boolean;
};

/** 1. Warm Family Dining Room ("The Blue Mug Dinner") with Back-Side 3-Person Row + Open Kitchen Archway */
export const buildFamilyDiningDinner = (scene: THREE.Scene, p: FamilyDiningParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const rugTex = ctex("bmRug", 512, 512, (g) => {
    g.fillStyle = "#e8dfd2"; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#3c5875"; g.lineWidth = 20; g.strokeRect(22, 22, 468, 468);
    g.strokeStyle = "#b58463"; g.lineWidth = 8; g.strokeRect(54, 54, 404, 404);
  });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.05, 9.2), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94 }));
  rug.position.set(0, 0.025, -2.2); rug.receiveShadow = true; scene.add(rug);

  const wall = std("#eee8dc", 0.9, 0), trim = std("#384a5e", 0.85, 0), oak = std("#7a502d", 0.65, 0.04);
  // Back dining wall & wainscot (`z = -8.4`)
  scene.add(box(32, 14, 0.8, wall, [0, 7, -8.4]));
  scene.add(box(32, 4.0, 0.9, trim, [0, 2.0, -8.3]));
  // Left wall with night dining window (`x = -10.5`)
  scene.add(box(0.8, 14, 28, wall, [-10.5, 7, 0]));
  scene.add(box(0.3, 6.2, 6.4, new THREE.MeshBasicMaterial({ color: "#213250", fog: false }), [-10.0, 7.2, -2.5], [0, 0, 0], false));
  // Right wall with open kitchen archway (`x = +9.2`, arch opening `z = -5.4 .. -1.4`)
  scene.add(box(0.8, 14, 8.0, wall, [9.2, 7, -9.4]));
  scene.add(box(0.8, 14, 12.0, wall, [9.2, 7, 4.6]));
  scene.add(box(0.8, 4.2, 4.2, wall, [9.2, 11.9, -3.4]));
  // Connected Kitchen Room beyond archway (`x = 9.2..17.2, z = -7.8..+1.5`) with tile floor, stove/oven, backsplash, cabinets & counter!
  const kFloor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.04, 11.2), std("#ded6c6", 0.72));
  kFloor.position.set(13.3, 0.02, -3.0); kFloor.receiveShadow = true; scene.add(kFloor);
  scene.add(box(0.4, 14, 14, wall, [17.2, 7, -3.2], [0, 0, 0], false)); // Kitchen far wall
  // Kitchen stove/counter unit along back kitchen wall (`x = 9.8..16.8, z = -7.0`)
  const kCab = std("#35485c", 0.75, 0.05), kTop = std("#f2ede2", 0.35, 0.04), steel = std("#9ea6b2", 0.25, 0.8);
  scene.add(box(7.0, 2.1, 1.9, kCab, [13.4, 1.05, -7.0]));
  scene.add(box(7.2, 0.16, 2.1, kTop, [13.4, 2.15, -7.0]));
  // Kitchen oven/range centered at `x = 12.8, z = -6.85` with glowing warm amber oven glass & stovetop burners
  scene.add(box(2.2, 2.0, 2.0, steel, [12.8, 1.02, -6.85]));
  scene.add(box(1.55, 0.95, 0.10, new THREE.MeshBasicMaterial({ color: "#ff9b3d", fog: false }), [12.8, 1.05, -5.82], [0, 0, 0], false));
  scene.add(box(1.9, 0.08, 1.6, std("#22252b", 0.4, 0.6), [12.8, 2.22, -6.85]));
  // Subway backsplash + upper kitchen cabinets & warm kitchen light bar (`x = 13.4, z = -7.6`)
  scene.add(box(6.8, 2.8, 0.15, std("#f7f3ea", 0.6), [13.4, 3.6, -7.85], [0, 0, 0], false));
  scene.add(box(6.8, 2.4, 1.2, kCab, [13.4, 6.2, -7.3]));
  scene.add(box(5.8, 0.16, 0.24, new THREE.MeshBasicMaterial({ color: "#ffe7b8", fog: false }), [13.4, 4.95, -6.85], [0, 0, 0], false));
  // Tall stainless steel refrigerator on kitchen right wall (`[16.0, 3.0, -5.2]`)
  scene.add(box(1.8, 6.0, 2.2, steel, [16.0, 3.0, -5.2]));
  scene.add(box(0.08, 1.4, 0.12, std("#dce2ea", 0.2, 0.9), [15.05, 4.0, -4.4]));
  scene.add(box(0.08, 1.4, 0.12, std("#dce2ea", 0.2, 0.9), [15.05, 1.9, -4.4]));

  // Framed "PARIS" Eiffel Tower art centered behind family (`[0, 7.0, -7.95]`) + dining credenza (`[-5.6, 1.8, -7.2]`)
  scene.add(box(3.4, 4.2, 0.22, oak, [0, 7.0, -7.95]));
  scene.add(box(2.9, 3.6, 0.14, new THREE.MeshBasicMaterial({ map: parisArtTex(), fog: false }), [0, 7.0, -7.85], [0, 0, 0], false));
  scene.add(box(5.0, 2.8, 1.8, oak, [-5.6, 1.4, -7.2]));
  scene.add(box(4.8, 2.8, 1.6, oak, [5.4, 1.4, -7.2]));
  // Tall brass candlesticks / dishes on sideboards
  for (const sx of [-6.5, -4.7, 4.6, 6.2]) {
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.95, 12), std("#ded8cc", 0.5));
    vase.position.set(sx, 3.25, -7.2); scene.add(vase);
  }

  // Grand Walnut Dining Table (`[0, 0, -2.2]`, tabletop `y = 1.72`, `width 8.8`, `depth 4.0`) + white linen runner
  scene.add(box(8.8, 0.22, 4.0, oak, [0, 1.62, -2.2]));
  scene.add(box(8.8, 0.03, 1.1, std("#f6f2e9", 0.92), [0, 1.74, -2.2], [0, 0, 0], false));
  for (const lx of [-3.9, 3.9]) for (const lz of [-3.8, -0.6]) scene.add(box(0.36, 1.55, 0.36, oak, [lx, 0.78, lz]));

  // Chairs: 3 back-side chairs (`z = -3.95`, Dad x=-2.0, Mom x=0.0, Emma x=+2.0) + low front stool (`z = -0.25`, Jake x=0) so +Z cameras never collide!
  for (const cx of [-2.0, 0.0, 2.0]) {
    scene.add(box(1.45, 0.2, 1.45, oak, [cx, 1.15, -3.95]));
    scene.add(box(1.45, 2.4, 0.22, oak, [cx, 2.30, -4.65]));
  }
  scene.add(box(1.5, 0.22, 1.5, oak, [0.0, 1.15, -0.25]));
  scene.add(box(1.5, 0.65, 0.22, oak, [0.0, 1.45, 0.45]));

  // Dinner place settings: white plates piled with real 3D pasta, tomato sauce, meatballs, veggies + silverware + glasses!
  const seats: [number, number][] = [[-2.0, -3.15], [0.0, -3.15], [2.0, -3.15], [0.0, -1.15]];
  const pastaMat = std("#e8bf61", 0.72), sauceMat = std("#b83324", 0.45), meatMat = std("#6b3620", 0.8), vegMat = std("#4b943c", 0.75);
  const silver = std("#c7cfd9", 0.22, 0.85);
  for (const [px, pz] of seats) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.50, 0.07, 16), std("#f8f5ed", 0.35));
    plate.position.set(px, 1.76, pz); scene.add(plate);
    const pasta = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 12), pastaMat);
    pasta.position.set(px, 1.83, pz); scene.add(pasta);
    const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 10), sauceMat);
    sauce.position.set(px, 1.89, pz); scene.add(sauce);
    for (const [mx, mz] of [[-0.12, 0.08], [0.14, -0.06]]) {
      const mb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), meatMat);
      mb.position.set(px + mx, 1.94, pz + mz); scene.add(mb);
    }
    for (const [vx, vz] of [[-0.22, -0.14], [0.22, 0.15]]) {
      const vg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 7), vegMat);
      vg.position.set(px + vx, 1.88, pz + vz); scene.add(vg);
    }
    // Fork & knife flanking plate
    scene.add(box(0.06, 0.03, 0.56, silver, [px - 0.72, 1.75, pz]));
    scene.add(box(0.06, 0.03, 0.56, silver, [px + 0.72, 1.75, pz]));
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.50, 10), std("#c5e4f8", 0.18, 0.1));
    glass.position.set(px + 0.74, 1.97, pz - 0.38); scene.add(glass);
  }
  // Shared table food: wooden salad bowl (`[-2.0, 1.82, -2.2]`) + warm bread basket (`[-3.2, 1.82, -2.2]`)
  const saladBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.24, 14), oak);
  saladBowl.position.set(-2.0, 1.85, -2.2); scene.add(saladBowl);
  const greens = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), vegMat);
  greens.scale.set(1, 0.45, 1); greens.position.set(-2.0, 1.94, -2.2); scene.add(greens);
  const breadBasket = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 0.20, 12), std("#b88a4f"));
  breadBasket.position.set(-3.3, 1.83, -2.2); scene.add(breadBasket);
  for (const bx of [-0.14, 0.14]) {
    const roll = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), std("#d99e4e", 0.8));
    roll.scale.set(1.2, 0.75, 0.9); roll.position.set(-3.3 + bx, 1.94, -2.2); scene.add(roll);
  }

  // HERO PROP: Dead-center Bright Cobalt-Blue Ceramic Mug on round cream coaster (`[0, 1.76, -2.2]`)!
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 18), std("#f5efe2", 0.9));
  coaster.position.set(0, 1.75, -2.2); scene.add(coaster);
  const mug = buildCobaltMug(1.08);
  mug.position.set(0, 1.76, -2.2);
  mug.rotation.y = -0.35;
  scene.add(mug);

  // Subtle mug aura ring when emphasized
  if (p.mugGlow) {
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(0.64, 0.78, 24),
      new THREE.MeshBasicMaterial({ color: "#4d94ff", transparent: true, opacity: 0.75, side: THREE.DoubleSide, fog: false }),
    );
    glow.rotation.x = -Math.PI / 2; glow.position.set(0, 1.77, -2.2); scene.add(glow);
  }

  // Sliding / Open Psychology Hardcover Book ("Asch Conformity Study") on table right-side of mug (collision-free!)
  let bookObj: THREE.Group | null = null;
  if (p.bookMode && p.bookMode !== "hidden") {
    bookObj = new THREE.Group();
    const cover = box(2.35, 0.10, 1.65, std("#2b3e58", 0.65), [0, 0, 0]);
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(2.20, 0.08, 1.52),
      [std("#efe9da"), std("#efe9da"), new THREE.MeshBasicMaterial({ map: aschBookTex(), fog: false }), std("#efe9da"), std("#efe9da"), std("#efe9da")],
    );
    pages.position.y = 0.06;
    bookObj.add(cover, pages);
    bookObj.position.set(p.bookMode === "open" ? 1.55 : -1.2, 1.79, p.bookMode === "open" ? -1.45 : -2.95);
    scene.add(bookObj);
  }

  // Pitch-black smoking burnt pie on table (if pieOnTable is set)
  let piePuffs: THREE.Mesh[] = [];
  if (p.pieOnTable) {
    const builtPie = buildBurntPie(0.95);
    builtPie.group.position.set(0.35, 1.76, -1.95);
    scene.add(builtPie.group);
    piePuffs = builtPie.puffs;
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (bookObj && p.bookMode === "sliding") {
        const u = Math.min(1, f / 18);
        const e = 1 - (1 - u) * (1 - u);
        bookObj.position.set(-1.2 + e * 2.75, 1.79, -2.95 + e * 1.50);
      }
      piePuffs.forEach((pf, idx) => {
        const cyc = ((f * 0.04 + idx * 0.18) % 1);
        pf.position.y = 0.45 + cyc * 1.8;
        pf.position.x = Math.sin(cyc * 5 + idx) * 0.24;
        pf.scale.setScalar(0.75 + cyc * 0.9);
        (pf.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - cyc);
      });
    },
  }];
};

export type BlueMugMacroParams = {
  item: "cobaltMugCU" | "aschBook" | "burntPieCU";
};

/** 2. Crisp Upper-58% Tabletop Macro Inserts ('cobaltMugCU', 'aschBook', 'burntPieCU') */
export const buildBlueMugMacro = (scene: THREE.Scene, p: BlueMugMacroParams): Vfx[] => {
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex("#c6986a", "#8a5a32"), roughness: 0.62 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  let puffs: THREE.Mesh[] = [];
  if (p.item === "cobaltMugCU") {
    scene.add(box(12, 0.04, 2.2, std("#f6f2e9", 0.92), [0, 0.02, -0.35], [0, 0, 0], false));
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.05, 22), std("#f3ede0"));
    coaster.position.set(0, 0.05, -0.35); scene.add(coaster);
    const mug = buildCobaltMug(1.65);
    mug.position.set(0, 0.07, -0.35); mug.rotation.y = -0.45;
    scene.add(mug);
    // Crisp rising steam curls above cobalt mug
    const smMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42, fog: false });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.20 + i * 0.04, 10, 10), smMat.clone());
      puff.position.set((i % 2 - 0.5) * 0.25, 1.85 + i * 0.35, -0.35);
      scene.add(puff); puffs.push(puff);
    }
  } else if (p.item === "aschBook") {
    scene.add(box(4.45, 0.16, 3.05, std("#293b54", 0.65), [0, 0.10, -0.35]));
    const spread = new THREE.Mesh(
      new THREE.BoxGeometry(4.25, 0.12, 2.86),
      [std("#efe9da"), std("#efe9da"), new THREE.MeshBasicMaterial({ map: aschBookTex(), fog: false }), std("#efe9da"), std("#efe9da"), std("#efe9da")],
    );
    spread.position.set(0, 0.20, -0.35); scene.add(spread);
  } else {
    const built = buildBurntPie(1.75);
    built.group.position.set(0, 0.02, -0.35);
    scene.add(built.group);
    puffs = built.puffs;
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      puffs.forEach((pf, idx) => {
        const cyc = ((f * 0.04 + idx * 0.19) % 1);
        const base = p.item === "cobaltMugCU" ? 1.7 : 0.45;
        pf.position.y = base + cyc * 1.5;
        pf.position.x = Math.sin(cyc * 5 + idx) * 0.22;
        pf.scale.setScalar(0.75 + cyc * 0.85);
        (pf.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - cyc);
      });
    },
  }];
};
