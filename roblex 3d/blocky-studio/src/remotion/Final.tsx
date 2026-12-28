// The finished video: 3D reel + captions + audio. Layer order as measured: render (with shake and motion blur) →
// captions on top → encode. The audio is one pre-mixed file (voice + music bed), which stops dead where the mix ends.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { CanvasHost } from "./CanvasHost";
import { Captions, type Caption } from "./Captions";

export type BadgeSpec = { text: string; untilFrame: number };
export type FinalProps = { shots: Record<string, unknown>; captions: Caption[]; audio?: string; scale?: number; badge?: BadgeSpec };

const BadgeOverlay: React.FC<{ badge: BadgeSpec }> = ({ badge }) => {
  const f = useCurrentFrame();
  if (f >= badge.untilFrame) return null;
  return (
    <div style={{
      position: "absolute", top: "5.5%", left: 0, right: 0, display: "flex", justifyContent: "center", pointerEvents: "none", zIndex: 20,
    }}>
      <div style={{
        background: "#f2c636", color: "#141418", fontWeight: 900, fontSize: 22, letterSpacing: 0.6,
        fontFamily: "system-ui, -apple-system, sans-serif", padding: "6px 18px", borderRadius: 999,
        border: "2.5px solid #141418", boxShadow: "0 3px 10px rgba(0,0,0,0.35)",
      }}>
        {badge.text}
      </div>
    </div>
  );
};

export const Final: React.FC<FinalProps> = ({ shots, captions, audio, scale, badge }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <CanvasHost program="reel" props={shots} scale={scale} />
    <Captions captions={captions} />
    {badge ? <BadgeOverlay badge={badge} /> : null}
    {audio ? <Audio src={staticFile(audio)} /> : null}
  </AbsoluteFill>
);

/** a single caption over a plain frame or a still: used to check the caption style against the reference */
export const CaptionTest: React.FC<{ word: string; background?: string }> = ({ word, background }) => (
  <AbsoluteFill style={{ background: "#5a5560" }}>
    {background ? <img src={staticFile(background)} style={{ position: "absolute", width: "100%", height: "100%" }} /> : null}
    <Captions captions={[{ w: word, f: 0 }]} />
  </AbsoluteFill>
);
