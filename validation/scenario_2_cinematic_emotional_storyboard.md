# Validation Scenario 2 — Cinematic Emotional Storyboard (Profile B, `music_and_sfx`)

Tests the skill against a **75.0 s** dramatic storyboard (`PROFILE_B_CINEMATIC`, `1:1` square homage to `REF_09`, `24 fps`, `1080×1080`, **`music_and_sfx`**).

---

## 1. Scenario Prompt
- **Input:** Detailed scene-by-scene storyboard + dialogue VO (`24 fps`, `1:1` square).
- **Premise:** *A retired champion returns to an empty gym after losing his brother's watch—only to find his little sister training in the corner.*
- **Requirements:** `PROFILE_B_CINEMATIC` cadence (`16–25 cuts/min`, median `2.0–3.33 s`), `prestige_color_shift` captions (`#FFFFFF -> #FF3B30 -> #4B8BFF`), `slowSettle`/`cinematicEase` motion, `music_and_sfx` ducked cleanly, `~2.2 s` trailing silent breath card.

---

## 2. Schema-Valid Timeline JSON

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "val_s2_emotional_storyboard",
  "title": "The Empty Ring",
  "styleProfile": "PROFILE_B_CINEMATIC",
  "aspectRatio": "1:1",
  "resolution": { "width": 1080, "height": 1080 },
  "fps": 24,
  "durationSeconds": 75.0,
  "audioPolicy": "music_and_sfx",
  "masterLoudnessLufs": -14,
  "subtitlePreset": "prestige_color_shift",
  "colorArc": [
    { "act": "Amber Memory", "start": 0.0, "end": 22.0, "mood": "warm_interior", "targetLuma": 104, "targetWarmth": 42 },
    { "act": "Cold Rain Absence", "start": 22.0, "end": 48.0, "mood": "overcast_rain", "targetLuma": 68, "targetWarmth": -18 },
    { "act": "Conflict & Breakdown", "start": 48.0, "end": 60.0, "mood": "danger_red", "targetLuma": 62, "targetWarmth": 28 },
    { "act": "Quiet Resolution", "start": 60.0, "end": 75.0, "mood": "memory_gold", "targetLuma": 98, "targetWarmth": 34 }
  ],
  "shots": [
    { "id": "s2_01", "start": 0.0, "duration": 3.2, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 48, "distanceM": 6.4, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["gym_ring"], "action": "Warm amber shafts cut dust above deserted boxing ring at dusk", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_02", "start": 3.2, "duration": 3.2, "shotType": "insert", "cameraAngle": "top_down", "cameraMove": "slow_push_in", "easing": "slowSettle", "fovDeg": 32, "distanceM": 0.9, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["brass_watch"], "action": "Cracked brass pocket watch rests beside frayed hand wraps on wooden bench", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_03", "start": 6.4, "duration": 3.2, "shotType": "full", "cameraAngle": "low_angle", "cameraMove": "tracking_front", "easing": "smoothstep", "fovDeg": 44, "distanceM": 4.8, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel pushes open rusted gym door and walks slowly inside", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_04", "start": 9.6, "duration": 3.3, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 40, "distanceM": 3.2, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel scans empty heavy bags with guarded hollow expression", "expressions": { "mc_daniel": "weary" }, "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_05", "start": 12.9, "duration": 3.3, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 36, "distanceM": 2.1, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel rests gloved knuckles against taped corner post", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_06", "start": 16.2, "duration": 3.3, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 34, "distanceM": 1.1, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["framed_photo"], "action": "Framed photo shows brothers smiling beside championship belt", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_07", "start": 19.5, "duration": 2.5, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 32, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.006, "motionBlur": "off", "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel turns away quietly as distant thunder rumbles", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s2_08", "start": 22.0, "duration": 3.6, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "crane_down", "easing": "slowSettle", "fovDeg": 50, "distanceM": 7.4, "location": "gym_exterior", "lineOfActionSide": "neutral", "subjects": ["gym_building"], "action": "Heavy rain pounds brick gym exterior under cold streetlights", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_09", "start": 25.6, "duration": 3.4, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 48, "distanceM": 6.0, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["sis_maya", "heavy_bag"], "action": "Small silhouette swings oversized leather gloves into worn heavy bag", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_10", "start": 29.0, "duration": 3.2, "shotType": "ots_left", "cameraAngle": "eye_level", "cameraMove": "handheld_subtle", "easing": "gentleDrift", "fovDeg": 40, "distanceM": 2.8, "dofEnabled": true, "dofMaxBlur": 0.004, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel", "sis_maya"], "action": "Camera over Daniel's shoulder frames Maya throwing shaky combinations", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_11", "start": 32.2, "duration": 3.0, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 40, "distanceM": 2.9, "dofEnabled": true, "dofMaxBlur": 0.004, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["sis_maya"], "action": "Maya breathes hard wiping rain-dampened bangs from eyes", "expressions": { "sis_maya": "stubborn_tired" }, "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_12", "start": 35.2, "duration": 3.6, "shotType": "ots_right", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 38, "distanceM": 2.6, "dofEnabled": true, "dofMaxBlur": 0.004, "motionBlur": "off", "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["sis_maya", "mc_daniel"], "action": "Maya freezes recognizing Daniel standing in shadowed doorway", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_13", "start": 38.8, "duration": 3.2, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 44, "distanceM": 3.8, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel", "sis_maya"], "action": "Both siblings stand motionless beneath dripping skylight seam", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_14", "start": 42.0, "duration": 3.0, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "fovDeg": 32, "distanceM": 1.0, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["brass_watch"], "action": "Maya gently pulls cracked brass watch from oversized hoodie pocket", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_15", "start": 45.0, "duration": 3.0, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 32, "distanceM": 1.4, "dofEnabled": true, "dofMaxBlur": 0.006, "motionBlur": "off", "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel's eyes widen sharply seeing brother's intact watch chain", "expressions": { "mc_daniel": "shock_disbelief" }, "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s2_16", "start": 48.0, "duration": 2.8, "shotType": "medium_close_up", "cameraAngle": "dutch_angle", "cameraMove": "handheld_subtle", "easing": "gentleDrift", "fovDeg": 38, "distanceM": 2.2, "dofEnabled": true, "dofMaxBlur": 0.004, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel steps forward shouting how dangerous the gym is alone", "expressions": { "mc_daniel": "angry_afraid" }, "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s2_17", "start": 50.8, "duration": 2.8, "shotType": "close_up", "cameraAngle": "low_angle", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["sis_maya"], "action": "Maya clenches tear-streaked fists yelling she kept his promise", "expressions": { "sis_maya": "crying_defiant" }, "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s2_18", "start": 53.6, "duration": 3.4, "shotType": "static_emotional_cu", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 32, "distanceM": 1.4, "dofEnabled": true, "dofMaxBlur": 0.006, "motionBlur": "off", "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel"], "action": "Daniel freezes in silence as red rim fades from clenched jaw", "expressions": { "mc_daniel": "broken_realization" }, "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s2_19", "start": 57.0, "duration": 3.0, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "fovDeg": 42, "distanceM": 3.2, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel", "sis_maya"], "action": "Daniel kneels slowly extending steady open arms toward Maya", "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "s2_20", "start": 60.0, "duration": 3.8, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "partial_orbit", "easing": "smootherstep", "fovDeg": 42, "distanceM": 3.0, "dofEnabled": true, "dofMaxBlur": 0.004, "location": "boxing_gym_corner", "lineOfActionSide": "A", "subjects": ["mc_daniel", "sis_maya"], "action": "Siblings embrace tightly as golden bulb warmth brightens softly", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s2_21", "start": 63.8, "duration": 3.6, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 44, "distanceM": 4.2, "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["mc_daniel", "sis_maya"], "action": "Daniel carefully wraps Maya's hands beside illuminated ring ropes", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s2_22", "start": 67.4, "duration": 3.4, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.006, "motionBlur": "off", "location": "boxing_gym", "lineOfActionSide": "A", "subjects": ["sis_maya"], "action": "Maya looks up smiling faintly ready for first round", "expressions": { "sis_maya": "hopeful" }, "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s2_23", "start": 70.8, "duration": 4.2, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 48, "distanceM": 6.8, "location": "boxing_gym", "lineOfActionSide": "neutral", "subjects": ["mc_daniel", "sis_maya", "gym_ring"], "action": "Siblings step together under warm lamp into quiet PART 2 fade", "lightingMood": "memory_gold", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "s2_an_maya_bag", "target": "sis_maya", "category": "upper_body", "action": "boxing_jab_cross_combo", "start": 25.6, "duration": 6.4, "intensity": 0.9, "easing": "easeOut", "layerOrder": 2, "mask": "upper_body", "evidence": "ESTIMATED" },
    { "id": "s2_an_daniel_face", "target": "mc_daniel", "category": "facial_expression", "action": "jaw_soften_grief", "start": 53.6, "duration": 3.4, "intensity": 1.0, "easing": "slowSettle", "layerOrder": 4, "mask": "face", "evidence": "ESTIMATED" },
    { "id": "s2_an_maya_hair", "target": "sis_maya", "category": "hair_secondary", "action": "damp_fringe_settle", "start": 29.0, "duration": 4.0, "intensity": 0.8, "easing": "gentleDrift", "layerOrder": 3, "mask": "head_only", "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "s2_music_main", "type": "music_cue", "at": 0.0, "duration": 72.8, "subtype": "soft_piano_strings", "gainDb": -17, "rationale": "Single cohesive emotional bed ducked under VO; ends cleanly 2.2s before final frame." },
    { "id": "s2_rain_bed", "type": "sfx", "at": 22.0, "duration": 29.5, "subtype": "rain_light", "gainDb": -14, "rationale": "Rain ambience grounding exterior-to-interior grief act." },
    { "id": "s2_sub_calm", "type": "subtitle", "at": 6.6, "duration": 1.4, "positionYPercent": 86, "highlightColorHex": "#FFFFFF", "text": "BROTHER", "rationale": "Calm white act color for prestige_color_shift." },
    { "id": "s2_sub_tension", "type": "subtitle", "at": 48.2, "duration": 1.6, "positionYPercent": 86, "highlightColorHex": "#FF3B30", "text": "ALONE", "rationale": "Tension orange-red shift matching emotional outburst." },
    { "id": "s2_sil_prep", "type": "silence_prep", "at": 52.8, "duration": 0.8, "rationale": "0.8s rain/music ducking before Daniel's silent realization CU." },
    { "id": "s2_sub_grief", "type": "subtitle", "at": 54.0, "duration": 1.8, "positionYPercent": 86, "highlightColorHex": "#4B8BFF", "text": "PROMISE", "rationale": "Cool blue shift marking grief-to-resolution turn." },
    { "id": "s2_bell_hug", "type": "sfx", "at": 61.5, "duration": 0.86, "subtype": "bell_pop", "gainDb": -11, "rationale": "Gentle warm chime after embrace lands." },
    { "id": "s2_part2_card", "type": "graphic_overlay", "at": 72.8, "duration": 2.2, "subtype": "part_2_card", "text": "PART 2", "rationale": "Measured 2.2s silent trailing breath card matching REF_09 prestige ending." }
  ],
  "notes": "Validation Scenario 2: 23 shots, 18.4 cuts/min, median 3.2s, exact Profile B prestige cadence."
}
```
