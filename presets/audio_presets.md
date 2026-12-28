# Audio & SFX Presets

Complete **28-sound production library specification** derived from creator-labeled SFX usage notes (`[STUDIO_ARCHIVE]/06_AUDIO/Sound Effects/usage.md`), empirical audio telemetry across `REF_01`–`REF_26` + `AUD_01`, and the preserved CC0 WAV bundle in `extra-sounds/`.

---

## 1. Mixing & Loudness Presets

| Profile / Mode | `audioPolicy` | Master Loudness | True Peak | VO Anchor | Ambience Bed | Music Bed | Trailing Tail |
|---|---|---|---|---|---|---|---|
| **Profile A — SFX-Only Story** | `sfx_only` | `-14 LUFS` | `-1.0 dBTP` | `0 dB` | `-12` to `-14 dB` | Off | `0.02 s` (loop) / `1.08 s` (twist) |
| **Profile A — Music + SFX** | `music_and_sfx` | `-14 LUFS` | `-1.0 dBTP` | `0 dB` | `-14` to `-16 dB` | `-16` to `-18 dB` (`~0.12` lin) | `0.02–0.04 s` |
| **Profile B — Cinematic Prestige** | `music_and_sfx` | `-14 LUFS` | `-1.0 dBTP` | `0 dB` | `-12` to `-15 dB` | `-15` to `-18 dB` (duck `-3 dB` whisper) | `1.5–2.22 s` (`PART 2` breath) |
| **Profile C — Kinetic Hybrid** | `music_and_sfx` | `-14 LUFS` | `-1.0 dBTP` | `0 dB` | Off / room tone `-28 dB` | `-18` to `-22 dB` | `0.15–0.50 s` |
| **Untouched Reference Audio** | `untouched_reference` | Copy source | Copy source | `0 dB` (untouched) | Off | Off | Exact source length |

---

## 2. Complete 28-Sound SFX Catalogue

