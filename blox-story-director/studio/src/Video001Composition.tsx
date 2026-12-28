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
import { Video001DirectorV2, type TranscriptWord } from "./video001DirectorV2";

type RawTranscript = {
  words?: Array<{ start: number; end: number; word: string }>;
};

type CaptionChunk = {
  words: TranscriptWord[];
  start: number;
  end: number;
};

function cleanTranscriptWords(raw: Array<{ start: number; end: number; word: string }>): TranscriptWord[] {
  const out: TranscriptWord[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = { ...raw[i], word: raw[i].word.trim() };
    // Fix Whisper "Then and aim found each other in maths." (~11.18..13.06s) -> "Ben and Amy..."
    if (w.start >= 11.0 && w.start <= 12.2) {
      if (w.word === "Then") w.word = "Ben";
      else if (w.word === "aim") w.word = "Amy";
    }
    // Fix Whisper "Come on then, you will." (~31.5..33.6s) -> "Go on then, you win."
    if (w.start >= 31.4 && w.start <= 33.8) {
      if (w.word === "Come") w.word = "Go";
      else if (w.word === "will.") w.word = "win.";
    }
    // Fix Whisper "Oh, you've him alone, Lucy." (~60.8..62.5s) -> "Leave him alone, Lucy."
    if (w.start >= 60.8 && w.start <= 62.2) {
      if (w.word === "Oh,") w.word = "Leave";
      else if (w.word === "you've") continue;
    }
    if (w.word.length > 0) out.push(w);
  }
  return out;
}

function buildCaptionChunks(words: TranscriptWord[]): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  let cur: TranscriptWord[] = [];
  let curChars = 0;

  const flush = () => {
    if (cur.length === 0) return;
    chunks.push({
      words: cur,
      start: cur[0].start,
      end: cur[cur.length - 1].end,
    });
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

export const Video001Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const directorRef = useRef<Video001DirectorV2 | null>(null);

  const [words, setWords] = useState<TranscriptWord[]>([]);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    let disposed = false;
    const handle = delayRender("Init Three.js Video 001 stage & GLBs");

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

    const director = new Video001DirectorV2();
    directorRef.current = director;

    (async () => {
      try {
        const res = await fetch(staticFile("transcript_words.json"));
        const data = (await res.json()) as RawTranscript;
        const cleaned = cleanTranscriptWords(data.words ?? []);
        const baseUrl = staticFile("").replace(/\/$/, "");
        await director.init(baseUrl, renderer, cleaned);
        if (!disposed) {
          setWords(cleaned);
          setReadyVersion((v) => v + 1);
        }
      } catch (err) {
        console.error("[Video001Composition] Init failed:", err);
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

    const h = delayRender(`Render Three.js frame ${frame}`);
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
    [chunks, t]
  );

  // Fade to black at very end (final 0.6s)
  const fadeStartFrame = durationInFrames - Math.round(0.6 * fps);
  const fadeAlpha =
    frame >= fadeStartFrame ? Math.min(1, (frame - fadeStartFrame) / Math.max(1, durationInFrames - fadeStartFrame)) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
      {t < 3.6 ? (
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 12,
          }}
        >
          <span
            style={{
              backgroundColor: "#f7f5ef",
              color: "#14161c",
              fontFamily: "system-ui, -apple-system, sans-serif",
              fontWeight: 900,
              fontSize: 32,
              letterSpacing: 1.5,
              padding: "10px 26px",
              borderRadius: 12,
              border: "3px solid #f4ca36",
              boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
            }}
          >
            PART 1
          </span>
        </div>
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
      <Audio src={staticFile("audio/narration_and_music.m4a")} />
    </AbsoluteFill>
  );
};
