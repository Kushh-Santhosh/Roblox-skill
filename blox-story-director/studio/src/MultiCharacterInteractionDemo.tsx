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
import { createFacialController, type FacialEvaluation } from "./animation/facial";
import { createInteractionCoordinator } from "./animation/interactions";

/**
 * Isolated Phase 4F Multi-Character Interaction Demo (`0.00 -> 16.00s`, `480 frames @ 30fps`):
 * Integrates ALL Phases 1–4F into one coordinated two-character narrative:
 * 1. Approach & Proximity React (`0.00..2.25s`): Noah walks in while Ben tracks & greets him cleanly.
 * 2. Talk & Listen (`2.25..4.45s`): Noah speaks with hand gestures while Ben crosses arms, tracks eyes & nods.
 * 3. Point & Shared Gaze (`4.45..6.45s`): Noah points to a corner prop; Ben shifts gaze & head to target.
 * 4. Argue & Flinch (`6.45..8.85s`): Heated shove/shout causes Ben to flinch & turn fearful.
 * 5. Fall & Concern (`8.85..12.60s`): Noah collapses into Phase 3 Rapier ragdoll; Ben gasps, looks down & reaches to help.
 * 6. Comfort Hug (`12.60..16.00s`): Noah recovers cleanly; both share a staggered, non-clipping comforting hug.
 */
