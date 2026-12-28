import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

export type SkyPresetName =
  | "day_quarry"
  | "day_furry"
  | "day_kloetzle"
  | "sunset_fire"
  | "sunset_safari"
  | "sunset_glasshouse"
  | "rain_seal"
  | "rain_castel"
  | "snow_horn"
  | "snow_field"
  | "night_stars"
  | "night_trees";

export type SurfaceFinish = "wet_puddle" | "shiny_gloss" | "satin" | "dull_matte";

export type FullPBRSet = {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  displacementMap?: THREE.Texture;
};

/** 1. Loads a full Poly Haven PBR pack (`diff`, `nor`, `rough`, optional `disp`) converted into `/v2/tex/`. */
export async function loadPbrPackV3(
  baseUrl: string,
  prefix: string,
  repeatX: number,
  repeatY: number,
  withDisp = false,
): Promise<FullPBRSet> {
  const loader = new THREE.TextureLoader();
  const jobs: Promise<THREE.Texture>[] = [
    loader.loadAsync(`${baseUrl}/v2/tex/${prefix}_diff.jpg`),
    loader.loadAsync(`${baseUrl}/v2/tex/${prefix}_nor.png`),
    loader.loadAsync(`${baseUrl}/v2/tex/${prefix}_rough.jpg`),
  ];
  if (withDisp) {
    jobs.push(loader.loadAsync(`${baseUrl}/v2/tex/${prefix}_disp.png`));
  }
  const [map, normalMap, roughnessMap, displacementMap] = await Promise.all(jobs);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const tx of [map, normalMap, roughnessMap, displacementMap].filter((x): x is THREE.Texture => Boolean(x))) {
    tx.wrapS = THREE.RepeatWrapping;
    tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(repeatX, repeatY);
    tx.anisotropy = 8;
  }
  return { map, normalMap, roughnessMap, displacementMap };
}

/** 2. Loads raw unblurred HDR sky (for visible crisp clouds) + prefiltered PMREM IBL texture! */
export async function loadSkyPresetHDR(
  baseUrl: string,
  renderer: THREE.WebGLRenderer,
  name: SkyPresetName,
): Promise<{ bg: THREE.Texture; env: THREE.Texture }> {
  const hdrLoader = new HDRLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const bg = await hdrLoader.loadAsync(`${baseUrl}/v2/hdr/${name}.hdr`);
  bg.mapping = THREE.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(bg).texture;
  pmrem.dispose();
  return { bg, env };
}

/** Applies HDR cloud background with crisp visibility (`never blurred PMREM`, rotates cloud bank toward camera view). */
export function applyCloudSkyToScene(
  scene: THREE.Scene,
  sky: { bg: THREE.Texture; env: THREE.Texture },
  opts: {
    bgIntensity?: number;
    envIntensity?: number;
    skyYawRad?: number;
    skyPitchRad?: number;
  } = {},
) {
  scene.background = sky.bg;
  scene.environment = sky.env;
  // Keep sky below bloom threshold (1.42) so HDR clouds remain rich & textured instead of blooming white!
  scene.backgroundIntensity = opts.bgIntensity ?? 0.56;
  scene.environmentIntensity = opts.envIntensity ?? 0.62;
  if ("backgroundRotation" in scene) {
    scene.backgroundRotation.set(opts.skyPitchRad ?? -0.04, opts.skyYawRad ?? 0.0, 0);
  }
}

