import * as THREE from "three";
import type { Viseme, WordCue } from "../../comicFace2D";
import {
  VISEME_MOUTH_SHAPES,
  lerpMouthShape,
  toLegacyViseme,
  wordToVisemeSequence,
  type ExtendedViseme,
  type ParametricMouthShape,
} from "./visemes";

export type LipSyncCue = {
  word: string;
  start: number;
  end: number;
  /** Optional explicit viseme override (`skips automatic phoneme breakdown if provided`). */
  viseme?: ExtendedViseme;
  emphasis?: number;
};

export type LipSyncSample = {
  speaking: boolean;
  activeWord: WordCue | null;
  viseme: ExtendedViseme;
  legacyViseme: Viseme | null;
  speechActivity: number; // 0..1 smooth co-articulation envelope
  mouthShape: ParametricMouthShape;
};

/**
 * Deterministic, co-articulated Phase 4E Lip-Sync Timeline:
 * - Converts `WordCue[]`, custom `LipSyncCue[]`, OR plain dialogue phrases (`addSentence(...)`) into
 *   smooth phoneme viseme tracks evaluated accurately at arbitrary timestamps `t`.
 */
export class LipSyncTimeline {
  private readonly cues: Array<{
    cue: LipSyncCue;
    visemes: ExtendedViseme[];
  }> = [];

  addWordCue(cue: LipSyncCue): this {
    const visemes = cue.viseme ? [cue.viseme] : wordToVisemeSequence(cue.word);
    this.cues.push({ cue: { ...cue }, visemes });
    this.cues.sort((a, b) => a.cue.start - b.cue.start);
    return this;
  }

  addWordCues(cues: ReadonlyArray<LipSyncCue | WordCue>): this {
    for (const c of cues) {
      this.addWordCue({ word: c.word, start: c.start, end: c.end, viseme: (c as LipSyncCue).viseme });
    }
    return this;
  }

  /**
   * Automatically splits a dialogue sentence evenly (weighted by syllable/character length)
   * across `[start .. end]` cleanly with tiny natural inter-word breath gaps.
   */
  addSentence(text: string, start: number, end: number): this {
    const words = text
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0);
    if (words.length === 0 || end <= start) return this;

    const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-Z]/g, "").length));
    const totalW = weights.reduce((acc, v) => acc + v, 0);
    const totalDur = end - start;
    let cursor = start;

    for (let i = 0; i < words.length; i++) {
      const span = (weights[i] / totalW) * totalDur;
      const wStart = cursor;
      const wEnd = cursor + span * 0.94;
      this.addWordCue({ word: words[i], start: wStart, end: wEnd });
      cursor += span;
    }
    return this;
  }

  evaluate(
    t: number,
    speakerId = "actor",
    restingMouth: ParametricMouthShape = VISEME_MOUTH_SHAPES.rest,
  ): LipSyncSample {
    const attackLead = 0.045;
    const releaseTail = 0.055;

    // Prefer exact active word (`cue.start <= t <= cue.end`) before falling back to adjacent attack/release co-articulation tails
    let matchIdx = -1;
    for (let i = 0; i < this.cues.length; i++) {
      const { cue } = this.cues[i];
      if (t >= cue.start && t <= cue.end) {
        matchIdx = i;
        break;
      }
      if (matchIdx < 0 && t >= cue.start - attackLead && t <= cue.end + releaseTail) {
        matchIdx = i;
      }
    }

    if (matchIdx >= 0) {
      const i = matchIdx;
      const entry = this.cues[i];
      const { cue, visemes } = entry;

      const dur = Math.max(0.06, cue.end - cue.start);
      const u = THREE.MathUtils.clamp((t - cue.start) / dur, 0, 1);

      // Compute continuous smooth viseme index within this word's phoneme sequence
      const fIdx = u * Math.max(0, visemes.length - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(visemes.length - 1, i0 + 1);
      const frac = fIdx - i0;
      const smoothFrac = frac * frac * (3 - 2 * frac);

      const v0 = visemes[i0];
      const v1 = visemes[i1];
      const shape0 = VISEME_MOUTH_SHAPES[v0];
      const shape1 = VISEME_MOUTH_SHAPES[v1];
      const rawShape = lerpMouthShape(shape0, shape1, smoothFrac);

      // Co-articulation rise/fall envelope (stays open across back-to-back words without snapping shut!)
      const prevGap = i > 0 ? cue.start - this.cues[i - 1].cue.end : 1.0;
      const nextGap = i + 1 < this.cues.length ? this.cues[i + 1].cue.start - cue.end : 1.0;

      const inFactor =
        t < cue.start
          ? THREE.MathUtils.clamp(1 - (cue.start - t) / attackLead, 0, 1) * (prevGap < 0.14 ? 0.55 : 1)
          : t < cue.start + 0.04 && prevGap > 0.14
            ? THREE.MathUtils.clamp((t - cue.start) / 0.04, 0.35, 1)
            : 1.0;

      const outFactor =
        t > cue.end
          ? THREE.MathUtils.clamp(1 - (t - cue.end) / releaseTail, 0, 1) * (nextGap < 0.14 ? 0.55 : 1)
          : t > cue.end - 0.04 && nextGap > 0.14
            ? THREE.MathUtils.clamp((cue.end - t) / 0.04, 0.35, 1)
            : 1.0;

      const speechActivity = THREE.MathUtils.clamp(
        Math.min(inFactor, outFactor) * (cue.emphasis ?? 1.0),
        0,
        1.15,
      );

      const activeViseme = frac >= 0.5 ? v1 : v0;
      const blended = lerpMouthShape(restingMouth, rawShape, THREE.MathUtils.clamp(speechActivity, 0, 1));
      blended.smile = THREE.MathUtils.clamp(rawShape.smile * 0.65 + restingMouth.smile * 0.35, -1, 1);

      return {
        speaking: t >= cue.start && t <= cue.end,
        activeWord: {
          word: cue.word,
          start: cue.start,
          end: cue.end,
          speaker: speakerId,
          mood: "friendly",
        },
        viseme: activeViseme,
        legacyViseme: speechActivity > 0.15 ? toLegacyViseme(activeViseme) : "rest",
        speechActivity,
        mouthShape: blended,
      };
    }

    return {
      speaking: false,
      activeWord: null,
      viseme: "rest",
      legacyViseme: null,
      speechActivity: 0,
      mouthShape: { ...restingMouth },
    };
  }
}

export function createLipSyncTimeline(): LipSyncTimeline {
  return new LipSyncTimeline();
}
