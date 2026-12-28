import * as THREE from "three";

export type HeartEmotionType = "unlit" | "anger" | "fear" | "love" | "white" | "courage";

export interface ChestHeartHandle {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  pointLight: THREE.PointLight;
  setPower: (emotion: HeartEmotionType, intensity?: number) => void;
}

const HEART_COLORS: Record<HeartEmotionType, { core: string; emissive: string; rim: string; halo: string; light: string }> = {
  unlit: { core: "#22252d", emissive: "#000000", rim: "#14161b", halo: "#000000", light: "#000000" },
  anger: { core: "#ff2a24", emissive: "#ff1c14", halo: "#ff5c38", light: "#ff3322", rim: "#6a0808" },
  fear: { core: "#6e5cff", emissive: "#5542ff", halo: "#96a6ff", light: "#6458ff", rim: "#261a78" },
  love: { core: "#1ee87e", emissive: "#14d870", halo: "#78ffbb", light: "#28f288", rim: "#0c5e34" },
  courage: { core: "#ffb830", emissive: "#ff9a14", halo: "#ffe184", light: "#ffae24", rim: "#7a4408" },
  white: { core: "#ffffff", emissive: "#f4f9ff", rim: "#6cb8ff", halo: "#cde8ff", light: "#f4faff" },
};

function createHeartShapeGeometry(scaleXY = 1.0, depth = 0.030): THREE.ExtrudeGeometry {
  const s = scaleXY;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.088 * s);
  shape.bezierCurveTo(0.017 * s, -0.074 * s, 0.106 * s, -0.011 * s, 0.106 * s, 0.044 * s);
  shape.bezierCurveTo(0.106 * s, 0.084 * s, 0.068 * s, 0.105 * s, 0.038 * s, 0.105 * s);
  shape.bezierCurveTo(0.015 * s, 0.105 * s, 0.0, 0.088 * s, 0.0, 0.071 * s);
  shape.bezierCurveTo(0.0, 0.088 * s, -0.015 * s, 0.105 * s, -0.038 * s, 0.105 * s);
  shape.bezierCurveTo(-0.068 * s, 0.105 * s, -0.106 * s, 0.084 * s, -0.106 * s, 0.044 * s);
  shape.bezierCurveTo(-0.106 * s, -0.011 * s, -0.017 * s, -0.074 * s, 0, -0.088 * s);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

let sharedHeartGeo: THREE.ExtrudeGeometry | null = null;
let sharedRimGeo: THREE.ExtrudeGeometry | null = null;
let sharedHaloTex: THREE.CanvasTexture | null = null;
let sharedMagmaTex: THREE.CanvasTexture | null = null;
let sharedSmokeTex: THREE.CanvasTexture | null = null;

function getHaloTexture(): THREE.CanvasTexture {
  if (sharedHaloTex) return sharedHaloTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, "rgba(255,255,255,0.92)");
  grad.addColorStop(0.28, "rgba(255,255,255,0.38)");
  grad.addColorStop(0.68, "rgba(255,255,255,0.06)");
  grad.addColorStop(1.0, "rgba(255,255,255,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedHaloTex = new THREE.CanvasTexture(c);
  return sharedHaloTex;
}

