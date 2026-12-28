// Custom 3D sets for "walking-machine": colossal walking-city robot exterior, left-foot kitchen/bunk,
// rotating ankle gears chamber, maintenance tunnel + "OUTSIDE" door, hidden control room + CRT map, and sunlit green valley.
// All animations returned in Vfx[] are pure deterministic functions of frame f and seed.
import * as THREE from "three";
import { rng } from "../core/rng";
import type { Vfx } from "../vfx";

const texCache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d")!);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache.set(key, t);
  }
  return t;
};

const std = (color: string, roughness = 0.75, metalness = 0.25) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...p);
  m.rotation.set(...rot);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
};

const stencilTex = (label: string, bg = "#3d4650", fg = "#f2c230", border = true) =>
  ctex(`st:${label}:${bg}:${fg}:${border}`, 512, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    if (border) {
      g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(18, 18, 476, 220);
      g.fillStyle = fg;
      for (let x = 24; x < 488; x += 48) { g.fillRect(x, 22, 22, 12); g.fillRect(x, 222, 22, 12); }
    }
    g.fillStyle = fg;
    g.font = "900 84px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 256, 130);
  });

const screenTex = (mode: "ok" | "alarm" | "girl" | "map" | "clock") =>
  ctex(`scr:${mode}`, 512, 320, (g) => {
    if (mode === "ok") {
      g.fillStyle = "#081c18"; g.fillRect(0, 0, 512, 320);
      g.strokeStyle = "#36e29c"; g.lineWidth = 6; g.strokeRect(12, 12, 488, 296);
      g.fillStyle = "#36e29c"; g.font = "bold 40px monospace"; g.textAlign = "center";
      g.fillText("HEART ENGINE: NOMINAL", 256, 120);
      g.font = "bold 30px monospace"; g.fillText("OUTPUT 98%  |  200 YRS", 256, 185);
      for (let x = 50; x < 460; x += 36) g.fillRect(x, 225, 24, 34);
    } else if (mode === "alarm") {
      g.fillStyle = "#2b0508"; g.fillRect(0, 0, 512, 320);
      g.strokeStyle = "#ff3b30"; g.lineWidth = 10; g.strokeRect(12, 12, 488, 296);
      g.fillStyle = "#ff453a"; g.fillRect(28, 28, 456, 56);
      g.fillStyle = "#ffffff"; g.font = "900 36px sans-serif"; g.textAlign = "center";
      g.fillText("HEART ENGINE FAILING", 256, 68);
      g.fillStyle = "#ff9f0a"; g.font = "900 52px monospace";
      g.fillText("10 MINUTES", 256, 172);
      g.fillStyle = "#ff453a"; g.font = "bold 24px sans-serif";
      g.fillText("REMAINING — EVACUATE TO HEAD", 256, 245);
    } else if (mode === "clock") {
      g.fillStyle = "#10141c"; g.fillRect(0, 0, 512, 320);
      g.strokeStyle = "#52637a"; g.lineWidth = 8; g.strokeRect(14, 14, 484, 292);
      g.fillStyle = "#ff5a4f"; g.font = "900 108px monospace"; g.textAlign = "center";
      g.fillText("7:00", 256, 162);
      g.fillStyle = "#f2c230"; g.font = "bold 42px monospace";
      g.fillText("A.M.  —  HALTED", 256, 244);
    } else if (mode === "girl") {
      g.fillStyle = "#09212c"; g.fillRect(0, 0, 512, 320);
      // subtle map silhouette behind recording
      g.fillStyle = "#331610"; g.fillRect(30, 30, 452, 260);
      g.fillStyle = "#b8441e"; g.beginPath(); g.arc(140, 140, 82, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#32b858"; g.beginPath(); g.ellipse(370, 180, 66, 44, -0.2, 0, Math.PI * 2); g.fill();
      // stylized blocky little girl silhouette + yellow-peach head in center
      g.fillStyle = "#4c96d8"; g.fillRect(204, 168, 104, 118);
      g.fillStyle = "#3f2c22"; g.fillRect(212, 62, 88, 92);
      g.fillStyle = "#f0c6a2"; g.fillRect(222, 84, 68, 74);
      g.fillStyle = "#111"; g.beginPath(); g.arc(242, 118, 7, 0, Math.PI * 2); g.arc(270, 118, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(256, 138, 10, 0, Math.PI); g.strokeStyle = "#111"; g.lineWidth = 4; g.stroke();
      // CRT scanlines + REC badge
      g.fillStyle = "rgba(120,245,255,0.12)";
      for (let y = 0; y < 320; y += 8) g.fillRect(0, y, 512, 3);
      g.fillStyle = "#ff453a"; g.beginPath(); g.arc(54, 48, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#9ef5ff"; g.font = "bold 22px monospace"; g.textAlign = "left"; g.fillText("ARCHIVE // 200 YRS AGO", 74, 55);
    } else {
      // Burning world vs single emerald green valley map
      g.fillStyle = "#120c0c"; g.fillRect(0, 0, 512, 320);
      g.fillStyle = "#8a2214"; g.beginPath(); g.arc(175, 160, 108, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#d95020"; g.beginPath(); g.arc(150, 138, 52, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ff8c28"; g.beginPath(); g.arc(210, 190, 38, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#ff453a"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(130, 120); g.lineTo(170, 160); g.moveTo(170, 120); g.lineTo(130, 160); g.stroke();
      // green valley destination
      g.fillStyle = "#269e4a"; g.beginPath(); g.ellipse(382, 162, 86, 62, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#62eb7d"; g.beginPath(); g.ellipse(382, 162, 46, 32, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#f2f4ff"; g.setLineDash([10, 8]); g.lineWidth = 4;
      g.beginPath(); g.moveTo(210, 162); g.lineTo(352, 162); g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#ff8566"; g.font = "bold 22px monospace"; g.textAlign = "center"; g.fillText("BURNING ZONE", 168, 294);
      g.fillStyle = "#76ff96"; g.fillText("SAFE VALLEY", 382, 294);
    }
  });

const gearMesh = (radius: number, teeth: number, thickness: number, mat: THREE.Material) => {
  const grp = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 20), mat);
  hub.rotation.x = Math.PI / 2;
  hub.castShadow = true; hub.receiveShadow = true;
  grp.add(hub);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.38, radius * 0.38, thickness * 1.18, 12), std("#1c2026", 0.5, 0.7));
  inner.rotation.x = Math.PI / 2;
  grp.add(inner);
  const tw = (2 * Math.PI * radius) / (teeth * 2.1);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(tw, radius * 0.34, thickness * 0.92), mat);
    t.position.set(Math.cos(a) * (radius + radius * 0.12), Math.sin(a) * (radius + radius * 0.12), 0);
    t.rotation.z = a + Math.PI / 2;
    t.castShadow = true;
    grp.add(t);
  }
  return grp;
};

