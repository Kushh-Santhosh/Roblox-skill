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
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  type RealismComposerHandle,
} from "./realismEngine";
import { buildStaticEnvironmentColliders } from "./envColliders";
import {
  applyCharacterPhysicsToRig,
  applySecondaryHairAndHeadSpring,
  createScenePhysicsBake,
  type BakedActorSample,
} from "./physicsRig";
import { createCharacterAnimationController } from "./animation/core/animationController";
import { createLocomotionController } from "./animation/locomotion";
import { createEmotionController } from "./animation/emotions";
import { createFacialController } from "./animation/facial";
import {
  balancedTwoShot,
  characterEntranceShot,
  closeUp,
  createCameraController,
  dutchAngleShot,
  emotionalCloseUp,
  extremeCloseUp,
  extremeWideShot,
  fullShot,
  heroShot,
  highAngleShot,
  mediumCloseUp,
  mediumShot,
  overTheShoulderLeft,
  overTheShoulderRight,
  povShot,
  reactionCloseUp,
  reverseOverTheShoulder,
  speakerCloseUp,
  villainRevealShot,
  wideShot,
  type CameraPoseState,
  type ShotCharacterDescriptor,
} from "./animation/camera";

/**
 * Isolated Phase 5C Cinematic Shot Library Demo (`0.00 -> 27.00s`, `810 frames @ 30fps`):
 * Demonstrates all 18 framing, conversation, and special cinematic shot presets in both
 * 9:16 portrait (`CinematicShotLibraryDemo`) and 16:9 landscape (`CinematicShotLibraryDemoLandscape`).
 */
