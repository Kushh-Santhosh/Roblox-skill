# Actionable Shot Library (12 Core Shots)

Every shot uses a 10-field actionable specification compatible with [schemas/shot.schema.json](../schemas/shot.schema.json).

---

### 1. Establishing Wide (`wide` / `extreme_wide`)
- **Purpose:** Reveal location geography, mood, weather, and spatial blocking.
- **When to use:** First shot of every new location (`every 2–4 lines`); world-scale crises (`REF_03`, `REF_07`).
- **When NOT to use:** Two wides back-to-back; mid-argument dialogue peak.
- **Required inputs:** Location bounds, time-of-day HDR/palette, primary subject position, `360°` border check.
- **Timeline implementation:** `1.2–2.5 s` (Profile A) / `2.5–4.5 s` (Profile B); `dofEnabled: false`.
- **Animation behavior:** Ambient crowds moving in one-way lanes; hero visibly entering or reacting.
- **Timing & easing:** Subtle `gentle_lateral` (`0.35–0.6 m`) or `slow_push_in` (`0.3–0.6 m`), `gentleDrift`.
- **Examples:** `REF_03` (`10.8 s` city swarm), `REF_08` (`21.8 s` snowy lake bench).
- **Quality checks:** Subject readable >= `25%` frame height (unless aerial scale shot); clear horizon sky clouds; zero empty voids.
- **JSON Tag:** `"shotType": "wide", "cameraAngle": "eye_level", "dofEnabled": false`.

### 2. Medium Action (`medium`)
- **Purpose:** Default storytelling workhorse combining readable gestures and face.
- **When to use:** Routine narration, setup, plot beats, narrator deadpan lines.
- **When NOT to use:** Peak shock/grief payoff or > `3` consecutive identical shots.
- **Required inputs:** Primary character, visible action verb, active expression, clear background props.
- **Timeline implementation:** `1.0–1.8 s` (A) / `2.2–3.5 s` (B); `fovDeg: 42–46` (`9:16`), `36–40` (`16:9`).
- **Animation behavior:** Full-body pose shift on stressed word + lip-sync only on speaker.
- **Timing & easing:** Optional `slow_push_in` (`0.25–0.40 m`), `cinematicEase`.
- **Examples:** `REF_05` (`15.2 s` chair power beat), `REF_02` (`19.2 s` holding teddy bear).
- **Quality checks:** Headroom intact; arms never cover face; caption clear of eyes.
- **JSON Tag:** `"shotType": "medium", "cameraAngle": "eye_level"`.

### 3. Over-the-Shoulder Dialogue (`ots_left` / `ots_right`)
- **Purpose:** Maintain spatial geography and tension during two-person exchanges.
- **When to use:** Arguments, confessions, questioning, teacher/parent confrontations.
- **When NOT to use:** Solo monologue; cramped narrow hallways where shoulder blocks > `40%` of frame.
- **Required inputs:** Speaker + listener positions, line-of-action side (`A` or `B`).
- **Timeline implementation:** Alternate cleanly on speaker turns (`1.2–2.2 s`); cut directly (`easing: "cut"`) on tight subject swaps.
- **Animation behavior:** Speaker gestures & lip-syncs; listener subtle blink/head-tilt reaction.
- **Timing & easing:** Cut on clause; optional gentle drift (`<= 0.15 m`).
- **Examples:** `REF_09` (`27 s` ropes conversation framing), `Video 003` Shot 8 kids pointing at Leo.
- **Quality checks:** Strict 180-degree hemisphere preserved; matching opposite eyelines.
- **JSON Tag:** `"shotType": "ots_left", "lineOfActionSide": "A"`.

### 4. Balanced Two-Shot (`two_shot`)
- **Purpose:** Show relationship, distance, or emotional contrast between two characters simultaneously.
- **When to use:** Reunions, silent standoffs, casual dialogue, bench confessions.
- **When NOT to use:** Tight `9:16` framing closer than `2.5 m` (clips outer shoulders/ears).
- **Required inputs:** Pair center, `1.8–2.2 m` separation (`~4.4` studs), staggered yaw/depth.
- **Timeline implementation:** `1.5–3.2 s`; `fovDeg: 48–54` (`9:16`), `40–46` (`16:9`).
- **Animation behavior:** Complementary poses (one active speaker, one attentive/shocked listener).
- **Timing & easing:** `slow_push_in` (`0.20–0.35 m`) or `gentle_lateral`, `cinematicEase`.
- **Examples:** `REF_09` (`5 s` home play), `Video 005` grandma + grandson wide-side two-shot.
- **Quality checks:** Both full faces & outer shoulders inside `8%` side safe margin.
- **JSON Tag:** `"shotType": "two_shot", "cameraAngle": "eye_level"`.

