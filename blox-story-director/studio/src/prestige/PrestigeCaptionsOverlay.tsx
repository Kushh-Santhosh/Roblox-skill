import React from "react";

export type PrestigeCaptionProps = {
  word: string;
  aspect: "1:1" | "9:16" | "16:9";
  actOutlineColor: string;
  shouted?: boolean;
};

/**
 * 'prestige-rounded' caption preset:
 * - 1 word at a time, lowercase
 * - Heavy rounded font stack (Fredoka / Nunito Black fallback)
 * - White fill + thick act-coloured outline (red fight/ring, blue memory, pink warm)
 * - Centered at 78% Y on 1:1 / 16:9, nudged to 72% Y on 9:16 Shorts (above UI bar)
 * - Shouted words scale 1.3x
 */
export const PrestigeCaptionsOverlay: React.FC<PrestigeCaptionProps> = ({
  word,
  aspect,
  actOutlineColor,
  shouted = false,
}) => {
  if (!word) return null;
  const topPct = aspect === "9:16" ? "72%" : "78%";
  const baseSize = aspect === "16:9" ? 54 : 62;
  const fontSize = Math.round(baseSize * (shouted ? 1.3 : 1.0));
  const clean = word.toLowerCase();

  return (
    <div
      style={{
        position: "absolute",
        left: "8%",
        right: "8%",
        top: topPct,
        transform: "translateY(-50%)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontFamily: "'Fredoka', 'Nunito Black', 'Arial Rounded MT Bold', 'SF Pro Rounded', sans-serif",
          fontWeight: 900,
          fontSize,
          lineHeight: 1.0,
          letterSpacing: "0.01em",
          color: "#FFFFFF",
          paintOrder: "stroke fill",
          WebkitTextStroke: `${Math.max(8, Math.round(fontSize * 0.16))}px ${actOutlineColor}`,
          textShadow: `0 6px 18px rgba(0,0,0,0.55)`,
        }}
      >
        {clean}
      </span>
    </div>
  );
};
