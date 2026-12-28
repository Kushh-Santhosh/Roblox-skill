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
import { updateBlenderHDFace } from "./comicFace2D";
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
import { createWaveAction } from "./animation/actions";
import {
  createEmotionController,
  type EmotionFacialSample,
} from "./animation/emotions";

/**
 * Isolated Phase 4D Emotional Acting Demo (`0.00 -> 14.00s`, `420 frames @ 30fps`):
 * Cycles cleanly through all 8 required full-body + facial emotions (`0..1` intensity & smooth transitions),
 * while demonstrating emotional locomotion (`Happy Walk`) & gesture layering (`Happy Walk + Wave`):
 * 1. Happy (Walk -> Stand bounce) `0.00..1.75s`
 * 2. Sad (Slumped posture, bowed head, watery eyes) `1.75..3.35s`
 * 3. Angry (Tense stance, clenched stance, scowl flush) `3.35..4.95s`
 * 4. Scared (Cowering knees, chest-guard arms, trembling) `4.95..6.55s`
 * 5. Nervous (Fidgeting clasp, darting side glances, sweat) `6.55..8.15s`
 * 6. Surprised (Jolt back, flared arms, wide shocked eyes) `8.15..9.75s`
 * 7. Confused (Curious head tilt, chin-scratch pose) `9.75..11.35s`
 * 8. Embarrassed (Shy turn, neck-rub, cheek blush) `11.35..12.95s`
 * 9. Happy Intensity Blend + Masked Wave `12.95..14.00s`.
 */
