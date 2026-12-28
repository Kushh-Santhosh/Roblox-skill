# Worked Example 2 — Profile B Cinematic Drama (Distilled from `07_PROJECTS/`)

> Structure inspired by our foundation episodes (`HeroCinemaDemo`, `Video 004`, `Video 005`): slower `24 fps` filmic cadence, weighted camera eases, warm-vs-cold colour arc, and `sfx_only` default (`D1`).

- **Format:** `9:16` (`720x1280`), `24 fps`, `20.0 s` excerpt
- **Audio policy:** `sfx_only` (ambient rain + quiet room tone + physical SFX; no music unless approved at GATE 1)

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "example_cinematic_letter",
  "title": "The Unopened Letter (Excerpt)",
  "styleProfile": "PROFILE_B_CINEMATIC",
  "aspectRatio": "9:16",
  "resolution": { "width": 720, "height": 1280 },
  "fps": 24,
  "durationSeconds": 20.0,
  "audioPolicy": "sfx_only",
  "masterLoudnessLufs": -15.5,
  "subtitlePreset": "prestige_color_shift",
  "colorArc": [
    { "act": "warm_memory", "start": 0.0, "end": 8.0, "mood": "memory_gold", "targetLuma": 108, "targetWarmth": 42 },
    { "act": "cold_present", "start": 8.0, "end": 20.0, "mood": "overcast_rain", "targetLuma": 78, "targetWarmth": -28 }
  ],
  "shots": [
    { "id": "s01", "start": 0.0, "duration": 2.8, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "slowSettle", "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Grandma Rose"], "action": "sets warm teacup beside folded note", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s02", "start": 2.8, "duration": 3.0, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Grandma Rose"], "action": "smiles softly at boy leaving room", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s03", "start": 5.8, "duration": 2.2, "shotType": "insert", "cameraAngle": "high_angle", "cameraMove": "slow_push_in", "easing": "smoothstep", "dofEnabled": true, "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Letter"], "action": "slides unopened letter under saucer", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s04", "start": 8.0, "duration": 3.2, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "location": "porch_rain", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "stands motionless watching rain stop mid-air", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s05", "start": 11.2, "duration": 2.8, "shotType": "ots_left", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Noah", "Saucer"], "action": "lifts saucer revealing dry yellowed envelope", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s06", "start": 14.0, "duration": 3.0, "shotType": "insert", "cameraAngle": "high_angle", "cameraMove": "slow_push_in", "easing": "smoothstep", "dofEnabled": true, "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Letter"], "action": "unfolds handwritten page cleanly below center", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s07", "start": 17.0, "duration": 3.0, "shotType": "static_emotional_cu", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "location": "kitchen", "lineOfActionSide": "A", "subjects": ["Noah"], "action": "lowers head as single tear forms", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "a01", "target": "caption_y", "category": "subtitle_anim", "action": "nudge_low_for_letter", "start": 14.0, "duration": 3.0, "easing": "smoothstep", "mask": "overlay", "parameters": { "centerY": 0.79 }, "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "d01", "type": "sfx", "at": 0.0, "duration": 8.0, "subtype": "room_tone_warm", "rationale": "Grounded interior presence" },
    { "id": "d02", "type": "sfx", "at": 5.8, "duration": 0.35, "subtype": "ceramic_clink", "rationale": "Matches saucer contact" },
    { "id": "d03", "type": "sfx", "at": 8.0, "duration": 3.2, "subtype": "rain_light", "rationale": "Shifts acoustic space to cold porch" },
    { "id": "d04", "type": "sfx", "at": 14.1, "duration": 0.50, "subtype": "paper_unfold", "rationale": "Matches envelope opening" }
  ]
}
```
