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
import { buildAllReel005Sets } from "./setsReel005";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadSkyPresetHDR,
  type RealismComposerHandle,
} from "./realismEngine";
import { applySecondaryHairAndHeadSpring } from "./physicsRig";

const D2R = Math.PI / 180;

type RawTranscript005 = {
  words?: Array<{ start: number; end: number; word: string }>;
};

const GOLD_WORDS = new Set([
  "GRANDMA",
  "EVERY",
  "GRANDSON",
  "STRANGE",
  "STRAIGHT",
  "NOAH",
]);

function smooth01(t: number, a: number, b: number) {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function faceToward(rig: R15Rig, tx: number, tz: number) {
  const dx = tx - rig.root.position.x;
  const dz = tz - rig.root.position.z;
  if (dx * dx + dz * dz > 0.0001) rig.root.rotation.y = Math.atan2(dx, dz);
}

/**
 * GrandmaScene1V3Demo (`0.00 -> 9.73s`, `292 frames @ 30fps`):
 * Apples-to-apples V3 upgrade of Grandma Video Scene 1:
 * - Authentic Starter_Blocky_Rig V3 cast (`noah_v3`, `grandma_rose_v3`, `ben_v3`) w/ matte messy fringe hair + baked 2K UV clothes
 * - Airbrushed Roblox/anime 2D faces shaded cleanly by directional bang shadows (`MeshStandardMaterial`)
 * - Reference Part 1 & 2 camera rhythm (`Doorframe push-in -> Foreground OTS -> Memory walk -> Silent reaction -> Left wide dolly-in`)
 * - Moody 1:5 warm key vs cool shadow fill + BokehPass shallow DOF + synced Scene 1 VO/SFX + gold captions.
 */
export const GrandmaScene1V3Demo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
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
    const h = delayRender("Init GrandmaScene1V3Demo");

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.00;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.56,
      strength: 0.16,
      radius: 0.34,
      dofMaxBlur: 0.007,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const res = await fetch(staticFile("transcript_words_005.json"));
        const raw = (await res.json()) as RawTranscript005;
        const wList: WordCue[] = (raw.words ?? [])
          .filter((w) => w.start < 10.2)
          .map((w) => ({
            start: w.start,
            end: w.end,
            word: w.word,
            speaker: "noah",
            mood: "friendly",
          }));

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(50, width / height, 0.08, 220);

        const [vault, sunsetWarm, dayMorning] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadSkyPresetHDR(baseUrl, renderer, "day_kloetzle"),
        ]);
        const sets = await buildAllReel005Sets(baseUrl, vault);

        // Add subtle lived-in Poly Haven props cleanly into Grandma's bedroom corners!
        const [shelf, pot, standFrame, teaSet] = await Promise.all([
          vault.loadGlb("v2/props/bookshelf_worn.glb"),
          vault.loadGlb("v2/props/ceramic_pot.glb"),
          vault.loadGlb("v2/props/frame_standing.glb"),
          vault.loadGlb("v2/props/tea_set.glb"),
        ]);
        shelf.position.set(3.85, 0.0, 1.35);
        shelf.rotation.y = -Math.PI * 0.5;
        pot.position.set(3.60, 0.0, -3.20);
        pot.scale.setScalar(0.95);
        standFrame.position.set(-0.62, 0.84, -3.45);
        standFrame.rotation.y = 0.25;
        teaSet.position.set(-0.18, 0.84, -3.30);
        teaSet.scale.setScalar(0.90);
        sets.houseGroup.add(shelf, pot, standFrame, teaSet);

        scene.add(sets.houseGroup, sets.cloudsWarm, sets.cloudsMorning);

        // Moody 1:5 Warm Window Key (`tight shadow frustum so messy bangs cast crisp forehead shadow!`) + Cool Fill + Rim!
        const sun = new THREE.DirectionalLight("#ffc07a", 3.1);
        sun.position.set(5.2, 6.2, 4.5);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const sd = 4.2;
        sun.shadow.camera.left = -sd;
        sun.shadow.camera.right = sd;
        sun.shadow.camera.top = sd;
        sun.shadow.camera.bottom = -sd;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 22;
        sun.shadow.bias = -0.0004;
        const sunTarget = new THREE.Object3D();
        sunTarget.position.set(-0.6, 1.4, -1.5);
        scene.add(sun, sunTarget);
        sun.target = sunTarget;

        const hemi = new THREE.HemisphereLight("#ffe4c8", "#182338", 0.52);
        const rim = new THREE.DirectionalLight("#84b2ff", 1.85);
        rim.position.set(-4.5, 4.5, -6.5);
        scene.add(hemi, rim);

        const [noah, grandma, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahV3", 1.1, true),
          spawnV2Actor(scene, vault, "grandma_rose_v3", "GrandmaV3", 2.3, true),
          spawnV2Actor(scene, vault, "ben_v3", "BenV3", 3.7, true),
        ]);

        let mode = "";
        const setMode = (next: "indoor" | "outdoor") => {
          if (mode === next) return;
          mode = next;
          sets.houseGroup.visible = true;
          if (next === "indoor") {
            applyCloudSkyToScene(scene, sunsetWarm, { bgIntensity: 0.55, envIntensity: 0.42, skyYawRad: 0.5 });
            sets.cloudsWarm.visible = true;
            sets.cloudsMorning.visible = false;
            sun.color.set("#ffbe78");
            sun.intensity = 3.0;
            sun.position.set(4.5, 5.2, 4.5);
            sunTarget.position.set(-0.6, 1.4, -1.2);
            hemi.intensity = 0.50;
            rim.intensity = 1.9;
            sets.bedLampLight.intensity = 3.8;
            sets.roomSoftFill.intensity = 1.6;
          } else {
            applyCloudSkyToScene(scene, dayMorning, { bgIntensity: 0.72, envIntensity: 0.58, skyYawRad: 0.8 });
            sets.cloudsWarm.visible = false;
            sets.cloudsMorning.visible = true;
            sun.color.set("#fff0d4");
            sun.intensity = 3.2;
            sun.position.set(6.5, 9.5, -4.0);
            sunTarget.position.set(1.3, 1.4, -9.6);
            hemi.intensity = 0.88;
            rim.intensity = 1.2;
          }
        };

        const placeActor = (
          inst: V2ActorInst,
          x: number,
          y: number,
          z: number,
          yaw: number,
          pose: Parameters<typeof applyBodyPose>[1],
          t: number,
          mood: Parameters<typeof updateBlenderHDFace>[2],
          eyeStyle: "cinema_brown" | "cinema_emerald" | "cinema_blue",
          word: WordCue | null,
          opts: {
            isSpeak?: boolean;
            lookX?: number;
            lookY?: number;
            browMode?: "auto" | "worried" | "angry" | "hopeful" | "shocked";
            walkSpeed?: number;
          } = {},
        ) => {
          inst.rig.root.visible = true;
          inst.rig.root.position.set(x, y, z);
          inst.rig.root.rotation.y = yaw;
          applyBodyPose(inst.rig, pose, t, inst.seed, opts.isSpeak ?? false);
          applySecondaryHairAndHeadSpring(inst.rig.root, t, { walkSpeed: opts.walkSpeed ?? 0, windAmp: 0.025 });
          updateBlenderHDFace(inst.face, t, mood, word, inst.seed, false, false, false, {
            eyeStyle,
            lookX: opts.lookX ?? 0,
            lookY: opts.lookY ?? 0,
            browMode: opts.browMode ?? "auto",
            flushLevel: 0.25,
          });
        };

        const update = (t: number, activeWord: WordCue | null) => {
          noah.rig.root.visible = false;
          grandma.rig.root.visible = false;
          ben.rig.root.visible = false;
          for (const v of sets.volRigs) v.update(t);
          for (let i = 0; i < sets.outTrees.length; i++) {
            const tr = sets.outTrees[i];
            tr.rotation.z = Math.sin(t * 1.4 + i) * 0.025;
            // Clear foreground/midground trees directly around the outdoor garden path during Shot 2b (`4.30..5.80s`)!
            const inSight = t >= 4.30 && t < 5.80 && Math.abs(tr.position.x - 1.35) < 5.2 && tr.position.z > -17.5;
            tr.visible = !inSight;
          }
          if (sets.clockMin) sets.clockMin.rotation.z = -t * 0.08;

          // SHOT 1 (`0.00 -> 3.30s`): Doorframe entrance push-in -> Foreground OTS past Noah looking at Grandma Rose
          if (t < 3.30) {
            setMode("indoor");
            const doorOpen = smooth01(t, 0.0, 0.78);
            if (sets.doorPivot) sets.doorPivot.rotation.y = -doorOpen * 1.34;
            placeActor(grandma, 1.68, 0.24, -1.52, -2.05, "sit", t, "smile", "cinema_emerald", null, {
              lookX: -0.25,
              browMode: "hopeful",
            });

            if (t < 1.65) {
              const u = smooth01(t, 0.05, 1.65);
              const nx = THREE.MathUtils.lerp(-2.35, -1.18, u);
              const nz = THREE.MathUtils.lerp(-4.35, -1.95, u);
              placeActor(noah, nx, 0.0, nz, 0.85, u > 0.82 ? "idle" : "walk", t, "friendly", "cinema_brown", activeWord, {
                isSpeak: !!activeWord,
                lookX: 0.2,
                walkSpeed: u > 0.82 ? 0 : 1.0,
              });
              faceToward(noah.rig, 1.68, -1.52);
              if (noah.rig.shR) noah.rig.shR.rotation.set(-112 * D2R, 0, Math.sin(t * 10) * 14 * D2R - 18 * D2R);
              // Wide->Medium cinema push-in from near foot of bed framing doorway + Noah waving + Grandma right!
              cam.fov = THREE.MathUtils.lerp(60, 52, u);
              cam.position.set(THREE.MathUtils.lerp(1.25, 0.95, u), THREE.MathUtils.lerp(1.88, 1.76, u), THREE.MathUtils.lerp(2.45, 1.45, u));
              cam.lookAt(THREE.MathUtils.lerp(-0.45, -0.15, u), 1.48, -2.05);
              composer.setDepthOfField(4.2, 0.00014, 0.004);
            } else {
              if (sets.doorPivot) sets.doorPivot.rotation.y = -1.34;
              const u = smooth01(t, 1.65, 3.30);
              placeActor(noah, -1.25, 0.0, -1.85, 1.48, "talk", t, "friendly", "cinema_brown", activeWord, {
                isSpeak: !!activeWord,
              });
              faceToward(noah.rig, 1.68, -1.52);
              if (noah.rig.shR) noah.rig.shR.rotation.set(-54 * D2R, -12 * D2R, Math.sin(t * 8) * 10 * D2R);
              // Authentic Reference OTS past Noah's blurred knit hoodie shoulder onto Grandma Rose smiling gently!
              cam.fov = THREE.MathUtils.lerp(46, 40, u);
              cam.position.set(THREE.MathUtils.lerp(-2.05, -1.85, u), 1.92, THREE.MathUtils.lerp(-0.55, -0.82, u));
              cam.lookAt(1.65, 1.46, -1.52);
              composer.setDepthOfField(3.65, 0.00024, 0.008);
            }

          // SHOT 2 (`3.30 -> 6.60s`): Grandma speaks -> Outdoor walk w/ Ben -> Silent Noah hurt close-up!
          } else if (t < 6.60) {
            const lt = t - 3.30;
            if (lt < 1.05) {
              setMode("indoor");
              const u = smooth01(lt, 0.0, 1.05);
              placeActor(grandma, 1.68, 0.24, -1.52, -2.05, "sit", t, "glee", "cinema_emerald", activeWord, {
                isSpeak: true,
                lookX: 0.25,
                browMode: "hopeful",
              });
              grandma.rig.headJ.rotation.y = 8 * D2R;
              if (grandma.rig.shR) grandma.rig.shR.rotation.set(-72 * D2R, -12 * D2R, -10 * D2R);
              cam.fov = THREE.MathUtils.lerp(46, 40, u);
              cam.position.set(THREE.MathUtils.lerp(-0.65, -0.35, u), 1.62, THREE.MathUtils.lerp(-0.45, -0.68, u));
              cam.lookAt(1.55, 1.48, -1.55);
              composer.setDepthOfField(2.35, 0.00026, 0.008);
            } else if (lt < 2.45) {
              setMode("outdoor");
              const vu = smooth01(lt, 1.05, 2.45);
              const walkZ = THREE.MathUtils.lerp(-10.2, -9.2, vu);
              placeActor(grandma, 0.72, 0.0, walkZ, 0.14, "walk", t, "glee", "cinema_emerald", null, {
                walkSpeed: 1.0,
                lookX: 0.3,
              });
              placeActor(ben, 1.98, 0.0, walkZ + 0.10, -0.16, "walk", t, "glee", "cinema_blue", null, {
                walkSpeed: 1.0,
                lookX: -0.3,
              });
              cam.fov = THREE.MathUtils.lerp(52, 48, vu);
              cam.position.set(1.35, 1.66, THREE.MathUtils.lerp(-4.9, -5.5, vu));
              cam.lookAt(1.35, 1.48, walkZ);
              composer.setDepthOfField(4.3, 0.00022, 0.007);
            } else {
              // Silent micro-reaction hold pushing onto Noah's brow/eyes as hurt sets in!
              setMode("indoor");
              const u = smooth01(lt, 2.45, 3.30);
              const mood = lt < 2.85 ? "huh" : "sad";
              placeActor(noah, -0.95, 0.0, -1.75, 1.48, "idle", t, mood, "cinema_brown", null, {
                lookX: THREE.MathUtils.lerp(0.25, -0.15, u),
                lookY: u * 0.35,
                browMode: "worried",
              });
              faceToward(noah.rig, 1.68, -1.52);
              cam.fov = THREE.MathUtils.lerp(42, 36, u);
              cam.position.set(THREE.MathUtils.lerp(0.85, 0.65, u), 1.82, THREE.MathUtils.lerp(-1.05, -1.18, u));
              cam.lookAt(-0.95, 1.72, -1.75);
              composer.setDepthOfField(1.85, 0.00028, 0.008);
            }

          // SHOT 3 (`6.60 -> 9.70s`): Wide left-side dolly-in showing Grandma looking straight at Noah side-by-side!
          } else {
            setMode("indoor");
            const u = smooth01(t, 6.60, 9.70);
            placeActor(grandma, -3.15, 0.28, -0.35, 0.72, "sit", t, "smile", "cinema_emerald", null, {
              lookX: 0.45,
              browMode: "hopeful",
            });
            grandma.rig.headJ.rotation.y = 46 * D2R;
            placeActor(noah, -2.05, 0.28, -0.45, -0.22, "sit", t, "huh", "cinema_brown", null, {
              lookX: -0.45,
              browMode: "worried",
            });
            noah.rig.headJ.rotation.set(-4 * D2R, -28 * D2R, 0);

            cam.fov = THREE.MathUtils.lerp(66, 58, u);
            cam.position.set(THREE.MathUtils.lerp(1.65, 1.20, u), THREE.MathUtils.lerp(1.88, 1.76, u), THREE.MathUtils.lerp(3.25, 2.85, u));
            cam.lookAt(-2.60, 1.32, -0.42);
            composer.setDepthOfField(5.0, 0.00014, 0.004);
          }
        };

        if (!disposed) {
          stateRef.current = { scene, cam, update };
          setWords(wList);
          setReadyV((v) => v + 1);
          continueRender(h);
        }
      } catch (e) {
        console.error(e);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      composerRef.current?.dispose();
      renderer.dispose();
    };
  }, [width, height]);

  const t = frame / fps;
  const activeWord = useMemo(() => {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (t >= w.start - 0.02 && t <= w.end + 0.06) return w;
    }
    return null;
  }, [words, t]);

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const out = outRef.current;
    if (!st || !composer || !glCanvas || !out || readyV === 0) return;
    st.update(t, activeWord);
    composer.render(st.scene, st.cam);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, glCanvas.width, glCanvas.height, 0, 0, width, height);
    }
  }, [t, activeWord, readyV, width, height]);

  const wordText = activeWord?.word ?? "";
  const gold = GOLD_WORDS.has(wordText.replace(/[^A-Za-z0-9']/g, "").toUpperCase());

  return (
    <AbsoluteFill style={{ backgroundColor: "#06080d" }}>
      <Audio src={staticFile("audio/reel005_audio.m4a")} />
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {wordText && (
        <div
          style={{
            position: "absolute",
            top: "52%",
            left: 0,
            right: 0,
            transform: "translateY(-50%)",
            display: "flex",
            justifyContent: "center",
            padding: "0 36px",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Futura', 'Arial Black', 'Impact', sans-serif",
              fontWeight: 900,
              fontSize: 44,
              lineHeight: 1.08,
              letterSpacing: 0.8,
              textAlign: "center",
              textTransform: "uppercase",
              color: gold ? "#FFD84A" : "#FFFFFF",
              WebkitTextStroke: "2.4px #0b0d12",
              textShadow:
                "0 3px 0 #0b0d12, 0 -2px 0 #0b0d12, 2px 0 0 #0b0d12, -2px 0 0 #0b0d12, 0 7px 18px rgba(0,0,0,0.85)",
              userSelect: "none",
            }}
          >
            {wordText}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