*(All durations below come directly from the creator's sound-effect taxonomy in `06_AUDIO/Sound Effects/usage.md` `[MEASURED]`.)*

### Part A — 18 Creator-Labeled Punctuation, Motion & Tension SFX

| # | Sound Label | Length (`s`) | Default Gain (vs VO) | Timing / Placement Rule |
|---|---|---|---|---|
| 1 | `whoosh_air` | `0.97` | `-6` to `-9 dB` | Soft atmospheric sweep; start `-0.25 s` before wide reveal or slow dissolve |
| 2 | `bell_pop` | `0.86` | `-8` to `-12 dB` | Warm chime/pop for love, kindness, healing, positive superpower reveal, or post-hug settle |
| 3 | `loading_soft` | `1.03` | `-8` to `-10 dB` | Subtle power charge, UI prompt appearance, or gentle glowing meter fill |
| 4 | `pop_soft_in` | `0.17` | `-6` to `-9 dB` | Soft entrance pop for graphic cards, cutouts, text tags (rotate w/ `pop_soft`, `pop_c`) |
| 5 | `camera_shutter` | `0.64` | `-6` to `-8 dB` | Photo album reveal, flashback freeze-frame, screenshot proof card |
| 6 | `riser` | `1.84` | `-5` to `-8 dB` | Standard reveal anticipation — **anchor `start = revealTime - 1.84`** |
| 7 | `riser_fear` | `7.15` | `-5` to `-9 dB` | Dread/horror build; trim to `2.0–3.5 s` (or full `7.15 s`) ending **exactly** on monster/threat frame |
| 8 | `whoosh_quick` | `0.23` | `-5` to `-8 dB` | Fast whip-pan, swipe, or rapid location cut — **start at `cutTime - 0.12 s`** |
| 9 | `clock_tick` | `2.98` | `-6` to `-10 dB` | Countdown tension, waiting beat, aging/time-freeze sequence |
| 10 | `pop_soft` | `0.12` | `-6` to `-9 dB` | Clean minimal pop for secondary label/bullet/icon (rotate variants!) |
| 11 | `loading_anim` | `3.81` | `-6` to `-10 dB` | Extended charging bar, drawing animation, transformation sequence |
| 12 | `money` | `0.83` | `-6` to `-9 dB` | Wealth, reward, score counter, transaction/price punchline |
| 13 | `pop_b` | `0.76` | `-6` to `-9 dB` | Heavier bouncy pop for hero rule card or hook item reveal |
| 14 | `click` | `0.19` | `-6` to `-9 dB` | Crisp button tap, UI toggle, door latch, or light switch |
| 15 | `whoosh_short` | `0.15` | `-5` to `-8 dB` | Tight micro-whoosh for teleport cut, fast caption slide, or quick arm swipe |
| 16 | `riser_burst` | `2.31` | `-4` to `-7 dB` | High-energy build climaxing into explosion/power blast — **anchor `start = peakTime - 2.31`** |
| 17 | `pop_c` | `0.23` | `-6` to `-9 dB` | Mid-bright pop variant for rotating rapid hook montages |
| 18 | `transition` | `0.77` | `-5` to `-8 dB` | Hard location shift, act break, or `dip_to_black` time jump |

### Part B — 10 World-Ambience & Foley SFX

| # | Sound Label | Length (`s`) | Default Gain (vs VO) | Timing / Placement Rule |
|---|---|---|---|---|
| 19 | `pop` | `0.50` | `-6` to `-9 dB` | Classic bubble/item pop; rotate with `pop_b`, `pop_c`, `pop_soft` |
| 20 | `drip` | `0.47` | `-10` to `-14 dB` | Wet cave/basement ambience, tears, leaking faucet tension |
| 21 | `thunder` | `4.00` | `-3` to `-6 dB` | Storm reveal, dramatic betrayal line, lightning strike impact |
| 22 | `splash` | `2.00` | `-5` to `-8 dB` | Puddle impact, jumping into water, spilled liquid |
| 23 | `rain_light` | `30.00` | `-12` to `-14 dB` | Continuous melancholic outdoor bed; fade `0.5–1.0 s` before quiet whisper |
| 24 | `rain_heavy` | `30.00` | `-11` to `-13 dB` | Urgent storm chase / grief climax bed; duck `-3 dB` under tight dialogue |
| 25 | `fire` | `30.00` | `-12` to `-15 dB` | Burning building, fireplace warmth, ember aura bed |
| 26 | `crowd_panic` | `11.73` | `-10` to `-14 dB` | Disaster evacuation, monster stampede; cut cleanly before hero calm silence |
| 27 | `crowd_cheer` | `5.13` | `-8` to `-12 dB` | Ceremony power award, victory relief, stadium hype |
| 28 | `hiss` | `3.00` | `-7` to `-10 dB` | Dark smoke, monster breath, steam, toxic gas, villain warning |

---

## 3. Bundled CC0 Extra Sounds (`extra-sounds/`)
This repository preserves 20 ready-to-use WAV files (`break.wav`, `camera.wav`, `click.wav`, `crowd_cheer.wav`, `crowd_panic.wav`, `drip.wav`, `drop.wav`, `fire.wav`, `hiss.wav`, `hit.wav`, `pop.wav`, `rain_heavy.wav`, `rain_light.wav`, `snap.wav`, `splash.wav`, `thunder.wav`, `ting.wav`, `whoosh-1.wav`, `whoosh-2.wav`, `whoosh-3.wav`) plus `credits.json` from the original repository upload. Verify license details in [extra-sounds/credits.json](../extra-sounds/credits.json) before redistribution.

---

## 4. Placement Math Checklist
- **No back-to-back identical pops:** Cycle `pop_soft_in -> pop_c -> pop_soft -> pop_b -> pop`.
- **Whoosh lead:** `whooshStart = cutTime - 0.12`.
- **Riser end-lock:** `riserStart = revealTime - riserDuration`.
- **Minimum spacing:** `>= 0.18 s` between non-ambience hits.
- **Pre-reveal silence:** Insert `silence_prep` (`0.5–1.0 s`) cutting loud ambience tails before whispered dialogue or emotional hugs.
