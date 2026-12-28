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
import { updateBlenderHDFace } from "./comicFace2D";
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
import { MASK_UPPER_BODY, setBoneEulerDeg } from "./animation/core/poseTypes";
import { createCharacterAnimationController } from "./animation/core/animationController";
import {
  createLocomotionController,
  type LocomotionMotionSample,
} from "./animation/locomotion";

function buildShowcaseStairs(mat: THREE.Material, deckMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.name = "LocomotionStairsGroup";

  const stairs = new THREE.Group();
  stairs.name = "CourseStairs";
  stairs.userData.physicsRole = "stairs";

  const stepCount = 5;
  const stepW = 0.40;
  const stepH = 0.16;
  const stepD = 1.40;
  const startX = 0.60;
  const zCenter = -0.10;

  for (let i = 0; i < stepCount; i++) {
    const h = (i + 1) * stepH;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, h, stepD), mat);
    mesh.name = `CourseStep_${i + 1}`;
    mesh.position.set(startX + stepW * 0.5 + i * stepW, h * 0.5, zCenter);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stairs.add(mesh);
  }

  const topY = stepCount * stepH; // 0.80m
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.60, topY, stepD), deckMat);
  deck.name = "CourseUpperDeck";
  deck.userData.physicsRole = "floor";
  deck.position.set(startX + stepCount * stepW + 0.80, topY * 0.5, zCenter);
  deck.castShadow = true;
  deck.receiveShadow = true;

  group.add(stairs, deck);
  return group;
}

/**
 * Isolated Phase 4B Advanced Locomotion Demo (`0.00 -> 14.00s`, `420 frames @ 30fps`):
 * Visually demonstrates all Phase 4B locomotion modules integrated with Phase 4A & Phases 1–3:
 * 1. Living Idle & Turn-in-place pivot steps (`0.00..0.90s`)
 * 2. Smooth Walk acceleration -> Masked Upper-Body Wave -> Deceleration stop (`0.90..2.75s`)
 * 3. Backward Walking & Lateral Side-Stepping L/R (`2.75..4.55s`)
 * 4. Athletic Sprint Run & Turning Bank Curve (`4.55..6.80s`)
 * 5. Stair Climbing Up & Descending Down with Terrain Foot-Planting (`6.80..9.85s`)
 * 6. Jump, Airborne Fall & Grounded Landing Compression (`9.85..11.45s`)
 * 7. Final Sprint into Smooth Braking Stop (`11.45..14.00s`).
 */