/** Procedural Voronoi magma crack fissure texture for Monster 1's obsidian skin (`crimson glow veins`). */
function getMagmaCrackTexture(): THREE.CanvasTexture {
  if (sharedMagmaTex) return sharedMagmaTex;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);

  // Tileable Voronoi edge distance field (`6x6` seeded cells)
  const cells = 6;
  const pts: Array<[number, number]> = [];
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
      const h2 = Math.sin(gx * 269.5 + gy * 183.3) * 43758.5453;
      pts.push([gx + 0.15 + 0.7 * (h - Math.floor(h)), gy + 0.15 + 0.7 * (h2 - Math.floor(h2))]);
    }
  }

  for (let py = 0; py < size; py++) {
    const uy = (py / size) * cells;
    const cy = Math.floor(uy);
    for (let px = 0; px < size; px++) {
      const ux = (px / size) * cells;
      const cx = Math.floor(ux);
      let d1 = 99;
      let d2 = 99;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (cx + dx + cells) % cells;
          const ny = (cy + dy + cells) % cells;
          const p = pts[ny * cells + nx];
          const pxw = p[0] + (cx + dx - nx);
          const pyw = p[1] + (cy + dy - ny);
          const dist = Math.hypot(ux - pxw, uy - pyw);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }
      const edge = d2 - d1;
      // Vivid glowing magma crack seams along Voronoi ridges (`cleanly readable in distance & close-up!`)
      const glow = Math.max(0, 1.0 - edge / 0.24);
      const idx = (py * size + px) * 4;
      img.data[idx] = Math.round(255 * Math.pow(glow, 1.15));
      img.data[idx + 1] = Math.round(48 * Math.pow(glow, 1.8));
      img.data[idx + 2] = Math.round(10 * glow);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  sharedMagmaTex = new THREE.CanvasTexture(c);
  sharedMagmaTex.wrapS = THREE.RepeatWrapping;
  sharedMagmaTex.wrapT = THREE.RepeatWrapping;
  sharedMagmaTex.repeat.set(2.5, 2.5);
  return sharedMagmaTex;
}

/** Soft billowing dark smoke puff radial texture (`black shadow wisps around Monster 1`). */
function getDarkSmokeTexture(): THREE.CanvasTexture {
  if (sharedSmokeTex) return sharedSmokeTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  // Multi-lobe cloudy ink puff for organic creepy smoke silhouette
  ctx.clearRect(0, 0, 128, 128);
  const lobes = [
    [64, 64, 52, 0.72],
    [48, 56, 36, 0.55],
    [82, 58, 34, 0.52],
    [62, 46, 34, 0.50],
    [64, 80, 32, 0.45],
  ];
  for (const [lx, ly, r, a] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
    g.addColorStop(0.0, `rgba(12, 8, 16, ${a})`);
    g.addColorStop(0.55, `rgba(18, 12, 22, ${a * 0.55})`);
    g.addColorStop(1.0, "rgba(10, 6, 14, 0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  sharedSmokeTex = new THREE.CanvasTexture(c);
  return sharedSmokeTex;
}

/**
 * Mounts a crisp glowing 3D Chest Power Heart + contrast outline rim directly on the front chest of R15 `torsoJ`.
 */
export function attachChestHeart(
  torsoJoint: THREE.Object3D,
  emotion: HeartEmotionType = "unlit",
  intensity = 1.0,
): ChestHeartHandle {
  if (!sharedHeartGeo) sharedHeartGeo = createHeartShapeGeometry(1.0, 0.030);
  if (!sharedRimGeo) sharedRimGeo = createHeartShapeGeometry(1.18, 0.022);

  let chestLocalY = 0.52;
  let chestFrontZ = 0.278;
  torsoJoint.children.forEach((ch) => {
    if ((ch as THREE.Mesh).isMesh && /Torso|Hoodie|Shirt|Tunic|Surcoat|Dress|Blazer|Vest|Jacket|InnerHood/i.test(ch.name)) {
      const mb = new THREE.Box3().setFromObject(ch);
      const sz = new THREE.Vector3();
      const ct = new THREE.Vector3();
      mb.getSize(sz);
      mb.getCenter(ct);
      const localC = torsoJoint.worldToLocal(ct);
      if (sz.y > 0.35 && sz.y < 1.25) {
        chestLocalY = localC.y + sz.y * 0.08;
        chestFrontZ = Math.max(chestFrontZ, sz.z * 0.50 + 0.028);
      }
    }
  });

  const group = new THREE.Group();
  group.name = "ChestHeartFX";
  group.position.set(0, chestLocalY, Math.max(chestFrontZ, 0.308));

  const rimMat = new THREE.MeshStandardMaterial({
    color: "#22252d",
    roughness: 0.3,
    metalness: 0.25,
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
  });
  const rimMesh = new THREE.Mesh(sharedRimGeo, rimMat);
  rimMesh.position.z = -0.008;
  group.add(rimMesh);

  const coreMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.18,
    metalness: 0.06,
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
  });
  const heartMesh = new THREE.Mesh(sharedHeartGeo, coreMat);
  heartMesh.castShadow = false;
  group.add(heartMesh);

  const haloMat = new THREE.MeshBasicMaterial({
    map: getHaloTexture(),
    color: "#ffffff",
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), haloMat);
  haloPlane.position.z = 0.026;
  group.add(haloPlane);

  const pointLight = new THREE.PointLight("#ffffff", 0, 1.7, 2.0);
  pointLight.position.set(0, 0, 0.18);
  group.add(pointLight);

  torsoJoint.add(group);

  const setPower = (em: HeartEmotionType, mult = 1.0) => {
    const pal = HEART_COLORS[em];
    group.visible = em !== "unlit" && mult > 0.01;
    coreMat.color.set(pal.core);
    coreMat.emissive.set(pal.emissive);
    rimMat.color.set(pal.rim);
    if (em === "unlit") {
      coreMat.emissiveIntensity = 0;
      rimMat.emissiveIntensity = 0;
      haloMat.opacity = 0;
      haloPlane.visible = false;
      pointLight.intensity = 0;
    } else {
      coreMat.emissiveIntensity = (em === "white" ? 1.44 : 1.44) * Math.min(1.18, mult);
      rimMat.emissive.set(pal.rim);
      rimMat.emissiveIntensity = (em === "white" ? 0.32 : 0.30) * mult;
      haloMat.color.set(pal.halo);
      haloMat.opacity = Math.min(0.28, (em === "white" ? 0.16 : 0.18) * mult);
      haloPlane.visible = haloMat.opacity > 0.02;
      haloPlane.scale.setScalar(em === "white" ? 0.78 * Math.min(1.15, mult) : 0.74);
      pointLight.color.set(pal.light);
      pointLight.intensity = (em === "white" ? 0.65 : 0.48) * Math.min(1.25, mult);
    }
  };

  setPower(emotion, intensity);
  return { group, coreMat, rimMat, haloMat, pointLight, setPower };
}

