import * as THREE from "three";
import type { AssetVaultV2 } from "./reel001Envs";
import {
  applyFlowerSSS,
  createDisplacedMountainRidge,
  createHorizonCloudLayer,
  createInstancedNatureScatter,
  createPlanarReflectiveWater,
  createVolumetricGoldenHourRig,
  enableBuildingWindowGlow,
  loadPbrPackV3,
  makePhysicalSurfaceMat,
  upgradeAlphaCutFoliage,
  type InstancedScatterItem,
} from "./realismEngine";

export interface Reel004GlassShard {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
}

export interface Reel004SetsBundle {
  cityGroup: THREE.Group;
  parkGroup: THREE.Group;
  schoolStairGroup: THREE.Group;
  schoolYardGroup: THREE.Group;
  houseGroup: THREE.Group;
  quietAlleyGroup: THREE.Group;

  cityLiftCar: THREE.Object3D;
  trainingDummyRoot: THREE.Object3D;
  dummySwingPivot: THREE.Object3D | null;
  windowGlassIntact: THREE.Object3D | null;
  glassShards: Reel004GlassShard[];
  outsideWindTrees: THREE.Object3D[];

  waterHandles: Array<{ group: THREE.Group }>;
  volRigs: Array<{ group: THREE.Group; update: (t: number) => void }>;
  cloudsSunset: THREE.Group;
  cloudsMorning: THREE.Group;
  cloudsNight: THREE.Group;
}

function makeSuburbanFacade(
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  winMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.42, 4), roofMat);
  roof.position.y = h + h * 0.21;
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  g.add(roof);

  for (const wx of [-w * 0.26, w * 0.26]) {
    for (const wy of [h * 0.35, h * 0.72]) {
      const wn = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, d + 0.14), winMat);
      wn.position.set(wx, wy, 0);
      g.add(wn);
    }
  }
  return g;
}

