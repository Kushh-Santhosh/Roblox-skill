import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createAssetVaultV2, spawnV2Actor, type V2ActorInst } from "./reel001Envs";
import {
  buildRiverBridgeStageV2,
  buildSchoolExteriorStageV2,
  buildSchoolHallwayStageV2,
  wrapHeroSchoolBus,
} from "./reel002Envs";
import { buildMasterTown } from "./masterTown";
import { applyBodyPose } from "./characterAnim";
import { updateBlenderHDFace } from "./comicFace2D";

type StagePack = {
  bridge: Awaited<ReturnType<typeof buildRiverBridgeStageV2>>;
  schoolExt: Awaited<ReturnType<typeof buildSchoolExteriorStageV2>>;
  schoolHall: Awaited<ReturnType<typeof buildSchoolHallwayStageV2>>;
  townScene: THREE.Scene;
  busScene: THREE.Scene;
  milo: V2ActorInst;
  driver: V2ActorInst;
};

export const WorldPreview002: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const packRef = useRef<StagePack | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Load all 5 Reel 002 world sets");
    const glCanvas = document.createElement("canvas");
    glCanvas.width = width * 2;
    glCanvas.height = height * 2;
    glCanvasRef.current = glCanvas;
    const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width * 2, height * 2, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const vault = await createAssetVaultV2(baseUrl, renderer);
        const busScene = new THREE.Scene();
        busScene.background = vault.hdrSunset;
        busScene.environment = vault.hdrSunset;
        busScene.add(new THREE.HemisphereLight("#ffe8d0", "#444850", 0.85));
        const bSun = new THREE.DirectionalLight("#ff9c48", 2.8);
        bSun.position.set(-15, 22, 16);
        busScene.add(bSun);

        const [bridge, schoolExt, schoolHall, busGlbA, busGlbB, treeA, milo, driver] = await Promise.all([
          buildRiverBridgeStageV2(vault),
          buildSchoolExteriorStageV2(vault),
          buildSchoolHallwayStageV2(vault),
          vault.loadGlb("v2/props/bus_hero_v2.glb"),
          vault.loadGlb("v2/props/bus_hero_v2.glb"),
          vault.loadGlb("v2/props/prop_tree_a.glb"),
          spawnV2Actor(busScene, vault, "milo", "prev_milo", 0.2),
          spawnV2Actor(busScene, vault, "bus_driver", "prev_driver", 0.6),
        ]);

        // Place driving bus on River Bridge + inside Master Town preview
        const bridgeBus = wrapHeroSchoolBus(busGlbA);
        bridgeBus.root.position.set(-14.0, 0.06, 2.0);
        bridge.scene.add(bridgeBus.root);

        const townScene = new THREE.Scene();
        await buildMasterTown(townScene, baseUrl, renderer, "sunset", { reserveHeroLot: false });
        // Crisp sunset clouds sky in background + lighter haze so real clouds show clearly!
        townScene.background = vault.hdrSunsetBg;
        townScene.fog = new THREE.FogExp2("#f0ba86", 0.0018);
        for (const [tx, tz, ry] of [[-12, 8.8, 0.4], [10, 8.8, 1.8], [-10, -8.8, 2.3], [14, -8.8, 0.9]] as const) {
          const t = treeA.clone(true);
          t.position.set(tx, 0, tz);
          t.rotation.y = ry;
          t.scale.setScalar(1.05);
          townScene.add(t);
        }

        // Set 5: Whole Bus showcase on sunny open town stretch (driver + Milo visible inside!)
        busScene.background = vault.hdrSunsetBg;
        busScene.fog = new THREE.FogExp2("#f0ba86", 0.0018);
        const busRoad = new THREE.Mesh(
          new THREE.PlaneGeometry(140, 12),
          new THREE.MeshStandardMaterial({ color: "#3d424a", roughness: 0.45 })
        );
        busRoad.rotation.x = -Math.PI / 2;
        busScene.add(busRoad);
        const heroBus = wrapHeroSchoolBus(busGlbB);
        busScene.add(heroBus.root);
        // Driver in seat (-Z_3js left = -0.78, X = +3.45, Y = 0.78) + Milo standing in aisle (`X = 0.4`)!
        driver.rig.root.position.set(3.45, 0.78, -0.78);
        driver.rig.root.rotation.y = Math.PI * 0.5;
        applyBodyPose(driver.rig, "sit", 1.0, 0.2);
        updateBlenderHDFace(driver.face, 1.0, "smile", null, 0.6);

        milo.rig.root.position.set(0.4, 0.78, 0.24);
        milo.rig.root.rotation.y = Math.PI * 0.42;
        applyBodyPose(milo.rig, "idle", 1.0, 0.2);
        updateBlenderHDFace(milo.face, 1.0, "shocked", null, 0.2);

        if (!disposed) {
          packRef.current = { bridge, schoolExt, schoolHall, townScene, busScene, milo, driver };
          setReadyV((v) => v + 1);
        }
      } finally {
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      renderer.dispose();
    };
  }, [width, height]);

  useLayoutEffect(() => {
    const renderer = rendererRef.current;
    const pack = packRef.current;
    const glCanvas = glCanvasRef.current;
    const ctx = outRef.current?.getContext("2d");
    if (!renderer || !pack || !glCanvas || !ctx) return;

    const h = delayRender(`Render preview frame ${frame}`);
    try {
      const cam = new THREE.PerspectiveCamera(48, width / height, 0.1, 400);
      let scene = pack.bridge.scene;
      if (frame === 0) {
        // 1. River Bridge w/ sunset sky + clouds, trees, distant cliffs, river water & bus approaching
        cam.fov = 56;
        cam.position.set(-22.5, 6.2, 18.5);
        cam.lookAt(1.5, 2.8, -3.0);
      } else if (frame === 1) {
        // 2. Busy Master Town (sunset sky + clouds, shops, houses, trees, street)
        scene = pack.townScene;
        cam.fov = 54;
        cam.position.set(-14.0, 3.6, 0.2);
        cam.lookAt(14.0, 3.2, 1.0);
      } else if (frame === 2) {
        // 3. Riverside High School Exterior (colorful red brick, sunset sky + clouds, 3D trees & benches!)
        scene = pack.schoolExt.scene;
        cam.fov = 58;
        cam.position.set(10.5, 4.6, 25.0);
        cam.lookAt(0.0, 4.8, -3.5);
      } else if (frame === 3) {
        // 4. School Hallway (colorful lockers, maroon trim, checkered floor, 3D lunch trays & stacked books!)
        scene = pack.schoolHall.scene;
        cam.position.set(0.0, 2.15, 13.5);
        cam.lookAt(0.0, 1.55, -6.0);
      } else {
        // 5. WHOLE Hero School Bus (front 3/4 exterior + interior showing Bus Driver & Milo cleanly inside!)
        scene = pack.busScene;
        cam.fov = 56;
        cam.position.set(12.2, 3.25, 11.8);
        cam.lookAt(0.4, 1.80, 0.0);
      }
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      renderer.getContext().finish();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    } finally {
      continueRender(h);
    }
  }, [frame, width, height, readyV]);

  const labels = [
    "SET 1: RIVER BRIDGE + CLIFFS + TREES (SUNSET SKY)",
    "SET 2: BUSY MASTER TOWN (SUNSET SKY)",
    "SET 3: RIVERSIDE HIGH SCHOOL EXTERIOR",
    "SET 4: SCHOOL HALLWAY & LOCKERS",
    "SET 5: HERO SCHOOL BUS INTERIOR + DRIVER CAB",
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
      <div style={{
        position: "absolute", top: 36, left: 24, right: 24, textAlign: "center",
        fontFamily: "system-ui, sans-serif", fontWeight: 900, fontSize: 24,
        color: "#FFD52E", WebkitTextStroke: "1.6px #0E1016",
        textShadow: "0 3px 8px rgba(0,0,0,0.85)",
      }}>
        {labels[frame] ?? ""}
      </div>
    </AbsoluteFill>
  );
};