/** 3. Seamless 360° Procedural Backlit Cumulus Cloud Sky Dome (crisp sculptural golden-hour clouds, zero quad borders!). */
export function createHorizonCloudLayer(tintHex = "#fff0dc", rimHex = "#ff9148"): THREE.Group {
  const group = new THREE.Group();
  group.name = "VolumetricHorizonClouds";

  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uTopTint: { value: new THREE.Color(tintHex) },
      uRimTint: { value: new THREE.Color(rimHex) },
      uUnderTint: { value: new THREE.Color("#6a5a78") },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopTint;
      uniform vec3 uRimTint;
      uniform vec3 uUnderTint;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
                   mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.52;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.08 + vec2(0.7, -0.4); a *= 0.48; }
        return v;
      }
      void main() {
        if (vDir.y < 0.015 || vDir.y > 0.72) discard;
        vec2 p = vDir.xz / (vDir.y + 0.14);
        float n = fbm(p * 1.15 + vec2(2.4, -1.1));
        float detail = fbm(p * 2.8 + vec2(-0.8, 1.6));
        float density = mix(n, detail, 0.30);
        float bank = smoothstep(0.36, 0.64, density);
        float hMask = smoothstep(0.02, 0.09, vDir.y) * smoothstep(0.68, 0.18, vDir.y);
        float alpha = bank * hMask * 0.90;
        if (alpha < 0.02) discard;
        // Sunset underside shadow -> warm golden rim -> sunlit cream cloud crown
        float crown = smoothstep(0.36, 0.68, density);
        float rimGlow = smoothstep(0.34, 0.50, density) * (1.0 - smoothstep(0.55, 0.76, density));
        vec3 col = mix(uUnderTint, uTopTint, crown);
        col = mix(col, uRimTint, rimGlow * 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.BackSide,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 48, 24), cloudMat);
  group.add(dome);
  return group;
}

/** 4. Calibrated Material Finish Helper: enforces explicit wet / shiny / satin / dull shading contrast. */
export function makePhysicalSurfaceMat(
  pbr: FullPBRSet,
  finish: SurfaceFinish,
  tintHex = "#ffffff",
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: tintHex,
    map: pbr.map,
    normalMap: pbr.normalMap,
    roughnessMap: pbr.roughnessMap,
    ...(pbr.displacementMap ? { displacementMap: pbr.displacementMap } : {}),
  });
  if (finish === "wet_puddle") {
    mat.roughness = 0.14;
    mat.metalness = 0.06;
    mat.clearcoat = 0.94;
    mat.clearcoatRoughness = 0.06;
    mat.normalScale.set(0.45, 0.45);
    mat.envMapIntensity = 1.35;
  } else if (finish === "shiny_gloss") {
    mat.roughness = 0.22;
    mat.metalness = 0.08;
    mat.clearcoat = 0.72;
    mat.clearcoatRoughness = 0.12;
    mat.normalScale.set(0.65, 0.65);
    mat.envMapIntensity = 1.12;
  } else if (finish === "satin") {
    mat.roughness = 0.46;
    mat.clearcoat = 0.18;
    mat.normalScale.set(0.9, 0.9);
    mat.envMapIntensity = 0.78;
  } else {
    mat.roughness = 0.90;
    mat.clearcoat = 0.0;
    mat.normalScale.set(1.25, 1.25);
    mat.envMapIntensity = 0.38;
  }
  return mat;
}

/**
 * 5. Character Color Harmony Calibration:
 * Fixes pale/greyish washout on Blender R15 characters by restoring vibrant sRGB hue saturation,
 * lowering cold sky env-wash (`envMapIntensity: 0.38..0.55`), and adding warm skin & fabric sheen!
 */