/** Helper to place distant still giant robots across the valley horizon. */
const buildMiniTitan = (scale = 1, eyesLit = false) => {
  const g = new THREE.Group();
  const hull = std("#4a5562", 0.7, 0.45), trim = std("#2c343e", 0.65, 0.5);
  g.add(box(2.2, 6.5, 2.4, trim, [-1.5, 3.25, 0]));
  g.add(box(2.2, 6.5, 2.4, trim, [1.5, 3.25, 0]));
  g.add(box(6.0, 6.8, 3.4, hull, [0, 9.8, 0]));
  g.add(box(1.8, 6.0, 1.8, trim, [-4.1, 9.2, 0]));
  g.add(box(1.8, 6.0, 1.8, trim, [4.1, 9.2, 0]));
  g.add(box(3.8, 3.0, 2.8, hull, [0, 14.8, 0]));
  const eyeMat = eyesLit
    ? new THREE.MeshBasicMaterial({ color: "#76f0ff", fog: false })
    : std("#14181e", 0.5, 0.2);
  g.add(box(0.8, 0.55, 0.2, eyeMat, [-0.9, 15.0, 1.45], [0, 0, 0], false));
  g.add(box(0.8, 0.55, 0.2, eyeMat, [0.9, 15.0, 1.45], [0, 0, 0], false));
  g.scale.setScalar(scale);
  return g;
};

export type GiantRobotParams = {
  pose?: "walking" | "standing" | "kneeling";
  ground?: "wasteland" | "valley";
  eyesLit?: boolean;
  eyesFade?: boolean;
  clouds?: boolean;
  handStaircase?: boolean;
  otherRobots?: boolean;
};

