import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DEMO_SCRIPT_CUES, DemoV2Director } from "./demoV2Director";

export const DemoV2Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const directorRef = useRef<DemoV2Director | null>(null);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    let disposed = false;
    const handle = delayRender("Init Studio V2 HDRI & PBR Demo");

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

    const director = new DemoV2Director();
    directorRef.current = director;

    (async () => {
      try {
        const baseUrl = staticFile("").replace(/\/$/, "");
        await director.init(baseUrl, renderer);
        if (!disposed) setReadyVersion((v) => v + 1);
      } catch (err) {
        console.error("[DemoV2Composition] Init failed:", err);
      } finally {
        continueRender(handle);
      }
    })();

    return () => {
      disposed = true;
      renderer.dispose();
      rendererRef.current = null;
      directorRef.current = null;
    };
  }, [width, height]);

  useLayoutEffect(() => {
    const renderer = rendererRef.current;
    const director = directorRef.current;
    const glCanvas = glCanvasRef.current;
    const ctx = outRef.current?.getContext("2d");
    if (!renderer || !director || !director.ready || !glCanvas || !ctx) return;

    const h = delayRender(`Render DemoV2 frame ${frame}`);
    try {
      const t = frame / fps;
      const { scene, cam } = director.renderAtTime(renderer, t);
      cam.aspect = width / height;
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      renderer.getContext().finish();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(glCanvas, 0, 0, width, height);
    } finally {
      continueRender(h);
    }
  }, [frame, fps, width, height, readyVersion]);

  const t = frame / fps;
  const activeWord = useMemo(
    () => DEMO_SCRIPT_CUES.find((w) => t >= w.start && t <= w.end + 0.08) ?? null,
    [t],
  );

  // Subtle fade out at very end (last 0.35s)
  const fadeStart = durationInFrames - Math.round(0.35 * fps);
  const fadeAlpha = frame >= fadeStart ? Math.min(1, (frame - fadeStart) / Math.max(1, durationInFrames - fadeStart)) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
      {activeWord ? (
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: "18%",
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 10,
          }}
        >
          <span
            style={{
              fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
              fontWeight: 900,
              fontSize: 54,
              lineHeight: 1.05,
              color: "#FFFFFF",
              WebkitTextStroke: "3.2px #0B0D12",
              textShadow:
                "0 4px 0 #0B0D12, 0 -3px 0 #0B0D12, 3px 0 0 #0B0D12, -3px 0 0 #0B0D12, 0 8px 18px rgba(0,0,0,0.7)",
              letterSpacing: 0.5,
            }}
          >
            {activeWord.word}
          </span>
        </div>
      ) : null}
      {fadeAlpha > 0 ? (
        <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeAlpha, pointerEvents: "none", zIndex: 20 }} />
      ) : null}
    </AbsoluteFill>
  );
};
