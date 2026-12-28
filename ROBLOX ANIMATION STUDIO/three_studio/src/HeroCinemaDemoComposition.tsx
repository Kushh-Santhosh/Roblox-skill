import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createAssetVaultV2, spawnV2Actor } from "./reel001Envs";
import { applyBodyPose } from "./characterAnim";
import { updateBlenderHDFace, type WordCue } from "./comicFace2D";
import {
  applyCloudSkyToScene,
  applyMemoryGhostStyle,
  createRealismComposer,
  createVolumetricGoldenHourRig,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  type RealismComposerHandle,
} from "./realismEngine";
import { applySecondaryHairAndHeadSpring, createRapierTimelineBake } from "./physicsRig";

function smooth01(t: number, a: number, b: number) {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

const DEMO_WORDS: WordCue[] = [
  { word: "Wait", start: 0.4, end: 0.9, speaker: "boy", mood: "huh" },
  { word: "Mom,", start: 0.9, end: 1.35, speaker: "boy", mood: "nervous" },
  { word: "it", start: 1.4, end: 1.65, speaker: "boy", mood: "nervous" },
  { word: "was", start: 1.65, end: 1.95, speaker: "boy", mood: "sad" },
  { word: "for", start: 1.95, end: 2.25, speaker: "boy", mood: "sad" },
  { word: "him.", start: 2.25, end: 2.75, speaker: "boy", mood: "sad" },
  { word: "No,", start: 3.1, end: 3.55, speaker: "mom", mood: "shocked" },
  { word: "Noah...", start: 3.6, end: 4.25, speaker: "mom", mood: "crying" },
  { word: "promise", start: 4.3, end: 4.85, speaker: "mom", mood: "sad" },
  { word: "me.", start: 4.85, end: 5.45, speaker: "mom", mood: "crying" },
];

/**
 * HeroCinemaDemo — 10-Second Reference-Style Character, Living Interior & Physics Showcase (`300 frames @ 30fps`):
 * Features Blender `cinema_boy` + `cinema_mom` (Poly Haven 2K knit fleece & denim PBR), luminous painted
 * anime/Roblox 2D eyes + moving eyebrows + lip-sync + under-eye bruise, golden memory ghost,
 * `BokehPass` shallow depth-of-field, all 5 new Poly Haven 3D interior models, and Rapier 3D prop physics!
 */
export const HeroCinemaDemoComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number) => void;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init HeroCinemaDemo");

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
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      strength: 0.16,
      radius: 0.38,
      threshold: 1.62,
      dofMaxBlur: 0.008,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const vault = await createAssetVaultV2(baseUrl, renderer);
        const scene = new THREE.Scene();

        const sky = await loadSkyPresetHDR(baseUrl, renderer, "sunset_fire");
        applyCloudSkyToScene(scene, sky, {
          bgIntensity: 0.65,
          envIntensity: 0.55,
          skyYawRad: 0.35,
          skyPitchRad: -0.04,
        });
        scene.fog = new THREE.FogExp2("#e49d6a", 0.008);

        // Load newly converted Poly Haven 2K PBR interior packs!
        const [woodPbr, wallPbr, carpetPbr, brickPbr] = await Promise.all([
          loadPbrPackV3(baseUrl, "wood_floor", 4, 4),
          loadPbrPackV3(baseUrl, "painted_concrete", 3, 2),
          loadPbrPackV3(baseUrl, "dirty_carpet", 2, 2),
          loadPbrPackV3(baseUrl, "brick", 4, 3),
        ]);

        // Cozy Living Room Architecture w/ wide sunset picture window
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(11, 10),
          makePhysicalSurfaceMat(woodPbr, "satin", "#9d7652"),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        const rug = new THREE.Mesh(
          new THREE.BoxGeometry(4.8, 0.03, 3.6),
          makePhysicalSurfaceMat(carpetPbr, "dull_matte", "#8e4d42"),
        );
        rug.position.set(0, 0.015, -0.4);
        rug.receiveShadow = true;
        scene.add(rug);

        const wallMat = makePhysicalSurfaceMat(wallPbr, "dull_matte", "#8c9bb0");
        // Back wall split around center glass picture window (`X: -1.6..+1.6, Y: 0.85..3.5`)
        for (const [w, hWall, x, y, z] of [
          [3.9, 4.4, -3.55, 2.2, -3.8],
          [3.9, 4.4, 3.55, 2.2, -3.8],
          [3.4, 0.88, 0, 0.44, -3.8],
          [3.4, 1.0, 0, 3.9, -3.8],
        ] as const) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, hWall, 0.25), wallMat);
          m.position.set(x, y, z);
          m.castShadow = true;
          m.receiveShadow = true;
          scene.add(m);
        }
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.4, 10), wallMat);
        sideL.position.set(-5.4, 2.2, 0.5);
        sideL.receiveShadow = true;
        const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.4, 10), wallMat);
        sideR.position.set(5.4, 2.2, 0.5);
        sideR.receiveShadow = true;
        scene.add(sideL, sideR);

        // Distant sunset city skyline silhouettes visible outside the window!
        const bMat = makePhysicalSurfaceMat(brickPbr, "dull_matte", "#3a2b34");
        for (let i = -3; i <= 3; i++) {
          const bh = 6 + ((i * 7 + 13) % 5) * 1.4;
          const tw = new THREE.Mesh(new THREE.BoxGeometry(3.2, bh, 3.0), bMat);
          tw.position.set(i * 4.1, bh * 0.5 - 1.5, -18 - (Math.abs(i) % 2) * 3.5);
          scene.add(tw);
        }

        // All newly downloaded Poly Haven 3D interior models + lived-in room shelves/frames/lamps!
        const [sofa, armChair, table, teaSet, pot, shelf, deskLamp, standFrame] = await Promise.all([
          vault.loadGlb("v2/props/sofa_03.glb"),
          vault.loadGlb("v2/props/armchair_modern.glb"),
          vault.loadGlb("v2/props/coffee_table_modern.glb"),
          vault.loadGlb("v2/props/tea_set.glb"),
          vault.loadGlb("v2/props/ceramic_pot.glb"),
          vault.loadGlb("v2/props/bookshelf_worn.glb"),
          vault.loadGlb("v2/props/desk_lamp.glb"),
          vault.loadGlb("v2/props/frame_standing.glb"),
        ]);
        sofa.position.set(-2.45, 0.03, -2.15);
        sofa.rotation.y = 0.25;
        sofa.scale.setScalar(1.20);

        armChair.position.set(2.45, 0.03, -2.00);
        armChair.rotation.y = -0.58;
        armChair.scale.setScalar(1.18);

        table.position.set(0.0, 0.03, -1.05);
        table.scale.setScalar(0.95);

        teaSet.position.set(-0.22, 0.56, -1.05);
        teaSet.scale.setScalar(1.05);

        pot.position.set(2.15, 0.03, -3.20);
        pot.scale.setScalar(1.10);

        shelf.position.set(-3.15, 0.03, -3.25);
        shelf.scale.setScalar(1.05);

        deskLamp.position.set(-2.45, 0.85, -3.20);
        deskLamp.scale.setScalar(1.10);

        standFrame.position.set(0.24, 0.56, -1.16);
        standFrame.rotation.y = -0.35;
        standFrame.scale.setScalar(1.05);

        scene.add(sofa, armChair, table, teaSet, pot, shelf, deskLamp, standFrame);

        // Dynamic Rapier 3D prop: small framed story box / booklet knocked off coffee table at t=5.25s!
        const bookProp = new THREE.Mesh(
          new THREE.BoxGeometry(0.30, 0.06, 0.40),
          new THREE.MeshStandardMaterial({ color: "#8c2c2c", roughness: 0.62 }),
        );
        bookProp.castShadow = true;
        scene.add(bookProp);

        const rapierBake = await createRapierTimelineBake({
          duration: 10.5,
          fps: 30,
          floorY: 0.03,
          boxes: [{ pos: [0, 0.27, -1.05], halfExtents: [0.52, 0.27, 0.34] }],
          props: [
            {
              id: "bookDrop",
              halfExtents: [0.15, 0.03, 0.20],
              pos: [0.26, 0.58, -1.00],
              vel: [0.65, 0.55, 0.85],
              angVel: [2.4, 1.4, -3.4],
              activateAt: 5.2,
            },
          ],
        });

        // 1:5 Warm-vs-Cool Cinema Lighting (`lower golden sun angle so bangs shadow forehead only, leaving eyes bright & expressive!`)
        const sun = new THREE.DirectionalLight("#ffbe78", 3.4);
        sun.position.set(2.6, 3.2, 4.8);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -3.2;
        sun.shadow.camera.right = 3.2;
        sun.shadow.camera.top = 3.2;
        sun.shadow.camera.bottom = -3.2;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 16;
        sun.shadow.bias = -0.0004;
        scene.add(sun);

        // Deep cool room fill + crisp rim backlight carving matte hair & cardigan edges!
        scene.add(new THREE.HemisphereLight("#ffebd6", "#162034", 0.42));
        const coolRim = new THREE.DirectionalLight("#7cb0ff", 2.2);
        coolRim.position.set(-2.5, 3.8, -4.5);
        scene.add(coolRim);
        const lampGlow = new THREE.PointLight("#ffaa58", 6.5, 8, 1.6);
        lampGlow.position.set(-2.45, 1.45, -2.95);
        scene.add(lampGlow);

        const shafts = createVolumetricGoldenHourRig([1.2, 3.6, -6.5], [-0.4, 0.8, 0.2], {
          color: "#ffd9a4",
          opacity: 0.045,
          moteCount: 60,
        });
        scene.add(shafts.group);

        // Spawn Reference-style Blender characters + golden Dad memory ghost!
        const [boy, mom, ghost] = await Promise.all([
          spawnV2Actor(scene, vault, "cinema_boy", "CinemaBoy", 1),
          spawnV2Actor(scene, vault, "cinema_mom", "CinemaMom", 3),
          spawnV2Actor(scene, vault, "cinema_boy", "DadMemoryGhost", 7, false),
        ]);
        applyMemoryGhostStyle(ghost.rig.root, 0.36, "#ffd288");
        ghost.rig.root.scale.setScalar(1.06);

        const cam = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);

        const update = (t: number) => {
          shafts.update(t);
          rapierBake.sample("bookDrop", t, bookProp);

          const activeWord = DEMO_WORDS.find((w) => t >= w.start && t <= w.end) ?? null;

          // Position Noah (`left-center`) & Mom (`right-center`) comfortably inside 9:16 frame & clear of table!
          boy.rig.root.position.set(-0.78, 0.03, 0.65);
          boy.rig.root.rotation.y = 0.42;
          mom.rig.root.position.set(0.78, 0.03, 0.45);
          mom.rig.root.rotation.y = -0.46;

          const boyMood =
            t < 1.2 ? "huh" : t < 5.2 ? "sad" : t < 7.6 ? "nervous" : "friendly";
          const momMood =
            t < 2.8 ? "friendly" : t < 5.6 ? "crying" : t < 8.0 ? "sad" : "smile";

          applyBodyPose(boy.rig, t < 5.6 ? "idle" : "cry_stand", t, 0.0, activeWord?.speaker === "boy");
          applyBodyPose(mom.rig, t > 2.8 && t < 5.6 ? "cry_stand" : "idle", t, 0.5, activeWord?.speaker === "mom");
          applySecondaryHairAndHeadSpring(boy.rig.root, t, { impactTime: 5.25, impactPitch: 0.22, windAmp: 0.035 });
          applySecondaryHairAndHeadSpring(mom.rig.root, t, { windAmp: 0.025 });

          // Live painted eyes tracking each other + eyebrows + bruises + tears!
          const glance = Math.sin(t * 1.4) * 0.45;
          updateBlenderHDFace(
            boy.face,
            t,
            boyMood,
            activeWord?.speaker === "boy" ? activeWord : null,
            boy.seed,
            false,
            t > 6.0 && t < 7.8,
            false,
            {
              eyeStyle: "cinema_brown",
              lookX: 0.42 + glance * 0.2,
              lookY: t > 5.0 && t < 6.4 ? 0.35 : -0.05,
              browMode: t > 5.2 && t < 8.0 ? "worried" : "auto",
              bruiseLevel: t > 5.2 ? 0.72 : 0.0,
              flushLevel: 0.28,
            },
          );
          updateBlenderHDFace(
            mom.face,
            t,
            momMood,
            activeWord?.speaker === "mom" ? activeWord : null,
            mom.seed,
            false,
            t > 3.2 && t < 7.4,
            false,
            {
              eyeStyle: "cinema_emerald",
              lookX: -0.45,
              lookY: 0.0,
              browMode: t > 2.8 && t < 7.4 ? "worried" : "hopeful",
              flushLevel: t > 3.0 ? 0.42 : 0.15,
            },
          );

          // Memory Ghost fades in softly behind them between 3.0s and 8.2s!
          const ghostVis = t > 2.9 && t < 8.4;
          ghost.rig.root.visible = ghostVis;
          if (ghostVis) {
            ghost.rig.root.position.set(0.0, 0.03, -1.65);
            ghost.rig.root.rotation.y = 0.04;
            applyBodyPose(ghost.rig, "idle", t, 0.7, false);
          }

          // Reference Part 1 & 2 Cinema Camera Choreography (`ECU Hook -> Foreground OTS -> Reverse OTS -> Insert Clue -> Silent Tear -> Sunset Wide`)
          if (t < 2.4) {
            const u = smooth01(t, 0, 2.4);
            cam.fov = THREE.MathUtils.lerp(36, 42, u);
            cam.position.set(THREE.MathUtils.lerp(-0.38, -0.18, u), THREE.MathUtils.lerp(1.78, 2.02, u), THREE.MathUtils.lerp(1.75, 2.25, u));
            cam.lookAt(-0.76, THREE.MathUtils.lerp(1.80, 1.98, u), 0.65);
            composer.setDepthOfField(1.55, 0.00028, 0.008);
          } else if (t < 3.7) {
            // OTS past Mom's foreground blurred knit shoulder looking cleanly onto Noah!
            const u = smooth01(t, 2.4, 3.7);
            cam.fov = THREE.MathUtils.lerp(40, 36, u);
            cam.position.set(THREE.MathUtils.lerp(0.32, 0.24, u), 2.02, THREE.MathUtils.lerp(1.55, 1.85, u));
            cam.lookAt(-0.76, 1.98, 0.65);
            composer.setDepthOfField(1.65, 0.00030, 0.009);
          } else if (t < 5.0) {
            // Reverse OTS past Noah's dark hoodie shoulder onto Mom's worried arched brows & silver streaks!
            const u = smooth01(t, 3.7, 5.0);
            cam.fov = THREE.MathUtils.lerp(38, 35, u);
            cam.position.set(THREE.MathUtils.lerp(-0.28, -0.20, u), 2.04, THREE.MathUtils.lerp(1.62, 1.90, u));
            cam.lookAt(0.76, 2.00, 0.45);
            composer.setDepthOfField(1.70, 0.00030, 0.009);
          } else if (t < 5.95) {
            // Crisp clue insert onto coffee table (`tea_set + portrait + Rapier tumbling book!`)
            const u = smooth01(t, 5.0, 5.95);
            cam.fov = THREE.MathUtils.lerp(44, 48, u);
            cam.position.set(THREE.MathUtils.lerp(0.05, 0.14, u), THREE.MathUtils.lerp(1.22, 1.10, u), THREE.MathUtils.lerp(-0.12, 0.06, u));
            cam.lookAt(bookProp.position.x, bookProp.position.y + 0.06, bookProp.position.z);
            composer.setDepthOfField(1.05, 0.00028, 0.008);
          } else if (t < 7.4) {
            // Silent micro-reaction hold pushing onto Noah's bruising eye + glistening tear (`NO text clutter!`)
            const u = smooth01(t, 5.95, 7.4);
            cam.fov = THREE.MathUtils.lerp(40, 36, u);
            cam.position.set(THREE.MathUtils.lerp(-0.18, -0.32, u), 2.04, THREE.MathUtils.lerp(2.25, 1.88, u));
            cam.lookAt(-0.76, 2.00, 0.65);
            composer.setDepthOfField(1.55, 0.00028, 0.008);
          } else {
            // Wide sunset window pull-out showing full `Starter_Blocky` proportions + golden memory ghost!
            const u = smooth01(t, 7.4, 10.0);
            cam.fov = THREE.MathUtils.lerp(54, 58, u);
            cam.position.set(THREE.MathUtils.lerp(-0.22, 0.22, u), THREE.MathUtils.lerp(1.90, 1.98, u), THREE.MathUtils.lerp(4.55, 5.05, u));
            cam.lookAt(0.0, 1.48, -0.45);
            composer.setDepthOfField(4.2, 0.00014, 0.004);
          }
        };

        if (!disposed) {
          stateRef.current = { scene, cam, update };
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

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const out = outRef.current;
    if (!st || !composer || !glCanvas || !out) return;
    st.update(frame / fps);
    composer.render(st.scene, st.cam);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, glCanvas.width, glCanvas.height, 0, 0, width, height);
    }
  }, [frame, fps, readyV, width, height]);

  const t = frame / fps;
  const activeWord = DEMO_WORDS.find((w) => t >= w.start && t <= w.end) ?? null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1118" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {activeWord && (
        <div
          style={{
            position: "absolute",
            top: "56%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Montserrat', 'Arial Black', sans-serif",
              fontWeight: 900,
              fontSize: 44,
              color: "#ffd94a",
              textShadow: "0 4px 0 #111, -3px -3px 0 #111, 3px -3px 0 #111, -3px 3px 0 #111, 3px 3px 0 #111, 0 8px 18px rgba(0,0,0,0.65)",
              letterSpacing: 0.6,
            }}
          >
            {activeWord.word}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
