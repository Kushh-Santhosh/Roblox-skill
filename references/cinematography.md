# Cinematography Rules

Actionable framing, angle, movement, lens, and continuity standards extracted from `REF_01`–`REF_09`, `storytelling_rules.md`, `look.md`, `ENGINE_GUIDE.md`, and Phase 5A–6E camera engineering.

---

## 1. Shot Hierarchy & Aspect-Safe Framing

| Shot Type | Code | Vertical Span | Portrait `9:16` Default FOV | Landscape `16:9` Default FOV | Primary Use |
|---|---|---|---|---|---|
| Extreme Wide | `extreme_wide` | `~0.25×` subject height | `56°–62°` | `48°–54°` | World scale, aerial city, storm/crowd |
| Wide | `wide` | `~0.45×` | `52°–56°` | `44°–48°` | New location opener (`dist 18–24 studs` in blocky scale) |
| Full | `full` | `~0.75×` | `48°–52°` | `40°–44°` | Walk/run blocking, jumps, falls |
| Medium Full | `medium_full` | `~0.90×` | `44°–48°` | `38°–42°` | Hero stances, low-angle power reveals |
| Medium | `medium` | `~1.15×` | `42°–46°` | `36°–40°` | Default dialogue, actions, gestures |
| Medium Close-Up | `medium_close_up` | `~1.45×` | `38°–42°` | `32°–36°` | Emotional turns, listening reactions |
| Close-Up | `close_up` | `~1.85×` | `34°–38°` | `30°–34°` | Shock, fear, grief, defeat, realizations |
| Extreme Close-Up | `extreme_close_up` | `>2.5×` | `28°–34°` | `26°–30°` | Eyes, trembling hand, glowing core, clue |

### Narrow Vertical Frustum Rule (`9:16`) `[MEASURED]`
- Horizontal half-width at distance `d`: `halfW = tan(fov / 2) * (width / height) * d`.
- Two characters side-by-side require `~1.8–2.2 m` (or `~4.4` blocky studs) center separation, so pull `two_shot` cameras further back (`pz >= 7.6` studs at `fov 54°` for 3-person dining rows) or angle `30–45°` into a staggered Z-depth frame.
- Leave comfortable headroom above sculpted hair; never crop chins or eyes unintentionally.
- Keep hero faces clear of the active caption band (`48–56% Y` for Studio Bold Center, `60–72% Y` for Natural Low, `78–92% Y` for Prestige Bottom).

---

## 2. Camera Angles & Motivation

- **Eye level:** Default for empathetic dialogue and neutral storytelling.
- **Low angle (`-0.55 m` to `-0.85 m` below eye line):** Power, dominance, towering monsters, hero awakenings, angry threats (`REF_04`, `REF_09`, `midnight-name` lesson).
- **High angle / Top-down:** Vulnerability, loneliness, maps, crowd choreography, overhead letter/phone inserts (`REF_03` speaker tower & crowd spiral; `REF_08` window-to-street shot).
- **Dutch angle (`rollDeg: ±4° to ±8°`):** Disorientation, villain reveal, supernatural anomaly. Never leave tilted casually across ordinary dialogue.
- **Over-the-shoulder (`ots_left` / `ots_right`):** Core dialogue engine — keeps spatial geography clear while prioritizing the speaker or reaction.
- **POV:** Looking down at hands/shadows/notebook, peering outside windows, or experiencing an approaching lunge.

---

## 3. Weighted Camera Movement & Eliminating Abrupt Zooms

Learned from Phase 6E camera motion upgrades & `REF_09`:
- **Never jump `wide -> close_up` in `0.28–0.42 s` linear time.** That produces robotic `>8 m/s` rushing zooms.
- Apply **scale-aware transition pacing**:
  - `1` scale jump into tight shot (`medium -> close_up`): `>= 0.72 s` using `slowSettle` or `cinematicEase`.
  - `2+` scale jump (`wide -> close_up` / `emotional_cu`): `0.95–1.35 s` using `slowSettle`.
  - Pull-out (`close_up -> wide`): `0.68–1.05 s` using `cinematicEase`.
- Use **monotonic easing** (`smootherstep`, `cinematicEase`, `slowSettle`, `gentleDrift`) — never apply `fadeOut` envelopes to cumulative dolly travel (which makes the camera slide backward at the end of a shot).
- **Continuous motion rule:** Keep characters falling, running, or jumping in a **wide, steady camera** so they visibly cross the frame. Tracking tightly during a fall makes the subject look frozen in mid-air (`look.md`).
- **Organic drift:** Give ~`50%` of Profile A/B shots a subtle `slowPushIn` (`0.20–0.45 m`) or `gentleLateral` (`0.25–0.45 m`) so nothing feels like a dead screenshot; reserve `staticEmotionalCloseUp` for grief/realization breaths.

---

## 4. Continuity & 180-Degree Rule

1. **Line of Action:** Establish an axis connecting Speaker A and Speaker B (or Protagonist and Threat). Keep all dialogue/reaction cuts on the same hemisphere (`side: "A"`).
2. **Eyeline Matching:** If A looks frame-right (`screenX > 0.5`), B's reverse shot must look frame-left (`screenX < 0.5`).
3. **Permitted Crossing:** Cross the 180° line ONLY via: (a) a neutral head-on/overhead cutaway, (b) continuous camera move crossing the axis, or (c) an explicit disorientation/twist beat tagged `lineOfActionSide: "intentional_cross"`.
4. **Clear Sightlines:** Never place camera origins behind walls, inside vehicle ceilings, behind banister railings (`y >= 4.8` studs over stair rails), or behind background extras/lamps.
5. **Doorway & Prop Continuity:** Doors opened stay open; shattered glass stays shattered; wet surfaces stay wet; props placed on benches stay put across consecutive cuts.
