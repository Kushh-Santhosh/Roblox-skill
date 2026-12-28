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
import { applyBodyPose, type BodyState } from "./characterAnim";
import { updateBlenderHDFace, type HDFaceMood } from "./comicFace2D";
import { attachChestHeart, createMonsterDarkSmokeVFX, enhanceMonsterMagmaVFX, type HeartEmotionType } from "./heartPowerFx";
import {
  applyCloudSkyToScene,
  createHorizonCloudLayer,
  createRealismComposer,
  createVolumetricGoldenHourRig,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  type RealismComposerHandle,
} from "./realismEngine";

interface CastCardSpec {
  slug: string;
  roleLabel: string;
  powerLabel: string;
  heart: HeartEmotionType;
  intensity: number;
  face: HDFaceMood;
  pose: BodyState;
  pos: [number, number, number];
  yaw: number;
  scale?: number;
  attachFace?: boolean;
  fadeOpacity?: number;
}

// 9:16 portrait 2-column × 3-tier elevated stadium showcase so 100% of every character fits inside frame!
const CAST_SPEC_PAGE_0: CastCardSpec[] = [
  // Front row (`y = 0, z = 2.4`)
  { slug: "milo", roleLabel: "Leo (MC)", powerLabel: "Pure White Heart", heart: "white", intensity: 1.0, face: "friendly", pose: "idle", pos: [-1.02, 0, 2.4], yaw: 0.14 },
  { slug: "little_girl", roleLabel: "Little Girl", powerLabel: "Trapped Orphan", heart: "unlit", intensity: 0, face: "smile", pose: "talk", pos: [1.02, 0, 2.4], yaw: -0.14, scale: 0.96 },
  // Mid riser (`y = 1.15, z = 0.2`)
  { slug: "rival_student", roleLabel: "Anger Boy", powerLabel: "Strength (Red)", heart: "anger", intensity: 1.0, face: "angry", pose: "idle", pos: [-1.08, 1.15, 0.2], yaw: 0.12 },
  { slug: "friend4", roleLabel: "Fear Girl", powerLabel: "Invisible (Violet)", heart: "fear", intensity: 1.0, face: "nervous", pose: "idle", pos: [1.08, 1.15, 0.2], yaw: -0.12, fadeOpacity: 0.62 },
  // Top riser (`y = 2.30, z = -2.0`)
  { slug: "amy", roleLabel: "Healing Girl", powerLabel: "Heal (Green)", heart: "love", intensity: 1.0, face: "love", pose: "talk", pos: [-1.12, 2.30, -2.0], yaw: 0.10 },
  { slug: "mom", roleLabel: "Caretaker", powerLabel: "Orphanage Mom/Teacher", heart: "unlit", intensity: 0, face: "sad", pose: "idle", pos: [1.12, 2.30, -2.0], yaw: -0.10 },
];

const CAST_SPEC_PAGE_1: CastCardSpec[] = [
  // Front row (`y = 0, z = 2.4`)
  { slug: "town_guard", roleLabel: "Hero #1", powerLabel: "City Protector", heart: "courage", intensity: 0.95, face: "angry", pose: "idle", pos: [-1.05, 0, 2.4], yaw: 0.14 },
  { slug: "helmet_guard", roleLabel: "Hero #2", powerLabel: "Silver Knight", heart: "anger", intensity: 0.95, face: "angry", pose: "idle", pos: [1.05, 0, 2.4], yaw: -0.14 },
  // Mid row (`y = 1.15, z = 0.2`)
  { slug: "younger_brother", roleLabel: "Orphan Kid", powerLabel: "Heart Spark", heart: "courage", intensity: 0.95, face: "glee", pose: "talk", pos: [-1.15, 1.15, 0.4], yaw: 0.10 },
  { slug: "ben", roleLabel: "Injured Kid", powerLabel: "Orphan / Student", heart: "unlit", intensity: 0, face: "nervous", pose: "idle", pos: [1.15, 1.15, 0.4], yaw: -0.10 },
  // Back boss tier (`y = 1.65, z = -2.75`) — Huge towering boss (`2.25x`) w/ full horns & red eyes clear of header!
  { slug: "monster_1", roleLabel: "Monster 1", powerLabel: "Giant Abyssal Boss", heart: "unlit", intensity: 0, face: "angry", pose: "idle", pos: [0.0, 1.65, -2.75], yaw: 0.0, scale: 2.25, attachFace: false },
];

