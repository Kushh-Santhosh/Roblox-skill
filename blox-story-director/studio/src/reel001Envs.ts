import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import {
  attachBlenderHDFaceRig,
  enhanceBlenderCastTextures,
  type BlenderHDFaceRig,
  type HDFaceMood,
} from "./comicFace2D";
import { enhanceCharacterHarmony } from "./realismEngine";
import { bindR15Rig, type R15Rig } from "./characterAnim";

export type V2ActorInst = {
  slug: string;
  rig: R15Rig;
  face: BlenderHDFaceRig | null;
  seed: number;
};

export type AssetVaultV2 = {
  loadGlb: (rel: string) => Promise<THREE.Object3D>;
  faces: Record<HDFaceMood, HTMLImageElement>;
  castMeta: Record<string, string>;
  hdrSunset: THREE.Texture;
  hdrSunsetBg: THREE.Texture;
  hdrDayBg: THREE.Texture;
  hdrSnow: THREE.Texture;
  loadPbr: (prefix: string, rx: number, ry: number) => Promise<{
    map: THREE.Texture;
    normalMap: THREE.Texture;
    roughnessMap: THREE.Texture;
  }>;
};

export async function createAssetVaultV2(baseUrl: string, renderer: THREE.WebGLRenderer): Promise<AssetVaultV2> {
  const gltfLoader = new GLTFLoader();
  const hdrLoader = new HDRLoader();
  const texLoader = new THREE.TextureLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const glbCache = new Map<string, THREE.Object3D>();
  const loadGlb = async (rel: string) => {
    if (glbCache.has(rel)) return glbCache.get(rel)!.clone(true);
    const res = await fetch(`${baseUrl}/${rel}`);
    const buf = await res.arrayBuffer();
    const obj = await new Promise<THREE.Object3D>((resolve, reject) => {
      gltfLoader.parse(buf, "", (g) => {
        g.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        resolve(g.scene);
      }, reject);
    });
    glbCache.set(rel, obj);
    return obj.clone(true);
  };

  const loadImg = (rel: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = `${baseUrl}/${rel}`;
    });

  const loadHdr = async (rel: string, keepBg = false) => {
    const tex = await hdrLoader.loadAsync(`${baseUrl}/${rel}`);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const rt = pmrem.fromEquirectangular(tex).texture;
    if (!keepBg) tex.dispose();
    return { env: rt, bg: tex };
  };

  const loadPbr = async (prefix: string, rx: number, ry: number) => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_diff.jpg`),
      texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_nor.png`),
      texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_rough.jpg`),
    ]);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const tx of [map, normalMap, roughnessMap]) {
      tx.wrapS = THREE.RepeatWrapping;
      tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(rx, ry);
      tx.anisotropy = 8;
    }
    return { map, normalMap, roughnessMap };
  };

  const faceKeys: HDFaceMood[] = [
    "friendly", "smile", "glee", "laugh", "love", "wink", "huh",
    "nervous", "angry", "sad", "crying", "shocked", "disbelief", "surprise",
  ];

  const [castMeta, sunsetPair, sunsetCloudPair, dayCloudPair, snowPair, ...faceImgs] = await Promise.all([
    fetch(`${baseUrl}/v2/chars/cast_meta.json`).then((r) => r.json()) as Promise<Record<string, string>>,
    loadHdr("v2/hdr/sunset.hdr"),
    loadHdr("v2/hdr/sunset_clouds.hdr", true),
    loadHdr("v2/hdr/day_clouds.hdr", true),
    loadHdr("v2/hdr/snow.hdr"),
    ...faceKeys.map((k) => loadImg(`v2/faces/${k}.png`)),
  ]);
  pmrem.dispose();

  const faces = {} as Record<HDFaceMood, HTMLImageElement>;
  faceKeys.forEach((k, idx) => { faces[k] = faceImgs[idx]; });

  return {
    loadGlb,
    faces,
    castMeta,
    hdrSunset: sunsetPair.env,
    hdrSunsetBg: sunsetCloudPair.bg,
    hdrDayBg: dayCloudPair.bg,
    hdrSnow: snowPair.env,
    loadPbr,
  };
}

export async function spawnV2Actor(
  scene: THREE.Scene,
  vault: AssetVaultV2,
  slug: string,
  key: string,
  seed: number,
  attachFace = true,
): Promise<V2ActorInst> {
  const obj = await vault.loadGlb(`v2/chars/${slug}_blender.glb`);
  obj.name = key;
  enhanceBlenderCastTextures(obj);
  enhanceCharacterHarmony(obj);
  scene.add(obj);
  const rig = bindR15Rig(obj);
  const skinHex = vault.castMeta[slug] ?? "#efbe9f";
  const face = attachFace ? attachBlenderHDFaceRig(obj, vault.faces, skinHex) : null;
  return { slug, rig, face, seed };
}

/** Recolors our normalized neutral Sketchfab umbrella cleanly (`#c63434`, `#265ea8`, `#e4b432`, `#2e7a48`). */
export function makeColoredUmbrella(baseUmb: THREE.Object3D, hexCol: string): THREE.Object3D {
  const u = baseUmb.clone(true);
  u.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.color.set(hexCol);
      mat.roughness = 0.45;
      m.material = mat;
    }
  });
  return u;
}

