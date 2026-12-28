# Reference look add-on: make blox-story-director match the boxing reference video

Made Dec 28, 2026 from the reference video k sent (a Roblox-style boxing drama, "Part 1"). Contact sheets: `reference-look/sheet_01.jpg` to `sheet_04.jpg` (one frame a second, timestamped), `reference-look/keysheet.jpg` (12 key frames), `reference-look/caps.png` (caption style close-up).

I could not hear the audio, so nothing here says what the narrator says. Caption words in the frames are only used to describe the caption style. Everything below comes from the frames and from measurements with ffmpeg.

---

## Part 1: What the video is, in plain words

### Measured

| Measure | Value |
| --- | --- |
| Length | 2 min 38 s (158 s), ends on a black "PART 2" card |
| Frame | Square 1:1, 720 x 720 |
| Frame rate | 24 fps (film rate) |
| Shots | 42 to 53 (depending on how soft cuts are counted) |
| Shot length | median 2.3 to 4.1 s, longest about 14 s (slow push-in on the ring logo) |
| Cuts a minute | 16 to 20 |
| Loudness | -14.1 LUFS integrated (only loudness was measured; nothing was heard) |
| Brightness | mean 0.34 on a 0 to 1 scale |

These numbers match our own **Profile B (Cinematic Prestige)** in `roblex 3d/Roblox-skill` (16 to 25 cuts/min, 24 fps). So the editing rhythm we already have is right. The big gap is the picture.

### Story shape (from the pictures only)

- **Spine:** a fighter knocked down in a ring while a referee counts. The count keeps returning, and between counts the video cuts to memories.
- **Memories, in order:** a father playing boxing with a small boy at home (0:08 to 0:27), mother at ringside (0:28 to 0:31), a rival in black gloves (0:32 to 0:39), the fight and knockdown (0:37 to 1:10), a funeral in the rain (1:12 to 1:21), a TV news screen about the rival's return (1:22 to 1:25), the mother packing boxes, bills and an eviction notice (1:26 to 1:46), a diner (1:47 to 1:50), training on a rooftop at dusk (1:51 to 1:55), handing over cash (1:56 to 2:00), an underground cage fight for money (2:01 to 2:12), bruises the mother notices (2:13 to 2:23), the mother finding him at the cage fight (2:24 to 2:36), then "PART 2".
- **Transitions:** mostly hard cuts on a word; one slow push-in on a logo that fades to black (1:03 to 1:11) to move from the fight to the funeral.

### Breakdown by area

| Area | What the frames show (with times) |
| --- | --- |
| Textures and materials | Leather gloves with stitching, laces and a printed "COLE" tag (0:00 to 0:05). Knit sweaters and hoodies with visible rib knit and cable texture (0:59, 1:26, 2:17). Denim, satin boxing shorts, a felt suit, fur-like hair. Skin stays Roblox-plastic but with soft subsurface warmth. Paper money with printed detail (2:07). Wet stone and puddles at the funeral (1:12). |
| Lighting | Arena: warm gold overhead light with haze and floating dust specks, rim light on the fighters, a crowd lit softly behind (0:00 to 1:10). Home: warm lamp light, long soft shadow of the fighter on a blue wall (0:19). Funeral: cold grey-blue overcast with glowing street lamps (1:12). Night interiors: deep blue with warm practical lamps (1:22 to 1:41). Diner: pink neon (1:47). Rooftop: purple and orange dusk (1:51). Cage fight: red neon doorway, then teal (2:01 to 2:12). Every place has one colour world. |
| Grade | Soft film look: highlights roll off gently, shadows lifted but not grey, mild vignette, light bloom on lamps. Colours are rich but not neon except where a neon sign is the point. |
| Hair | Thick, chunky clumps like stylised anime hair, each clump with its own highlight and darker roots. Hair overhangs the face and casts soft shadows on it (0:59, 2:09). It moves a little with head turns and impacts (0:13 to 0:18, 0:41). |
| Cloth | Mostly rigid Roblox blocks, but the knit and fabric textures are high resolution, so close-ups read as real fabric. Hood strings hang and swing slightly (0:59). |
| Faces | Not the classic Roblox face: anime-style eyes with big irises, two white highlights, upper lids and lashes, eyebrows, small blush, simple mouths. Expressions change shot by shot: happy, closed-eye smile, shocked, wobbly worried mouth (1:02, 2:30), crying with tear streaks (1:20, 2:35). Bruise decals on the arm and eye (2:09, 2:14). |
| Character animation | Punches with strong motion blur (0:10, 0:20 to 0:21, 0:41), a body falling and lying on the canvas, a father kneeling to tuck the boy in (0:23 to 0:27), hugs, carrying boxes, slumping at a table (1:37 to 1:41). Blinks and mouth shapes timed to speech. Acting is small and specific, not looping idles. |
| Camera | Mostly close-ups and extreme close-ups: glove on the floor at canvas level (0:00), face lying sideways on the mat (0:13 to 0:18, 0:55 to 0:58), referee's hand counting (0:46 to 0:49), eyes only (2:28 to 2:31). Low and ground-level angles in the ring, over-the-shoulder shots, a few wides to set each new place (0:37 ring, 1:12 funeral, 1:42 doorway). Slow push-ins and drifts, very shallow depth of field with round light blobs in the background, focus on the eyes. |
| Cut rhythm | 16 to 20 cuts a minute, holds of 2 to 5 s for emotion, quick cuts in the fight. Returns to the same ring angles each time the count comes back. |
| Captions | One word at a time, lowercase, in a heavy rounded sans font, white fill with a thick coloured outline, centred at about 75 to 80% of the height. Outline colour changes with the part of the story: red for the ring and early memories, blue for the later memories, sometimes pink. Shouted words like "one!" are bigger. Captions never sit on a face. |
| VFX | Floating dust in the arena light, rain streaks with splash rings and wet reflections (1:12), snow flurries at the eviction door (1:42), tears, motion blur on hits, TV screen graphics and printed signs as real objects in the world. |
| Sets | Boxing arena with hundreds of blocky spectators in varied colours, home living room with posters, bedroom, kitchen, cemetery with bare trees and lamps, TV studio, brick doorway with notice, diner with checkerboard floor, rooftop over a city, underground cage club. Sets are full of props that tell the story (posters, mugs, bills, a framed boxing photo). |
| Overall style | A short prestige drama in a Roblox body style: film-like light and lenses, anime faces, rich textures, emotional story told through memories around one countdown. |

