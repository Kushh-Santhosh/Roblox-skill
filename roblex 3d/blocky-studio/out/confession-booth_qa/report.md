# QA report — confession-booth.mp4

Measured style score: **53.8 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 14 | 15 | frame-to-frame change median 1.06 vs 9.62; nearly still frames 36 % vs 0 % |
| detail | 22 | 10 | edge density 4.0 % vs 13.6 % |
| arc | 52 | 10 | last third vs first third: brightness x0.64 (target x0.74), warmth x0.41 (target x1.69) |
| colour | 55 | 25 | brightness 0.63, saturation 0.54, hue 0.46 (1 = same spread); mean luma 58 vs 101, warmth 2.86 vs 1.71 |
| narration | 60 | 10 | 164 words/min vs 188; pause median 0.48 s vs 0.36 |
| pacing | 78 | 15 | shot length mean 1.67 s vs 1.46, median 1.57 vs 1.30; 35 cuts/min vs 40 |
| captions | 83 | 10 | centre x 0.499 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 2.7 word changes/s vs 4.6 |
| sound | 93 | 5 | silent hold 1.00 s vs 1.08; level just before the stop -24 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **camera** (14): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (22): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **arc** (52): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **colour** (55): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **narration** (60): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **pacing** (78): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
- **captions** (83): Check Captions.tsx tuning (baseline, size) and that no frame after the first word is without a caption.
