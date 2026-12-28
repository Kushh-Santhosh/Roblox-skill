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
import { applyBodyPose } from "./characterAnim";
import { updateBlenderHDFace } from "./comicFace2D";
import { createAssetVaultV2, spawnV2Actor } from "./reel001Envs";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  upgradeAlphaCutFoliage,
  type RealismComposerHandle,
} from "./realismEngine";
import {
  buildStaticEnvironmentColliders,
  createColliderDebugWireframes,
  type EnvColliderSummary,
} from "./envColliders";
import {
  applySecondaryHairAndHeadSpring,
  createScenePhysicsBake,
  type BakedActorSample,
} from "./physicsRig";

function createStaircaseGroup(mat: THREE.Material): THREE.Group {
  const stairs = new THREE.Group();
  stairs.name = "DemoStairs";
  stairs.userData.physicsRole = "stairs";
  // 4 realistic stone steps climbing X = -2.40 -> -0.72, Y = 0 -> 0.72, Z = -3.6 -> -2.2
  const stepCount = 4;
  const stepW = 0.42;
  const stepH = 0.18;
  const stepD = 1.40;
  for (let i = 0; i < stepCount; i++) {
    const h = (i + 1) * stepH;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, h, stepD), mat);
    mesh.name = `StairStep_${i + 1}`;
    mesh.position.set(-2.40 + stepW * 0.5 + i * stepW, h * 0.5, -2.9);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stairs.add(mesh);
  }
  return stairs;
}

/**
 * Isolated Phase 1 Physics Foundation Demo (`0.00 -> 10.00s`, `300 frames @ 30fps`):
 * Demonstrates deterministic pre-baked Rapier physics with:
 * - Oriented static colliders (floor, walls, rotated furniture, vehicle, ignored clutter/foliage)
 * - Trimesh staircase climbing + elevated platform grounding (`no floating / no sinking`)
 * - Jump + gravity landing without clipping
 * - Actor-to-actor collision stopping smoothly before interpenetration
 */