### Engine guess (a guess, not confirmed)

Most likely **Blender** (Cycles, or EEVEE with ray tracing), not Roblox Studio and not an AI video model. Evidence: soft bounced light and contact shadows that real-time Roblox doesn't produce; true lens blur with round highlights; real motion blur on punches; rain splashes and wet reflections; very high-resolution fabric detail in close-ups; 24 fps, Blender's film default. Captions look added afterwards in an editor. Characters stay consistent across 50 shots, which AI video models still struggle with.

---

## Part 2: Our engine vs this look

Our base engine (`ROBLOX ANIMATION STUDIO/three_studio`, three.js + Remotion) already has a lot of this: Profile B timing, PBR fabric packs (`knit_fleece`, `denim`, `brown_leather`, `corduroy`), a 2D face rig with lip-sync, layered hair from Blender, physics and ragdoll, a camera system with depth-of-field sync, wet surfaces, fog, bloom and rain skies.

| Gap | Ours today | Reference | Fix |
| --- | --- | --- | --- |
| 1. Light realism | Rasterised three.js: shadow maps, fog, selective bloom | Bounced light, soft contact shadows, ambient occlusion | Add ambient occlusion and screen-space GI in three.js; offer a Blender "final pass" engine for hero scenes |
| 2. Lens | DoF sync exists, used lightly | Very shallow DoF, bokeh balls, rack focus, real motion blur | Bokeh DoF + camera motion blur preset for Profile B |
| 3. Grade | Character harmony + bloom | Filmic roll-off, LUT per place, vignette, fine grain | Tone mapping + LUT + vignette + grain pass |
| 4. Faces | 2D face PNG set (smile, sad, shocked...) | Anime eyes with highlights, lids, brows, blush, tears, bruises, blinks, eye darts | New original anime face set + blink and look-at + tear and bruise overlay layer |
| 5. Hair | Layered hair, mostly rigid | Chunky clumps with sheen, slight bounce | Spring-bone hair + sheen material |
| 6. Fabric close-ups | 2K PBR packs | Readable knit, stitching, laces in close-up | 4K hero texture variants for close-ups; sheen on knit, clearcoat on leather; small stitch and lace geometry on gloves |
| 7. Captions | Uppercase Futura, white + yellow keyword, top 52% | Lowercase rounded heavy font, white fill, thick coloured outline per act, about 78% height, bigger shouted words | New caption preset `prestige-rounded` |
| 8. Format | 9:16 and 16:9, 30 fps | 1:1 square, 24 fps | Add 1:1 framing and 24 fps to Profile B |
| 9. Crowds | Instanced nature scatter | Hundreds of varied spectators | Instanced, skinned crowd with colour variation and LOD |
| 10. Weather and small VFX | Rain sky, wet puddle finish | Rain streaks + splash rings, snow, dust motes, tears, sweat | Rain/snow/dust particle module, tear and sweat decals |
| 11. Story shape | Hook-first shorts | Countdown spine with flashbacks, "PART 2" cliffhanger, 2.5 min | Add a "countdown with flashbacks" structure to story-and-hook.md and long-form.md |

