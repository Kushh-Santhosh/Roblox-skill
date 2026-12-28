import * as THREE from "three";
import { type AssetVaultV2 } from "./reel001Envs";

export type HeroBusHandle = {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  sideGlass: THREE.Object3D[];
  windshield: THREE.Object3D | null;
  stopArm: THREE.Object3D | null;
  setWheelsSpin: (distMeters: number) => void;
  setWindowsIntact: (intact: boolean) => void;
};

export function wrapHeroSchoolBus(glb: THREE.Object3D): HeroBusHandle {
  const root = new THREE.Group();
  root.name = "HeroSchoolBus";
  root.add(glb);
  const wheels: THREE.Object3D[] = [];
  const sideGlass: THREE.Object3D[] = [];
  let windshield: THREE.Object3D | null = null;
  let stopArm: THREE.Object3D | null = null;

  glb.traverse((o) => {
    if (o.name === "Wheel_FL" || o.name === "Wheel_FR" || o.name === "Wheel_RL" || o.name === "Wheel_RR") {
      wheels.push(o);
    } else if (o.name.startsWith("BusSideGlass")) {
      sideGlass.push(o);
    } else if (o.name === "BusWindshield") {
      windshield = o;
    } else if (o.name === "BusStopArm") {
      stopArm = o;
    }
  });

  return {
    root,
    wheels,
    sideGlass,
    windshield,
    stopArm,
    setWheelsSpin(distMeters: number) {
      const ang = -distMeters / 0.52;
      for (const w of wheels) w.rotation.z = ang;
    },
    setWindowsIntact(intact: boolean) {
      for (const sg of sideGlass) sg.visible = intact;
      if (windshield) windshield.visible = intact;
    },
  };
}

export type SchoolStageHandle = {
  scene: THREE.Scene;
  envRoot: THREE.Object3D;
};

export async function buildSchoolHallwayStageV2(vault: AssetVaultV2): Promise<SchoolStageHandle> {
  const scene = new THREE.Scene();
  scene.background = vault.hdrSunsetBg;
  scene.environment = vault.hdrSunset;
  scene.environmentIntensity = 0.96;
  scene.fog = new THREE.FogExp2("#f0dec8", 0.0028);

  const hemi = new THREE.HemisphereLight("#fff6ea", "#6a6460", 0.95);
  scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffcf98", 2.4);
  key.position.set(14, 18, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0002;
  scene.add(key);

  const [envRoot, propsGlb] = await Promise.all([
    vault.loadGlb("v2/town/school_hallway_v2.glb"),
    vault.loadGlb("v2/props/props_reel002_v2.glb"),
  ]);

  // Crisp glossy checkered corridor tile floor with generated world-XZ UVs
  const chkCv = document.createElement("canvas");
  chkCv.width = 256;
  chkCv.height = 256;
  const ctx = chkCv.getContext("2d")!;
  ctx.fillStyle = "#f2efe8";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#b4bac4";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  const chkTex = new THREE.CanvasTexture(chkCv);
  chkTex.colorSpace = THREE.SRGBColorSpace;
  chkTex.wrapS = THREE.RepeatWrapping;
  chkTex.wrapT = THREE.RepeatWrapping;

  envRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (o.name.includes("Floor") || o.name.includes("Tile"))) {
      const pos = m.geometry.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = pos.getX(i) * 0.65;
        uvs[i * 2 + 1] = pos.getZ(i) * 0.65;
      }
      m.geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      m.material = new THREE.MeshStandardMaterial({ map: chkTex, roughness: 0.22, metalness: 0.08 });
    }
  });
  scene.add(envRoot);

  // Add lively 3D hallway props on floor & benches (`lunch tray, stacked textbooks, juice`)
  const addProp = (name: string, x: number, y: number, z: number, ry = 0, sc = 1.2) => {
    const p = propsGlb.getObjectByName(name)?.clone(true);
    if (!p) return;
    p.position.set(x, y, z);
    p.rotation.y = ry;
    p.scale.setScalar(sc);
    scene.add(p);
  };
  for (const [bx, bz] of [[2.15, 7.6], [2.15, -3.2]] as const) {
    addProp("BookItem_0", bx - 0.15, 0.56, bz, 0.2, 1.3);
    addProp("BookItem_1", bx - 0.15, 0.65, bz, -0.1, 1.3);
    addProp("BookItem_2", bx - 0.15, 0.74, bz, 0.35, 1.3);
    addProp("LunchTray",  bx - 0.05, 0.56, bz + 0.55, Math.PI * 0.5, 1.2);
    addProp("LunchApple", bx - 0.05, 0.60, bz + 0.55, 0.0, 1.2);
    addProp("LunchJuice", bx - 0.05, 0.60, bz + 0.72, 0.2, 1.2);
  }
  return { scene, envRoot };
}

