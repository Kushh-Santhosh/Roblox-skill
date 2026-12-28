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
  type CameraTargetRef,
} from "./animation/camera/cameraTypes";
import {
  craneDown,
  craneUp,
  dollyIn,
  dollyOut,
  handheldMovement,
  impactShake,
  panBetweenTargets,
  partialOrbit,
  tiltMovement,
  trackFront,
  trackSide,
} from "./animation/camera/cameraMovement";
import { composeCameraShot } from "./animation/camera/movementComposer";

/**
 * Isolated Phase 5B Camera Movement Demo (`0.00 -> 18.00s`, `540 frames @ 30fps`):
 * Demonstrates all Phase 5B movement primitives and composable movement stacking:
 * 1.  `0.00..2.20s`  Dolly In & Dolly Out
 * 2.  `2.20..4.00s`  Pan & Tilt (between Noah & Ben + subtle upward tilt)
 * 3.  `4.00..5.80s`  Front Character Tracking (with deterministic causal lag)
 * 4.  `5.80..7.60s`  Side Character Tracking
 * 5.  `7.60..9.80s`  Orbit Around Character (220° CCW sweep)
 * 6.  `9.80..11.60s` Crane Up & Crane Down
 * 7.  `11.60..13.20s` Subtle Cinematic Handheld Motion (deterministic time+seed)
 * 8.  `13.20..14.80s` Impact Camera Shake (landing impulse via sampleImpactShake)
 * 9.  `14.80..16.40s` Composed Dolly In + Crane Up
 * 10. `16.40..18.00s` Composed Side Tracking + Handheld Drift
 */
