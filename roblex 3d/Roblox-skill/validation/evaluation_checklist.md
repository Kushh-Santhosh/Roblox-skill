# 25-Point Editing Quality Evaluation Checklist

Repeatable QA scorecard used by [workflows/quality_control.md](../workflows/quality_control.md) across all 3 style profiles (`PROFILE_A_FAST_CUT`, `PROFILE_B_CINEMATIC`, `PROFILE_C_KINETIC_HYBRID`).

Scoring: `1` = Pass · `0` = Fail. Total score `/ 25`.

---

## Hard-Fail Gates (Any `0` = Mandatory Revise)
- [ ] **HF-1 Schema Validity:** JSON timeline strictly matches `schemas/timeline.schema.json` (valid enums, monotonic shots, zero out-of-bounds timestamps).
- [ ] **HF-2 Audio Policy Compliance:** Zero unrequested music in `sfx_only` or `untouched_reference` mode.
- [ ] **HF-3 180-Degree Continuity:** Adjacent interaction shots maintain `lineOfActionSide` unless explicitly marked `intentional_cross`.
- [ ] **HF-4 Face & Eye Readability:** Zero captions cover hero eyes/mouth; eye rig style stays uniform across all shots.
- [ ] **HF-5 Evidence Integrity:** `[MEASURED]` vs `[ESTIMATED]` tags used honestly; zero fabricated stats for missing sources.

---

## 25-Point Scored Rubric

### A. Pacing & Retention (`5 pts`)
1. Hook (`0–3 s`) opens mid-action with an immediately legible visual premise.
2. Overall `cuts/min` sits inside the selected profile band (A: `30–43`, B: `16–25`, C: `25–42`).
3. Median shot length matches profile target (A: `1.17–1.83 s`, B: `2.0–3.33 s`, C: `1.33–2.33 s`).
4. Visual location or framing scale refreshes every `2–4` lines (no stagnant dead stretches).
5. Ending tail matches intent (`0.01–0.04 s` loop vs `0.8–2.22 s` dramatic breath/twist).

### B. Cinematography & Framing (`5 pts`)
6. Every shot states a concrete physical verb (`"drops"`, `"pulls"`, `"shields"`).
7. Consecutive cuts vary framing scale (`wide` -> `medium` -> `close_up` / `insert`).
8. Indoor cramped scenes stay wide enough to frame hero + threat + exit cleanly.
9. Camera scaling moves (`wide -> CU`) use weighted easing (`cinematicEase` / `slowSettle` / `smootherstep`), never abrupt linear jumps.
10. Aspect-ratio headroom & camera heights (`low_angle` dominance, `eye_level` empathy, `high_angle` vulnerability) are intentional.

### C. Character Acting, Lighting & Visual Polish (`5 pts`)
11. Characters move naturally (forward walks, grounded contact, visible prop grip).
12. Secondary hair motion and facial expression layers support emotional peaks.
13. Lighting originates from believable fixtures (lamps/windows/sun), avoiding flat unmotivated wash or crushed darkness.
14. Act-level `colorArc` shifts luminance/warmth purposefully across the narrative.
15. VFX & motion graphics stay clean (max `1` primary overlay at once, realistic cracked geometry, controlled bloom).

### D. Typography & Safe Zones (`5 pts`)
16. Subtitle preset matches target profile (`studio_bold_center` / `natural_lowercase_low` / `top_anchor_emphasis` / `prestige_color_shift` / `editorial_mixed_serif`).
17. Safe margins respected (`>= 8%` side padding, `10%–90%` vertical safe band).
18. Center captions nudge to `79% Y` during center-screen prop/letter inserts.
19. Max `1` keyword highlighted per phrase and max `2` font families paired per video.
20. Captions auto-clear `0.45–0.53 s` after spoken word ends whenever silence exceeds `0.90 s`.

### E. Audio Design & SFX Sync (`5 pts`)
21. Target master loudness specified (`-14 LUFS`, `-1.0 dBTP` ceiling) with clear track hierarchy (`VO 0 dB`, impacts `-3 to -6 dB`, pops `-6 to -9 dB`, ambience `-12 to -14 dB`, music `-16 to -20 dB`).
22. Hook/montage pops rotate variants (`pop_soft_in`, `pop_c`, `pop_b`, `pop_soft`, `bell_pop`) with zero identical back-to-back repeats.
23. Directional whooshes lead cuts/whip-pans by **`-0.12 s`**.
24. Risers end strictly on their reveal frame (`start = revealTime - length`).
25. Non-ambience SFX maintain `>= 0.18 s` spacing AND emotional beats receive `0.5–1.0 s` pre-reveal silence.

---

## Verdict Thresholds
- **23–25 / 25** (all HF gates pass): **SHIP**
- **19–22 / 25** (all HF gates pass): **PASS w/ POLISH**
- **`< 19 / 25` OR any HF gate fails:** **REVISE**