/** Enhances `hero_apartment_v2.glb` with Poly Haven brick & wood PBR normals + interactive curtain handles! */
export async function setupHeroApartmentV2(scene: THREE.Scene, vault: AssetVaultV2) {
  const apt = await vault.loadGlb("v2/town/hero_apartment_v2.glb");
  const [brickPbr, woodPbr] = await Promise.all([
    vault.loadPbr("brick", 4, 4),
    vault.loadPbr("wood", 3, 2),
  ]);

  let curtainL: THREE.Object3D | undefined;
  let curtainR: THREE.Object3D | undefined;
  let emptyProps: THREE.Object3D | undefined;

  apt.traverse((o) => {
    if (o.name === "Curtain_L") curtainL = o;
    if (o.name === "Curtain_R") curtainR = o;
    if (o.name === "EmptyChairClimaxProps") {
      emptyProps = o;
      o.visible = false;
    }
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.name === "AptBrick") {
        const cloned = mat.clone();
        cloned.normalMap = brickPbr.normalMap;
        cloned.roughnessMap = brickPbr.roughnessMap;
        cloned.roughness = 0.85;
        m.material = cloned;
      } else if (/BedroomWood|BedroomFloor|ChairWood/.test(mat.name)) {
        const cloned = mat.clone();
        cloned.normalMap = woodPbr.normalMap;
        cloned.roughnessMap = woodPbr.roughnessMap;
        m.material = cloned;
      } else if (mat.name === "AptGlass") {
        const gMat = new THREE.MeshPhysicalMaterial({
          color: "#dff2ff",
          transparent: true,
          opacity: 0.16,
          roughness: 0.05,
          metalness: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        m.material = gMat;
        m.castShadow = false;
      }
    }
  });

  apt.position.set(0, 0, 10.6);
  apt.rotation.y = Math.PI;
  scene.add(apt);

  // Warm fairy-light point light inside 3rd-floor bedroom (`window at Z=8.4, chair at Z=9.75`)
  const bedLight = new THREE.PointLight("#ffd698", 11.5, 11);
  bedLight.position.set(0, 8.75, 10.2);
  scene.add(bedLight);

  // Cozy warm light inside candy storefront
  const shopLight = new THREE.PointLight("#ffe4b8", 8.5, 9);
  shopLight.position.set(0, 2.4, 9.6);
  scene.add(shopLight);

  const setCurtainOpen = (openAmount: number, breezePhase = 0) => {
    // openAmount = 1.0 -> fully pulled wide (`scale.x = 0.24`), 0.0 -> pulled shut (`scale.x = 1.05`)
    const sX = THREE.MathUtils.lerp(1.04, 0.24, THREE.MathUtils.clamp(openAmount, 0, 1));
    if (curtainL) {
      curtainL.scale.x = sX;
      curtainL.rotation.z = Math.sin(breezePhase) * 0.03 * openAmount;
    }
    if (curtainR) {
      curtainR.scale.x = sX;
      curtainR.rotation.z = -Math.cos(breezePhase * 0.9) * 0.03 * openAmount;
    }
  };

  const setEmptyChairMode = (show: boolean) => {
    if (emptyProps) emptyProps.visible = show;
  };

  return { apt, setCurtainOpen, setEmptyChairMode };
}

