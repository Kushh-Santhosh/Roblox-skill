import type { CanonicalStory, CharacterClaim, InterpretationDraft, StoryCharacter, StoryDiagnostic, StoryEvent, StoryInput, StoryRelationship, StoryValidation } from "./types";
import { validateInterpretationDraft, validateStoryInput } from "./validation";

export interface StoryInterpreterProvider {
  readonly id: string;
  readonly version: string;
  interpret(input: StoryInput): Promise<InterpretationDraft>;
}

/** Test/demo provider. It returns supplied fixture data and makes no model or inference claims. */
export class FixtureInterpretationProvider implements StoryInterpreterProvider {
  readonly id = "fixture";
  readonly version: string;
  constructor(private readonly fixture: InterpretationDraft) { this.version = fixture.provider.version || "1"; }
  async interpret(input: StoryInput): Promise<InterpretationDraft> {
    return structuredClone({ ...this.fixture, inputId: input.id, provider: { id: this.id, version: this.version } });
  }
}

export type InterpretationResult = { draft: InterpretationDraft | null; diagnostics: readonly StoryDiagnostic[] };
export async function interpretStory(input: StoryInput, provider: StoryInterpreterProvider): Promise<InterpretationResult> {
  const inputValidation = validateStoryInput(input);
  if (!inputValidation.valid) return { draft: null, diagnostics: inputValidation.diagnostics };
  try {
    const draft = await provider.interpret(input);
    const validation: StoryValidation = validateInterpretationDraft(draft, input);
    return validation.valid ? { draft, diagnostics: draft.diagnostics } : { draft: null, diagnostics: validation.diagnostics };
  } catch (error) {
    return { draft: null, diagnostics: [{ severity: "error", code: "interpretation.provider_failed", message: error instanceof Error ? error.message : String(error) }] };
  }
}

export type ApprovalDecision = { approved: boolean; approvedBy: string; revision: string; characterAliases?: Readonly<Record<string, string>> };
export type CanonicalizationResult = { story: CanonicalStory | null; diagnostics: readonly StoryDiagnostic[] };

