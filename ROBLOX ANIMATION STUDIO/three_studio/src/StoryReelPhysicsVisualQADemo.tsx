import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2, spawnV2Actor } from "./reel001Envs";
import { applyCloudSkyToScene, createRealismComposer, loadSkyPresetHDR, type RealismComposerHandle } from "./realismEngine";
import { updateBlenderHDFace } from "./comicFace2D";
import { createCameraController } from "./animation/camera";
import { applyStoryActorFrameToRig, StoryTimelineRunner, type StoryReelSpec } from "./storyReelOrchestrator";

/** Dedicated visual QA for actual Phase 3 impact/ragdoll/recovery and Phase 6A framing. */
export const StoryReelPhysicsVisualQADemo: React.FC<{ controlledInitializationFailure?: boolean }> = ({ controlledInitializationFailure = false }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    cameraCtl: ReturnType<typeof createCameraController>;
    runner: StoryTimelineRunner;
    noah: Awaited<ReturnType<typeof spawnV2Actor>>;
    ben: Awaited<ReturnType<typeof spawnV2Actor>>;
  } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const renderHandle = delayRender("Prepare StoryReelPhysicsVisualQADemo");
    let cancelled = false;
    let disposed = false;
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width * 2;
    sourceCanvas.height = height * 2;
    sourceCanvasRef.current = sourceCanvas;
    const renderer = new THREE.WebGLRenderer({ canvas: sourceCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    renderer.setSize(width * 2, height * 2, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const composer = createRealismComposer(renderer, width * 2, height * 2, { threshold: 1.5, strength: 0.1, radius: 0.3, dofMaxBlur: 0.0015 });
    composerRef.current = composer;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      composer.dispose();
      renderer.dispose();
    };

    void (async () => {
      try {
        if (controlledInitializationFailure) throw new Error("Controlled Phase 6A visual QA initialization failure");
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, width / height, 0.08, 100);
        const [vault, sky] = await Promise.all([createAssetVaultV2(baseUrl, renderer), loadSkyPresetHDR(baseUrl, renderer, "sunset_safari")]);
        applyCloudSkyToScene(scene, sky, { bgIntensity: 0.72, envIntensity: 0.68, skyYawRad: 0.15 });

        const stage = new THREE.Group();
        stage.name = "Phase6AVisualQAStage";
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: "#988675", roughness: 0.86 }));
        floor.name = "Phase6AVisualQAFloor";
        floor.userData.physicsRole = "floor";
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        stage.add(floor);
        scene.add(stage);
        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "QA_Noah", 0),
          spawnV2Actor(scene, vault, "ben_v3", "QA_Ben", 1),
        ]);
        noah.rig.root.position.set(-1.1, 0, 0);
        ben.rig.root.position.set(0.8, 0, 0);

        const spec: StoryReelSpec = {
          metadata: { id: "phase6a_physics_visual_qa", title: "Phase 6A Physics and Framing QA" },
          frameRate: fps,
          physicsHz: 60,
          duration: 9,
          aspect: { width, height },
          scene: { id: "visual_qa_stage", environmentRoot: stage },
          characters: [
            {
              id: "noah", role: "protagonist", assetRef: "v2/chars/noah_v3_blender.glb", rig: noah.rig,
              height: 1.75, startPos: [-1.1, 0, 0], startYaw: 0, blinkSeed: 0.2,
              getIntent: (time, position) => ({ targetXZ: time < 1.65 ? [-0.68, 0] : [position[0], position[2]], speed: time < 1.65 ? 0.9 : 0, faceYaw: 0 }),
              physicsTriggers: [
                { kind: "impact", at: 1.8, impulse: [2, 0, -3], origin: [0.5, 0, 0], forceRagdoll: false },
                { kind: "impact", at: 2.45, impulse: [3, 0.5, -5], origin: [0.7, 0.8, 0], forceRagdoll: true },
                { kind: "recover", at: 4.0, duration: 0.9 },
              ],
              emotionSegments: [
                { emotion: "surprised", intensity: 0.88, start: 2.45, fadeDuration: 0.18 },
                { emotion: "happy", intensity: 0.72, start: 6.75, fadeDuration: 0.4 },
              ],
            },
            {
              id: "ben", role: "partner", assetRef: "v2/chars/ben_v3_blender.glb", rig: ben.rig,
              height: 1.75, startPos: [0.8, 0, 0], startYaw: 0, blinkSeed: 0.7,
              emotionSegments: [{ emotion: "surprised", intensity: 0.8, start: 2.5, fadeDuration: 0.25 }, { emotion: "happy", intensity: 0.75, start: 6.8, fadeDuration: 0.4 }],
            },
          ],
          dialogue: [{ id: "reunion_line", start: 7.05, end: 8.35, speakerId: "ben", listenerId: "noah", text: "I knew you would get back up.", tone: "intimate", emotion: "happy", emotionIntensity: 0.7, preferShot: "two_shot" }],
          actionEvents: [
            { id: "fall_and_help", kind: "fall", start: 2.45, duration: 2.45, actorId: "noah", targetId: "ben", importance: 0.95, preferShot: "extreme_wide" },
            { id: "close_reunion", kind: "hug", start: 6.75, duration: 1.8, actorId: "noah", targetId: "ben", emotion: "happy", intensity: 0.8, importance: 0.9, preferShot: "two_shot" },
          ],
          storyBeats: [
            { id: "impact_beat", kind: "escalation", start: 1.8, end: 5.9, primaryCharacterId: "noah", secondaryCharacterId: "ben", emotionalIntensity: 0.95, preferredShot: "extreme_wide", preferredMovement: "none" },
            { id: "standing_reunion", kind: "resolution", start: 6.4, end: 9, primaryCharacterId: "noah", secondaryCharacterId: "ben", emotionalIntensity: 0.75, preferredShot: "two_shot" },
          ],
          directingPreferences: { dialogueCoverage: "two_shot" },
          composition: { enabled: true },
          continuity: { enabled: true },
        };
        const runner = await StoryTimelineRunner.prepare(spec);
        const cameraCtl = createCameraController({ defaultAspect: { width, height, aspect: width / height, isPortrait: height > width, isLandscape: width >= height } });
        const sun = new THREE.DirectionalLight("#ffe4c6", 2.1);
        sun.position.set(-3, 7, 5);
        sun.castShadow = true;
        scene.add(sun, new THREE.HemisphereLight("#d9e8ff", "#665547", 0.7));
        if (!cancelled) {
          stateRef.current = { scene, camera, cameraCtl, runner, noah, ben };
          setReady(true);
          continueRender(renderHandle);
        } else runner.dispose();
      } catch (error) {
        dispose();
        cancelRender(error instanceof Error ? error : new Error(String(error)));
      }
    })();
    return () => {
      cancelled = true;
      stateRef.current?.runner.dispose();
      stateRef.current = null;
      dispose();
    };
  }, [controlledInitializationFailure, fps, height, width]);

  useLayoutEffect(() => {
    const state = stateRef.current;
    const composer = composerRef.current;
    const sourceCanvas = sourceCanvasRef.current;
    const output = canvasRef.current;
    if (!state || !composer || !sourceCanvas || !output || !ready) return;
    const evaluated = state.runner.evaluateAt(Math.min(state.runner.spec.duration, frame / fps));
    for (const [id, actor] of [["noah", state.noah], ["ben", state.ben]] as const) {
      const actorFrame = evaluated.actors[id];
      applyStoryActorFrameToRig(actor.rig, actorFrame, evaluated.time);
      updateBlenderHDFace(actor.face, evaluated.time, actorFrame.facial.mood, actorFrame.facial.activeWord, 0, actorFrame.facial.sweat, actorFrame.facial.forceTears, actorFrame.facial.eyesClosed, actorFrame.facial.cinema);
    }
    state.cameraCtl.applyPose(state.camera, evaluated.camera, { composer, aspectInfo: state.runner.aspectInfo });
    composer.render(state.scene, state.camera);
    const context = output.getContext("2d");
    if (context) {
      context.clearRect(0, 0, width, height);
      context.drawImage(sourceCanvas, 0, 0, width, height);
    }
  }, [fps, frame, height, ready, width]);

  return <AbsoluteFill><canvas ref={canvasRef} width={width} height={height} style={{ width: "100%", height: "100%" }} /></AbsoluteFill>;
};
