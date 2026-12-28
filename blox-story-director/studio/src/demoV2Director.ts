import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { applyBodyPose, bindR15Rig, type R15Rig } from "./characterAnim";
import {
  attachBlenderHDFaceRig,
  enhanceBlenderCastTextures,
  updateBlenderHDFace,
  type BlenderHDFaceRig,
  type HDFaceMood,
  type WordCue,
} from "./comicFace2D";
import { buildMasterTown, type MasterTownHandle } from "./masterTown";

export const DEMO_SCRIPT_CUES: WordCue[] = [
  // Shot 1 (0.0 -> 3.0s): Wide aerial drone sweep down the new residential Master Town lane
  { word: "WHOA...", start: 0.45, end: 0.85, speaker: "milo", mood: "huh" },
  { word: "THIS",    start: 0.88, end: 1.15, speaker: "milo", mood: "smile" },
  { word: "TOWN",    start: 1.18, end: 1.52, speaker: "milo", mood: "smile" },
  { word: "LOOKS",   start: 1.55, end: 1.85, speaker: "milo", mood: "glee" },
  { word: "SO",      start: 1.88, end: 2.15, speaker: "milo", mood: "glee" },
  { word: "REAL!",   start: 2.18, end: 2.75, speaker: "milo", mood: "smile" },

  // Shot 2 (3.0 -> 5.5s): Sidewalk two-shot outside houses
  { word: "YEAH,",   start: 3.10, end: 3.45, speaker: "amy",  mood: "glee" },
  { word: "WAIT...", start: 3.65, end: 4.10, speaker: "amy",  mood: "huh" },
  { word: "DID",     start: 4.12, end: 4.35, speaker: "amy",  mood: "nervous" },
  { word: "YOU",     start: 4.37, end: 4.58, speaker: "amy",  mood: "nervous" },
  { word: "HEAR",    start: 4.60, end: 4.88, speaker: "amy",  mood: "surprise" },
  { word: "THAT?!",  start: 4.90, end: 5.38, speaker: "amy",  mood: "shocked" },

  // Shot 3 (5.5 -> 7.8s): Storm hits -> wet sidewalk sprint past lamp-lit houses & parked sedan/bus
  { word: "RUN!",    start: 5.65, end: 6.10, speaker: "milo", mood: "shocked" },
  { word: "THE",     start: 6.15, end: 6.32, speaker: "amy",  mood: "surprise" },
  { word: "STORM",   start: 6.35, end: 6.72, speaker: "amy",  mood: "nervous" },
  { word: "IS",      start: 6.74, end: 6.92, speaker: "milo", mood: "nervous" },
  { word: "COMING!", start: 6.95, end: 7.60, speaker: "milo", mood: "shocked" },

  // Shot 4 (7.8 -> 10.0s): Thunder flash + Dramatic push-in shock climax
  { word: "NO",      start: 7.95, end: 8.28, speaker: "milo", mood: "disbelief" },
  { word: "WAY...",  start: 8.30, end: 8.75, speaker: "milo", mood: "disbelief" },
  { word: "IT",      start: 8.85, end: 9.08, speaker: "milo", mood: "disbelief" },
  { word: "FROZE!",  start: 9.10, end: 9.85, speaker: "milo", mood: "disbelief" },
];

