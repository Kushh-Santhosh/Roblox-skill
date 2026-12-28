import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { attachFaceRig, updateFaceRig, type Emotion, type FaceRig, type WordEvent } from "./faceAndLipSync";
import { applyBodyPose, bindR15Rig, moveActorForward, type R15Rig } from "./characterAnim";
import {
  animateBirdWings,
  createRainSystem,
  createSnowSystem,
  makePosterBoardMesh,
  makeUmbrellaMesh,
  updateRainSystem,
  updateSnowSystem,
  type RainSystem,
  type SnowSystem,
} from "./weatherAndProps";

export type TranscriptWord = { word: string; start: number; end: number };

type ActorInst = {
  slug: string;
  rig: R15Rig;
  face: FaceRig | null;
  seed: number;
};

type StageBundle = {
  id: string;
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  actors: Record<string, ActorInst>;
  extra: Record<string, any>;
};

const GLB_NAMES = [
  "milo", "lucy", "grandpa", "grandmother", "mom", "amy", "ben", "girl_soup",
  "teacher", "friend2", "friend3", "town_f", "student_g", "student_f", "cafe_worker",
  "white_sparrow", "pigeon", "chips_cone",
  "story_street_rain", "story_street_sun", "beach_summer", "beach_winter", "classroom",
];

function cloneSceneGraph(src: THREE.Object3D): THREE.Object3D {
  return src.clone(true);
}

function addSkyAndLights(scene: THREE.Scene, mode: "rain" | "sun" | "sunset" | "winter" | "classroom") {
  const skyColors: Record<typeof mode, { bg: string; fog: string; amb: string; ambI: number; sun: string; sunI: number; pos: [number, number, number] }> = {
    rain:      { bg: "#4e5e74", fog: "#55667d", amb: "#b8cce0", ambI: 1.05, sun: "#dce8f6", sunI: 1.35, pos: [-8, 16, 12] },
    sun:       { bg: "#74b6f0", fog: "#9ed0f8", amb: "#dff0ff", ambI: 1.15, sun: "#fff4d8", sunI: 2.35, pos: [-12, 22, 16] },
    sunset:    { bg: "#e8986c", fog: "#e5a078", amb: "#ffd0b0", ambI: 1.00, sun: "#ffae68", sunI: 2.00, pos: [-16, 10, 14] },
    winter:    { bg: "#9ab6d4", fog: "#b2c8de", amb: "#e2eeff", ambI: 1.15, sun: "#eef4ff", sunI: 1.65, pos: [10, 18, 14] },
    classroom: { bg: "#ece6dc", fog: "#ece6dc", amb: "#fffaf0", ambI: 1.35, sun: "#fff4e0", sunI: 1.45, pos: [0, 8, 6] },
  };
  const cfg = skyColors[mode];
  scene.background = new THREE.Color(cfg.bg);
  scene.fog = new THREE.FogExp2(cfg.fog, mode === "rain" ? 0.014 : mode === "classroom" ? 0.002 : 0.009);

  const hemi = new THREE.HemisphereLight(cfg.amb, "#404856", cfg.ambI);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(cfg.sun, cfg.sunI);
  dir.position.set(...cfg.pos);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 1;
  dir.shadow.camera.far = 65;
  dir.shadow.camera.left = -14;
  dir.shadow.camera.right = 14;
  dir.shadow.camera.top = 14;
  dir.shadow.camera.bottom = -14;
  dir.shadow.bias = -0.0001;
  dir.shadow.normalBias = 0.036;
  scene.add(dir);

  if (mode === "classroom") {
    const pt = new THREE.PointLight("#fff8eb", 22, 18);
    pt.position.set(0, 3.8, 0);
    scene.add(pt);
  }
  if (mode === "sun") {
    // Warm bedroom fairy-light accent inside 3rd floor apartment window (`(0, 7.6, -9.2)`)
    const roomPt = new THREE.PointLight("#ffdfa8", 9, 8);
    roomPt.position.set(0, 7.75, -9.0);
    scene.add(roomPt);
  }
}

