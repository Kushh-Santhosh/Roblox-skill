import * as THREE from "three";
import { applyBodyPose, bindR15Rig, moveActorForward, type R15Rig } from "./characterAnim";
import {
  updateBlenderHDFace,
  type HDFaceMood,
  type WordCue,
} from "./comicFace2D";
import {
  createHeroWaterDroplet,
  createMacroEyeRig,
  createPaperStormRig,
  createPartyBunting,
  updateMacroEye,
  updatePaperStormRig,
  type MacroEyeRig,
  type PaperStormRig,
} from "./macroEffectsV2";
import { buildMasterTown, type MasterTownHandle } from "./masterTown";
import {
  buildBeachStageV2,
  buildClassroomStageV2,
  createAssetVaultV2,
  makeColoredUmbrella,
  setupHeroApartmentV2,
  spawnV2Actor,
  type AssetVaultV2,
  type V2ActorInst,
} from "./reel001Envs";
import {
  animateBirdWings,
  createRainSystem,
  createSnowSystem,
  makePosterBoardMesh,
  updateRainSystem,
  updateSnowSystem,
  type RainSystem,
  type SnowSystem,
} from "./weatherAndProps";

export type TranscriptWord = { word: string; start: number; end: number };

function setCamLook(
  cam: THREE.PerspectiveCamera,
  pos: [number, number, number],
  tgt: [number, number, number],
  fov = 42,
  roll = 0,
) {
  cam.position.set(...pos);
  cam.lookAt(...tgt);
  if (Math.abs(roll) > 0.0001) cam.rotateZ(roll);
  if (Math.abs(cam.fov - fov) > 0.05) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

function lerp3(a: [number, number, number], b: [number, number, number], u: number): [number, number, number] {
  const k = THREE.MathUtils.clamp(u, 0, 1);
  return [THREE.MathUtils.lerp(a[0], b[0], k), THREE.MathUtils.lerp(a[1], b[1], k), THREE.MathUtils.lerp(a[2], b[2], k)];
}

function smooth(t: number, t0: number, t1: number): number {
  const x = THREE.MathUtils.clamp((t - t0) / Math.max(0.001, t1 - t0), 0, 1);
  return x * x * (3 - 2 * x);
}

function attachToHand(rig: R15Rig, side: "L" | "R", obj: THREE.Object3D, ofs: [number, number, number], rot: [number, number, number] = [0, 0, 0]) {
  const h = side === "R" ? rig.handR : rig.handL;
  if (!h) return;
  obj.position.set(...ofs);
  obj.rotation.set(...rot);
  h.add(obj);
}

/**
 * Assigns each spoken transcript word to the exact speaker + facial mood so lips & expressions match 100%.
 */
function buildWordCues(words: TranscriptWord[]): WordCue[] {
  return words.map((w) => {
    const t = w.start;
    let speaker = "milo";
    let mood: HDFaceMood = "friendly";
    if (t >= 31.3 && t <= 34.2) {
      speaker = "grandpa";
      mood = "crying";
    } else if (t >= 60.2 && t <= 66.2) {
      speaker = "mom";
      mood = "angry";
    } else if (t >= 79.0 && t <= 81.5) {
      speaker = "lucy";
      mood = "crying";
    } else if (t >= 89.8 && t <= 96.5) {
      speaker = "grandpa";
      mood = "crying";
    } else if (t >= 38.6 && t <= 42.3) {
      speaker = "milo";
      mood = "glee";
    } else if (t >= 72.2 && t <= 78.6) {
      speaker = "milo";
      mood = "crying";
    } else if (t >= 85.8 && t <= 89.6) {
      speaker = "milo";
      mood = t > 88.2 ? "surprise" : "crying";
    } else if (t >= 98.5 && t <= 103.0) {
      speaker = "milo";
      mood = "crying";
    }
    return { word: w.word, start: w.start, end: w.end, speaker, mood };
  });
}

export class Video001DirectorV2 {
  ready = false;
  private vault!: AssetVaultV2;
  private wordCues: WordCue[] = [];

  // 1) Macro Eye Stage (`0..2.75s` & `115.6..119.5s`)
  private eyeScene = new THREE.Scene();
  private eyeCam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 20);
  private macroEye!: MacroEyeRig;

  // 2) Master Town Stage (`Rain Opening`, `Sunset Street`, `Bus/Candy Search`, `Apartment`, `Paper Storm`, `Empty Chair`)
  private townScene = new THREE.Scene();
  private townCam = new THREE.PerspectiveCamera(44, 720 / 1280, 0.08, 320);
  private town!: MasterTownHandle;
  private aptCtl!: Awaited<ReturnType<typeof setupHeroApartmentV2>>;
  private busInterior!: THREE.Object3D;
  private rainSys!: RainSystem;
  private heroDrop!: THREE.Group;
  private bunting!: THREE.Group;
  private paperStorm!: PaperStormRig;
  private townPigeon!: THREE.Object3D;
  private skyBirds: THREE.Object3D[] = [];
  private townActors: Record<string, V2ActorInst> = {};
  private townProps: Record<string, THREE.Object3D> = {};

  // 3) Classroom Stage (`10.6..14.0s`)
  private clsScene!: THREE.Scene;
  private clsCam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.08, 80);
  private clsActors: Record<string, V2ActorInst> = {};
  private clsScale = 1.42;

  // 4) Ocean Beach & Snowy Lake Stage (`14.0..34.6s` & `85.5..97.2s`)
  private beachCtl!: Awaited<ReturnType<typeof buildBeachStageV2>>;
  private beachCam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.08, 220);
  private snowSys!: SnowSystem;
  private beachActors: Record<string, V2ActorInst> = {};
  private sandFry!: THREE.Object3D;
  private stolenChips!: THREE.Object3D;
  private benchChips!: THREE.Object3D;
  private miloChips!: THREE.Object3D;
  private gmaBenchChips!: THREE.Object3D;
  private beachGull!: THREE.Object3D;
  private winterSparrow!: THREE.Object3D;
  private sparrowBeakFry!: THREE.Object3D;

  async init(baseUrl: string, renderer: THREE.WebGLRenderer, words: TranscriptWord[]) {
    this.wordCues = buildWordCues(words);
    this.vault = await createAssetVaultV2(baseUrl, renderer);

    // ---- Stage 1: Macro Eye ----
    this.eyeScene.background = new THREE.Color("#e8b494");
    this.macroEye = createMacroEyeRig();
    this.eyeScene.add(this.macroEye.group);

    // ---- Stage 2: Master Town + Hero Apartment + Bus + Rain + Bunting + Paper Storm ----
    const [
      townHandle,
      aptCtl,
      busInt,
      umbBase,
      pigeonGlb,
      sparrowGlb,
      miloT,
      lucyT,
      momT,
      girlSoup,
      townF,
      cafeW,
      friend2,
      studentG,
      studentF,
      gpaT,
      amyT,
    ] = await Promise.all([
      buildMasterTown(this.townScene, baseUrl, renderer, "rain", { reserveHeroLot: true }),
      setupHeroApartmentV2(this.townScene, this.vault),
      this.vault.loadGlb("v2/props/bus_interior_v2.glb"),
      this.vault.loadGlb("v2/props/umbrella_real.glb"),
      this.vault.loadGlb("v2/chars/pigeon_blender.glb"),
      this.vault.loadGlb("v2/chars/white_sparrow_blender.glb"),
      spawnV2Actor(this.townScene, this.vault, "milo", "T_Milo", 0.2),
      spawnV2Actor(this.townScene, this.vault, "lucy", "T_Lucy", 1.1),
      spawnV2Actor(this.townScene, this.vault, "mom", "T_Mom", 2.3),
      spawnV2Actor(this.townScene, this.vault, "girl_soup", "T_GirlSoup", 3.4),
      spawnV2Actor(this.townScene, this.vault, "town_f", "T_TownF", 4.5),
      spawnV2Actor(this.townScene, this.vault, "cafe_worker", "T_CafeW", 5.6),
      spawnV2Actor(this.townScene, this.vault, "friend2", "T_Friend2", 6.7),
      spawnV2Actor(this.townScene, this.vault, "student_g", "T_StudentG", 7.8),
      spawnV2Actor(this.townScene, this.vault, "student_f", "T_StudentF", 8.9),
      spawnV2Actor(this.townScene, this.vault, "grandpa", "T_Grandpa", 9.5),
      spawnV2Actor(this.townScene, this.vault, "amy", "T_Amy", 10.3),
    ]);
    this.town = townHandle;
    this.aptCtl = aptCtl;

    // Position see-through school bus in east lane (`X = +16.5, Z = +2.25`)
    this.busInterior = busInt;
    this.busInterior.position.set(16.5, 0.0, 2.25);
    this.busInterior.scale.set(1.06, 1.24, 1.06);
    this.townScene.add(this.busInterior);

    this.rainSys = createRainSystem();
    this.rainSys.heroDrop.visible = false; // replaced with upgraded HeroWaterDroplet w/ reflection!
    this.townScene.add(this.rainSys.group);

    this.heroDrop = createHeroWaterDroplet();
    this.townScene.add(this.heroDrop);

    this.bunting = createPartyBunting();
    this.townScene.add(this.bunting);

    this.paperStorm = createPaperStormRig();
    this.townScene.add(this.paperStorm.group);

    this.townPigeon = pigeonGlb;
    this.townPigeon.scale.setScalar(0.46);
    this.townScene.add(this.townPigeon);

    for (let i = 0; i < 3; i++) {
      const b = sparrowGlb.clone(true);
      b.scale.setScalar(0.44);
      this.townScene.add(b);
      this.skyBirds.push(b);
    }

    // Recolored Sketchfab Umbrellas attached cleanly to Rain Crowd hands!
    const umbRed = makeColoredUmbrella(umbBase, "#c83232");
    const umbBlue = makeColoredUmbrella(umbBase, "#265ca8");
    const umbYellow = makeColoredUmbrella(umbBase, "#eab832");
    attachToHand(townF.rig, "R", umbRed, [0, -0.05, 0.05], [-0.25, 0, 0]);
    attachToHand(cafeW.rig, "R", umbBlue, [0, -0.05, 0.05], [-0.22, 0, 0]);
    attachToHand(studentG.rig, "R", umbYellow, [0, -0.05, 0.05], [-0.20, 0, 0]);

    // Poster Sign Boards (`Lucy` upstairs & `Milo` kneeling climax)
    const signUpHere = makePosterBoardMesh("UP HERE,", "LOUD BOY!", true, false, 0.85);
    const signLookUp = makePosterBoardMesh("LOOK UP!!!", "", true, false, 0.85);
    const signSoup = makePosterBoardMesh("I LIKE SOUP", "TOO!", false, true, 0.86);
    const signHiMilo = makePosterBoardMesh("HI MILO!", "I'M LUCY", false, true, 0.86);
    const signRightHere = makePosterBoardMesh("I'M RIGHT", "HERE", false, true, 0.86);
    const signSorry = makePosterBoardMesh("SORRY I", "COULDN'T", false, true, 0.72);
    // Custom second line for sorry note (`SORRY I / COULDN'T COME DOWN.`) via crisp replacement canvas
    {
      const sorryC = document.createElement("canvas");
      sorryC.width = 512; sorryC.height = 320;
      const sctx = sorryC.getContext("2d")!;
      sctx.fillStyle = "#faf8f4"; sctx.fillRect(0, 0, 512, 320);
      sctx.strokeStyle = "#d8d4cb"; sctx.lineWidth = 10; sctx.strokeRect(8, 8, 496, 304);
      sctx.fillStyle = "#16181e"; sctx.textAlign = "center"; sctx.textBaseline = "middle";
      sctx.font = "900 48px 'Arial Black', sans-serif";
      sctx.fillText("SORRY I", 256, 110);
      sctx.fillText("COULDN'T", 256, 168);
      sctx.fillText("COME DOWN.", 244, 228);
      sctx.fillStyle = "#e02828";
      sctx.beginPath(); sctx.moveTo(445, 250);
      sctx.bezierCurveTo(415, 225, 425, 200, 445, 215);
      sctx.bezierCurveTo(465, 200, 475, 225, 445, 250);
      sctx.fill();
      const sTex = new THREE.CanvasTexture(sorryC);
      sTex.colorSpace = THREE.SRGBColorSpace;
      signSorry.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).map = sTex;
        }
      });
    }

    for (const sb of [signUpHere, signLookUp, signSoup, signHiMilo, signRightHere, signSorry]) {
      this.townScene.add(sb);
    }

    // Small Red Marker Cylinder for Lucy's right hand during sketching shots (`48.6..56.5s`)
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: "#d8262c", roughness: 0.35 }),
    );
    attachToHand(lucyT.rig, "R", marker, [0, -0.1, -0.05], [Math.PI * 0.4, 0, 0]);

    this.townActors = {
      milo: miloT, lucy: lucyT, mom: momT, girl_soup: girlSoup, town_f: townF,
      cafe_worker: cafeW, friend2, student_g: studentG, student_f: studentF, grandpa: gpaT, amy: amyT,
    };
    this.townProps = {
      umbRed, umbBlue, umbYellow,
      signUpHere, signLookUp, signSoup, signHiMilo, signRightHere, signSorry, marker,
    };

    // ---- Stage 3: Classroom (`10.6..14.0s`) ----
    const cls = await buildClassroomStageV2(this.vault);
    this.clsScene = cls.scene;
    this.clsScale = cls.S;
    const [clsTeacher, clsBen, clsAmy, clsStdF, clsStdG] = await Promise.all([
      spawnV2Actor(this.clsScene, this.vault, "teacher", "C_Teacher", 0.5),
      spawnV2Actor(this.clsScene, this.vault, "ben", "C_Ben", 1.2),
      spawnV2Actor(this.clsScene, this.vault, "amy", "C_Amy", 2.4),
      spawnV2Actor(this.clsScene, this.vault, "student_f", "C_StdF", 3.1),
      spawnV2Actor(this.clsScene, this.vault, "student_g", "C_StdG", 4.2),
    ]);
    this.clsActors = { teacher: clsTeacher, ben: clsBen, amy: clsAmy, student_f: clsStdF, student_g: clsStdG };

    // ---- Stage 4: Beach & Winter Lake (`14.0..34.6s` & `85.5..97.2s`) ----
    this.beachCtl = await buildBeachStageV2(this.vault);
    const bScene = this.beachCtl.scene;
    this.snowSys = createSnowSystem();
    bScene.add(this.snowSys.group);

    const [
      bGpa, bGma, bMilo, bOnlooker, bGpaSteal, chipsA, chipsB, chipsC, chipsD, frySingleA, frySingleB, gullGlb, sparrowWGlb,
    ] = await Promise.all([
      spawnV2Actor(bScene, this.vault, "grandpa", "B_Grandpa", 0.4),
      spawnV2Actor(bScene, this.vault, "grandmother", "B_Grandma", 1.5),
      spawnV2Actor(bScene, this.vault, "milo", "B_Milo", 2.2),
      spawnV2Actor(bScene, this.vault, "friend3", "B_Onlooker", 3.3),
      spawnV2Actor(bScene, this.vault, "grandpa", "B_Grandpa2", 4.1),
      this.vault.loadGlb("v2/chars/chips_cone_v2.glb"),
      this.vault.loadGlb("v2/chars/chips_cone_v2.glb"),
      this.vault.loadGlb("v2/chars/chips_cone_v2.glb"),
      this.vault.loadGlb("v2/chars/chips_cone_v2.glb"),
      this.vault.loadGlb("v2/chars/fry_single_v2.glb"),
      this.vault.loadGlb("v2/chars/fry_single_v2.glb"),
      this.vault.loadGlb("v2/chars/seagull_blender.glb"),
      this.vault.loadGlb("v2/chars/white_sparrow_blender.glb"),
    ]);
    this.beachActors = { grandpa: bGpa, grandma: bGma, milo: bMilo, onlooker: bOnlooker, gpa2: bGpaSteal };
    this.beachActors.gpa2.rig.root.visible = false;

    this.sandFry = frySingleA;
    this.sandFry.scale.setScalar(1.3);
    bScene.add(this.sandFry);

    this.stolenChips = chipsA;
    this.stolenChips.scale.setScalar(1.35);
    bScene.add(this.stolenChips);

    this.benchChips = chipsB;
    this.benchChips.scale.setScalar(1.4);
    bScene.add(this.benchChips);

    this.miloChips = chipsC;
    this.miloChips.scale.setScalar(1.3);
    bScene.add(this.miloChips);

    this.gmaBenchChips = chipsD;
    this.gmaBenchChips.scale.setScalar(1.3);
    bScene.add(this.gmaBenchChips);

    this.beachGull = gullGlb;
    this.beachGull.scale.setScalar(0.42);
    bScene.add(this.beachGull);

    this.winterSparrow = sparrowWGlb;
    this.winterSparrow.scale.setScalar(0.44);
    bScene.add(this.winterSparrow);

    this.sparrowBeakFry = frySingleB;
    this.sparrowBeakFry.scale.setScalar(1.65);
    this.winterSparrow.traverse((o) => {
      if (o.name.includes("_HeadJ")) {
        // Blender -Y_beak maps to Three.js +Z inside HeadJ!
        this.sparrowBeakFry.position.set(0, -0.02, 0.24);
        this.sparrowBeakFry.rotation.set(0.15, 0.22, 0);
        o.add(this.sparrowBeakFry);
      }
    });

    this.ready = true;
  }

  private wordFor(speaker: string, t: number): WordCue | null {
    return this.wordCues.find((w) => w.speaker === speaker && t >= w.start && t <= w.end + 0.08) ?? null;
  }

  renderAtTime(renderer: THREE.WebGLRenderer, t: number): { scene: THREE.Scene; cam: THREE.PerspectiveCamera } {
    // ======== BLOCK 1: MACRO EYE OPENING (0.00 -> 2.75s) & CLOSING FINALE (115.60 -> 119.50s) ========
    if (t < 2.75 || t >= 115.60) {
      const isFin = t >= 115.60;
      updateMacroEye(this.macroEye, t, isFin);
      const u = isFin ? smooth(t, 115.60, 119.0) : smooth(t, 0.0, 2.75);
      const zCam = isFin ? THREE.MathUtils.lerp(1.52, 1.38, u) : THREE.MathUtils.lerp(1.62, 1.48, u);
      setCamLook(this.eyeCam, [0, 0, zCam], [0, 0, 0], 42);
      renderer.toneMappingExposure = 1.02;
      return { scene: this.eyeScene, cam: this.eyeCam };
    }

    // ======== BLOCK 2: MATH CLASSROOM (10.60 -> 14.00s) ========
    if (t >= 10.60 && t < 14.00) {
      const S = this.clsScale;
      const { teacher, ben, amy, student_f, student_g } = this.clsActors;
      // Teacher standing in front of Chalkboard (`blackboard Z = -7.73 * S`)
      teacher.rig.root.position.set(0.55 * S, 0, -6.2 * S);
      teacher.rig.root.rotation.y = 0;
      applyBodyPose(teacher.rig, "talk", t, 0.2, true);
      updateBlenderHDFace(teacher.face, t, "angry", null, 0.5, false);

      // Seated Students (`row seats at Z = -2.2 * S, height Y_base = 0.08`)
      const rowZ = -2.1 * S;
      ben.rig.root.position.set(-0.25 * S, 0.05, rowZ);
      ben.rig.root.rotation.y = Math.PI;
      applyBodyPose(ben.rig, "sit", t, 0.7, false);
      updateBlenderHDFace(ben.face, t, "glee", null, 1.2);

      amy.rig.root.position.set(1.15 * S, 0.05, rowZ);
      amy.rig.root.rotation.y = Math.PI;
      applyBodyPose(amy.rig, "sit", t, 1.4, false);
      // Heart-eyes moment (`12.40 -> 13.30s`)!
      updateBlenderHDFace(amy.face, t, t >= 12.25 ? "love" : "smile", null, 2.4);

      student_f.rig.root.position.set(-1.75 * S, 0.05, rowZ + 1.5 * S);
      student_f.rig.root.rotation.y = Math.PI;
      applyBodyPose(student_f.rig, "frozen", t, 0, false, 1);
      updateBlenderHDFace(student_f.face, t, "friendly", null, 3.1);

      student_g.rig.root.position.set(2.35 * S, 0.05, rowZ + 1.5 * S);
      student_g.rig.root.rotation.y = Math.PI;
      applyBodyPose(student_g.rig, "frozen", t, 0, false, 2);
      updateBlenderHDFace(student_g.face, t, "huh", null, 4.2);

      if (t < 11.20) {
        const u = smooth(t, 10.60, 11.20);
        setCamLook(this.clsCam, lerp3([0.55 * S, 2.08, -4.4 * S], [0.55 * S, 2.06, -4.75 * S], u), [0.55 * S, 2.02, -6.2 * S], 38);
      } else if (t < 11.95) {
        const u = smooth(t, 11.20, 11.95);
        setCamLook(this.clsCam, lerp3([0.55 * S, 2.45, -0.2], [0.55 * S, 2.35, -0.95], u), [0.55 * S, 1.95, -7.8], 46);
      } else if (t < 12.55) {
        const u = smooth(t, 11.95, 12.55);
        setCamLook(this.clsCam, lerp3([-0.55, 1.80, rowZ - 2.45], [-0.42, 1.78, rowZ - 2.15], u), [-0.25 * S, 1.70, rowZ], 36);
      } else if (t < 13.25) {
        const u = smooth(t, 12.55, 13.25);
        setCamLook(this.clsCam, lerp3([1.85, 1.80, rowZ - 2.45], [1.72, 1.78, rowZ - 2.15], u), [1.15 * S, 1.70, rowZ], 36);
      } else {
        const u = smooth(t, 13.25, 14.00);
        setCamLook(this.clsCam, lerp3([0.55 * S, 2.08, -4.2 * S], [0.55 * S, 2.06, -4.8 * S], u), [0.55 * S, 2.02, -6.2 * S], 36);
      }
      renderer.toneMappingExposure = 1.06;
      return { scene: this.clsScene, cam: this.clsCam };
    }

    // ======== BLOCK 3: BEACH SUMMER & WINTER LAKE BENCH (14.00 -> 34.60s & 85.50 -> 97.20s) ========
    if ((t >= 14.00 && t < 34.60) || (t >= 85.50 && t < 97.20)) {
      const isWinter = t >= 21.50 && t < 34.60;
      const isReunionBench = t >= 85.50;
      this.beachCtl.setSeason(isWinter);
      this.snowSys.group.visible = isWinter;
      if (isWinter) updateSnowSystem(this.snowSys, t);

      // Gentle ocean wave motion on distant sailboats
      this.beachCtl.boatA.position.y = -0.12 + Math.sin(t * 1.4) * 0.05;
      this.beachCtl.boatA.rotation.z = Math.sin(t * 1.1) * 0.04;
      this.beachCtl.boatB.position.y = -0.12 + Math.cos(t * 1.2) * 0.05;

      const { grandpa, grandma, milo, onlooker } = this.beachActors;
      // Default hide stage-specific props, enable per sub-beat
      this.beachCtl.benchScarf.visible = isWinter || isReunionBench;
      this.sandFry.visible = t >= 14.00 && t < 15.20;
      this.stolenChips.visible = false;
      this.benchChips.visible = isWinter || isReunionBench;
      this.miloChips.visible = false;
      this.gmaBenchChips.visible = false;
      this.beachGull.visible = t >= 14.60 && t < 21.50;
      this.winterSparrow.visible = isWinter;
      this.sparrowBeakFry.visible = isWinter && t >= 29.00;
      onlooker.rig.root.visible = !isWinter && !isReunionBench;
      grandma.rig.root.visible = !isWinter && !isReunionBench;
      milo.rig.root.visible = isReunionBench;

      if (!isWinter && !isReunionBench) {
        // ---- SUMMER CHIPS STEAL & SEAGULL CHASE (14.00 -> 21.50s, warm sunset.hdr) ----
        this.beachCtl.heroBench.visible = false;
        this.sandFry.position.set(0.0, 0.02, 2.35);

        if (t < 17.20) {
          // 14.0..17.2: Standing playfully facing each other -> Grandma freeze wink!
          grandpa.rig.root.position.set(-1.35, 0, 1.4);
          grandpa.rig.root.rotation.y = Math.PI * 0.45;
          applyBodyPose(grandpa.rig, "idle", t, 0.2);
          updateBlenderHDFace(grandpa.face, t, "smile", null, 0.4);

          grandma.rig.root.position.set(1.25, 0, 1.4);
          grandma.rig.root.rotation.y = -Math.PI * 0.45;
          applyBodyPose(grandma.rig, "idle", t, 0.8);
          updateBlenderHDFace(grandma.face, t, t >= 16.20 ? "wink" : "smile", null, 1.5);

          onlooker.rig.root.position.set(0.15, 0, -2.5);
          onlooker.rig.root.rotation.y = 0;
          applyBodyPose(onlooker.rig, "frozen", t, 0, false, 1);
          updateBlenderHDFace(onlooker.face, t, "friendly", null, 3.3);
          this.stolenChips.visible = true;
          this.stolenChips.position.set(0.45, 1.15, -2.15);

          // Seagull swoops overhead between them!
          const gU = (t - 14.8) / 2.4;
          this.beachGull.position.set(-2.2 + gU * 4.4, 2.45 + Math.sin(t * 4.5) * 0.22, -0.4);
          this.beachGull.rotation.set(0.08, Math.PI * 0.48, Math.sin(t * 5) * 0.15);
          animateBirdWings(this.beachGull, t, true, false);
        } else if (t < 18.85) {
          // 17.20..18.85: Grandpa steps toward camera-right facing frozen onlooker & snatches fries as Seagull dives!
          const snatchU = smooth(t, 17.20, 18.40);
          grandma.rig.root.position.set(2.2, 0, 2.2);
          grandma.rig.root.rotation.y = -Math.PI * 0.7;
          applyBodyPose(grandma.rig, "idle", t, 0.8);
          updateBlenderHDFace(grandma.face, t, "glee", null, 1.5);

          onlooker.rig.root.position.set(-0.95, 0, -0.45);
          onlooker.rig.root.rotation.y = Math.PI * 0.35;
          applyBodyPose(onlooker.rig, "frozen", t, 0, false, 1);
          updateBlenderHDFace(onlooker.face, t, "shocked", null, 3.3);

          const gx = THREE.MathUtils.lerp(0.85, 0.05, snatchU);
          const gz = THREE.MathUtils.lerp(-0.1, -0.55, snatchU);
          grandpa.rig.root.position.set(gx, 0, gz);
          grandpa.rig.root.rotation.y = -Math.PI * 0.25; // angled visibly toward camera + fries!
          applyBodyPose(grandpa.rig, snatchU > 0.35 ? "reach" : "walk", t, 0.2);
          updateBlenderHDFace(grandpa.face, t, "glee", null, 0.4);

          this.stolenChips.visible = true;
          this.stolenChips.position.set(
            THREE.MathUtils.lerp(-0.55, gx - 0.35, smooth(t, 18.0, 18.6)),
            THREE.MathUtils.lerp(1.32, 1.48, smooth(t, 18.0, 18.6)),
            THREE.MathUtils.lerp(-0.15, gz + 0.32, smooth(t, 18.0, 18.6)),
          );

          // Seagull swoops straight in front/above Grandpa's stolen fries!
          const diveU = smooth(t, 17.6, 18.85);
          this.beachGull.position.set(
            THREE.MathUtils.lerp(-2.2, gx - 0.35, diveU),
            THREE.MathUtils.lerp(2.7, 2.28, diveU),
            THREE.MathUtils.lerp(-1.2, gz + 0.55, diveU),
          );
          this.beachGull.rotation.set(0.18, Math.PI * 0.45, -0.2);
          animateBirdWings(this.beachGull, t, true, false);
        } else {
          // 18.85..21.50: Grandpa & Grandma sprint laughing toward camera w/ stolen chips + seagull chasing!
          const runU = smooth(t, 18.85, 21.50);
          onlooker.rig.root.position.set(0.0, 0, -2.2);
          onlooker.rig.root.rotation.y = 0;
          applyBodyPose(onlooker.rig, "frozen", t, 0, false, 1);

          const zRun = THREE.MathUtils.lerp(-0.2, 5.2, runU);
          grandpa.rig.root.position.set(-0.85, 0, zRun);
          grandpa.rig.root.rotation.y = 0;
          applyBodyPose(grandpa.rig, "run", t, 0.1);
          updateBlenderHDFace(grandpa.face, t, "laugh", null, 0.4);

          grandma.rig.root.position.set(0.88, 0, zRun + 0.15);
          grandma.rig.root.rotation.y = 0;
          applyBodyPose(grandma.rig, "run", t, 1.2);
          updateBlenderHDFace(grandma.face, t, "laugh", null, 1.5);

          this.stolenChips.visible = true;
          this.stolenChips.position.set(-0.42, 1.32 + Math.abs(Math.sin(t * 9.5)) * 0.08, zRun + 0.76);
          this.stolenChips.rotation.set(0.25, 0.4, -0.2);

          // Seagull chasing overhead behind Grandpa's head!
          this.beachGull.position.set(-0.82 + Math.sin(t * 5) * 0.22, 2.55 + Math.cos(t * 6) * 0.12, zRun - 0.55);
          this.beachGull.rotation.set(0.18, 0, Math.sin(t * 8) * 0.12);
          animateBirdWings(this.beachGull, t, true, false);
        }

        // Beach Summer Cameras (calibrated for 2.35m R15 cast!)
        if (t < 14.80) {
          const u = smooth(t, 14.00, 14.80);
          setCamLook(this.beachCam, lerp3([0.08, 0.42, 3.05], [0.0, 0.72, 3.25], u), [0, 0.04, 2.35], 38);
        } else if (t < 16.20) {
          const u = smooth(t, 14.80, 16.20);
          setCamLook(this.beachCam, lerp3([0.0, 1.85, 6.4], [0.0, 1.78, 5.8], u), [0.0, 1.52, 1.0], 44);
        } else if (t < 17.20) {
          const u = smooth(t, 16.20, 17.20);
          setCamLook(this.beachCam, lerp3([0.15, 2.02, 3.25], [0.28, 2.00, 3.05], u), [1.25, 1.94, 1.40], 36);
        } else if (t < 18.00) {
          const u = smooth(t, 17.20, 18.00);
          setCamLook(this.beachCam, lerp3([2.1, 1.95, 4.6], [1.65, 1.85, 3.4], u), [-0.2, 1.62, -0.8], 42);
        } else if (t < 18.85) {
          const u = smooth(t, 18.00, 18.85);
          setCamLook(this.beachCam, lerp3([0.15, 2.02, 3.45], [0.0, 1.98, 3.15], u), [-0.30, 1.82, -0.45], 42);
        } else {
          const runU = smooth(t, 18.85, 21.50);
          const zRun = THREE.MathUtils.lerp(-0.2, 5.2, runU);
          setCamLook(this.beachCam, [0.02, 1.72, zRun + 5.1], [0.0, 1.48, zRun], 44);
        }
      } else if (isWinter) {
        // ---- WINTER SNOWY LAKE BENCH (21.50 -> 34.60s, snow.hdr + Grandpa seated cleanly ON bench, Chips next to him -> Bird takes & flies away!) ----
        this.beachCtl.heroBench.visible = true;
        this.beachCtl.heroBench.position.set(0, 0, 0);
        this.beachCtl.benchScarf.position.set(-0.92, 0.14, 0.04);

        grandpa.rig.root.position.set(0.96, 0.12, 0.20);
        grandpa.rig.root.rotation.y = 0;
        applyBodyPose(grandpa.rig, "sit", t, 0.2, t >= 31.3);
        const gpMood: HDFaceMood = t >= 32.0 ? "friendly" : "sad";
        updateBlenderHDFace(grandpa.face, t, gpMood, this.wordFor("grandpa", t), 0.4, false, t >= 30.8 && t < 32.4);

        // Chips cone sits cleanly in open seat center NEXT TO Grandpa (`zero overlap with Grandpa's sleeve!`)
        this.benchChips.position.set(-0.14, 0.64, 0.24);
        this.benchChips.rotation.set(0.08, 0.12, -0.06);

        // White Sparrow lands near scarf -> hops right up next to chips cone -> plucks fry into beak -> FLIES AWAY with it!
        if (t < 24.4) {
          this.winterSparrow.position.set(-0.72, THREE.MathUtils.lerp(2.8, 0.66, smooth(t, 22.8, 24.4)), 0.28);
          this.winterSparrow.rotation.set(0, Math.PI * 0.45, 0);
          animateBirdWings(this.winterSparrow, t, true, false);
        } else if (t < 28.4) {
          const hopU = smooth(t, 25.0, 27.6);
          const hopArc = Math.abs(Math.sin(hopU * Math.PI * 4)) * 0.15;
          this.winterSparrow.position.set(THREE.MathUtils.lerp(-0.72, -0.44, hopU), 0.66 + hopArc, 0.28);
          this.winterSparrow.rotation.set(0, Math.PI * 0.48, 0);
          animateBirdWings(this.winterSparrow, t, false, false);
        } else if (t < 32.8) {
          const peck = t < 29.2 ? Math.sin((t - 28.4) * 5.0) * 0.18 : -0.32;
          this.winterSparrow.position.set(-0.44, 0.68, 0.28);
          this.winterSparrow.rotation.set(peck, Math.PI * 0.45, 0);
          animateBirdWings(this.winterSparrow, t, false, false);
        } else {
          const flyU = smooth(t, 32.8, 34.6);
          this.winterSparrow.position.set(
            THREE.MathUtils.lerp(-0.44, -3.4, flyU),
            THREE.MathUtils.lerp(0.68, 4.4, flyU * 0.85),
            THREE.MathUtils.lerp(0.28, -3.2, flyU),
          );
          this.winterSparrow.rotation.set(-0.22, -Math.PI * 0.65, 0.1);
          animateBirdWings(this.winterSparrow, t, true, false);
        }

        if (t < 24.20) {
          const u = smooth(t, 21.50, 24.20);
          setCamLook(this.beachCam, lerp3([0.0, 0.42, 3.8], [0.0, 1.68, 4.85], u), lerp3([0.0, 0.2, 1.2], [0.0, 1.15, 0.20], u), 44);
        } else if (t < 28.40) {
          const u = smooth(t, 24.20, 28.40);
          setCamLook(this.beachCam, lerp3([0.1, 1.56, 4.35], [0.12, 1.48, 3.85], u), [0.10, 1.18, 0.22], 42);
        } else if (t < 30.80) {
          // Clearly shows Grandpa seated ON bench next to chips cone while sparrow steals fry!
          const u = smooth(t, 28.40, 30.80);
          setCamLook(this.beachCam, lerp3([0.12, 1.48, 3.75], [0.14, 1.42, 3.55], u), [0.12, 1.14, 0.24], 42);
        } else if (t < 32.80) {
          const u = smooth(t, 30.80, 32.80);
          setCamLook(this.beachCam, lerp3([0.82, 1.92, 2.75], [0.88, 1.90, 2.45], u), [0.96, 1.82, 0.20], 34);
        } else {
          // Wide shot keeping bench + Grandpa watching below as White Sparrow takes off carrying golden fry!
          const u = smooth(t, 32.80, 34.60);
          setCamLook(
            this.beachCam,
            lerp3([0.2, 1.55, 4.3], [-0.2, 1.75, 5.0], u),
            lerp3([0.0, 1.1, 0.2], [-1.8, 2.7, -1.4], u),
            48,
          );
        }
      } else {
        // ---- SUNSET REUNION BEACH BENCH W/ GRANDPA (85.50 -> 97.20s, sunset.hdr — cleanly seated ON bench!) ----
        this.beachCtl.heroBench.visible = true;
        this.beachCtl.heroBench.position.set(0, 0, 0);
        this.beachCtl.benchScarf.position.set(-0.18, 0.14, 0.04);
        this.benchChips.position.set(0.24, 0.64, 0.24);

        milo.rig.root.position.set(-0.84, 0.12, 0.20);
        milo.rig.root.rotation.y = 0;
        if (t < 96.20) {
          applyBodyPose(milo.rig, "sit", t, 0.1, t >= 86.5 && t <= 89.4);
          const miloM: HDFaceMood = t > 88.0 ? "surprise" : "sad";
          updateBlenderHDFace(milo.face, t, miloM, this.wordFor("milo", t), 2.2, false, false);
        } else {
          const sU = smooth(t, 96.20, 97.20);
          milo.rig.root.position.set(-0.84 - sU * 2.2, 0.05, 0.5 + sU * 3.2);
          milo.rig.root.rotation.y = -0.35;
          applyBodyPose(milo.rig, "run", t, 0.1);
          updateBlenderHDFace(milo.face, t, "shocked", null, 2.2);
        }

        grandpa.rig.root.position.set(0.86, 0.12, 0.20);
        grandpa.rig.root.rotation.y = 0;
        applyBodyPose(grandpa.rig, "sit", t, 0.5, t >= 89.8);
        const gpReunionMood: HDFaceMood = t >= 91.5 ? "friendly" : "sad";
        updateBlenderHDFace(grandpa.face, t, gpReunionMood, this.wordFor("grandpa", t), 0.4, false, t >= 90.0 && t < 91.5);

        if (t < 87.20) {
          const u = smooth(t, 85.50, 87.20);
          setCamLook(this.beachCam, lerp3([0.0, 1.82, 5.75], [0.0, 1.76, 5.35], u), [0, 1.28, 0.18], 44);
        } else if (t < 89.60) {
          const u = smooth(t, 87.20, 89.60);
          setCamLook(this.beachCam, lerp3([-0.75, 1.88, 2.65], [-0.80, 1.84, 2.32], u), [-0.84, 1.76, 0.20], 34);
        } else if (t < 91.20) {
          setCamLook(this.beachCam, [0.58, 1.74, 3.35], [0.75, 1.58, 0.20], 36);
        } else if (t < 95.80) {
          const u = smooth(t, 91.20, 95.80);
          setCamLook(this.beachCam, lerp3([0.65, 1.94, 2.75], [0.74, 1.92, 2.35], u), [0.86, 1.82, 0.20], 34);
        } else if (t < 96.40) {
          setCamLook(this.beachCam, [0.0, 1.25, 2.35], [0.0, 0.85, 0.10], 36);
        } else {
          const sU = smooth(t, 96.40, 97.20);
          setCamLook(this.beachCam, [0.2, 1.76, 4.5 + sU * 1.4], [-0.2 - sU * 1.5, 1.52, 0.5 + sU * 2.0], 44);
        }
      }
      renderer.toneMappingExposure = isWinter ? 1.02 : 1.08;
      return { scene: this.beachCtl.scene, cam: this.beachCam };
    }

    // ======== BLOCK 4: MASTER TOWN STAGE (`2.75..10.6s Rain` & `34.60..85.5s, 97.2..115.6s Sunset!`) ========
    const isRain = t < 10.60;
    this.town.setMood(this.townScene, renderer, isRain ? "rain" : "sunset", 0);
    this.rainSys.group.visible = isRain;
    this.heroDrop.visible = isRain && t >= 4.20;
    this.bunting.visible = !isRain;
    this.busInterior.visible = !isRain;
    this.townPigeon.visible = isRain;
    for (const b of this.skyBirds) b.visible = !isRain && t < 38.0;

    // Hide poster boards by default (`each reveals cleanly in its beat`)
    const { signUpHere, signLookUp, signSoup, signHiMilo, signRightHere, signSorry } = this.townProps;
    for (const sb of [signUpHere, signLookUp, signSoup, signHiMilo, signRightHere, signSorry]) sb.visible = false;
    this.townProps.umbRed.visible = isRain;
    this.townProps.umbBlue.visible = isRain;
    this.townProps.umbYellow.visible = isRain;

    const { milo, lucy, mom, girl_soup, town_f, cafe_worker, friend2, student_g, student_f, grandpa, amy } = this.townActors;
    amy.rig.root.visible = false; // Amy appears only in Classroom scene!
    milo.rig.root.visible = true;
    mom.rig.root.visible = t >= 59.5 && t <= 67.2;
    grandpa.rig.root.visible = t >= 97.2 && t <= 108.5;
    girl_soup.rig.root.visible = t >= 36.2 && t <= 42.3;
    lucy.rig.root.visible = t >= 42.2 && t < 112.4;
    this.townProps.marker.visible = t >= 46.2 && t < 56.5;
    this.aptCtl.setEmptyChairMode(t >= 112.4);

    // Paper storm simulation
    updatePaperStormRig(this.paperStorm, t, 102.8, 105.6, 0.0, 5.4);

    if (isRain) {
      // ---- RAIN POURING HARD -> SUDDENLY STOPPING DEAD STILL IN MID-AIR AT t=4.35s! (2.75 -> 10.60s) ----
      updateRainSystem(this.rainSys, t, 4.35);
      this.heroDrop.position.set(-0.78, 1.78 + Math.sin(t * 2.2) * 0.01, 5.15);
      this.townPigeon.position.set(-1.6, 2.7, 4.2);
      this.townPigeon.rotation.set(0.1, 0.8, 0);
      animateBirdWings(this.townPigeon, t, true, t >= 4.35);

      friend2.rig.root.position.set(-2.6, t >= 4.35 ? 0.45 : Math.abs(Math.sin(t * 4)) * 0.5, 7.1);
      friend2.rig.root.rotation.y = Math.PI * 0.4;
      applyBodyPose(friend2.rig, t >= 4.35 ? "frozen" : "walk", t, 0.1, false, 2);
      updateBlenderHDFace(friend2.face, t, "glee", null, 6.7);

      town_f.rig.root.position.set(1.9, 0.08, 7.2);
      town_f.rig.root.rotation.y = -Math.PI * 0.55;
      applyBodyPose(town_f.rig, t >= 4.35 ? "frozen" : "walk", t, 0.3, false, 3);
      updateBlenderHDFace(town_f.face, t, "friendly", null, 4.5);

      cafe_worker.rig.root.position.set(-4.3, 0.08, 7.0);
      cafe_worker.rig.root.rotation.y = Math.PI * 0.45;
      applyBodyPose(cafe_worker.rig, t >= 4.35 ? "frozen" : "walk", t, 0.6, false, 3);
      updateBlenderHDFace(cafe_worker.face, t, "friendly", null, 5.6);

      student_g.rig.root.position.set(4.2, 0.08, 7.1);
      student_g.rig.root.rotation.y = -Math.PI * 0.4;
      applyBodyPose(student_g.rig, t >= 4.35 ? "frozen" : "walk", t, 0.9, false, 3);
      updateBlenderHDFace(student_g.face, t, "huh", null, 7.8);

      student_f.rig.root.visible = false;

      if (t < 4.95) {
        // Pouring visibly across wide wet street (2.75->4.35), then snapping DEAD STILL IN MID-AIR (4.35->4.95)!
        milo.rig.root.position.set(0.0, 0.08, 5.4);
        milo.rig.root.rotation.y = Math.PI * 0.9;
        applyBodyPose(milo.rig, "idle", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, t >= 4.35 ? "shocked" : "surprise", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 2.75, 4.35);
        setCamLook(this.townCam, lerp3([-0.7, 2.05, 1.35], [-1.35, 2.15, 0.75], u), [0.0, 1.85, 5.4], 46);
      } else if (t < 6.55) {
        // Reaching hand toward floating refractive droplet in stopped rain!
        milo.rig.root.position.set(0.18, 0.08, 5.4);
        milo.rig.root.rotation.y = -Math.PI * 0.55;
        applyBodyPose(milo.rig, "reach", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "huh", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 4.95, 6.55);
        setCamLook(this.townCam, lerp3([-2.15, 1.88, 2.75], [-1.95, 1.92, 2.95], u), [-0.25, 1.76, 5.42], 40);
      } else if (t < 8.60) {
        // Walking past frozen umbrella crowd (`Z = 4.95`, 2.0m clear of frozen umbrella NPCs at Z >= 7.0)!
        moveActorForward(milo.rig, t, 6.45, 8.60, [-1.0, 0.08, 4.95], [2.2, 0.08, 4.85]);
        applyBodyPose(milo.rig, "walk", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
        const mx = milo.rig.root.position.x;
        setCamLook(this.townCam, [mx + 2.8, 1.92, 1.85], [mx + 0.2, 1.62, 4.9], 44);
      } else {
        // Clear lens zoom straight into refractive water drop reflecting inverted street!
        milo.rig.root.position.set(0.25, 0.08, 5.4);
        milo.rig.root.rotation.y = -Math.PI * 0.55;
        applyBodyPose(milo.rig, "reach", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 8.60, 10.60);
        setCamLook(this.townCam, lerp3([-0.72, 1.80, 4.35], [-0.76, 1.78, 4.72], u), [-0.78, 1.78, 5.15], 34);
      }
      return { scene: this.townScene, cam: this.townCam };
    }

    // ---- SUNSET TOWN CONTINUUM (34.60 -> 85.50s & 97.20 -> 115.60s, warm sunset.hdr) ----
    student_f.rig.root.visible = true;
    const isCurtainClosedBeat = (t >= 66.8 && t < 67.4) || (t >= 82.0 && t < 86.0);
    const curtainOpenVal =
      (t >= 65.5 && t < 66.8) ? 1.0 - smooth(t, 65.5, 66.7)
      : isCurtainClosedBeat ? 0.0
      : (t >= 67.4 && t < 68.4) ? smooth(t, 67.4, 68.3)
      : (t >= 81.0 && t < 82.0) ? 1.0 - smooth(t, 81.0, 81.9)
      : 1.0;
    this.aptCtl.setCurtainOpen(curtainOpenVal, t >= 112.4 ? t * 3.8 : 0);

    // Lucy inside 3rd-floor bedroom chair `(0, 7.05, 9.72)` (`eyes at Y=8.70!`) facing `-Z` (`ry = Math.PI`)
    if (lucy.rig.root.visible) {
      lucy.rig.root.position.set(0, 7.05, 9.72);
      lucy.rig.root.rotation.y = Math.PI;
      const holding = t >= 50.8 && t < 59.5 || t >= 67.5 && t < 79.8;
      const lucyCry = t >= 79.0 && t < 83.0;
      const lucySad = (t >= 61.5 && t < 66.8) || lucyCry;
      const lucyMood: HDFaceMood = lucyCry ? "crying" : (t >= 76.2 && t < 79.0) ? "shocked" : lucySad ? "sad" : (t >= 55.0 && t < 56.5 || t >= 67.5 && t < 71.0) ? "glee" : "smile";
      applyBodyPose(lucy.rig, lucyCry ? "cry_sit" : holding ? "sit_hold_board" : "sit", t, 1.1, t >= 79.5 && t <= 81.2);
      updateBlenderHDFace(lucy.face, t, lucyMood, this.wordFor("lucy", t), 1.1, false, lucyCry);

      // Position active sign right across Lucy's chest/window sill (`Y=7.96` so eyes & yellow beanie sit 100% clear ABOVE sign!)
      const activeSign =
        (t >= 50.8 && t < 56.2) ? signUpHere
        : (t >= 56.2 && t < 59.5) ? signLookUp
        : (t >= 67.5 && t < 69.8) ? signSoup
        : (t >= 69.8 && t < 71.2) ? signHiMilo
        : (t >= 71.2 && t < 79.8) ? signRightHere
        : null;
      if (activeSign) {
        activeSign.visible = true;
        activeSign.position.set(0, 7.96 + Math.sin(t * 2.5) * 0.04, 8.65);
        activeSign.rotation.set(0, Math.PI, Math.sin(t * 2.2) * 0.04);
      }
    }

    // STRICT ONE-WAY NON-OVERLAPPING CROWD LANES (`never opposing walkers in same Z lane!`)
    // North Z=+7.25 (`+X` East, locked 9m apart); South Z=-4.95 (`-X` West, locked 9m apart) & Z=-6.65 (`+X` East)
    const crowdFrozen = (t >= 42.20 && t < 46.35) || (t >= 82.00 && t < 83.35);
    const resumeWalkOffset = t >= 83.35 ? (t - 83.35) * 2.1 : 0;
    const wShift = crowdFrozen ? 0 : t >= 82.0 ? resumeWalkOffset : t * 1.4;

    const placeCrowdNpc = (inst: V2ActorInst, baseX: number, dir: 1 | -1, zLane: number, mood: HDFaceMood, fv: number) => {
      const span = 18.0;
      const x = ((baseX + dir * wShift + 9.0) % span + span) % span - 9.0;
      inst.rig.root.position.set(x, 0.08, zLane);
      inst.rig.root.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      applyBodyPose(inst.rig, crowdFrozen ? "frozen" : "walk", t, fv * 0.6, false, (fv % 2) + 1);
      updateBlenderHDFace(inst.face, t, mood, null, inst.seed);
    };

    friend2.rig.root.visible = true;
    town_f.rig.root.visible = true;
    cafe_worker.rig.root.visible = true;
    student_g.rig.root.visible = true;
    student_f.rig.root.visible = true;

    placeCrowdNpc(student_f,   -7.5,  1,  7.25, "smile",    1);
    placeCrowdNpc(friend2,      1.5,  1,  7.25, "friendly", 2);
    placeCrowdNpc(cafe_worker, -6.0, -1, -4.95, "friendly", 3);
    placeCrowdNpc(town_f,       3.0, -1, -4.95, "smile",    4);
    if (t >= 43.35 && t < 44.85) {
      student_g.rig.root.position.set(17.05, 0.80, 1.38);
      student_g.rig.root.rotation.y = -Math.PI * 0.5;
      applyBodyPose(student_g.rig, "sit", t, 0.4);
      updateBlenderHDFace(student_g.face, t, "huh", null, 7.8);
    } else {
      placeCrowdNpc(student_g, -1.5, 1, -6.65, "huh", 5);
    }

    // 34.60 -> 42.20s: Sunset Sky/Bunting Tilt -> Wider Street w/ Clear 3m Separation (ZERO MC pass-throughs!) -> Soup Chat!
    if (t < 42.20) {
      for (let i = 0; i < 3; i++) {
        const bx = -4.0 + ((t - 34.6) * 2.4 + i * 3.2) % 10.0;
        this.skyBirds[i].position.set(bx, 7.6 + Math.sin(t * 3 + i) * 0.35, 1.0 + i * 1.4);
        this.skyBirds[i].rotation.y = Math.PI * 0.5;
        animateBirdWings(this.skyBirds[i], t + i * 0.4, true, false);
      }

      girl_soup.rig.root.position.set(3.9, 0.08, 3.85);
      girl_soup.rig.root.rotation.y = -Math.PI * 0.5;
      applyBodyPose(girl_soup.rig, "idle", t, 0.5);
      updateBlenderHDFace(girl_soup.face, t, "huh", null, 3.4);

      if (t < 36.25) {
        milo.rig.root.position.set(-5.2, 0.08, 3.85);
        milo.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(milo.rig, "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "glee", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 34.60, 36.25);
        setCamLook(this.townCam, lerp3([7.8, 3.8, 0.8], [3.6, 2.35, -1.6], u), lerp3([-12.0, 6.5, 1.0], [-3.8, 1.85, 3.6], u), 50);
      } else if (t < 38.90) {
        // Milo runs strictly on unobstructed curb lane (`Z=3.85`, stops cleanly at X=+2.1 BEFORE Girl at X=+3.9!), camera inside clear asphalt (`Z=-1.2`)
        moveActorForward(milo.rig, t, 36.25, 38.90, [-5.0, 0.08, 3.85], [2.1, 0.08, 3.85]);
        applyBodyPose(milo.rig, "run", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "laugh", this.wordFor("milo", t), 0.2);
        const mx = milo.rig.root.position.x;
        setCamLook(this.townCam, [mx + 2.6, 2.45, -1.2], [mx + 0.3, 1.75, 3.85], 54);
      } else if (t < 40.30) {
        milo.rig.root.position.set(2.25, 0.08, 3.85);
        milo.rig.root.rotation.y = Math.PI * 0.48;
        applyBodyPose(milo.rig, "talk", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "glee", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 38.90, 40.30);
        setCamLook(this.townCam, lerp3([4.6, 2.15, 1.4], [4.1, 2.05, 1.8], u), [2.3, 1.85, 3.85], 42);
      } else {
        milo.rig.root.position.set(2.25, 0.08, 3.85);
        milo.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(milo.rig, "talk", t, 0.2, true);
        updateBlenderHDFace(milo.face, t, "smile", this.wordFor("milo", t), 0.2);
        setCamLook(this.townCam, [3.05, 1.85, 0.15], [3.05, 1.62, 3.85], 44);
      }
      return { scene: this.townScene, cam: this.townCam };
    }

    // 42.20 -> 46.35s: SMOOTH CONTINUOUS SEARCH MONTAGE (`Running Shop 1 -> Smooth Sprint Shop 2 -> Continuous Bus Climb -> Seamless Crane-Up City Search!`)
    if (t < 46.35) {
      if (t < 42.85) {
        // Shop Cut 1 (`42.20->42.85`): Unobstructed view from curb/road looking into Candy Café window as Milo turns & sprints East!
        const u = smooth(t, 42.20, 42.85);
        if (u < 0.45) {
          milo.rig.root.position.set(0.0, 0.08, 6.2);
          milo.rig.root.rotation.y = 0;
          applyBodyPose(milo.rig, "idle", t, 0.2, true);
        } else {
          const runK = (u - 0.45) / 0.55;
          moveActorForward(milo.rig, runK, 0, 1, [0.0, 0.08, 6.2], [5.5, 0.08, 5.1]);
          applyBodyPose(milo.rig, "run", t, 0.2);
        }
        updateBlenderHDFace(milo.face, t, "huh", this.wordFor("milo", t), 0.2);
        setCamLook(this.townCam, lerp3([1.8, 2.05, 2.8], [4.2, 2.15, 2.2], u), lerp3([0.0, 1.85, 7.2], [4.5, 1.85, 6.0], u), 46);
      } else if (t < 43.45) {
        // Shop Cut 2 (`42.85->43.45`): Smooth tracking dolly following Milo sprinting straight up to `shop_dyas` storefront!
        const u = smooth(t, 42.85, 43.45);
        moveActorForward(milo.rig, u, 0, 1, [26.0, 0.08, 5.0], [31.2, 0.08, 7.2]);
        applyBodyPose(milo.rig, "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
        const mx = milo.rig.root.position.x;
        setCamLook(this.townCam, [mx - 3.2, 2.3, 1.5], [mx + 1.2, 2.2, 9.8], 46);
      } else if (t < 44.15) {
        // Bus Cut 1 (`43.45->44.15`): Continuous tracking shot of Milo sprinting from curb & climbing up open bus steps!
        const climbU = smooth(t, 43.45, 44.15);
        const cx = THREE.MathUtils.lerp(11.6, 13.3, Math.min(1, climbU * 1.4));
        const cy = THREE.MathUtils.lerp(0.08, 0.79, Math.max(0, (climbU - 0.35) / 0.65));
        const cz = THREE.MathUtils.lerp(5.0, 2.55, climbU);
        milo.rig.root.position.set(cx, cy, cz);
        milo.rig.root.rotation.y = Math.PI - 0.35;
        applyBodyPose(milo.rig, climbU > 0.35 ? "walk" : "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
        setCamLook(this.townCam, lerp3([8.8, 2.2, 6.8], [10.6, 2.15, 5.8], climbU), [13.5, 1.85, 2.5], 48);
      } else if (t < 44.80) {
        // Bus Cut 2 (`44.15->44.80`): Open center aisle glide (`Z=2.28`) looking down bus aisle at Milo approaching past yellow poles & seated passenger!
        const aisleU = smooth(t, 44.15, 44.80);
        milo.rig.root.position.set(THREE.MathUtils.lerp(13.9, 16.4, aisleU), 0.79, 2.28);
        milo.rig.root.rotation.y = Math.PI * 0.42;
        applyBodyPose(milo.rig, "walk", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", this.wordFor("milo", t), 0.2);
        setCamLook(this.townCam, lerp3([20.2, 2.32, 2.28], [19.4, 2.34, 2.28], aisleU), [15.5, 2.30, 2.15], 54);
      } else {
        // Fluid Crane-Up (`44.80->46.35`): Smoothly lifts from street height to TOP WIDE WHOLE-CITY VIEW as Milo runs between frozen faces in open lane (NEVER clipping anyone)!
        const runU = smooth(t, 44.80, 46.35);
        if (runU < 0.5) {
          moveActorForward(milo.rig, runU, 0.0, 0.5, [-5.5, 0.08, 3.6], [0.5, 0.08, -2.8]);
        } else {
          moveActorForward(milo.rig, runU, 0.5, 1.0, [0.5, 0.08, -2.8], [4.5, 0.08, 3.2]);
        }
        applyBodyPose(milo.rig, "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);
        setCamLook(
          this.townCam,
          lerp3([-2.5, 4.2, -7.2], [2.5, 20.0, -15.0], Math.min(1, runU * 1.15)),
          lerp3([0.0, 1.6, 1.5], [0.0, 1.0, 1.5], runU),
          THREE.MathUtils.lerp(46, 54, runU),
        );
      }
      return { scene: this.townScene, cam: this.townCam };
    }

    // 46.35 -> 59.50s: Apartment Tilt Up -> Sick Lucy + Milo Running Around Clean Street Lane -> Wide Facade -> Bird's-Eye POV -> Look Up!
    if (t < 59.50) {
      if (t < 48.20) {
        moveActorForward(milo.rig, t, 46.35, 48.20, [-2.5, 0.08, 4.4], [0.4, 0.08, 4.4]);
        applyBodyPose(milo.rig, "walk", t, 0.2);
        updateBlenderHDFace(milo.face, t, "sad", this.wordFor("milo", t), 0.2);
        const u = smooth(t, 46.35, 48.20);
        setCamLook(this.townCam, lerp3([-1.2, 1.7, 1.2], [0.0, 2.6, -2.5], u), lerp3([0.0, 1.8, 5.4], [0.0, 8.6, 8.8], u), 46);
      } else if (t < 49.55) {
        // Inside bedroom: Lucy looking weak/sick (`"She was too sick"`)
        milo.rig.root.position.set(0.4, 0.08, 4.4);
        const u = smooth(t, 48.20, 49.55);
        setCamLook(this.townCam, lerp3([1.35, 8.85, 7.15], [1.05, 8.80, 7.45], u), [0.0, 8.58, 9.72], 38);
      } else if (t < 51.05) {
        // Wider Dual View (`"to come downstairs"`): Lucy watching upstairs while BF (`Milo`) sprints along clear road Z=2.2!
        const sU = smooth(t, 49.55, 51.05);
        moveActorForward(milo.rig, sU, 0.0, 1.0, [-7.5, 0.08, 2.2], [7.5, 0.08, 2.6]);
        applyBodyPose(milo.rig, "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", null, 0.2);
        setCamLook(this.townCam, [-1.4, 4.6, -8.2], [0.0, 4.3, 6.8], 54);
      } else if (t < 52.35) {
        const u = smooth(t, 50.80, 52.35);
        setCamLook(this.townCam, lerp3([0.0, 8.58, 6.15], [0.0, 8.55, 6.45], u), [0.0, 8.42, 9.15], 38);
      } else if (t < 54.15) {
        moveActorForward(milo.rig, t, 52.35, 54.15, [-2.2, 0.08, 5.4], [1.6, 0.08, 5.4]);
        applyBodyPose(milo.rig, "run", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", null, 0.2);
        setCamLook(this.townCam, [0.0, 3.8, -5.2], [0.0, 5.2, 8.5], 52);
      } else if (t < 55.25) {
        // STEEP BIRD'S EYE TOP-DOWN POV from Lucy's 3rd-floor window onto Milo below!
        moveActorForward(milo.rig, t, 54.15, 55.25, [-0.8, 0.08, 5.4], [0.9, 0.08, 5.4]);
        applyBodyPose(milo.rig, "walk", t, 0.2);
        setCamLook(this.townCam, [0.22, 8.75, 7.75], [0.0, 0.2, 5.4], 50);
      } else if (t < 56.55) {
        setCamLook(this.townCam, [0.85, 8.82, 7.35], [0.0, 8.65, 9.72], 36);
      } else {
        milo.rig.root.position.set(0.2, 0.08, 5.4);
        milo.rig.root.rotation.y = Math.PI;
        applyBodyPose(milo.rig, "idle", t, 0.2);
        updateBlenderHDFace(milo.face, t, "nervous", null, 0.2);
        setCamLook(this.townCam, [0.0, 3.8, -5.2], [0.0, 5.2, 8.5], 52);
      }
      return { scene: this.townScene, cam: this.townCam };
    }

    // 59.50 -> 85.50s: Mom & Curtain Shut -> Soup/Name Signs -> Milo Breakdown -> Heartbreak Curtain Slam!
    if (t < 85.50) {
      mom.rig.root.position.set(-1.12, 6.65, 10.35);
      mom.rig.root.rotation.y = -Math.PI * 0.85;
      applyBodyPose(mom.rig, t >= 60.5 && t <= 65.5 ? "talk" : "idle", t, 2.3, t >= 60.5 && t <= 65.5);
      updateBlenderHDFace(mom.face, t, t < 63.0 ? "angry" : "sad", this.wordFor("mom", t), 2.3);

      // Milo down on sidewalk below (`71.0..85.5`)
      milo.rig.root.position.set(0.0, 0.08, 5.4);
      milo.rig.root.rotation.y = Math.PI;
      const shout = t >= 75.0 && t <= 78.2;
      const miloCry = t >= 71.0 && t < 85.5;
      applyBodyPose(milo.rig, miloCry ? "cry_stand" : "idle", t, 0.2, shout || (t >= 72.5 && t <= 74.2));
      updateBlenderHDFace(milo.face, t, miloCry ? "crying" : "sad", this.wordFor("milo", t), 0.2, false, miloCry);

      if (t < 65.80) {
        const u = smooth(t, 59.50, 65.80);
        setCamLook(this.townCam, lerp3([0.85, 8.85, 6.45], [0.65, 8.80, 6.85], u), [-0.35, 8.62, 9.85], 40);
      } else if (t < 67.35) {
        setCamLook(this.townCam, [0.0, 8.35, 6.2], [0.0, 8.28, 8.6], 40);
      } else if (t < 71.15) {
        const u = smooth(t, 67.35, 71.15);
        setCamLook(this.townCam, lerp3([0.0, 8.58, 6.15], [0.0, 8.55, 6.45], u), [0.0, 8.42, 9.15], 38);
      } else if (t < 72.55) {
        setCamLook(this.townCam, [0.0, 3.8, -5.2], [0.0, 5.2, 8.5], 52);
      } else if (t < 74.85) {
        const u = smooth(t, 72.55, 74.85);
        setCamLook(this.townCam, lerp3([0.0, 2.08, 2.75], [0.0, 2.06, 3.05], u), [0.0, 1.98, 5.4], 36);
      } else if (t < 76.25) {
        setCamLook(this.townCam, [0.0, 3.8, -4.6], [0.0, 5.2, 8.5], 50);
      } else if (t < 78.25) {
        // Intense punch-in CU on Lucy wide-eyed behind sign while Milo yells below!
        const u = smooth(t, 76.25, 78.25);
        setCamLook(this.townCam, lerp3([0.0, 8.85, 6.85], [0.0, 8.82, 7.25], u), [0.0, 8.68, 9.72], 34);
      } else if (t < 81.45) {
        // High-angle heartbreak look down on crying Lucy whispering "Okay"
        const u = smooth(t, 78.25, 81.45);
        setCamLook(this.townCam, lerp3([0.0, 9.25, 7.45], [0.0, 9.18, 7.65], u), [0.0, 8.58, 9.72], 36);
      } else if (t < 82.45) {
        setCamLook(this.townCam, [0.0, 8.35, 6.2], [0.0, 8.28, 8.6], 40);
      } else {
        // 82.45 -> 85.50s ("The world never stopped again"): Shifted clear of all foreground lamps showing ALL 5 unfrozen people walking past heartbroken Milo!
        setCamLook(this.townCam, [-2.2, 3.6, -7.8], [0.0, 3.8, 6.8], 52);
      }
      return { scene: this.townScene, cam: this.townCam };
    }

    // 97.20 -> 115.60s: Sprint Back -> Kneeling Cry -> Single Note -> 165-Note Storm -> Sorry Card -> Empty Chair!
    grandpa.rig.root.position.set(10.5, 0.08, 6.2);
    grandpa.rig.root.rotation.y = -Math.PI * 0.5;
    applyBodyPose(grandpa.rig, "idle", t, 0.5);
    updateBlenderHDFace(grandpa.face, t, "nervous", null, 9.5);

    if (t < 100.15) {
      moveActorForward(milo.rig, t, 97.20, 100.15, [6.5, 0.08, 5.4], [0.2, 0.08, 5.4]);
      applyBodyPose(milo.rig, "run", t, 0.2);
      updateBlenderHDFace(milo.face, t, "shocked", null, 0.2, true);
      const mx = milo.rig.root.position.x;
      setCamLook(this.townCam, [mx - 3.6, 1.45, 2.3], [mx, 1.55, 5.4], 44);
    } else if (t < 102.75) {
      milo.rig.root.position.set(0.0, 0.08, 5.4);
      milo.rig.root.rotation.y = Math.PI;
      applyBodyPose(milo.rig, "cry_stand", t, 0.2, true);
      updateBlenderHDFace(milo.face, t, "crying", this.wordFor("milo", t), 0.2, false, true);
      const u = smooth(t, 100.15, 102.75);
      setCamLook(this.townCam, lerp3([0.0, 2.08, 2.75], [0.0, 2.06, 3.12], u), [0.0, 1.98, 5.4], 36);
    } else if (t < 105.55) {
      milo.rig.root.position.set(0.0, 0.08, 5.4);
      milo.rig.root.rotation.y = Math.PI;
      applyBodyPose(milo.rig, t >= 104.2 ? "kneel_hold" : "idle", t, 0.2);
      updateBlenderHDFace(milo.face, t, "surprise", null, 0.2);
      if (t < 104.05) {
        setCamLook(this.townCam, [0.0, 2.6, 0.6], [0.0, 2.8, 5.8], 46);
      } else {
        setCamLook(this.townCam, [0.0, 1.35, 3.15], [0.0, 0.18, 4.7], 38);
      }
    } else if (t < 109.20) {
      milo.rig.root.position.set(0.0, 0.08, 5.4);
      milo.rig.root.rotation.y = Math.PI;
      applyBodyPose(milo.rig, "kneel_hold", t, 0.2);
      updateBlenderHDFace(milo.face, t, "crying", null, 0.2, false, true);
      if (t < 107.2) {
        setCamLook(this.townCam, [0.0, 2.4, -0.5], [0.0, 4.6, 7.6], 50);
      } else {
        const u = smooth(t, 107.2, 109.2);
        setCamLook(this.townCam, lerp3([-1.4, 6.2, 1.2], [0.6, 5.2, 1.8], u), [0.0, 1.2, 5.5], 48);
      }
    } else if (t < 112.40) {
      milo.rig.root.position.set(0.0, 0.08, 5.4);
      milo.rig.root.rotation.y = Math.PI;
      applyBodyPose(milo.rig, "kneel_hold", t, 0.2);
      updateBlenderHDFace(milo.face, t, "crying", null, 0.2, false, true);
      signSorry.visible = true;
      signSorry.position.set(0.0, 1.15 + Math.sin(t * 2) * 0.015, 4.48);
      signSorry.rotation.set(-0.14, Math.PI, 0);
      if (t < 111.35) {
        const u = smooth(t, 109.2, 111.35);
        setCamLook(this.townCam, lerp3([0.0, 1.55, 2.05], [0.0, 1.48, 2.25], u), [0.0, 1.28, 4.55], 40);
      } else {
        signSorry.position.y = THREE.MathUtils.lerp(1.15, 0.45, smooth(t, 111.35, 112.1));
        setCamLook(this.townCam, [0.0, 1.54, 2.45], [0.0, 1.62, 5.4], 36);
      }
    } else {
      // Smooth dramatic tilt & zoom straight UP through open 3rd-floor window onto EMPTY CHAIR!
      const u = smooth(t, 112.40, 115.60);
      if (u < 0.45) {
        const k = u / 0.45;
        setCamLook(this.townCam, lerp3([0.0, 3.2, 2.5], [0.0, 8.2, 4.8], k), lerp3([0.0, 6.2, 8.4], [0.0, 7.9, 9.75], k), 44);
      } else {
        const k = (u - 0.45) / 0.55;
        setCamLook(this.townCam, lerp3([0.0, 8.2, 4.8], [0.0, 8.25, 6.25], k), [0.0, 7.82, 9.75], 40);
      }
    }
    return { scene: this.townScene, cam: this.townCam };
  }
}
