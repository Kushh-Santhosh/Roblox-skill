# QA report — blue-mug.mp4

Measured style score: **56.5 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 6 | 15 | frame-to-frame change median 0.61 vs 9.62; nearly still frames 48 % vs 0 % |
| detail | 12 | 10 | edge density 3.8 % vs 13.6 % |
| arc | 44 | 10 | last third vs first third: brightness x1.18 (target x0.74), warmth x1.29 (target x1.69) |
| colour | 63 | 25 | brightness 0.73, saturation 0.76, hue 0.40 (1 = same spread); mean luma 124 vs 101, warmth 1.19 vs 1.71 |
| pacing | 80 | 15 | shot length mean 1.37 s vs 1.46, median 1.17 vs 1.30; 43 cuts/min vs 40 |
| narration | 88 | 10 | 199 words/min vs 188; pause median 0.37 s vs 0.36 |
| captions | 88 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 4.1 word changes/s vs 4.6 |
| sound | 93 | 5 | silent hold 0.99 s vs 1.08; level just before the stop -33 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **camera** (6): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (12): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **arc** (44): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **colour** (63): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **pacing** (80): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