---

## Part 3: New repos to add (none of these are in section 3 of the v2 prompt)

Stars and last update from GitHub on Dec 28, 2026. None were run.

| Repo | Stars, updated | Licence | What it adds | Fit |
| --- | --- | --- | --- | --- |
| https://github.com/pmndrs/postprocessing | 3.2k, Dec 27 | Zlib | Bokeh depth of field, tone mapping, LUT, vignette, noise/grain, bloom, chromatic aberration in one pass chain | Gaps 2, 3. Core. |
| https://github.com/N8python/n8ao | 544, Dec 17 | CC0 | Stable ambient occlusion that grounds characters and props | Gap 1. Core. |
| https://github.com/gkjohnson/three-gpu-pathtracer | 2.2k, Dec 28 | MIT | Path tracing in three.js with denoising and DoF: true bounced light for hero shots | Gap 1. Slow, so only for holds of 2 s or more. |
| https://github.com/0beqz/realism-effects | 1.8k, Feb 2024 | MIT | Screen-space GI, motion blur, TRAA | Gaps 1, 2. Not updated since Feb 2024: test on our three.js version first, drop if it breaks. |
| https://github.com/pixiv/three-vrm | 2.4k, Dec 22 | MIT | Spring bones for hair and hood-string bounce (usable without VRM models) | Gap 5. |
| https://github.com/agargaro/instanced-mesh | 491, Dec 15 | MIT | Instanced meshes with skinning, LOD and culling for big crowds | Gap 9. |
| https://github.com/ahujasid/mcp-for-blender | 42.1k, Dec 21 | GPL-3.0 | Lets Antigravity drive Blender, for an optional Blender final-pass engine | Gap 1 (Blender route). Use as a tool; don't copy its code into the skill. |
| https://github.com/chingswy/unrender | 298, Dec 27 | MIT | Rebuild a reference photo in Blender, render in Cycles, compare and repeat by levels (light, materials, camera effects) | Method for matching a reference still. Clone by hand; don't run its `curl | sh` installer. |
| https://github.com/Cautioned/Blender-Animations-Plugin | 147, Nov 6 | GPL-3.0 | Moves animations between Roblox Studio and Blender | Only for the Studio route. |
| https://github.com/shteeve3d/blender-wiggle-2 | 1.1k, Apr 2024 | GPL-3.0 | Jiggle bones for hair and loose cloth in Blender | Gap 5 (Blender route). Older; check it runs on our Blender version. |
| https://github.com/Francesco149/AnimuEyes | 43, Feb 2025 | Unlicense | Procedural anime eye shader (Godot) | Gap 4. Idea only: port the method to a three.js shader or draw our own eye set. |
| Remotion motion blur (`@remotion/motion-blur`, part of Remotion) | n/a | Remotion licence | Camera motion blur layer inside Remotion | Gap 2. Already a dependency family we use. |

Not added: small face packs and rigs with no licence or under 5 stars (for example Roblox face packs and IK rigs found in search). Their faces would also make our characters look like someone else's.

---

## Part 4: Add-on prompt for Antigravity

Paste this into the same Antigravity conversation that is building from the v2 prompt. It is an extra step that slots in after phase 4 and before the first-scene stop.

