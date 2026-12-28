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
import { Video004Director } from "./video004Director";
import type { WordCue } from "./comicFace2D";

type RawTranscript004 = {
  words?: Array<{ start: number; end: number; word: string }>;
};

const GOLD_HIGHLIGHT_WORDS = new Set([
  "SHADOW",
  "SHADOWS",
  "SUPERPOWER",
  "FIGHT",
  "FLY",
  "SHIELDS",
  "SHIELD",
  "DIFFERENT",
  "KILL",
  "MAX",
  "BED",
  "STAIRS",
  "CHOKE",
  "EVIL",
  "AVOIDING",
  "WINDOW",
  "NOTHING",
  "GRABBED",
  "THREW",
  "FURIOUS",
  "CRASHED",
  "DARKNESS",
  "CREATURE",
  "ATTACKING",
  "STRANGE",
  "REALIZED",
  "TRAPPED",
  "BLACK",
  "UNDERSTOOD",
  "DANGER",
  "TERRIFYING",
  "SKY",
  "BEHIND",
]);

function isGoldWord(wordText: string): boolean {
  const clean = wordText.replace(/[^A-Za-z0-9']/g, "").toUpperCase();
  return GOLD_HIGHLIGHT_WORDS.has(clean);
}

export const Video004Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const outRef = useRef<HTMLCanvasElement | null>(null);
  const directorRef = useRef<Video004Director | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [words, setWords] = useState<WordCue[]>([]);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    const handle = delayRender("Loading Reel 004 Autonomous Shadow Studio");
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
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const director = new Video004Director();
    directorRef.current = director;
    rendererRef.current = renderer;

    (async () => {
      try {
        const res = await fetch(staticFile("transcript_words_004.json"));
        const raw = (await res.json()) as RawTranscript004;
        const wList: WordCue[] = (raw.words ?? []).map((w) => ({
          start: w.start,
          end: w.end,
          word: w.word,
          speaker: "max",
          mood: "friendly",
        }));
        await director.init(renderer, width, height);
        if (!disposed) {
          setWords(wList);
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

  const t = frame / fps;

  const activeWord = useMemo(() => {
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      const next = words[i + 1];
      const holdEnd = next ? Math.min(w.end + 0.22, next.start - 0.008) : w.end + 0.25;
      if (t >= w.start - 0.025 && t <= holdEnd) return w;
    }
    return null;
  }, [words, t]);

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

  // Hard cut-to-black cliffhanger right after Max turns around (`Shot 6.6`)!
  const cliffhangerCutBlack = t >= 80.22;

  return (
    <AbsoluteFill style={{ backgroundColor: "#040508" }}>
      <canvas ref={outRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />

      {cliffhangerCutBlack ? (
        <AbsoluteFill style={{ backgroundColor: "#000000", zIndex: 8 }} />
      ) : null}

      {activeWord && !cliffhangerCutBlack ? (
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
            pointerEvents: "none",
            textAlign: "center",
            zIndex: 10,
          }}
        >
          <span
            style={{
              fontFamily: "'Futura', 'Avenir Next Heavy', 'Gill Sans Ultra Bold', 'Arial Black', sans-serif",
              fontWeight: 900,
              fontSize: 54,
              lineHeight: 1.05,
              letterSpacing: 1.2,
              textTransform: "uppercase",
              color: isGoldWord(activeWord.word) ? "#FFD52E" : "#FFFFFF",
              transform: `scale(${Math.max(0, t - activeWord.start) < 0.08 ? (1.12 - (Math.max(0, t - activeWord.start) / 0.08) * 0.06).toFixed(3) : "1.050"})`,
              transformOrigin: "center center",
              WebkitTextStroke: "3px #0A0D14",
              textShadow:
                "0 4px 0 #0A0D14, 0 -2px 0 #0A0D14, 3px 0 0 #0A0D14, -3px 0 0 #0A0D14, 0 8px 18px rgba(0,0,0,0.72)",
              display: "inline-block",
            }}
          >
            {activeWord.word}
          </span>
        </div>
      ) : null}

      <Audio src={staticFile("audio/reel004_audio.m4a")} />
    </AbsoluteFill>
  );
};