/** 1. Colossal walking-city robot exterior with head penthouse windows above clouds, glowing/fading eyes & kneeling hand staircase. */
export const buildGiantRobotExterior = (scene: THREE.Scene, p: GiantRobotParams, seed: number): Vfx[] => {
  const groundMode = p.ground ?? "wasteland";
  const groundMat = groundMode === "valley" ? std("#4b8f42", 0.92, 0.02) : std("#59493f", 0.95, 0.05);
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), groundMat);
  gnd.rotation.x = -Math.PI / 2;
  gnd.receiveShadow = true;
  scene.add(gnd);

  // Subtle terrain ridges/rocks or valley trees
  const r = rng(seed);
  if (groundMode === "valley") {
    const leaf = std("#2e6f34", 0.85, 0), trunk = std("#5c3e28", 0.9, 0);
    for (let i = 0; i < 24; i++) {
      const ang = r() * Math.PI * 2, dist = 28 + r() * 55;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      scene.add(box(1.1, 3.2, 1.1, trunk, [x, 1.6, z]));
      scene.add(box(3.4, 3.6, 3.4, leaf, [x, 4.4, z]));
    }
  } else {
    const rock = std("#3d332d", 0.95, 0.05);
    for (let i = 0; i < 22; i++) {
      const x = (r() - 0.5) * 90, z = (r() - 0.5) * 90;
      if (Math.hypot(x, z) < 12) continue;
      scene.add(box(2 + r() * 4, 0.6 + r() * 1.4, 2 + r() * 3, rock, [x, 0.4, z], [0, r() * 3, 0]));
    }
  }

  // Distant valley robots standing still on horizon
  if (p.otherRobots) {
    const positions: [number, number, number][] = [[-52, -78, 1.3], [-24, -95, 1.1], [28, -88, 1.2], [62, -72, 1.35], [-74, -55, 0.95], [82, -52, 1.0]];
    for (const [x, z, sc] of positions) {
      const mt = buildMiniTitan(sc, false);
      mt.position.set(x, 0, z);
      mt.rotation.y = Math.atan2(-x, -z) * 0.25;
      scene.add(mt);
    }
  }

  // Hero giant robot (~42 studs tall)
  const hull = std("#495562", 0.65, 0.45), darkSteel = std("#2a323b", 0.6, 0.55), rust = std("#8c4a2b", 0.78, 0.28);
  const titan = new THREE.Group();
  scene.add(titan);

  const lLeg = new THREE.Group(), rLeg = new THREE.Group();
  lLeg.position.set(-4.2, 16, 0);
  rLeg.position.set(4.2, 16, 0);
  for (const [leg, side] of [[lLeg, -1], [rLeg, 1]] as const) {
    leg.add(box(5.0, 14.5, 5.4, darkSteel, [0, -7.25, 0]));
    leg.add(box(5.6, 3.0, 7.6, rust, [0, -14.5, 0.9])); // giant foot ("left foot" where narrator lives!)
    leg.add(box(5.8, 1.8, 5.8, hull, [0, -2.5, 0]));
    if (side === 1) {
      // Glowing little warm hatch window in the left foot apartment
      leg.add(box(1.8, 1.1, 0.2, new THREE.MeshBasicMaterial({ color: "#ffcf70", fog: false }), [0, -14.4, 4.75], [0, 0, 0], false));
    }
  }
  titan.add(lLeg, rLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 16, 0);
  torso.add(box(14.5, 15.5, 8.6, hull, [0, 7.75, 0]));
  torso.add(box(11.0, 10.5, 9.2, darkSteel, [0, 8.2, 0.2]));
  // chest heart engine glowing core slit
  const coreColor = p.eyesLit !== false ? "#ff9238" : "#241d1a";
  const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, fog: false });
  torso.add(box(3.4, 3.4, 0.4, coreMat, [0, 8.5, 4.85], [0, 0, Math.PI / 4], false));
  // apartment window slits in chest
  const winMat = new THREE.MeshBasicMaterial({ color: "#ffd88a", fog: false });
  for (let row = 0; row < 3; row++) {
    for (const wx of [-4.2, -2.8, 2.8, 4.2]) {
      torso.add(box(0.85, 0.65, 0.2, winMat, [wx, 4.2 + row * 2.4, 4.75], [0, 0, 0], false));
    }
  }
  titan.add(torso);

  const lArm = new THREE.Group(), rArm = new THREE.Group();
  lArm.position.set(-9.4, 29.5, 0);
  rArm.position.set(9.4, 29.5, 0);
  for (const arm of [lArm, rArm]) {
    arm.add(box(3.8, 14.0, 4.0, darkSteel, [0, -7.0, 0]));
    arm.add(box(4.4, 2.8, 4.4, rust, [0, -1.0, 0]));
  }
  // Right hand acts as giant staircase when lowered!
  if (p.handStaircase) {
    const handStair = new THREE.Group();
    handStair.position.set(0, -14.8, 0.5);
    for (let s = 0; s < 5; s++) {
      handStair.add(box(4.2, 0.9, 1.8, hull, [0, -s * 0.9, 1.2 + s * 1.45]));
    }
    rArm.add(handStair);
  }
  titan.add(lArm, rArm);

  // Colossal Head with rich rooftop/penthouse windows + giant eyes
  const head = new THREE.Group();
  head.position.set(0, 32.5, 0);
  head.add(box(9.6, 8.2, 7.6, hull, [0, 4.1, 0]));
  head.add(box(10.2, 1.8, 8.2, darkSteel, [0, 7.8, 0]));
  // Luxury mansion penthouse windows on top crown ("rich live in its head, with windows above the clouds")
  const luxWin = new THREE.MeshBasicMaterial({ color: "#fff1ba", fog: false });
  for (let i = -3; i <= 3; i += 1.5) {
    head.add(box(1.0, 1.2, 0.2, luxWin, [i, 6.2, 3.88], [0, 0, 0], false));
  }
  const eyeColor = new THREE.Color(p.eyesLit !== false ? "#7ef5ff" : "#12171d");
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor, fog: false });
  head.add(box(2.0, 1.3, 0.3, eyeMat, [-2.3, 3.4, 3.86], [0, 0, 0], false));
  head.add(box(2.0, 1.3, 0.3, eyeMat, [2.3, 3.4, 3.86], [0, 0, 0], false));
  titan.add(head);

  // Clouds layer below the head/crown
  const cloudGroup = new THREE.Group();
  if (p.clouds) {
    const clMat = new THREE.MeshBasicMaterial({ color: "#f0f5fc", transparent: true, opacity: 0.82, fog: false });
    for (let i = 0; i < 16; i++) {
      const cx = -34 + i * 4.6 + (r() - 0.5) * 2.5, cz = -14 + (r() - 0.5) * 24, cy = 28 + (r() - 0.5) * 3.5;
      cloudGroup.add(box(7 + r() * 5, 1.6 + r() * 1.1, 4.5 + r() * 4, clMat, [cx, cy, cz], [0, 0, 0], false));
    }
    scene.add(cloudGroup);
  }

  const pose = p.pose ?? "walking";
  if (pose === "kneeling") {
    titan.position.y = -7.2;
    torso.rotation.x = 0.22;
    head.rotation.x = 0.28;
    lLeg.rotation.x = -0.95; lLeg.position.set(-4.2, 13.5, 2.0);
    rLeg.rotation.x = 1.25; rLeg.position.set(4.2, 13.5, -1.5);
    rArm.rotation.x = -0.78;
    lArm.rotation.x = 0.15;
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (pose === "walking") {
        const ph = f * 0.09;
        lLeg.rotation.x = Math.sin(ph) * 0.35;
        rLeg.rotation.x = -Math.sin(ph) * 0.35;
        lArm.rotation.x = -Math.sin(ph) * 0.28;
        rArm.rotation.x = Math.sin(ph) * 0.28;
        titan.position.y = Math.abs(Math.cos(ph)) * 0.6;
      }
      if (p.clouds) cloudGroup.position.x = (f * 0.04) % 12 - 6;
      if (p.eyesFade) {
        const k = Math.max(0, 1 - f / 36);
        eyeMat.color.setRGB(0.08 + 0.42 * k, 0.10 + 0.86 * k, 0.12 + 0.88 * k);
        coreMat.color.setRGB(0.15 + 0.85 * k, 0.10 + 0.45 * k, 0.10 + 0.12 * k);
      }
    },
  }];
};

