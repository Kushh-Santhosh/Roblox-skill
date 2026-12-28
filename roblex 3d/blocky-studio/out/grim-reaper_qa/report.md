# QA report — grim-reaper.mp4

Measured style score: **60.2 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 7 | 15 | frame-to-frame change median 0.67 vs 9.62; nearly still frames 44 % vs 0 % |
| detail | 30 | 10 | edge density 4.6 % vs 13.6 % |
| colour | 63 | 25 | brightness 0.74, saturation 0.72, hue 0.43 (1 = same spread); mean luma 93 vs 101, warmth 2.19 vs 1.71 |
| arc | 71 | 10 | last third vs first third: brightness x1.01 (target x0.74), warmth x1.74 (target x1.69) |
| pacing | 79 | 15 | shot length mean 1.76 s vs 1.46, median 1.70 vs 1.30; 33 cuts/min vs 40 |
| narration | 81 | 10 | 177 words/min vs 188; pause median 0.42 s vs 0.36 |
| captions | 83 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.076 vs 0.068, on screen 100 % vs 100 %, 3.9 word changes/s vs 4.6 |
| sound | 98 | 5 | silent hold 1.06 s vs 1.08; level just before the stop -10 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **camera** (7): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (30): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **colour** (63): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **arc** (71): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **pacing** (79): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
- **narration** (81): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **captions** (83): Check Captions.tsx tuning (baseline, size) and that no frame after the first word is without a caption.
