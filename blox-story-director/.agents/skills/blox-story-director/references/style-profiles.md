# Style Profiles (`references/style-profiles.md`)

> Foundation: `base/` `Roblox-skill` (26 reference videos / 1,199 screenshots) + `presets/*.md`. Always tag numbers `[MEASURED]` (from actual analysis) or `[ESTIMATED]` (projected/reconstructed). Never fabricate stats for unseen sources.

## Profile Comparison Matrix `[MEASURED]`

| Dimension | `PROFILE_A_FAST_CUT` (Default Shorts) | `PROFILE_B_CINEMATIC` (Prestige / Drama / Epic) | `PROFILE_C_KINETIC_HYBRID` (Editorial / Explainer) |
|---|---|---|---|
| **Best for** | Town rules, superpowers, comedy, mystery hooks | Deep drama, grief, duels, multi-act films, epic/myth arcs | Split-screen essays, talking heads, graphic breakdowns |
| **Cuts / min** | `30–43` | `16–25` | `25–42` |
| **Median shot** | `1.17–1.83 s` (bar: `1.4–2.6 s`) | `2.0–3.33 s` | `1.33–2.33 s` |
| **Max hold** | `<= 2.5 s` (payoff exception `<= 3.0 s`) | `2–5 s` deliberate emotional hold | Refresh every `1–2 s` |
| **FPS** | `30` or `60` | `24` (filmic cadence) | `30` |
| **Voice pace** | `3.5–4.7 wps` (no pause `> 0.8 s`) | `3.0–3.8 wps` (controlled dramatic breath) | `3.3–4.2 wps` |
| **Camera easing** | Snappy push-in / whip pan / impact shake | Weighted `slowSettle` / `cinematicEase`, shallow DoF on inserts | Locked/gentle zoom + graphic plates |
| **Subtitles** | Bold uppercase `1–3` words, `#FFD84A` keyword (`52% Y`, or `71.5% Y` nudge) | Minimalist bottom-safe single word (`#FFFFFF`, `#FF3B30` tension, `#4B8BFF` grief) | Mixed-font hierarchy (muted sans + bold keyword) |
| **Colour & mood** | Bright day → dusk → night arc; mean luma `0.34–0.63` (`87–160/255`) | Amber warmth (`R-B +42`) vs cold rain/noir; rich sat | Editorial warm neutral (`R-B +15 to +30`) |
| **Ending tail** | `0.01–0.04 s` seamless loop OR crisp final question | `0.8–2.22 s` dramatic breath | Clean summary card |
| **Audio policy** | Default **`sfx_only`** (`D1`); `music_and_sfx` only after GATE 1 YES | Default **`sfx_only`** (`D1`); `music_and_sfx` only after GATE 1 YES | Default **`sfx_only`** (`D1`) |

## Preset Selection Rules
- **Camera presets:** `hero_low`, `medium_player`, `push_in_tension`, `ots_dialogue`, `cu_reaction`, `insert_prop`, `crane_reveal`, `whip_transition`.
- **Transition presets:** crisp phrase cut (default), match-on-action, whip pan / smash cut (Profile A), dip-to-black / gentle dissolve (Profile B & act breaks — see [DECISIONS.md](../DECISIONS.md) `D7`).
- **Colour-arc presets:** `bright_to_dusk`, `golden_epic`, `cold_mystery_to_dawn`, `editorial_neutral`.
- **Auto-selector:** Town rule / twist / humour / superpower → **A**. Emotional / epic / duel / Ramayana chapter → **B** (or A/B hybrid for 9:16 retention). Explainer / listicle / comparison → **C**.

## Phase 4.5 — Profile B `"prestige-drama"` Preset
- **Default trigger:** Mood is drama, grief, fighting, or family (Profile A remains default for town-rule and comedy shorts).
- **Specs:** `24 fps` · formats **`1:1` (`1080x1080`)**, `9:16`, or `16:9` · **`16–25` cuts/min** · median shot **`2.0–4.0 s`** (`2–5 s` emotional holds) · mean brightness **`0.27–0.45`** (soft filmic roll-off, lifted shadows, mild vignette, light grain).
- **Look chain:** `pmndrs/postprocessing` + `n8ao` AO + 1 LUT per colour world + bokeh DoF on nearest eye + motion blur on punches/fast moves + `"prestige-rounded"` captions (`78% Y` on `1:1`/`16:9`, `72% Y` on `9:16`).
