import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { applyBodyPose, type BodyState } from "../characterAnim";
import { updateBlenderHDFace, type FaceCinemaOpts, type HDFaceMood, type WordCue } from "../comicFace2D";
import { createAssetVaultV2, spawnV2Actor, type V2ActorInst } from "../reel001Envs";
import { createPrestigeLookPass, type PrestigeLookHandle } from "./prestigeLookPass";
import { createHeroKnitMaterial } from "./heroMaterials";
import { createHoodStrings, updateSpringHair, type SpringHairClump } from "./hairSpringSheen";
import { createRainWithSplashes, type PrestigeVfxHandle } from "./prestigeVfx";

export type Ep1111Props = {
  audioFile?: string;
  wordsFile?: string;
  showCaptions?: boolean;
};

type RichWord = WordCue & {
  voiceId?: string;
  outline?: "white" | "red" | "blue";
  italic?: boolean;
  shotHint?: number;
};

type ShotDef = {
  id: number;
  start: number;
  end: number;
  place: "city_night" | "noah_bedroom" | "jakes_room" | "hospital_corridor" | "rain_street" | "mia_house" | "mia_bedroom" | "black_card";
  insertDof: boolean;
  motionBlur: boolean;
};

const SHOTS: ShotDef[] = [
  { id: 1, start: 0.000, end: 2.750, place: "city_night", insertDof: false, motionBlur: false },
  { id: 2, start: 2.750, end: 4.880, place: "city_night", insertDof: false, motionBlur: false },
  { id: 3, start: 4.880, end: 9.120, place: "jakes_room", insertDof: false, motionBlur: true },
  { id: 4, start: 9.120, end: 11.150, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 5, start: 11.150, end: 13.250, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 6, start: 13.250, end: 14.350, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 7, start: 14.350, end: 14.950, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 8, start: 14.950, end: 15.880, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 9, start: 15.880, end: 18.750, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 10, start: 18.750, end: 20.450, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 11, start: 20.450, end: 21.520, place: "noah_bedroom", insertDof: false, motionBlur: true },
  { id: 12, start: 21.520, end: 23.020, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 13, start: 23.020, end: 25.020, place: "hospital_corridor", insertDof: false, motionBlur: false },
  { id: 14, start: 25.020, end: 28.820, place: "hospital_corridor", insertDof: false, motionBlur: false },
  { id: 15, start: 28.820, end: 30.120, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 16, start: 30.120, end: 31.720, place: "mia_house", insertDof: true, motionBlur: false },
  { id: 17, start: 31.720, end: 34.370, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 18, start: 34.370, end: 37.420, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 19, start: 37.420, end: 41.020, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 20, start: 41.020, end: 43.220, place: "rain_street", insertDof: false, motionBlur: true },
  { id: 21, start: 43.220, end: 44.420, place: "mia_house", insertDof: false, motionBlur: false },
  { id: 22, start: 44.420, end: 45.720, place: "mia_house", insertDof: false, motionBlur: false },
  { id: 23, start: 45.720, end: 47.020, place: "mia_house", insertDof: false, motionBlur: false },
  { id: 24, start: 47.020, end: 48.420, place: "mia_house", insertDof: true, motionBlur: false },
  { id: 25, start: 48.420, end: 50.420, place: "mia_house", insertDof: true, motionBlur: false },
  { id: 26, start: 50.420, end: 52.720, place: "rain_street", insertDof: false, motionBlur: true },
  { id: 27, start: 52.720, end: 55.120, place: "city_night", insertDof: false, motionBlur: false },
  { id: 28, start: 55.120, end: 57.820, place: "mia_bedroom", insertDof: false, motionBlur: false },
  { id: 29, start: 57.820, end: 59.120, place: "mia_bedroom", insertDof: false, motionBlur: false },
  { id: 30, start: 59.120, end: 60.770, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 31, start: 60.770, end: 63.370, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 32, start: 63.370, end: 65.990, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 33, start: 65.990, end: 67.990, place: "noah_bedroom", insertDof: false, motionBlur: false },
  { id: 34, start: 67.990, end: 69.860, place: "noah_bedroom", insertDof: true, motionBlur: false },
  { id: 35, start: 69.860, end: 72.960, place: "city_night", insertDof: false, motionBlur: false },
  { id: 36, start: 72.960, end: 75.295, place: "black_card", insertDof: false, motionBlur: false },
];

function smooth01(t: number, a: number, b: number): number {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function makeScreenCanvasTexture(drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  drawFn(ctx, w, h);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx, tex: tx };
}

function makeGrainTile(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    // Deterministic LCG grain
    const h = ((i * 1103515245 + 12345) >>> 16) & 255;
    const v = 100 + (h % 56);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 18; // subtle film grain alpha
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function recolorOutfit(root: THREE.Object3D, rules: Array<{ match: RegExp; color: string; roughness?: number; map?: THREE.Texture }>) {
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const label = `${mesh.name} ${mat?.name ?? ""}`;
    for (const r of rules) {
      if (r.match.test(label)) {
        const cloned = mat.clone();
        cloned.color.set(r.color);
        if (r.roughness !== undefined) cloned.roughness = r.roughness;
        if (r.map) cloned.map = r.map;
        mesh.material = cloned;
        break;
      }
    }
  });
}

function getShot(t: number): ShotDef {
  for (const s of SHOTS) {
    if (t >= s.start && t < s.end) return s;
  }
  return SHOTS[SHOTS.length - 1];
}

function getOutlineHex(shotId: number): string {
  if (shotId >= 12 && shotId <= 18) return "#D62828";
  if ((shotId >= 19 && shotId <= 26) || shotId === 33 || shotId === 34) return "#2563EB";
  return "#FFFFFF";
}

