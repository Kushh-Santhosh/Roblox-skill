# QA report — under-the-bed.mp4

Measured style score: **56.4 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| detail | 8 | 10 | edge density 3.6 % vs 13.6 % |
| camera | 17 | 15 | frame-to-frame change median 1.52 vs 9.62; nearly still frames 29 % vs 0 % |
| colour | 60 | 25 | brightness 0.74, saturation 0.67, hue 0.39 (1 = same spread); mean luma 133 vs 101, warmth 1.30 vs 1.71 |
| narration | 61 | 10 | 218 words/min vs 188; pause median 0.42 s vs 0.36 |
| arc | 68 | 10 | last third vs first third: brightness x0.87 (target x0.74), warmth x1.05 (target x1.69) |
| pacing | 76 | 15 | shot length mean 1.37 s vs 1.46, median 1.40 vs 1.30; 42 cuts/min vs 40 |
| captions | 91 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 4.5 word changes/s vs 4.6 |
| sound | 93 | 5 | silent hold 1.00 s vs 1.08; level just before the stop -31 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **detail** (8): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **camera** (17): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **colour** (60): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **narration** (61): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **arc** (68): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **pacing** (76): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