export type AnkleParams = { gearsMoving?: boolean; alarm?: boolean; sparks?: boolean };

/** 2. Giant ankle gears & hydraulic pistons interior room; gears spin smoothly when moving and freeze when halted. */
export const buildAnkleMachinery = (scene: THREE.Scene, p: AnkleParams, seed: number): Vfx[] => {
  const floor = std("#262b32", 0.85, 0.45), wall = std("#323942", 0.78, 0.38), brass = std("#b07834", 0.45, 0.65), steel = std("#586370", 0.5, 0.65);
  scene.add(box(36, 0.6, 36, floor, [0, -0.3, 0], [0, 0, 0], false));
  // Steel grated floor ribs
  for (let x = -14; x <= 14; x += 2.4) scene.add(box(0.25, 0.08, 30, steel, [x, 0.02, 0], [0, 0, 0], false));
  // Industrial back wall + side bulkheads
  scene.add(box(36, 18, 1, wall, [0, 9, -11]));
  scene.add(box(1, 18, 28, wall, [-15, 9, 0]));
  scene.add(box(1, 18, 28, wall, [15, 9, 0]));
  // Overhead heavy beam + hanging pipes
  scene.add(box(34, 1.4, 2.2, std("#1e2329", 0.6, 0.6), [0, 12.5, -6]));
  for (const px of [-9, -3, 3, 9]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 16, 10), brass);
    pipe.position.set(px, 8, -9.8);
    scene.add(pipe);
  }
  // Towering meshing ankle gears along the back wall
  const g1 = gearMesh(3.6, 14, 1.2, brass); g1.position.set(-4.2, 5.2, -9.2); scene.add(g1);
  const g2 = gearMesh(2.5, 10, 1.2, steel); g2.position.set(1.8, 7.6, -9.2); scene.add(g2);
  const g3 = gearMesh(4.2, 16, 1.4, std("#695a4e", 0.55, 0.6)); g3.position.set(6.8, 4.4, -9.4); scene.add(g3);
  const g4 = gearMesh(2.2, 9, 1.0, brass); g4.position.set(-9.6, 8.8, -9.3); scene.add(g4);

  // Wall alarm monitor if alarm enabled
  if (p.alarm) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.5, 0.4), new THREE.MeshBasicMaterial({ map: screenTex("alarm"), fog: false }));
    mon.position.set(0, 9.6, -10.3);
    scene.add(mon);
  }

  const beaconMat = new THREE.MeshBasicMaterial({ color: p.alarm ? "#ff3b30" : "#ffaa33", fog: false });
  scene.add(box(0.8, 0.9, 0.8, beaconMat, [-8, 11.4, -9.8], [0, 0, 0], false));
  scene.add(box(0.8, 0.9, 0.8, beaconMat, [8, 11.4, -9.8], [0, 0, 0], false));

  const moving = p.gearsMoving !== false;
  const r = rng(seed);
  void r;
  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (moving) {
        g1.rotation.z = f * 0.035;
        g2.rotation.z = -f * 0.049 + 0.2;
        g3.rotation.z = f * 0.03;
        g4.rotation.z = -f * 0.055;
      }
      if (p.alarm) {
        const pulse = 0.55 + 0.45 * Math.sin(f * 0.42);
        beaconMat.color.setRGB(pulse, 0.08 * pulse, 0.06 * pulse);
      }
    },
  }];
};

