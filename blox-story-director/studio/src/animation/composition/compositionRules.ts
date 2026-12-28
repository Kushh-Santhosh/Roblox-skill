import * as THREE from "three";
import { resolveShotCharacter, type Vec3Tuple } from "../camera";
import type { DynamicOccludingCharacter } from "../camera/cameraCollision";
import type {
  CompositionAnchorTarget,
  CompositionSolveSettings,
  CompositionSubjectSpec,
  NormalizedScreenPoint,
} from "./compositionTypes";
import { resolveAnchorTarget } from "./compositionUtils";

/**
 * Resolves desired normalized screen anchor `{ u, v }` for a subject using explicit config,
 * shot intent, balanced two-shot spacing, rule-of-thirds, and look-room breathing space.
 */
export function resolveSubjectDesiredAnchor(
  subj: CompositionSubjectSpec,
  screenGazeX: number,
  allSubjects: readonly CompositionSubjectSpec[],
  settings: CompositionSolveSettings,
  shotHint?: string,
): NormalizedScreenPoint {
  if (subj.desiredAnchor) {
    return resolveAnchorTarget(subj.desiredAnchor);
  }

  const hint = (shotHint ?? "").toLowerCase();
  const isRevealOrCenterShot =
    hint.includes("hero") ||
    hint.includes("villain") ||
    hint.includes("extreme_close_up") ||
    hint.includes("silhouette");

  // Multi-character shots naturally balance left & right thirds
  const charSubjects = allSubjects.filter(
    (s) => s.role === "primary" || s.role === "secondary",
  );
  if (settings.enableBalancedTwoShot && charSubjects.length >= 2) {
    const idx = charSubjects.findIndex((c) => c.id === subj.id);
    if (idx === 0) {
      return { u: 0.36, v: subj.focusPart === "full" ? 0.44 : 0.38 };
    }
    if (idx === 1) {
      return { u: 0.64, v: subj.focusPart === "full" ? 0.44 : 0.38 };
    }
  }

  if (subj.role === "object") {
    return { u: 0.68, v: 0.36 };
  }

  const defaultV =
    subj.focusPart === "full" || hint.includes("wide") || hint.includes("full")
      ? 0.48
      : hint.includes("close")
        ? 0.41
        : 0.37;

  if (!settings.enableRuleOfThirds || isRevealOrCenterShot) {
    return { u: 0.5, v: defaultV };
  }

  // Look-room rule: when character gazes screen-right (`+`), shift slightly left toward `1/3`
  if (settings.enableLookRoom && (subj.preserveLookRoom ?? true) && Math.abs(screenGazeX) > 0.25) {
    const lookBias = screenGazeX > 0 ? -0.11 : 0.11;
    return { u: THREE.MathUtils.clamp(0.5 + lookBias, 0.31, 0.69), v: defaultV };
  }

  return { u: 0.5, v: defaultV };
}

export type DirectingSubjectHintInput = {
  id: string;
  target: CompositionSubjectSpec["target"];
  role?: CompositionSubjectSpec["role"];
  height?: number;
};

/**
 * Derives Phase 5E `CompositionSubjectSpec[]` deterministically from a Phase 5D shot decision
 * (`primarySubjectId`, `secondarySubjectId`, `shotType`, `worldTarget`) plus optional extra props.
 */
export function buildCompositionSubjectsForShot(params: {
  shotType?: string;
  primaryId?: string;
  secondaryId?: string | null;
  worldTarget?: Vec3Tuple | null;
  characters: readonly DirectingSubjectHintInput[];
  importantObjects?: readonly CompositionSubjectSpec[];
  time: number;
  primaryAnchor?: CompositionAnchorTarget;
  secondaryAnchor?: CompositionAnchorTarget;
}): {
  subjects: CompositionSubjectSpec[];
  sceneCharacters: DynamicOccludingCharacter[];
} {
  const subjects: CompositionSubjectSpec[] = [];
  const sceneCharacters: DynamicOccludingCharacter[] = [];
  const shot = (params.shotType ?? "").toLowerCase();

  const charById = new Map<string, DirectingSubjectHintInput>();
  for (const c of params.characters) {
    charById.set(c.id, c);
    const resolved = resolveShotCharacter(c.target, params.time);
    sceneCharacters.push({
      id: c.id,
      position: resolved.rootPos,
      radius: 0.46,
      height: resolved.height,
    });
  }

  const primary = params.primaryId ? charById.get(params.primaryId) : params.characters[0];
  const isTwoCharShot =
    shot === "two_shot" ||
    shot.startsWith("ots_") ||
    shot === "dialogue";

  if (primary) {
    subjects.push({
      id: primary.id,
      role: "primary",
      target: primary.target,
      focusPart: shot.includes("wide") || shot === "full" || shot === "entrance" ? "chest" : "head",
      priority: 1.0,
      desiredAnchor: params.primaryAnchor ?? (isTwoCharShot ? "left_third" : undefined),
      keepInsideFrame: true,
      preserveHeadroom: true,
      preserveLookRoom: true,
    });
  }

  const secondary =
    params.secondaryId && params.secondaryId !== primary?.id
      ? charById.get(params.secondaryId)
      : undefined;

  if (secondary && isTwoCharShot) {
    subjects.push({
      id: secondary.id,
      role: "secondary",
      target: secondary.target,
      focusPart: shot === "full" || shot === "wide" ? "chest" : "head",
      priority: shot === "two_shot" ? 0.92 : 0.65,
      desiredAnchor: params.secondaryAnchor ?? "right_third",
      keepInsideFrame: shot === "two_shot",
      preserveHeadroom: true,
      preserveLookRoom: true,
    });
  }

  if (params.worldTarget && !shot.includes("close_up")) {
    subjects.push({
      id: "story_world_target",
      role: "object",
      target: params.worldTarget,
      focusPart: "custom",
      priority: 0.68,
      keepInsideFrame: true,
      preserveHeadroom: false,
      preserveLookRoom: false,
    });
  }

  if (params.importantObjects) {
    for (const obj of params.importantObjects) {
      subjects.push(obj);
    }
  }

  return { subjects, sceneCharacters };
}
