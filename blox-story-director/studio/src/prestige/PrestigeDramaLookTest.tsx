import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { createPrestigeLookPass, type PrestigeLookHandle } from "./prestigeLookPass";
import { createAnimeFaceRig, updateAnimeFaceRig, type AnimeFaceRig } from "./animeFaceRig";
import { createHoodStrings, createSpringHairCluster, updateSpringHair, type SpringHairClump } from "./hairSpringSheen";
import { createDetailedBoxingGlove, createHeroKnitMaterial } from "./heroMaterials";
import { createInstancedCrowd, type CrowdHandle } from "./instancedCrowd";
import { createArenaDustMotes, createArenaLightShaft, type PrestigeVfxHandle } from "./prestigeVfx";
import { PrestigeCaptionsOverlay } from "./PrestigeCaptionsOverlay";

export type PrestigeTestProps = {
  level?: number;
  showCaption?: boolean;
};

/**
 * Original boxing-drama prestige look test scene (1:1 1080x1080 @ 24fps).
 * Technique ladder (levels 0..5):
 *   L0: Flat ring + blocky fighter + boxing glove (plain baseline)
 *   L1: Warm gold overhead arena light + rim + N8AO ambient occlusion
 *   L2: High-detail knit/leather glove w/ laces + anime face (bruise+sweat) + sheen hair
 *   L3: Instanced arena crowd + overhead dust motes in volumetric light shaft
 *   L4: Bokeh DoF focused on nearest eye + warm gold LUT + vignette + fine grain + bloom
 *   L5: Camera micro-drift + spring hair/hood strings + 'prestige-rounded' red-outline caption
 */
