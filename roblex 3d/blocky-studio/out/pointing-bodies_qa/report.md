# QA report — pointing-bodies.mp4

Measured style score: **56.6 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 4 | 15 | frame-to-frame change median 0.48 vs 9.62; nearly still frames 61 % vs 0 % |
| detail | 11 | 10 | edge density 3.9 % vs 13.6 % |
| arc | 62 | 10 | last third vs first third: brightness x0.73 (target x0.74), warmth x0.45 (target x1.69) |
| colour | 64 | 25 | brightness 0.72, saturation 0.73, hue 0.46 (1 = same spread); mean luma 67 vs 101, warmth 1.68 vs 1.71 |
| narration | 76 | 10 | 209 words/min vs 188; pause median 0.38 s vs 0.36 |
| pacing | 78 | 15 | shot length mean 1.66 s vs 1.46, median 1.37 vs 1.30; 36 cuts/min vs 40 |
| captions | 86 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 3.4 word changes/s vs 4.6 |
| sound | 98 | 5 | silent hold 1.05 s vs 1.08; level just before the stop -21 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **camera** (4): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (11): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **arc** (62): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **colour** (64): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **narration** (76): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **pacing** (78): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
