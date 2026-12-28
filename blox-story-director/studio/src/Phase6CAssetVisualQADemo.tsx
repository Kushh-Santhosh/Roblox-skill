import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2 } from "./reel001Envs";
import { attachBlenderHDFaceRig, enhanceBlenderCastTextures, updateBlenderHDFace } from "./comicFace2D";
import { bindR15Rig } from "./characterAnim";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  enhanceCharacterHarmony,
  type RealismComposerHandle,
} from "./realismEngine";
import { createCameraController } from "./animation/camera";
import { applyStoryActorFrameToRig, StoryTimelineRunner, type StoryReelSpec } from "./storyReelOrchestrator";
import type { AssetManifestEntry, SceneAssetManifest } from "./assets/manifest/assetManifest";

function publicRel(filePath: string): string {
  return filePath.replace(/^public\//, "");
}

function requireManifestEntry(manifest: SceneAssetManifest, needle: string): AssetManifestEntry {
  const hit = manifest.entries.find((e) => e.needId.includes(needle));
  if (!hit || !hit.selectedAssetId || !hit.filePath || hit.validationStatus === "rejected") {
    throw new Error(
      `Phase6CAssetVisualQADemo requires valid resolved manifest entry matching "${needle}" in ${manifest.manifestId}.`,
    );
  }
  return hit;
}

function texturePrefixFromPath(filePath: string): string {
  const rel = publicRel(filePath);
  const m = /v2\/tex\/(.+)_(diff|nor|rough|disp)\.(jpg|png)$/i.exec(rel);
  if (m) return m[1];
  return "dirty_concrete";
}

function validateAndTagClassroomShell(shellRoot: THREE.Object3D, floorPbr: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }) {
  const meshNames: string[] = [];
  shellRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshNames.push(mesh.name);
    mesh.receiveShadow = true;
    mesh.castShadow = /WindowMullion|Baseboard|DoorFrame/i.test(mesh.name);
    if (/ClassroomShellFloor/i.test(mesh.name)) {
      mesh.userData.physicsRole = "floor";
      mesh.material = new THREE.MeshStandardMaterial({
        map: floorPbr.map,
        normalMap: floorPbr.normalMap,
        roughnessMap: floorPbr.roughnessMap,
        color: "#9a968b",
        roughness: 0.9,
      });
    } else if (/ShellRearWall|ShellRightWall|ShellFrontWall|ShellLeftApron|ShellLeftHeader|ShellLeftPillar/i.test(mesh.name)) {
      mesh.userData.physicsRole = "wall";
    } else {
      mesh.userData.physicsRole = "ignore";
    }
  });
  const requiredStructural = ["ClassroomShellFloor", "ShellRearWall", "ShellRightWall", "ShellFrontWall", "ShellCeilingDeck"];
  const missing = requiredStructural.filter((req) => !meshNames.some((nm) => nm.includes(req)));
  if (missing.length > 0) {
    throw new Error(`Resolved env_classroom shell lacks required enclosure structures: ${missing.join(", ")}`);
  }
}

/**
 * Isolated development-only Visual QA composition for Phase 6C.
 * Reads the prepared Phase 6C manifest (`abandoned_school_midnight_scene_01.manifest.json`)
 * and assembles real V2 assets + newly generated procedural Blender GLBs (`desks`,
 * `chairs`, `damaged lockers`, `mysterious notebook`, `scattered papers`, `chalkboard wall`,
 * `flickering fluorescent ceiling light`) to inspect scale, textures, geometry, and lighting
 * across 9:16 and 16:9 without modifying production compositions.
 */