export const EmotionalActingDemo: React.FC = () => {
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
      faceState: EmotionFacialSample;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init EmotionalActingDemo");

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
      dofMaxBlur: 0.002,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.66, skyYawRad: 0.55 });

        const envRoot = new THREE.Group();
        envRoot.name = "EmotionsEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b28a");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        mainFloor.name = "EmotionsFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 3.6, 0.28), wallMat);
        backWall.name = "EmotionsBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.1);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "EmotionsSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.15, 0.0, -2.0);
        sofa.scale.setScalar(0.95);

        envRoot.add(mainFloor, backWall, sofa);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Phase 4D Emotion Performance Timeline covering all 8 required emotions
        const noahEmo = createEmotionController()
          .addEmotion({ emotion: "happy", intensity: 0.92, start: 0.0, fadeDuration: 0.25 })
          .addEmotion({ emotion: "sad", intensity: 0.95, start: 1.75, fadeDuration: 0.36 })
          .addEmotion({ emotion: "angry", intensity: 0.95, start: 3.35, fadeDuration: 0.32 })
          .addEmotion({ emotion: "scared", intensity: 0.95, start: 4.95, fadeDuration: 0.30 })
          .addEmotion({ emotion: "nervous", intensity: 0.92, start: 6.55, fadeDuration: 0.34 })
          .addEmotion({ emotion: "surprised", intensity: 1.0, start: 8.15, fadeDuration: 0.22 })
          .addEmotion({ emotion: "confused", intensity: 0.95, start: 9.75, fadeDuration: 0.34 })
          .addEmotion({ emotion: "embarrassed", intensity: 0.95, start: 11.35, fadeDuration: 0.34 })
          .addEmotion({ emotion: "happy", intensity: 1.0, start: 12.95, fadeDuration: 0.32 });

        const benEmo = createEmotionController()
          .addEmotion({ emotion: "happy", intensity: 0.55, start: 0.0, fadeDuration: 0.30 })
          .addEmotion({ emotion: "confused", intensity: 0.75, start: 3.45, fadeDuration: 0.40 })
          .addEmotion({ emotion: "nervous", intensity: 0.65, start: 5.20, fadeDuration: 0.40 })
          .addEmotion({ emotion: "happy", intensity: 0.85, start: 12.80, fadeDuration: 0.40 });

        const bake = await createScenePhysicsBake({
          duration: 14.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.45, 0.0, 0.35],
              startYaw: Math.PI * 0.35,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              getIntent: (t) => {
                // Happy walk into center stage (`0.00..1.15s`), then full-body emotion showcase facing front
                if (t < 1.15) return { targetXZ: [-0.05, 0.35], speed: 1.35, faceYaw: 0.20 };
                return { faceYaw: 0.10 };
              },
            },
            {
              id: "ben",
              startPos: [1.55, 0.0, -1.05],
              startYaw: -0.35,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              getIntent: () => ({ faceYaw: -0.40 }),
            },
          ],
        });

        // Connect Phase 4B locomotion + Phase 4D Emotion Performance + Phase 4C final celebratory wave!
        const noahLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("noah"),
          fps: 30,
          envColliders: envSummary.specs,
        });
        const noahCtl = createCharacterAnimationController().setCustomBaseEvaluator(noahLoco.evaluatePose);
        noahEmo.attachToController(noahCtl, { start: 0, duration: 14.5, layer: 1, priority: 1 });
        noahCtl.addAction(
          createWaveAction({
            id: "happy_final_wave",
            start: 13.05,
            duration: 0.95,
            fadeIn: 0.18,
            fadeOut: 0.18,
            style: "friendly",
            side: "left",
            layer: 2,
            priority: 2,
          }),
        );

        const benLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("ben"),
          fps: 30,
          envColliders: envSummary.specs,
          idleOptions: { phaseOffset: 1.2 },
        });
        const benCtl = createCharacterAnimationController().setCustomBaseEvaluator(benLoco.evaluatePose);
        benEmo.attachToController(benCtl, { start: 0, duration: 14.5, layer: 1, priority: 1 });

        const sun = new THREE.DirectionalLight("#ffd5a2", 2.95);
        sun.position.set(5.2, 8.2, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -8.0;
        sun.shadow.camera.right = 8.0;
        sun.shadow.camera.top = 8.0;
        sun.shadow.camera.bottom = -8.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeacc", "#2a354b", 0.56));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t);
          const sBen = bake.sampleActor("ben", t);
          const faceState = noahEmo.sampleFacialState(t);
          const benFace = benEmo.sampleFacialState(t);

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen.speed, windAmp: 0.02 });
          }

          updateBlenderHDFace(
            noah.face,
            t,
            faceState.mood,
            null,
            noah.seed,
            faceState.sweat,
            faceState.forceTears,
            false,
            {
              eyeStyle: "cinema_brown",
              browMode: faceState.browMode,
              lookX: faceState.lookX,
              lookY: faceState.lookY,
              flushLevel: faceState.flushLevel,
            },
          );
          updateBlenderHDFace(
            ben.face,
            t,
            benFace.mood,
            null,
            ben.seed,
            benFace.sweat,
            benFace.forceTears,
            false,
            {
              eyeStyle: "cinema_blue",
              browMode: benFace.browMode,
              lookX: benFace.lookX,
              lookY: benFace.lookY,
              flushLevel: benFace.flushLevel,
            },
          );

          const nx = sNoah?.pos[0] ?? 0;
          cam.fov = 48;
          cam.position.set(nx + 0.18, 1.78, 4.45);
          cam.lookAt(nx + 0.12, 1.12, 0.10);
          cam.updateProjectionMatrix();

          const phase =
            t < 1.75
              ? "1. Happy (Walk -> Buoyant Bounce)"
              : t < 3.35
                ? "2. Sad (Slump + Bowed Head + Tears)"
                : t < 4.95
                  ? "3. Angry (Square Stance + Tension)"
                  : t < 6.55
                    ? "4. Scared (Cower + Shield + Tremble)"
                    : t < 8.15
                      ? "5. Nervous (Fidget + Side Glance)"
                      : t < 9.75
                        ? "6. Surprised (Startle Jolt + Shock)"
                        : t < 11.35
                          ? "7. Confused (Head Tilt + Chin Scratch)"
                          : t < 12.95
                            ? "8. Embarrassed (Shy Rub + Blush)"
                            : "9. Happy Peak + Masked Wave";

          return { phase, noah: sNoah, faceState };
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
      const f = info.faceState;
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>emotion=${f.emotion} (${(f.intensity * 100).toFixed(0)}%) | mood=${f.mood} | brow=${f.browMode} | blush=${f.flushLevel.toFixed(2)}</div>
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
          fontSize: 15,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
