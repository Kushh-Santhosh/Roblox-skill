# Workflow: Raw Footage to Final Edit

Step-by-step workflow for editing live talking-head footage, screen recordings, gameplay captures, or raw 3D renders into a retention-optimized vertical or landscape video (primarily **Profile C — Kinetic Editorial Hybrid** or **Profile A** cutdowns).

---

## 1. Prerequisites & Inputs
- Raw footage clips (A-roll, B-roll, screen captures, or 3D renders).
- Optional music track, SFX pack, and brand font pairing (max `2` font families).
- Target duration, aspect ratio (`9:16` default), frame rate (`30 fps` default), and audio policy (`music_and_sfx`, `sfx_only`, `vo_only`, or `untouched_reference`).

---

## 2. Step-by-Step Procedure

### Step 1 — Ingest, Select & Dead-Air Audit
1. Transcribe spoken audio with word-level timestamps.
2. Mark **A-roll hero takes** (clean delivery, best eye contact, minimal mic rustle) vs **B-roll/proof clips** vs **bad takes/stumbles**.
3. Trim all filler pauses, false starts, and mouth-clicks. Preserve only deliberate rhetorical pauses (`0.35–0.8 s` before a punchline or twist).
4. Normalize A-roll speech toward `0 dB` anchor level (master target `-14 LUFS` integrated, `-1.0 dBTP` ceiling).

### Step 2 — Structural Spine & Style Selection
1. Map footage into beats:
   - **Hook (`0–3 s`):** Immediate visual proof or curiosity gap; open with bold overlay or action mid-motion.
   - **Context / Proof (`3–20 s`):** Rapid alternation of A-roll + illustrative proof cutouts/B-roll.
   - **Escalation / Mechanism (`20–45 s`):** Diagrams, grid collages, UI cards, counters, or side-by-side comparisons.
   - **Payoff / Call-to-Action (final `5–8 s`):** Return to clean hero A-roll or final summary plate.
2. Lock style profile: usually `PROFILE_C_KINETIC_HYBRID` (`25–42 cuts/min`, visual refresh every `1.0–2.0 s`).

### Step 3 — Visual Pacing & J/L-Cut Assembly
1. Lay the tightened A-roll spine first.
2. Cover jump cuts using one of three invisible disguises:
   - **Scale Punch (`100% -> 112–118%`)** synced to an emphatic phrase (`easeOut` or crisp cut).
   - **B-Roll / Graphic Plate Cutaway** (using **J-cut**: B-roll audio starts `0.15–0.30 s` early, or **L-cut**: A-roll voice carries over emerging visual proof).
   - **Cutout / Card Pop-in** over neutral matte backdrop or split-screen frame.
3. Verify no visual state sits unchanged longer than `2.5 s` (unless holding an emotional reaction or readable chart).

### Step 4 — Motion Graphics & Mixed-Font Subtitles
1. Apply [presets/subtitle_presets.md](../presets/subtitle_presets.md) — `editorial_mixed_serif` for Profile C (small tracked sans lead-in + oversized italic serif/bold caps keyword at `46–62% Y`).
2. Limit overlays to `1` concept per beat: a floating icon, masked subject cutout, counter badge, or storyboard split-card (never stack 3+ competing widgets simultaneously).
3. Respect safe margins (`>= 8%` left/right, `>= 10%` top, `<= 90%` bottom) and zero overlap over eyes/mouth.

### Step 5 — Color Matching & Lighting Balance
1. Match exposure and white balance across all A-roll angles before applying creative grade.
2. Aim for warm-neutral editorial skin tones (`R − B +15 to +30`) against slightly desaturated or matte-darkened backgrounds so typography pops cleanly (`>= 4.5:1` contrast).
3. Desaturate or tint B-roll flashbacks/archival clips subtly if contrasting past vs present.

### Step 6 — Audio Finishing & SFX Layering
1. Place directional whooshes (`whoosh_quick` / `whoosh_short`) **`0.12 s` before** whip/slide transitions.
2. Add subtle rotated punctuation pops (`pop_soft`, `pop_soft_in`, `click`) at `-6` to `-9 dB` when graphic cards/cutouts land.
3. If `music_and_sfx`, duck bed `-16` to `-20 dB` under voiceover; fade cleanly on ending or hold `0.5 s` tail.

### Step 7 — Emit Timeline & Run QC
1. Output a structured JSON timeline conforming to [schemas/timeline.schema.json](../schemas/timeline.schema.json).
2. Run [workflows/quality_control.md](quality_control.md) and `python3 scripts/validate_skill.py` before final delivery.

---

## 3. Outputs Produced
- Tightened A-roll/B-roll beat map with J/L-cut notes.
- Selected typography, motion-graphics, and audio presets.
- Schema-valid JSON timeline plan ready for Remotion, DaVinci Resolve, Premiere Pro, or CapCut assembly.