export const CinematicShotLibraryDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);

  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number) => {
      phase: string;
      pose: CameraPoseState;
      winningShotId: string | null;
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init CinematicShotLibraryDemo");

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
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.56,
      strength: 0.14,
      radius: 0.30,
      dofMaxBlur: 0.0024,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);

        const [vault, sunsetSky, cobblePbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "cobble_floor", 10, 10),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.68, envIntensity: 0.72, skyYawRad: 0.55 });

        const envRoot = new THREE.Group();
        envRoot.name = "ShotLibEnv";

        const floor = new THREE.Mesh(
          new THREE.BoxGeometry(30.0, 0.2, 30.0),
          makePhysicalSurfaceMat(cobblePbr, "satin", "#d4c3ae"),
        );
        floor.name = "PlazaFloor";
        floor.userData.physicsRole = "floor";
        floor.position.set(0.0, -0.1, 0.0);
        floor.receiveShadow = true;

        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(18.0, 3.8, 0.3),
          makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#e4dac7"),
        );
        wall.name = "FarBackdropWall";
        wall.userData.physicsRole = "ignore";
        wall.position.set(0.0, 1.9, -6.5);
        wall.castShadow = true;
        wall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "BackdropSofa";
        sofa.userData.physicsRole = "ignore";
        sofa.position.set(-4.2, 0.0, -5.2);
        sofa.rotation.y = 0.22;

        envRoot.add(floor, wall, sofa);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahShotActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenShotActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.3 });
        const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue", blinkSeed: 1.1 });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 27.5, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 27.5, layer: 1, priority: 1 });
        noahEmo
          .addEmotion({ emotion: "happy", intensity: 0.55, start: 0 })
          .addEmotion({ emotion: "sad", intensity: 0.65, start: 25.4, fadeDuration: 0.3 });
        benEmo
          .addEmotion({ emotion: "happy", intensity: 0.45, start: 0 })
          .addEmotion({ emotion: "surprised", intensity: 0.70, start: 17.15, fadeDuration: 0.2 })
          .addEmotion({ emotion: "angry", intensity: 0.75, start: 22.4, fadeDuration: 0.3 });

        noahFace.syncWithEmotionController(noahEmo);
        benFace.syncWithEmotionController(benEmo);

        const bake = await createScenePhysicsBake({
          duration: 27.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.05, 0.0, 0.20],
              startYaw: 0.22,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                // Face forward cleanly during basic shots (`0..10.5s`) and reveals (`19.5..27.0s`);
                // face Ben during conversation/OTS/POV (`10.5..19.5s`)
                const faceBen = t >= 10.5 && t < 19.5;
                return {
                  targetXZ: [-1.05, 0.20],
                  speed: 1.0,
                  faceYaw: faceBen ? 1.72 : 0.22,
                };
              },
            },
            {
              id: "ben",
              startPos: [1.05, 0.0, -0.35],
              startYaw: -1.32,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                const convoOrPov = t >= 10.5 && t < 19.5;
                return {
                  targetXZ: [1.05, -0.35],
                  speed: 1.0,
                  faceYaw: convoOrPov ? -1.32 : -0.25,
                };
              },
            },
          ],
        });

        const noahLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("noah"),
          fps: 30,
          envColliders: envSummary.specs,
        });
        const benLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("ben"),
          fps: 30,
          envColliders: envSummary.specs,
          idleOptions: { phaseOffset: 1.1 },
        });
        noahCtl.setCustomBaseEvaluator(noahLoco.evaluatePose);
        benCtl.setCustomBaseEvaluator(benLoco.evaluatePose);

        // Character-aware shot descriptors reused cleanly across ALL 18 presets!
        const noahSubj: ShotCharacterDescriptor = {
          id: "noah",
          rig: noah.rig,
          getSample: (t) => bake.sampleActor("noah", t),
        };
        const benSubj: ShotCharacterDescriptor = {
          id: "ben",
          rig: ben.rig,
          getSample: (t) => bake.sampleActor("ben", t),
        };

        const camCtl = createCameraController();
        camCtl.setAspect(width, height);

        const shots = [
          // 1. Extreme Wide Establishing Shot (`0.00..1.50s`)
          extremeWideShot({ id: "01_ews", start: 0.0, duration: 1.5, target: noahSubj, transitionType: "cut" }),
          // 2. Wide Shot (`1.50..3.00s`)
          wideShot({ id: "02_ws", start: 1.5, duration: 1.5, target: noahSubj, transitionDuration: 0.45 }),
          // 3. Full-Body Shot (`3.00..4.50s`)
          fullShot({ id: "03_fs", start: 3.0, duration: 1.5, target: noahSubj, transitionDuration: 0.4 }),
          // 4. Medium Shot (`4.50..6.00s`)
          mediumShot({ id: "04_ms", start: 4.5, duration: 1.5, target: noahSubj, transitionDuration: 0.4 }),
          // 5. Medium Close-Up (`6.00..7.50s`)
          mediumCloseUp({ id: "05_mcu", start: 6.0, duration: 1.5, target: noahSubj, transitionDuration: 0.4 }),
          // 6. Close-Up (`7.50..9.00s`)
          closeUp({ id: "06_cu", start: 7.5, duration: 1.5, target: noahSubj, transitionDuration: 0.4 }),
          // 7. Extreme Close-Up (`9.00..10.50s`)
          extremeCloseUp({ id: "07_ecu", start: 9.0, duration: 1.5, target: noahSubj, transitionDuration: 0.4 }),
          // 8. OTS Left (`10.50..12.00s`)
          overTheShoulderLeft({
            id: "08_ots_left",
            start: 10.5,
            duration: 1.5,
            subject: noahSubj,
            foreground: benSubj,
            transitionDuration: 0.45,
          }),
          // 9. OTS Right (`12.00..13.50s`)
          overTheShoulderRight({
            id: "09_ots_right",
            start: 12.0,
            duration: 1.5,
            subject: noahSubj,
            foreground: benSubj,
            transitionDuration: 0.45,
          }),
          // 10. Reverse OTS Conversation (`13.50..15.00s`)
          reverseOverTheShoulder({
            id: "10_reverse_ots",
            start: 13.5,
            duration: 1.5,
            subject: noahSubj,
            foreground: benSubj,
            side: "right",
            transitionDuration: 0.45,
          }),
          // 11. Balanced Two-Shot (`15.00..16.50s`)
          balancedTwoShot({
            id: "11_two_shot",
            start: 15.0,
            duration: 1.5,
            characters: [noahSubj, benSubj],
            transitionDuration: 0.45,
          }),
          // 12a. Speaker Close-Up (`16.50..17.25s`)
          speakerCloseUp({
            id: "12a_speaker_cu",
            start: 16.5,
            duration: 0.75,
            target: noahSubj,
            partner: benSubj,
            transitionDuration: 0.3,
          }),
          // 12b. Listener Reaction Close-Up (`17.25..18.00s`)
          reactionCloseUp({
            id: "12b_reaction_cu",
            start: 17.25,
            duration: 0.75,
            target: benSubj,
            reactTo: noahSubj,
            transitionDuration: 0.3,
          }),
          // 13. POV Shot (`18.00..19.50s` — Noah's eyes looking directly at Ben)
          povShot({
            id: "13_pov",
            start: 18.0,
            duration: 1.5,
            viewer: noahSubj,
            lookAt: benSubj,
            transitionDuration: 0.35,
          }),
          // 14. Low-Angle Hero Shot (`19.50..21.00s`)
          heroShot({
            id: "14_hero",
            start: 19.5,
            duration: 1.5,
            target: noahSubj,
            intensity: 0.85,
            transitionDuration: 0.4,
          }),
          // 15. High-Angle Shot (`21.00..22.50s`)
          highAngleShot({
            id: "15_high_angle",
            start: 21.0,
            duration: 1.5,
            target: noahSubj,
            intensity: 0.85,
            transitionDuration: 0.4,
          }),
          // 16. Dutch-Angle Shot (`22.50..24.00s`)
          dutchAngleShot({
            id: "16_dutch",
            start: 22.5,
            duration: 1.5,
            target: benSubj,
            intensity: 0.9,
            transitionDuration: 0.35,
          }),
          // 17. Villain Reveal Shot (`24.00..25.50s`)
          villainRevealShot({
            id: "17_villain",
            start: 24.0,
            duration: 1.5,
            target: benSubj,
            intensity: 0.85,
            transitionDuration: 0.4,
          }),
          // 18. Emotional Close-Up (`25.50..27.05s`)
          emotionalCloseUp({
            id: "18_emotional_cu",
            start: 25.5,
            duration: 1.55,
            target: noahSubj,
            intensity: 0.85,
            transitionDuration: 0.45,
          }),
        ];

        camCtl.registerClips(shots);

        // Include unused import cleanly without lint issues if needed for beat expansion
        void characterEntranceShot;

        const sun = new THREE.DirectionalLight("#ffd6a5", 2.95);
        sun.position.set(5.5, 8.8, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -9.0;
        sun.shadow.camera.right = 9.0;
        sun.shadow.camera.top = 9.0;
        sun.shadow.camera.bottom = -9.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffebcc", "#2a354b", 0.58));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t);
          const sBen = bake.sampleActor("ben", t);

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen.speed, windAmp: 0.02 });
          }

          noahFace.applyToFaceRig(noah.face, t, { rig: noah.rig, physicsSample: sNoah ?? undefined });
          benFace.applyToFaceRig(ben.face, t, { rig: ben.rig, physicsSample: sBen ?? undefined });

          const evalRes = camCtl.evaluateAndApply(cam, t, { composer });

          const labels = [
            "1. Extreme Wide Shot (EWS)",
            "2. Wide Shot (WS)",
            "3. Full Shot (FS)",
            "4. Medium Shot (MS)",
            "5. Medium Close-Up (MCU)",
            "6. Close-Up (CU)",
            "7. Extreme Close-Up (ECU)",
            "8. Over-the-Shoulder Left",
            "9. Over-the-Shoulder Right",
            "10. Reverse OTS Conversation",
            "11. Balanced Two-Shot",
            "12. Speaker & Listener Reaction",
            "13. Point-of-View (POV)",
            "14. Low-Angle Hero Shot",
            "15. High-Angle Shot",
            "16. Dutch-Angle Shot",
            "17. Villain Reveal Shot",
            "18. Emotional Close-Up",
          ];
          const idx = Math.min(labels.length - 1, Math.max(0, Math.floor(t / 1.5)));

          return {
            phase: labels[idx],
            pose: evalRes.pose,
            winningShotId: evalRes.debug.winningClipId,
            noah: sNoah,
            ben: sBen,
          };
        };

        if (!disposed) {
          stateRef.current = { scene, cam, update };
          setReadyV((v) => v + 1);
        }
      } catch (e) {
        console.error(e);
      } finally {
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

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const out = outRef.current;
    if (!st || !composer || !glCanvas || !out || readyV === 0) return;

    const info = st.update(t);
    composer.render(st.scene, st.cam);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, glCanvas.width, glCanvas.height, 0, 0, width, height);
    }
    if (hudRef.current) {
      const p = info.pose;
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase} (${width}x${height})</div>
        <div>id=${info.winningShotId ?? "none"} | pos=(${p.position.map((v) => v.toFixed(2)).join(",")})</div>
        <div>tgt=(${p.target.map((v) => v.toFixed(2)).join(",")}) | fov=${p.fov.toFixed(1)}° roll=${p.rollDeg.toFixed(1)}° dof=${p.focusDistance.toFixed(2)}m</div>
      `;
    }
  }, [t, readyV, width, height]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0e16" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      <div
        ref={hudRef}
        style={{
          position: "absolute",
          top: 12,
          left: 16,
          right: 16,
          padding: "7px 12px",
          borderRadius: 8,
          background: "rgba(10, 14, 22, 0.76)",
          border: "1px solid rgba(255,255,255,0.16)",
          color: "#f4f6fa",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 11.5,
          lineHeight: 1.32,
        }}
      />
    </AbsoluteFill>
  );
};