export function enhanceCharacterHarmony(
  root: THREE.Object3D,
  opts: { saturationBoost?: number; warmSkinTint?: boolean } = {},
) {
  const satBoost = opts.saturationBoost ?? 1.22;
  const hsl = { h: 0, s: 0, l: 0 };

  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (!src || (mesh.name && mesh.name.includes("HDFace"))) return;

    const phys = new THREE.MeshPhysicalMaterial({
      color: src.color ? src.color.clone() : new THREE.Color("#ffffff"),
      map: src.map ?? null,
      bumpMap: src.bumpMap ?? null,
      bumpScale: src.bumpScale ?? 0.02,
      normalMap: src.normalMap ?? null,
      roughness: src.roughness ?? 0.72,
      metalness: src.metalness ?? 0.0,
    });

    // Preserve deep saturation instead of ACESFilmic pale grey wash
    phys.color.getHSL(hsl);
    if (hsl.s > 0.04) {
      hsl.s = Math.min(0.96, hsl.s * satBoost);
      hsl.l = THREE.MathUtils.clamp(hsl.l * 0.94, 0.05, 0.88);
      phys.color.setHSL(hsl.h, hsl.s, hsl.l);
    }

    const nm = mesh.name;
    if (/Head|Ear|Neck|Hand|Shoulder|Knee/i.test(nm) && !/Band|Hair|Scarf/i.test(nm)) {
      if (opts.warmSkinTint !== false) {
        phys.color.lerp(new THREE.Color("#ffbf96"), 0.08);
      }
      phys.roughness = 0.58;
      phys.sheen = 0.30;
      phys.sheenColor = new THREE.Color("#ffae82");
      phys.sheenRoughness = 0.65;
      phys.envMapIntensity = 0.42;
    } else if (/Spike_|Hair|WaveLock|Bang_|Bun/i.test(nm) && !/Hairband/i.test(nm)) {
      phys.roughness = 0.38;
      phys.sheen = 0.38;
      phys.sheenColor = phys.color.clone().lerp(new THREE.Color("#ffd8b0"), 0.35);
      phys.envMapIntensity = 0.62;
    } else if (/Sneaker|Sole|Visor|CapRim|Metal|Buckle|Ring/i.test(nm)) {
      phys.roughness = 0.24;
      phys.clearcoat = 0.45;
      phys.envMapIntensity = 0.88;
    } else {
      // Matte rich fabric weave (never shiny plastic or chalky grey!)
      phys.roughness = 0.82;
      phys.sheen = 0.42;
      phys.sheenRoughness = 0.72;
      phys.sheenColor = phys.color.clone().lerp(new THREE.Color("#fff0de"), 0.25);
      phys.envMapIntensity = 0.38;
    }
    mesh.material = phys;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

/** 6. Practical Building Window Glow + Warm Amber Street Pool Lights (works with UnrealBloomPass!). */
export function enableBuildingWindowGlow(
  buildingRoot: THREE.Object3D,
  parentNode: THREE.Object3D,
  windowWorldLights: Array<[number, number, number]>,
  opts: { color?: string; emissiveI?: number; pointI?: number; dist?: number } = {},
): THREE.PointLight[] {
  const glowCol = opts.color ?? "#ffbe6b";
  const emI = opts.emissiveI ?? 2.1;

  buildingRoot.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.MeshStandardMaterial;
    const nm = `${m.name}_${mat?.name ?? ""}`.toLowerCase();
    if (/glass|window|pane|bulb|globe|lamp|lantern|sign|neon|store/i.test(nm) && !/frame|sill/i.test(nm)) {
      const isStd = mat && ("emissive" in mat) && !(mat as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial;
      const glowMat = isStd
        ? (mat.clone() as THREE.MeshStandardMaterial)
        : new THREE.MeshStandardMaterial({
            color: mat?.color?.clone() ?? new THREE.Color(glowCol),
            map: mat?.map ?? null,
            roughness: 0.25,
            transparent: Boolean(mat?.transparent),
            opacity: mat?.opacity ?? 1,
          });
      glowMat.emissive = new THREE.Color(glowCol);
      glowMat.emissiveIntensity = emI;
      if (glowMat.transparent && (glowMat.opacity ?? 1) < 0.45) {
        glowMat.opacity = 0.65;
      }
      m.material = glowMat;
    }
  });

  const lights: THREE.PointLight[] = [];
  for (const [lx, ly, lz] of windowWorldLights) {
    const pt = new THREE.PointLight(glowCol, opts.pointI ?? 12.0, opts.dist ?? 15.0, 1.5);
    pt.position.set(lx, ly, lz);
    parentNode.add(pt);
    lights.push(pt);
  }
  return lights;
}

