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

export interface Reel003SetsBundle {
  cityGroup: THREE.Group;
  hallGroup: THREE.Group;
  bedroomGroup: THREE.Group;
  courtyardGroup: THREE.Group;
  cityLiftCar: THREE.Object3D;
  smashTowerTop: THREE.Group;
  smashTowerDebris: THREE.Group;
  trappedBench: THREE.Group;
  rubbleMainSlab: THREE.Object3D;
  courtyardCrackGroup: THREE.Group;
  groundFractureGroup: THREE.Group;
  angerBoulder: THREE.Object3D;
  waterHandles: Array<{ group: THREE.Group }>;
  volRigs: Array<{ group: THREE.Group; update: (t: number) => void }>;
  cloudsSunset: THREE.Group;
  cloudsStorm: THREE.Group;
}

function makeSciFiTower(
  width: number,
  height: number,
  depth: number,
  bodyMat: THREE.Material,
  glassMat: THREE.Material,
  neonMat: THREE.Material,
  floors: number,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  base.position.y = height * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const crownH = Math.min(3.5, height * 0.16);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, crownH, depth * 0.72), bodyMat);
  crown.position.y = height + crownH * 0.5;
  crown.castShadow = true;
  g.add(crown);

  const neonBand = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.22, depth * 0.76), neonMat);
  neonBand.position.y = height + 0.15;
  g.add(neonBand);

  for (let i = 1; i <= floors; i++) {
    const wy = (i / (floors + 1)) * height;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.36, depth + 0.08), glassMat);
    strip.position.y = wy;
    g.add(strip);
    const stripSide = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.36, depth * 0.84), glassMat);
    stripSide.position.y = wy;
    g.add(stripSide);
  }
  return g;
}

function createFabricWeaveTex(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? "#b8b8b8" : "#565656";
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = alt ? "#585858" : "#aaaaaa";
      ctx.fillRect(x + 1, y + 2, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function prepareRealisticCityCar(tpl: THREE.Object3D, bodyHex: string, scaleFactor = 1.48): THREE.Object3D {
  const car = tpl.clone(true);
  car.scale.setScalar(scaleFactor);
  car.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const nm = m.name.toLowerCase();
      if (/head|front_light|lamp_f/i.test(nm)) {
        m.material = new THREE.MeshStandardMaterial({
          color: "#fff8e8",
          emissive: "#ffe4a8",
          emissiveIntensity: 1.75,
        });
      } else if (/tail|rear_light|brake/i.test(nm)) {
        m.material = new THREE.MeshStandardMaterial({
          color: "#ff2a22",
          emissive: "#ff1612",
          emissiveIntensity: 1.65,
        });
      } else if (/glass|windshield|window/i.test(nm)) {
        m.material = new THREE.MeshPhysicalMaterial({
          color: "#182430",
          roughness: 0.08,
          metalness: 0.2,
          clearcoat: 1.0,
          opacity: 0.88,
          transparent: true,
        });
      } else if (!/tire|wheel|rubber|rim/i.test(nm)) {
        m.material = new THREE.MeshPhysicalMaterial({
          color: bodyHex,
          roughness: 0.14,
          metalness: 0.35,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        });
      }
    }
  });
  return car;
}

/** Builds a realistic 2K wood-plank + cast-iron park/courtyard bench (`matches 0:35 trapped-girl bench request!`). */
function buildTexturedWoodBench(woodMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Seat planks (3 horizontal grained wood planks)
  for (const pz of [-0.20, 0.0, 0.20]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.07, 0.17), woodMat);
    slat.position.set(0, 0.48, pz);
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }
  // Backrest planks (2 slanted wooden slats)
  for (const py of [0.76, 0.96]) {
    const bSlat = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.06), woodMat);
    bSlat.position.set(0, py, -0.32);
    bSlat.rotation.x = -0.14;
    bSlat.castShadow = true;
    g.add(bSlat);
  }
  // Cast-iron armrests & legs
  for (const lx of [-1.02, 1.02]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), ironMat);
    legF.position.set(lx, 0.24, 0.24);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.06, 0.08), ironMat);
    legB.position.set(lx, 0.53, -0.30);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.62), ironMat);
    arm.position.set(lx, 0.66, -0.04);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.60), ironMat);
    brace.position.set(lx, 0.42, -0.03);
    g.add(legF, legB, arm, brace);
  }
  return g;
}

