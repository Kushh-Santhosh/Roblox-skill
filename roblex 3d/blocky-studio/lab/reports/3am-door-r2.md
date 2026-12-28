# QA Report — 3am-door (Round 2)

**Final score:** **72.0 / 100** (`69.8` measured × 0.7 + `77.0` visual × 0.3) — Video #2 in `lab/scores.csv` (`+3.2` vs `3am-door` `68.8`; `13.0` points below `85`, `self_improve: true`).

## Changes Applied in Round 2
- **Consistent natural eyes:** Removed all `hollowShock` expressions (`PAIR` updated too) so characters' eyes stay consistent white-sclera eyes instead of flashing solid black and back.
- **Stronger camera motion & climax contrast:** Raised `cam()` default `push` to `0.28`, added whip-ins on key reveals, furnished `kitchen` with background table/chairs, staggered `mom`/`dad` depth, added `climax` lighting override (`exposure 0.92`, darker `hemi`, higher contrast), and toned down bedroom lamp flare + grey wall blotchiness in `src/engine/sets/houseInterior.ts`.
- **Verification:** `verify_final.py` `173 / 173` exact caption switches (`0` frame offset), `33 / 33` exact cut offsets (`0` frame offset), `1.08 s` silent hold; determinism check (`--concurrency=1` vs `--concurrency=4` on frames `0-2`) identical.

## Measured Style Table

| Category | Score | Weight | This video vs target |
|---|---|---|---|
| detail | 55 | 10 | edge density 8.8 % vs 13.6 % |
| camera | 58 | 15 | frame-to-frame change median 3.23 vs 9.62; nearly still frames 2 % vs 0 % |
| colour | 64 | 25 | brightness 0.64, saturation 0.84, hue 0.44; mean luma 69 vs 101, warmth 0.88 vs 1.71 |
| arc | 65 | 10 | last third vs first third: brightness x0.72 (target x0.74), warmth x0.61 (target x1.69) |
| narration | 69 | 10 | 215 words/min vs 188; pause median 0.39 s vs 0.36 |
| pacing | 79 | 15 | shot length mean 1.73 s vs 1.46, median 1.57 vs 1.30; 34 cuts/min vs 40 |
| captions | 93 | 10 | centre x 0.500, baseline 0.709, height 0.069, on screen 100 %, 3.4 word changes/s vs 4.6 |
| sound | 100 | 5 | silent hold 1.08 s vs 1.08; level just before stop -22 dBFS |

## Visual Rubric (Independent Review — 77.0 / 100)

*(Visual comparisons made without a local `target_sheet.jpg` file on disk.)*

1. **Character style — 8.5 / 10**: Flat-coloured avatars with crisp drawn faces and readable silhouettes stand out cleanly, with minor stiffness in raised-arm poses (beats 3, 16, 22).
2. **World style — 8.0 / 10**: Textured wallpaper, brick/stone stair walls, wood floors, and night haze contrast well against plain characters; kitchen backdrop in beats 5–6 looks comparatively flat.
3. **Framing and shot sizes — 6.0 / 10**: Heavy reliance on medium and chest-up shots with few true wide establishing shots, leaving repetitive centered close-ups across beats 17–19, 23, 25–26, and 28.
4. **Camera angles and height — 8.0 / 10**: Eye-level dialogue, high overview in beat 8, and low angle in beats 30–34 work well, aside from the stair railing partially blocking beat 30.
5. **Camera movement — 7.5 / 10**: Smooth push-ins and directional whip-ins read clearly, though shake fires on dialogue (beats 19, 34) instead of the arm grab (beat 15) and beat 33's whip smears the face on "finally."
6. **Staging — 6.5 / 10**: Bedroom, living room, and staircase are well propped, though characters still line up fairly closely in beats 4–6, 13–14, 24 and beats 9–10/29 show empty wall space.
7. **Lighting and colour per scene — 8.0 / 10**: Warm lamps, bright kitchen, and cool dark-house moonlight + climax contrast fit each beat, though the narrator stays brightly lit in beat 9 ("everything was dark").
8. **Effects — 8.0 / 10**: Floating dust motes, warm lamp halos, and cyan doorway glow read cleanly without blowing out; beat 10 ("covered in dust") relies mainly on floating motes.
9. **Captions and faces — 9.0 / 10**: Single-word captions stay cleanly over torsos/stairs with zero face overlap, and expressions shift cleanly with the words through the final grin.
10. **Overall — 7.5 / 10**: Coherent episode with strong facial acting, moody lighting, and crisp captions; held back mainly by missing true wide shots and minor pose/railing clipping.

## What to Change Next Time

1. **Use true `wide` establishing shots (`dist 18–24`):** Pull opening/establishing shots (beats 1, 8, 10, 12, 20) further back than `12–15` studs so rooms read at full scale before cutting to close-ups.
2. **Never alternate `hollowShock` with normal white eyes:** Keep eyes consistent across shots (user feedback: solid black eyes flipping back to white reads as a glitch).
3. **Keep `reachForward` / `shrugOut` clear of neighbouring actors and avoid whips on 1-word close-ups:** Space grabbing actors `>= 3.2` studs apart so hands don't clip into torsos (beat 15), and skip `whip` on tight `< 1 s` close-ups (`33_finally`) so motion blur doesn't smear the key facial beat.
4. **Put `bedroom` / `darkHouse` actors further from `+Z` railings and fill `darkHouse` light lower on "dark" beats:** Raise camera height above `4.8` when shooting up stairs past `railZ`, and lower key intensity (`1.3` vs `2.35`) when narration specifically says "everything was dark."
