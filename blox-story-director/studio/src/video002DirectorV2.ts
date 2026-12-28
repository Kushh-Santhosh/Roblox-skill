import * as THREE from "three";
import { applyBodyPose, moveActorForward } from "./characterAnim";
import {
  updateBlenderHDFace,
  type HDFaceMood,
  type WordCue,
} from "./comicFace2D";
import { buildMasterTown, type MasterTownHandle } from "./masterTown";
import { createMacroEyeRig, updateMacroEye, type MacroEyeRig } from "./macroEffectsV2";
import {
  createAssetVaultV2,
  spawnV2Actor,
  type AssetVaultV2,
  type V2ActorInst,
} from "./reel001Envs";
import {
  buildRiverBridgeStageV2,
  buildSchoolExteriorStageV2,
  buildSchoolHallwayStageV2,
  createRewindTrailRig,
  createRiverSplashRig,
  updateRewindTrailRig,
  updateRiverSplashRig,
  wrapHeroSchoolBus,
  type HeroBusHandle,
  type RewindTrailRig,
  type RiverBridgeHandle,
  type RiverSplashRig,
  type SchoolStageHandle,
} from "./reel002Envs";

export interface TranscriptWord002 {
  word: string;
  start: number;
  end: number;
}

const smooth = (t: number, a: number, b: number) =>
  THREE.MathUtils.smoothstep(Math.max(a, Math.min(b, t)), a, b);

const lerp3 = (
  a: [number, number, number],
  b: [number, number, number],
  u: number,
): [number, number, number] => [
  THREE.MathUtils.lerp(a[0], b[0], u),
  THREE.MathUtils.lerp(a[1], b[1], u),
  THREE.MathUtils.lerp(a[2], b[2], u),
];

function setCamLook(
  cam: THREE.PerspectiveCamera,
  pos: [number, number, number],
  look: [number, number, number],
  fov = 46,
) {
  cam.fov = fov;
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.lookAt(look[0], look[1], look[2]);
  cam.updateProjectionMatrix();
}

export class Video002DirectorV2 {
  ready = false;
  private vault!: AssetVaultV2;
  private words: TranscriptWord002[] = [];
  private wordCues: Array<WordCue & { speaker: string }> = [];

  // 1) Macro Eye + Vision Stage
  private eyeScene!: THREE.Scene;
  private eyeCam!: THREE.PerspectiveCamera;
  private macroEye!: MacroEyeRig;
  private cuScene!: THREE.Scene;
  private cuCam!: THREE.PerspectiveCamera;
  private cuMilo!: V2ActorInst;

  // 2) Master Town Stage (Shots 1, 2, 4, 18)
  private townScene!: THREE.Scene;
  private townCam!: THREE.PerspectiveCamera;
  private town!: MasterTownHandle;
  private townBus!: HeroBusHandle;
  private townActors!: Record<string, V2ActorInst>;
  private townRewindA!: RewindTrailRig;
  private townRewindB!: RewindTrailRig;

  // 3) School Hallway Stage (Shots 3, 5)
  private hallCtl!: SchoolStageHandle;
  private hallCam!: THREE.PerspectiveCamera;
  private hallActors!: { ben: V2ActorInst; teacher: V2ActorInst; studentF: V2ActorInst };
  private hallRewind!: RewindTrailRig;
  private lunchPieces: Array<{ obj: THREE.Object3D; restOffset: [number, number, number]; dropPos: [number, number, number] }> = [];
  private lunchTray!: THREE.Object3D;
  private hallBooks: THREE.Object3D[] = [];

  // 4) School Exterior Stage (Shots 6, 8, 9, 18)
  private extCtl!: SchoolStageHandle;
  private extCam!: THREE.PerspectiveCamera;
  private extActors!: { milo: V2ActorInst; ben: V2ActorInst; friend2: V2ActorInst; friend3: V2ActorInst; amy: V2ActorInst };
  private extRewind!: RewindTrailRig;
  private miloShimmer!: RewindTrailRig;

  // 5) River Bridge & Hero School Bus Stage (Shots 10..30)
  private bridgeCtl!: RiverBridgeHandle;
  private bridgeCam!: THREE.PerspectiveCamera;
  private bridgeBus!: HeroBusHandle;
  private bridgeActors!: {
    milo: V2ActorInst;
    driver: V2ActorInst;
    ben: V2ActorInst;
    amy: V2ActorInst;
    studentF: V2ActorInst;
    friend2: V2ActorInst;
    littleGirl: V2ActorInst;
  };
  private brRewindA!: RewindTrailRig;
  private brRewindB!: RewindTrailRig;
  private brSplash!: RiverSplashRig;
  private glassShards: Array<{ mesh: THREE.Object3D; vx: number; vy: number; vz: number; rx: number; ry: number }> = [];
  private bridgeChunks: Array<{ mesh: THREE.Object3D; x0: number; z0: number; vx: number; vy: number; vz: number }> = [];
  private safeChevrons: THREE.Mesh[] = [];

  async init(baseUrl: string, renderer: THREE.WebGLRenderer, words: TranscriptWord002[]) {
    this.words = words;
    this.wordCues = words.map((w) => {
      let speaker = "milo";
      if (w.start >= 77.3 && w.start <= 79.1) speaker = "littleGirl";
      const mood: HDFaceMood = speaker === "littleGirl" ? "glee" : "sad";
      return { ...w, speaker, mood };
    });

    this.vault = await createAssetVaultV2(baseUrl, renderer);

    // 1. Macro Eye & Countdown CU Scenes
    this.eyeScene = new THREE.Scene();
    this.eyeScene.background = new THREE.Color("#f0c2a4");
    this.eyeScene.environment = this.vault.hdrSunset;
    this.eyeScene.add(new THREE.AmbientLight("#ffffff", 1.1));
    this.eyeCam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 100);
    this.macroEye = createMacroEyeRig();
    this.eyeScene.add(this.macroEye.group);

    this.cuScene = new THREE.Scene();
    this.cuScene.background = this.vault.hdrSunsetBg;
    this.cuScene.environment = this.vault.hdrSunset;
    this.cuScene.add(new THREE.HemisphereLight("#fff0de", "#4a525e", 0.9));
    const cuSun = new THREE.DirectionalLight("#ffa454", 2.6);
    cuSun.position.set(-4, 6, 8);
    this.cuScene.add(cuSun);
    this.cuCam = new THREE.PerspectiveCamera(36, 720 / 1280, 0.1, 100);
    this.cuMilo = await spawnV2Actor(this.cuScene, this.vault, "milo", "cu_milo", 0.2);

    // 2. Busy Master Town Stage
    this.townScene = new THREE.Scene();
    this.town = await buildMasterTown(this.townScene, baseUrl, renderer, "sunset", { reserveHeroLot: false });
    this.townScene.background = this.vault.hdrSunsetBg;
    this.townScene.fog = new THREE.FogExp2("#f0ba86", 0.0018);
    this.townCam = new THREE.PerspectiveCamera(48, 720 / 1280, 0.1, 350);

    const [tBusGlb, treeA, treeB] = await Promise.all([
      this.vault.loadGlb("v2/props/bus_hero_v2.glb"),
      this.vault.loadGlb("v2/props/prop_tree_a.glb"),
      this.vault.loadGlb("v2/props/prop_tree_b.glb"),
    ]);
    for (const [tx, tz, ry] of [[-12, 8.8, 0.4], [10, 8.8, 1.8], [-10, -8.8, 2.3], [14, -8.8, 0.9]] as const) {
      const tr = (tx < 0 ? treeA : treeB).clone(true);
      tr.position.set(tx, 0, tz);
      tr.rotation.y = ry;
      this.townScene.add(tr);
    }
    this.townBus = wrapHeroSchoolBus(tBusGlb);
    this.townBus.root.position.set(4.5, 0.02, 2.25);
    this.townScene.add(this.townBus.root);

