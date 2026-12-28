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
import { createCameraController } from "./animation/camera";
import {
  createIntelligentDirector,
  type DirectedFrameEvaluation,
} from "./animation/directing";
import type { CompositionSubjectSpec } from "./animation/composition";

/**
 * Isolated Phase 5E Advanced Composition & Collision Avoidance Demo (`0.00 -> 18.00s`, `540 frames @ 30fps`):
 * Demonstrates Phase 5D intelligent directing refined by Phase 5E screen-space composition,
 * headroom/look-room enforcement, wall/furniture collision avoidance, pillar occlusion evasion,
 * and important object visibility in both 9:16 portrait and 16:9 landscape.
 */
export const AdvancedCompositionDemo: React.FC = () => {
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
      evalResult: DirectedFrameEvaluation;
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init AdvancedCompositionDemo");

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
      radius: 0.3,
      dofMaxBlur: 0.0022,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.08, 160);

        const [vault, sunsetSky, woodFloorPbr, brickPbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 8, 8),
          loadPbrPackV3(baseUrl, "red_brick", 4, 2),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, {
          bgIntensity: 0.68,
          envIntensity: 0.72,
          skyYawRad: 0.45,
        });

        // Container group safely named without FLOOR_NAME_RE keywords
        const sceneEnv = new THREE.Group();
        sceneEnv.name = "CompositionStageRoot";

        const studioFloor = new THREE.Mesh(
          new THREE.BoxGeometry(24.0, 0.2, 24.0),
          makePhysicalSurfaceMat(woodFloorPbr, "satin", "#d8c4a6"),
        );
        studioFloor.name = "StudioOakFloor";
        studioFloor.userData.physicsRole = "floor";
        studioFloor.position.set(0.0, -0.1, 0.0);
        studioFloor.receiveShadow = true;

        const rearWall = new THREE.Mesh(
          new THREE.BoxGeometry(10.5, 3.6, 0.35),
          makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#e4dac7"),
        );
        rearWall.name = "StudioRearWall";
        rearWall.userData.physicsRole = "wall";
        rearWall.position.set(0.0, 1.8, -2.6);
        rearWall.castShadow = true;
        rearWall.receiveShadow = true;

        // Right boundary wall: character approaches & camera avoids clipping through
        const sideWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 3.6, 8.2),
          makePhysicalSurfaceMat(brickPbr, "dull_matte", "#c9b3a3"),
        );
        sideWall.name = "StudioSideWall";
        sideWall.userData.physicsRole = "wall";
        sideWall.position.set(3.55, 1.8, 0.8);
        sideWall.castShadow = true;
        sideWall.receiveShadow = true;

        // Foreground architectural pillar used to test subject occlusion recovery
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 2.75, 0.68),
          makePhysicalSurfaceMat(brickPbr, "dull_matte", "#b79e8d"),
        );
        pillar.name = "CenterViewPillar";
        pillar.userData.physicsRole = "wall";
        pillar.position.set(0.35, 1.375, 2.15);
        pillar.castShadow = true;
        pillar.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "LoungeSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.3, 0.0, -0.75);
        sofa.rotation.y = 0.38;

        const table = await vault.loadGlb("v2/props/coffee_table_modern.glb");
        table.name = "StoryCoffeeTable";
        table.userData.physicsRole = "furniture";
        table.position.set(-0.2, 0.0, -1.15);

        const lantern = await vault.loadGlb("v2/props/lantern.glb");
        lantern.name = "ImportantBrassLantern";
        lantern.userData.physicsRole = "ignore";
        lantern.position.set(-0.2, 0.56, -1.15);
        lantern.scale.setScalar(1.35);

        sceneEnv.add(studioFloor, rearWall, sideWall, pillar, sofa, table, lantern);
        scene.add(sceneEnv);
        const envSummary = buildStaticEnvironmentColliders(sceneEnv);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahCompActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenCompActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({
          speakerId: "noah",
          eyeStyle: "cinema_brown",
          blinkSeed: 0.3,
        });
        const benFace = createFacialController({
          speakerId: "ben",
          eyeStyle: "cinema_blue",
          blinkSeed: 0.7,
        });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 19.0, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 19.0, layer: 1, priority: 1 });
        noahFace.syncWithEmotionController(noahEmo);
        benFace.syncWithEmotionController(benEmo);

        const bake = await createScenePhysicsBake({
          duration: 18.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.15, 0.0, 0.25],
              startYaw: 1.35,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 12.2) return { targetXZ: [-1.15, 0.25], speed: 1.0, faceYaw: 1.35 };
                // Walk across near the furniture & toward the brick side wall
                return { targetXZ: [2.15, 0.95], speed: 1.25, faceYaw: 0.95 };
              },
            },
            {
              id: "ben",
              startPos: [1.15, 0.0, -0.25],
              startYaw: -1.35,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 4.3) return { targetXZ: [1.15, -0.25], speed: 1.0, faceYaw: -1.35 };
                if (t < 8.4) return { targetXZ: [0.68, 0.45], speed: 1.0, faceYaw: -1.1 };
                return { targetXZ: [0.9, -0.15], speed: 1.0, faceYaw: -1.35 };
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
          idleOptions: { phaseOffset: 0.95 },
        });
        noahCtl.setCustomBaseEvaluator(noahLoco.evaluatePose);
        benCtl.setCustomBaseEvaluator(benLoco.evaluatePose);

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
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 1.5,
            duration: 3.1,
            dialogue: "Keep that lantern safe near the table Ben",
            talkStyle: "explaining",
            speakerEmotion: "nervous",
            listenerEmotion: "confused",
            listenerNods: true,
          })
          .schedulePointAndLook({
            pointerId: "noah",
            observerId: "ben",
            targetWorld: [-0.2, 0.65, -1.15],
            start: 4.7,
            duration: 3.6,
            observerFace: "surprise",
            observerEmotion: "surprised",
          })
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 8.5,
            duration: 3.6,
            dialogue: "I knew something strange was behind that pillar",
            talkStyle: "pleading",
            speakerEmotion: "sad",
            listenerEmotion: "sad",
          })
          .scheduleApproachAndReact({
            approacherId: "noah",
            reactorId: "ben",
            start: 12.2,
            duration: 5.5,
            reactAt: 13.8,
            reactionType: "look_only",
            reactorEmotion: "surprised",
            reactorFace: "surprise",
          });

        const sceneInput = {
          sceneDuration: 18.0,
          characters: [
            {
              id: "noah",
              role: "protagonist" as const,
              rig: noah.rig,
              emotionCtl: noahEmo,
              facialCtl: noahFace,
              getSample: (t: number) => bake.sampleActor("noah", t),
            },
            {
              id: "ben",
              role: "partner" as const,
              rig: ben.rig,
              emotionCtl: benEmo,
              facialCtl: benFace,
              getSample: (t: number) => bake.sampleActor("ben", t),
            },
          ],
          dialogue: [
            {
              id: "d1",
              start: 1.5,
              end: 4.6,
              speakerId: "noah",
              listenerId: "ben",
              tone: "casual" as const,
              emotion: "nervous" as const,
              emotionIntensity: 0.48,
              preferShot: "two_shot" as const,
              importance: 0.72,
            },
            {
              id: "d2",
              start: 4.7,
              end: 8.3,
              speakerId: "ben",
              listenerId: "noah",
              tone: "tense" as const,
              emotion: "surprised" as const,
              emotionIntensity: 0.75,
              preferShot: "ots_left" as const,
              importance: 0.85,
            },
            {
              id: "d3",
              start: 8.5,
              end: 12.1,
              speakerId: "noah",
              listenerId: "ben",
              tone: "emotional" as const,
              emotion: "sad" as const,
              emotionIntensity: 0.82,
              preferShot: "emotional_cu" as const,
              importance: 0.88,
            },
          ],
          interactions: [
            {
              id: "act_walk_wall",
              kind: "approach" as const,
              start: 12.2,
              end: 17.8,
              actorId: "noah",
              targetId: "ben",
              preferShot: "track_side" as const,
              importance: 0.82,
            },
          ],
          storyBeats: [
            {
              id: "beat_establish",
              kind: "establishing" as const,
              start: 0.0,
              end: 1.5,
              primaryCharacterId: "noah",
              secondaryCharacterId: "ben",
              preferredShot: "two_shot" as const,
              preferredMovement: "push_in" as const,
              priority: 2,
            },
          ],
        };

        const importantLantern: CompositionSubjectSpec = {
          id: "lantern",
          role: "object",
          target: [-0.2, 0.72, -1.15],
          focusPart: "custom",
          priority: 0.72,
          desiredAnchor: "upper_right",
          keepInsideFrame: true,
          preserveHeadroom: false,
          preserveLookRoom: false,
          objectHeight: 0.45,
        };

        const camCtl = createCameraController();
        const director = createIntelligentDirector({ aspect: { width, height } });
        const plan = director.compileAndRegister(camCtl, sceneInput);

        // Warm interior sunset key & soft ambient fill
        const sun = new THREE.DirectionalLight("#ffd9b3", 2.1);
        sun.position.set(-4.8, 7.2, 5.5);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 25;
        sun.shadow.camera.left = -6;
        sun.shadow.camera.right = 6;
        sun.shadow.camera.top = 6;
        sun.shadow.camera.bottom = -6;
        scene.add(sun, new THREE.HemisphereLight("#cfe4ff", "#7b634b", 0.75));

        const lampLight = new THREE.PointLight("#ffbe73", 1.8, 5.5, 1.8);
        lampLight.position.set(-0.2, 1.05, -1.15);
        scene.add(lampLight);

        const update = (t: number) => {
          const clampedT = THREE.MathUtils.clamp(t, 0, 18.0);
          const nSample = bake.sampleActor("noah", clampedT);
          const bSample = bake.sampleActor("ben", clampedT);

          if (nSample) {
            applyCharacterPhysicsToRig(noah.rig, nSample, clampedT, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, clampedT, { walkSpeed: nSample.speed, windAmp: 0.02 });
          }
          if (bSample) {
            applyCharacterPhysicsToRig(ben.rig, bSample, clampedT, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, clampedT, { walkSpeed: bSample.speed, windAmp: 0.02 });
          }
          noahFace.applyToFaceRig(noah.face, clampedT, { rig: noah.rig, physicsSample: nSample ?? undefined });
          benFace.applyToFaceRig(ben.face, clampedT, { rig: ben.rig, physicsSample: bSample ?? undefined });

          // Phase 5D + Phase 5E Opt-in Evaluation (track table lantern during opening & point beats)
          const evalResult = director.evaluateDirectedPose(camCtl, plan, sceneInput, clampedT, {
            enabled: true,
            environmentColliders: envSummary.specs,
            importantObjects: clampedT < 8.4 ? [importantLantern] : undefined,
            settings: {
              enableRuleOfThirds: true,
              enableHeadroom: true,
              enableLookRoom: true,
              enableOcclusionChecks: true,
              enableCollisionAvoidance: true,
            },
          });

          camCtl.applyPose(cam, evalResult.correctedPose, { composer });
          return { evalResult, noah: nSample, ben: bSample };
        };

        stateRef.current = { scene, cam, update };
        if (!disposed) {
          setReadyV((v) => v + 1);
          continueRender(h);
        }
      } catch (err) {
        console.error("AdvancedCompositionDemo init failed:", err);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      renderer.dispose();
    };
  }, [width, height]);

  const t = frame / fps;

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const outCanvas = outRef.current;
    const hud = hudRef.current;
    if (!st || !composer || !glCanvas || !outCanvas || readyV === 0) return;

    const { evalResult } = st.update(t);
    composer.render(st.scene, st.cam);

    const ctx = outCanvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    }

    if (hud && evalResult.compositionResult) {
      const cr = evalResult.compositionResult;
      const p0 = cr.projections[0];
      const uvStr = p0
        ? `(${p0.screenAnchor.u.toFixed(2)}, ${p0.screenAnchor.v.toFixed(2)}) headTop=${p0.headTopV.toFixed(2)}`
        : "none";
      hud.innerText =
        `P5E ${t.toFixed(2)}s | shot=${evalResult.decision?.shotType ?? "none"} | subj=${p0?.id ?? "-"} ` +
        `| uv=${uvStr} | err=${cr.finalMetrics.totalScore.toFixed(2)} ` +
        `| col=${cr.collision.collided ? cr.collision.strategy : "clear"} ` +
        `| occ=${cr.occlusion.anyOccluded ? (cr.occlusion.restored ? "restored" : "blocked") : "clear"} ` +
        `| shift=${cr.adjustmentMagnitudeM.toFixed(2)}m (${cr.adjustmentReason})`;
    }
  }, [t, width, height, readyV]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0c10" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div
        ref={hudRef}
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          right: 14,
          padding: "7px 11px",
          borderRadius: 8,
          backgroundColor: "rgba(10, 12, 18, 0.72)",
          color: "#f4f6fb",
          fontFamily: "monospace",
          fontSize: 13,
          lineHeight: 1.35,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
