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
import { applyBodyPose } from "./characterAnim";
import { updateBlenderHDFace } from "./comicFace2D";
import { buildAllReel003Sets, type Reel003SetsBundle } from "./setsReel003";
import {
  applyCloudSkyToScene,
  createRealismComposer,
  loadSkyPresetHDR,
  type RealismComposerHandle,
} from "./realismEngine";

/**
 * WorldShowcase003 — Renders 4 clean V3-lit preview stills of ALL Reel 003 sets:
 * Frame 0: Set 1 — Futuristic Sunset City (`with Leo standing on curb beside full-scale clearcoat cars!`)
 * Frame 1: Set 2 — Heart Awakening Testing Hall (`wider camera architectural framing!`)
 * Frame 2: Set 3 — Orphanage Bedroom Interior (`lamp-only real shadow lighting + PBR textured walls, bed & table!`)
 * Frame 3: Set 4 — Orphanage Exterior Courtyard (`textured stone/brick manor walls + clean sunset sky, no harsh corner ray!`)
 */
export const WorldShowcase003Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    sets: Reel003SetsBundle;
    sunsetFire: { bg: THREE.Texture; env: THREE.Texture };
    sunsetSafari: { bg: THREE.Texture; env: THREE.Texture };
    dayKloetzle: { bg: THREE.Texture; env: THREE.Texture };
    nightStars: { bg: THREE.Texture; env: THREE.Texture };
    sun: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init Reel 003 Sets Showcase");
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
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const composer = createRealismComposer(renderer, width * 2, height * 2, {
      strength: 0.23,
      radius: 0.42,
      threshold: 1.42,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const [vault, sunsetFire, sunsetSafari, dayKloetzle, nightStars] = await Promise.all([
          createAssetVaultV2(baseUrl, renderer),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_fire"),
          loadSkyPresetHDR(baseUrl, renderer, "sunset_safari"),
          loadSkyPresetHDR(baseUrl, renderer, "day_kloetzle"),
          loadSkyPresetHDR(baseUrl, renderer, "night_trees"),
        ]);

        const scene = new THREE.Scene();
        const sets = await buildAllReel003Sets(baseUrl, vault);

        // Spawn Leo on Set 1 curb next to full-scale cars so car > character proportion is visually obvious!
        const leoScaleRef = await spawnV2Actor(scene, vault, "milo", "set1_leo_scale", 0.5, true);
        scene.remove(leoScaleRef.rig.root);
        sets.cityGroup.add(leoScaleRef.rig.root);
        leoScaleRef.rig.root.position.set(-1.5, 0.16, 5.45);
        leoScaleRef.rig.root.rotation.y = Math.PI * 0.82;
        applyBodyPose(leoScaleRef.rig, "idle", 0.4, leoScaleRef.seed, false);
        updateBlenderHDFace(leoScaleRef.face, 0.4, "friendly", null, leoScaleRef.seed);

        scene.add(
          sets.cityGroup,
          sets.hallGroup,
          sets.bedroomGroup,
          sets.courtyardGroup,
          sets.cloudsSunset,
        );

        const hemi = new THREE.HemisphereLight("#ffdcb6", "#30405a", 0.56);
        const sun = new THREE.DirectionalLight("#ffa95c", 3.15);
        sun.position.set(-22, 16, -24);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -45;
        sun.shadow.camera.right = 45;
        sun.shadow.camera.top = 45;
        sun.shadow.camera.bottom = -45;
        sun.shadow.bias = -0.0002;
        scene.add(hemi, sun);

        const cam = new THREE.PerspectiveCamera(50, width / height, 0.1, 260);
        if (!disposed) {
          stateRef.current = { scene, cam, sets, sunsetFire, sunsetSafari, dayKloetzle, nightStars, sun, hemi };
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

    const { scene, cam, sets, sunsetFire, sunsetSafari, dayKloetzle, nightStars, sun, hemi } = st;
    const idx = Math.min(3, Math.max(0, frame));

    sets.cityGroup.visible = idx === 0;
    sets.hallGroup.visible = idx === 1;
    sets.bedroomGroup.visible = idx === 2;
    sets.courtyardGroup.visible = idx === 3;
    sets.cloudsSunset.visible = idx !== 2;

    for (const v of sets.volRigs) v.update(0.45);

    if (idx === 0) {
      applyCloudSkyToScene(scene, sunsetFire, { bgIntensity: 0.64, envIntensity: 0.56, skyYawRad: 0.15 });
      scene.fog = new THREE.FogExp2("#e49b66", 0.0020);
      sun.color.set("#ffa252");
      sun.intensity = 3.1;
      sun.position.set(42, 16, -24);
      hemi.intensity = 0.52;
      cam.fov = 54;
      cam.position.set(-19.5, 4.4, 1.2);
      cam.lookAt(12, 6.2, 0.2);
    } else if (idx === 1) {
      // Wide grand camera framing of the entire Heart Testing Hall!
      applyCloudSkyToScene(scene, dayKloetzle, { bgIntensity: 0.72, envIntensity: 0.62, skyYawRad: 0.55 });
      scene.fog = new THREE.FogExp2("#c8d6e6", 0.0012);
      sun.color.set("#fff0d4");
      sun.intensity = 2.95;
      sun.position.set(-12, 16, -20);
      hemi.intensity = 0.68;
      cam.fov = 66;
      cam.position.set(0, 3.6, 11.4);
      cam.lookAt(0, 2.1, -3.5);
    } else if (idx === 2) {
      // Orphanage Bedroom: Lamp-ONLY interior lighting (`dim twilight outside window so lamp owns the room!`)
      applyCloudSkyToScene(scene, nightStars, { bgIntensity: 0.35, envIntensity: 0.14, skyYawRad: 0.25 });
      scene.fog = new THREE.FogExp2("#241b16", 0.0012);
      sun.intensity = 0.10;
      hemi.intensity = 0.14;
      cam.fov = 58;
      cam.position.set(0.0, 2.35, 5.15);
      cam.lookAt(0.0, 1.25, -2.0);
    } else {
      // Orphanage Exterior Courtyard: Clean smooth sky (`zero harsh orange corner rays!`) & textured manor walls
      applyCloudSkyToScene(scene, sunsetSafari, { bgIntensity: 0.68, envIntensity: 0.58, skyYawRad: 1.15 });
      scene.fog = new THREE.FogExp2("#e29d6a", 0.0016);
      sun.color.set("#ffa85a");
      sun.intensity = 2.9;
      sun.position.set(-24, 16, -18);
      hemi.intensity = 0.54;
      cam.fov = 54;
      cam.position.set(-3.2, 3.9, 9.2);
      cam.lookAt(0.2, 2.7, -7.8);
    }
    cam.updateProjectionMatrix();

    composer.render(scene, cam);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
  }, [frame, readyV, width, height]);

  const titles = [
    "SET 1 — FUTURISTIC SUNSET CITY",
    "SET 2 — HEART AWAKENING TESTING HALL (WIDE)",
    "SET 3 — ORPHANAGE BEDROOM (LAMP LIT)",
    "SET 4 — ORPHANAGE EXTERIOR & RUBBLE",
  ];
  const subtitles = [
    "Full-Scale Cars > Character • Clouds • Neon Towers",
    "Wider Colonnade • Pillars • Wet Stone • Boulder",
    "Nightstand Lamp Only • Brick, Plaster, Wood & Weave",
    "Textured Manor Brick & Stone • Clean Horizon Sky",
  ];
  const i = Math.min(3, Math.max(0, frame));

  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1218" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      <div
        style={{
          position: "absolute",
          top: 26,
          left: 20,
          right: 20,
          textAlign: "center",
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#fff",
          textShadow: "0 2px 12px rgba(0,0,0,0.9)",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 0.4 }}>{titles[i]}</div>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: "#ffd86b", marginTop: 5 }}>{subtitles[i]}</div>
      </div>
    </AbsoluteFill>
  );
};
