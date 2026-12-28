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
import { createCameraController } from "./animation/camera/cameraController";
import {
  type CameraPoseState,
  type CameraShotClip,
  type CameraTargetRef,
  resolveCameraTarget,
} from "./animation/camera/cameraTypes";

/**
 * Isolated Phase 5A Camera Core Demo (`0.00 -> 12.00s`, `360 frames @ 30fps`):
 * Demonstrates all Phase 5A camera-core capabilities:
 * 1. `0.00..1.80s` Static establishing camera (two-character room framing, aspect-aware FOV)
 * 2. `1.80..3.60s` Smooth camera position transition (`smoothstep`)
 * 3. `3.60..5.40s` Smooth look-at target transition from Noah to Ben (`easeInOut`)
 * 4. `5.40..7.00s` FOV change (`48° -> 26°` telephoto tighten + DOF focus shift)
 * 5. `7.00..8.60s` Optical camera roll (`-14° -> +11° -> 0°` around look axis without aim drift)
 * 6. `8.60..10.20s` Overlapping shot priority arbitration (Layer 0 base vs Layer 1 priority 1 vs Layer 1 priority 5)
 * 7. `10.20..12.00s` Dynamic two-character tracking target transitioning between Noah & Ben as Noah walks
 */
export const CameraCoreDemo: React.FC = () => {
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
      pose: CameraPoseState;
      winningShotId: string | null;
      activeShotIds: string[];
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init CameraCoreDemo");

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
      dofMaxBlur: 0.0025,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(50, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, plasterPbr, denimPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.65, envIntensity: 0.68, skyYawRad: 0.45 });

        const envRoot = new THREE.Group();
        envRoot.name = "CameraCoreEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b28a");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const floor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        floor.name = "DemoFloor";
        floor.userData.physicsRole = "floor";
        floor.position.set(0.0, -0.1, 0.0);
        floor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 3.8, 0.28), wallMat);
        backWall.name = "DemoBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.9, -3.3);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "DemoSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.35, 0.0, -2.05);
        sofa.scale.setScalar(0.95);

        const pedestal = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.85, 0.7),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#b87434"),
        );
        pedestal.name = "DemoPedestal";
        pedestal.userData.physicsRole = "furniture";
        pedestal.position.set(2.25, 0.425, -1.85);
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;

        envRoot.add(floor, backWall, sofa, pedestal);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahCamActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenCamActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.2 });
        const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue", blinkSeed: 0.9 });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 12.5, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 12.5, layer: 1, priority: 1 });
        noahEmo.addEmotion({ emotion: "happy", intensity: 0.55, start: 0 });
        benEmo.addEmotion({ emotion: "happy", intensity: 0.45, start: 0 });
        noahFace.addExpression({ expression: "smiling", start: 0 });
        benFace.addExpression({ expression: "neutral", start: 0 });

        // Noah stands on the left initially, looks toward Ben, and walks forward/right during final beat (9.6..12.0s)
        const bake = await createScenePhysicsBake({
          duration: 12.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.05, 0.0, 0.15],
              startYaw: 0.45,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 9.6) {
                  return { targetXZ: [-1.05, 0.15], speed: 1.0, faceYaw: 0.45 };
                }
                return { targetXZ: [0.05, 0.45], speed: 1.25, faceYaw: 0.72 };
              },
            },
            {
              id: "ben",
              startPos: [1.05, 0.0, -0.10],
              startYaw: -0.45,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: () => ({ targetXZ: [1.05, -0.10], speed: 1.0, faceYaw: -0.45 }),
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
          idleOptions: { phaseOffset: 1.3 },
        });
        noahCtl.setCustomBaseEvaluator(noahLoco.evaluatePose);
        benCtl.setCustomBaseEvaluator(benLoco.evaluatePose);

        // Dynamic target resolvers sampling baked world transforms deterministically
        const noahHeadTarget: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("noah", t);
            return s ? [s.pos[0], s.pos[1] + 1.68, s.pos[2]] : [-1.05, 1.68, 0.15];
          },
          fallback: [-1.05, 1.68, 0.15],
        };
        const benHeadTarget: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("ben", t);
            return s ? [s.pos[0], s.pos[1] + 1.68, s.pos[2]] : [1.05, 1.68, -0.10];
          },
          fallback: [1.05, 1.68, -0.10],
        };

        const cameraCtl = createCameraController();
        cameraCtl.setAspect(width, height);

        const shots: CameraShotClip[] = [
          // 1. Static establishing shot covering 0..1.80s
          {
            id: "shot1_establishing",
            start: 0.0,
            duration: 1.8,
            layer: 0,
            priority: 0,
            transitionType: "cut",
            evaluatePose: ({ aspect }, out) => {
              const fov = aspect.isPortrait ? 54 : 44;
              const z = aspect.isPortrait ? 5.4 : 4.7;
              out.position = [0.0, 1.62, z];
              out.target = [0.0, 1.15, 0.0];
              out.rollDeg = 0;
              out.fov = fov;
              out.focusDistance = z;
              out.aperture = 0.00018;
              out.maxBlur = 0.002;
            },
          },
          // 2. Smooth position transition -> moves closer to Noah from right-front
          {
            id: "shot2_pos_transition",
            start: 1.8,
            duration: 1.8,
            layer: 0,
            priority: 0,
            transitionIn: 0.95,
            transitionType: "smoothstep",
            evaluatePose: ({ aspect, globalTime }, out) => {
              const nt = resolveCameraTarget(noahHeadTarget, globalTime);
              out.position = [-0.45, 1.56, aspect.isPortrait ? 3.35 : 3.1];
              out.target = [nt[0], 1.38, nt[2]];
              out.rollDeg = 0;
              out.fov = aspect.isPortrait ? 50 : 46;
              out.focusDistance = 3.1;
              out.aperture = 0.00022;
              out.maxBlur = 0.0025;
            },
          },
          // 3. Smooth look-at target transition -> pans target from Noah across to Ben
          {
            id: "shot3_target_transition",
            start: 3.6,
            duration: 1.8,
            layer: 0,
            priority: 0,
            transitionIn: 0.75,
            transitionType: "easeInOut",
            evaluatePose: ({ aspect, progress, globalTime }, out) => {
              const nt = resolveCameraTarget(noahHeadTarget, globalTime);
              const bt = resolveCameraTarget(benHeadTarget, globalTime);
              const u = Math.min(1, Math.max(0, (progress - 0.1) / 0.8));
              const su = u * u * (3 - 2 * u);
              out.position = [0.15, 1.56, aspect.isPortrait ? 4.35 : 3.95];
              out.target = [
                nt[0] + (bt[0] - nt[0]) * su,
                nt[1] + (bt[1] - nt[1]) * su - 0.34,
                nt[2] + (bt[2] - nt[2]) * su,
              ];
              out.rollDeg = 0;
              out.fov = aspect.isPortrait ? 50 : 44;
              out.focusDistance = 3.8;
              out.aperture = 0.00022;
              out.maxBlur = 0.0025;
            },
          },
          // 4. FOV change -> dramatic telephoto zoom-in centered on Ben's face
          {
            id: "shot4_fov_change",
            start: 5.4,
            duration: 1.6,
            layer: 0,
            priority: 0,
            transitionIn: 0.55,
            transitionType: "easeInOut",
            evaluatePose: ({ aspect, progress, globalTime }, out) => {
              const bt = resolveCameraTarget(benHeadTarget, globalTime);
              const startFov = aspect.isPortrait ? 48 : 44;
              const endFov = aspect.isPortrait ? 28 : 27;
              const su = progress * progress * (3 - 2 * progress);
              out.position = [0.45, 1.72, aspect.isPortrait ? 3.55 : 3.35];
              out.target = [bt[0], bt[1] - 0.04, bt[2]];
              out.rollDeg = 0;
              out.fov = startFov + (endFov - startFov) * su;
              out.focusDistance = Math.hypot(
                out.position[0] - bt[0],
                out.position[1] - bt[1],
                out.position[2] - bt[2],
              );
              out.aperture = 0.00032;
              out.maxBlur = 0.003;
            },
          },
          // 5. Camera roll -> Dutch angle tilt around optical axis centered on Ben's head
          {
            id: "shot5_camera_roll",
            start: 7.0,
            duration: 1.6,
            layer: 0,
            priority: 0,
            transitionIn: 0.5,
            transitionType: "easeInOut",
            evaluatePose: ({ aspect, progress, globalTime }, out) => {
              const bt = resolveCameraTarget(benHeadTarget, globalTime);
              out.position = [0.32, 1.68, aspect.isPortrait ? 3.55 : 3.35];
              out.target = [bt[0] - 0.12, bt[1] - 0.10, bt[2]];
              out.rollDeg = Math.sin(progress * Math.PI * 2) * 14.0;
              out.fov = aspect.isPortrait ? 38 : 36;
              out.focusDistance = 3.25;
              out.aperture = 0.00024;
              out.maxBlur = 0.0024;
            },
          },
          // 6a. Base Layer 0 wide shot underlying the priority overlap demonstration
          {
            id: "shot6_base_wide",
            start: 8.6,
            duration: 1.6,
            layer: 0,
            priority: 0,
            transitionIn: 0.45,
            transitionType: "smoothstep",
            evaluatePose: ({ aspect }, out) => {
              out.position = [0.0, 1.62, aspect.isPortrait ? 5.2 : 4.5];
              out.target = [0.0, 1.15, 0.0];
              out.rollDeg = 0;
              out.fov = aspect.isPortrait ? 52 : 44;
              out.focusDistance = 4.8;
              out.aperture = 0.00018;
              out.maxBlur = 0.0018;
            },
          },
          // 6b. Lower-priority overlay on Layer 1 (overridden when priority 5 clip enters at 9.05s)
          {
            id: "shot6_overlay_low_prio",
            start: 8.75,
            duration: 1.3,
            layer: 1,
            priority: 1,
            transitionIn: 0.25,
            transitionOut: 0.25,
            transitionType: "smoothstep",
            evaluatePose: ({ aspect, globalTime }, out) => {
              const bt = resolveCameraTarget(benHeadTarget, globalTime);
              out.position = [1.45, 1.68, aspect.isPortrait ? 2.75 : 2.65];
              out.target = [bt[0], bt[1] - 0.12, bt[2]];
              out.rollDeg = 0;
              out.fov = 38;
              out.focusDistance = 2.5;
              out.aperture = 0.00026;
              out.maxBlur = 0.0025;
            },
          },
          // 6c. Higher-priority overlay on Layer 1 (priority 5 wins over priority 1 cleanly!)
          {
            id: "shot6_overlay_high_prio",
            start: 9.05,
            duration: 0.75,
            layer: 1,
            priority: 5,
            transitionIn: 0.22,
            transitionOut: 0.22,
            transitionType: "easeInOut",
            evaluatePose: ({ aspect, globalTime }, out) => {
              const nt = resolveCameraTarget(noahHeadTarget, globalTime);
              out.position = [-1.45, 1.68, aspect.isPortrait ? 2.75 : 2.75];
              out.target = [nt[0], nt[1] - 0.08, nt[2]];
              out.rollDeg = -4;
              out.fov = aspect.isPortrait ? 38 : 38;
              out.focusDistance = 2.6;
              out.aperture = 0.0003;
              out.maxBlur = 0.003;
            },
          },
          // 7. Dynamic two-character tracking target as Noah walks closer to Ben
          {
            id: "shot7_dynamic_two_char",
            start: 10.2,
            duration: 1.85,
            layer: 0,
            priority: 0,
            transitionIn: 0.55,
            transitionType: "smoothstep",
            evaluatePose: ({ aspect, progress, globalTime }, out) => {
              const nt = resolveCameraTarget(noahHeadTarget, globalTime);
              const bt = resolveCameraTarget(benHeadTarget, globalTime);
              // Target blends smoothly from Noah toward midpoint between Noah & Ben
              const blend = Math.min(1, progress * 1.15);
              const midX = (nt[0] + bt[0]) * 0.5;
              const midZ = (nt[2] + bt[2]) * 0.5;
              const tx = nt[0] + (midX - nt[0]) * blend;
              const tz = nt[2] + (midZ - nt[2]) * blend;
              out.position = [tx * 0.65, 1.62, aspect.isPortrait ? 4.45 : 4.05];
              out.target = [tx, 1.24, tz];
              out.rollDeg = 0;
              out.fov = aspect.isPortrait ? 52 : 44;
              out.focusDistance = Math.hypot(
                out.position[0] - tx,
                out.position[1] - 1.24,
                out.position[2] - tz,
              );
              out.aperture = 0.00022;
              out.maxBlur = 0.0022;
            },
          },
        ];

        cameraCtl.registerClips(shots);

        const sun = new THREE.DirectionalLight("#ffd6a5", 2.95);
        sun.position.set(5.0, 8.0, 6.0);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -8.0;
        sun.shadow.camera.right = 8.0;
        sun.shadow.camera.top = 8.0;
        sun.shadow.camera.bottom = -8.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 26;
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

          const evalRes = cameraCtl.evaluateAndApply(cam, t, { composer });

          const phase =
            t < 1.8
              ? "1. Static Establishing"
              : t < 3.6
                ? "2. Smooth Position Transition"
                : t < 5.4
                  ? "3. Smooth Look-At Target Transition"
                  : t < 7.0
                    ? "4. FOV Change & DOF Focus"
                    : t < 8.6
                      ? "5. Optical Camera Roll"
                      : t < 10.2
                        ? "6. Overlapping Priority Arbitration"
                        : "7. Dynamic Two-Char Tracking";

          return {
            phase,
            pose: evalRes.pose,
            winningShotId: evalRes.debug.winningClipId,
            activeShotIds: evalRes.debug.activeClipIds,
            noah: sNoah,
            ben: sBen,
          };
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
    if (hudRef.current) {
      const p = info.pose;
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase} (${width}x${height})</div>
        <div>win=${info.winningShotId ?? "none"} | active=[${info.activeShotIds.join(",")}]</div>
        <div>pos=(${p.position.map((v) => v.toFixed(2)).join(",")}) fov=${p.fov.toFixed(1)} roll=${p.rollDeg.toFixed(1)}°</div>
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
