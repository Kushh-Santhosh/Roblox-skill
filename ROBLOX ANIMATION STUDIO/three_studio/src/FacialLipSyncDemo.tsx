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
import {
  createPointAction,
  createTalkHandsAction,
  createWaveAction,
} from "./animation/actions";
import { createEmotionController } from "./animation/emotions";
import {
  createFacialController,
  type FacialEvaluation,
} from "./animation/facial";

/**
 * Isolated Phase 4E Facial Animation & Lip-Sync Demo (`0.00 -> 14.00s`, `420 frames @ 30fps`):
 * Medium-closeup portrait framing showcasing smooth Phase 4E facial subsystems synchronized with Phases 4A–4D:
 * 1. Co-articulated dialogue lip-sync + 3D world eye target tracking + double blink (`0.00..3.40s`)
 * 2. Smiling -> Laughing crescent eye-squints (`3.40..5.20s`)
 * 3. Surprise -> Fear pupil shrink, worried brows, trembling mouth & sweat (`5.20..7.40s`)
 * 4. Sad -> Crying dialogue with streaming tears & quivering mouth (`7.40..9.60s`)
 * 5. Angry Scowl dialogue with lowered brow slant & cheek flush (`9.60..11.60s`)
 * 6. Confused phrase -> Warm Love Smile + direct camera eye-contact (`11.60..14.00s`).
 */
