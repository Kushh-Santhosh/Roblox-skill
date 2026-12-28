import * as THREE from "three";
import { staticFile } from "remotion";
import { applyBodyPose, type R15Rig } from "./characterAnim";
import { updateBlenderHDFace, type WordCue } from "./comicFace2D";
import { createAssetVaultV2, spawnV2Actor, type AssetVaultV2, type V2ActorInst } from "./reel001Envs";
import {
  attachChestHeart,
  createMonsterDarkSmokeVFX,
  enhanceMonsterMagmaVFX,
  type ChestHeartHandle,
  type HeartEmotionType,
  type MonsterSmokeHandle,
} from "./heartPowerFx";
import { buildAllReel003Sets, type Reel003SetsBundle } from "./setsReel003";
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

/** Safely fades ONLY body/clothing opacity (never touches transparent 2D HD Face cylinder or halo materials). */
function setActorOpacity(actor: V2ActorInst, alpha: number) {
  actor.rig.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (o.parent === actor.face?.headJ && !o.name) return;
    if (o.parent?.name === "ChestHeartFX") return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const mat = m as THREE.MeshStandardMaterial;
      if (mat.userData.origTransparent === undefined) {
        mat.userData.origTransparent = mat.transparent;
      }
      if (mat.userData.origTransparent) continue;
      if (alpha < 0.99) {
        mat.transparent = true;
        mat.opacity = alpha;
      } else {
        mat.transparent = false;
        mat.opacity = 1.0;
      }
    }
  });
}

function setArmsOverheadLift(rig: R15Rig, rightOnly = false) {
  if (rig.shR) rig.shR.rotation.set(-165 * D2R, 0, -14 * D2R);
  if (rig.elR) rig.elR.rotation.x = -10 * D2R;
  if (!rightOnly) {
    if (rig.shL) rig.shL.rotation.set(-165 * D2R, 0, 14 * D2R);
    if (rig.elL) rig.elL.rotation.x = -10 * D2R;
  }
}

function setArmsHugReach(rig: R15Rig, intensity = 1.0) {
  if (rig.shL) rig.shL.rotation.set(-68 * intensity * D2R, -18 * intensity * D2R, 14 * D2R);
  if (rig.elL) rig.elL.rotation.x = -38 * intensity * D2R;
  if (rig.shR) rig.shR.rotation.set(-68 * intensity * D2R, 18 * intensity * D2R, -14 * D2R);
  if (rig.elR) rig.elR.rotation.x = -38 * intensity * D2R;
}

function setSuperheroFlyPose(rig: R15Rig) {
  rig.pelvis.rotation.x = 64 * D2R;
  rig.headJ.rotation.x = -52 * D2R;
  if (rig.shR) rig.shR.rotation.set(-158 * D2R, 0, -10 * D2R);
  if (rig.elR) rig.elR.rotation.x = -6 * D2R;
  if (rig.shL) rig.shL.rotation.set(-158 * D2R, 0, 10 * D2R);
  if (rig.elL) rig.elL.rotation.x = -6 * D2R;
  if (rig.hipL) rig.hipL.rotation.x = 14 * D2R;
  if (rig.kneeL) rig.kneeL.rotation.x = 18 * D2R;
  if (rig.hipR) rig.hipR.rotation.x = -6 * D2R;
}

interface WhiteParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  jitterX: number;
  jitterZ: number;
}

export class Video003Director {
  private scene!: THREE.Scene;
  private cam!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: RealismComposerHandle;
  private vault!: AssetVaultV2;
  private sets!: Reel003SetsBundle;

  private skies!: {
    sunsetFire: { bg: THREE.Texture; env: THREE.Texture };
    sunsetSafari: { bg: THREE.Texture; env: THREE.Texture };
    dayKloetzle: { bg: THREE.Texture; env: THREE.Texture };
    rainSeal: { bg: THREE.Texture; env: THREE.Texture };
    nightTrees: { bg: THREE.Texture; env: THREE.Texture };
  };
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private stormRim!: THREE.DirectionalLight;
  private leoWhiteLight!: THREE.PointLight;

  private cast: Record<string, V2ActorInst> = {};
  private hearts: Record<string, ChestHeartHandle> = {};
  private monsterSmoke!: MonsterSmokeHandle;
  private teacherFileObj!: THREE.Group;

