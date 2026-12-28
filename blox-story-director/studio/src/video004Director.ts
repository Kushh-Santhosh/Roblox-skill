import * as THREE from "three";
import { staticFile } from "remotion";
import { applyBodyPose, type R15Rig } from "./characterAnim";
import { updateBlenderHDFace, type WordCue } from "./comicFace2D";
import { createAssetVaultV2, spawnV2Actor, type AssetVaultV2, type V2ActorInst } from "./reel001Envs";
import {
  createBlackShieldBarrier,
  createDarkCreatureSmokeVFX,
  createFlatOrSkyShadowMesh,
  createStretchShadowTendril,
  type DarkCreatureSmokeHandle,
} from "./shadowVfx";
import { buildAllReel004Sets, type Reel004SetsBundle } from "./setsReel004";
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

export class Video004Director {
  private scene!: THREE.Scene;
  private cam!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: RealismComposerHandle;
  private vault!: AssetVaultV2;
  private sets!: Reel004SetsBundle;

  private skies!: {
    sunsetFire: { bg: THREE.Texture; env: THREE.Texture };
    dayKloetzle: { bg: THREE.Texture; env: THREE.Texture };
    nightTrees: { bg: THREE.Texture; env: THREE.Texture };
  };
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private cast: Record<string, V2ActorInst> = {};
  private creatureSmoke!: DarkCreatureSmokeHandle;
  private dodgeBall!: THREE.Mesh;
  private hexShieldA!: THREE.Group;
  private hexShieldB!: THREE.Group;
  private domeShield!: THREE.Group;
  private shadowTendrilA!: ReturnType<typeof createStretchShadowTendril>;
  private shadowTendrilB!: ReturnType<typeof createStretchShadowTendril>;
  private shadowFloorRing!: THREE.Mesh;
  private skyShadows: THREE.Group[] = [];
  private flatShadowMax!: THREE.Group;

  private envMode = "";

  async init(renderer: THREE.WebGLRenderer, width: number, height: number) {
    this.renderer = renderer;
    const baseUrl = staticFile("").replace(/\/$/, "");

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0d111a");
    this.cam = new THREE.PerspectiveCamera(56, width / height, 0.1, 320);

    this.sun = new THREE.DirectionalLight("#ffd4a4", 2.2);
    this.sun.position.set(-22, 26, -18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 110;
    const d = 28;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.hemi = new THREE.HemisphereLight("#ffe4c8", "#3a455a", 0.72);
    this.rimLight = new THREE.DirectionalLight("#8cb4ff", 0.52);
    this.rimLight.position.set(18, 12, 20);
    this.scene.add(this.sun, this.hemi, this.rimLight);

    this.composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.44,
      strength: 0.24,
      radius: 0.34,
    });

    const [vault, sunsetFire, dayKloetzle, nightTrees] = await Promise.all([
      createAssetVaultV2(baseUrl, renderer),
      loadSkyPresetHDR(baseUrl, renderer, "sunset_fire"),
      loadSkyPresetHDR(baseUrl, renderer, "day_kloetzle"),
      loadSkyPresetHDR(baseUrl, renderer, "night_trees"),
    ]);
    this.skies = { sunsetFire, dayKloetzle, nightTrees };
    this.vault = vault;
    this.sets = await buildAllReel004Sets(baseUrl, this.vault);

    this.scene.add(
      this.sets.cityGroup,
      this.sets.quietAlleyGroup,
      this.sets.parkGroup,
      this.sets.schoolStairGroup,
      this.sets.schoolYardGroup,
      this.sets.houseGroup,
      this.sets.cloudsSunset,
      this.sets.cloudsMorning,
      this.sets.cloudsNight,
    );

    const specs: Array<[string, string, number, boolean]> = [
      ["max", "milo", 1.1, true],
      ["maxShadow", "shadow_guide", 2.2, false],
      ["shFly", "shadow_guide", 3.3, false],
      ["shCar", "shadow_guide", 4.4, false],
      ["shGuard", "shadow_guide", 5.5, false],
      ["creature", "dark_creature", 6.6, false],
      ["amy", "amy", 7.1, true],
      ["ben", "ben", 8.2, true],
      ["kid1", "younger_brother", 9.3, true],
      ["studF", "student_f", 10.4, true],
      ["rival", "rival_student", 11.5, true],
      ["townM", "town_resident_m", 12.6, true],
      ["townF", "town_f", 13.7, true],
      ["guard", "town_guard", 14.8, true],
    ];
    const actors = await Promise.all(
      specs.map(([key, slug, seed, hasFace]) => spawnV2Actor(this.scene, this.vault, slug, key, seed, hasFace)),
    );
    for (let i = 0; i < specs.length; i++) {
      this.cast[specs[i][0]] = actors[i];
    }

