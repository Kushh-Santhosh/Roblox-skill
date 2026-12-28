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
import {
  createObjectTimeline,
  measureObjectHalfExtents,
  type BakedObjectSample,
} from "./objectPhysics";
import { createCharacterAnimationController } from "./animation/core/animationController";
import { createLocomotionController } from "./animation/locomotion";
import {
  createArmsCrossedAction,
  createBeckonAction,
  createClapAction,
  createFlinchAction,
  createHandsOnHipsAction,
  createHandshakeAction,
  createHeadShakeAction,
  createHugAction,
  createLookAtAction,
  createNodAction,
  createObjectGestureAction,
  createPointAction,
  createPullAction,
  createPushAction,
  createReachAction,
  createShrugAction,
  createStartleAction,
  createTalkHandsAction,
  createWaveAction,
} from "./animation/actions";

/**
 * Isolated Phase 4C Upper-Body Actions & Gestures Demo (`0.00 -> 15.00s`, `450 frames @ 30fps`):
 * Demonstrates all reusable Phase 4C gesture modules layered over Phase 4B locomotion & Phase 2 props:
 * 1. Walk + Greeting Wave & Counter-Wave/Nod (`0.00..1.75s`)
 * 2. Coordinated Handshake (`1.75..3.55s`)
 * 3. Conversational Hand-Talking + World Pointing + Arms Crossed / Shrug / Head Shake (`3.55..5.45s`)
 * 4. Hands on Hips -> Clapping + Beckon (`5.45..7.15s`)
 * 5. Asymmetric Paired Hug Embrace (`7.15..9.05s`)
 * 6. Two-Hand Push + Flinch/Startle Reaction + Heavy Pull (`9.05..11.25s`)
 * 7. World-Target Reach + Phase 2 Book Pickup + Present & Examine Gestures (`11.25..15.00s`).
 */
