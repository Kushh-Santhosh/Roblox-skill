# QA report — soulmate-stops.mp4

Measured style score: **50.5 / 100** (statistics only; the visual review is added separately).

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| narration | 0 | 10 | 86 words/min vs 188; pause median 0.72 s vs 0.36 |
| camera | 11 | 15 | frame-to-frame change median 0.89 vs 9.62; nearly still frames 30 % vs 0 % |
| detail | 27 | 10 | edge density 4.9 % vs 13.6 % |
| captions | 54 | 10 | centre x 0.500 vs 0.500, baseline 0.709 vs 0.709, height 0.091 vs 0.068, on screen 64 % vs 100 %, 3.3 word changes/s vs 4.6 |
| colour | 68 | 25 | brightness 0.77, saturation 0.80, hue 0.45 (1 = same spread); mean luma 122 vs 101, warmth 1.22 vs 1.71 |
| arc | 69 | 10 | last third vs first third: brightness x0.84 (target x0.74), warmth x1.00 (target x1.69) |
| pacing | 80 | 15 | shot length mean 1.83 s vs 1.46, median 1.38 vs 1.30; 32 cuts/min vs 40 |
| sound | 99 | 5 | silent hold 1.09 s vs 1.08; level just before the stop -24 dBFS (a hard stop is above -40) |

## Where to improve (weakest first)

- **narration** (0): Ask the narrator for the target pace (about 188 words per minute) with short pauses.
- **camera** (11): Too many still frames = shots without a push-in: give every shot a creep-in. Too much motion = moves too fast or shake too long.
- **detail** (27): Too little edge density = surfaces too plain or shots too wide and empty: add crowds, props, relief materials. Too much = textures too contrasty.
- **captions** (54): Check Captions.tsx tuning (baseline, size) and that no frame after the first word is without a caption.
- **colour** (68): Compare the storyboard with the target sheet look by look. Adjust the looks used (lookOverrides or the preset): exposure and fill for brightness, grade saturation, sky and fog colour for hue.
- **arc** (69): The target goes from bright and cool to dark and warm. Order the looks that way: day, then dusk, then night.
- **pacing** (80): Change where shots start: one per sentence, extra cuts on clause starts and punchline words; long shots only in the big event.