    // Preserve true pitch-black light-absorbing matte shadow tones on Shadow Guides & Dark Creature (`never washed brown/grey`)!
    for (const key of ["maxShadow", "shFly", "shCar", "shGuard", "creature"]) {
      const isCreature = key === "creature";
      this.cast[key].rig.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const mats = Array.isArray((o as THREE.Mesh).material) ? ((o as THREE.Mesh).material as THREE.Material[]) : [(o as THREE.Mesh).material];
          for (const mt of mats) {
            const m = mt as THREE.MeshStandardMaterial;
            if (!m || (m.emissive && m.emissive.r > 0.2)) continue;
            m.color.set(isCreature ? "#040407" : "#010102");
            m.roughness = 0.96;
            m.metalness = 0.0;
            m.envMapIntensity = isCreature ? 0.14 : 0.04;
          }
        }
      });
    }

    // Attach heavy billowing dark smoke + crimson ember ash directly onto Dark Creature!
    this.creatureSmoke = createDarkCreatureSmokeVFX(this.cast.creature.rig.root);

    // Flying red-white sports ball (`Shot 1.2`)
    this.dodgeBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 18, 14),
      new THREE.MeshStandardMaterial({ color: "#e62c2c", roughness: 0.35, metalness: 0.1 }),
    );
    this.scene.add(this.dodgeBall);

    // Black Protective Hex Shields & Giant Room Black Dome Shield
    this.hexShieldA = createBlackShieldBarrier(false);
    this.hexShieldB = createBlackShieldBarrier(false);
    this.domeShield = createBlackShieldBarrier(true);
    this.scene.add(this.hexShieldA, this.hexShieldB, this.domeShield);

    // Elastic Floor/Wall Shadow Tendrils + Expanding Floor Pool
    this.shadowTendrilA = createStretchShadowTendril();
    this.shadowTendrilB = createStretchShadowTendril();
    this.shadowFloorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: "#030408", transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    this.shadowFloorRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadowTendrilA.group, this.shadowTendrilB.group, this.shadowFloorRing);

    // Skyward Unnatural Morning Crowd Shadows & Max's Behind-Shadow (`Shots 6.5 & 6.6`)
    for (let i = 0; i < 8; i++) {
      const s = createFlatOrSkyShadowMesh();
      this.scene.add(s);
      this.skyShadows.push(s);
    }
    this.flatShadowMax = createFlatOrSkyShadowMesh();
    this.scene.add(this.flatShadowMax);
  }

  private setEnvironmentMode(mode: "city_sunset" | "park" | "quiet" | "staircase" | "schoolyard" | "house_night" | "city_morning") {
    this.sets.cityGroup.visible = mode === "city_sunset" || mode === "city_morning";
    this.sets.parkGroup.visible = mode === "park";
    this.sets.quietAlleyGroup.visible = mode === "quiet";
    this.sets.schoolStairGroup.visible = mode === "staircase";
    this.sets.schoolYardGroup.visible = mode === "schoolyard";
    this.sets.houseGroup.visible = mode === "house_night";

    this.sets.cloudsSunset.visible = mode === "city_sunset" || mode === "park" || mode === "quiet" || mode === "schoolyard";
    this.sets.cloudsMorning.visible = mode === "city_morning";
    this.sets.cloudsNight.visible = mode === "house_night";

    if (this.envMode === mode) return;
    this.envMode = mode;

    if (mode === "city_sunset" || mode === "park" || mode === "quiet" || mode === "schoolyard") {
      applyCloudSkyToScene(this.scene, this.skies.sunsetFire, { bgIntensity: 0.62, envIntensity: 0.65, skyYawRad: 0.35 });
      this.scene.fog = new THREE.FogExp2(mode === "quiet" ? "#8b7268" : "#d89c6c", mode === "quiet" ? 0.0042 : 0.0022);
      this.sun.color.set("#ffb876");
      this.sun.intensity = mode === "quiet" ? 1.55 : 2.3;
      this.sun.position.set(-22, 24, -18);
      this.hemi.color.set("#ffe6ca");
      this.hemi.groundColor.set("#3a3f4c");
      this.hemi.intensity = 0.72;
    } else if (mode === "staircase") {
      applyCloudSkyToScene(this.scene, this.skies.dayKloetzle, { bgIntensity: 0.50, envIntensity: 0.52 });
      this.scene.fog = new THREE.FogExp2("#6c7482", 0.004);
      this.sun.color.set("#fff0d4");
      this.sun.intensity = 1.45;
      this.sun.position.set(-8, 12, 10);
      this.hemi.color.set("#e6ecf6");
      this.hemi.groundColor.set("#383a44");
      this.hemi.intensity = 0.85;
    } else if (mode === "house_night") {
      applyCloudSkyToScene(this.scene, this.skies.nightTrees, { bgIntensity: 0.65, envIntensity: 0.36, skyYawRad: 0.0 });
      this.scene.fog = new THREE.FogExp2("#101724", 0.0085);
      this.sun.color.set("#7290c4");
      this.sun.intensity = 0.85;
      this.sun.position.set(12, 20, 14);
      this.hemi.color.set("#3a4b68");
      this.hemi.groundColor.set("#181c26");
      this.hemi.intensity = 0.62;
    } else if (mode === "city_morning") {
      applyCloudSkyToScene(this.scene, this.skies.dayKloetzle, { bgIntensity: 0.78, envIntensity: 0.78, skyYawRad: 0.15 });
      this.scene.fog = new THREE.FogExp2("#bdd2e6", 0.0020);
      this.sun.color.set("#fff2da");
      this.sun.intensity = 2.65;
      this.sun.position.set(16, 30, 18);
      this.hemi.color.set("#e8f2ff");
      this.hemi.groundColor.set("#525c6b");
      this.hemi.intensity = 0.90;
    }
  }

  private hideAllCastAndFX() {
    for (const a of Object.values(this.cast)) {
      a.rig.root.visible = false;
      a.rig.root.rotation.order = "XYZ";
      a.rig.root.rotation.set(0, 0, 0);
      a.rig.root.scale.setScalar(1.0);
    }
    this.creatureSmoke.update(0, 0);
    this.dodgeBall.visible = false;
    this.hexShieldA.visible = false;
    this.hexShieldB.visible = false;
    this.domeShield.visible = false;
    this.shadowTendrilA.group.visible = false;
    this.shadowTendrilB.group.visible = false;
    this.shadowFloorRing.visible = false;
    for (const s of this.skyShadows) s.visible = false;
    this.flatShadowMax.visible = false;
    this.sets.cityLiftCar.position.set(4.5, 0.04, -1.6);
    this.sets.cityLiftCar.rotation.set(0, 0, 0);
    if (this.sets.dummySwingPivot) this.sets.dummySwingPivot.rotation.set(0, 0, 0);
    if (this.sets.windowGlassIntact) this.sets.windowGlassIntact.visible = true;
    for (const sh of this.sets.glassShards) {
      sh.mesh.visible = false;
      sh.mesh.position.copy(sh.basePos);
      sh.mesh.rotation.copy(sh.baseRot);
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

  /** Poses Max lying horizontally on his bed (`root at feet -> head cleanly on pillow x=-4.82, feet at x=-3.00`). */
  private placeMaxSleeping(t: number, xOffset: number, mood: Parameters<typeof updateBlenderHDFace>[2], activeWord: WordCue | null, isAwake = false, sweat = false) {
    const rig = this.place("max", -2.95 + xOffset, 0.90, -0.55, 0, "idle", t, mood, activeWord, { sweat });
    rig.root.rotation.order = "YXZ";
    rig.root.rotation.set(-Math.PI * 0.5, Math.PI * 0.5, 0);
    if (isAwake) {
      rig.torsoJ.rotation.x = 24 * D2R;
      rig.headJ.rotation.x = 18 * D2R;
    }
    return rig;
  }

  /** Animates shattering 3D glass shards spraying inside bedroom floor after window crash (`t >= 38.25s`). */
  private updateBrokenWindowAndShards(t: number, crashTime: number) {
    if (t < crashTime) {
      if (this.sets.windowGlassIntact) this.sets.windowGlassIntact.visible = true;
      return;
    }
    if (this.sets.windowGlassIntact) this.sets.windowGlassIntact.visible = false;
    const dt = Math.min(3.5, t - crashTime);
    for (const sh of this.sets.glassShards) {
      sh.mesh.visible = true;
      // Blender Bedroom mesh converted to Three: sh.basePos holds GLTF local Y-up pos!
      const px = sh.basePos.x + sh.vel.x * dt * 0.55;
      const py = Math.max(0.08, sh.basePos.y + sh.vel.y * dt - 4.9 * dt * dt);
      const pz = Math.min(-0.6, sh.basePos.z + sh.vel.z * dt * 0.55);
      sh.mesh.position.set(px, py, pz);
      if (py > 0.10) {
        sh.mesh.rotation.set(
          sh.baseRot.x + sh.angVel.x * dt,
          sh.baseRot.y + sh.angVel.y * dt,
          sh.baseRot.z + sh.angVel.z * dt,
        );
      }
    }
  }

  update(t: number, activeWord: WordCue | null) {
    this.hideAllCastAndFX();
    for (const v of this.sets.volRigs) v.update(t);
    for (let i = 0; i < this.sets.outsideWindTrees.length; i++) {
      this.sets.outsideWindTrees[i].rotation.z = Math.sin(t * 2.2 + i) * 0.045;
    }

    // =====================================================================
    // SCENE 1.1 (0.00 -> 3.30s): EXTREME WIDE AERIAL ZOOM IN — TOWN + SHADOW POWERS
    // =====================================================================
    if (t < 3.30) {
      this.setEnvironmentMode("city_sunset");
      const u = t / 3.30;

      // Walking NPCs along separated Z sidewalks & lanes
      this.place("amy", -9.0 + t * 1.4, 0.14, 6.2, Math.PI * 0.5, "walk", t, "smile", null);
      this.place("ben", 8.0 - t * 1.2, 0.14, -6.2, -Math.PI * 0.5, "walk", t, "friendly", null);

      // Power 1: Flying Shadow hovering high above owner (`kid1`)!
      this.place("kid1", -4.5, 0.14, 5.5, 0.3, "idle", t, "glee", null);
      this.place("shFly", -4.2, 2.8 + Math.sin(t * 4) * 0.25, 5.2, 0.3, "reach", t, "friendly", null);

      // Power 2: Shadow lifting glossy red car (`cityLiftCar`)!
      this.place("rival", 3.2, 0.14, -4.8, -0.3, "idle", t, "glee", null);
      const liftRig = this.place("shCar", 4.5, 0.10, -2.9, 0.0, "reach", t, "friendly", null);
      if (liftRig.shL) liftRig.shL.rotation.set(-155 * D2R, 0, 12 * D2R);
      if (liftRig.shR) liftRig.shR.rotation.set(-155 * D2R, 0, -12 * D2R);
      this.sets.cityLiftCar.position.set(4.5, 2.35 + Math.sin(t * 3) * 0.15, -1.6);
      this.sets.cityLiftCar.rotation.set(0.06, 0.15, -0.10);

      // Power 3: Shadow raising protective Black Shield!
      this.place("studF", -0.8, 0.14, -5.8, 0.2, "idle", t, "smile", null);
      this.place("shGuard", -0.8, 0.14, -4.2, 0.2, "reach", t, "friendly", null);
      this.hexShieldA.visible = true;
      this.hexShieldA.position.set(-0.8, 1.35, -3.1);

      this.cam.fov = THREE.MathUtils.lerp(62, 50, u);
      this.cam.position.set(THREE.MathUtils.lerp(-14.0, -7.5, u), THREE.MathUtils.lerp(13.5, 8.2, u), THREE.MathUtils.lerp(18.0, 11.5, u));
      this.cam.lookAt(0.0, 1.6, -0.5);

    // =====================================================================
    // SCENE 1.2 (3.30 -> 6.45s): EYE-LEVEL WIDE — SHADOW BLOCKS FLYING BALL
    // =====================================================================
    } else if (t < 6.45) {
      this.setEnvironmentMode("city_sunset");
      const lt = t - 3.30;
      const u = smooth01(lt, 0.0, 3.15);

      // NPC Amy walks forward on sidewalk (`z = 5.6`)
      this.place("amy", -3.0 + u * 2.2, 0.14, 5.8, Math.PI * 0.45, "walk", t, lt > 1.6 ? "surprise" : "smile", null);

      // Flying Dodgeball zips diagonally toward Amy -> hits Shadow barrier cleanly at lt = 1.65!
      this.dodgeBall.visible = true;
      if (lt < 1.65) {
        const bu = lt / 1.65;
        this.dodgeBall.position.set(THREE.MathUtils.lerp(5.5, -0.45, bu), THREE.MathUtils.lerp(2.2, 1.35, bu), THREE.MathUtils.lerp(-0.5, 5.4, bu));
      } else {
        const du = (lt - 1.65) / 1.50;
        this.dodgeBall.position.set(THREE.MathUtils.lerp(-0.45, 4.2, du), Math.max(0.32, 1.35 + du * 1.4 - 4.2 * du * du), THREE.MathUtils.lerp(5.4, 2.2, du));
      }

      // Autonomous Shadow steps cleanly between Amy & ball and blocks with raised claws + brief shield flash!
      const blkU = smooth01(lt, 1.15, 1.65);
      const shRig = this.place("maxShadow", -1.9 + blkU * 1.15, 0.14, 5.3, Math.PI * 0.55, "reach", t, "friendly", null);
      if (shRig.shL) shRig.shL.rotation.set(-95 * D2R, 0, 15 * D2R);
      if (shRig.shR) shRig.shR.rotation.set(-95 * D2R, 0, -15 * D2R);
      if (lt > 1.48 && lt < 2.25) {
        this.hexShieldA.visible = true;
        this.hexShieldA.position.set(-0.45, 1.35, 5.2);
        this.hexShieldA.rotation.y = Math.PI * 0.45;
        this.hexShieldA.scale.setScalar(0.85);
      }

      // Open road eye-level sightline framing Amy + Shadow + flying ball cleanly across the frame!
      this.cam.fov = 58;
      this.cam.position.set(1.4, 1.85, 0.15);
      this.cam.lookAt(-0.4, 1.35, 5.2);

    // =====================================================================
    // SCENE 1.3 (6.45 -> 10.25s): CITY PARK / TRAINING GROUND — FIGHT / FLY / SHIELD (3 CUTS)
    // =====================================================================
    } else if (t < 10.25) {
      this.setEnvironmentMode("park");
      const lt = t - 6.45;
      if (lt < 1.25) {
        // Cut 1 ("fight"): Shadow throwing heavy punches at Training Dummy!
        this.place("ben", -5.2, 0.10, 0.8, 1.1, "idle", t, "glee", null);
        const punchWave = Math.sin(lt * 14.0);
        const shRig = this.place("shCar", -4.15, 0.12, -0.35, Math.atan2(0.95, -0.45), "reach", t, "friendly", null);
        if (shRig.shR) shRig.shR.rotation.set((-85 + punchWave * 35) * D2R, 0, -10 * D2R);
        if (shRig.elR) shRig.elR.rotation.x = (-10 - punchWave * 25) * D2R;
        if (this.sets.dummySwingPivot) {
          this.sets.dummySwingPivot.rotation.z = -0.38 * Math.max(0, Math.sin(lt * 7.0));
        }
        this.cam.fov = 48;
        this.cam.position.set(-3.6, 1.85, 4.4);
        this.cam.lookAt(-3.8, 1.35, -0.3);
      } else if (lt < 2.50) {
        // Cut 2 ("fly"): Shadow soaring gracefully above its owner!
        this.place("kid1", 0.0, 0.10, 0.2, 0.1, "talk", t, "glee", null);
        const fy = 2.65 + Math.sin(t * 5) * 0.25;
        const flRig = this.place("shFly", Math.sin((lt - 1.25) * 2.5) * 1.1, fy, -0.3, 0.1, "reach", t, "friendly", null);
        flRig.pelvis.rotation.x = 28 * D2R;
        this.cam.fov = 50;
        this.cam.position.set(0.0, 1.75, 5.2);
        this.cam.lookAt(0.0, 2.05, -0.1);
      } else {
        // Cut 3 ("shields"): Shadow raising tall glowing Hex Black Shield in front of Amy!
        this.place("amy", 3.6, 0.10, -0.2, 0.0, "idle", t, "smile", null);
        const sgRig = this.place("shGuard", 3.6, 0.10, 1.05, 0.0, "reach", t, "friendly", null);
        if (sgRig.shL) sgRig.shL.rotation.set(-90 * D2R, 0, 18 * D2R);
        if (sgRig.shR) sgRig.shR.rotation.set(-90 * D2R, 0, -18 * D2R);
        this.hexShieldA.visible = true;
        this.hexShieldA.position.set(3.6, 1.4, 1.95);
        this.hexShieldA.rotation.y = 0;
        this.hexShieldA.scale.setScalar(1.15);
        this.cam.fov = 48;
        this.cam.position.set(3.9, 1.65, 5.4);
        this.cam.lookAt(3.6, 1.35, 0.8);
      }

    // =====================================================================
    // SCENE 1.4 (10.25 -> 14.15s): QUIET STREET — LOW ANGLE CREEP ON MAX ALONE
    // =====================================================================
    } else if (t < 14.15) {
      this.setEnvironmentMode("quiet");
      const lt = t - 10.25;
      const u = smooth01(lt, 0.0, 3.9);

      const mRig = this.place("max", 0.0, 0.0, 0.0, 0.12, "idle", t, lt > 2.4 ? "nervous" : "huh", activeWord, { isSpeak: !!activeWord });
      if (lt > 2.4) mRig.headJ.rotation.y = -25 * D2R; // Slightly senses something wrong behind!

      // Max's shadow breaks sync — slowly leans sideways & raises claws menacingly behind Max!
      const shRig = this.place("maxShadow", -0.25, 0.0, -1.35, 0.25 + Math.sin(t * 2.2) * 0.18, "idle", t + 1.4, "friendly", null);
      const liftClaw = smooth01(lt, 1.2, 3.5);
      if (shRig.shR) shRig.shR.rotation.set((-15 - liftClaw * 85) * D2R, 0, -12 * D2R);
      if (shRig.shL) shRig.shL.rotation.set((-10 - liftClaw * 70) * D2R, 0, 14 * D2R);
      shRig.headJ.rotation.z = Math.sin(t * 2.8) * 14 * D2R;

      this.cam.fov = 50;
      this.cam.position.set(THREE.MathUtils.lerp(0.95, 0.55, u), THREE.MathUtils.lerp(0.78, 1.08, u), THREE.MathUtils.lerp(4.25, 2.55, u));
      this.cam.lookAt(-0.1, 1.32, -0.5);

    // =====================================================================
    // SCENE 2.1 (14.15 -> 17.70s): MAX'S BEDROOM — SHADOW PULLS MAX BY THE LEG OUT OF BED
    // =====================================================================
    } else if (t < 17.70) {
      this.setEnvironmentMode("house_night");
      const lt = t - 14.15;
      if (lt < 2.35) {
        // Shadow stands right at the bed foot/side edge gripping BOTH ankles & pulling Max out of bed!
        const pullU = smooth01(lt, 0.45, 2.25);
        const slideX = THREE.MathUtils.lerp(0.0, 0.90, pullU);
        const slideZ = THREE.MathUtils.lerp(-0.55, 0.28, pullU);
        const slideY = 0.90 - Math.max(0, pullU - 0.72) * 1.15;
        const mRig = this.placeMaxSleeping(t, slideX, lt > 1.0 ? "shocked" : "sad", activeWord, lt > 1.2, lt > 1.3);
        mRig.root.position.set(-2.95 + slideX, slideY, slideZ);
        if (lt > 0.65 && mRig.hipL && mRig.hipR) {
          mRig.hipL.rotation.x = Math.sin(t * 14) * 14 * D2R;
          mRig.hipR.rotation.x = -Math.sin(t * 14) * 14 * D2R;
        }

        const shX = THREE.MathUtils.lerp(-2.55, -1.65, pullU);
        const shZ = THREE.MathUtils.lerp(-0.12, 0.36, pullU);
        const shRig = this.place("maxShadow", shX, 0.0, shZ, -Math.PI * 0.65, "reach", t, "friendly", null);
        shRig.torsoJ.rotation.x = -6 * D2R;
        if (shRig.shL) shRig.shL.rotation.set(-48 * D2R, 12 * D2R, 6 * D2R);
        if (shRig.shR) shRig.shR.rotation.set(-48 * D2R, -12 * D2R, -6 * D2R);
        this.shadowTendrilA.group.visible = true;
        this.shadowTendrilA.setSegment(
          new THREE.Vector3(shX, 1.00, shZ),
          new THREE.Vector3(-2.95 + slideX, slideY + 0.06, slideZ),
          0.52,
        );

        this.cam.fov = 64;
        this.cam.position.set(-1.55, 2.35, 6.15);
        this.cam.lookAt(-2.95, 0.90, -0.15);
      } else {
        // Cut 2: Max snaps upright sitting half-pulled off bed edge!
        const mRig = this.place("max", -2.35, 0.45, 0.45, 0.35, "cry_sit", t, "shocked", activeWord, { isSpeak: !!activeWord, sweat: true });
        mRig.headJ.rotation.x = -10 * D2R;
        this.cam.fov = 48;
        this.cam.position.set(-0.75, 1.68, 3.05);
        this.cam.lookAt(-2.60, 1.10, 0.25);
      }

    // =====================================================================
    // SCENE 2.2 (17.70 -> 20.15s): SCHOOL STAIRCASE — SHADOW PUSHES MAX DOWN STAIRS!
    // =====================================================================
    } else if (t < 20.15) {
      this.setEnvironmentMode("staircase");
      const lt = t - 17.70;
      if (lt < 0.85) {
        const wu = lt / 0.85;
        const mx = THREE.MathUtils.lerp(-3.1, -1.3, wu);
        const my = mx < -2.2 ? 2.60 : 2.60 - ((mx + 2.2) / 4.4) * 2.34;
        this.place("max", mx, my, -0.6, Math.PI * 0.5, "walk", t, "friendly", activeWord, { isSpeak: !!activeWord });
        this.place("maxShadow", mx - 1.05, 2.60, -0.6, Math.PI * 0.5, "reach", t, "friendly", null);
      } else {
        // Shoved hard! Tumbles down 6 steps physically (`y: 2.0 -> 0.45`)!
        const fu = smooth01(lt, 0.85, 2.25);
        const mx = THREE.MathUtils.lerp(-1.2, 1.85, fu);
        const stepY = 2.60 - ((mx + 2.2) / 4.4) * 2.34;
        const bounce = fu < 0.85 ? Math.abs(Math.sin(fu * Math.PI * 2.5)) * 0.35 : 0.0;
        const mRig = this.place("max", mx, Math.max(0.28, stepY + bounce), -0.6, Math.PI * 0.5, "cry_sit", t, "nervous", activeWord, { sweat: true });
        mRig.root.rotation.z = -THREE.MathUtils.lerp(25, 72, Math.min(1, fu * 1.4)) * D2R;
        const shRig = this.place("maxShadow", -1.45, 2.15, -0.6, Math.PI * 0.5, "reach", t, "friendly", null);
        if (shRig.shR) shRig.shR.rotation.set(-100 * D2R, 0, -10 * D2R);
      }
      this.cam.fov = 58;
      this.cam.position.set(0.2, 2.15, 6.4);
      this.cam.lookAt(-0.1, 1.35, -0.6);

    // =====================================================================
    // SCENE 2.3 (20.15 -> 22.40s): MAX'S BEDROOM CLOSE-UP — SHADOW CREEPS UP WALL TO CHOKE
    // =====================================================================
    } else if (t < 22.40) {
      this.setEnvironmentMode("house_night");
      const lt = t - 20.15;
      const chokeU = smooth01(lt, 0.45, 1.35);
      const isStruggle = lt > 1.35;
      const mRig = this.placeMaxSleeping(t, 0.0, isStruggle ? "shocked" : "sad", activeWord, isStruggle, isStruggle);
      if (isStruggle) {
        if (mRig.shL) mRig.shL.rotation.set(-148 * D2R, 18 * D2R, 0);
        if (mRig.shR) mRig.shR.rotation.set(-148 * D2R, -18 * D2R, 0);
      }

      // Shadow looms right beside headboard (`y=-0.25..0.05`) leaning down so clawed hands grip Max's neck cleanly without torso overlap!
      const wallY = THREE.MathUtils.lerp(-0.55, -0.05, chokeU);
      const shRig = this.place("maxShadow", -4.35, wallY, -1.52, 0.0, "reach", t, "friendly", null);
      shRig.torsoJ.rotation.x = 28 * D2R;
      if (shRig.shL) shRig.shL.rotation.set(-48 * D2R, 0, -8 * D2R);
      if (shRig.shR) shRig.shR.rotation.set(-48 * D2R, 0, 8 * D2R);
      if (shRig.elL) shRig.elL.rotation.x = -16 * D2R;
      if (shRig.elR) shRig.elR.rotation.x = -16 * D2R;
      this.shadowTendrilA.group.visible = true;
      this.shadowTendrilA.setSegment(new THREE.Vector3(-4.35, 1.15, -1.35), new THREE.Vector3(-4.40, 1.02, -0.55), 0.42);

      this.cam.fov = 54;
      this.cam.position.set(-2.25, 1.85, 2.85);
      this.cam.lookAt(-4.15, 1.25, -0.75);

    // =====================================================================
    // SCENE 2.4 (22.40 -> 25.55s): SCHOOL PLAYGROUND — 4 CLASSMATES TALK TO MAX & POINT AT SHADOW
    // =====================================================================
    } else if (t < 25.55) {
      this.setEnvironmentMode("schoolyard");
      const lt = t - 22.40;
      if (lt < 1.75) {
        // Cut 1: Wide 9:16 courtyard framing — Shadow left + Max center-left + ALL 4 classmates staggered cleanly on right!
        this.place("max", -1.25, 0.0, 0.70, Math.PI * 0.42, "idle", t, "sad", activeWord);
        this.place("maxShadow", -2.10, 0.0, -0.35, Math.PI * 0.35, "reach", t, "friendly", null);
        for (const [id, x, z] of [
          ["amy", 0.55, -0.45],
          ["kid1", 1.05, 0.85],
          ["ben", 1.50, -0.10],
          ["studF", 1.95, 0.60],
        ] as Array<[string, number, number]>) {
          const fr = this.place(id, x + lt * 0.06, 0.0, z, 0, "talk", t, "nervous", null, { isSpeak: true });
          faceToward(fr, -1.85, 0.05);
          if (fr.shR) fr.shR.rotation.set(-86 * D2R, -10 * D2R, -8 * D2R);
        }
        this.cam.fov = 62;
        this.cam.position.set(-0.15, 2.35, 8.85);
        this.cam.lookAt(-0.10, 1.25, 0.15);
      } else {
        // Cut 2: Max walks away glancing back nervously staying clear of his lingering shadow!
        const wu = (lt - 1.75) / 1.40;
        const mRig = this.place("max", THREE.MathUtils.lerp(-1.2, 2.8, wu), 0.0, 1.6, Math.PI * 0.5, "walk", t, "nervous", activeWord, { sweat: true });
        mRig.headJ.rotation.y = -40 * D2R;
        this.place("maxShadow", THREE.MathUtils.lerp(-2.5, 0.4, wu), 0.0, 0.9, Math.PI * 0.45, "idle", t, "friendly", null);
        this.cam.fov = 50;
        this.cam.position.set(1.2, 1.65, 5.4);
        this.cam.lookAt(0.8, 1.25, 1.2);
      }

    // =====================================================================
    // SCENE 3.1 (25.55 -> 30.25s): MAX WAKES — SHADOW STANDS BY BED POINTING AT WINDOW
    // =====================================================================
    } else if (t < 30.25) {
      this.setEnvironmentMode("house_night");
      const lt = t - 25.55;
      if (lt < 1.85) {
        // Cut 1: Max opens eyes startled on pillow!
        this.placeMaxSleeping(t, 0.0, "surprise", activeWord, true, false);
        this.cam.fov = 40;
        this.cam.position.set(-3.45, 1.55, 0.95);
        this.cam.lookAt(-4.65, 1.02, -0.55);
      } else {
        // Cut 2: Wider bedroom shot showing Max awake in bed + pointing Shadow + Bedroom Window (`z=-3.6`) together!
        this.place("max", -3.65, 0.72, -0.55, Math.PI * 0.56, "cry_sit", t, "surprise", activeWord);
        const shRig = this.place("maxShadow", -1.75, 0.0, -1.45, Math.PI * 0.85, "idle", t, "friendly", null);
        if (shRig.shR) shRig.shR.rotation.set(-92 * D2R, 0, -6 * D2R);
        this.cam.fov = 64;
        this.cam.position.set(-4.65, 2.10, 3.25);
        this.cam.lookAt(-1.35, 1.65, -2.25);
      }

    // =====================================================================
    // SCENE 3.2 (30.25 -> 32.90s): POV LOOKING OUT BEDROOM WINDOW — EMPTY NIGHT STREET + WIND TREES
    // =====================================================================
    } else if (t < 32.90) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 30.25, 32.90);
      this.cam.fov = 46;
      this.cam.position.set(THREE.MathUtils.lerp(-1.2, 0.0, u), THREE.MathUtils.lerp(2.15, 2.30, u), THREE.MathUtils.lerp(0.8, -2.55, u));
      this.cam.lookAt(-0.2, 1.55, -10.5);

    // =====================================================================
    // SCENE 3.3 (32.90 -> 36.45s): WIDE BEDROOM — SHADOW GRABS MAX & THROWS ACROSS ROOM!
    // =====================================================================
    } else if (t < 36.45) {
      this.setEnvironmentMode("house_night");
      const lt = t - 32.90;
      if (lt < 1.45) {
        // Cut 1: Grab shot — Shadow clamps BOTH hands onto Max's shoulders & lifts him off the bed!
        const gu = smooth01(lt, 0.0, 1.15);
        const shRig = this.place("maxShadow", THREE.MathUtils.lerp(-1.95, -2.50, gu), 0.0, -0.55, -Math.PI * 0.5, "reach", t, "friendly", null);
        shRig.torsoJ.rotation.x = 18 * D2R;
        if (shRig.shL) shRig.shL.rotation.set(-72 * D2R, 0, 10 * D2R);
        if (shRig.shR) shRig.shR.rotation.set(-72 * D2R, 0, -10 * D2R);
        this.place("max", -3.35, 0.76 + gu * 0.28, -0.55, Math.PI * 0.5, "cry_sit", t, "shocked", activeWord, { sweat: true });
        this.cam.fov = 56;
        this.cam.position.set(-1.65, 1.85, 3.25);
        this.cam.lookAt(-2.90, 1.25, -0.45);
      } else {
        // Cut 2: Cut to WIDE bedroom view showing Shadow hurling Max all the way across the room!
        const tu = smooth01(lt, 1.45, 2.95);
        const mx = THREE.MathUtils.lerp(-2.45, 3.35, tu);
        const my = tu < 0.94 ? 0.85 + Math.sin(tu * Math.PI) * 1.45 : 0.25;
        const mRig = this.place("max", mx, my, -0.35, -Math.PI * 0.5, "cry_sit", t, "shocked", activeWord, { sweat: true });
        mRig.root.rotation.z = tu * Math.PI * 0.44;
        const shRig = this.place("maxShadow", -2.35, 0.0, -0.55, Math.PI * 0.5, "reach", t, "friendly", null);
        if (shRig.shR) shRig.shR.rotation.set(-105 * D2R, 0, -14 * D2R);
        this.cam.fov = 66;
        this.cam.position.set(0.55, 2.35, 9.25);
        this.cam.lookAt(0.55, 1.35, -0.45);
      }

    // =====================================================================
    // SCENE 3.4 (36.45 -> 37.95s): CLOSE-UP FRONT ANGLE — MAX FURIOUS POINTING AT SHADOW
    // =====================================================================
    } else if (t < 37.95) {
      this.setEnvironmentMode("house_night");
      const mRig = this.place("max", 3.55, 0.0, -0.35, -Math.PI * 0.5, "talk", t, "angry", activeWord, { isSpeak: true });
      if (mRig.shR) mRig.shR.rotation.set(-88 * D2R, 0, -12 * D2R);
      this.place("maxShadow", -1.65, 0.0, -0.55, Math.PI * 0.5, "idle", t, "friendly", null);
      this.cam.fov = 40;
      this.cam.position.set(1.25, 1.65, 1.45);
      this.cam.lookAt(3.55, 1.45, -0.35);

    // =====================================================================
    // SCENE 4.1 (37.95 -> 39.85s): WINDOW SHATTER! HUGE DARK HAND CRASHES THROUGH GLASS!
    // =====================================================================
    } else if (t < 39.85) {
      this.setEnvironmentMode("house_night");
      this.updateBrokenWindowAndShards(t, 38.25);

      const crashU = smooth01(t, 38.10, 38.95);
      const crRig = this.place("creature", 0.0, 0.05, THREE.MathUtils.lerp(-5.6, -4.1, crashU), 0.0, "reach", t, "friendly", null);
      // Giant clawed Dark Creature hand punches aggressively through shattered window into room!
      if (crRig.shR) crRig.shR.rotation.set(-102 * D2R, 0, -8 * D2R);
      if (crRig.elR) crRig.elR.rotation.x = -12 * D2R;
      this.creatureSmoke.update(t, 1.15);

      const shake = t > 38.22 && t < 38.85 ? Math.sin(t * 48) * 0.14 : 0.0;
      this.cam.fov = 56;
      this.cam.position.set(0.2 + shake, 1.85 + shake * 0.7, 3.35);
      this.cam.lookAt(0.0, 2.25, -3.5);

    // =====================================================================
    // SCENE 4.2 (39.85 -> 42.70s): LOW-ANGLE CREATURE REVEAL — GLOWING EYES -> FULL SMOKING BODY
    // =====================================================================
    } else if (t < 42.70) {
      this.setEnvironmentMode("house_night");
      this.updateBrokenWindowAndShards(t, 38.25);
      const lt = t - 39.85;
      const climbU = smooth01(lt, 0.0, 2.65);

      const cz = THREE.MathUtils.lerp(-3.85, -1.65, climbU);
      const cy = climbU < 0.5 ? 0.55 - climbU * 0.35 : 0.05;
      const crRig = this.place("creature", 0.0, cy, cz, 0.0, "reach", t, "friendly", null);
      crRig.torsoJ.rotation.x = (24 - climbU * 12) * D2R;
      if (crRig.shL) crRig.shL.rotation.set(-72 * D2R, 0, 25 * D2R);
      if (crRig.shR) crRig.shR.rotation.set(-72 * D2R, 0, -25 * D2R);
      this.creatureSmoke.update(t, 1.30);

      this.cam.fov = lt < 1.15 ? 56 : 66;
      this.cam.position.set(0.35, 1.45, THREE.MathUtils.lerp(3.4, 6.45, climbU));
      this.cam.lookAt(0.0, 2.10, cz);

    // =====================================================================
    // SCENE 4.3 (42.70 -> 44.85s): HOUSE HALLWAY SIDE TRACKING — MAX RUNS, CREATURE CRAWLS!
    // =====================================================================
    } else if (t < 44.85) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 42.70, 44.85);
      const mx = THREE.MathUtils.lerp(15.5, 29.5, u);
      const cx = mx - 3.6;

      const mRig = this.place("max", mx, 0.0, 0.25, Math.PI * 0.5, "run", t, "shocked", activeWord, { sweat: true });
      mRig.headJ.rotation.y = -55 * D2R;

      // Dark Creature hunched low crawling fiercely down corridor with smoke trailing!
      const crRig = this.place("creature", cx, 0.0, -0.1, Math.PI * 0.5, "run", t * 1.2, "friendly", null);
      crRig.torsoJ.rotation.x = 52 * D2R;
      crRig.headJ.rotation.x = -38 * D2R;
      this.creatureSmoke.update(t, 1.25);

      this.cam.fov = 58;
      this.cam.position.set(mx - 1.2, 1.75, 5.4);
      this.cam.lookAt(mx - 1.4, 1.35, 0.0);

    // =====================================================================
    // SCENE 4.4 (44.85 -> 48.55s): HOUSE LIVING ROOM — DRAGGED BEHIND WALL & THROWN BEHIND SOFA (3 CUTS)
    // =====================================================================
    } else if (t < 48.55) {
      this.setEnvironmentMode("house_night");
      const lt = t - 44.85;
      this.creatureSmoke.update(t, 1.25);

      if (lt < 1.35) {
        // Cut 1 (Wide Living Room): Dark Creature chases -> Shadow visibly grabs Max & yanks him cleanly behind LivingCoverWall!
        const pu = smooth01(lt, 0.20, 1.20);
        const mx = THREE.MathUtils.lerp(46.6, 43.8, pu);
        const mz = THREE.MathUtils.lerp(0.2, -2.05, pu);
        this.place("max", mx, 0.0, mz, -0.7, "run", t, "shocked", activeWord, { sweat: true });
        const shRig = this.place("maxShadow", THREE.MathUtils.lerp(45.6, 43.1, pu), 0.0, THREE.MathUtils.lerp(-0.4, -1.8, pu), 0.65, "reach", t, "friendly", null);
        if (shRig.shR) shRig.shR.rotation.set(-76 * D2R, 0, -10 * D2R);
        this.shadowTendrilA.group.visible = true;
        this.shadowTendrilA.setSegment(new THREE.Vector3(shRig.root.position.x, 1.25, shRig.root.position.z), new THREE.Vector3(mx, 1.05, mz), 0.50);
        const cr = this.place("creature", THREE.MathUtils.lerp(49.4, 47.0, pu), 0.0, THREE.MathUtils.lerp(0.6, -0.1, pu), -Math.PI * 0.45, "reach", t, "friendly", null);
        if (cr.shR) cr.shR.rotation.set(-100 * D2R, 0, -10 * D2R);
        this.cam.fov = 68;
        this.cam.position.set(45.6, 2.85, 8.95);
        this.cam.lookAt(45.8, 1.40, -1.0);
      } else if (lt < 2.75) {
        // Cut 2 (Wide Living Room): Creature lunges front-left -> Shadow grabs & throws Max visibly high across room behind Sofa!
        const gu = smooth01(lt, 1.35, 1.65);
        const tu = smooth01(lt, 1.55, 2.65);
        const mx = THREE.MathUtils.lerp(43.8, 51.1, tu);
        const my = tu <= 0.02 ? 0.35 * gu : (tu < 0.92 ? 0.45 + Math.sin(tu * Math.PI) * 2.15 : 0.05);
        const mz = THREE.MathUtils.lerp(-2.4, -3.1, tu);
        this.place("max", mx, my, mz, 0.4, "cry_sit", t, "shocked", activeWord, { sweat: true });
        this.place("maxShadow", 43.1, 0.0, -1.8, Math.PI * 0.5, "reach", t, "friendly", null);
        this.place("creature", THREE.MathUtils.lerp(44.2, 46.2, tu), 0.0, THREE.MathUtils.lerp(1.5, 1.3, tu), Math.PI * 0.38, "reach", t, "friendly", null);
        this.cam.fov = 68;
        this.cam.position.set(47.6, 3.05, 10.8);
        this.cam.lookAt(47.2, 1.55, -1.1);
      } else {
        // Cut 3 (Wide Living Room): Max ducked behind Sofa while Shadow shields & Creature slashes!
        this.place("max", 51.1, 0.0, -3.15, -0.35, "cry_sit", t, "shocked", activeWord, { sweat: true });
        this.place("maxShadow", 48.8, 0.0, -0.6, -0.5, "reach", t, "friendly", null);
        const cr = this.place("creature", 47.4, 0.0, 0.5, Math.PI * 0.55, "reach", t, "friendly", null);
        if (cr.shL) cr.shL.rotation.set(-95 * D2R, 0, 10 * D2R);
        this.cam.fov = 66;
        this.cam.position.set(48.8, 2.70, 8.25);
        this.cam.lookAt(48.5, 1.40, -1.3);
      }

    // =====================================================================
    // SCENE 4.5 (48.55 -> 50.30s): CLOSE-UP FRONT — MAX CRAWLS BACKWARD FEARING SHADOW
    // =====================================================================
    } else if (t < 50.30) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 48.55, 50.30);
      this.place("max", 50.8, 0.0, THREE.MathUtils.lerp(-3.1, -3.9, u), 1.05, "cry_sit", t, "nervous", activeWord, { isSpeak: !!activeWord, sweat: true });
      this.place("maxShadow", 49.6, 0.0, -2.5, 0.6, "idle", t, "friendly", null);
      // Clean unobstructed side-back camera behind Sofa framing terrified Max & looming Shadow!
      this.cam.fov = 54;
      this.cam.position.set(53.35, 1.85, -4.85);
      this.cam.lookAt(50.2, 0.90, -3.05);

    // =====================================================================
    // SCENE 5.1 (50.30 -> 52.00s): WIDE BACK CAMERA BEHIND MAX — MAX, SHADOW & MONSTER ALL IN FRAME!
    // =====================================================================
    } else if (t < 52.00) {
      this.setEnvironmentMode("house_night");
      // Looking +Z: +X = screen-LEFT, -X = screen-RIGHT. Max foreground-left, Shadow center, Creature right (zero overlap)!
      const mRig = this.place("max", 49.2, 0.0, -2.6, -0.35, "idle", t, "huh", activeWord, { isSpeak: !!activeWord });
      mRig.headJ.rotation.x = 4 * D2R;
      this.place("maxShadow", 46.8, 0.0, 0.2, 0.20, "reach", t, "friendly", null);
      const cr = this.place("creature", 44.2, 0.0, 1.4, Math.PI * 0.78, "reach", t, "friendly", null);
      if (cr.shR) cr.shR.rotation.set(-88 * D2R, 0, -8 * D2R);
      this.creatureSmoke.update(t, 1.25);

      this.cam.fov = 72;
      this.cam.position.set(50.0, 2.35, -5.95);
      this.cam.lookAt(46.8, 1.35, 0.0);

    // =====================================================================
    // SCENE 5.2 (52.00 -> 54.05s): OVER-THE-SHOULDER — CREATURE IGNORES SHADOW, REACHES ONLY FOR MAX
    // =====================================================================
    } else if (t < 54.05) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 52.00, 54.05);
      this.place("max", 50.2, 0.0, -3.2, -0.45, "idle", t, "surprise", activeWord);
      // Shadow directly between Max & Creature!
      this.place("maxShadow", 48.8, 0.0, -1.5, -0.55, "reach", t, "friendly", null);
      const cr = this.place("creature", THREE.MathUtils.lerp(45.5, 47.4, u), 0.0, THREE.MathUtils.lerp(1.4, -0.3, u), Math.PI * 0.68, "reach", t, "friendly", null);
      if (cr.shR) cr.shR.rotation.set(-96 * D2R, 0, -10 * D2R);
      this.creatureSmoke.update(t, 1.25);

      this.cam.fov = 52;
      this.cam.position.set(51.45, 1.85, -4.35);
      this.cam.lookAt(47.4, 1.55, -0.8);

    // =====================================================================
    // SCENE 5.3 (54.05 -> 56.05s): TILTED POV — CREATURE LUNGES AT MAX, SHADOW PULLS HIM CLEAR
    // =====================================================================
    } else if (t < 56.05) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 54.05, 56.05);
      const cr = this.place("creature", THREE.MathUtils.lerp(47.0, 49.4, u), 0.0, THREE.MathUtils.lerp(-0.2, -2.4, u), Math.PI * 0.72, "reach", t, "friendly", null);
      if (cr.shL) cr.shL.rotation.set(-108 * D2R, 0, 8 * D2R);
      if (cr.shR) cr.shR.rotation.set(-108 * D2R, 0, -8 * D2R);
      this.creatureSmoke.update(t, 1.35);

      if (u > 0.35) {
        const pullU = (u - 0.35) / 0.65;
        this.place("max", 50.2 - pullU * 2.1, 0.0, -3.2 + pullU * 0.9, -0.5, "run", t, "shocked", activeWord);
        this.place("maxShadow", 49.2 - pullU * 1.6, 0.0, -2.4 + pullU * 0.8, 0.3, "reach", t, "friendly", null);
      }
      this.cam.fov = 58;
      this.cam.position.set(50.3, 1.55, -3.3);
      this.cam.lookAt(47.8, 1.65, -0.8);
      this.cam.rotation.z += 0.16;

    // =====================================================================
    // SCENE 5.4 (56.05 -> 58.70s): MEDIUM CLOSE-UP — SHADOW TURNS PROTECTIVELY BESIDE MAX
    // =====================================================================
    } else if (t < 58.70) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 56.05, 58.70);
      const mRig = this.place("max", 47.6, 0.0, -2.2, 0.35, "idle", t, "surprise", activeWord, { isSpeak: !!activeWord });
      mRig.headJ.rotation.x = 8 * D2R;
      mRig.headJ.rotation.y = 25 * D2R;

      // Shadow stands protectively right beside Max, turning gently toward him!
      this.place("maxShadow", 46.65, 0.0, -2.05, THREE.MathUtils.lerp(0.0, 1.15, u), "idle", t, "friendly", null);

      this.cam.fov = 44;
      this.cam.position.set(48.8, 1.45, 0.45);
      this.cam.lookAt(47.15, 1.25, -2.1);

    // =====================================================================
    // SCENE 5.5 (58.70 -> 60.65s): LOW ANGLE BEHIND/BESIDE MAX — SHADOW FACES CREATURE HEROICALLY
    // =====================================================================
    } else if (t < 60.65) {
      this.setEnvironmentMode("house_night");
      this.place("max", 46.8, 0.0, -2.5, 0.15, "idle", t, "surprise", activeWord);
      this.place("maxShadow", 47.2, 0.0, -0.9, 0.1, "reach", t, "friendly", null);
      this.place("creature", 48.4, 0.0, 2.3, Math.PI, "reach", t, "friendly", null);
      this.creatureSmoke.update(t, 1.25);

      // Offset cleanly back-left clearing LivingCoverWall so Max + heroic Shadow + Dark Creature are ALL clear!
      this.cam.fov = 62;
      this.cam.position.set(44.85, 1.25, -4.55);
      this.cam.lookAt(47.45, 1.55, 0.45);

    // =====================================================================
    // SCENE 6.1 (60.65 -> 66.50s): EXTREME WIDE LOW ANGLE — SHADOW EXPANDS & TRAPS CREATURE IN BLACK DOME!
    // =====================================================================
    } else if (t < 66.50) {
      this.setEnvironmentMode("house_night");
      const lt = t - 60.65;
      this.place("max", 45.1, 0.0, 0.3, 0.75, "idle", t, lt > 3.5 ? "glee" : "shocked", activeWord);
      const shRig = this.place("maxShadow", 46.2, 0.0, -0.3, 0.85, "reach", t, "friendly", null);
      if (shRig.shL) shRig.shL.rotation.set(-125 * D2R, 0, 25 * D2R);
      if (shRig.shR) shRig.shR.rotation.set(-125 * D2R, 0, -25 * D2R);

      if (lt < 1.85) {
        // Cut 1: Creature lunges forward!
        const lu = lt / 1.85;
        this.place("creature", THREE.MathUtils.lerp(50.2, 49.4, lu), 0.0, THREE.MathUtils.lerp(1.4, 0.4, lu), -Math.PI * 0.6, "reach", t, "friendly", null);
        this.creatureSmoke.update(t, 1.35);
      } else if (lt < 3.65) {
        // Cut 2: Shadow floor tendrils expand massively across the living room!
        const ex = (lt - 1.85) / 1.80;
        this.place("creature", 49.4, 0.0, 0.4, -Math.PI * 0.55, "reach", t, "friendly", null);
        this.creatureSmoke.update(t, 1.25);
        this.shadowFloorRing.visible = true;
        this.shadowFloorRing.position.set(49.4, 0.04, 0.4);
        this.shadowFloorRing.scale.setScalar(1.0 + ex * 4.5);
        this.shadowTendrilA.group.visible = true;
        this.shadowTendrilB.group.visible = true;
        this.shadowTendrilA.setSegment(new THREE.Vector3(46.2, 0.1, -0.3), new THREE.Vector3(49.4, 0.15 + ex * 2.5, 2.2), 1.4);
        this.shadowTendrilB.setSegment(new THREE.Vector3(46.2, 0.1, -0.3), new THREE.Vector3(51.2, 0.15 + ex * 2.5, -1.2), 1.4);
      } else {
        // Cut 3: Giant Black Shield Dome rises and encloses ALL of Dark Creature cleanly inside!
        const du = Math.min(1.0, (lt - 3.65) / 0.95);
        const cr = this.place("creature", 49.4, -0.15, 0.4, -Math.PI * 0.55, "reach", t * 1.4, "friendly", null);
        cr.torsoJ.rotation.x = 22 * D2R;
        this.creatureSmoke.update(t, 0.85);
        this.domeShield.visible = true;
        this.domeShield.position.set(49.4, 0.0, 0.4);
        this.domeShield.scale.set(3.3, 4.25 * du, 3.3);
      }

      this.cam.fov = 68;
      this.cam.position.set(47.3, 2.65, 12.2);
      this.cam.lookAt(47.6, 1.70, 0.0);

    // =====================================================================
    // SCENE 6.2 (66.50 -> 68.70s): CLOSE-UP FRONT — MAX AMAZE -> WARM RELIEF
    // =====================================================================
    } else if (t < 68.70) {
      this.setEnvironmentMode("house_night");
      const lt = t - 66.50;
      this.place("max", 46.2, 0.0, -1.6, 0.25, "talk", t, lt > 1.0 ? "smile" : "surprise", activeWord, { isSpeak: !!activeWord });
      this.domeShield.visible = true;
      this.domeShield.position.set(49.8, 0.0, 1.0);
      this.domeShield.scale.set(2.8, 3.2, 2.8);
      this.cam.fov = 38;
      this.cam.position.set(46.75, 1.62, 0.35);
      this.cam.lookAt(46.2, 1.45, -1.6);

    // =====================================================================
    // SCENE 6.3 (68.70 -> 71.75s): MEDIUM SIDE — MAX REACHES OUT, SHADOW GENTLY TOUCHES HIS HAND
    // =====================================================================
    } else if (t < 71.75) {
      this.setEnvironmentMode("house_night");
      const u = smooth01(t, 68.70, 71.75);
      const reachDeg = THREE.MathUtils.lerp(-20, -76, Math.min(1, u * 1.4));

      const mRig = this.place("max", 45.8, 0.0, -1.2, Math.PI * 0.48, "idle", t, "love", activeWord);
      if (mRig.shR) mRig.shR.rotation.set(reachDeg * D2R, 0, -6 * D2R);
      if (mRig.elR) mRig.elR.rotation.x = -12 * D2R;

      const sRig = this.place("maxShadow", 47.45, 0.0, -1.2, -Math.PI * 0.48, "idle", t, "friendly", null);
      if (sRig.shL) sRig.shL.rotation.set(reachDeg * D2R, 0, 6 * D2R);
      if (sRig.elL) sRig.elL.rotation.x = -12 * D2R;

      this.cam.fov = 46;
      this.cam.position.set(46.65, 1.50, 2.15);
      this.cam.lookAt(46.62, 1.25, -1.2);

    // =====================================================================
    // SCENE 6.4 (71.75 -> 74.70s): WIDE MORNING STREET — MAX STEPS OUTSIDE & SPOTS SOMETHING TERRIFYING
    // =====================================================================
    } else if (t < 74.70) {
      this.setEnvironmentMode("city_morning");
      const lt = t - 71.75;
      const wu = smooth01(lt, 0.0, 2.0);
      const mx = THREE.MathUtils.lerp(-6.5, -2.5, wu);
      const mRig = this.place("max", mx, 0.14, 5.4, Math.PI * 0.5, wu < 0.92 ? "walk" : "idle", t, lt > 1.75 ? "shocked" : "smile", activeWord, { isSpeak: !!activeWord });
      if (lt > 1.75) mRig.headJ.rotation.x = 18 * D2R;

      this.cam.fov = 52;
      this.cam.position.set(mx - 1.5, 2.15, 10.2);
      this.cam.lookAt(mx + 1.2, 1.35, 4.2);

    // =====================================================================
    // SCENE 6.5 (74.70 -> 77.05s): HIGH-ANGLE WIDE — EVERYONE'S SHADOWS POINT TOWARD THE SKY!
    // =====================================================================
    } else if (t < 77.05) {
      this.setEnvironmentMode("city_morning");
      const crowd: Array<[string, number, number, number]> = [
        ["amy", -4.2, 1.4, 0.25],
        ["rival", -1.4, -0.8, -0.2],
        ["kid1", 1.8, 1.6, 0.15],
        ["studF", 4.2, -1.2, -0.35],
        ["guard", -2.6, -2.4, 0.1],
        ["townF", 0.6, 2.6, -0.2],
        ["townM", 3.5, 2.2, 0.25],
      ];
      crowd.forEach(([id, cx, cz, cyaw], idx) => {
        const cr = this.place(id, cx, 0.05, cz, cyaw, "idle", t, "shocked", null);
        cr.headJ.rotation.x = -16 * D2R; // Terrified crowd staring UP at the skyward shadows!
        // Unnatural dark silhouettes peeling straight UP from their shoes toward the sky!
        const sh = this.skyShadows[idx];
        sh.visible = true;
        sh.position.set(cx + 0.35, 0.05, cz - 0.55);
        sh.rotation.set(-0.14 + 0.03 * Math.sin(t * 2 + idx), cyaw, 0);
        sh.scale.set(0.68, 2.35, 0.68);
      });

      // Open high-angle shot down unobstructed avenue (`zero roofs or foreground trees blocking view!`)
      this.cam.fov = 58;
      this.cam.position.set(0.0, 5.4, 9.2);
      this.cam.lookAt(0.0, 1.65, -0.8);

    // =====================================================================
    // SCENE 6.6 (77.05 -> 80.92s): POV LOOKING DOWN -> SHADOW POINTS BEHIND MAX -> QUICK TURN CLIFFHANGER!
    // =====================================================================
    } else {
      this.setEnvironmentMode("city_morning");
      const lt = t - 77.05;
      const mRig = this.place("max", 0.0, 0.05, 0.0, Math.PI, "idle", t, "shocked", activeWord, { sweat: true });

      // Max's shadow stretched flat along asphalt pointing DIRECTLY behind him (`+Z` while Max faces `-Z`)!
      this.flatShadowMax.visible = true;
      this.flatShadowMax.position.set(0.0, 0.12, 0.15);
      this.flatShadowMax.rotation.set(Math.PI / 2, 0, 0);
      this.flatShadowMax.scale.set(1.20, 2.15, 1.0);

      if (lt < 1.60) {
        // Cut 1: Clear elevated 3/4 downward view showing Max + long black shadow pointing straight behind him!
        this.cam.fov = 56;
        this.cam.position.set(-1.95, 3.15, -2.15);
        this.cam.lookAt(0.0, 0.45, 1.65);
      } else {
        // Cut 2: Max turns ~95° terrified in sharp 3/4 profile (`eyes clearly visible`) right before cut-to-black cliffhanger!
        const turnU = smooth01(lt, 1.60, 3.10);
        mRig.root.rotation.y = Math.PI - turnU * Math.PI * 0.45;
        mRig.headJ.rotation.y = -turnU * 32 * D2R;
        this.cam.fov = 44;
        this.cam.position.set(-1.35, 1.70, -1.65);
        this.cam.lookAt(0.0, 1.50, 0.0);
      }
    }

    this.composer.render(this.scene, this.cam);
  }

  dispose() {
    this.composer.dispose();
  }
}
