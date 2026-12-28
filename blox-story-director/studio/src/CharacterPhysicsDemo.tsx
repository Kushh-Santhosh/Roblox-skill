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
import { applyBodyPose, type R15Rig } from "./characterAnim";
import { updateBlenderHDFace } from "./comicFace2D";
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
import { createObjectTimeline, type BakedObjectSample } from "./objectPhysics";

const D2R = Math.PI / 180;

function evaluateNoahCharPose(rig: R15Rig, t: number, sample: BakedActorSample) {
  const poseState =
    sample.state === "running"
      ? "run"
      : sample.state === "walking"
        ? "walk"
        : sample.state === "recovering"
          ? "idle"
          : "idle";
  applyBodyPose(rig, poseState, t, 1.0, sample.mode === "procedural" && t > 11.2);
}

function evaluateBenCharPose(rig: R15Rig, t: number, sample: BakedActorSample) {
  applyBodyPose(rig, sample.speed > 0.3 ? "walk" : "idle", t, 2.0, false);

  // Throw light stumble parcel around 3.15s, then heavy ragdoll crate around 5.10s
  for (const throwAt of [3.15, 5.10]) {
    if (t >= throwAt - 0.35 && t < throwAt + 0.35) {
      if (t < throwAt) {
        const w = THREE.MathUtils.clamp((t - (throwAt - 0.35)) / 0.35, 0, 1);
        if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(-15, 52, w) * D2R, 0, -8 * D2R);
        if (rig.elR) rig.elR.rotation.x = -24 * D2R;
      } else {
        const f = THREE.MathUtils.clamp((t - throwAt) / 0.35, 0, 1);
        if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(52, -92, Math.min(1, f * 2.4)) * D2R, 0, -8 * D2R);
        if (rig.elR) rig.elR.rotation.x = -14 * D2R;
      }
    }
  }
}

/**
 * Isolated Phase 3 Character Physics Demo (`0.00 -> 13.00s`, `390 frames @ 30fps`):
 * Shows:
 * 1. Standing & walking on elevated platform
 * 2. Jump -> gravity fall -> hard landing reaction onto floor
 * 3. Moderate object impact -> directional stumble + knockback recovery
 * 4. Heavy object impact -> per-limb R15 Ragdoll (Mode B) with constrained knees/elbows
 * 5. Stable ragdoll -> smooth Recovery Blend (Mode C) -> return to procedural walking (Mode A).
 */
