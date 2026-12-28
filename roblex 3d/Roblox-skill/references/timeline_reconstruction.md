# Timeline Reconstruction Examples

Methodology and multi-track reconstructions from analyzed reference videos. Every timestamp, duration, and parameter is explicitly tagged **`[MEASURED]`** (directly read from sampled video frames/transcripts/ffprobe) or **`[ESTIMATED]`** (inferred transition, easing, or audio cue placement).

---

## 1. Reconstruction Methodology

1. Sample frames uniformly (`0.4–6.0 fps`) plus transcript word offsets to detect exact hard cuts, camera motion direction, subtitle shifts, and color/mood changes.
2. Record `start`, `end`, `duration`, `layerOrder` (`V1` base scene, `V2` overlays/VFX, `T1` subtitles/cards, `A1` VO, `A2` SFX, `A3` Music).
3. Label exact video cuts and transcript boundaries `[MEASURED]`; label easing curves, DOF blur, and unmeasured mix gains `[ESTIMATED]`.

---

## 2. Reconstructed Timeline — `REF_09` (Cinematic Boxing, `0.0–60.0 s`)

- **Specs `[MEASURED]`:** `720×720` (`1:1`), `24 fps`, full clip `158.00 s`, `44` detected shots (`16.7 cuts/min`), median `3.33 s`, warmth `R-B +42.0`, sat `144.1`, audio RMS `-17.38 dBFS`, `6` pauses >= `350 ms`.

| Track / Segment | Start–End (`s`) | Dur (`s`) | Content & Visual / Audio Action | Tag |
|---|---|---|---|---|
| `V1` Macro Open | `0.0 – 5.0` | `5.0` | Extreme close-up leather red boxing glove on canvas; shallow bokeh ring lights; white dust motes drifting | `[MEASURED]` |
| `T1` Hook Caption | `0.0 – 5.0` | `5.0` | Single-word bottom caption in warm red-orange glow (`"seconds"`, `"back"`, `"only"`) | `[MEASURED]` |
| `A1` Hook VO | `0.0 – 6.8` | `6.8` | *"10 seconds. That's how long a boxer gets to stand back up. My dad only ever needed nine."* | `[MEASURED]` |
| `V1` Home Flashback 1 | `5.0 – 10.0` | `5.0` | Warm bedroom/living-room wide-medium: dad wearing gloves sparring gently w/ young son; smiling mom background | `[MEASURED]` |
| `V1` Home Play Knockdown | `10.0 – 20.0` | `10.0` | Dad pretends to be knocked out on striped rug (`10–12 s`), kid climbs happily (`12–17 s`), laughing faces (`17–19 s`) | `[MEASURED]` |
| `V1` Bedroom Glove Habit | `20.0 – 27.0` | `7.0` | Kid practicing punches against shadow wall (`20 s`), then sleeping wearing oversized red gloves (`22–26 s`); dad tucks him in | `[MEASURED]` |
| `V1` Arena Rope Prep | `27.0 – 32.0` | `5.0` | Mom tying dad's laces at ropes; crowd softly blurred (`27–31 s`) | `[MEASURED]` |
| `V1` Villain Clue Insert | `32.0 – 34.8` | `2.8` | Macro insert: dark iron slug beside black glove laces — *"Silas Vane had iron in his."* | `[MEASURED]` |
| `V1` Antagonist Intro | `34.8 – 37.0` | `2.2` | Smirking blonde boxer w/ cheek scar framed tight (`35 s`) | `[MEASURED]` |
| `V1` Impact Climax | `37.0 – 40.0` | `3.0` | Uppercut/hook landing w/ bright sweat-spray particles & radial motion blur (`37 s`) | `[MEASURED]` |
| `V1` Shock Cutaway | `40.0 – 46.8` | `6.8` | Tight eye reaction on dad (`40 s`), low-angle boots drop (`42 s`), mom covering mouth shocked (`45 s`) | `[MEASURED]` |
| `V1` Referee Count | `46.8 – 50.0` | `3.2` | Low-angle referee counting arm raised above fallen dad (*"One, two, three."*) | `[MEASURED]` |
| `V1` Kid Reaction | `50.0 – 55.0` | `5.0` | Innocent smiling kid leaning on apron (*"I wasn't scared, he always got up on nine."*) | `[MEASURED]` |
| `V1` Stillness Hold | `55.0 – 60.0` | `5.0` | Side macro of dad's eyes closed on canvas as count reaches *"Seven, eight, nine."* (red caption `"seven!"`) | `[MEASURED]` |
| `A2/A3` Mix Layer | `0.0 – 60.0` | `60.0` | Sub-bass impact hits on knockdown/punches (`-4 dB`), soft crowd swell, muffled room drop on count | `[ESTIMATED]` |
| **Camera Easing** | All moves | `0.8–1.4 s` | Weighted `slowSettle` / `cinematicEase` micro push-ins, zero harsh linear snaps | `[ESTIMATED]` |

