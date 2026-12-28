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
import { Video005Director } from "./video005Director";
import type { WordCue } from "./comicFace2D";

type RawTranscript005 = {
  words?: Array<{ start: number; end: number; word: string }>;
};

const GOLD_HIGHLIGHT_WORDS = new Set([
  "GRANDMA",
  "EVERY",
  "GRANDSON",
  "STRANGE",
  "STRAIGHT",
  "NOAH",
  "ROSE",
  "FORGETTING",
  "STRANGER",
  "NEIGHBOR",
  "ALBUM",
  "SMILES",
  "COOKIES",
  "AGAIN",
  "RECOGNIZE",
  "HAND",
  "TOMORROW",
  "PROMISED",
  "FLOWERS",
  "MOM",
  "CRYING",
  "PASSED",
  "PILLOW",
  "NOTEBOOK",
  "NAME",
  "HANDWRITING",
  "FORGOT",
  "LOVES",
  "FINAL",
  "SORRY",
  "LOVING",
  "NEVER",
]);

function isGoldWord(wordText: string): boolean {
  const clean = wordText.replace(/[^A-Za-z0-9']/g, "").toUpperCase();
  return GOLD_HIGHLIGHT_WORDS.has(clean);
}

export const Video005Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const directorRef = useRef<Video005Director | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [words, setWords] = useState<WordCue[]>([]);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    const handle = delayRender("Loading Reel 005 Grandma Rose Studio");
    let disposed = false;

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
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const director = new Video005Director();
    directorRef.current = director;
    rendererRef.current = renderer;

    (async () => {
      try {
        const res = await fetch(staticFile("transcript_words_005.json"));
        const raw = (await res.json()) as RawTranscript005;
        const wList: WordCue[] = (raw.words ?? []).map((w) => ({
          start: w.start,
          end: w.end,
          word: w.word,
          speaker: "noah",
          mood: "friendly",
        }));
        await director.init(renderer, width, height);
        if (!disposed) {
          setWords(wList);
          setReadyVersion((v) => v + 1);
          continueRender(handle);
        }
      } catch (err) {
        console.error("Failed loading Reel 005:", err);
        continueRender(handle);
      }
    })();

    return () => {
      disposed = true;
      renderer.dispose();
    };
  }, [width, height]);

  const t = frame / fps;
  const activeWord = useMemo(() => {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (t >= w.start - 0.02 && t <= w.end + 0.06) return w;
    }
    return null;
  }, [words, t]);

  useLayoutEffect(() => {
    const director = directorRef.current;
    const renderer = rendererRef.current;
    const outCanvas = outRef.current;
    if (!director || !renderer || !outCanvas || readyVersion === 0) return;

    director.update(t, activeWord);
    director.render();

    const ctx = outCanvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
  }, [t, activeWord, width, height, readyVersion]);

  const wordText = activeWord?.word ?? "";
  const gold = isGoldWord(wordText);
  // Subtle flashback warm glow frame during Shot 9 (`22.80 -> 25.30s`)
  const isFlashback = t >= 22.80 && t < 25.30;
  // Rack-focus blur -> crisp focus reveal on last notebook page (`Shot 24: 66.20 -> 68.40s`)
  const blurPx = t >= 66.20 && t < 68.40 ? Math.max(0, (1 - (t - 66.20) / 1.8) * 5.0) : 0;
  // Emotional slow fade to black over final 1.2s of Scene 5 (`77.3 -> 78.54s`, no sudden CTA)
  const endOpacity = frame >= durationInFrames - 36 ? Math.max(0, (durationInFrames - frame) / 36) : 1;

  return (
    <AbsoluteFill style={{ backgroundColor: "#040406" }}>
      <Audio src={staticFile("audio/reel005_audio.m4a")} />
      <div
        style={{
          width,
          height,
          opacity: endOpacity,
          filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        }}
      >
        <canvas ref={outRef} width={width} height={height} style={{ width, height, display: "block" }} />
        {isFlashback && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              boxShadow: "inset 0 0 95px 30px rgba(255, 224, 170, 0.52)",
              background: "radial-gradient(circle, transparent 58%, rgba(255, 232, 188, 0.22) 100%)",
            }}
          />
        )}
      </div>

      {/* Word-by-word centered captions (kept clear during overhead final message hold or gentle placement) */}
      {wordText && endOpacity > 0.15 && (
        <div
          style={{
            position: "absolute",
            top: t >= 59.10 && t <= 75.50 ? "79%" : "52%",
            left: 0,
            right: 0,
            transform: "translateY(-50%)",
            display: "flex",
            justifyContent: "center",
            padding: "0 36px",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: "'Futura', 'Arial Black', 'Impact', sans-serif",
              fontWeight: 900,
              fontSize: 44,
              lineHeight: 1.08,
              letterSpacing: 0.8,
              textAlign: "center",
              textTransform: "uppercase",
              color: gold ? "#FFD84A" : "#FFFFFF",
              WebkitTextStroke: "2.4px #0b0d12",
              textShadow:
                "0 3px 0 #0b0d12, 0 -2px 0 #0b0d12, 2px 0 0 #0b0d12, -2px 0 0 #0b0d12, 0 7px 18px rgba(0,0,0,0.85)",
              userSelect: "none",
            }}
          >
            {wordText}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