### 5. Emotional Close-Up (`close_up`)
- **Purpose:** Capture shock, anger, fear, realization, or breakthrough emotion.
- **When to use:** High-intensity story turns, reaction punchlines, major reveals.
- **When NOT to use:** Casual exposition (dilutes emotional impact if overused).
- **Required inputs:** Target eye height, expression shift timing, bokeh focus distance.
- **Timeline implementation:** `0.9–2.6 s`; `fovDeg: 34–38` (`9:16`), `dofEnabled: true`, `dofMaxBlur: 0.0036–0.006`.
- **Animation behavior:** Eyebrow/mouth change synced to key word + dynamic hair settle; `motionBlur: "off"`.
- **Timing & easing:** Enter via `slowSettle` (`0.72–1.05 s` from wider shot), subtle `slow_push_in` (`0.18–0.30 m`).
- **Examples:** `REF_09` (`40 s` eye shock, `50 s` innocent kid), `REF_05` (`41.9 s` shocked ending).
- **Quality checks:** Sharp eyes; head fills ~`50%` frame width w/ breathing room above hair.
- **JSON Tag:** `"shotType": "close_up", "motionBlur": "off", "dofEnabled": true`.

### 6. Static Emotional Close-Up (`static_emotional_cu`)
- **Purpose:** Let quiet grief, love, forgiveness, or suspense breathe without distracting camera motion.
- **When to use:** Whispers, crying realizations, counting to nine, apology lines.
- **When NOT to use:** High-energy action or comedy lists.
- **Required inputs:** Subject face center, `0.5–1.0 s` audio silence prep.
- **Timeline implementation:** `1.8–5.0 s`; minimal push (`<= 0.08 m`, `fovDelta: -0.6°`).
- **Animation behavior:** Slow blink / `blink: false` eye-close cue, tear glisten, quiet chest breath.
- **Timing & easing:** `slowSettle` entry, virtually locked hold.
- **Examples:** `REF_09` (`55–59 s` fallen boxer eyes closed).
- **Quality checks:** Zero jitter; subtle rim light catches cheeks/hair sheen.
- **JSON Tag:** `"shotType": "static_emotional_cu", "cameraMove": "static"`.

### 7. Low-Angle Threat / Hero (`medium_full` / `low_angle`)
- **Purpose:** Amplify power, menace, scale, or heroic triumph.
- **When to use:** Monsters, villains, angry confrontations, superhero awakenings (`midnight-name`).
- **When NOT to use:** Vulnerable or defeated characters (use high-angle instead).
- **Required inputs:** Camera `0.55–0.85 m` below eye line looking upward toward chest/head.
- **Timeline implementation:** `1.2–2.8 s`; `fovDeg: 40–46`.
- **Animation behavior:** Forward lean, clenched fists, radiating VFX aura, billowing hair/cape.
- **Timing & easing:** `controlled_push_in` (`0.45–0.65 m`) or `crane_up`, `cinematicEase`.
- **Examples:** `REF_04` (`13.6 s` hero, `40.7 s` wolf monster), `REF_09` (`47 s` referee arm raised).
- **Quality checks:** Clean ceiling/sky backdrop; no stair rails or poles cutting across lower frame.
- **JSON Tag:** `"shotType": "medium_full", "cameraAngle": "low_angle"`.

### 8. High-Angle Crowd / Vulnerability (`high_angle` / `top_down`)
- **Purpose:** Convey isolation, entrapment, or clear crowd/map geometry.
- **When to use:** Lonely protagonist, swirling crowds, window-down reveals, chasing mazes.
- **When NOT to use:** When reading subtle lip-sync dialogue.
- **Required inputs:** Clear unobstructed upper sightline (no interior ceilings blocking).
- **Timeline implementation:** `1.4–4.0 s`; `dofEnabled: false`.
- **Animation behavior:** Coordinated crowd movement or hero looking upward toward lens.
- **Timing & easing:** `crane_down` or `slow_pull_out`, `cinematicEase`.
- **Examples:** `REF_03` (`10.8 s`, `54.0 s`, `107.9 s`), `REF_08` (`54.4 s` `"UP HERE"` overhead).
- **Quality checks:** Compact framing inside `9:16` edges; clear contrast on hero silhouette.
- **JSON Tag:** `"shotType": "wide", "cameraAngle": "high_angle"`.

