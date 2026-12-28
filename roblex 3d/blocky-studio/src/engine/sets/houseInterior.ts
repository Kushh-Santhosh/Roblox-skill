// Indoor residential sets for story shorts: bedroom (with configurable mysterious 3 AM door and clock)
// and darkHouse (dusty mirror-copy living room with fireplace, shelves, staircase and upper landing).
// Both rooms open toward +Z and +X for camera freedom.
import * as THREE from "three";
import { rng } from "../core/rng";
import { makeCanvas, noiseCanvas, toTexture } from "../tex/textures";
import { fieldFromCanvas, reliefMaterial, rubbleMaterial } from "../tex/relief";

export type BedroomParams = {
  width: number;
  depth: number;
  height: number;
  wall: string;
  wallDark: string;
  floor: string;
  floorDark: string;
  ceiling: string;
  trim: string;
  doorVisible: boolean;
  doorOpen: number;
  doorGlow: number;
  clockText: string;
  windowSky: string;
};

export const BEDROOM_DEFAULTS: BedroomParams = {
  width: 28,
  depth: 22,
  height: 12,
  wall: "#8f9bb4",
  wallDark: "#6a7692",
  floor: "#a87e58",
  floorDark: "#785636",
  ceiling: "#6e768a",
  trim: "#dfd8cc",
  doorVisible: true,
  doorOpen: 0,
  doorGlow: 0.55,
  clockText: "3:00",
  windowSky: "#1a2a4d",
};

export type DarkHouseParams = {
  width: number;
  depth: number;
  height: number;
  wall: string;
  wallDark: string;
  floor: string;
  floorDark: string;
  ceiling: string;
  trim: string;
  dust: string;
  stairWood: string;
  sofaColor: string;
  rugColor: string;
  windowSky: string;
  upstairsDoorOpen: number;
};

export const DARK_HOUSE_DEFAULTS: DarkHouseParams = {
  width: 34,
  depth: 26,
  height: 13.5,
  wall: "#6c7382",
  wallDark: "#4c5260",
  floor: "#665c58",
  floorDark: "#453e3c",
  ceiling: "#3e434f",
  trim: "#7e828c",
  dust: "#a6acb8",
  stairWood: "#685c54",
  sofaColor: "#4b5568",
  rugColor: "#634c56",
  windowSky: "#16233d",
  upstairsDoorOpen: 0.45,
};

const woodPlankMaterial = (dark: string, light: string, seed: number, repeat: [number, number], roughness = 0.72) => {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S);
  const r = rng(seed);
  ctx.fillStyle = "#181412";
  ctx.fillRect(0, 0, S, S);
  const a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color();
  const rows = 10, h = S / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 4, w = S / cols, off = (row % 2) * w * 0.5;
    for (let col = -1; col <= cols; col++) {
      c.copy(a).lerp(b, r());
      ctx.fillStyle = "#" + c.getHexString();
      ctx.fillRect(col * w + off + 3, row * h + 3, w - 6, h - 6);
    }
  }
  const n = noiseCanvas({ size: S, seed: seed + 5, dark: "#000000", light: "#ffffff", baseCells: 22, octaves: 4, contrast: 1.4, grain: 0.4 });
  ctx.globalAlpha = 0.2;
  ctx.globalCompositeOperation = "overlay";
  ctx.drawImage(n, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  return reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 3.2, cavity: 0.35, roughness });
};

const paneledWallMaterial = (dark: string, light: string, seed: number, repeat: [number, number], dustColor?: string) => {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S);
  const r = rng(seed);
  const base = noiseCanvas({ size: S, seed, dark, light, baseCells: 16, octaves: 5, contrast: 1.12, grain: 0.25 });
  ctx.drawImage(base, 0, 0);
  // Crisp vertical wainscoting / wallpaper stripes + horizontal brick/panel joints for high edge detail
  const stripeW = S / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(i * stripeW, 0, stripeW - 3, S);
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(i * stripeW + stripeW - 3, 0, 3, S);
  }
  for (let y = 0; y < S; y += S / 4) {
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(0, y, S, 3);
  }
  if (dustColor) {
    const d = noiseCanvas({ size: S, seed: seed + 19, dark: "#000000", light: dustColor, baseCells: 12, octaves: 4, contrast: 1.35, grain: 0.2 });
    ctx.globalAlpha = 0.14;
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(d, 0, 0);
  }
  void r;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  return reliefMaterial(canvas, fieldFromCanvas(canvas), { repeat, strength: 2.2, cavity: 0.25, roughness: 0.85 });
};

