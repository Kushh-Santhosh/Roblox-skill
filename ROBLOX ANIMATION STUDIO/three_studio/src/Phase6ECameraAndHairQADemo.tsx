import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createAssetVaultV2 } from "./reel001Envs";
import { attachBlenderHDFaceRig, enhanceBlenderCastTextures, updateBlenderHDFace, type BlenderHDFaceRig } from "./comicFace2D";
import { applyBodyPose, bindR15Rig, type R15Rig } from "./characterAnim";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  enhanceCharacterHarmony,
  type RealismComposerHandle,
} from "./realismEngine";
import {
  buildScenarioBundle,
  buildSceneRuntime,
  planSceneAssembly,
  type AssembledSceneRuntime,
  type AssemblyThreeAssetLoader,
} from "./sceneAssembly";
import {
  CameraTimeline,
  composeCameraShot,
  controlledPushIn,
  createCameraAspectInfo,
  createCameraController,
  emotionalCloseUp,
  fullShot,
  gentleLateral,
  mediumShot,
  sampleCameraVelocityAndJerk,
  shotScaleTransition,
  slowPullOut,
  slowPushIn,
  staticEmotionalCloseUp,
  trackingMovement,
  wideShot,
  type CameraPoseState,
  type CameraShotClip,
} from "./animation/camera";
import { createCompositionSolver } from "./animation/composition";
import {
  attachDynamicHairToRig,
  createHairGeometryLibrary,
  evaluateHairDynamicsAt,
  updateCharactersHairDeterministically,
  type CharacterHairRig,
  type HairGeometryLibraryLike,
  type HairStylePreset,
  type HairWindConfig,
  type HeadKinematicsSample,
} from "./animation/hair";
import { applyStoryActorFrameToRig, StoryTimelineRunner } from "./storyReelOrchestrator";
import { compileStoryPlan } from "./story";

export type Phase6EQAMode =
  | "camera_sequence"
  | "hair_motion"
  | "hair_compare"
  | "camera_indoor";

export type Phase6ECameraAndHairQAProps = {
  mode?: Phase6EQAMode;
  legacyComparison?: boolean;
};

type HairActorEntry = {
  id: string;
  preset: HairStylePreset;
  rig: R15Rig;
  face: BlenderHDFaceRig | null;
  hair: CharacterHairRig | null;
  basePos: [number, number, number];
  baseYaw: number;
};

