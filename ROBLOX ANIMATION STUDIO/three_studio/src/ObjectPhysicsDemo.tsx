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
  applySecondaryHairAndHeadSpring,
  createScenePhysicsBake,
  type BakedActorSample,
} from "./physicsRig";
import {
  createObjectTimeline,
  measureObjectHalfExtents,
  type BakedObjectSample,
} from "./objectPhysics";

const D2R = Math.PI / 180;

function evaluateNoahDemoPose(rig: R15Rig, t: number, sample: BakedActorSample) {
  const moving = sample.speed > 0.30;
  applyBodyPose(rig, moving ? "walk" : "idle", t, 1.0, false);

  // 1) Reach & pick up book from CoffeeTable (0.95 -> 1.45s)
  if (t >= 0.85 && t < 1.55) {
    const u = Math.sin(THREE.MathUtils.clamp((t - 0.85) / 0.70, 0, 1) * Math.PI);
    if (rig.shR) rig.shR.rotation.set((-58 * u) * D2R, 0, -6 * D2R);
    if (rig.elR) rig.elR.rotation.x = (-22 * u) * D2R;
    rig.torsoJ.rotation.x += (12 * u) * D2R;
  }

  // 2) Carry parcel cleanly in left hand (0.00 -> 2.65s)
  if (t < 2.65) {
    if (rig.shL) rig.shL.rotation.set(-42 * D2R, 0, 8 * D2R);
    if (rig.elL) rig.elL.rotation.x = -52 * D2R;
  }

  // 3) Carry book cleanly in right hand (1.40 -> 3.70s), then wind up & throw (3.70 -> 4.35s)
  if (t >= 1.40 && t < 3.70) {
    if (rig.shR) rig.shR.rotation.set(-38 * D2R, 0, -8 * D2R);
    if (rig.elR) rig.elR.rotation.x = -55 * D2R;
  } else if (t >= 3.70 && t < 4.55) {
    if (t < 4.08) {
      const w = THREE.MathUtils.clamp((t - 3.70) / 0.38, 0, 1);
      if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(-38, 42, w) * D2R, 0, -10 * D2R);
      if (rig.elR) rig.elR.rotation.x = THREE.MathUtils.lerp(-55, -25, w) * D2R;
      rig.torsoJ.rotation.y += (-24 * w) * D2R;
    } else {
      const f = THREE.MathUtils.clamp((t - 4.08) / 0.35, 0, 1);
      if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(42, -98, Math.min(1, f * 2.2)) * D2R, 0, -6 * D2R);
      if (rig.elR) rig.elR.rotation.x = THREE.MathUtils.lerp(-25, -14, f) * D2R;
      rig.torsoJ.rotation.y += THREE.MathUtils.lerp(-24, 18, Math.min(1, f * 2.2)) * D2R;
    }
  }
}

function evaluateBenDemoPose(rig: R15Rig, t: number, sample: BakedActorSample) {
  const moving = sample.speed > 0.30;
  applyBodyPose(rig, moving ? "walk" : "idle", t, 2.0, false);

  // Throw bouncy rubberBall from right hand (2.85 -> 3.45s)
  if (t < 2.85) {
    if (rig.shR) rig.shR.rotation.set(-34 * D2R, 0, -8 * D2R);
    if (rig.elR) rig.elR.rotation.x = -46 * D2R;
  } else if (t < 3.55) {
    if (t < 3.14) {
      const w = THREE.MathUtils.clamp((t - 2.85) / 0.29, 0, 1);
      if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(-34, 48, w) * D2R, 0, -10 * D2R);
      if (rig.elR) rig.elR.rotation.x = -22 * D2R;
    } else {
      const f = THREE.MathUtils.clamp((t - 3.14) / 0.35, 0, 1);
      if (rig.shR) rig.shR.rotation.set(THREE.MathUtils.lerp(48, -92, Math.min(1, f * 2.4)) * D2R, 0, -6 * D2R);
      if (rig.elR) rig.elR.rotation.x = -12 * D2R;
    }
  }

  // Raise left hand out cleanly to catch incoming book (4.35 -> 6.10s)
  if (t >= 4.35 && t < 6.10) {
    const raise = THREE.MathUtils.clamp((t - 4.35) / 0.30, 0, 1);
    const lower = t > 5.75 ? THREE.MathUtils.clamp((t - 5.75) / 0.35, 0, 1) : 0;
    const amp = raise * (1 - lower);
    if (rig.shL) rig.shL.rotation.set((-68 * amp) * D2R, 0, 10 * D2R);
    if (rig.elL) rig.elL.rotation.x = (-32 * amp) * D2R;
  }
}

