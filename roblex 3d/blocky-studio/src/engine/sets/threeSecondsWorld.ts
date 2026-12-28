// High-detail custom sets & crisp narrative textures for 'three-seconds' ("The 3-Second Silence"):
//   - diningRoomQuiet: warm evening apartment dining room with walnut dinner table, pasta plates, glasses, candle, bay window & side clock.
//   - kitchenTest: tiled kitchen with steel sink & faucet, backsplash, drying plates, animated falling metal pan, creeping wall shadow, sliding drawer & bright pendant pool.
//   - audiologyMacro: razor-sharp upper-58% tabletop macro inserts ('threeSecClock', 'audiologyReport', 'transferLetter').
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

const woodTex = (a = "#c49468", b = "#8b5c34") => {
  const t = ctex(`tsWood:${a}:${b}`, 512, 512, (g) => {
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

const tileTex = () => {
  const t = ctex("tsTile", 256, 256, (g) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = (r + c) % 2 === 0 ? "#ebe4d6" : "#cfd4dc";
      g.fillRect(c * 64, r * 64, 64, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
  return t;
};

const backsplashTex = () => {
  const t = ctex("tsBack", 256, 256, (g) => {
    g.fillStyle = "#f2eee6"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#cbd2db"; g.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
      const off = ((y / 32) % 2) * 32;
      for (let x = off; x < 256; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2);
  return t;
};

export const audiologyReportTex = () =>
  ctex("ts:audiology", 512, 640, (g) => {
    g.fillStyle = "#fcfaf5"; g.fillRect(0, 0, 512, 640);
    g.fillStyle = "#214e7a"; g.fillRect(0, 0, 512, 108);
    g.fillStyle = "#fff"; g.font = "bold 24px sans-serif"; g.textAlign = "center";
    g.fillText("OAKWOOD AUDIOLOGY CLINIC", 256, 56);
    g.font = "16px sans-serif"; g.fillStyle = "#d0e4f7";
    g.fillText("CONFIDENTIAL MEDICAL EVALUATION", 256, 84);

    g.textAlign = "left"; g.fillStyle = "#333"; g.font = "bold 22px sans-serif";
    g.fillText("PATIENT: EMMA MILLER", 44, 166);
    g.fillText("EXAM: BILATERAL PURE-TONE", 44, 202);
    g.strokeStyle = "#d4dce6"; g.lineWidth = 3; g.strokeRect(40, 232, 432, 198);
    g.fillStyle = "#fff0f2"; g.fillRect(42, 234, 428, 194);
    g.textAlign = "center";
    g.fillStyle = "#7a1c28"; g.font = "bold 24px sans-serif";
    g.fillText("AUDIOLOGY REPORT:", 256, 286);
    g.fillStyle = "#c91e38"; g.font = "bold 52px sans-serif";
    g.fillText("80% HEARING", 256, 352);
    g.fillText("LOSS", 256, 408);

    // Simple descending audiogram trace at bottom
    g.strokeStyle = "#214e7a"; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(76, 478); g.lineTo(170, 502); g.lineTo(260, 548); g.lineTo(350, 578); g.lineTo(436, 596);
    g.stroke();
    g.fillStyle = "#555"; g.font = "18px sans-serif";
    g.fillText("Recommendation: Immediate Hearing Assistance", 256, 622);
  });

const transferOfferTex = () =>
  ctex("ts:transfer", 512, 620, (g) => {
    g.fillStyle = "#f9f6ef"; g.fillRect(0, 0, 512, 620);
    g.strokeStyle = "#2d4c70"; g.lineWidth = 10; g.strokeRect(16, 16, 480, 588);
    g.fillStyle = "#2d4c70"; g.fillRect(16, 16, 480, 96);
    g.textAlign = "center"; g.fillStyle = "#fff"; g.font = "bold 26px sans-serif";
    g.fillText("APEX GLOBAL CORP.", 256, 68);
    g.fillStyle = "#1b2838"; g.font = "bold 36px Georgia, serif";
    g.fillText("DREAM TRANSFER", 256, 188);
    g.fillText("APPROVED", 256, 236);
    g.fillStyle = "#3a8f5e"; g.fillRect(96, 272, 320, 62);
    g.fillStyle = "#fff"; g.font = "bold 26px sans-serif";
    g.fillText("START: NEXT MONTH", 256, 312);
    g.fillStyle = "#444"; g.font = "24px Georgia, serif";
    g.fillText("Role: Senior Lead — Seattle HQ", 256, 404);
    g.fillText("Relocation Package Confirmed ✓", 256, 452);
  });

const clockTex = (secs = 3) =>
  ctex(`ts:clock:${secs}`, 512, 280, (g) => {
    g.fillStyle = "#161a22"; g.fillRect(0, 0, 512, 280);
    g.strokeStyle = "#3a4354"; g.lineWidth = 10; g.strokeRect(10, 10, 492, 260);
    g.textAlign = "center";
    g.fillStyle = "#ff5c6c"; g.font = "bold 124px monospace";
    g.fillText(`00:0${secs}`, 256, 174);
    g.fillStyle = "#9eb0c9"; g.font = "bold 22px sans-serif";
    g.fillText("HESITATION DELAY", 256, 232);
  });

/** 1. Warm Evening Dining Room ("three exact seconds" & "At dinner, Emma would stare straight at me...") */
export const buildDiningRoomQuiet = (scene: THREE.Scene): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const rugTex = ctex("tsRug", 512, 512, (g) => {
    g.fillStyle = "#e6ddd0"; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#566a82"; g.lineWidth = 18; g.strokeRect(24, 24, 464, 464);
    g.strokeStyle = "#c29274"; g.lineWidth = 8; g.strokeRect(56, 56, 400, 400);
  });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.05, 8.8), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 }));
  rug.position.set(0, 0.025, -2.2); rug.receiveShadow = true; scene.add(rug);

  const wall = std("#ebe5da", 0.9, 0), trim = std("#3b4c63", 0.85, 0), oak = std("#7a5230", 0.68, 0.04);
  scene.add(box(30, 14, 0.8, wall, [0, 7, -10.4]));
  scene.add(box(30, 4.2, 0.9, trim, [0, 2.1, -10.3]));
  scene.add(box(0.8, 14, 28, wall, [-12, 7, 0]));
  scene.add(box(0.8, 14, 28, wall, [12, 7, 0]));
  // Night window & framed dining portrait
  scene.add(box(0.3, 6.2, 6.8, new THREE.MeshBasicMaterial({ color: "#273b5c", fog: false }), [-11.5, 7.6, -3.0], [0, 0, 0], false));
  scene.add(box(4.6, 3.2, 0.25, oak, [0, 7.0, -9.9]));
  scene.add(box(3.9, 2.5, 0.15, std("#c8b6a2"), [0, 7.0, -9.8], [0, 0, 0], false));

  // Corner warm floor lamp & side credenza
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 6.4, 8), std("#2a2e38", 0.5, 0.4));
  lampPole.position.set(7.8, 3.2, -7.8); scene.add(lampPole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.05, 1.3, 12), new THREE.MeshBasicMaterial({ color: "#ffdfa8", fog: false }));
  shade.position.set(7.8, 6.7, -7.8); scene.add(shade);

  // Dining Table (`[0, 0, -2.2]`, top at `y = 1.72`) + plates, pasta, glasses, candle
  const tbl = box(6.8, 0.22, 4.2, oak, [0, 1.62, -2.2]);
  scene.add(tbl);
  for (const lx of [-2.9, 2.9]) for (const lz of [-3.9, -0.5]) scene.add(box(0.35, 1.55, 0.35, oak, [lx, 0.78, lz]));
  // Chairs
  for (const cx of [-3.9, 3.9]) {
    scene.add(box(1.5, 0.2, 1.5, oak, [cx, 1.15, -2.2]));
    scene.add(box(0.22, 2.6, 1.5, oak, [cx + (cx < 0 ? -0.68 : 0.68), 2.35, -2.2]));
  }
  // Plates, food, glasses & center candle
  for (const px of [-2.0, 2.0]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.55, 0.08, 16), std("#f7f4ec", 0.4));
    plate.position.set(px, 1.77, -2.2); scene.add(plate);
    const meal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 10), std("#d98b4e"));
    meal.position.set(px, 1.82, -2.2); scene.add(meal);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.52, 10), std("#bfe2f7", 0.2, 0.1));
    glass.position.set(px + (px < 0 ? 0.6 : -0.6), 1.98, -2.9); scene.add(glass);
  }
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.48, 10), std("#f2d0a8"));
  candle.position.set(0, 1.96, -2.2); scene.add(candle);
  scene.add(box(0.10, 0.22, 0.10, new THREE.MeshBasicMaterial({ color: "#ffbe48", fog: false }), [0, 2.30, -2.2], [0, 0, 0], false));
  return [];
};

