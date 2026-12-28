// Realistic modern couple's apartment sets for "under-the-bed":
//   - coupleBedroom: warm sunlit oak-plank floor, sage-and-cream paneled walls, tall-clearance queen bed,
//     framed couple photo on console, round oak table with colorful pen cup + chair, readable breakup/reply letter,
//     and an animated hinged bedroom door opening/closing into a bright hallway.
//   - coupleEntryway: sunlit modern apartment foyer with front door slamming shut cleanly unobstructed.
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
  m.position.set(...p);
  m.rotation.set(...rot);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
};

/** Realistic sunlit oak wood-plank texture (repeats across room floor). */
const woodFloorTex = () => {
  const t = ctex("woodPlanks", 512, 512, (g) => {
    g.fillStyle = "#cda379"; g.fillRect(0, 0, 512, 512);
    const tones = ["#c89b70", "#d4ae84", "#be9266", "#cfa67b", "#d9b58b"];
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      g.fillStyle = tones[row % tones.length];
      g.fillRect(0, y, 512, 62);
      // subtle wood grain streaks
      g.fillStyle = "rgba(110, 68, 32, 0.14)";
      for (let k = 0; k < 6; k++) g.fillRect(0, y + 8 + k * 9, 512, 2);
      // plank seam + staggered end joints
      g.fillStyle = "#7a5230";
      g.fillRect(0, y + 62, 512, 2);
      const jx = ((row * 173 + 80) % 420) + 40;
      g.fillRect(jx, y, 2, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
};

export const letterPaperTex = (mode: "breakup" | "reply") =>
  ctex(`letter2:${mode}`, 512, 640, (g) => {
    g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 512, 640);
    g.strokeStyle = "#d9cdb4"; g.lineWidth = 6; g.strokeRect(12, 12, 488, 616);
    g.strokeStyle = "rgba(130, 160, 195, 0.35)"; g.lineWidth = 2;
    for (let y = 96; y < 596; y += 44) { g.beginPath(); g.moveTo(36, y); g.lineTo(476, y); g.stroke(); }
    g.fillStyle = "#1f242c";
    g.font = "italic bold 35px Georgia, serif";
    g.textAlign = "left";
    g.fillText("I'm tired of you.", 42, 130);
    g.fillText("Never call me again.", 42, 184);
    // broken heart sketch on the breakup note
    g.strokeStyle = "#31538a"; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(426, 152); g.bezierCurveTo(426, 130, 456, 130, 456, 154);
    g.lineTo(426, 188); g.lineTo(396, 154); g.bezierCurveTo(396, 130, 426, 130, 426, 152);
    g.stroke();
    g.beginPath(); g.moveTo(426, 152); g.lineTo(418, 164); g.lineTo(432, 174); g.lineTo(424, 186); g.stroke();

    if (mode === "reply") {
      g.strokeStyle = "#d9384a"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(40, 236); g.lineTo(468, 236); g.stroke();
      g.fillStyle = "#c92a42";
      g.font = "bold 32px sans-serif";
      g.fillText("I can see your feet", 42, 322);
      g.fillText("under the bed, idiot.", 42, 372);
      g.fillStyle = "#1c4eb8";
      g.fillText("I'm going out to", 42, 454);
      g.fillText("buy bread.", 42, 504);
    }
  });

const couplePhotoTex = () =>
  ctex("couplePhoto", 384, 288, (g) => {
    g.fillStyle = "#d9ecfa"; g.fillRect(0, 0, 384, 288);
    g.fillStyle = "#88b87a"; g.fillRect(0, 224, 384, 64);
    // Cute blocky couple smiling together inside picture frame
    // Narrator (yellow LEGO)
    g.fillStyle = "#232c3b"; g.fillRect(92, 158, 72, 92);
    g.fillStyle = "#f6c724"; g.fillRect(108, 96, 42, 54);
    g.fillStyle = "#1c1e26"; g.fillRect(104, 86, 50, 22);
    g.fillStyle = "#111"; g.beginPath(); g.arc(121, 120, 4, 0, Math.PI * 2); g.arc(137, 120, 4, 0, Math.PI * 2); g.fill();
    // Emma (lavender top)
    g.fillStyle = "#8766b0"; g.fillRect(210, 166, 68, 84);
    g.fillStyle = "#5c3322"; g.fillRect(216, 94, 56, 70);
    g.fillStyle = "#f1c4a0"; g.fillRect(225, 106, 38, 48);
    g.fillStyle = "#111"; g.beginPath(); g.arc(236, 126, 3.5, 0, Math.PI * 2); g.arc(252, 126, 3.5, 0, Math.PI * 2); g.fill();
    // heart between them
    g.fillStyle = "#e05a70"; g.beginPath(); g.arc(180, 120, 10, 0, Math.PI * 2); g.arc(194, 120, 10, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(170, 123); g.lineTo(187, 144); g.lineTo(204, 123); g.fill();
  });

const artTex = (seed = 0) =>
  ctex(`coupleArt:${seed}`, 320, 240, (g) => {
    g.fillStyle = "#f4efe6"; g.fillRect(0, 0, 320, 240);
    g.fillStyle = "#8766b0"; g.beginPath(); g.arc(122, 118, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6c8c7b"; g.beginPath(); g.arc(198, 124, 42, 0, Math.PI * 2); g.fill();
  });

const rugTex = () =>
  ctex("coupleRug2", 512, 512, (g) => {
    g.fillStyle = "#ece3d4"; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#89a392"; g.lineWidth = 18; g.strokeRect(24, 24, 464, 464);
    g.strokeStyle = "#b99bc9"; g.lineWidth = 8; g.strokeRect(56, 56, 400, 400);
  });

export type CoupleBedroomParams = {
  tableLetter?: "none" | "breakup" | "reply";
  tablePen?: boolean;
  nightLamp?: boolean;
  door?: "closed" | "opening" | "open" | "closing";
};

/** Realistic sunlit couple's master bedroom with oak wood planks, hinged bedroom door to hallway, couple photo frame & round writing desk. */
export const buildCoupleBedroom = (scene: THREE.Scene, p: CoupleBedroomParams): Vfx[] => {
  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex(), roughness: 0.58, metalness: 0.04 });
  const wallTop = std("#f4eee4", 0.9, 0), sage = std("#6b8777", 0.85, 0.02);
  const trim = std("#ebe5d8", 0.7, 0.02), oak = std("#8c623d", 0.68, 0.05), walnut = std("#543823", 0.65, 0.05);

  // Sunlit oak plank floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Back wall split left/right around the bedroom doorway (doorway opening at x = -8.2..-4.0, z = -10.4)
  scene.add(box(19, 14, 0.8, wallTop, [5.5, 7, -10.5]));
  scene.add(box(19, 4.6, 0.9, sage, [5.5, 2.3, -10.42]));
  scene.add(box(19, 0.35, 1.0, trim, [5.5, 4.65, -10.4]));
  // Left section beside doorway & header above doorway
  scene.add(box(5.6, 14, 0.8, wallTop, [-11.0, 7, -10.5]));
  scene.add(box(5.6, 4.6, 0.9, sage, [-11.0, 2.3, -10.42]));
  scene.add(box(4.6, 5.6, 0.8, wallTop, [-6.1, 11.2, -10.5]));
  // Bright hallway backdrop behind the bedroom doorway
  scene.add(box(12, 12, 0.4, std("#f2ece0", 0.85, 0), [-6.1, 6.0, -15.0], [0, 0, 0], false));
  scene.add(box(0.5, 8.6, 0.9, trim, [-8.3, 4.3, -10.4]));
  scene.add(box(0.5, 8.6, 0.9, trim, [-3.9, 4.3, -10.4]));
  scene.add(box(4.9, 0.45, 0.9, trim, [-6.1, 8.4, -10.4]));

  // Hinged Bedroom Door at x = -8.1, z = -10.3 (swings inward +Z cleanly!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-8.1, 0, -10.2);
  doorPivot.add(box(4.0, 8.2, 0.28, std("#ede8dd", 0.65, 0.05), [2.0, 4.1, 0]));
  doorPivot.add(box(3.2, 3.0, 0.34, std("#dfd8ca", 0.7, 0.05), [2.0, 5.8, 0]));
  doorPivot.add(box(3.2, 2.6, 0.34, std("#dfd8ca", 0.7, 0.05), [2.0, 2.1, 0]));
  doorPivot.add(box(0.28, 0.28, 0.45, std("#d6ad4a", 0.3, 0.8), [3.55, 3.8, 0.05], [0, 0, 0], false));
  scene.add(doorPivot);

  const doorMode = p.door ?? "closed";
  if (doorMode === "open") doorPivot.rotation.y = -1.15;
  else if (doorMode === "closed") doorPivot.rotation.y = 0;

  // Side walls + sunny right-side/left-side window
  scene.add(box(0.8, 14, 28, wallTop, [-12.2, 7, 0]));
  scene.add(box(0.9, 4.6, 28, sage, [-12.12, 2.3, 0]));
  scene.add(box(0.8, 14, 28, wallTop, [11.8, 7, 0]));
  scene.add(box(0.9, 4.6, 28, sage, [11.72, 2.3, 0]));
  scene.add(box(0.3, 6.2, 6.8, std("#e2f2ff", 0.3, 0), [-11.6, 7.6, -2.5], [0, 0, 0], false));

  // Woven area rug beside the bed (leaving exposed wood planks visible in front for under-bed shots!)
  const rug = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.05, 8.6), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 0.95 }));
  rug.position.set(0.2, 0.025, -4.6);
  rug.receiveShadow = true;
  scene.add(rug);

  // Tall-clearance modern queen couple's bed at [-0.6, 0, -5.6] (legs 1.65 tall -> bright visible space underneath!)
  const bed = new THREE.Group();
  bed.position.set(-0.6, 0, -5.6);
  for (const lx of [-3.3, 3.3]) for (const lz of [-3.6, 3.6]) bed.add(box(0.45, 1.7, 0.45, walnut, [lx, 0.85, lz]));
  bed.add(box(7.2, 0.5, 8.0, oak, [0, 1.88, 0]));
  bed.add(box(7.6, 4.8, 0.55, std("#dbd4c7", 0.9, 0), [0, 3.85, -4.1]));
  bed.add(box(6.9, 0.85, 7.6, std("#f8f5ef", 0.92, 0), [0, 2.55, 0]));
  bed.add(box(7.2, 0.55, 5.2, std("#6c8a79", 0.9, 0), [0, 2.78, 1.25]));
  bed.add(box(7.25, 0.35, 1.8, std("#967bb6", 0.9, 0), [0, 2.98, 2.5]));
  bed.add(box(2.7, 0.55, 1.6, std("#435668", 0.9, 0), [-1.65, 3.18, -2.7], [0.18, 0, 0]));
  bed.add(box(2.7, 0.55, 1.6, std("#b89cd6", 0.9, 0), [1.65, 3.18, -2.7], [0.18, 0, 0]));
  scene.add(bed);

  // Framed wall art above headboard + nightstands w/ warm lamps & framed Couple Photo!
  scene.add(box(4.6, 3.2, 0.25, oak, [-0.6, 7.7, -9.9]));
  const art = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.6), new THREE.MeshBasicMaterial({ map: artTex(0) }));
  art.position.set(-0.6, 7.7, -9.75);
  scene.add(art);
  const lampGlow = new THREE.MeshBasicMaterial({ color: p.nightLamp ? "#ffd98c" : "#fff1cc", fog: false });
  scene.add(box(2.2, 2.2, 2.0, oak, [4.2, 1.1, -8.8]));
  scene.add(box(0.28, 0.8, 0.28, walnut, [4.2, 2.6, -8.8]));
  scene.add(box(0.95, 0.85, 0.95, lampGlow, [4.2, 3.3, -8.8], [0, 0, 0], false));

  // Framed couple photo standing on left nightstand [x = -4.2? Move console cleanly at [-5.8, 0, -2.4] or nightstand [4.2 -> -4.8?]]
  // Console shelf at [4.2, 0, -8.8] + dedicated framed couple photo on table [-5.6, 0, -3.2]!
  const stand = new THREE.Group();
  stand.position.set(-5.8, 0, -3.6);
  stand.add(box(2.6, 2.4, 1.8, oak, [0, 1.2, 0]));
  stand.add(box(2.2, 1.7, 0.18, walnut, [0, 3.25, 0], [-0.15, 0.4, 0]));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.4), new THREE.MeshBasicMaterial({ map: couplePhotoTex(), fog: false }));
  pic.position.set(0.04, 3.25, 0.11);
  pic.rotation.set(-0.15, 0.4, 0);
  stand.add(pic);
  scene.add(stand);

  // Modern round oak writing table at [6.2, 0, -2.8] with wooden chair & colorful pen cup
  const desk = new THREE.Group();
  desk.position.set(6.2, 0, -2.8);
  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.24, 24), oak);
  topDisc.position.y = 2.75; topDisc.castShadow = true; topDisc.receiveShadow = true;
  desk.add(topDisc);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.7, 14), walnut);
  ped.position.y = 1.35; ped.castShadow = true;
  desk.add(ped);
  desk.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.18, 18), walnut).translateY(0.09));
  // Colorful pen cup with 2 pens sticking out (left side of round table!)
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.68, 12), std("#3d82b8", 0.45, 0.1));
  cup.position.set(-1.35, 3.22, -0.55); cup.castShadow = true;
  desk.add(cup);
  desk.add(box(0.07, 0.9, 0.07, std("#e04a5a"), [-1.42, 3.45, -0.5], [0.1, 0, 0.18]));
  desk.add(box(0.07, 0.9, 0.07, std("#2250a8"), [-1.28, 3.45, -0.6], [-0.1, 0, -0.15]));
  // Matching chair tucked cleanly on -X/-Z side
  desk.add(box(1.8, 0.22, 1.8, oak, [-2.4, 1.8, -0.2]));
  desk.add(box(0.22, 1.8, 1.8, oak, [-3.2, 2.7, -0.2]));

  if ((p.tableLetter ?? "breakup") !== "none") {
    const mode = p.tableLetter === "reply" ? "reply" : "breakup";
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.04, 2.05),
      [std("#ebe3d2"), std("#ebe3d2"), new THREE.MeshBasicMaterial({ map: letterPaperTex(mode), fog: false }), std("#ebe3d2"), std("#ebe3d2"), std("#ebe3d2")],
    );
    paper.position.set(0.15, 2.90, 0.15);
    paper.rotation.y = -0.12;
    desk.add(paper);
  }
  if (p.tablePen !== false) {
    desk.add(box(0.1, 0.08, 1.15, std("#1f4d9e", 0.35, 0.6), [1.15, 2.92, 0.45], [0, 0.35, 0]));
  }
  scene.add(desk);

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (doorMode === "opening") {
        const u = Math.min(1, f / 22);
        doorPivot.rotation.y = -1.15 * (1 - (1 - u) * (1 - u));
      } else if (doorMode === "closing") {
        const u = Math.min(1, f / 24);
        doorPivot.rotation.y = -1.15 * (1 - u * u);
      }
    },
  }];
};