/** Builds V2 Ocean Beach & Snowy Winter Lake Stage (`sunset.hdr` / `snow.hdr`, PBR sand, cliffs, sailboats, bench). */
export async function buildBeachStageV2(vault: AssetVaultV2) {
  const scene = new THREE.Scene();
  scene.background = vault.hdrSunset;
  scene.environment = vault.hdrSunset;
  scene.environmentIntensity = 0.88;
  scene.fog = new THREE.FogExp2("#ebaa7c", 0.0045);

  const hemi = new THREE.HemisphereLight("#ffe4c8", "#506478", 0.65);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffbd78", 2.35);
  sun.position.set(-18, 16, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
  sun.shadow.bias = -0.0001; sun.shadow.normalBias = 0.036;
  scene.add(sun);

  const [sandPbr, cliffs, rocks, grass, bench, sailboat, umbrella, redScarf] = await Promise.all([
    vault.loadPbr("sand", 18, 18),
    vault.loadGlb("v2/props/prop_cliffs.glb"),
    vault.loadGlb("v2/props/prop_rocks.glb"),
    vault.loadGlb("v2/props/prop_grass.glb"),
    vault.loadGlb("v2/props/prop_bench.glb"),
    vault.loadGlb("v2/props/sailboat_v2.glb"),
    vault.loadGlb("v2/props/beach_umbrella_v2.glb"),
    vault.loadGlb("v2/props/grandma_scarf_v2.glb"),
  ]);

  // Sand Shore Ground (`Y = 0` at bench & foreground Z = -4 .. +14, sloping gently toward Ocean Z < -4.5)
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandPbr.map,
    normalMap: sandPbr.normalMap,
    roughnessMap: sandPbr.roughnessMap,
    roughness: 0.78,
  });
  const sandGround = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), sandMat);
  sandGround.rotation.x = -Math.PI / 2;
  sandGround.position.set(0, 0, 26);
  sandGround.receiveShadow = true;
  scene.add(sandGround);

  // Shimmering Ocean Water Plane (`Z = -95 .. -4.0`)
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: "#1b7da8",
    roughness: 0.10,
    metalness: 0.08,
    transmission: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.18, -62);
  water.receiveShadow = true;
  scene.add(water);

  // Framing Coastal Cliffs, Rocks & Grass Tufts along left & right horizon
  const addProp = (src: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => {
    const c = src.clone(true);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    if (s !== 1) c.scale.setScalar(s);
    scene.add(c);
    return c;
  };
  addProp(cliffs, -42, -0.8, -56, 0.35, 1.35);
  addProp(cliffs, 46, -0.8, -60, -0.45, 1.25);
  addProp(rocks, -9.5, -0.1, -6.2, 0.4, 1.2);
  addProp(rocks, 11.0, -0.1, -7.0, 2.1, 1.4);
  addProp(grass, -7.5, 0, 3.8, 0.5, 1.2);
  addProp(grass, 8.2, 0, 4.2, 1.4, 1.1);

  // Distant Sailboats bobbing on Ocean
  const boatA = addProp(sailboat, -8.5, -0.12, -26.0, 0.35, 1.15);
  const boatB = addProp(sailboat, 9.5, -0.12, -32.0, -0.25, 1.0);

  // Summer Beach Umbrella & Hero Wooden Bench (`1.48x scaled; rotated -Math.PI/2 so long 2.74m seat spans X=-1.37..+1.37 facing +Z camera!`)
  const beachUmb = addProp(umbrella, -4.6, 0, -0.8, 0.2, 1.35);
  const heroBench = addProp(bench, 0, 0, 0, -Math.PI * 0.5, 1.48);
  const benchScarf = addProp(redScarf, 0.0, 0.14, 0.04, 0, 1.25);
  benchScarf.visible = false;

  const setSeason = (winter: boolean) => {
    if (winter) {
      scene.background = vault.hdrSnow;
      scene.environment = vault.hdrSnow;
      scene.environmentIntensity = 0.85;
      scene.fog = new THREE.FogExp2("#bed0e4", 0.0095);
      hemi.color.set("#dde9f8"); hemi.groundColor.set("#6b7988"); hemi.intensity = 0.85;
      sun.color.set("#eef4ff"); sun.intensity = 1.45;
      sandMat.color.set("#d8e4f0"); // Frosted snow-dusted shoreline!
      waterMat.color.set("#365d78");
      beachUmb.visible = false;
      boatA.visible = false;
      boatB.visible = false;
    } else {
      scene.background = vault.hdrSunset;
      scene.environment = vault.hdrSunset;
      scene.environmentIntensity = 0.98;
      scene.fog = new THREE.FogExp2("#f4a468", 0.0048);
      hemi.color.set("#ffd4a8"); hemi.groundColor.set("#6e5c54"); hemi.intensity = 0.72;
      sun.color.set("#ff9a40"); sun.intensity = 3.05;
      sandMat.color.set("#ffffff");
      waterMat.color.set("#1b7da8");
      beachUmb.visible = true;
      boatA.visible = true;
      boatB.visible = true;
    }
  };

  return { scene, boatA, boatB, heroBench, beachUmb, benchScarf, setSeason };
}