const addNightWindow = (
  scene: THREE.Scene,
  wallX: number,
  z: number,
  ww: number,
  y0: number,
  y1: number,
  skyColor: string,
  trimColor: string,
  wallMat: THREE.Material,
  D: number,
  H: number,
  seed: number,
) => {
  const piece = (z0: number, z1: number, py0: number, py1: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, py1 - py0, z1 - z0), wallMat);
    m.position.set(wallX, (py0 + py1) / 2, (z0 + z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };
  piece(-D / 2, z - ww / 2, 0, H);
  piece(z + ww / 2, D * 1.15, 0, H);
  piece(z - ww / 2, z + ww / 2, 0, y0);
  piece(z - ww / 2, z + ww / 2, y1, H);

  const sky = makeCanvas(128, 192);
  const grd = sky.ctx.createLinearGradient(0, 0, 0, 192);
  grd.addColorStop(0, "#0b1224");
  grd.addColorStop(0.6, skyColor);
  grd.addColorStop(1, "#324770");
  sky.ctx.fillStyle = grd;
  sky.ctx.fillRect(0, 0, 128, 192);
  const r = rng(seed);
  sky.ctx.fillStyle = "#e8f0ff";
  for (let i = 0; i < 28; i++) {
    sky.ctx.fillRect(Math.floor(r() * 124), Math.floor(r() * 116), 2, 2);
  }
  sky.ctx.beginPath();
  sky.ctx.arc(92, 42, 13, 0, Math.PI * 2);
  sky.ctx.fillStyle = "#f2f6ff";
  sky.ctx.fill();

  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, y1 - y0),
    new THREE.MeshBasicMaterial({ map: toTexture(sky.canvas), fog: false }),
  );
  pane.rotation.y = Math.PI / 2;
  pane.position.set(wallX - 0.45, (y0 + y1) / 2, z);
  scene.add(pane);

  const frameMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.65 });
  for (const [sy, sz, py, pz] of [
    [y1 - y0, 0.28, (y0 + y1) / 2, z],
    [0.28, ww, (y0 + y1) / 2, z],
    [0.4, ww + 0.7, y0 + 0.15, z],
    [0.4, ww + 0.7, y1 - 0.15, z],
    [y1 - y0, 0.4, (y0 + y1) / 2, z - ww / 2 + 0.15],
    [y1 - y0, 0.4, (y0 + y1) / 2, z + ww / 2 - 0.15],
  ] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.48, sy, sz), frameMat);
    bar.position.set(wallX + 0.14, py, pz);
    scene.add(bar);
  }
};

const addRug = (scene: THREE.Scene, x: number, z: number, w: number, d: number, baseColor: string, accentColor: string, seed: number) => {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, S - 32, S - 32);
  ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, S - 80, S - 80);
  ctx.strokeRect(66, 66, S - 132, S - 132);
  const n = noiseCanvas({ size: S, seed, dark: "#000000", light: "#ffffff", baseCells: 24, octaves: 4, contrast: 1.4, grain: 0.45 });
  ctx.globalAlpha = 0.22;
  ctx.globalCompositeOperation = "overlay";
  ctx.drawImage(n, 0, 0);
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.12, d),
    new THREE.MeshStandardMaterial({ map: toTexture(canvas), roughness: 0.92 }),
  );
  rug.position.set(x, 0.06, z);
  rug.receiveShadow = true;
  scene.add(rug);
};

