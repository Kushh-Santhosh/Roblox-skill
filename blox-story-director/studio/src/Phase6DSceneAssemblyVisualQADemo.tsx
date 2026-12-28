import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2 } from "./reel001Envs";
import { attachBlenderHDFaceRig, enhanceBlenderCastTextures, updateBlenderHDFace } from "./comicFace2D";
import { bindR15Rig } from "./characterAnim";
import { createRealismComposer, enhanceCharacterHarmony, type RealismComposerHandle } from "./realismEngine";
import { createCameraController } from "./animation/camera";
import { applyStoryActorFrameToRig, StoryTimelineRunner } from "./storyReelOrchestrator";
import { compileStoryPlan } from "./story";
import type { SceneAssetManifest } from "./assets/manifest/assetManifest";
import {
  buildScenarioBundle,
  buildSceneRuntime,
  planSceneAssembly,
  type AssembledSceneRuntime,
  type AssemblyThreeAssetLoader,
  type Phase6DScenarioId,
} from "./sceneAssembly";

export type ShowcaseOverlayConfig = {
  chapterBadge: string;
  techSubtitle: string;
  captions: readonly { start: number; end: number; text: string }[];
};

export type Phase6DVisualQAProps = {
  scenario?: Phase6DScenarioId;
  showcaseOverlay?: ShowcaseOverlayConfig;
};

