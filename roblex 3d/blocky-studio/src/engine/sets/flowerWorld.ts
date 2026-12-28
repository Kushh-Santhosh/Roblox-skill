// Ultra-detailed sets & high-res hero prop textures for 'flower-card':
//   - flowerShop: artisan flower boutique with rose/tulip bucket racks, glass bouquet display, wooden counter, wrapped bouquet, & Olivia account screen.
//   - coupleLivingRoom: sunlit apartment with sectional sofa, bookshelves, framed portrait, marble coffee table (bouquet/invite/planner), bay window & entry doorway.
//   - cardMacroDesk: tactile marble/kraft tabletop strewn with roses & petals framing crisp readable cards/phones ('oliviaCard', 'phoneAccount', 'phoneMom', 'envelopeJake', 'inviteNames', 'inviteLastName').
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

const woodTex = (a = "#c99c70", b = "#91623a") => {
  const t = ctex(`fwWood:${a}:${b}`, 512, 512, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? a : b;
      g.globalAlpha = i % 2 === 0 ? 1 : 0.16;
      g.fillRect(0, i * 64, 512, 62);
      g.globalAlpha = 1;
      g.fillStyle = b;
      g.fillRect(0, i * 64 + 62, 512, 2);
      g.fillRect(((i * 157 + 60) % 420) + 40, i * 64, 2, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  return t;
};

const tileTex = () => {
  const t = ctex("fwTile", 256, 256, (g) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = (r + c) % 2 === 0 ? "#efe7d8" : "#d8cbb8";
      g.fillRect(c * 64, r * 64, 64, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
  return t;
};

/** High-resolution crisp canvas textures for handheld/tabletop/macro props */
export const oliviaCardTex = () =>
  ctex("fw:oliviaCard", 512, 360, (g) => {
    g.fillStyle = "#fffcf5"; g.fillRect(0, 0, 512, 360);
    g.strokeStyle = "#e0b6c2"; g.lineWidth = 8; g.strokeRect(14, 14, 484, 332);
    // tiny floral heart badge
    g.fillStyle = "#d93b5c";
    g.beginPath(); g.arc(246, 56, 12, 0, Math.PI * 2); g.arc(266, 56, 12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(234, 60); g.lineTo(256, 84); g.lineTo(278, 60); g.fill();
    g.textAlign = "center";
    g.fillStyle = "#2b2528"; g.font = "italic bold 32px Georgia, serif";
    g.fillText("To my beautiful", 256, 128);
    g.fillStyle = "#c92045"; g.font = "italic bold 48px Georgia, serif";
    g.fillText("Olivia,", 256, 180);
    g.fillStyle = "#2b2528"; g.font = "27px Georgia, serif";
    g.fillText("I can't wait to see you tonight.", 256, 236);
    g.font = "italic bold 34px Georgia, serif";
    g.fillText("Love, Jake", 256, 298);
  });

export const inviteCardTex = (highlightLast = false) =>
  ctex(`fw:invite:${highlightLast}`, 512, 680, (g) => {
    g.fillStyle = "#fcf7ec"; g.fillRect(0, 0, 512, 680);
    g.strokeStyle = "#c9a24b"; g.lineWidth = 10; g.strokeRect(18, 18, 476, 644);
    g.strokeStyle = "#e4ca82"; g.lineWidth = 3; g.strokeRect(32, 32, 448, 616);
    g.textAlign = "center";
    g.fillStyle = "#8a6d2f"; g.font = "bold 22px Georgia, serif";
    g.fillText("WEDDING INVITATION", 256, 108);
    g.fillStyle = "#b8903b"; g.fillRect(140, 128, 232, 3);
    g.fillStyle = "#4d4338"; g.font = "italic 24px Georgia, serif";
    g.fillText("Requesting the honor of your presence", 256, 184);
    g.fillText("for the marriage of", 256, 218);

    g.fillStyle = "#1f242c"; g.font = "italic bold 56px Georgia, serif";
    g.fillText("Emma", 256, 304);
    g.fillStyle = "#b8903b"; g.font = "italic 40px Georgia, serif";
    g.fillText("&", 256, 356);
    g.fillStyle = "#b8233a"; g.font = "italic bold 60px Georgia, serif";
    g.fillText("Mark", 256, 424);

    if (highlightLast) {
      g.fillStyle = "rgba(255, 224, 110, 0.45)";
      g.fillRect(104, 444, 304, 62);
      g.strokeStyle = "#c92038"; g.lineWidth = 4;
      g.strokeRect(104, 444, 304, 62);
    }
    g.fillStyle = "#1f242c"; g.font = "bold 44px Georgia, serif";
    g.fillText("MILLER", 256, 490);

    g.fillStyle = "#6e6252"; g.font = "22px Georgia, serif";
    g.fillText("SATURDAY  •  4:00 PM", 256, 566);
    g.fillText("ST. JUDE GARDEN PAVILION", 256, 602);
  });

export const envelopeTex = () =>
  ctex("fw:envelope", 512, 340, (g) => {
    g.fillStyle = "#f9f1df"; g.fillRect(0, 0, 512, 340);
    g.strokeStyle = "#c9a24b"; g.lineWidth = 8; g.strokeRect(14, 14, 484, 312);
    g.strokeStyle = "#d9caa8"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(18, 18); g.lineTo(256, 168); g.lineTo(494, 18); g.stroke();
    // wax seal
    g.fillStyle = "#b8293d"; g.beginPath(); g.arc(256, 164, 28, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#e0b65c"; g.lineWidth = 3; g.stroke();
    g.textAlign = "center"; g.fillStyle = "#1f242c"; g.font = "italic bold 50px Georgia, serif";
    g.fillText("Jake Miller", 256, 268);
  });

const phoneScreenTex = (mode: "account" | "mom") =>
  ctex(`fw:phone:${mode}`, 360, 640, (g) => {
    if (mode === "account") {
      g.fillStyle = "#fff7fa"; g.fillRect(0, 0, 360, 640);
      g.fillStyle = "#e04870"; g.fillRect(0, 0, 360, 96);
      g.fillStyle = "#fff"; g.font = "bold 26px sans-serif"; g.textAlign = "center";
      g.fillText("BLOOM & CO.", 180, 60);
      g.fillStyle = "#222"; g.font = "bold 22px sans-serif";
      g.fillText("SAVED RECIPIENT", 180, 152);
      g.fillStyle = "#ffe5ec"; g.fillRect(28, 176, 304, 130);
      g.strokeStyle = "#e04870"; g.lineWidth = 4; g.strokeRect(28, 176, 304, 130);
      g.fillStyle = "#c21d48"; g.font = "bold 46px sans-serif";
      g.fillText("OLIVIA", 180, 240);
      g.fillStyle = "#555"; g.font = "18px sans-serif";
      g.fillText("(No-Wedding-Markup Alias)", 180, 282);
      g.fillStyle = "#3a8f5e"; g.font = "bold 22px sans-serif";
      g.fillText("SAVED 40% ON FLOWERS ✓", 180, 368);
      g.fillStyle = "#e04870"; g.fillRect(54, 440, 252, 66);
      g.fillStyle = "#fff"; g.font = "bold 24px sans-serif";
      g.fillText("BOUQUET ORDERED", 180, 482);
    } else {
      g.fillStyle = "#121a28"; g.fillRect(0, 0, 360, 640);
      g.textAlign = "center";
      g.fillStyle = "#9ab0cf"; g.font = "24px sans-serif";
      g.fillText("MOBILE CALL", 180, 120);
      g.fillStyle = "#4fa87a"; g.beginPath(); g.arc(180, 240, 66, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff"; g.font = "bold 54px sans-serif";
      g.fillText("M", 180, 258);
      g.font = "bold 42px sans-serif";
      g.fillText("MOM", 180, 362);
      g.fillStyle = "#6fe09c"; g.font = "24px sans-serif";
      g.fillText("Connected  00:12", 180, 408);
      g.fillStyle = "#e04545"; g.beginPath(); g.arc(180, 526, 38, 0, Math.PI * 2); g.fill();
    }
  });

/** Reusable detailed plush wrapped rose bouquet mesh */
export const buildBouquetMesh = (scale = 1, withCard = true) => {
  const g = new THREE.Group();
  const wrap = std("#d4b48c", 0.9, 0), ribbon = std("#d93b5c", 0.55, 0.05);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.85, 8), wrap);
  cone.rotation.x = Math.PI; cone.position.y = 0.85;
  g.add(cone);
  g.add(box(0.55, 0.25, 0.55, ribbon, [0, 0.52, 0]));
  const roseCols = ["#d6243d", "#ef4a68", "#f78ea4", "#c91c34", "#f55d7a"];
  const leaf = std("#3d8448", 0.8, 0);
  const pts: [number, number, number][] = [
    [0, 1.85, 0], [-0.46, 1.72, 0.28], [0.46, 1.72, 0.28], [-0.36, 1.75, -0.34],
    [0.36, 1.75, -0.34], [0, 1.66, 0.50], [0, 1.68, -0.46], [-0.62, 1.56, -0.04], [0.62, 1.56, -0.04],
  ];
  pts.forEach(([x, y, z], i) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), std(roseCols[i % roseCols.length], 0.65, 0));
    b.position.set(x, y, z); b.castShadow = true;
    g.add(b);
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(box(0.38, 0.08, 0.55, leaf, [Math.cos(a) * 0.72, 1.52, Math.sin(a) * 0.72], [0.25, a, 0]));
  }
  if (withCard) {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.60, 0.04),
      [std("#fffcf5"), std("#fffcf5"), std("#fffcf5"), std("#fffcf5"), new THREE.MeshBasicMaterial({ map: oliviaCardTex(), fog: false }), std("#fffcf5")],
    );
    card.position.set(0.05, 1.05, 0.62);
    card.rotation.set(-0.28, 0.08, 0.05);
    g.add(card);
  }
  g.scale.setScalar(scale);
  return g;
};

/** 1. Artisan Flower Shop Boutique ("I had ordered a huge bouquet for my girlfriend Emma.") */
export const buildFlowerShop = (scene: THREE.Scene, _p: Record<string, unknown>, seed: number): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wall = std("#f7f1e5", 0.9, 0), sage = std("#6b8c78", 0.85, 0), oak = std("#8c5e38", 0.7, 0.04);
  scene.add(box(30, 14, 0.8, wall, [0, 7, -10]));
  scene.add(box(30, 4.2, 0.9, sage, [0, 2.1, -9.9]));
  scene.add(box(0.8, 14, 28, wall, [-11.5, 7, 0]));
  scene.add(box(0.8, 14, 28, wall, [11.5, 7, 0]));
  // Sunlit shop window on right + sidewalk sky glow
  scene.add(box(0.3, 6.8, 8.6, new THREE.MeshBasicMaterial({ color: "#d8eeff", fog: false }), [11.0, 7.2, -2.5], [0, 0, 0], false));
  // Neon/painted wooden shop banner above shelves
  scene.add(box(12.5, 2.0, 0.35, std("#f0d8e0"), [0, 10.6, -9.4]));

  // Flower bucket display shelves on back wall filled with bright bouquets!
  const cols = ["#d62944", "#f57692", "#f6c938", "#f7f4ec", "#9e68c4", "#f06a48"];
  for (let row = 0; row < 2; row++) {
    const sy = 2.6 + row * 3.1;
    scene.add(box(18, 0.35, 2.0, oak, [0, sy, -8.6]));
    for (let i = 0; i < 9; i++) {
      const bx = -7.6 + i * 1.9;
      scene.add(box(1.1, 1.3, 1.1, std("#d6cfc2"), [bx, sy + 0.8, -8.6]));
      for (let f = 0; f < 3; f++) {
        const ball = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.42, 0),
          std(cols[(i + row * 3 + f + seed) % cols.length], 0.65, 0),
        );
        ball.position.set(bx + (f - 1) * 0.28, sy + 1.65 + (f % 2) * 0.16, -8.6 + (f % 2 - 0.5) * 0.25);
        ball.castShadow = true; scene.add(ball);
      }
    }
  }

  // Front wooden service counter (`z = -2.8`, top `y = 2.52`) with lying rose bouquet on left & centered OLIVIA tablet!
  scene.add(box(11.0, 2.3, 2.6, oak, [0, 1.15, -2.8]));
  scene.add(box(11.4, 0.25, 2.9, std("#f0e9db", 0.5, 0.05), [0, 2.42, -2.8]));
  const heroBq = buildBouquetMesh(0.85, true);
  heroBq.position.set(-2.4, 2.75, -2.5); heroBq.rotation.set(1.38, 0.22, 0.08);
  scene.add(heroBq);

  // Floral POS Tablet displaying "SAVED RECIPIENT: OLIVIA" clearly centered on counter
  scene.add(box(1.7, 1.25, 0.16, std("#20242c"), [0.65, 3.18, -2.4], [-0.18, -0.06, 0]));
  const tabScr = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.06), new THREE.MeshBasicMaterial({ map: phoneScreenTex("account"), fog: false }));
  tabScr.position.set(0.64, 3.20, -2.31); tabScr.rotation.set(-0.18, -0.06, 0);
  scene.add(tabScr);
  return [];
};

