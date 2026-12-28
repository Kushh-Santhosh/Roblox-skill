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
import { createInteractionCoordinator } from "./animation/interactions";
import { createCameraController, type CameraPoseState } from "./animation/camera";
import {
  createIntelligentDirector,
  type DirectingDecision,
  type DirectingPlan,
} from "./animation/directing";

/**
 * Isolated Phase 5D Intelligent Directing Demo (`0.00 -> 19.50s`, `585 frames @ 30fps`):
 * Driven 100% automatically by `createIntelligentDirector()` reading Phase 4 interactions,
 * dialogue events, emotions, and story beats—zero manual camera positions or cuts!
 */
export const IntelligentDirectingDemo: React.FC = () => {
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
    plan: DirectingPlan;
    update: (t: number) => {
      pose: CameraPoseState;
      decision: DirectingDecision | null;
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init IntelligentDirectingDemo");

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
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.68, envIntensity: 0.72, skyYawRad: 0.5 });

        const envRoot = new THREE.Group();
        envRoot.name = "DirectingSceneRoot";

        const floor = new THREE.Mesh(
          new THREE.BoxGeometry(30.0, 0.2, 30.0),
          makePhysicalSurfaceMat(cobblePbr, "satin", "#d4c3ae"),
        );
        floor.name = "PlazaGround";
        floor.userData.physicsRole = "floor";
        floor.position.set(0.0, -0.1, 0.0);
        floor.receiveShadow = true;

        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(20.0, 3.8, 0.3),
          makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#e4dac7"),
        );
        wall.name = "PlazaBackWall";
        wall.userData.physicsRole = "ignore";
        wall.position.set(0.0, 1.9, -6.5);
        wall.castShadow = true;
        wall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "PlazaSofa";
        sofa.userData.physicsRole = "ignore";
        sofa.position.set(-4.0, 0.0, -5.0);
        sofa.rotation.y = 0.25;

        envRoot.add(floor, wall, sofa);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahDirActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenDirActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.2 });
        const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue", blinkSeed: 0.9 });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 20.0, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 20.0, layer: 1, priority: 1 });

        const bake = await createScenePhysicsBake({
          duration: 19.5,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.05, 0.0, 0.15],
              startYaw: 1.38,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 13.8) return { targetXZ: [-1.05, 0.15], speed: 1.0, faceYaw: 1.38 };
                // Step smoothly into lateral shoulder-staggered embrace alignment
                return { targetXZ: [-0.25, 0.22], speed: 1.15, faceYaw: Math.PI * 0.5 };
              },
            },
            {
              id: "ben",
              startPos: [1.35, 0.0, -0.35],
              startYaw: -1.42,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 11.2) return { targetXZ: [1.35, -0.35], speed: 1.0, faceYaw: -1.42 };
                if (t < 13.8) return { targetXZ: [0.35, -0.05], speed: 1.15, faceYaw: -Math.PI * 0.5 };
                return { targetXZ: [0.35, -0.05], speed: 1.0, faceYaw: -Math.PI * 0.5 };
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

        // Phase 4F Character Interactions aligned cleanly with narrative beats
        const coordinator = createInteractionCoordinator()
          .registerActor({
            id: "noah",
            rig: noah.rig,
            animCtl: noahCtl,
            emotionCtl: noahEmo,
            facialCtl: noahFace,
            getSample: (t) => bake.sampleActor("noah", t),
          })
          .registerActor({
            id: "ben",
            rig: ben.rig,
            animCtl: benCtl,
            emotionCtl: benEmo,
            facialCtl: benFace,
            getSample: (t) => bake.sampleActor("ben", t),
          });

        coordinator
          // 1. Casual greeting -> Tense realization (`2.20..7.80s`)
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 2.2,
            duration: 5.5,
            dialogue: "Wait Ben I need to tell you what really happened yesterday",
            talkStyle: "explaining",
            speakerEmotion: "nervous",
            listenerEmotion: "surprised",
            listenerFace: "surprise",
            listenerPosture: "arms_crossed",
            listenerNods: true,
          })
          // 2. Emotional confession (`7.80..11.10s`)
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 7.8,
            duration: 3.3,
            dialogue: "I thought I had lost everything and nobody cared",
            talkStyle: "pleading",
            speakerEmotion: "sad",
            speakerFace: "sad",
            listenerEmotion: "sad",
          })
          // 3. Ben approaches & offers comfort hug (`11.20..16.80s`)
          .scheduleApproachAndReact({
            approacherId: "ben",
            reactorId: "noah",
            start: 11.2,
            duration: 2.6,
            reactAt: 12.1,
            reactionType: "look_only",
            reactorEmotion: "sad",
            approacherDialogue: "I'm right here.",
          })
          .scheduleComfortHug({
            comforterId: "ben",
            recipientId: "noah",
            start: 13.8,
            duration: 2.9,
            recipientEmotionBefore: "sad",
            recipientEmotionDuring: "happy",
            comforterEmotion: "happy",
            comforterDialogue: "You're never alone.",
            recipientDialogue: "Thank you Ben.",
          });

        noahEmo.addEmotion({ emotion: "happy", intensity: 0.65, start: 16.8, fadeDuration: 0.4 });
        benEmo.addEmotion({ emotion: "happy", intensity: 0.65, start: 16.8, fadeDuration: 0.4 });
        noahFace.syncWithEmotionController(noahEmo);
        benFace.syncWithEmotionController(benEmo);

        // Phase 5D Intelligent Director compiles the entire camera sequence automatically!
        const director = createIntelligentDirector({
          aspect: { width, height },
          settings: {
            minimumShotDuration: 1.2,
            maximumShotDuration: 4.5,
            defaultTransitionDuration: 0.42,
            reactionShotThreshold: 0.55,
            emotionalCloseUpThreshold: 0.68,
            enableListenerReactions: true,
            enableEmotionAwareDirecting: true,
            enableActionAwareDirecting: true,
          },
        });

        const camCtl = createCameraController();
        const plan = director.compileAndRegister(camCtl, {
          sceneDuration: 19.5,
          characters: [
            {
              id: "noah",
              role: "protagonist",
              rig: noah.rig,
              emotionCtl: noahEmo,
              facialCtl: noahFace,
              getSample: (t) => bake.sampleActor("noah", t),
            },
            {
              id: "ben",
              role: "partner",
              rig: ben.rig,
              emotionCtl: benEmo,
              facialCtl: benFace,
              getSample: (t) => bake.sampleActor("ben", t),
            },
          ],
          storyBeats: [
            {
              id: "beat_establish",
              kind: "establishing",
              start: 0.0,
              end: 2.2,
              primaryCharacterId: "noah",
              secondaryCharacterId: "ben",
            },
            {
              id: "beat_emotional_reveal",
              kind: "emotional_reveal",
              start: 7.8,
              end: 11.2,
              primaryCharacterId: "noah",
              secondaryCharacterId: "ben",
              emotionalIntensity: 0.86,
            },
            {
              id: "beat_resolution",
              kind: "resolution",
              start: 16.8,
              end: 19.5,
              primaryCharacterId: "noah",
              secondaryCharacterId: "ben",
            },
          ],
          dialogue: [
            {
              id: "dlg_noah_explain",
              start: 2.2,
              end: 7.8,
              speakerId: "noah",
              listenerId: "ben",
              text: "Wait Ben, I need to tell you what really happened yesterday.",
              tone: "tense",
              emotion: "nervous",
              emotionIntensity: 0.55,
              importance: 0.65,
              preferShot: "speaker_cu",
              listenerReaction: {
                at: 5.9,
                duration: 1.8,
                emotion: "surprised",
                intensity: 0.88,
                importance: 0.90,
              },
            },
            {
              id: "dlg_noah_confess",
              start: 7.8,
              end: 11.2,
              speakerId: "noah",
              listenerId: "ben",
              text: "I thought I had lost everything and nobody cared.",
              tone: "emotional",
              emotion: "sad",
              emotionIntensity: 0.86,
              importance: 0.88,
            },
          ],
          interactions: [
            {
              id: "act_ben_approach",
              kind: "approach",
              actorId: "ben",
              targetId: "noah",
              start: 11.2,
              end: 13.8,
              importance: 0.78,
            },
            {
              id: "act_comfort_hug",
              kind: "hug",
              actorId: "ben",
              targetId: "noah",
              start: 13.8,
              end: 16.8,
              emotion: "happy",
              intensity: 0.75,
              importance: 0.86,
            },
          ],
        });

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
          const decision = plan.inspectAt(t);

          return {
            pose: evalRes.pose,
            decision,
            noah: sNoah,
            ben: sBen,
          };
        };

        if (!disposed) {
          stateRef.current = { scene, cam, plan, update };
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
      const dec = info.decision;
      const p = info.pose;
      hudRef.current.innerHTML = dec
        ? `
          <div style="color:#ffd84a;font-weight:700">[${dec.start.toFixed(1)}..${dec.end.toFixed(1)}s] ${dec.shotType.toUpperCase()} -> ${dec.primarySubjectId}${dec.secondarySubjectId ? `/${dec.secondarySubjectId}` : ""} (${width}x${height})</div>
          <div>${dec.reason}</div>
          <div>src=${dec.triggerSource} mov=${dec.movementFlavor} emo=${dec.emotion}(${dec.emotionIntensity.toFixed(2)}) fov=${p.fov.toFixed(1)}°</div>
        `
        : `<div>t=${t.toFixed(2)}s</div>`;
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
