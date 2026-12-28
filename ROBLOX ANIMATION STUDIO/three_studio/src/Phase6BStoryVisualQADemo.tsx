import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2, spawnV2Actor, type V2ActorInst } from "./reel001Envs";
import { applyCloudSkyToScene, createRealismComposer, loadSkyPresetHDR, type RealismComposerHandle } from "./realismEngine";
import { updateBlenderHDFace } from "./comicFace2D";
import { createCameraController } from "./animation/camera";
import { applyStoryActorFrameToRig, StoryTimelineRunner } from "./storyReelOrchestrator";
import {
  FixtureInterpretationProvider,
  approveAndCanonicalize,
  compileStoryPlan,
  interpretStory,
  phase6BInterpretationFixture,
  phase6BStoryInput,
  planActingAndCamera,
  planStory,
  type StoryRuntimeBindings,
} from "./story";

export type Phase6BVisualQAProps = {
  sceneIndex?: 0 | 1;
};

/**
 * Isolated development-only Visual QA composition for Phase 6B (`src/story/`).
 * Compiles the `clubhouse_journal` fixture end-to-end with real Blender rigs and
 * Clubhouse stage geometry, then drives Phase 6A's `StoryTimelineRunner` per scene.
 * Not a production continuous multi-scene renderer.
 */