export async function buildSchoolExteriorStageV2(vault: AssetVaultV2): Promise<SchoolStageHandle> {
  const scene = new THREE.Scene();
  scene.background = vault.hdrSunsetBg;
  scene.environment = vault.hdrSunset;
  scene.environmentIntensity = 0.98;
  scene.fog = new THREE.FogExp2("#f0c6a0", 0.0020);

  const hemi = new THREE.HemisphereLight("#fff0de", "#4e5662", 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffa454", 3.1);
  sun.position.set(-22, 24, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -35;
  sun.shadow.camera.right = 35;
  sun.shadow.camera.top = 35;
  sun.shadow.camera.bottom = -35;
  sun.shadow.bias = -0.0002;
  scene.add(sun);

  const [envRoot, treeA, treeB, treeC, bush, bench, cobblePbr, grassPbr, asphaltPbr] = await Promise.all([
    vault.loadGlb("v2/town/school_exterior_v2.glb"),
    vault.loadGlb("v2/props/prop_tree_a.glb"),
    vault.loadGlb("v2/props/prop_tree_b.glb"),
    vault.loadGlb("v2/props/prop_tree_c.glb"),
    vault.loadGlb("v2/town/bush_real.glb"),
    vault.loadGlb("v2/props/prop_bench.glb"),
    vault.loadPbr("cobblestone", 12, 12),
    vault.loadPbr("grass", 16, 16),
    vault.loadPbr("asphalt", 12, 3),
  ]);

  envRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    if (o.name.includes("PlazaFloor") || o.name.includes("Sidewalk")) {
      m.material = new THREE.MeshStandardMaterial({
        map: cobblePbr.map, normalMap: cobblePbr.normalMap, roughnessMap: cobblePbr.roughnessMap, roughness: 0.56,
      });
    } else if (o.name.includes("Ext_Grass") || o.name.includes("Lawn")) {
      m.material = new THREE.MeshStandardMaterial({
        map: grassPbr.map, normalMap: grassPbr.normalMap, roughnessMap: grassPbr.roughnessMap, roughness: 0.84,
      });
    } else if (o.name.includes("Road") || o.name.includes("Asphalt")) {
      m.material = new THREE.MeshStandardMaterial({
        color: "#4a505a", map: asphaltPbr.map, normalMap: asphaltPbr.normalMap, roughnessMap: asphaltPbr.roughnessMap, roughness: 0.44,
      });
    }
  });
  scene.add(envRoot);

  // Add realistic 3D Sketchfab trees, lush bushes & courtyard benches framing the brick school facade!
  const addExt = (src: THREE.Object3D, x: number, y: number, z: number, ry = 0, sc = 1) => {
    const c = src.clone(true);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    c.scale.setScalar(sc);
    scene.add(c);
  };
  addExt(treeA, -13.5, 0,  9.5,  0.4, 1.15);
  addExt(treeB,  13.5, 0,  9.5,  1.8, 1.18);
  addExt(treeC, -18.5, 0,  1.5,  2.2, 1.10);
  addExt(treeA,  18.5, 0,  1.5,  0.9, 1.12);
  addExt(treeB, -16.0, 0, 18.5,  1.4, 1.05);
  addExt(treeC,  16.0, 0, 18.5,  2.7, 1.08);

  for (const [bx, bz, ry] of [
    [-11.8, 12.2, -Math.PI * 0.5],
    [ 11.8, 12.2, -Math.PI * 0.5],
  ] as const) {
    addExt(bench, bx, 0.08, bz, ry, 1.35);
    addExt(bush, bx + (bx < 0 ? -2.2 : 2.2), 0.0, bz - 1.2, bx, 1.15);
  }
  return { scene, envRoot };
}

