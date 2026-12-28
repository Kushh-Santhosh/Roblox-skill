# QA report — flower-card.mp4

Measured style score: **56.5 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 11 | 15 | frame-to-frame change median 1.02 vs 9.62; nearly still frames 36 % vs 0 % |
| detail | 17 | 10 | edge density 4.5 % vs 13.6 % |
| arc | 56 | 10 | last third vs first third: brightness x0.96 (target x0.74), warmth x0.94 (target x1.69) |
| colour | 59 | 25 | brightness 0.55, saturation 0.77, hue 0.44 (1 = same spread); mean luma 162 vs 101, warmth 1.34 vs 1.71 |
| pacing | 72 | 15 | shot length mean 1.73 s vs 1.46, median 1.68 vs 1.30; 34 cuts/min vs 40 |
| captions | 86 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 3.7 word changes/s vs 4.6 |
| narration | 88 | 10 | 191 words/min vs 188; pause median 0.42 s vs 0.36 |
| sound | 93 | 5 | silent hold 0.99 s vs 1.08; level just before the stop -28 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **camera** (11): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (17): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **arc** (56): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **colour** (59): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **pacing** (72): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
