# Validation Scenario 1 — Roblox Superpower VO (Profile A, `sfx_only`)

Tests the skill against a fast-cut **45.0 s** vertical `9:16` Roblox superpower narrative with **script + VO only** and **`sfx_only`** audio policy (`PROFILE_A_FAST_CUT`).

---

## 1. Scenario Prompt
- **Input:** Original 45 s superpower story script + recorded VO (`30 fps`, `1080×1920`).
- **Premise:** *In this town, every kid gets a glowing timer on their wrist—mine started counting backward to zero.*
- **Constraint:** Creator explicitly requires **`sfx_only`** (no background music), rear wide angle during laughing crowd beat, forward walk on hero intro, center-prop caption nudge, and realistic cracked floor on awakening.

---

## 2. Schema-Valid Timeline JSON

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "val_s1_superpower_vo",
  "title": "The Backward Wrist Timer",
  "styleProfile": "PROFILE_A_FAST_CUT",
  "aspectRatio": "9:16",
  "resolution": { "width": 1080, "height": 1920 },
  "fps": 30,
  "durationSeconds": 45.0,
  "audioPolicy": "sfx_only",
  "masterLoudnessLufs": -14,
  "subtitlePreset": "studio_bold_center",
  "colorArc": [
    { "act": "Hook & Rule", "start": 0.0, "end": 12.0, "mood": "daylight", "targetLuma": 146, "targetWarmth": 20 },
    { "act": "Outcast", "start": 12.0, "end": 26.0, "mood": "overcast_rain", "targetLuma": 102, "targetWarmth": -10 },
    { "act": "Countdown Crisis", "start": 26.0, "end": 37.0, "mood": "midnight_cool_blue", "targetLuma": 76, "targetWarmth": -24 },
    { "act": "Awakening", "start": 37.0, "end": 45.0, "mood": "memory_gold", "targetLuma": 128, "targetWarmth": 36 }
  ],
  "shots": [
    { "id": "s1_01", "start": 0.0, "duration": 1.2, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 42, "distanceM": 3.0, "location": "town_plaza", "lineOfActionSide": "A", "subjects": ["teen_a"], "action": "Teen raises glowing cyan wrist timer showing ten hours", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_02", "start": 1.2, "duration": 1.1, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 32, "distanceM": 0.9, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "town_plaza", "lineOfActionSide": "A", "subjects": ["wrist_timer_a"], "action": "Golden ring blinks rapidly around digital wrist dial", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_03", "start": 2.3, "duration": 1.2, "shotType": "full", "cameraAngle": "low_angle", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 46, "distanceM": 4.4, "location": "town_plaza", "lineOfActionSide": "A", "subjects": ["teen_b"], "action": "Strong teen hoists blue sedan cleanly above shoulders", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_04", "start": 3.5, "duration": 1.3, "shotType": "medium_full", "cameraAngle": "eye_level", "cameraMove": "whip_pan", "easing": "easeInOut", "fovDeg": 44, "distanceM": 3.8, "motionBlur": "subtle", "location": "town_plaza", "lineOfActionSide": "A", "subjects": ["teen_c"], "action": "Invisible girl vanishes instantly leaving tiny shimmer puff", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_05", "start": 4.8, "duration": 1.6, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "tracking_front", "easing": "smoothstep", "fovDeg": 48, "distanceM": 5.4, "location": "school_courtyard", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Kai walks forward clutching cuffed sleeve over dim wrist", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_06", "start": 6.4, "duration": 1.5, "shotType": "insert", "cameraAngle": "top_down", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 30, "distanceM": 0.8, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "school_courtyard", "lineOfActionSide": "A", "subjects": ["wrist_timer_kai"], "action": "Red cracked timer ticks backward from 00:12 to 00:11", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_07", "start": 7.9, "duration": 1.9, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 50, "distanceM": 6.5, "location": "school_courtyard", "lineOfActionSide": "A", "subjects": ["mc_kai", "crowd_laughing"], "action": "Rear wide shot covers Kai's back while five classmates point and laugh", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_08", "start": 9.8, "duration": 2.2, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.005, "motionBlur": "off", "location": "school_courtyard", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Kai pulls hoodie cuff tight hiding blinking red dial", "expressions": { "mc_kai": "sad_embarrassed" }, "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s1_09", "start": 12.0, "duration": 1.8, "shotType": "wide", "cameraAngle": "high_angle", "cameraMove": "crane_down", "easing": "slowSettle", "fovDeg": 50, "distanceM": 8.0, "location": "rain_alley", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Kai hurries home through glistening rain-soaked side street", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_10", "start": 13.8, "duration": 1.6, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "tracking_side", "easing": "gentleDrift", "fovDeg": 42, "distanceM": 3.2, "location": "rain_alley", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Raindrops splash off backpack as Kai glances down at wrist", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_11", "start": 15.4, "duration": 1.7, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 38, "distanceM": 2.3, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "bus_stop", "lineOfActionSide": "A", "subjects": ["kid_stranger", "mc_kai"], "action": "Little kid drops umbrella beneath flickering bus-stop lamp", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_12", "start": 17.1, "duration": 1.6, "shotType": "full", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 46, "distanceM": 4.2, "location": "bus_stop", "lineOfActionSide": "A", "subjects": ["mc_kai", "kid_stranger"], "action": "Kai retrieves umbrella and holds it steadily over shivering kid", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_13", "start": 18.7, "duration": 1.5, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 32, "distanceM": 1.0, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "bus_stop", "lineOfActionSide": "A", "subjects": ["wrist_timer_kai"], "action": "Red countdown pauses briefly emitting warm gold spark", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_14", "start": 20.2, "duration": 1.8, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 42, "distanceM": 3.0, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "bus_stop", "lineOfActionSide": "A", "subjects": ["mc_kai", "kid_stranger"], "action": "Kid smiles gratefully holding Kai's hand beside bench", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_15", "start": 22.0, "duration": 2.0, "shotType": "wide", "cameraAngle": "low_angle", "cameraMove": "impact_shake", "easing": "easeOut", "fovDeg": 50, "distanceM": 6.4, "motionBlur": "subtle", "location": "street_corner", "lineOfActionSide": "A", "subjects": ["runaway_truck", "kid_stranger"], "action": "Runaway truck skids across wet intersection straight toward bus stop", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_16", "start": 24.0, "duration": 2.0, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "tracking_behind", "easing": "smoothstep", "fovDeg": 44, "distanceM": 3.4, "location": "street_corner", "lineOfActionSide": "A", "subjects": ["mc_kai", "kid_stranger"], "action": "Kai sprints forward between bench and skidding headlights", "lightingMood": "overcast_rain", "evidence": "ESTIMATED" },
    { "id": "s1_17", "start": 26.0, "duration": 1.8, "shotType": "close_up", "cameraAngle": "dutch_angle", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "street_corner", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Blue headlight glow hits Kai's eyes as timer hits 00:03", "expressions": { "mc_kai": "determined_fear" }, "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s1_18", "start": 27.8, "duration": 1.6, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 30, "distanceM": 0.8, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "street_corner", "lineOfActionSide": "A", "subjects": ["wrist_timer_kai"], "action": "Digits flicker sharply 00:02 then 00:01 emitting blue shock sparks", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s1_19", "start": 29.4, "duration": 2.2, "shotType": "wide", "cameraAngle": "ground_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 52, "distanceM": 5.8, "location": "street_corner", "lineOfActionSide": "A", "subjects": ["mc_kai", "runaway_truck"], "action": "Kai plants both boots firmly against asphalt facing towering bumper", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s1_20", "start": 31.6, "duration": 2.4, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 36, "distanceM": 1.9, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "street_corner", "lineOfActionSide": "A", "subjects": ["mc_kai"], "action": "Everything slows to droplets hovering midair as timer clicks 00:00", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s1_21", "start": 34.0, "duration": 3.0, "shotType": "wide", "cameraAngle": "ground_level", "cameraMove": "impact_shake", "easing": "easeOut", "fovDeg": 52, "distanceM": 6.8, "motionBlur": "subtle", "location": "street_corner", "lineOfActionSide": "neutral", "subjects": ["mc_kai", "asphalt_ground"], "action": "Realistic fractured pavement cracks radiate outward from Kai's boots", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s1_22", "start": 37.0, "duration": 2.8, "shotType": "extreme_wide", "cameraAngle": "high_angle", "cameraMove": "crane_up", "easing": "cinematicEase", "fovDeg": 54, "distanceM": 14.0, "location": "street_corner", "lineOfActionSide": "neutral", "subjects": ["mc_kai", "crowd_npc"], "action": "Golden dome freezes rain and stops truck inches from astonished crowd", "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s1_23", "start": 39.8, "duration": 2.6, "shotType": "medium", "cameraAngle": "low_angle", "cameraMove": "partial_orbit", "easing": "smootherstep", "fovDeg": 42, "distanceM": 3.2, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "street_corner", "lineOfActionSide": "neutral", "subjects": ["mc_kai"], "action": "Gold infinity symbol replaces zero on Kai's glowing wrist", "expressions": { "mc_kai": "awe_relief" }, "lightingMood": "memory_gold", "evidence": "ESTIMATED" },
    { "id": "s1_24", "start": 42.4, "duration": 2.6, "shotType": "two_shot", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 44, "distanceM": 3.8, "location": "street_corner", "lineOfActionSide": "neutral", "subjects": ["mc_kai", "kid_stranger"], "action": "Kid hugs relieved Kai while golden particles drift skyward", "lightingMood": "memory_gold", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "s1_an_vanish", "target": "teen_c", "category": "vfx", "action": "instant_invisible_mesh_hide", "start": 3.8, "duration": 0.4, "intensity": 1.0, "easing": "easeOut", "layerOrder": 3, "mask": "overlay", "evidence": "ESTIMATED" },
    { "id": "s1_an_walk", "target": "mc_kai", "category": "locomotion", "action": "forward_walk_shy", "start": 4.8, "duration": 1.6, "intensity": 1.0, "easing": "linear", "layerOrder": 1, "mask": "full_body", "evidence": "ESTIMATED" },
    { "id": "s1_an_cracks", "target": "asphalt_ground", "category": "physics_trajectory", "action": "fractured_ground_shockwave", "start": 34.0, "duration": 1.8, "intensity": 1.5, "easing": "easeOut", "layerOrder": 2, "mask": "overlay", "evidence": "ESTIMATED" },
    { "id": "s1_an_hair", "target": "mc_kai", "category": "hair_secondary", "action": "shockwave_back_flutter", "start": 34.0, "duration": 5.5, "intensity": 1.3, "easing": "slowSettle", "layerOrder": 4, "mask": "head_only", "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "s1_pop1", "type": "sfx", "at": 0.1, "duration": 0.17, "subtype": "pop_soft_in", "gainDb": -7, "rationale": "Hook glowing wrist dial pop." },
    { "id": "s1_pop2", "type": "sfx", "at": 1.25, "duration": 0.23, "subtype": "pop_c", "gainDb": -7, "rationale": "Rotated pop variant on dial macro." },
    { "id": "s1_pop3", "type": "sfx", "at": 2.35, "duration": 0.76, "subtype": "pop_b", "gainDb": -6, "rationale": "Rotated pop variant on sedan lift proof." },
    { "id": "s1_wh1", "type": "sfx", "at": 3.38, "duration": 0.23, "leadSeconds": 0.12, "subtype": "whoosh_quick", "gainDb": -6, "rationale": "Whip-pan bridge leading vanish proof by 0.12s." },
    { "id": "s1_sub_nudge", "type": "subtitle", "at": 6.4, "duration": 1.5, "positionYPercent": 79, "highlightColorHex": "#FFD84A", "text": "00:11", "rationale": "Nudge center caption to 79% Y to keep wrist timer unobstructed." },
    { "id": "s1_rain", "type": "sfx", "at": 12.0, "duration": 19.0, "subtype": "rain_light", "gainDb": -13, "rationale": "Continuous overcast ambience bed in sfx_only mode." },
    { "id": "s1_tick", "type": "sfx", "at": 27.8, "duration": 2.98, "subtype": "clock_tick", "gainDb": -7, "rationale": "Subtle countdown tension bed under final seconds." },
    { "id": "s1_riser", "type": "sfx", "at": 31.69, "duration": 2.31, "subtype": "riser_burst", "gainDb": -5, "rationale": "End-locked riser_burst peaking strictly at 34.00s ground crack impact." },
    { "id": "s1_sil", "type": "silence_prep", "at": 31.0, "duration": 0.65, "rationale": "Fade rain ambience before 00:00 freeze for dramatic contrast." },
    { "id": "s1_hit", "type": "sfx", "at": 34.0, "duration": 0.8, "subtype": "thunder", "gainDb": -4, "rationale": "Shockwave bass impact synchronized with realistic cracked floor." },
    { "id": "s1_bell", "type": "sfx", "at": 42.6, "duration": 0.86, "subtype": "bell_pop", "gainDb": -10, "rationale": "Warm chime after hug settles." }
  ],
  "notes": "Validation Scenario 1: 24 shots, 32.0 cuts/min, median 1.80s, strict sfx_only compliance."
}
```