export const LocomotionDemo: React.FC = () => {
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
      noah: BakedActorSample | null;
      motion: LocomotionMotionSample;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init LocomotionDemo");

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
      dofMaxBlur: 0.002,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, stonePbr, plasterPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 7, 6),
          loadPbrPackV3(baseUrl, "old_stone", 2, 2),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.66, skyYawRad: 0.5 });

        const envRoot = new THREE.Group();
        envRoot.name = "LocomotionEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d0ae84");
        const stepMat = makePhysicalSurfaceMat(stonePbr, "dull_matte", "#c2bcb0");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.2, 14.0), floorMat);
        mainFloor.name = "CourtyardFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.0, 3.6, 0.28), wallMat);
        backWall.name = "CourtyardBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.5);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const stairsCourse = buildShowcaseStairs(stepMat, stepMat);

        // Clean reference distance ruler strip on floor so viewers verify zero foot slide
        const laneStrip = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 0.004, 0.14),
          new THREE.MeshStandardMaterial({ color: "#3d5575", roughness: 0.8 }),
        );
        laneStrip.name = "FloorRefStrip";
        laneStrip.userData.physicsRole = "ignore";
        laneStrip.position.set(-0.2, 0.002, 0.62);

        envRoot.add(mainFloor, backWall, stairsCourse, laneStrip);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        const bake = await createScenePhysicsBake({
          duration: 14.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-3.10, 0.0, 1.05],
              startYaw: 0.0,
              radius: 0.34,
              height: 1.58,
              stepHeight: 0.22,
              snapToGround: 0.32,
              rig: noah.rig,
              getIntent: (t) => {
                // 1. Living Idle -> Turn-in-place (0.00..0.90s)
                if (t < 0.35) return { faceYaw: 0.0 };
                if (t < 0.90) {
                  const u = THREE.MathUtils.clamp((t - 0.35) / 0.50, 0, 1);
                  return { faceYaw: u * Math.PI * 0.5 };
                }

                // 2. Smooth Walk Accel -> Steady Walk -> Braking Stop (0.90..2.75s)
                if (t < 2.75) {
                  const segU = (t - 0.90) / 1.85;
                  const rampUp = THREE.MathUtils.clamp(segU / 0.25, 0, 1);
                  const rampDown = THREE.MathUtils.clamp((1 - segU) / 0.22, 0, 1);
                  const spd = 1.65 * Math.min(rampUp, rampDown);
                  return { velXZ: [spd, 0], faceYaw: Math.PI * 0.5 };
                }

                // 3. Backward Walk (2.75..3.65s) & Side-Step R/L (3.65..4.65s) facing camera on open floor
                if (t < 3.65) {
                  return { velXZ: [0, -1.35], faceYaw: 0.0 };
                }
                if (t < 4.15) {
                  return { velXZ: [-1.45, 0], faceYaw: 0.0 };
                }
                if (t < 4.65) {
                  return { velXZ: [1.45, 0], faceYaw: 0.0 };
                }

                // 4. Curved Athletic Sprint + Turning Bank (4.65..6.75s) -> aligns to stair approach
                if (t < 6.00) {
                  const u = THREE.MathUtils.clamp((t - 4.65) / 1.35, 0, 1);
                  const ang = u * Math.PI * 1.15 - Math.PI * 0.20;
                  const spd = 4.05;
                  return { velXZ: [Math.cos(ang) * spd, Math.sin(ang) * spd] };
                }
                if (t < 7.05) {
                  return { targetXZ: [0.15, -0.10], speed: 3.45 };
                }

                // 5. Climb UP 5 steps (7.05..8.75s) -> Descend steps (8.75..10.15s)
                if (t < 8.75) {
                  return { targetXZ: [3.10, -0.10], speed: 1.85, faceYaw: Math.PI * 0.5 };
                }
                if (t < 10.15) {
                  return { targetXZ: [0.85, -0.10], speed: 1.65, faceYaw: -Math.PI * 0.5 };
                }

                // 6. Jump off lower stair -> Airborne Fall -> Deep Grounded Landing (10.15..11.55s)
                if (t < 11.15) {
                  return {
                    velXZ: [-2.15, 0.95],
                    jumpHeight: t >= 10.22 && t < 10.40 ? 0.80 : 0,
                  };
                }
                if (t < 11.55) {
                  return { velXZ: [0, 0] };
                }

                // 7. Final Sprint into Smooth Braking Stop facing camera (11.55..14.00s)
                if (t < 13.30) {
                  const u = THREE.MathUtils.clamp((t - 11.55) / 1.75, 0, 1);
                  const spd = u < 0.65 ? 3.85 : 3.85 * Math.max(0, 1 - (u - 0.65) / 0.35);
                  return { targetXZ: [1.65, 1.55], speed: spd };
                }
                return { faceYaw: 0.0 };
              },
            },
            {
              id: "ben",
              startPos: [-2.85, 0.0, -1.95],
              startYaw: 0.48,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              getIntent: () => ({ faceYaw: 0.52 }),
            },
          ],
        });

        // Build Phase 4B Locomotion Controllers for Noah & Ben, plugged cleanly into Phase 4A controllers
        const noahLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("noah"),
          fps: 30,
          envColliders: envSummary.specs,
          defaultFloorY: 0.0,
        });
        const noahCtl = createCharacterAnimationController()
          .setCustomBaseEvaluator(noahLoco.evaluatePose)
          // Masked upper-body wave during initial walk (`proves 4A+4B leg isolation`)
          .addAction({
            id: "walk_greet_wave",
            layer: 2,
            priority: 1,
            blendMode: "override",
            mask: MASK_UPPER_BODY,
            start: 1.35,
            duration: 1.05,
            fadeIn: 0.22,
            fadeOut: 0.22,
            evaluatePose: (_rig, lt, _gt, _s, out) => {
              const swing = Math.sin(lt * 10.0) * 20;
              setBoneEulerDeg(out, "torso", 5, -6, 0);
              setBoneEulerDeg(out, "head", -4, 16, 4);
              setBoneEulerDeg(out, "shR", -142, 0, -18 + swing);
              setBoneEulerDeg(out, "elR", -26, 0, 0);
            },
          });

        const benLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("ben"),
          fps: 30,
          envColliders: envSummary.specs,
          defaultFloorY: 0.0,
          idleOptions: { phaseOffset: 1.4 },
        });
        const benCtl = createCharacterAnimationController().setCustomBaseEvaluator(benLoco.evaluatePose);

        // Lighting
        const sun = new THREE.DirectionalLight("#ffd5a2", 2.95);
        sun.position.set(5.5, 8.2, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -9.0;
        sun.shadow.camera.right = 9.0;
        sun.shadow.camera.top = 9.0;
        sun.shadow.camera.bottom = -9.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 30;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeacc", "#2a354b", 0.56));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t);
          const sBen = bake.sampleActor("ben", t);
          const motion = noahLoco.sampleMotion(t);

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: 0, windAmp: 0.02 });
          }

          const mood =
            motion.gaitMode === "jump" || motion.gaitMode === "fall"
              ? "surprise"
              : motion.gaitMode === "run"
                ? "smile"
                : t >= 1.35 && t < 2.45
                  ? "glee"
                  : "friendly";
          updateBlenderHDFace(noah.face, t, mood, null, noah.seed, false, false, false, {
            eyeStyle: "cinema_brown",
          });
          updateBlenderHDFace(ben.face, t, "smile", null, ben.seed, false, false, false, {
            eyeStyle: "cinema_blue",
          });

          const nx = sNoah?.pos[0] ?? 0;
          const ny = sNoah?.pos[1] ?? 0;
          const nz = sNoah?.pos[2] ?? 0;
          cam.fov = 50;
          cam.position.set(nx * 0.55 + 0.15, ny * 0.5 + 2.05, Math.max(4.4, nz + 4.9));
          cam.lookAt(nx * 0.85, ny + 0.85, nz * 0.5);
          cam.updateProjectionMatrix();

          const phase =
            t < 0.90
              ? "1. Idle + Turn-in-Place"
              : t < 2.75
                ? "2. Walk Accel/Decel + Wave"
                : t < 3.55
                  ? "3A. Backward Walk"
                  : t < 4.55
                    ? "3B. Lateral Side-Step L/R"
                    : t < 6.80
                      ? "4. Sprint Run + Turn Bank"
                      : t < 8.75
                        ? "5A. Stair Climb + Foot Plant"
                        : t < 9.85
                          ? "5B. Stair Descend"
                          : t < 11.45
                            ? "6. Jump -> Fall -> Land"
                            : "7. Sprint -> Brake Stop";

          return { phase, noah: sNoah, motion };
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
    if (hudRef.current && info.noah) {
      const m = info.motion;
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>gait=${m.gaitMode} | spd=${m.speed.toFixed(2)}m/s | acc=${m.accel.toFixed(1)} | yawRate=${m.yawRate.toFixed(1)} | y=${info.noah.pos[1].toFixed(2)}m</div>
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
          top: 24,
          left: 24,
          right: 24,
          padding: "12px 16px",
          borderRadius: 12,
          background: "rgba(10, 14, 22, 0.80)",
          border: "1px solid rgba(255,255,255,0.18)",
          color: "#f4f6fa",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 15,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