export type TunnelParams = {
  alarm?: boolean;
  stairs?: boolean;
  elevator?: boolean;
  dusty?: boolean;
  cable?: boolean;
  outsideDoor?: "none" | "closed" | "cracked" | "open";
};

/** 3. Steel maintenance tunnel / stairs / elevator / dusty sub-tunnel leading to the forbidden "OUTSIDE" door. */
export const buildMaintenanceTunnel = (scene: THREE.Scene, p: TunnelParams): Vfx[] => {
  const dusty = p.dusty === true;
  const wallMat = std(dusty ? "#2c2b29" : "#3a434d", dusty ? 0.95 : 0.72, 0.35);
  const floorMat = std(dusty ? "#2b2824" : "#282e36", 0.88, 0.4);
  const hazard = std("#d89c2b", 0.7, 0.2);

  scene.add(box(14, 0.5, 44, floorMat, [0, -0.25, 0], [0, 0, 0], false));
  scene.add(box(1, 12, 44, wallMat, [-6.5, 6, 0]));
  scene.add(box(1, 12, 44, wallMat, [6.5, 6, 0]));
  scene.add(box(14, 1, 44, wallMat, [0, 12, 0], [0, 0, 0], false));
  // Steel structural ribs along tunnel
  for (let z = -16; z <= 16; z += 6) {
    scene.add(box(0.8, 12, 0.9, std("#222830", 0.65, 0.5), [-5.8, 6, z]));
    scene.add(box(0.8, 12, 0.9, std("#222830", 0.65, 0.5), [5.8, 6, z]));
    scene.add(box(12.2, 0.7, 0.9, std("#222830", 0.65, 0.5), [0, 11.4, z]));
    scene.add(box(0.2, 0.28, 5.8, hazard, [-5.95, 1.8, z + 3]));
    scene.add(box(0.2, 0.28, 5.8, hazard, [5.95, 1.8, z + 3]));
  }

  // Maintenance stairs on left/center if requested
  if (p.stairs) {
    const stepMat = std("#49535e", 0.75, 0.4);
    for (let s = 0; s < 10; s++) {
      scene.add(box(4.6, 0.6, 1.2, stepMat, [0, s * 0.6 + 0.3, -2 - s * 1.15]));
    }
  }

  // Elevator grille doors on back wall
  if (p.elevator) {
    scene.add(box(5.6, 7.6, 0.5, std("#2a313a", 0.55, 0.55), [0, 3.8, -14]));
    scene.add(box(0.2, 7.4, 0.6, std("#15191f", 0.5, 0.6), [0, 3.8, -13.9]));
    scene.add(box(1.4, 0.5, 0.3, new THREE.MeshBasicMaterial({ color: p.alarm ? "#ff3b30" : "#5be38c", fog: false }), [0, 8.2, -13.8], [0, 0, 0], false));
  }

  // Tunnel wall alarm screen
  const scrMat = new THREE.MeshBasicMaterial({ map: screenTex(p.alarm ? "alarm" : "ok"), fog: false });
  scene.add(box(3.4, 2.2, 0.25, scrMat, [-5.8, 6.2, -3], [0, Math.PI / 2, 0], false));

  // Strange glowing cable running down tunnel floor toward OUTSIDE door
  if (p.cable) {
    const cableMat = std("#d86624", 0.45, 0.2);
    const glowWire = new THREE.MeshBasicMaterial({ color: "#ffae42", fog: false });
    scene.add(box(0.28, 0.16, 36, cableMat, [0.4, 0.08, -2]));
    scene.add(box(0.1, 0.06, 36, glowWire, [0.4, 0.17, -2], [0, 0, 0], false));
  }

  // Forbidden "OUTSIDE" door at z = -15
  const doorMode = p.outsideDoor ?? "none";
  if (doorMode !== "none") {
    const signMat = new THREE.MeshBasicMaterial({ map: stencilTex("OUTSIDE", "#323840", "#ffcf38", true) });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(6.4, 8.0, 0.7), [std("#2c3238"), std("#2c3238"), std("#2c3238"), std("#2c3238"), signMat, std("#2c3238")]);
    if (doorMode === "closed") {
      leaf.position.set(0, 4.0, -15);
      scene.add(leaf);
    } else if (doorMode === "cracked") {
      leaf.position.set(1.3, 4.0, -15.3);
      leaf.rotation.y = 0.42;
      scene.add(leaf);
      // Warm bright outside sunlight shaft pouring through crack
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 16), new THREE.MeshBasicMaterial({ color: "#fff2c2", transparent: true, opacity: 0.28, fog: false }));
      beam.position.set(-1.0, 4.1, -8);
      scene.add(beam);
    } else {
      leaf.position.set(4.5, 4.0, -13.2);
      leaf.rotation.y = 1.35;
      scene.add(leaf);
      // Flood of daylight + glimpse of sunlit sky & green outside
      scene.add(box(12, 11, 0.4, new THREE.MeshBasicMaterial({ color: "#bfe8ff", fog: false }), [0, 5.5, -18], [0, 0, 0], false));
      scene.add(box(12, 3.2, 6, std("#4ea446", 0.9, 0), [0, 0.1, -18.5], [0, 0, 0], false));
      const beam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.2, 18), new THREE.MeshBasicMaterial({ color: "#fff5d2", transparent: true, opacity: 0.24, fog: false }));
      beam.position.set(0, 4.1, -9);
      scene.add(beam);
    }
  }

  return [];
};