export const FacialLipSyncDemo: React.FC = () => {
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
      noah: BakedActorSample | null;
      face: FacialEvaluation;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init FacialLipSyncDemo");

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
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.56,
      strength: 0.14,
      radius: 0.30,
      dofMaxBlur: 0.0018,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.66, skyYawRad: 0.5 });

        const envRoot = new THREE.Group();
        envRoot.name = "FacialDemoEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b28a");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        mainFloor.name = "FacialFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 3.6, 0.28), wallMat);
        backWall.name = "FacialBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.1);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "FacialSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.1, 0.0, -1.9);
        sofa.scale.setScalar(0.95);

        envRoot.add(mainFloor, backWall, sofa);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Synchronized Phase 4D Body Emotion + Phase 4E Facial/LipSync/Eye Controller for Noah
        const noahEmo = createEmotionController()
          .addEmotion({ emotion: "happy", intensity: 0.75, start: 0.0, fadeDuration: 0.25 })
          .addEmotion({ emotion: "happy", intensity: 1.0, start: 3.4, fadeDuration: 0.25 })
          .addEmotion({ emotion: "surprised", intensity: 0.95, start: 5.2, fadeDuration: 0.20 })
          .addEmotion({ emotion: "scared", intensity: 0.95, start: 6.2, fadeDuration: 0.25 })
          .addEmotion({ emotion: "sad", intensity: 0.95, start: 7.4, fadeDuration: 0.30 })
          .addEmotion({ emotion: "angry", intensity: 0.95, start: 9.6, fadeDuration: 0.25 })
          .addEmotion({ emotion: "confused", intensity: 0.85, start: 11.6, fadeDuration: 0.28 })
          .addEmotion({ emotion: "happy", intensity: 0.95, start: 12.8, fadeDuration: 0.28 });

        const noahFace = createFacialController({
          speakerId: "noah",
          eyeStyle: "cinema_brown",
          blinkSeed: 0.3,
        });
        noahFace
          .addExpression({ expression: "smiling", intensity: 0.85, start: 0.0, fadeDuration: 0.22 })
          .addExpression({ expression: "laughing", intensity: 1.0, start: 3.4, fadeDuration: 0.22 })
          .addExpression({ expression: "surprise", intensity: 1.0, start: 5.2, fadeDuration: 0.16 })
          .addExpression({ expression: "fear", intensity: 0.95, start: 6.2, fadeDuration: 0.20 })
          .addExpression({ expression: "sad", intensity: 0.90, start: 7.4, fadeDuration: 0.25 })
          .addExpression({ expression: "crying", intensity: 1.0, start: 8.2, fadeDuration: 0.25 })
          .addExpression({ expression: "angry", intensity: 1.0, start: 9.6, fadeDuration: 0.22 })
          .addExpression({ expression: "confused", intensity: 0.92, start: 11.6, fadeDuration: 0.22 })
          .addExpression({ expression: "love", intensity: 1.0, start: 12.8, fadeDuration: 0.28 });

        noahFace.lipSync
          .addSentence("Hello Ben, look over there at what I found!", 0.25, 3.15)
          .addSentence("I thought you were gone forever...", 7.65, 9.40)
          .addSentence("Stop right there now!", 9.85, 11.35)
          .addSentence("Wait... really? Thank you!", 11.75, 13.70);

        noahFace.eyes
          .setSaccadeAmplitude(0.05)
          // Look right toward Ben in background (`0.0..1.4s`), then left toward pointed spot (`1.5..3.2s`), then camera (`3.3..14.0s`)
          .lookAtWorld([1.35, 1.75, -0.75], 0.0, 1.45, 0.95)
          .lookAtWorld([-2.1, 1.65, 1.4], 1.45, 3.25, 0.95)
          .lookAtWorld([0.05, 1.74, 2.75], 3.25, 14.0, 0.90)
          .scheduleBlink({ at: 1.85, double: true })
          .scheduleBlink({ at: 13.05, duration: 0.22 });

        const benFace = createFacialController({
          speakerId: "ben",
          eyeStyle: "cinema_blue",
          blinkSeed: 1.1,
        });
        benFace
          .addExpression({ expression: "smiling", intensity: 0.75, start: 0.0 })
          .addExpression({ expression: "surprise", intensity: 0.80, start: 5.3 })
          .addExpression({ expression: "smiling", intensity: 0.90, start: 12.5 });
        benFace.eyes.lookAtWorld([-0.15, 1.45, 0.2], 0.0, 14.0, 0.85);

        const bake = await createScenePhysicsBake({
          duration: 14.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-0.08, 0.0, 0.25],
              startYaw: 0.08,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              getIntent: () => ({ faceYaw: 0.05 }),
            },
            {
              id: "ben",
              startPos: [1.35, 0.0, -0.95],
              startYaw: -0.45,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              getIntent: () => ({ faceYaw: -0.45 }),
            },
          ],
        });

        const noahLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("noah"),
          fps: 30,
          envColliders: envSummary.specs,
        });
        const noahCtl = createCharacterAnimationController().setCustomBaseEvaluator(noahLoco.evaluatePose);
        noahEmo.attachToController(noahCtl, { start: 0, duration: 14.5, layer: 1, priority: 1 });
        noahCtl
          .addAction(createTalkHandsAction({ id: "talk_1", start: 0.25, duration: 1.45, style: "explaining", layer: 2, priority: 2 }))
          .addAction(createPointAction({ id: "pt_left", start: 1.75, duration: 1.40, direction: "forward_right", side: "right", layer: 2, priority: 2 }))
          .addAction(createWaveAction({ id: "wave_end", start: 12.90, duration: 1.05, style: "subtle", side: "left", layer: 2, priority: 2 }));

        const benLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("ben"),
          fps: 30,
          envColliders: envSummary.specs,
          idleOptions: { phaseOffset: 1.1 },
        });
        const benCtl = createCharacterAnimationController().setCustomBaseEvaluator(benLoco.evaluatePose);

        const sun = new THREE.DirectionalLight("#ffd5a2", 2.95);
        sun.position.set(4.5, 7.6, 6.8);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -7.0;
        sun.shadow.camera.right = 7.0;
        sun.shadow.camera.top = 7.0;
        sun.shadow.camera.bottom = -7.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 26;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeed4", "#2b364d", 0.62));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t);
          const sBen = bake.sampleActor("ben", t);

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: 0, windAmp: 0.018 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: 0, windAmp: 0.018 });
          }

          const face = noahFace.applyToFaceRig(noah.face, t, {
            rig: noah.rig,
            physicsSample: sNoah ?? undefined,
          });
          benFace.applyToFaceRig(ben.face, t, {
            rig: ben.rig,
            physicsSample: sBen ?? undefined,
          });

          // Portrait framing clearly revealing hair/brows/eyes/mouth & upper shoulders cleanly below HUD
          const nx = sNoah?.pos[0] ?? -0.08;
          cam.fov = 40;
          cam.position.set(nx + 0.06, 1.72, 3.10);
          cam.lookAt(nx + 0.02, 1.62, 0.25);
          cam.updateProjectionMatrix();

          const phase =
            t < 3.40
              ? "1. Lip-Sync + 3D Eye Track + Double Blink"
              : t < 5.20
                ? "2. Smiling -> Laughing Crescent Squints"
                : t < 7.40
                  ? "3. Surprise -> Fear Tremble & Sweat"
                  : t < 9.60
                    ? "4. Sad -> Crying Tears + Lip-Sync"
                    : t < 11.60
                      ? "5. Angry Scowl + Flush Dialogue"
                      : "6. Confused -> Warm Love Gaze";

          return { phase, noah: sNoah, face };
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
      const f = info.face;
      const wordStr = f.activeWord ? `"${f.activeWord.word}"` : "(silent)";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>exp=${f.expression} | viseme=${f.viseme} ${wordStr} | open=${f.mouthShape.openness.toFixed(2)} | look=(${(f.cinema.lookX ?? 0).toFixed(2)},${(f.cinema.lookY ?? 0).toFixed(2)}) | blink=${f.blinkAmount.toFixed(2)}</div>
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
          top: 24,
          left: 24,
          right: 24,
          padding: "12px 16px",
          borderRadius: 12,
          background: "rgba(10, 14, 22, 0.80)",
          border: "1px solid rgba(255,255,255,0.18)",
          color: "#f4f6fa",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 14,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