export const Phase6BStoryVisualQADemo: React.FC<Phase6BVisualQAProps> = ({ sceneIndex = 0 }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outputRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    cameraCtl: ReturnType<typeof createCameraController>;
    runner: StoryTimelineRunner;
    actors: Record<string, V2ActorInst>;
    activeIds: readonly string[];
    sceneId: string;
  } | null>(null);
  const [readyLabel, setReadyLabel] = useState<string | null>(null);

  useEffect(() => {
    const handle = delayRender(`Prepare Phase6BStoryVisualQADemo scene ${sceneIndex + 1}`);
    let cancelled = false;
    let disposed = false;
    const glCanvas = document.createElement("canvas");
    glCanvas.width = width * 2;
    glCanvas.height = height * 2;
    glCanvasRef.current = glCanvas;
    const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    renderer.setSize(width * 2, height * 2, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const composer = createRealismComposer(renderer, width * 2, height * 2, { threshold: 1.5, strength: 0.1, radius: 0.3, dofMaxBlur: 0.0015 });
    composerRef.current = composer;

    const disposeResources = () => {
      if (disposed) return;
      disposed = true;
      composer.dispose();
      renderer.dispose();
    };

    void (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(46, width / height, 0.08, 100);
        const skyPreset = sceneIndex === 1 ? "day_quarry" : "sunset_safari";
        const [vault, sky] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, skyPreset),
        ]);

        const [planksTex, brickTex, propBench, propShelf, propLamp] = await Promise.all([
          vault.loadPbr("wood_planks", 6, 6),
          vault.loadPbr("brick", 4, 2),
          vault.loadGlb("v2/props/prop_bench.glb"),
          vault.loadGlb("v2/props/bookshelf_worn.glb"),
          vault.loadGlb("v2/props/desk_lamp.glb"),
        ]);

        applyCloudSkyToScene(scene, sky, {
          bgIntensity: sceneIndex === 1 ? 0.85 : 0.72,
          envIntensity: 0.68,
          skyYawRad: sceneIndex === 1 ? 0.45 : 0.15,
        });

        // Container group omits floor/wall keywords per collider naming rules.
        const clubhouseStage = new THREE.Group();
        clubhouseStage.name = "ClubhouseStageContainer";

        const deckMesh = new THREE.Mesh(
          new THREE.BoxGeometry(18, 0.2, 18),
          new THREE.MeshStandardMaterial({
            map: planksTex.map,
            normalMap: planksTex.normalMap,
            roughnessMap: planksTex.roughnessMap,
            roughness: 0.82,
          }),
        );
        deckMesh.name = "ClubhouseTimberFloor";
        deckMesh.userData.physicsRole = "floor";
        deckMesh.position.set(0, -0.1, 0);
        deckMesh.receiveShadow = true;
        clubhouseStage.add(deckMesh);

        const rearBackdrop = new THREE.Mesh(
          new THREE.BoxGeometry(10, 3.2, 0.28),
          new THREE.MeshStandardMaterial({
            map: brickTex.map,
            normalMap: brickTex.normalMap,
            roughnessMap: brickTex.roughnessMap,
            roughness: 0.88,
          }),
        );
        rearBackdrop.name = "ClubhouseRearWall";
        rearBackdrop.userData.physicsRole = "wall";
        rearBackdrop.position.set(0, 1.6, -2.55);
        rearBackdrop.receiveShadow = true;
        rearBackdrop.castShadow = true;
        clubhouseStage.add(rearBackdrop);

        propBench.name = "ClubhouseBenchProp";
        propBench.position.set(2.25, 0, -1.15);
        propBench.rotation.y = -0.35;
        propBench.userData.physicsRole = "furniture";
        clubhouseStage.add(propBench);

        const journalProp = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.06, 0.36),
          new THREE.MeshStandardMaterial({ color: "#8c2f27", roughness: 0.65 }),
        );
        journalProp.name = "ClubhouseJournalProp";
        journalProp.userData.physicsRole = "ignore";
        journalProp.position.set(2.18, 0.03, -1.05);
        journalProp.rotation.y = 0.28;
        journalProp.castShadow = true;
        journalProp.receiveShadow = true;
        clubhouseStage.add(journalProp);

        propShelf.name = "ClubhouseShelfProp";
        propShelf.position.set(-2.25, 0, -2.05);
        propShelf.rotation.y = 0.18;
        propShelf.userData.physicsRole = "furniture";
        clubhouseStage.add(propShelf);

        propLamp.name = "ClubhouseDeskLamp";
        propLamp.position.set(-1.65, 0.85, -2.0);
        propLamp.userData.physicsRole = "ignore";
        clubhouseStage.add(propLamp);

        scene.add(clubhouseStage);

        const [milo, amy, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "milo", "ClubhouseMilo", 0),
          spawnV2Actor(scene, vault, "amy", "ClubhouseAmy", 1),
          spawnV2Actor(scene, vault, "ben_v3", "ClubhouseBen", 2),
        ]);
        const actorMap: Record<string, V2ActorInst> = { milo, amy, ben };

        const aspect = width > height ? ("landscape_16_9" as const) : ("portrait_9_16" as const);
        const storyInput = {
          ...phase6BStoryInput,
          constraints: { ...phase6BStoryInput.constraints, aspect, frameRate: fps },
        };
        const interpreted = await interpretStory(storyInput, new FixtureInterpretationProvider(phase6BInterpretationFixture));
        if (!interpreted.draft) throw new Error(`Interpretation failed: ${JSON.stringify(interpreted.diagnostics)}`);
        const canonical = approveAndCanonicalize(storyInput, interpreted.draft, {
          approved: true,
          approvedBy: "Phase 6B Visual QA",
          revision: "qa-hardening-1",
        });
        if (!canonical.story) throw new Error(`Canonicalization failed: ${JSON.stringify(canonical.diagnostics)}`);
        const planned = planStory(canonical.story);
        if (!planned.plan) throw new Error(`Planning failed: ${JSON.stringify(planned.diagnostics)}`);
        const acted = planActingAndCamera(planned.plan);
        if (!acted.plan) throw new Error(`Acting planning failed: ${JSON.stringify(acted.diagnostics)}`);

        const bindings: StoryRuntimeBindings = {
          characters: {
            milo: { rig: milo.rig, assetRef: "v2/chars/milo_blender.glb", startPos: [-1.25, 0, 0.28], startYaw: 0.25, height: 1.75 },
            amy: { rig: amy.rig, assetRef: "v2/chars/amy_blender.glb", startPos: [0.0, 0, -0.18], startYaw: 0.0, height: 1.75 },
            ben: { rig: ben.rig, assetRef: "v2/chars/ben_v3_blender.glb", startPos: [1.3, 0, 0.28], startYaw: -0.35, height: 1.75 },
          },
          scenes: Object.fromEntries(acted.plan.scenes.map((s) => [s.id, { environmentRef: "clubhouse_stage_qa", environmentRoot: clubhouseStage }])),
        };
        const compiled = compileStoryPlan(acted.plan, bindings);
        if (!compiled.bundle) throw new Error(`Compilation failed: ${JSON.stringify(compiled.diagnostics)}`);
        const segment = compiled.bundle.segments[sceneIndex];
        if (!segment) throw new Error(`Compiled bundle missing scene index ${sceneIndex}`);

        const activeIds = segment.spec.characters.map((c) => c.id);
        for (const [id, inst] of Object.entries(actorMap)) {
          const present = activeIds.includes(id);
          inst.rig.root.visible = present;
          if (present) {
            const cSpec = segment.spec.characters.find((c) => c.id === id)!;
            inst.rig.root.position.set(cSpec.startPos[0], cSpec.startPos[1], cSpec.startPos[2]);
          }
        }

        const runner = await StoryTimelineRunner.prepare(segment.spec);
        const cameraCtl = createCameraController({ defaultAspect: runner.aspectInfo });

        const keyLight = new THREE.DirectionalLight(sceneIndex === 1 ? "#fff2dd" : "#ffd8ad", sceneIndex === 1 ? 2.1 : 1.9);
        keyLight.position.set(3.2, 6.5, 5.0);
        keyLight.castShadow = true;
        const lampGlow = new THREE.PointLight("#ffbd73", 1.8, 7, 1.5);
        lampGlow.position.set(-1.65, 1.35, -1.85);
        scene.add(keyLight, new THREE.HemisphereLight("#d8e8ff", "#665242", 0.75), lampGlow);

        if (!cancelled) {
          stateRef.current = { scene, camera, cameraCtl, runner, actors: actorMap, activeIds, sceneId: segment.sceneId };
          setReadyLabel(`${segment.sceneId} (${aspect})`);
          continueRender(handle);
        } else {
          runner.dispose();
        }
      } catch (error) {
        console.error("Phase6BStoryVisualQADemo initialization failed", error);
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
  }, [width, height, fps, sceneIndex]);

  useLayoutEffect(() => {
    const state = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const output = outputRef.current;
    if (!state || !composer || !glCanvas || !output || !readyLabel) return;
    const localTime = Math.min(state.runner.spec.duration, frame / fps);
    const evaluated = state.runner.evaluateAt(localTime);
    for (const id of state.activeIds) {
      const actor = state.actors[id];
      const frameActor = evaluated.actors[id];
      if (!actor || !frameActor) continue;
      applyStoryActorFrameToRig(actor.rig, frameActor, evaluated.time);
      updateBlenderHDFace(actor.face, evaluated.time, frameActor.facial.mood, frameActor.facial.activeWord, 0, frameActor.facial.sweat, frameActor.facial.forceTears, frameActor.facial.eyesClosed, frameActor.facial.cinema);
    }
    state.cameraCtl.applyPose(state.camera, evaluated.camera, { composer, aspectInfo: state.runner.aspectInfo });
    composer.render(state.scene, state.camera);
    const ctx = output.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    }
  }, [frame, fps, height, readyLabel, width]);

  return (
    <AbsoluteFill>
      <canvas ref={outputRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      <div
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          padding: "5px 10px",
          borderRadius: 6,
          backgroundColor: "rgba(15, 18, 24, 0.72)",
          color: "#e6edf3",
          fontFamily: "monospace",
          fontSize: 12,
          letterSpacing: 0.4,
          pointerEvents: "none",
        }}
      >
        DEV VISUAL QA ONLY (Phase 6B non-production) · Scene {sceneIndex + 1} · f{frame}
      </div>
    </AbsoluteFill>
  );
};