export const MultiCharacterInteractionDemo: React.FC = () => {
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
      ben: BakedActorSample | null;
      noahFace: FacialEvaluation;
      benFace: FacialEvaluation;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init MultiCharacterInteractionDemo");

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
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, plasterPbr, denimPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.66, skyYawRad: 0.5 });

        const envRoot = new THREE.Group();
        envRoot.name = "InteractionEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b28a");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        mainFloor.name = "InteractionFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 3.6, 0.28), wallMat);
        backWall.name = "InteractionBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "BgSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.35, 0.0, -2.05);
        sofa.scale.setScalar(0.95);

        // Glowing target box on the right-back corner for Point & Look beat
        const crateTargetWorld: [number, number, number] = [1.85, 0.45, -1.75];
        const targetCrate = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.65, 0.65),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#c97a2b"),
        );
        targetCrate.name = "TargetCrate";
        targetCrate.userData.physicsRole = "prop";
        targetCrate.position.set(crateTargetWorld[0], 0.325, crateTargetWorld[2]);
        targetCrate.castShadow = true;
        targetCrate.receiveShadow = true;

        envRoot.add(mainFloor, backWall, sofa, targetCrate);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.25 });
        const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue", blinkSeed: 1.05 });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 16.5, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 16.5, layer: 1, priority: 1 });

        // Bake deterministic physics including Phase 3 fall & recovery trigger on Noah at t=9.05s
        const bake = await createScenePhysicsBake({
          duration: 16.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-2.75, 0.0, 0.32],
              startYaw: Math.PI * 0.42,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              physicsConfig: {
                ragdollMinDuration: 0.75,
                stableHoldDuration: 0.35,
                recoveryDuration: 0.65,
              },
              triggers: [
                { kind: "ragdoll", at: 9.05, initialImpulse: [-1.6, 0.9, 0.25] },
                { kind: "recover", at: 11.45, duration: 0.62 },
              ],
              getIntent: (t) => {
                if (t < 2.25) return { targetXZ: [-0.58, 0.22], speed: 1.45, faceYaw: 1.15 };
                if (t < 8.85) return { targetXZ: [-0.58, 0.22], speed: 1.10, faceYaw: 1.18 };
                if (t < 12.40) return { faceYaw: 1.15 };
                // Step smoothly into lateral shoulder-staggered Comfort Hug after recovery
                return { targetXZ: [-0.04, 0.28], speed: 1.35, faceYaw: Math.PI * 0.5 };
              },
            },
            {
              id: "ben",
              startPos: [0.82, 0.0, 0.05],
              startYaw: -1.15,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 8.95) return { targetXZ: [0.82, 0.05], speed: 1.0, faceYaw: -1.15 };
                // Rush slightly closer with concern when Noah falls (`8.95..12.40s`)
                if (t < 12.40) return { targetXZ: [0.35, 0.05], speed: 1.35, faceYaw: -1.38 };
                // Paired Comfort Hug lateral alignment (`zero face overlap!`)
                return { targetXZ: [0.58, -0.02], speed: 1.15, faceYaw: -Math.PI * 0.5 };
              },
            },
          ],
        });

        // Connect Phase 4B locomotion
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

        // Build Phase 4F Multi-Character Interaction Choreography!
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
          .scheduleApproachAndReact({
            approacherId: "noah",
            reactorId: "ben",
            start: 0.0,
            duration: 2.25,
            triggerDistanceM: 2.35,
            reactionType: "happy_wave",
            reactorEmotion: "happy",
            reactorFace: "smiling",
            approacherDialogue: "Hey Ben!",
            reactorDialogue: "Welcome back!",
          })
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 2.25,
            duration: 2.15,
            dialogue: "Look at what just appeared over there!",
            talkStyle: "explaining",
            speakerEmotion: "happy",
            listenerPosture: "arms_crossed",
            listenerNods: true,
          })
          .schedulePointAndLook({
            pointerId: "noah",
            observerId: "ben",
            start: 4.45,
            duration: 1.95,
            targetWorld: crateTargetWorld,
            dialogue: "Right behind you!",
            observerEmotion: "surprised",
            observerFace: "surprise",
          })
          .scheduleArgueAndFlinch({
            aggressorId: "noah",
            targetId: "ben",
            start: 6.45,
            duration: 2.35,
            flinchAt: 7.45,
            usePush: true,
            aggressorLine: "Why didn't you tell me sooner?!",
            targetReplyLine: "Whoa, stop!",
          })
          .scheduleFallAndConcern({
            victimId: "noah",
            helperId: "ben",
            start: 8.85,
            duration: 3.65,
            // fallAt omitted -> automatically inspects `bake.sampleActor("noah", t)` for Phase 3 ragdoll/fall!
            helperDialogue: "Noah! Are you okay?!",
            victimDialogue: "I slipped...",
          })
          .scheduleComfortHug({
            comforterId: "ben",
            recipientId: "noah",
            start: 12.60,
            duration: 3.20,
            recipientEmotionBefore: "sad",
            recipientEmotionDuring: "happy",
            comforterDialogue: "Glad you're alright!",
            recipientDialogue: "Thanks friend.",
          });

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

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen.speed, windAmp: 0.02 });
          }

          const nFace = noahFace.applyToFaceRig(noah.face, t, {
            rig: noah.rig,
            physicsSample: sNoah ?? undefined,
          });
          const bFace = benFace.applyToFaceRig(ben.face, t, {
            rig: ben.rig,
            physicsSample: sBen ?? undefined,
          });

          const midX = ((sNoah?.pos[0] ?? 0) + (sBen?.pos[0] ?? 0)) * 0.5;
          cam.fov = 48;
          cam.position.set(midX + 0.12, 1.98, 4.95);
          cam.lookAt(midX + 0.12, 0.90, 0.05);
          cam.updateProjectionMatrix();

          const phase =
            t < 2.25
              ? "1. Approach & Proximity Greet"
              : t < 4.45
                ? "2. Talk & Listen + Nod"
                : t < 6.45
                  ? "3. Point & Shared Gaze"
                  : t < 8.85
                    ? "4. Argue & Defensive Flinch"
                    : t < 12.60
                      ? "5. Ragdoll Fall & Witness Concern"
                      : "6. Recovery -> Comfort Hug";

          return { phase, noah: sNoah, ben: sBen, noahFace: nFace, benFace: bFace };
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
    if (hudRef.current && info.noah && info.ben) {
      const nW = info.noahFace.activeWord ? `"${info.noahFace.activeWord.word}"` : "";
      const bW = info.benFace.activeWord ? `"${info.benFace.activeWord.word}"` : "";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>noah: ${info.noah.mode}/${info.noahFace.expression} ${nW} | ben: ${info.benFace.expression} ${bW} look=(${(info.benFace.cinema.lookX ?? 0).toFixed(2)},${(info.benFace.cinema.lookY ?? 0).toFixed(2)})</div>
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
          fontSize: 13.5,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
