# Storoblox Studio — Mandatory Agent Instructions

When working anywhere inside this folder (`three_studio`), you **MUST** read [ENGINE_GUIDE.md](./ENGINE_GUIDE.md) before writing code, creating worlds, or rendering videos.

## Default Autonomous Behavior on Script + VO Input
When the user supplies a story script (and optional storyboard / VO audio clips), execute the full studio workflow automatically without asking them to re-explain rules:

1. **Inspect & Reuse Existing Engine + Assets First:**
   - Characters, facial sheets, HDR cloudy skies, 2K PBR textures, props, and town GLBs live in `public/v2/{chars,faces,hdr,tex,props,town}`.
   - Use **Rapier 60 Hz deterministic physics** (`src/envColliders.ts`, `src/physicsRig.ts`, `src/objectPhysics.ts`, `src/characterPhysics.ts`, `src/ragdollRig.ts`), **Phase 4A–4F modular animation & interaction** (`src/animation/{core,locomotion,actions,emotions,facial,interactions}/`), **Phase 5A–5F cinematic camera, directing, composition, collision avoidance & spatial continuity** (`src/animation/{camera,directing,composition,continuity}/`), and the **12-point Realism Engine** (`src/realismEngine.ts`).
2. **Stage-Gated Production Flow:**
   - Align VO & generate word timestamps (`scripts/prepare_reel005_audio.py` pattern; **NO extra background music or unwanted SFX** unless requested).
   - Build / preview new cast or world sets as still PNGs if creating a new story world, wait for confirmation if asked, then animate and render (`720x1280` 9:16 default, `1280x720` 16:9 when requested, `30 fps`, `--gl=angle`).
3. **Strict Non-Negotiables:**
   - **Never modify** `Video001`–`Video005`, `src/video005Director.ts`, `src/realismEngine.ts`, existing GLBs, or existing Phase demos.
   - **100% determinism**: zero `Math.random()` or accumulated `deltaTime` during evaluation.
   - **Collider naming rule**: never name container `THREE.Group`s with `plaza`, `floor`, `ground`, `wall`, `sofa`, or `stair` — tag leaf meshes with `userData.physicsRole` only.
   - **Zero overlaps & clean sightlines**: one-way NPC lanes (`>= 1.5m` Z / `>= 8m` X separation), `>= 1.5m–2.0m` MC clearance, nothing blocking camera-to-subject sightlines.
   - **Captions**: centered vertically at `top: 52%`, word-by-word bold uppercase white with dark outline and `#FFD84A` highlight keywords (`Video005Composition.tsx` style).
   - **Visual QA before delivery**: extract full-timeline frames from rendered MP4s and inspect them visually plus run `npx tsc --noEmit`, `scripts/test_phase*.ts`, and SHA-256 still determinism checks.
4. Preserve existing completed `Phase 1`–`Phase 5F` modules strictly additive and opt-in unless explicitly instructed otherwise.