function setupShadows(obj: THREE.Object3D) {
  obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

function setCamLook(cam: THREE.PerspectiveCamera, pos: [number, number, number], target: [number, number, number], fov = 42) {
  cam.position.set(...pos);
  cam.lookAt(...target);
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

function hasSpeechAt(words: WordEvent[], t0: number, t1: number, t: number): WordEvent[] | null {
  if (t < t0 || t > t1) return null;
  return words;
}

export class Video001Director {
  private assets = new Map<string, THREE.Object3D>();
  private stages = new Map<string, StageBundle>();
  private words: WordEvent[] = [];
  ready = false;

  async init(baseUrl: string, words: WordEvent[]) {
    this.words = words;
    const loader = new GLTFLoader();
    await Promise.all(
      GLB_NAMES.map(async (name) => {
        const res = await fetch(`${baseUrl}/glb/${name}.glb`);
        const buf = await res.arrayBuffer();
        await new Promise<void>((resolve, reject) => {
          loader.parse(buf, "", (gltf) => {
            setupShadows(gltf.scene);
            this.assets.set(name, gltf.scene);
            resolve();
          }, reject);
        });
      }),
    );

    this.buildStages();
    this.ready = true;
  }

  private spawnActor(scene: THREE.Scene, slug: string, key: string, seed: number): ActorInst {
    const obj = cloneSceneGraph(this.assets.get(slug)!);
    obj.name = key;
    scene.add(obj);
    const rig = bindR15Rig(obj);
    const face = attachFaceRig(obj, slug);
    return { slug, rig, face, seed };
  }

  private buildStages() {
    // -------- STAGE 1: Rain Street (0.0s -> 11.2s) --------
    {
      const scene = new THREE.Scene();
      addSkyAndLights(scene, "rain");
      scene.add(cloneSceneGraph(this.assets.get("story_street_rain")!));
      const rain = createRainSystem();
      scene.add(rain.group);

      const milo = this.spawnActor(scene, "milo", "milo", 0.1);
      milo.rig.root.position.set(0, 0, -1.5);

      const nF2 = this.spawnActor(scene, "friend2", "nF2", 1.2); nF2.rig.root.position.set(-1.6, 0, -3.6); nF2.rig.root.rotation.y = 0.3;
      const nF3 = this.spawnActor(scene, "friend3", "nF3", 2.4); nF3.rig.root.position.set(1.5, 0, -4.2); nF3.rig.root.rotation.y = -0.35;
      const nTF = this.spawnActor(scene, "town_f", "nTF", 3.1); nTF.rig.root.position.set(-2.6, 0, -5.0); nTF.rig.root.rotation.y = Math.PI - 0.3;
      const nCW = this.spawnActor(scene, "cafe_worker", "nCW", 4.0); nCW.rig.root.position.set(2.3, 0, 2.8); nCW.rig.root.rotation.y = -0.6;

      // Clean umbrellas held above umbrella-NPCs
      const u1 = makeUmbrellaMesh("#244278"); u1.position.set(-1.55, 1.98, -3.6); scene.add(u1);
      const u2 = makeUmbrellaMesh("#b83038"); u2.position.set(-2.6, 1.98, -5.0); scene.add(u2);

      const pigeon = cloneSceneGraph(this.assets.get("pigeon")!);
      pigeon.position.set(-1.1, 4.1, -4.6); pigeon.rotation.set(0.22, -0.5, 0);
      scene.add(pigeon);

      const cam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.08, 220);
      this.stages.set("rain", { id: "rain", scene, cam, actors: { milo, nF2, nF3, nTF, nCW }, extra: { rain, pigeon } });
    }

    // -------- STAGE 2: Math Classroom (11.2s -> 14.3s) --------
    {
      const scene = new THREE.Scene();
      addSkyAndLights(scene, "classroom");
      scene.add(cloneSceneGraph(this.assets.get("classroom")!));

      const teacher = this.spawnActor(scene, "teacher", "teacher", 0.5); teacher.rig.root.position.set(-0.4, 0, -2.35);
      const ben = this.spawnActor(scene, "ben", "ben", 1.1); ben.rig.root.position.set(-0.4, 0.25, -0.42);
      const amy = this.spawnActor(scene, "amy", "amy", 2.2); amy.rig.root.position.set(1.15, 0.25, -0.42);
      const s1 = this.spawnActor(scene, "student_g", "s1", 3.3); s1.rig.root.position.set(-3.2, 0.25, -0.42);

      const cam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 120);
      this.stages.set("classroom", { id: "classroom", scene, cam, actors: { teacher, ben, amy, s1 }, extra: {} });
    }

    // -------- STAGE 3: Summer Lake Garden (14.3s -> 22.0s & 89.4s -> 99.0s) --------
    {
      const scene = new THREE.Scene();
      addSkyAndLights(scene, "sun");
      scene.add(cloneSceneGraph(this.assets.get("beach_summer")!));
      // Hide winter-only LakeSparrow & BenchScarf (`in summer Grandma is alive!`) inside summer export
      scene.traverse((o) => {
        if (o.name === "LakeSparrow" || o.name.startsWith("BenchScarf") || o.name.startsWith("ScarfFringe_")) {
          o.visible = false;
        }
      });

      const gma = this.spawnActor(scene, "grandmother", "gma", 0.4);
      const gpa = this.spawnActor(scene, "grandpa", "gpa", 1.7);
      const milo = this.spawnActor(scene, "milo", "milo", 2.9);
      const npc = this.spawnActor(scene, "town_f", "npc", 3.6);
      npc.rig.root.position.set(4.2, 0, -2.4); npc.rig.root.rotation.y = 0.35;

      const chipL = cloneSceneGraph(this.assets.get("chips_cone")!);
      const chipR = cloneSceneGraph(this.assets.get("chips_cone")!);
      scene.add(chipL, chipR);

      const sparrow = cloneSceneGraph(this.assets.get("white_sparrow")!);
      sparrow.scale.setScalar(0.85);
      scene.add(sparrow);

      const cam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 250);
      this.stages.set("summer_lake", { id: "summer_lake", scene, cam, actors: { gma, gpa, milo, npc }, extra: { sparrow, chipL, chipR } });
    }

    // -------- STAGE 4: Winter Lake Garden + Moving Snow (22.0s -> 35.0s) --------
    {
      const scene = new THREE.Scene();
      addSkyAndLights(scene, "winter");
      scene.add(cloneSceneGraph(this.assets.get("beach_winter")!));
      const oldGull = scene.getObjectByName("LakeSparrow");
      if (oldGull) oldGull.visible = false;
      // Shift Grandma's empty left scarf smoothly to the empty left half of the bench (`X = -0.62`) beside Grandpa (`X = +0.62`)
      scene.traverse((o) => {
        if (o.name.startsWith("BenchScarf") || o.name.startsWith("ScarfFringe_")) {
          o.position.x -= 0.58;
        }
      });

      const snow = createSnowSystem();
      scene.add(snow.group);

      const gpa = this.spawnActor(scene, "grandpa", "gpa", 1.1);
      gpa.rig.root.position.set(0.62, 0, -1.24);

      const chipW = cloneSceneGraph(this.assets.get("chips_cone")!);
      chipW.position.set(0.18, 0.56, -1.32);
      scene.add(chipW);

      const sparrow = cloneSceneGraph(this.assets.get("white_sparrow")!);
      sparrow.scale.setScalar(0.85);
      scene.add(sparrow);

      const cam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 250);
      this.stages.set("winter_lake", { id: "winter_lake", scene, cam, actors: { gpa }, extra: { snow, sparrow, chipW } });
    }

    // -------- STAGE 5: Sunny Street & Upstairs Bedroom (35.0s -> 89.4s & 99.0s -> 119.8s) --------
    {
      const scene = new THREE.Scene();
      addSkyAndLights(scene, "sun");
      scene.add(cloneSceneGraph(this.assets.get("story_street_sun")!));

      const milo = this.spawnActor(scene, "milo", "milo", 0.2);
      const lucy = this.spawnActor(scene, "lucy", "lucy", 0.9);
      const mom = this.spawnActor(scene, "mom", "mom", 1.5);
      const girl = this.spawnActor(scene, "girl_soup", "girl", 2.1);
      const busB = this.spawnActor(scene, "student_g", "busB", 2.8);
      const busG = this.spawnActor(scene, "student_f", "busG", 3.4);
      const n1 = this.spawnActor(scene, "friend2", "n1", 4.1);
      const n2 = this.spawnActor(scene, "town_f", "n2", 4.9);

      const sparrow = cloneSceneGraph(this.assets.get("white_sparrow")!);
      scene.add(sparrow);

      // Clean poster boards attached / triggered per beat!
      const boards: Record<string, THREE.Group> = {
        loud: makePosterBoardMesh("UP HERE,", "LOUD BOY!", true, false, 0.85),
        lookup: makePosterBoardMesh("LOOK UP!!!", "", true, false, 0.85),
        soup: makePosterBoardMesh("I LIKE SOUP", "TOO!", false, true, 0.85),
        hi: makePosterBoardMesh("HI MILO!", "I'M LUCY", false, true, 0.85),
        right: makePosterBoardMesh("I'M RIGHT", "HERE", false, false, 0.85),
        firstFall: makePosterBoardMesh("UP HERE,", "LOUD BOY!", true, false, 0.78),
        sorry: makePosterBoardMesh("SORRY I COULDN'T", "COME DOWN.", false, true, 0.78),
      };
      for (const b of Object.values(boards)) { b.visible = false; scene.add(b); }

      // 20 swirling Paper Storm cards!
      const storm: { mesh: THREE.Group; x1: number; z1: number; delay: number; spin: number }[] = [];
      const specs = [
        ["I LIKE SOUP", "TOO!", false, true],
        ["HI MILO!", "I'M LUCY", false, true],
        ["I'M RIGHT", "HERE", false, false],
        ["LOOK UP!!!", "", true, false],
      ] as const;
      for (let i = 0; i < 20; i++) {
        const sp = specs[i % specs.length];
        const m = makePosterBoardMesh(sp[0], sp[1], sp[2], sp[3], 0.68);
        m.visible = false;
        scene.add(m);
        const s1 = Math.sin(i * 43.1) * 43758.5;
        const s2 = Math.sin(i * 97.3) * 19341.1;
        storm.push({
          mesh: m,
          x1: -3.2 + (s1 - Math.floor(s1)) * 6.4,
          z1: -6.4 + (s2 - Math.floor(s2)) * 3.8,
          delay: i * 0.14,
          spin: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.7),
        });
      }

      // Ending Empty Chair Props (`Lucy's blue dotted scarf & yellow pompom beanie left on wooden chair at (0, 6.1, -9.5)!`)
      const endProps = new THREE.Group();
      const scarfM = new THREE.MeshStandardMaterial({ color: "#5da6d8", roughness: 0.7 });
      const beanM = new THREE.MeshStandardMaterial({ color: "#f4ca46", roughness: 0.7 });
      const pomM = new THREE.MeshStandardMaterial({ color: "#f6f2e8", roughness: 0.8 });
      const scTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.42), scarfM); scTop.position.set(0, 6.72, -9.55);
      const scHang = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.06), scarfM); scHang.position.set(0, 6.43, -9.35);
      const bn = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), beanM); bn.scale.set(1, 0.55, 1); bn.position.set(0.24, 6.76, -9.55);
      const pm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), pomM); pm.position.set(0.24, 6.91, -9.55);
      const mk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: "#d82428" })); mk.position.set(-0.22, 6.71, -9.50);
      endProps.add(scTop, scHang, bn, pm, mk);
      endProps.visible = false;
      scene.add(endProps);

      const cam = new THREE.PerspectiveCamera(42, 720 / 1280, 0.08, 250);
      this.stages.set("sun_street", {
        id: "sun_street", scene, cam,
        actors: { milo, lucy, mom, girl, busB, busG, n1, n2 },
        extra: { sparrow, boards, storm, endProps },
      });
    }
  }

  /** Evaluates active Three.js stage, camera, characters, lip-sync & weather at time `t` seconds! */
  renderAtTime(renderer: THREE.WebGLRenderer, t: number): { scene: THREE.Scene; cam: THREE.PerspectiveCamera } {
    // ---- ACT 1: Rain Street (0.0 -> 11.2s) ----
    if (t < 11.2) {
      const st = this.stages.get("rain")!;
      const { milo, nF2, nF3, nTF, nCW } = st.actors;
      const { rain, pigeon } = st.extra as { rain: RainSystem; pigeon: THREE.Object3D };

      updateRainSystem(rain, t, 2.05);
      animateBirdWings(pigeon, t, true, t >= 2.05);

      const frozen = t >= 2.05;
      applyBodyPose(nF2.rig, frozen ? "frozen" : "walk", t, 0.2, false, 3);
      applyBodyPose(nF3.rig, frozen ? "frozen" : "walk", t, 1.1, false, 2);
      applyBodyPose(nTF.rig, frozen ? "frozen" : "walk", t, 2.3, false, 3);
      applyBodyPose(nCW.rig, frozen ? "frozen" : "idle", t, 0.7, false, 1);
      for (const np of [nF2, nF3, nTF, nCW]) updateFaceRig(np.face, frozen ? 2.05 : t, "neutral", null, np.seed);

      if (t < 3.7) {
        milo.rig.root.position.set(0, 0, -1.5);
        milo.rig.root.rotation.y = 0;
        applyBodyPose(milo.rig, "idle", t, 0, false);
        updateFaceRig(milo.face, t, t > 2.2 ? "surprised" : "neutral", null, 0.4, false);
        // Opening ECU on Milo's right eye -> zooms smoothly OUT when world stops (`2.05 -> 3.6s`)!
        const z = smooth(t, 2.05, 3.6);
        const pos = lerp3([-0.132, 2.28, -0.50], [0.55, 1.92, 2.45], z);
        const tgt = lerp3([-0.132, 2.28, -1.18], [0.0, 1.48, -1.65], z);
        const fov = THREE.MathUtils.lerp(22, 46, z);
        setCamLook(st.cam, pos, tgt, fov);
      } else if (t < 6.4) {
        milo.rig.root.position.set(0, 0, -1.5);
        milo.rig.root.rotation.y = -0.35;
        applyBodyPose(milo.rig, "reach", t, 0, false);
        updateFaceRig(milo.face, t, "surprised", null, 0.4, false);
        const u = smooth(t, 3.7, 6.4);
        setCamLook(st.cam, lerp3([-0.75, 1.98, 1.05], [-0.55, 1.92, 0.72], u), [-0.25, 1.55, -1.45], 44);
      } else {
        moveActorForward(milo.rig, t, 6.4, 11.2, [0, 0, -1.5], [-0.9, 0, -3.6]);
        applyBodyPose(milo.rig, "walk", t, 0, false);
        updateFaceRig(milo.face, t, "sad", null, 0.4, false);
        if (t < 8.8) {
          setCamLook(st.cam, lerp3([1.2, 2.05, -0.4], [0.6, 1.95, -1.8], smooth(t, 6.4, 8.8)), [-0.3, 1.65, -2.5], 42);
        } else {
          // Focus cleanly onto suspended floating HeroDrop against rainy street NPCs!
          setCamLook(st.cam, lerp3([-0.15, 1.85, -0.75], [-0.32, 1.82, -1.15], smooth(t, 8.8, 11.2)), [-0.85, 1.75, -2.05], 30);
        }
      }
      return { scene: st.scene, cam: st.cam };
    }

    // ---- ACT 2: Classroom (11.2 -> 14.3s) ----
    if (t < 14.3) {
      const st = this.stages.get("classroom")!;
      const { teacher, ben, amy, s1 } = st.actors;
      applyBodyPose(teacher.rig, "frozen", 0, 0, false, 1);
      updateFaceRig(teacher.face, 0, "angry", null, 0.1);
      applyBodyPose(s1.rig, "sit", t, 1.2, false);
      updateFaceRig(s1.face, t, "neutral", null, 1.2);

      applyBodyPose(ben.rig, t > 12.1 ? "laugh" : "sit", t, 0.4, false);
      updateFaceRig(ben.face, t, "happy", null, 0.4);
      applyBodyPose(amy.rig, t > 13.0 ? "laugh" : "sit", t, 0.9, false);
      updateFaceRig(amy.face, t, "laughing", null, 0.9);

      if (t < 12.1) {
        setCamLook(st.cam, [1.2, 2.15, -0.1], [-0.4, 1.85, -2.35], 42);
      } else if (t < 13.2) {
        setCamLook(st.cam, [-0.55, 2.22, 2.35], [-0.4, 1.92, -0.42], 42);
      } else {
        setCamLook(st.cam, [0.38, 2.22, 3.65], [0.38, 1.92, -0.42], 44);
      }
      return { scene: st.scene, cam: st.cam };
    }

    // ---- ACT 3: Summer Lake Garden (14.3 -> 22.0s) ----
    if (t < 22.0) {
      const st = this.stages.get("summer_lake")!;
      const { gma, gpa, milo, npc } = st.actors;
      const { sparrow, chipL, chipR } = st.extra;
      milo.rig.root.visible = false;
      gma.rig.root.visible = true; gpa.rig.root.visible = true; npc.rig.root.visible = true;

      applyBodyPose(npc.rig, "frozen", 0, 0, false, 2);
      updateFaceRig(npc.face, 0, "neutral", null, 2.1);

      if (t < 18.2) {
        gma.rig.root.position.set(-0.72, 0, -0.65); gma.rig.root.rotation.y = 1.25;
        gpa.rig.root.position.set(0.72, 0, -0.65); gpa.rig.root.rotation.y = -1.25;
        applyBodyPose(gma.rig, "frozen", 0, 0, false, 1);
        updateFaceRig(gma.face, 0, "smirk", null, 0.2);
        applyBodyPose(gpa.rig, "reach", t, 0, false);
        updateFaceRig(gpa.face, t, "laughing", null, 0.7);
        chipL.position.set(-0.36, 1.24, -0.58);
        chipR.position.set(0.36, 1.24, -0.58);
        sparrow.position.set(0.0, 2.2 + Math.sin(t * 3) * 0.1, -1.8);
        sparrow.rotation.set(0, 0.3, 0);
        animateBirdWings(sparrow, t, true, false);
        const u = smooth(t, 14.3, 18.2);
        setCamLook(st.cam, lerp3([0, 1.85, 4.15], [0.1, 1.82, 3.75], u), [0, 1.45, -0.65], 44);
      } else {
        // Grandma & Grandpa run playfully down lakeside promenade (`wide spacing ±1.05m -> clean arms & silhouettes!`)
        moveActorForward(gma.rig, t, 18.2, 22.0, [-1.05, 0, -0.65], [-1.35, 0, 2.8]);
        moveActorForward(gpa.rig, t, 18.2, 22.0, [1.05, 0, -0.65], [0.85, 0, 2.6]);
        applyBodyPose(gma.rig, "run", t, 0.0, false);
        applyBodyPose(gpa.rig, "run", t, 0.4, false);
        updateFaceRig(gma.face, t, "laughing", null, 0.2);
        updateFaceRig(gpa.face, t, "laughing", null, 0.7);
        chipL.position.set(gma.rig.root.position.x - 0.55, 1.22, gma.rig.root.position.z + 0.35);
        chipR.position.set(gpa.rig.root.position.x + 0.55, 1.22, gpa.rig.root.position.z + 0.35);
        sparrow.position.set(0.0, 2.15 + Math.sin(t * 4) * 0.12, gma.rig.root.position.z - 0.8);
        animateBirdWings(sparrow, t, true, false);
        setCamLook(st.cam, [0, 2.15, 7.1], [-0.1, 1.22, 0.8], 45);
      }
      return { scene: st.scene, cam: st.cam };
    }

    // ---- ACT 4: Snowy Winter Lake Garden (22.0 -> 35.0s) ----
    if (t < 35.0) {
      const st = this.stages.get("winter_lake")!;
      const { gpa } = st.actors;
      const { snow, sparrow } = st.extra as { snow: SnowSystem; sparrow: THREE.Object3D };

      updateSnowSystem(snow, t); // <-- CONTINUOUS MOVING SWIRLING SNOW!

      applyBodyPose(gpa.rig, t < 29.0 ? "cry_sit" : "sit", t, 0.2, t >= 31.4 && t <= 33.6);
      const gpaSpeech = hasSpeechAt(this.words, 31.4, 33.6, t);
      updateFaceRig(gpa.face, t, t < 31.4 ? "crying" : "sad", gpaSpeech, 0.3, t >= 25.0 && t <= 34.0, true);

      // Sparrow perches gently next to chip cone -> takes a chip -> flies upward into snowy sky!
      if (t < 32.8) {
        const hop = smooth(t, 27.5, 29.5);
        const sx = THREE.MathUtils.lerp(-0.95, 0.02, hop);
        const sy = 1.05 - Math.abs(Math.sin(hop * Math.PI * 2)) * -0.18 + (t < 27.5 ? 0 : -0.35 * hop);
        sparrow.position.set(sx, Math.max(0.62, sy), -1.30);
        sparrow.rotation.set(0, 0.7, 0);
        animateBirdWings(sparrow, t, hop > 0.05 && hop < 0.95, false);
      } else {
        const fly = smooth(t, 32.8, 35.0);
        sparrow.position.set(THREE.MathUtils.lerp(0.02, -0.4, fly), THREE.MathUtils.lerp(0.70, 4.4, fly), THREE.MathUtils.lerp(-1.3, -2.8, fly));
        sparrow.rotation.set(-0.25, -0.4, 0);
        animateBirdWings(sparrow, t, true, false);
      }

      if (t < 26.2) {
        setCamLook(st.cam, lerp3([0.1, 1.72, 4.3], [0.22, 1.66, 3.65], smooth(t, 22.0, 26.2)), [0.05, 1.15, -1.25], 44);
      } else if (t < 32.8) {
        // Close-up Grandpa (`upper 45% safe!`): centered on Grandpa (`X=0.62`), full snowy hair, tears, red scarf & swirling snow!
        setCamLook(st.cam, lerp3([0.62, 1.64, 1.68], [0.62, 1.64, 1.38], smooth(t, 26.2, 32.8)), [0.58, 1.34, -1.20], 42);
      } else {
        setCamLook(st.cam, [0, 1.55, 2.2], [0, 2.7, -2.2], 42);
      }
      return { scene: st.scene, cam: st.cam };
    }

    // ---- ACT 5: Sunny Street, Classroom-Search & Upstairs Bedroom (35.0 -> 89.4s & 99.0 -> 119.8s) ----
    if (t < 89.4 || t >= 99.0) {
      const st = this.stages.get("sun_street")!;
      const { milo, lucy, mom, girl, busB, busG, n1, n2 } = st.actors;
      const { sparrow, boards, storm, endProps } = st.extra as {
        sparrow: THREE.Object3D;
        boards: Record<string, THREE.Group>;
        storm: { mesh: THREE.Group; x1: number; z1: number; delay: number; spin: number }[];
        endProps: THREE.Group;
      };

      // Reset board visibilities each frame
      for (const b of Object.values(boards)) b.visible = false;
      for (const s of storm) s.mesh.visible = false;
      endProps.visible = false;
      sparrow.visible = false;
      mom.rig.root.visible = false;
      girl.rig.root.visible = false;
      busB.rig.root.visible = false;
      busG.rig.root.visible = false;
      lucy.rig.root.visible = true;

      // Subtle dusk lighting shift during "The world never stopped again" (`82.5 -> 89.4s`)
      const isDusk = t >= 82.5 && t < 89.4;
      st.scene.background = new THREE.Color(isDusk ? "#e8986c" : "#74b6f0");
      if (st.scene.fog) (st.scene.fog as THREE.FogExp2).color.set(isDusk ? "#e5a078" : "#9ed0f8");

      // Curtain open/close control (`0.0 = shut, 1.0 = open`)
      let curtOpen = 1.0;
      if (t >= 80.5 && t < 82.5) curtOpen = 1.0 - smooth(t, 80.5, 82.0);
      else if (isDusk) curtOpen = 0.0;
      for (const [side, sx] of [["L", -1], ["R", 1]] as const) {
        const cg = st.scene.getObjectByName(`Curtain_${side}`);
        if (cg) {
          const breeze = t >= 106.5 ? Math.sin(t * 4.5) * 0.08 : 0;
          cg.position.x = sx * (0.72 + 0.45 * curtOpen) + breeze;
          cg.scale.x = 1.0 - 0.62 * curtOpen;
        }
      }

      // Crowd sidewalk lanes (`Z = -5.2` & `Z = -5.9`, clear of Milo! Hidden during Paper Storm so climax belongs to Milo & papers!)
      const worldStopped = t < 82.5;
      const showStreetCrowd = t < 105.0;
      n1.rig.root.visible = showStreetCrowd;
      n2.rig.root.visible = showStreetCrowd;
      if (showStreetCrowd && worldStopped) {
        n1.rig.root.position.set(-3.1, 0, -5.2); n1.rig.root.rotation.y = 0.25;
        n2.rig.root.position.set(2.9, 0, -5.4); n2.rig.root.rotation.y = -0.35;
        applyBodyPose(n1.rig, "frozen", 0, 0, false, 2);
        applyBodyPose(n2.rig, "frozen", 0, 0, false, 1);
        updateFaceRig(n1.face, 0, "neutral", null, 4.1);
        updateFaceRig(n2.face, 0, "neutral", null, 4.9);
      } else if (showStreetCrowd) {
        // Real forward-aligned walking (`visible clearly behind Milo on golden dusk street!`)
        const cyc = (t - 82.5) % 10;
        moveActorForward(n1.rig, cyc, 0, 10, [-4.2, 0, -5.1], [4.6, 0, -5.1]);
        moveActorForward(n2.rig, cyc, 0, 10, [4.6, 0, -5.8], [-4.2, 0, -5.8]);
        applyBodyPose(n1.rig, "walk", t, 0.2, false);
        applyBodyPose(n2.rig, "walk", t, 1.8, false);
        updateFaceRig(n1.face, t, "neutral", null, 4.1);
        updateFaceRig(n2.face, t, "neutral", null, 4.9);
      }

      // ---- Sub-segments inside Sun Street ----
      if (t < 42.5) {
        // Shot 07: Sparrow over bunting -> Milo sprints & talks to Little Girl ("I like soup, do you like soup?")
        lucy.rig.root.position.set(0, 6.1, -11.4); // hidden deeper inside before Shot 09 reveal
        girl.rig.root.visible = true;
        girl.rig.root.position.set(0.85, 0, 0.55); girl.rig.root.rotation.y = -1.1;
        applyBodyPose(girl.rig, "frozen", 0, 0, false, 2);
        updateFaceRig(girl.face, 0, "neutral", null, 2.1);

        if (t < 37.5) {
          sparrow.visible = true;
          sparrow.position.set(0.2, 5.4, THREE.MathUtils.lerp(2.0, -3.5, smooth(t, 35.0, 37.5)));
          sparrow.rotation.y = Math.PI;
          animateBirdWings(sparrow, t, true, false);
          moveActorForward(milo.rig, t, 35.2, 38.6, [-3.6, 0, 0.2], [-0.55, 0, 0.55]);
          applyBodyPose(milo.rig, "run", t, 0, false);
          updateFaceRig(milo.face, t, "happy", null, 0.2);
          setCamLook(st.cam, lerp3([0, 3.6, 5.4], [-0.2, 1.85, 5.0], smooth(t, 35.0, 37.6)), [0, 2.8 - smooth(t, 35.0, 37.6) * 1.4, -0.3], 44);
        } else {
          milo.rig.root.position.set(-0.55, 0, 0.55); milo.rig.root.rotation.y = 1.05;
          const speaking = hasSpeechAt(this.words, 38.8, 42.2, t);
          applyBodyPose(milo.rig, "talk", t, 0, !!speaking);
          updateFaceRig(milo.face, t, "happy", speaking, 0.2);
          setCamLook(st.cam, [0.15, 1.75, 4.95], [0.15, 1.46, 0.55], 42);
        }
      } else if (t < 47.0) {
        // Shot 08: Fast Montage — Cafe glass window -> Yellow School Bus riders -> Town NPCs
        lucy.rig.root.position.set(0, 6.1, -11.4);
        if (t < 43.8) {
          milo.rig.root.position.set(-1.5, 0, 4.8); milo.rig.root.rotation.y = 0.25; // peering into Cafe glass
          applyBodyPose(milo.rig, "idle", t, 0, false);
          updateFaceRig(milo.face, t, "surprised", null, 0.2);
          setCamLook(st.cam, [-3.1, 1.95, 2.8], [-1.4, 1.55, 5.8], 42);
        } else if (t < 45.4) {
          busB.rig.root.visible = true; busG.rig.root.visible = true;
          busB.rig.root.position.set(7.2, 0, 1.0); busB.rig.root.rotation.y = -0.2;
          busG.rig.root.position.set(8.4, 0, 1.0); busG.rig.root.rotation.y = 0.2;
          applyBodyPose(busB.rig, "frozen", 0, 0, false, 2);
          applyBodyPose(busG.rig, "frozen", 0, 0, false, 1);
          milo.rig.root.position.set(5.2, 0, 2.3); milo.rig.root.rotation.y = 1.25;
          applyBodyPose(milo.rig, "run", t, 0, false);
          setCamLook(st.cam, [3.2, 2.1, 6.1], [6.6, 1.55, 1.5], 42);
        } else {
          milo.rig.root.position.set(-1.4, 0, -4.4); milo.rig.root.rotation.y = -0.8;
          applyBodyPose(milo.rig, "walk", t, 0, false);
          setCamLook(st.cam, [-3.95, 2.05, -0.45], [-1.6, 1.5, -4.6], 42);
        }
      } else if (t < 60.5) {
        // Shot 09: Crane up to 3rd floor -> Lucy w/ UP HERE, LOUD BOY! & LOOK UP!!! -> Topdown oblivious Milo
        lucy.rig.root.position.set(0, 6.1, -9.35); lucy.rig.root.rotation.y = 0;
        moveActorForward(milo.rig, t, 47.0, 60.5, [-3.5, 0, -4.3], [4.2, 0, -4.3]);
        applyBodyPose(milo.rig, "walk", t, 0, false);
        updateFaceRig(milo.face, t, "sad", null, 0.2);

        applyBodyPose(lucy.rig, "sit_hold_board", t, 0, false);
        updateFaceRig(lucy.face, t, "sad", null, 0.9, t >= 49.0 && t <= 53.0);

        const activeB = t < 56.0 ? boards.loud : boards.lookup;
        activeB.visible = t >= 49.5;
        activeB.position.set(0, 7.16 + Math.sin(t * 2.4) * 0.03, -8.68);
        activeB.rotation.set(0, 0, 0);

        if (t < 52.8) {
          const u = smooth(t, 47.0, 50.2);
          setCamLook(st.cam, lerp3([0, 2.2, -1.5], [0, 7.42, -5.6], u), lerp3([0, 5.0, -8.5], [0, 7.20, -9.1], u), 42);
        } else if (t < 56.5) {
          setCamLook(st.cam, [0, 8.2, -8.8], [0.2, 1.2, -4.3], 36);
        } else {
          setCamLook(st.cam, lerp3([0, 2.4, -1.6], [0.5, 7.38, -5.8], smooth(t, 56.5, 60.5)), [0, 7.12, -9.1], 42);
        }
      } else if (t < 66.5) {
        // Shot 10: Mom comforting Lucy inside bedroom ("Leave him alone, Lucy. You'll only break his heart.")
        lucy.rig.root.position.set(-0.42, 6.1, -9.35); lucy.rig.root.rotation.y = 0.25;
        mom.rig.root.visible = true;
        mom.rig.root.position.set(0.86, 6.1, -9.45); mom.rig.root.rotation.y = -0.65;
        milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;

        const momTalk = hasSpeechAt(this.words, 60.9, 65.5, t);
        applyBodyPose(mom.rig, "talk", t, 0.3, !!momTalk);
        updateFaceRig(mom.face, t, "sad", momTalk, 1.5);
        applyBodyPose(lucy.rig, "sit", t, 0, false);
        updateFaceRig(lucy.face, t, "crying", null, 0.9, true);

        setCamLook(st.cam, [-0.45, 7.35, -5.35], [0.22, 7.06, -9.4], 44);
      } else if (t < 72.7) {
        // Shot 11: Curtains open -> I LIKE SOUP TOO! / HI MILO! I'M LUCY / I'M RIGHT HERE
        lucy.rig.root.position.set(0, 6.1, -9.35); lucy.rig.root.rotation.y = 0;
        applyBodyPose(lucy.rig, "sit_hold_board", t, 0, false);
        updateFaceRig(lucy.face, t, "happy", null, 0.9);
        const activeB = t < 68.8 ? boards.soup : t < 70.8 ? boards.hi : boards.right;
        activeB.visible = true;
        activeB.position.set(0, 7.26 + Math.sin(t * 2.4) * 0.03, -8.72);
        activeB.rotation.set(0, 0, 0);

        milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;
        applyBodyPose(milo.rig, "cry_stand", t, 0, false);
        if (t < 70.8) {
          setCamLook(st.cam, [0, 7.38, -5.8], [0, 7.28, -9.1], 40);
        } else {
          setCamLook(st.cam, [0, 2.35, -0.4], [0, 4.4, -7.0], 42);
        }
      } else if (t < 82.5) {
        // Shot 12: Milo crying ("What's wrong with me? Stop looking at me!") -> Lucy crying ("Okay.") & shuts curtains
        lucy.rig.root.position.set(0, 6.1, -9.35); lucy.rig.root.rotation.y = 0;
        milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;

        const miloTalk = hasSpeechAt(this.words, 72.8, 78.1, t);
        const lucyTalk = hasSpeechAt(this.words, 79.9, 80.7, t);

        applyBodyPose(milo.rig, "cry_stand", t, 0, !!miloTalk);
        updateFaceRig(milo.face, t, "crying", miloTalk, 0.2, true);
        applyBodyPose(lucy.rig, "sit_hold_board", t, 0, !!lucyTalk);
        updateFaceRig(lucy.face, t, "crying", lucyTalk, 0.9, true);

        boards.right.visible = t < 80.8;
        boards.right.position.set(0, 7.26, -8.72);
        boards.right.rotation.set(0, 0, 0);

        if (t < 78.3) {
          setCamLook(st.cam, [0, 1.95, -1.65], [0, 1.56, -4.3], 42);
        } else {
          // Stay focused cleanly on Lucy's window as her heart breaks and red curtains sweep shut!
          setCamLook(st.cam, [0, 7.36, -5.65], [0, 7.20, -9.1], 40);
        }
      } else if (t < 89.4) {
        // Shot 13: Unfrozen Dusk Street beneath closed curtains ("The world never stopped again.")
        // Pull camera slightly to right showing crying Milo in foreground AND moving dusk NPCs walking forward behind him!
        milo.rig.root.position.set(0.65, 0, -3.7); milo.rig.root.rotation.y = -0.25;
        const miloTalk = hasSpeechAt(this.words, 86.5, 89.3, t);
        applyBodyPose(milo.rig, "cry_stand", t, 0, !!miloTalk);
        updateFaceRig(milo.face, t, "sad", miloTalk, 0.2, true);
        setCamLook(st.cam, lerp3([1.45, 2.05, -0.75], [1.20, 2.00, -1.25], smooth(t, 82.5, 89.4)), [-0.25, 1.48, -4.8], 44);
      } else {
        // Shot 15-17 (`99.0 -> 119.8s`): Desperate Run -> UP HERE LOUD BOY! note -> Paper Storm -> SORRY -> Empty Chair -> Eye ECU!
        lucy.rig.root.visible = false; // Lucy is gone!
        endProps.visible = true;

        if (t < 101.8) {
          moveActorForward(milo.rig, t, 99.0, 101.5, [-5.6, 0, -2.2], [0, 0, -4.3]);
          if (t >= 101.5) milo.rig.root.rotation.y = 0;
          applyBodyPose(milo.rig, t < 101.5 ? "run" : "cry_stand", t, 0, false);
          const miloTalk = hasSpeechAt(this.words, 99.0, 102.5, t);
          updateFaceRig(milo.face, t, "crying", miloTalk, 0.2, true);
          setCamLook(st.cam, lerp3([-2.6, 1.95, 1.5], [0, 1.95, -1.35], smooth(t, 99.0, 101.8)), [milo.rig.root.position.x, 1.55, milo.rig.root.position.z], 44);
        } else if (t < 106.2) {
          milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;
          const miloTalk = hasSpeechAt(this.words, 99.0, 102.5, t);
          applyBodyPose(milo.rig, "cry_stand", t, 0, !!miloTalk);
          updateFaceRig(milo.face, t, t > 104.2 ? "shocked" : "crying", miloTalk, 0.2, true);

          // Single fluttering "UP HERE, LOUD BOY!" board landing dead-center at his shoes (`103.5..105.5`)!
          if (t >= 103.5) {
            const fl = smooth(t, 103.5, 105.5);
            boards.firstFall.visible = true;
            boards.firstFall.position.set(Math.sin(fl * Math.PI * 3) * 0.22 * (1 - fl), THREE.MathUtils.lerp(7.2, 0.05, fl), THREE.MathUtils.lerp(-8.2, -3.5, fl));
            boards.firstFall.rotation.set(THREE.MathUtils.lerp(-0.5, -Math.PI / 2, fl), Math.sin(fl * 5) * 0.3 * (1 - fl), Math.cos(fl * 4) * 0.2 * (1 - fl));
          }
          if (t < 104.0) {
            setCamLook(st.cam, [0, 1.98, -1.55], [0, 1.58, -4.3], 42);
          } else {
            setCamLook(st.cam, [0, 1.65, -1.15], [0, 0.25, -3.5], 42);
          }
        } else if (t < 110.8) {
          // 20 swirling Paper Storm boards! Milo turns upward (`-0.42 rad`) in heartbreak!
          milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0.25;
          applyBodyPose(milo.rig, "cry_stand", t, 0, false);
          milo.rig.headJ.rotation.x = -0.38;
          updateFaceRig(milo.face, t, "shocked", null, 0.2, true);
          for (const p of storm) {
            const pt = t - 106.2 - p.delay;
            if (pt >= 0) {
              const u = Math.min(1, pt / 2.2);
              p.mesh.visible = true;
              p.mesh.position.set(
                THREE.MathUtils.lerp(0, p.x1, u) + Math.sin(pt * 4) * 0.25 * (1 - u),
                THREE.MathUtils.lerp(7.2, 0.06, u),
                THREE.MathUtils.lerp(-8.2, p.z1, u),
              );
              p.mesh.rotation.set(THREE.MathUtils.lerp(0.2, -Math.PI / 2, u), Math.sin(pt * 5) * 0.4 * (1 - u), pt * p.spin * (1 - u));
            }
          }
          setCamLook(st.cam, [-1.6, 2.05, -0.4], [0, 2.9, -5.8], 46);
        } else if (t < 114.2) {
          // Kneeling holding "SORRY I COULDN'T COME DOWN." cleanly below chin!
          milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;
          applyBodyPose(milo.rig, "kneel_hold", t, 0, false);
          updateFaceRig(milo.face, t, "crying", null, 0.2, true);
          boards.sorry.visible = true;
          boards.sorry.position.set(0, 1.08, -3.52);
          boards.sorry.rotation.set(-0.25, 0, 0);
          setCamLook(st.cam, [0, 1.56, -1.18], [0, 1.24, -3.7], 42);
        } else if (t < 116.5) {
          // Dolly smoothly at slight 3/4 angle into EMPTY warm window -> wooden chair w/ blue dotted scarf & yellow beanie!
          const u = smooth(t, 114.2, 116.5);
          setCamLook(st.cam, lerp3([0.55, 7.05, -6.1], [0.58, 7.22, -7.8], u), [0, 6.62, -9.55], 40);
        } else {
          // Closing ECU on Milo's tear-soaked green-blue eye ("I looked everywhere, except up.")
          milo.rig.root.position.set(0, 0, -4.3); milo.rig.root.rotation.y = 0;
          applyBodyPose(milo.rig, "idle", t, 0, false);
          updateFaceRig(milo.face, t, "crying", hasSpeechAt(this.words, 116.4, 119.2, t), 0.2, true);
          setCamLook(st.cam, [-0.132, 2.25, -3.22], [-0.132, 2.23, -3.98], 25);
        }
      }
      return { scene: st.scene, cam: st.cam };
    }

    // ---- ACT 6: Sunset Lake Bench Revisit w/ Grandpa (89.4 -> 99.0s) ----
    const st = this.stages.get("summer_lake")!;
    addSkyAndLightsOnceCheck(st);
    const { gma, gpa, milo, npc } = st.actors;
    gma.rig.root.visible = false; npc.rig.root.visible = false;
    gpa.rig.root.visible = true; milo.rig.root.visible = true;
    (st.extra.sparrow as THREE.Object3D).visible = false;
    (st.extra.chipL as THREE.Object3D).visible = false;
    (st.extra.chipR as THREE.Object3D).visible = false;

    gpa.rig.root.position.set(0.72, 0, -1.24); gpa.rig.root.rotation.y = 0;
    const gpaTalk = hasSpeechAt(this.words, 90.2, 95.6, t);
    applyBodyPose(gpa.rig, "sit", t, 0.2, !!gpaTalk);
    updateFaceRig(gpa.face, t, "sad", gpaTalk, 0.3, true, true);

    if (t < 96.4) {
      milo.rig.root.position.set(-0.72, 0, -1.24); milo.rig.root.rotation.y = 0;
      applyBodyPose(milo.rig, "cry_sit", t, 0, false);
      updateFaceRig(milo.face, t, t > 95.4 ? "shocked" : "crying", null, 0.2, true);
    } else {
      moveActorForward(milo.rig, t, 96.4, 99.0, [-0.72, 0, -0.4], [-0.95, 0, 2.8]);
      applyBodyPose(milo.rig, "run", t, 0, false);
      updateFaceRig(milo.face, t, "shocked", null, 0.2, true);
    }

    if (t < 91.5) {
      setCamLook(st.cam, [0, 1.78, 4.2], [0, 1.25, -1.2], 44);
    } else if (t < 95.8) {
      setCamLook(st.cam, [0.72, 1.68, 1.58], [0.72, 1.42, -1.15], 42);
    } else {
      setCamLook(st.cam, [0.1, 1.85, 5.8], [-0.75, 1.32, 0.8], 44);
    }
    return { scene: st.scene, cam: st.cam };
  }
}

function addSkyAndLightsOnceCheck(st: StageBundle) {
  if ((st.extra as any).sunsetApplied) return;
  (st.extra as any).sunsetApplied = true;
  st.scene.background = new THREE.Color("#e89a6e");
  if (st.scene.fog) (st.scene.fog as THREE.FogExp2).color.set("#e5a078");
}