export const Ep1111UnsentMessage: React.FC<Ep1111Props> = ({
  audioFile = "ep1111/mix_full.wav",
  wordsFile = "ep1111/words.json",
  showCaptions = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainTileRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const lookRef = useRef<PrestigeLookHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number, f: number, activeWord: RichWord | null) => { shot: ShotDef; blurPx: number };
  } | null>(null);
  const [words, setWords] = useState<RichWord[]>([]);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init Ep1111UnsentMessage");

    const glCanvas = document.createElement("canvas");
    glCanvas.width = width;
    glCanvas.height = height;
    glCanvasRef.current = glCanvas;
    grainTileRef.current = makeGrainTile();

    const renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        let wList: RichWord[] = [];
        try {
          const res = await fetch(staticFile(wordsFile));
          if (res.ok) {
            const raw = (await res.json()) as { words?: RichWord[] } | RichWord[];
            const arr = Array.isArray(raw) ? raw : raw.words ?? [];
            wList = arr.map((w) => ({
              ...w,
              mood: "friendly",
            }));
          }
        } catch {
          wList = [];
        }

        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#091122");
        scene.fog = new THREE.FogExp2("#0b1528", 0.025);

        const cam = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
        const vault = await createAssetVaultV2(baseUrl, renderer);

        // Lighting rig modulated per place (calibrated for 0.27-0.45 prestige brightness)
        const hemi = new THREE.HemisphereLight("#9cc2ff", "#263554", 1.25);
        const keyLight = new THREE.DirectionalLight("#ffe4b8", 2.15);
        keyLight.position.set(4, 9, 6);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.bias = -0.0005;
        const rimLight = new THREE.DirectionalLight("#68adff", 1.45);
        rimLight.position.set(-4, 4, -5);
        const accentLight = new THREE.PointLight("#ffbe6b", 5.0, 14, 1.8);
        scene.add(hemi, keyLight, rimLight, accentLight);

        // --- Place Groups (one active per shot for crisp color-world separation) ---
        const gCity = new THREE.Group();
        const gNoahRoom = new THREE.Group();
        const gJakeRoom = new THREE.Group();
        const gHospital = new THREE.Group();
        const gRainStreet = new THREE.Group();
        const gMiaHouse = new THREE.Group();
        const gMiaRoom = new THREE.Group();
        scene.add(gCity, gNoahRoom, gJakeRoom, gHospital, gRainStreet, gMiaHouse, gMiaRoom);

        // PLACE 1: City at 11:11 (deep blue, lit windows, blinking plane, streetlights, glowing 11:11)
        const cityFloor = new THREE.Mesh(
          new THREE.PlaneGeometry(90, 90),
          new THREE.MeshStandardMaterial({ color: "#0b1322", roughness: 0.75 }),
        );
        cityFloor.rotation.x = -Math.PI / 2;
        gCity.add(cityFloor);
        const towerMat = new THREE.MeshStandardMaterial({ color: "#121f38", roughness: 0.7 });
        const winLitMat = new THREE.MeshBasicMaterial({ color: "#ffd88a" });
        const towerCoords = [[-10.5, -13, 16], [-6.0, -16, 22], [6.0, -14, 19], [10.5, -11, 15], [-13.5, -6, 12], [13.0, -6, 13]];
        for (let i = 0; i < towerCoords.length; i++) {
          const [tx, tz, th] = towerCoords[i];
          const tw = new THREE.Mesh(new THREE.BoxGeometry(4.4, th, 4.4), towerMat);
          tw.position.set(tx, th * 0.5, tz);
          gCity.add(tw);
          for (let wy = 2; wy < th - 1.5; wy += 1.8) {
            for (const wx of [-1.1, 0, 1.1]) {
              if ((i + wy + wx) % 2 !== 0) {
                const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.9), winLitMat);
                wp.position.set(tx + wx, wy, tz + 2.22);
                gCity.add(wp);
              }
            }
          }
        }
        const lampC1 = await vault.loadGlb("v2/town/vintage_lamp.glb");
        lampC1.position.set(-3.2, 0, -2.5);
        const lampC2 = await vault.loadGlb("v2/town/vintage_lamp.glb");
        lampC2.position.set(3.2, 0, -2.5);
        gCity.add(lampC1, lampC2);

        // Glowing "11:11" sky sign
        const skySign = makeScreenCanvasTexture((ctx, w, h) => {
          ctx.clearRect(0, 0, w, h);
          ctx.font = "900 165px 'Fredoka', 'Arial Rounded MT Bold', sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "#7dd3fc";
          ctx.shadowBlur = 28;
          ctx.fillStyle = "#e0f2fe";
          ctx.fillText("11:11", w * 0.5, h * 0.5);
        }, 512, 256);
        const sky1111 = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 2.8),
          new THREE.MeshBasicMaterial({ map: skySign.tex, transparent: true, opacity: 0.92, depthWrite: false }),
        );
        sky1111.position.set(0, 10.2, -13);
        gCity.add(sky1111);

        // Plane with blinking red & white lights
        const planeGroup = new THREE.Group();
        const planeBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.24), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
        const redBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: "#ff2e2e" }));
        redBeacon.position.set(-0.35, 0.12, 0);
        const whiteBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
        whiteBeacon.position.set(0.35, 0.12, 0);
        planeGroup.add(planeBody, redBeacon, whiteBeacon);
        gCity.add(planeGroup);

        // Window silhouettes for Shot 2
        const winWatcher1 = await spawnV2Actor(scene, vault, "town_resident_m", "WinWatcher1", 41, true);
        const winWatcher2 = await spawnV2Actor(scene, vault, "student_f", "WinWatcher2", 42, true);
        winWatcher1.rig.root.position.set(-1.35, 0.2, 0.8);
        winWatcher2.rig.root.position.set(1.35, 0.2, 0.8);

        // PLACE 2: Noah's Bedroom (blue room, warm desk lamp, bed, posters, digital clock, phone)
        const roomFloorMat = new THREE.MeshStandardMaterial({ color: "#182438", roughness: 0.82 });
        const roomWallMat = new THREE.MeshStandardMaterial({ color: "#142034", roughness: 0.88 });
        const nrFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), roomFloorMat);
        nrFloor.rotation.x = -Math.PI / 2;
        nrFloor.receiveShadow = true;
        const nrBack = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 0.3), roomWallMat);
        nrBack.position.set(0, 3.5, -3.6);
        const nrLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 14), roomWallMat);
        nrLeft.position.set(-5.2, 3.5, 0);
        // Bed + pillow
        const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 3.8), new THREE.MeshStandardMaterial({ color: "#1e3a5f", roughness: 0.85 }));
        bedBase.position.set(-0.2, 0.28, -1.2);
        bedBase.receiveShadow = true;
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.7), new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.9 }));
        pillow.position.set(-0.2, 0.62, -2.55);
        // Desk + warm desk_lamp.glb
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.1), new THREE.MeshStandardMaterial({ color: "#3b2c20", roughness: 0.7 }));
        desk.position.set(2.3, 0.45, -2.7);
        const dLamp = await vault.loadGlb("v2/props/desk_lamp.glb");
        dLamp.position.set(2.7, 0.90, -2.7);
        dLamp.scale.setScalar(0.9);
        const lampWarmLight = new THREE.PointLight("#ffba6b", 5.5, 7, 2);
        lampWarmLight.position.set(2.5, 1.65, -2.5);
        // Posters
        const poster1 = await vault.loadGlb("v2/props/frame_hanging.glb");
        poster1.position.set(-1.6, 2.5, -3.4);
        const poster2 = await vault.loadGlb("v2/props/frame_hanging.glb");
        poster2.position.set(0.4, 2.7, -3.4);
        // Digital clock mesh
        const clockTex = makeScreenCanvasTexture((ctx, w, h) => {
          ctx.fillStyle = "#080d14";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "#38bdf8";
          ctx.font = "900 130px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("11:10", w * 0.5, h * 0.52);
        }, 512, 256);
        const clockBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.45, 0.28),
          new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4 }),
        );
        clockBox.position.set(1.75, 1.12, -2.65);
        const clockFace = new THREE.Mesh(
          new THREE.PlaneGeometry(0.84, 0.36),
          new THREE.MeshBasicMaterial({ map: clockTex.tex }),
        );
        clockFace.position.set(1.75, 1.12, -2.50);
        // Window for Shot 5 season cycling
        const seasonTex = makeScreenCanvasTexture((ctx, w, h) => {
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(0, 0, w, h);
        }, 256, 256);
        const nrWindow = new THREE.Mesh(
          new THREE.PlaneGeometry(2.4, 2.0),
          new THREE.MeshBasicMaterial({ map: seasonTex.tex }),
        );
        nrWindow.position.set(-3.2, 2.4, -3.42);
        // Calendar flipping plane (Shot 5)
        const calPlane = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.9, 0.06),
          new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.7 }),
        );
        calPlane.position.set(-0.2, 2.1, -2.2);
        gNoahRoom.add(nrFloor, nrBack, nrLeft, bedBase, pillow, desk, dLamp, lampWarmLight, poster1, poster2, clockBox, clockFace, nrWindow, calPlane);

        // Hero Smartphone prop (shared for inserts!)
        const phoneTex = makeScreenCanvasTexture((ctx, w, h) => {
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(0, 0, w, h);
        }, 512, 896);
        const phoneGroup = new THREE.Group();
        const phoneBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 1.02, 0.05),
          new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.25, metalness: 0.5 }),
        );
        const phoneScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.50, 0.92),
          new THREE.MeshBasicMaterial({ map: phoneTex.tex }),
        );
        phoneScreen.position.z = 0.028;
        const phoneGlow = new THREE.PointLight("#60a5fa", 2.2, 3.2, 2);
        phoneGlow.position.z = 0.25;
        phoneGroup.add(phoneBody, phoneScreen, phoneGlow);
        scene.add(phoneGroup);

        // PLACE 3: Jake's Room (bright, messy, gaming chair, snack wrappers)
        const jrFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: "#3d3630", roughness: 0.8 }));
        jrFloor.rotation.x = -Math.PI / 2;
        const jrBack = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.3), new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.85 }));
        jrBack.position.set(0, 3, -3.2);
        const gChair = await vault.loadGlb("v2/props/armchair_modern.glb");
        gChair.position.set(0, 0, -0.65);
        gChair.rotation.y = Math.PI;
        const deskJ = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 0.9), new THREE.MeshStandardMaterial({ color: "#475569" }));
        deskJ.position.set(-1.65, 0.42, 0.15);
        deskJ.rotation.y = Math.PI * 0.42;
        const rgbMonitor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: "#38bdf8" }));
        rgbMonitor.position.set(-1.60, 1.18, 0.15);
        rgbMonitor.rotation.y = Math.PI * 0.42;
        gJakeRoom.add(jrFloor, jrBack, gChair, deskJ, rgbMonitor);
        for (const [sx, sz, col] of [[-0.8, 0.3, "#ef4444"], [0.9, 0.1, "#facc15"], [-0.4, 0.9, "#3b82f6"], [0.6, 0.8, "#fb923c"]] as const) {
          const snack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.32), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
          snack.position.set(sx, 0.04, sz);
          snack.rotation.y = sx * 2.1;
          gJakeRoom.add(snack);
        }

        // PLACE 4: Hospital Corridor (cold grey-green, bench, flickering light)
        const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(10, 26), new THREE.MeshStandardMaterial({ color: "#33403d", roughness: 0.35 }));
        hFloor.rotation.x = -Math.PI / 2;
        const hWall = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 0.3), new THREE.MeshStandardMaterial({ color: "#3b4c47", roughness: 0.8 }));
        hWall.position.set(0, 3, -2.5);
        const hBench = await vault.loadGlb("v2/props/prop_bench.glb");
        hBench.position.set(0, 0, -1.2);
        const hFlickerLight = new THREE.PointLight("#a7f3d0", 4.5, 12, 1.5);
        hFlickerLight.position.set(0, 3.6, -0.8);
        const hStrip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.32), new THREE.MeshBasicMaterial({ color: "#ccfbf1" }));
        hStrip.position.set(0, 3.8, -0.8);
        gHospital.add(hFloor, hWall, hBench, hFlickerLight, hStrip);

        // PLACE 5: Street to Mia's House (rain, wet reflections, orange streetlights)
        const rRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 36), new THREE.MeshPhysicalMaterial({ color: "#151d29", roughness: 0.12, clearcoat: 0.9 }));
        rRoad.rotation.x = -Math.PI / 2;
        const rLamp1 = await vault.loadGlb("v2/props/prop_streetlamp.glb");
        rLamp1.position.set(-2.8, 0, -2.0);
        const rLamp2 = await vault.loadGlb("v2/props/prop_streetlamp.glb");
        rLamp2.position.set(2.8, 0, -7.5);
        const orangeStreet1 = new THREE.PointLight("#ff8c38", 6.5, 12, 1.8);
        orangeStreet1.position.set(-2.2, 3.6, -2.0);
        const orangeStreet2 = new THREE.PointLight("#ff8c38", 6.5, 12, 1.8);
        orangeStreet2.position.set(2.2, 3.6, -7.5);
        const rainVfx: PrestigeVfxHandle = createRainWithSplashes(170, 22);
        gRainStreet.add(rRoad, rLamp1, rLamp2, orangeStreet1, orangeStreet2, rainVfx.group);

        // PLACE 6: Mia's House (warm gold interior, sofa, fairy lights, cold blue outside)
        const mhFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: "#3d2c1c", roughness: 0.72 }));
        mhFloor.rotation.x = -Math.PI / 2;
        const mhBack = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.3), new THREE.MeshStandardMaterial({ color: "#4a3320", roughness: 0.85 }));
        mhBack.position.set(0, 3, -3.5);
        const mhSofa = await vault.loadGlb("v2/props/sofa_03.glb");
        mhSofa.position.set(0, 0, -1.6);
        const mhWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.08), new THREE.MeshPhysicalMaterial({ color: "#bfdbfe", transparent: true, opacity: 0.16, roughness: 0.08 }));
        mhWindowFrame.position.set(0, 1.6, 1.2);
        const mhGoldLight = new THREE.PointLight("#ffbe6b", 7.5, 10, 1.8);
        mhGoldLight.position.set(0, 2.8, -1.2);
        gMiaHouse.add(mhFloor, mhBack, mhSofa, mhWindowFrame, mhGoldLight);
        for (let fi = 0; fi < 9; fi++) {
          const fb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: "#fde68a" }));
          fb.position.set(-2.4 + fi * 0.6, 2.6 + Math.sin(fi) * 0.15, -3.2);
          gMiaHouse.add(fb);
        }

        // PLACE 7: Mia's Bedroom at Night (soft lavender)
        const mbFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: "#2b2238", roughness: 0.85 }));
        mbFloor.rotation.x = -Math.PI / 2;
        const mbBack = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.3), new THREE.MeshStandardMaterial({ color: "#362a47", roughness: 0.88 }));
        mbBack.position.set(0, 3, -3.2);
        const mbBed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 3.6), new THREE.MeshStandardMaterial({ color: "#4c3963", roughness: 0.85 }));
        mbBed.position.set(0, 0.28, -1.2);
        const mbLavLight = new THREE.PointLight("#c4b5fd", 4.8, 9, 1.8);
        mbLavLight.position.set(-1.5, 2.2, -1.0);
        gMiaRoom.add(mbFloor, mbBack, mbBed, mbLavLight);

        // --- REAL BLENDER V3 R15 CAST ---
        const noah: V2ActorInst = await spawnV2Actor(scene, vault, "noah_v3", "NoahHero", 11, true);
        const greyKnit = createHeroKnitMaterial("#5e6775");
        recolorOutfit(noah.rig.root, [
          { match: /hood|torso|sleeve|slv|arm|upper|jacket/i, color: "#788292", roughness: 0.88, map: greyKnit.map ?? undefined },
          { match: /shoe|boot|foot|sneaker/i, color: "#f1f5f9", roughness: 0.45 },
        ]);
        const noahStrings = createHoodStrings("#e2e8f0");
        noahStrings.group.position.set(0, 0.38, 0.27);
        noah.rig.torsoJ.add(noahStrings.group);

        const mia: V2ActorInst = await spawnV2Actor(scene, vault, "town_f", "Mia", 22, true);
        recolorOutfit(mia.rig.root, [
          { match: /torso|cardigan|shirt|sleeve|slv|top/i, color: "#ede4d3", roughness: 0.85 },
          { match: /hair/i, color: "#4a2e1f", roughness: 0.55 },
        ]);
        const silverClip = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.04, 0.05),
          new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.85, roughness: 0.2 }),
        );
        silverClip.position.set(0.24, 0.52, 0.18);
        mia.rig.headJ.add(silverClip);

        const jake: V2ActorInst = await spawnV2Actor(scene, vault, "ben_v3", "Jake", 33, true);
        const greenKnit = createHeroKnitMaterial("#2e6e44");
        recolorOutfit(jake.rig.root, [
          { match: /hood|jacket|torso|sleeve|slv|arm|upper/i, color: "#2e6e44", roughness: 0.78, map: greenKnit.map ?? undefined },
        ]);
        const orangeCap = new THREE.Group();
        const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.22, 0.70), new THREE.MeshStandardMaterial({ color: "#ea580c", roughness: 0.6 }));
        capDome.position.y = 0.62;
        const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.38), new THREE.MeshStandardMaterial({ color: "#ea580c", roughness: 0.6 }));
        capBrim.position.set(0, 0.53, 0.42);
        orangeCap.add(capDome, capBrim);
        jake.rig.headJ.add(orangeCap);

        const miaDad: V2ActorInst = await spawnV2Actor(scene, vault, "grandpa", "MiaDad", 44, true);
        recolorOutfit(miaDad.rig.root, [
          { match: /torso|shirt|sleeve|slv|jacket/i, color: "#2b4d78", roughness: 0.8 },
        ]);
        const greyBeard = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.22, 0.14),
          new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.85 }),
        );
        greyBeard.position.set(0, 0.06, 0.34);
        miaDad.rig.headJ.add(greyBeard);

        const friend1: V2ActorInst = await spawnV2Actor(scene, vault, "friend2", "Friend1", 55, true);
        const friend2: V2ActorInst = await spawnV2Actor(scene, vault, "friend3", "Friend2", 66, true);

        const springList: SpringHairClump[] = noahStrings.strings;

        // Postprocessing Prestige Look Pass (N8AO + ACES + Bokeh on inserts + Bloom + Vignette)
        const look = createPrestigeLookPass({
          renderer,
          scene,
          camera: cam,
          width,
          height,
          world: "cold_blue_night",
          enableAO: true,
          enableLens: true,
          enableGrade: true,
          focusDistanceM: 2.2,
          bokehScale: 0.0,
        });
        lookRef.current = look;

        const updatePhoneScreen = (mode: string) => {
          const ctx = phoneTex.ctx;
          const W = 512;
          const H = 896;
          ctx.fillStyle = "#0b1120";
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(36, 120, W - 72, 160);
          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 46px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Mia", W / 2, 195);

          if (mode === "mute") {
            ctx.fillStyle = "#dc2626";
            ctx.fillRect(96, 420, W - 192, 110);
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 42px sans-serif";
            ctx.fillText("Mute Mia?", W / 2, 490);
          } else if (mode === "unmute") {
            ctx.fillStyle = "#2563eb";
            ctx.fillRect(96, 420, W - 192, 110);
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 42px sans-serif";
            ctx.fillText("Unmute", W / 2, 490);
          } else if (mode === "1year") {
            ctx.fillStyle = "#991b1b";
            ctx.fillRect(72, 370, W - 144, 150);
            ctx.fillStyle = "#fecaca";
            ctx.font = "bold 48px sans-serif";
            ctx.fillText("1 year ago", W / 2, 460);
          } else if (mode === "typing") {
            ctx.fillStyle = "#1d4ed8";
            ctx.fillRect(48, 340, W - 96, 220);
            ctx.fillStyle = "#ffffff";
            ctx.font = "34px sans-serif";
            ctx.fillText("I'm sorry. I should've", W / 2, 425);
            ctx.fillText("been awake.", W / 2, 475);
            ctx.fillStyle = "#38bdf8";
            ctx.fillRect(140, 620, W - 280, 90);
            ctx.fillStyle = "#0f172a";
            ctx.font = "bold 38px sans-serif";
            ctx.fillText("Send", W / 2, 680);
          } else if (mode === "hover_dim") {
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#475569";
            ctx.font = "34px sans-serif";
            ctx.fillText("Message discarded", W / 2, 450);
          } else if (mode === "none") {
            ctx.fillStyle = "#64748b";
            ctx.font = "bold 38px sans-serif";
            ctx.fillText("No new messages", W / 2, 450);
          } else if (mode === "reply") {
            ctx.fillStyle = "#1e3a8a";
            ctx.fillRect(48, 370, W - 96, 170);
            ctx.fillStyle = "#f8fafc";
            ctx.font = "bold 38px sans-serif";
            ctx.fillText("It's okay, Noah.", W / 2, 435);
            ctx.fillText("Goodnight.", W / 2, 490);
          }
          phoneTex.tex.needsUpdate = true;
        };

        const updateClockScreen = (txt: string, col = "#38bdf8") => {
          const ctx = clockTex.ctx;
          ctx.fillStyle = "#060b12";
          ctx.fillRect(0, 0, 512, 256);
          ctx.fillStyle = col;
          ctx.font = "900 135px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(txt, 256, 132);
          clockTex.tex.needsUpdate = true;
        };

        const updateSeasonWindow = (u: number) => {
          const ctx = seasonTex.ctx;
          if (u < 0.33) {
            ctx.fillStyle = "#dbeafe";
            ctx.fillRect(0, 0, 256, 256);
            ctx.fillStyle = "#ffffff";
            for (let i = 0; i < 24; i++) ctx.fillRect((i * 43) % 240, ((i * 71 + Math.floor(u * 300)) % 240), 10, 10);
          } else if (u < 0.66) {
            ctx.fillStyle = "#38bdf8";
            ctx.fillRect(0, 0, 256, 256);
            ctx.fillStyle = "#fde047";
            ctx.beginPath(); ctx.arc(190, 66, 36, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = "#1e293b";
            ctx.fillRect(0, 0, 256, 256);
            ctx.strokeStyle = "#93c5fd";
            ctx.lineWidth = 4;
            for (let i = 0; i < 16; i++) {
              ctx.beginPath(); ctx.moveTo(i * 18, 20); ctx.lineTo(i * 18 - 14, 230); ctx.stroke();
            }
          }
          seasonTex.tex.needsUpdate = true;
        };

        const update = (t: number, _f: number, activeWord: RichWord | null) => {
          const shot = getShot(t);
          const sid = shot.id;
          const u = smooth01(t, shot.start, shot.end);

          // Toggle place groups
          gCity.visible = shot.place === "city_night";
          gNoahRoom.visible = shot.place === "noah_bedroom";
          gJakeRoom.visible = shot.place === "jakes_room";
          gHospital.visible = shot.place === "hospital_corridor";
          gRainStreet.visible = shot.place === "rain_street";
          gMiaHouse.visible = shot.place === "mia_house";
          gMiaRoom.visible = shot.place === "mia_bedroom";

          // Hide all characters by default, enable per shot
          for (const a of [noah, mia, jake, miaDad, friend1, friend2, winWatcher1, winWatcher2]) {
            a.rig.root.visible = false;
          }
          phoneGroup.visible = false;
          phoneGroup.scale.setScalar(1.0);
          phoneGroup.rotation.set(0, 0, 0);

          // Calibrate exposure per place so mean brightness sits cleanly in 0.27-0.45!
          if (shot.place === "black_card") {
            renderer.toneMappingExposure = 0.25;
            scene.background = new THREE.Color("#000000");
          } else if (shot.place === "jakes_room") {
            renderer.toneMappingExposure = 1.32;
            scene.background = new THREE.Color("#324158");
            scene.fog = new THREE.FogExp2("#324158", 0.012);
            keyLight.color.set("#fff4e0");
            keyLight.intensity = 2.4;
          } else if (shot.place === "hospital_corridor") {
            renderer.toneMappingExposure = 1.15;
            scene.background = new THREE.Color("#293b37");
            scene.fog = new THREE.FogExp2("#2f423e", 0.025);
            keyLight.color.set("#a7f3d0");
            keyLight.intensity = 1.65;
            hFlickerLight.intensity = Math.sin(t * 26) > 0.35 ? 6.0 : 1.5;
          } else if (shot.place === "rain_street") {
            renderer.toneMappingExposure = 1.15;
            scene.background = new THREE.Color("#182740");
            scene.fog = new THREE.FogExp2("#1d2e4a", 0.028);
            keyLight.color.set("#93c5fd");
            keyLight.intensity = 1.65;
            rainVfx.update(t);
          } else if (shot.place === "mia_house") {
            renderer.toneMappingExposure = 1.18;
            scene.background = new THREE.Color("#2b2014");
            scene.fog = new THREE.FogExp2("#332416", 0.020);
            keyLight.color.set("#ffd996");
            keyLight.intensity = 2.1;
          } else if (shot.place === "mia_bedroom") {
            renderer.toneMappingExposure = 1.18;
            scene.background = new THREE.Color("#2a1e40");
            scene.fog = new THREE.FogExp2("#33244c", 0.020);
            keyLight.color.set("#d8b4fe");
            keyLight.intensity = 1.85;
          } else {
            renderer.toneMappingExposure = 1.18;
            scene.background = new THREE.Color("#15274a");
            scene.fog = new THREE.FogExp2("#182c52", 0.020);
            keyLight.color.set("#ffe4b8");
            keyLight.intensity = sid === 31 ? 2.1 + u * 0.5 : 1.85;
          }

          // DoF shallow focus on inserts ONLY!
          const coc = look.dof.circleOfConfusionMaterial as unknown as { bokehScale?: number; worldFocusDistance?: number };
          if (coc) {
            coc.bokehScale = shot.insertDof ? 4.2 : 0.0;
            coc.worldFocusDistance = shot.insertDof ? 1.35 : 2.8;
          }

          updateSpringHair(springList, t, sid === 11 ? 1.3 : 0.35, 0.35);

          // Character placement + acting + anime face rules
          let noahMood: HDFaceMood = "friendly";
          let noahPose: BodyState = "idle";
          const noahCinema: FaceCinemaOpts = {
            eyeStyle: "cinema_brown",
            lookX: 0,
            lookY: 0,
            pupilScale: 1.0,
            flushLevel: 0,
            browMode: "auto",
          };
          const noahSpeaking = activeWord?.speaker === "noah";
          const miaSpeaking = activeWord?.speaker === "mia";
          const jakeSpeaking = activeWord?.speaker === "jake";

          // Shot-by-shot staging
          if (sid === 1) {
            planeGroup.position.set(-7 + u * 14, 13.5, -16);
            redBeacon.visible = Math.floor(t * 4) % 2 === 0;
            whiteBeacon.visible = Math.floor(t * 2.5) % 2 === 0;
            winWatcher1.rig.root.visible = false;
            winWatcher2.rig.root.visible = false;
            cam.fov = 52;
            cam.position.set(0, 11.2 - u * 6.8, 7.5 - u * 1.2);
            cam.lookAt(0, 8.2 - u * 5.2, -12);
          } else if (sid === 2) {
            winWatcher1.rig.root.visible = true;
            winWatcher2.rig.root.visible = true;
            winWatcher1.rig.root.position.set(-1.05, 0.2, 0.8);
            winWatcher2.rig.root.position.set(1.05, 0.2, 0.8);
            applyBodyPose(winWatcher1.rig, "idle", t, 0.2);
            applyBodyPose(winWatcher2.rig, "idle", t, 1.4);
            updateBlenderHDFace(winWatcher1.face, t, "surprise", null, 1, false, false, false, { eyeStyle: "cinema_brown", lookY: -0.35 });
            updateBlenderHDFace(winWatcher2.face, t, "huh", null, 2, false, false, false, { eyeStyle: "cinema_blue", lookY: -0.35 });
            cam.fov = 46;
            cam.position.set(0, 1.85, 5.4 - u * 0.55);
            cam.lookAt(0, 1.45, 0.8);
          } else if (sid === 3) {
            jake.rig.root.visible = true;
            jake.rig.root.position.set(0, 0, -0.35);
            jake.rig.root.rotation.y = 0;
            applyBodyPose(jake.rig, jakeSpeaking ? "talk" : "idle", t, 0.4, jakeSpeaking);
            updateBlenderHDFace(jake.face, t, "huh", jakeSpeaking ? activeWord : null, 3, false, false, false, {
              eyeStyle: "cinema_blue",
              squintLevel: 0.45,
              browRaise: 0.55,
              browTilt: 0.65,
              lookX: Math.sin(t * 0.8) * 0.15,
            });
            cam.fov = 42;
            const whip = smooth01(t, shot.start, shot.start + 0.35);
            cam.position.set(-1.6 * (1 - whip), 1.65, 3.6 - u * 1.4);
            cam.lookAt(0, 1.58, -0.35);
          } else if (sid === 4) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(-0.35, 0, -0.8);
            applyBodyPose(noah.rig, "idle", t, 0);
            updateBlenderHDFace(noah.face, t, "sad", noahSpeaking ? activeWord : null, 4, false, false, false, {
              eyeStyle: "cinema_brown",
              lookY: -0.5,
              browMode: "worried",
            });
            phoneGroup.visible = true;
            phoneGroup.position.set(0.18, 1.25, 0.25);
            phoneGroup.rotation.set(-0.35, -0.15, 0);
            updatePhoneScreen("mute");
            cam.fov = 38;
            cam.position.set(0.28, 1.52, 1.55);
            cam.lookAt(0.15, 1.28, 0.1);
          } else if (sid === 5) {
            updateSeasonWindow(u);
            calPlane.rotation.x = -u * Math.PI * 3.0;
            cam.fov = 48;
            cam.position.set(0, 1.9, 2.2 - u * 0.3);
            cam.lookAt(-0.4, 2.0, -2.6);
          } else if (sid === 6) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(-0.2, 0.2, -0.8);
            applyBodyPose(noah.rig, "sit", t, 0);
            updateBlenderHDFace(noah.face, t, "nervous", noahSpeaking ? activeWord : null, 6, false, false, false, {
              eyeStyle: "cinema_brown",
              lookY: -0.3,
              browMode: "worried",
            });
            phoneGroup.visible = true;
            phoneGroup.scale.setScalar(0.42);
            phoneGroup.position.set(0.32, 1.05, -0.25);
            phoneGroup.rotation.set(-0.4, -0.25, 0);
            updatePhoneScreen("unmute");
            cam.fov = 42;
            cam.position.set(0.28, 1.58, 2.25 - u * 0.35);
            cam.lookAt(-0.1, 1.38, -0.65);
          } else if (sid === 7) {
            phoneGroup.visible = true;
            phoneGroup.position.set(0, 1.25, 0);
            phoneGroup.rotation.set(-0.3, 0, 0);
            updatePhoneScreen("unmute");
            cam.fov = 36;
            cam.position.set(0, 1.48, 1.35 - u * 0.15);
            cam.lookAt(0, 1.25, 0);
          } else if (sid === 8) {
            updateClockScreen(u > 0.45 ? "11:11" : "11:10", "#38bdf8");
            cam.fov = 34;
            cam.position.set(1.75, 1.22, -1.15 - u * 0.22);
            cam.lookAt(1.75, 1.12, -2.50);
          } else if (sid === 9 || sid === 10 || sid === 12 || sid === 15) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(0, 0, -0.4);
            noahMood = sid === 10 ? "glee" : sid === 12 ? "surprise" : sid === 15 ? "shocked" : "surprise";
            noahPose = sid === 15 ? "frozen" : "idle";
            noahCinema.flushLevel = sid === 10 ? 0.65 : 0.0;
            noahCinema.pupilScale = sid === 15 ? 0.68 : sid === 10 ? 1.15 : 1.05;
            noahCinema.browMode = sid === 15 || sid === 12 ? "shocked" : "hopeful";
            applyBodyPose(noah.rig, noahPose, t, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, noahMood, noahSpeaking ? activeWord : null, sid, false, false, false, noahCinema);
            cam.fov = sid === 10 ? 32 : 40;
            cam.position.set(0.1, 1.72, (sid === 10 ? 1.25 : 1.85) - u * 0.25);
            cam.lookAt(0, 1.66, -0.4);
          } else if (sid === 11) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(-0.4 + u * 1.4, 0, -0.5);
            noah.rig.root.rotation.y = Math.PI * 0.35;
            applyBodyPose(noah.rig, "run", t * 1.4, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, "glee", noahSpeaking ? activeWord : null, 11, false, false, false, { eyeStyle: "cinema_brown" });
            cam.fov = 46;
            cam.position.set(-0.2 + u * 1.1, 1.4, 2.3);
            cam.lookAt(0.2 + u * 0.8, 1.2, -0.5);
          } else if (sid === 13 || sid === 14) {
            mia.rig.root.visible = true;
            mia.rig.root.position.set(0, 0.15, -1.1);
            applyBodyPose(mia.rig, "cry_sit", t, 0, miaSpeaking);
            updateBlenderHDFace(mia.face, t, "crying", miaSpeaking ? activeWord : null, sid, false, true, false, {
              eyeStyle: "cinema_brown",
              browMode: "worried",
              lookX: Math.sin(t * 4.5) * 0.4,
            });
            cam.fov = sid === 14 ? 38 : 48;
            cam.position.set(0.15, sid === 14 ? 1.45 : 1.7, (sid === 14 ? 0.55 : 2.6) - u * 0.3);
            cam.lookAt(0, 1.32, -1.1);
          } else if (sid === 16) {
            miaDad.rig.root.visible = true;
            miaDad.rig.root.position.set(0, 0, -1.2);
            applyBodyPose(miaDad.rig, "laugh", t, 0);
            updateBlenderHDFace(miaDad.face, t, "laugh", null, 16, false, false, false, { eyeStyle: "cinema_brown" });
            cam.fov = 40;
            cam.position.set(0.1, 1.65, 1.3 - u * 0.25);
            cam.lookAt(0, 1.58, -1.2);
          } else if (sid === 17) {
            phoneGroup.visible = true;
            phoneGroup.position.set(0, 1.3, 0);
            updatePhoneScreen("1year");
            cam.fov = 36;
            cam.position.set(0, 1.4, 1.35);
            cam.lookAt(0, 1.3, 0);
          } else if (sid === 18 || sid === 19) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(0, 0.22, -1.1);
            applyBodyPose(noah.rig, sid === 18 ? "sit" : "cry_sit", t, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, "sad", noahSpeaking ? activeWord : null, sid, false, sid === 19, sid === 18, {
              eyeStyle: "cinema_brown",
              browMode: "worried",
            });
            cam.fov = sid === 19 ? 50 : 42;
            cam.position.set(0.2, 1.7, (sid === 19 ? 2.4 : 1.5) + (sid === 19 ? u * 0.45 : -u * 0.2));
            cam.lookAt(0, 1.3, -1.1);
          } else if (sid === 20 || sid === 26) {
            noah.rig.root.visible = true;
            const zPos = sid === 20 ? 1.5 - u * 3.8 : -1.0 - u * 3.6;
            noah.rig.root.position.set(0, 0, zPos);
            noah.rig.root.rotation.y = Math.PI;
            applyBodyPose(noah.rig, "walk", t * 1.15, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, "sad", noahSpeaking ? activeWord : null, sid, false, false, false, { eyeStyle: "cinema_brown" });
            cam.fov = 48;
            cam.position.set(sid === 20 ? 2.4 : -0.4, 1.55, zPos + (sid === 20 ? 2.2 : 3.2));
            cam.lookAt(0, 1.35, zPos);
          } else if (sid === 21 || sid === 22) {
            mia.rig.root.visible = true;
            friend1.rig.root.visible = true;
            friend2.rig.root.visible = true;
            mia.rig.root.position.set(0, 0.15, -1.5);
            friend1.rig.root.position.set(-1.1, 0.15, -1.5);
            friend2.rig.root.position.set(1.1, 0.15, -1.5);
            applyBodyPose(mia.rig, "laugh", t, 0);
            applyBodyPose(friend1.rig, "laugh", t, 0.6);
            applyBodyPose(friend2.rig, "laugh", t, 1.2);
            updateBlenderHDFace(mia.face, t, "laugh", null, 21, false, false, sid === 21, { eyeStyle: "cinema_brown" });
            updateBlenderHDFace(friend1.face, t, "smile", null, 22, false, false, false, { eyeStyle: "cinema_blue" });
            updateBlenderHDFace(friend2.face, t, "glee", null, 23, false, false, false, { eyeStyle: "cinema_emerald" });
            cam.fov = sid === 22 ? 38 : 48;
            cam.position.set(0, 1.6, sid === 22 ? 0.55 - u * 0.25 : 2.8);
            cam.lookAt(0, 1.45, -1.5);
          } else if (sid === 23) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(0, 0, 2.2);
            applyBodyPose(noah.rig, "idle", t, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, "smile", noahSpeaking ? activeWord : null, 23, false, true, false, { eyeStyle: "cinema_brown", browMode: "worried" });
            cam.fov = 38;
            cam.position.set(0.35, 1.7, 4.1 - u * 0.25);
            cam.lookAt(0, 1.65, 2.2);
          } else if (sid === 24 || sid === 25) {
            phoneGroup.visible = true;
            phoneGroup.position.set(0, 1.3, 0);
            updatePhoneScreen(sid === 24 ? "typing" : "hover_dim");
            cam.fov = 36;
            cam.position.set(0, 1.4, 1.32);
            cam.lookAt(0, 1.3, 0);
          } else if (sid === 27) {
            planeGroup.position.set(7 - u * 14, 13.5, -16);
            redBeacon.visible = Math.floor(t * 4) % 2 === 0;
            whiteBeacon.visible = Math.floor(t * 2.5) % 2 === 0;
            cam.fov = 52;
            cam.position.set(0, 11.2 - u * 6.0, 7.5);
            cam.lookAt(0, 8.2 - u * 4.8, -12);
          } else if (sid === 28 || sid === 29) {
            mia.rig.root.visible = true;
            mia.rig.root.position.set(0, 0.2, -1.1);
            applyBodyPose(mia.rig, "sit", t, 0);
            updateBlenderHDFace(mia.face, t, sid === 28 ? "surprise" : "smile", null, sid, false, sid === 29, false, { eyeStyle: "cinema_brown" });
            cam.fov = sid === 29 ? 38 : 46;
            cam.position.set(0.15, 1.55, (sid === 29 ? 0.65 : 1.7) - u * 0.25);
            cam.lookAt(0, 1.45, -1.1);
          } else if (sid === 30 || sid === 34) {
            if (sid === 30) updateClockScreen("11:12", "#fbbf24");
            phoneGroup.visible = true;
            phoneGroup.position.set(0, 0.8, -1.8);
            phoneGroup.rotation.x = -Math.PI * 0.35;
            updatePhoneScreen(sid === 30 ? "reply" : "none");
            cam.fov = 38;
            cam.position.set(0, 1.55, -0.4);
            cam.lookAt(0, 0.85, -1.8);
          } else if (sid === 31 || sid === 32 || sid === 33) {
            noah.rig.root.visible = true;
            noah.rig.root.position.set(0, 0, -0.5);
            if (sid === 32) updateClockScreen("11:11", "#38bdf8");
            applyBodyPose(noah.rig, "idle", t, 0, noahSpeaking);
            updateBlenderHDFace(noah.face, t, sid === 31 ? "smile" : "friendly", noahSpeaking ? activeWord : null, sid, false, sid === 31, false, { eyeStyle: "cinema_brown" });
            cam.fov = sid === 32 ? 48 : 38;
            cam.position.set(0.1, 1.68, (sid === 32 ? 2.2 : 1.25) - u * 0.2);
            cam.lookAt(0, 1.62, -0.5);
          } else if (sid === 35) {
            planeGroup.position.set(-4 + u * 8, 12.0, -14);
            cam.fov = 54;
            cam.position.set(0, 3.0 + u * 9.0, 2.0 + u * 5.0);
            cam.lookAt(0, 0.5, -2.0);
          }

          cam.updateProjectionMatrix();
          return { shot, blurPx: shot.motionBlur ? 1.6 : 0.0 };
        };

        stateRef.current = { scene, cam, update };
        if (!disposed) {
          setWords(wList);
          setReadyV((v) => v + 1);
        }
        continueRender(h);
      } catch (err) {
        console.error("Ep1111UnsentMessage init failed:", err);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      lookRef.current?.dispose();
      renderer.dispose();
    };
  }, [width, height, fps, durationInFrames, wordsFile]);

  const t = frame / fps;
  const activeWord = useMemo(
    () => words.find((w) => t >= w.start && t <= w.end) ?? null,
    [words, t],
  );
  const currentShot = getShot(t);

  useLayoutEffect(() => {
    const st = stateRef.current;
    const out = outRef.current;
    const glCanvas = glCanvasRef.current;
    if (!st || !out || !glCanvas || readyV === 0) return;
    const { shot, blurPx } = st.update(t, frame, activeWord);
    const ctx = out.getContext("2d");
    if (!ctx) return;

    if (shot.place === "black_card") {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, out.width, out.height);
      return;
    }

    lookRef.current?.render();
    ctx.save();
    ctx.filter = blurPx > 0 ? `blur(${blurPx}px) saturate(1.25) brightness(1.40)` : "saturate(1.25) brightness(1.40)";
    ctx.drawImage(glCanvas, 0, 0, out.width, out.height);
    ctx.restore();

    // Seeded deterministic film grain overlay (zero random per-run variance)
    const grain = grainTileRef.current;
    if (grain) {
      const gx = (frame * 73) % 128;
      const gy = (frame * 41) % 128;
      const pat = ctx.createPattern(grain, "repeat");
      if (pat) {
        ctx.save();
        ctx.translate(-gx, -gy);
        ctx.fillStyle = pat;
        ctx.fillRect(gx, gy, out.width, out.height);
        ctx.restore();
      }
    }

    // Fade to black at end of Shot 35
    if (shot.id === 35) {
      const fade = smooth01(t, shot.end - 0.8, shot.end);
      if (fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${fade.toFixed(3)})`;
        ctx.fillRect(0, 0, out.width, out.height);
      }
    }
  }, [t, frame, activeWord, readyV]);

  const outlineHex = getOutlineHex(currentShot.id);
  const isWhiteOutline = outlineHex === "#FFFFFF";

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      {currentShot.place === "black_card" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Fredoka', 'Nunito Black', 'Arial Rounded MT Bold', 'SF Pro Rounded', sans-serif",
              fontWeight: 900,
              fontSize: 96,
              color: "#FFFFFF",
              letterSpacing: "0.04em",
            }}
          >
            PART 2?
          </span>
        </div>
      ) : null}
      {showCaptions && activeWord && currentShot.place !== "black_card" ? (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            top: "78%",
            transform: "translateY(-50%)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Fredoka', 'Nunito Black', 'Arial Rounded MT Bold', 'SF Pro Rounded', sans-serif",
              fontWeight: 900,
              fontSize: 64,
              lineHeight: 1.0,
              fontStyle: activeWord.italic ? "italic" : "normal",
              color: isWhiteOutline ? "#0F172A" : "#FFFFFF",
              paintOrder: "stroke fill",
              WebkitTextStroke: `11px ${outlineHex}`,
              textShadow: "0 6px 18px rgba(0,0,0,0.65)",
            }}
          >
            {activeWord.word.toLowerCase()}
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