function nameKey(value: string): string { return value.trim().normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
const stable = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Canonicalizes only after an explicit human approval decision. Alias overrides map input names to character IDs. */
export function approveAndCanonicalize(input: StoryInput, draft: InterpretationDraft, decision: ApprovalDecision): CanonicalizationResult {
  const diagnostics: StoryDiagnostic[] = [];
  if (!decision || typeof decision !== "object") return { story: null, diagnostics: [{ severity: "error", code: "approval.decision", message: "A structured approval decision is required." }] };
  if (decision.approved !== true) return { story: null, diagnostics: [{ severity: "error", code: "approval.required", message: "Interpretation requires explicit boolean human approval before canonicalization." }] };
  if (typeof decision.approvedBy !== "string" || !decision.approvedBy.trim() || typeof decision.revision !== "string" || !decision.revision.trim()) return { story: null, diagnostics: [{ severity: "error", code: "approval.metadata", message: "Approval requires an approver and revision identifier." }] };
  const valid = validateInterpretationDraft(draft, input);
  if (!valid.valid) return { story: null, diagnostics: valid.diagnostics };

  const chars: StoryCharacter[] = [];
  const aliases = new Map<string, string[]>();
  const charById = new Map<string, CharacterClaim>();
  for (const claim of draft.characters) {
    const id = claim.id.trim();
    if (charById.has(id)) diagnostics.push({ severity: "error", code: "character.duplicate", message: `Duplicate character id ${id}.`, relatedIds: [id], sourceRefs: claim.sourceRefs });
    charById.set(id, claim);
    const names = [claim.canonicalName, ...(claim.aliases ?? [])];
    for (const name of names) {
      const key = nameKey(name); if (!key) continue;
      const ids = aliases.get(key) ?? []; if (!ids.includes(id)) ids.push(id); aliases.set(key, ids);
    }
    chars.push({ id, canonicalName: claim.canonicalName.trim(), aliases: [...new Set((claim.aliases ?? []).map((a) => a.trim()).filter(Boolean))].sort(), role: claim.role, sourceRefs: [...claim.sourceRefs] });
  }
  for (const [alias, target] of Object.entries(decision.characterAliases ?? {})) {
    if (!charById.has(target)) diagnostics.push({ severity: "error", code: "alias.target_missing", message: `Alias mapping target ${target} is not a character id.`, relatedIds: [target] });
    else aliases.set(nameKey(alias), [target]);
  }
  const resolve = (id: string, path: string, refs: readonly import("./types").StorySourceRef[]): string | undefined => {
    if (charById.has(id)) return id;
    const matches = aliases.get(nameKey(id)) ?? [];
    if (matches.length === 1) return matches[0];
    diagnostics.push({ severity: "error", code: matches.length ? "identity.ambiguous" : "identity.unresolved", message: matches.length ? `Identity "${id}" matches multiple characters.` : `Identity "${id}" does not match a known character.`, path, sourceRefs: refs });
    return undefined;
  };
  const relationships: StoryRelationship[] = [];
  for (const rel of draft.relationships) {
    const fromCharacterId = resolve(rel.fromCharacterId, `relationships.${rel.id}.fromCharacterId`, rel.sourceRefs);
    const toCharacterId = resolve(rel.toCharacterId, `relationships.${rel.id}.toCharacterId`, rel.sourceRefs);
    if (fromCharacterId && toCharacterId) relationships.push({ id: rel.id, fromCharacterId, toCharacterId, kind: rel.kind, description: rel.description, sourceRefs: [...rel.sourceRefs] });
  }
  const events: StoryEvent[] = [];
  for (const claim of draft.events) {
    const sourceBlock = input.blocks.find((block) => claim.sourceRefs.some((ref) => ref.segmentId === block.id));
    const explicitSourceTiming = claim.kind === "pause"
      ? (sourceBlock?.kind === "pause" && "timing" in sourceBlock ? sourceBlock.timing : undefined)
      : (sourceBlock && "timing" in sourceBlock ? sourceBlock.timing : undefined);
    const timing = claim.timing ?? explicitSourceTiming;
    if (claim.kind === "dialogue" || claim.kind === "narration") {
      let speakerId = claim.speakerId;
      if (claim.kind === "dialogue" && !speakerId) diagnostics.push({ severity: "error", code: "dialogue.speaker_missing", message: `Dialogue event ${claim.id} has no attributed speaker.`, relatedIds: [claim.id], sourceRefs: claim.sourceRefs });
      if (speakerId) speakerId = resolve(speakerId, `events.${claim.id}.speakerId`, claim.sourceRefs);
      const listenerIds = (claim.listenerIds ?? []).map((id) => resolve(id, `events.${claim.id}.listenerIds`, claim.sourceRefs)).filter((id): id is string => Boolean(id));
      if (speakerId || claim.kind === "narration") events.push({ ...claim, timing, ...(speakerId ? { speakerId } : {}), listenerIds });
    } else if (claim.kind === "action") {
      const actorIds = claim.actorIds.map((id) => resolve(id, `events.${claim.id}.actorIds`, claim.sourceRefs)).filter((id): id is string => Boolean(id));
      const targetIds = (claim.targetIds ?? []).map((id) => resolve(id, `events.${claim.id}.targetIds`, claim.sourceRefs)).filter((id): id is string => Boolean(id));
      if (actorIds.length === claim.actorIds.length && targetIds.length === (claim.targetIds ?? []).length) events.push({ ...claim, timing, actorIds, targetIds });
    } else if (claim.kind === "beat") {
      const participantIds = claim.participantIds.map((id) => resolve(id, `events.${claim.id}.participantIds`, claim.sourceRefs)).filter((id): id is string => Boolean(id));
      if (participantIds.length === claim.participantIds.length) events.push({ ...claim, timing, participantIds });
    } else events.push({ ...claim, timing });
  }
  const sceneCues = draft.sceneCues.map((cue) => ({ ...cue, sourceRefs: [...cue.sourceRefs] }));
  if (diagnostics.some((d) => d.severity === "error")) return { story: null, diagnostics };
  const story: CanonicalStory = { id: input.id, title: input.title, locale: input.locale, aspect: input.constraints?.aspect ?? "portrait_9_16", frameRate: input.constraints?.frameRate ?? 30, characters: chars.sort((a, b) => stable(a.id, b.id)), relationships: relationships.sort((a, b) => stable(a.id, b.id)), events: events.sort((a, b) => stable(a.id, b.id)), sceneCues: sceneCues.sort((a, b) => stable(a.id, b.id)), approved: { approved: true, by: decision.approvedBy.trim(), revision: decision.revision.trim() }, sourceInput: input };
  return { story, diagnostics };
}