    const [tBen, tAmy, tF2, tF3, tSf, tSg, tTf] = await Promise.all([
      spawnV2Actor(this.townScene, this.vault, "ben", "t_ben", 1.1),
      spawnV2Actor(this.townScene, this.vault, "amy", "t_amy", 2.2),
      spawnV2Actor(this.townScene, this.vault, "friend2", "t_f2", 3.3),
      spawnV2Actor(this.townScene, this.vault, "friend3", "t_f3", 4.4),
      spawnV2Actor(this.townScene, this.vault, "student_f", "t_sf", 5.5),
      spawnV2Actor(this.townScene, this.vault, "student_g", "t_sg", 6.6),
      spawnV2Actor(this.townScene, this.vault, "town_f", "t_tf", 7.7),
    ]);
    this.townActors = { ben: tBen, amy: tAmy, friend2: tF2, friend3: tF3, studentF: tSf, studentG: tSg, townF: tTf };
    this.townRewindA = createRewindTrailRig();
    this.townRewindB = createRewindTrailRig();
    this.townScene.add(this.townRewindA.group, this.townRewindB.group);

    // 3. School Hallway Stage + Individual Lunch & Books Props
    this.hallCtl = await buildSchoolHallwayStageV2(this.vault);
    this.hallCam = new THREE.PerspectiveCamera(46, 720 / 1280, 0.1, 150);
    const [hBen, hTea, hSf, propsGlb] = await Promise.all([
      spawnV2Actor(this.hallCtl.scene, this.vault, "ben", "h_ben", 1.2),
      spawnV2Actor(this.hallCtl.scene, this.vault, "teacher", "h_tea", 2.4),
      spawnV2Actor(this.hallCtl.scene, this.vault, "student_f", "h_sf", 3.1),
      this.vault.loadGlb("v2/props/props_reel002_v2.glb"),
    ]);
    this.hallActors = { ben: hBen, teacher: hTea, studentF: hSf };
    this.hallRewind = createRewindTrailRig();
    this.hallCtl.scene.add(this.hallRewind.group);

    const grabProp = (n: string) => propsGlb.getObjectByName(n)!.clone(true);
    this.lunchTray = grabProp("LunchTray");
    this.lunchTray.scale.setScalar(1.25);
    this.hallCtl.scene.add(this.lunchTray);
    for (const [nm, off, drop] of [
      ["LunchBurger", [-0.14, 0.05, 0.0], [-0.42, 0.03, 0.35]],
      ["LunchApple", [0.16, 0.05, -0.05], [0.46, 0.03, -0.25]],
      ["LunchJuice", [0.18, 0.05, 0.12], [0.30, 0.03, 0.45]],
      ["LunchFries", [-0.12, 0.05, 0.14], [-0.28, 0.03, -0.36]],
    ] as Array<[string, [number, number, number], [number, number, number]]>) {
      const o = grabProp(nm);
      o.scale.setScalar(1.25);
      this.hallCtl.scene.add(o);
      this.lunchPieces.push({ obj: o, restOffset: off, dropPos: drop });
    }
    for (let i = 0; i < 5; i++) {
      const bk = grabProp(`BookItem_${i}`);
      bk.scale.setScalar(1.3);
      this.hallCtl.scene.add(bk);
      this.hallBooks.push(bk);
    }

    // 4. School Exterior Stage
    this.extCtl = await buildSchoolExteriorStageV2(this.vault);
    this.extCam = new THREE.PerspectiveCamera(48, 720 / 1280, 0.1, 220);
    const [eMilo, eBen, eF2, eF3, eAmy] = await Promise.all([
      spawnV2Actor(this.extCtl.scene, this.vault, "milo", "e_milo", 0.2),
      spawnV2Actor(this.extCtl.scene, this.vault, "ben", "e_ben", 1.1),
      spawnV2Actor(this.extCtl.scene, this.vault, "friend2", "e_f2", 2.2),
      spawnV2Actor(this.extCtl.scene, this.vault, "friend3", "e_f3", 3.3),
      spawnV2Actor(this.extCtl.scene, this.vault, "amy", "e_amy", 4.4),
    ]);
    this.extActors = { milo: eMilo, ben: eBen, friend2: eF2, friend3: eF3, amy: eAmy };
    this.extRewind = createRewindTrailRig();
    this.miloShimmer = createRewindTrailRig();
    this.extCtl.scene.add(this.extRewind.group, this.miloShimmer.group);

