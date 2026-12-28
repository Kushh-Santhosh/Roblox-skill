# Phase 6B Story Intelligence & Scene Planning

Phase 6B adds a deterministic story planning and Phase 6A compilation layer under `src/story/`. It does not call an external model, resolve assets, generate audio, or render a continuous multi-scene video.

## Public flow

```ts
const result = await interpretStory(input, provider);
if (!result.draft) throw new Error(JSON.stringify(result.diagnostics));

const canonical = approveAndCanonicalize(input, result.draft, {
  approved: true,
  approvedBy: "human reviewer",
  revision: "approved-1",
});
if (!canonical.story) throw new Error(JSON.stringify(canonical.diagnostics));

const planned = planStory(canonical.story);
if (!planned.plan) throw new Error(JSON.stringify(planned.diagnostics));
const acted = planActingAndCamera(planned.plan);
if (!acted.plan) throw new Error(JSON.stringify(acted.diagnostics));

const compiled = compileStoryPlan(acted.plan, runtimeBindings);
if (!compiled.bundle) throw new Error(JSON.stringify(compiled.diagnostics));
for (const segment of compiled.bundle.segments) {
  const runner = await StoryTimelineRunner.prepare(segment.spec);
  const frame = runner.evaluateAt(1.25);
  runner.dispose();
}
```

`FixtureInterpretationProvider`, `phase6BStoryInput`, and `phase6BInterpretationFixture` provide an authored multi-character example. They are deterministic fixtures, not AI output. Run `TMPDIR=/private/tmp npx tsx scripts/demo_phase6b_story_pipeline.ts` to inspect the complete pipeline and Phase 6A runner integration.

## Layer responsibilities

- `types.ts`: source, draft, canonical story, plan, binding, and compilation contracts.
- `validation.ts`: runtime-independent malformed input, provenance, confidence, reference, and canonical story checks.
- `interpretation.ts`: provider interface, fixture provider, alias normalization, ambiguity reporting, and explicit approval gate.
- `planning.ts`: VO alignment, timing provenance, deterministic scene partitioning, duration checks, event preservation, and requirements.
- `acting.ts`: mapping to supported Phase 4/5 intent and Phase 6A interaction vocabulary.
- `compiler.ts`: per-scene `StoryReelSpec` materialization, runtime binding checks, Phase 6A validation, and transition/narration bundle metadata.

The interpretation draft is never executable. `approveAndCanonicalize` requires a human decision before planning. IDs and tie-breaks are stable, and the planner/compiler use no random values or wall-clock time.

## Timing and boundaries

Seconds are canonical. Exact matching VO word sequences define spoken delivery intervals and take precedence over explicit script intervals; both remain available (`timing` and `scriptTiming`) and discrepancies are diagnostics. Unmatched untimed text uses a labelled reading-rate estimate (`planner_estimate`, rule provenance and confidence 0.35). That estimate is a planning hint, not measured speech. Pauses retain explicit timing or duration. A target duration shorter than event timing is an error and content is not truncated. Frame rounding happens only in the compiler, using the scene frame rate.

Each scene compiles independently with global offsets retained in the bundle. Phase 6A still accepts one scene per runner; transition intent is metadata for a future multi-scene renderer. Narration is preserved as a separately timed bundle track because Phase 6A has no narration-audio field.

`assetRef` is only an identifier. The compiler requires explicit bindings for each used character’s `R15Rig` and each scene’s environment root or collider array. It does not search or load GLBs.

## Verification

Run `npx tsc --noEmit` and `TMPDIR=/private/tmp npx tsx scripts/test_phase6b_story_pipeline.ts`. The integration test compiles two scene specs, prepares them with `StoryTimelineRunner`, evaluates forward/reverse/shuffled timestamps, and checks compilation repeatability and both aspect ratios.

Final Phase 6B verification on the feature branch passed TypeScript, all 17 Phase 1–6B regression scripts, and `scripts/demo_phase6b_story_pipeline.ts`. The CLI demo prepared and sampled both compiled scenes through Phase 6A. No Remotion composition render or visual frame inspection was performed; the demo verifies planning, compilation, and runner execution only. Node printed the existing Three.js CommonJS deprecation warning during `tsx` runs; it did not fail tests.
