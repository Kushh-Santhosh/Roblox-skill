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
import {
  applyCloudSkyToScene,
  applyFlowerSSS,
  createDisplacedMountainRidge,
  createHorizonCloudLayer,
  createInstancedNatureScatter,
  createPlanarReflectiveWater,
  createRealismComposer,
  createVolumetricGoldenHourRig,
  enableBuildingWindowGlow,
  loadPbrPackV3,
  loadSkyPresetHDR,
  makePhysicalSurfaceMat,
  upgradeAlphaCutFoliage,
  type InstancedScatterItem,
  type RealismComposerHandle,
} from "./realismEngine";

function smoothstep01(t: number, a: number, b: number) {
  const u = THREE.MathUtils.clamp((t - a) / Math.max(0.001, b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

/**
 * ShowcaseV3 — 10-Second Wide Golden-Hour World Tour (`300 frames @ 30fps`, `720x1280`):
 * Sweeps across the full sunset coastal street, wet road, lit brick shops/houses, glowing streetlamps,
 * craggy displaced cliffs, planar reflective water, alpha-cut oak trees, instanced grass & SSS flowers,
 * volumetric god rays, and rich vibrant characters cleanly harmonized into warm golden-hour lighting!
 */
export const ShowcaseV3Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<RealismComposerHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    update: (t: number) => void;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender("Init ShowcaseV3 Wide Sunset World Tour");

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
      strength: 0.26,
      radius: 0.48,
      threshold: 1.42,
    });
    composerRef.current = composer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const vault = await createAssetVaultV2(baseUrl, renderer);
        const scene = new THREE.Scene();

        // 1. Sunset HDR Sky + Crisp Multi-Layer Volumetric Clouds overhead
        const sky = await loadSkyPresetHDR(baseUrl, renderer, "sunset_fire");
        applyCloudSkyToScene(scene, sky, { bgIntensity: 0.62, envIntensity: 0.56, skyYawRad: 1.45, skyPitchRad: -0.02 });
        scene.fog = new THREE.FogExp2("#e49b66", 0.0020);
        const clouds = createHorizonCloudLayer("#fff0d4", "#ff8d46");
        scene.add(clouds);

        // 2. Warm Sunset Sun Light casting crisp architectural & cast shadows + Cool Twilight Fill
        const hemi = new THREE.HemisphereLight("#ffdcb6", "#2c384e", 0.46);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight("#ffa454", 3.35);
        sun.position.set(-28, 15, -18);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -45;
        sun.shadow.camera.right = 45;
        sun.shadow.camera.top = 45;
        sun.shadow.camera.bottom = -45;
        sun.shadow.bias = -0.0002;
        scene.add(sun);

        // 3. Load Full 2K PBR Textures + World Props + Trees + Flowers + Grass + Vehicles
        const [
          asphaltPbr,
          cobblePbr,
          woodPlankPbr,
          grassPbr,
          rockPbr,
          houseAutumn,
          houseLemans,
          shopDyas,
          lampObj,
          treeA,
          treeB,
          treeC,
          bushObj,
          foliageGlb,
          grassTufts,
          sedanObj,
          busObj,
        ] = await Promise.all([
          loadPbrPackV3(baseUrl, "asphalt", 18, 3),
          loadPbrPackV3(baseUrl, "cobblestone", 22, 2),
          loadPbrPackV3(baseUrl, "wood_planks", 16, 2),
          loadPbrPackV3(baseUrl, "grass", 24, 18),
          loadPbrPackV3(baseUrl, "rock", 8, 3),
          vault.loadGlb("v2/town/house_autumn.glb"),
          vault.loadGlb("v2/town/house_lemans.glb"),
          vault.loadGlb("v2/town/shop_dyas.glb"),
          vault.loadGlb("v2/props/prop_streetlamp.glb"),
          vault.loadGlb("v2/props/prop_tree_a.glb"),
          vault.loadGlb("v2/props/prop_tree_b.glb"),
          vault.loadGlb("v2/props/prop_tree_c.glb"),
          vault.loadGlb("v2/props/bush_alpha.glb"),
          vault.loadGlb("v2/props/foliage_pack_v2.glb"),
          vault.loadGlb("v2/props/grass_tufts.glb"),
          vault.loadGlb("v2/props/prop_sedan.glb"),
          vault.loadGlb("v2/props/prop_school_bus.glb"),
        ]);

        // 4. Layered Ground Surfaces (Wet Asphalt Road, Dull Cobblestone Walkway, Satin Wood Lakeside Deck, Matte Meadow)
        const road = new THREE.Mesh(
          new THREE.PlaneGeometry(140, 7.6),
          makePhysicalSurfaceMat(asphaltPbr, "wet_puddle", "#363c46"),
        );
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, 0.01, 2.5);
        road.receiveShadow = true;
        scene.add(road);

        // White dashed center lane lines
        const lineMat = new THREE.MeshStandardMaterial({ color: "#ebece8", roughness: 0.55 });
        for (let x = -56; x <= 56; x += 4.5) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.16), lineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.018, 2.5);
          scene.add(dash);
        }

        const sidewalkN = new THREE.Mesh(
          new THREE.BoxGeometry(140, 0.16, 3.4),
          makePhysicalSurfaceMat(cobblePbr, "dull_matte", "#bab6ac"),
        );
        sidewalkN.position.set(0, 0.06, 8.0);
        sidewalkN.receiveShadow = true;
        scene.add(sidewalkN);

        const boardwalk = new THREE.Mesh(
          new THREE.BoxGeometry(140, 0.18, 3.6),
          makePhysicalSurfaceMat(woodPlankPbr, "satin", "#b29072"),
        );
        boardwalk.position.set(0, 0.08, -3.1);
        boardwalk.receiveShadow = true;
        scene.add(boardwalk);

        const townLawn = new THREE.Mesh(
          new THREE.PlaneGeometry(160, 60),
          makePhysicalSurfaceMat(grassPbr, "dull_matte", "#849e72"),
        );
        townLawn.rotation.x = -Math.PI / 2;
        townLawn.position.set(0, 0.0, 26.0);
        townLawn.receiveShadow = true;
        scene.add(townLawn);

        // 5. Real-Time Planar Reflection Lake (-Z foreground bay reflecting clouds, cliffs, shops, lamps & cast!)
        const lakeWater = createPlanarReflectiveWater({
          width: 170,
          depth: 62,
          y: -0.06,
          x: 0,
          z: -35.8,
          waterTint: "#1c4a66",
          texWidth: 720,
          texHeight: 1280,
        });
        scene.add(lakeWater.group);

        // 6. Craggy Vertex-Displaced Mountain Cliffs across the Lake + Behind Neighborhood
        for (const [rx, rz, ry, mh, tint] of [
          [-16, -64.0, 0.0, 24, "#8b786a"],
          [42, -62.0, 0.15, 21, "#827063"],
          [0, 56.0, Math.PI, 20, "#7c6c60"],
        ] as Array<[number, number, number, number, string]>) {
          const ridge = createDisplacedMountainRidge(rockPbr, {
            width: 130,
            depth: 36,
            maxHeight: mh,
            segsX: 96,
            segsZ: 36,
            seed: Math.abs(rx * 0.2 + rz * 0.05) + 1.5,
            tintHex: tint,
          });
          ridge.position.set(rx, -0.4, rz);
          ridge.rotation.y = ry;
          scene.add(ridge);
        }

        // 7. Cozy Closed 4-Wall Neighborhood Houses (`zero cutaway sides!`) + Distant Brick Storefront
        const buildings: Array<[THREE.Object3D, number, number, number, boolean]> = [
          [houseLemans, -34.0, 12.8, 0, false],
          [houseAutumn, -18.5, 20.2, Math.PI, false],
          [houseLemans,  -3.5, 12.8, 0, true],
          [houseLemans, +13.5, 12.8, 0, false],
          [shopDyas,    +29.5, 12.2, 0, true],
        ];
        for (const [tpl, bx, bz, bry, isHero] of buildings) {
          const b = tpl.clone(true);
          b.position.set(bx, 0.0, bz);
          b.rotation.y = bry;
          scene.add(b);
          enableBuildingWindowGlow(
            b,
            scene,
            [[bx, 2.6, bz - 2.8]],
            { color: "#ffbe68", emissiveI: isHero ? 2.8 : 2.1, pointI: isHero ? 9.5 : 6.0, dist: 16 },
          );
        }

        // Glowing Vintage Streetlamps casting golden light pools & soft HDR bloom along BOTH sides of road!
        for (const lx of [-24.0, -10.5, 3.0, 16.5]) {
          const lmS = lampObj.clone(true);
          lmS.position.set(lx, 0.14, -1.55);
          scene.add(lmS);
          enableBuildingWindowGlow(lmS, scene, [[lx, 3.6, -1.55]], {
            color: "#ffd082",
            emissiveI: 3.0,
            pointI: 4.0,
            dist: 13,
          });

          const lmN = lampObj.clone(true);
          lmN.position.set(lx + 5.5, 0.14, 6.6);
          lmN.rotation.y = Math.PI;
          scene.add(lmN);
          enableBuildingWindowGlow(lmN, scene, [[lx + 5.5, 3.6, 6.6]], {
            color: "#ffd082",
            emissiveI: 3.0,
            pointI: 4.0,
            dist: 13,
          });
        }

        // Glossy Clearcoat Vehicles along wet road (cleanly spaced clear of pedestrians)
        for (const [veh, vx, vz, vry] of [
          [sedanObj, 14.5, 0.7, Math.PI * 0.5],
          [busObj, -21.5, 4.3, -Math.PI * 0.5],
        ] as Array<[THREE.Object3D, number, number, number]>) {
          const v = veh.clone(true);
          v.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && !/tire|wheel|rubber|glass/i.test(o.name)) {
              const m = o as THREE.Mesh;
              const s = m.material as THREE.MeshStandardMaterial;
              m.material = new THREE.MeshPhysicalMaterial({
                color: s?.color ?? new THREE.Color("#d03630"),
                roughness: 0.16,
                metalness: 0.18,
                clearcoat: 0.90,
                clearcoatRoughness: 0.07,
              });
            }
          });
          v.position.set(vx, 0.02, vz);
          v.rotation.y = vry;
          scene.add(v);
        }

        // 8. Alpha-Cut Leafy Trees & Bushes (`use well-proportioned treeB/treeC so upper sunset cloud horizon stays wide open!`)
        for (const t of [treeA, treeB, treeC, bushObj]) upgradeAlphaCutFoliage(t);
        const treeSpots: Array<[THREE.Object3D, number, number, number, number]> = [
          [treeB, -27.5, 11.4, 0.3, 1.05],
          [treeC, -12.0, 11.4, 1.7, 1.10],
          [treeB,  +5.2, 11.4, 2.5, 1.08],
          [treeC, +22.5, 11.4, 0.9, 1.12],
          [bushObj, -8.5, 9.8, 0.4, 1.15],
          [bushObj,  2.0, 9.7, 1.9, 1.05],
          [bushObj, +11.0, 9.8, 0.8, 1.1],
        ];
        for (const [tm, tx, tz, ry, sc] of treeSpots) {
          const tc = tm.clone(true);
          tc.position.set(tx, 0.0, tz);
          tc.rotation.y = ry;
          tc.scale.setScalar(sc);
          scene.add(tc);
        }

        // 9. GPU-Instanced Grass + Backlit SSS Wildflowers cleanly in green town lawn verge (`Z >= 10.0`, zero wood deck clipping!)
        const flowerA = foliageGlb.getObjectByName("Flowers_01") ?? foliageGlb;
        const flowerB = foliageGlb.getObjectByName("Flowers_02") ?? foliageGlb;
        const flowerC = foliageGlb.getObjectByName("Flowers_03") ?? foliageGlb;
        applyFlowerSSS(flowerA);
        applyFlowerSSS(flowerB);
        applyFlowerSSS(flowerC);

        const grassTpl = grassTufts.getObjectByName("GrassTuft_0") ?? grassTufts;
        const grassSpots: InstancedScatterItem[] = [];
        const flwSpotsA: InstancedScatterItem[] = [];
        const flwSpotsB: InstancedScatterItem[] = [];
        const flwSpotsC: InstancedScatterItem[] = [];
        for (let i = 0; i < 240; i++) {
          const x = -34 + (i % 48) * 1.45 + Math.sin(i * 2.1) * 0.4;
          const row = Math.floor(i / 48);
          const z = 10.2 + row * 1.25 + Math.cos(i * 1.7) * 0.35;
          grassSpots.push({ x, y: 0.0, z, ry: i * 0.8, scale: 0.9 + (i % 4) * 0.2 });
          if (i % 4 === 0) flwSpotsA.push({ x: x + 0.25, y: 0.02, z: z - 0.15, ry: i * 1.1, scale: 1.35 });
          if (i % 4 === 2) flwSpotsB.push({ x: x - 0.2, y: 0.02, z: z + 0.18, ry: i * 1.7, scale: 1.35 });
          if (i % 6 === 1) flwSpotsC.push({ x: x + 0.1, y: 0.02, z: z + 0.25, ry: i * 2.3, scale: 1.3 });
        }
        const iGrass = createInstancedNatureScatter(grassTpl, grassSpots);
        const iFA = createInstancedNatureScatter(flowerA, flwSpotsA);
        const iFB = createInstancedNatureScatter(flowerB, flwSpotsB);
        const iFC = createInstancedNatureScatter(flowerC, flwSpotsC);
        scene.add(iGrass.group, iFA.group, iFB.group, iFC.group);

        // 10. Vibrant Cast Walking & Living in the World (`Milo`, `Amy`, `Ben`, `Friend 2`)
        const [milo, amy, ben, friend2] = await Promise.all([
          spawnV2Actor(scene, vault, "milo", "demo_milo", 0.2),
          spawnV2Actor(scene, vault, "amy", "demo_amy", 1.4),
          spawnV2Actor(scene, vault, "ben", "demo_ben", 2.6),
          spawnV2Actor(scene, vault, "friend2", "demo_f2", 3.8),
        ]);

        // 11. Volumetric Golden-Hour God Rays + Subtle Bokeh Sunlit Motes across boulevard & lakeside!
        const volRays = createVolumetricGoldenHourRig([-28, 15, -18], [0, 2.0, 2.5], {
          color: "#ffb464",
          opacity: 0.08,
          moteCount: 85,
        });
        scene.add(volRays.group);

        const cam = new THREE.PerspectiveCamera(54, width / height, 0.1, 360);

        if (!disposed) {
          stateRef.current = {
            scene,
            cam,
            update(t: number) {
              // Milo & Amy stroll along the wooden lakeside promenade looking at water/sunset
              const walkX = -6.0 + t * 0.85;
              milo.rig.root.position.set(walkX, 0.17, -3.5);
              milo.rig.root.rotation.y = Math.PI * 0.5;
              applyBodyPose(milo.rig, "walk", t, 0.2);
              updateBlenderHDFace(milo.face, t, "smile", null, 0.2);

              amy.rig.root.position.set(walkX - 1.25, 0.17, -2.55);
              amy.rig.root.rotation.y = Math.PI * 0.5;
              applyBodyPose(amy.rig, "walk", t + 0.35, 1.4);
              updateBlenderHDFace(amy.face, t, "glee", null, 1.4);

              // Ben & Friend 2 strolling cleanly along cobblestone sidewalk (`Z = 7.6`, well spaced!)
              ben.rig.root.position.set(6.0 - t * 0.9, 0.14, 7.6);
              ben.rig.root.rotation.y = -Math.PI * 0.5;
              applyBodyPose(ben.rig, "walk", t, 2.6);
              updateBlenderHDFace(ben.face, t, "friendly", null, 2.6);

              friend2.rig.root.position.set(-12.5 + t * 0.8, 0.14, 8.4);
              friend2.rig.root.rotation.y = Math.PI * 0.5;
              applyBodyPose(friend2.rig, "walk", t + 0.4, 3.8);
              updateBlenderHDFace(friend2.face, t, "smile", null, 3.8);

              iGrass.updateWind(t);
              iFA.updateWind(t);
              iFB.updateWind(t);
              iFC.updateWind(t);
              lakeWater.updateRipples(t);
              volRays.update(t);

              // Continuous Wide 10-Second Panoramic World Tour Camera (`glides over reflective lake -> sweeping street view -> high crane reveal!`)
              let pos: [number, number, number];
              let tgt: [number, number, number];
              if (t < 3.6) {
                const u = smoothstep01(t, 0.0, 3.6);
                pos = [
                  THREE.MathUtils.lerp(15.5, 4.5, u),
                  THREE.MathUtils.lerp(4.4, 4.8, u),
                  THREE.MathUtils.lerp(-18.5, -13.5, u),
                ];
                tgt = [
                  THREE.MathUtils.lerp(-4.0, -5.0, u),
                  THREE.MathUtils.lerp(2.4, 2.6, u),
                  THREE.MathUtils.lerp(2.0, 4.0, u),
                ];
              } else if (t < 7.2) {
                const u = smoothstep01(t, 3.6, 7.2);
                pos = [
                  THREE.MathUtils.lerp(4.5, -12.0, u),
                  THREE.MathUtils.lerp(4.8, 5.4, u),
                  THREE.MathUtils.lerp(-13.5, -6.5, u),
                ];
                tgt = [
                  THREE.MathUtils.lerp(-5.0, 6.0, u),
                  THREE.MathUtils.lerp(2.6, 2.4, u),
                  THREE.MathUtils.lerp(4.0, 4.5, u),
                ];
              } else {
                const u = smoothstep01(t, 7.2, 10.0);
                pos = [
                  THREE.MathUtils.lerp(-12.0, -21.5, u),
                  THREE.MathUtils.lerp(5.4, 8.6, u),
                  THREE.MathUtils.lerp(-6.5, -19.5, u),
                ];
                tgt = [
                  THREE.MathUtils.lerp(6.0, 1.5, u),
                  THREE.MathUtils.lerp(2.4, 2.0, u),
                  THREE.MathUtils.lerp(4.5, -1.0, u),
                ];
              }
              cam.position.set(pos[0], pos[1], pos[2]);
              cam.lookAt(tgt[0], tgt[1], tgt[2]);
              cam.updateProjectionMatrix();
            },
          };
          setReadyV((v) => v + 1);
        }
      } catch (err) {
        console.error("[ShowcaseV3] failed:", err);
      } finally {
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      composerRef.current?.dispose();
      rendererRef.current?.dispose();
    };
  }, [width, height]);

  useLayoutEffect(() => {
    const st = stateRef.current;
    const composer = composerRef.current;
    const glCanvas = glCanvasRef.current;
    const ctx = outRef.current?.getContext("2d");
    if (!st || !composer || !glCanvas || !ctx) return;

    const h = delayRender(`Render ShowcaseV3 frame ${frame}`);
    try {
      st.update(frame / fps);
      composer.render(st.scene, st.cam);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    } finally {
      continueRender(h);
    }
  }, [frame, fps, width, height, readyV]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
    </AbsoluteFill>
  );
};