/** Builds V2 Sketchfab Classroom (`classroom_real.glb`) + Math Chalkboard Overlay & Red Apple! */
export async function buildClassroomStageV2(vault: AssetVaultV2) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#ece2d4");
  scene.environment = vault.hdrSunset;
  scene.environmentIntensity = 0.52;

  const hemi = new THREE.HemisphereLight("#fff4e4", "#665848", 0.95);
  scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffd9a8", 1.85);
  key.position.set(-6, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0001; key.shadow.normalBias = 0.036;
  scene.add(key);

  const cls = await vault.loadGlb("v2/town/classroom_real.glb");
  const S = 1.42;
  cls.scale.setScalar(S);
  scene.add(cls);

  // Crisp Math Chalkboard Canvas placed flush in front of Sketchfab blackboard (`Z = -7.76 * S = -11.02`)!
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1b402a";
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 988, 476);
  ctx.fillStyle = "#f2f5f2";
  ctx.font = "bold 76px 'Chalkboard SE', 'Comic Sans MS', sans-serif";
  ctx.fillText("7 x 8 = 56", 90, 155);
  ctx.fillText("7 x 9 = ???", 90, 275);
  ctx.fillStyle = "#ffd66b";
  ctx.font = "bold 62px 'Arial Black', sans-serif";
  ctx.fillText("BE QUIET!", 575, 225);
  const boardTex = new THREE.CanvasTexture(c);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.75),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.88 }),
  );
  boardMesh.position.set(0.54 * S, 2.46 * S, -7.73 * S);
  scene.add(boardMesh);

  // Glossy Red Apple on Teacher's Front Podium (`Z = -4.85 * S`)
  const apple = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    new THREE.MeshStandardMaterial({ color: "#d82828", roughness: 0.25 }),
  );
  apple.position.set(0.25 * S, 1.24 * S, -4.8 * S);
  scene.add(apple);

  return { scene, S };
}