export type ControlRoomParams = { screenMode?: "girl" | "map"; cableConnected?: boolean; alarm?: boolean };

/** 4. Centuries-old hidden control room with dusty analog consoles, pullable cable, radio desk & giant screen. */
export const buildHiddenControlRoom = (scene: THREE.Scene, p: ControlRoomParams): Vfx[] => {
  const floor = std("#26282c", 0.92, 0.3), wall = std("#30343a", 0.92, 0.25), desk = std("#3d4248", 0.85, 0.35);
  scene.add(box(24, 0.5, 24, floor, [0, -0.25, 0], [0, 0, 0], false));
  scene.add(box(24, 14, 1, wall, [0, 7, -9.5]));
  scene.add(box(1, 14, 24, wall, [-10.5, 7, 0]));
  scene.add(box(1, 14, 24, wall, [10.5, 7, 0]));
  // Giant dusty retro screen on back wall
  scene.add(box(9.6, 6.2, 0.8, std("#1b1e23", 0.6, 0.5), [0, 6.4, -8.8]));
  const crt = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 5.4), new THREE.MeshBasicMaterial({ map: screenTex(p.screenMode ?? "girl"), fog: false }));
  crt.position.set(0, 6.4, -8.35);
  scene.add(crt);

  // Control console desk with glowing buttons + emergency radio box
  scene.add(box(8.8, 2.2, 2.4, desk, [0, 1.1, -6.2]));
  for (const [bx, col] of [[-2.8, "#ff453a"], [-1.6, "#ffcf38"], [1.8, "#38e8ff"], [3.0, "#38e8ff"]] as const) {
    scene.add(box(0.55, 0.25, 0.45, new THREE.MeshBasicMaterial({ color: col, fog: false }), [bx, 2.32, -6.0], [0, 0, 0], false));
  }
  // Emergency cable junction lever on front side of desk
  const cableMat = std("#d86624", 0.45, 0.2);
  scene.add(box(0.28, 0.16, 12, cableMat, [1.2, 0.08, 0]));
  if (p.cableConnected !== false) {
    scene.add(box(0.28, 2.2, 0.28, cableMat, [1.2, 1.1, -4.9]));
  }
  return [];
};

