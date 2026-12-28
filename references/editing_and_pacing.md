# Editing and Pacing Rules

Quantitative rhythm and cut-timing rules derived directly from `[MEASURED]` telemetry across `REF_01`–`REF_26` and `blocky-studio/lab/target/profile.json`.

---

## 1. Measured Pacing Bands by Style Profile

| Metric | Profile A: Fast-Cut (`REF_01`–`REF_08`) `[MEASURED]` | Profile B: Cinematic (`REF_09`) `[MEASURED]` | Profile C: Kinetic Hybrid (`REF_10`–`REF_26`) `[MEASURED]` |
|---|---|---|---|
| **Cuts per minute** | `20.5 – 42.7` (core sweet spot: `30 – 41`) | `16.7` (target band: `16 – 25`) | `22.5 – 43.1` (median `~29.9`) |
| **Median shot duration** | `1.17 – 2.17 s` (target: `1.2 – 1.5 s`) | `3.33 s` (target: `2.2 – 3.5 s`) | `1.33 – 2.33 s` (target: `1.5 – 2.0 s`) |
| **Mean shot duration** | `1.41 – 2.93 s` | `3.59 s` | `1.39 – 2.67 s` |
| **90th percentile hold** | `2.33 – 6.08 s` | `5.33 s` | `2.67 – 5.42 s` |
| **Max single hold** | `3.83 – 10.83 s` (ending/payoff only) | `17.0 s` (extended dramatic beat) | `3.5 – 8.0 s` |
| **Typical narration pace** | `188 – 270 WPM` (`3.8 – 5.0 words/s`) `[MEASURED]` | `140 – 190 WPM` `[ESTIMATED]` | `165 – 220 WPM` `[ESTIMATED]` |
| **Audio pauses >= 350 ms** | `0 – 1` per reel (tightly trimmed) | `6` per 158 s (dramatic breaths) | `0 – 1` per 30–56 s reel |
| **Trailing silent hold** | `0.01 – 0.04 s` (hard loop) OR `1.05 s` (twist finish) | `2.22 s` (`PART 2` resonance) | `0.00 – 0.83 s` |

*(Target profile benchmark from `blocky-studio/lab/target/profile.json`: `40.2 cuts/min`, `1.46 s` mean, `1.30 s` median, `188 WPM`, `1.08 s` silent hold.)*

---

## 2. Phrase-Level Cutting vs Sentence Cutting

- **Fast-cut stories (Profile A):** Cut on **clauses / stressed nouns** (~every 4 words), not whole sentences. A 3-second spoken line should receive `2–3` distinct shots (e.g., wide action -> close reaction -> macro prop insert).
- **Cinematic drama (Profile B):** Cut on **emotional shifts and speaker turns**, allowing reactions and micro-expressions to land before cutting away (`2.2–4.0 s`).
- **Editorial hybrid (Profile C):** Maintain a **visual refresh every `1.3–2.3 s`** even on continuous A-roll by alternating tight punch-in crops, graphic plates, B-roll cutaways, or animated text reveals.

---

## 3. Opening 3-Second Hook Rule

- **0.0–1.0 s:** Deliver motion, stakes, or a striking visual anomaly immediately (no fade-from-black on Profile A; brief directional blur settle allowed, as seen in `REF_01`, `REF_02`, `REF_05`).
- **0.0–3.0 s:** Place `2–3` visual changes showing the rule **on a character**, never an empty establishing street.
- **Exception (Profile B):** A haunting `1.5–2.5 s` macro object shot paired with voiceover hook (e.g., gloved hand hitting canvas in `REF_09`) is allowed when paired with immediate atmospheric tension and particle drift.

---

## 4. Rhythm Modulation (Preventing Mid-Video Fatigue)

1. **List / Rule-of-Three acceleration:** Tighten shot duration step-by-step (`1.6 s -> 1.1 s -> 0.8 s`) and tighten camera framing (`medium -> mcu -> cu`) across a three-item list.
2. **Place-change cadence:** Visit a new distinct location every `2–4` lines (`~8–12 s`) in 45–120 s stories. First shot in a new location must be wider (`wide` or `full`).
3. **Deliberate slowdown before climax/twist:** Drop cut rate briefly (`2.0–3.5 s` held shot) right before the decisive turning point or whisper line — contrast makes the climax hit twice as hard.
4. **Ending deceleration:** On 60–150 s stories (`REF_03`, `REF_08`, `REF_09`), slow the final `15–20 s` to longer emotional holds so the resolution or cliffhanger lingers.

---

## 5. Dead-Air & Pause Policy

- **Profile A/C:** Trim silence gaps longer than `0.15–0.22 s` between routine narration lines (keep `>= 0.18 s` between competing SFX hits).
- **Profile B & Emotional Reveals:** Preserve `0.5–1.0 s` intentional silence before critical whispers, realizations, or `PART 2` cards.
- **Never cut off words mid-phoneme**; pad tail cuts by `+0.04 s` to `+0.08 s` with clean crossfades (`10–30 ms`) when tightening VO.
