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
import { createObjectTimeline, measureObjectHalfExtents, type BakedObjectSample } from "./objectPhysics";
import {
  MASK_ARMS_ONLY,
  MASK_HEAD_ONLY,
  MASK_RIGHT_ARM,
  MASK_UPPER_BODY,
  captureApplyBodyPose,
  setBoneEulerDeg,
} from "./animation/core/poseTypes";
import { createCharacterAnimationController } from "./animation/core/animationController";

function buildNoahCoreAnimController() {
  const ctl = createCharacterAnimationController();

  // Base locomotion/posture timeline (`stateless crossfading between every BodyState transition`)
  ctl
    .addBaseSegment({ start: 0.0, state: "idle", phaseOffset: 0.5 })
    .addBaseSegment({ start: 0.85, state: "walk", phaseOffset: 0.5, crossfadeDuration: 0.28 })
    .addBaseSegment({ start: 5.20, state: "sit", phaseOffset: 0.5, crossfadeDuration: 0.36 })
    .addBaseSegment({ start: 7.15, state: "idle", phaseOffset: 0.5, crossfadeDuration: 0.28 })
    .addBaseSegment({ start: 7.65, state: "walk", phaseOffset: 0.5, crossfadeDuration: 0.22 })
    .addBaseSegment({ start: 9.15, state: "idle", phaseOffset: 0.5, crossfadeDuration: 0.26 })
    .addBaseSegment({ start: 10.20, state: "walk", phaseOffset: 0.5, crossfadeDuration: 0.24 })
    .addBaseSegment({ start: 10.85, state: "idle", phaseOffset: 0.5, crossfadeDuration: 0.24 });

  // Upper-body WAVE while walking (`legs untouched by MASK_UPPER_BODY`)
  ctl.addAction({
    id: "walk_wave",
    layer: 2,
    priority: 1,
    blendMode: "override",
    mask: MASK_UPPER_BODY,
    start: 1.35,
    duration: 2.00,
    fadeIn: 0.24,
    fadeOut: 0.26,
    evaluatePose: (_rig, localT, _gt, _sample, out) => {
      const waveSwing = Math.sin(localT * 9.5) * 24;
      setBoneEulerDeg(out, "torso", 4, -8, 0);
      setBoneEulerDeg(out, "head", -4, 14, 4);
      setBoneEulerDeg(out, "shR", -142, 0, -18 + waveSwing);
      setBoneEulerDeg(out, "elR", -26, 0, 0);
      setBoneEulerDeg(out, "shL", 16, 0, 8);
      setBoneEulerDeg(out, "elL", -18, 0, 0);
    },
  });

  // Overlapping LAUGH while still walking (`higher priority 2 smoothly takes over upper body cleanly`)
  ctl.addAction({
    id: "walk_laugh",
    layer: 2,
    priority: 2,
    blendMode: "override",
    mask: MASK_UPPER_BODY,
    start: 3.10,
    duration: 1.95,
    fadeIn: 0.28,
    fadeOut: 0.26,
    evaluatePose: (_rig, localT, _gt, _sample, out) => {
      const bounce = Math.sin(localT * 10.5) * 6;
      setBoneEulerDeg(out, "torso", -9 + bounce * 0.7, 0, 0);
      setBoneEulerDeg(out, "head", -14 + bounce, 6, 0);
      setBoneEulerDeg(out, "shL", -38, 0, 16);
      setBoneEulerDeg(out, "elL", -78, 0, 0);
      setBoneEulerDeg(out, "shR", -38, 0, -16);
      setBoneEulerDeg(out, "elR", -78, 0, 0);
    },
  });

  // Subtle additive head nod when greeting while sitting
  ctl.addAction({
    id: "sit_head_nod",
    layer: 3,
    priority: 1,
    blendMode: "additive",
    mask: MASK_HEAD_ONLY,
    start: 5.80,
    duration: 1.15,
    fadeIn: 0.16,
    fadeOut: 0.20,
    evaluatePose: (_rig, localT, _gt, _sample, out) => {
      setBoneEulerDeg(out, "head", Math.sin(localT * 8.0) * 12, -16, 0);
    },
  });

  // Smooth upper-body REACH clip captured directly from applyBodyPose("reach") & blended onto right arm!
  ctl.addAction({
    id: "reach_book",
    layer: 2,
    priority: 3,
    blendMode: "override",
    mask: MASK_RIGHT_ARM,
    start: 10.80,
    duration: 1.20,
    fadeIn: 0.22,
    fadeOut: 0.18,
    evaluatePose: (rig, _lt, globalT, _sample, out) => {
      captureApplyBodyPose(rig, "reach", globalT, 0.5, false, 0, out);
    },
  });

  // Additive gentle elbow tuck while holding picked-up book
  ctl.addAction({
    id: "hold_arm_cradle",
    layer: 3,
    priority: 2,
    blendMode: "additive",
    mask: MASK_ARMS_ONLY,
    start: 11.40,
    duration: 0.65,
    fadeIn: 0.15,
    fadeOut: 0.10,
    evaluatePose: (_rig, _lt, _gt, _sample, out) => {
      setBoneEulerDeg(out, "elR", -24, 0, 0);
    },
  });

  return ctl;
}