---

## 3. Reconstructed Act Skeleton — `REF_08` (Video 001, `119.7 s`)

- **Specs `[MEASURED]`:** `720×1280` (`9:16`), `30 fps`, `119.70 s`, `73` shots (`36.6 cuts/min`), median `1.17 s`, mean `1.64 s`, luma `159.9`, warmth `R-B +17.1`, Audio RMS `-17.54 dBFS`.

| Block | Time (`s`) `[MEASURED]` | Visual Content | Structural Role |
|---|---|---|---|
| **Opening Hook** | `0.0 – 3.0` | Extreme CU boy's eye + `PART 1` badge pill at top | Instant character empathy + series badge |
| **Flashback / Setup** | `3.0 – 26.0` | Classroom gag (`10.9 s`), snowy lakeside bench w/ grandpa (`21.8 s`) | Establishes cast, humor, & emotional anchor |
| **Inciting Discovery** | `26.0 – 48.0` | Grandpa close-up (`32.6 s`), candy shop glass window (`43.5 s`) | Moves locations every `~10 s`; vibrant daylight |
| **Vertical Clue Reveal** | `48.0 – 68.0` | Overhead street shot w/ handheld sign *"UP HERE, LOUD BOY!"* (`54.4 s`), bedroom heart-to-heart (`65.3 s`) | Visualizes twist physically via signs |
| **Escalation & Urgency** | `68.0 – 90.0` | Window sign *"I'M RIGHT HERE"* (`76.2 s`), hero sprint close-up (`87.0 s`) | Alternating wide street & tight emotion |
| **Resolution / Twist** | `90.0 – 119.7` | Golden-hour bench reunion (`97.9 s`), knee-drop scattered notes (*"SORRY I COULDN'T COME DOWN."*, `108.8 s`), brief fade tail | Emotional payoff + prop callback |

---

## 4. Reconstructed Act Skeleton — `REF_05` (Superpower Short, `41.9 s`)

- **Specs `[MEASURED]`:** `720×1280` (`9:16`), `60 fps`, `41.90 s`, `28` shots (`40.1 cuts/min`), median `1.33 s`, warmth `R-B +22.5`, Audio RMS `-19.32 dBFS`.

| Block | Time (`s`) `[MEASURED]` | Content & Caption (`top_anchor_emphasis`) |
|---|---|---|
| **Hook (0–4 s)** | `0.0 – 3.8` | Directional blur wake-up -> `"In THIS world"` -> instant jump/action proof `"for the entire DAY"` |
| **Proof Montage** | `3.8 – 15.2` | Power example 1 (basketball), example 2 (`"fall ASLEEP"`), macro desk prop (`"each MORNING"`), `"to control FIRE"` |
| **Hero Twist Object** | `15.2 – 26.6` | Hero grabs `"COMPASS on his nightstand"` -> tight prop CU (`22.9 s`) -> `"At FIRST nothing happened"` |
| **Pursuit & Climax** | `26.6 – 38.1` | `"No matter where he TURNED"` POV compass -> street walk (`34.3 s`) -> moody dark doorway interior (`38.1 s`) |
| **Ending Shock** | `38.1 – 41.9` | Tight shocked face reveal `"that was LOST"` (sharp eyes, golden key pop) |