export type KitchenTestParams = {
  panMode?: "counter" | "falling" | "floor";
  drawerMode?: "closed" | "opening" | "open";
  shadowSweep?: boolean;
  brightPool?: boolean;
};

/** 2. Detailed Modern Kitchen with Front Kitchen Island Sink + Sliding Drawer + Illuminated Back Wall for Creeping Shadow! */
export const buildKitchenTest = (scene: THREE.Scene, p: KitchenTestParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.72 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wall = std("#f2eee5", 0.9, 0), cab = std("#3d5066", 0.75, 0.05), topMat = std("#f3efe6", 0.35, 0.05);
  const chrome = std("#c4cbd4", 0.22, 0.85);
  // Back wall (`z = -6.4`) + warm lit white subway-tile backsplash (`z = -5.95`) for clean shadow silhouette!
  scene.add(box(30, 14, 0.8, wall, [0, 7, -6.4]));
  scene.add(box(16.5, 5.4, 0.15, new THREE.MeshStandardMaterial({ map: backsplashTex(), roughness: 0.5 }), [0, 4.7, -5.95]));
  scene.add(box(0.8, 14, 24, wall, [-10.5, 7, 0]));
  scene.add(box(0.8, 14, 24, wall, [10.5, 7, 0]));
  scene.add(box(6.0, 2.8, 1.4, cab, [-5.0, 9.0, -5.4]));
  scene.add(box(6.0, 2.8, 1.4, cab, [5.0, 9.0, -5.4]));
  scene.add(box(14.0, 0.14, 0.2, new THREE.MeshBasicMaterial({ color: "#ffe7b5", fog: false }), [0, 7.45, -5.3], [0, 0, 0], false));

  // Modern Central Kitchen Island (`x = -3.8..+3.8, z = -2.2`, waist top `y = 1.98`) — faces actors cleanly toward +Z cameras!
  scene.add(box(7.8, 1.88, 2.4, cab, [0, 0.94, -2.2]));
  scene.add(box(8.1, 0.20, 2.65, topMat, [0, 1.98, -2.2]));

  // Stainless Steel Sink Basin recessed on Island (`[0, 2.09, -2.2]`) + Chrome Faucet on right corner + Drying Plates!
  scene.add(box(2.8, 0.08, 1.65, std("#8a939e", 0.3, 0.8), [0, 2.09, -2.2]));
  scene.add(box(2.4, 0.06, 1.35, std("#4b535e", 0.2, 0.7), [0, 2.12, -2.2]));
  scene.add(box(0.16, 1.05, 0.16, chrome, [1.1, 2.60, -2.05]));
  scene.add(box(0.45, 0.16, 0.16, chrome, [0.92, 3.07, -2.05]));
  scene.add(box(0.08, 0.92, 0.08, new THREE.MeshBasicMaterial({ color: "#b8e6ff", fog: false }), [0.74, 2.60, -2.05], [0, 0, 0], false));
  for (let i = 0; i < 4; i++) {
    const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.07, 14), std("#faf8f2"));
    dp.position.set(2.2 + i * 0.26, 2.48, -2.2); dp.rotation.z = Math.PI / 2 - 0.15; scene.add(dp);
  }
  const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.62, 10), std("#5ca880"));
  soap.position.set(1.55, 2.38, -2.55); scene.add(soap);

  // Pull-out Drawer on FRONT face of Island (`x = 2.4, y = 1.50, z = -0.95`) w/ crisp clinic-marked medical envelope!
  const drawer = new THREE.Group();
  drawer.position.set(2.4, 1.50, -0.95);
  drawer.add(box(2.4, 0.56, 1.6, cab, [0, 0, -0.7]));
  drawer.add(box(2.5, 0.62, 0.16, std("#314254", 0.7), [0, 0, 0.10]));
  drawer.add(box(0.70, 0.10, 0.14, chrome, [0, 0, 0.22]));
  // Clinic envelope with crisp readable audiology sheet peeking cleanly inside drawer
  const envCard = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.05, 1.15),
    [std("#e8edf5"), std("#e8edf5"), new THREE.MeshBasicMaterial({ map: audiologyReportTex(), fog: false }), std("#e8edf5"), std("#e8edf5"), std("#e8edf5")],
  );
  envCard.position.set(0, 0.26, 0.05); envCard.rotation.y = 0.08;
  drawer.add(envCard);
  if (p.drawerMode === "open") drawer.position.z = 0.25;
  scene.add(drawer);

  // Shiny Light-Silver Metal Frying Pan on left Island corner (`x = -2.6, z = -1.45`)
  const pan = new THREE.Group();
  const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.68, 0.22, 18), std("#cfd6df", 0.20, 0.88));
  const panIn = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.62, 0.24, 18), std("#464d57", 0.35, 0.6));
  const handle = box(0.18, 0.12, 1.25, std("#1e2126"), [0, 0.05, 1.10]);
  pan.add(panBody, panIn, handle);
  const pm = p.panMode ?? "counter";
  if (pm === "counter") {
    pan.position.set(-2.6, 2.21, -1.45); pan.rotation.y = 0.22;
  } else if (pm === "floor") {
    pan.position.set(-2.5, 0.14, 0.35); pan.rotation.set(0.04, 0.62, 0.08);
  } else {
    pan.position.set(-2.6, 2.21, -1.45);
  }
  scene.add(pan);

  // Creeping dark shadow silhouette across illuminated white subway-tile backsplash (`z = -5.85`)
  let shadowObj: THREE.Group | null = null;
  if (p.shadowSweep) {
    shadowObj = new THREE.Group();
    const sMat = new THREE.MeshBasicMaterial({ color: "#12151e", transparent: true, opacity: 0.62, fog: false });
    shadowObj.add(box(2.0, 3.8, 0.05, sMat, [0, 4.0, -5.82], [0, 0, 0], false));
    const sHead = new THREE.Mesh(new THREE.CircleGeometry(0.82, 16), sMat);
    sHead.position.set(0, 6.5, -5.80);
    shadowObj.add(sHead);
    shadowObj.position.x = -3.8;
    scene.add(shadowObj);
  }

  // Warm overhead golden kitchen light pool for final beat
  if (p.brightPool) {
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 24),
      new THREE.MeshBasicMaterial({ color: "#fff1c7", transparent: true, opacity: 0.38, fog: false }),
    );
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, -4.0);
    scene.add(pool);
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (pm === "falling") {
        const u = Math.min(1, f / 12);
        pan.position.set(-2.6 + u * 0.1, 2.21 * (1 - u * u) + 0.14, -1.45 + u * 1.8);
        pan.rotation.set(u * 0.4, 0.22 + u * 0.4, u * 0.25);
      }
      if (p.drawerMode === "opening") {
        const u = Math.min(1, f / 22);
        drawer.position.z = -0.95 + 1.2 * (1 - (1 - u) * (1 - u));
      }
      if (shadowObj) {
        const u = Math.min(1, f / 26);
        shadowObj.position.x = -3.8 + u * 3.2;
      }
    },
  }];
};

export type AudiologyMacroParams = {
  item: "audiologyReport" | "transferLetter" | "threeSecClock";
};

/** 3. Crisp Upper-58% Macro Tabletop Inserts ('threeSecClock', 'audiologyReport', 'transferLetter') */
export const buildAudiologyMacro = (scene: THREE.Scene, p: AudiologyMacroParams): Vfx[] => {
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex("#d4af87", "#a67d52"), roughness: 0.65 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  if (p.item === "audiologyReport") {
    scene.add(box(3.15, 0.06, 3.9, new THREE.MeshBasicMaterial({ map: audiologyReportTex(), fog: false }), [0, 0.14, -0.35], [0, 0, 0], false));
  } else if (p.item === "transferLetter") {
    scene.add(box(3.15, 0.06, 3.85, new THREE.MeshBasicMaterial({ map: transferOfferTex(), fog: false }), [0, 0.14, -0.35], [0, 0, 0], false));
  } else {
    scene.add(box(3.6, 0.22, 2.0, std("#1e232b", 0.4, 0.5), [0, 0.18, -0.35]));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.75), new THREE.MeshBasicMaterial({ map: clockTex(3), fog: false }));
    scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.30, -0.35);
    scene.add(scr);
  }
  return [];
};