/** 7. Volumetric Golden-Hour God Rays & Drifting Sunlit Dust Motes (`ShaderMaterial`). */
export function createVolumetricGoldenHourRig(
  sunPos: [number, number, number],
  targetPos: [number, number, number],
  opts: { color?: string; opacity?: number; moteCount?: number } = {},
): { group: THREE.Group; update: (t: number) => void } {
  const group = new THREE.Group();
  group.name = "VolumetricGoldenHourRig";
  const rayCol = new THREE.Color(opts.color ?? "#ffbe6e");
  const baseOp = opts.opacity ?? 0.22;

  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: rayCol },
      uOpacity: { value: baseOp },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 nrm = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mv.xyz);
        vFresnel = pow(abs(dot(nrm, viewDir)), 1.65);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        float fadeLen = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float streak = 0.78 + 0.22 * sin(vUv.x * 18.0 + uTime * 0.6);
        float a = uOpacity * fadeLen * vFresnel * streak;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const sunV = new THREE.Vector3(...sunPos);
  const tgtV = new THREE.Vector3(...targetPos);
  const offsets: Array<[number, number, number, number, number]> = [
    [-4.0, 0.0, -2.5, 4.8, 34],
    [2.5, 1.5, -5.0, 6.2, 38],
    [8.0, 0.5, 1.5, 4.2, 32],
  ];
  for (const [ox, oy, oz, rad, len] of offsets) {
    const start = sunV.clone().lerp(tgtV, 0.25).add(new THREE.Vector3(ox, oy, oz));
    const end = tgtV.clone().add(new THREE.Vector3(ox * 0.6, oy - 1.5, oz * 0.6));
    const dir = end.clone().sub(start).normalize();
    const coneGeo = new THREE.ConeGeometry(rad, len, 20, 1, true);
    const cone = new THREE.Mesh(coneGeo, shaftMat);
    cone.position.copy(start.clone().add(end).multiplyScalar(0.5));
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    group.add(cone);
  }

  // Soft circular bokeh texture so sunlit dust motes are smooth glowing orbs, never hard WebGL squares!
  const mCv = document.createElement("canvas");
  mCv.width = 64;
  mCv.height = 64;
  const mCtx = mCv.getContext("2d")!;
  const mg = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mg.addColorStop(0, "rgba(255,244,210,1)");
  mg.addColorStop(0.45, "rgba(255,212,140,0.55)");
  mg.addColorStop(1, "rgba(255,190,110,0)");
  mCtx.fillStyle = mg;
  mCtx.fillRect(0, 0, 64, 64);
  const moteTex = new THREE.CanvasTexture(mCv);

  // Drifting golden sunlit dust motes in the foreground air
  const count = opts.moteCount ?? 90;
  const pArr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r1 = Math.sin(i * 12.9898) * 43758.5453;
    const r2 = Math.sin(i * 78.233) * 43758.5453;
    const r3 = Math.sin(i * 45.164) * 43758.5453;
    pArr[i * 3] = tgtV.x + ((r1 - Math.floor(r1)) - 0.5) * 26;
    pArr[i * 3 + 1] = 0.6 + (r2 - Math.floor(r2)) * 5.8;
    pArr[i * 3 + 2] = tgtV.z + ((r3 - Math.floor(r3)) - 0.5) * 20;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
  const moteMat = new THREE.PointsMaterial({
    color: "#ffd99a",
    map: moteTex,
    size: 0.14,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  return {
    group,
    update(t: number) {
      shaftMat.uniforms.uTime.value = t;
      motes.position.y = Math.sin(t * 0.7) * 0.18;
      motes.position.x = Math.cos(t * 0.4) * 0.25;
    },
  };
}

/** 8. Real Subdivided Vertex-Displaced Craggy Mountain & Cliff Terrain (`never smooth plastic domes!`). */
export function createDisplacedMountainRidge(
  rockPbr: FullPBRSet,
  opts: {
    width?: number;
    depth?: number;
    maxHeight?: number;
    segsX?: number;
    segsZ?: number;
    seed?: number;
    tintHex?: string;
  } = {},
): THREE.Mesh {
  const w = opts.width ?? 140;
  const d = opts.depth ?? 48;
  const maxH = opts.maxHeight ?? 18;
  const sx = opts.segsX ?? 96;
  const sz = opts.segsZ ?? 40;
  const seed = opts.seed ?? 1.7;

  const geo = new THREE.PlaneGeometry(w, d, sx, sz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  const fbm = (x: number, z: number) => {
    let v = 0;
    let amp = 0.55;
    let freq = 0.045;
    for (let o = 0; o < 4; o++) {
      const n = Math.sin(x * freq + seed * (o + 1)) * Math.cos(z * freq * 1.15 - seed * o)
              + 0.5 * Math.sin((x + z) * freq * 0.7 + o);
      v += Math.abs(n) * amp; // ridged noise for crisp jagged peaks & crags!
      amp *= 0.48;
      freq *= 2.15;
    }
    return v;
  };

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const envX = Math.cos((vx / (w * 0.52)) * Math.PI * 0.5);
    const envZ = Math.cos((vz / (d * 0.52)) * Math.PI * 0.5);
    const mask = Math.max(0, envX) * Math.max(0, envZ);
    const h = Math.pow(mask, 0.8) * fbm(vx, vz) * maxH;
    pos.setY(i, h - 0.5);
  }
  geo.computeVertexNormals();

  const mat = makePhysicalSurfaceMat(rockPbr, "dull_matte", opts.tintHex ?? "#a8988a");
  mat.displacementScale = 0.0; // real vertex crags baked cleanly with sharp micro-normals!
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

let cachedLeafAlphaTex: THREE.CanvasTexture | null = null;
function getBotanicalLeafAlphaTexture(): THREE.CanvasTexture {
  if (cachedLeafAlphaTex) return cachedLeafAlphaTex;
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 512);

  // Draw crisp botanical multi-leaf spray silhouette (`alpha > 0.5 on leaves, transparent gaps between leaves!`)
  const leaves: Array<[number, number, number, number, number]> = [
    [256, 256, 120, 52, -0.35],
    [165, 195, 96, 42, -0.95],
    [345, 200, 98, 42, 0.45],
    [185, 335, 92, 40, -2.1],
    [330, 330, 95, 42, 1.85],
    [256, 125, 86, 36, -1.55],
    [125, 275, 78, 34, -2.7],
    [390, 270, 82, 34, 0.15],
  ];
  for (const [cx, cy, rx, ry, ang] of leaves) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, -ry * 1.15, rx, 0);
    ctx.quadraticCurveTo(0, ry * 1.15, -rx, 0);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  cachedLeafAlphaTex = tex;
  return tex;
}

