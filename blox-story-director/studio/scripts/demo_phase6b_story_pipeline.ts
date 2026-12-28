import * as THREE from "three";
import { bindR15Rig } from "../src/characterAnim";
import { StoryTimelineRunner } from "../src/storyReelOrchestrator";
import { FixtureInterpretationProvider, approveAndCanonicalize, compileStoryPlan, interpretStory, phase6BInterpretationFixture, phase6BStoryInput, planActingAndCamera, planStory, type StoryRuntimeBindings } from "../src/story";

function makeRig(id: string) {
  const root = new THREE.Group(); root.name = `${id}_root`;
  const pelvis = new THREE.Group(); pelvis.name = `${id}_Pelvis`; root.add(pelvis);
  for (const suffix of ["_TorsoJ", "_HeadJ", "_Shoulder_L", "_Shoulder_R", "_Elbow_L", "_Elbow_R", "_Hand_L", "_Hand_R", "_Hip_L", "_Hip_R", "_Knee_L", "_Knee_R"]) { const joint = new THREE.Group(); joint.name = `${id}${suffix}`; pelvis.add(joint); }
  return bindR15Rig(root);
}

async function main() {
  const interpreted = await interpretStory(phase6BStoryInput, new FixtureInterpretationProvider(phase6BInterpretationFixture));
  if (!interpreted.draft) throw new Error(JSON.stringify(interpreted.diagnostics));
  const canonical = approveAndCanonicalize(phase6BStoryInput, interpreted.draft, { approved: true, approvedBy: "demo-reviewer", revision: "demo-approved-1" });
  if (!canonical.story) throw new Error(JSON.stringify(canonical.diagnostics));
  const planned = planStory(canonical.story);
  if (!planned.plan) throw new Error(JSON.stringify(planned.diagnostics));
  const acted = planActingAndCamera(planned.plan);
  if (!acted.plan) throw new Error(JSON.stringify(acted.diagnostics));
  const bindings: StoryRuntimeBindings = {
    characters: Object.fromEntries(canonical.story.characters.map((c, i) => [c.id, { rig: makeRig(c.id), assetRef: `fixture/${c.id}`, startPos: [i - 1, 0, 0] as [number, number, number] }])),
    scenes: Object.fromEntries(acted.plan.scenes.map((s) => [s.id, { environmentRef: `fixture/${s.id}`, colliders: [] }])),
  };
  const result = compileStoryPlan(acted.plan, bindings);
  if (!result.bundle) throw new Error(JSON.stringify(result.diagnostics));
  console.log(JSON.stringify({ story: result.bundle.storyId, characters: canonical.story.characters.map((c) => c.canonicalName), scenes: result.bundle.segments.map((s) => ({ id: s.sceneId, globalStart: s.globalStart, globalEnd: s.globalEnd, frameRate: s.spec.frameRate, aspect: s.spec.aspect, dialogueCount: s.spec.dialogue?.length, actionCount: s.spec.actionEvents?.length })), transitions: result.bundle.transitions, narration: result.bundle.narration.length }, null, 2));
  for (const segment of result.bundle.segments) {
    const runner = await StoryTimelineRunner.prepare(segment.spec);
    console.log(`Phase 6A sample ${segment.sceneId}:`, runner.evaluateAt(0).frame, "frames; actors:", Object.keys(runner.evaluateAt(0).actors).join(", "));
    runner.dispose();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