export type LivingRoomParams = {
  tableMode?: "bouquet" | "invite" | "planner";
  door?: "closed" | "opening" | "open";
};

/** 2. Detailed Modern Couple Living Room & Foyer (sectional sofa, framed portrait, plants, bookshelf, marble coffee table, open foyer door) */
export const buildCoupleLivingRoom = (scene: THREE.Scene, p: LivingRoomParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const rugTex = ctex("fwRug", 512, 512, (g) => {
    g.fillStyle = "#efe6d8"; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#8ca696"; g.lineWidth = 20; g.strokeRect(24, 24, 464, 464);
    g.strokeStyle = "#d99ca8"; g.lineWidth = 10; g.strokeRect(60, 60, 392, 392);
  });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.06, 9.2), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 }));
  rug.position.set(0, 0.03, -2.4); rug.receiveShadow = true; scene.add(rug);

  // Walls + Foyer doorway gap at right (`x = 6.8..10.8, z = -10.4`)
  const wallTop = std("#f5efe5", 0.9, 0), sage = std("#6b8879", 0.85, 0), trim = std("#ebe4d6", 0.7, 0);
  const oak = std("#8c623d", 0.68, 0.05), walnut = std("#4a311f", 0.65, 0.05);
  scene.add(box(19.5, 14, 0.8, wallTop, [-3.0, 7, -10.5]));
  scene.add(box(19.5, 4.4, 0.9, sage, [-3.0, 2.2, -10.42]));
  scene.add(box(19.5, 0.35, 1.0, trim, [-3.0, 4.45, -10.4]));
  scene.add(box(5.0, 5.8, 0.8, wallTop, [8.8, 11.1, -10.5]));
  scene.add(box(12, 12, 0.4, std("#e5dccd", 0.85, 0), [8.8, 6.0, -14.5], [0, 0, 0], false)); // doorway hallway
  scene.add(box(0.8, 14, 28, wallTop, [-12.2, 7, 0]));
  scene.add(box(0.8, 14, 28, wallTop, [11.8, 7, 0]));
  scene.add(box(0.3, 6.4, 7.2, std("#d9ecfa", 0.3, 0), [-11.6, 7.6, -2.5], [0, 0, 0], false)); // sunny window

  // Hinged Apartment Entry Door at x = 6.8, z = -10.2
  const doorPivot = new THREE.Group();
  doorPivot.position.set(6.8, 0, -10.2);
  doorPivot.add(box(3.9, 8.2, 0.28, std("#ede8dd", 0.65, 0.05), [1.95, 4.1, 0]));
  doorPivot.add(box(0.28, 0.28, 0.45, std("#d6ad4a", 0.3, 0.8), [3.45, 3.8, 0.05], [0, 0, 0], false));
  if (p.door === "open") doorPivot.rotation.y = 1.15;
  scene.add(doorPivot);

  // Cozy Sectional Sofa (`z = -6.6`) + colorful cushions
  scene.add(box(9.4, 1.6, 3.4, std("#e3ddd2", 0.92, 0), [-1.6, 0.8, -6.8]));
  scene.add(box(9.4, 2.2, 0.9, std("#d8d1c4", 0.92, 0), [-1.6, 2.3, -8.1]));
  scene.add(box(1.1, 1.5, 1.3, std("#d96b82", 0.9, 0), [-4.4, 2.2, -7.2], [-0.2, 0.2, 0.15]));
  scene.add(box(1.1, 1.5, 1.3, std("#689480", 0.9, 0), [-0.8, 2.2, -7.2], [-0.2, -0.1, -0.1]));
  scene.add(box(1.1, 1.5, 1.3, std("#e5c273", 0.9, 0), [1.4, 2.2, -7.2], [-0.2, 0.1, 0.1]));

  // Framed Couple Portrait + Botanical Art on Back Wall
  const picTex = ctex("fwPortrait", 320, 240, (g) => {
    g.fillStyle = "#dceefb"; g.fillRect(0, 0, 320, 240);
    g.fillStyle = "#7db56f"; g.fillRect(0, 185, 320, 55);
    g.fillStyle = "#446652"; g.fillRect(82, 134, 56, 72);
    g.fillStyle = "#f6c724"; g.fillRect(94, 86, 32, 42);
    g.fillStyle = "#b54f74"; g.fillRect(178, 138, 56, 68);
    g.fillStyle = "#f1c4a0"; g.fillRect(190, 90, 32, 42);
    g.fillStyle = "#e04870"; g.beginPath(); g.arc(154, 108, 10, 0, Math.PI * 2); g.arc(168, 108, 10, 0, Math.PI * 2); g.fill();
  });
  scene.add(box(4.4, 3.2, 0.25, walnut, [-1.8, 6.8, -10.0]));
  const artM = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), new THREE.MeshBasicMaterial({ map: picTex, fog: false }));
  artM.position.set(-1.8, 6.8, -9.85); scene.add(artM);

  // Bookshelf + Indoor Floor Plant on Left (`x = -9.6`)
  scene.add(box(2.6, 8.6, 1.8, oak, [-10.0, 4.3, -8.2]));
  const bkCols = ["#c9425a", "#4e80a8", "#d6a648", "#588c6c", "#986ea8"];
  for (let s = 0; s < 3; s++) for (let b = 0; b < 5; b++) {
    scene.add(box(0.36, 1.0, 1.1, std(bkCols[(s + b) % bkCols.length]), [-10.8 + b * 0.42, 2.4 + s * 2.1, -8.0]));
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.48, 1.4, 10), std("#c97e56"));
  pot.position.set(-8.0, 0.7, -8.2); pot.castShadow = true; scene.add(pot);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    scene.add(box(0.45, 1.4, 0.45, std("#3c8549"), [-8.0 + Math.cos(a) * 0.35, 2.1, -8.2 + Math.sin(a) * 0.35], [0.25, a, 0.2]));
  }

  // Round Marble & Walnut Coffee Table at `[0, 0, -1.6]` (low top at `y = 1.72` -> well below all faces!)
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.22, 24), std("#f5f1e8", 0.35, 0.05));
  tblTop.position.set(0, 1.62, -1.6); tblTop.receiveShadow = true; tblTop.castShadow = true; scene.add(tblTop);
  const tblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.55, 12), walnut);
  tblLeg.position.set(0, 0.78, -1.6); scene.add(tblLeg);
  // Scented Candle on table edge
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 10), std("#e8a898"));
  candle.position.set(-1.55, 1.94, -2.1); scene.add(candle);
  scene.add(box(0.10, 0.18, 0.10, new THREE.MeshBasicMaterial({ color: "#ffbe48", fog: false }), [-1.55, 2.22, -2.1], [0, 0, 0], false));

  const mode = p.tableMode ?? "bouquet";
  if (mode === "bouquet") {
    const bq = buildBouquetMesh(0.88, false);
    bq.position.set(0.35, 1.82, -1.9); bq.rotation.set(1.42, 0.25, -0.2);
    scene.add(bq);
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.06, 1.16),
      [std("#fffcf5"), std("#fffcf5"), new THREE.MeshBasicMaterial({ map: oliviaCardTex(), fog: false }), std("#fffcf5"), std("#fffcf5"), std("#fffcf5")],
    );
    card.position.set(-0.35, 1.76, -0.95); card.rotation.y = 0.12;
    scene.add(card);
  } else if (mode === "invite") {
    scene.add(box(1.45, 0.05, 0.96, new THREE.MeshBasicMaterial({ map: envelopeTex(), fog: false }), [-0.85, 1.76, -1.3], [0, 0.18, 0], false));
    const inv = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.05, 1.80),
      [std("#fcf7ec"), std("#fcf7ec"), new THREE.MeshBasicMaterial({ map: inviteCardTex(false), fog: false }), std("#fcf7ec"), std("#fcf7ec"), std("#fcf7ec")],
    );
    inv.position.set(0.65, 1.76, -1.45); inv.rotation.y = -0.14;
    scene.add(inv);
  } else {
    scene.add(box(1.55, 0.18, 1.95, std("#f0b6c6"), [0.25, 1.82, -1.5], [0, 0.2, 0]));
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.48, 12), std("#dce8f2"));
    mug.position.set(-0.95, 1.96, -1.85); mug.castShadow = true; scene.add(mug);
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (p.door === "opening") {
        const u = Math.min(1, f / 24);
        doorPivot.rotation.y = 1.15 * (1 - (1 - u) * (1 - u));
      }
    },
  }];
};