export const PhysicsFoundationDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);

  const hudRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number) => { sample: BakedActorSample | null; phase: string };
    summary: EnvColliderSummary;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init PhysicsFoundationDemo");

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
      threshold: 1.55,
      strength: 0.14,
      radius: 0.32,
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
          loadPbrPackV3(baseUrl, "wood_floor", 5, 5),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "dirty_concrete", 2, 2),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.68, skyYawRad: 0.8 });

        const envRoot = new THREE.Group();
        envRoot.name = "PhysicsTestEnvironment";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b38c");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");
        const stairMat = makePhysicalSurfaceMat(concretePbr, "dull_matte", "#a49f96");

        // Floor slab (top flush at Y = 0.00)
        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.2, 12.0), floorMat);
        mainFloor.name = "MainWoodFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        // Back wall + left wall + interior divider wall
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 3.2, 0.28), wallMat);
        backWall.name = "BackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.6, -4.15);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 8.6), wallMat);
        leftWall.name = "LeftWall";
        leftWall.userData.physicsRole = "wall";
        leftWall.position.set(-4.35, 1.6, 0.1);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;

        const dividerWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 1.65), wallMat);
        dividerWall.name = "DividerWall";
        dividerWall.userData.physicsRole = "wall";
        dividerWall.position.set(2.45, 1.1, 0.45);
        dividerWall.castShadow = true;
        dividerWall.receiveShadow = true;

        // Elevated landing deck joined seamlessly to top of staircase (top at Y = 0.72)
        const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.40), stairMat);
        upperDeck.name = "UpperLandingPlatform";
        upperDeck.userData.physicsRole = "floor";
        upperDeck.position.set(0.38, 0.36, -2.9);
        upperDeck.castShadow = true;
        upperDeck.receiveShadow = true;

        const stairs = createStaircaseGroup(stairMat);

        envRoot.add(mainFloor, backWall, leftWall, dividerWall, upperDeck, stairs);

        // Existing GLB furniture, vehicle, and decorative ignored clutter/vegetation
        const [sofa, table, armchair, sedan, teaSet, pot, treeA] = await Promise.all([
          vault.loadGlb("v2/props/sofa_03.glb"),
          vault.loadGlb("v2/props/coffee_table_modern.glb"),
          vault.loadGlb("v2/props/armchair_modern.glb"),
          vault.loadGlb("v2/town/sedan_classic.glb"),
          vault.loadGlb("v2/props/tea_set.glb"),
          vault.loadGlb("v2/props/ceramic_pot.glb"),
          vault.loadGlb("v2/props/prop_tree_a.glb"),
        ]);

        sofa.name = "LivingSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-3.05, 0.0, 0.85);
        sofa.rotation.y = 0.38;
        sofa.scale.setScalar(0.90);

        table.name = "CoffeeTable";
        table.userData.physicsRole = "furniture";
        table.position.set(0.45, 0.0, 0.45);
        table.scale.setScalar(0.80);

        armchair.name = "CornerArmchair";
        armchair.userData.physicsRole = "furniture";
        armchair.position.set(3.25, 0.0, 1.65);
        armchair.rotation.y = -0.55;
        armchair.scale.setScalar(0.95);

        sedan.name = "ParkedSedan";
        sedan.userData.physicsRole = "vehicle";
        sedan.position.set(3.45, 0.0, -2.25);
        sedan.rotation.y = 0.22;
        sedan.scale.setScalar(0.82);

        // Decorative props + foliage intentionally ignored by static colliders
        teaSet.name = "TeaSetDecor";
        teaSet.position.set(0.45, 0.42, 0.45);
        pot.name = "CeramicPotDecor";
        pot.position.set(-3.65, 0.0, -3.55);
        upgradeAlphaCutFoliage(treeA);
        treeA.name = "GardenTreeA";
        treeA.position.set(4.5, 0.0, -5.2);

        envRoot.add(sofa, table, armchair, sedan, teaSet, pot, treeA);
        scene.add(envRoot);

        // Extract validated static environment colliders once world matrices are updated
        const summary = buildStaticEnvironmentColliders(envRoot);
        const debugWires = createColliderDebugWireframes(summary.specs);
        debugWires.traverse((o) => {
          if ((o as THREE.LineSegments).isLineSegments) {
            const mat = (o as THREE.LineSegments).material as THREE.LineBasicMaterial;
            mat.opacity = 0.42;
          }
        });
        scene.add(debugWires);

        // Spawn existing Blender V3 R15 characters (untouched assets & procedural animation)
        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Deterministic 60 Hz physics pre-bake across entire 10s shot
        const bake = await createScenePhysicsBake({
          duration: 10.0,
          fps: 30,
          floorY: 0.0,
          envColliders: summary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-3.25, 0.0, 2.25],
              startYaw: Math.PI * 0.5,
              radius: 0.42,
              height: 1.58,
              stepHeight: 0.24,
              stepMinWidth: 0.12,
              snapToGround: 0.28,
              getIntent: (t) => {
                // Phase 1 (0..2.85s): Graze rotated LivingSofa front edge, walk clear central lane & align west of stairs
                if (t < 1.05) return { targetXZ: [-1.40, 1.35], speed: 2.50 };
                if (t < 1.95) return { targetXZ: [-1.40, -1.55], speed: 2.65 };
                if (t < 2.50) return { targetXZ: [-3.05, -1.65], speed: 2.65 };
                if (t < 2.95) return { targetXZ: [-3.05, -2.90], speed: 2.60 };
                // Phase 2 (2.95..5.05s): Climb all 4 trimesh stairs onto Y=0.72 UpperLandingPlatform!
                if (t < 5.05) return { targetXZ: [1.05, -2.90], speed: 2.35 };
                // Phase 3 (5.05..8.00s): Jump off east edge of landing, land flush & steer between Table & Wall
                if (t < 6.25) {
                  return {
                    targetXZ: [1.95, -2.50],
                    speed: 2.20,
                    jumpVel: t >= 5.15 && t < 5.35 ? 3.4 : 0,
                  };
                }
                if (t < 7.15) return { targetXZ: [1.72, -0.45], speed: 2.45 };
                if (t < 8.05) return { targetXZ: [1.72, 2.35], speed: 2.45 };
                // Phase 4 (8.05..10.0s): Walk straight toward Ben & stop cleanly at actor capsule boundary!
                return { targetXZ: [-0.75, 2.35], speed: 2.25 };
              },
            },
            {
              id: "ben",
              startPos: [-0.75, 0.0, 2.35],
              startYaw: Math.PI * 0.5,
              radius: 0.42,
              height: 1.58,
              getIntent: (t) => ({
                faceYaw: t > 7.5 ? Math.PI * 0.5 : 0.25,
              }),
            },
          ],
        });

        // Lighting
        const sun = new THREE.DirectionalLight("#ffd49e", 2.9);
        sun.position.set(5.5, 8.2, 6.4);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -7.5;
        sun.shadow.camera.right = 7.5;
        sun.shadow.camera.top = 7.5;
        sun.shadow.camera.bottom = -7.5;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 28;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeacc", "#2a354b", 0.55));

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t, noah.rig);
          const sBen = bake.sampleActor("ben", t, ben.rig);

          const noahMoving = (sNoah?.speed ?? 0) > 0.35;
          const noahPose = !sNoah?.grounded && t > 5.4 && t < 6.5 ? "run" : noahMoving ? "walk" : "talk";
          applyBodyPose(noah.rig, noahPose, t, noah.seed, noahPose === "talk");
          applySecondaryHairAndHeadSpring(noah.rig.root, t, {
            walkSpeed: sNoah?.speed ?? 0,
            windAmp: 0.025,
          });
          updateBlenderHDFace(
            noah.face,
            t,
            sNoah?.blocked ? "surprise" : noahMoving ? "friendly" : "smile",
            null,
            noah.seed,
            false,
            false,
            false,
            { eyeStyle: "cinema_brown", lookX: 0.0, lookY: 0.0 },
          );

          applyBodyPose(ben.rig, (sBen?.collisions.length ?? 0) > 0 ? "talk" : "idle", t, ben.seed, true);
          applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: 0, windAmp: 0.02 });
          updateBlenderHDFace(
            ben.face,
            t,
            (sBen?.collisions.length ?? 0) > 0 ? "friendly" : "smile",
            null,
            ben.seed,
            false,
            false,
            false,
            { eyeStyle: "cinema_blue", lookX: 0.1, lookY: 0.0 },
          );

          // Clean wide elevated 3/4 camera framing furniture, stairs, jump landing, and Ben collision
          const nx = sNoah?.pos[0] ?? 0;
          const ny = sNoah?.pos[1] ?? 0;
          const nz = sNoah?.pos[2] ?? 0;
          if (t < 2.95) {
            cam.fov = 52;
            cam.position.set(THREE.MathUtils.lerp(-1.2, -0.8, t / 2.95), 3.65, 6.95);
            cam.lookAt(nx * 0.55 - 0.3, ny + 0.85, nz * 0.45);
          } else if (t < 5.10) {
            cam.fov = 50;
            cam.position.set(-0.6, 3.05, 1.85);
            cam.lookAt(nx * 0.65 - 0.3, ny + 0.85, -2.85);
          } else if (t < 8.05) {
            cam.fov = 54;
            cam.position.set(0.7, 3.55, 5.45);
            cam.lookAt(nx * 0.7 + 0.4, ny + 0.80, nz * 0.65);
          } else {
            cam.fov = 48;
            cam.position.set(-0.15, 2.15, 6.45);
            cam.lookAt(-0.25, 0.92, 2.35);
          }
          cam.updateProjectionMatrix();

          const phase =
            t < 2.95
              ? "1. Furniture & Wall Slide"
              : t < 5.05
                ? "2. Trimesh Stair Climb"
                : t < 8.05
                  ? "3. Jump Landing & Wall Steer"
                  : "4. Actor-to-Actor Collision";

          return { sample: sNoah, phase };
        };

        if (!disposed) {
          stateRef.current = { scene, cam, update, summary };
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
    if (hudRef.current && info.sample) {
      const s = info.sample;
      const sum = st.summary;
      const contactLine =
        s.collisions.length > 0
          ? `<div style="color:#69db7c;font-size:14px">contact: ${s.collisions.join(", ")}</div>`
          : "";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>pos=(${s.pos[0].toFixed(2)}, ${s.pos[1].toFixed(2)}, ${s.pos[2].toFixed(2)}) | grounded=${String(s.grounded)} | spd=${s.speed.toFixed(2)}m/s</div>
        <div style="color:#9ec5ff;font-size:14px">colliders: floor=${sum.countsByRole.floor} wall=${sum.countsByRole.wall} stairs=${sum.countsByRole.stairs} furn=${sum.countsByRole.furniture} veh=${sum.countsByRole.vehicle} ignored=${sum.ignoredCount}</div>
        ${contactLine}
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
          background: "rgba(10, 14, 22, 0.78)",
          border: "1px solid rgba(255,255,255,0.18)",
          color: "#f4f6fa",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 16,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
