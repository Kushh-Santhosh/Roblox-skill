import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2, spawnV2Actor } from "./reel001Envs";
import { applyCloudSkyToScene, createRealismComposer, loadSkyPresetHDR, type RealismComposerHandle } from "./realismEngine";
import { updateBlenderHDFace } from "./comicFace2D";
import { createCameraController } from "./animation/camera";
import { applyStoryActorFrameToRig, StoryTimelineRunner, type StoryReelSpec } from "./storyReelOrchestrator";

export const StoryReelOrchestratorDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outputRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{ scene: THREE.Scene; camera: THREE.PerspectiveCamera; cameraCtl: ReturnType<typeof createCameraController>; runner: StoryTimelineRunner; noah: Awaited<ReturnType<typeof spawnV2Actor>>; ben: Awaited<ReturnType<typeof spawnV2Actor>> } | null>(null);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    const handle = delayRender("Prepare StoryReelOrchestratorDemo");
    let cancelled = false;
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    glCanvasRef.current = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    renderer.setSize(width * 2, height * 2, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const composer = createRealismComposer(renderer, width * 2, height * 2, { threshold: 1.5, strength: 0.12, radius: 0.3, dofMaxBlur: 0.002 });
    composerRef.current = composer;
    let resourcesDisposed = false;
    const disposeResources = () => {
      if (resourcesDisposed) return;
      resourcesDisposed = true;
      composer.dispose();
      renderer.dispose();
    };

    void (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(48, width / height, 0.08, 100);
        const [vault, sky] = await Promise.all([createAssetVaultV2(baseUrl, renderer), loadSkyPresetHDR(baseUrl, renderer, "sunset_safari")]);
        applyCloudSkyToScene(scene, sky, { bgIntensity: 0.75, envIntensity: 0.7, skyYawRad: 0.2 });

        const stage = new THREE.Group();
        stage.name = "StoryReelStageRoot";
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ color: "#9b8067", roughness: 0.82 }));
        floor.name = "StoryStageFloor";
        floor.userData.physicsRole = "floor";
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        stage.add(floor);
        scene.add(stage);
        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "StoryNoah", 0),
          spawnV2Actor(scene, vault, "ben_v3", "StoryBen", 1),
        ]);
        noah.rig.root.position.set(-0.7, 0, 0);
        ben.rig.root.position.set(0.7, 0, 0);

        const spec: StoryReelSpec = {
          metadata: { id: "phase6a_short_story", title: "The Lost Sketch" },
          frameRate: fps,
          duration: 8,
          aspect: { width, height },
          scene: { id: "sunset_stage", environmentRef: "generated_demo_stage", environmentRoot: stage },
          characters: [
            { id: "noah", role: "protagonist", assetRef: "v2/chars/noah_v3_blender.glb", rig: noah.rig, height: 1.75, startPos: [-0.7, 0, 0], startYaw: 0.55, blinkSeed: 0.25 },
            { id: "ben", role: "partner", assetRef: "v2/chars/ben_v3_blender.glb", rig: ben.rig, height: 1.75, startPos: [0.7, 0, 0], startYaw: 0.55, blinkSeed: 0.75,
              emotionSegments: [{ emotion: "sad", intensity: 0.82, start: 4.1, fadeDuration: 0.5 }, { emotion: "happy", intensity: 0.75, start: 6.6, fadeDuration: 0.7 }] },
          ],
          dialogue: [
            { id: "line_noah", start: 0.8, end: 3.0, speakerId: "noah", listenerId: "ben", text: "I thought I lost your drawing forever.", tone: "emotional", emotion: "nervous", emotionIntensity: 0.45, preferShot: "two_shot" },
            { id: "line_ben", start: 4.2, end: 6.4, speakerId: "ben", listenerId: "noah", text: "You kept it safe for me.", tone: "intimate", emotion: "happy", emotionIntensity: 0.7, preferShot: "two_shot" },
          ],
          interactions: [
            { type: "talk_and_listen", id: "noah_speaks", speakerId: "noah", listenerId: "ben", start: 0.8, duration: 2.2, dialogue: "I thought I lost your drawing forever.", speakerEmotion: "nervous", listenerEmotion: "sad", listenerFace: "sad" },
            { type: "comfort_hug", id: "reunion_hug", comforterId: "noah", recipientId: "ben", start: 3.2, duration: 2.2, comforterEmotion: "happy", recipientEmotionBefore: "sad", recipientEmotionDuring: "happy" },
            { type: "talk_and_listen", id: "ben_speaks", speakerId: "ben", listenerId: "noah", start: 4.2, duration: 2.2, dialogue: "You kept it safe for me.", speakerEmotion: "happy", listenerEmotion: "happy" },
          ],
          storyBeats: [
            { id: "reveal", kind: "discovery", start: 3.0, end: 4.0, primaryCharacterId: "ben", secondaryCharacterId: "noah", emotionalIntensity: 0.72, preferredShot: "medium_full", preferredMovement: "push_in" },
            { id: "resolution", kind: "resolution", start: 6.4, end: 8, primaryCharacterId: "noah", secondaryCharacterId: "ben", emotionalIntensity: 0.72, preferredShot: "two_shot" },
          ],
          actionEvents: [{ id: "point_to_sketch", kind: "point", start: 3.0, duration: 1.3, actorId: "ben", worldTarget: [0, 0.9, 2], intensity: 0.65, preferShot: "medium_full" }],
          directingPreferences: { dialogueCoverage: "two_shot" },
          composition: { enabled: true },
          continuity: { enabled: true },
        };
        const runner = await StoryTimelineRunner.prepare(spec);
        const cameraCtl = createCameraController({ defaultAspect: { width, height, aspect: width / height, isPortrait: height > width, isLandscape: width >= height } });
        const sun = new THREE.DirectionalLight("#ffe0bb", 2.0);
        sun.position.set(4, 8, 5);
        sun.castShadow = true;
        scene.add(sun, new THREE.HemisphereLight("#d9eaff", "#6c5748", 0.7));
        if (!cancelled) {
          stateRef.current = { scene, camera, cameraCtl, runner, noah, ben };
          setReady((v) => v + 1);
          continueRender(handle);
        } else runner.dispose();
      } catch (error) {
        console.error("StoryReelOrchestratorDemo initialization failed", error);
        disposeResources();
        cancelRender(error instanceof Error ? error : new Error(String(error)));
      }
    })();
    return () => {
      cancelled = true;
      stateRef.current?.runner.dispose();
      stateRef.current = null;
      disposeResources();
    };
  }, [width, height, fps]);

  useLayoutEffect(() => {
    const state = stateRef.current;
    const composer = composerRef.current;
    const canvas = glCanvasRef.current;
    const output = outputRef.current;
    if (!state || !composer || !canvas || !output || !ready) return;
    const evaluated = state.runner.evaluateAt(Math.min(state.runner.spec.duration, frame / fps));
    for (const actor of [state.noah, state.ben]) {
      const frameActor = evaluated.actors[actor === state.noah ? "noah" : "ben"];
      applyStoryActorFrameToRig(actor.rig, frameActor, evaluated.time);
      updateBlenderHDFace(actor.face, evaluated.time, frameActor.facial.mood, frameActor.facial.activeWord, 0, frameActor.facial.sweat, frameActor.facial.forceTears, frameActor.facial.eyesClosed, frameActor.facial.cinema);
    }
    state.cameraCtl.applyPose(state.camera, evaluated.camera, { composer, aspectInfo: state.runner.aspectInfo });
    composer.render(state.scene, state.camera);
    const ctx = output.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(canvas, 0, 0, width, height);
    }
  }, [frame, fps, height, ready, width]);

  return <AbsoluteFill><canvas ref={outputRef} width={width} height={height} style={{ width: "100%", height: "100%" }} /></AbsoluteFill>;
};
