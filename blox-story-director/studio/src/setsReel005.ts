import * as THREE from "three";
import type { AssetVaultV2 } from "./reel001Envs";
import {
  createHorizonCloudLayer,
  createInstancedNatureScatter,
  createVolumetricGoldenHourRig,
  loadPbrPackV3,
  makePhysicalSurfaceMat,
  upgradeAlphaCutFoliage,
  type InstancedScatterItem,
} from "./realismEngine";

export type Reel005SetsBundle = {
  houseGroup: THREE.Group;
  kitchenGroup: THREE.Group;
  neighborhoodGroup: THREE.Group;
  doorPivot: THREE.Object3D | null;
  clockHour: THREE.Object3D | null;
  clockMin: THREE.Object3D | null;
  notebookRoot: THREE.Object3D;
  nbTurnPivot: THREE.Object3D | null;
  nbRightPage: THREE.Mesh | null;
  nbEntriesTex: THREE.Texture;
  nbFinalTex: THREE.Texture;
  tearDropMesh: THREE.Mesh;
  photoAlbumRoot: THREE.Object3D;
  flowerBouquetRoot: THREE.Object3D;
  outTrees: THREE.Object3D[];
  volRigs: Array<{ group: THREE.Group; update: (t: number) => void }>;
  cloudsWarm: THREE.Group;
  cloudsMorning: THREE.Group;
  bedLampLight: THREE.PointLight;
  roomWindowSun: THREE.DirectionalLight;
  roomSoftFill: THREE.PointLight;
  hallLight: THREE.PointLight;
};

