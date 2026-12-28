# Quality Standards & Hard-Fail Gates

Unified 100-point QA framework combining `qa_score.py` quantitative weights (`70%` measured + `30%` visual), `storytelling_rules.md` §16, `realism_render_checklist.md`, and `validation/evaluation_checklist.md`.

---

## 1. Quantitative Score Weights (`70%` of Final Score)

| Category | Weight | Target Threshold (Profile A) | Target Threshold (Profile B) |
|---|---|---|---|
| **Color & Warmth Harmony** | `25` | Luma `90–160`, sat `65–155`, zero chalky-grey cast | High warmth amber (`+25..+45`) OR intentional cool rain |
| **Pacing & Cut Rhythm** | `15` | `30–42 cuts/min`, median `1.1–1.6 s` | `16–25 cuts/min`, median `2.0–3.5 s` |
| **Camera Motion & Smoothness** | `15` | Active subtle push-in/drift; zero `>8 m/s` zoom snaps | Weighted `slowSettle`/`cinematicEase`; calm close-ups |
| **Surface & World Detail** | `10` | Textured PBR sets, dressed tables, non-empty frames | Full 2K PBR, shallow bokeh depth, lived-in clutter |
| **Captions & Sync** | `10` | `<= 1` frame drift, auto-clear on `>0.9 s` silences, zero face overlap | Exact color-shift sync, clean bottom margins |
| **Narration & Pause Flow** | `10` | `188–270 WPM`, pauses trimmed `<= 0.22 s` except reveals | `140–190 WPM`, dramatic `0.5–1.0 s` pauses preserved |
| **Brightness / Mood Arc** | `10` | Clear day->dusk->night or tension->warm payoff shift | Distinct emotional act lighting shifts |
| **Audio Finishing & Silence** | `5` | `-14 LUFS`, `-1.0 dBTP`, `0.8–1.2 s` hold on twist endings | `-14 LUFS`, intentional `1.0–2.2 s` resonance tail |

*(Studio graduation bar from `qa-and-learning.md`: **`85 / 100`** combined score.)*

---

## 2. Visual Rubric (`30%` of Final Score — 10 items × 10 pts)

1. **Character Style & Identity:** Consistent cast outfits, authentic R15 silhouette, layered hair (never flat boxes or shifting outfits).
2. **World Craft:** Textured walls/floors, visible sky clouds (`day_quarry`/`sunset_fire`/`rain_seal`/`night_stars`), `360°` border horizon.
3. **Shot Size Variety:** Healthy mix of wide openers, mediums, inserts, OTS, and reserved close-ups.
4. **Camera Angles:** Eye-level empathy, low-angle threats/heroes, high-angle crowds/loneliness.
5. **Camera Movement Quality:** Smooth weighted acceleration/settle; shake reserved strictly for impacts.
6. **Staging & Clearance:** Full, readable frames; zero floating/sinking props; `>= 1.5 m` walking lanes.
7. **Lighting & Mood Match:** Key light motivated by sun/windows/lamps; midnight scenes stay cool blue.
8. **VFX Restraint & Clarity:** Bloom controlled (`threshold 1.42`); smoke/steam never washes out faces; sharp eyes (`motionBlur: off` on tight CUs).
9. **Caption & Expression Synergy:** Expressions shift on stressed words; zero frozen neutral masks; captions never cover eyes/mouths/signs.
10. **Sound-Off Storytelling:** Story reads clearly from start to finish with audio muted.

---

## 3. Hard-Fail Gates (Block Delivery Until Fixed)

An edit plan or rendered reel **FAILS immediately** if any of these occur:
1. Unmotivated **180-degree line-of-action reversal** causing disorienting flip in gaze direction.
2. **Caption covering hero eyes/mouth** or readable handheld sign/note.
3. **Character clipping** through furniture, walls, closed doors, railings, or opposing-lane walkers.
4. **Unrequested music** layered on an `sfx_only` or `untouched_reference` brief.
5. **Inconsistent eye style flashing** (`hollowShock` <-> normal white sclera) on the same character.
6. **Rushed linear zoom** (`wide -> close_up` in `< 0.55 s` without weighted easing).
7. **Fabricated measurements** or missing `[MEASURED]`/`[ESTIMATED]` distinction for unverified claims.
8. **Schema validation failure** (`python3 scripts/validate_skill.py` must return `PASS`).
