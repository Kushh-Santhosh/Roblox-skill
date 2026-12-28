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
import { applyBodyPose, type R15Rig } from "./characterAnim";
import { updateBlenderHDFace, type WordCue } from "./comicFace2D";
import { createAssetVaultV2, spawnV2Actor, type V2ActorInst } from "./reel001Envs";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  type RealismComposerHandle,
} from "./realismEngine";

export type Test1Props = {
  level?: number;
  showCaptions?: boolean;
  audioFile?: string;
  wordsFile?: string;
};

type RawWord = { start: number; end: number; word: string };

const GOLD_WORDS = new Set([
  "TOWN",
  "LIE",
  "HEAVY",
  "BRICK",
  "HEAD",
  "TINY",
  "RED",
  "GIANT",
  "TOWER",
  "SKYSCRAPER",
  "EXCEPT",
  "ME",
]);

function smooth01(t: number, a: number, b: number): number {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function springPop(dt: number): number {
  if (dt <= 0) return 0;
  if (dt >= 0.75) return 1;
  return 1 - Math.exp(-9.5 * dt) * Math.cos(14.0 * dt);
}

function faceYaw(rig: R15Rig, tx: number, tz: number) {
  const dx = tx - rig.root.position.x;
  const dz = tz - rig.root.position.z;
  if (dx * dx + dz * dz > 1e-4) rig.root.rotation.y = Math.atan2(dx, dz);
}

function groundAndPlace(obj: THREE.Object3D, x: number, y: number, z: number, rotY = 0, scale = 1) {
  obj.rotation.y = rotY;
  obj.scale.setScalar(scale);
  obj.position.set(x, 0, z);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (isFinite(box.min.y)) {
    obj.position.y += y - box.min.y;
  }
}

function makeBrickMesh(glossy: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = glossy
    ? new THREE.MeshPhysicalMaterial({
        color: "#c82d26",
        roughness: 0.30,
        metalness: 0.04,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      })
    : new THREE.MeshStandardMaterial({ color: "#b8322a", roughness: 0.75, metalness: 0.0 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.34), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  if (glossy) {
    // Crisp dark mortar band + subtle bevel highlight so bricks read as masonry, not flat blocks
    const rimMat = new THREE.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.55, metalness: 0.04 });
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.028, 0.36), rimMat);
    topBand.position.y = -0.14;
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.18), rimMat);
    recess.position.y = 0.142;
    g.add(topBand, recess);
  }
  return g;
}

function makeBrickTower(count: number, glossy: boolean): THREE.Group {
  const tower = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const b = makeBrickMesh(glossy);
    b.position.y = i * 0.29;
    b.position.x = Math.sin(i * 1.13) * 0.06;
    b.rotation.y = (i % 2 === 0 ? 0.06 : -0.06) + Math.sin(i * 2.1) * 0.04;
    tower.add(b);
  }
  return tower;
}

function buildCaptionChunks(words: WordCue[]): Array<{ start: number; end: number; words: WordCue[] }> {
  const chunks: Array<{ start: number; end: number; words: WordCue[] }> = [];
  let buf: WordCue[] = [];
  const glue = new Set(["the", "of", "with", "and", "to", "a", "an", "in", "on", "like", "your", "over"]);
  const flush = () => {
    if (!buf.length) return;
    chunks.push({ start: buf[0].start, end: buf[buf.length - 1].end, words: buf });
    buf = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (buf.length > 0) {
      const gap = w.start - buf[buf.length - 1].end;
      if (gap > 0.28 || buf.length >= 3) flush();
      else if (buf.length === 2 && glue.has(buf[buf.length - 1].word.toLowerCase().replace(/[^a-z]/g, ""))) {
        // Keep glue word with following word if room
      }
    }
    buf.push(w);
    if (/[.,!?;:]$/.test(w.word)) flush();
  }
  flush();
  return chunks;
}

