import type { EmotionName } from "../emotions/emotionPoses";
import type { Vec3Tuple } from "../camera";
import {
  ActionEventKind,
  ActionInteractionEvent,
  DirectingCharacterInput,
  DirectingSceneInput,
  DirectingSettings,
  SceneMomentAnalysis,
} from "./directingTypes";
import {
  buildSortedBoundaryPoints,
  clamp01,
  normalizeActionEvents,
  normalizeDialogueEvents,
  normalizeStoryBeats,
  sampleCharacterEmotion,
} from "./directingUtils";

/**
 * Stage A — Deterministic Scene Timeline Analyzer.
 *
 * Splits `[0, sceneDuration]` along dialogue, listener reaction, interaction sub-phases
 * (e.g. pointing lead vs target reveal, discovery reaction vs reveal, fall/ragdoll vs recovery),
 * story beats, and automatic Phase 4/Phase 3 emotion & physics cues when controllers/samples exist.
 * Produces a contiguous, sorted, stateless `SceneMomentAnalysis[]` timeline.
 */
export function analyzeDirectingScene(
  input: DirectingSceneInput,
  settings: DirectingSettings,
): SceneMomentAnalysis[] {
  const sceneDur = Math.max(0.1, Number.isFinite(input.sceneDuration) ? input.sceneDuration : 10);
  const charMap = new Map<string, DirectingCharacterInput>();
  for (const c of input.characters) {
    charMap.set(c.id, c);
  }

  const dialogues = normalizeDialogueEvents(input.dialogue, sceneDur);
  const actions = normalizeActionEvents(input.interactions, sceneDur);
  const beats = normalizeStoryBeats(input.storyBeats, sceneDur);

  const boundaries: number[] = [0, sceneDur];

  for (const d of dialogues) {
    boundaries.push(d.start, d.end);
    const dur = d.end - d.start;

    // Embedded listener reaction sub-window
    if (d.listenerReaction && settings.enableListenerReactions) {
      const rDur = Math.max(0.6, Math.min(dur * 0.6, d.listenerReaction.duration ?? 1.25));
      const rAt = d.listenerReaction.at ?? d.start + dur * 0.56;
      const rStart = Math.max(d.start, Math.min(d.end - rDur, rAt - rDur * 0.35));
      const rEnd = Math.min(d.end, rStart + rDur);
      boundaries.push(rStart, rEnd);
    }

    // Long single-speaker lines split into speaker -> listener check / breath beat
    if (dur > settings.longDialogueSplitDuration && d.listenerId && settings.enableListenerReactions) {
      const split1 = d.start + dur * 0.48;
      const split2 = Math.min(d.end - 0.5, split1 + Math.min(1.4, dur * 0.24));
      if (split2 - split1 >= 0.7) {
        boundaries.push(split1, split2);
      }
    }

    // Very long dialogue lines also get capped split points near `maximumShotDuration`
    if (dur > settings.maximumShotDuration) {
      let cursor = d.start + settings.maximumShotDuration * 0.85;
      while (cursor < d.end - 0.6) {
        boundaries.push(cursor);
        cursor += settings.maximumShotDuration * 0.85;
      }
    }
  }

  for (const a of actions) {
    boundaries.push(a.start, a.end);
    const dur = a.end - a.start;
    if ((a.kind === "point" || a.kind === "discovery") && dur >= 1.5) {
      // Split into reaction/action lead (~45%) followed by target reveal (~55%)
      boundaries.push(a.start + dur * 0.45);
    } else if ((a.kind === "fall" || a.kind === "ragdoll") && dur >= 1.4 && a.targetId) {
      // Witness reaction beat in second half of fall if another character is watching
      boundaries.push(a.start + dur * 0.52);
    }
  }

  for (const b of beats) {
    boundaries.push(b.start, b.end);
    const dur = b.end - b.start;
    if ((b.kind === "discovery" || b.kind === "emotional_reveal") && dur >= 2.4) {
      boundaries.push(b.start + dur * 0.45);
    }
  }

  // Sample physics ragdoll / fall state transitions deterministically on actors with `getSample`
  const sampleStep = 0.25;
  for (const c of input.characters) {
    if (!c.getSample) continue;
    let prevRagdoll = false;
    for (let t = 0; t <= sceneDur; t += sampleStep) {
      const s = c.getSample(t);
      const isRag = Boolean(s && (s.mode === "ragdoll" || s.state === "falling" || s.state === "ragdoll"));
      if (t > 0 && isRag !== prevRagdoll) {
        boundaries.push(t);
      }
      prevRagdoll = isRag;
    }
  }

  const pts = buildSortedBoundaryPoints(boundaries, sceneDur);
  const analyses: SceneMomentAnalysis[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const start = pts[i];
    const end = pts[i + 1];
    const duration = end - start;
    if (duration <= 1e-4) continue;
    const mid = (start + end) * 0.5;

    // Pick highest-importance / latest-starting active dialogue
    const activeDlgs = dialogues.filter((d) => mid >= d.start && mid < d.end);
    const dlg =
      activeDlgs.length > 0
        ? activeDlgs.sort((a, b) => (b.importance ?? 0.55) - (a.importance ?? 0.55) || a.start - b.start)[0]
        : null;

    // Pick highest-importance active action
    const activeActs = actions.filter((a) => mid >= a.start && mid < a.end);
    const act: (ActionInteractionEvent & { id: string; start: number; end: number }) | null =
      activeActs.length > 0
        ? activeActs.sort((a, b) => (b.importance ?? 0.65) - (a.importance ?? 0.65) || a.start - b.start)[0]
        : null;

    // Pick highest-priority active story beat
    const activeBeats = beats.filter((b) => mid >= b.start && mid < b.end);
    const beat =
      activeBeats.length > 0
        ? activeBeats.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.start - b.start)[0]
        : null;

    // Physics sampling across characters
    const physicsRagdollActorIds: string[] = [];
    const physicsMovingActorIds: string[] = [];
    for (const c of input.characters) {
      if (!c.getSample) continue;
      const s = c.getSample(mid);
      if (!s) continue;
      if (s.mode === "ragdoll" || s.state === "falling" || s.state === "ragdoll") {
        physicsRagdollActorIds.push(c.id);
      }
      if (s.speed > 0.25) {
        physicsMovingActorIds.push(c.id);
      }
    }

    // Listener reaction checks
    let listenerReactionActive = false;
    let listenerReactionEmotion: EmotionName | null = null;
    let listenerReactionIntensity = 0;
    if (dlg && dlg.listenerId && settings.enableListenerReactions) {
      const dur = dlg.end - dlg.start;
      if (dlg.listenerReaction) {
        const rDur = Math.max(0.6, Math.min(dur * 0.6, dlg.listenerReaction.duration ?? 1.25));
        const rAt = dlg.listenerReaction.at ?? dlg.start + dur * 0.56;
        const rStart = Math.max(dlg.start, Math.min(dlg.end - rDur, rAt - rDur * 0.35));
        const rEnd = Math.min(dlg.end, rStart + rDur);
        if (mid >= rStart && mid < rEnd) {
          const rImp = dlg.listenerReaction.importance ?? 0.72;
          const sampledL = sampleCharacterEmotion(
            charMap.get(dlg.listenerId),
            mid,
            dlg.listenerReaction.emotion,
            dlg.listenerReaction.intensity,
          );
          if (Math.max(rImp, sampledL.intensity) >= settings.reactionShotThreshold) {
            listenerReactionActive = true;
            listenerReactionEmotion = sampledL.emotion;
            listenerReactionIntensity = Math.max(sampledL.intensity, clamp01(dlg.listenerReaction.intensity, 0.7));
          }
        }
      } else if (dur > settings.longDialogueSplitDuration) {
        const split1 = dlg.start + dur * 0.48;
        const split2 = Math.min(dlg.end - 0.5, split1 + Math.min(1.4, dur * 0.24));
        if (split2 - split1 >= 0.7 && mid >= split1 && mid < split2) {
          listenerReactionActive = true;
          const sampledL = sampleCharacterEmotion(charMap.get(dlg.listenerId), mid);
          listenerReactionEmotion = sampledL.emotion;
          listenerReactionIntensity = Math.max(0.58, sampledL.intensity);
        }
      }
    }

    // Action sub-phase evaluation
    let actionSubPhase: SceneMomentAnalysis["actionSubPhase"] = null;
    if (act) {
      const progress = (mid - act.start) / Math.max(1e-4, act.end - act.start);
      if ((act.kind === "point" || act.kind === "discovery") && act.end - act.start >= 1.5) {
        actionSubPhase = progress < 0.45 ? "lead" : "target_reveal";
      } else if ((act.kind === "fall" || act.kind === "ragdoll") && act.end - act.start >= 1.4 && act.targetId) {
        actionSubPhase = progress < 0.52 ? "peak" : "recovery";
      } else {
        actionSubPhase = "peak";
      }
    }

    // Dominant emotion & intensity (`without inventing missing emotions`)
    const primaryActorForEmo =
      (listenerReactionActive && dlg?.listenerId) ||
      act?.actorId ||
      dlg?.speakerId ||
      beat?.primaryCharacterId ||
      input.characters[0]?.id;
    const emoChar = primaryActorForEmo ? charMap.get(primaryActorForEmo) : undefined;
    const sampledEmo = sampleCharacterEmotion(
      emoChar,
      mid,
      act?.emotion ?? dlg?.emotion,
      act?.intensity ?? dlg?.emotionIntensity ?? beat?.emotionalIntensity,
    );

    const dominantEmotion = listenerReactionActive && listenerReactionEmotion
      ? listenerReactionEmotion
      : sampledEmo.emotion;
    const emotionIntensity = listenerReactionActive
      ? Math.max(sampledEmo.intensity, listenerReactionIntensity)
      : sampledEmo.intensity;

    // Synthesize narrative importance cleanly `[0..1]`
    let importance = 0.35;
    if (beat) importance = Math.max(importance, beat.kind === "climax" ? 0.92 : beat.kind === "emotional_reveal" ? 0.86 : 0.6);
    if (act) {
      const defaultActImp: Partial<Record<ActionEventKind, number>> = {
        fall: 0.9,
        ragdoll: 0.92,
        knockback: 0.84,
        flinch: 0.8,
        argue: 0.78,
        hug: 0.76,
        discovery: 0.82,
        reveal: 0.85,
        entrance: 0.7,
      };
      importance = Math.max(importance, act.importance ?? defaultActImp[act.kind] ?? 0.65);
    }
    if (dlg) {
      importance = Math.max(
        importance,
        dlg.importance ?? (dlg.tone === "emotional" ? 0.8 : dlg.tone === "confrontational" ? 0.78 : 0.55),
      );
    }
    if (listenerReactionActive) {
      importance = Math.max(importance, dlg?.listenerReaction?.importance ?? 0.75);
    }
    if (physicsRagdollActorIds.length > 0) {
      importance = Math.max(importance, 0.9);
    }

    analyses.push({
      start,
      end,
      midTime: mid,
      duration,
      speakerId: dlg?.speakerId ?? null,
      listenerId: dlg?.listenerId ?? null,
      dialogueId: dlg?.id ?? null,
      dialogueTone: dlg?.tone ?? null,
      isLongDialogueSpan: Boolean(dlg && dlg.end - dlg.start > settings.longDialogueSplitDuration),
      dialogueElapsed: dlg ? mid - dlg.start : 0,
      dialogueTotal: dlg ? dlg.end - dlg.start : 0,
      listenerReactionActive,
      listenerReactionEmotion,
      listenerReactionIntensity,
      actionKind: act?.kind ?? (physicsRagdollActorIds.length > 0 ? "ragdoll" : null),
      actionActorId: act?.actorId ?? physicsRagdollActorIds[0] ?? null,
      actionTargetId: act?.targetId ?? null,
      actionWorldTarget: act?.worldTarget ? ([...act.worldTarget] as Vec3Tuple) : null,
      actionSubPhase,
      actionId: act?.id ?? null,
      beatKind: beat?.kind ?? null,
      beatId: beat?.id ?? null,
      beatPrimaryId: beat?.primaryCharacterId ?? null,
      beatSecondaryId: beat?.secondaryCharacterId ?? null,
      beatPreferredShot: beat?.preferredShot ?? null,
      beatPreferredMovement: beat?.preferredMovement ?? null,
      dominantEmotion,
      emotionIntensity,
      importance: clamp01(importance, 0.5),
      physicsRagdollActorIds,
      physicsMovingActorIds,
    });
  }

  return analyses;
}
