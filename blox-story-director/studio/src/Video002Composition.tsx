import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Video002DirectorV2, type TranscriptWord002 } from "./video002DirectorV2";

type RawTranscript = {
  words?: Array<{ start: number; end: number; word: string }>;
};

type CaptionChunk = {
  words: TranscriptWord002[];
  start: number;
  end: number;
};

function buildCaptionChunks(words: TranscriptWord002[]): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  let cur: TranscriptWord002[] = [];
  let curChars = 0;

  const flush = () => {
    if (cur.length === 0) return;
    chunks.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
    cur = [];
    curChars = 0;
  };

  for (const w of words) {
    const prev = cur[cur.length - 1];
    const gap = prev ? w.start - prev.end : 0;
    const prevEndedClause = prev ? /[.!?,]$/.test(prev.word) : false;
    if (
      cur.length >= 3 ||
      (cur.length > 0 && curChars + w.word.length + 1 > 18) ||
      gap > 0.36 ||
      prevEndedClause
    ) {
      flush();
    }
    cur.push(w);
    curChars += w.word.length + (cur.length > 1 ? 1 : 0);
  }
  flush();
  return chunks;
}

export const Video002Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const directorRef = useRef<Video002DirectorV2 | null>(null);

  const [words, setWords] = useState<TranscriptWord002[]>([]);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    let disposed = false;
    const handle = delayRender("Init Three.js Video 002 stage & GLBs");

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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const director = new Video002DirectorV2();
    directorRef.current = director;

    (async () => {
      try {
        const res = await fetch(staticFile("transcript_words_002.json"));
        const data = (await res.json()) as RawTranscript;
        const cleaned: TranscriptWord002[] = (data.words ?? [])
          .map((w) => ({ ...w, word: w.word.trim() }))
          .filter((w) => w.word.length > 0);
        const baseUrl = staticFile("").replace(/\/$/, "");
        await director.init(baseUrl, renderer, cleaned);
        if (!disposed) {
          setWords(cleaned);
          setReadyVersion((v) => v + 1);
        }
      } catch (err) {
        console.error("[Video002Composition] Init failed:", err);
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

    const h = delayRender(`Render Reel 002 frame ${frame}`);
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

  const chunks = useMemo(() => buildCaptionChunks(words), [words]);
  const t = frame / fps;
  const activeChunk = useMemo(
    () => chunks.find((c) => t >= c.start - 0.04 && t <= c.end + 0.14) ?? null,
    [chunks, t],
  );

  // Subtle Shot-Breakdown Screen Overlays:
  const isRewindFx =
    (t >= 1.55 && t <= 3.25) ||
    (t >= 4.10 && t <= 4.85) ||
    (t >= 5.55 && t <= 6.25) ||
    (t >= 7.05 && t <= 7.75) ||
    (t >= 8.55 && t <= 9.65) ||
    (t >= 47.80 && t <= 49.10) ||
    (t >= 61.20 && t <= 62.65);

  const isFutureVisionFx =
    (t >= 12.20 && t <= 15.55) ||
    (t >= 41.00 && t <= 44.90) ||
    (t >= 52.00 && t <= 54.15);

  const isRedWarningFx = t >= 25.15 && t <= 31.50;
  const redPulse = isRedWarningFx ? 0.18 + 0.16 * Math.abs(Math.sin(t * 11.0)) : 0;

  // Cinematic POV eyelid blink shutter AFTER seeing Milo squeeze his eyes shut (31.78..31.98),
  // snapping shut across 31.98..32.16 and opening back into the calm present bus!
  const blinkShut =
    t >= 31.98 && t <= 32.30
      ? Math.sin(((t - 31.98) / 0.32) * Math.PI)
      : 0;

  // Quick countdown flash pulses ("Three, two, one, NOW!")
  const countFlash =
    [58.25, 58.95, 59.65, 60.55].reduce((acc, mark) => {
      const d = Math.abs(t - mark);
      return d < 0.18 ? Math.max(acc, (1 - d / 0.18) * (mark > 60 ? 0.45 : 0.24)) : acc;
    }, 0);

  const fadeStartFrame = durationInFrames - Math.round(0.6 * fps);
  const fadeAlpha =
    frame >= fadeStartFrame
      ? Math.min(1, (frame - fadeStartFrame) / Math.max(1, durationInFrames - fadeStartFrame))
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />

      {blinkShut > 0.01 ? (
        <AbsoluteFill style={{ pointerEvents: "none", zIndex: 8, overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: `${blinkShut * 56}%`,
              backgroundColor: "#050608",
              boxShadow: "0 18px 40px 18px #050608",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: `${blinkShut * 56}%`,
              backgroundColor: "#050608",
              boxShadow: "0 -18px 40px 18px #050608",
            }}
          />
        </AbsoluteFill>
      ) : null}

      {isRewindFx ? (
        <AbsoluteFill
          style={{
            boxShadow: "inset 0 0 110px rgba(48, 200, 255, 0.58)",
            border: "4px solid rgba(90, 220, 255, 0.45)",
            pointerEvents: "none",
            zIndex: 6,
          }}
        />
      ) : null}

      {isFutureVisionFx ? (
        <AbsoluteFill
          style={{
            boxShadow: "inset 0 0 120px rgba(255, 212, 82, 0.52)",
            background: "radial-gradient(circle, rgba(255,255,255,0) 56%, rgba(80,220,255,0.22) 100%)",
            pointerEvents: "none",
            zIndex: 6,
          }}
        />
      ) : null}

      {isRedWarningFx ? (
        <AbsoluteFill
          style={{
            boxShadow: `inset 0 0 140px rgba(255, 34, 34, ${0.45 + redPulse})`,
            backgroundColor: `rgba(255, 24, 24, ${redPulse * 0.45})`,
            pointerEvents: "none",
            zIndex: 6,
          }}
        />
      ) : null}

      {countFlash > 0 ? (
        <AbsoluteFill style={{ backgroundColor: `rgba(255, 245, 210, ${countFlash})`, pointerEvents: "none", zIndex: 7 }} />
      ) : null}

      {activeChunk ? (
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            top: "52%",
            transform: "translateY(-50%)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            pointerEvents: "none",
            textAlign: "center",
            zIndex: 10,
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = t >= w.start - 0.02 && t <= w.end + 0.06;
            return (
              <span
                key={`${w.start}-${idx}`}
                style={{
                  fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                  fontWeight: 900,
                  fontSize: 40,
                  lineHeight: 1.08,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: isActive ? "#FFD52E" : "#FFFFFF",
                  transform: isActive ? "scale(1.06)" : "scale(1)",
                  transformOrigin: "center bottom",
                  margin: "0 4px",
                  WebkitTextStroke: "2.6px #0E1016",
                  textShadow:
                    "0 3px 0 #0E1016, 0 -2px 0 #0E1016, 2.5px 0 0 #0E1016, -2.5px 0 0 #0E1016, 0 6px 14px rgba(0,0,0,0.65)",
                  display: "inline-block",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}

      {fadeAlpha > 0 ? (
        <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeAlpha, pointerEvents: "none", zIndex: 20 }} />
      ) : null}
      <Audio src={staticFile("audio/reel002_audio.m4a")} />
    </AbsoluteFill>
  );
};
