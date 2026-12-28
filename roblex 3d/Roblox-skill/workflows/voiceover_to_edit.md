# Workflow: Voiceover & Script to Edit

Primary production workflow for turning a written story script + recorded voiceover (VO) into a fully directed, schema-valid Roblox storytelling edit plan (**Profile A — Fast-Cut** or **Profile B — Cinematic Prestige**).

---

## 1. Prerequisites & Inputs
- Final story script (verbatim dialogue/narration).
- Recorded VO file(s) (`MP3`/`WAV`) — extract word-level timestamps via Whisper / forced alignment before locking cut points.
- Explicit creator audio policy (`sfx_only`, `music_and_sfx`, `untouched_reference`, or `vo_only`).
- Target aspect ratio (`9:16` default; `1:1` for Profile B square homage), FPS (`30`/`60` for Profile A; `24` for Profile B), and character/location list.

---

## 2. Step-by-Step Procedure

### Step 1 — Beat Segmentation & Conflict Extraction
1. Identify:
   - **Central Hook / Rule** (`0–3 s`, must be immediately visible as a physical action).
   - **Protagonist & Visual Signature** (silhouette, wardrobe, hair, prop).
   - **Proof Beat(s)** (show 2–3 escalating world examples — *"show, don't just tell"*).
   - **Escalation & Turning Point** (where the rule breaks, threatens, or reveals irony).
   - **Climax & Payoff / Cliffhanger** (emotional hug, twist line, or `PART 2` breath).
2. Force a **visual location or framing shift every `2–4` lines** (and a camera cut every `1.17–1.83 s` in Profile A, `2.0–3.33 s` in Profile B).

### Step 2 — Word-Timestamp Alignment & Pacing Lock
1. Map every sentence and stressed keyword to its exact VO start/end timestamp (`s`).
2. Flag **missing VO lines** (compare script vs transcript verbatim — never invent audio or silently drop plot beats).
3. Detect natural breaths & twist pauses:
   - If silence `> 0.90 s`, schedule subtitle auto-clear `0.45–0.53 s` after the preceding word ends.
   - Insert `silence_prep` (`0.5–1.0 s`) before emotional reveals, whispers, or tragic confessions.

### Step 3 — Act-Level Color, Lighting & Audio Curve
1. Design a coherent `colorArc` in the timeline JSON (e.g., `daylight` -> `golden_hour` -> `overcast_rain` -> `midnight_cool_blue` -> `memory_gold` or `danger_red`).
2. If `sfx_only`: establish scene continuity using `-12` to `-14 dB` world ambience beds (`rain_light`, `fire`, `crowd_panic`) that fade cleanly into silent emotional pauses.
3. If `music_and_sfx`: pick one cohesive track ducked to `-16` to `-20 dB` under VO.

### Step 4 — Shot Selection & Physical Verb Blocking
For each beat, select a shot from [analysis/shot_library.md](../analysis/shot_library.md):
1. Write a **concrete physical verb** (`"drops letter"`, `"slams locker"`, `"shield flares open"`), never static states (`"stands thinking"`).
2. Assign `shotType`, `cameraAngle`, `cameraMove`, `easing`, `fovDeg`, `distanceM`, `lightingMood`, and `lineOfActionSide` (`A`/`B`/`neutral`/`intentional_cross`).
3. Alternate wide/establishing -> medium action -> close-up reaction -> macro insert so consecutive cuts change framing scale cleanly.
4. Use **weighted easing** (`cinematicEase`, `slowSettle`, `smootherstep`) when scaling from `wide` to `close_up` — never abrupt linear zooms.

### Step 5 — Character Acting, Facial Expressions & VFX Layers
Add entries to `animations[]`:
- Base locomotion & upper-body actions (explicit `mask`: `full_body`, `upper_body`, `arms_only`, `head_only`, `legs_only`).
- Facial expressions (`face`), lip-sync (`lip_sync`), and hair secondary motion (`hair_secondary`) — keep eye style consistent across the entire reel.
- Physics trajectories & VFX (`vfx` — bloom sparks, cracks, portal glow, smoke) triggered strictly on narrative peaks.

### Step 6 — Subtitles & Precision SFX Placement
1. Select subtitle preset from [presets/subtitle_presets.md](../presets/subtitle_presets.md):
   - Profile A: `studio_bold_center` (`52% Y`, `#FFD84A` highlight; nudge to `79% Y` during center-screen prop reveals) or `natural_lowercase_low` (`66–71% Y`).
   - Profile B: `prestige_color_shift` (`84–90% Y`, `#FFFFFF` -> `#FF3B30` -> `#4B8BFF`).
2. Add SFX decisions following the **6 Golden Laws** in [references/audio_design.md](../references/audio_design.md):
   - Rotate pop variants on hook appearances (`-6` to `-9 dB`).
   - Lead motion cuts with `whoosh_quick` / `whoosh_short` at `cutTime - 0.12 s`.
   - Anchor risers using `start = revealTime - riserLength`.
   - Maintain `>= 0.18 s` air between non-ambience SFX hits.

### Step 7 — Emit JSON Timeline & Validate
1. Produce the full narrative breakdown + fenced JSON block matching [schemas/timeline.schema.json](../schemas/timeline.schema.json).
2. Run [workflows/quality_control.md](quality_control.md) and `python3 scripts/validate_skill.py`.

---

## 3. Outputs Produced
- Narrative act breakdown with exact VO anchors & color arc.
- Complete shot, animation, VFX, subtitle, and SFX schedule.
- Schema-valid JSON timeline ready for Three.js + Remotion / Blender / NLE execution.
