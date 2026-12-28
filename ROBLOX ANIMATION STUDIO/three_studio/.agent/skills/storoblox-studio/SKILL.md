---
name: storoblox-studio
description: >-
  Self-contained Three.js + Remotion + Rapier Roblox 3D storytelling reel engine inside three_studio/.
  Handles script-to-video world building, VO alignment, Blender GLB cast reuse, 12-point PBR/sky realism,
  deterministic 60Hz Rapier physics (Phases 1-3), modular R15 animation & interaction (Phases 4A-4F),
  cinematic camera, intelligent directing, composition, collision avoidance & continuity (Phases 5A-5F), word-by-word captions, and visual QA.
---

# Storoblox Studio Workflow

Read [AGENTS.md](../../../AGENTS.md) and [ENGINE_GUIDE.md](../../../ENGINE_GUIDE.md) at the repository root and follow every rule there when creating a reel or upgrading the engine.

Quick Checklist when user gives a **script (+ VO / storyboard)**:
1. Audit reusable assets in `public/v2/{chars,faces,hdr,tex,props,town}`.
2. Stitch VO & align word timestamps (`public/transcript_words_<id>.json`, `prepare_reel005_audio.py` pattern; no extra music/SFX unless asked).
3. Stage new characters/sets and preview stills (`--gl=angle`) cleanly.
4. Assemble world with all 12 `src/realismEngine.ts` realism rules, 60 Hz Rapier bake (`createScenePhysicsBake`), Phase 4A-4F procedural layers, Phase 5A-5F directing/composition/continuity (`9:16` & `16:9`), and centered `top: 52%` `#FFD84A` captions.
5. Render (`npx remotion render ... --gl=angle`), inspect extracted timeline frames visually, and verify `npx tsc --noEmit` + `scripts/test_phase1_physics.ts`..`scripts/test_phase5f_continuity.ts` + SHA-256 still determinism.
