import * as THREE from "three";

/** High-DPI procedural CanvasTexture poster card (`sharp hand-drawn look at any zoom level!`). */
export function makePosterBoardMesh(line1: string, line2 = "", arrow = false, heart = false, scale = 0.85): THREE.Group {
  const grp = new THREE.Group();
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#faf8f4";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "#dcd8cf";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 304);

  ctx.fillStyle = "#16181e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const longest = Math.max(line1.length, line2.length);
  const fontSize = longest > 14 ? 34 : 44;
  ctx.font = `900 ${fontSize}px "Arial Black", "Helvetica Neue", sans-serif`;

  const xText = arrow ? 236 : 256;
  if (line2) {
    ctx.fillText(line1, xText, 122);
    ctx.fillText(line2, xText, 196);
  } else {
    ctx.fillText(line1, xText, 158);
  }

  if (arrow) {
    ctx.strokeStyle = "#d82428";
    ctx.fillStyle = "#d82428";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(418, 222);
    ctx.lineTo(418, 94);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(418, 70);
    ctx.lineTo(392, 114);
    ctx.lineTo(444, 114);
    ctx.closePath();
    ctx.fill();
  }

  if (heart) {
    ctx.fillStyle = "#d82428";
    const hx = 424;
    const hy = 236;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 24);
    ctx.bezierCurveTo(hx - 36, hy - 4, hx - 24, hy - 32, hx, hy - 14);
    ctx.bezierCurveTo(hx + 24, hy - 32, hx + 36, hy - 4, hx, hy + 24);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.74, 0.025),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
  );
  board.castShadow = true;
  board.receiveShadow = true;
  grp.add(board);
  grp.scale.setScalar(scale);
  return grp;
}

/** Crisp 3D Umbrella prop (since Blender curve canopy skipped earlier). */
export function makeUmbrellaMesh(colorHex = "#243b64"): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: "#e8c456", roughness: 0.25, metalness: 0.8 });
  const fab = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 10), metal);
  shaft.position.y = 0.65;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.30, 10), fab);
  canopy.position.y = 1.24;
  canopy.castShadow = true;
  g.add(shaft, canopy);
  return g;
}

export type RainSystem = {
  group: THREE.Group;
  drops: { mesh: THREE.Mesh; x0: number; y0: number; z0: number; spd: number }[];
  heroDrop: THREE.Mesh;
};

/** 460 clearly visible 3D Rain Streaks & glistening beads (`actively pouring hard, then FREEZING DEAD STILL in mid-air!`). */
export function createRainSystem(): RainSystem {
  const group = new THREE.Group();
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: "#dff6ff",
    emissive: "#8ecae8",
    emissiveIntensity: 0.35,
    roughness: 0.05,
    transparent: true,
    opacity: 0.80,
    ior: 1.333,
  });
  const drops: RainSystem["drops"] = [];
  const streakGeo = new THREE.CylinderGeometry(0.015, 0.010, 0.56, 6);
  const beadGeo = new THREE.SphereGeometry(0.026, 8, 6);

  // Deterministic spread over the street (`skipping tight camera lens cone right by Milo's nose`)
  for (let i = 0; i < 460; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 19341.123;
    const s3 = Math.sin(i * 45.164) * 84321.987;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    const x0 = -9.5 + r1 * 19.0;
    const z0 = 0.8 + r2 * 7.8;
    const y0 = 0.35 + r3 * 6.0;
    if (Math.abs(x0) < 0.45 && z0 > 4.6 && z0 < 5.9 && y0 > 1.3 && y0 < 2.3) continue;
    const m = new THREE.Mesh(i % 4 === 0 ? beadGeo : streakGeo, dropMat);
    if (i % 4 === 0) m.scale.set(0.85, 1.35, 0.85);
    m.position.set(x0, y0, z0);
    group.add(m);
    drops.push({ mesh: m, x0, y0, z0, spd: 9.0 + (i % 5) * 1.2 });
  }

  // Hero suspended refractive droplet right beside Milo's reaching hand!
  const heroMat = new THREE.MeshPhysicalMaterial({
    color: "#dff6ff",
    roughness: 0.02,
    transmission: 0.94,
    transparent: true,
    opacity: 0.92,
    ior: 1.333,
    clearcoat: 1.0,
  });
  const heroDrop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), heroMat);
  heroDrop.scale.set(0.85, 1.25, 0.85);
  heroDrop.position.set(-0.85, 1.75, -2.05);
  group.add(heroDrop);

  return { group, drops, heroDrop };
}