function setCamLook(cam: THREE.PerspectiveCamera, pos: [number, number, number], tgt: [number, number, number], fov = 44, roll = 0) {
  cam.position.set(...pos);
  cam.lookAt(...tgt);
  if (Math.abs(roll) > 0.0001) cam.rotateZ(roll);
  if (Math.abs(cam.fov - fov) > 0.05) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

function smooth(t: number, t0: number, t1: number): number {
  const u = THREE.MathUtils.clamp((t - t0) / Math.max(0.001, t1 - t0), 0, 1);
  return u * u * (3 - 2 * u);
}

function lerp3(a: [number, number, number], b: [number, number, number], u: number): [number, number, number] {
  const k = THREE.MathUtils.clamp(u, 0, 1);
  return [THREE.MathUtils.lerp(a[0], b[0], k), THREE.MathUtils.lerp(a[1], b[1], k), THREE.MathUtils.lerp(a[2], b[2], k)];
}

export class DemoV2Director {
  ready = false;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(44, 720 / 1280, 0.08, 320);
  private town!: MasterTownHandle;

  private miloRig!: R15Rig;
  private miloFace!: BlenderHDFaceRig | null;
  private amyRig!: R15Rig;
  private amyFace!: BlenderHDFaceRig | null;

  private rainDrops: { mesh: THREE.Mesh; x0: number; y0: number; z0: number; spd: number }[] = [];
  private rainGroup = new THREE.Group();

  async init(baseUrl: string, renderer: THREE.WebGLRenderer) {
    const gltfLoader = new GLTFLoader();
    const loadGlb = async (rel: string) => {
      const res = await fetch(`${baseUrl}/${rel}`);
      const buf = await res.arrayBuffer();
      return await new Promise<THREE.Object3D>((resolve, reject) => {
        gltfLoader.parse(buf, "", (g) => {
          g.scene.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          resolve(g.scene);
        }, reject);
      });
    };
    const loadImg = (rel: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = `${baseUrl}/${rel}`;
      });

    const faceKeys: HDFaceMood[] = [
      "friendly", "smile", "glee", "huh", "nervous", "sad", "crying", "shocked", "disbelief", "surprise",
    ];

    const [townHandle, miloObj, amyObj, ...faceImgs] = await Promise.all([
      buildMasterTown(this.scene, baseUrl, renderer, "day"),
      loadGlb("v2/chars/milo_blender.glb"),
      loadGlb("v2/chars/amy_blender.glb"),
      ...faceKeys.map((k) => loadImg(`v2/faces/${k}.png`)),
    ]);
    this.town = townHandle;

    const faces = {} as Record<HDFaceMood, HTMLImageElement>;
    faceKeys.forEach((k, idx) => { faces[k] = faceImgs[idx]; });

    enhanceBlenderCastTextures(miloObj);
    this.scene.add(miloObj);
    this.miloRig = bindR15Rig(miloObj);
    this.miloFace = attachBlenderHDFaceRig(miloObj, faces, "#efbe9f");

    enhanceBlenderCastTextures(amyObj);
    this.scene.add(amyObj);
    this.amyRig = bindR15Rig(amyObj);
    this.amyFace = attachBlenderHDFaceRig(amyObj, faces, "#f3ccb3");

    const rMat = new THREE.MeshBasicMaterial({ color: "#d6ecff", transparent: true, opacity: 0.52 });
    const rGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.52, 5);
    for (let i = 0; i < 420; i++) {
      const s1 = Math.sin(i * 17.3) * 43758.5;
      const s2 = Math.sin(i * 89.1) * 19341.2;
      const s3 = Math.sin(i * 41.7) * 84321.9;
      const x0 = -16 + (s1 - Math.floor(s1)) * 34;
      const z0 = -8 + (s2 - Math.floor(s2)) * 20;
      const y0 = 0.4 + (s3 - Math.floor(s3)) * 7.5;
      if (Math.abs(x0 - 8.5) < 0.7 && z0 > 4.2 && z0 < 6.4) continue;
      const m = new THREE.Mesh(rGeo, rMat);
      m.rotation.z = 0.08;
      m.position.set(x0, y0, z0);
      this.rainGroup.add(m);
      this.rainDrops.push({ mesh: m, x0, y0, z0, spd: 11.5 + (i % 4) * 1.4 });
    }
    this.rainGroup.visible = false;
    this.scene.add(this.rainGroup);

    this.ready = true;
  }

  renderAtTime(renderer: THREE.WebGLRenderer, t: number): { scene: THREE.Scene; cam: THREE.PerspectiveCamera } {
    const isStorm = t >= 5.5;
    const flash = t >= 7.8 && t <= 8.28 ? Math.sin(((t - 7.8) / 0.48) * Math.PI) * 1.8 : 0.0;
    this.town.setMood(this.scene, renderer, isStorm ? "rain" : "day", flash);

    this.rainGroup.visible = isStorm;
    if (isStorm) {
      const simT = t < 8.4 ? t : 8.4;
      for (const d of this.rainDrops) {
        const y = ((d.y0 - simT * d.spd) % 7.5 + 7.5) % 7.5 + 0.2;
        d.mesh.position.set(d.x0, y, d.z0);
      }
    }

    const activeCue = DEMO_SCRIPT_CUES.find((c) => t >= c.start && t <= c.end + 0.04) ?? null;

    // ---- SHOT 1 (0.0 -> 3.0s): Drone Fly-In down the Residential Master Town Lane onto North Sidewalk (Z=+5.4) ----
    if (t < 3.0) {
      const u = smooth(t, 0.0, 3.0);
      this.miloRig.root.position.set(THREE.MathUtils.lerp(-4.5, -1.6, u), 0.1, 5.4);
      this.miloRig.root.rotation.y = t < 2.2 ? Math.PI * 0.5 : THREE.MathUtils.lerp(Math.PI * 0.5, Math.PI - 0.42, smooth(t, 2.2, 2.8));
      this.amyRig.root.position.set(0.35, 0.1, 5.3);
      this.amyRig.root.rotation.y = Math.PI + 0.48;

      applyBodyPose(this.miloRig, t < 2.2 ? "walk" : "talk", t, 0, activeCue?.speaker === "milo");
      applyBodyPose(this.amyRig, "idle", t, 0.8, false);
      updateBlenderHDFace(
        this.miloFace, t, activeCue?.speaker === "milo" ? activeCue.mood : "smile",
        activeCue?.speaker === "milo" ? activeCue : null, 0.2,
      );
      updateBlenderHDFace(this.amyFace, t, "friendly", null, 1.4);

      const camPos = lerp3([-30.0, 9.2, 0.0], [-0.75, 1.72, -0.35], u);
      const camTgt = lerp3([12.0, 2.5, 0.5], [-0.62, 1.40, 5.35], u);
      setCamLook(this.cam, camPos, camTgt, THREE.MathUtils.lerp(48, 45, u), (1 - u) * -0.025);
      return { scene: this.scene, cam: this.cam };
    }

    // ---- SHOT 2 (3.0 -> 5.5s): Sidewalk Two-Shot in front of Cozy Residential House + Porch ----
    if (t < 5.5) {
      const u = smooth(t, 3.0, 5.5);
      this.miloRig.root.position.set(-1.55, 0.1, 5.4);
      this.miloRig.root.rotation.y = Math.PI - 0.42;
      this.amyRig.root.position.set(0.30, 0.1, 5.3);
      this.amyRig.root.rotation.y = Math.PI + 0.48;

      const amyTalk = activeCue?.speaker === "amy";
      const miloMood: HDFaceMood = t > 4.4 ? "nervous" : t > 3.6 ? "huh" : "glee";
      const amyMood: HDFaceMood = amyTalk ? activeCue.mood : "huh";

      applyBodyPose(this.miloRig, "idle", t, 0.2, false);
      applyBodyPose(this.amyRig, "talk", t, 0.5, amyTalk);
      updateBlenderHDFace(this.miloFace, t, miloMood, null, 0.2, t > 4.7);
      updateBlenderHDFace(this.amyFace, t, amyMood, amyTalk ? activeCue : null, 1.4, t > 4.3);

      const pos = lerp3([-0.62, 1.70, -0.95], [-0.62, 1.65, -0.35], u);
      const tgt = lerp3([-0.62, 1.38, 5.35], [-0.62, 1.38, 5.35], u);
      setCamLook(this.cam, pos, tgt, 46);
      return { scene: this.scene, cam: this.cam };
    }

    // ---- SHOT 3 (5.5 -> 7.8s): Storm Strikes! Dutch-Angle Tracking Sprint down Lamp-Lit Residential Lane ----
    if (t < 7.8) {
      const u = smooth(t, 5.5, 7.8);
      const curX = THREE.MathUtils.lerp(-2.5, 8.5, u);

      this.miloRig.root.position.set(curX, 0.1, 5.6);
      this.miloRig.root.rotation.y = Math.PI * 0.5;
      this.amyRig.root.position.set(curX - 1.6, 0.1, 4.9);
      this.amyRig.root.rotation.y = Math.PI * 0.5;

      applyBodyPose(this.miloRig, "run", t, 0, activeCue?.speaker === "milo");
      applyBodyPose(this.amyRig, "run", t, 0.4, activeCue?.speaker === "amy");
      updateBlenderHDFace(this.miloFace, t, activeCue?.speaker === "milo" ? activeCue.mood : "nervous", activeCue?.speaker === "milo" ? activeCue : null, 0.2, true);
      updateBlenderHDFace(this.amyFace, t, activeCue?.speaker === "amy" ? activeCue.mood : "surprise", activeCue?.speaker === "amy" ? activeCue : null, 1.4, true);

      setCamLook(
        this.cam,
        [curX + 3.1, 1.65, -0.8],
        [curX - 0.65, 1.45, 5.4],
        46,
        -0.06,
      );
      return { scene: this.scene, cam: this.cam };
    }

    // ---- SHOT 4 (7.8 -> 10.0s): Rapid Push-In Shock Climax outside Lamps & Townhouses! ----
    const u = smooth(t, 7.8, 10.0);
    this.miloRig.root.position.set(8.5, 0.1, 5.5);
    this.miloRig.root.rotation.y = Math.PI - 0.25;
    this.amyRig.root.position.set(6.4, 0.1, 4.9);
    this.amyRig.root.rotation.y = Math.PI - 0.20;

    applyBodyPose(this.miloRig, "talk", t, 0, activeCue?.speaker === "milo");
    applyBodyPose(this.amyRig, "idle", t, 0.3, false);
    updateBlenderHDFace(
      this.miloFace, t, activeCue?.speaker === "milo" ? activeCue.mood : "disbelief",
      activeCue?.speaker === "milo" ? activeCue : null, 0.2, true,
    );
    updateBlenderHDFace(this.amyFace, t, "disbelief", null, 1.4, true);

    const pushPos = lerp3([7.7, 1.80, 1.6], [7.95, 1.92, 2.55], u);
    const pushTgt = lerp3([8.45, 1.62, 5.5], [8.48, 1.74, 5.5], u);
    setCamLook(this.cam, pushPos, pushTgt, THREE.MathUtils.lerp(44, 38, u));
    return { scene: this.scene, cam: this.cam };
  }
}