export type FootKitchenParams = { alarm?: boolean; clock7am?: boolean; cableUnderFloor?: boolean; bunkMode?: boolean };

/** 5. Left-foot apartment kitchen (or narrator's steel bunk corner), breakfast table, clock/alarm & sub-floor cable grate. */
export const buildFootKitchen = (scene: THREE.Scene, p: FootKitchenParams): Vfx[] => {
  const wallMat = std("#434b54", 0.82, 0.35), floorMat = std("#353b42", 0.85, 0.35), wood = std("#7a5539", 0.85, 0.05);
  scene.add(box(20, 0.5, 20, floorMat, [0, -0.25, 0], [0, 0, 0], false));
  scene.add(box(20, 12, 0.8, wallMat, [0, 6, -8.2]));
  scene.add(box(0.8, 12, 20, wallMat, [-9.2, 6, 0]));
  scene.add(box(0.8, 12, 20, wallMat, [9.2, 6, 0]));
  // Metal wall hull rivets/ribs
  for (const rx of [-6, -2, 2, 6]) scene.add(box(0.35, 12, 0.25, std("#292f36", 0.65, 0.5), [rx, 6, -7.7]));
  // Wall display (normal clock 7:00 AM or red alarm)
  const monMode = p.alarm ? "alarm" : p.clock7am ? "clock" : "ok";
  scene.add(box(3.8, 2.4, 0.3, std("#1b1f24", 0.5, 0.5), [0, 7.6, -7.75]));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), new THREE.MeshBasicMaterial({ map: screenTex(monMode), fog: false }));
  scr.position.set(0, 7.6, -7.58);
  scene.add(scr);

  if (p.bunkMode) {
    // Bunk bed against back wall + warm bedside lamp ("fall asleep listening to heartbeat")
    scene.add(box(7.2, 0.6, 3.6, std("#2e353d", 0.7, 0.5), [-2.5, 1.4, -5.6]));
    scene.add(box(6.8, 0.7, 3.3, std("#3c6482", 0.9, 0), [-2.5, 2.0, -5.6]));
    scene.add(box(1.5, 0.45, 2.2, std("#ece8dc", 0.9, 0), [-5.0, 2.4, -5.6]));
    scene.add(box(0.45, 1.4, 0.45, std("#ffcf70", 0.4, 0), [2.5, 3.2, -6.8]));
  } else {
    // Dressed breakfast table + stove counter + sub-floor strange cable grate
    scene.add(box(5.6, 0.35, 3.4, wood, [-1.5, 2.4, -2.5]));
    for (const lx of [-3.8, 0.8]) for (const lz of [-3.8, -1.2]) scene.add(box(0.35, 2.4, 0.35, std("#272c33", 0.7, 0.4), [lx, 1.2, lz]));
    // Plates & mugs so the table is always dressed
    const white = std("#ece9e0", 0.6, 0), mug = std("#d89c2b", 0.5, 0.1);
    for (const px of [-2.8, -0.2]) {
      scene.add(box(0.95, 0.08, 0.95, white, [px, 2.62, -2.5]));
      scene.add(box(0.36, 0.45, 0.36, mug, [px + 0.65, 2.8, -2.9]));
    }
    scene.add(box(4.8, 3.0, 2.2, std("#5a636e", 0.65, 0.4), [5.8, 1.5, -6.5]));
  }

  if (p.cableUnderFloor) {
    // Open grate panel revealing glowing orange strange cable beneath the floor
    scene.add(box(2.4, 0.12, 8.0, std("#13171d", 0.9, 0.2), [2.2, 0.03, 1.0], [0, 0, 0], false));
    scene.add(box(0.32, 0.16, 7.6, new THREE.MeshBasicMaterial({ color: "#ff9a38", fog: false }), [2.2, 0.09, 1.0], [0, 0, 0], false));
  }
  return [];
};