export type RiverBridgeHandle = {
  scene: THREE.Scene;
  spans: THREE.Object3D[];
  railsF: THREE.Object3D[];
  railsB: THREE.Object3D[];
  crack1: THREE.Object3D | null;
  crack2: THREE.Object3D | null;
  setCollapseState: (opts: {
    crack1Scale: number;
    crack2Scale: number;
    spanDrops: [number, number, number, number];
    spanTilts: [number, number, number, number];
    frontRailBroken: boolean;
  }) => void;
};

export async function buildRiverBridgeStageV2(vault: AssetVaultV2): Promise<RiverBridgeHandle> {
  const scene = new THREE.Scene();
  scene.background = vault.hdrSunsetBg;
  scene.environment = vault.hdrSunset;
  scene.environmentIntensity = 0.96;
  scene.fog = new THREE.FogExp2("#f0ba86", 0.0018);

  const hemi = new THREE.HemisphereLight("#ffe8d0", "#42586c", 0.78);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ff9c48", 3.1);
  sun.position.set(-26, 28, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 115;
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.bias = -0.00015;
  scene.add(sun);

  const [
    bridgeGlb,
    cliffsGlb,
    rocksGlb,
    bushGlb,
    grassGlb,
    treeA,
    treeB,
    treeC,
    grassPbr,
    asphaltPbr,
  ] = await Promise.all([
    vault.loadGlb("v2/town/river_bridge_v2.glb"),
    vault.loadGlb("v2/props/prop_cliffs.glb"),
    vault.loadGlb("v2/props/prop_rocks.glb"),
    vault.loadGlb("v2/town/bush_real.glb"),
    vault.loadGlb("v2/props/prop_grass.glb"),
    vault.loadGlb("v2/props/prop_tree_a.glb"),
    vault.loadGlb("v2/props/prop_tree_b.glb"),
    vault.loadGlb("v2/props/prop_tree_c.glb"),
    vault.loadPbr("grass", 12, 16),
    vault.loadPbr("asphalt", 10, 2),
  ]);
  // Upgrade river bank ground & road tarmac with real Poly Haven PBR maps!
  bridgeGlb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    if (o.name.includes("_Ground")) {
      m.material = new THREE.MeshStandardMaterial({
        map: grassPbr.map,
        normalMap: grassPbr.normalMap,
        roughnessMap: grassPbr.roughnessMap,
        roughness: 0.86,
      });
    } else if (o.name.includes("_Asphalt") || o.name.startsWith("SpanAsp")) {
      m.material = new THREE.MeshStandardMaterial({
        color: "#4c525c",
        map: asphaltPbr.map,
        normalMap: asphaltPbr.normalMap,
        roughnessMap: asphaltPbr.roughnessMap,
        roughness: 0.42,
        metalness: 0.05,
      });
    }
  });
  scene.add(bridgeGlb);

  // Dress river gorge flanks & banks with Sketchfab cliffs, realistic trees, boulders & lush bushes
  const addDeco = (src: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => {
    const c = src.clone(true);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    c.scale.setScalar(s);
    scene.add(c);
    return c;
  };

  // Place dramatic Sketchfab Cliffs framing the far upstream & downstream riverbanks (`Z = ±26`),
  // plus textured rock outcrops along both bridge abutments & riverbanks!
  for (const [cx, cz, ry, sx, sy, sz] of [
    [-16.5, -34.0,  Math.PI * 0.5, 1.35, 5.2, 1.4],
    [ 16.5, -34.0, -Math.PI * 0.5, 1.35, 5.2, 1.4],
    [-16.5,  34.0,  Math.PI * 0.5, 1.35, 5.2, 1.4],
    [ 16.5,  34.0, -Math.PI * 0.5, 1.35, 5.2, 1.4],
  ] as const) {
    const cl = cliffsGlb.clone(true);
    cl.position.set(cx, -7.8, cz);
    cl.rotation.y = ry;
    cl.scale.set(sx, sy, sz);
    scene.add(cl);
  }
  const treeModels = [treeA, treeB, treeC];
  // Keep West camera-side shoulder (`X < -12, Z > +4.5`) 100% open & unobstructed for evacuation/reunion shots,
  // while lining North banks (`Z = -8.8..-12.5`) + East banks (`X > +16, Z = ±9.0`) with lush Sketchfab trees!
  const treeCoords: Array<[number, number, number, number]> = [
    [-17.5, -8.8, 0.3, 1.05], [-25.0, -9.2, 1.5, 1.15], [-33.0, -8.6, 2.4, 1.0],
    [-21.5, -12.0, 2.1, 1.10], [-29.5, -12.2, 0.8, 1.20],
    [ 17.5, -8.8, 1.2, 1.15], [ 24.8, -9.3, 2.8, 1.05], [ 32.5, -8.5, 0.6, 1.10],
    [ 18.2,  8.9, 2.7, 1.08], [ 25.5,  9.2, 1.1, 1.20], [ 33.5,  8.6, 2.2, 1.02],
  ];
  treeCoords.forEach(([tx, tz, ry, sc], idx) => {
    addDeco(treeModels[idx % treeModels.length], tx, -0.04, tz, ry, sc);
  });
  for (const [rx, ry, rz, rot, sc] of [
    [-13.0, -0.4, -10.5, 0.5, 1.15],
    [13.4, -0.4, -10.2, 1.7, 1.15],
    [-13.0, -0.4, 11.2, 2.4, 1.10],
    [13.4, -0.4, 11.0, -0.8, 1.10],
  ] as const) {
    addDeco(rocksGlb, rx, ry, rz, rot, sc);
  }
  for (const [bx, bz, sc] of [
    [-15.5, -7.8, 1.25], [-21.0, -8.2, 1.1], [-27.0, -7.8, 1.3],
    [15.5, 7.6, 1.2], [21.5, 7.8, 1.35], [28.0, 7.5, 1.15],
    [-16.0, -7.4, 1.2], [16.5, -7.5, 1.25],
  ] as const) {
    addDeco(bushGlb, bx, 0.0, bz, bx * 0.4, sc);
    addDeco(grassGlb, bx + 2.2, 0.0, bz + (bz > 0 ? 1.5 : -1.5), bx, sc * 0.9);
  }

  const spans: THREE.Object3D[] = [0, 1, 2, 3]
    .map((i) => bridgeGlb.getObjectByName(`BridgeSpan_${i}`))
    .filter((x): x is THREE.Object3D => Boolean(x));
  const railsF: THREE.Object3D[] = [0, 1, 2, 3]
    .map((i) => bridgeGlb.getObjectByName(`BridgeRail_F_${i}`))
    .filter((x): x is THREE.Object3D => Boolean(x));
  const railsB: THREE.Object3D[] = [0, 1, 2, 3]
    .map((i) => bridgeGlb.getObjectByName(`BridgeRail_B_${i}`))
    .filter((x): x is THREE.Object3D => Boolean(x));
  const crack1 = bridgeGlb.getObjectByName("BridgeCrack_1") ?? null;
  const crack2 = bridgeGlb.getObjectByName("BridgeCrack_2") ?? null;
  // Hide clunky blocky GLB rectangle cracks and replace with high-detail fractured asphalt crack rigs!
  if (crack1) crack1.visible = false;
  if (crack2) crack2.visible = false;

  type RealisticCrackRig = {
    group: THREE.Group;
    spineSegs: Array<{ mesh: THREE.Mesh; threshold: number; targetZ: number }>;
    branches: Array<{ mesh: THREE.Mesh; threshold: number }>;
    chips: Array<{ mesh: THREE.Mesh; threshold: number }>;
  };

  const buildCrackRibbon = (
    pts: Array<[number, number]>,
    halfWidths: number[],
    y: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const nx = -tz;
      const nz = tx;
      const hw = halfWidths[i];
      pos.push(x - nx * hw, y, z - nz * hw);
      pos.push(x + nx * hw, y, z + nz * hw);
      if (i > 0) {
        const b = (i - 1) * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  };

  const buildRealisticCrackRig = (localX: number, seed: number): RealisticCrackRig => {
    const group = new THREE.Group();
    group.position.set(localX, 0.0, 0.0);

    const chasmMat = new THREE.MeshStandardMaterial({
      color: "#0b0d11",
      roughness: 0.96,
      metalness: 0.0,
    });
    const spallMat = new THREE.MeshStandardMaterial({
      color: "#525864",
      roughness: 0.86,
      metalness: 0.05,
    });
    const chipMat = new THREE.MeshStandardMaterial({
      color: "#2b2f37",
      roughness: 0.88,
      flatShading: true,
    });

    const rand = (n: number) => {
      const s = Math.sin(seed * 73.1 + n * 19.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const spineSegs: RealisticCrackRig["spineSegs"] = [];
    const branches: RealisticCrackRig["branches"] = [];
    const chips: RealisticCrackRig["chips"] = [];

    // Build 7 progressive overlapping fracture chunks across the bridge deck (`Z = -4.1..+4.1`)
    // radiating outward from road center so the viewer watches the fracture tear across the asphalt!
    const totalPts = 36;
    const spine: Array<[number, number]> = [];
    const spineW: number[] = [];
    let curX = 0;
    for (let i = 0; i < totalPts; i++) {
      const u = i / (totalPts - 1);
      const z = THREE.MathUtils.lerp(-4.15, 4.15, u);
      curX = Math.sin(u * Math.PI * 5.2 + seed) * 0.22 + (rand(i * 3) - 0.5) * 0.19;
      spine.push([curX, z]);
      // Taper cleanly to razor points at edges; wider jagged cleft near center!
      const env = Math.sin(u * Math.PI);
      spineW.push(0.004 + env * (0.048 + rand(i * 7) * 0.045));
    }

    const chunkSize = 5;
    for (let start = 0; start < spine.length - 1; start += chunkSize) {
      const end = Math.min(spine.length, start + chunkSize + 1);
      const subPts = spine.slice(start, end);
      const subW = spineW.slice(start, end);
      const lipW = subW.map((w) => w * 2.15 + 0.015);
      const midZ = (subPts[0][1] + subPts[subPts.length - 1][1]) * 0.5;
      const distNorm = Math.min(1, Math.abs(midZ) / 3.9);
      const thresh = Math.max(0.02, distNorm * 0.78);

      const lipMesh = buildCrackRibbon(subPts, lipW, 0.062, spallMat);
      const coreMesh = buildCrackRibbon(subPts, subW, 0.065, chasmMat);
      group.add(lipMesh, coreMesh);
      spineSegs.push({ mesh: lipMesh, threshold: thresh, targetZ: midZ });
      spineSegs.push({ mesh: coreMesh, threshold: thresh, targetZ: midZ });
    }

    // 18 organic spiderweb branching hairline fractures shooting diagonally off the main crack
    for (let b = 0; b < 18; b++) {
      const idx0 = 3 + Math.floor((b / 18) * (spine.length - 6));
      const [sx, sz] = spine[idx0];
      const side = b % 2 === 0 ? 1 : -1;
      const baseAng = side * (0.35 + rand(b * 11) * 0.85);
      const len = 0.55 + rand(b * 13) * 1.45;
      const bPts: Array<[number, number]> = [[sx, sz]];
      const bW: number[] = [0.028 + rand(b * 17) * 0.018];
      let bx = sx;
      let bz = sz;
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const su = s / steps;
        const jitter = (rand(b * 31 + s) - 0.5) * 0.14;
        bx += (Math.cos(baseAng) * side * (len / steps)) + jitter * 0.4;
        bz += Math.sin(baseAng) * (len / steps) + jitter;
        bPts.push([bx, bz]);
        bW.push(Math.max(0.002, bW[0] * (1 - su * 0.92)));
      }
      const distNorm = Math.min(1, Math.abs(sz) / 3.9);
      const thresh = Math.min(0.92, distNorm * 0.72 + 0.12 + rand(b * 5) * 0.12);
      const brLip = buildCrackRibbon(bPts, bW.map((w) => w * 1.8), 0.0615, spallMat);
      const brCore = buildCrackRibbon(bPts, bW, 0.0645, chasmMat);
      group.add(brLip, brCore);
      branches.push({ mesh: brLip, threshold: thresh }, { mesh: brCore, threshold: thresh });
    }

    // 20 crushed asphalt/concrete pebble shards scattered right along the fracture lip
    const chipGeo = new THREE.IcosahedronGeometry(0.045, 0);
    for (let c = 0; c < 20; c++) {
      const idx0 = 2 + Math.floor((c / 20) * (spine.length - 4));
      const [sx, sz] = spine[idx0];
      const chip = new THREE.Mesh(chipGeo, c % 3 === 0 ? spallMat : chipMat);
      chip.position.set(
        sx + (rand(c * 23) - 0.5) * 0.34,
        0.072 + rand(c * 29) * 0.018,
        sz + (rand(c * 37) - 0.5) * 0.22,
      );
      chip.scale.set(0.7 + rand(c * 3) * 1.2, 0.38 + rand(c * 7) * 0.35, 0.6 + rand(c * 11) * 1.1);
      chip.rotation.set(rand(c) * 2, rand(c * 2) * 3, rand(c * 3) * 2);
      group.add(chip);
      chips.push({ mesh: chip, threshold: Math.min(0.95, (Math.abs(sz) / 4.0) * 0.75 + 0.1) });
    }

    return { group, spineSegs, branches, chips };
  };

  const procCrack1 = buildRealisticCrackRig(0.5, 1.37);
  const procCrack2 = buildRealisticCrackRig(-0.5, 4.91);
  if (spans[1]) spans[1].add(procCrack1.group);
  else scene.add(procCrack1.group);
  if (spans[2]) spans[2].add(procCrack2.group);
  else scene.add(procCrack2.group);

  const applyCrackRigProgress = (rig: RealisticCrackRig, progress: number) => {
    const active = progress > 0.01;
    rig.group.visible = active;
    if (!active) return;
    const widen = 0.55 + 0.45 * progress;
    rig.group.scale.set(widen, 1, 1);
    for (const seg of rig.spineSegs) {
      seg.mesh.visible = progress >= seg.threshold;
    }
    for (const br of rig.branches) {
      br.mesh.visible = progress >= br.threshold;
    }
    for (const ch of rig.chips) {
      ch.mesh.visible = progress >= ch.threshold;
    }
  };

  const spanInitPos = spans.map((s) => s.position.clone());
  const railFInitPos = railsF.map((r) => r.position.clone());

  const setCollapseState: RiverBridgeHandle["setCollapseState"] = ({
    crack1Scale,
    crack2Scale,
    spanDrops,
    spanTilts,
    frontRailBroken,
  }) => {
    applyCrackRigProgress(procCrack1, crack1Scale);
    applyCrackRigProgress(procCrack2, crack2Scale);
    for (let i = 0; i < spans.length; i++) {
      spans[i].position.y = spanInitPos[i].y - spanDrops[i];
      spans[i].rotation.z = spanTilts[i];
      if (railsF[i]) {
        if (frontRailBroken && (i === 1 || i === 2)) {
          railsF[i].position.set(railFInitPos[i].x + (i === 1 ? -0.8 : 0.8), railFInitPos[i].y - 3.6 - spanDrops[i], railFInitPos[i].z + 3.4);
          railsF[i].rotation.set(0.65, 0.25, spanTilts[i] * 1.6);
        } else {
          railsF[i].position.y = railFInitPos[i].y - spanDrops[i];
          railsF[i].rotation.set(0, 0, spanTilts[i]);
        }
      }
      if (railsB[i]) {
        railsB[i].position.y = railFInitPos[i].y - spanDrops[i];
        railsB[i].rotation.set(0, 0, spanTilts[i]);
      }
    }
  };

  setCollapseState({
    crack1Scale: 0,
    crack2Scale: 0,
    spanDrops: [0, 0, 0, 0],
    spanTilts: [0, 0, 0, 0],
    frontRailBroken: false,
  });

  return { scene, spans, railsF, railsB, crack1, crack2, setCollapseState };
}

export type RewindTrailRig = {
  group: THREE.Group;
  rings: THREE.Mesh[];
  streaks: THREE.Mesh[];
};

export function createRewindTrailRig(): RewindTrailRig {
  const group = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  const streaks: THREE.Mesh[] = [];

  const ringMat = new THREE.MeshBasicMaterial({
    color: "#38c8ff",
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const streakMat = new THREE.MeshBasicMaterial({
    color: "#7ae2ff",
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const ringGeo = new THREE.TorusGeometry(0.75, 0.035, 8, 28);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(ringGeo, ringMat.clone());
    m.rotation.x = Math.PI * 0.5;
    m.position.y = 0.45 + i * 0.45;
    group.add(m);
    rings.push(m);
  }
  const streakGeo = new THREE.BoxGeometry(0.05, 0.05, 0.95);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(streakGeo, streakMat.clone());
    const a = (i / 16) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.78, 0.35 + (i % 5) * 0.38, Math.sin(a) * 0.78);
    group.add(m);
    streaks.push(m);
  }
  group.visible = false;
  return { group, rings, streaks };
}

export function updateRewindTrailRig(
  rig: RewindTrailRig,
  t: number,
  active: boolean,
  x: number,
  y: number,
  z: number,
  colorHex = "#38c8ff",
) {
  rig.group.visible = active;
  if (!active) return;
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = -t * 7.5;
  for (let i = 0; i < rig.rings.length; i++) {
    const s = 0.85 + 0.35 * Math.sin(t * 10 + i * 1.4);
    rig.rings[i].scale.setScalar(s);
    const mat = rig.rings[i].material as THREE.MeshBasicMaterial;
    mat.color.set(colorHex);
    mat.opacity = 0.38 + 0.25 * Math.cos(t * 9 + i);
  }
  for (let i = 0; i < rig.streaks.length; i++) {
    const mat = rig.streaks[i].material as THREE.MeshBasicMaterial;
    mat.color.set(colorHex);
  }
}

export type RiverSplashRig = {
  group: THREE.Group;
  drops: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; sc: number }>;
};

export function createRiverSplashRig(): RiverSplashRig {
  const group = new THREE.Group();
  const drops: RiverSplashRig["drops"] = [];
  const geo = new THREE.IcosahedronGeometry(0.18, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: "#dff6ff",
    roughness: 0.12,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 64; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const spd = 2.2 + (i % 7) * 0.75;
    const sc = 0.45 + (i % 5) * 0.22;
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(sc);
    group.add(m);
    drops.push({
      mesh: m,
      vx: Math.cos(a) * spd,
      vy: 3.4 + (i % 8) * 0.68,
      vz: Math.sin(a) * spd,
      sc,
    });
  }
  group.visible = false;
  return { group, drops };
}

export function updateRiverSplashRig(rig: RiverSplashRig, dtImpact: number, origin: [number, number, number]) {
  if (dtImpact < 0 || dtImpact > 2.4) {
    rig.group.visible = false;
    return;
  }
  rig.group.visible = true;
  rig.group.position.set(origin[0], origin[1], origin[2]);
  for (const d of rig.drops) {
    const y = d.vy * dtImpact - 4.9 * dtImpact * dtImpact;
    d.mesh.visible = y >= -0.4;
    d.mesh.position.set(d.vx * dtImpact, Math.max(-0.3, y), d.vz * dtImpact);
    d.mesh.scale.setScalar(d.sc * (1 + dtImpact * 0.18));
  }
}