async function loadHdrEnv(baseUrl: string, renderer: THREE.WebGLRenderer, relPath: string) {
  const hdrLoader = new HDRLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const bg = await hdrLoader.loadAsync(`${baseUrl}/${relPath.replace(/^public\//, "")}`);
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

async function loadPbrFloor(baseUrl: string, diffRelPath: string, rx: number, ry: number) {
  const rel = diffRelPath.replace(/^public\//, "");
  const m = /^(.+)_diff\.(jpg|png)$/i.exec(rel);
  const prefix = m ? m[1] : "v2/tex/dirty_concrete";
  const loader = new THREE.TextureLoader();
  const [map, normalMap, roughnessMap] = await Promise.all([
    loader.loadAsync(`${baseUrl}/${rel}`),
    loader.loadAsync(`${baseUrl}/${prefix}_nor.png`).catch(() => undefined),
    loader.loadAsync(`${baseUrl}/${prefix}_rough.jpg`).catch(() => undefined),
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

function groundActorToZero(root: THREE.Object3D, rig: R15Rig, targetHeight = 1.65) {
  root.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const rawH = Math.max(0.5, box.max.y - box.min.y);
  if (rig.pelvis && Math.abs(box.min.y) > 1e-4) {
    rig.pelvis.position.y -= box.min.y;
    rig.restPelvisY = rig.pelvis.position.y;
  }
  root.scale.setScalar(targetHeight / rawH);
  root.updateMatrixWorld(true);
}

/** Deterministic choreography script for the standalone Phase 6E Hair Motion & Comparison stage. */
function evaluateHairDemoActorState(id: string, t: number): {
  pos: [number, number, number];
  yaw: number;
  headYaw: number;
  headPitch: number;
  bodyState: "idle" | "talk" | "walk" | "run";
  speedMps: number;
  wind?: HairWindConfig;
  label: string;
} {
  // Actor x-slots cleanly inside portrait 9:16 group shot framing
  const slotX = id === "amy" ? -1.12 : id === "milo" ? 0 : 1.12;
  const baseYaw = id === "amy" ? 0.15 : id === "ben_v3" ? -0.15 : 0;

  // Segment 1 (0..1.6s): Stationary calm -> verify 0 motion / 0 jitter
  if (t < 1.6) {
    return {
      pos: [slotX, 0, 0],
      yaw: baseYaw,
      headYaw: 0,
      headPitch: 0,
      bodyState: "idle",
      speedMps: 0,
      label: "1. Stationary Calm (0 Motion)",
    };
  }

  // Segment 2 (1.6..3.8s): Crisp head turns (left -> right -> nod) -> verify lag + follow-through
  if (t < 3.8) {
    const u = (t - 1.6) / 2.2;
    const headYaw = Math.sin(u * Math.PI * 2.5) * 0.65;
    const headPitch = Math.sin(u * Math.PI * 3.0) * 0.22;
    return {
      pos: [slotX, 0, 0],
      yaw: baseYaw,
      headYaw,
      headPitch,
      bodyState: "talk",
      speedMps: 0,
      label: "2. Head Turn Follow-Through & Settle",
    };
  }

  // Segment 3 (3.8..6.0s): Natural walking forward (steady 1.55 m/s)
  if (t < 6.0) {
    const dt = t - 3.8;
    const zWalk = Math.min(2.2, dt * 1.35);
    return {
      pos: [slotX, 0, zWalk],
      yaw: 0,
      headYaw: Math.sin(t * 2.2) * 0.08,
      headPitch: 0,
      bodyState: "walk",
      speedMps: 1.35,
      label: "3. Walking Stride Rhythm",
    };
  }

  // Segment 4 (6.0..8.6s): Fast run forward followed by hard sudden stop at t = 7.45s -> overshoot + settle
  if (t < 8.6) {
    const startZ = 2.97;
    if (t < 7.45) {
      const dt = t - 6.0;
      const runSpeed = 3.25;
      return {
        pos: [slotX, 0, startZ + dt * runSpeed],
        yaw: 0,
        headYaw: 0,
        headPitch: -0.06,
        bodyState: "run",
        speedMps: runSpeed,
        label: "4A. Running Airflow Drag",
      };
    }
    // Sudden deceleration stop: brief eased decel (0.14s) then locked stop while hair overshoots & settles
    const dtStop = t - 7.45;
    const stopOffset = 1.45 * 3.25 + (dtStop < 0.14 ? 3.25 * dtStop * (1 - dtStop / 0.28) : 3.25 * 0.07);
    const speedMps = dtStop < 0.14 ? 3.25 * (1 - dtStop / 0.14) : 0;
    return {
      pos: [slotX, 0, startZ + stopOffset],
      yaw: 0,
      headYaw: 0,
      headPitch: dtStop < 0.35 ? 0.12 * Math.sin((dtStop / 0.35) * Math.PI) : 0,
      bodyState: speedMps > 0.2 ? "run" : "idle",
      speedMps,
      label: "4B. Sudden Stop Overshoot & Settle",
    };
  }

  // Segment 5 (8.6..12.0s): Strong side/front breeze while standing calmly -> wind sweep across styles
  const gustT = t - 8.6;
  const gustSpeed = 2.2 + 2.4 * Math.sin(Math.min(1, gustT / 3.0) * Math.PI);
  return {
    pos: [slotX, 0, 7.91],
    yaw: id === "amy" ? -0.35 : id === "ben_v3" ? 0.35 : 0.1,
    headYaw: Math.sin(gustT * 1.4) * 0.2,
    headPitch: 0,
    bodyState: "idle",
    speedMps: 0,
    wind: {
      directionX: 0.85,
      directionZ: -0.52,
      speedMps: gustSpeed,
      gustAmplitude: 0.42,
      gustFrequencyHz: 0.9,
      turbulence: 1.2,
    },
    label: "5. Multi-Character Wind & Style Showcase",
  };
}

function poseActorForHairStage(
  entry: HairActorEntry,
  state: ReturnType<typeof evaluateHairDemoActorState>,
  t: number,
) {
  entry.rig.root.position.set(state.pos[0], state.pos[1], state.pos[2]);
  entry.rig.root.rotation.set(0, state.yaw, 0);
  applyBodyPose(entry.rig, state.bodyState, t);
  if (entry.rig.headJ) {
    entry.rig.headJ.rotation.y += state.headYaw;
    entry.rig.headJ.rotation.x += state.headPitch;
  }
  entry.rig.root.updateMatrixWorld(true);
}

export const Phase6ECameraAndHairQADemo: React.FC<Phase6ECameraAndHairQAProps> = ({
  mode = "camera_sequence",
  legacyComparison = false,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outputRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);

  const cameraSceneRef = useRef<{
    runtime: AssembledSceneRuntime;
    runner: StoryTimelineRunner;
    cameraTimeline: CameraTimeline;
    camera: THREE.PerspectiveCamera;
    cameraCtl: ReturnType<typeof createCameraController>;
    compSolver: ReturnType<typeof createCompositionSolver>;
    heroPosAt: (t: number) => [number, number, number];
    heroYawAt: (t: number) => number;
    duration: number;
  } | null>(null);

  const hairStageRef = useRef<{
    scene: THREE.Scene;
    actors: Map<string, HairActorEntry>;
    library: HairGeometryLibraryLike;
    camera: THREE.PerspectiveCamera;
    cameraCtl: ReturnType<typeof createCameraController>;
    cameraTimeline: CameraTimeline;
    skyHandle?: { dispose: () => void };
    floorTex?: { dispose: () => void };
    ownedMeshes: { geo: THREE.BufferGeometry; mat: THREE.Material }[];
    duration: number;
  } | null>(null);

  const [hudText, setHudText] = useState<string>("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const handle = delayRender(`Prepare Phase6ECameraAndHairQADemo:${mode}`);
    let cancelled = false;
    let rendererDisposed = false;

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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      threshold: 1.85,
      strength: 0.14,
      radius: 0.3,
      dofMaxBlur: 0.0014,
    });
    composerRef.current = composer;

    const disposeRenderer = () => {
      if (rendererDisposed) return;
      rendererDisposed = true;
      composer.dispose();
      renderer.dispose();
    };

    (async () => {
      try {
        const aspect = createCameraAspectInfo(width, height);
        const baseUrl = staticFile("").replace(/\/$/, "");
        const vault = await createAssetVaultV2(baseUrl, renderer);

        if (mode === "camera_sequence" || mode === "camera_indoor") {
          const scenarioId = mode === "camera_indoor" ? "abandoned_classroom" : "outdoor_courtyard";
          const storyAspect = aspect.isPortrait ? "portrait_9_16" : "landscape_16_9";
          const bundle = await buildScenarioBundle(scenarioId, { aspect: storyAspect, frameRate: fps });
          const assemblyPlan = planSceneAssembly({
            storyPlan: bundle.storyPlan,
            sceneId: bundle.sceneId,
            brief: bundle.brief,
            manifest: bundle.manifest,
          });
          renderer.toneMappingExposure = assemblyPlan.lighting.exposure;

          const loader: AssemblyThreeAssetLoader = {
            loadGlb: (p) => vault.loadGlb(p.replace(/^public\//, "")),
            loadHdrSky: (p) => loadHdrEnv(baseUrl, renderer, p),
            loadPbrTextures: (p, rx, ry) => loadPbrFloor(baseUrl, p, rx, ry),
            loadCharacterRig: async (charSpec) => {
              const obj = await vault.loadGlb(charSpec.filePath.replace(/^public\//, ""));
              obj.name = `Phase6EChar_${charSpec.id}`;
              enhanceBlenderCastTextures(obj);
              enhanceCharacterHarmony(obj);
              const rig = bindR15Rig(obj);
              const slugKey = charSpec.id === "ben" ? "ben_v3" : charSpec.id === "noah" ? "noah_v3" : charSpec.id;
              const face = attachBlenderHDFaceRig(obj, vault.faces, vault.castMeta[slugKey] ?? "#efbe9f");
              return { rig, face };
            },
          };

          const runtime = await buildSceneRuntime(assemblyPlan, loader, {
            enableDynamicHair: true,
            hairWind: mode === "camera_sequence" ? { directionX: 0.7, directionZ: -0.7, speedMps: 1.4 } : undefined,
          });
          if (cancelled) {
            runtime.dispose();
            return;
          }

          const targetScene = bundle.storyPlan.scenes.find((s) => s.id === bundle.sceneId)!;
          const compiled = compileStoryPlan({ ...bundle.storyPlan, scenes: [targetScene] }, runtime.runtimeBindings);
          const segment = compiled.bundle!.segments[0];
          const runner = await StoryTimelineRunner.prepare(segment.spec);

          const heroId = assemblyPlan.characters[0]?.id ?? Object.keys(runtime.runtimeBindings.characters)[0];
          const heroSpec = assemblyPlan.characters.find((c) => c.id === heroId) ?? assemblyPlan.characters[0];
          const partnerId = assemblyPlan.characters[1]?.id ?? heroId;
          const partnerSpec = assemblyPlan.characters.find((c) => c.id === partnerId) ?? heroSpec;

          const totalDuration = 12.0;
          const evalClamped = (t: number) => runner.evaluateAt(THREE.MathUtils.clamp(t, 0, runner.spec.duration));

          const heroPosAt = (t: number): [number, number, number] => {
            const ev = evalClamped(t);
            return ev.actors[heroId]?.sample.pos ?? [...heroSpec.position];
          };
          const heroYawAt = (t: number): number => {
            const ev = evalClamped(t);
            return ev.actors[heroId]?.sample.yaw ?? heroSpec.yaw;
          };

          const heroTarget = {
            id: heroId,
            position: { kind: "dynamic" as const, resolve: heroPosAt },
            getYaw: heroYawAt,
            height: heroSpec.height,
          };
          const partnerTarget = {
            id: partnerId,
            position: {
              kind: "dynamic" as const,
              resolve: (t: number): [number, number, number] =>
                evalClamped(t).actors[partnerId]?.sample.pos ?? [...partnerSpec.position],
            },
            getYaw: (t: number): number => evalClamped(t).actors[partnerId]?.sample.yaw ?? partnerSpec.yaw,
            height: partnerSpec.height,
          };

          const heroAz = mode === "camera_indoor" ? 18 : -48;
          const partnerAz = mode === "camera_indoor" ? 18 : 48;
          const clips: CameraShotClip[] = legacyComparison
            ? [
                wideShot({ id: "legacy_wide", start: 0, duration: 2.0, target: heroTarget, azimuthDeg: heroAz, transitionDuration: 0 }),
                mediumShot({
                  id: "legacy_med",
                  start: 2.0,
                  duration: 2.2,
                  target: heroTarget,
                  azimuthDeg: heroAz,
                  transitionType: "linear",
                  transitionDuration: 0.32,
                }),
                emotionalCloseUp({
                  id: "legacy_cu",
                  start: 4.2,
                  duration: 3.0,
                  target: heroTarget,
                  azimuthDeg: heroAz,
                  transitionType: "linear",
                  transitionDuration: 0.28,
                }),
                wideShot({
                  id: "legacy_back_wide",
                  start: 7.2,
                  duration: 4.8,
                  target: partnerTarget,
                  azimuthDeg: partnerAz,
                  transitionType: "linear",
                  transitionDuration: 0.35,
                }),
              ]
            : [
                // 1. Establishing Wide + Gentle Lateral Slide on open audience side (0.0 .. 2.2s)
                wideShot({
                  id: "p6e_01_wide_est",
                  start: 0.0,
                  duration: 2.2,
                  target: heroTarget,
                  azimuthDeg: heroAz,
                  distanceScale: 1.06,
                  movements: [gentleLateral(0.42, { direction: "right", motionProfile: "subtle" })],
                }),
                // 2. Smooth Wide -> Medium Scale Transition on open audience side (2.2 .. 4.4s)
                shotScaleTransition({
                  id: "p6e_02_wide_to_med",
                  start: 2.2,
                  duration: 2.2,
                  target: heroTarget,
                  fromScale: "wide",
                  toScale: "medium",
                  azimuthDeg: heroAz * 0.8,
                  transitionType: "cinematicEase",
                  transitionDuration: 0.9,
                }),
                // 3. Medium -> Emotional Close-Up Slow Push-In + Weighted Settle (4.4 .. 7.0s)
                emotionalCloseUp({
                  id: "p6e_03_emotional_push",
                  start: 4.4,
                  duration: 2.6,
                  target: heroTarget,
                  azimuthDeg: heroAz * 0.65,
                  transitionType: "slowSettle",
                  transitionDuration: 1.05,
                  revealMoveDistance: 0.24,
                }),
                // 4. Static Emotional Close-Up Reaction on Partner from SAME open audience hemisphere (7.0 .. 8.8s)
                staticEmotionalCloseUp({
                  id: "p6e_04_static_cu_partner",
                  start: 7.0,
                  duration: 1.8,
                  target: partnerTarget,
                  azimuthDeg: partnerAz,
                  transitionType: "slowSettle",
                  transitionDuration: 0.9,
                }),
                // 5. Controlled Action Push on Partner (8.8 .. 10.4s)
                fullShot({
                  id: "p6e_05_action_push",
                  start: 8.8,
                  duration: 1.6,
                  target: partnerTarget,
                  azimuthDeg: partnerAz * 0.75,
                  transitionType: "cinematicEase",
                  transitionDuration: 0.85,
                  movements: [controlledPushIn(0.45, { start: 8.8, duration: 1.6 })],
                }),
                // 6. Slow Pull-Out & Medium -> Wide Finale (10.4 .. 12.0s)
                shotScaleTransition({
                  id: "p6e_06_cu_to_wide",
                  start: 10.4,
                  duration: 1.6,
                  target: heroTarget,
                  fromScale: "medium",
                  toScale: "wide",
                  azimuthDeg: heroAz,
                  transitionType: "cinematicEase",
                  transitionDuration: 0.85,
                  movements: [slowPullOut(0.45, { motionProfile: "weighted" })],
                }),
              ];

          const cameraTimeline = new CameraTimeline();
          cameraTimeline.setClips(clips);

          cameraSceneRef.current = {
            runtime,
            runner,
            cameraTimeline,
            camera: new THREE.PerspectiveCamera(46, width / height, 0.08, 120),
            cameraCtl: createCameraController({ defaultAspect: aspect }),
            compSolver: createCompositionSolver({ aspect }),
            heroPosAt,
            heroYawAt,
            duration: totalDuration,
          };
          setReady(true);
          continueRender(handle);
          return;
        }

        // HAIR_MOTION or HAIR_COMPARE stage: 3 stylized characters outdoors in warm golden-hour sun
        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2("#e6c7a8", 0.012);
        const skyHandle = await loadHdrEnv(baseUrl, renderer, "v2/hdr/sunset_clouds.hdr").catch(() => undefined);
        if (skyHandle) {
          applyCloudSkyToScene(scene, skyHandle, { bgIntensity: 1.0, envIntensity: 0.88, skyYawRad: 0.4 });
        } else {
          scene.background = new THREE.Color("#bfd6f0");
        }

        const hemi = new THREE.HemisphereLight("#fff1dc", "#5b6456", 0.72);
        const sun = new THREE.DirectionalLight("#ffdcb4", 2.35);
        sun.position.set(8, 11, 9);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const rim = new THREE.DirectionalLight("#9fc4ff", 0.85);
        rim.position.set(-7, 6, -8);
        scene.add(hemi, sun, rim);

        const floorTex = await loadPbrFloor(baseUrl, "v2/tex/cobblestone_diff.jpg", 10, 14).catch(() => undefined);
        const groundGeo = new THREE.PlaneGeometry(40, 44);
        const groundMat = new THREE.MeshStandardMaterial({
          color: "#9d9588",
          roughness: 0.84,
          map: floorTex?.map,
          normalMap: floorTex?.normalMap,
          roughnessMap: floorTex?.roughnessMap,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        const ownedMeshes: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [
          { geo: groundGeo, mat: groundMat },
        ];

        const library = createHairGeometryLibrary();
        const actorConfigs: { id: string; glb: string; preset: HairStylePreset; useDynamicHair: boolean }[] =
          mode === "hair_compare"
            ? [
                { id: "milo_legacy", glb: "v2/chars/milo_blender.glb", preset: "messy_fringe", useDynamicHair: false },
                { id: "milo", glb: "v2/chars/milo_blender.glb", preset: "messy_fringe", useDynamicHair: true },
              ]
            : [
                { id: "amy", glb: "v2/chars/amy_blender.glb", preset: "long_layered", useDynamicHair: true },
                { id: "milo", glb: "v2/chars/milo_blender.glb", preset: "messy_fringe", useDynamicHair: true },
                { id: "ben_v3", glb: "v2/chars/ben_v3_blender.glb", preset: "side_parted", useDynamicHair: true },
              ];

        const actors = new Map<string, HairActorEntry>();
        for (let i = 0; i < actorConfigs.length; i++) {
          const cfg = actorConfigs[i];
          const obj = await vault.loadGlb(cfg.glb);
          obj.name = `HairQA_${cfg.id}`;
          enhanceBlenderCastTextures(obj);
          enhanceCharacterHarmony(obj);
          const rig = bindR15Rig(obj);
          const slug = cfg.id === "milo_legacy" ? "milo" : cfg.id;
          const face = attachBlenderHDFaceRig(obj, vault.faces, vault.castMeta[slug] ?? "#efbe9f");
          groundActorToZero(obj, rig, 1.66);

          const hair = cfg.useDynamicHair
            ? attachDynamicHairToRig(rig, {
                preset: cfg.preset,
                library,
                characterSeed: i * 1.15,
              })
            : null;

          scene.add(obj);
          actors.set(cfg.id, {
            id: cfg.id,
            preset: cfg.preset,
            rig,
            face,
            hair,
            basePos: [0, 0, 0],
            baseYaw: 0,
          });
        }

        const miloTarget = {
          id: "milo",
          position: {
            kind: "dynamic" as const,
            resolve: (t: number): [number, number, number] => {
              if (mode === "hair_compare") return [0, 0, 0];
              const st = evaluateHairDemoActorState("milo", t);
              return [st.pos[0], st.pos[1], st.pos[2]];
            },
          },
          getYaw: (t: number) => evaluateHairDemoActorState("milo", t).yaw,
          height: 1.66,
        };

        const hairCamClips: CameraShotClip[] =
          mode === "hair_compare"
            ? [
                wideShot({
                  id: "hair_cmp_shot",
                  start: 0,
                  duration: 4.0,
                  target: { kind: "static", position: [0, 1.25, 0] },
                  distance: 2.85,
                  cameraHeight: 0.16,
                  azimuthDeg: 18,
                  fov: aspect.isPortrait ? 40 : 34,
                }),
              ]
            : [
                // 0..3.8s: Close-up 3/4 view on center hero head for calm & head-turn secondary motion inspection
                emotionalCloseUp({
                  id: "hair_01_calm_turns",
                  start: 0,
                  duration: 3.8,
                  target: miloTarget,
                  azimuthDeg: 28,
                  distance: 1.75,
                  cameraHeight: 0.14,
                  revealMoveDistance: 0.08,
                }),
                // 3.8..8.6s: 3/4 side tracking camera showing walk bounce, sprint airflow drag, & hard stop overshoot
                wideShot({
                  id: "hair_02_walk_run_stop",
                  start: 3.8,
                  duration: 4.8,
                  target: miloTarget,
                  azimuthDeg: 58,
                  distance: 3.9,
                  cameraHeight: 0.15,
                  transitionType: "cinematicEase",
                  transitionDuration: 0.72,
                  movements: [slowPushIn(0.35, { start: 6.2, duration: 2.4 })],
                }),
                // 8.6..12.0s: 3-character group shot under gusty wind
                wideShot({
                  id: "hair_03_wind_group",
                  start: 8.6,
                  duration: 3.4,
                  target: { kind: "static", position: [0, 1.12, 7.91] },
                  distance: aspect.isPortrait ? 5.8 : 4.2,
                  cameraHeight: 0.28,
                  azimuthDeg: 14,
                  transitionType: "cinematicEase",
                  transitionDuration: 0.75,
                }),
              ];

        const cameraTimeline = new CameraTimeline();
        cameraTimeline.setClips(hairCamClips);

        hairStageRef.current = {
          scene,
          actors,
          library,
          camera: new THREE.PerspectiveCamera(42, width / height, 0.08, 120),
          cameraCtl: createCameraController({ defaultAspect: aspect }),
          cameraTimeline,
          skyHandle,
          floorTex,
          ownedMeshes,
          duration: mode === "hair_compare" ? 2.0 : 12.0,
        };
        setReady(true);
        continueRender(handle);
      } catch (err) {
        console.error("Phase6ECameraAndHairQADemo setup failed", err);
        disposeRenderer();
        cancelRender(err instanceof Error ? err : new Error(err ? String(err) : "Unknown error"));
      }
    })();

    return () => {
      cancelled = true;
      cameraSceneRef.current?.runner.dispose();
      cameraSceneRef.current?.runtime.dispose();
      cameraSceneRef.current = null;
      if (hairStageRef.current) {
        for (const a of hairStageRef.current.actors.values()) {
          a.hair?.dispose();
        }
        hairStageRef.current.library.disposeAll();
        for (const om of hairStageRef.current.ownedMeshes) {
          om.geo.dispose();
          om.mat.dispose();
        }
        hairStageRef.current.skyHandle?.dispose();
        hairStageRef.current.floorTex?.dispose();
        hairStageRef.current.scene.clear();
        hairStageRef.current = null;
      }
      disposeRenderer();
    };
  }, [mode, legacyComparison, width, height, fps]);

  useLayoutEffect(() => {
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const output = outputRef.current;
    if (!ready || !composer || !glCanvas || !output) return;

    const aspect = createCameraAspectInfo(width, height);

    if (cameraSceneRef.current) {
      const st = cameraSceneRef.current;
      const t = Math.min(st.duration, frame / fps);
      const tStory = Math.min(st.runner.spec.duration, t);
      const evaluated = st.runner.evaluateAt(tStory);

      for (const [id, charRt] of st.runtime.charactersById.entries()) {
        const af = evaluated.actors[id];
        if (!af) continue;
        applyStoryActorFrameToRig(charRt.rig, af, evaluated.time);
        updateBlenderHDFace(
          charRt.face,
          evaluated.time,
          af.facial.mood,
          af.facial.activeWord,
          0,
          af.facial.sweat,
          af.facial.forceTears,
          af.facial.eyesClosed,
          af.facial.cinema,
        );
      }

      // Deterministic Phase 6E hair evaluation paired with causal runner evaluation
      updateCharactersHairDeterministically({
        characters: st.runtime.charactersById,
        time: tStory,
        evaluateFrameAt: (tau) => st.runner.evaluateAt(THREE.MathUtils.clamp(tau, 0, st.runner.spec.duration)),
        applyActorFrame: (rig, af, tau) => applyStoryActorFrameToRig(rig, af, tau),
      });

      const basePose = st.cameraTimeline.evaluate(t, aspect).pose;
      const compRes = st.compSolver.solve({
        cameraPose: basePose,
        subjects: [
          {
            id: "hero",
            role: "primary",
            target: { position: { kind: "dynamic", resolve: st.heroPosAt }, getYaw: st.heroYawAt },
            focusPart: "head",
            priority: 1,
          },
        ],
        environmentColliders: st.runtime.colliders,
        time: t,
        aspect,
      });

      st.cameraCtl.applyPose(st.camera, compRes.correctedPose, {
        composer,
        aspectInfo: aspect,
      });
      const metrics = sampleCameraVelocityAndJerk(
        (tau) => st.cameraTimeline.evaluate(tau, aspect).pose,
        t,
        st.duration,
      );
      setHudText(
        `${legacyComparison ? "LEGACY LINEAR" : "PHASE 6E WEIGHTED"} · ${t.toFixed(2)}s · v=${metrics.speedMps.toFixed(2)} m/s · j=${metrics.jerkMps3.toFixed(1)}`,
      );
      composer.render(st.runtime.threeScene, st.camera);
    } else if (hairStageRef.current) {
      const hs = hairStageRef.current;
      const t = Math.min(hs.duration, frame / fps);

      if (mode === "hair_compare") {
        // Side-by-side static/gentle turn pose for legacy vs Phase 6E hair comparison
        const headYaw = Math.sin(t * 2.2) * 0.42;
        const left = hs.actors.get("milo_legacy")!;
        const right = hs.actors.get("milo")!;
        left.rig.root.position.set(-0.62, 0, 0);
        right.rig.root.position.set(0.62, 0, 0);
        applyBodyPose(left.rig, "idle", t);
        applyBodyPose(right.rig, "idle", t);
        if (left.rig.headJ) left.rig.headJ.rotation.y += headYaw;
        if (right.rig.headJ) right.rig.headJ.rotation.y += headYaw;
        left.rig.root.updateMatrixWorld(true);
        right.rig.root.updateMatrixWorld(true);

        if (right.hair) {
          const sampleHairHead = (tau: number): HeadKinematicsSample => {
            applyBodyPose(right.rig, "idle", tau);
            if (right.rig.headJ) right.rig.headJ.rotation.y += Math.sin(tau * 2.2) * 0.42;
            right.rig.root.updateMatrixWorld(true);
            const wp = new THREE.Vector3();
            const wq = new THREE.Quaternion();
            right.rig.headJ!.getWorldPosition(wp);
            right.rig.headJ!.getWorldQuaternion(wq);
            return { headPosition: [wp.x, wp.y, wp.z], headQuaternion: [wq.x, wq.y, wq.z, wq.w], locomotionSpeedMps: 0 };
          };
          right.hair.evaluateAndApply(sampleHairHead, t);
          applyBodyPose(right.rig, "idle", t);
          if (right.rig.headJ) right.rig.headJ.rotation.y += headYaw;
        }
        setHudText("LEFT: Legacy Block Hair | RIGHT: Phase 6E Layered + Dynamic Hair");
      } else {
        let activeLabel = "";
        let miloSampleBackPitch = 0;
        let miloSampleWind = 0;
        for (const [id, entry] of hs.actors.entries()) {
          const stNow = evaluateHairDemoActorState(id, t);
          if (id === "milo") activeLabel = stNow.label;
          entry.hair?.setWind(stNow.wind);

          if (entry.hair) {
            const sample = entry.hair.evaluateAndApply((tau: number): HeadKinematicsSample => {
              const stTau = evaluateHairDemoActorState(id, Math.max(0, tau));
              poseActorForHairStage(entry, stTau, Math.max(0, tau));
              const wp = new THREE.Vector3();
              const wq = new THREE.Quaternion();
              entry.rig.headJ!.getWorldPosition(wp);
              entry.rig.headJ!.getWorldQuaternion(wq);
              return {
                headPosition: [wp.x, wp.y, wp.z],
                headQuaternion: [wq.x, wq.y, wq.z, wq.w],
                locomotionSpeedMps: stTau.speedMps,
              };
            }, t);
            if (id === "milo") {
              miloSampleBackPitch = sample.backLowerPitch;
              miloSampleWind = sample.windMagnitude;
            }
          }
          poseActorForHairStage(entry, stNow, t);
          updateBlenderHDFace(entry.face, t, stNow.bodyState === "talk" ? "friendly" : "smile", null, 0, false, false, false, { eyeStyle: "cinema_brown" });
        }
        setHudText(
          `${activeLabel} · ${t.toFixed(2)}s · backPitch=${miloSampleBackPitch.toFixed(2)}rad · wind=${miloSampleWind.toFixed(1)}m/s`,
        );
      }

      const camPose: CameraPoseState = hs.cameraTimeline.evaluate(t, aspect).pose;
      hs.cameraCtl.applyPose(hs.camera, camPose, { composer, aspectInfo: aspect });
      composer.render(hs.scene, hs.camera);
    }

    const ctx = output.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    }
  }, [frame, fps, ready, width, height, mode, legacyComparison]);

  return (
    <AbsoluteFill>
      <canvas ref={outputRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {hudText ? (
        <div
          style={{
            position: "absolute",
            top: 24,
            left: 24,
            right: 24,
            display: "flex",
            justifyContent: "flex-start",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              backgroundColor: "rgba(9, 13, 22, 0.78)",
              border: "1px solid rgba(130, 195, 255, 0.38)",
              color: "#eef6ff",
              fontFamily: "system-ui, -apple-system, sans-serif",
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: 0.3,
            }}
          >
            {hudText}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