export async function buildAllReel004Sets(
  baseUrl: string,
  vault: AssetVaultV2,
): Promise<Reel004SetsBundle> {
  const [
    asphaltPbr,
    cobblePbr,
    cobbleFloorPbr,
    brickPbr,
    plasterPbr,
    woodFloorPbr,
    woodPlankPbr,
    grassPbr,
    rockPbr,
    houseAutumn,
    houseLemans,
    shopDyas,
    schoolExt,
    lampObj,
    treeB,
    treeC,
    bushObj,
    foliageGlb,
    grassTufts,
    sedanProp,
    dummyGlb,
    stairGlb,
    houseGlb,
  ] = await Promise.all([
    loadPbrPackV3(baseUrl, "asphalt", 18, 4),
    loadPbrPackV3(baseUrl, "cobblestone", 14, 3),
    loadPbrPackV3(baseUrl, "cobble_floor", 10, 10),
    loadPbrPackV3(baseUrl, "brick", 5, 4),
    loadPbrPackV3(baseUrl, "plaster", 4, 4),
    loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
    loadPbrPackV3(baseUrl, "wood_planks", 5, 3),
    loadPbrPackV3(baseUrl, "grass", 20, 16),
    loadPbrPackV3(baseUrl, "rock", 3, 3),
    vault.loadGlb("v2/town/house_autumn.glb"),
    vault.loadGlb("v2/town/house_lemans.glb"),
    vault.loadGlb("v2/town/shop_dyas.glb"),
    vault.loadGlb("v2/town/school_exterior_v2.glb"),
    vault.loadGlb("v2/props/prop_streetlamp.glb"),
    vault.loadGlb("v2/props/prop_tree_b.glb"),
    vault.loadGlb("v2/props/prop_tree_c.glb"),
    vault.loadGlb("v2/props/bush_alpha.glb"),
    vault.loadGlb("v2/props/foliage_pack_v2.glb"),
    vault.loadGlb("v2/props/grass_tufts.glb"),
    vault.loadGlb("v2/props/prop_sedan.glb"),
    vault.loadGlb("v2/props/training_dummy_v4.glb"),
    vault.loadGlb("v2/town/school_staircase_v4.glb"),
    vault.loadGlb("v2/town/max_house_v4.glb"),
  ]);

  for (const t of [treeB, treeC, bushObj]) upgradeAlphaCutFoliage(t);
  const flowerA = foliageGlb.getObjectByName("Flowers_01") ?? foliageGlb;
  const flowerB = foliageGlb.getObjectByName("Flowers_02") ?? foliageGlb;
  applyFlowerSSS(flowerA);
  applyFlowerSSS(flowerB);
  const grassTpl = grassTufts.getObjectByName("GrassTuft_0") ?? grassTufts;

  const waterHandles: Array<{ group: THREE.Group }> = [];
  const volRigs: Array<{ group: THREE.Group; update: (t: number) => void }> = [];
  const cloudsSunset = createHorizonCloudLayer("#fff0d4", "#ff8d46");
  const cloudsMorning = createHorizonCloudLayer("#ffffff", "#ffd9a8");
  const cloudsNight = createHorizonCloudLayer("#263042", "#4e6282");

  // Shared surface PBR materials
  const dampAsphalt = makePhysicalSurfaceMat(asphaltPbr, "wet_puddle", "#42464f");
  const cobbleWalkMat = makePhysicalSurfaceMat(cobblePbr, "satin", "#948e86");
  const cobblePlazaMat = makePhysicalSurfaceMat(cobbleFloorPbr, "satin", "#8e887f");
  const brickWallMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#aa7c72");
  const plasterWallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#dcd4c4");
  const darkSlateWallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#434c5d");
  const woodFloorMat = makePhysicalSurfaceMat(woodFloorPbr, "satin", "#9e7350");
  const roofDarkMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#3a3c44");
  const glowWinMat = new THREE.MeshStandardMaterial({
    color: "#ffd99a",
    emissive: "#ffa848",
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  // =========================================================================
  // SET 1: MAIN CITY STREET (Aerial hook + ball block + morning cliffhanger)
  // =========================================================================
  const cityGroup = new THREE.Group();

  const cityRoad = new THREE.Mesh(new THREE.BoxGeometry(110, 0.18, 9.6), dampAsphalt);
  cityRoad.position.set(0, -0.05, 0);
  cityRoad.receiveShadow = true;
  cityGroup.add(cityRoad);

  const stripeMat = new THREE.MeshStandardMaterial({ color: "#eef2f8", roughness: 0.42 });
  for (let x = -48; x <= 48; x += 6) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.015, 0.24), stripeMat);
    s.position.set(x, 0.045, 0);
    cityGroup.add(s);
  }
  for (const sz of [-6.8, 6.8]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(110, 0.14, 4.4), cobbleWalkMat);
    walk.position.set(0, 0.07, sz);
    walk.receiveShadow = true;
    cityGroup.add(walk);
  }
  for (const gz of [-30, 30]) {
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(130, 42), makePhysicalSurfaceMat(grassPbr, "dull_matte", "#698558"));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.01, gz);
    grass.receiveShadow = true;
    cityGroup.add(grass);
  }

  // Row of textured residential houses + only 2 spaced standalone shops (`per Town Layout Rule!`)
  const townBuildings: Array<[THREE.Object3D, number, number, number]> = [
    [houseLemans, -26, -13.0, Math.PI],
    [shopDyas,    -13, -13.2, Math.PI],
    [houseAutumn,   2, -13.0, Math.PI],
    [houseLemans,  16, -13.2, Math.PI],
    [houseAutumn, -22,  13.2, 0],
    [houseLemans,  -6,  13.0, 0],
    [shopDyas,     10,  13.2, 0],
    [houseAutumn,  25,  13.0, 0],
  ];
  for (const [tpl, bx, bz, ry] of townBuildings) {
    const b = tpl.clone(true);
    b.traverse((o) => {
      if (/fence|railing|gate|post|tree|leaf|foliage|branch/i.test(o.name)) o.visible = false;
    });
    b.position.set(bx, 0.05, bz);
    b.rotation.y = ry;
    cityGroup.add(b);
    enableBuildingWindowGlow(b, cityGroup, [[bx, 2.4, bz > 0 ? bz - 2.6 : bz + 2.6]], {
      color: "#ffd088",
      emissiveI: 1.3,
      pointI: 3.2,
      dist: 12,
    });
  }

  // Midground suburban skyline blocks + displaced horizon ridge
  for (const [hx, hz, w, h, d] of [
    [-34, -22, 9, 10, 8], [-18, -24, 11, 13, 8], [10, -24, 10, 12, 8], [28, -22, 9, 11, 8],
    [-32, 22, 9, 11, 8], [-10, 24, 10, 12, 8], [14, 24, 10, 10, 8], [32, 22, 9, 12, 8],
  ] as Array<[number, number, number, number, number]>) {
    const f = makeSuburbanFacade(w, h, d, brickWallMat, roofDarkMat, glowWinMat);
    f.position.set(hx, 0, hz);
    cityGroup.add(f);
  }

  const cityHills = createDisplacedMountainRidge(rockPbr, {
    width: 150,
    depth: 36,
    maxHeight: 24,
    segsX: 72,
    segsZ: 28,
    seed: 5.7,
    tintHex: "#76695e",
  });
  cityHills.position.set(0, -0.4, -44);
  cityGroup.add(cityHills);

  // Clean curbside streetlamps + trees (`never on sidewalks/roads!`)
  for (const lx of [-24, -10, 4, 18]) {
    for (const [lz, ry] of [[-9.1, 0], [9.1, Math.PI]] as Array<[number, number]>) {
      const l = lampObj.clone(true);
      l.position.set(lx, 0.10, lz);
      l.rotation.y = ry;
      cityGroup.add(l);
      enableBuildingWindowGlow(l, cityGroup, [[lx, 4.1, lz]], {
        color: "#ffd694",
        emissiveI: 2.2,
        pointI: 3.5,
        dist: 12,
      });
    }
  }
  for (const [tx, tz, ry, sc] of [
    [-19, -9.6, 0.4, 0.98], [-3, -9.6, 1.5, 0.95], [12, -9.6, 2.2, 0.98], [26, -9.6, 0.9, 1.0],
    [-14, 9.6, 0.8, 0.96], [2, 9.6, 2.1, 0.98], [19, 9.6, 1.1, 0.95],
  ] as Array<[number, number, number, number]>) {
    const tr = (tx % 2 === 0 ? treeB : treeC).clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    tr.scale.setScalar(sc);
    cityGroup.add(tr);
  }

  // Glossy crimson liftable car prop (`Shot 1.1`)
  const cityLiftCar = sedanProp.clone(true);
  cityLiftCar.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const sm = m.material as THREE.MeshStandardMaterial;
      if (sm && !/wheel|tire|glass|win|light/i.test(m.name + sm.name)) {
        const cm = sm.clone() as THREE.MeshPhysicalMaterial;
        cm.color.set("#b61f2e");
        cm.roughness = 0.18;
        cm.metalness = 0.45;
        if ("clearcoat" in cm) (cm as THREE.MeshPhysicalMaterial).clearcoat = 0.92;
        m.material = cm;
      }
    }
  });
  cityLiftCar.position.set(4.5, 0.04, -1.6);
  cityGroup.add(cityLiftCar);

  const cityCanal = createPlanarReflectiveWater({
    width: 110,
    depth: 10,
    y: -0.02,
    x: 0,
    z: -28.0,
    waterTint: "#1a3c56",
    texWidth: 512,
    texHeight: 512,
  });
  cityGroup.add(cityCanal.group);
  waterHandles.push(cityCanal);

  const cityVol = createVolumetricGoldenHourRig([-32, 16, -24], [0, 1.5, 0], {
    color: "#ffd99a",
    opacity: 0.032,
    moteCount: 80,
  });
  cityGroup.add(cityVol.group);
  volRigs.push(cityVol);

  // =========================================================================
  // SET 2: QUIET SIDE STREET (Shot 1.4 Max standing alone w/ subtle shadow mismatch)
  // =========================================================================
  const quietAlleyGroup = new THREE.Group();
  const alleyGround = new THREE.Mesh(new THREE.BoxGeometry(36, 0.18, 12), makePhysicalSurfaceMat(cobblePbr, "wet_puddle", "#4e5159"));
  alleyGround.position.set(0, -0.09, 0);
  alleyGround.receiveShadow = true;
  quietAlleyGroup.add(alleyGround);

  for (const [tpl, ax, az, ry] of [
    [houseAutumn, -10.5, -13.5, Math.PI],
    [houseLemans, 7.5, -13.5, Math.PI],
  ] as Array<[THREE.Object3D, number, number, number]>) {
    const b = tpl.clone(true);
    b.traverse((o) => {
      if (/fence|railing|gate|post|tree|leaf|foliage|branch/i.test(o.name)) o.visible = false;
    });
    b.position.set(ax, 0, az);
    b.rotation.y = ry;
    quietAlleyGroup.add(b);
  }
  const alleyLamp = lampObj.clone(true);
  alleyLamp.position.set(-2.4, 0, -4.6);
  quietAlleyGroup.add(alleyLamp);
  enableBuildingWindowGlow(alleyLamp, quietAlleyGroup, [[-2.4, 4.1, -4.6]], {
    color: "#ffcf85",
    emissiveI: 2.2,
    pointI: 3.8,
    dist: 14,
  });
  const quietHills = createDisplacedMountainRidge(rockPbr, {
    width: 110,
    depth: 28,
    maxHeight: 18,
    segsX: 60,
    segsZ: 22,
    seed: 12.1,
    tintHex: "#6f645a",
  });
  quietHills.position.set(0, -0.4, -30);
  quietAlleyGroup.add(quietHills);

  // =========================================================================
  // SET 3: CITY PARK / TRAINING GROUND (Shot 1.3 Fight / Fly / Shield montage!)
  // =========================================================================
  const parkGroup = new THREE.Group();
  const parkLawn = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 80),
    makePhysicalSurfaceMat(grassPbr, "dull_matte", "#6a8a56"),
  );
  parkLawn.rotation.x = -Math.PI / 2;
  parkLawn.receiveShadow = true;
  parkGroup.add(parkLawn);

  const arenaPad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.10, 36), cobblePlazaMat);
  arenaPad.position.set(0, 0.05, 0);
  arenaPad.receiveShadow = true;
  parkGroup.add(arenaPad);

  const trainingDummyRoot = dummyGlb.clone(true);
  trainingDummyRoot.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  trainingDummyRoot.position.set(-3.2, 0.10, -0.8);
  parkGroup.add(trainingDummyRoot);
  const dummySwingPivot = trainingDummyRoot.getObjectByName("DummySwingPivot") ?? null;

  for (const [tx, tz, ry, sc] of [
    [-11, -9, 0.4, 1.05], [11, -9, 1.9, 1.02], [-9, -15, 2.3, 0.96], [8, -15, 0.6, 1.04],
    [-14, 2, 1.2, 0.98], [14, 2, 2.8, 0.98],
  ] as Array<[number, number, number, number]>) {
    const tr = (tx % 2 === 0 ? treeB : treeC).clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    tr.scale.setScalar(sc);
    parkGroup.add(tr);
  }
  const parkHills = createDisplacedMountainRidge(rockPbr, {
    width: 120,
    depth: 32,
    maxHeight: 20,
    segsX: 68,
    segsZ: 24,
    seed: 17.4,
    tintHex: "#6f675d",
  });
  parkHills.position.set(0, -0.4, -36);
  parkGroup.add(parkHills);

  const gItems: InstancedScatterItem[] = [];
  const fA: InstancedScatterItem[] = [];
  const fB: InstancedScatterItem[] = [];
  for (let i = 0; i < 180; i++) {
    const ang = (i * 2.3999) % (Math.PI * 2);
    const rad = 8.9 + (i % 15) * 0.95;
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad;
    gItems.push({ x: gx, y: 0, z: gz, ry: i * 0.7, scale: 0.95 + (i % 3) * 0.25 });
    if (i % 4 === 0) fA.push({ x: gx + 0.15, y: 0.02, z: gz, ry: i, scale: 1.4 });
    if (i % 5 === 1) fB.push({ x: gx - 0.15, y: 0.02, z: gz, ry: i * 1.3, scale: 1.4 });
  }
  parkGroup.add(
    createInstancedNatureScatter(grassTpl, gItems).group,
    createInstancedNatureScatter(flowerA, fA).group,
    createInstancedNatureScatter(flowerB, fB).group,
  );

  const parkVol = createVolumetricGoldenHourRig([-26, 14, -22], [0, 1.5, 0], {
    color: "#ffd99c",
    opacity: 0.030,
    moteCount: 70,
  });
  parkGroup.add(parkVol.group);
  volRigs.push(parkVol);

  // =========================================================================
  // SET 4: SCHOOL STAIRCASE & SCHOOL PLAYGROUND (Shots 2.2 & 2.4)
  // =========================================================================
  const schoolStairGroup = new THREE.Group();
  const stInst = stairGlb.clone(true);
  stInst.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const sm = m.material as THREE.MeshStandardMaterial;
      if (sm && /SchoolWallCream/i.test(sm.name)) {
        m.material = plasterWallMat;
      } else if (sm && /StairTerrazzo/i.test(sm.name)) {
        m.material = makePhysicalSurfaceMat(plasterPbr, "satin", "#bdb9af");
      }
    }
  });
  schoolStairGroup.add(stInst);
  const stairSunShaft = new THREE.PointLight("#ffe3b0", 18.0, 18.0, 1.5);
  stairSunShaft.position.set(-2.5, 4.5, -1.5);
  const stairCorridorLight = new THREE.PointLight("#fff0d4", 12.0, 16.0, 1.5);
  stairCorridorLight.position.set(3.2, 5.2, 0.5);
  schoolStairGroup.add(stairSunShaft, stairCorridorLight);

  const schoolYardGroup = new THREE.Group();
  const yardFloor = new THREE.Mesh(new THREE.BoxGeometry(70, 0.14, 55), cobblePlazaMat);
  yardFloor.position.set(0, -0.07, 0);
  yardFloor.receiveShadow = true;
  schoolYardGroup.add(yardFloor);

  const schExt = schoolExt.clone(true);
  schExt.position.set(0, 0, -21.0);
  schExt.scale.setScalar(1.0);
  schoolYardGroup.add(schExt);

  for (const [tx, tz, ry] of [[-9.5, -8.0, 0.3], [9.5, -8.0, 1.7], [-12.0, 2.0, 2.1], [12.0, 2.0, 0.8]] as Array<[number, number, number]>) {
    const tr = treeB.clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    schoolYardGroup.add(tr);
  }
  const yardHills = createDisplacedMountainRidge(rockPbr, {
    width: 120,
    depth: 28,
    maxHeight: 18,
    segsX: 60,
    segsZ: 22,
    seed: 22.8,
    tintHex: "#7b6f64",
  });
  yardHills.position.set(0, -0.4, -36);
  schoolYardGroup.add(yardHills);

  // =========================================================================
  // SET 5: MAX'S HOUSE (Bedroom + Outside Night Street + Hallway + Living Room)
  // =========================================================================
  const houseGroup = new THREE.Group();
  const hInst = houseGlb.clone(true);
  const glassShards: Reel004GlassShard[] = [];
  let windowGlassIntact: THREE.Object3D | null = null;

  const shardRng = (idx: number) => Math.sin(idx * 17.3 + 4.1);
  hInst.traverse((o) => {
    if (o.name === "WindowGlassIntact") windowGlassIntact = o;
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const sm = m.material as THREE.MeshStandardMaterial;
      if (sm && /HouseWoodFloor/i.test(sm.name)) {
        m.material = woodFloorMat;
      } else if (sm && /HouseWallSlate/i.test(sm.name)) {
        m.material = darkSlateWallMat;
      } else if (/GlassShard_/i.test(m.name)) {
        const idx = parseInt(m.name.replace("GlassShard_", ""), 10) || 0;
        m.castShadow = false;
        glassShards.push({
          mesh: m,
          basePos: m.position.clone(),
          baseRot: m.rotation.clone(),
          vel: new THREE.Vector3(shardRng(idx) * 2.2, 0.8 + Math.abs(shardRng(idx + 5)) * 1.6, 4.2 + Math.abs(shardRng(idx + 2)) * 2.8),
          angVel: new THREE.Vector3(shardRng(idx + 1) * 8, shardRng(idx + 3) * 9, shardRng(idx + 7) * 7),
        });
      }
    }
  });
  houseGroup.add(hInst);

  // Practical warm interior lighting (`Bedroom Lamps`, `Warm RGB LED Wall Strips`, `Hallway Sconces`, `Living Room Lamps`)
  const rgbStripMat = new THREE.MeshStandardMaterial({
    color: "#ff7e47",
    emissive: new THREE.Color("#ff6e38"),
    emissiveIntensity: 1.75,
    roughness: 0.35,
  });
  const warmShadeMat = new THREE.MeshStandardMaterial({
    color: "#ffd99c",
    emissive: new THREE.Color("#ffb057"),
    emissiveIntensity: 1.9,
    roughness: 0.45,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: "#2b303a", roughness: 0.5, metalness: 0.65 });

  // Bedroom practical right-side table lamp + subtle warm RGB LED headboard & upper-wall accent strips
  const bedSideShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 16), warmShadeMat);
  bedSideShade.position.set(4.15, 1.12, -2.55);
  const bedSideStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.34, 10), darkMetalMat);
  bedSideStem.position.set(4.15, 0.85, -2.55);
  const bedSideTable = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), darkSlateWallMat);
  bedSideTable.position.set(4.15, 0.34, -2.55);
  const bedRgbStripWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 4.6), rgbStripMat);
  bedRgbStripWall.position.set(-5.38, 2.55, -0.55);
  const bedRgbStripTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 0.05), rgbStripMat);
  bedRgbStripTop.position.set(0.0, 4.18, -3.45);
  houseGroup.add(bedSideShade, bedSideStem, bedSideTable, bedRgbStripWall, bedRgbStripTop);

  const bedLampLight = new THREE.PointLight("#ffb85c", 20.0, 15.0, 1.3);
  bedLampLight.position.set(-4.1, 1.95, -1.75);
  const bedLampLightR = new THREE.PointLight("#ffbe6b", 15.0, 15.0, 1.35);
  bedLampLightR.position.set(3.85, 1.65, -2.25);
  const bedRgbGlow = new THREE.PointLight("#ff7c48", 11.5, 14.0, 1.4);
  bedRgbGlow.position.set(-4.15, 2.55, -0.55);
  const bedSoftFill = new THREE.PointLight("#9eb8e8", 8.5, 18.0, 1.35);
  bedSoftFill.position.set(0.35, 3.65, 1.75);
  const bedMoonFill = new THREE.DirectionalLight("#789ad6", 2.25);
  bedMoonFill.position.set(1.0, 6.5, -12.0);

  // Hallway sconces + warm floor accent strip
  const hallRgbStrip = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.05, 0.05), rgbStripMat);
  hallRgbStrip.position.set(22.0, 3.65, -2.35);
  houseGroup.add(hallRgbStrip);
  const hallLightA = new THREE.PointLight("#ffc778", 14.0, 16.0, 1.4);
  hallLightA.position.set(17.5, 3.0, 0.0);
  const hallLightB = new THREE.PointLight("#ffc778", 14.0, 16.0, 1.4);
  hallLightB.position.set(25.5, 3.0, 0.0);

  // Living Room second practical floor lamp + warm RGB wall cove strip + soft night ambient fill
  const livFloorLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 14), darkMetalMat);
  livFloorLampBase.position.set(53.9, 0.03, -4.5);
  const livFloorLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.85, 10), darkMetalMat);
  livFloorLampPole.position.set(53.9, 0.95, -4.5);
  const livFloorLampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.36, 16), warmShadeMat);
  livFloorLampShade.position.set(53.9, 1.98, -4.5);
  const livRgbWallStrip = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.07, 0.06), rgbStripMat);
  livRgbWallStrip.position.set(48.0, 4.55, -5.95);
  houseGroup.add(livFloorLampBase, livFloorLampPole, livFloorLampShade, livRgbWallStrip);

  const livLampLight = new THREE.PointLight("#ffc57a", 24.0, 20.0, 1.25);
  livLampLight.position.set(42.5, 2.8, -3.5);
  const livLampLightR = new THREE.PointLight("#ffbd6b", 21.0, 20.0, 1.28);
  livLampLightR.position.set(53.4, 2.35, -3.9);
  const livRgbWallLight = new THREE.PointLight("#ff7c48", 14.5, 20.0, 1.35);
  livRgbWallLight.position.set(48.0, 3.85, -4.6);
  const livFillLight = new THREE.PointLight("#8ba4cc", 15.0, 22.0, 1.35);
  livFillLight.position.set(48.5, 4.6, 2.5);
  houseGroup.add(
    bedLampLight,
    bedLampLightR,
    bedRgbGlow,
    bedSoftFill,
    bedMoonFill,
    hallLightA,
    hallLightB,
    livLampLight,
    livLampLightR,
    livRgbWallLight,
    livFillLight,
  );

  // Outside Max's Bedroom Window (`z < -3.8`: empty night street + streetlight + swaying trees!)
  const outsideStreet = new THREE.Mesh(new THREE.BoxGeometry(28, 0.16, 12), dampAsphalt);
  outsideStreet.position.set(0, -0.08, -9.2);
  outsideStreet.receiveShadow = true;
  houseGroup.add(outsideStreet);

  const outLamp = lampObj.clone(true);
  outLamp.position.set(-1.1, 0, -7.8);
  houseGroup.add(outLamp);
  enableBuildingWindowGlow(outLamp, houseGroup, [[-1.1, 4.1, -7.8]], {
    color: "#ffd994",
    emissiveI: 2.5,
    pointI: 5.5,
    dist: 16,
  });

  const outsideWindTrees: THREE.Object3D[] = [];
  for (const [tx, tz, ry, sc] of [
    [-3.8, -11.0, 0.4, 1.05],
    [2.6, -11.5, 1.8, 1.08],
    [0.2, -13.2, 2.4, 0.95],
  ] as Array<[number, number, number, number]>) {
    const tr = (tx < 0 ? treeB : treeC).clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    tr.scale.setScalar(sc);
    houseGroup.add(tr);
    outsideWindTrees.push(tr);
  }

  return {
    cityGroup,
    parkGroup,
    schoolStairGroup,
    schoolYardGroup,
    houseGroup,
    quietAlleyGroup,
    cityLiftCar,
    trainingDummyRoot,
    dummySwingPivot,
    windowGlassIntact,
    glassShards,
    outsideWindTrees,
    waterHandles,
    volRigs,
    cloudsSunset,
    cloudsMorning,
    cloudsNight,
  };
}