export const Test1PromiseBricksComposition: React.FC<Test1Props> = ({
  level = 5,
  showCaptions = true,
  audioFile = "test1/scene1_mix.wav",
  wordsFile = "test1/words.json",
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number, activeWord: WordCue | null) => void;
  } | null>(null);
  const [words, setWords] = useState<WordCue[]>([]);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender(`Init Test1PromiseBricks L${level}`);

    const glCanvas = document.createElement("canvas");
    glCanvas.width = width * 2;
    glCanvas.height = height * 2;
    glCanvasRef.current = glCanvas;

    const renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width * 2, height * 2, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = level >= 4 ? THREE.ACESFilmicToneMapping : THREE.LinearToneMapping;
    renderer.toneMappingExposure = level >= 4 ? 1.02 : 1.0;
    renderer.shadowMap.enabled = level >= 1;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer =
      level >= 4
        ? createRealismComposer(renderer, width * 2, height * 2, {
            threshold: 1.44,
            strength: 0.16,
            radius: 0.32,
            dofMaxBlur: 0.0,
          })
        : null;
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        let wList: WordCue[] = [];
        try {
          const res = await fetch(staticFile(wordsFile));
          if (res.ok) {
            const raw = (await res.json()) as { words?: RawWord[] } | RawWord[];
            const arr = Array.isArray(raw) ? raw : raw.words ?? [];
            wList = arr
              .filter((w) => w.start < (durationInFrames / fps) + 0.5)
              .map((w) => ({
                start: w.start,
                end: w.end,
                word: w.word,
                speaker: "noah",
                mood: "friendly",
              }));
          }
        } catch {
          wList = [];
        }

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(52, width / height, 0.1, 220);

        // Level 0 vs Level 1+ sky & lighting
        if (level >= 1) {
          const sky = await loadSkyPresetHDR(baseUrl, renderer, "day_quarry");
          applyCloudSkyToScene(scene, sky, {
            bgIntensity: level >= 4 ? 0.62 : 0.72,
            envIntensity: level >= 3 ? 0.58 : 0.48,
            skyYawRad: 0.9,
          });
        } else {
          scene.background = new THREE.Color("#7fa8d4");
        }

        if (level >= 4) {
          // Gentle depth haze only (keeps crisp day_quarry cumulus clouds without pyramid silhouette)
          scene.fog = new THREE.FogExp2("#adc2d9", 0.011);
        }

        // Lighting rig
        if (level === 0) {
          const amb = new THREE.AmbientLight("#ffffff", 0.95);
          const dir = new THREE.DirectionalLight("#fff7e8", 0.95);
          dir.position.set(6, 12, 8);
          scene.add(amb, dir);
        } else {
          const hemi = new THREE.HemisphereLight("#cfe3ff", "#5c4d3c", 0.65);
          const sunKey = new THREE.DirectionalLight("#fff0d1", 2.35);
          sunKey.position.set(9, 15, 11);
          sunKey.castShadow = true;
          sunKey.shadow.mapSize.set(2048, 2048);
          sunKey.shadow.camera.near = 1;
          sunKey.shadow.camera.far = 48;
          sunKey.shadow.camera.left = -14;
          sunKey.shadow.camera.right = 14;
          sunKey.shadow.camera.top = 14;
          sunKey.shadow.camera.bottom = -14;
          sunKey.shadow.bias = -0.0005;
          const coolFill = new THREE.DirectionalLight("#95c0f5", 0.72);
          coolFill.position.set(-10, 6, 4);
          scene.add(hemi, sunKey, coolFill);

          if (level >= 3) {
            const heroRim = new THREE.DirectionalLight("#ffd9a0", 1.15);
            heroRim.position.set(-4, 6.5, -8);
            scene.add(heroRim);
          }
        }

        // Ground & street layout (neutral container name for collider safety)
        const stage = new THREE.Group();
        stage.name = "TownSquareStage";
        scene.add(stage);

        let roadMat: THREE.Material;
        let walkMat: THREE.Material;
        if (level >= 2) {
          const asphaltPbr = await loadPbrPackV3(baseUrl, "asphalt", 6, 10);
          const cobblePbr = await loadPbrPackV3(baseUrl, "cobble_floor", 4, 12);
          roadMat = makePhysicalSurfaceMat(asphaltPbr, "dull_matte", "#565d68");
          walkMat = makePhysicalSurfaceMat(cobblePbr, "satin", "#9b9081");
        } else {
          roadMat = new THREE.MeshStandardMaterial({ color: "#545b64", roughness: 0.9 });
          walkMat = new THREE.MeshStandardMaterial({ color: "#a49a8d", roughness: 0.85 });
        }

        const road = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 48), roadMat);
        road.position.set(0, -0.1, -6);
        road.receiveShadow = true;
        stage.add(road);

        const walkL = new THREE.Mesh(new THREE.BoxGeometry(5, 0.26, 48), walkMat);
        walkL.position.set(-7.5, -0.06, -6);
        walkL.receiveShadow = true;
        stage.add(walkL);

        const walkR = new THREE.Mesh(new THREE.BoxGeometry(5, 0.26, 48), walkMat);
        walkR.position.set(7.5, -0.06, -6);
        walkR.receiveShadow = true;
        stage.add(walkR);

        // Background architecture (L0-L1 blocky stand-ins, L2+ real grounded town GLBs)
        const vault = await createAssetVaultV2(baseUrl, renderer);
        if (level >= 2) {
          const b1 = await vault.loadGlb("v2/town/house_lemans.glb");
          groundAndPlace(b1, -11.4, 0.0, -9.2, Math.PI / 2, 0.88);
          const b2 = await vault.loadGlb("v2/town/house_autumn.glb");
          groundAndPlace(b2, 11.4, 0.0, -9.5, -Math.PI / 2, 0.88);
          const b3 = await vault.loadGlb("v2/town/house_autumn.glb");
          groundAndPlace(b3, -10.8, 0.0, -21.5, Math.PI / 2, 0.92);
          const b4 = await vault.loadGlb("v2/town/house_lemans.glb");
          groundAndPlace(b4, 10.8, 0.0, -22.0, -Math.PI / 2, 0.92);
          const treeA = await vault.loadGlb("v2/props/prop_tree_a.glb");
          groundAndPlace(treeA, -4.6, 0.05, -14.5, 0.4, 1.0);
          const treeB = await vault.loadGlb("v2/props/prop_tree_b.glb");
          groundAndPlace(treeB, 4.4, 0.05, -16.0, -0.5, 1.05);
          const lampL = await vault.loadGlb("v2/town/vintage_lamp.glb");
          groundAndPlace(lampL, -5.2, 0.05, -3.5, 0, 1.0);
          const lampR = await vault.loadGlb("v2/town/vintage_lamp.glb");
          groundAndPlace(lampR, 5.2, 0.05, -5.5, 0, 1.0);
          const bench = await vault.loadGlb("v2/props/prop_bench.glb");
          groundAndPlace(bench, -5.9, 0.06, -1.6, Math.PI / 2, 1.0);
          stage.add(b1, b2, b3, b4, treeA, treeB, lampL, lampR, bench);

          // Warm practical light on nearby streetlamp
          const pGlow = new THREE.PointLight("#ffd28a", 4.5, 11, 2);
          pGlow.position.set(-5.0, 3.6, -3.5);
          stage.add(pGlow);
        } else {
          const colors = ["#9e6c52", "#6e88a3", "#b8905c", "#7d687d"];
          for (let i = 0; i < 4; i++) {
            const box = new THREE.Mesh(
              new THREE.BoxGeometry(4.5, 6.2 + (i % 2) * 1.4, 7.2),
              new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.8 }),
            );
            box.position.set(i % 2 === 0 ? -8.6 : 8.6, 3.1, -6.5 - Math.floor(i / 2) * 10);
            box.castShadow = true;
            box.receiveShadow = true;
            stage.add(box);
          }
        }

        // Cast (Noah hero + Town Resident with brick tower + clean background walker)
        const noah: V2ActorInst = await spawnV2Actor(scene, vault, "noah_v3", "NoahHero", 11, true);
        const resTower: V2ActorInst = await spawnV2Actor(scene, vault, "town_resident_m", "ResidentTower", 23, true);
        const walkerF: V2ActorInst = await spawnV2Actor(scene, vault, "town_f", "WalkerBG", 37, true);

        noah.rig.root.position.set(-0.72, 0.0, 0.15);
        resTower.rig.root.position.set(1.45, 0.0, -3.5);
        walkerF.rig.root.position.set(-2.35, 0.0, -9.2);

        // Curse bricks (glossy red beveled at level >= 3)
        const singleBrick = makeBrickMesh(level >= 3);
        const brickTower = makeBrickTower(13, level >= 3);
        scene.add(singleBrick, brickTower);

        // Word timing anchors (fallback defaults if words.json empty)
        const findT = (needle: string, fallback: number) => {
          const hit = wList.find((w) => w.word.toLowerCase().replace(/[^a-z]/g, "") === needle);
          return hit ? hit.start : fallback;
        };
        const tBrick1 = findT("brick", 1.9);
        const tTiny = findT("tiny", 2.96);
        const tGiant = findT("giant", 6.94);
        const tExcept = findT("everyone", 10.38);

        const update = (t: number, activeWord: WordCue | null) => {
          // Characters grounded + crisp poses
          noah.rig.root.position.set(-0.72, 0.0, 0.15);
          faceYaw(noah.rig, 0.05, 6.5);

          resTower.rig.root.position.set(1.45, 0.0, -3.5);
          faceYaw(resTower.rig, -0.25, 6.5);

          // Separate one-way Z lane for background walker (>= 2.0m clearance, stays inside corridor)
          const walkZ = -10.5 + (t * 0.72) % 6.0;
          walkerF.rig.root.position.set(-2.15, 0.0, walkZ);
          walkerF.rig.root.rotation.y = 0;

          // Hero animation + expression progression
          let noahMood: "smile" | "shocked" | "nervous" | "friendly" = "smile";
          if (t >= tBrick1 && t < tTiny + 2.0) noahMood = "shocked";
          else if (t >= tGiant - 0.3 && t < tExcept) noahMood = "nervous";
          else if (t >= tExcept) noahMood = "friendly";

          applyBodyPose(noah.rig, t < tGiant ? "idle" : "talk", t, 0.25);
          applyBodyPose(resTower.rig, "idle", t + 1.2, 0.18);
          applyBodyPose(walkerF.rig, "walk", t * 1.1, 0.9);

          if (noah.face) {
            updateBlenderHDFace(noah.face, t, noahMood, activeWord, 0);
          }
          if (resTower.face) {
            updateBlenderHDFace(resTower.face, t + 0.5, "nervous", null, 0);
          }
          if (walkerF.face) {
            updateBlenderHDFace(walkerF.face, t + 1.0, "smile", null, 0);
          }

          // Floating single brick over Noah (visible from early beat with spring pop!)
          const popScale = level >= 5 ? springPop(t - Math.min(0.65, tBrick1 - 0.1)) : t >= 0.3 ? 1 : 0.001;
          const bob = level >= 5 ? Math.sin(t * 3.1) * 0.06 : 0;
          const showSingle = t < tExcept;
          singleBrick.visible = showSingle;
          singleBrick.scale.setScalar(Math.max(0.001, popScale));
          singleBrick.position.set(noah.rig.root.position.x, 2.95 + bob, noah.rig.root.position.z);
          singleBrick.rotation.y = level >= 5 ? Math.sin(t * 1.4) * 0.18 : 0.08;

          // Giant swaying brick tower hovering cleanly above Resident's hair
          const sway = level >= 5 ? Math.sin(t * 1.85) * 0.11 : 0.04;
          brickTower.position.set(resTower.rig.root.position.x, 3.02, resTower.rig.root.position.z);
          brickTower.rotation.z = sway;
          brickTower.rotation.x = level >= 5 ? Math.cos(t * 1.2) * 0.03 : 0;

          // Shot plan (4 balanced, cleanly framed shots anchored to spoken lines)
          const creep = level >= 5 ? t * 0.05 : 0;
          if (t < tTiny - 0.1) {
            // Shot 1: Hero readable immediately (< 1.5 s), brick pops + tower in background
            const u = smooth01(t, 0, tTiny - 0.1);
            cam.fov = 54;
            cam.position.set(-0.22 + u * 0.12, 2.02 - u * 0.05, 6.35 - u * 0.65 - creep * 0.25);
            cam.lookAt(0.08, 1.85, -1.2);
          } else if (t < tGiant - 0.25) {
            // Shot 2: Tighter medium CU on Noah & hovering red brick
            const u = smooth01(t, tTiny - 0.1, tGiant - 0.25);
            cam.fov = 50;
            cam.position.set(-1.32 + u * 0.28, 2.12, 4.15 - u * 0.42);
            cam.lookAt(-0.68, 1.98, 0.15);
          } else if (t < tExcept - 0.05) {
            // Shot 3: Clean low-angle reveal tilting up the swaying brick tower (Noah out of frame left)
            const u = smooth01(t, tGiant - 0.25, tExcept - 0.05);
            cam.fov = 58;
            cam.position.set(1.65 - u * 0.25, 1.45 + u * 0.2, 2.4 - u * 0.35);
            cam.lookAt(1.45, 2.55 + u * 1.55, -3.5);
          } else {
            // Shot 4: Hero smirk — zero bricks!
            const u = smooth01(t, tExcept - 0.05, durationInFrames / fps);
            cam.fov = 49;
            cam.position.set(0.28 - u * 0.18, 1.92, 4.25 - u * 0.45);
            cam.lookAt(-0.72, 1.78, 0.15);
          }
          cam.updateProjectionMatrix();
        };

        stateRef.current = { scene, cam, update };
        if (!disposed) {
          setWords(wList);
          setReadyV((v) => v + 1);
        }
        continueRender(h);
      } catch (err) {
        console.error("Test1PromiseBricks init failed:", err);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      composer?.dispose();
      renderer.dispose();
    };
  }, [width, height, fps, durationInFrames, level, wordsFile]);

  const chunks = useMemo(() => buildCaptionChunks(words), [words]);
  const t = frame / fps;
  const activeWord = useMemo(
    () => words.find((w) => t >= w.start && t <= w.end) ?? null,
    [words, t],
  );
  const activeChunk = useMemo(
    () => chunks.find((c) => t >= c.start - 0.02 && t <= c.end + 0.22) ?? null,
    [chunks, t],
  );

  useLayoutEffect(() => {
    const st = stateRef.current;
    const renderer = rendererRef.current;
    const out = outRef.current;
    const glCanvas = glCanvasRef.current;
    if (!st || !renderer || !out || !glCanvas || readyV === 0) return;
    st.update(t, activeWord);
    const composer = composerRef.current;
    if (composer) {
      composer.render(st.scene, st.cam);
    } else {
      renderer.render(st.scene, st.cam);
    }
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.filter = level >= 4 ? "saturate(1.56) contrast(1.06) brightness(0.96)" : "none";
      ctx.drawImage(glCanvas, 0, 0, out.width, out.height);
      ctx.filter = "none";
    }
  }, [t, activeWord, readyV]);

  // Nudge captions cleanly to 71.5% Y inside Shorts safe zone (away from Noah's face)
  return (
    <AbsoluteFill style={{ backgroundColor: "#141820" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      {showCaptions && activeChunk ? (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "16%",
            top: "69%",
            transform: "translateY(-50%)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            pointerEvents: "none",
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const clean = w.word.replace(/[^A-Za-z0-9']/g, "").toUpperCase();
            const isGold = GOLD_WORDS.has(clean) || (activeWord && activeWord.start === w.start && activeWord.word === w.word);
            return (
              <span
                key={`${w.start}-${idx}`}
                style={{
                  fontFamily: "'Futura', 'Arial Black', 'Impact', sans-serif",
                  fontWeight: 900,
                  fontSize: Math.round(height * 0.036),
                  lineHeight: 1.05,
                  textTransform: "uppercase",
                  color: isGold ? "#FFD84A" : "#FFFFFF",
                  WebkitTextStroke: "3px #0A0C10",
                  textShadow: "3px 4px 0px #0A0C10",
                  letterSpacing: "0.02em",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
