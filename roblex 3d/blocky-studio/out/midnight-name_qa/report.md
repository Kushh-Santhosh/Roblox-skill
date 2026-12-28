# QA report — midnight-name.mp4

Measured style score: **67.3 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| arc | 38 | 10 | last third vs first third: brightness x1.05 (target x0.74), warmth x0.63 (target x1.69) |
| camera | 59 | 15 | frame-to-frame change median 2.85 vs 9.62; nearly still frames 3 % vs 0 % |
| detail | 60 | 10 | edge density 8.7 % vs 13.6 % |
| colour | 66 | 25 | brightness 0.74, saturation 0.75, hue 0.49 (1 = same spread); mean luma 83 vs 101, warmth 1.14 vs 1.71 |
| narration | 71 | 10 | 214 words/min vs 188; pause median 0.38 s vs 0.36 |
| pacing | 77 | 15 | shot length mean 1.50 s vs 1.46, median 1.43 vs 1.30; 39 cuts/min vs 40 |
| captions | 86 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.073 vs 0.068, on screen 100 % vs 100 %, 3.6 word changes/s vs 4.6 |
| sound | 98 | 5 | silent hold 1.05 s vs 1.08; level just before the stop -25 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **arc** (38): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **camera** (59): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (60): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **colour** (66): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **narration** (71): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **pacing** (77): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