```markdown
# Add-on: Profile B "Prestige Drama" look (from a reference video)

Keep everything already built. This is an extra step (call it Phase 4.5) that runs after Phase 4 and before the first-scene render and my Gate 2. Do not redo or rewrite finished phases. First list what already exists for each item below (with file paths), then add only what is missing. If something here clashes with a finished phase, stop and ask me.

## Working rules
- Keep using the Gravitas skill: add this phase to the task contract with its acceptance checks, and record evidence (stills, measurements) before marking anything verified.
- Keep using Graphify: run /graphify on the new repos in research/vendor/ and on engines/code/ before editing, and query the graph instead of re-reading files.
- Clone research repos read-only with git clone --depth 1. Run no install scripts and no curl | sh lines. Respect licences: GPL code (mcp-for-blender, Blender-Animations-Plugin, blender-wiggle-2) is used as an external tool only, never copied into the skill.
- Never change the original files in base/. Our engine's determinism tests must still pass.

## Reference
The reference contact sheets are in reference-look/ next to this prompt (sheet_01.jpg to sheet_04.jpg, keysheet.jpg, caps.png). Read REFERENCE-LOOK-ADDON.md parts 1 and 2 for the full breakdown. The look to reach: a prestige drama in Roblox bodies, film light and lenses, anime faces, rich fabric textures, 24 fps.

## Clone into research/vendor/
- https://github.com/pmndrs/postprocessing
- https://github.com/N8python/n8ao
- https://github.com/gkjohnson/three-gpu-pathtracer
- https://github.com/0beqz/realism-effects (unmaintained since Feb 2024: test first)
- https://github.com/pixiv/three-vrm (spring bones only)
- https://github.com/agargaro/instanced-mesh
- https://github.com/ahujasid/mcp-for-blender (tool for the optional Blender final pass)
- https://github.com/chingswy/unrender (method only)
- https://github.com/Cautioned/Blender-Animations-Plugin (Studio route only)
- https://github.com/shteeve3d/blender-wiggle-2 (Blender route only)
- https://github.com/Francesco149/AnimuEyes (idea only)
Add each to vendor/SOURCES.md with licence, commit and what we take.

## Build (engines/code first)
1. Profile B preset "prestige-drama": 24 fps; formats 1:1 (1080 x 1080), 9:16 and 16:9; 16-25 cuts a minute; holds 2-5 s for emotion. Make it the default when the script's mood is drama, grief, fighting or family. Profile A stays default for town-rule and comedy shorts.
2. Look pass (postprocessing + n8ao): ambient occlusion on every scene; tone mapping with soft highlight roll-off; one LUT per colour world (warm gold arena, cold blue night, grey-blue rain, pink neon, purple dusk, red neon); light vignette; fine grain; bloom only on lamps and neon.
3. Lens pass: bokeh depth of field on close-ups with focus on the nearest eye and round highlights in the background; rack focus on reveals; camera motion blur on punches and fast moves (realism-effects if it works, otherwise @remotion/motion-blur).
4. Hero-shot path tracing: for shots held 2 s or longer, offer three-gpu-pathtracer with denoising; fall back to the raster look if render time per frame is over the budget in config.json.
5. Faces: draw our own original anime face set (eyes with big irises, two highlights, lids and lashes, brows, blush, simple mouths) with at least 16 expressions, plus blink, eye darts and look-at. Add an overlay layer for tears, sweat and bruises. Keep the old faces as an option.
6. Hair and loose parts: spring bones (three-vrm method) on hair clumps and hood strings, with a sheen material so each clump has its own highlight.
7. Fabric close-ups: 4K variants of knit, denim, leather and satin for shots tighter than a medium close-up; sheen on knit, clearcoat on leather; small stitch and lace geometry on gloves and shoes.
8. Crowds: instanced, skinned spectators (instanced-mesh) with colour and pose variation, LOD and culling, for arenas, schools and streets.
9. Weather and small VFX: rain streaks with splash rings and wet reflections, snow flurries, dust motes in light shafts, tear streaks. Effects only on story beats.
10. Captions preset "prestige-rounded": one word at a time, lowercase, a heavy rounded open-licence font (for example Fredoka or Nunito Black), white fill, thick outline whose colour follows the act (red for fight and early acts, blue for sad memories, pink for warm moments), centred at about 78% of the height, never over a face; shouted words 1.3x bigger.
11. Shot library additions: ground-level inserts (object on the floor), face lying sideways on the floor, eyes-only extreme close-up, over-the-shoulder, hand insert, slow push-in on a logo that fades to black, and wides only to set a new place.
12. Story structure "countdown with flashbacks": a spine scene that keeps returning (a count, a clock, a timer) with memories between returns, and a "PART 2" end card for series. Add it to story-and-hook.md and long-form.md.
13. Optional Blender final pass (engines/blender/): export the scene as glTF, render hero scenes in Blender Cycles or EEVEE through mcp-for-blender, with wiggle bones for hair. Off by default; turn on with a config setting.

## Check before Gate 2
- Render 6 stills of one test scene, one per technique level, as before/after pairs (any-idea method). Keep a level only if it moves the still closer to the reference sheets.
- Put our still next to the closest reference frame (for example keysheet.jpg ring close-up vs our ring close-up) and list what still differs.
- qa_report.py adds checks for this profile: 24 fps; median shot 2-4 s; mean brightness 0.27-0.45; no face covered by a caption; caption outline colour matches the act.
- Determinism tests still pass; validate_skill.py passes.
Then continue to the first-scene render and stop for my Gate 2 as planned.
```