### 9. Macro Prop Insert (`insert` / `extreme_close_up`)
- **Purpose:** Show the physical clue, rule object, weapon, sign, or screen proof named in VO.
- **When to use:** On the exact word naming the object (`"compass"`, `"iron"`, `"MUTE"`, `"note"`).
- **When NOT to use:** Generic filler objects unrelated to the script.
- **Required inputs:** Hero prop geometry w/ high-res PBR/text, shallow DoF, upper `58%` safe placement.
- **Timeline implementation:** `0.6–2.8 s`; `fovDeg: 28–36`, `dofEnabled: true`.
- **Animation behavior:** Subtle object tilt/glow/pointer motion or particle drift.
- **Timing & easing:** `slow_push_in` (`0.08–0.22 m`), `slowSettle`.
- **Examples:** `REF_09` (`0.0 s` glove, `32 s` iron slug), `REF_05` (`22.9 s` brass compass).
- **Quality checks:** Text legible on phone; captions shifted clear of prop center.
- **JSON Tag:** `"shotType": "insert", "dofEnabled": true`.

### 10. POV Reveal (`pov`)
- **Purpose:** Place the viewer directly inside the protagonist's gaze before a scare or twist.
- **When to use:** Looking out a dark window, down at one's shadow, reading a notebook/phone.
- **When NOT to use:** Ordinary third-person exposition.
- **Required inputs:** Character eye origin, exact look target, gentle gaze shift.
- **Timeline implementation:** `1.0–2.4 s`.
- **Animation behavior:** Slight breathing drift (`handheld_subtle`), sharp focus shift onto reveal.
- **Timing & easing:** `slow_push_in` or slow pan, `smootherstep`.
- **Examples:** `REF_05` (`30.5 s` looking down at compass), `Video 004` window/shadow POVs.
- **Quality checks:** Clear framing free of clipped glasses/hands near near-plane (`near >= 0.08 m`).
- **JSON Tag:** `"shotType": "pov", "cameraMove": "handheld_subtle"`.

### 11. Tracking Walk / Sprint (`tracking_front` / `tracking_side`)
- **Purpose:** Keep energy high during travel, chases, or urgency montages.
- **When to use:** Running to save someone, escaping a monster, montage across town (`Video 001`–`003`).
- **When NOT to use:** During a **fall** or **flight** (use wide static camera so subject crosses frame!).
- **Required inputs:** Moving character path, forward clearance (`>= 1.5 m`), causal lag (`0.25–0.45 s`).
- **Timeline implementation:** `1.2–3.0 s`; keep destination center visible ahead of runner.
- **Animation behavior:** Coordinated stride bounce + dynamic hair trailing drag opposite travel.
- **Timing & easing:** `tracking_front` or `tracking_side`, `cinematicEase`.
- **Examples:** `REF_02` (`22.4 s` chase), `Video 003` Shot 13 Leo rushing to rubble.
- **Quality checks:** Feet grounded (no sliding); background scrolling smoothly; subject never sliced off edge.
- **JSON Tag:** `"shotType": "full", "cameraMove": "tracking_side"`.

### 12. Split-Screen / Reaction Cutaway (`split_screen` / `medium_close_up`)
- **Purpose:** Contrast two simultaneous reactions or storyboard-vs-final proof (`REF_11`, `REF_26`).
- **When to use:** Phone calls, booth confessions, side-by-side comparisons, immediate bystander gasps.
- **When NOT to use:** Cramming 3+ unreadable tiny panes on a `9:16` phone screen.
- **Required inputs:** Clean vertical/horizontal divider (`2–4 px`), matched exposure across panes.
- **Timeline implementation:** `0.6–1.2 s` reaction cutaway OR `1.5–4.0 s` split showcase.
- **Animation behavior:** Opposite eyelines or synced comparison motion.
- **Timing & easing:** Hard cut or `easeOut` slide-in divider.
- **Examples:** `REF_11`, `REF_26`, `confession-booth` R3 split booth (`pz >= 9.2`).
- **Quality checks:** Equal eye-height alignment; zero cropped ears on outer margins.
- **JSON Tag:** `"shotType": "split_screen"`.
