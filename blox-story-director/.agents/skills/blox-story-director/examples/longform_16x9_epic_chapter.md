# Worked Example 3 — 3-Minute 16:9 Epic Chapter (Long Mode)

> Demonstrates Section 7 long mode: 5 dignified chapters (`25–40 s` each, total `180 s`), `16:9` wider framing, respectful epic tone, single shared story bible, and `audioPolicy: "sfx_only"` default (`D1`).

## Full 5-Chapter Spine (`180 s` total)
1. **Ch 1 (0–34 s) — The Exile Decree:** Golden courtyard, quiet resolve, hero readable by `1.5 s`.
2. **Ch 2 (34–70 s) — Crossing the River:** Dawn riverbank, wide `16:9` boat framing, re-hook on the ferryman's vow.
3. **Ch 3 (70–108 s) — The Golden Deer:** Forest clearing, luminous dappled light, rising stakes and warning.
4. **Ch 4 (108–146 s) — The Call Across the Woods:** Dusk shift, urgent pacing, loyalty tested.
5. **Ch 5 (146–180 s) — The Oath to Return:** Amber sunset horizon, dignified resolve, closing chapter reflection.

## Chapter 1 Timeline Excerpt (`0–34 s`, `16:9`, `24 fps`)

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "example_epic_ch01",
  "title": "The Forest Vow — Chapter 1",
  "styleProfile": "PROFILE_B_CINEMATIC",
  "aspectRatio": "16:9",
  "resolution": { "width": 1280, "height": 720 },
  "fps": 24,
  "durationSeconds": 34.0,
  "audioPolicy": "sfx_only",
  "masterLoudnessLufs": -15.0,
  "subtitlePreset": "prestige_color_shift",
  "colorArc": [
    { "act": "courtyard_gold", "start": 0.0, "end": 20.0, "mood": "golden_hour", "targetLuma": 115, "targetWarmth": 36 },
    { "act": "departure", "start": 20.0, "end": 34.0, "mood": "golden_hour", "targetLuma": 100, "targetWarmth": 44 }
  ],
  "shots": [
    { "id": "c1_s01", "start": 0.0, "duration": 3.0, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince"], "action": "stands calmly under sunlit marble pillars", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s02", "start": 3.0, "duration": 3.0, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince", "King"], "action": "bows respectfully before father", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s03", "start": 6.0, "duration": 2.8, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince"], "action": "keeps calm expression as citizens murmur", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s04", "start": 8.8, "duration": 3.2, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "slowSettle", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince", "Companion"], "action": "steps forward beside companion in solidarity", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s05", "start": 12.0, "duration": 3.0, "shotType": "insert", "cameraAngle": "high_angle", "cameraMove": "slow_push_in", "easing": "smoothstep", "dofEnabled": true, "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Circlet"], "action": "lays royal circlet gently on sandstone table", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s06", "start": 15.0, "duration": 2.8, "shotType": "ots_left", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince", "Citizens"], "action": "turns toward grieving crowd", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s07", "start": 17.8, "duration": 2.2, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Prince"], "action": "raises hand in calm reassurance", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s08", "start": 20.0, "duration": 3.5, "shotType": "wide", "cameraAngle": "low_angle", "cameraMove": "crane_up", "easing": "cinematicEase", "location": "palace_gate", "lineOfActionSide": "A", "subjects": ["Prince", "Companion"], "action": "walks steadily through archway toward forest road", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s09", "start": 23.5, "duration": 3.5, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "slowSettle", "location": "palace_gate", "lineOfActionSide": "A", "subjects": ["Prince"], "action": "looks back once across silent city", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "c1_s10", "start": 27.0, "duration": 3.5, "shotType": "wide", "cameraAngle": "high_angle", "cameraMove": "slow_push_in", "easing": "gentleDrift", "location": "courtyard", "lineOfActionSide": "A", "subjects": ["Lamps"], "action": "watches lamps flicker in quiet courtyard", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "c1_s11", "start": 30.5, "duration": 3.5, "shotType": "extreme_wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "slowSettle", "location": "palace_gate", "lineOfActionSide": "A", "subjects": ["Prince", "Companion"], "action": "steps onto golden horizon path", "lightingMood": "golden_hour", "evidence": "ESTIMATED" }
  ],
  "animations": [],
  "decisions": [
    { "id": "d01", "type": "sfx", "at": 0.0, "duration": 20.0, "subtype": "courtyard_breeze", "rationale": "Soft morning wind establishes calm majesty" },
    { "id": "d02", "type": "sfx", "at": 12.2, "duration": 0.40, "subtype": "metal_set_soft", "rationale": "Circlet placed cleanly on stone" },
    { "id": "d03", "type": "sfx", "at": 20.0, "duration": 14.0, "subtype": "footsteps_stone", "rationale": "Steady dignified departure" }
  ]
}
```