export async function buildAllReel003Sets(
  baseUrl: string,
  vault: AssetVaultV2,
): Promise<Reel003SetsBundle> {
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
    oldStonePbr,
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
    groundFractureGlb,
  ] = await Promise.all([
    loadPbrPackV3(baseUrl, "asphalt", 16, 4),
    loadPbrPackV3(baseUrl, "cobblestone", 14, 3),
    loadPbrPackV3(baseUrl, "cobble_floor", 12, 12),
    loadPbrPackV3(baseUrl, "brick", 5, 4),
    loadPbrPackV3(baseUrl, "plaster", 4, 4),
    loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
    loadPbrPackV3(baseUrl, "wood_planks", 5, 3),
    loadPbrPackV3(baseUrl, "grass", 20, 16),
    loadPbrPackV3(baseUrl, "rock", 3, 3),
    loadPbrPackV3(baseUrl, "old_stone", 5, 4),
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
    vault.loadGlb("v2/town/ground_fracture_v3.glb"),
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
  const cloudsStorm = createHorizonCloudLayer("#4c566a", "#262c38");

  // =========================================================================
  // SET 1: FUTURISTIC CITY BOULEVARD + DESTRUCTIBLE SKYSCRAPER + LIFTABLE CAR
  // =========================================================================
  const cityGroup = new THREE.Group();
  cityGroup.name = "Set1_FuturisticCity";

  const cityRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 10.6),
    makePhysicalSurfaceMat(asphaltPbr, "satin", "#181c24"),
  );
  cityRoad.rotation.x = -Math.PI / 2;
  cityRoad.position.set(0, 0.01, 0);
  cityRoad.receiveShadow = true;
  cityGroup.add(cityRoad);

  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: "#66ebff",
    emissive: "#1cbfff",
    emissiveIntensity: 1.48,
    roughness: 0.22,
  });
  const warmNeonMat = new THREE.MeshStandardMaterial({
    color: "#ffd47e",
    emissive: "#ffa42e",
    emissiveIntensity: 1.52,
    roughness: 0.22,
  });
  for (const lz of [-5.1, 5.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(120, 0.06, 0.14), cyanNeonMat);
    rail.position.set(0, 0.03, lz);
    cityGroup.add(rail);
  }
  for (let x = -52; x <= 52; x += 5.0) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.16), cyanNeonMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.016, 0);
    cityGroup.add(dash);
  }

  for (const sz of [-7.8, 7.8]) {
    const walk = new THREE.Mesh(
      new THREE.BoxGeometry(140, 0.18, 5.2),
      makePhysicalSurfaceMat(cobblePbr, "dull_matte", "#a4a098"),
    );
    walk.position.set(0, 0.07, sz);
    walk.receiveShadow = true;
    cityGroup.add(walk);
  }

  const cityCanal = createPlanarReflectiveWater({
    width: 48,
    depth: 90,
    y: -0.04,
    x: 68,
    z: 0,
    waterTint: "#1a3c58",
    texWidth: 512,
    texHeight: 912,
  });
  cityGroup.add(cityCanal.group);
  waterHandles.push(cityCanal);

  for (const gz of [-34, 34]) {
    const groundSide = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 50),
      makePhysicalSurfaceMat(grassPbr, "dull_matte", "#728a62"),
    );
    groundSide.rotation.x = -Math.PI / 2;
    groundSide.position.set(0, -0.01, gz);
    groundSide.receiveShadow = true;
    cityGroup.add(groundSide);
  }

  const towerBodyMat = new THREE.MeshPhysicalMaterial({
    color: "#2b3545",
    roughness: 0.28,
    metalness: 0.62,
    clearcoat: 0.55,
  });
  const towerWindowMat = new THREE.MeshStandardMaterial({
    color: "#ffd99a",
    emissive: "#ffa444",
    emissiveIntensity: 1.48,
    roughness: 0.15,
  });
  const skyScraperLayout: Array<[number, number, number, number, number, boolean]> = [
    [-16, -18.5, 8.5, 25, 7.5, true],
    [0,   -19.5, 9.2, 32, 8.5, false],
    [26,  -19.0, 9.5, 24, 8.0, false],
    [-16,  18.5, 8.2, 23, 7.2, false],
    [1,    19.5, 8.8, 30, 8.2, true],
    [17,   18.5, 8.4, 26, 7.8, false],
    [33,   19.5, 9.0, 22, 7.5, true],
  ];
  for (const [tx, tz, tw, th, td, cyanAccent] of skyScraperLayout) {
    const t = makeSciFiTower(tw, th, td, towerBodyMat, towerWindowMat, cyanAccent ? cyanNeonMat : warmNeonMat, Math.round(th / 3.5));
    t.position.set(tx, 0, tz);
    cityGroup.add(t);
  }

  // Hero Destructible Skyscraper right beside Monster 1's rampage path (`x=8.5, z=-14.5`)!
  const smashBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 9.5, 7.0), towerBodyMat);
  smashBase.position.set(8.5, 4.75, -14.5);
  cityGroup.add(smashBase);
  const smashTowerTop = makeSciFiTower(7.2, 16.0, 7.0, towerBodyMat, towerWindowMat, cyanNeonMat, 5);
  smashTowerTop.position.set(8.5, 9.5, -14.5);
  cityGroup.add(smashTowerTop);

  const smashTowerDebris = new THREE.Group();
  const debrisStoneMat = makePhysicalSurfaceMat(oldStonePbr, "dull_matte", "#464c58");
  for (let i = 0; i < 12; i++) {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.1 + (i % 3) * 0.5, 0.55, 0.9 + (i % 2) * 0.4),
      i % 3 === 0 ? towerBodyMat : debrisStoneMat,
    );
    slab.position.set((i % 4 - 1.5) * 1.6, 0.3 + Math.floor(i / 4) * 1.1, ((i * 7) % 5 - 2) * 0.9);
    slab.rotation.set(i * 0.5, i * 0.9, i * 0.3);
    slab.castShadow = true;
    smashTowerDebris.add(slab);
  }
  smashTowerDebris.position.set(8.5, 0, -9.5);
  smashTowerDebris.visible = false;
  cityGroup.add(smashTowerDebris);

  for (const [tpl, bx, bz, ry] of [
    [shopDyas, -8.0, 13.0, 0],
    [shopDyas, -20.0, -13.0, Math.PI],
    [houseLemans, 24.5, 13.4, 0],
  ] as Array<[THREE.Object3D, number, number, number]>) {
    const b = tpl.clone(true);
    b.position.set(bx, 0.05, bz);
    b.rotation.y = ry;
    cityGroup.add(b);
    enableBuildingWindowGlow(b, cityGroup, [[bx, 2.4, bz > 0 ? bz - 2.6 : bz + 2.6]], {
      color: "#ffd088",
      emissiveI: 1.5,
      pointI: 4.0,
      dist: 13,
    });
  }

  for (const lx of [-18, -6, 6, 18, 30]) {
    for (const lz of [-5.8, 5.8]) {
      const lm = lampObj.clone(true);
      lm.position.set(lx, 0.14, lz);
      if (lz > 0) lm.rotation.y = Math.PI;
      cityGroup.add(lm);
      enableBuildingWindowGlow(lm, cityGroup, [[lx, 3.6, lz]], {
        color: "#ffd48c",
        emissiveI: 1.8,
        pointI: 2.5,
        dist: 11,
      });
    }
  }

  const cityCar1 = prepareRealisticCityCar(sedanProp, "#1c3858", 1.48);
  cityCar1.position.set(-4.5, 0.02, 2.45);
  cityCar1.rotation.y = Math.PI * 0.5;
  cityGroup.add(cityCar1);

  const cityCar2 = prepareRealisticCityCar(sedanProp, "#8c1e24", 1.48);
  cityCar2.position.set(6.5, 0.02, -2.45);
  cityCar2.rotation.y = -Math.PI * 0.5;
  cityGroup.add(cityCar2);

  // Separate Hero Car in street for Anger Boy Super Strength Lift (Shot 3)
  const cityLiftCar = prepareRealisticCityCar(sedanProp, "#b8242a", 1.48);
  cityLiftCar.visible = false;
  cityGroup.add(cityLiftCar);

  for (const [tm, tx, tz, sc] of [
    [treeB, -12, -9.2, 0.92],
    [treeC, 12, 9.2, 0.95],
    [treeB, 22, -9.2, 0.90],
  ] as Array<[THREE.Object3D, number, number, number]>) {
    const tr = tm.clone(true);
    tr.position.set(tx, 0.14, tz);
    tr.scale.setScalar(sc);
    cityGroup.add(tr);
  }

  const cityHills = createDisplacedMountainRidge(rockPbr, {
    width: 150,
    depth: 38,
    maxHeight: 24,
    segsX: 88,
    segsZ: 32,
    seed: 3.2,
    tintHex: "#6f625c",
  });
  cityHills.position.set(95, -0.4, 0);
  cityHills.rotation.y = Math.PI * 0.5;
  cityGroup.add(cityHills);

  // =========================================================================
  // SET 2: HEART AWAKENING CEREMONY HALL (`Wide colonnade + Ceremony Stage`)
  // =========================================================================
  const hallGroup = new THREE.Group();
  hallGroup.name = "Set2_HeartTestingHall";

  const hallFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    makePhysicalSurfaceMat(cobbleFloorPbr, "wet_puddle", "#cfd4de"),
  );
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.receiveShadow = true;
  hallGroup.add(hallFloor);

  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.45, 0.24, 48),
    makePhysicalSurfaceMat(oldStonePbr, "satin", "#d4d0c8"),
  );
  podium.position.set(0, 0.12, -1.2);
  podium.receiveShadow = true;
  hallGroup.add(podium);

  const podiumRing = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.055, 12, 64), warmNeonMat);
  podiumRing.rotation.x = Math.PI / 2;
  podiumRing.position.set(0, 0.248, -1.2);
  hallGroup.add(podiumRing);

  // Center Ceremony Heart Pedestal Altar (`kids step up facing altar to test chest glow!`)
  const altarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.58, 1.05, 16),
    makePhysicalSurfaceMat(oldStonePbr, "satin", "#ded8ce"),
  );
  altarBase.position.set(0, 0.72, -2.55);
  altarBase.castShadow = true;
  const altarCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({ color: "#ffe5a8", emissive: "#ffba42", emissiveIntensity: 1.55, roughness: 0.15 }),
  );
  altarCrystal.position.set(0, 1.48, -2.55);
  hallGroup.add(altarBase, altarCrystal);

  const hallWallMat = makePhysicalSurfaceMat(oldStonePbr, "dull_matte", "#cbc6bc");
  const pillarMat = makePhysicalSurfaceMat(plasterPbr, "satin", "#dfd9ce");
  for (const px of [-8.8, -4.6, 4.6, 8.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.92, 8.0, 0.92), pillarMat);
    col.position.set(px, 4.0, -6.5);
    col.castShadow = true;
    col.receiveShadow = true;
    hallGroup.add(col);
  }
  const backHeaderBeam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.35, 1.0), hallWallMat);
  backHeaderBeam.position.set(0, 7.35, -6.5);
  hallGroup.add(backHeaderBeam);
  for (const sx of [-9.4, 9.4]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 8.0, 24), hallWallMat);
    sideWall.position.set(sx, 4.0, 0);
    sideWall.receiveShadow = true;
    hallGroup.add(sideWall);
  }
  const balustrade = new THREE.Mesh(new THREE.BoxGeometry(19.0, 1.1, 0.55), hallWallMat);
  balustrade.position.set(0, 0.55, -6.5);
  hallGroup.add(balustrade);

  for (const [fpx, fpz] of [[-4.4, 1.6], [4.4, 1.6]]) {
    const fgCol = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.50, 5.8, 16), pillarMat);
    fgCol.position.set(fpx, 2.9, fpz);
    fgCol.castShadow = true;
    fgCol.receiveShadow = true;
    hallGroup.add(fgCol);
  }

  const hallTreeL = treeB.clone(true);
  hallTreeL.position.set(-5.2, 0, -11.5);
  const hallTreeR = treeC.clone(true);
  hallTreeR.position.set(5.2, 0, -11.5);
  hallGroup.add(hallTreeL, hallTreeR);

  const angerBoulder = createDisplacedMountainRidge(rockPbr, {
    width: 1.5,
    depth: 1.4,
    maxHeight: 1.18,
    segsX: 20,
    segsZ: 20,
    seed: 7.7,
    tintHex: "#6f6964",
  });
  angerBoulder.visible = false;
  hallGroup.add(angerBoulder);

  const hallVolRays = createVolumetricGoldenHourRig([-5, 10, -14], [0, 1.2, -1.0], {
    color: "#ffdca0",
    opacity: 0.08,
    moteCount: 60,
  });
  hallGroup.add(hallVolRays.group);
  volRigs.push(hallVolRays);

  // =========================================================================
  // SET 3: ROOMY ORPHANAGE BEDROOM (`Wider layout so Leo sits on Bed left & Kids use powers far right`)
  // =========================================================================
  const bedroomGroup = new THREE.Group();
  bedroomGroup.name = "Set3_OrphanageBedroom";

  const dormFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 14.0),
    makePhysicalSurfaceMat(woodFloorPbr, "satin", "#946b4c"),
  );
  dormFloor.rotation.x = -Math.PI / 2;
  dormFloor.receiveShadow = true;
  bedroomGroup.add(dormFloor);

  const dormWallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#c8b9a6");
  dormWallMat.normalScale.set(2.2, 2.2);
  const dormBrickMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#a86958");
  dormBrickMat.normalScale.set(1.8, 1.8);

  const backWLeft = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.8, 0.4), dormWallMat);
  backWLeft.position.set(-4.8, 2.4, -5.2);
  const backWRight = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.8, 0.4), dormWallMat);
  backWRight.position.set(4.8, 2.4, -5.2);
  const backWBot = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.25, 0.4), dormBrickMat);
  backWBot.position.set(0, 0.625, -5.2);
  const backWTop = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.0, 0.4), dormWallMat);
  backWTop.position.set(0, 4.3, -5.2);
  const sideWL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.8, 14.0), dormBrickMat);
  sideWL.position.set(-7.0, 2.4, 0);
  const sideWR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.8, 14.0), dormWallMat);
  sideWR.position.set(7.0, 2.4, 0);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.3, 14.0), dormWallMat);
  ceiling.position.set(0, 4.8, 0);
  for (const w of [backWLeft, backWRight, backWBot, backWTop, sideWL, sideWR]) w.receiveShadow = true;
  bedroomGroup.add(backWLeft, backWRight, backWBot, backWTop, sideWL, sideWR, ceiling);

  const rugWeave = createFabricWeaveTex(20, 16);
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.03, 3.6),
    new THREE.MeshStandardMaterial({ color: "#6d483a", roughness: 0.94, bumpMap: rugWeave, bumpScale: 0.035 }),
  );
  rug.position.set(1.2, 0.015, -1.2);
  rug.receiveShadow = true;
  bedroomGroup.add(rug);

  const woodFurnMat = makePhysicalSurfaceMat(woodPlankPbr, "satin", "#8a5c3c");
  woodFurnMat.normalScale.set(2.0, 2.0);
  const clothWeave = createFabricWeaveTex(10, 14);
  const blanketMat1 = new THREE.MeshStandardMaterial({ color: "#3f5f82", roughness: 0.90, bumpMap: clothWeave, bumpScale: 0.025 });
  const blanketMat2 = new THREE.MeshStandardMaterial({ color: "#7f4642", roughness: 0.90, bumpMap: clothWeave, bumpScale: 0.025 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: "#ebe3d5", roughness: 0.92, bumpMap: createFabricWeaveTex(8, 8), bumpScale: 0.018 });

  // Bed 1 Left (`(-3.8, -1.8)` — Leo sits sad ON THIS BED!) + Beds Right (`(4.6, -2.6)` & `(4.6, 0.6)`)
  for (const [bx, bz, bMat, rotY] of [
    [-3.95, -1.8, blanketMat1, Math.PI * 0.5],
    [4.6, -2.6, blanketMat2, -Math.PI * 0.5],
    [4.6, 0.6, blanketMat1, -Math.PI * 0.5],
  ] as Array<[number, number, THREE.Material, number]>) {
    const bedG = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 2.4), woodFurnMat);
    frame.position.set(0, 0.225, 0);
    frame.castShadow = true;
    frame.receiveShadow = true;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.95, 0.12), woodFurnMat);
    headboard.position.set(0, 0.475, -1.16);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 2.2), bMat);
    mattress.position.set(0, 0.56, 0);
    mattress.castShadow = true;
    mattress.receiveShadow = true;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.42), pillowMat);
    pillow.position.set(0, 0.72, -0.78);
    bedG.add(frame, headboard, mattress, pillow);
    bedG.position.set(bx, 0, bz);
    bedG.rotation.y = rotY;
    bedroomGroup.add(bedG);
  }

  // Nightstand Table beside window + Practical Lamp casting room shadows
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.78), woodFurnMat);
  deskTop.position.set(-2.35, 0.72, -4.15);
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.66, 0.68), woodFurnMat);
  deskBody.position.set(-2.35, 0.35, -4.15);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 12), woodFurnMat);
  lampBase.position.set(-2.35, 0.87, -4.15);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.26, 16), warmNeonMat);
  lampShade.position.set(-2.35, 1.08, -4.15);
  const lampGlow = new THREE.PointLight("#ffb85e", 17.5, 16.5, 1.35);
  lampGlow.position.set(-2.35, 1.25, -3.95);
  lampGlow.castShadow = true;
  lampGlow.shadow.mapSize.set(1024, 1024);
  const lampFill = new THREE.PointLight("#ffd6a2", 4.8, 15.0, 1.5);
  lampFill.position.set(0.5, 2.3, -1.2);
  bedroomGroup.add(deskTop, deskBody, lampBase, lampShade, lampGlow, lampFill);

  const outsideDormTree = treeB.clone(true);
  outsideDormTree.position.set(0.6, -0.4, -10.5);
  bedroomGroup.add(outsideDormTree);

  // =========================================================================
  // SET 4: ORPHANAGE COURTYARD + BENCH + TEXTURED ROCK + REALISTIC CRACKS
  // =========================================================================
  const courtyardGroup = new THREE.Group();
  courtyardGroup.name = "Set4_OrphanageCourtyard";

  const plazaFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 28),
    makePhysicalSurfaceMat(cobbleFloorPbr, "wet_puddle", "#bbb5ab"),
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(0, 0.01, -2.0);
  plazaFloor.receiveShadow = true;
  courtyardGroup.add(plazaFloor);

  const lawnCourt = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 60),
    makePhysicalSurfaceMat(grassPbr, "dull_matte", "#839e70"),
  );
  lawnCourt.rotation.x = -Math.PI / 2;
  lawnCourt.position.set(0, 0.0, 20.0);
  lawnCourt.receiveShadow = true;
  courtyardGroup.add(lawnCourt);

  const manorStoneTexMat = makePhysicalSurfaceMat(oldStonePbr, "dull_matte", "#ded9d0");
  manorStoneTexMat.normalScale.set(1.6, 1.6);
  const manorCenter = schoolExt.clone(true);
  manorCenter.traverse((o) => {
    if (/FacadeTitle|OffTitle|Title|Crest|Emblem|Sign|Board|Clock|Fence|Rail|Picket|Post|Leaf|Maple|Tree|Branch/i.test(o.name)) {
      o.visible = false;
    } else if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && !/glass|window|leaf|bush|green|brick|roof/i.test(mat.name + m.name) && mat.color) {
        const lum = mat.color.r * 0.3 + mat.color.g * 0.59 + mat.color.b * 0.11;
        if (lum > 0.55) {
          m.material = manorStoneTexMat;
        }
      }
    }
  });
  manorCenter.position.set(0, 0.0, -11.8);
  courtyardGroup.add(manorCenter);
  enableBuildingWindowGlow(manorCenter, courtyardGroup, [[0, 3.0, -8.5]], {
    color: "#ffbe68",
    emissiveI: 0.72,
    pointI: 3.5,
    dist: 14,
  });

  // Heavy Textured Brick Facade + Stone Trim + Glowing Orphanage Windows
  const orphanBrickMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#a45848");
  orphanBrickMat.normalScale.set(2.0, 2.0);
  const orphanTrimMat = makePhysicalSurfaceMat(woodPlankPbr, "satin", "#4e3322");
  const upperBand = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.2, 0.28), orphanBrickMat);
  upperBand.position.set(0, 5.75, -8.25);
  const crownParapet = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.1, 0.35), orphanBrickMat);
  crownParapet.position.set(0, 8.4, -8.28);
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.36, 0.55), orphanTrimMat);
  roofTrim.position.set(0, 7.42, -8.15);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.32, 0.6), orphanTrimMat);
  roofCap.position.set(0, 9.45, -8.15);
  courtyardGroup.add(upperBand, crownParapet, roofTrim, roofCap);

  const upperWinGlass = new THREE.MeshStandardMaterial({
    color: "#ffe4b5",
    emissive: "#ffb254",
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  for (const wx of [-3.4, 0.0, 3.4]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 0.22), orphanTrimMat);
    wf.position.set(wx, 5.75, -8.08);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.52, 0.26), upperWinGlass);
    wg.position.set(wx, 5.75, -8.06);
    courtyardGroup.add(wf, wg);
  }
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.62, 0.22), orphanTrimMat);
  plaque.position.set(0, 4.05, -7.85);
  const plaqueGold = new THREE.MeshStandardMaterial({ color: "#ffd98c", emissive: "#ffa838", emissiveIntensity: 0.85 });
  const plaqueRim = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.42, 0.25), plaqueGold);
  plaqueRim.position.set(0, 4.05, -7.84);
  courtyardGroup.add(plaque, plaqueRim);

  // Textured Flanking Cottages (both `houseLemans` & `houseAutumn` given strong 2K brick/stone wall relief!)
  for (const [tpl, bx, bz, ry] of [
    [houseLemans, -15.5, -12.0, 0],
    [houseAutumn, 17.5, -13.5, 0],
  ] as Array<[THREE.Object3D, number, number, number]>) {
    const h = tpl.clone(true);
    h.traverse((o) => {
      if (/fence|railing|gate|post|tree|leaf|foliage|branch/i.test(o.name)) {
        o.visible = false;
      } else if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        const sm = m.material as THREE.MeshStandardMaterial;
        if (sm && /wall|plaster|siding|wood/i.test(sm.name + m.name)) {
          m.material = manorStoneTexMat;
        }
      }
    });
    h.position.set(bx, 0, bz);
    h.rotation.y = ry;
    courtyardGroup.add(h);
    enableBuildingWindowGlow(h, courtyardGroup, [[bx, 2.5, bz + 2.5]], {
      color: "#ffbe68",
      emissiveI: 0.85,
      pointI: 2.8,
      dist: 12,
    });
  }

  const pond = createPlanarReflectiveWater({
    width: 28,
    depth: 14,
    y: -0.04,
    x: 15,
    z: 6.5,
    waterTint: "#1c4a66",
    texWidth: 512,
    texHeight: 512,
  });
  courtyardGroup.add(pond.group);
  waterHandles.push(pond);

  const courtHills = createDisplacedMountainRidge(rockPbr, {
    width: 120,
    depth: 32,
    maxHeight: 20,
    segsX: 72,
    segsZ: 28,
    seed: 9.1,
    tintHex: "#7c6e62",
  });
  courtHills.position.set(0, -0.4, -34);
  courtyardGroup.add(courtHills);

  for (const [tm, tx, tz, ry, sc] of [
    [treeB, -12.5, -7.0, 0.4, 0.96],
    [treeC, 12.8, -7.2, 1.8, 0.96],
    [bushObj, -8.5, -6.5, 0.2, 1.1],
    [bushObj, 8.5, -6.5, 2.1, 1.1],
  ] as Array<[THREE.Object3D, number, number, number, number]>) {
    const tr = tm.clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    tr.scale.setScalar(sc);
    courtyardGroup.add(tr);
  }

  const gSpots: InstancedScatterItem[] = [];
  const fSpotsA: InstancedScatterItem[] = [];
  const fSpotsB: InstancedScatterItem[] = [];
  for (let i = 0; i < 160; i++) {
    const gx = -18 + (i % 32) * 1.15 + Math.sin(i * 1.9) * 0.35;
    const gz = 11.2 + Math.floor(i / 32) * 1.2;
    gSpots.push({ x: gx, y: 0, z: gz, ry: i * 0.7, scale: 0.9 + (i % 3) * 0.2 });
    if (i % 4 === 0) fSpotsA.push({ x: gx + 0.15, y: 0.02, z: gz - 0.1, ry: i, scale: 1.35 });
    if (i % 5 === 1) fSpotsB.push({ x: gx - 0.15, y: 0.02, z: gz + 0.12, ry: i * 1.5, scale: 1.35 });
  }
  const instG = createInstancedNatureScatter(grassTpl, gSpots);
  const instFA = createInstancedNatureScatter(flowerA, fSpotsA);
  const instFB = createInstancedNatureScatter(flowerB, fSpotsB);
  courtyardGroup.add(instG.group, instFA.group, instFB.group);

  // Textured Brick Garden Low Wall + Wooden Courtyard Bench beside where Little Girl is Trapped (`0:35`)!
  const benchWoodMat = makePhysicalSurfaceMat(woodPlankPbr, "satin", "#8b5d3b");
  benchWoodMat.normalScale.set(1.8, 1.8);
  const ironMat = new THREE.MeshStandardMaterial({ color: "#252830", roughness: 0.45, metalness: 0.75 });
  const trappedBench = buildTexturedWoodBench(benchWoodMat, ironMat);
  trappedBench.position.set(2.55, 0.02, -3.55);
  trappedBench.rotation.y = -0.35;
  courtyardGroup.add(trappedBench);

  const gardenLowWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 0.48), orphanBrickMat);
  gardenLowWall.position.set(3.2, 0.675, -4.65);
  gardenLowWall.castShadow = true;
  gardenLowWall.receiveShadow = true;
  courtyardGroup.add(gardenLowWall);

  // Hero Textured Craggy Granite Boulder (`displaced rockPbr` — clearly visible in 0:42 & lifted one-handed in 1:08!)
  const rubbleMat = makePhysicalSurfaceMat(rockPbr, "dull_matte", "#7c7770");
  rubbleMat.normalScale.set(2.2, 2.2);
  const brickDebrisMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#986354");
  brickDebrisMat.normalScale.set(1.8, 1.8);

  const rubbleGroup = new THREE.Group();
  rubbleGroup.position.set(1.65, 0, -2.55);

  const rubbleMainSlab = new THREE.Group();
  const mainRockMesh = createDisplacedMountainRidge(rockPbr, {
    width: 1.85,
    depth: 1.35,
    maxHeight: 1.05,
    segsX: 24,
    segsZ: 20,
    seed: 14.8,
    tintHex: "#87827b",
  });
  mainRockMesh.position.set(0, 0.08, 0);
  mainRockMesh.rotation.set(0.12, 0.25, -0.08);
  rubbleMainSlab.add(mainRockMesh);
  rubbleGroup.add(rubbleMainSlab);

  for (const [rx, ry, rz, sx, sy, sz, rotX, rotY, isBrick] of [
    [-1.05, 0.18, -0.25, 0.85, 0.34, 0.65, 0.12, 0.4, true],
    [1.15, 0.16, -0.15, 0.78, 0.32, 0.68, -0.15, -0.6, false],
    [-0.45, 0.12, 0.68, 0.56, 0.24, 0.42, 0.22, 1.1, true],
    [0.75, 0.12, 0.62, 0.52, 0.22, 0.40, -0.18, -0.3, false],
  ] as Array<[number, number, number, number, number, number, number, number, boolean]>) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), isBrick ? brickDebrisMat : rubbleMat);
    ch.position.set(rx, ry, rz);
    ch.rotation.set(rotX, rotY, rotX * 0.6);
    ch.castShadow = true;
    ch.receiveShadow = true;
    rubbleGroup.add(ch);
  }
  courtyardGroup.add(rubbleGroup);

  // Realistic 3D Blender Shattered Courtyard Floor GLB (`0:53` quake!)
  const groundFractureGroup = new THREE.Group();
  const fracStoneMat = makePhysicalSurfaceMat(cobbleFloorPbr, "dull_matte", "#707276");
  fracStoneMat.normalScale.set(2.2, 2.2);
  groundFractureGlb.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const mesh = o as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const matName = (mesh.material as THREE.MeshStandardMaterial)?.name ?? "";
      if (/Slab|Chip/i.test(mesh.name) || /FractureStone/i.test(matName)) {
        // Pick the 2 widest local axes so Blender Z-up OR Three Y-up meshes ALWAYS receive crisp 2D cobblestone UVs!
        const pos = mesh.geometry.attributes.position;
        if (pos) {
          const box = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
          const dx = box.max.x - box.min.x;
          const dy = box.max.y - box.min.y;
          const dz = box.max.z - box.min.z;
          const useXY = dy >= dz;
          const uvs = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvs[i * 2] = pos.getX(i) * 0.42 + 0.5;
            uvs[i * 2 + 1] = (useXY ? pos.getY(i) : pos.getZ(i)) * 0.42 + 0.5;
          }
          mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
        }
        mesh.geometry.computeVertexNormals();
        mesh.material = fracStoneMat;
      }
    }
  });
  groundFractureGroup.add(groundFractureGlb);
  groundFractureGroup.position.set(0.55, -0.055, -2.05);
  groundFractureGroup.visible = false;
  courtyardGroup.add(groundFractureGroup);

  const courtyardVolRays = createVolumetricGoldenHourRig([-28, 12, -26], [0, 1.2, -3], {
    color: "#ffd9a8",
    opacity: 0.018,
    moteCount: 65,
  });
  courtyardGroup.add(courtyardVolRays.group);
  volRigs.push(courtyardVolRays);

  return {
    cityGroup,
    hallGroup,
    bedroomGroup,
    courtyardGroup,
    cityLiftCar,
    smashTowerTop,
    smashTowerDebris,
    trappedBench,
    rubbleMainSlab,
    courtyardCrackGroup: rubbleGroup,
    groundFractureGroup,
    angerBoulder,
    waterHandles,
    volRigs,
    cloudsSunset,
    cloudsStorm,
  };
}