const addBookshelf = (scene: THREE.Scene, x: number, z: number, w: number, h: number, d: number, woodColor: string, seed: number, dusty = false) => {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.75 });
  const r = rng(seed);
  // Outer frame + shelves
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), wood);
  back.position.set(0, h / 2, -d / 2 + 0.12);
  g.add(back);
  for (const sx of [-w / 2 + 0.16, w / 2 - 0.16]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d), wood);
    side.position.set(sx, h / 2, 0);
    g.add(side);
  }
  const palette = dusty ? ["#585c68", "#6e5c5c", "#4e605a", "#726856", "#444c5c"] : ["#c84e4e", "#3c78b8", "#e2a83c", "#4a9268", "#8e5ea8"];
  const levels = 4;
  for (let lv = 0; lv <= levels; lv++) {
    const sy = 0.2 + lv * ((h - 0.4) / levels);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), wood);
    shelf.position.set(0, sy, 0);
    g.add(shelf);
    if (lv < levels) {
      let bx = -w / 2 + 0.5;
      while (bx < w / 2 - 0.6) {
        const bw = 0.28 + r() * 0.26;
        const bh = 0.75 + r() * 0.55;
        const col = palette[Math.floor(r() * palette.length)];
        const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d * 0.7), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
        book.position.set(bx + bw / 2, sy + 0.12 + bh / 2, 0.1);
        g.add(book);
        bx += bw + 0.08 + r() * 0.12;
      }
    }
  }
  g.position.set(x, 0, z);
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(g);
};

const addFramedArt = (scene: THREE.Scene, x: number, y: number, z: number, w: number, h: number, trimColor: string, artColor: string, accentColor: string) => {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.28), new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.6 }));
  const canvas = new THREE.Mesh(new THREE.BoxGeometry(w - 0.55, h - 0.55, 0.32), new THREE.MeshStandardMaterial({ color: artColor, roughness: 0.85 }));
  const inner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, h * 0.45, 0.35), new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.8 }));
  inner.position.set(w * 0.1, h * 0.08, 0);
  g.add(frame, canvas, inner);
  g.position.set(x, y, z);
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(g);
};