/**
 * Isolated Phase 2 Object Physics Demo (`0.00 -> 10.00s`, `300 frames @ 30fps`):
 * Demonstrates deterministic pre-baked object interactions:
 * 1. Picking up a book from CoffeeTable (right hand) + carrying parcel (left hand)
 * 2. Dropping the parcel while walking (velocity transfer + floor bounce/tumble)
 * 3. Throwing the bouncy ball off sofa/walls & colliding into the parcel (object-to-object + CCD)
 * 4. Throwing the book ballistically across the room
 * 5. Ben catching the book in his left hand without teleportation, then dropping it naturally.
 */
export const ObjectPhysicsDemo: React.FC = () => {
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
      book: BakedObjectSample | null;
      parcel: BakedObjectSample | null;
      ball: BakedObjectSample | null;
      catchSummary: string;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init ObjectPhysicsDemo");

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
          loadPbrPackV3(baseUrl, "wood_floor", 5, 5),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.60, envIntensity: 0.66, skyYawRad: 0.6 });

        const envRoot = new THREE.Group();
        envRoot.name = "ObjectPhysicsEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b38c");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.2, 12.0), floorMat);
        mainFloor.name = "MainFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 3.2, 0.28), wallMat);
        backWall.name = "BackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.6, -2.65);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 7.6), wallMat);
        leftWall.name = "LeftWall";
        leftWall.userData.physicsRole = "wall";
        leftWall.position.set(-4.0, 1.6, 1.0);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;

        const [sofa, table, armchair] = await Promise.all([
          vault.loadGlb("v2/props/sofa_03.glb"),
          vault.loadGlb("v2/props/coffee_table_modern.glb"),
          vault.loadGlb("v2/props/armchair_modern.glb"),
        ]);

        sofa.name = "SofaBack";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.5, 0.0, -1.35);
        sofa.scale.setScalar(0.95);

        table.name = "PickupTable";
        table.userData.physicsRole = "furniture";
        table.position.set(-2.25, 0.0, 0.95);
        table.scale.setScalar(0.85);
        const tableHalf = measureObjectHalfExtents(table);
        const tableTopY = tableHalf[1] * 2;

        armchair.name = "CatchChair";
        armchair.userData.physicsRole = "furniture";
        armchair.position.set(2.95, 0.0, -0.85);
        armchair.rotation.y = -0.65;
        armchair.scale.setScalar(0.98);

        envRoot.add(mainFloor, backWall, leftWall, sofa, table, armchair);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        // Dynamic Interactive Objects (3 distinct sizes, shapes, and materials!)
        const bookMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.06, 0.38),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#b32e2e"),
        );
        bookMesh.castShadow = true;
        bookMesh.receiveShadow = true;

        const parcelMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.24, 0.32),
          new THREE.MeshStandardMaterial({ color: "#c28f52", roughness: 0.78 }),
        );
        parcelMesh.castShadow = true;
        parcelMesh.receiveShadow = true;

        const ballMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 24, 18),
          new THREE.MeshStandardMaterial({ color: "#2d89e5", roughness: 0.35 }),
        );
        ballMesh.castShadow = true;
        ballMesh.receiveShadow = true;

        scene.add(bookMesh, parcelMesh, ballMesh);

        // Existing V3 Blender characters (untouched R15 rigs)
        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Ben waits at (2.45, 0, 1.35) facing Noah (-X) -> exact left hand catch world pos near [2.00, 1.15, 1.25]
        const benCatchTarget: [number, number, number] = [2.02, 1.15, 1.28];

        const bookTimeline = createObjectTimeline()
          .attachObject({
            at: 1.22,
            actorId: "noah",
            hand: "right",
            offset: [0.02, -0.10, 0.14],
            rotEuler: [0.15, 0.25, 0.0],
            blendDuration: 0.14,
            maxReachDistance: 1.35,
          })
          .throwObject({
            at: 4.10,
            targetPos: benCatchTarget,
            flightDuration: 0.62,
            spin: [1.5, 4.2, -2.0],
            inheritHandVelocity: 0.0,
          })
          .catchObject({
            at: 4.72,
            actorId: "ben",
            hand: "left",
            offset: [-0.02, -0.10, 0.14],
            rotEuler: [-0.15, 0.0, 0.25],
            maxCatchDistance: 1.25,
            blendDuration: 0.14,
          })
          .dropObject({
            at: 5.90,
            inheritVelocityScale: 1.0,
            extraVel: [-0.65, 0.25, 0.0],
          })
          .build();

        const parcelTimeline = createObjectTimeline()
          .attachObject({
            at: 0.0,
            actorId: "noah",
            hand: "left",
            offset: [-0.02, -0.15, 0.17],
            rotEuler: [0.0, 0.35, 0.0],
          })
          .dropObject({
            at: 2.60,
            inheritVelocityScale: 1.0,
            angularVelocityScale: 0.85,
          })
          .build();

        const ballTimeline = createObjectTimeline()
          .attachObject({
            at: 0.0,
            actorId: "ben",
            hand: "right",
            offset: [0.02, -0.11, 0.14],
          })
          .throwObject({
            at: 3.16,
            targetPos: [0.02, 0.30, 0.90],
            flightDuration: 0.65,
            spin: [6.0, -4.0, 5.0],
          })
          .build();

        const bake = await createScenePhysicsBake({
          duration: 10.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-2.85, 0.0, 2.25],
              startYaw: 0.35,
              radius: 0.42,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: evaluateNoahDemoPose,
              getIntent: (t) => {
                // Walk cleanly to east edge of PickupTable (-1.10, 1.05) facing West (-PI/2) so right hand reaches book!
                if (t < 0.90) return { targetXZ: [-1.05, 1.10], speed: 2.45 };
                if (t < 1.55) return { faceYaw: -Math.PI * 0.5 };
                if (t < 3.60) return { targetXZ: [0.30, 1.35], speed: 1.85 };
                if (t < 4.70) return { faceYaw: Math.PI * 0.5 }; // Face Ben cleanly for throw
                if (t < 8.40) return { targetXZ: [0.65, 1.55], speed: 1.40 };
                return { faceYaw: Math.PI * 0.5 };
              },
            },
            {
              id: "ben",
              startPos: [2.45, 0.0, 1.35],
              startYaw: -Math.PI * 0.5,
              radius: 0.42,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: evaluateBenDemoPose,
              getIntent: (t) => {
                if (t < 5.00) return { faceYaw: -Math.PI * 0.5 };
                if (t < 5.75) return { targetXZ: [1.65, 1.40], speed: 1.40, faceYaw: -Math.PI * 0.5 };
                return { faceYaw: -Math.PI * 0.5 };
              },
            },
          ],
          objects: [
            {
              id: "storyBook",
              shape: "cuboid",
              halfExtents: [0.14, 0.03, 0.19],
              initialPos: [-1.62, tableTopY + 0.032, 0.95],
              restitution: 0.25,
              friction: 0.68,
              actions: bookTimeline,
            },
            {
              id: "woodenParcel",
              shape: "cuboid",
              halfExtents: [0.16, 0.12, 0.16],
              initialPos: [-2.85, 1.0, 2.25],
              restitution: 0.30,
              friction: 0.65,
              actions: parcelTimeline,
            },
            {
              id: "rubberBall",
              shape: "ball",
              halfExtents: [0.15, 0.15, 0.15],
              initialPos: [2.45, 1.0, 1.35],
              restitution: 0.78,
              friction: 0.45,
              actions: ballTimeline,
            },
          ],
        });

        // Lighting
        const sun = new THREE.DirectionalLight("#ffd49e", 2.9);
        sun.position.set(5.2, 7.8, 6.2);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -7.0;
        sun.shadow.camera.right = 7.0;
        sun.shadow.camera.top = 7.0;
        sun.shadow.camera.bottom = -7.0;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 26;
        sun.shadow.bias = -0.0004;
        scene.add(sun);
        scene.add(new THREE.HemisphereLight("#ffeacc", "#2a354b", 0.56));

        const events = bake.getObjectEvents();
        const catchEv = events.find((e) => e.action === "catch");
        const catchSummary = catchEv
          ? `catch=${catchEv.succeeded ? "OK" : "MISS"} (dist=${catchEv.distanceM}m)`
          : "catch=pending";

        const update = (t: number) => {
          const sNoah = bake.sampleActor("noah", t, noah.rig);
          const sBen = bake.sampleActor("ben", t, ben.rig);
          if (sNoah) evaluateNoahDemoPose(noah.rig, t, sNoah);
          if (sBen) evaluateBenDemoPose(ben.rig, t, sBen);

          applySecondaryHairAndHeadSpring(noah.rig.root, t, { walkSpeed: sNoah?.speed ?? 0, windAmp: 0.02 });
          applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen?.speed ?? 0, windAmp: 0.02 });
          updateBlenderHDFace(noah.face, t, "friendly", null, noah.seed, false, false, false, {
            eyeStyle: "cinema_brown",
          });
          updateBlenderHDFace(
            ben.face,
            t,
            t > 4.65 && t < 5.50 ? "surprise" : "smile",
            null,
            ben.seed,
            false,
            false,
            false,
            { eyeStyle: "cinema_blue" },
          );

          const bookSample = bake.sampleObject("storyBook", t, bookMesh);
          const parcelSample = bake.sampleObject("woodenParcel", t, parcelMesh);
          const ballSample = bake.sampleObject("rubberBall", t, ballMesh);

          // Clear wide 3/4 camera framing pickup -> walk+drop -> throw+ball bounce -> Ben catch & final drop
          if (t < 2.20) {
            cam.fov = 50;
            cam.position.set(-1.65, 2.35, 4.45);
            cam.lookAt(-1.85, 0.80, 1.15);
          } else if (t < 3.95) {
            cam.fov = 52;
            cam.position.set(-0.25, 2.55, 5.25);
            cam.lookAt(-0.15, 0.72, 1.25);
          } else if (t < 6.40) {
            cam.fov = 54;
            cam.position.set(1.25, 2.45, 5.35);
            cam.lookAt(1.15, 0.95, 1.25);
          } else {
            cam.fov = 52;
            cam.position.set(0.65, 2.35, 4.95);
            cam.lookAt(0.55, 0.45, 1.25);
          }
          cam.updateProjectionMatrix();

          const phase =
            t < 1.65
              ? "1. Right-Hand Book Pickup (Blend)"
              : t < 3.15
                ? "2. Walk + Left-Hand Parcel Drop"
                : t < 4.72
                  ? "3. Ballistic Throw & Ball Bounce"
                  : t < 5.90
                    ? "4. Ben Left-Hand Catch"
                    : "5. Multi-Object Drop & Collisions";

          return { phase, book: bookSample, parcel: parcelSample, ball: ballSample, catchSummary };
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
      const fmt = (s: BakedObjectSample | null) =>
        s
          ? `${s.mode}${s.holderActorId ? `(${s.holderActorId}.${s.holderHand})` : ""} @ (${s.pos.map((v) => v.toFixed(2)).join(",")}) ${s.speed.toFixed(1)}m/s`
          : "n/a";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>book: ${fmt(info.book)}</div>
        <div>parcel: ${fmt(info.parcel)}</div>
        <div style="color:#9ec5ff">ball: ${fmt(info.ball)} | ${info.catchSummary}</div>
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
          fontSize: 14,
          lineHeight: 1.45,
        }}
      />
    </AbsoluteFill>
  );
};
