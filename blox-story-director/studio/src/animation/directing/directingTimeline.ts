import {
  CameraShotClip,
  CameraMovementLayer,
  ShotCharacterDescriptor,
  characterEntranceShot,
  closeUp,
  craneUp,
  dialogueShot,
  dollyIn,
  dollyOut,
  dutchAngleShot,
  emotionalCloseUp,
  extremeCloseUp,
  extremeWideShot,
  fullShot,
  handheldMovement,
  heroShot,
  highAngleShot,
  listenerCloseUp,
  lowAngleShot,
  mediumCloseUp,
  mediumFullShot,
  mediumShot,
  overTheShoulderLeft,
  overTheShoulderRight,
  panBetweenTargets,
  partialOrbit,
  povShot,
  reactionCloseUp,
  silhouetteRevealShot,
  slowPullOut,
  slowPushIn,
  speakerCloseUp,
  trackFront,
  trackSide,
  twoShot,
  villainRevealShot,
  wideShot,
  composeCameraShot,
} from "../camera";
import { DirectingCharacterInput, DirectingDecision, DirectingMovementFlavor, DirectingPreferences } from "./directingTypes";

function toShotDescriptor(c: DirectingCharacterInput | undefined, fallbackId: string): ShotCharacterDescriptor {
  if (!c) {
    return {
      id: fallbackId,
      position: [0, 0, 0],
      height: 2.05,
    };
  }
  return {
    id: c.id,
    position: c.position,
    headPosition: c.headPosition,
    getSample: c.getSample,
    rig: c.rig,
    getYaw: c.getYaw,
    height: c.height,
    shoulderWidth: c.shoulderWidth,
    headOffsetY: c.headOffsetY,
    chestOffsetY: c.chestOffsetY,
    pelvisOffsetY: c.pelvisOffsetY,
  };
}

function buildAdditionalMovements(
  flavor: DirectingMovementFlavor,
  intensity: number,
  primary: ShotCharacterDescriptor,
  decision: DirectingDecision,
  seedIndex: number,
): CameraMovementLayer[] {
  const scaled = Math.max(0.05, Math.min(1.0, intensity));
  switch (flavor) {
    case "push_in":
      // `hero` & `emotional_cu` already include a gentle slowPushIn by preset; avoid double push-in
      if (decision.shotType === "hero" || decision.shotType === "emotional_cu" || decision.shotType === "villain_reveal") {
        return [];
      }
      return [
        slowPushIn(0.4 * scaled, {
          motionProfile: decision.emotionIntensity >= 0.6 ? "emotional" : "weighted",
          fovDeltaDeg: -1.4 * scaled,
        }),
      ];
    case "pull_out":
      if (decision.shotType === "silhouette") return [];
      return [slowPullOut(0.46 * scaled, { motionProfile: "weighted", fovDeltaDeg: 1.2 * scaled })];
    case "crane_up":
      if (decision.shotType === "entrance") return [];
      return [craneUp(0.48 * scaled, { targetFollowRatio: 0.4, easing: "smoothstep" })];
    case "handheld":
      return [
        handheldMovement({
          positionIntensity: 0.016 * scaled,
          rotationIntensityDeg: Math.min(0.5, 0.42 * scaled),
          frequency: 1.05,
          seed: 11 + seedIndex * 7,
          fadeIn: 0.25,
          fadeOut: 0.25,
        }),
      ];
    case "orbit":
      return [
        partialOrbit(
          (t) => {
            const p = primary.getSample ? primary.getSample(t)?.pos : null;
            return p ? [p[0], p[1] + 1.25, p[2]] : [0, 1.25, 0];
          },
          36 * scaled,
          { radius: 3.4, heightOffset: 0.35 },
        ),
      ];
    case "pan_to_target":
      if (decision.worldTarget) {
        return [panBetweenTargets(decision.worldTarget, { easing: "easeInOut" })];
      }
      return [];
    case "none":
    default:
      return [];
  }
}

/**
 * Stage C — Compiles finalized `DirectingDecision[]` into Phase 5A–5C `CameraShotClip[]`
 * compatible with `CameraController.registerClips()`.
 */
