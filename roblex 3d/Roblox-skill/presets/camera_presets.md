# Camera Presets

Reusable camera shot, lens, movement, and easing configurations compatible with [schemas/shot.schema.json](../schemas/shot.schema.json), Three.js + Remotion, and Blender Cycles.

---

## 1. Framing Scale Presets

| Preset Name | `shotType` | Default `fovDeg` | Default `distanceM` (`9:16`) | `cameraAngle` | `dofEnabled` / `dofMaxBlur` | Best For |
|---|---|---|---|---|---|---|
| **World Establisher** | `extreme_wide` | `52` | `14–28 m` | `high_angle` / `eye_level` | `false` / `0` | Opening world shot, town skyline, monster arrival |
| **Room Wide Clarity** | `wide` | `48–54` | `5.5–9.0 m` | `eye_level` | `false` / `0` | Indoor fights, 3-element blocking (hero + threat + prop) |
| **Full Action** | `full` | `46` | `4.2–6.0 m` | `eye_level` | `false` / `0` | Walking, jumping, lifting cars/rocks, chasing |
| **Medium Storyteller** | `medium` | `42` | `2.6–3.6 m` | `eye_level` | `true` / `0.002` | Default narrative beat & dialogue (Profile A workhorse) |
| **Hero Dominance** | `medium_full` | `40` | `3.2–4.4 m` | `low_angle` | `true` / `0.002` | Superpower flex, villain reveal, intimidation |
| **Conversation OTS** | `ots_left` / `ots_right` | `38–42` | `2.4–3.2 m` | `eye_level` | `true` / `0.004` | Dialogue, crowd laughing behind MC, reaction staging |
| **Two-Shot Bond** | `two_shot` | `42–46` | `2.8–4.0 m` | `eye_level` | `true` / `0.003` | Hugs, holding hands, quiet confessions, grandma & boy |
| **Emotional Close-Up** | `close_up` | `32–36` | `1.3–1.8 m` | `eye_level` | `true` / `0.006` | Shock, betrayal, crying, whisper realization |
| **Prestige Held CU** | `static_emotional_cu` | `30–34` | `1.2–1.6 m` | `eye_level` | `true` / `0.006` | Profile B silent twist hold (`2.0–4.0 s`) |
| **Prop / Eye Macro** | `extreme_close_up` / `insert` | `28–34` | `0.6–1.2 m` | `top_down` / `eye_level` | `true` / `0.006` | Glowing heart, handwritten note, cracked ground, photo album |
| **Tension Tilt** | `medium_close_up` | `38` | `1.9–2.5 m` | `dutch_angle` | `true` / `0.004` | Horror, realization of danger, unstable mental state |
| **Low Threat Ground** | `wide` | `50` | `3.0–5.0 m` | `ground_level` | `false` / `0` | Monster footsteps, cracks radiating, falling body |

> **Indoor Safety Note:** Never drop `fovDeg` below `38°` inside rooms smaller than `5 m × 5 m` unless executing an intentional tight `close_up` or `insert`; otherwise walls occlude or limbs clip out of `9:16` edges.

---

## 2. Camera Movement & Easing Presets

| Preset | `cameraMove` | `easing` | Recommended Duration | Profile Fit | Rule |
|---|---|---|---|---|---|
| **Dialogue Breath** | `slow_push_in` | `cinematicEase` | `1.8–3.5 s` | A / B | Subtle `4–10%` distance push; keeps dialogue alive |
| **Prestige Reveal Push** | `controlled_push_in` | `slowSettle` | `2.5–4.5 s` | B / A twist | Heavy deceleration into emotional face or glowing clue |
| **Isolation Pull-Out** | `slow_pull_out` | `smootherstep` | `2.2–4.0 s` | A / B | Reveals empty hallway, monster scale, or lonely bench |
| **Walk-With-Hero** | `tracking_front` | `linear` / `smoothstep` | `1.6–3.2 s` | A / B | Lead MC forward (`walking forward`, never sliding backward) |
| **Chase Over Back** | `tracking_behind` | `smoothstep` | `1.4–2.6 s` | A | Reveals threat ahead or crowd staring down MC |
| **Parallel Stride** | `tracking_side` | `gentleDrift` | `1.8–3.0 s` | A / B | Side-scrolling sprint, neighborhood walk |
| **Lateral Parallax** | `gentle_lateral` | `gentleDrift` | `2.0–3.5 s` | B / C | Soft parallax slide on static prop or sleeping room |
| **Monumental Rise** | `crane_up` | `cinematicEase` | `2.4–4.0 s` | A / B | Rises from ground cracks/crowd up to levitating hero |
| **Descend Into Scene** | `crane_down` | `slowSettle` | `2.0–3.6 s` | B | Drops from skyline into bedroom window or alley |
| **Awakening Arc** | `partial_orbit` | `smootherstep` | `2.5–4.2 s` | A / B | `20°–60°` arc only (never dizzy `360°` on short reels) |
| **Impact Recoil** | `impact_shake` | `easeOut` | `0.25–0.55 s` | A / B | Trigger strictly on punch, crash, thunder, or shatter |
| **Grounded Micro-Sway** | `handheld_subtle` | `gentleDrift` | `1.5–4.0 s` | B / C | Low-amplitude organic drift; avoid on fast whip cuts |
| **Energy Whip** | `whip_pan` | `easeInOut` | `0.22–0.38 s` | A / C | Pair with `whoosh_quick` at `-0.12 s` before cut |

---

## 3. Ready-to-Use JSON Snippets

```json
{
  "id": "preset_room_wide",
  "shotType": "wide",
  "cameraAngle": "eye_level",
  "cameraMove": "gentle_lateral",
  "easing": "gentleDrift",
  "fovDeg": 50,
  "distanceM": 6.2,
  "dofEnabled": false,
  "motionBlur": "off"
}
```

```json
{
  "id": "preset_emotional_cu",
  "shotType": "static_emotional_cu",
  "cameraAngle": "eye_level",
  "cameraMove": "controlled_push_in",
  "easing": "slowSettle",
  "fovDeg": 32,
  "distanceM": 1.4,
  "dofEnabled": true,
  "dofMaxBlur": 0.006,
  "motionBlur": "off"
}
```
