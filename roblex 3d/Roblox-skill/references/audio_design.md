# Audio Design & Mixing Rules

Evidence-based sound placement, loudness hierarchy, and SFX taxonomy extracted from `[MEASURED]` telemetry across `REF_01`–`REF_26`, `AUD_01`, `06_AUDIO/Sound Effects/usage.md`, and `storytelling_rules.md` §17.

---

## 1. Measured Reference Loudness Targets

| Category | Mean RMS `[MEASURED]` | P95 Level `[MEASURED]` | True Peak `[MEASURED]` | Trailing Silent Hold `[MEASURED]` |
|---|---|---|---|---|
| **Profile A (`REF_01`–`REF_08`)** | `-13.59` to `-20.08 dBFS` | `-9.18` to `-15.97 dBFS` | `0.00` to `-2.76 dBFS` | `0.01 – 0.04 s` |
| **Profile B (`REF_09`)** | `-17.38 dBFS` | `-12.66 dBFS` | `-1.04 dBFS` | `2.22 s` (`PART 2` breath) |
| **Profile C (`REF_10`–`REF_26`)** | `-14.58` to `-17.07 dBFS` | `-7.85` to `-11.94 dBFS` | `-0.55` to `-1.12 dBFS` | `0.00 – 0.83 s` |
| **Sample Audio (`AUD_01`)** | `-20.06 dBFS` | `-15.94 dBFS` | `-0.43 dBFS` | `0.04 s` |
| **Studio Master Target** | **`-14 LUFS` integrated** | — | **`-1.0 dBTP` ceiling** | `0.8–1.2 s` (dramatic) / `0.02 s` (loop) |

*(Studio `qa_score.py` target for twist endings: `silent_hold ~1.08 s`, level just before hard stop `-22` to `-25 dBFS`.)*

---

## 2. Audio Policy Precedence (Always Ask/Respect)

1. **`untouched_reference`:** Copy source audio sample-for-sample (`0 dB` boost, zero added SFX/music). Proven by `soulmate-stops-r7` (`99/100` sound score).
2. **`sfx_only`:** Zero background music. Maintain continuity using ducked world ambience (`-12` to `-14 dB`), crisp punctuation SFX, synced Foley, and intentional silences.
3. **`music_and_sfx`:** One cohesive music track from frame 0 ducked cleanly under VO (`musicVolume ~0.12` linear / `-16` to `-18 dB` relative to VO), plus SFX layered cleanly.
4. **`vo_only`:** Clean dialogue normalization only; no beds or hits.

---

## 3. Volume Hierarchy (Relative to Active Voiceover @ `0 dB`)

| Track / Element | Relative Level | Notes |
|---|---|---|
| **Primary Voiceover (VO) / Hero Dialogue** | `0 dB` (anchor, peak `-3` to `-1 dBFS`) | Always intelligible; compress lightly (`3:1`) |
| **Impact Foley / Major Reveals** | `-3` to `-6 dB` | `thunder`, `hit`, `break`, `extra_hit`, `riser_burst` peak |
| **Punctuation Pops / Clicks / UI** | `-6` to `-9 dB` | Rotate variants; never repeat same pop twice in a row |
| **Subtle Chimes / Soft Emotional Accents** | `-9` to `-12 dB` | `bell_pop`, `pop_soft` after hugs or reveals |
| **World Ambience Bed (SFX-only mode)** | `-12` to `-14 dB` | `rain_light`, `fire`, `crowd_panic`, distant rumble |
| **Background Music Bed** | `-16` to `-20 dB` (`~0.12` linear) | Duck `-3 dB` further during whispers |

---

## 4. Creator-Labeled SFX Placement Rules (6 Golden Laws)

1. **Hook & Fast Montage Punctuation (`0–18 s`):** Anchor varied pops (`pop`, `pop_b`, `pop_c`, `pop_soft`, `pop_soft_in`, `bell_pop`) or `whoosh_short` directly on the appearance frame of each power, item, or label. Rotate variants so consecutive hits never sound identical.
2. **Directional Whooshes Lead Motion:** Trigger `whoosh_quick` (`0.23 s`), `whoosh_air` (`0.97 s`), or `whoosh-1..3` **`0.12 s` before** whip-pans or rapid location cuts. Place `transition` (`0.77 s`) on hard location/time changes.
3. **Risers MUST End on the Reveal Frame:** Set `start = revealTime - riserLength`:
   - `riser` (`1.84 s`): standard cut/reveal anticipation.
   - `riser_burst` (`2.31 s`): build culminating in impact or energy blast.
   - `riser_fear` (`7.15 s`): dread build trimmed to `2.0–3.5 s` (or full `7.15 s`) before threat/disaster.
4. **Minimum Spacing (`0.18 s` Air Rule):** If two non-ambience SFX fall within `0.18 s`, keep only the narratively stronger sound to avoid muddy transients.
5. **Intentional Silence Before Emotional Beats:** Fade/cut loud crowd, rain, or disaster tails **`0.5–1.0 s` before** whispered dialogue, crying realizations, or emotional hugs. Replace with soft room tone + one gentle `-10 dB` chime after the hug lands.
6. **Subtle Utility Beds:** Place `clock_tick` (`2.98 s`), `loading_soft` (`1.03 s`), and `loading_anim` (`3.81 s`) `-4 dB` to `-8 dB` underneath countdowns, drawings, or transformations.

*(Complete 28-sound catalogue mapped in [presets/audio_presets.md](../presets/audio_presets.md); public-domain CC0 assets preserved in `extra-sounds/`.)*
