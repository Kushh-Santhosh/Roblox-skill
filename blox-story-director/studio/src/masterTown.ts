import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  applyCloudSkyToScene,
  applyFlowerSSS,
  createDisplacedMountainRidge,
  createHorizonCloudLayer,
  createInstancedNatureScatter,
  enableBuildingWindowGlow,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  upgradeAlphaCutFoliage,
  type InstancedScatterItem,
} from "./realismEngine";

export type TownWeatherMood = "day" | "sunset" | "rain" | "snow" | "night";

type PBRSet = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };

export type MasterTownHandle = {
  group: THREE.Group;
  setMood: (scene: THREE.Scene, renderer: THREE.WebGLRenderer, mood: TownWeatherMood, flashBoost?: number) => void;
};

export type MasterTownOptions = {
  reserveHeroLot?: boolean;
};

/**
 * Reusable Master Neighborhood Town (`02_ENVIRONMENTS/City/`):
 * - 84-meter two-lane asphalt road + crosswalks + cobblestone sidewalks on both sides
 * - Evenly spaced streetlamps (`both curbs`), benches, bushes, parked cars & school bus
 * - Varied residential rowhouses (`house_autumn`, `house_lemans`) lining both sides
 * - ONLY 2 standalone realistic neighborhood shops (`shop_opt` at west end, `shop_dyas` at east corner) spaced far apart!
 */