  // Story-Specific Props & VFX
  private benWoundPatch!: THREE.Mesh;
  private teleportRingA!: THREE.Mesh;
  private teleportRingB!: THREE.Mesh;
  private powerFireVFX!: THREE.Group;
  private powerIceVFX!: THREE.Group;
  private powerLightningVFX!: THREE.Group;
  private powerTelekObj!: THREE.Mesh;
  private dormToyOrb!: THREE.Mesh;
  private shockwaveRing!: THREE.Mesh;
  private groundAuraRing!: THREE.Mesh;
  private whiteBeamGroup!: THREE.Group;
  private heroAttackGroup!: THREE.Group;
  private dustGroup!: THREE.Group;
  private dustMotes: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; bx: number; bz: number }> = [];
  private whiteGlowParticles: WhiteParticle[] = [];
  private monsterDestructionSmoke!: THREE.Group;
  private lastSkyTag = "";

  async init(renderer: THREE.WebGLRenderer, width: number, height: number) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 280);

    this.composer = createRealismComposer(renderer, width * 2, height * 2, {
      strength: 0.22,
      radius: 0.42,
      threshold: 1.42,
    });

    const baseUrl = staticFile("").replace(/\/$/, "");
    const [vault, sunsetFire, sunsetSafari, dayKloetzle, rainSeal, nightTrees] = await Promise.all([
      createAssetVaultV2(baseUrl, renderer),
      loadSkyPresetHDR(baseUrl, renderer, "sunset_fire"),
      loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
      loadSkyPresetHDR(baseUrl, renderer, "day_kloetzle"),
      loadSkyPresetHDR(baseUrl, renderer, "rain_seal"),
      loadSkyPresetHDR(baseUrl, renderer, "night_trees"),
    ]);
    this.vault = vault;
    this.skies = { sunsetFire, sunsetSafari, dayKloetzle, rainSeal, nightTrees };

    this.sets = await buildAllReel003Sets(baseUrl, vault);
    this.scene.add(
      this.sets.cityGroup,
      this.sets.hallGroup,
      this.sets.bedroomGroup,
      this.sets.courtyardGroup,
      this.sets.cloudsSunset,
      this.sets.cloudsStorm,
    );

    this.hemi = new THREE.HemisphereLight("#ffdcb6", "#30405a", 0.56);
    this.sun = new THREE.DirectionalLight("#ffa95c", 3.15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -45;
    this.sun.shadow.camera.right = 45;
    this.sun.shadow.camera.top = 45;
    this.sun.shadow.camera.bottom = -45;
    this.sun.shadow.bias = -0.0002;
    this.stormRim = new THREE.DirectionalLight("#7aa4e0", 0.0);
    this.stormRim.position.set(-20, 14, 18);

    // Dynamic shadow-casting point light radiating from Leo's awakened Pure White Heart (0:48 wide glow!)
    this.leoWhiteLight = new THREE.PointLight("#eef8ff", 0.0, 26.0, 1.35);
    this.leoWhiteLight.castShadow = true;
    this.leoWhiteLight.shadow.mapSize.set(1024, 1024);

    this.scene.add(this.hemi, this.sun, this.stormRim, this.leoWhiteLight);

    // Leo + 15 NPCs + Giant Monster 1
    const specs: Array<[string, string, number, boolean]> = [
      ["leo", "milo", 0.2, true],
      ["girl", "little_girl", 1.1, true],
      ["anger", "rival_student", 2.0, true],
      ["fear", "friend4", 2.9, true],
      ["heal", "amy", 3.7, true],
      ["ben", "ben", 4.5, true],
      ["mom", "mom", 5.3, true],
      ["kid1", "younger_brother", 6.1, true],
      ["kid2", "girl_soup", 6.9, true],
      ["kid3", "friend2", 7.6, true],
      ["kid4", "student_f", 8.2, true],
      ["kid5", "student_g", 8.9, true],
      ["hero1", "town_guard", 9.5, true],
      ["hero2", "helmet_guard", 10.1, true],
      ["cit1", "town_f", 10.7, true],
      ["cit2", "town_resident_m", 11.4, true],
      ["monster", "monster_1", 0.0, false],
    ];
    for (const [id, slug, seed, hasFace] of specs) {
      const a = await spawnV2Actor(this.scene, vault, slug, `r3_${id}`, seed, hasFace);
      this.cast[id] = a;
      if (id !== "monster") {
        this.hearts[id] = attachChestHeart(a.rig.torsoJ, "unlit", 0);
      }
    }

    this.cast.girl.rig.root.scale.setScalar(0.90);
    enhanceMonsterMagmaVFX(this.cast.monster.rig.root, 1.50);
    this.monsterSmoke = createMonsterDarkSmokeVFX(this.cast.monster.rig.root, 1.0);

    // Realistic solid crimson wound band wrapped right on Ben's exposed right hand/wrist (`shrinks & heals cleanly in Shot 5!`)
    this.benWoundPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.16, 0.37),
      new THREE.MeshStandardMaterial({
        color: "#b00808",
        emissive: "#600202",
        emissiveIntensity: 0.40,
        roughness: 0.45,
      }),
    );
    if (this.cast.ben.rig.handR) {
      this.cast.ben.rig.handR.add(this.benWoundPatch);
      this.benWoundPatch.position.set(0.0, 0.01, 0.0);
    } else if (this.cast.ben.rig.elR) {
      this.cast.ben.rig.elR.add(this.benWoundPatch);
      this.benWoundPatch.position.set(0.0, -0.36, 0.0);
    }
    this.benWoundPatch.visible = false;

    this.teacherFileObj = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42), new THREE.MeshStandardMaterial({ color: "#2d323b", roughness: 0.65 }));
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.38), new THREE.MeshStandardMaterial({ color: "#f4f0e8", roughness: 0.9 }));
    this.teacherFileObj.add(cover, page);
    this.scene.add(this.teacherFileObj);

    this.buildDynamicVFX();
  }

  private buildDynamicVFX() {
    // 1. Hook Superpower VFX (Fire, Ice Crystals, Lightning Streaks, Telekinesis Cube)
    this.powerFireVFX = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.22 + (i % 3) * 0.08, 12, 10),
        new THREE.MeshStandardMaterial({ color: "#ff7214", emissive: "#ff4408", emissiveIntensity: 2.0 }),
      );
      f.position.set(Math.sin(i * 1.1) * 0.25, i * 0.36, Math.cos(i * 1.1) * 0.25);
      this.powerFireVFX.add(f);
    }
    this.scene.add(this.powerFireVFX);

    this.powerIceVFX = new THREE.Group();
    const iceMat = new THREE.MeshPhysicalMaterial({ color: "#b6f0ff", emissive: "#48c8ff", emissiveIntensity: 1.25, roughness: 0.1, transmission: 0.5 });
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 6), iceMat);
      sp.position.set((i - 2) * 0.28, 0.65, ((i % 2) - 0.5) * 0.3);
      sp.rotation.z = (i - 2) * 0.25;
      this.powerIceVFX.add(sp);
    }
    this.scene.add(this.powerIceVFX);

    this.powerLightningVFX = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({ color: "#72eeff", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), boltMat);
      b.rotation.set(0.4 * i, 0.8 * i, Math.PI * 0.45);
      b.position.set(i * 0.45, 0.7 + (i % 2) * 0.3, 0);
      this.powerLightningVFX.add(b);
    }
    this.scene.add(this.powerLightningVFX);

    this.powerTelekObj = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color: "#8c68ff", emissive: "#5c42ff", emissiveIntensity: 1.35 }),
    );
    this.scene.add(this.powerTelekObj);

    this.dormToyOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 14, 12),
      new THREE.MeshStandardMaterial({ color: "#ff7242", emissive: "#ff4818", emissiveIntensity: 1.55 }),
    );
    this.scene.add(this.dormToyOrb);

    // 2. Teleport Portal Burst Rings (`Shot 4`)
    const tpMat = new THREE.MeshBasicMaterial({ color: "#b688ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.teleportRingA = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 12, 36), tpMat);
    this.teleportRingB = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 12, 36), tpMat.clone());
    this.teleportRingA.rotation.x = Math.PI / 2;
    this.teleportRingB.rotation.x = Math.PI / 2;
    this.scene.add(this.teleportRingA, this.teleportRingB);

    // 3. Expanding White Shockwave + Floor Halo Ring
    this.shockwaveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.08, 14, 64),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.shockwaveRing.rotation.x = Math.PI / 2;
    this.scene.add(this.shockwaveRing);

    this.groundAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 1.35, 48),
      new THREE.MeshBasicMaterial({ color: "#e6f6ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.groundAuraRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.groundAuraRing);

    // 4. Giant Pure White Energy Blast Beam (`Shot 26`)
    this.whiteBeamGroup = new THREE.Group();
    const coreBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 0.28, 24, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    coreBeam.rotation.x = Math.PI / 2;
    coreBeam.position.z = -12;
    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 0.65, 24, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: "#9ee6ff", transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    outerBeam.rotation.x = Math.PI / 2;
    outerBeam.position.z = -12;
    this.whiteBeamGroup.add(coreBeam, outerBeam);
    this.scene.add(this.whiteBeamGroup);

    // 5. Heroes Fire & Lightning Attacks + Skyscraper Destruction Smoke (`Shots 9–10`)
    this.heroAttackGroup = new THREE.Group();
    const fireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), new THREE.MeshStandardMaterial({ color: "#ff7a18", emissive: "#ff4d08", emissiveIntensity: 2.0 }));
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 7.5, 10), new THREE.MeshStandardMaterial({ color: "#a2f6ff", emissive: "#38d8ff", emissiveIntensity: 2.0 }));
    bolt.rotation.z = Math.PI / 2;
    this.heroAttackGroup.add(fireOrb, bolt);
    this.scene.add(this.heroAttackGroup);

    this.monsterDestructionSmoke = new THREE.Group();
    const smkC = document.createElement("canvas");
    smkC.width = 64; smkC.height = 64;
    const sCtx = smkC.getContext("2d")!;
    const sGrad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    sGrad.addColorStop(0, "rgba(28,30,36,0.75)");
    sGrad.addColorStop(0.6, "rgba(38,40,46,0.35)");
    sGrad.addColorStop(1, "rgba(28,30,36,0)");
    sCtx.fillStyle = sGrad; sCtx.fillRect(0, 0, 64, 64);
    const smkMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(smkC),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2 + (i % 3) * 1.4, 4.2 + (i % 3) * 1.4), smkMat);
      p.position.set((i % 3 - 1) * 1.8, 2.2 + i * 1.1, (i % 2) * 1.2);
      this.monsterDestructionSmoke.add(p);
    }
    this.scene.add(this.monsterDestructionSmoke);

    // 6. Dust / Rock Motes
    this.dustGroup = new THREE.Group();
    const dustMat = new THREE.MeshBasicMaterial({ color: "#b6aa98", transparent: true, opacity: 0.50, depthWrite: false });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + (i % 4) * 0.05, 0), dustMat);
      const bx = -5.5 + (i % 12) * 1.0;
      const bz = -6.0 + Math.floor(i / 12) * 2.5;
      this.dustGroup.add(m);
      this.dustMotes.push({ mesh: m, vx: Math.sin(i) * 0.25, vy: 0.4 + (i % 5) * 0.18, vz: Math.cos(i) * 0.25, bx, bz });
    }
    this.scene.add(this.dustGroup);

    // 7. 140 Delicate Fine Shimmering PURE WHITE Glow Motes (`0.036m` soft halo specks pouring from 15 NPCs -> Airborne Leo!)
    const wSparkC = document.createElement("canvas");
    wSparkC.width = 64; wSparkC.height = 64;
    const wCtx = wSparkC.getContext("2d")!;
    const wGrad = wCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    wGrad.addColorStop(0, "rgba(255,255,255,1)");
    wGrad.addColorStop(0.4, "rgba(225,246,255,0.65)");
    wGrad.addColorStop(1, "rgba(255,255,255,0)");
    wCtx.fillStyle = wGrad; wCtx.fillRect(0, 0, 64, 64);
    const wSparkTex = new THREE.CanvasTexture(wSparkC);

    for (let i = 0; i < 140; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: wSparkTex,
        color: i % 4 === 0 ? "#e6f7ff" : "#ffffff",
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), mat);
      this.scene.add(mesh);
      this.whiteGlowParticles.push({
        mesh,
        mat,
        phase: (i / 140) * 1.0,
        jitterX: Math.sin(i * 3.1) * 0.24,
        jitterZ: Math.cos(i * 2.7) * 0.24,
      });
    }
  }

  private setEnvironmentMode(mode: "city_sunset" | "city_storm" | "hall" | "bedroom" | "courtyard_storm" | "courtyard_sunset") {
    this.sets.cityGroup.visible = mode === "city_sunset" || mode === "city_storm";
    this.sets.hallGroup.visible = mode === "hall";
    this.sets.bedroomGroup.visible = mode === "bedroom";
    this.sets.courtyardGroup.visible = mode === "courtyard_storm" || mode === "courtyard_sunset";
    this.sets.cloudsSunset.visible = mode === "city_sunset" || mode === "hall" || mode === "courtyard_sunset";
    this.sets.cloudsStorm.visible = mode === "city_storm" || mode === "courtyard_storm";

    if (this.lastSkyTag === mode) return;
    this.lastSkyTag = mode;
    this.stormRim.intensity = 0.0;

    if (mode === "city_sunset") {
      applyCloudSkyToScene(this.scene, this.skies.sunsetFire, { bgIntensity: 0.64, envIntensity: 0.56, skyYawRad: 0.15 });
      this.scene.fog = new THREE.FogExp2("#e49b66", 0.0020);
      this.sun.color.set("#ffa252");
      this.sun.intensity = 3.1;
      this.sun.position.set(42, 16, -24);
      this.hemi.intensity = 0.52;
    } else if (mode === "city_storm") {
      applyCloudSkyToScene(this.scene, this.skies.rainSeal, { bgIntensity: 0.48, envIntensity: 0.42, skyYawRad: 0.2 });
      this.scene.fog = new THREE.FogExp2("#485468", 0.0032);
      this.sun.color.set("#b8cce4");
      this.sun.intensity = 2.45;
      this.sun.position.set(-14, 18, 22);
      this.hemi.intensity = 0.62;
      this.stormRim.intensity = 1.65;
    } else if (mode === "hall") {
      applyCloudSkyToScene(this.scene, this.skies.dayKloetzle, { bgIntensity: 0.72, envIntensity: 0.62, skyYawRad: 0.55 });
      this.scene.fog = new THREE.FogExp2("#c8d6e6", 0.0012);
      this.sun.color.set("#fff0d4");
      this.sun.intensity = 2.95;
      this.sun.position.set(-12, 16, -20);
      this.hemi.intensity = 0.68;
    } else if (mode === "bedroom") {
      applyCloudSkyToScene(this.scene, this.skies.nightTrees, { bgIntensity: 0.35, envIntensity: 0.14, skyYawRad: 0.25 });
      this.scene.fog = new THREE.FogExp2("#241b16", 0.0012);
      this.sun.intensity = 0.10;
      this.hemi.intensity = 0.16;
    } else if (mode === "courtyard_storm") {
      applyCloudSkyToScene(this.scene, this.skies.rainSeal, { bgIntensity: 0.44, envIntensity: 0.36, skyYawRad: 1.0 });
      this.scene.fog = new THREE.FogExp2("#3b4454", 0.0034);
      this.sun.color.set("#9cb4d0");
      this.sun.intensity = 1.55;
      this.sun.position.set(-16, 18, 16);
      this.hemi.intensity = 0.44;
      this.stormRim.intensity = 0.95;
    } else {
      applyCloudSkyToScene(this.scene, this.skies.sunsetSafari, { bgIntensity: 0.68, envIntensity: 0.58, skyYawRad: 1.15 });
      this.scene.fog = new THREE.FogExp2("#e29d6a", 0.0016);
      this.sun.color.set("#ffa85a");
      this.sun.intensity = 2.9;
      this.sun.position.set(-24, 16, -18);
      this.hemi.intensity = 0.54;
    }
  }

  private hideAllCastAndVFX() {
    for (const k of Object.keys(this.cast)) {
      const a = this.cast[k];
      a.rig.root.visible = false;
      a.rig.root.rotation.set(0, 0, 0);
      a.rig.root.scale.setScalar(k === "girl" ? 0.90 : k === "monster" ? 5.0 : 1.0);
      setActorOpacity(a, 1.0);
      if (this.hearts[k]) this.hearts[k].setPower("unlit", 0);
    }
    this.leoWhiteLight.intensity = 0;
    this.benWoundPatch.visible = false;
    this.teacherFileObj.visible = false;
    this.teleportRingA.visible = false;
    this.teleportRingB.visible = false;
    this.powerFireVFX.visible = false;
    this.powerIceVFX.visible = false;
    this.powerLightningVFX.visible = false;
    this.powerTelekObj.visible = false;
    this.dormToyOrb.visible = false;
    this.shockwaveRing.visible = false;
    this.groundAuraRing.visible = false;
    this.whiteBeamGroup.visible = false;
    this.heroAttackGroup.visible = false;
    this.monsterDestructionSmoke.visible = false;
    this.dustGroup.visible = false;
    this.sets.cityLiftCar.visible = false;
    this.sets.angerBoulder.visible = false;
    this.sets.courtyardCrackGroup.visible = false;
    this.sets.groundFractureGroup.visible = false;
    this.sets.smashTowerTop.rotation.set(0, 0, 0);
    this.sets.smashTowerTop.position.set(8.5, 9.5, -14.5);
    this.sets.smashTowerDebris.visible = false;
    for (const wp of this.whiteGlowParticles) wp.mesh.visible = false;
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
    heart: HeartEmotionType = "unlit",
    heartInt = 0.95,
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
    if (this.hearts[id]) this.hearts[id].setPower(heart, heartInt);
    return a.rig;
  }

  update(t: number, activeWord: WordCue | null) {
    this.hideAllCastAndVFX();
    for (const v of this.sets.volRigs) v.update(t);

    // =====================================================================
    // SHOT 1 (0.00 -> 5.10s): HOOK — ALL SUPERPOWERS CENTERED IN 9:16 FRAME!
    // (Fire hands, Ice crystals, Lightning speedster, Telekinesis levitation)
    // =====================================================================
    if (t < 5.10) {
      this.setEnvironmentMode("city_sunset");
      this.place("leo", -8.5 + t * 0.45, 0.16, 4.6, Math.PI * 0.45, "walk", t, "friendly", activeWord, "unlit", 0, { isSpeak: !!activeWord });

      // Hero1 blasting orange fire jets right on foreground left curb/plaza
      const fRig = this.place("hero1", -5.2, 0.16, -2.8, 0.45, "reach", t, "glee", null, "courage", 1.15);
      setArmsOverheadLift(fRig, true);
      this.powerFireVFX.visible = true;
      this.powerFireVFX.position.set(-4.6, 2.35 + Math.sin(t * 9) * 0.15, -2.2);

      // Kid3 conjuring towering Ice Crystals on street right
      this.place("kid3", -0.8, 0.16, 2.6, -2.6, "reach", t, "smile", null, "fear", 1.05);
      this.powerIceVFX.visible = true;
      this.powerIceVFX.position.set(-0.6, 0.16, 1.4);

      // Kid1 super-speed lightning dashes down center boulevard in one smooth continuous sprint!
      const lx = THREE.MathUtils.lerp(-11.5, 16.5, t / 5.10);
      this.place("kid1", lx, 0.16, -0.4, Math.PI * 0.5, "run", t, "laugh", null, "courage", 1.15);
      this.powerLightningVFX.visible = true;
      this.powerLightningVFX.position.set(lx - 0.9, 0.55, -0.4);

      // Fear Girl levitating glowing cube via telekinesis cleanly in view!
      this.place("fear", 3.4, 0.16, 2.4, -2.2, "reach", t, "friendly", null, "fear", 1.1);
      this.powerTelekObj.visible = true;
      this.powerTelekObj.position.set(2.4, 1.95 + Math.sin(t * 4) * 0.25, 1.6);
      this.powerTelekObj.rotation.set(t * 1.4, t * 2.1, 0);

      // Love Girl smiling w/ emerald aura
      this.place("heal", 4.5, 0.16, -2.5, 0.2, "talk", t, "love", null, "love", 1.1);

      const u = t / 5.10;
      this.cam.fov = 58;
      this.cam.position.set(THREE.MathUtils.lerp(-12.5, -5.5, u), THREE.MathUtils.lerp(4.2, 3.2, u), THREE.MathUtils.lerp(2.2, 3.4, u));
      this.cam.lookAt(THREE.MathUtils.lerp(-1.5, 4.5, u), 1.85, 0.0);

    // =====================================================================
    // SHOT 2 (5.10 -> 8.80s): AGE 13 CEREMONY — QUEUE STEPPING UP -> OPPOSITE WATCHERS
    // =====================================================================
    } else if (t < 8.80) {
      this.setEnvironmentMode("hall");
      const lt = t - 5.10;
      // Waiting line (`left steps`) stepping up onto altar (`center`): anger -> Red, fear -> Purple!
      const kidTurn = Math.floor(lt / 1.75);
      if (kidTurn === 0) {
        const stepU = smooth01(lt, 0.0, 0.75);
        this.place("anger", THREE.MathUtils.lerp(-3.2, 0.0, stepU), 0.24, THREE.MathUtils.lerp(0.5, -1.35, stepU), Math.PI, stepU < 0.9 ? "walk" : "idle", t, lt > 0.85 ? "glee" : "surprise", null, lt > 0.85 ? "anger" : "unlit", 1.15);
        this.place("fear", -3.4, 0.24, 1.4, Math.PI * 0.8, "idle", t, "nervous", null, "unlit", 0);
      } else {
        this.place("anger", 2.8, 0.24, -1.1, -0.5, "talk", t, "glee", null, "anger", 1.0); // Moved to awakened side!
        const step2 = smooth01(lt, 1.75, 2.55);
        this.place("fear", THREE.MathUtils.lerp(-3.4, 0.0, step2), 0.24, THREE.MathUtils.lerp(1.4, -1.35, step2), Math.PI, step2 < 0.9 ? "walk" : "idle", t, lt > 2.65 ? "surprise" : "nervous", null, lt > 2.65 ? "fear" : "unlit", 1.15);
      }
      // Waiting kids queue (Left) + Already-Awakened Spectators (Right opposite side!)
      this.place("kid2", -4.0, 0.02, 2.6, Math.PI * 0.75, "idle", t, "friendly", null, "unlit", 0);
      this.place("kid4", -4.4, 0.02, 3.8, Math.PI * 0.75, "idle", t, "smile", null, "unlit", 0);
      this.place("heal", 3.4, 0.24, -0.2, -0.65, "idle", t, "love", null, "love", 1.0);
      this.place("kid1", 3.8, 0.02, 1.2, -0.75, "talk", t, "laugh", null, "courage", 1.0);

      this.cam.fov = 62;
      this.cam.position.set(THREE.MathUtils.lerp(-1.2, 1.4, lt / 3.7), 3.1, 7.6);
      this.cam.lookAt(0.0, 1.45, -1.2);

    // =====================================================================
    // SHOT 3 (8.80 -> 10.65s): ANGER — LIFTS FULL-SCALE CAR ON STREET WITH HAND!
    // =====================================================================
    } else if (t < 10.65) {
      this.setEnvironmentMode("city_sunset");
      const liftU = smooth01(t, 8.80, 9.75);
      const rig = this.place("anger", 0.0, 0.02, 0.0, 0.15, "idle", t, "angry", null, "anger", 1.25);
      setArmsOverheadLift(rig, false);
      this.sets.cityLiftCar.visible = true;
      this.sets.cityLiftCar.position.set(0.0, THREE.MathUtils.lerp(1.55, 2.75, liftU), 0.15);
      this.sets.cityLiftCar.rotation.set(0.08, 0.25, -0.14 * liftU);

      this.cam.fov = 56;
      this.cam.position.set(0.8, 1.65, 8.2);
      this.cam.lookAt(0.0, 2.25, 0.0);

    // =====================================================================
    // SHOT 4 (10.65 -> 12.15s): FEAR — DISAPPEARS COMPLETELY + INSTANT TELEPORT BURST!
    // =====================================================================
    } else if (t < 12.15) {
      this.setEnvironmentMode("hall");
      const lt = t - 10.65;
      if (lt < 0.52) {
        const fadeU = smooth01(lt, 0.04, 0.48);
        this.place("fear", -3.45, 0.0, 1.55, 0.25, "idle", t, "nervous", null, "fear", Math.max(0, 1.0 - fadeU * 1.4));
        setActorOpacity(this.cast.fear, THREE.MathUtils.lerp(1.0, 0.0, fadeU));
      } else if (lt < 0.92) {
        // 100% completely invisible between pillars while purple teleport rings burst!
        this.cast.fear.rig.root.visible = false;
        this.teleportRingA.visible = true;
        this.teleportRingA.position.set(-3.45, 0.95, 1.55);
        this.teleportRingA.scale.setScalar(1.0 + (lt - 0.52) * 9.0);
        if (lt > 0.72) {
          this.teleportRingB.visible = true;
          this.teleportRingB.position.set(3.45, 0.95, 1.55);
          this.teleportRingB.scale.setScalar(2.6 - (lt - 0.72) * 4.5);
        }
      } else {
        // Materializes cleanly 7m across at right pillar
        const tpU = smooth01(lt, 0.92, 1.38);
        this.place("fear", 3.45, 0.0, 1.55, -0.35, "idle", t, "surprise", null, "fear", 1.1);
        setActorOpacity(this.cast.fear, THREE.MathUtils.lerp(0.0, 1.0, tpU));
        this.teleportRingB.visible = true;
        this.teleportRingB.position.set(3.45, 0.95, 1.55);
        this.teleportRingB.scale.setScalar(1.7 - tpU * 0.9);
      }
      this.cam.fov = 56;
      this.cam.position.set(0.0, 2.25, 8.8);
      this.cam.lookAt(lt < 0.72 ? -1.8 : 1.8, 1.35, 1.55);

    // =====================================================================
    // SHOT 5 (12.15 -> 14.00s): LOVE — CLEAR VISIBLE CRIMSON WOUND HEALING ON HAND!
    // =====================================================================
    } else if (t < 14.00) {
      this.setEnvironmentMode("hall");
      const healProg = smooth01(t, 12.22, 13.78);
      const healRig = this.place("heal", -0.78, 0.24, -0.82, 0.48, "reach", t, "love", null, "love", 1.15);
      if (healRig.shL) healRig.shL.rotation.set(-62 * D2R, -18 * D2R, 18 * D2R);
      if (healRig.elL) healRig.elL.rotation.x = -24 * D2R;

      const benRig = this.place("ben", 0.58, 0.24, -0.82, -0.35, "idle", t, healProg > 0.62 ? "smile" : "nervous", null, "unlit", 0);
      // Extend Ben's RIGHT hand cleanly into the open gap between Amy & Ben so the crimson wound visibly heals!
      if (benRig.shR) benRig.shR.rotation.set(-64 * D2R, 6 * D2R, -10 * D2R);
      if (benRig.elR) benRig.elR.rotation.set(-22 * D2R, 0, 0);

      // Visible crimson hand wound shrinks cleanly down to healed skin!
      this.benWoundPatch.visible = healProg < 0.94;
      const wScale = Math.max(0.02, 1.0 - healProg);
      this.benWoundPatch.scale.setScalar(wScale);

      this.cam.fov = 46;
      this.cam.position.set(-0.05, 1.62, 3.05);
      this.cam.lookAt(-0.05, 1.25, -0.82);

    // =====================================================================
    // SHOT 6 (14.00 -> 17.65s): LEO WALKS FORWARD INTO CEREMONY SAD WHEN HEART DOESN'T GLOW
    // =====================================================================
    } else if (t < 17.65) {
      this.setEnvironmentMode("hall");
      this.sun.intensity = 1.75;
      const lt = t - 14.00;
      const walkU = smooth01(lt, 0.0, 1.65);
      // yaw = 0 faces +Z, so moving z from -2.35 -> -0.15 walks strictly FORWARD toward camera!
      const lz = THREE.MathUtils.lerp(-2.35, -0.15, walkU);
      const leoMood = lt < 1.7 ? "friendly" : "sad";
      const leoRig = this.place("leo", 0.0, 0.24, lz, 0.0, walkU < 0.96 ? "walk" : "idle", t, leoMood, activeWord, "unlit", 0, { isSpeak: !!activeWord });
      if (walkU >= 0.96) leoRig.headJ.rotation.x = 12 * D2R; // Looks down sadly at chest!

      this.place("anger", -3.0, 0.24, -2.5, 0.35, "talk", t, "glee", null, "anger", 0.85);
      this.place("heal", 3.0, 0.24, -2.5, -0.35, "talk", t, "smile", null, "love", 0.85);
      this.cam.fov = 48;
      this.cam.position.set(0.0, 1.85, THREE.MathUtils.lerp(4.4, 3.1, walkU));
      this.cam.lookAt(0.0, 1.45, lz);

    // =====================================================================
    // SHOT 7 (17.65 -> 21.30s): WIDER ORPHANAGE ROOM — LEO SAD ON BED, KIDS USE POWERS
    // =====================================================================
    } else if (t < 21.30) {
      this.setEnvironmentMode("bedroom");
      // Leo sitting sadly ON THE LEFT TEXTURED BED!
      this.place("leo", -3.15, 0.62, -1.8, Math.PI * 0.48, "cry_sit", t, "sad", activeWord, "unlit", 0, { isSpeak: !!activeWord });
      // Kids far across the room playing with tiny powers!
      this.place("kid1", 1.15, 0.0, -1.6, 0.35, "reach", t, "glee", null, "courage", 0.9);
      this.dormToyOrb.visible = true;
      this.dormToyOrb.position.set(1.55, 1.35 + Math.abs(Math.sin(t * 5.2)) * 0.6, -1.1);
      this.place("kid2", 2.45, 0.0, -0.8, -0.8, "laugh", t, "laugh", null, "love", 0.9);
      this.place("kid3", 1.95, 0.0, -2.5, 0.1, "idle", t, "smile", null, "fear", 0.9);

      const u = smooth01(t, 17.65, 21.30);
      this.cam.fov = 66;
      this.cam.position.set(THREE.MathUtils.lerp(-0.4, 0.2, u), 2.55, 6.25);
      this.cam.lookAt(0.0, 1.15, -1.6);

    // =====================================================================
    // SHOT 8 (21.30 -> 25.45s): BEHIND-LEO WIDE SHOT — WHOLE BACK + KIDS LAUGHING AT HIM!
    // =====================================================================
    } else if (t < 25.45) {
      this.setEnvironmentMode("bedroom");
      const leoRig = this.place("leo", -2.25, 0.0, 0.85, 0.0, "cry_stand", t, "sad", activeWord, "unlit", 0, { isSpeak: !!activeWord });
      faceToward(leoRig, 1.25, -1.55);

      for (const [id, x, z] of [
        ["kid1", 0.75, -1.1],
        ["kid2", 1.75, -1.85],
        ["kid3", 0.95, -2.65],
        ["kid4", 2.35, -0.85],
      ] as Array<[string, number, number]>) {
        const kr = this.place(id, x, 0.0, z, 0, "laugh", t, "laugh", null, "unlit", 0);
        faceToward(kr, -2.25, 0.85);
      }
      const momRig = this.place("mom", -0.65, 0.0, -3.5, 0.15, "idle", t, "huh", null, "unlit", 0);
      if (momRig.shR) momRig.shR.rotation.set(-48 * D2R, 0, -10 * D2R);
      if (momRig.elR) momRig.elR.rotation.x = -34 * D2R;
      this.teacherFileObj.visible = true;
      this.teacherFileObj.position.set(-0.55, 0.95, -3.15);
      this.teacherFileObj.rotation.set(t > 23.4 ? 0.0 : -0.6, 0.15, 0);

      // Wide behind-the-back POV covering Leo's entire back + all laughing kids + teacher across the room!
      this.cam.fov = 64;
      this.cam.position.set(-3.95, 2.15, 2.85);
      this.cam.lookAt(0.45, 1.15, -1.35);

    // =====================================================================
    // SHOT 9 (25.45 -> 28.15s): GIANT MONSTER 1 TRULY WALKS FORWARD & DESTROYS BUILDING!
    // =====================================================================
    } else if (t < 28.15) {
      this.setEnvironmentMode("city_storm");
      const lt = t - 25.45;
      // Monster visibly strides from x=21 -> x=6.5 along boulevard, smashing into skyscraper at x=8.5!
      const monX = THREE.MathUtils.lerp(21.0, 6.8, smooth01(lt, 0, 2.65));
      const strideBob = Math.abs(Math.sin(t * 7.5)) * 0.25;
      this.place("monster", monX, strideBob, -2.5, -Math.PI * 0.5, "walk", t, "angry", null);
      this.monsterSmoke.update(t, this.cam.position);

      // Smash skyscraper once Monster reaches x ~ 11 (`lt > 1.2s`)!
      const crushU = smooth01(lt, 1.15, 2.35);
      if (crushU > 0) {
        this.sets.smashTowerTop.rotation.set(0.12 * crushU, 0, 0.36 * crushU);
        this.sets.smashTowerTop.position.set(8.5 + crushU * 1.4, 9.5 - crushU * 2.2, -14.5 + crushU * 1.6);
        this.sets.smashTowerDebris.visible = true;
        this.monsterDestructionSmoke.visible = true;
        this.monsterDestructionSmoke.position.set(8.5, 2.0 + crushU * 3.0, -11.5);
        this.monsterDestructionSmoke.children.forEach((ch) => ch.lookAt(this.cam.position));
      }

      this.place("cit1", -1.5 - lt * 3.8, 0.16, 7.2, -Math.PI * 0.5, "run", t, "shocked", null);
      this.place("cit2", 2.0 - lt * 4.0, 0.16, -7.2, -Math.PI * 0.5, "run", t, "nervous", null);

      const shake = Math.sin(t * 32) * 0.18;
      this.cam.fov = 60;
      this.cam.position.set(-15.5, 4.4 + shake, 4.2);
      this.cam.lookAt(monX * 0.65, 5.2, -3.5);

    // =====================================================================
    // SHOT 10 (28.15 -> 31.90s): HEROES ATTACK -> KNOCKED ASIDE
    // =====================================================================
    } else if (t < 31.90) {
      this.setEnvironmentMode("city_storm");
      const lt = t - 28.15;
      this.sets.smashTowerTop.rotation.set(0.12, 0, 0.36);
      this.sets.smashTowerTop.position.set(9.9, 7.3, -12.9);
      this.sets.smashTowerDebris.visible = true;
      this.monsterDestructionSmoke.visible = true;
      this.monsterDestructionSmoke.position.set(8.5, 5.0, -11.5);

      const monX = THREE.MathUtils.lerp(11.5, 8.2, smooth01(lt, 0, 2.0));
      this.place("monster", monX, Math.abs(Math.sin(t * 6)) * 0.15, 0.0, -Math.PI * 0.5, lt > 1.6 ? "reach" : "walk", t, "angry", null);
      this.monsterSmoke.update(t, this.cam.position);

      const knockU = smooth01(lt, 1.85, 2.75);
      const h1 = this.place("hero1", THREE.MathUtils.lerp(1.5, -3.5, knockU), 0.02 + Math.sin(knockU * Math.PI) * 0.85, 1.6, Math.PI * 0.5, lt < 1.85 ? "reach" : "frozen", t, lt < 1.85 ? "angry" : "shocked", null, "courage", 1.1);
      const h2 = this.place("hero2", THREE.MathUtils.lerp(2.2, -2.8, knockU), 0.02 + Math.sin(knockU * Math.PI) * 0.8, -1.6, Math.PI * 0.5, lt < 1.85 ? "reach" : "frozen", t, lt < 1.85 ? "angry" : "disbelief", null, "anger", 1.1);
      if (knockU > 0.1) {
        h1.root.rotation.z = knockU * 1.35;
        h2.root.rotation.z = knockU * 1.35;
      }
      if (lt < 1.85) {
        this.heroAttackGroup.visible = true;
        this.heroAttackGroup.position.set(THREE.MathUtils.lerp(3.2, monX - 1.5, (lt % 0.9) / 0.9), 2.2, 0.0);
      } else {
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(monX - 2.0, 2.2, 0);
        this.shockwaveRing.scale.setScalar(1.0 + knockU * 8.0);
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.set("#ff341a");
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - knockU) * 0.85;
      }

      this.cam.fov = 54;
      this.cam.position.set(-7.5, 2.75 + Math.sin(t * 28) * 0.08 * (knockU > 0 ? 1 : 0), 3.6);
      this.cam.lookAt(5.5, 3.1, 0.0);

    // =====================================================================
    // SHOT 11 & 12 (31.90 -> 38.30s): ORPHANAGE COLLAPSE -> GIRL TRAPPED BESIDE TEXTURED WALL & BENCH (`0:35`)
    // =====================================================================
    } else if (t < 38.30) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      if (t < 35.30) {
        const colU = smooth01(t, 32.1, 34.4);
        this.sets.rubbleMainSlab.position.y = THREE.MathUtils.lerp(4.6, 0.0, colU * colU);
        this.place("monster", 9.5, 0.0, -14.5 + colU * 2.5, -0.45, "walk", t, "angry", null);
        this.monsterSmoke.update(t, this.cam.position);
        this.place("kid1", -3.2 - colU * 4.5, 0.02, -1.0 + colU * 5.0, -0.6, "run", t, "shocked", null);
        this.place("kid2", 0.5 - colU * 4.0, 0.02, -0.5 + colU * 5.5, -0.45, "run", t, "crying", null);
        this.updateDust(t, 1.65, -2.55, 0.9);
        const shake = Math.sin(t * 36) * 0.14;
        this.cam.fov = 56;
        this.cam.position.set(-3.2 + shake, 3.6 + shake, 8.8);
        this.cam.lookAt(2.2, 2.4, -7.5);
      } else {
        this.sets.rubbleMainSlab.position.set(0, 0, 0);
        const lt = t - 35.30;
        const leoX = THREE.MathUtils.lerp(-3.5, -1.4, smooth01(lt, 0, 1.5));
        const leoYaw = lt < 1.2 ? -0.4 : THREE.MathUtils.lerp(-0.4, 1.15, smooth01(lt, 1.2, 2.1));
        this.place("leo", leoX, 0.02, 0.2, leoYaw, lt < 1.2 ? "run" : "idle", t, "surprise", activeWord, "unlit", 0, { isSpeak: !!activeWord });
        // Trapped Girl beside Textured Bench & Textured Brick Wall (`0:35`!)
        this.place("girl", 1.85, 0.02, -2.35, -0.55, "cry_sit", t, "crying", null, "unlit", 0, { tears: true });
        this.place("kid1", -5.2 - lt * 1.8, 0.02, 3.5, -0.8, "run", t, "shocked", null);
        this.updateDust(t, 1.65, -2.55, 0.55);
        this.cam.fov = 50;
        this.cam.position.set(-2.8, 2.25, 4.1);
        this.cam.lookAt(0.95, 0.95, -2.4);
      }

    // =====================================================================
    // SHOT 13 (38.30 -> 40.65s): LEO RUSHES IN TERRIFIED
    // =====================================================================
    } else if (t < 40.65) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      const u = smooth01(t, 38.30, 40.55);
      const lx = THREE.MathUtils.lerp(-1.4, 0.45, u);
      const lz = THREE.MathUtils.lerp(0.2, -2.25, u);
      this.place("leo", lx, 0.02, lz, Math.atan2(1.2, -2.3), "run", t, "nervous", activeWord, "unlit", 0, { isSpeak: !!activeWord, sweat: true });
      this.place("girl", 1.85, 0.02, -2.35, -0.75, "cry_sit", t, "crying", null, "unlit", 0, { tears: true });
      this.updateDust(t, 1.5, -2.5, 0.7);
      this.cam.fov = 48;
      this.cam.position.set(lx + 1.85, 1.48 + Math.sin(t * 20) * 0.04, lz + 2.7);
      this.cam.lookAt(lx + 0.5, 0.95, lz - 0.6);

    // =====================================================================
    // SHOT 14 (40.65 -> 42.65s): 0:42 STRAINING TO LIFT TEXTURED CRAGGY ROCK (CLEARLY IN FRAME!)
    // =====================================================================
    } else if (t < 42.65) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      const strainU = Math.sin(smooth01(t, 40.75, 42.2) * Math.PI);
      this.sets.rubbleMainSlab.position.set(-0.25, strainU * 0.18, 0.45);
      const rig = this.place("leo", 0.55, 0.02, -2.35, 0.65, "kneel_hold", t, "angry", activeWord, "unlit", 0, { isSpeak: !!activeWord, sweat: true });
      rig.torsoJ.rotation.x = 22 * D2R;
      this.place("girl", 2.25, 0.02, -2.65, -0.85, "cry_sit", t, "crying", null, "unlit", 0, { tears: true });
      this.updateDust(t, 1.45, -2.25, 0.45);
      // Higher 3/4 view directly framing BOTH straining Leo AND the textured granite boulder in front!
      this.cam.fov = 48;
      this.cam.position.set(0.35, 1.75, 0.95);
      this.cam.lookAt(1.35, 0.72, -2.15);

    // =====================================================================
    // SHOT 15 (42.65 -> 45.00s): EMOTIONAL SILENCE — HOLDS HER HAND
    // =====================================================================
    } else if (t < 45.00) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      const lRig = this.place("leo", 0.45, 0.02, -2.05, 1.15, "kneel_hold", t, "sad", activeWord, "unlit", 0, { isSpeak: !!activeWord });
      setArmsHugReach(lRig, 0.55);
      this.place("girl", 1.55, 0.02, -2.25, -1.15, "cry_sit", t, "crying", null, "unlit", 0, { tears: true });
      this.cam.fov = 44;
      this.cam.position.set(0.65, 1.48, 1.35);
      this.cam.lookAt(0.95, 0.92, -2.15);

    // =====================================================================
    // SHOTS 16 & 17 (45.00 -> 52.30s): 0:48 SHOCKED FACE -> WIDE DOLLY OUT + HEART LIGHT & SHADOWS!
    // =====================================================================
    } else if (t < 52.30) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      const glowU = smooth01(t, 45.1, 48.2);
      const dollyU = smooth01(t, 47.4, 52.2);

      // Leo shocked looking at chest (`surprise` widening eyes), glowing Pure White Heart casts strong real shadows!
      const lRig = this.place("leo", 0.52, 0.02, -2.05, 0.22, "kneel_hold", t, "shocked", activeWord, "white", 0.75 + glowU * 0.75, { isSpeak: !!activeWord });
      lRig.headJ.rotation.x = 12 * D2R; // Looking down shocked at glowing chest!
      this.place("girl", 1.75, 0.02, -2.35, -1.05, "cry_sit", t, "surprise", null, "unlit", 0);

      this.leoWhiteLight.position.set(0.52, 1.25, -1.55);
      this.leoWhiteLight.intensity = THREE.MathUtils.lerp(4.0, 16.5, glowU);

      this.groundAuraRing.visible = true;
      this.groundAuraRing.position.set(0.52, 0.04, -2.05);
      this.groundAuraRing.scale.setScalar(0.9 + dollyU * 2.4);
      (this.groundAuraRing.material as THREE.MeshBasicMaterial).opacity = 0.62;

      // Start close on Leo's shocked reaction, then smoothly dolly WAY BACK wide (`1.3 -> 6.8m`) showing radiant glow + cast shadows!
      this.cam.fov = THREE.MathUtils.lerp(42, 56, dollyU);
      this.cam.position.set(THREE.MathUtils.lerp(0.65, -0.8, dollyU), THREE.MathUtils.lerp(1.42, 3.2, dollyU), THREE.MathUtils.lerp(1.25, 6.8, dollyU));
      this.cam.lookAt(0.55, THREE.MathUtils.lerp(0.95, 1.3, dollyU), -2.05);

    // =====================================================================
    // SHOT 18 (52.30 -> 55.70s): 0:53 GROUND SHAKE + REALISTIC BRANCHING CRACKS!
    // =====================================================================
    } else if (t < 55.70) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      this.sets.groundFractureGroup.visible = true;
      const u18 = smooth01(t, 52.3, 55.6);
      this.sets.groundFractureGroup.scale.setScalar(THREE.MathUtils.lerp(0.30, 1.02, Math.min(1, u18 * 1.8)));

      this.place("leo", 0.55, 0.02, -2.05, 0.12, "idle", t, "surprise", activeWord, "white", 1.35, { isSpeak: !!activeWord });
      this.leoWhiteLight.position.set(0.55, 1.45, -1.65);
      this.leoWhiteLight.intensity = 15.0;

      this.place("girl", 1.85, 0.02, -2.35, -0.9, "cry_sit", t, "surprise", null, "unlit", 0);
      this.place("kid1", -3.2, 0.02, 1.2, 2.3, "idle", t, "surprise", null, "unlit", 0);
      this.place("kid2", 3.6, 0.02, 1.4, -2.3, "idle", t, "surprise", null, "unlit", 0);

      this.shockwaveRing.visible = true;
      this.shockwaveRing.position.set(0.55, 0.25, -2.05);
      this.shockwaveRing.scale.setScalar(1.0 + u18 * 14.0);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.set("#ffffff");
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - u18) * 0.85;

      const shake = Math.sin(t * 36) * 0.16;
      this.cam.fov = 56;
      this.cam.position.set(0.4 + shake, 3.3 + shake * 0.6, 7.2);
      this.cam.lookAt(0.55, 0.85, -2.05);

    // =====================================================================
    // SHOT 19 (55.70 -> 58.95s): 0:56 PEOPLE FEEL SAFE, RELIEVED & HOPEFUL!
    // =====================================================================
    } else if (t < 58.95) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      this.sets.groundFractureGroup.visible = true;
      this.place("leo", 0.0, 0.02, -2.2, 0.0, "talk", t, "friendly", activeWord, "white", 1.25, { isSpeak: !!activeWord });
      this.leoWhiteLight.position.set(0.0, 1.5, -1.8);
      this.leoWhiteLight.intensity = 12.0;

      // Relieved joyful residents & kids showing warmth & hope!
      for (const [id, px, pz, md] of [
        ["mom", -2.6, 0.4, "love"],
        ["heal", -1.4, 1.1, "smile"],
        ["kid1", 1.4, 1.1, "glee"],
        ["cit1", 2.7, 0.5, "love"],
        ["cit2", -3.4, 1.8, "friendly"],
        ["anger", 3.5, 1.9, "smile"],
      ] as Array<[string, number, number, Parameters<typeof updateBlenderHDFace>[2]]>) {
        const pr = this.place(id, px, 0.02, pz, 0, "talk", t, md, null, "unlit", 0);
        faceToward(pr, 0.0, -2.2);
      }

      this.cam.fov = 54;
      this.cam.position.set(0.0, 2.25, 6.2);
      this.cam.lookAt(0.0, 1.25, -0.5);

    // =====================================================================
    // SHOT 20 (58.95 -> 61.80s): 1:01 LEO IN AIR — 15 NPCs ON GROUND POURING WHITE PARTICLES!
    // =====================================================================
    } else if (t < 61.80) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.groundFractureGroup.visible = true;
      // MC LEVITATING HIGH IN THE AIR (`y = 3.2m + crisp gentle glow without over-bright legs`)!
      const leoY = 3.25 + Math.sin(t * 2.5) * 0.14;
      this.place("leo", 0.0, leoY, -2.5, 0.0, "talk", t, "friendly", activeWord, "white", 1.15, { isSpeak: !!activeWord });
      this.leoWhiteLight.position.set(0.0, leoY + 1.0, -1.8);
      this.leoWhiteLight.intensity = 6.5;

      const crowd15 = this.get15NPCCrowd();
      const sources: THREE.Vector3[] = [];
      for (const [id, cx, cz] of crowd15) {
        const r = this.place(id, cx, 0.02, cz, 0, "idle", t, "smile", null, "white", 0.45);
        faceToward(r, 0.0, -2.5);
        sources.push(new THREE.Vector3(cx, 1.15, cz));
      }
      this.updateWhiteParticles(t, sources, new THREE.Vector3(0.0, leoY + 1.05, -2.5), 1.0);

      // Wide 3/4 establishing shot showing BOTH all 15 grounded NPCs AND floating Leo overhead!
      this.cam.fov = 64;
      this.cam.position.set(2.4, 4.15, 9.8);
      this.cam.lookAt(0.0, 2.25, -0.5);

    // =====================================================================
    // SHOT 21 (61.80 -> 64.95s): PEOPLE CARING FOR EACH OTHER & HOLDING HANDS ON THE GROUND!
    // =====================================================================
    } else if (t < 64.95) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.groundFractureGroup.visible = true;
      const u21 = smooth01(t, 61.80, 64.95);

      // Center Foreground Pair: Amy (`heal`) & Kid1 angled 3/4 toward camera holding each other's hands warmly!
      const p1A = this.place("heal", -0.46, 0.02, 0.65, 0.55, "talk", t, "love", null, "love", 1.05);
      const p1B = this.place("kid1", 0.46, 0.02, 0.65, -0.55, "talk", t, "smile", null, "white", 0.95);
      if (p1A.shL) p1A.shL.rotation.set(-48 * D2R, 18 * D2R, -28 * D2R);
      if (p1A.elL) p1A.elL.rotation.x = -24 * D2R;
      if (p1B.shR) p1B.shR.rotation.set(-48 * D2R, -18 * D2R, 28 * D2R);
      if (p1B.elR) p1B.elR.rotation.x = -24 * D2R;

      // Left Midground Pair: Mom lovingly embracing / comforting Little Girl!
      const p2A = this.place("mom", -1.95, 0.02, -0.55, 0.55, "reach", t, "love", null, "white", 0.90);
      setArmsHugReach(p2A, 0.72);
      const p2B = this.place("girl", -1.25, 0.02, -0.45, -0.45, "reach", t, "smile", null, "love", 0.85);
      setArmsHugReach(p2B, 0.72);

      // Right Midground Pair: Anger & Ben clasping hands supporting each other!
      const p3A = this.place("anger", 1.25, 0.02, -0.55, 0.45, "talk", t, "friendly", null, "anger", 0.85);
      const p3B = this.place("ben", 2.02, 0.02, -0.55, -0.55, "talk", t, "smile", null, "white", 0.85);
      if (p3A.shL) p3A.shL.rotation.set(-46 * D2R, 16 * D2R, -22 * D2R);
      if (p3B.shR) p3B.shR.rotation.set(-46 * D2R, -16 * D2R, 22 * D2R);

      this.cam.fov = 58;
      this.cam.position.set(0.0, 2.35, THREE.MathUtils.lerp(6.15, 5.45, u21));
      this.cam.lookAt(0.0, 1.15, -0.25);

    // =====================================================================
    // SHOT 22 (64.95 -> 68.25s): 1:08 LEO LIFTS TEXTURED ROCK & HELPS GIRL UP PROPERLY!
    // =====================================================================
    } else if (t < 68.25) {
      this.setEnvironmentMode("courtyard_storm");
      this.sets.courtyardCrackGroup.visible = true;
      const lt = t - 64.95;
      const liftU = smooth01(lt, 0.0, 1.55);
      this.sets.rubbleMainSlab.position.set(THREE.MathUtils.lerp(0, 3.8, liftU), THREE.MathUtils.lerp(0, 2.4, Math.sin(liftU * Math.PI)), 0);

      if (lt < 1.6) {
        const lRig = this.place("leo", 0.85, 0.02, -2.25, 0.75, "idle", t, "angry", activeWord, "white", 1.35, { isSpeak: !!activeWord });
        setArmsOverheadLift(lRig, true);
        this.place("girl", 1.95, 0.02, -2.55, -0.75, "cry_sit", t, "surprise", null, "unlit", 0);
      } else {
        // Helps Little Girl stand safely upright holding her hand (`hug/help`)!
        const lRig = this.place("leo", 0.95, 0.02, -2.15, 1.1, "reach", t, "friendly", activeWord, "white", 1.25, { isSpeak: !!activeWord });
        setArmsHugReach(lRig, 0.55);
        this.place("girl", 1.72, 0.02, -2.25, -1.1, "idle", t, "smile", null, "unlit", 0);
      }
      this.cam.fov = 48;
      this.cam.position.set(-1.6, 1.55, 1.85);
      this.cam.lookAt(1.3, 1.15, -2.35);

    // =====================================================================
    // SHOT 23 (68.25 -> 70.65s): LEO PUNCHES GIANT MONSTER -> MONSTER DOESN'T GET HURT!
    // =====================================================================
    } else if (t < 70.65) {
      this.setEnvironmentMode("courtyard_storm");
      const lt = t - 68.25;
      const monZ = -8.5;
      this.place("monster", 0.0, 0.0, monZ, 0.0, lt > 1.35 ? "reach" : "idle", t, "angry", null);
      this.monsterSmoke.update(t, this.cam.position);

      // Leo rushes/leaps forward into Monster's chest (`0 -> 1.1s`), impacts sparks (`1.1 -> 1.35s`), recoils back!
      const punchU = lt < 1.15 ? smooth01(lt, 0.0, 1.15) : 1.0 - smooth01(lt, 1.35, 2.2) * 0.85;
      const lz = THREE.MathUtils.lerp(-1.5, -5.2, punchU);
      const lRig = this.place("leo", -0.45, lt < 1.3 ? punchU * 1.15 : 0.02, lz, Math.PI, lt < 1.35 ? "reach" : "idle", t, lt < 1.35 ? "angry" : "nervous", activeWord, "white", 1.25, { isSpeak: !!activeWord });
      if (lt < 1.35) {
        if (lRig.shR) lRig.shR.rotation.set(-95 * D2R, 0, -5 * D2R);
      }

      if (lt >= 1.0 && lt <= 1.55) {
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(0.0, 2.4, -6.2);
        this.shockwaveRing.rotation.x = 0.0;
        this.shockwaveRing.scale.setScalar(1.2 + (lt - 1.0) * 4.0);
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.set("#ffffff");
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
      }

      this.cam.fov = 56;
      this.cam.position.set(-4.8, 2.2, 1.6);
      this.cam.lookAt(0.0, 2.8, -6.8);

    // =====================================================================
    // SHOTS 24 & 25 (70.65 -> 77.15s): STAND TOGETHER -> 15 NPCs ON GROUND POURING WHITE GLOW INTO AIRBORNE LEO!
    // =====================================================================
    } else if (t < 77.15) {
      this.setEnvironmentMode("courtyard_storm");
      const leoY = 3.1 + Math.sin(t * 2.5) * 0.14;
      this.place("leo", 0.0, leoY, -2.5, 0.0, "talk", t, "friendly", activeWord, "white", t > 74.3 ? 1.35 : 1.15, { isSpeak: !!activeWord });
      this.leoWhiteLight.position.set(0.0, leoY + 1.0, -2.0);
      this.leoWhiteLight.intensity = t > 74.3 ? 8.5 : 6.0;

      const crowd15 = this.get15NPCCrowd();
      const sources: THREE.Vector3[] = [];
      for (const [id, cx, cz] of crowd15) {
        const r = this.place(id, cx, 0.02, cz, 0, "idle", t, "friendly", null, "white", t > 74.3 ? 0.95 : 0.45);
        faceToward(r, 0.0, -2.5);
        sources.push(new THREE.Vector3(cx, 1.15, cz));
      }
      if (t > 74.2) {
        this.updateWhiteParticles(t, sources, new THREE.Vector3(0.0, leoY + 1.05, -2.5), 1.35);
      }

      this.cam.fov = 64;
      if (t < 74.3) {
        this.cam.position.set(-1.8, 3.65, 9.6);
        this.cam.lookAt(0.0, 2.15, -0.5);
      } else {
        const u25 = smooth01(t, 74.3, 77.15);
        this.cam.position.set(THREE.MathUtils.lerp(-2.4, 2.4, u25), THREE.MathUtils.lerp(3.85, 4.8, u25), 9.8);
        this.cam.lookAt(0.0, 2.35, -0.8);
      }

    // =====================================================================
    // SHOT 26 (77.15 -> 79.70s): FLYING IN AIR DEFEATING GIANT MONSTER!
    // =====================================================================
    } else if (t < 79.70) {
      this.setEnvironmentMode("city_storm");
      const u26 = smooth01(t, 77.15, 79.65);
      const leoFlyX = THREE.MathUtils.lerp(-10.0, 3.0, u26);
      const leoFlyY = 3.35 + Math.sin(t * 10) * 0.12;
      const lRig = this.place("leo", leoFlyX, leoFlyY, 0.0, Math.PI * 0.5, "idle", t, "angry", activeWord, "white", 1.55, { isSpeak: !!activeWord });
      setSuperheroFlyPose(lRig);
      this.leoWhiteLight.position.set(leoFlyX + 1.0, leoFlyY, 0.0);
      this.leoWhiteLight.intensity = 18.0;

      const mX = THREE.MathUtils.lerp(4.0, 30.0, u26 * u26);
      const mRig = this.place("monster", mX, u26 * 3.2, 0.0, -Math.PI * 0.5, "frozen", t, "shocked", null);
      mRig.root.rotation.z = -u26 * 0.7;
      this.monsterSmoke.update(t, this.cam.position);

      this.whiteBeamGroup.visible = true;
      this.whiteBeamGroup.position.set(leoFlyX + 1.5, leoFlyY + 0.15, 0.0);
      this.whiteBeamGroup.rotation.y = -Math.PI * 0.5;
      this.whiteBeamGroup.scale.setScalar(1.0 + Math.sin(t * 28) * 0.08);
      this.updateDust(t, mX - 3, 0, 1.2);

      this.cam.fov = 58;
      this.cam.position.set(-14.5, 4.2 + Math.sin(t * 36) * 0.12, 4.8);
      this.cam.lookAt(THREE.MathUtils.lerp(0, 10, u26), 3.1, 0.0);

    // =====================================================================
    // SHOT 27 (79.70 -> 97.07s): 15 NPCs CHEER WHILE LEO HOVERS SKY -> DESCENDS CONFUSED -> HUG!
    // =====================================================================
    } else {
      this.setEnvironmentMode("courtyard_sunset");
      const lt = t - 79.70;
      const crowd15 = this.get15NPCCrowd();

      if (lt < 2.8) {
        // Phase A (`79.7 -> 82.5s`): All 15 NPCs cheer wildly below while Leo still hovers high in the sunset sky!
        const leoY = 3.55 + Math.sin(t * 2.5) * 0.12;
        this.place("leo", 0.0, leoY, -2.5, 0.0, "idle", t, "friendly", activeWord, "white", 1.15, { isSpeak: !!activeWord });
        for (const [id, cx, cz] of crowd15) {
          const r = this.place(id, cx, 0.02, cz, 0, "laugh", t, "glee", null, "unlit", 0);
          faceToward(r, 0.0, -2.5);
        }
        this.cam.fov = 60;
        this.cam.position.set(0.0, 2.75, 8.8);
        this.cam.lookAt(0.0, 2.45, -1.5);
      } else if (lt < 6.0) {
        // Phase B (`82.5 -> 85.7s`): Leo gently descends from sky -> ground & looks confused (`crowd strictly behind Leo so view is 100% clear!`)
        const descU = smooth01(lt, 2.8, 4.0);
        const leoY = THREE.MathUtils.lerp(3.4, 0.02, descU);
        const lRig = this.place("leo", 0.0, leoY, -0.6, 0.0, "idle", t, "sad", activeWord, "white", THREE.MathUtils.lerp(0.85, 0.35, descU), { isSpeak: !!activeWord });
        lRig.headJ.rotation.x = 10 * D2R;
        const bgCrowd = [
          ["girl", -2.2, -2.8], ["anger", -3.8, -3.2], ["heal", 2.2, -2.8], ["kid1", 3.8, -3.2],
          ["mom", -1.4, -3.8], ["fear", 1.4, -3.8], ["kid2", -3.2, -4.4], ["ben", 3.2, -4.4],
        ] as Array<[string, number, number]>;
        for (const [id, bx, bz] of bgCrowd) {
          const r = this.place(id, bx, 0.02, bz, 0, "talk", t, "smile", null, "unlit", 0);
          faceToward(r, 0.0, -0.6);
        }
        this.cam.fov = THREE.MathUtils.lerp(56, 42, descU);
        this.cam.position.set(0.0, THREE.MathUtils.lerp(2.4, 1.65, descU), THREE.MathUtils.lerp(6.8, 3.0, descU));
        this.cam.lookAt(0.0, 1.32, -0.6);
      } else if (lt < 10.1) {
        // Phase C (`85.7 -> 89.8s`): Little Girl runs up & hugs Leo side-by-side ("You saved me because you love us.")
        const hugU = smooth01(lt, 6.0, 7.1);
        const gx = THREE.MathUtils.lerp(1.6, 0.68, hugU);
        const lRig = this.place("leo", -0.15, 0.02, -0.6, Math.PI * 0.26, "idle", t, hugU < 0.9 ? "surprise" : "smile", null, "white", 0.48);
        const gRig = this.place("girl", gx, 0.02, -0.6, -Math.PI * 0.26, hugU < 0.95 ? "run" : "idle", t, "love", activeWord, "unlit", 0, { isSpeak: lt > 7.6 });
        if (hugU > 0.8) {
          setArmsHugReach(gRig, 0.88);
          setArmsHugReach(lRig, 0.65);
        }
        this.cam.fov = 46;
        this.cam.position.set(0.28, 1.48, 3.25);
        this.cam.lookAt(0.24, 1.18, -0.6);
      } else {
        // Phase D (`89.8 -> 97.07s`): Wide final group hug pull-back (friends in U-arc beside/behind Leo so front faces stay visible!)
        const finalU = smooth01(lt, 10.1, 17.3);
        const lRig = this.place("leo", 0.0, 0.02, -0.6, 0.0, "idle", t, "smile", activeWord, "white", 0.85, { isSpeak: !!activeWord });
        setArmsHugReach(lRig, 0.75);
        const gRig = this.place("girl", 0.56, 0.02, -0.35, -1.8, "idle", t, "love", null, "love", 0.75);
        setArmsHugReach(gRig, 0.9);
        const hugArc: Array<[string, number, number]> = [
          ["kid1", -0.78, -0.35],
          ["kid2", -1.25, -0.85],
          ["kid3", 1.25, -0.85],
          ["anger", -1.55, -1.55],
          ["heal", -0.65, -1.65],
          ["mom", 0.65, -1.65],
          ["fear", 1.55, -1.55],
          ["ben", -1.95, -2.35],
          ["cit1", 1.95, -2.35],
        ];
        for (const [id, px, pz] of hugArc) {
          const r = this.place(id, px, 0.02, pz, 0.0, "idle", t, "smile", null, "white", 0.55);
          faceToward(r, 0.0, -0.6);
          setArmsHugReach(r, 0.62);
        }
        this.cam.fov = 48;
        this.cam.position.set(0.0, THREE.MathUtils.lerp(1.85, 4.6, finalU), THREE.MathUtils.lerp(3.1, 9.8, finalU));
        this.cam.lookAt(0.0, THREE.MathUtils.lerp(1.12, 1.55, finalU), -0.6);
      }
    }

    this.cam.updateProjectionMatrix();
    this.composer.render(this.scene, this.cam);
  }

  /** Returns clean staggered positions for all 15 grounded NPCs looking toward Leo (`zero clipping!`). */
  private get15NPCCrowd(): Array<[string, number, number]> {
    return [
      ["girl",   -1.3, 1.1],
      ["anger",  -2.9, 0.7],
      ["heal",    1.3, 1.1],
      ["fear",    2.9, 0.7],
      ["kid1",   -4.3, 0.1],
      ["kid2",    4.3, 0.1],
      ["ben",    -2.1, 2.3],
      ["kid3",    0.0, 2.5],
      ["kid4",    2.1, 2.3],
      ["mom",    -3.7, 2.0],
      ["kid5",    3.7, 2.0],
      ["hero1",  -4.8, 3.2],
      ["cit1",   -1.4, 3.6],
      ["cit2",    1.4, 3.6],
      ["hero2",   4.8, 3.2],
    ];
  }

  private updateDust(t: number, cx: number, cz: number, intensity: number) {
    this.dustGroup.visible = true;
    for (let i = 0; i < this.dustMotes.length; i++) {
      const d = this.dustMotes[i];
      const cyc = (t * d.vy + i * 0.17) % 2.4;
      d.mesh.position.set(cx + d.bx * 0.65 + d.vx * cyc, 0.15 + cyc * 1.4, cz + d.bz * 0.55 + d.vz * cyc);
      d.mesh.rotation.set(t + i, t * 0.7, i);
      d.mesh.scale.setScalar(intensity * Math.sin((cyc / 2.4) * Math.PI));
    }
  }

  /** Pours 120 delicate shimmering PURE WHITE glow particles from 15 NPC chests upward into airborne Leo! */
  private updateWhiteParticles(t: number, sources: THREE.Vector3[], target: THREE.Vector3, mult: number) {
    for (let i = 0; i < this.whiteGlowParticles.length; i++) {
      const wp = this.whiteGlowParticles[i];
      wp.mesh.visible = true;
      const src = sources[i % sources.length];
      const prog = (t * 0.75 + wp.phase) % 1.0;
      const curveArc = Math.sin(prog * Math.PI) * 0.65;
      wp.mesh.position.set(
        THREE.MathUtils.lerp(src.x + wp.jitterX, target.x, prog),
        THREE.MathUtils.lerp(src.y, target.y, prog * prog) + curveArc,
        THREE.MathUtils.lerp(src.z + wp.jitterZ, target.z, prog),
      );
      wp.mesh.lookAt(this.cam.position);
      wp.mesh.scale.setScalar((0.75 + Math.sin(prog * Math.PI) * 1.15) * mult);
      wp.mat.opacity = Math.sin(prog * Math.PI) * 0.92;
    }
  }

  dispose() {
    this.composer.dispose();
  }
}