export function updateRainSystem(sys: RainSystem, t: number, freezeTime = 2.05) {
  // Actively fall until freezeTime, then freeze solidly at exact t = freezeTime!
  const simT = t < freezeTime ? t : freezeTime;
  for (const d of sys.drops) {
    const h = 6.2;
    const y = ((d.y0 - simT * d.spd) % h + h) % h + 0.35;
    d.mesh.position.set(d.x0, y, d.z0);
  }
  sys.heroDrop.visible = t >= freezeTime - 0.1;
  if (t >= freezeTime) {
    sys.heroDrop.position.y = 1.75 + Math.sin(t * 2.0) * 0.008; // subtle living air shimmer!
  }
}

export type SnowSystem = {
  group: THREE.Group;
  flakes: { mesh: THREE.Mesh; x0: number; y0: number; z0: number; spd: number; phase: number; amp: number }[];
};

/** 900 multi-depth animated snowflakes continuously falling & swirling cleanly across frame (`ref_snow_vfx.jpg`). */
export function createSnowSystem(): SnowSystem {
  const group = new THREE.Group();
  const flakes: SnowSystem["flakes"] = [];
  const matFar = new THREE.MeshBasicMaterial({ color: "#eef6ff", transparent: true, opacity: 0.72 });
  const matNear = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.94 });
  const sphereGeo = new THREE.SphereGeometry(1, 7, 6);

  for (let i = 0; i < 900; i++) {
    const s1 = Math.sin(i * 19.31) * 43758.54;
    const s2 = Math.sin(i * 91.73) * 19341.12;
    const s3 = Math.sin(i * 53.17) * 84321.98;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    const isNear = i % 4 === 0;
    const x0 = (isNear ? -4.5 : -9.0) + r1 * (isNear ? 9.0 : 18.0);
    const z0 = (isNear ? -4.0 : -8.5) + r2 * (isNear ? 7.5 : 16.0);
    const y0 = 0.2 + r3 * 6.0;
    // Skip flakes too close to close-up Grandpa face lens axis so big blobs don't photobomb face
    if (isNear && Math.abs(x0 - 0.55) < 0.7 && z0 > -1.3 && z0 < 1.5) continue;
    const r = isNear ? 0.022 : i % 3 === 0 ? 0.017 : 0.012;
    const m = new THREE.Mesh(sphereGeo, isNear ? matNear : matFar);
    m.scale.setScalar(r);
    m.position.set(x0, y0, z0);
    group.add(m);
    flakes.push({ mesh: m, x0, y0, z0, spd: 1.05 + (i % 7) * 0.25, phase: i * 0.7, amp: 0.25 + (i % 4) * 0.09 });
  }
  return { group, flakes };
}

export function updateSnowSystem(sys: SnowSystem, t: number) {
  const h = 6.6;
  for (const f of sys.flakes) {
    const y = ((f.y0 - t * f.spd) % h + h) % h + 0.15;
    const x = f.x0 + Math.sin(t * 1.4 + f.phase) * f.amp + ((t * 0.18) % 2.0);
    const z = f.z0 + Math.cos(t * 1.1 + f.phase) * f.amp * 0.6;
    f.mesh.position.set(x, y, z);
  }
}

/** Animates articulated `WhiteSparrow` wings (`Wing_L`, `Wing_R`), head curiosity bob, & perched vs flight mode! */
export function animateBirdWings(birdRoot: THREE.Object3D, t: number, flying: boolean, frozen = false) {
  let wL: THREE.Object3D | undefined;
  let wR: THREE.Object3D | undefined;
  let headJ: THREE.Object3D | undefined;
  birdRoot.traverse((o) => {
    if (o.name.includes("_Wing_L")) wL = o;
    if (o.name.includes("_Wing_R")) wR = o;
    if (o.name.includes("_HeadJ")) headJ = o;
  });
  if (frozen) {
    if (wL) wL.rotation.z = 0.45;
    if (wR) wR.rotation.z = -0.45;
    return;
  }
  if (flying) {
    const flap = Math.sin(t * 22.0) * 0.65;
    if (wL) wL.rotation.z = flap;
    if (wR) wR.rotation.z = -flap;
    if (headJ) headJ.rotation.x = 0.12;
  } else {
    // Perched with wings tucked neatly downward against sides & cute head curiosity pecks!
    if (wL) wL.rotation.z = 1.05;
    if (wR) wR.rotation.z = -1.05;
    if (headJ) headJ.rotation.set(Math.sin(t * 3.2) * 0.14, Math.sin(t * 1.8) * 0.28, 0);
  }
}
