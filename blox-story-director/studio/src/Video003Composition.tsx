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
import { Video003Director } from "./video003Director";
import type { WordCue } from "./comicFace2D";

type RawTranscript003 = {
  words?: Array<{ start: number; end: number; word: string }>;
};

type CaptionChunk = {
  words: WordCue[];
  start: number;
  end: number;
};

const GOLD_HIGHLIGHT_WORDS = new Set([
  "HEART",
  "SUPERPOWER",
  "EMOTION",
  "ANGER",
  "STRENGTH",
  "FEAR",
  "INVISIBLE",
  "LOVE",
  "HEAL",
  "LEO",
  "GLOWED",
  "POWERLESS",
  "MONSTER",
  "CRUSH",
  "TRAPPED",
  "WHITE",
  "SAFE",
  "EMOTIONS",
  "CARED",
  "STRONGER",
  "RESCUED",
  "ALONE",
  "TOGETHER",
  "POWERFUL",
  "CHEERED",
  "SAVED",
  "OTHERS",
  "FIRST",
]);

function isGoldWord(wordText: string): boolean {
  const clean = wordText.replace(/[^A-Za-z0-9']/g, "").toUpperCase();
  return GOLD_HIGHLIGHT_WORDS.has(clean);
}

function buildCaptionChunks(words: WordCue[]): CaptionChunk[] {
  return words.map((w) => ({ words: [w], start: w.start, end: w.end }));
}

export const Video003Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const directorRef = useRef<Video003Director | null>(null);

  const [words, setWords] = useState<WordCue[]>([]);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    let disposed = false;
    const handle = delayRender("Init Three.js Reel 003 Pure White Heart");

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

    const director = new Video003Director();
    directorRef.current = director;

    (async () => {
      try {
        const res = await fetch(staticFile("transcript_words_003.json"));
        const data = (await res.json()) as RawTranscript003;
        const loadedWords: WordCue[] = (data.words ?? []).map((w) => ({
          ...w,
          speaker: "leo",
          mood: "friendly",
        }));
        await director.init(renderer, width, height);
        if (!disposed) {
          setWords(loadedWords);
          setReadyVersion((v) => v + 1);
          continueRender(handle);
        }
      } catch (e) {
        console.error(e);
        continueRender(handle);
      }
    })();

    return () => {
      disposed = true;
      director.dispose();
      renderer.dispose();
    };
  }, [width, height]);

  const chunks = useMemo(() => buildCaptionChunks(words), [words]);
  const t = frame / fps;

  const activeWord = useMemo(() => {
    for (const w of words) {
      if (t >= w.start - 0.03 && t <= w.end + 0.05) return w;
    }
    return null;
  }, [words, t]);

  const activeChunk = useMemo(() => {
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      const next = chunks[i + 1];
      const holdEnd = next ? Math.min(c.end + 0.22, next.start - 0.008) : c.end + 0.25;
      if (t >= c.start - 0.025 && t <= holdEnd) return c;
    }
    return null;
  }, [chunks, t]);

  useLayoutEffect(() => {
    const dir = directorRef.current;
    const renderer = rendererRef.current;
    const out = outRef.current;
    if (!dir || !renderer || !out || readyVersion === 0) return;

    dir.update(t, activeWord);
    const ctx = out.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
  }, [t, activeWord, readyVersion, width, height]);

  const fadeOut = frame > durationInFrames - 24 ? (frame - (durationInFrames - 24)) / 24 : 0;
  const whiteFlash =
    t >= 45.15 && t <= 45.85 ? Math.sin(((t - 45.15) / 0.7) * Math.PI) * 0.24 :
    t >= 77.25 && t <= 77.95 ? Math.sin(((t - 77.25) / 0.7) * Math.PI) * 0.32 : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0c10" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />

      {whiteFlash > 0 ? (
        <AbsoluteFill style={{ backgroundColor: "#ffffff", opacity: whiteFlash, pointerEvents: "none", zIndex: 6 }} />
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
            const highlight = isGoldWord(w.word);
            const popElapsed = Math.max(0, t - w.start);
            const popScale = popElapsed < 0.08 ? 1.12 - (popElapsed / 0.08) * 0.06 : 1.05;
            return (
              <span
                key={`${w.start}-${idx}`}
                style={{
                  fontFamily: "'Futura', 'Avenir Next Heavy', 'Gill Sans Ultra Bold', 'Arial Black', sans-serif",
                  fontWeight: 900,
                  fontSize: 54,
                  lineHeight: 1.05,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  color: highlight ? "#FFD52E" : "#FFFFFF",
                  transform: `scale(${popScale.toFixed(3)})`,
                  transformOrigin: "center center",
                  WebkitTextStroke: "3px #0A0D14",
                  textShadow:
                    "0 4px 0 #0A0D14, 0 -2px 0 #0A0D14, 3px 0 0 #0A0D14, -3px 0 0 #0A0D14, 0 8px 18px rgba(0,0,0,0.72)",
                  display: "inline-block",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}

      {fadeOut > 0 ? (
        <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeOut, pointerEvents: "none", zIndex: 20 }} />
      ) : null}
      <Audio src={staticFile("audio/reel003_audio.m4a")} />
    </AbsoluteFill>
  );
};
