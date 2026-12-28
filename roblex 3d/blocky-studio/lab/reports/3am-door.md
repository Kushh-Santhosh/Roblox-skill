# QA Report — 3am-door

**Final score:** **68.8 / 100** (`68.5` measured × 0.7 + `69.5` visual × 0.3) — Video #1 in `lab/scores.csv` (`16.2` points below the `85` goal; `self_improve: true`).

## Timing & Determinism Checks
- `verify_final.py`: `720x960`, `30 fps`, `1503` frames (`50.10 s`), `173 / 173` exact caption switches (`0` frame offset), `33 / 33` exact cut offsets (`0` frame offset), audio `50.11 s` with last sound at `49.02 s` and `1.08 s` silent hold (`-21.8 dBFS` before hard stop).
- Engine determinism (`--concurrency=1` vs `--concurrency=4` on frames `0-2`): byte-for-byte identical.

## Measured Style Table

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| camera | 46 | 15 | frame-to-frame change median 2.20 vs 9.62; nearly still frames 4 % vs 0 % |
| detail | 61 | 10 | edge density 9.7 % vs 13.6 % |
| colour | 64 | 25 | brightness 0.65, saturation 0.80, hue 0.45; mean luma 72 vs 101, warmth 0.92 vs 1.71 |
| arc | 68 | 10 | last third vs first third: brightness x0.73 (target x0.74), warmth x0.67 (target x1.69) |
| narration | 69 | 10 | 215 words/min vs 188; pause median 0.39 s vs 0.36 |
| pacing | 78 | 15 | shot length mean 1.79 s vs 1.46, median 1.58 vs 1.30; 32 cuts/min vs 40 |
| captions | 93 | 10 | centre x 0.500, baseline 0.709, height 0.069, on screen 100 %, 3.4 word changes/s vs 4.6 |
| sound | 100 | 5 | silent hold 1.08 s vs 1.08; level just before stop -22 dBFS |

## Visual Rubric (Independent Review — 69.5 / 100)

*(Visual comparisons made without a local `target_sheet.jpg` file on disk.)*

1. **Character style — 8.0 / 10**: Flat-coloured blocky figures have crisp drawn faces and readable silhouettes, though stiff arm poses cross in front of faces in beats 2 and 14.
2. **World style — 7.5 / 10**: Textured wood floors, framed pictures, lamps, stairs, and dark-house rooms contrast well against the characters, though the grey wallpaper repeats noisily in beats 8–34 and the daytime kitchen in beats 5–6 looks flat.
3. **Framing and shot sizes — 5.5 / 10**: Relies heavily on medium and chest-up shots (15 consecutive medium shots in beats 1–15) with no true wide establishing shots or tight facial close-ups.
4. **Camera angles and height — 7.5 / 10**: Eye-level dialogue and low-angle beat 30 work well, though beats 21–29 and 31–34 repeat very similar straight-on angles.
5. **Camera movement — 6.5 / 10**: Smooth push-ins and whip-pan on beat 2, but later reveals (beats 30–32) lack distinct whip energy or movement variety; median frame-to-frame change measured `2.20` vs `9.62`.
6. **Staging — 6.0 / 10**: Bedroom and dark living room are well furnished, but beats 5–6 stage characters in a flat row against a bare wall and raised arms block faces in beats 2 and 14.
7. **Lighting and colour per scene — 7.0 / 10**: Bedroom lamp vs cyan door light, bright kitchen, and dim dark-house moonlight fit each beat, though beats 30–34 look identically lit to earlier living-room beats.
8. **Effects — 7.0 / 10**: Floating dust motes and cyan doorway glow read cleanly, whereas the bedside lamp in beat 1 creates a blown-out white radial flare beside the protagonist's shoulder.
9. **Captions and faces — 8.0 / 10**: Captions sit cleanly below chins without ever overlapping faces and expressions shift clearly on beats, though beats 25–29 reuse a near-identical worried stare.
10. **Overall — 6.5 / 10**: Communicates the story clearly in the blocky 3D style, held back by repetitive medium framing, arm-blocking/row staging, and flat climax lighting.

## What to Change Next Time

1. **Increase push-in speed and camera dynamism (`make_story.py` `cam()` `push`):** Use `push=0.25–0.32` on medium/wide shots (and `0.06` + `1.1` sideways drift on close-ups) plus more whip-ins/whip-outs on reveals to raise `camera` (`2.20` -> `> 6` frame-to-frame change).
2. **Vary shot sizes and climax angles (`make_story.py`):** Open each new location (`bedroom`, `kitchen`, `darkHouse`) with a true `wide` establishing shot (`dist 20–26`), reserve `close` (`dist 7.5–8.0`) for reactions/punchlines, and use distinct low/side angles in the climax rather than repeating straight-on medium shots.
3. **Eliminate arm-over-face clips and row staging (`make_story.py`):** Avoid `handUpQuick` / `armsUp` on angled close-ups where the forearm crosses the mouth/cheek (beats 2, 14), and stagger `mom`/`dad` depth & yaw instead of lining characters up shoulder-to-shoulder against a bare wall.
4. **Heighten climax lighting contrast (`make_story.py` `DARK_LIGHTS` vs climax override):** Add a dedicated `climax` lighting override (`exposure 0.92`, cooler/dimmer ambient fill + stronger key contrast) on the final reveal so the ending escalates visually instead of matching earlier living-room lighting.
5. **Tame bedroom bedside lamp blowout (`src/engine/sets/houseInterior.ts` `buildBedroom`):** Lower `lampShade` `emissiveIntensity` (`0.75 -> 0.35`) and `lampLight` intensity (`16 -> 7.5`) so the bedside lamp does not trigger a white bloom flare behind the narrator's shoulder. *(Fixed in engine and verified.)*
