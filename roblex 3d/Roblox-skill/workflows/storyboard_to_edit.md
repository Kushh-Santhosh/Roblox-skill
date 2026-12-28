# Workflow: Storyboard & 3D Animation to Edit

Strict execution workflow when the creator supplies a detailed storyboard (PDF, frames, panel table, or Figma export) alongside 3D character animations or Blender/Three.js scenes.

---

## 1. Golden Rule: Fidelity + Cinematic Enhancement
- **Strictly honor every explicit storyboard directive** (character actions, props, locations, blocking, named camera angles, scene sequence).
- **Never discard or contradict** an explicit storyboard beat to force a generic preset.
- Apply editing intelligence rules to **fill unstated gaps**: pacing rhythm, eased camera motion, framing headroom, 180-degree continuity, eye/face readability, DoF, lighting mood, subtitle safe-zones, and SFX sync.

---

## 2. Step-by-Step Procedure

### Step 1 — Parse & Normalize Storyboard Panels
1. Extract panel ID, scene number, location, active characters, props, explicit camera angle, stated action, dialogue/VO line, and emotional beat.
2. Flag **ambiguities or missing assets** upfront (e.g., missing exported `.fig` boards, unspecified lighting time-of-day, missing VO line) rather than inventing details silently.
3. Verify multi-scene progression (e.g., if creator requests scene-by-scene approval: lock Scene 1 -> QA -> approve -> Scene 2 -> ... -> merge).

### Step 2 — Set, Asset & Scale Verification (Pre-Render Gate)
Before locking final camera paths:
- Confirm real-world proportions (cars larger than characters, doors taller than rigs, room ceilings high enough for cranes/wide shots).
- Confirm textured PBR surfaces on walls, floors, furniture, rocks, and hero props (zero flat unlit plastic planes).
- Confirm indoor lighting originates plausibly from lamps/windows/practical fixtures (no unmotivated orange rays or crushed pitch-black silhouettes).
- Lock **character identity continuity** (hair silhouette, outfit, height, consistent eye rig style across all scenes).

### Step 3 — Aspect-Safe Framing Adaptation
Translate storyboard frames cleanly into target aspect ratio (`9:16`, `3:4`, `1:1`, or `16:9`):
- **Indoor cramped rooms:** Pull camera further back (`distanceM` wider or slightly higher `fovDeg` within `40–58°`) so **all 3 key elements** (e.g., hero, threat, prop/window) read simultaneously without limbs clipping out of frame.
- **Crowd / reaction beats:** Place camera behind protagonist (`ots_left`/`ots_right` or wide rear angle) so both protagonist silhouette and laughing/pointing NPCs are legible.
- **Power / reveal moments:** Move wide enough to appreciate full aura glow, shadows, ground cracks, or elevation change.

### Step 4 — Camera Choreography & Motion Smoothing
1. Convert static panels into living cinema:
   - Never leave a dialogue or action shot frozen unless intentionally using `static_emotional_cu`.
   - Use `slow_push_in` / `controlled_push_in` with `cinematicEase` or `slowSettle` (`3–5 s` feel for prestige reveals, zero snappy linear zooms).
   - Enable subtle `BokehPass` DoF on `close_up` / `medium_close_up` (`dofMaxBlur <= 0.006`); keep `motionBlur: off` on tight dialogue.
2. Audit **180-degree line-of-action continuity** across every adjacent shot pair. Label deliberate flips explicitly as `lineOfActionSide: "intentional_cross"` with justification.

### Step 5 — Character Action Fidelity & Physics Grounding
1. Verify physical contact verbs actually occur on screen:
   - Walking forward (not sliding backwards or running in place).
   - Holding/lifting props visibly (hands aligned to grip offset, visible object weight).
   - Disappearing/invisible effects hide mesh cleanly rather than leaving floating shadows.
   - Impact/fall/ragdoll motion obeys grounded contact (no floor clipping or floating feet).
2. Add hair secondary motion (`hair_secondary`) and facial lip-sync/expression curves (`facial_expression`, `lip_sync`).

### Step 6 — Visual Review, Revision Loop & Merge
1. Render or preview contact frames / scene-wise clips (portrait `9:16` and landscape `16:9` when validating reusable rigs).
2. Check every frame against [references/quality_standards.md](../references/quality_standards.md).
3. Apply creator revision notes cleanly per scene before merging final sequence with master audio (`-14 LUFS`, `-1.0 dBTP`) and word-level subtitles.

---

## 3. Outputs Produced
- Normalized scene-by-scene shot plan preserving 100% of storyboard directives.
- Pre-render asset/lighting/scale audit checklist.
- Schema-valid JSON timeline conforming to [schemas/timeline.schema.json](../schemas/timeline.schema.json).
