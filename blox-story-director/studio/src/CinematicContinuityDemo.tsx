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
import {
  closeUp,
  createCameraController,
  evaluateOverTheShoulderPose,
  overTheShoulderLeft,
  reactionCloseUp,
  trackSide,
  twoShot,
  wideShot,
  composeCameraShot,
  type CameraShotClip,
} from "./animation/camera";
import {
  createIntelligentDirector,
  type DirectingDecision,
  type DirectingPlan,
  type UnifiedDirectedEvaluation,
} from "./animation/directing";
import {
  type DirectionChangeEvent,
  type ExplicitCrossingInstruction,
} from "./animation/continuity";

/**
 * Isolated Phase 5F Cinematic Continuity & 180-Degree Rule Demo (`0.00 -> 24.00s`, `720 frames @ 30fps`):
 * Demonstrates Phase 5D directing -> Phase 5F spatial continuity & 180-degree side enforcement -> Phase 5E composition/collision refinement.
 */
export const CinematicContinuityDemo: React.FC = () => {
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
      evalResult: UnifiedDirectedEvaluation;
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init CinematicContinuityDemo");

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

        const [vault, sunsetSky, cobblePbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "cobble_floor", 10, 10),
          loadPbrPackV3(baseUrl, "plaster", 4, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, {
          bgIntensity: 0.72,
          envIntensity: 0.72,
          skyYawRad: 0.4,
        });

        // Container group safely named without FLOOR_NAME_RE keywords
        const courtyardEnv = new THREE.Group();
        courtyardEnv.name = "ContinuityStageRoot";

        const yardStone = new THREE.Mesh(
          new THREE.BoxGeometry(28.0, 0.2, 28.0),
          makePhysicalSurfaceMat(cobblePbr, "satin", "#d4c3af"),
        );
        yardStone.name = "CourtyardStoneFloor";
        yardStone.userData.physicsRole = "floor";
        yardStone.position.set(0.0, -0.1, 0.0);
        yardStone.receiveShadow = true;

        const northFacade = new THREE.Mesh(
          new THREE.BoxGeometry(20.0, 4.0, 0.35),
          makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#dfd4c2"),
        );
        northFacade.name = "NorthFacadeWall";
        northFacade.userData.physicsRole = "wall";
        northFacade.position.set(0.0, 2.0, -4.6);
        northFacade.receiveShadow = true;

        const bench = await vault.loadGlb("v2/props/sofa_03.glb");
        bench.name = "PlazaLoungeSeat";
        bench.userData.physicsRole = "furniture";
        bench.position.set(-4.2, 0.0, -2.5);
        bench.rotation.y = 0.25;

        const lantern = await vault.loadGlb("v2/props/lantern.glb");
        lantern.name = "PlazaLantern";
        lantern.userData.physicsRole = "ignore";
        lantern.position.set(0.0, 0.0, -2.8);
        lantern.scale.setScalar(1.4);

        courtyardEnv.add(yardStone, northFacade, bench, lantern);
        scene.add(courtyardEnv);
        const envSummary = buildStaticEnvironmentColliders(courtyardEnv);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahContActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenContActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({
          speakerId: "noah",
          eyeStyle: "cinema_brown",
          blinkSeed: 0.25,
        });
        const benFace = createFacialController({
          speakerId: "ben",
          eyeStyle: "cinema_blue",
          blinkSeed: 0.85,
        });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 25.0, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 25.0, layer: 1, priority: 1 });

        const bake = await createScenePhysicsBake({
          duration: 24.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.15, 0.0, 0.05],
              startYaw: Math.PI * 0.5,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 11.4) return { targetXZ: [-1.15, 0.05], speed: 1.0, faceYaw: Math.PI * 0.5 };
                if (t < 13.8) return { targetXZ: [1.35, 0.15], speed: 1.25, faceYaw: Math.PI * 0.5 };
                if (t < 16.0) return { targetXZ: [-1.15, 0.05], speed: 1.25, faceYaw: -Math.PI * 0.5 };
                return { targetXZ: [-1.15, 0.05], speed: 1.0, faceYaw: Math.PI * 0.5 };
              },
            },
            {
              id: "ben",
              startPos: [1.25, 0.0, -0.05],
              startYaw: -Math.PI * 0.5,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 11.4) return { targetXZ: [1.25, -0.05], speed: 1.0, faceYaw: -Math.PI * 0.5 };
                if (t < 13.8) return { targetXZ: [3.2, 0.05], speed: 1.15, faceYaw: -Math.PI * 0.5 };
                if (t < 16.0) return { targetXZ: [1.25, -0.05], speed: 1.15, faceYaw: -Math.PI * 0.5 };
                return { targetXZ: [1.25, -0.05], speed: 1.0, faceYaw: -Math.PI * 0.5 };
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
          idleOptions: { phaseOffset: 0.85 },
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
            start: 2.4,
            duration: 5.0,
            dialogue: "Ben look carefully at what is happening across the street",
            talkStyle: "explaining",
            speakerEmotion: "nervous",
            listenerEmotion: "surprised",
            listenerFace: "surprise",
            listenerNods: true,
          })
          .scheduleTalkAndListen({
            speakerId: "ben",
            listenerId: "noah",
            start: 7.4,
            duration: 4.0,
            dialogue: "Wait I see it too stay on this side",
            talkStyle: "pleading",
            speakerEmotion: "confused",
            listenerEmotion: "nervous",
          })
          .scheduleTalkAndListen({
            speakerId: "noah",
            listenerId: "ben",
            start: 11.4,
            duration: 4.6,
            dialogue: "Follow me quickly before we miss it hold on wait turn back",
            talkStyle: "explaining",
            speakerEmotion: "scared",
            listenerEmotion: "scared",
          })
          .scheduleTalkAndListen({
            speakerId: "ben",
            listenerId: "noah",
            start: 16.0,
            duration: 5.4,
            dialogue: "Now the whole perspective flipped look from this side",
            talkStyle: "explaining",
            speakerEmotion: "surprised",
            listenerEmotion: "happy",
          });

        noahEmo.addEmotion({ emotion: "happy", intensity: 0.55, start: 21.4, fadeDuration: 0.4 });
        benEmo.addEmotion({ emotion: "happy", intensity: 0.55, start: 21.4, fadeDuration: 0.4 });
        noahFace.syncWithEmotionController(noahEmo);
        benFace.syncWithEmotionController(benEmo);

        const noahDesc = {
          id: "noah",
          role: "protagonist" as const,
          rig: noah.rig,
          emotionCtl: noahEmo,
          facialCtl: noahFace,
          getSample: (t: number) => bake.sampleActor("noah", t),
        };
        const benDesc = {
          id: "ben",
          role: "partner" as const,
          rig: ben.rig,
          emotionCtl: benEmo,
          facialCtl: benFace,
          getSample: (t: number) => bake.sampleActor("ben", t),
        };

        // Construct explicit sequence covering every required beat (including intentional vs unintended crossings!)
        const rawClips: CameraShotClip[] = [
          twoShot({
            id: "s01_establishing_two_shot",
            characters: [noahDesc, benDesc],
            start: 0.0,
            duration: 2.4,
            transitionType: "smoothstep",
            transitionIn: 0.2,
          }),
          closeUp({
            id: "s02_noah_cu",
            target: noahDesc,
            start: 2.4,
            duration: 2.8,
            azimuthDeg: 22,
            transitionIn: 0.35,
            transitionType: "smoothstep",
          }),
          // Unintended crossing (azimuthDeg places camera on -Z negative side of Noah-Ben axis): Phase 5F catches & mirrors it cleanly!
          reactionCloseUp({
            id: "s03_ben_reaction_cu",
            target: benDesc,
            reactTo: noahDesc,
            start: 5.2,
            duration: 2.2,
            azimuthDeg: 35,
            transitionIn: 0.25,
            transitionType: "cut",
          }),
          // OTS 1: Noah speaking over Ben's shoulder (camera stays positive +Z)
          overTheShoulderLeft({
            id: "s04_ots_noah",
            subject: noahDesc,
            foreground: benDesc,
            start: 7.4,
            duration: 2.0,
            transitionIn: 0.25,
          }),
          // Reverse OTS using same `"left"` side which swaps world side unless Phase 5F mirrors it back!
          overTheShoulderLeft({
            id: "s05_ots_ben_reverse",
            subject: benDesc,
            foreground: noahDesc,
            start: 9.4,
            duration: 2.0,
            transitionIn: 0.25,
          }),
          // Track moving characters cleanly L->R along +Z side, continuing across Noah's genuine turn at 13.8s
          composeCameraShot({
            id: "s06_track_moving",
            start: 11.4,
            duration: 4.6,
            transitionIn: 0.4,
            movements: [
              trackSide(
                (t) => {
                  const s = bake.sampleActor("noah", t);
                  return s ? [s.pos[0] + 0.5, s.pos[1], s.pos[2]] : [0, 0, 0];
                },
                "side_right",
                {
                  getTargetYaw: () => Math.PI * 0.5,
                  distance: 4.6,
                  heightOffset: 1.55,
                  lagSeconds: 0.2,
                },
              ),
            ],
          }),
          // Intentional camera-side crossing (`crossing_transition` -> negative side)
          {
            id: "s07_intentional_crossing",
            start: 16.0,
            duration: 2.8,
            transitionIn: 0.85,
            transitionType: "easeInOut",
            evaluatePose: (ctx, out) =>
              evaluateOverTheShoulderPose(
                {
                  subject: benDesc,
                  foreground: noahDesc,
                  side: "right",
                  start: 16.0,
                  duration: 2.8,
                },
                ctx.aspect,
                ctx.globalTime,
                out,
              ),
          },
          // Re-establishing wide shot establishing new negative side axis
          wideShot({
            id: "s08_reestablish_wide",
            target: noahDesc,
            start: 18.8,
            duration: 2.6,
            azimuthDeg: -145,
            transitionIn: 0.45,
          }),
          // Final two-shot on newly established axis
          twoShot({
            id: "s09_final_two_shot",
            characters: [noahDesc, benDesc],
            start: 21.4,
            duration: 2.6,
            angleDeg: -12,
            transitionIn: 0.5,
          }),
        ];

        // Force wide establishing reset on -Z side for s08 & s09 (adapting Z pull-back for 9:16 portrait width)
        const negSideZ = width < height ? -6.2 : -4.15;
        rawClips[8] = {
          ...rawClips[8],
          evaluatePose: (ctx, out) => {
            const tmp = { ...out };
            const r = twoShot({ characters: [benDesc, noahDesc], start: 21.4, duration: 2.6 });
            const p = r.evaluatePose(ctx, tmp) ?? tmp;
            p.position = [0.25, 1.85, negSideZ];
            p.target = [0.05, 1.15, 0.0];
            p.fov = width < height ? 50 : 46;
            p.focusDistance = Math.abs(negSideZ) + 0.05;
            return p;
          },
        };
        rawClips[7] = {
          ...rawClips[7],
          evaluatePose: (_ctx, out) => {
            out.position = [-0.8, 2.3, negSideZ - 0.35];
            out.target = [0.05, 1.1, 0.0];
            out.fov = width < height ? 54 : 46;
            out.focusDistance = Math.abs(negSideZ) + 0.4;
            return out;
          },
        };

        const decisions: DirectingDecision[] = [
          { id: "s01_establishing_two_shot", start: 0.0, end: 2.4, duration: 2.4, shotType: "two_shot", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.2, priority: 1, importance: 0.7, emotion: "neutral", emotionIntensity: 0, reason: "Establishing two-shot (Noah L, Ben R)", triggerSource: "establishing", triggerId: null },
          { id: "s02_noah_cu", start: 2.4, end: 5.2, duration: 2.8, shotType: "close_up", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.35, priority: 1, importance: 0.8, emotion: "nervous", emotionIntensity: 0.55, reason: "Noah speaks CU", triggerSource: "dialogue", triggerId: null },
          { id: "s03_ben_reaction_cu", start: 5.2, end: 7.4, duration: 2.2, shotType: "reaction_cu", primarySubjectId: "ben", secondarySubjectId: "noah", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "cut", transitionDuration: 0, priority: 2, importance: 0.85, emotion: "surprised", emotionIntensity: 0.75, reason: "Ben reaction CU", triggerSource: "listener_reaction", triggerId: null },
          { id: "s04_ots_noah", start: 7.4, end: 9.4, duration: 2.0, shotType: "ots_left", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.25, priority: 1, importance: 0.75, emotion: "nervous", emotionIntensity: 0.5, reason: "Noah OTS", triggerSource: "dialogue", triggerId: null },
          { id: "s05_ots_ben_reverse", start: 9.4, end: 11.4, duration: 2.0, shotType: "ots_left", primarySubjectId: "ben", secondarySubjectId: "noah", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.25, priority: 1, importance: 0.75, emotion: "confused", emotionIntensity: 0.6, reason: "Ben reverse OTS", triggerSource: "dialogue", triggerId: null },
          { id: "s06_track_moving", start: 11.4, end: 16.0, duration: 4.6, shotType: "track_side", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "track_side", movementIntensity: 0.6, transitionType: "smoothstep", transitionDuration: 0.4, priority: 1, importance: 0.8, emotion: "scared", emotionIntensity: 0.65, reason: "Track moving L->R then turn R->L", triggerSource: "action", triggerId: null },
          { id: "s07_intentional_crossing", start: 16.0, end: 18.8, duration: 2.8, shotType: "ots_right", primarySubjectId: "ben", secondarySubjectId: "noah", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "easeInOut", transitionDuration: 0.85, priority: 2, importance: 0.85, emotion: "surprised", emotionIntensity: 0.7, reason: "Intentional axis crossing transition", triggerSource: "story_beat", triggerId: null },
          { id: "s08_reestablish_wide", start: 18.8, end: 21.4, duration: 2.6, shotType: "wide", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.45, priority: 1, importance: 0.75, emotion: "neutral", emotionIntensity: 0, reason: "Re-establish axis wide shot", triggerSource: "establishing", triggerId: null },
          { id: "s09_final_two_shot", start: 21.4, end: 24.0, duration: 2.6, shotType: "two_shot", primarySubjectId: "noah", secondarySubjectId: "ben", worldTarget: null, movementFlavor: "none", movementIntensity: 0, transitionType: "smoothstep", transitionDuration: 0.5, priority: 1, importance: 0.7, emotion: "happy", emotionIntensity: 0.55, reason: "Final settled two-shot", triggerSource: "story_beat", triggerId: null },
        ];

        const crossingInstructions: ExplicitCrossingInstruction[] = [
          {
            id: "cross_intentional_16s",
            time: 16.0,
            endTime: 18.8,
            mode: "crossing_transition",
            targetSide: "negative",
            reason: "Story shift: smoothly cross axis behind characters",
          },
          {
            id: "reestablish_18_8s",
            time: 18.8,
            endTime: 21.4,
            mode: "reestablish_axis",
            reason: "Re-establish negative axis via wide shot",
          },
        ];

        const directionChanges: DirectionChangeEvent[] = [
          { id: "noah_turn_back", actorId: "noah", time: 13.8, endTime: 14.5, description: "Noah turns around intentionally" },
        ];

        const sceneInput = {
          sceneDuration: 24.0,
          characters: [noahDesc, benDesc],
        };

        const origCamCtl = createCameraController({ defaultAspect: { width, height, aspect: width / height, isPortrait: width < height, isLandscape: width >= height } });
        origCamCtl.registerClips(rawClips);

        const contCamCtl = createCameraController({ defaultAspect: { width, height, aspect: width / height, isPortrait: width < height, isLandscape: width >= height } });
        const director = createIntelligentDirector({ aspect: { width, height } });
        const manualPlan: DirectingPlan = {
          aspect: director.getAspectInfo(),
          settings: director.getSettings(),
          analyses: [],
          decisions,
          cameraClips: rawClips,
          inspectAt: (t) => decisions.find((d) => t >= d.start && t < d.end) ?? decisions[decisions.length - 1] ?? null,
          formatSummary: () => "",
        };

        const contResult = director.applyContinuityToPlan(contCamCtl, manualPlan, sceneInput, {
          enabled: true,
          crossingInstructions,
          directionChanges,
          settings: {
            enforce180DegreeRule: true,
            enforceScreenDirection: true,
            enforceEyelineMatching: true,
            defaultCrossingMode: "preserve_side",
          },
        });

        const sun = new THREE.DirectionalLight("#ffd9b0", 2.25);
        sun.position.set(5.2, 8.2, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
        sun.shadow.camera.left = -8;
        sun.shadow.camera.right = 8;
        sun.shadow.camera.top = 8;
        sun.shadow.camera.bottom = -8;
        scene.add(sun, new THREE.HemisphereLight("#d3e6ff", "#78624d", 0.7));

        const update = (t: number) => {
          const clampedT = THREE.MathUtils.clamp(t, 0, 24.0);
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

          // Phase 5D -> 5F Continuity -> 5E Composition & Collision Avoidance
          const evalResult = director.evaluateUnifiedFrame(origCamCtl, manualPlan, sceneInput, clampedT, {
            continuityResult: contResult,
            continuityCameraCtl: contCamCtl,
            enableContinuity: true,
            composition: {
              enabled: true,
              environmentColliders: envSummary.specs,
            },
          });

          contCamCtl.applyPose(cam, evalResult.correctedPose, { composer });
          return { evalResult, noah: nSample, ben: bSample };
        };

        stateRef.current = { scene, cam, update };
        if (!disposed) {
          setReadyV((v) => v + 1);
          continueRender(h);
        }
      } catch (err) {
        console.error("CinematicContinuityDemo init failed:", err);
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

    if (hud && evalResult.continuityInspection) {
      const ci = evalResult.continuityInspection;
      const axis = ci.axis;
      const nSnap = ci.characters.find((c) => c.id === "noah");
      const bSnap = ci.characters.find((c) => c.id === "ben");
      const status = ci.correctionApplied ? `FIXED(${ci.correctionStrategy})` : ci.crossingMode === "preserve_side" ? "CONTINUOUS" : ci.crossingMode.toUpperCase();
      hud.innerText =
        `P5F ${t.toFixed(2)}s | shot=${ci.activeShotFamily ?? "-"} | axis=${axis ? `${axis.actorAId}-${axis.actorBId}` : "-"} ` +
        `| camSide=${axis?.cameraSide ?? "-"} (${axis ? axis.signedOffsetM.toFixed(2) : "0"}m)\n` +
        `Noah: ${nSnap?.screenSide ?? "-"} u=${nSnap?.screenU.toFixed(2) ?? "-"} gaze=${nSnap?.eyelineDirection ?? "-"} move=${nSnap?.screenMoveDirection ?? "-"}\n` +
        `Ben:  ${bSnap?.screenSide ?? "-"} u=${bSnap?.screenU.toFixed(2) ?? "-"} gaze=${bSnap?.eyelineDirection ?? "-"} | ${status}: ${ci.reason}`;
    }
  }, [t, width, height, readyV]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0c10" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div
        ref={hudRef}
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          right: 12,
          padding: "8px 12px",
          borderRadius: 8,
          backgroundColor: "rgba(10, 12, 18, 0.76)",
          color: "#f4f6fb",
          fontFamily: "monospace",
          fontSize: 12,
          lineHeight: 1.38,
          whiteSpace: "pre-line",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