export const CastShowcase003Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    group0: THREE.Group;
    group1: THREE.Group;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init Reel 003 Cast Showcase");
    const glCanvas = document.createElement("canvas");
    glCanvas.width = width * 2;
    glCanvas.height = height * 2;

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
      strength: 0.22,
      radius: 0.40,
      threshold: 1.42,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const vault = await createAssetVaultV2(baseUrl, renderer);
        const scene = new THREE.Scene();

        const sky = await loadSkyPresetHDR(baseUrl, renderer, "sunset_safari");
        applyCloudSkyToScene(scene, sky, { bgIntensity: 0.72, envIntensity: 0.56, skyYawRad: 1.25 });
        scene.fog = new THREE.FogExp2("#d89a6c", 0.0012);
        const clouds = createHorizonCloudLayer("#fff0d4", "#ff8d46");
        scene.add(clouds);

        const hemi = new THREE.HemisphereLight("#ffe4be", "#34425c", 0.68);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight("#ffb066", 2.9);
        sun.position.set(-14, 18, 18);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -16;
        sun.shadow.camera.right = 16;
        sun.shadow.camera.top = 16;
        sun.shadow.camera.bottom = -16;
        scene.add(sun);

        const rim = new THREE.DirectionalLight("#78aaff", 0.85);
        rim.position.set(12, 10, -14);
        scene.add(rim);

        const volRig = createVolumetricGoldenHourRig([-14, 18, -24], [0, 2.0, 0], {
          color: "#ffd699",
          opacity: 0.12,
          moteCount: 65,
        });
        scene.add(volRig.group);
        volRig.update(0.35);

        const cobblePbr = await loadPbrPackV3(baseUrl, "cobblestone", 8, 8);
        const floorMat = makePhysicalSurfaceMat(cobblePbr, "wet_puddle", "#aeb4be");
        const stageFloor = new THREE.Mesh(new THREE.CircleGeometry(18, 64), floorMat);
        stageFloor.rotation.x = -Math.PI / 2;
        stageFloor.receiveShadow = true;
        scene.add(stageFloor);

        const plinthMat = makePhysicalSurfaceMat(cobblePbr, "dull_matte", "#8b919d");
        const addRisers = (g: THREE.Group, topWidth: number) => {
          const r1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 2.0), plinthMat);
          r1.position.set(0, 0.575, 0.2);
          r1.receiveShadow = true;
          r1.castShadow = true;
          const r2 = new THREE.Mesh(new THREE.BoxGeometry(topWidth, 2.30, 2.3), plinthMat);
          r2.position.set(0, 1.15, -2.1);
          r2.receiveShadow = true;
          r2.castShadow = true;
          g.add(r1, r2);
        };

        const group0 = new THREE.Group();
        addRisers(group0, 5.4);
        const group1 = new THREE.Group();
        const r1b = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 2.0), plinthMat);
        r1b.position.set(0, 0.575, 0.2);
        r1b.receiveShadow = true;
        r1b.castShadow = true;
        const r2b = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.65, 2.6), plinthMat);
        r2b.position.set(0, 0.825, -2.75);
        r2b.receiveShadow = true;
        r2b.castShadow = true;
        group1.add(r1b, r2b);
        scene.add(group0, group1);

        const spawnGroup = async (specs: CastCardSpec[], parentGroup: THREE.Group) => {
          for (const sp of specs) {
            const actor = await spawnV2Actor(
              scene,
              vault,
              sp.slug,
              `${parentGroup.uuid}_${sp.slug}`,
              1.5,
              sp.attachFace ?? true,
            );
            scene.remove(actor.rig.root);
            parentGroup.add(actor.rig.root);
            actor.rig.root.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
            actor.rig.root.rotation.y = sp.yaw;
            if (sp.scale) actor.rig.root.scale.setScalar(sp.scale);
            if (sp.fadeOpacity !== undefined) {
              actor.rig.root.traverse((o) => {
                const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
                if (m && (o as THREE.Mesh).isMesh) {
                  m.transparent = true;
                  m.opacity = sp.fadeOpacity!;
                }
              });
            }
            applyBodyPose(actor.rig, sp.pose, 0.35, actor.seed, sp.pose === "talk");
            if (actor.face) updateBlenderHDFace(actor.face, 0.35, sp.face, null, actor.seed);
            if (sp.heart !== "unlit") {
              attachChestHeart(actor.rig.torsoJ, sp.heart, sp.intensity);
            }
            if (sp.slug === "monster_1") {
              enhanceMonsterMagmaVFX(actor.rig.root, 1.45);
              const smoke = createMonsterDarkSmokeVFX(actor.rig.root, 1.0);
              smoke.update(0.85, new THREE.Vector3(0, 4.35, 11.8));
            }
          }
        };

        await spawnGroup(CAST_SPEC_PAGE_0, group0);
        await spawnGroup(CAST_SPEC_PAGE_1, group1);

        const cam = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
        if (!disposed) {
          stateRef.current = { scene, cam, group0, group1 };
          setReadyV((v) => v + 1);
          continueRender(h);
        }
      } catch (e) {
        console.error(e);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      composer.dispose();
      renderer.dispose();
    };
  }, [width, height]);

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const renderer = rendererRef.current;
    const out = outRef.current;
    if (!st || !composer || !renderer || !out) return;

    const showPage1 = frame >= 1;
    st.group0.visible = !showPage1;
    st.group1.visible = showPage1;
    if (showPage1) {
      st.cam.position.set(0, 4.65, 13.4);
      st.cam.lookAt(0, 3.05, -0.45);
    } else {
      st.cam.position.set(0, 3.75, 10.2);
      st.cam.lookAt(0, 2.20, 0.25);
    }
    composer.render(st.scene, st.cam);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
  }, [frame, readyV, width, height]);

  const activeList = frame >= 1 ? CAST_SPEC_PAGE_1 : CAST_SPEC_PAGE_0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1218" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      <div
        style={{
          position: "absolute",
          top: 24,
          left: 18,
          right: 18,
          textAlign: "center",
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#fff",
          textShadow: "0 2px 10px rgba(0,0,0,0.9)",
        }}
      >
        <div style={{ fontSize: 21, fontWeight: 900, letterSpacing: 0.4 }}>
          {frame >= 1 ? "REEL 003 CAST — HEROES, KIDS & MONSTER 1" : "REEL 003 CAST — LEO, GIRL & EMOTION HEARTS"}
        </div>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: "#ffd86b", marginTop: 6, lineHeight: 1.35 }}>
          {activeList.map((c) => `${c.roleLabel}: ${c.powerLabel}`).join("  •  ")}
        </div>
      </div>
    </AbsoluteFill>
  );
};
