# Storoblox Studio (`three_studio/`) — Claude Code Project Rules

Always read and follow [AGENTS.md](./AGENTS.md) and [ENGINE_GUIDE.md](./ENGINE_GUIDE.md) before modifying files, building scenes, or rendering compositions.

Summary of hard rules:
- Use this repo's existing Phases 1–5F engine (`src/envColliders.ts`, `src/physicsRig.ts`, `src/objectPhysics.ts`, `src/characterPhysics.ts`, `src/ragdollRig.ts`, `src/animation/{core,locomotion,actions,emotions,facial,interactions,camera,directing,composition,continuity}/`) + `src/realismEngine.ts` + assets in `public/v2/`.
- Never alter `Video001`–`Video005`, `src/video005Director.ts`, `src/realismEngine.ts`, existing GLBs, or existing Phase demos.
- Never put `plaza`, `floor`, `ground`, `wall`, `sofa`, or `stair` inside parent `THREE.Group` container names (`userData.physicsRole` belongs on leaf meshes).
- Render via Remotion with `--gl=angle`, inspect extracted frames visually across the full timeline, and verify determinism (`npx tsc --noEmit`, `scripts/test_phase1_physics.ts` through `scripts/test_phase5f_continuity.ts`, and SHA-256 matching repeated stills).