export async function buildAllReel005Sets(baseUrl: string, vault: AssetVaultV2): Promise<Reel005SetsBundle> {
  const texLoader = new THREE.TextureLoader();

  const [
    houseGlb,
    kitchenGlb,
    propsGlb,
    houseAutumnGlb,
    houseLemansGlb,
    treeA,
    treeB,
    grassTpl,
    woodFloorPbr,
    plasterPbr,
    asphaltPbr,
    cobblePbr,
    grassPbr,
    nbEntriesTex,
    nbFinalTex,
  ] = await Promise.all([
    vault.loadGlb("v2/town/grandma_house_v5.glb"),
    vault.loadGlb("v2/town/grandma_kitchen_v5.glb"),
    vault.loadGlb("v2/props/reel005_props_v5.glb"),
    vault.loadGlb("v2/town/house_autumn.glb"),
    vault.loadGlb("v2/town/house_lemans.glb"),
    vault.loadGlb("v2/props/prop_tree_a.glb"),
    vault.loadGlb("v2/props/prop_tree_b.glb"),
    vault.loadGlb("v2/props/grass_tufts.glb"),
    loadPbrPackV3(baseUrl, "wood_floor", 4, 4),
    loadPbrPackV3(baseUrl, "plaster", 3, 3),
    loadPbrPackV3(baseUrl, "asphalt", 10, 2),
    loadPbrPackV3(baseUrl, "cobblestone", 12, 2),
    loadPbrPackV3(baseUrl, "grass", 14, 14),
    texLoader.loadAsync(`${baseUrl}/v2/props/nb_entries_page.png`),
    texLoader.loadAsync(`${baseUrl}/v2/props/nb_final_page.png`),
  ]);

  nbEntriesTex.colorSpace = THREE.SRGBColorSpace;
  nbFinalTex.colorSpace = THREE.SRGBColorSpace;
  nbEntriesTex.flipY = false;
  nbFinalTex.flipY = false;
  upgradeAlphaCutFoliage(treeA);
  upgradeAlphaCutFoliage(treeB);

  const woodFloorMat = makePhysicalSurfaceMat(woodFloorPbr, "satin", "#d7b690");
  const plasterWallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#f3ebde");

  // =========================================================================
  // 1. GRANDMA'S HOUSE (Bedroom + Connected Hallway + Window Outdoor Garden)
  // =========================================================================
  const houseGroup = new THREE.Group();
  const hInst = houseGlb.clone(true);
  let doorPivot: THREE.Object3D | null = null;
  let clockHour: THREE.Object3D | null = null;
  let clockMin: THREE.Object3D | null = null;

  hInst.traverse((o: THREE.Object3D) => {
    if (o.name === "BedroomDoorPivot") doorPivot = o;
    if (o.name === "ClockHourHand") clockHour = o;
    if (o.name === "ClockMinHand") clockMin = o;
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      if (/BedroomFloor|HallFloor/i.test(m.name)) {
        m.material = woodFloorMat;
      } else if (/BackWall|BedWall|HallWall|Ceiling/i.test(m.name)) {
        m.material = plasterWallMat;
      }
    }
  });
  houseGroup.add(hInst);

  // Subtle practical warm room & hallway lighting (keeps cozy minimalist aesthetic without blowing out walls)
  const bedLampLight = new THREE.PointLight("#ffc77d", 5.5, 10.0, 1.4);
  bedLampLight.position.set(-0.70, 1.50, -3.20);
  const roomSoftFill = new THREE.PointLight("#fff2dc", 5.5, 16.0, 1.4);
  roomSoftFill.position.set(0.2, 3.6, -0.5);
  const headGlow = new THREE.PointLight("#ffbe72", 4.0, 8.0, 1.5);
  headGlow.position.set(-3.8, 1.7, -0.65);
  const hallLight = new THREE.PointLight("#ffe2b4", 10.0, 15.0, 1.4);
  hallLight.position.set(-2.35, 3.7, -7.2);
  const roomWindowSun = new THREE.DirectionalLight("#ffd9a0", 1.85);
  roomWindowSun.position.set(4.5, 7.5, -14.0);
  houseGroup.add(bedLampLight, roomSoftFill, headGlow, hallLight, roomWindowSun);

  // Outdoor garden view visible right outside Bedroom Window (z < -4.4)
  const yardGround = new THREE.Mesh(
    new THREE.PlaneGeometry(55, 38),
    new THREE.MeshStandardMaterial({ color: "#688c4d", roughness: 0.92 }),
  );
  yardGround.rotation.x = -Math.PI / 2;
  yardGround.position.set(2.0, -0.05, -22.0);
  yardGround.receiveShadow = true;
  houseGroup.add(yardGround);

  const outTrees: THREE.Object3D[] = [];
  for (const [tx, tz, ry, sc] of [
    [1.2, -11.5, 0.4, 0.95],
    [3.8, -10.8, 1.6, 1.05],
    [6.5, -14.0, 2.3, 1.10],
    [0.8, -15.5, 0.9, 1.02],
  ] as Array<[number, number, number, number]>) {
    const tr = (tx < 2 ? treeA : treeB).clone(true);
    tr.position.set(tx, 0, tz);
    tr.rotation.y = ry;
    tr.scale.setScalar(sc);
    houseGroup.add(tr);
    outTrees.push(tr);
  }
  const grassItems: InstancedScatterItem[] = [];
  for (let i = 0; i < 90; i++) {
    grassItems.push({
      x: -4.0 + ((i * 1.37) % 14.0),
      y: 0.0,
      z: -6.5 - ((i * 2.13) % 12.0),
      ry: i * 0.8,
      scale: 0.95 + (i % 3) * 0.2,
    });
  }
  houseGroup.add(createInstancedNatureScatter(grassTpl, grassItems).group);

  const volRigs: Array<{ group: THREE.Group; update: (t: number) => void }> = [];
  const winShaft = createVolumetricGoldenHourRig([2.2, 4.2, -9.0], [0.2, 1.1, -1.0], {
    color: "#ffe4b5",
    opacity: 0.036,
    moteCount: 45,
  });
  houseGroup.add(winShaft.group);
  volRigs.push(winShaft);

  // =========================================================================
  // 2. GRANDMA'S KITCHEN (Flashback Shot 9)
  // =========================================================================
  const kitchenGroup = new THREE.Group();
  const kInst = kitchenGlb.clone(true);
  kInst.traverse((o: THREE.Object3D) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  kitchenGroup.add(kInst);
  const kitKey = new THREE.PointLight("#ffe6be", 18.0, 14.0, 1.3);
  kitKey.position.set(-1.5, 3.4, 2.5);
  const kitFill = new THREE.PointLight("#fff5e4", 12.0, 14.0, 1.4);
  kitFill.position.set(2.5, 2.8, 2.5);
  kitchenGroup.add(kitKey, kitFill);

  // =========================================================================
  // 3. SPLIT HERO PROPS (`GrandmaNotebook`, `PhotoAlbum`, `FlowerBouquet`)
  // =========================================================================
  const pRoot = propsGlb.clone(true);
  const notebookRoot = pRoot.getObjectByName("GrandmaNotebook") ?? new THREE.Group();
  const photoAlbumRoot = pRoot.getObjectByName("PhotoAlbum") ?? new THREE.Group();
  const flowerBouquetRoot = pRoot.getObjectByName("FlowerBouquet") ?? new THREE.Group();

  // Reset sub-pack offsets (propsGlb placed album at x=+0.85, flowers at x=+1.70 in preview)
  notebookRoot.position.set(0, 0, 0);
  photoAlbumRoot.position.set(0, 0, 0);
  flowerBouquetRoot.position.set(0, 0, 0);

  let nbTurnPivot: THREE.Object3D | null = null;
  let nbRightPage: THREE.Mesh | null = null;
  notebookRoot.traverse((o: THREE.Object3D) => {
    if (o.name === "NB_TurnPivot") nbTurnPivot = o;
    if (o.name === "NB_RightPage" && (o as THREE.Mesh).isMesh) nbRightPage = o as THREE.Mesh;
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // Animated 3D IOR-1.33 glistening tear drop for Scene 5 Shot 22!
  const tearDropMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 16, 12),
    new THREE.MeshPhysicalMaterial({
      color: "#dff2ff",
      roughness: 0.05,
      transmission: 0.85,
      ior: 1.33,
      transparent: true,
      opacity: 0.88,
    }),
  );
  tearDropMesh.scale.set(1.0, 0.32, 1.0);
  tearDropMesh.visible = false;

  const cloudsWarm = createHorizonCloudLayer("#fff0d4", "#ff9e58");
  const cloudsMorning = createHorizonCloudLayer("#ffffff", "#9bc6f2");

  // =========================================================================
  // 4. NEIGHBORHOOD EXTERIOR (`Two Houses side-by-side for Shot 6 "Neighbor"`)
  // =========================================================================
  const neighborhoodGroup = new THREE.Group();
  neighborhoodGroup.visible = false;
  const lawnMat = makePhysicalSurfaceMat(grassPbr, "dull_matte", "#739b56");
  const roadMat = makePhysicalSurfaceMat(asphaltPbr, "dull_matte", "#494d54");
  const walkMat = makePhysicalSurfaceMat(cobblePbr, "dull_matte", "#c5beb4");

  const nbLawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), lawnMat);
  nbLawn.rotation.x = -Math.PI / 2;
  nbLawn.position.set(0, -0.02, -4);
  nbLawn.receiveShadow = true;
  neighborhoodGroup.add(nbLawn);

  const nbSidewalk = new THREE.Mesh(new THREE.BoxGeometry(90, 0.10, 2.8), walkMat);
  nbSidewalk.position.set(0, 0.03, 3.2);
  nbSidewalk.receiveShadow = true;
  neighborhoodGroup.add(nbSidewalk);

  const nbRoad = new THREE.Mesh(new THREE.PlaneGeometry(90, 8.0), roadMat);
  nbRoad.rotation.x = -Math.PI / 2;
  nbRoad.position.set(0, 0.0, 8.6);
  nbRoad.receiveShadow = true;
  neighborhoodGroup.add(nbRoad);

  // Grandma's Cozy Autumn House (Left, X=-5.6) + Next-Door Neighbor/Grandson House (Right, X=+5.8)
  const hGrandma = houseAutumnGlb.clone(true);
  hGrandma.position.set(-5.6, -0.06, -17.5);
  hGrandma.rotation.y = 0;
  hGrandma.traverse((o: THREE.Object3D) => {
    if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  const hNeighbor = houseLemansGlb.clone(true);
  hNeighbor.position.set(5.8, 0, -10.5);
  hNeighbor.rotation.y = Math.PI;
  hNeighbor.traverse((o: THREE.Object3D) => {
    if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  neighborhoodGroup.add(hGrandma, hNeighbor);

  for (const [tx, tz, sc, idx] of [
    [-16.0, -5.5, 1.15, 0],
    [0.0, -15.0, 1.05, 1],
    [16.5, -5.5, 1.15, 0],
    [-13.0, -21.0, 1.2, 1],
    [13.0, -21.0, 1.2, 0],
  ] as Array<[number, number, number, number]>) {
    const tr = (idx === 0 ? treeA : treeB).clone(true);
    tr.position.set(tx, 0, tz);
    tr.scale.setScalar(sc);
    neighborhoodGroup.add(tr);
  }
  const nbLight = new THREE.HemisphereLight("#e8f2ff", "#7b8c64", 0.55);
  neighborhoodGroup.add(nbLight);

  // Reference vault textures silently if needed by callers
  void vault;

  return {
    houseGroup,
    kitchenGroup,
    neighborhoodGroup,
    doorPivot,
    clockHour,
    clockMin,
    notebookRoot,
    nbTurnPivot,
    nbRightPage,
    nbEntriesTex,
    nbFinalTex,
    tearDropMesh,
    photoAlbumRoot,
    flowerBouquetRoot,
    outTrees,
    volRigs,
    cloudsWarm,
    cloudsMorning,
    bedLampLight,
    roomWindowSun,
    roomSoftFill,
    hallLight,
  };
}