export const CharacterPhysicsDemo: React.FC = () => {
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
      medCrate: BakedObjectSample | null;
      heavyCrate: BakedObjectSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init CharacterPhysicsDemo");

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

        const [vault, sunsetSky, woodPbr, plasterPbr, concretePbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "dirty_concrete", 2, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.60, envIntensity: 0.66, skyYawRad: 0.5 });

        const envRoot = new THREE.Group();
        envRoot.name = "CharPhysicsEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b38c");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");
        const platMat = makePhysicalSurfaceMat(concretePbr, "dull_matte", "#98938b");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 16.0), floorMat);
        mainFloor.name = "MainFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 3.8, 0.28), wallMat);
        backWall.name = "BackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.9, -3.2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        // Elevated platform (`top flush at Y = 1.25m`) for jump + fall + hard-landing showcase
        const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 2.4), platMat);
        platform.name = "JumpPlatform";
        platform.userData.physicsRole = "floor";
        platform.position.set(-2.6, 0.625, 0.0);
        platform.castShadow = true;
        platform.receiveShadow = true;

        const sofa = await vault.loadGlb("v2/props/sofa_03.glb");
        sofa.name = "SafetySofaBack";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-1.6, 0.0, -2.0);
        sofa.scale.setScalar(0.95);

        envRoot.add(mainFloor, backWall, platform, sofa);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        // Two impact objects: moderate wooden parcel + heavy iron crate triggering ragdoll!
        const medCrateMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.36, 0.36),
          new THREE.MeshStandardMaterial({ color: "#c98b44", roughness: 0.72 }),
        );
        medCrateMesh.castShadow = true;
        medCrateMesh.receiveShadow = true;

        const heavyCrateMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.52, 0.52, 0.52),
          new THREE.MeshStandardMaterial({ color: "#3d4654", metalness: 0.55, roughness: 0.38 }),
        );
        heavyCrateMesh.castShadow = true;
        heavyCrateMesh.receiveShadow = true;

        scene.add(medCrateMesh, heavyCrateMesh);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Moderate throw hits Noah around ~3.65s (`stumble` + directional knockback)
        const medTimeline = createObjectTimeline()
          .attachObject({ at: 0.0, actorId: "ben", hand: "right", offset: [0.04, -0.14, 0.16] })
          .throwObject({
            at: 3.15,
            targetPos: [0.15, 0.95, 0.0],
            flightDuration: 0.45,
            spin: [2.0, -3.0, 2.5],
          })
          .build();

        // Heavy throw hits Noah around ~5.55s (`severe` -> full R15 ragdoll!)
        const heavyTimeline = createObjectTimeline()
          .attachObject({ at: 0.0, actorId: "ben", hand: "left", offset: [-0.04, -0.18, 0.20] })
          .throwObject({
            at: 5.10,
            targetPos: [-0.35, 1.05, 0.0],
            flightDuration: 0.42,
            spin: [3.0, 4.0, -2.0],
          })
          .build();

        const bake = await createScenePhysicsBake({
          duration: 13.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-3.15, 1.25, 0.0],
              startYaw: Math.PI * 0.5,
              radius: 0.36,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: evaluateNoahCharPose,
              physicsConfig: {
                hardLandingSpeed: 5.8,
                stumbleImpactThreshold: 2.2,
                ragdollImpactThreshold: 8.5,
                ragdollMinDuration: 1.45,
                stableHoldDuration: 0.55,
                recoveryDuration: 0.95,
              },
              getIntent: (t) => {
                // 0..1.35s: Stand briefly on platform, walk toward edge & jump at t=1.22s
                if (t < 0.45) return { faceYaw: Math.PI * 0.5 };
                if (t < 1.22) return { targetXZ: [-1.10, 0.0], speed: 2.15 };
                if (t < 2.20) {
                  return {
                    targetXZ: [0.35, 0.0],
                    speed: 2.35,
                    jumpHeight: t >= 1.22 && t < 1.38 ? 0.95 : 0,
                  };
                }
                // 2.20..5.00s: Land cleanly, pause/turn toward Ben for moderate stumble test at 3.60s
                if (t < 3.10) return { targetXZ: [0.25, 0.0], speed: 1.80, faceYaw: Math.PI * 0.5 };
                if (t < 5.00) return { targetXZ: [-0.25, 0.0], speed: 1.35, faceYaw: Math.PI * 0.5 };
                // 5.00..9.20s: Hold ground cleanly until heavy crate triggers full Ragdoll -> automatic stable Recovery
                if (t < 10.60) return { faceYaw: Math.PI * 0.5 };
                // 10.60..13.00s: Recovered! Walk procedurally across floor toward Ben cleanly!
                return { targetXZ: [2.15, 0.0], speed: 2.05 };
              },
            },
            {
              id: "ben",
              startPos: [3.20, 0.0, 0.0],
              startYaw: -Math.PI * 0.5,
              radius: 0.36,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: evaluateBenCharPose,
              getIntent: () => ({ faceYaw: -Math.PI * 0.5 }),
            },
          ],
          objects: [
            {
              id: "medCrate",
              shape: "cuboid",
              halfExtents: [0.18, 0.18, 0.18],
              initialPos: [3.20, 1.0, 0.0],
              density: 14.0, // ~0.65 kg -> at ~8 m/s gives moderate momentum (~5.0 N*s) -> stumble!
              restitution: 0.25,
              friction: 0.65,
              actions: medTimeline,
            },
            {
              id: "heavyCrate",
              shape: "cuboid",
              halfExtents: [0.26, 0.26, 0.26],
              initialPos: [3.20, 1.0, 0.0],
              density: 28.0, // ~3.9 kg -> at ~9 m/s gives severe momentum (~35 N*s) -> ragdoll!
              restitution: 0.18,
              friction: 0.72,
              actions: heavyTimeline,
            },
          ],
        });

        // Warm Sunset Cinema Lighting
        const sun = new THREE.DirectionalLight("#ffd49e", 2.95);
        sun.position.set(5.5, 8.2, 6.2);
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
            applyCharacterPhysicsToRig(noah.rig, sNoah, t, evaluateNoahCharPose);
            if (sNoah.mode === "procedural") {
              applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah.speed, windAmp: 0.02 });
            }
          }
          if (sBen) {
            applyCharacterPhysicsToRig(ben.rig, sBen, t, evaluateBenCharPose);
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen.speed, windAmp: 0.02 });
          }

          const noahMood =
            sNoah?.state === "ragdoll" || sNoah?.state === "stumbling"
              ? "shocked"
              : sNoah?.state === "recovering"
                ? "nervous"
                : sNoah?.state === "jumping" || sNoah?.state === "falling"
                  ? "surprise"
                  : t > 10.6
                    ? "smile"
                    : "friendly";

          updateBlenderHDFace(noah.face, t, noahMood, null, noah.seed, false, false, false, {
            eyeStyle: "cinema_brown",
          });
          updateBlenderHDFace(ben.face, t, "friendly", null, ben.seed, false, false, false, {
            eyeStyle: "cinema_blue",
          });

          const medCrate = bake.sampleObject("medCrate", t, medCrateMesh);
          const heavyCrate = bake.sampleObject("heavyCrate", t, heavyCrateMesh);

          // Multi-angle camera tracking platform jump -> floor impact/stumble -> ragdoll -> recovery -> walk!
          const nx = sNoah?.ragdollPose?.pelvisWorldPos[0] ?? sNoah?.pos[0] ?? 0;
          const ny = sNoah?.ragdollPose?.pelvisWorldPos[1] ?? (sNoah ? sNoah.pos[1] + 0.9 : 0.9);
          if (t < 2.85) {
            cam.fov = 52;
            cam.position.set(THREE.MathUtils.lerp(-1.8, -0.4, t / 2.85), 2.75, 5.85);
            cam.lookAt(nx * 0.75, Math.max(0.8, ny * 0.8), 0.0);
          } else if (t < 5.10) {
            cam.fov = 50;
            cam.position.set(1.0, 2.35, 5.65);
            cam.lookAt(nx * 0.5 + 0.5, 0.95, 0.0);
          } else if (t < 9.50) {
            cam.fov = 52;
            cam.position.set(THREE.MathUtils.lerp(0.6, -1.2, (t - 5.1) / 4.4), 2.45, 5.45);
            cam.lookAt(nx, Math.max(0.55, ny * 0.75), 0.0);
          } else {
            cam.fov = 50;
            cam.position.set(0.35, 2.25, 5.55);
            cam.lookAt(nx * 0.65 + 0.3, 0.95, 0.0);
          }
          cam.updateProjectionMatrix();

          const phase =
            t < 1.22
              ? "1. Platform Walk"
              : t < 2.55
                ? "2. Jump -> Gravity Fall -> Land"
                : t < 4.95
                  ? "3. Moderate Impact & Stumble"
                  : t < 8.40
                    ? "4. Severe Impact -> R15 Ragdoll"
                    : t < 10.60
                      ? "5. Smooth Recovery Blend"
                      : "6. Procedural Walk Restored";

          return { phase, noah: sNoah, medCrate, heavyCrate };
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
      const pPos = n.ragdollPose?.pelvisWorldPos ?? n.pos;
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>state=${n.state} | mode=${n.mode} | grounded=${String(n.grounded)} | vy=${n.vy.toFixed(2)}</div>
        <div style="color:#9ec5ff">pos=(${pPos.map((v) => v.toFixed(2)).join(",")}) | fallD=${n.fallDistance.toFixed(2)}m | recA=${n.recoveryAlpha.toFixed(2)}</div>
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
