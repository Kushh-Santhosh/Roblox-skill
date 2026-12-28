import type { EmotionName } from "../emotions/emotionPoses";
import type { CameraTransitionType } from "../camera";
import {
  ActionEventKind,
  DirectingDecision,
  DirectingMovementFlavor,
  DirectingPreferences,
  DirectingSceneInput,
  DirectingSettings,
  DirectingShotFamily,
  SceneMomentAnalysis,
} from "./directingTypes";
import { enforceAllowedShot } from "./directingUtils";

type DraftDecision = Omit<DirectingDecision, "id">;

function pickEmotionVisuals(
  emotion: EmotionName,
  intensity: number,
  settings: DirectingSettings,
): {
  preferTight: boolean;
  movement: DirectingMovementFlavor;
  movIntensity: number;
  transScale: number;
} {
  if (!settings.enableEmotionAwareDirecting || intensity <= 0.1) {
    return { preferTight: false, movement: "none", movIntensity: 0, transScale: 1.0 };
  }
  const cap = settings.maxMovementIntensity;
  const scaled = Math.min(cap, intensity * 0.75);

  switch (emotion) {
    case "sad":
      return {
        preferTight: intensity >= settings.emotionalCloseUpThreshold,
        movement: intensity >= 0.55 ? "push_in" : "none",
        movIntensity: scaled * 0.65,
        transScale: 1.35, // slower, contemplative transitions
      };
    case "scared":
      return {
        preferTight: intensity >= 0.5,
        movement: intensity >= 0.45 ? "handheld" : "none",
        movIntensity: Math.min(cap, scaled * 0.6),
        transScale: 0.85,
      };
    case "angry":
      return {
        preferTight: intensity >= 0.55,
        movement: intensity >= 0.6 ? "push_in" : "none",
        movIntensity: scaled * 0.8,
        transScale: 0.78,
      };
    case "surprised":
      return {
        preferTight: true,
        movement: "none",
        movIntensity: 0,
        transScale: 0.72,
      };
    case "nervous":
    case "confused":
    case "embarrassed":
      return {
        preferTight: intensity >= 0.6,
        movement: intensity >= 0.65 ? "handheld" : "none",
        movIntensity: scaled * 0.45,
        transScale: 1.0,
      };
    case "happy":
    default:
      return {
        preferTight: false,
        movement: intensity >= 0.75 ? "push_in" : "none",
        movIntensity: scaled * 0.45,
        transScale: 1.05,
      };
  }
}

