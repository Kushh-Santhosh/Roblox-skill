import type { CameraShotClip } from "../camera";
import type {
  ActionInteractionEvent,
  DialogueEvent,
  DirectingDecision,
  DirectingShotFamily,
} from "../directing";
import {
  ContinuityCharacterInput,
  ContinuitySettings,
  DEFAULT_CONTINUITY_SETTINGS,
  ExplicitCrossingInstruction,
} from "./continuityTypes";
import { canonicalizeAxisPair } from "./lineOfAction";

export function resolveContinuitySettings(
  overrides?: Partial<ContinuitySettings>,
): ContinuitySettings {
  if (!overrides) return { ...DEFAULT_CONTINUITY_SETTINGS };
  return { ...DEFAULT_CONTINUITY_SETTINGS, ...overrides };
}

export function inferShotFamily(
  clip: CameraShotClip,
  decision?: DirectingDecision | null,
): DirectingShotFamily | string {
  if (decision?.shotType) return decision.shotType;
  const id = clip.id.toLowerCase();
  if (id.includes("villain")) return "villain_reveal";
  if (id.includes("hero")) return "hero";
  if (id.includes("silhouette")) return "silhouette";
  if (id.includes("pov")) return "pov";
  if (id.includes("ots")) return "ots_left";
  if (id.includes("two_shot") || id.includes("twoshot")) return "two_shot";
  if (id.includes("speaker")) return "speaker_cu";
  if (id.includes("listener")) return "listener_cu";
  if (id.includes("emotional")) return "emotional_cu";
  if (id.includes("reaction")) return "reaction_cu";
  if (id.includes("establish") || id.includes("wide")) return "wide";
  if (id.includes("track")) return "track_side";
  if (id.includes("close") || id.includes("_cu")) return "close_up";
  return "medium";
}

export function isRevealExemptShot(
  shotFamily: string,
  decision: DirectingDecision | null | undefined,
  settings: ContinuitySettings,
): boolean {
  if (!settings.respectRevealExemptions) return false;
  const s = shotFamily.toLowerCase();
  if (s === "hero" || s === "villain_reveal" || s === "silhouette" || s === "pov") {
    return true;
  }
  if (decision?.triggerSource === "story_beat") {
    const r = decision.reason.toLowerCase();
    if (r.includes("reveal") || r.includes("villain") || r.includes("hero")) return true;
  }
  return false;
}

export function findDecisionForClip(
  clip: CameraShotClip,
  decisions?: readonly DirectingDecision[],
): DirectingDecision | null {
  if (!decisions || decisions.length === 0) return null;
  const byId = decisions.find((d) => d.id === clip.id);
  if (byId) return byId;
  const mid = clip.start + clip.duration * 0.5;
  return decisions.find((d) => mid >= d.start && mid < d.end) ?? null;
}

export function findExplicitCrossingAtBoundary(
  boundaryTime: number,
  clipStart: number,
  clipEnd: number,
  instructions?: readonly ExplicitCrossingInstruction[],
): ExplicitCrossingInstruction | null {
  if (!instructions || instructions.length === 0) return null;
  for (let i = 0; i < instructions.length; i++) {
    const inst = instructions[i];
    const winStart = inst.time - 0.15;
    const winEnd = (inst.endTime ?? inst.time) + 0.15;
    // Matches either right at boundary cut or explicitly spanning inside this shot interval
    if (
      (boundaryTime >= winStart && boundaryTime <= winEnd) ||
      (inst.time >= clipStart - 0.05 && inst.time <= clipEnd - 0.05)
    ) {
      return inst;
    }
  }
  return null;
}

/**
 * Resolves the canonical active two-character interaction pair `[A, B]` for a shot at `midTime`,
 * falling back to the primary two characters or `null` if fewer than 2 actors exist.
 */
export function resolveActiveInteractionPair(params: {
  time: number;
  decision?: DirectingDecision | null;
  dialogue?: readonly DialogueEvent[];
  interactions?: readonly ActionInteractionEvent[];
  characters: readonly ContinuityCharacterInput[];
  preferredPairOrder?: readonly [string, string] | null;
}): {
  pair: [ContinuityCharacterInput, ContinuityCharacterInput] | null;
  speakerId: string | null;
  listenerId: string | null;
} {
  const { time, decision, dialogue, interactions, characters, preferredPairOrder } = params;
  if (characters.length < 2) {
    return {
      pair: null,
      speakerId: characters[0]?.id ?? null,
      listenerId: null,
    };
  }

  const byId = new Map<string, ContinuityCharacterInput>();
  for (const c of characters) byId.set(c.id, c);

  let speakerId: string | null = null;
  let listenerId: string | null = null;

  const activeDlg = dialogue?.find((d) => time >= d.start && time <= d.end);
  if (activeDlg) {
    speakerId = activeDlg.speakerId;
    listenerId = activeDlg.listenerId ?? null;
  }

  if (!speakerId && decision) {
    speakerId = decision.primarySubjectId;
    listenerId = decision.secondarySubjectId;
  }

  const activeAct = interactions?.find((a) => {
    const end = a.end ?? a.start + (a.duration ?? 2);
    return time >= a.start && time <= end;
  });
  if (!speakerId && activeAct) {
    speakerId = activeAct.actorId;
    listenerId = activeAct.targetId ?? null;
  }

  const c1 = (speakerId ? byId.get(speakerId) : undefined) ?? characters[0];
  const c2 =
    (listenerId && listenerId !== c1.id ? byId.get(listenerId) : undefined) ??
    characters.find((c) => c.id !== c1.id) ??
    characters[1];

  const [ordA, ordB] = canonicalizeAxisPair(c1.id, c2.id, preferredPairOrder);
  const aChar = byId.get(ordA) ?? c1;
  const bChar = byId.get(ordB) ?? c2;

  return {
    pair: [aChar, bChar],
    speakerId: speakerId ?? c1.id,
    listenerId: listenerId ?? c2.id,
  };
}
