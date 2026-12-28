# QA report — 3am-door.mp4

Measured style score: **69.8 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| detail | 55 | 10 | edge density 8.8 % vs 13.6 % |
| camera | 58 | 15 | frame-to-frame change median 3.23 vs 9.62; nearly still frames 2 % vs 0 % |
| colour | 64 | 25 | brightness 0.64, saturation 0.84, hue 0.44 (1 = same spread); mean luma 69 vs 101, warmth 0.88 vs 1.71 |
| arc | 65 | 10 | last third vs first third: brightness x0.72 (target x0.74), warmth x0.61 (target x1.69) |
| narration | 69 | 10 | 215 words/min vs 188; pause median 0.39 s vs 0.36 |
| pacing | 79 | 15 | shot length mean 1.73 s vs 1.46, median 1.57 vs 1.30; 34 cuts/min vs 40 |
| captions | 93 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.069 vs 0.068, on screen 100 % vs 100 %, 3.4 word changes/s vs 4.6 |
| sound | 100 | 5 | silent hold 1.08 s vs 1.08; level just before the stop -22 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **detail** (55): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **camera** (58): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **colour** (64): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **arc** (65): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **narration** (69): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **pacing** (79): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