function decideActionMoment(
  m: SceneMomentAnalysis,
  charsCount: number,
  defaultActor: string,
  defaultPartner: string | null,
  emoFx: ReturnType<typeof pickEmotionVisuals>,
): Partial<DraftDecision> & { matched: boolean } {
  const act: ActionEventKind | null = m.actionKind;
  if (!act) return { matched: false };

  const actor = m.actionActorId ?? defaultActor;
  const partner = m.actionTargetId ?? (actor === defaultActor ? defaultPartner : defaultActor);

  switch (act) {
    case "entrance":
      return {
        matched: true,
        shotType: "entrance",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "crane_up",
        movementIntensity: 0.55,
        reason: `Character ${actor} entrance reveal`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "approach":
      return {
        matched: true,
        shotType: partner && charsCount >= 2 ? "two_shot" : "track_front",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: partner ? "none" : "track_front",
        movementIntensity: 0.6,
        reason: `${actor} approaches ${partner ?? "scene"}`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "hug":
    case "handshake":
      return {
        matched: true,
        shotType: partner ? "two_shot" : "medium",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: m.dominantEmotion === "sad" || m.dominantEmotion === "happy" ? "push_in" : "none",
        movementIntensity: 0.45,
        reason: `Paired ${act} interaction requires two-character coverage`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "fall":
    case "ragdoll":
    case "knockback":
      if (m.actionSubPhase === "recovery" && partner) {
        return {
          matched: true,
          shotType: "reaction_cu",
          primarySubjectId: partner,
          secondarySubjectId: actor,
          movementFlavor: "none",
          movementIntensity: 0,
          reason: `Witness ${partner} reacts closely to ${actor}'s ${act}`,
          triggerSource: "action",
          triggerId: m.actionId,
        };
      }
      return {
        matched: true,
        shotType: partner ? "two_shot" : "wide",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: act === "knockback" ? "handheld" : "none",
        movementIntensity: 0.5,
        reason: `Wider action framing captures ${actor}'s ${act} trajectory cleanly`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "recover":
      return {
        matched: true,
        shotType: m.emotionIntensity >= 0.65 ? "emotional_cu" : "medium",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: m.emotionIntensity >= 0.65 ? "push_in" : "none",
        movementIntensity: 0.45,
        reason: `${actor} recovers back to standing`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "flinch":
      return {
        matched: true,
        shotType: "reaction_cu",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: emoFx.movement === "none" ? "handheld" : emoFx.movement,
        movementIntensity: Math.max(0.35, emoFx.movIntensity),
        reason: `${actor} physically flinches`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "argue":
      return {
        matched: true,
        shotType: partner ? "ots_left" : "speaker_cu",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "handheld",
        movementIntensity: Math.max(0.4, emoFx.movIntensity),
        reason: `Heated argument between ${actor} and ${partner ?? "other"}`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "point":
      if (m.actionSubPhase === "target_reveal" && (m.actionWorldTarget || m.actionTargetId)) {
        return {
          matched: true,
          shotType: m.actionWorldTarget ? "wide" : "medium_close_up",
          primarySubjectId: m.actionTargetId ?? actor,
          secondarySubjectId: actor,
          worldTarget: m.actionWorldTarget,
          movementFlavor: m.actionWorldTarget ? "pan_to_target" : "none",
          movementIntensity: 0.6,
          reason: `Revealing pointed target after ${actor} points`,
          triggerSource: "action",
          triggerId: m.actionId,
        };
      }
      return {
        matched: true,
        shotType: "medium",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "none",
        movementIntensity: 0,
        reason: `Framing ${actor} pointing gesture`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "discovery":
      if (m.actionSubPhase === "target_reveal") {
        return {
          matched: true,
          shotType: m.actionTargetId ? "low_angle" : "wide",
          primarySubjectId: m.actionTargetId ?? actor,
          secondarySubjectId: actor,
          worldTarget: m.actionWorldTarget,
          movementFlavor: "push_in",
          movementIntensity: 0.6,
          reason: `Revealing discovered subject after ${actor}'s reaction`,
          triggerSource: "action",
          triggerId: m.actionId,
        };
      }
      return {
        matched: true,
        shotType: "reaction_cu",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "none",
        movementIntensity: 0,
        reason: `${actor} notices unexpected discovery`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "reveal":
      return {
        matched: true,
        shotType: m.dominantEmotion === "angry" ? "villain_reveal" : "hero",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "push_in",
        movementIntensity: 0.65,
        reason: `Dramatic character reveal for ${actor}`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
    case "object_interaction":
    case "turn":
    default:
      return {
        matched: true,
        shotType: "medium",
        primarySubjectId: actor,
        secondarySubjectId: partner,
        movementFlavor: "none",
        movementIntensity: 0,
        reason: `Framing ${actor} ${act} action`,
        triggerSource: "action",
        triggerId: m.actionId,
      };
  }
}

/**
 * Stage B — Rule-based Cinematic Directing Decision Solver.
 *
 * Converts analyzed scene moments into concrete shot decisions, enforcing:
 * - Dialogue coverage (speaker vs listener reaction, casual two-shot vs tense OTS, emotional CU).
 * - Emotion intensity pacing without exaggerating subtle moments.
 * - Action / Story Beat framing patterns.
 * - Minimum & maximum shot duration smoothing, identical shot merging, and importance overrides.
 */
export function buildDirectingDecisions(
  analyses: readonly SceneMomentAnalysis[],
  input: DirectingSceneInput,
  settings: DirectingSettings,
  prefs?: DirectingPreferences,
): DirectingDecision[] {
  const charIds = input.characters.map((c) => c.id);
  const fallbackPrimary = charIds[0] ?? "actor_0";
  const fallbackSecondary = charIds.length > 1 ? charIds[1] : null;
  const dialogueMap = new Map((input.dialogue ?? []).map((d, i) => [d.id ?? `dlg_${i}_${d.speakerId}`, d]));
  const actionMap = new Map((input.interactions ?? []).map((a, i) => [a.id ?? `act_${i}_${a.kind}_${a.actorId}`, a]));
  const beatMap = new Map((input.storyBeats ?? []).map((b, i) => [b.id ?? `beat_${i}_${b.kind}`, b]));

  const drafts: DraftDecision[] = [];
  let otsToggle = false;
  let lastTriggerSource: string | null = null;
  let lastDialogueId: string | null = null;

  for (let i = 0; i < analyses.length; i++) {
    const m = analyses[i];
    const emoFx = pickEmotionVisuals(m.dominantEmotion, m.emotionIntensity, settings);

    const activeDlg = m.dialogueId ? dialogueMap.get(m.dialogueId) : undefined;
    const activeAct = m.actionId ? actionMap.get(m.actionId) : undefined;
    const activeBeat = m.beatId ? beatMap.get(m.beatId) : undefined;

    let shotType: DirectingShotFamily = charIds.length >= 2 ? "two_shot" : "medium";
    let primarySubjectId = m.speakerId ?? m.beatPrimaryId ?? fallbackPrimary;
    let secondarySubjectId: string | null =
      m.listenerId ?? m.beatSecondaryId ?? (primarySubjectId === fallbackPrimary ? fallbackSecondary : fallbackPrimary);
    let worldTarget = m.actionWorldTarget;
    let movementFlavor: DirectingMovementFlavor = emoFx.movement;
    let movementIntensity = emoFx.movIntensity;
    let transitionType: CameraTransitionType = activeBeat?.transitionType ?? "smoothstep";
    let transitionDuration =
      activeBeat?.transitionDuration ??
      settings.defaultTransitionDuration * emoFx.transScale;
    let reason = "Default scene framing";
    let triggerSource: DraftDecision["triggerSource"] = "hold";
    let triggerId: string | null = null;

    // Rule 1: High-priority Story Beat explicit override (`beat.preferredShot`)
    if (m.beatPreferredShot) {
      shotType = m.beatPreferredShot;
      primarySubjectId = m.beatPrimaryId ?? primarySubjectId;
      secondarySubjectId = m.beatSecondaryId ?? secondarySubjectId;
      movementFlavor = m.beatPreferredMovement ?? movementFlavor;
      triggerSource = "story_beat";
      triggerId = m.beatId;
      reason = `Story beat "${m.beatKind}" requested ${shotType}`;
    }
    // Rule 2: Action-Aware Directing (ragdoll/fall/hug/approach/discovery/reveal/point/etc.)
    else if (
      settings.enableActionAwareDirecting &&
      m.actionKind &&
      (m.importance >= 0.72 || !m.listenerReactionActive)
    ) {
      const actDec = decideActionMoment(m, charIds.length, fallbackPrimary, fallbackSecondary, emoFx);
      if (actDec.matched) {
        shotType = activeAct?.preferShot ?? actDec.shotType ?? shotType;
        primarySubjectId = actDec.primarySubjectId ?? primarySubjectId;
        secondarySubjectId = actDec.secondarySubjectId ?? secondarySubjectId;
        worldTarget = actDec.worldTarget ?? worldTarget;
        movementFlavor = actDec.movementFlavor ?? movementFlavor;
        movementIntensity = actDec.movementIntensity ?? movementIntensity;
        reason = actDec.reason ?? reason;
        triggerSource = "action";
        triggerId = actDec.triggerId ?? m.actionId;
      }
    }
    // Rule 3: Listener Reaction beats speaker focus when reaction is active & expressive
    else if (settings.enableListenerReactions && m.listenerReactionActive && m.listenerId) {
      const useEmot =
        m.listenerReactionIntensity >= settings.emotionalCloseUpThreshold &&
        (m.listenerReactionEmotion === "sad" || m.listenerReactionEmotion === "scared");
      shotType = useEmot ? "emotional_cu" : "reaction_cu";
      primarySubjectId = m.listenerId;
      secondarySubjectId = m.speakerId ?? fallbackPrimary;
      movementFlavor = useEmot ? "push_in" : emoFx.movement;
      movementIntensity = useEmot ? 0.55 : emoFx.movIntensity;
      triggerSource = "listener_reaction";
      triggerId = m.dialogueId;
      reason = `Listener ${m.listenerId} reaction (${m.listenerReactionEmotion ?? "focused"}, intensity ${m.listenerReactionIntensity.toFixed(2)})`;
    }
    // Rule 4: Story Beat pattern without manual shot override
    else if (m.beatKind && !m.speakerId) {
      triggerSource = "story_beat";
      triggerId = m.beatId;
      if (m.beatKind === "establishing") {
        shotType = charIds.length >= 2 ? "two_shot" : "wide";
        reason = `Establishing opening framing for story beat`;
      } else if (m.beatKind === "climax") {
        shotType = m.emotionIntensity >= settings.emotionalCloseUpThreshold ? "hero" : "two_shot";
        movementFlavor = "push_in";
        movementIntensity = 0.65;
        reason = `Climax beat dramatic framing`;
      } else if (m.beatKind === "resolution") {
        shotType = charIds.length >= 2 ? "two_shot" : "medium";
        movementFlavor = "pull_out";
        movementIntensity = 0.4;
        reason = `Resolution beat balanced framing`;
      } else if (m.beatKind === "discovery") {
        shotType = m.emotionIntensity >= 0.6 ? "reaction_cu" : "medium_close_up";
        reason = `Discovery beat character attention`;
      } else if (m.beatKind === "emotional_reveal") {
        shotType = m.emotionIntensity >= settings.emotionalCloseUpThreshold ? "emotional_cu" : "two_shot";
        movementFlavor = "push_in";
        movementIntensity = 0.5;
        reason = `Emotional reveal beat coverage`;
      }
    }
    // Rule 5: Dialogue & Emotion Coverage
    else if (m.speakerId) {
      primarySubjectId = m.speakerId;
      secondarySubjectId = m.listenerId ?? (primarySubjectId === fallbackPrimary ? fallbackSecondary : fallbackPrimary);
      triggerSource = "dialogue";
      triggerId = m.dialogueId;

      if (m.dialogueId && m.dialogueId !== lastDialogueId) {
        otsToggle = !otsToggle;
        lastDialogueId = m.dialogueId;
      }

      if (activeDlg?.preferShot) {
        shotType = activeDlg.preferShot;
        reason = `Dialogue explicit shot preference (${shotType})`;
      } else if (
        settings.enableEmotionAwareDirecting &&
        (m.dialogueTone === "emotional" ||
          m.dialogueTone === "intimate" ||
          m.emotionIntensity >= settings.emotionalCloseUpThreshold)
      ) {
        shotType = "emotional_cu";
        movementFlavor = m.dominantEmotion === "scared" ? "handheld" : "push_in";
        movementIntensity = Math.min(settings.maxMovementIntensity, Math.max(0.45, m.emotionIntensity * 0.7));
        reason = `Emotional close-up on ${m.speakerId} (${m.dominantEmotion}, ${m.emotionIntensity.toFixed(2)})`;
      } else if (
        (m.dialogueTone === "confrontational" || m.dialogueTone === "tense") &&
        secondarySubjectId &&
        charsCountForPair(primarySubjectId, secondarySubjectId)
      ) {
        if (prefs?.dialogueCoverage === "dialogue") {
          shotType = "speaker_cu";
        } else {
          shotType = otsToggle ? (prefs?.otsSide === "right" ? "ots_right" : "ots_left") : "speaker_cu";
        }
        movementFlavor = m.dialogueTone === "confrontational" ? "handheld" : "none";
        movementIntensity = Math.min(settings.maxMovementIntensity, 0.35);
        reason = `Tense/confrontational dialogue coverage for ${m.speakerId}`;
      } else if (
        (m.dialogueTone === "casual" || m.dialogueTone === null) &&
        settings.preferTwoShotForCasualDialogue &&
        secondarySubjectId &&
        prefs?.dialogueCoverage !== "ots" &&
        prefs?.dialogueCoverage !== "dialogue" &&
        (m.start === 0 || m.importance < 0.62)
      ) {
        shotType = "two_shot";
        reason = `Casual low-stakes dialogue kept in balanced two-shot`;
      } else if (secondarySubjectId && prefs?.dialogueCoverage === "ots") {
        shotType = otsToggle ? "ots_left" : "ots_right";
        reason = `OTS dialogue coverage on ${m.speakerId}`;
      } else if (m.dominantEmotion === "confused" && m.emotionIntensity >= 0.45) {
        shotType = secondarySubjectId ? "two_shot" : "reaction_cu";
        reason = `Confusion coverage preserving reaction context`;
      } else if (m.dialogueElapsed > settings.longDialogueSplitDuration * 0.65 && m.isLongDialogueSpan) {
        shotType = "close_up";
        movementFlavor = "push_in";
        movementIntensity = 0.45;
        reason = `Long dialogue progression tightening onto speaker ${m.speakerId}`;
      } else {
        shotType = emoFx.preferTight ? "close_up" : "medium_close_up";
        reason = `Dialogue framing on speaker ${m.speakerId} (${m.dialogueTone ?? "standard"})`;
      }
    }
    // Rule 6: Neutral gap / Opening establishing
    else if (m.start <= 0.05 && settings.allowOpeningEstablishing) {
      shotType = charIds.length >= 2 ? "two_shot" : "wide";
      triggerSource = "establishing";
      reason = `Scene opening establishing shot`;
    } else if (drafts.length > 0 && lastTriggerSource !== "hold") {
      // Smoothly continue previous subject in a medium or two-shot
      shotType = charIds.length >= 2 ? "two_shot" : "medium";
      primarySubjectId = drafts[drafts.length - 1].primarySubjectId;
      secondarySubjectId = drafts[drafts.length - 1].secondarySubjectId;
      triggerSource = "hold";
      reason = `Breathing hold between story events`;
    }

    lastTriggerSource = triggerSource;
    shotType = enforceAllowedShot(shotType, prefs);

    // Phase 6E scale-aware transition pacing: prevent abrupt zoom jumps when moving between wide & tight framing
    if (drafts.length > 0 && !activeBeat?.transitionDuration) {
      const prevShot = drafts[drafts.length - 1];
      const prevScale = getShotFramingScale(prevShot.shotType);
      const currScale = getShotFramingScale(shotType);
      const scaleJump = Math.abs(currScale - prevScale);
      if (currScale > prevScale) {
        if (scaleJump >= 2) {
          transitionDuration = Math.max(transitionDuration, 0.95 + (scaleJump - 2) * 0.22);
          if (!activeBeat?.transitionType) {
            transitionType = currScale >= 3 ? "slowSettle" : "cinematicEase";
          }
        } else if (currScale >= 3) {
          transitionDuration = Math.max(transitionDuration, 0.72);
          if (!activeBeat?.transitionType) {
            transitionType = "slowSettle";
          }
        } else if (!activeBeat?.transitionType && transitionType === "smoothstep") {
          transitionType = "cinematicEase";
        }
      } else if (currScale < prevScale && scaleJump >= 1) {
        transitionDuration = Math.max(transitionDuration, 0.68 + (scaleJump - 1) * 0.18);
        if (!activeBeat?.transitionType && transitionType === "smoothstep") {
          transitionType = "cinematicEase";
        }
      }
    }

    drafts.push({
      start: m.start,
      end: m.end,
      duration: m.duration,
      shotType,
      primarySubjectId,
      secondarySubjectId,
      worldTarget: worldTarget ?? null,
      movementFlavor,
      movementIntensity: Math.min(settings.maxMovementIntensity, Math.max(0, movementIntensity)),
      transitionType,
      transitionDuration: Math.max(0, Math.min(m.duration * 0.58, transitionDuration)),
      priority: m.importance >= settings.cutImportanceThreshold ? 2 : 1,
      importance: m.importance,
      emotion: m.dominantEmotion,
      emotionIntensity: m.emotionIntensity,
      reason,
      triggerSource,
      triggerId,
    });
  }

  return finalizeDecisionContinuity(drafts, settings, prefs);
}

function charsCountForPair(a: string | null, b: string | null): boolean {
  return Boolean(a && b && a !== b);
}

function getShotFramingScale(shot: DirectingShotFamily): number {
  switch (shot) {
    case "extreme_wide":
    case "wide":
    case "silhouette":
      return 0;
    case "full":
    case "medium_full":
    case "two_shot":
    case "entrance":
    case "low_angle":
    case "high_angle":
    case "dutch_angle":
    case "track_front":
    case "track_side":
      return 1;
    case "medium":
    case "ots_left":
    case "ots_right":
    case "dialogue":
    case "hero":
    case "villain_reveal":
    case "pov":
      return 2;
    case "medium_close_up":
    case "reaction_cu":
      return 3;
    case "close_up":
    case "speaker_cu":
    case "listener_cu":
    case "emotional_cu":
    case "extreme_close_up":
      return 4;
    default:
      return 2;
  }
}

function isSameFraming(a: DraftDecision, b: DraftDecision): boolean {
  const sameWorld =
    (!a.worldTarget && !b.worldTarget) ||
    Boolean(
      a.worldTarget &&
        b.worldTarget &&
        Math.abs(a.worldTarget[0] - b.worldTarget[0]) < 1e-3 &&
        Math.abs(a.worldTarget[1] - b.worldTarget[1]) < 1e-3 &&
        Math.abs(a.worldTarget[2] - b.worldTarget[2]) < 1e-3,
    );
  return (
    a.shotType === b.shotType &&
    a.primarySubjectId === b.primarySubjectId &&
    a.secondarySubjectId === b.secondarySubjectId &&
    sameWorld
  );
}

function finalizeDecisionContinuity(
  raw: DraftDecision[],
  settings: DirectingSettings,
  prefs?: DirectingPreferences,
): DirectingDecision[] {
  if (raw.length === 0) return [];

  // Pass 1: Coalesce adjacent decisions sharing identical framing & subjects
  const merged: DraftDecision[] = [{ ...raw[0] }];
  for (let i = 1; i < raw.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = raw[i];
    if (isSameFraming(prev, cur) && prev.duration + cur.duration <= settings.maximumShotDuration) {
      prev.end = cur.end;
      prev.duration = prev.end - prev.start;
      prev.importance = Math.max(prev.importance, cur.importance);
      prev.emotionIntensity = Math.max(prev.emotionIntensity, cur.emotionIntensity);
      if (cur.movementFlavor !== "none" && prev.movementFlavor === "none") {
        prev.movementFlavor = cur.movementFlavor;
        prev.movementIntensity = Math.max(prev.movementIntensity, cur.movementIntensity);
      }
      prev.reason = `${prev.reason}; held smoothly`;
    } else {
      merged.push({ ...cur });
    }
  }

  // Pass 2: Prevent ultra-short non-urgent cuts (`duration < minimumShotDuration`)
  let changed = true;
  let guard = 0;
  while (changed && merged.length > 1 && guard < 32) {
    changed = false;
    guard++;
    for (let i = 0; i < merged.length; i++) {
      const d = merged[i];
      if (d.duration < settings.minimumShotDuration && d.importance < settings.cutImportanceThreshold) {
        if (i > 0 && (i === merged.length - 1 || merged[i - 1].duration <= merged[i + 1].duration)) {
          merged[i - 1].end = d.end;
          merged[i - 1].duration = merged[i - 1].end - merged[i - 1].start;
          merged.splice(i, 1);
          changed = true;
          break;
        } else if (i + 1 < merged.length) {
          merged[i + 1].start = d.start;
          merged[i + 1].duration = merged[i + 1].end - merged[i + 1].start;
          merged.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
  }

  // Pass 3: Split any shot exceeding `maximumShotDuration` cleanly into complementary coverage
  const finalDrafts: DraftDecision[] = [];
  for (const d of merged) {
    if (d.duration <= settings.maximumShotDuration + 0.05) {
      finalDrafts.push(d);
      continue;
    }
    const splitCount = Math.ceil(d.duration / settings.maximumShotDuration);
    const sliceDur = d.duration / splitCount;
    for (let k = 0; k < splitCount; k++) {
      const s = d.start + k * sliceDur;
      const e = k === splitCount - 1 ? d.end : d.start + (k + 1) * sliceDur;
      let subShot: DirectingShotFamily = d.shotType;
      let subSubject = d.primarySubjectId;
      let subSecondary = d.secondarySubjectId;
      let subReason = d.reason;

      if (k > 0) {
        if (d.shotType === "two_shot") {
          subShot = k % 2 === 1 ? "medium_close_up" : "two_shot";
          subReason = `${d.reason} (broken into medium close-up to avoid static hold)`;
        } else if (d.shotType === "speaker_cu" || d.shotType === "close_up" || d.shotType === "medium_close_up") {
          if (d.secondarySubjectId && settings.enableListenerReactions && k % 2 === 1) {
            subShot = "listener_cu";
            subSubject = d.secondarySubjectId;
            subSecondary = d.primarySubjectId;
            subReason = `Cutaway to ${d.secondarySubjectId} during long ${d.shotType} hold`;
          } else {
            subShot = d.shotType === "close_up" ? "medium_close_up" : "close_up";
          }
        }
        subShot = enforceAllowedShot(subShot, prefs);
      }

      finalDrafts.push({
        ...d,
        start: s,
        end: e,
        duration: e - s,
        shotType: subShot,
        primarySubjectId: subSubject,
        secondarySubjectId: subSecondary,
        reason: subReason,
      });
    }
  }

  return finalDrafts.map((d, idx) => {
    const prev = idx > 0 ? finalDrafts[idx - 1] : null;
    const isSingleTight = (s: DirectingShotFamily) =>
      s === "speaker_cu" ||
      s === "listener_cu" ||
      s === "reaction_cu" ||
      s === "emotional_cu" ||
      s === "close_up" ||
      s === "extreme_close_up" ||
      s === "medium_close_up" ||
      s === "ots_left" ||
      s === "ots_right" ||
      s === "dialogue";

    const subjectCut =
      prev !== null &&
      prev.primarySubjectId !== d.primarySubjectId &&
      isSingleTight(prev.shotType) &&
      isSingleTight(d.shotType) &&
      d.movementFlavor !== "pan_to_target";

    return {
      ...d,
      id: `dir_${String(idx).padStart(2, "0")}_${d.shotType}_${d.primarySubjectId}`,
      transitionDuration:
        (idx === 0 && d.start === 0) || subjectCut
          ? 0
          : Math.max(0.15, Math.min(d.duration * 0.58, d.transitionDuration)),
      transitionType: (idx === 0 && d.start === 0) || subjectCut ? "cut" : d.transitionType,
    };
  });
}