    // 5. River Bridge & Hero Bus Stage (Shots 10..30)
    this.bridgeCtl = await buildRiverBridgeStageV2(this.vault);
    this.bridgeCam = new THREE.PerspectiveCamera(50, 720 / 1280, 0.1, 350);
    const [brBusGlb, bMilo, bDrv, bBen, bAmy, bSf, bF2, bGirl] = await Promise.all([
      this.vault.loadGlb("v2/props/bus_hero_v2.glb"),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "milo", "b_milo", 0.2),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "bus_driver", "b_drv", 0.6),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "ben", "b_ben", 1.3),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "amy", "b_amy", 2.5),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "student_f", "b_sf", 3.7),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "friend2", "b_f2", 4.9),
      spawnV2Actor(this.bridgeCtl.scene, this.vault, "little_girl", "b_girl", 5.8),
    ]);
    this.bridgeBus = wrapHeroSchoolBus(brBusGlb);
    this.bridgeCtl.scene.add(this.bridgeBus.root);
    this.bridgeActors = {
      milo: bMilo, driver: bDrv, ben: bBen, amy: bAmy,
      studentF: bSf, friend2: bF2, littleGirl: bGirl,
    };

    this.brRewindA = createRewindTrailRig();
    this.brRewindB = createRewindTrailRig();
    this.brSplash = createRiverSplashRig();
    this.bridgeCtl.scene.add(this.brRewindA.group, this.brRewindB.group, this.brSplash.group);

    // 48 Shattering Window Glass Shards + 24 Bridge Debris Chunks + 7 Safe-Path Chevrons
    const baseShard = grabProp("GlassShard_0");
    for (let i = 0; i < 48; i++) {
      const m = baseShard.clone(true);
      m.visible = false;
      this.bridgeCtl.scene.add(m);
      this.glassShards.push({
        mesh: m,
        vx: -2.0 + (i % 7) * 0.9,
        vy: 1.5 + (i % 5) * 1.1,
        vz: ((i % 4) - 1.5) * 2.4,
        rx: 4.5 + (i % 3) * 2.2,
        ry: 3.8 + (i % 4) * 1.7,
      });
    }
    const baseChunk = grabProp("BridgeChunk_0");
    for (let i = 0; i < 24; i++) {
      const c = baseChunk.clone(true);
      c.scale.setScalar(0.8 + (i % 4) * 0.35);
      c.visible = false;
      this.bridgeCtl.scene.add(c);
      this.bridgeChunks.push({
        mesh: c,
        x0: -4.5 + (i % 6) * 1.8,
        z0: -3.2 + Math.floor(i / 6) * 2.1,
        vx: ((i % 5) - 2) * 1.3,
        vy: -1.5 - (i % 3) * 1.8,
        vz: ((i % 3) - 1) * 1.4,
      });
    }
    const chevMat = new THREE.MeshBasicMaterial({ color: "#38f0c8", transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    const chevGeo = new THREE.RingGeometry(0.32, 0.56, 3);
    for (let i = 0; i < 7; i++) {
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.rotation.x = -Math.PI * 0.5;
      ch.visible = false;
      this.bridgeCtl.scene.add(ch);
      this.safeChevrons.push(ch);
    }

    this.ready = true;
  }

  private wordFor(speaker: string, t: number): WordCue | null {
    return this.wordCues.find((w) => w.speaker === speaker && t >= w.start && t <= w.end + 0.08) ?? null;
  }

  renderAtTime(renderer: THREE.WebGLRenderer, t: number): { scene: THREE.Scene; cam: THREE.PerspectiveCamera } {
    // =========================================================================
    // ACT 1: OPENING WORLD REWINDS & MILO'S FUTURE POWER (0.00 -> 22.65s)
    // =========================================================================

    // SHOT 1 (0.00 -> 3.35s) & SHOT 2 (3.35 -> 4.90s): MASTER TOWN REWINDING!
    if (t < 4.90) {
      this.town.setMood(this.townScene, renderer, "sunset", 0);
      const { ben, amy, friend2, friend3, studentF, studentG, townF } = this.townActors;
      this.townBus.root.position.set(46.0, 0.02, 2.25);

      if (t < 3.35) {
        // Shot 1: Wide establishing shot - busy sunset town suddenly REWINDING backward w/ blue trails!
        const rew = t >= 1.55;
        const moveT = rew ? Math.max(0, 1.55 - (t - 1.55) * 1.4) : t;
        for (const [inst, bx, zLane, dir] of [
          [ben, -1.5, -1.8, 1],
          [friend2, 2.5, 1.9, 1],
          [townF, 1.8, -2.6, -1],
          [studentF, -2.4, 2.4, -1],
          [friend3, 0.2, 0.2, 1],
        ] as Array<[V2ActorInst, number, number, number]>) {
          const x = bx + dir * moveT * 1.8;
          inst.rig.root.position.set(x, 0.08, zLane);
          inst.rig.root.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          applyBodyPose(inst.rig, "walk", rew ? 3.1 - t : t, 0.2);
          updateBlenderHDFace(inst.face, t, rew ? "surprise" : "smile", null, inst.seed);
        }
        studentG.rig.root.visible = false;
        amy.rig.root.visible = false;
        updateRewindTrailRig(this.townRewindA, t, rew, friend3.rig.root.position.x, 0.1, 0.2);
        updateRewindTrailRig(this.townRewindB, t, rew, ben.rig.root.position.x, 0.1, -1.8);
        const u = smooth(t, 0.0, 3.35);
        setCamLook(this.townCam, lerp3([-11.5, 4.2, 0.0], [-8.5, 3.8, 0.0], u), [0.5, 1.65, 0.0], 56);
      } else {
        // Shot 2: Medium tracking shot - Amy drops purse/stumbles, then casually rewinds upright!
        studentG.rig.root.visible = false;
        amy.rig.root.visible = true;
        const u = smooth(t, 3.35, 4.90);
        const rewindPhase = u > 0.48;
        const slipX = rewindPhase ? THREE.MathUtils.lerp(1.4, -0.4, (u - 0.48) / 0.52) : THREE.MathUtils.lerp(-0.4, 1.4, u / 0.48);
        amy.rig.root.position.set(slipX, 0.08, 4.8);
        amy.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(amy.rig, rewindPhase ? "walk" : "reach", t, 0.3);
        updateBlenderHDFace(amy.face, t, rewindPhase ? "glee" : "huh", null, 2.2);
        friend2.rig.root.position.set(-4.5, 0.08, 7.25);
        townF.rig.root.position.set(4.5, 0.08, -4.95);
        updateRewindTrailRig(this.townRewindA, t, rewindPhase, slipX, 0.1, 4.8);
        this.townRewindB.group.visible = false;
        setCamLook(this.townCam, [slipX + 1.4, 2.1, 0.8], [slipX, 1.65, 4.8], 44);
      }
      renderer.toneMappingExposure = 1.12;
      return { scene: this.townScene, cam: this.townCam };
    }

    // SHOT 3 (4.90 -> 6.30s): SCHOOL HALLWAY — "If you drop your lunch, rewind." (Close-up low angle!)
    if (t < 6.30) {
      const { ben, teacher, studentF } = this.hallActors;
      teacher.rig.root.visible = false;
      studentF.rig.root.visible = true;
      studentF.rig.root.position.set(-1.6, 0.08, -6.5);
      studentF.rig.root.rotation.y = 0;
      applyBodyPose(studentF.rig, "idle", t, 0.4);
      for (const b of this.hallBooks) b.visible = false;

      ben.rig.root.visible = true;
      ben.rig.root.position.set(0.0, 0.08, 1.8);
      ben.rig.root.rotation.y = Math.PI;
      const rew = t >= 5.55;
      const dropU = rew ? 1.0 - smooth(t, 5.55, 6.20) : smooth(t, 4.90, 5.48);
      applyBodyPose(ben.rig, dropU > 0.35 ? "reach" : "idle", t, 0.2);
      updateBlenderHDFace(ben.face, t, rew ? "glee" : dropU > 0.2 ? "shocked" : "smile", null, 1.2);

      // Tray + burger + apple + juice + fries fall onto checkered floor then float cleanly BACK into hands!
      const trayPos: [number, number, number] = [
        0.0,
        THREE.MathUtils.lerp(1.36, 0.08, dropU),
        THREE.MathUtils.lerp(1.15, 0.55, dropU),
      ];
      this.lunchTray.visible = true;
      this.lunchTray.position.set(trayPos[0], trayPos[1], trayPos[2]);
      this.lunchTray.rotation.set(dropU * 0.15, 0, dropU * 0.45);
      for (const lp of this.lunchPieces) {
        lp.obj.visible = true;
        lp.obj.position.set(
          THREE.MathUtils.lerp(trayPos[0] + lp.restOffset[0], lp.dropPos[0], dropU),
          THREE.MathUtils.lerp(trayPos[1] + lp.restOffset[1], lp.dropPos[1], dropU),
          THREE.MathUtils.lerp(trayPos[2] + lp.restOffset[2], lp.dropPos[2], dropU),
        );
        lp.obj.rotation.set(dropU * 1.4, dropU * 2.1, dropU * 0.8);
      }
      updateRewindTrailRig(this.hallRewind, t, rew, 0.0, 0.15, 0.85);
      setCamLook(this.hallCam, [1.55, 0.48, -2.05], [0.0, 0.86, 1.25], 48);
      renderer.toneMappingExposure = rew ? 1.28 : 1.06;
      return { scene: this.hallCtl.scene, cam: this.hallCam };
    }

    // SHOT 4 (6.30 -> 7.85s): MASTER TOWN — "If you miss the school bus, rewind." (Wide shot!)
    if (t < 7.85) {
      this.town.setMood(this.townScene, renderer, "sunset", 0);
      const { studentG, ben, amy, friend2, friend3, studentF, townF } = this.townActors;
      for (const o of [ben, amy, friend2, friend3, studentF, townF]) o.rig.root.visible = false;
      studentG.rig.root.visible = true;

      const rew = t >= 7.05;
      const busX = rew
        ? THREE.MathUtils.lerp(9.5, 1.5, smooth(t, 7.05, 7.65))
        : THREE.MathUtils.lerp(1.5, 9.5, smooth(t, 6.30, 7.00));
      this.townBus.root.position.set(busX, 0.02, 2.25);
      this.townBus.setWheelsSpin(busX);

      if (!rew) {
        moveActorForward(studentG.rig, t, 6.30, 7.00, [-4.2, 0.08, 4.9], [-1.6, 0.08, 4.9]);
        applyBodyPose(studentG.rig, "run", t, 0.2);
        updateBlenderHDFace(studentG.face, t, "shocked", null, 6.6);
      } else {
        const bU = smooth(t, 7.05, 7.85);
        studentG.rig.root.position.set(THREE.MathUtils.lerp(-1.6, 5.1, bU), THREE.MathUtils.lerp(0.08, 0.78, Math.max(0, (bU - 0.5) / 0.5)), THREE.MathUtils.lerp(4.9, 2.55, bU));
        studentG.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(studentG.rig, "run", t, 0.2);
        updateBlenderHDFace(studentG.face, t, "glee", null, 6.6);
      }
      updateRewindTrailRig(this.townRewindA, t, rew, studentG.rig.root.position.x, 0.1, studentG.rig.root.position.z);
      this.townRewindB.group.visible = false;
      setCamLook(this.townCam, [-5.5, 2.8, 9.8], [3.5, 1.65, 2.5], 50);
      renderer.toneMappingExposure = rew ? 1.24 : 1.10;
      return { scene: this.townScene, cam: this.townCam };
    }

    // SHOT 5 (7.85 -> 9.80s): SCHOOL HALLWAY — "Even teachers rewind when they make mistakes." (Medium shot!)
    if (t < 9.80) {
      const { ben, teacher, studentF } = this.hallActors;
      ben.rig.root.visible = false;
      studentF.rig.root.visible = false;
      this.lunchTray.visible = false;
      for (const lp of this.lunchPieces) lp.obj.visible = false;

      teacher.rig.root.visible = true;
      teacher.rig.root.position.set(0.0, 0.08, 2.2);
      teacher.rig.root.rotation.y = Math.PI;
      const rew = t >= 8.55;
      const dropU = rew ? 1.0 - smooth(t, 8.55, 9.55) : smooth(t, 7.85, 8.48);
      applyBodyPose(teacher.rig, dropU > 0.3 ? "reach" : "idle", t, 0.3);
      updateBlenderHDFace(teacher.face, t, rew ? "smile" : dropU > 0.2 ? "surprise" : "friendly", null, 2.4);

      for (let i = 0; i < this.hallBooks.length; i++) {
        const bk = this.hallBooks[i];
        bk.visible = true;
        const spreadX = (i - 2) * 0.26;
        const spreadZ = (i % 2 === 0 ? -0.35 : 0.25);
        bk.position.set(
          THREE.MathUtils.lerp(0.0, spreadX, dropU),
          THREE.MathUtils.lerp(1.42 + i * 0.08, 0.06 + (i % 2) * 0.04, dropU),
          THREE.MathUtils.lerp(1.58, 1.05 + spreadZ, dropU),
        );
        bk.rotation.set(dropU * (0.2 + i * 0.15), dropU * (i - 2) * 0.4, dropU * 0.2);
      }
      updateRewindTrailRig(this.hallRewind, t, rew, 0.0, 0.15, 1.4);
      setCamLook(this.hallCam, [0.45, 1.75, -1.55], [0.0, 1.38, 1.8], 42);
      renderer.toneMappingExposure = rew ? 1.24 : 1.06;
      return { scene: this.hallCtl.scene, cam: this.hallCam };
    }

    // SHOT 6 (9.80 -> 11.35s): SCHOOL EXTERIOR — "But I was born different." (Medium close-up!)
    if (t < 11.35) {
      const { milo, ben, friend2, friend3, amy } = this.extActors;
      milo.rig.root.position.set(0.0, 0.1, 9.2);
      milo.rig.root.rotation.y = 0;
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);

      // Background kids separated cleanly on courtyard walkway Z=4.2 rewinding playfully!
      ben.rig.root.position.set(-4.2, 0.1, 4.2);
      friend2.rig.root.position.set(4.5, 0.1, 4.2);
      friend3.rig.root.visible = false;
      amy.rig.root.visible = false;
      applyBodyPose(ben.rig, "walk", 20 - t, 0.3);
      applyBodyPose(friend2.rig, "walk", 20 - t, 0.8);
      updateRewindTrailRig(this.extRewind, t, true, -4.2, 0.1, 4.2);
      this.miloShimmer.group.visible = false;

      const u = smooth(t, 9.80, 11.35);
      setCamLook(this.extCam, [0.0, 1.85, 12.6 - u * 0.45], [0.0, 1.78, 9.2], 38);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 0.82, u);
      return { scene: this.extCtl.scene, cam: this.extCam };
    }

    // SHOT 7 (11.35 -> 15.55s): MACRO EYE & FUTURE VISION SHIMMER — "I can see 10 seconds into the future."
    if (t < 15.55) {
      updateMacroEye(this.macroEye, t, true);
      const u = smooth(t, 11.35, 15.55);
      const pulse = Math.sin((t - 11.35) * 9.0) * 0.04;
      setCamLook(this.eyeCam, [pulse, 0, THREE.MathUtils.lerp(1.58, 1.38, u)], [0, 0, 0], 42);
      renderer.toneMappingExposure = t >= 13.6 ? 1.18 + Math.sin(t * 14) * 0.08 : 1.05;
      return { scene: this.eyeScene, cam: this.eyeCam };
    }

    // SHOT 8 (15.55 -> 19.35s): SCHOOL EXTERIOR — 3/4 Medium-Wide shot ("power was useless...")
    if (t < 19.35) {
      const { milo, ben, friend2, friend3, amy } = this.extActors;
      milo.rig.root.position.set(-1.35, 0.1, 8.8);
      milo.rig.root.rotation.y = -0.32;
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);

      // Kids separated in clear courtyard lane (`Z = 3.6`) with bright blue trails vs faint gold shimmer on Milo
      friend3.rig.root.visible = true;
      amy.rig.root.visible = true;
      ben.rig.root.position.set(-2.5, 0.1, 3.6);
      friend2.rig.root.position.set(1.5, 0.1, 3.6);
      friend3.rig.root.position.set(4.5, 0.1, 3.6);
      amy.rig.root.position.set(7.5, 0.1, 3.6);
      for (const k of [ben, friend2, friend3, amy]) {
        applyBodyPose(k.rig, "walk", 30 - t, k.seed);
        updateBlenderHDFace(k.face, t, "laugh", null, k.seed);
      }
      updateRewindTrailRig(this.extRewind, t, true, 1.5, 0.1, 3.6, "#38c8ff");
      updateRewindTrailRig(this.miloShimmer, t, true, -1.35, 0.1, 8.8, "#ffdf80");
      setCamLook(this.extCam, [-0.35, 1.95, 14.4], [-0.65, 1.65, 6.2], 48);
      renderer.toneMappingExposure = 1.06;
      return { scene: this.extCtl.scene, cam: this.extCam };
    }

    // SHOT 9 (19.35 -> 22.65s): SCHOOL EXTERIOR — Medium shot push-in ("My name is Milo...")
    if (t < 22.65) {
      const { milo, ben, friend2, friend3, amy } = this.extActors;
      milo.rig.root.position.set(0.0, 0.1, 10.2);
      milo.rig.root.rotation.y = 0;
      applyBodyPose(milo.rig, "talk", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);

      ben.rig.root.position.set(-5.0, 0.1, 4.5);
      friend2.rig.root.position.set(5.2, 0.1, 4.5);
      friend3.rig.root.visible = false;
      amy.rig.root.visible = false;
      updateRewindTrailRig(this.extRewind, t, true, 5.2, 0.1, 4.5, "#38c8ff");
      this.miloShimmer.group.visible = false;

      const u = smooth(t, 19.35, 22.65);
      setCamLook(this.extCam, [0.0, 1.92, THREE.MathUtils.lerp(14.4, 12.9, u)], [0.0, 1.85, 10.2], 40);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.extCtl.scene, cam: this.extCam };
    }

    // =========================================================================
    // ACT 2 & 3: SCHOOL BUS BRIDGE DISASTER & RESCUE (`22.65 -> 88.78s` on RiverBridge!)
    // =========================================================================
    const { milo, driver, ben, amy, studentF, friend2, littleGirl } = this.bridgeActors;
    for (const o of [milo, driver, ben, amy, studentF, friend2, littleGirl]) o.rig.root.visible = true;
    this.brRewindA.group.visible = false;
    this.brRewindB.group.visible = false;
    this.brSplash.group.visible = false;
    for (const ch of this.safeChevrons) ch.visible = false;
    for (const gs of this.glassShards) gs.mesh.visible = false;
    for (const bc of this.bridgeChunks) bc.mesh.visible = false;

    const placePassengersInBus = (busX: number, busY: number, busZ: number, pitchZ: number, seatMood: HDFaceMood, isTalking = false) => {
      this.bridgeBus.root.position.set(busX, busY, busZ);
      this.bridgeBus.root.rotation.set(0, 0, pitchZ);
      this.bridgeBus.setWheelsSpin(busX);

      // Driver in front-left cab seat
      driver.rig.root.position.set(busX + 3.45, busY + 0.78, busZ - 0.78);
      driver.rig.root.rotation.set(0, Math.PI * 0.5, pitchZ);
      applyBodyPose(driver.rig, "sit", t, 0.4, false);
      updateBlenderHDFace(driver.face, t, seatMood === "shocked" ? "shocked" : "smile", null, 0.6);

      // Passengers seated cleanly on the 5 rows (separated left/right!)
      const pax: Array<[V2ActorInst, number, number]> = [
        [ben,        busX + 1.65, busZ + 0.80],
        [studentF,   busX + 0.15, busZ - 0.80],
        [friend2,    busX - 1.35, busZ + 0.80],
        [amy,        busX - 1.35, busZ - 0.80],
        [littleGirl, busX + 0.15, busZ + 0.80],
      ];
      for (const [inst, px, pz] of pax) {
        inst.rig.root.position.set(px, busY + 0.78, pz);
        inst.rig.root.rotation.set(0, Math.PI * 0.5, pitchZ);
        applyBodyPose(inst.rig, "sit", t, inst.seed, isTalking);
        updateBlenderHDFace(inst.face, t, seatMood, null, inst.seed);
      }
    };

    // SHOT 10 (22.65 -> 25.15s): Wide interior shot ("Then one morning, something strange happened.")
    if (t < 25.15) {
      const busX = THREE.MathUtils.lerp(-36.0, -29.0, smooth(t, 22.65, 25.15));
      this.bridgeBus.setWindowsIntact(true);
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(busX, 0.06, 2.0, 0, "friendly");
      milo.rig.root.position.set(busX - 2.85, 0.84, 2.80);
      milo.rig.root.rotation.set(0, Math.PI * 0.5, 0);
      applyBodyPose(milo.rig, "sit", t, 0.2);
      updateBlenderHDFace(milo.face, t, "huh", null, 0.2);
      const shk = Math.sin(t * 24) * 0.03;
      setCamLook(this.bridgeCam, [busX - 4.4, 2.65 + shk, 2.0], [busX + 3.2, 2.15, 2.0], 54);
      renderer.toneMappingExposure = 0.94;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 11 (25.15 -> 31.50s): "everyone screaming, the windows shattering, and the entire bus falling off a bridge!"
    if (t < 31.50) {
      const u = smooth(t, 25.15, 31.50);
      const crashT = smooth(t, 27.60, 31.50);
      const busX = THREE.MathUtils.lerp(-8.0, 2.5, u);
      const busY = THREE.MathUtils.lerp(0.06, -5.2, crashT * crashT);
      const busZ = THREE.MathUtils.lerp(2.0, 6.2, crashT);
      const tilt = -crashT * 0.55;
      this.bridgeBus.setWindowsIntact(t < 28.0);
      this.bridgeCtl.setCollapseState({
        crack1Scale: 1, crack2Scale: 1,
        spanDrops: [0, crashT * 0.8, crashT * 1.4, 0],
        spanTilts: [0, -0.15 * crashT, 0.18 * crashT, 0],
        frontRailBroken: t >= 27.9,
      });
      placePassengersInBus(busX, busY, busZ, tilt, "shocked", true);
      milo.rig.root.visible = false;

      // Explode 48 sparkling glass shards outward from the bus side windows & windshield at t >= 28.0!
      if (t >= 28.0) {
        const dtG = t - 28.0;
        for (const gs of this.glassShards) {
          gs.mesh.visible = true;
          gs.mesh.position.set(busX + 1.2 + gs.vx * dtG * 1.3, busY + 2.0 + gs.vy * dtG - 4.9 * dtG * dtG, busZ + 1.3 + Math.abs(gs.vz) * dtG * 1.5);
          gs.mesh.rotation.set(gs.rx * dtG, gs.ry * dtG, dtG * 3.0);
        }
      }
      const shk = Math.sin(t * 42) * 0.10;
      if (t < 27.60) {
        // Phase A ("everyone screaming"): crisp front-windshield look-in framing driver & screaming kids inside the shaking bus
        setCamLook(this.bridgeCam, [busX + 6.20 + shk, busY + 2.48 + shk * 0.5, busZ + 0.35], [busX - 1.0, busY + 1.85, busZ + 0.15], 46);
      } else {
        // Phase B ("windows shattering, entire bus falling off a bridge"): elevated canyon-rim tracking shot (clear of all cliffs!)
        setCamLook(this.bridgeCam, [busX + 10.2 + shk, 5.2, 14.6], [busX + 0.5, busY + 1.0, busZ], 52);
      }
      renderer.toneMappingExposure = 1.05 + Math.sin(t * 18) * 0.12;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // Reset intact bridge for real timeline Shots 12b..15
    this.bridgeBus.setWindowsIntact(true);

    // SHOT 12 (31.50 -> 33.80s): "I blinked, and everything was normal again."
    // Phase A (31.50 -> 32.15s): Milo closes eyes tight in CU; eyelid shutter snaps at ~32.10s;
    // Phase B (32.15 -> 33.80s): Opens eyes RIGHT BACK INSIDE the calm, intact sunlit present school bus!
    if (t < 32.15) {
      this.cuMilo.rig.root.position.set(0, 0, 0);
      this.cuMilo.rig.root.rotation.y = 0;
      applyBodyPose(this.cuMilo.rig, "idle", t, 0.2);
      const eyesClosed = t >= 31.76;
      updateBlenderHDFace(this.cuMilo.face, t, "shocked", null, 0.2, false, false, eyesClosed);
      setCamLook(this.cuCam, [0.0, 2.00, 1.82], [0.0, 1.98, 0.0], 38);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.cuScene, cam: this.cuCam };
    }

    if (t < 33.80) {
      const busX = THREE.MathUtils.lerp(-34.0, -30.0, smooth(t, 32.15, 33.80));
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(busX, 0.06, 2.0, 0, "smile");
      // Seat Ben in empty front-left row (`1.20`) and Little Girl in back row (`-2.85, 2.80`) so Milo (`+0.15, 2.80`) is 100% unobstructed!
      ben.rig.root.position.set(busX + 1.65, 0.84, 1.20);
      littleGirl.rig.root.position.set(busX - 2.85, 0.84, 2.80);
      milo.rig.root.position.set(busX + 0.15, 0.84, 2.80);
      milo.rig.root.rotation.set(0, Math.PI * 0.42, 0);
      applyBodyPose(milo.rig, "sit", t, 0.2);
      updateBlenderHDFace(milo.face, t, t < 32.75 ? "surprise" : "huh", null, 0.2);
      // Clean right windshield view straight onto startled Milo back inside the peaceful sunlit bus!
      setCamLook(this.bridgeCam, [busX + 5.70, 2.52, 2.62], [busX + 0.15, 2.26, 2.45], 44);
      renderer.toneMappingExposure = 1.10;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 13 (33.80 -> 36.35s): "I looked outside. We were approaching the same bridge."
    // Phase A (33.80 -> 34.95s): Milo turns sharply out his wide side window looking ahead toward the bridge;
    // Phase B (34.95 -> 36.35s): Forward windshield POV over yellow bus hood showing the looming River Bridge rushing closer!
    if (t < 36.35) {
      const busX = THREE.MathUtils.lerp(-30.0, -23.0, smooth(t, 33.80, 36.35));
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(busX, 0.06, 2.0, 0, "smile");
      ben.rig.root.position.set(busX + 1.65, 0.84, 1.20);
      littleGirl.rig.root.position.set(busX - 2.85, 0.84, 2.80);
      milo.rig.root.position.set(busX + 0.15, 0.84, 2.80);
      const lookOutU = smooth(t, 33.80, 34.45);
      // Turns smoothly from looking out the side window (+Z) toward the oncoming bridge ahead (+X)
      milo.rig.root.rotation.set(0, THREE.MathUtils.lerp(0.08, 0.52, lookOutU), 0);
      applyBodyPose(milo.rig, "sit", t, 0.2);
      updateBlenderHDFace(milo.face, t, "shocked", null, 0.2);
      if (t < 34.95) {
        // Side-window front-3/4 close-up showing Milo visibly turning his face out the window toward the bridge!
        setCamLook(this.bridgeCam, [busX + 1.55, 2.35, 5.05], [busX + 0.15, 2.24, 2.75], 42);
      } else {
        // Forward windshield/hood POV over edge of bus nose showing the bridge coming right at us!
        setCamLook(this.bridgeCam, [busX + 5.15, 2.75, 2.02], [6.0, 1.55, 1.50], 54);
      }
      renderer.toneMappingExposure = 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 14 (36.35 -> 38.95s): Unobstructed front-windshield shots ("I screamed at the driver to stop, but he didn't believe me.")
    if (t < 38.95) {
      const busX = THREE.MathUtils.lerp(-23.0, -18.5, smooth(t, 36.35, 38.95));
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(busX, 0.06, 2.0, 0, "smile");
      milo.rig.root.position.set(busX + 0.75, 0.84, 2.05);
      milo.rig.root.rotation.set(0, Math.PI * 0.45, 0);
      applyBodyPose(milo.rig, "reach", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "angry", this.wordFor("milo", t), 0.2);
      const shk = Math.sin(t * 28) * 0.04;
      if (t < 37.55) {
        // Clean right windshield pane aisle view onto Milo shouting forward!
        setCamLook(this.bridgeCam, [busX + 5.75 + shk, 2.48 + shk * 0.5, 2.62], [busX + 0.75, 2.40, 2.02], 44);
      } else {
        // Front windshield reverse-shot directly onto Driver's calm smiling face & steering wheel!
        setCamLook(this.bridgeCam, [busX + 5.65, 2.55, 0.78], [busX + 3.45, 2.28, 1.22], 42);
      }
      renderer.toneMappingExposure = 1.06;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 15 (38.95 -> 41.00s): Side-window wide medium shot ("I tried warning the other kids, but they laughed.")
    if (t < 41.00) {
      const busX = THREE.MathUtils.lerp(-18.5, -15.5, smooth(t, 38.95, 41.00));
      placePassengersInBus(busX, 0.06, 2.0, 0, "laugh", true);
      milo.rig.root.position.set(busX + 1.15, 0.84, 2.25);
      milo.rig.root.rotation.set(0, -Math.PI * 0.35, 0);
      applyBodyPose(milo.rig, "talk", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
      setCamLook(this.bridgeCam, [busX + 1.95, 2.38, 5.25], [busX - 0.15, 2.15, 2.0], 48);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 16 (41.00 -> 44.90s): First-person POV VISION ("the bridge was collapsing!")
    if (t < 44.90) {
      const u = smooth(t, 41.00, 44.90);
      const busX = -10.5;
      placePassengersInBus(busX, 0.06, 2.0, 0, "shocked");
      milo.rig.root.visible = false;
      this.bridgeCtl.setCollapseState({
        crack1Scale: 1, crack2Scale: 1,
        spanDrops: [u * 0.4, u * 4.2, u * 5.6, u * 0.6],
        spanTilts: [0.06 * u, -0.38 * u, 0.42 * u, -0.08 * u],
        frontRailBroken: u > 0.35,
      });
      const dtC = Math.max(0, t - 42.2);
      for (const bc of this.bridgeChunks) {
        bc.mesh.visible = dtC > 0;
        bc.mesh.position.set(bc.x0 + bc.vx * dtC, -0.2 + bc.vy * dtC - 4.9 * dtC * dtC, bc.z0 + bc.vz * dtC);
      }
      const shk = Math.sin(t * 36) * 0.11;
      setCamLook(this.bridgeCam, [-5.0 + shk, 3.2 + shk, 2.0], [2.5, -1.2 * u, 0.0], 54);
      renderer.toneMappingExposure = 1.15;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // Restore intact bridge while bus approaches entrance (`X = -14.5 -> -7.2`) during Shots 17..22!
    const appBusX = THREE.MathUtils.lerp(-14.5, -7.2, smooth(t, 44.90, 61.20));

    // SHOT 17 (44.90 -> 47.80s): Close-up realization ("I knew I couldn't stop the disaster alone...")
    if (t < 47.80) {
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(appBusX, 0.06, 2.0, 0, "huh");
      milo.rig.root.position.set(appBusX + 1.2, 0.84, 2.0);
      milo.rig.root.rotation.set(0, -Math.PI * 0.45, 0);
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, t >= 46.2 ? "surprise" : "sad", this.wordFor("milo", t), 0.2);
      const u = smooth(t, 44.90, 47.80);
      setCamLook(this.bridgeCam, lerp3([appBusX - 1.5, 2.84, 2.0], [appBusX - 0.65, 2.85, 2.0], u), [appBusX + 1.2, 2.82, 2.0], 42);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 18 (47.80 -> 49.10s): Quick Montage ("Everyone else could rewind.") — 4 fast student cuts w/ blue rewind trails!
    if (t < 49.10) {
      this.town.setMood(this.townScene, renderer, "sunset", 0);
      const { ben, amy, friend2, friend3, studentF, studentG, townF } = this.townActors;
      this.townBus.root.position.set(18.0, 0.02, 2.25);
      for (const o of [studentG, townF, studentF]) o.rig.root.visible = false;
      const subs: Array<[V2ActorInst, number, number]> = [
        [ben, -2.0, 6.2], [friend2, 2.5, 6.2], [friend3, -2.0, -5.0], [amy, 2.5, -5.0],
      ];
      const idx = Math.min(3, Math.floor(((t - 47.80) / 1.30) * 4));
      for (let i = 0; i < 4; i++) {
        const [inst, sx, sz] = subs[i];
        inst.rig.root.visible = i === idx;
        inst.rig.root.position.set(sx, 0.08, sz);
        inst.rig.root.rotation.y = sz > 0 ? Math.PI : 0;
        applyBodyPose(inst.rig, "walk", 48.0 - t, 0.2);
        updateBlenderHDFace(inst.face, t, "surprise", null, inst.seed);
      }
      const [cur, cx, cz] = subs[idx];
      updateRewindTrailRig(this.townRewindA, t, true, cx, 0.1, cz, "#38c8ff");
      this.townRewindB.group.visible = false;
      setCamLook(this.townCam, [cx, 1.95, cz + (cz > 0 ? -2.4 : 2.4)], [cx, 1.75, cz], 40);
      renderer.toneMappingExposure = 1.24;
      return { scene: this.townScene, cam: this.townCam };
    }

    // SHOT 19 (49.10 -> 52.00s): Low-angle medium shot shouting ("When I say NOW, rewind and run!")
    if (t < 52.00) {
      this.bridgeCtl.setCollapseState({ crack1Scale: 0, crack2Scale: 0, spanDrops: [0, 0, 0, 0], spanTilts: [0, 0, 0, 0], frontRailBroken: false });
      placePassengersInBus(appBusX, 0.06, 2.0, 0, "huh");
      milo.rig.root.position.set(appBusX + 1.2, 0.84, 2.0);
      milo.rig.root.rotation.set(0, -Math.PI * 0.5, 0);
      applyBodyPose(milo.rig, "talk", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "angry", this.wordFor("milo", t), 0.2);
      const u = smooth(t, 49.10, 52.00);
      setCamLook(this.bridgeCam, lerp3([appBusX - 1.4, 2.38, 2.0], [appBusX - 0.6, 2.58, 2.0], u), [appBusX + 1.2, 2.78, 2.0], 46);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 20 (52.00 -> 54.15s): Close-up concentrating ("Nobody understood, but I kept watching the future.")
    if (t < 54.15) {
      placePassengersInBus(appBusX, 0.06, 2.0, 0, "nervous");
      milo.rig.root.position.set(appBusX + 1.4, 0.84, 2.0);
      milo.rig.root.rotation.set(0, Math.PI * 0.5, 0);
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
      setCamLook(this.bridgeCam, [appBusX + 3.5, 2.86, 2.0], [appBusX + 1.4, 2.84, 2.0], 40);
      renderer.toneMappingExposure = 1.12;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 21 (54.15 -> 58.15s): POV shot ("I saw the first crack appear. Then the second.")
    if (t < 58.15) {
      const c1 = smooth(t, 54.70, 55.65);
      const c2 = smooth(t, 56.15, 57.15);
      this.bridgeCtl.setCollapseState({
        crack1Scale: c1, crack2Scale: c2,
        spanDrops: [0, c1 * 0.08, c2 * 0.12, 0],
        spanTilts: [0, -0.02 * c1, 0.03 * c2, 0],
        frontRailBroken: false,
      });
      placePassengersInBus(appBusX, 0.06, 2.0, 0, "nervous");
      milo.rig.root.visible = false;
      const u = smooth(t, 54.15, 58.15);
      setCamLook(this.bridgeCam, lerp3([-4.8, 2.5, 0.0], [-0.5, 2.35, 0.0], u), [2.5, 0.05, 0.0], 46);
      renderer.toneMappingExposure = 1.06;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 22 (58.15 -> 61.20s): Extreme CU Countdown ("Three, two, one. NOW!")
    if (t < 61.20) {
      this.cuMilo.rig.root.position.set(0, 0, 0);
      this.cuMilo.rig.root.rotation.y = 0;
      applyBodyPose(this.cuMilo.rig, "reach", t, 0.2, true);
      updateBlenderHDFace(this.cuMilo.face, t, t >= 60.4 ? "angry" : "shocked", this.wordFor("milo", t), 0.2);
      const shk = t >= 60.4 ? Math.sin(t * 50) * 0.08 : 0;
      setCamLook(this.cuCam, [shk, 1.98 + shk * 0.5, 1.85], [0.0, 1.96, 0.0], 38);
      renderer.toneMappingExposure = t >= 60.4 ? 1.38 : 1.12;
      return { scene: this.cuScene, cam: this.cuCam };
    }

    // SHOT 23 (61.20 -> 64.90s): Wide side shot ("Everyone rewound 10 seconds and jumped off the bus toward the roadside!")
    if (t < 64.90) {
      this.bridgeCtl.setCollapseState({ crack1Scale: 1, crack2Scale: 1, spanDrops: [0, 0.14, 0.18, 0], spanTilts: [0, -0.02, 0.03, 0], frontRailBroken: false });
      const rewPhase = t < 62.65;
      const rewU = smooth(t, 61.20, 62.65);
      // Bus rewinds cleanly back onto safe West approach (`X = -7.2 -> -18.0`)!
      const bX = rewPhase ? THREE.MathUtils.lerp(-7.2, -18.0, rewU) : -18.0;
      this.bridgeBus.root.position.set(bX, 0.06, 2.0);
      this.bridgeBus.root.rotation.set(0, 0, 0);
      this.bridgeBus.setWheelsSpin(bX);

      if (rewPhase) {
        updateRewindTrailRig(this.brRewindA, t, true, bX + 2.0, 0.5, 2.0, "#38c8ff");
        updateRewindTrailRig(this.brRewindB, t, true, bX - 1.5, 0.5, 2.0, "#38c8ff");
        for (const [inst, offX, offZ] of [
          [driver, 3.45, -0.78], [ben, 1.65, 0.8], [studentF, 0.15, -0.8],
          [friend2, -1.35, 0.8], [amy, -1.35, -0.8], [littleGirl, 0.15, 0.8], [milo, 1.2, 0.0],
        ] as Array<[V2ActorInst, number, number]>) {
          inst.rig.root.position.set(bX + offX, 0.84, 2.0 + offZ);
          inst.rig.root.rotation.y = Math.PI * 0.5;
          applyBodyPose(inst.rig, "sit", t, inst.seed);
          updateBlenderHDFace(inst.face, t, "surprise", null, inst.seed);
        }
      } else {
        // Evacuate cleanly out doorway (X = bX + 3.7, Z = 3.5 -> spread safely along West roadside shoulder Z = +5.2..+7.4)!
        const evU = smooth(t, 62.65, 64.90);
        const evacSpecs: Array<[V2ActorInst, [number, number, number], [number, number, number]]> = [
          [driver,     [-14.2, 0.78, 3.3], [-16.0, 0.08, 6.2]],
          [ben,        [-14.8, 0.78, 3.2], [-18.5, 0.08, 5.8]],
          [studentF,   [-14.4, 0.78, 3.4], [-21.0, 0.08, 6.6]],
          [friend2,    [-15.2, 0.78, 3.3], [-23.5, 0.08, 5.5]],
          [amy,        [-14.6, 0.78, 3.4], [-25.5, 0.08, 6.4]],
          [littleGirl, [-14.0, 0.78, 3.2], [-17.2, 0.08, 5.1]],
          [milo,       [-13.8, 0.78, 3.3], [-15.2, 0.08, 5.0]],
        ];
        for (const [inst, sPos, ePos] of evacSpecs) {
          moveActorForward(inst.rig, evU, 0.0, 1.0, sPos, ePos);
          applyBodyPose(inst.rig, "run", t, inst.seed);
          updateBlenderHDFace(inst.face, t, "shocked", null, inst.seed);
        }
      }
      setCamLook(this.bridgeCam, [-24.5, 3.6, 12.2], [-18.2, 1.5, 4.8], 54);
      renderer.toneMappingExposure = rewPhase ? 1.25 : 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // Empty rolling bus keeps rolling onto collapsing bridge during Shots 24..25 (`-18 -> -1.5 -> river`)!
    // SHOT 24 (64.90 -> 69.05s): Tracking shot ("I used my future vision to find the safest path and ran with them.")
    if (t < 69.05) {
      const rU = smooth(t, 64.90, 69.05);
      const runBusX = THREE.MathUtils.lerp(-18.0, -5.5, rU);
      this.bridgeBus.root.position.set(runBusX, 0.06, 2.0);
      this.bridgeBus.setWheelsSpin(runBusX);
      this.bridgeCtl.setCollapseState({ crack1Scale: 1, crack2Scale: 1, spanDrops: [0, 0.2, 0.25, 0], spanTilts: [0, -0.04, 0.04, 0], frontRailBroken: false });

      // Glowing safe-path chevrons right beneath Milo on camera-facing roadside lane Z=6.8!
      for (let i = 0; i < this.safeChevrons.length; i++) {
        const ch = this.safeChevrons[i];
        ch.visible = true;
        ch.position.set(-15.5 - i * 1.9, 0.16, 6.8 + (i % 2) * 0.15);
        ch.rotation.z = Math.PI * 0.5 + Math.sin(t * 6 + i) * 0.04;
      }

      const runners: Array<[V2ActorInst, [number, number, number], [number, number, number]]> = [
        [milo,       [-15.0, 0.08, 6.8], [-24.0, 0.08, 6.8]],
        [littleGirl, [-16.8, 0.08, 5.4], [-25.5, 0.08, 5.4]],
        [driver,     [-14.2, 0.08, 5.0], [-22.2, 0.08, 5.0]],
        [ben,        [-18.5, 0.08, 6.0], [-27.2, 0.08, 6.0]],
        [studentF,   [-20.5, 0.08, 5.1], [-28.8, 0.08, 5.1]],
        [friend2,    [-22.5, 0.08, 6.0], [-30.6, 0.08, 6.0]],
        [amy,        [-24.2, 0.08, 5.0], [-32.0, 0.08, 5.0]],
      ];
      for (const [inst, sPos, ePos] of runners) {
        moveActorForward(inst.rig, rU, 0.0, 1.0, sPos, ePos);
        applyBodyPose(inst.rig, "run", t, inst.seed);
        updateBlenderHDFace(inst.face, t, inst === milo ? "nervous" : "shocked", inst === milo ? this.wordFor("milo", t) : null, inst.seed);
      }
      const mx = milo.rig.root.position.x;
      setCamLook(this.bridgeCam, [mx - 5.2, 2.85, 10.8], [mx + 1.2, 1.45, 5.8], 52);
      renderer.toneMappingExposure = 1.10;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 25 (69.05 -> 72.50s): Wide cinematic shot ("Seconds later, the bridge collapsed, and the empty bus fell into the river.")
    if (t < 72.50) {
      const colU = smooth(t, 69.05, 72.20);
      const busFallU = smooth(t, 70.10, 72.10);
      const busX = THREE.MathUtils.lerp(-5.5, 0.6, smooth(t, 69.05, 70.60));
      const busY = THREE.MathUtils.lerp(0.06, -8.8, busFallU * busFallU);
      const pitchZ = -busFallU * 0.92;
      this.bridgeBus.root.position.set(busX, busY, 1.8);
      this.bridgeBus.root.rotation.set(0, 0, pitchZ);
      this.bridgeCtl.setCollapseState({
        crack1Scale: 1, crack2Scale: 1,
        spanDrops: [colU * 1.4, colU * 7.8, colU * 8.4, colU * 1.8],
        spanTilts: [0.16 * colU, -0.58 * colU, 0.62 * colU, -0.18 * colU],
        frontRailBroken: colU > 0.25,
      });
      const dtC = t - 69.15;
      for (const bc of this.bridgeChunks) {
        bc.mesh.visible = true;
        bc.mesh.position.set(bc.x0 + bc.vx * dtC, -0.2 + bc.vy * dtC - 4.9 * dtC * dtC, bc.z0 + bc.vz * dtC);
      }
      updateRiverSplashRig(this.brSplash, t - 71.35, [0.6, -7.2, 1.8]);

      // Keep survivors visible back on West approach (`-22..-26`) watching!
      for (const [inst, px, pz] of [
        [milo, -19.5, 5.2], [littleGirl, -21.2, 5.4], [ben, -22.8, 6.1], [driver, -20.5, 6.7],
        [studentF, -24.5, 5.8], [friend2, -26.2, 6.5], [amy, -25.0, 5.0],
      ] as Array<[V2ActorInst, number, number]>) {
        inst.rig.root.position.set(px, 0.08, pz);
        inst.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(inst.rig, "idle", t, inst.seed);
      }
      const shk = Math.sin(t * 34) * (0.14 * (1 - colU * 0.4));
      setCamLook(this.bridgeCam, [-15.5 + shk, 5.8 + shk * 0.5, 15.2], [0.5, -3.2 * colU, 1.2], 58);
      renderer.toneMappingExposure = 1.08;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // Bridge stays collapsed (`River aftermath`) for Shots 26..30!
    this.bridgeCtl.setCollapseState({
      crack1Scale: 1, crack2Scale: 1,
      spanDrops: [1.4, 7.8, 8.4, 1.8],
      spanTilts: [0.16, -0.58, 0.62, -0.18],
      frontRailBroken: true,
    });
    this.bridgeBus.root.position.set(0.6, -9.2, 1.8);
    this.bridgeBus.root.rotation.set(0, 0, -0.92);

    // Clear survivor standing layout on West roadside shoulder (`Z = 5.2..7.2`, >= 1.6m apart!)
    const placeSafeGroup = (miloLook: number) => {
      driver.rig.root.position.set(-24.2, 0.08, 5.9);
      driver.rig.root.rotation.y = miloLook * 0.3;
      applyBodyPose(driver.rig, "idle", t, 0.6);
      updateBlenderHDFace(driver.face, t, "smile", null, 0.6);

      ben.rig.root.position.set(-22.8, 0.08, 6.4);
      ben.rig.root.rotation.y = 0.25;
      applyBodyPose(ben.rig, "idle", t, 1.3);
      updateBlenderHDFace(ben.face, t, "friendly", null, 1.3);

      amy.rig.root.position.set(-25.8, 0.08, 6.4);
      amy.rig.root.rotation.y = 0.45;
      applyBodyPose(amy.rig, "idle", t, 2.5);
      updateBlenderHDFace(amy.face, t, "smile", null, 2.5);

      studentF.rig.root.position.set(-18.2, 0.08, 6.5);
      studentF.rig.root.rotation.y = -0.55;
      applyBodyPose(studentF.rig, "idle", t, 3.7);
      updateBlenderHDFace(studentF.face, t, "glee", null, 3.7);

      friend2.rig.root.position.set(-23.2, 0.08, 7.2);
      friend2.rig.root.rotation.y = -0.25;
      applyBodyPose(friend2.rig, "idle", t, 4.9);
      updateBlenderHDFace(friend2.face, t, "friendly", null, 4.9);
    };

    // SHOT 26 (72.50 -> 75.05s): Wide group shot ("Everyone stood there in silence. We had all survived.")
    if (t < 75.05) {
      placeSafeGroup(1.0);
      milo.rig.root.position.set(-19.5, 0.08, 5.2);
      milo.rig.root.rotation.y = Math.PI * 0.5;
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, "huh", null, 0.2);

      littleGirl.rig.root.position.set(-21.2, 0.08, 5.4);
      littleGirl.rig.root.rotation.y = Math.PI * 0.45;
      applyBodyPose(littleGirl.rig, "idle", t, 5.8);
      updateBlenderHDFace(littleGirl.face, t, "surprise", null, 5.8);
      setCamLook(this.bridgeCam, [-21.8, 2.75, 13.6], [-21.6, 1.50, 5.8], 52);
      renderer.toneMappingExposure = 1.06;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 27 (75.05 -> 77.35s): Medium shot ("Then a little girl ran toward me and hugged me.")
    if (t < 77.35) {
      placeSafeGroup(0.0);
      milo.rig.root.position.set(-19.5, 0.08, 5.2);
      milo.rig.root.rotation.y = -Math.PI * 0.45;
      applyBodyPose(milo.rig, "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, t >= 76.4 ? "smile" : "surprise", null, 0.2);

      const hugU = smooth(t, 75.05, 76.55);
      // Little girl runs smoothly from [-22.6, 5.2] right up beside Milo [-20.45, 5.2] (zero mesh interpenetration!) and reaches arms in hug!
      littleGirl.rig.root.position.set(THREE.MathUtils.lerp(-22.6, -20.48, hugU), 0.08, 5.2);
      littleGirl.rig.root.rotation.y = Math.PI * 0.5;
      applyBodyPose(littleGirl.rig, hugU >= 0.85 ? "reach" : "run", t, 5.8);
      updateBlenderHDFace(littleGirl.face, t, "glee", null, 5.8);
      setCamLook(this.bridgeCam, [-19.8, 1.85, 8.8], [-20.2, 1.52, 5.2], 44);
      renderer.toneMappingExposure = 1.12;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 28 (77.35 -> 79.10s): Close-up on Little Girl ("She said, 'You saved us!'")
    if (t < 79.10) {
      placeSafeGroup(0.0);
      milo.rig.root.position.set(-19.5, 0.08, 5.2);
      milo.rig.root.rotation.y = -Math.PI * 0.45;
      littleGirl.rig.root.position.set(-20.48, 0.08, 5.2);
      littleGirl.rig.root.rotation.y = Math.PI * 0.35;
      applyBodyPose(littleGirl.rig, "talk", t, 5.8, true);
      updateBlenderHDFace(littleGirl.face, t, "glee", this.wordFor("littleGirl", t), 5.8);
      setCamLook(this.bridgeCam, [-19.55, 1.65, 7.15], [-20.48, 1.52, 5.2], 36);
      renderer.toneMappingExposure = 1.16;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 29 (79.10 -> 81.20s): Close-up on Milo ("For the first time, I didn't feel different.")
    if (t < 81.20) {
      placeSafeGroup(0.0);
      milo.rig.root.position.set(-19.5, 0.08, 5.2);
      milo.rig.root.rotation.y = -0.15;
      applyBodyPose(milo.rig, "idle", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "smile", this.wordFor("milo", t), 0.2);
      littleGirl.rig.root.position.set(-20.6, 0.08, 5.4);
      littleGirl.rig.root.rotation.y = 0.2;
      applyBodyPose(littleGirl.rig, "idle", t, 5.8);
      setCamLook(this.bridgeCam, [-19.4, 2.02, 7.65], [-19.5, 1.92, 5.2], 36);
      renderer.toneMappingExposure = 1.18;
      return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
    }

    // SHOT 30 (81.20 -> 88.78s): Wide golden finale pull-away ("Sometimes, seeing what's coming is enough.")
    placeSafeGroup(0.0);
    milo.rig.root.position.set(-19.8, 0.08, 5.3);
    milo.rig.root.rotation.y = 0.0;
    applyBodyPose(milo.rig, "idle", t, 0.2, true);
    updateBlenderHDFace(milo.face, t, "glee", this.wordFor("milo", t), 0.2);

    littleGirl.rig.root.position.set(-21.1, 0.08, 5.5);
    littleGirl.rig.root.rotation.y = 0.1;
    applyBodyPose(littleGirl.rig, "idle", t, 5.8);
    updateBlenderHDFace(littleGirl.face, t, "glee", null, 5.8);

    const pullU = smooth(t, 81.20, 88.20);
    setCamLook(
      this.bridgeCam,
      lerp3([-20.8, 2.40, 10.2], [-22.5, 4.5, 16.2], pullU),
      lerp3([-20.6, 1.72, 5.6], [-20.5, 1.65, 5.6], pullU),
      THREE.MathUtils.lerp(48, 56, pullU),
    );
    renderer.toneMappingExposure = 1.18;
    return { scene: this.bridgeCtl.scene, cam: this.bridgeCam };
  }
}
