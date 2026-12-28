# Directing & Camera (`references/directing-camera.md`)

> Synthesised from `base/Roblox-skill/references/cinematography.md`, `three_studio` Phases 5A–5F, `laSenu/{directing,camera_and_shots}.md`, `AustinZ21/cinematic-skills`, `Rylaispirit/cinematic-video-prompt-skill`, and `yuzhang-zhong`.

## 1. Core Directing Rules
- **Show every physical verb:** Never fake story actions (running, sitting, knocking, dropping, hugging, staring at sky) with idle standing.
- **One visible change per sentence:** Every line triggers a new shot size, camera angle, prop event, or expression shift.
- **Cut on the spoken word:** Anchor cuts, reveals, and reaction shots to exact `words.json` timestamps.
- **Player-camera default:** Wide-ish lens, slightly above head height, smooth forward drift so places feel alive and navigable like Roblox.
- **Keep moving:** Every hold gets a gentle push-in, drift, or tracking move (`smootherstep` / `cinematicEase`). Zero static holds `> 3.0 s`.

## 2. Aspect-Aware Framing (`9:16` vs `16:9`)
- **Vertical `9:16` (`720x1280` / `1080x1920`):** Horizontal FOV is roughly half the vertical FOV. Use slightly wider FOV (`50–60°` at comfortable distance) for medium shots so heads and shoulders don't clip the sides. Keep hero head **`10–15%`** of frame height on opening/readable beats. Keep key faces in the upper `45–55%` when captions sit low.
- **Landscape `16:9` (`1280x720` / `1920x1080`):** Wider establishing shots, rule-of-thirds offsets, two-shots with environmental storytelling, and generous top/bottom/side margins.

## 3. Shot Size Ladder (Mix Consecutive Cuts)
Never stack three identical medium shots in a row. Alternate:
- `ews` / `ws` (establishing / location revisit — show crowd & landmark)
- `mws` / `ms` (action & blocking — waist/knees up)
- `ots` (over-the-shoulder dialogue — offset sideways so listener never covers speaker)
- `mcu` / `cu` (emotional peak, surprise, realization — always front/3-4 facing camera)
- `ecu` / `insert` (planted prop clue, letter, clock, brick, hand contact)

## 4. Camera Angles & Height Rationale
- **Low angle:** power, threat, tower scale, epic reverence.
- **Eye level:** empathy, conversation, relatable hero.
- **High angle:** vulnerability, isolation, overwhelmed reaction.
- **Overhead:** layout reveal, circle of characters, dramatic aftermath.

## 5. Continuity & Sightlines (`three_studio` Phase 5E–5F)
- **180-degree rule:** Keep adjacent dialogue/action shots on the same `lineOfActionSide` unless explicitly tagged `intentional_cross` (via neutral/overhead bridge shot).
- **Eyelines & screen direction:** If Character A looks screen-right at B, B looks screen-left at A.
- **Occlusion & collision check:** Never place the camera inside walls, hats, trees, or behind streetlamps/NPCs. Verify every cut on stills with `shoot.py`.
- **Weighted scaling moves:** Shift framing scale (`wide → CU`) with eased curves (`cinematicEase`, `slowSettle`, `smootherstep`), never jarring linear jumps.

## Phase 4.5 — Prestige Drama Shot Library Additions (`prestigeShotPresets.ts`)
1. **Ground-level insert:** Object resting on floor/canvas at lens height (e.g. glove, letter, ring logo).
2. **Sideways face on floor:** Low horizontal camera beside fallen character, shallow bokeh on nearest eye.
3. **Eyes-only extreme close-up:** Tight crop across brows/eyes/tears for peak realization.
4. **Over-the-shoulder (OTS):** Soft foreground shoulder framing listener or rival.
5. **Hand insert:** Count, grip, cash handoff, or impact contact close-up.
6. **Slow push-in on logo → fade to black:** Smooth act bridge into flashback/funeral chapter.
7. **Establishing wide only on new place:** Use wides sparingly to anchor each new location before cutting tight.