/**
 * Adds terrifying glowing Voronoi magma crack veins + ominous crimson underglow + dark obsidian armor to Monster 1.
 */
export function enhanceMonsterMagmaVFX(monsterRoot: THREE.Object3D, pulse = 1.0) {
  const magmaTex = getMagmaCrackTexture();
  monsterRoot.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (std.name.includes("RedCore")) {
        std.color.set("#ff1e08");
        std.emissive = new THREE.Color("#ff1808");
        std.emissiveIntensity = 3.1 * pulse;
      } else if (std.name.includes("M1_Skin")) {
        std.color.set("#07060a");
        std.roughness = 0.62;
        std.metalness = 0.22;
        std.emissive = new THREE.Color("#ff2a08");
        std.emissiveMap = magmaTex;
        std.emissiveIntensity = 3.2 * pulse;
        std.needsUpdate = true;
      } else if (std.name.includes("M1_Rags")) {
        std.color.set("#110f16");
        std.roughness = 0.88;
      } else if (std.name.includes("M1_Void")) {
        std.color.set("#020104");
        std.roughness = 0.96;
      } else if (std.name.includes("M1_Bone")) {
        std.color.set("#e5dac8");
        std.roughness = 0.36;
      }
    }
  });

  // Add menacing red internal chest/maw point light right inside Monster 1's upper chest!
  if (!monsterRoot.getObjectByName("MonsterMenaceLight")) {
    const menaceLight = new THREE.PointLight("#ff2208", 4.5, 6.0, 1.6);
    menaceLight.name = "MonsterMenaceLight";
    menaceLight.position.set(0, 1.9, 0.7);
    monsterRoot.add(menaceLight);
  }
}