async function loadManifestHdrSky(
  baseUrl: string,
  renderer: THREE.WebGLRenderer,
  hdrPath: string,
): Promise<{ bg: THREE.Texture; env: THREE.Texture; dispose: () => void }> {
  const rel = hdrPath.replace(/^public\//, "");
  const hdrLoader = new HDRLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const bg = await hdrLoader.loadAsync(`${baseUrl}/${rel}`);
  bg.mapping = THREE.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(bg).texture;
  pmrem.dispose();
  return {
    bg,
    env,
    dispose: () => {
      bg.dispose();
      env.dispose();
    },
  };
}

async function loadManifestPbr(baseUrl: string, diffFilePath: string, rx: number, ry: number) {
  const rel = diffFilePath.replace(/^public\//, "");
  const m = /^(.+)_diff\.(jpg|png)$/i.exec(rel);
  const prefix = m ? m[1] : "v2/tex/dirty_concrete";
  const texLoader = new THREE.TextureLoader();
  const [map, normalMap, roughnessMap] = await Promise.all([
    texLoader.loadAsync(`${baseUrl}/${rel}`),
    texLoader.loadAsync(`${baseUrl}/${prefix}_nor.png`).catch(() => undefined),
    texLoader.loadAsync(`${baseUrl}/${prefix}_rough.jpg`).catch(() => undefined),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const tx of [map, normalMap, roughnessMap]) {
    if (!tx) continue;
    tx.wrapS = THREE.RepeatWrapping;
    tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(rx, ry);
    tx.anisotropy = 8;
  }
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap?.dispose();
      roughnessMap?.dispose();
    },
  };
}

/**
 * Isolated development-only Visual QA composition for Phase 6D (`src/sceneAssembly/`).
 * Strictly drives assembly through `planSceneAssembly()` -> `buildSceneRuntime()` ->
 * `compileStoryPlan()` -> `StoryTimelineRunner.prepare()`, with zero manual scene staging.
 */
export const Phase6DSceneAssemblyVisualQADemo: React.FC<Phase6DVisualQAProps> = ({
  scenario = "abandoned_classroom",
  showcaseOverlay,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outputRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    runtime: AssembledSceneRuntime;
    runner: StoryTimelineRunner;
    camera: THREE.PerspectiveCamera;
    cameraCtl: ReturnType<typeof createCameraController>;
    badge: string;
  } | null>(null);
  const [badge, setBadge] = useState<string | null>(null);

  useEffect(() => {
    const handle = delayRender(`Prepare Phase6DSceneAssemblyVisualQADemo:${scenario}`);
    let cancelled = false;
    let disposed = false;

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
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.85,
      strength: 0.13,
      radius: 0.3,
      dofMaxBlur: 0.0014,
    });
    composerRef.current = composer;

    const disposeRenderer = () => {
      if (disposed) return;
      disposed = true;
      composer.dispose();
      renderer.dispose();
    };

    void (async () => {
      try {
        const aspect = width > height ? ("landscape_16_9" as const) : ("portrait_9_16" as const);
        const baseUrl = staticFile("").replace(/\/$/, "");

        let overrideManifest: SceneAssetManifest | undefined;
        if (scenario === "abandoned_classroom") {
          const res = await fetch(`${baseUrl}/assets_6c/manifests/abandoned_school_midnight_scene_01.manifest.json`);
          if (res.ok) {
            overrideManifest = (await res.json()) as SceneAssetManifest;
          }
        }

        const bundle = await buildScenarioBundle(scenario, { aspect, frameRate: fps, overrideManifest });
        const assemblyPlan = planSceneAssembly({
          storyPlan: bundle.storyPlan,
          sceneId: bundle.sceneId,
          brief: bundle.brief,
          manifest: bundle.manifest,
        });

        renderer.toneMappingExposure = assemblyPlan.lighting.exposure;
        const vault = await createAssetVaultV2(baseUrl, renderer);

        const loader: AssemblyThreeAssetLoader = {
          loadGlb: (filePath) => vault.loadGlb(filePath.replace(/^public\//, "")),
          loadHdrSky: (skyPath) => loadManifestHdrSky(baseUrl, renderer, skyPath),
          loadPbrTextures: (diffPath, rx, ry) => loadManifestPbr(baseUrl, diffPath, rx, ry),
          loadCharacterRig: async (charSpec) => {
            const obj = await vault.loadGlb(charSpec.filePath.replace(/^public\//, ""));
            obj.name = `AssemblyChar_${charSpec.id}`;
            enhanceBlenderCastTextures(obj);
            enhanceCharacterHarmony(obj);
            const rig = bindR15Rig(obj);
            const slugKey = charSpec.id === "ben" ? "ben_v3" : charSpec.id === "noah" ? "noah_v3" : charSpec.id;
            const skinHex = vault.castMeta[slugKey] ?? "#efbe9f";
            const face = attachBlenderHDFaceRig(obj, vault.faces, skinHex);
            return { rig, face };
          },
        };

        const runtime = await buildSceneRuntime(assemblyPlan, loader);
        if (cancelled) {
          runtime.dispose();
          return;
        }

        const targetScene = bundle.storyPlan.scenes.find((s) => s.id === bundle.sceneId)!;
        const singleScenePlan = { ...bundle.storyPlan, scenes: [targetScene] };
        const compiled = compileStoryPlan(singleScenePlan, runtime.runtimeBindings);
        if (!compiled.bundle) {
          runtime.dispose();
          throw new Error(`Phase 6A compilation failed: ${JSON.stringify(compiled.diagnostics)}`);
        }

        const segment = compiled.bundle.segments.find((s) => s.sceneId === bundle.sceneId);
        if (!segment) {
          runtime.dispose();
          throw new Error(`Compiled bundle missing assembled scene "${bundle.sceneId}".`);
        }

        const runner = await StoryTimelineRunner.prepare(segment.spec);
        const camera = new THREE.PerspectiveCamera(46, width / height, 0.08, 120);
        const cameraCtl = createCameraController({ defaultAspect: runner.aspectInfo });
        const summary = `${scenario} · ${assemblyPlan.environmentKind} · ${assemblyPlan.characters.length}c · hash:${assemblyPlan.assemblyHash.slice(0, 8)}`;

        if (!cancelled) {
          stateRef.current = { runtime, runner, camera, cameraCtl, badge: summary };
          setBadge(summary);
          continueRender(handle);
        } else {
          runner.dispose();
          runtime.dispose();
        }
      } catch (err) {
        console.error("Phase6DSceneAssemblyVisualQADemo failed", err);
        disposeRenderer();
        cancelRender(err instanceof Error ? err : new Error(String(err)));
      }
    })();

    return () => {
      cancelled = true;
      stateRef.current?.runner.dispose();
      stateRef.current?.runtime.dispose();
      stateRef.current = null;
      disposeRenderer();
    };
  }, [scenario, width, height, fps]);

  useLayoutEffect(() => {
    const state = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const output = outputRef.current;
    if (!state || !composer || !glCanvas || !output || !badge) return;

    const t = Math.min(state.runner.spec.duration, frame / fps);

    // Deterministic practical light flicker & ambient atmospheric dust drift
    for (const fl of state.runtime.flickerLights) {
      const pulse = fl.baseIntensity + 0.45 * Math.sin(t * fl.speed + fl.seed) + 0.25 * Math.sin(t * 2.1 * fl.speed);
      fl.light.intensity = Math.max(0.7, pulse);
    }
    if (state.runtime.dustSystem) {
      const attr = state.runtime.dustSystem.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < state.runtime.dustSystem.baseY.length; i++) {
        attr.setY(i, state.runtime.dustSystem.baseY[i] + Math.sin(t * 1.05 + i * 0.65) * 0.07);
      }
      attr.needsUpdate = true;
    }

    const evaluated = state.runner.evaluateAt(t);
    for (const [id, charRuntime] of state.runtime.charactersById.entries()) {
      const frameActor = evaluated.actors[id];
      if (!frameActor) continue;
      applyStoryActorFrameToRig(charRuntime.rig, frameActor, evaluated.time);
      updateBlenderHDFace(
        charRuntime.face,
        evaluated.time,
        frameActor.facial.mood,
        frameActor.facial.activeWord,
        0,
        frameActor.facial.sweat,
        frameActor.facial.forceTears,
        frameActor.facial.eyesClosed,
        frameActor.facial.cinema,
      );
    }

    // Camera containment and sightlines are resolved directly inside the Phase 6D + Phase 5E runtime pipeline
    state.cameraCtl.applyPose(state.camera, evaluated.camera, {
      composer,
      aspectInfo: state.runner.aspectInfo,
    });
    composer.render(state.runtime.threeScene, state.camera);

    const ctx = output.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    }
  }, [frame, fps, height, badge, width]);

  const localSec = frame / fps;
  const activeCaption = showcaseOverlay?.captions.find((c) => localSec >= c.start && localSec < c.end);

  return (
    <AbsoluteFill>
      <canvas ref={outputRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {showcaseOverlay ? (
        <>
          <div
            style={{
              position: "absolute",
              top: 34,
              left: 26,
              padding: "10px 14px",
              borderRadius: 12,
              background: "linear-gradient(135deg, rgba(11,16,28,0.84), rgba(22,32,54,0.72))",
              border: "1px solid rgba(165, 200, 255, 0.35)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
              color: "#eef5ff",
              fontFamily: "system-ui, -apple-system, sans-serif",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1.1, color: "#7cc2ff" }}>
              {showcaseOverlay.chapterBadge}
            </div>
            <div style={{ fontSize: 11, fontWeight: 500, opacity: 0.9, marginTop: 2 }}>
              {showcaseOverlay.techSubtitle}
            </div>
          </div>
          {activeCaption ? (
            <div
              style={{
                position: "absolute",
                left: 28,
                right: 28,
                bottom: 76,
                display: "flex",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  padding: "9px 16px",
                  borderRadius: 12,
                  backgroundColor: "rgba(8, 11, 18, 0.76)",
                  border: "1px solid rgba(255,255,255,0.18)",
                  color: "#ffffff",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  fontSize: 23,
                  fontWeight: 800,
                  lineHeight: 1.24,
                  textAlign: "center",
                  textTransform: "uppercase",
                  letterSpacing: 0.45,
                  textShadow: "0 2px 8px rgba(0,0,0,0.85)",
                }}
              >
                {activeCaption.text}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div
          style={{
            position: "absolute",
            top: 14,
            left: 14,
            padding: "5px 10px",
            borderRadius: 6,
            backgroundColor: "rgba(10, 14, 22, 0.76)",
            color: "#d4e6ff",
            fontFamily: "monospace",
            fontSize: 12,
            letterSpacing: 0.4,
            pointerEvents: "none",
          }}
        >
          DEV VISUAL QA ONLY (Phase 6D Scene Assembly) · {badge ?? "loading"} · f{frame}
        </div>
      )}
    </AbsoluteFill>
  );
};
