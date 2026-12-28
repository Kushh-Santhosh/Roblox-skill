# QA Report — midnight-name

**Final score:** **68.1 / 100** (`67.3` measured × 0.7 + `70.0` visual × 0.3) — Video #3 in `lab/scores.csv` (`history: 3am-door 68.8, 3am-door-r2 72.0, midnight-name 68.1`; `16.9` points below `85`, `self_improve: true`).

## Timing & Determinism Checks
- `verify_final.py`: `720x1280` (9:16), `30 fps`, `2569` frames (`85.63 s`), `300 / 300` exact caption switches (`0` frame offset), `63 / 63` exact cut offsets (`0` frame offset), audio `85.65 s` (`no music`, `62` SFX, child-pitched brother dialogue lines) with last sound at `84.58 s` and `1.05 s` silent hold (`-23.2 dBFS` before hard stop).
- Engine determinism (`--concurrency=1` vs `--concurrency=4` on frames `1368-1370`): byte-for-byte identical (`DETERMINISM_OK`).

## Measured Style Table

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| arc | 38 | 10 | last third vs first third: brightness x1.05 (target x0.74), warmth x0.63 (target x1.69) |
| camera | 59 | 15 | frame-to-frame change median 2.85 vs 9.62; nearly still frames 3 % vs 0 % |
| detail | 60 | 10 | edge density 8.7 % vs 13.6 % |
| colour | 66 | 25 | brightness 0.74, saturation 0.75, hue 0.49; mean luma 83 vs 101, warmth 1.14 vs 1.71 |
| narration | 71 | 10 | 214 words/min vs 188; pause median 0.38 s vs 0.36 |
| pacing | 77 | 15 | shot length mean 1.50 s vs 1.46, median 1.43 vs 1.30; 39 cuts/min vs 40 |
| captions | 86 | 10 | centre x 0.500, baseline 0.709, height 0.073, on screen 100 %, 3.6 word changes/s vs 4.6 |
| sound | 98 | 5 | silent hold 1.05 s vs 1.08; level just before stop -25 dBFS |

## Visual Rubric (Independent Review — 70.0 / 100)

*(Visual comparisons made without a local `target_sheet.jpg` file on disk.)*

1. **Character style — 7.5 / 10**: Crisp blocky figures and scary pale-grey grinning stranger (`scarySmile`), though `brother` scale looks fairly close to adults in distant shots and minor arm/torso clipping appears on parents (beats 17–19).
2. **World style — 8.0 / 10**: Brick/wallpaper textures and atmospheric haze contrast cleanly against avatars, though opening street relies on uniform blue-shirt crowd rows.
3. **Framing and shot sizes — 7.0 / 10**: Good 9:16 mix of `12:01` clock/candle inserts and medium shots, though beats 41–56 stay too long in similar medium two-shots.
4. **Camera angles and height — 6.5 / 10**: Eye level for people and elevated staircase angle work, but threat beats (25–28, 35–38, 48, 50) stayed at eye level instead of low-angle looking up.
5. **Camera movement — 7.5 / 10**: Smooth push-ins and shock shakes read cleanly, though bedroom beats 41–56 repeat similar push-ins.
6. **Staging — 6.0 / 10**: Birthday cake and `12:01` bedroom setups read clearly, but the breakfast table was bare (beats 59–64) and in-hand photo/phone props weren't visible in hand (beats 21–22, 33–34).
7. **Lighting and colour per scene — 8.0 / 10**: Lights-out, warm candle flashback, and morning daylight contrast well, though opening midnight street looked warm-orange rather than cool midnight blue.
8. **Effects — 6.0 / 10**: Candle flame and `UNKNOWN SENDER` phone card read crisply, while the final `"MEMORY / TWO BROTHERS FOREVER"` card lacked an illustration of the two children.
9. **Captions and faces — 7.0 / 10**: Captions never cover a face and shock expressions hit cleanly, though beat 60 ("crying") had a dry face without tears (`crying` expression added to engine afterwards).
10. **Overall — 6.5 / 10**: Strong pacing, lighting transitions, and story clarity; held back by bare breakfast staging, text-only photo card, and eye-level threat framing.

## What to Change Next Time

1. **Illustrate photo `screenCard` props and dress table surfaces (`make_story.py` `props` / `vfx`):** Always add plates/cups/mugs via `props` on breakfast/dining tables, and include blocky character silhouettes inside photo `screenCard` panels instead of text-only boxes.
2. **Frame threat reveals from low angles (`make_story.py`):** Place camera `y` around `2.2–3.0` looking up (`ty ~ 4.6–5.0`) on monster/stranger/creepy-figure beats instead of flat eye level.
3. **Use `crying` expression for tearful beats (`src/engine/avatar/faces.ts`):** Use the newly added `crying` expression (blue teardrops + worried brows) whenever a character is crying. *(Built into engine.)*
4. **Match midnight opening sky to cool midnight blue (`make_story.py` `STREET_NIGHT`):** Avoid warm maroon/orange sunset hues when narration specifies "midnight"; use cool night-blue sky/key (`#182848` / `#c8dcff`).
5. **Vary angles across multi-beat bedroom dialogue (`make_story.py`):** Alternate over-the-shoulder, tight single close-up, and low/high reaction angles every 2–3 beats instead of holding one medium two-shot setup for 15+ seconds.