export interface MonsterSmokeHandle {
  group: THREE.Group;
  update: (t: number, camPos: THREE.Vector3) => void;
}

/**
 * Attaches swirling creepy black shadow-smoke plumes + glowing crimson embers billowing around Monster 1!
 */
export function createMonsterDarkSmokeVFX(monsterRoot: THREE.Object3D, scale = 1.0): MonsterSmokeHandle {
  const group = new THREE.Group();
  group.name = "MonsterDarkSmokeVFX";
  const smokeTex = getDarkSmokeTexture();
  const emberTex = getHaloTexture();

  interface SmokePuff {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    orbitR: number;
    speed: number;
    phase: number;
    baseScale: number;
  }
  const puffs: SmokePuff[] = [];

  // 26 swirling black smoke plumes orbiting feet, waist, shoulders & horned hood
  for (let i = 0; i < 26; i++) {
    const frac = i / 26;
    const mat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      color: i % 5 === 0 ? "#18080e" : "#07050a",
      transparent: true,
      opacity: i < 10 ? 0.84 : 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sz = (1.35 + (i % 4) * 0.48) * scale;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    const angle = frac * Math.PI * 2 * 2.3;
    const y = (0.25 + frac * 3.1) * scale;
    const orbitR = (0.95 + (1.0 - frac * 0.35) * 0.85) * scale;
    // Bias half slightly behind/around shoulders so face & red eyes remain terrifyingly visible!
    const zOffset = i % 3 === 0 ? -0.45 * scale : -0.1 * scale;
    const basePos = new THREE.Vector3(Math.cos(angle) * orbitR, y, Math.sin(angle) * orbitR * 0.65 + zOffset);
    mesh.position.copy(basePos);
    group.add(mesh);
    puffs.push({ mesh, basePos, orbitR, speed: 0.42 + (i % 5) * 0.14, phase: i * 0.87, baseScale: sz });
  }

  // 16 rising glowing crimson magma embers drifting up through the dark smoke
  const embers: Array<{ mesh: THREE.Mesh; x: number; z: number; baseY: number; speed: number; phase: number }> = [];
  for (let i = 0; i < 16; i++) {
    const eMat = new THREE.MeshBasicMaterial({
      map: emberTex,
      color: i % 2 === 0 ? "#ff2a08" : "#ff7b18",
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const em = new THREE.Mesh(new THREE.PlaneGeometry(0.16 * scale, 0.16 * scale), eMat);
    const ang = i * 1.37;
    const rad = (0.65 + (i % 4) * 0.38) * scale;
    group.add(em);
    embers.push({ mesh: em, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, baseY: (i % 5) * 0.65 * scale, speed: 0.55 + (i % 3) * 0.25, phase: i * 0.6 });
  }

  monsterRoot.add(group);

  const worldPt = new THREE.Vector3();
  const update = (t: number, camPos: THREE.Vector3) => {
    for (const p of puffs) {
      const ang = p.phase + t * p.speed;
      p.mesh.position.x = p.basePos.x + Math.cos(ang) * 0.35 * scale;
      p.mesh.position.y = p.basePos.y + ((t * 0.35 + p.phase) % 0.7) * 0.45 * scale;
      p.mesh.position.z = p.basePos.z + Math.sin(ang) * 0.25 * scale;
      p.mesh.lookAt(camPos);
      p.mesh.rotateZ(p.phase + t * 0.22);
    }
    for (const e of embers) {
      const cycle = (t * e.speed + e.phase) % 3.2;
      e.mesh.position.set(
        e.x + Math.sin(t * 2.1 + e.phase) * 0.22 * scale,
        (0.2 + cycle * 1.05) * scale,
        e.z + Math.cos(t * 1.8 + e.phase) * 0.22 * scale,
      );
      e.mesh.getWorldPosition(worldPt);
      e.mesh.lookAt(camPos);
      (e.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin((cycle / 3.2) * Math.PI) * 0.92;
    }
  };

  return { group, update };
}