export function compileDirectingTimeline(
  decisions: readonly DirectingDecision[],
  characters: readonly DirectingCharacterInput[],
  prefs?: DirectingPreferences,
): CameraShotClip[] {
  const charMap = new Map<string, DirectingCharacterInput>();
  for (const c of characters) charMap.set(c.id, c);

  const clips: CameraShotClip[] = [];

  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i];
    const primaryChar = toShotDescriptor(charMap.get(d.primarySubjectId) ?? characters[0], d.primarySubjectId);
    const primaryId = primaryChar.id ?? d.primarySubjectId;
    const secondaryId =
      d.secondarySubjectId ??
      characters.find((c) => c.id !== primaryId)?.id ??
      primaryId;
    const secondaryChar = toShotDescriptor(charMap.get(secondaryId), secondaryId);
    const extraMoves = buildAdditionalMovements(
      d.movementFlavor,
      d.movementIntensity,
      primaryChar,
      d,
      i,
    );

    const common = {
      id: d.id,
      start: d.start,
      duration: d.duration,
      layer: 0,
      priority: d.priority,
      transitionIn: d.transitionDuration,
      transitionType: d.transitionType,
      movements: extraMoves,
    };

    const maxRoll = prefs?.maxRollDeg;

    let clip: CameraShotClip;
    switch (d.shotType) {
      case "extreme_wide":
        clip = extremeWideShot({ ...common, target: primaryChar });
        break;
      case "wide":
        clip = wideShot({ ...common, target: primaryChar });
        break;
      case "full":
        clip = fullShot({ ...common, target: primaryChar });
        break;
      case "medium_full":
        clip = mediumFullShot({ ...common, target: primaryChar });
        break;
      case "medium":
        clip = mediumShot({ ...common, target: primaryChar });
        break;
      case "medium_close_up":
        clip = mediumCloseUp({ ...common, target: primaryChar });
        break;
      case "close_up":
        clip = closeUp({ ...common, target: primaryChar });
        break;
      case "extreme_close_up":
        clip = extremeCloseUp({ ...common, target: primaryChar });
        break;
      case "ots_left":
        clip = overTheShoulderLeft({
          ...common,
          subject: primaryChar,
          foreground: secondaryChar,
        });
        break;
      case "ots_right":
        clip = overTheShoulderRight({
          ...common,
          subject: primaryChar,
          foreground: secondaryChar,
        });
        break;
      case "dialogue":
        clip = dialogueShot({ ...common, target: primaryChar, partner: secondaryChar });
        break;
      case "speaker_cu":
        clip = speakerCloseUp({ ...common, target: primaryChar, partner: secondaryChar });
        break;
      case "listener_cu":
        clip = listenerCloseUp({ ...common, target: primaryChar, partner: secondaryChar });
        break;
      case "two_shot":
        clip = twoShot({
          ...common,
          characters: [primaryChar, secondaryChar],
        });
        break;
      case "reaction_cu":
        clip = reactionCloseUp({
          ...common,
          target: primaryChar,
          reactTo: secondaryChar,
        });
        break;
      case "pov":
        clip = povShot({ ...common, viewer: primaryChar, lookAt: secondaryChar });
        break;
      case "low_angle":
        clip = lowAngleShot({ ...common, target: primaryChar, intensity: Math.max(0.5, d.emotionIntensity) });
        break;
      case "high_angle":
        clip = highAngleShot({ ...common, target: primaryChar, intensity: Math.max(0.5, d.emotionIntensity) });
        break;
      case "dutch_angle": {
        const clampedRoll = maxRoll !== undefined ? Math.min(maxRoll, 14) : 12;
        clip = dutchAngleShot({ ...common, target: primaryChar, rollDeg: -clampedRoll });
        break;
      }
      case "hero":
        clip = heroShot({ ...common, target: primaryChar, intensity: Math.max(0.65, d.emotionIntensity) });
        break;
      case "villain_reveal":
        clip = villainRevealShot({ ...common, target: primaryChar, intensity: Math.max(0.7, d.emotionIntensity) });
        break;
      case "entrance":
        clip = characterEntranceShot({ ...common, target: primaryChar, intensity: 0.75 });
        break;
      case "silhouette":
        clip = silhouetteRevealShot({ ...common, target: primaryChar, intensity: 0.75 });
        break;
      case "emotional_cu":
        clip = emotionalCloseUp({
          ...common,
          target: primaryChar,
          intensity: Math.max(0.65, d.emotionIntensity),
        });
        break;
      case "track_front":
        clip = composeCameraShot({
          ...common,
          movements: [
            trackFront(
              (t) => {
                const s = primaryChar.getSample ? primaryChar.getSample(t) : null;
                return s ? [s.pos[0], s.pos[1], s.pos[2]] : [0, 0, 0];
              },
              {
                getTargetYaw: (t) =>
                  primaryChar.getYaw
                    ? primaryChar.getYaw(t)
                    : primaryChar.getSample?.(t)?.yaw ?? 0,
                distance: 3.6,
                lagSeconds: 0.25,
              },
            ),
            ...extraMoves,
          ],
        });
        break;
      case "track_side":
        clip = composeCameraShot({
          ...common,
          movements: [
            trackSide(
              (t) => {
                const s = primaryChar.getSample ? primaryChar.getSample(t) : null;
                return s ? [s.pos[0], s.pos[1], s.pos[2]] : [0, 0, 0];
              },
              "side_right",
              {
                getTargetYaw: (t) =>
                  primaryChar.getYaw
                    ? primaryChar.getYaw(t)
                    : primaryChar.getSample?.(t)?.yaw ?? 0,
                distance: 3.6,
                lagSeconds: 0.25,
              },
            ),
            ...extraMoves,
          ],
        });
        break;
      default:
        clip = mediumShot({ ...common, target: primaryChar });
        break;
    }

    clips.push(clip);
  }

  return clips;
}