export type CoupleEntrywayParams = { door?: "open" | "slamming" | "closed" };

/** Modern apartment hallway & front door slamming shut (clean corridor clear of camera walls). */
export const buildCoupleEntryway = (scene: THREE.Scene, p: CoupleEntrywayParams): Vfx[] => {
  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex(), roughness: 0.58, metalness: 0.04 });
  const wall = std("#f2ece2", 0.9, 0), sage = std("#6b8777", 0.85, 0.02);
  const doorMat = std("#38434f", 0.6, 0.2), brass = std("#d9b04c", 0.35, 0.8);

  const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), floorMat);
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  scene.add(fl);
  scene.add(box(20, 14, 0.8, wall, [0, 7, -10]));
  scene.add(box(1, 14, 28, wall, [-7.2, 7, 0]));
  scene.add(box(1, 14, 28, sage, [7.2, 7, 0]));

  // Shoe bench on left wall
  scene.add(box(1.8, 1.6, 4.8, std("#8c623d", 0.75, 0.05), [-5.6, 0.8, -2.5]));
  scene.add(box(0.7, 0.4, 1.1, std("#f0ede6", 0.8, 0), [-5.5, 1.8, -3.5]));
  scene.add(box(0.7, 0.4, 1.1, std("#8766b0", 0.8, 0), [-5.5, 1.8, -1.6]));

  // Door frame at z = -9.5 with hinged front door
  scene.add(box(5.6, 8.8, 0.9, std("#e8e2d5", 0.7, 0), [0, 4.4, -9.8]));
  const pivot = new THREE.Group();
  pivot.position.set(-2.3, 0, -9.4);
  const leaf = box(4.6, 8.2, 0.4, doorMat, [2.3, 4.1, 0]);
  const knob = box(0.35, 0.35, 0.35, brass, [4.0, 3.8, 0.32], [0, 0, 0], false);
  pivot.add(leaf, knob);
  scene.add(pivot);

  const mode = p.door ?? "slamming";
  if (mode === "open") pivot.rotation.y = 1.05;
  else if (mode === "closed") pivot.rotation.y = 0;

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (mode === "slamming") {
        const u = Math.min(1, f / 12);
        pivot.rotation.y = 1.05 * (1 - u * u);
      }
    },
  }];
};