/** 9. Alpha-Cut Foliage Upgrade (`alphaTest: 0.44`, `DoubleSide`) for natural perforated tree & bush canopies. */
export function upgradeAlphaCutFoliage(root: THREE.Object3D) {
  const leafAlpha = getBotanicalLeafAlphaTexture();
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (!src) return;
    const nm = `${mesh.name}_${src.name}`.toLowerCase();
    if (/bark|trunk|wood|stem/i.test(nm)) {
      const bMat = src.clone();
      bMat.roughness = 0.88;
      mesh.material = bMat;
      return;
    }
    const fMat = src.clone() as THREE.MeshStandardMaterial;
    if (!fMat.map) {
      fMat.alphaMap = leafAlpha;
    }
    fMat.alphaTest = 0.42;
    fMat.transparent = false;
    fMat.side = THREE.DoubleSide;
    fMat.roughness = 0.70;
    fMat.envMapIntensity = 0.55;
    mesh.material = fMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

/** 10. Real-Time Thin-Surface Subsurface Scattering (SSS) Shader for Flower Petals (`light shines through petals cleanly, 100% compatible with InstancedMesh + Planar Reflector!`). */
export function applyFlowerSSS(flowerRoot: THREE.Object3D) {
  flowerRoot.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (!src) return;
    const sss = new THREE.MeshPhysicalMaterial({
      color: src.color ? src.color.clone() : new THREE.Color("#ffffff"),
      map: src.map ?? null,
      alphaMap: src.alphaMap ?? null,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.36,
      sheen: 0.85,
      sheenColor: new THREE.Color("#fff0cf"),
      sheenRoughness: 0.38,
    });
    sss.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         // Thin-petal backlit Subsurface Scattering (translucent glow when sunlight shines through petals)
         vec3 viewV = normalize(vViewPosition);
         vec3 sssTint = vec3(1.0, 0.82, 0.52);
         float rimSSS = pow(1.0 - abs(dot(normal, viewV)), 1.6);
         reflectedLight.directDiffuse += diffuseColor.rgb * sssTint * (0.34 + 0.42 * rimSSS);`,
      );
    };
    sss.customProgramCacheKey = () => "flower-petal-sss-v1";
    mesh.material = sss;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export type InstancedScatterItem = {
  x: number;
  y: number;
  z: number;
  ry: number;
  scale: number;
};

/** 11. GPU Instanced Nature Scatter (`THREE.InstancedMesh`) with live wind animation! */
export function createInstancedNatureScatter(
  templateObj: THREE.Object3D,
  placements: InstancedScatterItem[],
): { group: THREE.Group; updateWind: (t: number) => void } {
  const group = new THREE.Group();
  const baseMats: THREE.Matrix4[] = [];
  const meshes: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();

  for (const p of placements) {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    baseMats.push(dummy.matrix.clone());
  }

  templateObj.updateMatrixWorld(true);
  templateObj.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    const inst = new THREE.InstancedMesh(m.geometry, m.material, placements.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    for (let i = 0; i < placements.length; i++) {
      inst.setMatrixAt(i, baseMats[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    meshes.push(inst);
  });

  const qRot = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tmpM = new THREE.Matrix4();

  return {
    group,
    updateWind(t: number) {
      if (meshes.length === 0) return;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const sway = Math.sin(t * 2.1 + p.x * 0.45 + p.z * 0.3) * 0.055;
        dummy.position.set(p.x, p.y, p.z);
        euler.set(sway * 0.6, p.ry, sway);
        qRot.setFromEuler(euler);
        tmpM.compose(dummy.position, qRot, dummy.scale.setScalar(p.scale));
        for (const inst of meshes) {
          inst.setMatrixAt(i, tmpM);
        }
      }
      for (const inst of meshes) inst.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 12. Real-Time Planar Reflection Water Surface (`Reflector` + rippled sky/specular tint top coat). */
export function createPlanarReflectiveWater(opts: {
  width: number;
  depth: number;
  y: number;
  x?: number;
  z?: number;
  waterTint?: string;
  texWidth?: number;
  texHeight?: number;
}): { group: THREE.Group; updateRipples: (t: number) => void } {
  const group = new THREE.Group();
  const w = opts.width;
  const d = opts.depth;

  const mirrorGeo = new THREE.PlaneGeometry(w, d);
  const reflector = new Reflector(mirrorGeo, {
    clipBias: 0.003,
    textureWidth: opts.texWidth ?? 512,
    textureHeight: opts.texHeight ?? 1024,
    color: 0x89a8be,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(opts.x ?? 0, opts.y, opts.z ?? 0);
  group.add(reflector);

  // Subtle normal-rippled translucent tinted water sheen right over the planar reflection
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "rgb(128,128,255)";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = (Math.sin(i * 41.3) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 23.7) * 0.5 + 0.5) * 256;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 26);
    g.addColorStop(0, "rgba(155,140,255,0.45)");
    g.addColorStop(1, "rgba(128,128,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const rippleNorm = new THREE.CanvasTexture(cv);
  rippleNorm.wrapS = rippleNorm.wrapT = THREE.RepeatWrapping;
  rippleNorm.repeat.set(Math.max(4, Math.round(w / 6)), Math.max(4, Math.round(d / 6)));

  const topMat = new THREE.MeshPhysicalMaterial({
    color: opts.waterTint ?? "#1b4d68",
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    normalMap: rippleNorm,
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const topPlane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), topMat);
  topPlane.rotation.x = -Math.PI / 2;
  topPlane.position.set(opts.x ?? 0, opts.y + 0.015, opts.z ?? 0);
  topPlane.receiveShadow = true;
  group.add(topPlane);

  return {
    group,
    updateRipples(t: number) {
      rippleNorm.offset.set(t * 0.03, t * 0.02);
    },
  };
}

/** 13. Emissive + Selective Bokeh DOF + Bloom Post-Processing Pipeline (`EffectComposer` -> `RenderPass` -> `BokehPass` -> `UnrealBloomPass` -> `OutputPass`). */
export type RealismComposerHandle = {
  render: (scene: THREE.Scene, cam: THREE.Camera) => void;
  setBloom: (strength: number, threshold?: number, radius?: number) => void;
  setDepthOfField: (focusDist: number, aperture?: number, maxblur?: number) => void;
  dispose: () => void;
};

export function createRealismComposer(
  renderer: THREE.WebGLRenderer,
  width: number,
  height: number,
  opts: { strength?: number; radius?: number; threshold?: number; dofMaxBlur?: number } = {},
): RealismComposerHandle {
  const placeholderScene = new THREE.Scene();
  const placeholderCam = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);
  const renderPass = new RenderPass(placeholderScene, placeholderCam);
  const bokehPass = new BokehPass(placeholderScene, placeholderCam, {
    focus: 4.5,
    aperture: 0.00018,
    maxblur: opts.dofMaxBlur ?? 0.0,
  });
  bokehPass.enabled = (opts.dofMaxBlur ?? 0.0) > 0;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    opts.strength ?? 0.24,
    opts.radius ?? 0.45,
    opts.threshold ?? 1.42,
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bokehPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  return {
    render(scene: THREE.Scene, cam: THREE.Camera) {
      renderPass.scene = scene;
      renderPass.camera = cam;
      bokehPass.scene = scene;
      bokehPass.camera = cam;
      composer.render();
    },
    setBloom(strength: number, threshold = 1.42, radius = 0.45) {
      bloomPass.strength = strength;
      bloomPass.threshold = threshold;
      bloomPass.radius = radius;
    },
    setDepthOfField(focusDist: number, aperture = 0.00022, maxblur = 0.008) {
      const uniforms = bokehPass.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) uniforms.focus.value = focusDist;
      if (uniforms.aperture) uniforms.aperture.value = aperture;
      if (uniforms.maxblur) uniforms.maxblur.value = maxblur;
      bokehPass.enabled = maxblur > 0.0001;
    },
    dispose() {
      composer.dispose();
    },
  };
}

/** 14. Converts a cloned character rig into a warm translucent golden memory-ghost overlay (`Part 2 style`). */
export function applyMemoryGhostStyle(root: THREE.Object3D, opacity = 0.46, tintHex = "#ffdca0") {
  const tint = new THREE.Color(tintHex);
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (!src) return;
    const m = src.clone();
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
    m.emissive = tint;
    m.emissiveIntensity = 0.45;
    mesh.material = m;
    mesh.castShadow = false;
  });
}

/** 15. Exponentially decayed handheld camera shake impulse on heavy hits, falls, or thunder beats. */
export function sampleImpactShake(t: number, eventTime: number, amplitude = 0.06, duration = 0.42): [number, number, number] {
  const dt = t - eventTime;
  if (dt < 0 || dt > duration) return [0, 0, 0];
  const env = Math.exp((-dt / duration) * 4.5);
  return [
    Math.sin(dt * 72.0) * amplitude * env,
    Math.cos(dt * 89.0) * amplitude * 0.75 * env,
    Math.sin(dt * 54.0 + 1.1) * amplitude * 0.45 * env,
  ];
}