export type CardMacroParams = {
  item: "oliviaCard" | "phoneAccount" | "phoneMom" | "envelopeJake" | "inviteNames" | "inviteLastName";
};

/** 3. Studio Tabletop Macro Inspection Set (zero caption collision when framed cleanly in upper 58% of 9:16!) */
export const buildCardMacroDesk = (scene: THREE.Scene, p: CardMacroParams): Vfx[] => {
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex("#dfc09d", "#b58b60"), roughness: 0.65 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  // Decorative kraft bouquet tucked cleanly into upper-left corner without ever touching card/phone text!
  if (p.item === "oliviaCard" || p.item === "phoneAccount") {
    const bq = buildBouquetMesh(0.95, false);
    bq.position.set(-2.55, 0.28, -2.85); bq.rotation.set(1.45, 0.45, -0.4);
    scene.add(bq);
  }
  const petalCols = ["#d6243d", "#f05c79", "#f8a6b8"];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    scene.add(box(0.40, 0.06, 0.32, std(petalCols[i % 3]), [Math.cos(a) * 3.3, 0.04, -0.3 + Math.sin(a) * 2.8], [0, a, 0], false));
  }

  if (p.item === "oliviaCard") {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.08, 2.4),
      [std("#fffcf5"), std("#fffcf5"), new THREE.MeshBasicMaterial({ map: oliviaCardTex(), fog: false }), std("#fffcf5"), std("#fffcf5"), std("#fffcf5")],
    );
    card.position.set(0.1, 0.14, -0.35);
    scene.add(card);
  } else if (p.item === "phoneAccount" || p.item === "phoneMom") {
    scene.add(box(2.15, 0.16, 3.8, std("#1a1d24", 0.35, 0.4), [0, 0.12, -0.45]));
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.94, 3.45),
      new THREE.MeshBasicMaterial({ map: phoneScreenTex(p.item === "phoneAccount" ? "account" : "mom"), fog: false }),
    );
    scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.21, -0.45);
    scene.add(scr);
  } else if (p.item === "envelopeJake") {
    const env = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.08, 2.34),
      [std("#f9f1df"), std("#f9f1df"), new THREE.MeshBasicMaterial({ map: envelopeTex(), fog: false }), std("#f9f1df"), std("#f9f1df"), std("#f9f1df")],
    );
    env.position.set(0, 0.14, -0.35);
    scene.add(env);
  } else {
    const inv = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.08, 3.65),
      [std("#fcf7ec"), std("#fcf7ec"), new THREE.MeshBasicMaterial({ map: inviteCardTex(p.item === "inviteLastName"), fog: false }), std("#fcf7ec"), std("#fcf7ec"), std("#fcf7ec")],
    );
    inv.position.set(0, 0.14, -0.45);
    scene.add(inv);
  }
  return [];
};