export async function buildMasterTown(
  scene: THREE.Scene,
  baseUrl: string,
  renderer: THREE.WebGLRenderer,
  initialMood: TownWeatherMood = "day",
  options: MasterTownOptions = {},
): Promise<MasterTownHandle> {
  const group = new THREE.Group();
  group.name = "MASTER_TOWN";
  scene.add(group);

  const gltfLoader = new GLTFLoader();

  const loadGlb = async (rel: string) => {
    const res = await fetch(`${baseUrl}/${rel}`);
    const buf = await res.arrayBuffer();
    return await new Promise<THREE.Object3D>((resolve, reject) => {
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
  };

  const [
    hdrDay,
    hdrSunset,
    hdrRain,
    hdrSnow,
    hdrNight,
    asphaltPbr,
    cobblePbr,
    grassPbr,
    rockPbr,
    houseAutumn,
    houseLemans,
    shopDyas,
    shopOpt,
    lampObj,
    bushObj,
    busObj,
    sedanClassic,
    sedanModern,
    foliagePack,
    grassTufts,
  ] = await Promise.all([
    loadSkyPresetHDR(baseUrl, renderer, "day_quarry"),
    loadSkyPresetHDR(baseUrl, renderer, "sunset_fire"),
    loadSkyPresetHDR(baseUrl, renderer, "rain_seal"),
    loadSkyPresetHDR(baseUrl, renderer, "snow_horn"),
    loadSkyPresetHDR(baseUrl, renderer, "night_stars"),
    loadPbrPackV3(baseUrl, "asphalt", 24, 3),
    loadPbrPackV3(baseUrl, "cobblestone", 28, 2),
    loadPbrPackV3(baseUrl, "grass", 24, 24),
    loadPbrPackV3(baseUrl, "rock", 6, 3),
    loadGlb("v2/town/house_autumn.glb"),
    loadGlb("v2/town/house_lemans.glb"),
    loadGlb("v2/town/shop_dyas.glb"),
    loadGlb("v2/town/shop_opt.glb"),
    loadGlb("v2/props/prop_streetlamp.glb"),
    loadGlb("v2/props/bush_alpha.glb"),
    loadGlb("v2/props/prop_school_bus.glb"),
    loadGlb("v2/town/sedan_classic.glb"),
    loadGlb("v2/props/prop_sedan.glb"),
    loadGlb("v2/props/foliage_pack_v2.glb"),
    loadGlb("v2/props/grass_tufts.glb"),
  ]);

  const hdrMap: Record<TownWeatherMood, { bg: THREE.Texture; env: THREE.Texture }> = {
    day: hdrDay,
    sunset: hdrSunset,
    rain: hdrRain,
    snow: hdrSnow,
    night: hdrNight,
  };

  // Lights
  const hemi = new THREE.HemisphereLight("#ffe8ce", "#3b455a", 0.62);
  group.add(hemi);

  const dir = new THREE.DirectionalLight("#ffd9a8", 2.85);
  dir.position.set(-24, 22, 20);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 1;
  dir.shadow.camera.far = 110;
  dir.shadow.camera.left = -36;
  dir.shadow.camera.right = 36;
  dir.shadow.camera.top = 36;
  dir.shadow.camera.bottom = -36;
  dir.shadow.bias = -0.0001;
  dir.shadow.normalBias = 0.036;
  group.add(dir);

  // 1. Continuous Ground: Full Green Grass + Physical Wet/Shiny/Satin Asphalt + Dull Matte Cobblestone Curbs
  const roadMat = makePhysicalSurfaceMat(asphaltPbr, "satin", "#424852");
  const walkMat = makePhysicalSurfaceMat(cobblePbr, "dull_matte", "#b2b6bd");
  const lawnMat = makePhysicalSurfaceMat(grassPbr, "dull_matte", "#8ea87c");

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, 0);
  lawn.receiveShadow = true;
  group.add(lawn);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 8.2), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.0, 0);
  road.receiveShadow = true;
  group.add(road);

  // White dashed lane divider + two pedestrian crosswalks (`X = -13` & `X = +15`)
  const lineMat = new THREE.MeshStandardMaterial({ color: "#ebece8", roughness: 0.65 });
  for (let x = -110; x <= 110; x += 4.5) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.16), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.006, 0);
    dash.receiveShadow = true;
    group.add(dash);
  }
  for (const cx of [-13.0, 15.0]) {
    for (let z = -3.4; z <= 3.4; z += 0.85) {
      const cw = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), lineMat);
      cw.rotation.x = -Math.PI / 2;
      cw.position.set(cx, 0.007, z);
      cw.receiveShadow = true;
      group.add(cw);
    }
  }

  // Raised Sidewalks (`Z = -5.6` South Side, `Z = +5.6` North Side)
  const curbMat = new THREE.MeshStandardMaterial({ color: "#9da2a8", roughness: 0.72 });
  for (const sz of [-5.6, 5.6]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(260, 0.12, 3.0), walkMat);
    sw.position.set(0, 0.04, sz);
    sw.receiveShadow = true;
    group.add(sw);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(260, 0.13, 0.22), curbMat);
    curb.position.set(0, 0.045, sz > 0 ? 4.1 : -4.1);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // 2. Clean Modular Residential Neighborhood Along Both Sides + ONLY 2 Spaced-Apart Shops!
  const addClone = (src: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => {
    const c = src.clone(true);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    if (s !== 1) c.scale.setScalar(s);
    group.add(c);
    return c;
  };

  // North side residential row (`X = -52 .. +76`, facing road `-Z`): houses + ONLY 1 shop (`shop_dyas` at X = +31)
  addClone(houseLemans, -52.0, 0, 11.4, 0);
  addClone(houseAutumn, -32.0, 0, 18.8, Math.PI);
  addClone(houseLemans, -19.5, 0, 11.4, 0);
  if (!options.reserveHeroLot) {
    addClone(houseAutumn, -4.5, 0, 18.8, Math.PI);  // Hero cozy suburban house w/ porch + autumn yard trees!
  }
  addClone(houseLemans, +12.5, 0, 11.4, 0);
  addClone(shopDyas,    +31.0, 0, 11.2, 0);          // Shop #1 (`brick highstreet corner store cleanly facing road!`)
  addClone(houseLemans, +47.0, 0, 11.4, 0);
  addClone(houseAutumn, +64.0, 0, 18.8, Math.PI);

  // South side residential row (`Z < -7`, facing road `+Z`): Shop #2 at West end (`X = -32`), rest residential houses!
  addClone(houseLemans, -52.0, 0, -11.4, Math.PI);
  addClone(shopOpt,     -32.0, 0, -11.2, Math.PI);   // Shop #2 (`far west end opposite Dyas!`)
  addClone(houseAutumn, -15.5, 0, -18.8, 0);
  addClone(houseLemans, +2.5,  0, -11.4, Math.PI);
  addClone(houseAutumn, +20.0, 0, -18.8, 0);
  addClone(houseLemans, +38.0, 0, -11.4, Math.PI);
  addClone(houseAutumn, +58.0, 0, -18.8, 0);

  // Cross-streets at both avenue ends (`X = +78` & `X = -78`) so avenue leads seamlessly into cross-roads!
  for (const cx of [-78.0, 78.0]) {
    const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 160), roadMat);
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.position.set(cx, 0.002, 0);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);
    const crossWalk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 160), walkMat);
    crossWalk.position.set(cx + (cx > 0 ? 5.6 : -5.6), 0.04, 0);
    crossWalk.receiveShadow = true;
    group.add(crossWalk);
  }
  // Cross-road residential closure far down the avenue (`X = +88` & `X = -88`)
  addClone(houseLemans, +90.0, 0, -6.0, -Math.PI * 0.5);
  addClone(houseLemans, +90.0, 0, +10.0, -Math.PI * 0.5);
  addClone(houseLemans, -90.0, 0, -6.0, Math.PI * 0.5);
  addClone(houseLemans, -90.0, 0, +10.0, Math.PI * 0.5);

  // 3. Street Lamps along BOTH Curbs (`centered at ±5.5, ±16.5, ±27.5, ±38.5 -> keeps Hero Two-Shot X=[-2..+2] clear!`)
  const lampLights: THREE.PointLight[] = [];
  for (const lx of [-49.5, -38.5, -27.5, -16.5, -5.5, 5.5, 16.5, 27.5, 38.5, 49.5, 60.5]) {
    addClone(lampObj, lx, 0.08, 4.45, 0);
    addClone(lampObj, lx + 5.0, 0.08, -4.45, Math.PI);

    const p1 = new THREE.PointLight("#ffbe6e", 0, 14);
    p1.position.set(lx, 3.55, 4.2);
    group.add(p1);
    const p2 = new THREE.PointLight("#ffbe6e", 0, 14);
    p2.position.set(lx + 5.0, 3.55, -4.2);
    group.add(p2);
    lampLights.push(p1, p2);
  }

  // (Town road & sidewalks kept free of benches so NPC walking lanes & street views remain clean)

  // Keep vehicles glossy painted clearcoat & buses vivid!
  for (const veh of [busObj, sedanClassic, sedanModern]) {
    veh.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const m = o as THREE.Mesh;
      const src = m.material as THREE.MeshStandardMaterial;
      if (src && !/tire|wheel|rubber|window|glass/i.test(`${m.name}_${src.name}`)) {
        const gMat = new THREE.MeshPhysicalMaterial({
          color: src.color ? src.color.clone() : new THREE.Color("#ffffff"),
          map: src.map ?? null,
          roughness: 0.18,
          metalness: 0.12,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
        });
        m.material = gMat;
      }
    });
  }

  // Alpha-cut bush foliage + practical glowing house/shop/lamp lights!
  upgradeAlphaCutFoliage(bushObj);
  enableBuildingWindowGlow(shopDyas, group, [[31.0, 2.5, 7.6]], { color: "#ffbe6b", pointI: 14, dist: 16 });
  enableBuildingWindowGlow(shopOpt, group, [[-32.0, 2.5, -7.6]], { color: "#ffbe6b", pointI: 14, dist: 16 });
  enableBuildingWindowGlow(houseLemans, group, [], { color: "#ffd08a", emissiveI: 1.6, pointI: 0 });
  enableBuildingWindowGlow(houseAutumn, group, [], { color: "#ffd08a", emissiveI: 1.6, pointI: 0 });
  enableBuildingWindowGlow(lampObj, group, [], { color: "#ffd38c", emissiveI: 3.4, pointI: 0 });

  // Visible horizon cloud wisps + craggy displaced mountain backdrop (`never empty or smooth domes!`)
  const horizonClouds = createHorizonCloudLayer("#ffe0be", "#ff9b52");
  group.add(horizonClouds);

  for (const [rx, rz, ry, s] of [
    [-10, -88, 0.0, 1.3],
    [10, 88, Math.PI, 1.3],
    [118, 0, Math.PI * 0.5, 1.15],
    [-118, 0, -Math.PI * 0.5, 1.15],
  ] as const) {
    const ridge = createDisplacedMountainRidge(rockPbr, { width: 170, depth: 50, maxHeight: 16, seed: rx * 0.1 + rz * 0.07 });
    ridge.position.set(rx, -0.5, rz);
    ridge.rotation.y = ry;
    ridge.scale.setScalar(s);
    group.add(ridge);
  }

  // GPU-Instanced Roadside Grass Tufts & SSS Wildflowers along green verge!
  const grassTpl = grassTufts.getObjectByName("GrassTuft_0") ?? grassTufts;
  const flowerTpl = foliagePack.getObjectByName("Flowers_01") ?? foliagePack;
  applyFlowerSSS(flowerTpl);

  const grassItems: InstancedScatterItem[] = [];
  const flowerItems: InstancedScatterItem[] = [];
  for (let i = 0; i < 160; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const gx = -52 + (i * 0.72) + Math.sin(i * 3.1) * 0.4;
    const gz = side * (7.25 + (i % 5) * 0.45);
    grassItems.push({ x: gx, y: 0.0, z: gz, ry: i * 1.1, scale: 0.85 + (i % 4) * 0.22 });
    if (i % 4 === 0) {
      flowerItems.push({ x: gx + 0.35, y: 0.0, z: gz + side * 0.2, ry: i * 1.9, scale: 0.9 + (i % 3) * 0.18 });
    }
  }
  const instGrass = createInstancedNatureScatter(grassTpl, grassItems);
  const instFlowers = createInstancedNatureScatter(flowerTpl, flowerItems);
  group.add(instGrass.group, instFlowers.group);

  // Lush Bushes & Lawn Accents framing porches & gaps between houses
  const bushList: Array<[number, number, number]> = [
    [-22.0, 7.6, 1.1],
    [-19.5, 7.4, 0.9],
    [20.5, 7.6, 1.1],
    [-22.0, -7.6, 1.0],
    [6.5, -7.6, 1.15],
    [9.2, -7.4, 0.9],
  ];
  if (!options.reserveHeroLot) {
    bushList.push([3.5, 7.6, 1.2], [5.8, 7.5, 0.85]);
  }
  for (const [ux, uz, sc] of bushList) {
    addClone(bushObj, ux, 0, uz, ux * 0.7, sc);
  }

  // Parked Vehicles cleanly in street parking lanes (`facing traffic along +X/-X`)
  addClone(busObj, -17.5, 0, 2.25, Math.PI * 0.5);
  addClone(sedanClassic, 7.5, 0, -2.25, -Math.PI * 0.5);
  addClone(sedanModern, 20.0, 0, 2.25, Math.PI * 0.5);

  const setMood = (scn: THREE.Scene, rnd: THREE.WebGLRenderer, mood: TownWeatherMood, flashBoost = 0) => {
    const skyPair = hdrMap[mood];
    const cfg: Record<TownWeatherMood, {
      bgI: number; envI: number; skyYaw: number; hemiI: number; dirI: number; dirCol: string; fogCol: string; fogDens: number; roadR: number; roadCoat: number; lampI: number; exp: number; clouds: boolean;
    }> = {
      day:    { bgI: 0.90, envI: 0.72, skyYaw: 1.55, hemiI: 0.65, dirI: 2.75, dirCol: "#fff0d8", fogCol: "#c5dcf0", fogDens: 0.0024, roadR: 0.52, roadCoat: 0.15, lampI: 0,    exp: 1.04, clouds: true },
      sunset: { bgI: 0.94, envI: 0.78, skyYaw: 1.48, hemiI: 0.58, dirI: 3.35, dirCol: "#ffa654", fogCol: "#e8a878", fogDens: 0.0028, roadR: 0.24, roadCoat: 0.58, lampI: 13.5, exp: 1.06, clouds: true },
      rain:   { bgI: 0.78, envI: 0.65, skyYaw: 0.50, hemiI: 0.52, dirI: 1.45, dirCol: "#bfd2ee", fogCol: "#566678", fogDens: 0.0052, roadR: 0.08, roadCoat: 0.96, lampI: 12.0, exp: 0.92, clouds: true },
      snow:   { bgI: 0.85, envI: 0.74, skyYaw: 0.00, hemiI: 0.75, dirI: 1.75, dirCol: "#edf5ff", fogCol: "#bfd2e6", fogDens: 0.0054, roadR: 0.36, roadCoat: 0.35, lampI: 8.0,  exp: 1.00, clouds: false },
      night:  { bgI: 0.72, envI: 0.35, skyYaw: 0.80, hemiI: 0.28, dirI: 0.65, dirCol: "#7094cc", fogCol: "#101826", fogDens: 0.0072, roadR: 0.16, roadCoat: 0.75, lampI: 22.0, exp: 0.94, clouds: false },
    };
    const c = cfg[mood];
    applyCloudSkyToScene(scn, skyPair, { bgIntensity: c.bgI, envIntensity: c.envI, skyYawRad: c.skyYaw, skyPitchRad: -0.05 });
    horizonClouds.visible = c.clouds;
    hemi.intensity = c.hemiI;
    dir.intensity = c.dirI + flashBoost * 3.0;
    dir.color.set(c.dirCol);
    scn.fog = new THREE.FogExp2(c.fogCol, c.fogDens);
    roadMat.roughness = c.roadR;
    roadMat.clearcoat = c.roadCoat;
    walkMat.roughness = Math.max(0.28, c.roadR + 0.42);
    rnd.toneMappingExposure = c.exp + flashBoost * 0.45;
    for (const lp of lampLights) lp.intensity = c.lampI;
  };

  setMood(scene, renderer, initialMood, 0);
  return { group, setMood };
}
