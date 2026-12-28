import * as THREE from "three";
import type { Viseme } from "../../comicFace2D";

export type ExtendedViseme = Viseme | "fv" | "th" | "oo" | "eh" | "laugh";

export type ParametricMouthShape = {
  /** Normalized mouth opening `0` (closed) .. `1` (wide open gasp/shout). */
  openness: number;
  /** Horizontal mouth corner stretch `0.4` (pursed oo) .. `1.35` (wide grin/ee). */
  width: number;
  /** Lip rounding `0` (flat/wide) .. `1` (circular oh/oo). */
  roundness: number;
  /** Emotional mouth corner curve `-1` (sad frown) .. `+1` (big smile). */
  smile: number;
  teeth: boolean;
  tongue: boolean;
  tremble?: number;
};

export const VISEME_MOUTH_SHAPES: Record<ExtendedViseme, ParametricMouthShape> = {
  rest: { openness: 0.0, width: 0.85, roundness: 0.0, smile: 0.15, teeth: false, tongue: false },
  mbp: { openness: 0.02, width: 0.92, roundness: 0.05, smile: 0.0, teeth: false, tongue: false },
  fv: { openness: 0.18, width: 0.95, roundness: 0.10, smile: 0.05, teeth: true, tongue: false },
  th: { openness: 0.24, width: 0.92, roundness: 0.12, smile: 0.05, teeth: true, tongue: true },
  eh: { openness: 0.42, width: 1.05, roundness: 0.20, smile: 0.20, teeth: true, tongue: true },
  aa: { openness: 0.72, width: 1.02, roundness: 0.35, smile: 0.12, teeth: true, tongue: true },
  ee: { openness: 0.48, width: 1.24, roundness: 0.08, smile: 0.45, teeth: true, tongue: false },
  oh: { openness: 0.68, width: 0.64, roundness: 0.88, smile: -0.05, teeth: false, tongue: true },
  oo: { openness: 0.42, width: 0.48, roundness: 0.96, smile: 0.0, teeth: false, tongue: false },
  gasp: { openness: 0.94, width: 0.74, roundness: 0.78, smile: -0.15, teeth: true, tongue: true },
  grin: { openness: 0.56, width: 1.28, roundness: 0.10, smile: 0.85, teeth: true, tongue: false },
  laugh: { openness: 0.78, width: 1.22, roundness: 0.22, smile: 0.92, teeth: true, tongue: true },
};

/** Maps rich `ExtendedViseme` onto legacy discrete `Viseme` when coarse PNG-mouth fallback is used. */
export function toLegacyViseme(v: ExtendedViseme): Viseme {
  switch (v) {
    case "fv":
    case "th":
    case "eh":
      return "ee";
    case "oo":
      return "oh";
    case "laugh":
      return "grin";
    default:
      return v;
  }
}

export function lerpMouthShape(
  a: ParametricMouthShape,
  b: ParametricMouthShape,
  alpha: number,
): ParametricMouthShape {
  const u = THREE.MathUtils.clamp(alpha, 0, 1);
  return {
    openness: THREE.MathUtils.lerp(a.openness, b.openness, u),
    width: THREE.MathUtils.lerp(a.width, b.width, u),
    roundness: THREE.MathUtils.lerp(a.roundness, b.roundness, u),
    smile: THREE.MathUtils.lerp(a.smile, b.smile, u),
    teeth: u >= 0.5 ? b.teeth : a.teeth,
    tongue: u >= 0.5 ? b.tongue : a.tongue,
    tremble: THREE.MathUtils.lerp(a.tremble ?? 0, b.tremble ?? 0, u),
  };
}

/**
 * Splits any spoken word into a deterministic ordered sequence of English-like visemes
 * (`respecting bilabials mbp, labiodentals fv, dental th, rounded oh/oo, open aa, wide ee`).
 */
export function wordToVisemeSequence(word: string): ExtendedViseme[] {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return ["rest"];
  if (/^(ha+|heh|lol)$/.test(clean)) return ["laugh", "aa", "laugh"];
  if (/^(oh+|whoa|wow)$/.test(clean)) return ["oo", "oh", "aa"];

  const seq: ExtendedViseme[] = [];
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    const two = clean.slice(i, i + 2);

    let nextV: ExtendedViseme = "eh";
    let step = 1;

    if (two === "th") {
      nextV = "th";
      step = 2;
    } else if (two === "oo" || two === "ou" || two === "ow") {
      nextV = "oo";
      step = 2;
    } else if (two === "ee" || two === "ea" || two === "ie") {
      nextV = "ee";
      step = 2;
    } else if (ch === "m" || ch === "b" || ch === "p") {
      nextV = "mbp";
    } else if (ch === "f" || ch === "v") {
      nextV = "fv";
    } else if (ch === "o" || ch === "w" || ch === "q") {
      nextV = "oh";
    } else if (ch === "u") {
      nextV = "oo";
    } else if (ch === "a") {
      nextV = "aa";
    } else if (ch === "i" || ch === "y" || ch === "e") {
      nextV = "ee";
    } else {
      // Consonants (`c, d, g, h, j, k, l, n, r, s, t, x, z`) coalesce lightly with neighbor vowel
      nextV = seq.length > 0 && seq[seq.length - 1] === "mbp" ? "eh" : "eh";
    }

    if (seq.length === 0 || seq[seq.length - 1] !== nextV) {
      seq.push(nextV);
    }
    i += step;
  }

  // Clamp sequence density cleanly (`1..5` beats per word) so rapid words remain readable
  if (seq.length > 5) {
    return [seq[0], seq[1], seq[Math.floor(seq.length * 0.5)], seq[seq.length - 2], seq[seq.length - 1]];
  }
  return seq.length > 0 ? seq : ["aa"];
}
