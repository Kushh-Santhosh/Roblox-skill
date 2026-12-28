import * as THREE from "three";
import { staticFile } from "remotion";
import { applyBodyPose, type R15Rig } from "./characterAnim";
import { updateBlenderHDFace, type WordCue } from "./comicFace2D";
import { createAssetVaultV2, spawnV2Actor, type AssetVaultV2, type V2ActorInst } from "./reel001Envs";
import { buildAllReel005Sets, type Reel005SetsBundle } from "./setsReel005";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadSkyPresetHDR,
  type RealismComposerHandle,
} from "./realismEngine";

const D2R = Math.PI / 180;

function smooth01(t: number, a: number, b: number) {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function faceToward(rig: R15Rig, tx: number, tz: number) {
  const dx = tx - rig.root.position.x;
  const dz = tz - rig.root.position.z;
  if (dx * dx + dz * dz > 0.0001) rig.root.rotation.y = Math.atan2(dx, dz);
}

export class Video005Director {
  private scene!: THREE.Scene;
  private cam!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: RealismComposerHandle;
  private vault!: AssetVaultV2;
  private sets!: Reel005SetsBundle;

  private skies!: {
    sunsetWarm: { bg: THREE.Texture; env: THREE.Texture };
    dayMorning: { bg: THREE.Texture; env: THREE.Texture };
  };
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private cast: Record<string, V2ActorInst> = {};
  private envMode = "";

  async init(renderer: THREE.WebGLRenderer, width: number, height: number) {
    this.renderer = renderer;
    const baseUrl = staticFile("").replace(/\/$/, "");

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#f0e4d2");
    this.cam = new THREE.PerspectiveCamera(50, width / height, 0.08, 260);

    this.sun = new THREE.DirectionalLight("#ffdca8", 2.1);
    this.sun.position.set(12, 22, -16);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 65;
    const d = 18;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0004;

    this.hemi = new THREE.HemisphereLight("#fff1dc", "#5a4b3c", 0.85);
    this.rimLight = new THREE.DirectionalLight("#ffe4be", 0.45);
    this.rimLight.position.set(-10, 10, 14);
    this.scene.add(this.sun, this.hemi, this.rimLight);

    this.composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.46,
      strength: 0.20,
      radius: 0.30,
    });

    const [vault, sunsetWarm, dayMorning] = await Promise.all([
      createAssetVaultV2(baseUrl, renderer),
      loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
      loadSkyPresetHDR(baseUrl, renderer, "day_kloetzle"),
    ]);
    this.skies = { sunsetWarm, dayMorning };
    this.vault = vault;
    this.sets = await buildAllReel005Sets(baseUrl, this.vault);

    this.scene.add(
      this.sets.houseGroup,
      this.sets.kitchenGroup,
      this.sets.neighborhoodGroup,
      this.sets.notebookRoot,
      this.sets.tearDropMesh,
      this.sets.photoAlbumRoot,
      this.sets.flowerBouquetRoot,
      this.sets.cloudsWarm,
      this.sets.cloudsMorning,
    );

    const specs: Array<[string, string, number, boolean]> = [
      ["noah", "noah", 1.1, true],
      ["youngNoah", "young_noah", 2.2, true],
      ["grandma", "grandma_rose", 3.3, true],
      ["grandmaBake", "grandma_baking", 4.4, true],
      ["mom", "mom", 5.5, true],
      ["otherGrandson", "ben", 6.6, true],
    ];
    const actors = await Promise.all(
      specs.map(([key, slug, seed, hasFace]) => spawnV2Actor(this.scene, this.vault, slug, key, seed, hasFace)),
    );
    for (let i = 0; i < specs.length; i++) {
      this.cast[specs[i][0]] = actors[i];
    }
  }

  private setEnvironmentMode(mode: "indoor_warm" | "kitchen_present" | "neighborhood" | "flashback" | "morning_bright" | "emotional_dim") {
    const isKitchen = mode === "flashback" || mode === "kitchen_present";
    const isNeighborhood = mode === "neighborhood";
    this.sets.houseGroup.visible = !isKitchen && !isNeighborhood;
    this.sets.kitchenGroup.visible = isKitchen;
    this.sets.neighborhoodGroup.visible = isNeighborhood;
    this.sets.cloudsWarm.visible = mode === "indoor_warm" || mode === "flashback" || mode === "kitchen_present";
    this.sets.cloudsMorning.visible = mode === "morning_bright" || mode === "emotional_dim" || isNeighborhood;

    if (this.envMode === mode) return;
    this.envMode = mode;

    if (mode === "indoor_warm" || mode === "kitchen_present") {
      applyCloudSkyToScene(this.scene, this.skies.sunsetWarm, { bgIntensity: 0.65, envIntensity: 0.50, skyYawRad: 0.25 });
      this.scene.fog = new THREE.FogExp2("#ebd2b6", 0.0022);
      this.sun.color.set("#ffd9a0");
      this.sun.intensity = mode === "kitchen_present" ? 1.35 : 2.05;
      this.hemi.intensity = mode === "kitchen_present" ? 0.60 : 0.88;
      this.sets.roomSoftFill.intensity = 5.5;
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.hallLight.intensity = 10.0;
    } else if (mode === "neighborhood") {
      applyCloudSkyToScene(this.scene, this.skies.dayMorning, { bgIntensity: 0.85, envIntensity: 0.68, skyYawRad: 0.15 });
      this.scene.fog = new THREE.FogExp2("#dde9f5", 0.0018);
      this.sun.color.set("#fff4dc");
      this.sun.intensity = 2.15;
      this.hemi.intensity = 0.88;
    } else if (mode === "flashback") {
      applyCloudSkyToScene(this.scene, this.skies.sunsetWarm, { bgIntensity: 0.62, envIntensity: 0.45, skyYawRad: 0.0 });
      this.scene.fog = new THREE.FogExp2("#f6dec0", 0.0018);
      this.sun.color.set("#ffe6bd");
      this.sun.intensity = 1.40;
      this.hemi.intensity = 0.62;
    } else if (mode === "morning_bright") {
      applyCloudSkyToScene(this.scene, this.skies.dayMorning, { bgIntensity: 0.72, envIntensity: 0.62, skyYawRad: 0.15 });
      this.scene.fog = new THREE.FogExp2("#dce8f4", 0.0020);
      this.sun.color.set("#fff2da");
      this.sun.intensity = 2.30;
      this.hemi.intensity = 0.92;
      this.sets.roomSoftFill.intensity = 10.5;
      this.sets.bedLampLight.intensity = 11.0;
      this.sets.hallLight.intensity = 18.0;
    } else {
      applyCloudSkyToScene(this.scene, this.skies.dayMorning, { bgIntensity: 0.52, envIntensity: 0.45, skyYawRad: 0.15 });
      this.scene.fog = new THREE.FogExp2("#c8d2de", 0.0032);
      this.sun.color.set("#ffe8cc");
      this.sun.intensity = 1.65;
      this.hemi.intensity = 0.75;
      this.sets.roomSoftFill.intensity = 7.5;
      this.sets.bedLampLight.intensity = 14.0;
    }
  }

  private hideAllCastAndProps() {
    for (const a of Object.values(this.cast)) {
      a.rig.root.visible = false;
      a.rig.root.rotation.order = "XYZ";
      a.rig.root.rotation.set(0, 0, 0);
      a.rig.root.scale.setScalar(1.0);
    }
    if (this.sets.doorPivot) this.sets.doorPivot.rotation.set(0, 0, 0);
    this.sets.notebookRoot.visible = false;
    this.sets.notebookRoot.rotation.set(0, 0, 0);
    this.sets.notebookRoot.scale.setScalar(1.0);
    if (this.sets.nbTurnPivot) this.sets.nbTurnPivot.rotation.set(0, 0, 0);
    this.sets.tearDropMesh.visible = false;
    this.sets.photoAlbumRoot.visible = false;
    this.sets.photoAlbumRoot.rotation.set(0, 0, 0);
    this.sets.photoAlbumRoot.scale.setScalar(1.0);
    this.sets.flowerBouquetRoot.visible = false;
    this.sets.flowerBouquetRoot.rotation.set(0, 0, 0);
    this.sets.flowerBouquetRoot.scale.setScalar(1.0);
  }

  private setNotebookRightPage(mode: "entries" | "final") {
    const m = this.sets.nbRightPage?.material as THREE.MeshStandardMaterial | undefined;
    if (m) {
      const target = mode === "final" ? this.sets.nbFinalTex : this.sets.nbEntriesTex;
      if (m.map !== target) {
        m.map = target;
        m.needsUpdate = true;
      }
    }
  }

  private place(
    id: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    state: Parameters<typeof applyBodyPose>[1],
    t: number,
    faceMood: Parameters<typeof updateBlenderHDFace>[2],
    activeWord: WordCue | null,
    extra?: { isSpeak?: boolean; tears?: boolean; sweat?: boolean },
  ) {
    const a = this.cast[id];
    a.rig.root.visible = true;
    a.rig.root.position.set(x, y, z);
    a.rig.root.rotation.y = yaw;
    applyBodyPose(a.rig, state, t, a.seed, extra?.isSpeak ?? false);
    if (a.face) {
      updateBlenderHDFace(a.face, t, faceMood, activeWord, a.seed, extra?.sweat ?? false, extra?.tears ?? false);
    }
    return a.rig;
  }

  /** Seats Grandma Rose comfortably in her Quilted Armchair (`(+1.68, -1.52)` facing bedroom center/bed cleanly). */
  private placeGrandmaInChair(
    t: number,
    mood: Parameters<typeof updateBlenderHDFace>[2],
    activeWord: WordCue | null,
    isSpeak = false,
  ) {
    const gRig = this.place("grandma", 1.68, 0.24, -1.52, -2.05, "sit", t, mood, activeWord, { isSpeak });
    return gRig;
  }

  /** Places the Flower Bouquet resting cleanly on top of the Bedroom Bedside Table. */
  private placeBouquetOnNightstand() {
    this.sets.flowerBouquetRoot.visible = true;
    this.sets.flowerBouquetRoot.position.set(-0.38, 0.86, -3.12);
    this.sets.flowerBouquetRoot.rotation.set(0.18, 0.4, 0.08);
    this.sets.flowerBouquetRoot.scale.setScalar(1.15);
  }

  update(t: number, activeWord: WordCue | null) {
    this.hideAllCastAndProps();
    for (const v of this.sets.volRigs) v.update(t);
    for (let i = 0; i < this.sets.outTrees.length; i++) {
      this.sets.outTrees[i].rotation.z = Math.sin(t * 1.4 + i) * 0.025;
    }
    if (this.sets.clockMin) this.sets.clockMin.rotation.z = -t * 0.08;

    // =====================================================================
    // SCENE 1 — THE STRANGE RELATIONSHIP (`0.00 -> 9.70s`, Shots 1–3)
    // =====================================================================

    // SHOT 1 (`0.00 -> 3.30s`): Noah opens door, walks toward Grandma and waves; she looks w/ unfamiliar smile
    if (t < 3.30) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t;
      const doorOpen = smooth01(lt, 0.0, 0.75);
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -doorOpen * 1.32;

      this.placeGrandmaInChair(t, "smile", null, false);

      if (lt < 1.85) {
        // Cut 1: Medium-wide from inside bedroom near foot of bed facing entrance + Grandma seated right!
        const walkU = smooth01(lt, 0.15, 1.75);
        const nx = THREE.MathUtils.lerp(-2.35, -1.15, walkU);
        const nz = THREE.MathUtils.lerp(-4.35, -1.85, walkU);
        const nRig = this.place("noah", nx, 0.0, nz, 0.85, walkU > 0.85 ? "idle" : "walk", t, "friendly", activeWord, { isSpeak: !!activeWord });
        faceToward(nRig, 1.68, -1.52);
        if (nRig.shR) nRig.shR.rotation.set(-115 * D2R, 0, Math.sin(t * 10) * 16 * D2R - 20 * D2R);
        this.cam.fov = 62;
        this.cam.position.set(1.15, 1.88, 2.35);
        this.cam.lookAt(-0.45, 1.48, -2.25);
      } else {
        // Cut 2: Over-the-shoulder shot behind Noah (`clear left framing!`) looking cleanly at smiling Grandma Rose!
        if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -1.32;
        const nRig = this.place("noah", -1.25, 0.0, -1.85, 1.48, "talk", t, "friendly", activeWord, { isSpeak: !!activeWord });
        faceToward(nRig, 1.68, -1.52);
        if (nRig.shR) nRig.shR.rotation.set(-55 * D2R, -12 * D2R, Math.sin(t * 8) * 10 * D2R);
        this.cam.fov = 54;
        this.cam.position.set(-2.25, 2.26, -0.35);
        this.cam.lookAt(1.65, 1.66, -1.52);
      }

    // SHOT 2 (`3.30 -> 6.60s`): "But yesterday, she told me she already had a grandson."
    } else if (t < 6.60) {
      const lt = t - 3.30;
      if (lt < 1.05) {
        // Cut 1: Grandma Rose speaking warmly from armchair
        this.setEnvironmentMode("indoor_warm");
        const gRig = this.placeGrandmaInChair(t, "glee", activeWord, true);
        gRig.headJ.rotation.y = 8 * D2R;
        if (gRig.shR) gRig.shR.rotation.set(-72 * D2R, -12 * D2R, -10 * D2R);
        this.cam.fov = 50;
        this.cam.position.set(-0.75, 1.82, -0.35);
        this.cam.lookAt(1.35, 1.64, -1.65);
      } else if (lt < 2.45) {
        // Cut 2: Warm memory video clip of Grandma Rose & a DIFFERENT grandson (`blonde varsity boy`) laughing outdoors!
        this.setEnvironmentMode("morning_bright");
        const vu = smooth01(lt, 1.05, 2.45);
        const walkZ = THREE.MathUtils.lerp(-10.2, -9.2, vu);
        const gRig = this.place("grandma", 0.70, 0.0, walkZ, 0.14, "walk", t, "glee", null);
        if (gRig.shR) gRig.shR.rotation.set(-22 * D2R, 8 * D2R, -12 * D2R);
        const oRig = this.place("otherGrandson", 2.05, 0.0, walkZ + 0.10, -0.16, "walk", t, "glee", null);
        if (oRig.shL) oRig.shL.rotation.set(-26 * D2R, -10 * D2R, 14 * D2R);
        if (oRig.shR) oRig.shR.rotation.set(-18 * D2R, 6 * D2R, -12 * D2R);
        this.cam.fov = 54;
        this.cam.position.set(1.38, 1.62, THREE.MathUtils.lerp(-4.6, -5.3, vu));
        this.cam.lookAt(1.38, 1.56, walkZ);
      } else {
        // Cut 3: Close-up of Noah's face — smile disappears into confused hurt (`sad`)
        this.setEnvironmentMode("indoor_warm");
        const mood = lt < 2.75 ? "huh" : "sad";
        const nRig = this.place("noah", -0.95, 0.0, -1.75, 1.48, "idle", t, mood, null, { isSpeak: false });
        faceToward(nRig, 1.68, -1.52);
        this.cam.fov = 44;
        this.cam.position.set(0.95, 1.94, -1.15);
        this.cam.lookAt(-0.95, 1.86, -1.75);
      }

    // SHOT 3 (`6.60 -> 9.70s`): "The strange part? She was looking straight at me."
    } else if (t < 9.70) {
      // Wide-angle shot from their LEFT side (`+X`), showing BOTH Grandma Rose & Noah sitting side-by-side on bed while she looks straight at him!
      this.setEnvironmentMode("indoor_warm");
      const u = smooth01(t, 6.60, 9.70);
      const gRig = this.place("grandma", -3.30, 0.28, 0.20, 0.68, "sit", t, "smile", null, { isSpeak: false });
      gRig.headJ.rotation.y = 48 * D2R; // Turned straight at Noah!
      const nRig = this.place("noah", -1.95, 0.28, 0.08, -0.20, "sit", t, "huh", null, { isSpeak: false });
      nRig.headJ.rotation.set(-6 * D2R, -28 * D2R, 0);

      this.cam.fov = 70;
      this.cam.position.set(THREE.MathUtils.lerp(1.75, 1.40, u), 1.90, THREE.MathUtils.lerp(3.55, 3.20, u));
      this.cam.lookAt(-2.68, 1.46, -0.20);

    // =====================================================================
    // SCENE 2 — THE MEMORIES (`9.70 -> 31.60s`, Shots 4–11, dynamic 1–2s cuts + moving cameras!)
    // =====================================================================

    // SHOT 4 (`9.70 -> 13.10s`): "My name is Noah, and Grandma Rose has been forgetting things lately."
    } else if (t < 13.10) {
      const lt = t - 9.70;
      if (lt < 1.70) {
        // Cut 1 (Wide->Medium push-in): Grandma stops mid-step in bedroom touching her forehead confused, forgetting what she came for!
        this.setEnvironmentMode("indoor_warm");
        const u = smooth01(lt, 0.0, 1.70);
        const gRig = this.place("grandma", 0.45, 0.0, -1.55, -1.25, "idle", t, "huh", null, { isSpeak: false });
        gRig.headJ.rotation.set(4 * D2R, Math.sin(t * 2.5) * 14 * D2R, 8 * D2R);
        if (gRig.shR) gRig.shR.rotation.set(-132 * D2R, -28 * D2R, 18 * D2R); // Touching temple confused!
        const nRig = this.place("noah", -1.95, 0.0, -2.55, 0.95, "idle", t, "sad", null, { isSpeak: false });
        faceToward(nRig, 0.45, -1.55);

        this.cam.fov = THREE.MathUtils.lerp(60, 48, u);
        this.cam.position.set(THREE.MathUtils.lerp(-2.15, -0.85, u), THREE.MathUtils.lerp(1.96, 1.82, u), THREE.MathUtils.lerp(1.85, 0.45, u));
        this.cam.lookAt(0.25, 1.66, -1.65);
      } else {
        // Cut 2 (Wide->Close push-in in Kitchen): Grandma stands bewildered in front of baking counter/bowl, forgetting what she was doing!
        this.setEnvironmentMode("kitchen_present");
        const u = smooth01(lt, 1.70, 3.40);
        const gRig = this.place("grandma", 0.0, 0.0, -0.65, 0.08, "idle", t, "huh", null, { isSpeak: false });
        gRig.headJ.rotation.set(8 * D2R, Math.sin(t * 3.0) * 16 * D2R, -6 * D2R);
        if (gRig.shR) gRig.shR.rotation.set(-54 * D2R, 26 * D2R, 24 * D2R); // Shrugging palms out confused!
        if (gRig.shL) gRig.shL.rotation.set(-54 * D2R, -26 * D2R, -24 * D2R);

        this.cam.fov = THREE.MathUtils.lerp(56, 44, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.95, -0.15, u), THREE.MathUtils.lerp(1.96, 1.78, u), THREE.MathUtils.lerp(3.65, 2.35, u));
        this.cam.lookAt(0.0, 1.56, -0.55);
      }

    // SHOT 5 (`13.10 -> 15.00s`): "Sometimes she calls me a stranger."
    } else if (t < 15.00) {
      this.setEnvironmentMode("indoor_warm");
      const u = smooth01(t, 13.10, 15.00);
      const gRig = this.placeGrandmaInChair(t, "huh", null, false);
      gRig.torsoJ.rotation.y = 22 * D2R;
      gRig.headJ.rotation.y = 18 * D2R;
      if (gRig.shR) gRig.shR.rotation.set(-68 * D2R, -18 * D2R, -15 * D2R);
      const nRig = this.place("noah", -0.65, 0.0, -1.40, 1.50, "idle", t, "sad", null, { isSpeak: false });
      faceToward(nRig, 1.68, -1.52);
      nRig.headJ.rotation.x = 18 * D2R;
      // Dynamic OTS wide-to-close push-in behind Grandma facing hurt Noah
      this.cam.fov = THREE.MathUtils.lerp(56, 44, u);
      this.cam.position.set(THREE.MathUtils.lerp(2.95, 2.15, u), THREE.MathUtils.lerp(2.04, 1.90, u), THREE.MathUtils.lerp(-0.45, -1.05, u));
      this.cam.lookAt(-0.55, 1.68, -1.42);

    // SHOT 6 (`15.00 -> 16.80s`): "Sometimes she thinks I'm her neighbor."
    } else if (t < 16.80) {
      // Wide-angle TWO HOUSES exterior (`neighborhoodGroup`): Grandma outside her house (left) waving "Hi neighbor!" to Noah outside neighbor house (right)!
      this.setEnvironmentMode("neighborhood");
      const u = smooth01(t, 15.00, 16.80);
      const gRig = this.place("grandma", -3.4, 0.08, 2.8, 1.25, "idle", t, "friendly", null, { isSpeak: false });
      gRig.headJ.rotation.y = 18 * D2R;
      if (gRig.shR) gRig.shR.rotation.set(-134 * D2R, 0, Math.sin(t * 10) * 22 * D2R);
      const nRig = this.place("noah", 3.4, 0.08, 2.8, -1.25, "idle", t, "sad", null, { isSpeak: false });
      nRig.headJ.rotation.y = -18 * D2R;
      if (nRig.shR) nRig.shR.rotation.set(-108 * D2R, 0, Math.sin(t * 8) * 16 * D2R);

      this.cam.fov = THREE.MathUtils.lerp(66, 58, u);
      this.cam.position.set(THREE.MathUtils.lerp(-0.4, 0.3, u), THREE.MathUtils.lerp(3.25, 2.75, u), THREE.MathUtils.lerp(27.0, 21.5, u));
      this.cam.lookAt(0.0, 2.65, -4.5);

    // SHOT 7 (`16.80 -> 20.20s`): "But every time I visit, I bring her the same old photo album."
    } else if (t < 20.20) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t - 16.80;
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -1.32;
      const gRig = this.placeGrandmaInChair(t, "smile", null, false);
      if (lt < 1.70) {
        // Cut 1 (Wide->Medium tracking shot): Noah enters Grandma's room walking with the PhotoAlbum cradled in his hands!
        this.sets.bedLampLight.intensity = 2.6;
        const u = smooth01(lt, 0.0, 1.70);
        const nx = THREE.MathUtils.lerp(-2.35, -0.75, u);
        const nz = THREE.MathUtils.lerp(-4.45, -2.35, u);
        const nRig = this.place("noah", nx, 0.0, nz, 0.72, "walk", t, "sad", null, { isSpeak: false });
        faceToward(nRig, -0.42, -3.06);
        if (nRig.shR) nRig.shR.rotation.set(-66 * D2R, 14 * D2R, 18 * D2R);
        if (nRig.shL) nRig.shL.rotation.set(-66 * D2R, -14 * D2R, -18 * D2R);
        const fwd = Math.atan2(-0.42 - nx, -3.06 - nz);
        this.sets.photoAlbumRoot.visible = true;
        this.sets.photoAlbumRoot.position.set(nx + Math.sin(fwd) * 0.44, 1.30, nz + Math.cos(fwd) * 0.44);
        this.sets.photoAlbumRoot.rotation.set(0.45, fwd, 0);
        this.sets.photoAlbumRoot.scale.setScalar(1.08);

        this.cam.fov = THREE.MathUtils.lerp(62, 48, u);
        this.cam.position.set(THREE.MathUtils.lerp(1.15, 0.35, u), THREE.MathUtils.lerp(1.94, 1.78, u), THREE.MathUtils.lerp(1.45, -0.25, u));
        this.cam.lookAt(THREE.MathUtils.lerp(-1.25, -0.45, u), 1.56, THREE.MathUtils.lerp(-2.95, -2.45, u));
      } else {
        // Cut 2 (Dynamic push-in): Noah places and opens the worn album on the nightstand beside Grandma!
        this.sets.bedLampLight.intensity = 2.2;
        this.sets.roomSoftFill.intensity = 3.5;
        const u = smooth01(lt, 1.70, 3.40);
        gRig.torsoJ.rotation.x = 14 * D2R;
        const nRig = this.place("noah", 0.38, 0.0, -2.55, 0.0, "talk", t, "sad", null, { isSpeak: false });
        faceToward(nRig, -0.42, -3.06);
        if (nRig.shR) nRig.shR.rotation.set(-68 * D2R, 14 * D2R, 16 * D2R);
        if (nRig.shL) nRig.shL.rotation.set(-62 * D2R, -12 * D2R, -12 * D2R);
        this.sets.photoAlbumRoot.visible = true;
        this.sets.photoAlbumRoot.position.set(-0.42, 0.87, -3.06);
        this.sets.photoAlbumRoot.rotation.set(0.14, 0.25, 0);
        this.sets.photoAlbumRoot.scale.setScalar(1.25);

        this.cam.fov = THREE.MathUtils.lerp(54, 42, u);
        this.cam.position.set(THREE.MathUtils.lerp(-1.65, -1.08, u), THREE.MathUtils.lerp(1.66, 1.38, u), THREE.MathUtils.lerp(-2.05, -2.42, u));
        this.cam.lookAt(-0.22, 1.02, -2.92);
      }

    // SHOT 8 (`20.20 -> 22.80s`): "And there's one picture she always smiles at."
    } else if (t < 22.80) {
      this.setEnvironmentMode("indoor_warm");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 5.5;
      const lt = t - 20.20;
      const gRig = this.place("grandma", -2.15, 0.0, -1.68, 0.10, "idle", t, "smile", null, { isSpeak: false });
      gRig.torsoJ.rotation.x = 22 * D2R;
      if (gRig.shR) gRig.shR.rotation.set(-72 * D2R, -12 * D2R, 12 * D2R);
      this.place("noah", -3.05, 0.28, -0.45, 1.25, "sit", t, "smile", null, { isSpeak: false });
      this.sets.photoAlbumRoot.visible = true;
      this.sets.photoAlbumRoot.position.set(-2.35, 0.77, -0.45);
      this.sets.photoAlbumRoot.rotation.set(0, 0, 0);
      this.sets.photoAlbumRoot.scale.setScalar(1.45);

      if (lt < 1.30) {
        // Cut 1 (Wide->Medium push-in from open +Z front): Noah & Grandma smiling over the open album!
        const u = smooth01(lt, 0.0, 1.30);
        this.cam.fov = THREE.MathUtils.lerp(56, 44, u);
        this.cam.position.set(THREE.MathUtils.lerp(-2.45, -2.22, u), THREE.MathUtils.lerp(2.05, 1.56, u), THREE.MathUtils.lerp(1.25, 0.28, u));
        this.cam.lookAt(-2.32, 0.92, -0.55);
      } else {
        // Cut 2 (Top-down dynamic zoom directly into cookie-baking photo!)
        const u = smooth01(lt, 1.30, 2.60);
        this.cam.fov = THREE.MathUtils.lerp(42, 32, u);
        this.cam.position.set(THREE.MathUtils.lerp(-2.24, -2.14, u), THREE.MathUtils.lerp(1.48, 1.02, u), THREE.MathUtils.lerp(-0.34, -0.40, u));
        this.cam.lookAt(THREE.MathUtils.lerp(-2.24, -2.15, u), 0.78, -0.45);
      }

    // SHOT 9 (`22.80 -> 25.30s`): FLASHBACK — Grandma & Young Noah covered in flour baking cookies in kitchen!
    } else if (t < 25.30) {
      this.setEnvironmentMode("flashback");
      const lt = t - 22.80;
      const gb = this.place("grandmaBake", -0.62, 0.0, -0.65, 0.22, "laugh", t, "glee", null);
      if (gb.shR) gb.shR.rotation.set(-55 * D2R, 12 * D2R, 0);
      const yn = this.place("youngNoah", 0.64, 0.26, -0.60, -0.24, "laugh", t, "glee", null);
      if (yn.shL) yn.shL.rotation.set(-60 * D2R, -10 * D2R, 0);
      if (lt < 1.25) {
        const u = smooth01(lt, 0.0, 1.25);
        this.cam.fov = THREE.MathUtils.lerp(52, 46, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.45, 0.0, u), THREE.MathUtils.lerp(1.86, 1.72, u), THREE.MathUtils.lerp(4.15, 3.45, u));
        this.cam.lookAt(0.0, 1.44, -0.30);
      } else {
        const u = smooth01(lt, 1.25, 2.50);
        this.cam.fov = THREE.MathUtils.lerp(44, 38, u);
        this.cam.position.set(THREE.MathUtils.lerp(0.55, 0.15, u), THREE.MathUtils.lerp(1.76, 1.66, u), THREE.MathUtils.lerp(2.95, 2.45, u));
        this.cam.lookAt(0.02, 1.54, -0.45);
      }

    // SHOT 10 (`25.30 -> 28.40s`): "So yesterday, I asked her who the little boy was."
    } else if (t < 28.40) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t - 25.30;
      const gRig = this.placeGrandmaInChair(t, "huh", null, false);
      gRig.torsoJ.rotation.x = 12 * D2R;
      gRig.headJ.rotation.y = 14 * D2R;
      const nRig = this.place("noah", 0.32, 0.0, -2.15, 0.75, "idle", t, "sad", null, { isSpeak: false });
      faceToward(nRig, 1.55, -1.52);
      if (nRig.shR) nRig.shR.rotation.set(-72 * D2R, 12 * D2R, 18 * D2R);
      if (nRig.shL) nRig.shL.rotation.set(-58 * D2R, -10 * D2R, -12 * D2R);
      this.sets.photoAlbumRoot.visible = true;
      this.sets.photoAlbumRoot.position.set(0.96, 1.24, -1.78);
      this.sets.photoAlbumRoot.rotation.set(0.45, -0.55, 0);
      this.sets.photoAlbumRoot.scale.setScalar(1.22);

      if (lt < 1.55) {
        // Cut 1: Wide->Medium two-shot push-in from open side of bed
        const u = smooth01(lt, 0.0, 1.55);
        this.cam.fov = THREE.MathUtils.lerp(58, 50, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.65, -0.10, u), THREE.MathUtils.lerp(1.86, 1.76, u), THREE.MathUtils.lerp(1.85, 1.05, u));
        this.cam.lookAt(0.98, 1.56, -1.75);
      } else {
        // Cut 2: Closer moving side-push onto Grandma studying the photo carefully!
        const u = smooth01(lt, 1.55, 3.10);
        this.cam.fov = THREE.MathUtils.lerp(46, 38, u);
        this.cam.position.set(THREE.MathUtils.lerp(0.10, 0.45, u), THREE.MathUtils.lerp(1.78, 1.70, u), THREE.MathUtils.lerp(0.35, -0.45, u));
        this.cam.lookAt(1.42, 1.62, -1.58);
      }

    // SHOT 11 (`28.40 -> 31.60s`): "She smiled and said, 'I wish I could meet him again.'"
    } else if (t < 31.60) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t - 28.40;
      const gSpeak = t >= 30.05 && t <= 31.35;
      this.placeGrandmaInChair(t, "smile", gSpeak ? activeWord : null, gSpeak);
      const nRig = this.place("noah", -0.25, 0.0, -1.15, 1.30, "frozen", t, "shocked", null, { isSpeak: false });
      faceToward(nRig, 1.68, -1.52);
      if (lt < 2.25) {
        const u = smooth01(lt, 0.0, 2.25);
        this.cam.fov = THREE.MathUtils.lerp(48, 38, u);
        this.cam.position.set(THREE.MathUtils.lerp(0.05, 0.42, u), THREE.MathUtils.lerp(1.82, 1.72, u), THREE.MathUtils.lerp(-2.42, -2.08, u));
        this.cam.lookAt(1.68, 1.68, -1.52);
      } else {
        const u = smooth01(lt, 2.25, 3.20);
        this.cam.fov = THREE.MathUtils.lerp(48, 38, u);
        this.cam.position.set(THREE.MathUtils.lerp(1.15, 0.82, u), THREE.MathUtils.lerp(1.92, 1.84, u), THREE.MathUtils.lerp(-0.85, -1.15, u));
        this.cam.lookAt(-0.25, 1.80, -1.15);
      }

    // =====================================================================
    // SCENE 3 — THE PROMISE (`31.60 -> 45.55s`, Shots 12–16, wider framing + dynamic 1–2s cuts!)
    // =====================================================================

    // SHOT 12 (`31.60 -> 34.00s`): "I couldn't believe she didn't recognize me."
    } else if (t < 34.00) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t - 31.60;
      this.placeGrandmaInChair(t, "smile", null, false);
      if (lt < 1.20) {
        // Cut 1: Wide->Medium push-in showing Noah waist-up looking down at open PhotoAlbum in room
        const u = smooth01(lt, 0.0, 1.20);
        const nRig = this.place("noah", -0.35, 0.0, -1.15, 1.30, "idle", t, "sad", null, { isSpeak: false });
        faceToward(nRig, 1.68, -1.52);
        nRig.headJ.rotation.x = 16 * D2R;
        if (nRig.shR) nRig.shR.rotation.set(-64 * D2R, 14 * D2R, 14 * D2R);
        if (nRig.shL) nRig.shL.rotation.set(-64 * D2R, -14 * D2R, -14 * D2R);
        this.sets.photoAlbumRoot.visible = true;
        this.sets.photoAlbumRoot.position.set(0.18, 1.24, -1.25);
        this.sets.photoAlbumRoot.rotation.set(0.35, -1.25, 0);
        this.sets.photoAlbumRoot.scale.setScalar(1.08);
        this.cam.fov = THREE.MathUtils.lerp(58, 50, u);
        this.cam.position.set(THREE.MathUtils.lerp(2.25, 1.75, u), THREE.MathUtils.lerp(2.02, 1.88, u), THREE.MathUtils.lerp(-3.25, -2.85, u));
        this.cam.lookAt(-0.18, 1.38, -1.20);
      } else {
        // Cut 2: Medium shot push-in as Noah lifts eyes toward Grandma forcing a hurt smile (`full upper body in frame!`)
        const u = smooth01(lt, 1.20, 2.40);
        const nRig = this.place("noah", -0.35, 0.0, -1.15, 1.30, "idle", t, "sad", null, { isSpeak: false });
        faceToward(nRig, 1.68, -1.52);
        nRig.headJ.rotation.x = THREE.MathUtils.lerp(14, 2, u) * D2R;
        this.cam.fov = THREE.MathUtils.lerp(54, 48, u);
        this.cam.position.set(THREE.MathUtils.lerp(1.85, 1.35, u), THREE.MathUtils.lerp(1.92, 1.82, u), THREE.MathUtils.lerp(-2.85, -2.55, u));
        this.cam.lookAt(-0.35, 1.48, -1.15);
      }

    // SHOT 13 (`34.00 -> 37.80s`): "But then she suddenly held my hand and asked, 'Will you come visit me tomorrow?'"
    } else if (t < 37.80) {
      this.setEnvironmentMode("indoor_warm");
      const lt = t - 34.00;
      const grabU = smooth01(lt, 0.08, 0.85);
      const gSpeak = t >= 36.35 && t <= 37.55;
      const gRig = this.placeGrandmaInChair(t, "smile", gSpeak ? activeWord : null, gSpeak);
      gRig.torsoJ.rotation.x = 10 * D2R;
      gRig.headJ.rotation.y = 4 * D2R;
      if (gRig.shR) gRig.shR.rotation.set(-72 * D2R * grabU, 10 * D2R, 6 * D2R);
      const nRig = this.place("noah", 0.35, 0.0, -1.05, 1.25, "idle", t, "surprise", null, { isSpeak: false });
      faceToward(nRig, 1.68, -1.52);
      if (nRig.shL) nRig.shL.rotation.set(-62 * D2R * grabU, -8 * D2R, 0);

      if (lt < 1.25) {
        // Cut 1: Medium push-in from open -Z side showing both extending arms & clasping hands cleanly with upper bodies!
        const u = smooth01(lt, 0.0, 1.25);
        this.cam.fov = THREE.MathUtils.lerp(58, 50, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.85, -0.35, u), THREE.MathUtils.lerp(1.88, 1.72, u), THREE.MathUtils.lerp(-3.45, -2.95, u));
        this.cam.lookAt(1.05, 1.32, -1.28);
      } else if (lt < 2.35) {
        // Cut 2: Wide two-shot moving push-in showing full seated Grandma + standing Noah holding hands by window!
        const u = smooth01(lt, 1.25, 2.35);
        this.cam.fov = THREE.MathUtils.lerp(62, 54, u);
        this.cam.position.set(THREE.MathUtils.lerp(-1.65, -1.05, u), THREE.MathUtils.lerp(1.98, 1.84, u), THREE.MathUtils.lerp(-3.55, -3.10, u));
        this.cam.lookAt(1.05, 1.36, -1.28);
      } else {
        // Cut 3: Medium front push-in on Grandma seated in chair asking `'Will you come visit me tomorrow?'`
        const u = smooth01(lt, 2.35, 3.80);
        this.cam.fov = THREE.MathUtils.lerp(52, 46, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.45, -0.10, u), THREE.MathUtils.lerp(1.84, 1.76, u), THREE.MathUtils.lerp(-3.35, -2.95, u));
        this.cam.lookAt(1.68, 1.46, -1.52);
      }

    // SHOT 14 (`37.80 -> 39.40s`): "I promised I would."
    } else if (t < 39.40) {
      this.setEnvironmentMode("indoor_warm");
      const u = smooth01(t, 37.80, 39.40);
      this.placeGrandmaInChair(t, "smile", null, false);
      const nRig = this.place("noah", 0.35, 0.0, -1.05, 1.25, "idle", t, "smile", null, { isSpeak: false });
      faceToward(nRig, 1.68, -1.52);
      nRig.headJ.rotation.x = Math.sin(u * Math.PI * 3) * 11 * D2R; // Reassuring nod!
      if (nRig.shL) nRig.shL.rotation.set(-62 * D2R, -8 * D2R, 0);
      // Medium push-in from -Z side clear of Grandma showing Noah waist-up nodding with full arms & bedroom space!
      this.cam.fov = THREE.MathUtils.lerp(56, 48, u);
      this.cam.position.set(THREE.MathUtils.lerp(1.55, 1.32, u), THREE.MathUtils.lerp(1.90, 1.84, u), THREE.MathUtils.lerp(-3.35, -2.95, u));
      this.cam.lookAt(0.35, 1.48, -1.05);

    // SHOT 15 (`39.40 -> 42.25s`): "The next morning, I arrived with her favorite flowers."
    } else if (t < 42.25) {
      this.setEnvironmentMode("morning_bright");
      const lt = t - 39.40;
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -0.18;
      const mRigPre = this.place("mom", -1.65, 0.0, -4.65, Math.PI, "cry_stand", t, "crying", null, { tears: true });
      faceToward(mRigPre, -3.45, -7.6);

      if (lt < 1.40) {
        // Cut 1 (Wide hallway tracking): Bright morning arrival! Full-body Noah walks happily up the hallway w/ bouquet!
        const u = smooth01(lt, 0.0, 1.40);
        const nz = THREE.MathUtils.lerp(-11.2, -9.2, u);
        const nRig = this.place("noah", -2.35, 0.0, nz, 0.0, "walk", t, "glee", null, { isSpeak: false });
        if (nRig.shR) nRig.shR.rotation.set(-66 * D2R, 18 * D2R, 18 * D2R);
        if (nRig.shL) nRig.shL.rotation.set(-66 * D2R, -18 * D2R, -18 * D2R);
        this.sets.flowerBouquetRoot.visible = true;
        this.sets.flowerBouquetRoot.position.set(-2.35, 1.24, nz + 0.62);
        this.sets.flowerBouquetRoot.rotation.set(0.36, 0.10, 0.0);

        this.cam.fov = THREE.MathUtils.lerp(60, 52, u);
        this.cam.position.set(THREE.MathUtils.lerp(-1.75, -1.95, u), THREE.MathUtils.lerp(1.94, 1.84, u), THREE.MathUtils.lerp(-5.15, -5.85, u));
        this.cam.lookAt(-2.35, 1.38, nz);
      } else {
        // Cut 2 (Medium tracking): Noah walking cheerfully holding bouquet cleanly with full upper body & hallway!
        const u = smooth01(lt, 1.40, 2.85);
        const nz = THREE.MathUtils.lerp(-9.2, -7.5, u);
        const nRig = this.place("noah", -2.38, 0.0, nz, 0.0, "walk", t, "glee", null, { isSpeak: false });
        if (nRig.shR) nRig.shR.rotation.set(-66 * D2R, 18 * D2R, 18 * D2R);
        if (nRig.shL) nRig.shL.rotation.set(-66 * D2R, -18 * D2R, -18 * D2R);
        this.sets.flowerBouquetRoot.visible = true;
        this.sets.flowerBouquetRoot.position.set(-2.38, 1.24, nz + 0.62);
        this.sets.flowerBouquetRoot.rotation.set(0.36, 0.10, 0.0);

        this.cam.fov = THREE.MathUtils.lerp(56, 48, u);
        this.cam.position.set(THREE.MathUtils.lerp(-3.05, -2.65, u), THREE.MathUtils.lerp(1.82, 1.72, u), THREE.MathUtils.lerp(-4.65, -5.15, u));
        this.cam.lookAt(-2.35, 1.38, nz + 0.15);
      }

    // SHOT 16 (`42.25 -> 45.55s`): "But my mom was standing outside her room, crying."
    } else if (t < 45.55) {
      this.setEnvironmentMode("morning_bright");
      const lt = t - 42.25;
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -0.18;
      const nRig = this.place("noah", -3.45, 0.0, -7.6, 0.25, "frozen", t, "surprise", null, { isSpeak: false });
      faceToward(nRig, -1.65, -4.65);
      if (nRig.shR) nRig.shR.rotation.set(-48 * D2R, 0, -8 * D2R);
      this.sets.flowerBouquetRoot.visible = true;
      this.sets.flowerBouquetRoot.position.set(-3.12, 1.12, -7.12);
      this.sets.flowerBouquetRoot.rotation.set(0.38, 0.2, 0.0);

      // Mom standing beside shut bedroom door w/ face covered, quietly crying!
      const mRig = this.place("mom", -1.65, 0.0, -4.65, Math.PI, "cry_stand", t, "crying", null, { tears: true });
      faceToward(mRig, -3.45, -7.6);

      if (lt < 1.65) {
        // Cut 1: Wide hallway push-in showing BOTH full-body Noah w/ flowers (left) + Mom crying by bedroom door (right)!
        const u = smooth01(lt, 0.0, 1.65);
        this.cam.fov = THREE.MathUtils.lerp(60, 52, u);
        this.cam.position.set(THREE.MathUtils.lerp(-1.55, -1.85, u), THREE.MathUtils.lerp(2.04, 1.90, u), THREE.MathUtils.lerp(-10.6, -9.4, u));
        this.cam.lookAt(-2.45, 1.38, -5.85);
      } else {
        // Cut 2: Medium-wide push-in ahead of Noah onto Mom crying outside Grandma's closed door!
        const u = smooth01(lt, 1.65, 3.30);
        this.cam.fov = THREE.MathUtils.lerp(56, 48, u);
        this.cam.position.set(THREE.MathUtils.lerp(-2.35, -2.10, u), THREE.MathUtils.lerp(1.92, 1.84, u), THREE.MathUtils.lerp(-7.25, -6.55, u));
        this.cam.lookAt(-1.65, 1.48, -4.65);
      }

    // =====================================================================
    // SCENE 4 — THE LOSS (`45.55 -> 50.45s`, Shots 17–18, wider framing + dynamic 1–2s cuts!)
    // =====================================================================

    // SHOT 17 (`45.55 -> 47.70s`): "Grandma had passed away during the night."
    } else if (t < 47.70) {
      this.setEnvironmentMode("emotional_dim");
      const u = smooth01(t, 45.55, 47.70);
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -0.18;
      // Mom quietly weeping behind Noah by door; Noah lowers his head & slowly drops his flower arm in tears!
      const mRig = this.place("mom", -1.65, 0.0, -4.65, Math.PI, "cry_stand", t, "crying", null, { tears: true });
      faceToward(mRig, -3.45, -7.6);
      const nRig = this.place("noah", -3.45, 0.0, -7.6, 0.25, "idle", t, u > 0.35 ? "crying" : "shocked", null, { tears: u > 0.35, isSpeak: false });
      faceToward(nRig, -1.65, -4.65);
      nRig.headJ.rotation.x = u * 16 * D2R;
      if (nRig.shR) nRig.shR.rotation.set(THREE.MathUtils.lerp(-46, -12, u) * D2R, 6 * D2R, -12 * D2R);
      if (nRig.shL) nRig.shL.rotation.set(THREE.MathUtils.lerp(-35, -8, u) * D2R, -6 * D2R, 12 * D2R);
      this.sets.flowerBouquetRoot.visible = true;
      // Follows Noah's lowered right hand cleanly beside his hip (`yaw ≈ 0.55 rad -> right hand at (-2.96, y, -7.32)`)
      this.sets.flowerBouquetRoot.position.set(THREE.MathUtils.lerp(-3.04, -2.92, u), THREE.MathUtils.lerp(1.06, 0.72, u), THREE.MathUtils.lerp(-7.18, -7.35, u));
      this.sets.flowerBouquetRoot.rotation.set(THREE.MathUtils.lerp(0.45, 1.35, u), 0.35, 0.10);

      // Wide->Medium low-angle push-in inside hallway (`z <= -5.05` clear of Mom's coat & BackWall!) showing Noah lowering flowers!
      this.cam.fov = THREE.MathUtils.lerp(60, 50, u);
      this.cam.position.set(THREE.MathUtils.lerp(-2.50, -2.75, u), THREE.MathUtils.lerp(1.48, 1.38, u), THREE.MathUtils.lerp(-5.05, -5.55, u));
      this.cam.lookAt(-3.35, 1.44, -7.50);

    // SHOT 18 (`47.70 -> 50.45s`): "I thought I'd never hear her call me by my name again."
    } else if (t < 50.45) {
      this.setEnvironmentMode("emotional_dim");
      const lt = t - 47.70;
      const nRig = this.place("noah", -2.55, 0.28, 0.18, 0.95, "cry_sit", t, "crying", null, { tears: true, isSpeak: false });
      nRig.headJ.rotation.y = 18 * D2R;
      this.sets.flowerBouquetRoot.visible = true;
      this.sets.flowerBouquetRoot.position.set(-2.02, 0.80, -0.52);
      this.sets.flowerBouquetRoot.rotation.set(1.25, 0.5, 0.2);

      if (lt < 1.35) {
        // Cut 1: Wide bedroom shot keeping full seated Noah + flowers inside frame left looking toward Grandma's empty chair right!
        const u = smooth01(lt, 0.0, 1.35);
        this.cam.fov = THREE.MathUtils.lerp(64, 58, u);
        this.cam.position.set(THREE.MathUtils.lerp(-4.05, -3.75, u), THREE.MathUtils.lerp(2.02, 1.92, u), THREE.MathUtils.lerp(2.95, 2.40, u));
        this.cam.lookAt(-0.95, 1.32, -0.95);
      } else {
        // Cut 2: Smooth wide->medium push-in framing Grandma's whole empty armchair beside the sunlit window!
        const u = smooth01(lt, 1.35, 2.75);
        this.cam.fov = THREE.MathUtils.lerp(58, 50, u);
        this.cam.position.set(THREE.MathUtils.lerp(-0.85, -0.25, u), THREE.MathUtils.lerp(1.88, 1.74, u), THREE.MathUtils.lerp(0.45, -0.25, u));
        this.cam.lookAt(1.65, 1.25, -1.52);
      }

    // =====================================================================
    // SCENE 5 — THE NOTEBOOK MYSTERY (`50.45 -> 78.54s`, Shots 19–26, faithful storyboard + dynamic cameras!)
    // =====================================================================

    // SHOT 19 (`50.45 -> 53.40s`): "Then Mom handed me something she found under Grandma's pillow."
    } else if (t < 53.40) {
      this.setEnvironmentMode("emotional_dim");
      const lt = t - 50.45;
      this.placeBouquetOnNightstand();
      const nRig = this.place("noah", -2.35, 0.28, -0.45, 0.85, "sit", t, "sad", null, { isSpeak: false });
      faceToward(nRig, -1.05, -1.55);
      if (nRig.shR) nRig.shR.rotation.set(-54 * D2R, 12 * D2R, 10 * D2R);
      if (nRig.shL) nRig.shL.rotation.set(-50 * D2R, -12 * D2R, -10 * D2R);
      const mRig = this.place("mom", -1.05, 0.0, -1.55, 2.5, "idle", t, "sad", null, { tears: true, isSpeak: false });
      faceToward(mRig, -2.35, -0.45);
      if (mRig.shR) mRig.shR.rotation.set(-64 * D2R, 0, 0);

      this.setNotebookRightPage("entries");
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) this.sets.nbTurnPivot.visible = false;
      const hu = smooth01(lt, 0.2, 1.8);
      this.sets.notebookRoot.position.set(
        THREE.MathUtils.lerp(-1.35, -1.82, hu),
        THREE.MathUtils.lerp(1.24, 1.06, hu),
        THREE.MathUtils.lerp(-1.25, -0.82, hu),
      );
      this.sets.notebookRoot.rotation.set(0.22, 0.72, 0);
      this.sets.notebookRoot.scale.setScalar(1.30);

      if (lt < 1.40) {
        // Cut 1: Wide->Medium side-front push-in framing full Mom holding out notebook toward seated Noah!
        const u = smooth01(lt, 0.0, 1.40);
        this.cam.fov = THREE.MathUtils.lerp(66, 58, u);
        this.cam.position.set(THREE.MathUtils.lerp(0.65, 0.15, u), THREE.MathUtils.lerp(1.98, 1.84, u), THREE.MathUtils.lerp(2.35, 1.75, u));
        this.cam.lookAt(-1.65, 1.54, -1.05);
      } else {
        // Cut 2: Wide->Medium OTS behind/left of Noah as he receives the small brown notebook from Mom!
        const u = smooth01(lt, 1.40, 2.95);
        this.cam.fov = THREE.MathUtils.lerp(64, 56, u);
        this.cam.position.set(THREE.MathUtils.lerp(-3.95, -3.45, u), THREE.MathUtils.lerp(2.02, 1.88, u), THREE.MathUtils.lerp(1.95, 1.35, u));
        this.cam.lookAt(-1.50, 1.46, -1.05);
      }

    // SHOT 20 (`53.40 -> 55.85s`): "It was a small notebook filled with my name." (Top-down w/ page flips!)
    } else if (t < 55.85) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const lt = t - 53.40;
      const u = smooth01(lt, 0.0, 2.45);
      this.placeBouquetOnNightstand();
      this.place("noah", -2.35, 0.28, -1.05, 0.0, "sit", t, "surprise", null, { isSpeak: false });
      this.setNotebookRightPage("entries");
      this.sets.notebookRoot.visible = true;
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.65);
      if (this.sets.nbTurnPivot) {
        this.sets.nbTurnPivot.visible = true;
        const flip = ((lt * 1.15) % 1.0);
        this.sets.nbTurnPivot.rotation.z = Math.min(Math.PI * 0.98, flip * Math.PI);
      }
      this.cam.fov = THREE.MathUtils.lerp(42, 35, u);
      this.cam.position.set(-2.35, THREE.MathUtils.lerp(1.70, 1.44, u), -0.01);
      this.cam.lookAt(-2.35, 0.78, -0.05);

    // SHOT 21 (`55.85 -> 59.10s`): "Every page had the same sentence written in Grandma's handwriting." (~30° close push-in)
    } else if (t < 59.10) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const u = smooth01(t, 55.85, 59.10);
      this.placeBouquetOnNightstand();
      this.place("noah", -2.35, 0.28, -1.05, 0.0, "sit", t, "sad", null, { isSpeak: false });
      this.setNotebookRightPage("entries");
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) this.sets.nbTurnPivot.visible = false;
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.65);
      this.cam.fov = THREE.MathUtils.lerp(40, 33, u);
      this.cam.position.set(-2.32, THREE.MathUtils.lerp(1.38, 1.18, u), THREE.MathUtils.lerp(0.52, 0.30, u));
      this.cam.lookAt(-2.35, 0.79, -0.05);

    // SHOT 22 (`59.10 -> 64.55s`): "'Today, I forgot my Noah again...' — 90° top-down + tear drop falling on paper!"
    } else if (t < 64.55) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const lt = t - 59.10;
      const u = smooth01(lt, 0.0, 5.45);
      this.placeBouquetOnNightstand();
      this.place("noah", -2.35, 0.28, -1.05, 0.0, "cry_sit", t, "crying", null, { tears: true, isSpeak: false });
      this.setNotebookRightPage("entries");
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) this.sets.nbTurnPivot.visible = false;
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.70);

      // Tear falls cleanly onto upright right page (`NB_RightPage at x = -2.18`)
      if (lt > 2.85) {
        const dt = lt - 2.85;
        this.sets.tearDropMesh.visible = true;
        this.sets.tearDropMesh.position.set(-2.18, Math.max(0.84, 1.24 - dt * 1.45), -0.04);
        const splash = dt > 0.28 ? 1.0 + Math.min(1.6, (dt - 0.28) * 1.8) : 1.0;
        this.sets.tearDropMesh.scale.set(splash, dt > 0.28 ? 0.12 : 1.4, splash);
      }

      this.cam.fov = THREE.MathUtils.lerp(36, 31, u);
      this.cam.position.set(-2.18, THREE.MathUtils.lerp(1.42, 1.28, u), -0.01);
      this.cam.lookAt(-2.18, 0.78, -0.05);

    // SHOT 23 (`64.55 -> 66.20s`): "I turned to the last page," — side angle at page level following page turn!
    } else if (t < 66.20) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const u = smooth01(t, 64.55, 66.20);
      this.placeBouquetOnNightstand();
      this.place("noah", -2.35, 0.28, -1.05, 0.0, "sit", t, "sad", null, { isSpeak: false });
      this.setNotebookRightPage("final");
      this.sets.notebookRoot.visible = true;
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.75);
      if (this.sets.nbTurnPivot) {
        this.sets.nbTurnPivot.visible = true;
        this.sets.nbTurnPivot.rotation.z = u * Math.PI;
      }
      this.cam.fov = THREE.MathUtils.lerp(38, 32, u);
      this.cam.position.set(THREE.MathUtils.lerp(-1.85, -2.35, u), 0.94, THREE.MathUtils.lerp(0.58, 0.48, u));
      this.cam.lookAt(-2.35, 0.84, -0.05);

    // SHOT 24 (`66.20 -> 68.40s`): "and there was one final sentence." (Top-down blur->focus in Composition)
    } else if (t < 68.40) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const u = smooth01(t, 66.20, 68.40);
      this.placeBouquetOnNightstand();
      this.setNotebookRightPage("final");
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) {
        this.sets.nbTurnPivot.visible = true;
        this.sets.nbTurnPivot.rotation.z = Math.PI;
      }
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.80);
      this.cam.fov = THREE.MathUtils.lerp(40, 37, u);
      this.cam.position.set(-2.17, THREE.MathUtils.lerp(1.74, 1.62, u), 0.02);
      this.cam.lookAt(-2.17, 0.79, -0.02);

    // SHOT 25 (`68.40 -> 75.60s`): "'If you're reading this, my little boy...' — readable overhead hold (4s+)!"
    } else if (t < 75.60) {
      this.setEnvironmentMode("emotional_dim");
      this.sets.bedLampLight.intensity = 5.5;
      this.sets.roomSoftFill.intensity = 4.2;
      const lt = t - 68.40;
      this.placeBouquetOnNightstand();
      this.setNotebookRightPage("final");
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) {
        this.sets.nbTurnPivot.visible = true;
        this.sets.nbTurnPivot.rotation.z = Math.PI;
      }
      this.sets.notebookRoot.position.set(-2.35, 0.78, -0.05);
      this.sets.notebookRoot.rotation.set(0.0, 0.0, 0.0);
      this.sets.notebookRoot.scale.setScalar(1.85);
      this.cam.fov = 37;
      // Gentle overhead push-in centered upright on handwritten final message (`full left/right margins & clear bottom subtitles!`)
      this.cam.position.set(-2.17, THREE.MathUtils.lerp(1.66, 1.56, smooth01(lt, 0.0, 6.5)), 0.02);
      this.cam.lookAt(-2.17, 0.79, -0.02);

    // SHOT 26 (`75.60 -> 78.54s`): Wide doorway pull-back — Noah hugs notebook beside Grandma's empty chair + fade to black
    } else {
      this.setEnvironmentMode("emotional_dim");
      const u = smooth01(t, 75.60, 78.54);
      if (this.sets.doorPivot) this.sets.doorPivot.rotation.y = -1.45;
      this.placeBouquetOnNightstand();
      // Noah sitting/kneeling beside Grandma's empty armchair clutching notebook tightly to his chest!
      const nRig = this.place("noah", 0.25, 0.0, -1.25, -2.55, "kneel_hold", t, "crying", null, { tears: true, isSpeak: false });
      faceToward(nRig, -2.40, -3.95);
      if (nRig.shL) nRig.shL.rotation.set(-42 * D2R, -28 * D2R, -14 * D2R);
      if (nRig.elL) nRig.elL.rotation.x = -58 * D2R;
      if (nRig.shR) nRig.shR.rotation.set(-42 * D2R, 28 * D2R, 14 * D2R);
      if (nRig.elR) nRig.elR.rotation.x = -58 * D2R;
      this.sets.notebookRoot.visible = true;
      if (this.sets.nbTurnPivot) this.sets.nbTurnPivot.visible = false;
      this.sets.notebookRoot.position.set(0.01, 0.84, -1.49);
      this.sets.notebookRoot.quaternion.setFromEuler(
        new THREE.Euler(-Math.PI * 0.44, Math.atan2(-2.65, -2.70), 0.0, "YXZ"),
      );
      this.sets.notebookRoot.scale.setScalar(1.05);

      // Wide pull-back toward open bedroom doorway threshold (`clear of doorframe jamb`) framing Noah, chair & flowers!
      this.cam.fov = 66;
      this.cam.position.set(THREE.MathUtils.lerp(-2.65, -2.48, u), THREE.MathUtils.lerp(1.98, 1.90, u), THREE.MathUtils.lerp(-2.85, -4.18, u));
      this.cam.lookAt(0.55, 1.18, -1.35);
    }
  }

  render() {
    this.composer.render(this.scene, this.cam);
  }
}