/**
 * Isolated Phase 4A Animation Core Demo (`0.00 -> 12.00s`, `360 frames @ 30fps`):
 * Demonstrates deterministic multi-layer procedural blending:
 * 1. Idle -> Walk crossfade (`0.0..1.35s`)
 * 2. Walking + Upper-body Wave (`1.35..3.35s`) without touching leg cycle
 * 3. Overlapping Walking + Laugh (`3.10..5.05s`) priority transition
 * 4. Smooth Walk -> Sit transition (`5.20..7.15s`)
 * 5. Jump & Landing (`7.65..9.15s`) + Stumble overlay (`9.50s`)
 * 6. Masked Right-Arm Reach + Phase 2 book pickup (`10.80..12.00s`).
 */
export const AnimationCoreDemo: React.FC = () => {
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
      book: BakedObjectSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init AnimationCoreDemo");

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
      dofMaxBlur: 0.002,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);

        const [vault, sunsetSky, woodPbr, plasterPbr, denimPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.60, envIntensity: 0.66, skyYawRad: 0.6 });

        const envRoot = new THREE.Group();
        envRoot.name = "AnimCoreEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b38c");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        mainFloor.name = "MainFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 3.6, 0.28), wallMat);
        backWall.name = "BackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const [sofa, chair, table] = await Promise.all([
          vault.loadGlb("v2/props/sofa_03.glb"),
          vault.loadGlb("v2/props/armchair_modern.glb"),
          vault.loadGlb("v2/props/coffee_table_modern.glb"),
        ]);

        sofa.name = "BgSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.6, 0.0, -1.9);
        sofa.scale.setScalar(0.95);

        chair.name = "SitChair";
        chair.userData.physicsRole = "ignore"; // Noah sits cleanly into chair cushion at 5.20..7.15s
        chair.position.set(0.35, 0.0, -0.25);
        chair.scale.setScalar(0.96);

        table.name = "ReachTable";
        table.userData.physicsRole = "furniture";
        table.position.set(3.25, 0.0, 0.0);
        table.scale.setScalar(0.84);
        const tHalf = measureObjectHalfExtents(table);
        const tableTopY = tHalf[1] * 2;

        envRoot.add(mainFloor, backWall, sofa, chair, table);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const bookMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.06, 0.36),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#b32e2e"),
        );
        bookMesh.castShadow = true;
        bookMesh.receiveShadow = true;
        scene.add(bookMesh);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        const noahCtl = buildNoahCoreAnimController();
        const benCtl = createCharacterAnimationController().setBaseSelector((t, s) => ({
          state: t > 1.3 && t < 3.4 ? "talk" : s && s.speed > 0.3 ? "walk" : "idle",
          isSpeaking: t > 1.3 && t < 3.4,
        }));

        const bookTimeline = createObjectTimeline()
          .attachObject({
            at: 11.15,
            actorId: "noah",
            hand: "right",
            offset: [0.02, -0.10, 0.14],
            rotEuler: [0.1, 0.25, 0.0],
            blendDuration: 0.14,
            maxReachDistance: 1.35,
          })
          .build();

        const bake = await createScenePhysicsBake({
          duration: 12.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-3.20, 0.0, 0.45],
              startYaw: Math.PI * 0.5,
              radius: 0.36,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              physicsConfig: { stumbleImpactThreshold: 2.2, ragdollImpactThreshold: 12.0 },
              triggers: [{ kind: "impact", at: 9.45, impulse: [-4.8, 0, 0.5] }],
              getIntent: (t) => {
                if (t < 0.85) return { faceYaw: Math.PI * 0.5 };
                if (t < 5.05) return { targetXZ: [0.35, 0.05], speed: 1.10 };
                if (t < 7.15) return { faceYaw: 0.0 }; // Sit neatly in front of chair facing camera!
                if (t < 7.65) return { faceYaw: Math.PI * 0.5 };
                if (t < 9.15) {
                  return {
                    targetXZ: [2.15, 0.0],
                    speed: 2.15,
                    jumpHeight: t >= 8.05 && t < 8.20 ? 0.85 : 0,
                  };
                }
                if (t < 10.20) return { faceYaw: Math.PI * 0.5 };
                if (t < 10.85) return { targetXZ: [2.10, 0.0], speed: 1.85 };
                return { faceYaw: Math.PI * 0.5 };
              },
            },
            {
              id: "ben",
              startPos: [-1.45, 0.0, -1.55],
              startYaw: 0.45,
              radius: 0.36,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: () => ({ faceYaw: 0.55 }),
            },
          ],
          objects: [
            {
              id: "storyBook",
              shape: "cuboid",
              halfExtents: [0.14, 0.03, 0.18],
              initialPos: [2.62, tableTopY + 0.032, 0.0],
              actions: bookTimeline,
            },
          ],
        });

        // Lighting
        const sun = new THREE.DirectionalLight("#ffd49e", 2.95);
        sun.position.set(5.2, 8.0, 6.4);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -8.0;
        sun.shadow.camera.right = 8.0;
        sun.shadow.camera.top = 8.0;
        sun.shadow.camera.bottom = -8.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeacc", "#2a354b", 0.56));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t);
          const sBen = bake.sampleActor("ben", t);

          if (sNoah) {
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, noahCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, benCtl.toPoseEvaluator());
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: 0, windAmp: 0.02 });
          }

          const noahMood =
            sNoah?.state === "stumbling"
              ? "shocked"
              : t >= 3.10 && t < 5.05
                ? "laugh"
                : t >= 1.35 && t < 3.10
                  ? "glee"
                  : sNoah?.state === "jumping" || sNoah?.state === "falling"
                    ? "surprise"
                    : "friendly";
          updateBlenderHDFace(noah.face, t, noahMood, null, noah.seed, false, false, false, {
            eyeStyle: "cinema_brown",
          });
          updateBlenderHDFace(ben.face, t, "smile", null, ben.seed, false, false, false, {
            eyeStyle: "cinema_blue",
          });

          const book = bake.sampleObject("storyBook", t, bookMesh);

          // Smooth following wide 3/4 camera across all 7 demonstrations
          const nx = sNoah?.pos[0] ?? 0;
          const ny = sNoah?.pos[1] ?? 0;
          cam.fov = 50;
          if (t < 7.40) {
            cam.position.set(nx * 0.55 - 0.15, 2.15, 4.95);
            cam.lookAt(nx * 0.8 + 0.1, ny + 0.92, 0.25);
          } else {
            cam.position.set(THREE.MathUtils.lerp(0.8, 1.85, (t - 7.4) / 4.6), 2.10, 4.85);
            cam.lookAt(nx * 0.85 + 0.25, ny + 0.90, 0.0);
          }
          cam.updateProjectionMatrix();

          const phase =
            t < 1.35
              ? "1. Idle -> Walk Crossfade"
              : t < 3.15
                ? "2. Walk + Masked Wave"
                : t < 5.15
                  ? "3. Walk + Overlapping Laugh"
                  : t < 7.35
                    ? "4. Walk -> Sit Blend"
                    : t < 9.35
                      ? "5. Jump & Land Reaction"
                      : t < 10.65
                        ? "6. Stumble Reaction Overlay"
                        : "7. Masked Reach + Book Pickup";

          return { phase, noah: sNoah, book };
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
      const n = info.noah;
      const bStr = info.book ? `${info.book.mode}${info.book.holderHand ? `(${info.book.holderHand})` : ""}` : "n/a";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>state=${n.state} | grounded=${String(n.grounded)} | spd=${n.speed.toFixed(2)}m/s | book=${bStr}</div>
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