export const PrestigeDramaLookTest: React.FC<PrestigeTestProps> = ({
  level = 5,
  showCaption = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const lookRef = useRef<PrestigeLookHandle | null>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    face: AnimeFaceRig | null;
    hairClumps: SpringHairClump[];
    hoodStrings: SpringHairClump[];
    crowd: CrowdHandle | null;
    dust: PrestigeVfxHandle | null;
    fighterGroup: THREE.Group;
  } | null>(null);
  const [readyV, setReadyV] = useState(0);

  useEffect(() => {
    let disposed = false;
    const h = delayRender(`Init PrestigeDramaLookTest L${level}`);

    const glCanvas = document.createElement("canvas");
    glCanvas.width = width;
    glCanvas.height = height;
    glCanvasRef.current = glCanvas;

    const renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = level >= 1;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(level >= 1 ? "#1b140d" : "#2f333a");
        if (level >= 3) {
          scene.fog = new THREE.FogExp2("#281d12", 0.045);
        }

        const cam = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
        cam.position.set(0.32, 1.56, 3.15);
        cam.lookAt(-0.04, 1.38, 0.0);

        // Lighting
        if (level === 0) {
          scene.add(new THREE.AmbientLight("#ffffff", 0.85));
          const d = new THREE.DirectionalLight("#ffffff", 0.9);
          d.position.set(3, 6, 5);
          scene.add(d);
        } else {
          // Warm gold overhead arena key + cool shadow fill + amber rim
          const hemi = new THREE.HemisphereLight("#ffe4b8", "#313b52", 0.85);
          const overhead = new THREE.SpotLight("#ffe3a6", 48.0, 26, Math.PI * 0.42, 0.65, 1.3);
          overhead.position.set(0.8, 6.2, 3.2);
          overhead.target.position.set(0, 1.2, 0);
          overhead.castShadow = true;
          overhead.shadow.mapSize.set(2048, 2048);
          overhead.shadow.bias = -0.0005;

          const rim = new THREE.DirectionalLight("#ffbc5e", 2.8);
          rim.position.set(-3.2, 3.5, -3.5);
          const fill = new THREE.DirectionalLight("#7aa8e8", 0.82);
          fill.position.set(3.8, 1.6, 3.2);
          scene.add(hemi, overhead, overhead.target, rim, fill);

          // Glowing overhead ring lamp fixtures (trigger selective bloom at L4+)
          const lampMat = new THREE.MeshBasicMaterial({ color: "#ffe7b3" });
          for (const lx of [-1.8, 0.0, 1.8]) {
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), lampMat);
            bulb.position.set(lx, 3.15, -4.8);
            scene.add(bulb);
          }
          // Bokeh background practical bulbs
          const bgBulbColors = ["#ffbf69", "#ffdca8", "#ff8a5b", "#ffe5b4"];
          for (let i = 0; i < 14; i++) {
            const bx = -4.8 + (i % 7) * 1.6 + Math.sin(i * 1.9) * 0.25;
            const by = 2.0 + Math.floor(i / 7) * 1.25;
            const m = new THREE.Mesh(
              new THREE.SphereGeometry(0.13, 10, 10),
              new THREE.MeshBasicMaterial({ color: bgBulbColors[i % bgBulbColors.length] }),
            );
            m.position.set(bx, by, -6.2 - (i % 3) * 0.9);
            scene.add(m);
          }
        }

        // Boxing ring mat + corner posts + ropes
        const ring = new THREE.Group();
        const matGeo = new THREE.BoxGeometry(8.2, 0.5, 8.2);
        const canvasMat = new THREE.MeshStandardMaterial({ color: level >= 1 ? "#2b323d" : "#444c58", roughness: 0.88 });
        const floor = new THREE.Mesh(matGeo, canvasMat);
        floor.position.y = -0.25;
        floor.receiveShadow = true;
        ring.add(floor);

        // Ring emblem ring painted on mat
        const ringLogo = new THREE.Mesh(
          new THREE.RingGeometry(1.05, 1.22, 48),
          new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.8, side: THREE.DoubleSide }),
        );
        ringLogo.rotation.x = -Math.PI / 2;
        ringLogo.position.y = 0.008;
        ring.add(ringLogo);

        // Corner posts & red/white ropes
        const postMat = new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.35, metalness: 0.3 });
        for (const [px, pz] of [[-3.7, -3.7], [3.7, -3.7]]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 16), postMat);
          post.position.set(px, 1.1, pz);
          ring.add(post);
        }
        const ropeColors = ["#dc2626", "#f8fafc", "#1d4ed8"];
        for (let r = 0; r < 3; r++) {
          const rope = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 7.4, 12),
            new THREE.MeshStandardMaterial({ color: ropeColors[r], roughness: 0.65 }),
          );
          rope.rotation.z = Math.PI / 2;
          rope.position.set(0, 0.65 + r * 0.42, -3.7);
          ring.add(rope);
        }
        scene.add(ring);

        // Original blocky hero fighter (warm skin + knit sweater/hoodie at L2+ + stitched leather gloves)
        const fighterGroup = new THREE.Group();
        const skinMat = new THREE.MeshPhysicalMaterial({
          color: "#eab896",
          roughness: level >= 2 ? 0.52 : 0.72,
          metalness: 0.0,
          clearcoat: level >= 2 ? 0.14 : 0.0,
        });
        const torsoMat = level >= 2
          ? createHeroKnitMaterial("#3b4c6e")
          : new THREE.MeshStandardMaterial({ color: "#3b4c6e", roughness: 0.85 });
        const shortsMat = new THREE.MeshPhysicalMaterial({
          color: "#991b1b",
          roughness: level >= 2 ? 0.32 : 0.78,
          sheen: level >= 2 ? 0.85 : 0.0,
          sheenColor: new THREE.Color("#fca5a5"),
        });

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.50), torsoMat);
        torso.position.y = 0.82;
        torso.castShadow = true;
        torso.receiveShadow = true;

        const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.34, 0.48), shortsMat);
        pelvis.position.y = 0.22;
        pelvis.castShadow = true;

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.64), skinMat);
        head.position.set(0, 1.62, 0.02);
        head.castShadow = true;
        head.receiveShadow = true;

        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.82, 0.38), skinMat);
        armL.position.set(-0.66, 0.98, 0.16);
        armL.rotation.set(-0.92, 0.18, 0.16);
        armL.castShadow = true;

        const armR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.82, 0.38), skinMat);
        armR.position.set(0.64, 1.02, 0.26);
        armR.rotation.set(-1.18, -0.22, -0.14);
        armR.castShadow = true;

        const gloveL = createDetailedBoxingGlove("#b92e29", level >= 2);
        gloveL.position.set(-0.62, 1.00, 0.56);
        gloveL.rotation.set(-0.18, 0.38, -0.14);

        const gloveR = createDetailedBoxingGlove("#b92e29", level >= 2);
        gloveR.position.set(0.56, 1.04, 0.64);
        gloveR.rotation.set(-0.22, -0.38, 0.12);

        fighterGroup.add(torso, pelvis, head, armL, armR, gloveL, gloveR);
        fighterGroup.position.set(-0.04, 0.0, 0.0);
        scene.add(fighterGroup);

        // Anime face rig (L2+) or simple classic placeholder (L0-L1)
        let face: AnimeFaceRig | null = null;
        if (level >= 2) {
          face = await createAnimeFaceRig(baseUrl, 0.60);
          face.group.position.set(0, 1.62, 0.348);
          face.basePos.copy(face.group.position);
          fighterGroup.add(face.group);
        } else {
          const eMat = new THREE.MeshBasicMaterial({ color: "#141418" });
          const eL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), eMat);
          eL.position.set(-0.14, 1.66, 0.35);
          const eR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), eMat);
          eR.position.set(0.14, 1.66, 0.35);
          fighterGroup.add(eL, eR);
        }

        // Chunky stylised hair clumps with sheen + hanging hood strings (L2+)
        const hair = createSpringHairCluster("#3a261e", level >= 2 ? "#c49a76" : "#3a261e");
        hair.group.position.set(0, 1.84, 0.02);
        fighterGroup.add(hair.group);

        let hoodStrings: SpringHairClump[] = [];
        if (level >= 2) {
          const hs = createHoodStrings("#e2e8f0");
          hs.group.position.set(0, 1.28, 0.27);
          fighterGroup.add(hs.group);
          hoodStrings = hs.strings;
        }

        // Instanced crowd + overhead volumetric shaft + dust motes (L3+)
        let crowd: CrowdHandle | null = null;
        let dust: PrestigeVfxHandle | null = null;
        if (level >= 3) {
          crowd = createInstancedCrowd({ count: 140, innerRadius: 5.8, rows: 4, rowHeight: 0.72, rowDepth: 1.05 });
          scene.add(crowd.group);
          const shaft = createArenaLightShaft("#ffcf87", 1.25, 4.2, 6.8);
          scene.add(shaft);
          dust = createArenaDustMotes(220, 4.6, 4.8);
          scene.add(dust.group);
        }

        // Postprocessing + N8AO + Bokeh DoF + Warm Gold LUT + Vignette + Fine Grain (L1+ AO, L4+ lens/grade)
        const look = level >= 1
          ? createPrestigeLookPass({
              renderer,
              scene,
              camera: cam,
              width,
              height,
              world: "warm_gold_arena",
              enableAO: level >= 1,
              enableLens: level >= 4,
              enableGrade: level >= 4,
              focusDistanceM: 2.52,
              bokehScale: 4.5,
            })
          : null;
        lookRef.current = look;

        stateRef.current = {
          scene,
          cam,
          face,
          hairClumps: hair.clumps,
          hoodStrings,
          crowd,
          dust,
          fighterGroup,
        };
        if (!disposed) setReadyV((v) => v + 1);
        continueRender(h);
      } catch (err) {
        console.error("PrestigeDramaLookTest init failed:", err);
        continueRender(h);
      }
    })();

    return () => {
      disposed = true;
      lookRef.current?.dispose();
      renderer.dispose();
    };
  }, [width, height, level]);

  const t = frame / fps;

  useLayoutEffect(() => {
    const st = stateRef.current;
    const out = outRef.current;
    const glCanvas = glCanvasRef.current;
    if (!st || !out || !glCanvas || readyV === 0) return;

    if (st.face) {
      updateAnimeFaceRig(st.face, t, "determined", {
        seed: 2,
        overlay: level >= 2 ? "bruise" : "none",
        lookX: level >= 5 ? Math.sin(t * 1.1) * 0.25 : 0,
      });
    }
    if (level >= 5) {
      updateSpringHair(st.hairClumps, t, 0.45, 0.35);
      updateSpringHair(st.hoodStrings, t + 0.15, 0.32, 0.35);
      st.cam.position.set(0.32 + Math.sin(t * 0.55) * 0.05, 1.56 + Math.cos(t * 0.45) * 0.03, 3.15 - t * 0.05);
      st.cam.lookAt(-0.04, 1.38, 0.0);
    }
    st.crowd?.update(t);
    st.dust?.update(t);

    if (lookRef.current) {
      lookRef.current.render();
    } else {
      rendererRef.current?.render(st.scene, st.cam);
    }
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.drawImage(glCanvas, 0, 0, out.width, out.height);
    }
  }, [t, level, readyV]);

  const sampleWords = ["one", "two", "three", "fight!"];
  const wIdx = Math.min(sampleWords.length - 1, Math.floor(t / 1.1) % sampleWords.length);
  const wTxt = sampleWords[wIdx];

  return (
    <AbsoluteFill style={{ backgroundColor: "#14110e" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {level >= 5 && showCaption ? (
        <PrestigeCaptionsOverlay
          word={wTxt}
          aspect="1:1"
          actOutlineColor="#D62828"
          shouted={wTxt.endsWith("!")}
        />
      ) : null}
    </AbsoluteFill>
  );
};
