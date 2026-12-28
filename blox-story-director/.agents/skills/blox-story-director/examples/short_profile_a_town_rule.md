# Worked Example 1 — 30 s 9:16 Profile A Short (`sfx_only`)

> Distilled original town-rule short showing the default `PROFILE_A_FAST_CUT`, `audioPolicy: "sfx_only"`, `W(line, word)` anchoring, and Shorts-safe caption pacing. No media binaries stored here.

- **Prompt:** `"In this town, every lie you tell spawns a heavy brick above your head."`
- **Format:** `9:16` (`720x1280`), `30 fps`, `30.0 s` (~120 words at `4.0 wps`)
- **Places revisited:** `town_square` (9 shots, 69% revisits across cuts), `park_bench` (3 shots), `grandma_porch` (2 shots)
- **GATE 1 music question:** User answered **no music** → `audioPolicy: "sfx_only"` (voice + CC0 SFX only).

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "example_promise_bricks",
  "title": "In This Town, Lies Spawn Bricks",
  "styleProfile": "PROFILE_A_FAST_CUT",
  "aspectRatio": "9:16",
  "resolution": { "width": 720, "height": 1280 },
  "fps": 30,
  "durationSeconds": 30.0,
  "audioPolicy": "sfx_only",
  "masterLoudnessLufs": -15.0,
  "subtitlePreset": "studio_bold_center",
  "colorArc": [
    { "act": "hook", "start": 0.0, "end": 12.0, "mood": "daylight", "targetLuma": 118, "targetWarmth": 18 },
    { "act": "investigation", "start": 12.0, "end": 22.0, "mood": "golden_hour", "targetLuma": 102, "targetWarmth": 32 },
    { "act": "twist", "start": 22.0, "end": 30.0, "mood": "danger_red", "targetLuma": 88, "targetWarmth": 40 }
  ],
  "shots": [
    { "id": "s01", "start": 0.0, "duration": 1.8, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "flinches as red brick pops above head", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s02", "start": 1.8, "duration": 2.2, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "glances up at hovering single brick", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s03", "start": 4.0, "duration": 2.4, "shotType": "wide", "cameraAngle": "low_angle", "cameraMove": "crane_up", "easing": "smootherstep", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah", "Residents"], "action": "walks beneath swaying brick tower", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s04", "start": 6.4, "duration": 1.8, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "whip_pan", "easing": "easeOut", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "shrugs cleanly with zero bricks", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s05", "start": 8.2, "duration": 2.6, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "park_bench", "lineOfActionSide": "A", "subjects": ["Noah", "Ben"], "action": "swears beside broken bike", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s06", "start": 10.8, "duration": 2.0, "shotType": "insert", "cameraAngle": "high_angle", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "park_bench", "lineOfActionSide": "A", "subjects": ["Wrench"], "action": "reveals missing wrench in grass", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s07", "start": 12.8, "duration": 1.9, "shotType": "ots_left", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "park_bench", "lineOfActionSide": "A", "subjects": ["Noah", "Ben"], "action": "points at scraped paint mark", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "s08", "start": 14.7, "duration": 1.6, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "stares at empty sky above friend", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "s09", "start": 16.3, "duration": 2.4, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "grandma_porch", "lineOfActionSide": "A", "subjects": ["Grandma Rose", "Noah"], "action": "leans in whispering the true rule", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s10", "start": 18.7, "duration": 2.2, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "smoothstep", "location": "grandma_porch", "lineOfActionSide": "A", "subjects": ["Grandma Rose"], "action": "taps old plaque explaining the curse", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s11", "start": 20.9, "duration": 1.9, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "whip_pan", "easing": "easeOut", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "realises truth as eyes widen", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "s12", "start": 22.8, "duration": 2.4, "shotType": "wide", "cameraAngle": "low_angle", "cameraMove": "crane_up", "easing": "cinematicEase", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah", "BrickTower"], "action": "tilts head up as towering shadow falls", "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s13", "start": 25.2, "duration": 2.4, "shotType": "medium_full", "cameraAngle": "low_angle", "cameraMove": "slow_push_in", "easing": "slowSettle", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "looks skyward under red sunset cloud", "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s14", "start": 27.6, "duration": 2.4, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "location": "town_square", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "holds gaze straight into lens", "lightingMood": "danger_red", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "a01", "target": "brick_single", "category": "physics_trajectory", "action": "pop_in_hover", "start": 1.1, "duration": 0.6, "easing": "spring_damped", "evidence": "ESTIMATED" },
    { "id": "a02", "target": "Noah", "category": "facial_expression", "action": "shocked", "start": 20.9, "duration": 0.9, "easing": "smoothstep", "mask": "face", "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "d01", "type": "sfx", "at": 1.15, "duration": 0.25, "subtype": "pop_soft_in", "rationale": "Brick pops in on spoken word brick" },
    { "id": "d02", "type": "sfx", "at": 3.88, "duration": 0.30, "subtype": "whoosh_light", "rationale": "Leads match-on-action tilt-up by -0.12 s" },
    { "id": "d03", "type": "sfx", "at": 6.28, "duration": 0.30, "subtype": "whoosh_fast", "rationale": "Leads whip-pan cut by -0.12 s" },
    { "id": "d04", "type": "sfx", "at": 20.78, "duration": 0.30, "subtype": "pop_c", "rationale": "Distinct pop variant on twist realization" },
    { "id": "d05", "type": "sfx", "at": 22.80, "duration": 0.65, "subtype": "impact_deep", "rationale": "Red brick shadow reveals overhead" }
  ]
}
```