export type ValleyParams = { hatchOpen?: boolean; otherRobots?: boolean };

/** 6. Lush sunlit Green Valley outside the open "OUTSIDE" door: grass, winding river, trees, mountains & distant still titans. */
export const buildGreenValley = (scene: THREE.Scene, p: ValleyParams, seed: number): Vfx[] => {
  // Vibrant grassy floor
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), std("#4ea446", 0.92, 0));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  // Winding bright blue river across midground
  const riverMat = new THREE.MeshStandardMaterial({ color: "#3694e0", roughness: 0.22, metalness: 0.15 });
  for (let i = -8; i <= 8; i++) {
    scene.add(box(12, 0.08, 7.5, riverMat, [i * 10, 0.04, -22 + Math.sin(i * 0.65) * 6], [0, Math.cos(i * 0.65) * 0.25, 0], false));
  }

  // Towering distant terraced blocky mountain peaks with snow caps
  const mtn = std("#5f727d", 0.92, 0.05), snow = std("#edf3f8", 0.85, 0);
  const peaks: [number, number, number, number][] = [[-75, -135, 52, 42], [-20, -155, 68, 52], [42, -148, 58, 46], [90, -132, 48, 38]];
  for (const [x, z, w, h] of peaks) {
    scene.add(box(w, h * 0.42, w * 0.72, mtn, [x, h * 0.21, z]));
    scene.add(box(w * 0.68, h * 0.36, w * 0.50, mtn, [x, h * 0.58, z]));
    scene.add(box(w * 0.36, h * 0.24, w * 0.28, snow, [x, h * 0.88, z]));
  }

  // Trees dotted around valley
  const r = rng(seed);
  const trunk = std("#6b462a", 0.9, 0), foliage = std("#2c7d36", 0.85, 0);
  for (let i = 0; i < 28; i++) {
    const x = (r() - 0.5) * 95, z = -10 - r() * 75;
    if (Math.abs(x) < 10 && z > -26) continue;
    scene.add(box(1.2, 3.6, 1.2, trunk, [x, 1.8, z]));
    scene.add(box(3.8, 3.8, 3.8, foliage, [x, 4.9, z]));
  }

  // Open steel "OUTSIDE" hatch in the giant robot foot well behind actors (clear of z <= 15 cameras)
  if (p.hatchOpen !== false) {
    scene.add(box(20, 15, 4, std("#424d58", 0.75, 0.4), [0, 7.5, 22]));
    const signMat = new THREE.MeshBasicMaterial({ map: stencilTex("OUTSIDE", "#323840", "#ffcf38", true) });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(6.2, 7.6, 0.6), [std("#2c3238"), std("#2c3238"), std("#2c3238"), std("#2c3238"), signMat, std("#2c3238")]);
    leaf.position.set(6.4, 3.8, 17.5);
    leaf.rotation.y = 1.15;
    scene.add(leaf);
  }

  // Dozens of distant giant robots standing perfectly still across the valley
  if (p.otherRobots !== false) {
    const spots: [number, number, number][] = [[-60, -76, 1.25], [-34, -88, 1.05], [-8, -94, 1.15], [22, -90, 1.1], [48, -82, 1.3], [74, -70, 1.0], [-82, -58, 0.95], [88, -56, 1.1]];
    for (const [x, z, sc] of spots) {
      const mt = buildMiniTitan(sc, false);
      mt.position.set(x, 0, z);
      scene.add(mt);
    }
  }
  return [];
};