export const buildBedroom = (scene: THREE.Scene, p: BedroomParams) => {
  const W = p.width, D = p.depth, H = p.height;
  const floorMat = woodPlankMaterial(p.floorDark, p.floor, 21, [7, 7], 0.72);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, D * 3), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = D * 0.4;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceilMat = new THREE.MeshStandardMaterial({ color: p.ceiling, roughness: 0.9, emissive: new THREE.Color(p.ceiling), emissiveIntensity: 0.28 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, D * 3), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, D * 0.4);
  scene.add(ceiling);

  const wallMat = paneledWallMaterial(p.wallDark, p.wall, 17, [5, 2.5]);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.6), wallMat);
  back.position.set(0, H / 2, -D / 2);
  back.receiveShadow = true;
  scene.add(back);

  // Lower wainscoting brick/stone band along the back wall for rich edge detail
  const wainscot = rubbleMaterial({ seed: 18, size: 512, courses: { rows: 6, width: [1.4, 3.0], rowVar: 0.3, joint: 0.2, round: 0.2, wobble: 0.15 }, light: "#7a86a0", dark: "#4e5870", mortar: "#343b4d", repeat: [W / 6, 3.2 / 6], strength: 3.5, variation: 1.0 }).material;
  const wBand = new THREE.Mesh(new THREE.BoxGeometry(W, 3.2, 0.42), wainscot);
  wBand.position.set(0, 1.6, -D / 2 + 0.35);
  wBand.receiveShadow = true;
  scene.add(wBand);

  const trimMat = new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.65 });
  const chairRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.35, 0.55), trimMat);
  chairRail.position.set(0, 3.25, -D / 2 + 0.38);
  const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.6, 0.65), trimMat);
  baseboardBack.position.set(0, 0.3, -D / 2 + 0.36);
  scene.add(chairRail, baseboardBack);

  addNightWindow(scene, -W / 2, -3.5, 5.4, 5.0, 9.6, p.windowSky, p.trim, wallMat, D, H, 71);
  addRug(scene, 0.5, -1.2, 13, 9.0, "#4c5a82", "#9aaad4", 31);

  // Bed against left-back corner
  const bed = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: "#725036", roughness: 0.68 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.3, 8.4), woodMat);
  frame.position.set(0, 0.65, 0);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.0, 0.5), woodMat);
  headboard.position.set(0, 2.0, -4.1);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.9, 8.0), new THREE.MeshStandardMaterial({ color: "#e4e0d8", roughness: 0.9 }));
  mattress.position.set(0, 1.65, 0);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.98, 5.4), new THREE.MeshStandardMaterial({ color: "#3b568a", roughness: 0.82 }));
  blanket.position.set(0, 1.68, 1.3);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 1.6), new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.9 }));
  pillow.position.set(0, 2.25, -2.7);
  bed.add(frame, headboard, mattress, blanket, pillow);
  bed.position.set(-9.6, 0, -6.5);
  bed.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(bed);

  // Nightstand + glowing 3:00 digital clock + warm bedside lamp
  const stand = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.2), woodMat);
  body.position.y = 1.2;
  stand.add(body);
  const clockCanvas = makeCanvas(128, 64);
  clockCanvas.ctx.fillStyle = "#10141c";
  clockCanvas.ctx.fillRect(0, 0, 128, 64);
  clockCanvas.ctx.fillStyle = "#ff453a";
  clockCanvas.ctx.font = "bold 40px monospace";
  clockCanvas.ctx.textAlign = "center";
  clockCanvas.ctx.textBaseline = "middle";
  clockCanvas.ctx.fillText(p.clockText, 64, 34);
  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.55), new THREE.MeshStandardMaterial({ color: "#1d222c", roughness: 0.5 }));
  clockBox.position.set(-0.45, 2.7, 0.15);
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.48),
    new THREE.MeshBasicMaterial({ map: toTexture(clockCanvas.canvas), fog: false }),
  );
  clockFace.position.set(-0.45, 2.7, 0.44);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.85, 10), new THREE.MeshStandardMaterial({ color: "#4d586b", roughness: 0.5 }));
  lampBase.position.set(0.55, 2.8, -0.2);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.78, 0.95, 10),
    new THREE.MeshStandardMaterial({ color: "#ebd3a6", emissive: new THREE.Color("#ffd082"), emissiveIntensity: 0.18, roughness: 0.85 }),
  );
  lampShade.position.set(0.55, 3.5, -0.2);
  stand.add(clockBox, clockFace, lampBase, lampShade);
  stand.position.set(-4.6, 0, -9.5);
  stand.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(stand);

  // Subtle warm point light by the nightstand lamp without bloom flare
  const lampLight = new THREE.PointLight("#ffd098", 5.0, 16, 1.6);
  lampLight.position.set(-4.0, 4.2, -9.0);
  scene.add(lampLight);

  // Bookshelf + framed pictures on right-back
  addBookshelf(scene, 9.6, -9.6, 4.6, 6.8, 2.0, "#68482e", 37, false);
  addFramedArt(scene, -1.6, 7.2, -D / 2 + 0.45, 3.4, 2.6, "#5a4230", "#3a4b6b", "#b87a4a");
  addFramedArt(scene, 9.6, 8.6, -D / 2 + 0.45, 3.0, 2.4, "#5a4230", "#4d637d", "#d4b068");

  // Mysterious 3 AM Door on the back wall (x = 3.2)
  if (p.doorVisible) {
    const doorX = 3.2, doorW = 4.2, doorH = 8.4, doorZ = -D / 2 + 0.45;
    const voidBacking = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - 0.35, doorH - 0.2),
      new THREE.MeshBasicMaterial({ color: "#060810", fog: false }),
    );
    voidBacking.position.set(doorX, doorH / 2, doorZ + 0.04);
    scene.add(voidBacking);

    const frameGroup = new THREE.Group();
    const dFrameMat = new THREE.MeshStandardMaterial({
      color: "#36271e",
      roughness: 0.6,
      emissive: new THREE.Color("#68c4ff"),
      emissiveIntensity: p.doorGlow * 0.55,
    });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.48, doorH, 0.6), dFrameMat);
    postL.position.set(-doorW / 2, doorH / 2, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.48, doorH, 0.6), dFrameMat);
    postR.position.set(doorW / 2, doorH / 2, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.48, 0.48, 0.6), dFrameMat);
    lintel.position.set(0, doorH, 0);
    frameGroup.add(postL, postR, lintel);
    frameGroup.position.set(doorX, 0, doorZ + 0.16);
    frameGroup.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    scene.add(frameGroup);

    const hinge = new THREE.Group();
    hinge.position.set(doorX - doorW / 2 + 0.22, 0, doorZ + 0.16);
    hinge.rotation.y = p.doorOpen * THREE.MathUtils.degToRad(74);
    const leafMat = new THREE.MeshStandardMaterial({ color: "#523626", roughness: 0.6 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.44, doorH - 0.22, 0.28), leafMat);
    leaf.position.set((doorW - 0.44) / 2, (doorH - 0.22) / 2, 0);
    const panelMat = new THREE.MeshStandardMaterial({ color: "#3b261a", roughness: 0.72 });
    for (const py of [2.1, 5.8]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(doorW - 1.4, 2.4, 0.36), panelMat);
      panel.position.set((doorW - 0.44) / 2, py, 0);
      hinge.add(panel);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshStandardMaterial({ color: "#e6c068", roughness: 0.3, metalness: 0.4 }));
    knob.position.set(doorW - 0.85, 3.8, 0.24);
    hinge.add(leaf, knob);
    hinge.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    scene.add(hinge);
  }
};