export const Phase6CAssetVisualQADemo: React.FC = () => {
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
    milo: {
      rig: ReturnType<typeof bindR15Rig>;
      face: ReturnType<typeof attachBlenderHDFaceRig>;
    };
    flickerLight: THREE.PointLight;
    dustPoints: THREE.Points;
    dustBaseY: Float32Array;
    manifestSummary: string;
  } | null>(null);
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const handle = delayRender("Prepare Phase6CAssetVisualQADemo");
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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.38,
      strength: 0.2,
      radius: 0.35,
      dofMaxBlur: 0.0018,
    });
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
        const manifestRes = await fetch(`${baseUrl}/assets_6c/manifests/abandoned_school_midnight_scene_01.manifest.json`);
        if (!manifestRes.ok) {
          throw new Error("Missing Phase 6C demo manifest; run scripts/demo_phase6c_asset_pipeline.ts first.");
        }
        const manifest = (await manifestRes.json()) as SceneAssetManifest;
        if (!manifest.coveragePassed) {
          throw new Error(`Phase 6C manifest "${manifest.manifestId}" failed coverage gate: ${manifest.coverageDiagnostics.map((d) => d.message).join("; ")}`);
        }

        const envEntry = requireManifestEntry(manifest, "env_classroom");
        const charEntry = requireManifestEntry(manifest, "char_milo");
        const deskEntry = requireManifestEntry(manifest, "furn_desks");
        const chairEntry = requireManifestEntry(manifest, "furn_chairs");
        const lockerEntry = requireManifestEntry(manifest, "furn_lockers");
        const notebookEntry = requireManifestEntry(manifest, "prop_notebook");
        const papersEntry = requireManifestEntry(manifest, "prop_papers");
        const lightEntry = requireManifestEntry(manifest, "light_fluorescent");
        const texFloorEntry = requireManifestEntry(manifest, "tex_floor");
        const skyEntry = requireManifestEntry(manifest, "sky_hdri");

        const scene = new THREE.Scene();
        const fogDensity = manifest.lightingAndAtmosphere?.fogDensity ?? 0.028;
        scene.fog = new THREE.FogExp2("#0d1522", fogDensity);
        const camera = new THREE.PerspectiveCamera(46, width / height, 0.08, 120);

        const texPrefix = texturePrefixFromPath(texFloorEntry.filePath!);
        const vault = await createAssetVaultV2(baseUrl, renderer);
        const [nightSky, floorTex] = await Promise.all([
          loadManifestHdrSky(baseUrl, renderer, publicRel(skyEntry.filePath!)),
          vaultPromisePbr(baseUrl, renderer, texPrefix, 6, 6),
        ]);

        applyCloudSkyToScene(scene, nightSky, {
          bgIntensity: 0.42,
          envIntensity: 0.36,
          skyYawRad: 0.35,
        });

        const roomContainer = new THREE.Group();
        roomContainer.name = "AbandonedSchoolContainer";

        // Load enclosed classroom shell, furniture, props, lighting, and character directly from Phase 6C manifest paths
        const [envShellGlb, charMiloGlb, deskGlb, chairGlb, lockerGlb, notebookGlb, papersGlb, lightGlb] = await Promise.all([
          vault.loadGlb(publicRel(envEntry.filePath!)),
          vault.loadGlb(publicRel(charEntry.filePath!)),
          vault.loadGlb(publicRel(deskEntry.filePath!)),
          vault.loadGlb(publicRel(chairEntry.filePath!)),
          vault.loadGlb(publicRel(lockerEntry.filePath!)),
          vault.loadGlb(publicRel(notebookEntry.filePath!)),
          vault.loadGlb(publicRel(papersEntry.filePath!)),
          vault.loadGlb(publicRel(lightEntry.filePath!)),
        ]);

        envShellGlb.name = "AbandonedClassroomShellSet";
        validateAndTagClassroomShell(envShellGlb, floorTex);
        roomContainer.add(envShellGlb);

        // Damaged steel lockers visibly staged inside the classroom along the right-rear wall
        lockerGlb.name = "SchoolLockersBank";
        lockerGlb.userData.physicsRole = "furniture";
        lockerGlb.position.set(1.85, 0, -2.05);
        lockerGlb.rotation.y = -0.38;
        roomContainer.add(lockerGlb);

        // Hero desk + chair staged beside Milo holding the mysterious notebook
        const heroDesk = deskGlb.clone(true);
        heroDesk.name = "HeroStudentDesk";
        heroDesk.userData.physicsRole = "furniture";
        heroDesk.position.set(0.42, 0.04, -0.05);
        heroDesk.rotation.y = -0.18;
        roomContainer.add(heroDesk);

        const heroChair = chairGlb.clone(true);
        heroChair.name = "HeroStudentChair";
        heroChair.userData.physicsRole = "furniture";
        heroChair.position.set(0.48, 0.04, -0.62);
        heroChair.rotation.y = 0.22;
        roomContainer.add(heroChair);

        // Mysterious leather notebook resting squarely on HeroStudentDesk
        notebookGlb.name = "HeroMysteriousNotebook";
        notebookGlb.userData.physicsRole = "ignore";
        notebookGlb.position.set(0.38, 0.815, -0.06);
        notebookGlb.rotation.y = -0.38;
        roomContainer.add(notebookGlb);

        // Background desk & tilted chair row for authentic classroom density
        const backDeskL = deskGlb.clone(true);
        backDeskL.name = "BackStudentDeskL";
        backDeskL.userData.physicsRole = "furniture";
        backDeskL.position.set(-1.35, 0.04, -1.35);
        backDeskL.rotation.y = 0.14;
        roomContainer.add(backDeskL);

        const backChairL = chairGlb.clone(true);
        backChairL.name = "BackStudentChairL";
        backChairL.userData.physicsRole = "furniture";
        backChairL.position.set(-1.38, 0.04, -1.92);
        backChairL.rotation.y = -0.25;
        roomContainer.add(backChairL);

        // Scattered papers on desk and floor
        const floorPapers = papersGlb.clone(true);
        floorPapers.name = "ScatteredFloorPapers";
        floorPapers.userData.physicsRole = "ignore";
        floorPapers.position.set(-0.35, 0.044, 0.28);
        roomContainer.add(floorPapers);

        const deskPapers = papersGlb.clone(true);
        deskPapers.name = "ScatteredDeskPapers";
        deskPapers.userData.physicsRole = "ignore";
        deskPapers.position.set(0.62, 0.812, 0.04);
        deskPapers.scale.setScalar(0.68);
        roomContainer.add(deskPapers);

        // Flickering overhead fluorescent light fixture hung cleanly under ceiling
        lightGlb.name = "FlickeringCeilingFixture";
        lightGlb.userData.physicsRole = "ignore";
        lightGlb.position.set(0.05, 2.86, -0.45);
        roomContainer.add(lightGlb);

        scene.add(roomContainer);

        // Milo (R15 V2 character loaded directly from manifest path) enters frightened at midnight facing foreground/desk
        charMiloGlb.name = "MidnightMilo";
        enhanceBlenderCastTextures(charMiloGlb);
        enhanceCharacterHarmony(charMiloGlb);
        scene.add(charMiloGlb);
        const miloRig = bindR15Rig(charMiloGlb);
        const miloFace = attachBlenderHDFaceRig(charMiloGlb, vault.faces, vault.castMeta.milo ?? "#efbe9f");
        const milo = { rig: miloRig, face: miloFace };
        milo.rig.root.position.set(-0.62, 0.04, 0.32);

        const spec: StoryReelSpec = {
          metadata: { id: "phase6c_abandoned_school_qa", title: "Phase 6C Abandoned Classroom QA" },
          frameRate: fps,
          duration: 6.2,
          aspect: { width, height },
          scene: { id: "abandoned_classroom", environmentRoot: roomContainer },
          characters: [
            {
              id: "milo",
              role: "protagonist",
              assetRef: publicRel(charEntry.filePath!),
              rig: milo.rig,
              height: 1.75,
              startPos: [-0.62, 0.04, 0.32],
              startYaw: 0.22,
              blinkSeed: 0.35,
              emotionSegments: [{ emotion: "scared", intensity: 0.85, start: 0.1, fadeDuration: 0.35 }],
            },
          ],
          dialogue: [
            {
              id: "milo_whisper",
              start: 4.0,
              end: 5.9,
              speakerId: "milo",
              text: "Who left this notebook here?",
              tone: "tense",
              emotion: "scared",
              emotionIntensity: 0.85,
              preferShot: "medium_full",
            },
          ],
          actionEvents: [
            {
              id: "milo_point_notebook",
              kind: "point",
              start: 2.2,
              end: 4.0,
              duration: 1.8,
              actorId: "milo",
              worldTarget: [0.38, 0.78, -0.06],
              emotion: "scared",
              intensity: 0.85,
              preferShot: "medium_full",
            },
          ],
          storyBeats: [
            {
              id: "establish_midnight_room",
              kind: "establishing",
              start: 0,
              end: 2.2,
              primaryCharacterId: "milo",
              preferredShot: "wide",
              preferredMovement: "push_in",
              emotionalIntensity: 0.75,
            },
            {
              id: "reveal_notebook",
              kind: "discovery",
              start: 2.2,
              end: 4.0,
              primaryCharacterId: "milo",
              preferredShot: "medium_full",
              preferredMovement: "none",
              emotionalIntensity: 0.82,
            },
          ],
          composition: { enabled: true },
          continuity: { enabled: true },
        };

        const runner = await StoryTimelineRunner.prepare(spec);
        const cameraCtl = createCameraController({ defaultAspect: runner.aspectInfo });

        // Midnight moonlight key + flickering ceiling light + desk rim light (no harsh geometric cone edge)
        const moonLight = new THREE.DirectionalLight("#88b2f2", 2.05);
        moonLight.position.set(-4.5, 3.1, 2.4);
        moonLight.castShadow = true;
        moonLight.shadow.mapSize.set(2048, 2048);

        const flickerLight = new THREE.PointLight("#cfe6ff", 2.4, 9.0, 1.4);
        flickerLight.position.set(0.05, 2.72, -0.45);
        flickerLight.castShadow = true;

        const deskRim = new THREE.SpotLight("#9cc4ff", 2.4, 7.5, Math.PI * 0.28, 0.82);
        deskRim.position.set(-2.1, 2.25, 0.95);
        deskRim.target.position.set(0.38, 0.82, -0.06);

        // Deterministic fine dust motes kept subtle in frame periphery
        const moteCount = 65;
        const motePositions = new Float32Array(moteCount * 3);
        const dustBaseY = new Float32Array(moteCount);
        for (let i = 0; i < moteCount; i++) {
          const sx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
          const sy = ((Math.sin(i * 78.233 + 1.3) * 43758.5453) % 1 + 1) % 1;
          const sz = ((Math.sin(i * 39.425 + 2.7) * 43758.5453) % 1 + 1) % 1;
          motePositions[i * 3 + 0] = -2.2 + sx * 4.2;
          dustBaseY[i] = 0.25 + sy * 2.1;
          motePositions[i * 3 + 1] = dustBaseY[i];
          motePositions[i * 3 + 2] = -2.2 + sz * 2.5;
        }
        const dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
        const dustPoints = new THREE.Points(
          dustGeo,
          new THREE.PointsMaterial({ color: "#b9d3ff", size: 0.02, transparent: true, opacity: 0.45, depthWrite: false }),
        );

        scene.add(moonLight, new THREE.HemisphereLight("#425c82", "#1b1c20", 0.62), flickerLight, deskRim, deskRim.target, dustPoints);

        if (!cancelled) {
          stateRef.current = {
            scene,
            camera,
            cameraCtl,
            runner,
            milo,
            flickerLight,
            dustPoints,
            dustBaseY,
            manifestSummary: `${manifest.resolvedCount}/${manifest.requiredCount} assets (${manifest.manifestHash.slice(0, 8)})`,
          };
          setLabel(stateRef.current.manifestSummary);
          continueRender(handle);
        } else {
          runner.dispose();
        }
      } catch (err) {
        console.error("Phase6CAssetVisualQADemo failed", err);
        disposeResources();
        cancelRender(err instanceof Error ? err : new Error(String(err)));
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
    const glCanvas = glCanvasRef.current;
    const output = outputRef.current;
    if (!state || !composer || !glCanvas || !output || !label) return;

    const t = Math.min(state.runner.spec.duration, frame / fps);
    // Deterministic ceiling flicker envelope
    const pulse = 1.9 + 0.55 * Math.sin(t * 9.0) + 0.35 * Math.sin(t * 23.0);
    state.flickerLight.intensity = Math.max(0.85, pulse);

    // Deterministic dust drift
    const attr = state.dustPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < state.dustBaseY.length; i++) {
      attr.setY(i, state.dustBaseY[i] + Math.sin(t * 1.1 + i * 0.7) * 0.08);
    }
    attr.needsUpdate = true;

    const evaluated = state.runner.evaluateAt(t);
    const frameActor = evaluated.actors.milo;
    applyStoryActorFrameToRig(state.milo.rig, frameActor, evaluated.time);
    updateBlenderHDFace(
      state.milo.face,
      evaluated.time,
      frameActor.facial.mood,
      frameActor.facial.activeWord,
      0,
      frameActor.facial.sweat,
      frameActor.facial.forceTears,
      frameActor.facial.eyesClosed,
      frameActor.facial.cinema,
    );

    // Show close-up view of the hero notebook + desk mid-clip (t in [2.2, 3.6]) for Visual QA detail check
    const pose =
      t >= 2.2 && t <= 3.6
        ? {
            ...evaluated.camera,
            position: [0.06, 1.18, 0.72] as [number, number, number],
            target: [0.38, 0.78, -0.04] as [number, number, number],
            fov: 38,
          }
        : evaluated.camera;

    state.cameraCtl.applyPose(state.camera, pose, { composer, aspectInfo: state.runner.aspectInfo });
    composer.render(state.scene, state.camera);
    const ctx = output.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    }
  }, [frame, fps, height, label, width]);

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
          backgroundColor: "rgba(10, 14, 22, 0.76)",
          color: "#cfe3ff",
          fontFamily: "monospace",
          fontSize: 12,
          letterSpacing: 0.4,
          pointerEvents: "none",
        }}
      >
        DEV VISUAL QA ONLY (Phase 6C Asset Intelligence) · {label ?? "loading"} · f{frame}
      </div>
    </AbsoluteFill>
  );
};

async function loadManifestHdrSky(
  baseUrl: string,
  renderer: THREE.WebGLRenderer,
  relHdrPath: string,
): Promise<{ bg: THREE.Texture; env: THREE.Texture }> {
  const hdrLoader = new HDRLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const bg = await hdrLoader.loadAsync(`${baseUrl}/${relHdrPath}`);
  bg.mapping = THREE.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(bg).texture;
  pmrem.dispose();
  return { bg, env };
}

async function vaultPromisePbr(baseUrl: string, _renderer: THREE.WebGLRenderer, prefix: string, rx: number, ry: number) {
  const texLoader = new THREE.TextureLoader();
  const [map, normalMap, roughnessMap] = await Promise.all([
    texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_diff.jpg`),
    texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_nor.png`),
    texLoader.loadAsync(`${baseUrl}/v2/tex/${prefix}_rough.jpg`),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const tx of [map, normalMap, roughnessMap]) {
    tx.wrapS = THREE.RepeatWrapping;
    tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(rx, ry);
    tx.anisotropy = 8;
  }
  return { map, normalMap, roughnessMap };
}