export const UpperBodyActionsDemo: React.FC = () => {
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
      ben: BakedActorSample | null;
      book: BakedObjectSample | null;
    };
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init UpperBodyActionsDemo");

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

        const [vault, sunsetSky, woodPbr, plasterPbr, denimPbr] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadPbrPackV3(baseUrl, "wood_floor", 6, 6),
          loadPbrPackV3(baseUrl, "plaster", 3, 2),
          loadPbrPackV3(baseUrl, "denim", 1, 1),
        ]);
        applyCloudSkyToScene(scene, sunsetSky, { bgIntensity: 0.62, envIntensity: 0.66, skyYawRad: 0.55 });

        const envRoot = new THREE.Group();
        envRoot.name = "ActionsEnv";

        const floorMat = makePhysicalSurfaceMat(woodPbr, "satin", "#d4b28a");
        const wallMat = makePhysicalSurfaceMat(plasterPbr, "dull_matte", "#ebe2d2");

        const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 14.0), floorMat);
        mainFloor.name = "ActionsFloor";
        mainFloor.userData.physicsRole = "floor";
        mainFloor.position.set(0.0, -0.1, 0.0);
        mainFloor.receiveShadow = true;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 3.6, 0.28), wallMat);
        backWall.name = "ActionsBackWall";
        backWall.userData.physicsRole = "wall";
        backWall.position.set(0.0, 1.8, -3.2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;

        const [sofa, table] = await Promise.all([
          vault.loadGlb("v2/props/sofa_03.glb"),
          vault.loadGlb("v2/props/coffee_table_modern.glb"),
        ]);

        sofa.name = "LoungeSofa";
        sofa.userData.physicsRole = "furniture";
        sofa.position.set(-2.35, 0.0, -2.05);
        sofa.scale.setScalar(0.95);

        table.name = "PropTable";
        table.userData.physicsRole = "furniture";
        table.position.set(2.35, 0.0, 0.85);
        table.scale.setScalar(0.84);
        const tHalf = measureObjectHalfExtents(table);
        const tableTopY = tHalf[1] * 2;

        // Visual crate prop on left-back for point / push / pull choreography
        const crateMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.68, 0.68),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#8b5a2b"),
        );
        crateMesh.name = "PushCrate";
        crateMesh.castShadow = true;
        crateMesh.receiveShadow = true;
        scene.add(crateMesh);

        const bookMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.06, 0.36),
          makePhysicalSurfaceMat(denimPbr, "dull_matte", "#b32e2e"),
        );
        bookMesh.name = "StoryBook";
        bookMesh.castShadow = true;
        bookMesh.receiveShadow = true;
        scene.add(bookMesh);

        envRoot.add(mainFloor, backWall, sofa, table);
        scene.add(envRoot);
        const envSummary = buildStaticEnvironmentColliders(envRoot);

        const [noah, ben] = await Promise.all([
          spawnV2Actor(scene, vault, "noah_v3", "NoahActor", 1),
          spawnV2Actor(scene, vault, "ben_v3", "BenActor", 2),
        ]);

        // Phase 4C Controllers built upfront so Phase 2 pre-bake hand positions match exact 4C reach gestures!
        const noahCtl = createCharacterAnimationController();
        const benCtl = createCharacterAnimationController();

        const bookWorldPos: [number, number, number] = [1.95, tableTopY + 0.032, 0.85];

        // Noah Phase 4C Gesture Layers
        noahCtl
          .addAction(createWaveAction({ id: "n_wave", start: 0.25, holdDuration: 1.0, fadeIn: 0.20, fadeOut: 0.22, style: "friendly", side: "right", priority: 1 }))
          .addAction(createHandshakeAction({ id: "n_shake", start: 1.85, holdDuration: 1.1, fadeIn: 0.24, fadeOut: 0.24, priority: 2 }))
          .addAction(createTalkHandsAction({ id: "n_talk", start: 3.55, holdDuration: 1.05, fadeIn: 0.20, fadeOut: 0.20, style: "explaining", priority: 1 }))
          .addAction(createPointAction({ id: "n_point", start: 4.90, holdDuration: 0.70, fadeIn: 0.18, fadeOut: 0.20, targetWorld: [2.35, 0.9, 0.85], side: "right", priority: 3 }))
          .addAction(createBeckonAction({ id: "n_beckon", start: 6.00, holdDuration: 0.75, fadeIn: 0.18, fadeOut: 0.20, priority: 2 }))
          .addAction(createHugAction({ id: "n_hug", start: 7.20, holdDuration: 1.30, fadeIn: 0.26, fadeOut: 0.26, role: "giver", priority: 2 }))
          .addAction(createPushAction({ id: "n_push", start: 9.15, holdDuration: 0.55, fadeIn: 0.14, fadeOut: 0.22, priority: 2 }))
          .addAction(createPullAction({ id: "n_pull", start: 10.15, holdDuration: 0.75, fadeIn: 0.18, fadeOut: 0.22, priority: 2 }))
          .addAction(createReachAction({ id: "n_reach", start: 11.95, holdDuration: 0.65, fadeIn: 0.20, fadeOut: 0.22, targetWorld: bookWorldPos, side: "right", priority: 3 }))
          .addAction(createObjectGestureAction({ id: "n_present", start: 12.90, holdDuration: 0.75, fadeIn: 0.20, fadeOut: 0.20, gesture: "present", side: "right", priority: 3 }))
          .addAction(createObjectGestureAction({ id: "n_examine", start: 13.85, holdDuration: 0.85, fadeIn: 0.20, fadeOut: 0.20, gesture: "examine", side: "right", priority: 3 }));

        // Ben Phase 4C Reaction & Listening Gesture Layers
        benCtl
          .addAction(createWaveAction({ id: "b_wave", start: 0.40, holdDuration: 0.80, fadeIn: 0.20, fadeOut: 0.22, style: "subtle", side: "left", priority: 1 }))
          .addAction(createNodAction({ id: "b_nod", start: 1.15, holdDuration: 0.50, nods: 2, layer: 3, priority: 2 }))
          .addAction(createHandshakeAction({ id: "b_shake", start: 1.85, holdDuration: 1.1, fadeIn: 0.24, fadeOut: 0.24, priority: 2 }))
          .addAction(createArmsCrossedAction({ id: "b_crossed", start: 3.55, holdDuration: 0.95, fadeIn: 0.22, fadeOut: 0.22, priority: 1 }))
          .addAction(createHeadShakeAction({ id: "b_hshake", start: 4.10, holdDuration: 0.65, shakes: 2, layer: 3, priority: 3 }))
          .addAction(createShrugAction({ id: "b_shrug", start: 4.75, holdDuration: 0.70, fadeIn: 0.18, fadeOut: 0.20, priority: 2 }))
          .addAction(createHandsOnHipsAction({ id: "b_hips", start: 5.55, holdDuration: 0.60, fadeIn: 0.18, fadeOut: 0.18, priority: 2 }))
          .addAction(createClapAction({ id: "b_clap", start: 6.20, holdDuration: 0.75, fadeIn: 0.16, fadeOut: 0.18, priority: 3 }))
          .addAction(createHugAction({ id: "b_hug", start: 7.20, holdDuration: 1.30, fadeIn: 0.26, fadeOut: 0.26, role: "receiver", priority: 2 }))
          .addAction(createFlinchAction({ id: "b_flinch", start: 9.25, holdDuration: 0.50, fadeIn: 0.08, fadeOut: 0.25, from: "front", priority: 3 }))
          .addAction(createStartleAction({ id: "b_startle", start: 10.25, holdDuration: 0.55, fadeIn: 0.08, fadeOut: 0.24, priority: 3 }))
          .addAction(createLookAtAction({ id: "b_look", start: 11.40, holdDuration: 3.2, fadeIn: 0.24, fadeOut: 0.24, targetWorld: [1.5, 1.0, 0.85], priority: 1 }));

        const bookTimeline = createObjectTimeline()
          .attachObject({
            at: 12.40,
            actorId: "noah",
            hand: "right",
            offset: [0.02, -0.09, 0.14],
            rotEuler: [0.1, 0.25, 0.0],
            blendDuration: 0.12,
            maxReachDistance: 1.45,
          })
          .build();

        const crateTimeline = createObjectTimeline()
          .releaseObject({ at: 0.0 })
          .build();

        const bake = await createScenePhysicsBake({
          duration: 15.0,
          fps: 30,
          floorY: 0.0,
          envColliders: envSummary.specs,
          actors: [
            {
              id: "noah",
              startPos: [-2.25, 0.0, 0.25],
              startYaw: Math.PI * 0.42,
              radius: 0.34,
              height: 1.58,
              rig: noah.rig,
              evaluatePose: noahCtl.toPoseEvaluator(),
              getIntent: (t) => {
                // Walk up to clean handshake distance from Ben (Ben at +0.78 -> stop at -0.40)
                if (t < 1.75) return { targetXZ: [-0.40, 0.22], speed: 1.40, faceYaw: 1.28 };
                // Step back cleanly slightly for expressive open-space Talk / Point / Clap (gap ~ 1.32m!)
                if (t < 3.45) return { faceYaw: 1.28 };
                if (t < 7.00) return { targetXZ: [-0.52, 0.24], speed: 1.15, faceYaw: 1.12 };
                // Step in with slight lateral chest-to-shoulder Z offset (+0.26 vs +0.02) so heads never clip during Hug!
                if (t < 8.95) return { targetXZ: [-0.02, 0.28], speed: 1.25, faceYaw: Math.PI * 0.5 };
                // Step back clearly to z=0.22, x=-0.65 for Push / Flinch / Pull
                if (t < 11.15) return { targetXZ: [-0.65, 0.22], speed: 1.35, faceYaw: 1.32 };
                // Walk smoothly forward around Ben toward Z=0.85 where the book table sits!
                if (t < 12.40) return { targetXZ: [1.32, 0.85], speed: 2.05, faceYaw: Math.PI * 0.5 };
                return { faceYaw: 0.45 };
              },
            },
            {
              id: "ben",
              startPos: [0.78, 0.0, 0.10],
              startYaw: -1.35,
              radius: 0.34,
              height: 1.58,
              rig: ben.rig,
              evaluatePose: benCtl.toPoseEvaluator(),
              getIntent: (t) => {
                if (t < 3.45) return { faceYaw: -1.35 };
                if (t < 7.00) return { targetXZ: [0.80, 0.10], speed: 1.1, faceYaw: -1.10 };
                if (t < 8.95) return { targetXZ: [0.58, -0.02], speed: 1.1, faceYaw: -Math.PI * 0.5 };
                return { targetXZ: [0.82, 0.05], speed: 1.2, faceYaw: -1.25 };
              },
            },
          ],
          objects: [
            {
              id: "storyBook",
              shape: "cuboid",
              halfExtents: [0.14, 0.03, 0.18],
              initialPos: bookWorldPos,
              actions: bookTimeline,
            },
            {
              id: "crateProp",
              shape: "cuboid",
              halfExtents: [0.34, 0.34, 0.34],
              initialPos: [-0.20, 0.34, -1.65],
              density: 2.0,
              actions: crateTimeline,
            },
          ],
        });

        // Attach Phase 4B locomotion cleanly after bake so walking steps stay foot-planted beneath 4C gestures!
        const noahLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("noah"),
          fps: 30,
          envColliders: envSummary.specs,
          defaultFloorY: 0.0,
        });
        const benLoco = createLocomotionController({
          actorTrack: bake.getActorTrack("ben"),
          fps: 30,
          envColliders: envSummary.specs,
          defaultFloorY: 0.0,
          idleOptions: { phaseOffset: 1.3 },
        });
        noahCtl.setCustomBaseEvaluator(noahLoco.evaluatePose);
        benCtl.setCustomBaseEvaluator(benLoco.evaluatePose);

        // Warm sunset studio light
        const sun = new THREE.DirectionalLight("#ffd5a2", 2.95);
        sun.position.set(5.2, 8.2, 6.2);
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
            applySecondaryHairAndHeadSpring(ben.rig.root, t, { walkSpeed: sBen.speed, windAmp: 0.02 });
          }

          const nMood =
            t >= 7.20 && t < 9.00
              ? "love"
              : t >= 9.15 && t < 11.15
                ? "angry"
                : t >= 3.55 && t < 5.0
                  ? "friendly"
                  : "smile";
          const bMood =
            t >= 9.20 && t < 11.10
              ? "shocked"
              : t >= 4.05 && t < 5.55
                ? "huh"
                : t >= 7.20 && t < 9.00
                  ? "love"
                  : "friendly";

          updateBlenderHDFace(noah.face, t, nMood, null, noah.seed, t >= 3.55 && t < 5.10, false, false, {
            eyeStyle: "cinema_brown",
          });
          updateBlenderHDFace(ben.face, t, bMood, null, ben.seed, false, false, false, {
            eyeStyle: "cinema_blue",
          });

          const book = bake.sampleObject("storyBook", t, bookMesh);
          bake.sampleObject("crateProp", t, crateMesh);

          const midX = ((sNoah?.pos[0] ?? 0) + (sBen?.pos[0] ?? 0)) * 0.5;
          cam.fov = 48;
          if (t < 11.40) {
            cam.position.set(midX + 0.15, 1.92, 4.75);
            cam.lookAt(midX, 0.94, 0.15);
          } else {
            const nx = sNoah?.pos[0] ?? 1.3;
            cam.position.set(nx - 0.15, 1.85, 4.45);
            cam.lookAt(nx + 0.35, 0.92, 0.65);
          }
          cam.updateProjectionMatrix();

          const phase =
            t < 1.80
              ? "1. Walk + Wave & Counter-Nod"
              : t < 3.55
                ? "2. Handshake Agreement"
                : t < 5.55
                  ? "3. Talk Hands + Point + Arms Crossed/Shrug"
                  : t < 7.15
                    ? "4. Hands on Hips -> Clap + Beckon"
                    : t < 9.05
                      ? "5. Paired Comfort Hug"
                      : t < 11.25
                        ? "6. Push + Flinch/Startle + Pull"
                        : "7. Reach + Pickup + Present/Examine Book";

          return { phase, noah: sNoah, ben: sBen, book };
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
      const bStr = info.book ? `${info.book.mode}${info.book.holderHand ? `(${info.book.holderHand})` : ""}` : "n/a";
      hudRef.current.innerHTML = `
        <div style="color:#ffd84a;font-weight:700">${info.phase}</div>
        <div>noah_spd=${info.noah.speed.toFixed(2)}m/s | ben_spd=${(info.ben?.speed ?? 0).toFixed(2)}m/s | book=${bStr}</div>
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