export const buildDarkHouse = (scene: THREE.Scene, p: DarkHouseParams) => {
  const W = p.width, D = p.depth, H = p.height;
  const floorMat = woodPlankMaterial(p.floorDark, p.floor, 42, [8, 8], 0.84);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, D * 3), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = D * 0.4;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceilMat = new THREE.MeshStandardMaterial({ color: p.ceiling, roughness: 0.92, emissive: new THREE.Color(p.ceiling), emissiveIntensity: 0.2 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, D * 3), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, D * 0.4);
  scene.add(ceiling);

  const wallMat = paneledWallMaterial(p.wallDark, p.wall, 53, [6, 2.5], p.dust);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.6), wallMat);
  back.position.set(0, H / 2, -D / 2);
  back.receiveShadow = true;
  scene.add(back);

  // Dusty stone dado band along the living-room back wall for crisp detail
  const stoneDado = rubbleMaterial({ seed: 57, size: 512, courses: { rows: 6, width: [1.3, 2.8], rowVar: 0.35, joint: 0.22, round: 0.25, wobble: 0.18 }, light: "#646976", dark: "#40444e", mortar: "#282b33", repeat: [W / 6, 3.4 / 6], strength: 4.0, variation: 1.1 }).material;
  const dadoMesh = new THREE.Mesh(new THREE.BoxGeometry(W, 3.4, 0.42), stoneDado);
  dadoMesh.position.set(0, 1.7, -D / 2 + 0.35);
  dadoMesh.receiveShadow = true;
  scene.add(dadoMesh);

  const trimMat = new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.78 });
  const chairRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.35, 0.55), trimMat);
  chairRail.position.set(0, 3.45, -D / 2 + 0.38);
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(W, 0.65, 0.75), trimMat);
  baseboard.position.set(0, 0.325, -D / 2 + 0.36);
  scene.add(chairRail, baseboard);

  addNightWindow(scene, -W / 2, 0.5, 5.6, 4.6, 10.2, p.windowSky, p.trim, wallMat, D, H, 91);

  // Staircase along back-left rising from x = -1.2 (y = 0) up to landing at x = -17..-9.6 (y = 6.0), z = -12.7..-7.7
  const stairGroup = new THREE.Group();
  const stairMat = woodPlankMaterial("#3c3633", p.stairWood, 63, [2.5, 2.5], 0.82);
  const steps = 12, stepW = 0.7, stepH = 0.5, stairD = 5.0, stairZ = -10.2;
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * stepH;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, h, stairD), stairMat);
    step.position.set(-1.2 - i * stepW, h / 2, stairZ);
    stairGroup.add(step);
  }
  const landingY = steps * stepH; // 6.0
  const landingW = 7.4, landingX = -1.2 - steps * stepW - landingW / 2 + stepW / 2;
  const landing = new THREE.Mesh(new THREE.BoxGeometry(landingW, landingY, stairD), stairMat);
  landing.position.set(landingX, landingY / 2, stairZ);
  stairGroup.add(landing);

  // Banister posts + rail along front edge of stairs & landing
  const railZ = stairZ + stairD / 2 - 0.15;
  const railMat = new THREE.MeshStandardMaterial({ color: "#584f4b", roughness: 0.72 });
  for (let i = 0; i <= steps; i += 3) {
    const px = -1.2 - i * stepW;
    const py = i * stepH;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.0, 0.24), railMat);
    post.position.set(px, py + 1.0, railZ);
    stairGroup.add(post);
  }
  const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.1, 0.28), railMat);
  endPost.position.set(landingX - landingW / 2 + 0.3, landingY + 1.05, railZ);
  stairGroup.add(endPost);

  const slopeLen = Math.hypot(steps * stepW, landingY);
  const slopeRail = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, 0.28), railMat);
  slopeRail.position.set(-1.2 - (steps * stepW) / 2, landingY / 2 + 1.9, railZ);
  slopeRail.rotation.z = -Math.atan2(landingY, steps * stepW);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(landingW, 0.22, 0.28), railMat);
  topRail.position.set(landingX, landingY + 1.95, railZ);
  stairGroup.add(slopeRail, topRail);

  // Upstairs shadowy doorway on left wall at landing height (x = -W/2 + 0.35, y = landingY)
  const upDoorVoid = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 6.2), new THREE.MeshBasicMaterial({ color: "#05070c", fog: false }));
  upDoorVoid.rotation.y = Math.PI / 2;
  upDoorVoid.position.set(-W / 2 + 0.38, landingY + 3.1, stairZ);
  const upDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 6.5, 4.0),
    new THREE.MeshStandardMaterial({ color: "#2d313c", roughness: 0.75, emissive: new THREE.Color("#4d7ca8"), emissiveIntensity: 0.25 }),
  );
  upDoorFrame.position.set(-W / 2 + 0.34, landingY + 3.25, stairZ);
  const upDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.1, 3.4), new THREE.MeshStandardMaterial({ color: "#3d3632", roughness: 0.75 }));
  upDoorLeaf.position.set(-W / 2 + 0.65, landingY + 3.05, stairZ + 1.5);
  upDoorLeaf.rotation.y = p.upstairsDoorOpen * THREE.MathUtils.degToRad(65);
  stairGroup.add(upDoorFrame, upDoorVoid, upDoorLeaf);

  // Subtle rim light over the upstairs landing so the doppelganger stands out against the back wall
  const upLight = new THREE.PointLight("#a8c4ff", 14, 18, 1.4);
  upLight.position.set(-9.5, landingY + 5.2, stairZ + 2.5);
  scene.add(upLight);

  stairGroup.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(stairGroup);

  // Living room area (x = 1..15)
  addRug(scene, 5.5, -2.5, 13, 9.0, p.rugColor, "#8d7480", 88);

  const sofa = new THREE.Group();
  const sofaMat = new THREE.MeshStandardMaterial({ color: p.sofaColor, roughness: 0.88 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.5, 3.2), sofaMat);
  base.position.y = 0.75;
  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.3, 0.9), sofaMat);
  backCushion.position.set(0, 2.3, -1.15);
  for (const sx of [-3.85, 3.85]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.3, 3.2), sofaMat);
    arm.position.set(sx, 1.15, 0);
    sofa.add(arm);
  }
  sofa.add(base, backCushion);
  sofa.position.set(6.2, 0, -10.8);
  sofa.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(sofa);

  // Dusty bookshelf, side table, and dim warm-amber floor lamp
  addBookshelf(scene, 13.6, -11.4, 4.2, 7.2, 2.0, "#4c433e", 77, true);

  const sideTable = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 2.2), new THREE.MeshStandardMaterial({ color: "#4d433c", roughness: 0.8 }));
  sideTable.position.set(0.8, 0.95, -10.8);
  sideTable.castShadow = true;
  sideTable.receiveShadow = true;
  scene.add(sideTable);

  const lamp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 8), new THREE.MeshStandardMaterial({ color: "#3d4048", roughness: 0.6 }));
  pole.position.y = 3.1;
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.25, 12), new THREE.MeshStandardMaterial({ color: "#33363e", roughness: 0.7 }));
  lBase.position.y = 0.12;
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.2, 1.4, 12),
    new THREE.MeshStandardMaterial({ color: "#cbbba0", emissive: new THREE.Color("#ffbe78"), emissiveIntensity: 0.5, roughness: 0.8 }),
  );
  shade.position.y = 6.2;
  lamp.add(lBase, pole, shade);
  lamp.position.set(11.0, 0, -10.5);
  lamp.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  scene.add(lamp);

  const livingLamp = new THREE.PointLight("#ffc890", 16, 24, 1.5);
  livingLamp.position.set(11.0, 6.0, -9.8);
  scene.add(livingLamp);

  addFramedArt(scene, 6.2, 7.2, -D / 2 + 0.45, 4.2, 2.8, "#4b464a", "#363c48", "#6d5f68");
  addFramedArt(scene, 1.0, 7.2, -D / 2 + 0.45, 2.8, 2.4, "#4b464a", "#434a58", "#7c8496");
};