export const CameraMovementDemo: React.FC = () => {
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
      noah: BakedActorSample | null;
      ben: BakedActorSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init CameraMovementDemo");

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
      dofMaxBlur: 0.0022,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);

        const [vault, sunsetSky, cobblePbr, woodPbr, denimPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "cobble_floor", 10, 10),
          loadPbrPackV3(baseUrl, "wood_floor", 3, 3),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.68, envIntensity: 0.72, skyYawRad: 0.65 });

        const envRoot = new THREE.Group();
        envRoot.name = "MovementPlazaEnv";

        const plazaFloor = new THREE.Mesh(
          new THREE.BoxGeometry(26.0, 0.2, 26.0),
          makePhysicalSurfaceMat(cobblePbr, "satin", "#d4c3ae"),
        );
        plazaFloor.name = "PlazaGround";
        plazaFloor.userData.physicsRole = "floor";
        plazaFloor.position.set(0.0, -0.1, 0.0);
        plazaFloor.receiveShadow = true;

        // Scenic backdrop landmarks well outside orbit radius so camera never clips
        const bench = await vault.loadGlb("v2/props/sofa_03.glb");
        bench.name = "ScenicSofa";
        bench.userData.physicsRole = "furniture";
        bench.position.set(-4.2, 0.0, -4.6);
        bench.rotation.y = 0.25;

        const fountainPillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.65, 1.3, 18),
          makePhysicalSurfaceMat(woodPbr, "satin", "#b78b5e"),
        );
        fountainPillar.name = "PlazaPillar";
        fountainPillar.userData.physicsRole = "furniture";
        fountainPillar.position.set(4.6, 0.65, -4.8);
        fountainPillar.castShadow = true;
        fountainPillar.receiveShadow = true;

        const crateProp = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.75, 0.75),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#c07b3a"),
        );
        crateProp.name = "PlazaCrate";
        crateProp.userData.physicsRole = "prop";
        crateProp.position.set(-3.4, 0.375, -3.5);
        crateProp.castShadow = true;
        crateProp.receiveShadow = true;

        envRoot.add(plazaFloor, bench, fountainPillar, crateProp);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahMoveActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenMoveActor", 2),
        ]);

        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();
        const noahEmo = createEmotionController();
        const benEmo = createEmotionController();
        const noahFace = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.35 });
        const benFace = createFacialController({ speakerId: "ben", eyeStyle: "cinema_blue", blinkSeed: 1.15 });

        noahEmo.attachToController(noahCtl, { start: 0, duration: 18.5, layer: 1, priority: 1 });
        benEmo.attachToController(benCtl, { start: 0, duration: 18.5, layer: 1, priority: 1 });
        noahEmo.addEmotion({ emotion: "happy", intensity: 0.5, start: 0 });
        benEmo.addEmotion({ emotion: "happy", intensity: 0.45, start: 0 });
        benEmo.addEmotion({ emotion: "surprised", intensity: 0.65, start: 13.45, fadeDuration: 0.2 });
        noahFace.addExpression({ expression: "smiling", start: 0 });
        benFace.addExpression({ expression: "smiling", start: 0 });
        benFace.addExpression({ expression: "surprise", start: 13.45 });

        // Noah strolls across the open plaza for tracking shots, pauses for orbit/crane/handheld, then walks again
        const bake = await createScenePhysicsBake({
          duration: 18.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-1.15, 0.0, 0.15],
              startYaw: 0.25,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 3.85) return { targetXZ: [-1.15, 0.15], speed: 1.0, faceYaw: 0.25 };
                if (t < 7.60) return { targetXZ: [1.35, 0.45], speed: 1.35, faceYaw: Math.PI * 0.42 };
                if (t < 16.20) return { targetXZ: [1.35, 0.45], speed: 1.15, faceYaw: 0.15 };
                return { targetXZ: [-0.65, 0.35], speed: 1.35, faceYaw: -Math.PI * 0.48 };
              },
            },
            {
              id: "ben",
              startPos: [1.15, 0.0, -0.45],
              startYaw: -0.35,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 3.85) return { targetXZ: [1.15, -0.45], speed: 1.0, faceYaw: -0.35 };
                return {
                  targetXZ: [3.4, -2.6],
                  speed: 1.15,
                  faceYaw: -0.35,
                  jumpHeight: t >= 13.22 && t < 13.36 ? 0.65 : 0,
                };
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
          idleOptions: { phaseOffset: 1.2 },
        });
        noahCtl.setCustomBaseEvaluator(noahLoco.evaluatePose);
        benCtl.setCustomBaseEvaluator(benLoco.evaluatePose);

        const noahRootTarget: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("noah", t);
            return s ? [s.pos[0], s.pos[1], s.pos[2]] : [-1.15, 0, 0.15];
          },
          fallback: [-1.15, 0, 0.15],
        };
        const noahHeadTarget: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("noah", t);
            return s ? [s.pos[0], s.pos[1] + 1.38, s.pos[2]] : [-1.15, 2.68, 0.15];
          },
          fallback: [-1.15, 2.68, 0.15],
        };
        const noahBodyCenter: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("noah", t);
            return s ? [s.pos[0], s.pos[1] + 1.08, s.pos[2]] : [1.35, 2.38, 0.45];
          },
          fallback: [1.35, 2.38, 0.45],
        };
        const benHeadTarget: CameraTargetRef = {
          kind: "dynamic",
          resolve: (t) => {
            const s = bake.sampleActor("ben", t);
            return s ? [s.pos[0], s.pos[1] + 1.38, s.pos[2]] : [1.15, 2.68, -0.45];
          },
          fallback: [1.15, 2.68, -0.45],
        };

        const noahYawAt = (t: number) => bake.sampleActor("noah", t)?.yaw ?? 0.25;

        const camCtl = createCameraController();
        camCtl.setAspect(width, height);

        const shots = [
          // 1. Dolly in & Dolly out (`0.00..2.20s`)
          composeCameraShot({
            id: "shot1_dolly_in_out",
            start: 0.0,
            duration: 2.2,
            transitionType: "cut",
            basePose: ({ aspect }) => ({
              position: [-1.05, 2.42, aspect.isPortrait ? 4.85 : 4.35],
              target: [-1.15, 2.22, 0.15],
              fov: aspect.isPortrait ? 52 : 44,
              focusDistance: 4.3,
            }),
            movements: [
              dollyIn(1.35, { start: 0.05, duration: 1.0, target: noahHeadTarget, easing: "smoothstep" }),
              dollyOut(1.30, { start: 1.10, duration: 1.05, target: noahHeadTarget, easing: "smoothstep" }),
            ],
          }),
          // 2. Pan & Tilt (`2.20..4.00s`)
          composeCameraShot({
            id: "shot2_pan_and_tilt",
            start: 2.2,
            duration: 1.8,
            transitionIn: 0.4,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [0.0, 2.42, aspect.isPortrait ? 4.85 : 4.35],
              target: [-1.15, 2.25, 0.15],
              fov: aspect.isPortrait ? 52 : 44,
              focusDistance: 4.3,
            }),
            movements: [
              panBetweenTargets(benHeadTarget, { start: 2.25, duration: 1.15, easing: "easeInOut" }),
              tiltMovement(8.0, { start: 3.15, duration: 0.85, easing: "smoothstep" }),
            ],
          }),
          // 3. Front Character Tracking (`4.00..5.80s`)
          composeCameraShot({
            id: "shot3_front_tracking",
            start: 4.0,
            duration: 1.8,
            transitionIn: 0.45,
            transitionType: "smoothstep",
            movements: [
              trackFront(noahRootTarget, {
                getTargetYaw: noahYawAt,
                distance: width < height ? 4.1 : 3.6,
                heightOffset: 1.38,
                lookHeightOffset: 1.16,
                lagSeconds: 0.28,
                fov: width < height ? 50 : 44,
              }),
            ],
          }),
          // 4. Side Character Tracking (`5.80..7.60s`)
          composeCameraShot({
            id: "shot4_side_tracking",
            start: 5.8,
            duration: 1.8,
            transitionIn: 0.5,
            transitionType: "smoothstep",
            movements: [
              trackSide(noahRootTarget, "side_right", {
                getTargetYaw: noahYawAt,
                distance: width < height ? 4.15 : 3.6,
                heightOffset: 1.35,
                lookHeightOffset: 1.15,
                lagSeconds: 0.22,
                fov: width < height ? 50 : 44,
              }),
            ],
          }),
          // 5. Orbit Around Character (`7.60..9.80s`)
          composeCameraShot({
            id: "shot5_orbit",
            start: 7.6,
            duration: 2.2,
            transitionIn: 0.5,
            transitionType: "smoothstep",
            movements: [
              partialOrbit(noahBodyCenter, 220, {
                direction: "ccw",
                startAngleDeg: 10,
                radius: width < height ? 4.1 : 3.6,
                heightOffset: 0.28,
                endHeightOffset: 0.52,
                lookHeightOffset: 0.08,
                fov: width < height ? 50 : 44,
              }),
            ],
          }),
          // 6a. Crane Up (`9.80..10.70s`)
          composeCameraShot({
            id: "shot6a_crane_up",
            start: 9.8,
            duration: 0.9,
            transitionIn: 0.35,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [1.35, 2.05, aspect.isPortrait ? 4.8 : 4.3],
              target: [1.35, 2.18, 0.45],
              fov: aspect.isPortrait ? 52 : 44,
              focusDistance: 4.3,
            }),
            movements: [
              craneUp(1.65, { targetFollowRatio: 0.25, easing: "easeInOut" }),
            ],
          }),
          // 6b. Crane Down (`10.70..11.60s`) starting from elevated crane peak
          composeCameraShot({
            id: "shot6b_crane_down",
            start: 10.7,
            duration: 0.9,
            transitionIn: 0.08,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [1.35, 3.70, aspect.isPortrait ? 4.8 : 4.3],
              target: [1.35, 2.59, 0.45],
              fov: aspect.isPortrait ? 52 : 44,
              focusDistance: 4.4,
            }),
            movements: [
              craneDown(1.55, { targetFollowRatio: 0.25, easing: "easeInOut" }),
            ],
          }),
          // 7. Subtle Cinematic Handheld (`11.60..13.20s`)
          composeCameraShot({
            id: "shot7_handheld",
            start: 11.6,
            duration: 1.6,
            transitionIn: 0.35,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [1.45, 2.58, aspect.isPortrait ? 4.05 : 3.95],
              target: [1.35, 2.52, 0.45],
              fov: aspect.isPortrait ? 50 : 46,
              focusDistance: 3.6,
            }),
            movements: [
              handheldMovement({
                positionIntensity: 0.026,
                rotationIntensityDeg: 0.72,
                frequency: 1.15,
                seed: 19,
                fadeIn: 0.25,
                fadeOut: 0.25,
              }),
            ],
          }),
          // 8. Impact Camera Shake on Ben jump-landing (`13.20..14.80s`, event at 13.88s)
          composeCameraShot({
            id: "shot8_impact_shake",
            start: 13.2,
            duration: 1.6,
            transitionIn: 0.35,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [3.4, 2.48, aspect.isPortrait ? 2.35 : 2.15],
              target: [3.4, 2.32, -2.6],
              fov: aspect.isPortrait ? 54 : 48,
              focusDistance: 4.8,
            }),
            movements: [
              impactShake(13.88, { amplitude: 0.09, duration: 0.65, rollAmplitudeDeg: 2.6 }),
            ],
          }),
          // 9. Combined Dolly In + Crane Up (`14.80..16.40s`)
          composeCameraShot({
            id: "shot9_combo_dolly_crane",
            start: 14.8,
            duration: 1.6,
            transitionIn: 0.4,
            transitionType: "smoothstep",
            basePose: ({ aspect }) => ({
              position: [1.35, 2.15, aspect.isPortrait ? 4.85 : 4.35],
              target: [1.35, 2.25, 0.45],
              fov: aspect.isPortrait ? 52 : 44,
              focusDistance: 4.2,
            }),
            movements: [
              dollyIn(1.35, { easing: "easeInOut" }),
              craneUp(1.10, { targetFollowRatio: 0.38, easing: "easeInOut" }),
            ],
          }),
          // 10. Combined Side Tracking + Subtle Handheld (`16.40..18.00s`)
          composeCameraShot({
            id: "shot10_combo_track_handheld",
            start: 16.4,
            duration: 1.65,
            transitionIn: 0.4,
            transitionType: "smoothstep",
            movements: [
              trackSide(noahRootTarget, "side_left", {
                getTargetYaw: noahYawAt,
                distance: width < height ? 4.05 : 3.55,
                heightOffset: 1.32,
                lookHeightOffset: 1.12,
                lagSeconds: 0.24,
                fov: width < height ? 50 : 44,
              }),
              handheldMovement({
                positionIntensity: 0.022,
                rotationIntensityDeg: 0.55,
                frequency: 1.1,
                seed: 7,
                fadeIn: 0.25,
                fadeOut: 0.2,
              }),
            ],
          }),
        ];

        camCtl.registerClips(shots);

        const sun = new THREE.DirectionalLight("#ffd6a5", 2.95);
        sun.position.set(5.5, 8.8, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -9.0;
        sun.shadow.camera.right = 9.0;
        sun.shadow.camera.top = 9.0;
        sun.shadow.camera.bottom = -9.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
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

          const evalRes = camCtl.evaluateAndApply(cam, t, { composer });

          const phase =
            t < 2.2
              ? "1. Dolly In & Dolly Out"
              : t < 4.0
                ? "2. Pan & Tilt"
                : t < 5.8
                  ? "3. Front Character Tracking"
                  : t < 7.6
                    ? "4. Side Character Tracking"
                    : t < 9.8
                      ? "5. Orbit Around Character"
                      : t < 11.6
                        ? "6. Crane Up & Crane Down"
                        : t < 13.2
                          ? "7. Subtle Handheld Motion"
                          : t < 14.8
                            ? "8. Impact Camera Shake"
                            : t < 16.4
                              ? "9. Combo: Dolly In + Crane Up"
                              : "10. Combo: Side Track + Handheld";

          return {
            phase,
            pose: evalRes.pose,
            winningShotId: evalRes.debug.winningClipId,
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
        <div>shot=${info.winningShotId ?? "none"} | pos=(${p.position.map((v) => v.toFixed(2)).join(",")})</div>
        <div>tgt=(${p.target.map((v) => v.toFixed(2)).join(",")}) | fov=${p.fov.toFixed(1)} roll=${p.rollDeg.toFixed(2)}°</div>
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
