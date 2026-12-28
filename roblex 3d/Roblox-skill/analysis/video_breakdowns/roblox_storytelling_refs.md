# Video Breakdowns — Primary Roblox Storytelling References (`REF_01`–`REF_09`)

All numbers below are **`[MEASURED]`** directly via OpenCV frame-difference/HSV analysis (`6 fps` sampling, Bhattacharyya threshold `0.34`, `minGap 0.30 s`, `meanDiff > 14.0`) and `ffmpeg` PCM audio decoding (`16 kHz` mono, `50 ms` RMS windows).

---

## 1. Master Quantitative Table

| ID | Short Name | Res / FPS | Dur (`s`) | Shots | Cuts/min | Min / Med / Mean / P90 / Max (`s`) | Luma | Sat | Warmth (`R-B`) | Motion | RMS (`dBFS`) | P95 (`dBFS`) | Peak (`dBFS`) | End Silence (`s`) |
|---|---|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `REF_01` | A Stairway Rises | `720×960` / `60` | `120.17` | `64` | `32.0` | `0.33 / 1.50 / 1.88 / 4.47 / 8.83` | `140.8` | `103.9` | `+14.6` | `29.20` | `-13.59` | `-9.62` | `0.00` | `0.01` |
| `REF_02` | Anything You DROP | `480×854` / `30` | `35.30` | `23` | `39.1` | `0.33 / 1.33 / 1.53 / 2.33 / 5.00` | `137.5` | `53.8` | `+2.6` | `32.31` | `-17.29` | `-13.24` | `-1.23` | `0.01` |
| `REF_03` | Midnight Radio Tower | `720×960` / `60` | `118.70` | `59` | `29.8` | `0.33 / 1.17 / 2.01 / 4.13 / 10.83` | `87.3` | `96.2` | `-11.6` | `30.31` | `-13.93` | `-9.75` | `0.00` | `0.02` |
| `REF_04` | Superpowers Transfer | `720×1280` / `60` | `149.12` | `106` | `42.7` | `0.33 / 1.33 / 1.41 / 2.33 / 5.17` | `106.7` | `154.6` | `+3.6` | `17.88` | `-20.08` | `-15.97` | `-0.51` | `0.04` |
| `REF_05` | Whatever You Touch | `720×1280` / `60` | `41.90` | `28` | `40.1` | `0.33 / 1.33 / 1.50 / 2.38 / 3.83` | `122.1` | `76.4` | `+22.5` | `33.30` | `-19.32` | `-15.10` | `-2.76` | `0.01` |
| `REF_06` | Don't Cross Blue Line | `480×640` / `30` | `119.00` | `49` | `24.7` | `0.33 / 1.83 / 2.43 / 5.40 / 8.83` | `136.5` | `101.4` | `-24.8` | `22.17` | `-13.63` | `-9.18` | `0.00` | `0.03` |
| `REF_07` | Animal Powers Stone | `480×640` / `30` | `105.50` | `36` | `20.5` | `0.33 / 2.17 / 2.93 / 6.08 / 8.50` | `117.7` | `74.8` | `-0.8` | `30.01` | `-14.47` | `-10.27` | `0.00` | `0.02` |
| `REF_08` | Video 001 Ref (`ref_video`) | `720×1280` / `30` | `119.70` | `73` | `36.6` | `0.20 / 1.17 / 1.64 / 2.93 / 7.67` | `159.9` | `95.6` | `+17.1` | `18.21` | `-17.54` | `-11.99` | `-0.46` | `0.02` |
| `REF_09` | Boxing Drama ("10 Seconds") | `720×720` / `24` | `158.00` | `44` | `16.7` | `0.33 / 3.33 / 3.59 / 5.33 / 17.00` | `112.0` | `144.1` | `+42.0` | `16.14` | `-17.38` | `-12.66` | `-1.04` | `2.22` |

---

## 2. Key Editorial Takeaways Per Video

- **`REF_01` (A Stairway Rises):** Iconic **memory-ghost golden transparency** (`54–66 s`, `98 s`) separates flashbacks instantaneously from snowy daylight/sunset reality; hook opens with directional blur mid-motion; `natural_lowercase_low` captions; ending returns cleanly to the shoreline with reflective water.
- **`REF_02` (Anything You DROP):** Ultra-tight `35.3 s` punchy pacing (`39.1 cuts/min`, `1.33 s` median); `top_anchor_emphasis` phrase captions (`"who needs it MOST"`, `"Drop an UMBRELLA"`); bright daylight street -> warm interior twist -> missing-person poster insert (`32.1 s`).
- **`REF_03` (Midnight Radio Tower):** Masterclass in **scale contrast & cool mood** (`R-B -11.6`, `luma 87.3`) using towering overhead crowd shots (`10.8 s`, `54.0 s`, `107.9 s`), aurora sky payoff (`97.1 s`), and longest climactic hold (`10.83 s`).
- **`REF_04` (Superpowers Transfer):** Fastest cutting in entire Roblox corpus (`42.7 cuts/min`, `106` shots, `1.33 s` median) paired with highest saturation (`154.6`); vibrant primary costumes pop cleanly over urban night/day backdrops.
- **`REF_05` (Whatever You Touch):** Best short-form **superpower cold-open blueprint** (`40.1 cuts/min`, `1.33 s` median, `max hold 3.83 s`); rapid macro prop inserts (`compass`, `desk`, `coffee`) paired with warm golden daylight (`R-B +22.5`).
- **`REF_06` (Don't Cross Blue Line):** Underwater/coastal palette (`R-B -24.8`) with big storm/splash VFX (`43.3–54.1 s`), expressive wide eyes, and dynamic vertical camera angles looking up from underwater (`108.2 s`).
- **`REF_07` (Animal Powers Stone):** Slower `20.5 cuts/min` adventure pace (`2.17 s` median) proving vertical cliff-scaling & rain weather storytelling (`47.9–86.3 s`) can sustain retention through scale shifts (`extreme_wide` aerial -> tight face struggle).
- **`REF_08` (Video 001 Ref):** High-brightness heartwarming arc (`luma 159.9`, `36.6 cuts/min`, `1.17 s` median); `PART 1` badge at `0.0 s`, expressive anime eyes, legible overhead signs (`"UP HERE, LOUD BOY!"`, `"I'M RIGHT HERE"`), scattered floor notes payoff.
- **`REF_09` (Cinematic Boxing):** Defines **Profile B**. `24 fps`, `16.7 cuts/min`, `3.33 s` median, `6` intentional audio pauses >= `350 ms`, `2.22 s` silent tail, rich amber tungsten (`R-B +42.0`), shallow bokeh ring lights, micro-details (iron slug insert, leather glove crease, sweat-spray impact), and **emotion-shifted bottom caption glow** (red/orange tension -> blue grief -> `PART 2` black card).
