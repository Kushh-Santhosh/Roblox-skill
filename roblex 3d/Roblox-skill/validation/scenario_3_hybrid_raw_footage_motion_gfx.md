# Validation Scenario 3 — Hybrid Raw Footage & Motion Graphics (Profile C, `music_and_sfx`)

Tests the skill against a **36.0 s** vertical `9:16` talking-head + Roblox split-card explainer (`PROFILE_C_KINETIC_HYBRID`, `30 fps`, `1080×1920`, **`music_and_sfx`**).

---

## 1. Scenario Prompt
- **Input:** Raw talking-head A-roll + 3D Roblox storyboard-vs-final renders (`30 fps`, `9:16`).
- **Premise:** *Why 3 camera rules tripled viewer watch time on our 3D shorts.*
- **Requirements:** `PROFILE_C_KINETIC_HYBRID` cadence (`25–42 cuts/min`), `editorial_mixed_serif` typography (`Inter` + `Playfair Display Italic`), split-card presentation plate (matching `REF_11` & `REF_26`), J/L-cut rhythm, scale-punch jump-cut disguise, and crisp `-0.12 s` whoosh leads.

---

## 2. Schema-Valid Timeline JSON

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "val_s3_hybrid_editorial",
  "title": "3 Camera Rules For 3D Reels",
  "styleProfile": "PROFILE_C_KINETIC_HYBRID",
  "aspectRatio": "9:16",
  "resolution": { "width": 1080, "height": 1920 },
  "fps": 30,
  "durationSeconds": 36.0,
  "audioPolicy": "music_and_sfx",
  "masterLoudnessLufs": -14,
  "subtitlePreset": "editorial_mixed_serif",
  "colorArc": [
    { "act": "Hook & Thesis", "start": 0.0, "end": 8.0, "mood": "warm_interior", "targetLuma": 134, "targetWarmth": 22 },
    { "act": "Rule Plates", "start": 8.0, "end": 28.0, "mood": "graphic_neutral", "targetLuma": 188, "targetWarmth": 8 },
    { "act": "Closing CTA", "start": 28.0, "end": 36.0, "mood": "warm_interior", "targetLuma": 136, "targetWarmth": 20 }
  ],
  "shots": [
    { "id": "s3_01", "start": 0.0, "duration": 1.6, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 38, "distanceM": 2.0, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host gestures sharply introducing camera retention secret", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_02", "start": 1.6, "duration": 1.9, "shotType": "split_screen", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["before_clip", "after_clip"], "action": "Split comparison contrasts flat static shot beside eased cinematic shot", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_03", "start": 3.5, "duration": 1.7, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 42, "distanceM": 2.5, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Scale punch frames host closer while naming Rule One", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_04", "start": 5.2, "duration": 1.6, "shotType": "graphic_plate", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["title_rule_1"], "action": "Minimal off-white plate reveals Rule 01: Wide Room Clarity", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_05", "start": 6.8, "duration": 1.8, "shotType": "split_screen", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["storyboard_tile", "final_tile"], "action": "Storyboard panel slides beside wide 3D render showing hero and threat", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_06", "start": 8.6, "duration": 2.0, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 50, "distanceM": 6.0, "location": "roblox_bedroom_demo", "lineOfActionSide": "A", "subjects": ["demo_hero", "demo_threat"], "action": "B-roll demonstrates pulling camera back so full action reads clearly", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "s3_07", "start": 10.6, "duration": 1.9, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "handheld_subtle", "easing": "gentleDrift", "fovDeg": 38, "distanceM": 2.0, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host reacts explaining cramped zooms confuse mobile viewers", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_08", "start": 12.5, "duration": 1.7, "shotType": "graphic_plate", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["grid_collage"], "action": "2x2 grid collage populates four framed shot examples sequentially", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_09", "start": 14.2, "duration": 1.8, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 38, "distanceM": 1.9, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host raises two fingers introducing weighted easing curves", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_10", "start": 16.0, "duration": 2.1, "shotType": "graphic_plate", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["easing_graph"], "action": "Animated curve compares robotic linear spike against smooth slowSettle arc", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_11", "start": 18.1, "duration": 2.2, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "roblox_hallway_demo", "lineOfActionSide": "A", "subjects": ["demo_hero"], "action": "Clean demo clip glides gracefully into emotional character close-up", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "s3_12", "start": 20.3, "duration": 1.7, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 42, "distanceM": 2.4, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host points upward toward Rule Three overlay cutout", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_13", "start": 22.0, "duration": 1.9, "shotType": "graphic_plate", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["axis_diagram"], "action": "Top-down diagram illustrates 180-degree line of action across two actors", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_14", "start": 23.9, "duration": 2.1, "shotType": "ots_left", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 40, "distanceM": 2.8, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "roblox_hallway_demo", "lineOfActionSide": "A", "subjects": ["demo_hero", "demo_friend"], "action": "Matching OTS shot holds consistent screen direction on both actors", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s3_15", "start": 26.0, "duration": 2.0, "shotType": "ots_right", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 40, "distanceM": 2.8, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "roblox_hallway_demo", "lineOfActionSide": "A", "subjects": ["demo_friend", "demo_hero"], "action": "Reverse reaction maintains identical eyeline geometry on side A", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "s3_16", "start": 28.0, "duration": 2.2, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 38, "distanceM": 2.0, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host delivers crisp summary connecting all three rules to retention", "lightingMood": "warm_interior", "evidence": "ESTIMATED" },
    { "id": "s3_17", "start": 30.2, "duration": 2.8, "shotType": "graphic_plate", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 45, "distanceM": 3.0, "location": "graphic_canvas", "lineOfActionSide": "neutral", "subjects": ["summary_card"], "action": "Three-item summary card stamps Wide, Eased, Consistent cleanly", "lightingMood": "graphic_neutral", "evidence": "ESTIMATED" },
    { "id": "s3_18", "start": 33.0, "duration": 3.0, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "slowSettle", "fovDeg": 42, "distanceM": 2.6, "location": "creator_desk", "lineOfActionSide": "neutral", "subjects": ["host"], "action": "Host nods toward lens ending cleanly with bookmark call-to-action", "lightingMood": "warm_interior", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "s3_an_split", "target": "storyboard_tile", "category": "motion_graphic", "action": "slide_card_in", "start": 6.8, "duration": 0.34, "intensity": 1.0, "easing": "smootherstep", "layerOrder": 4, "mask": "overlay", "evidence": "ESTIMATED" },
    { "id": "s3_an_grid", "target": "grid_collage", "category": "motion_graphic", "action": "stagger_2x2_pop_012s", "start": 12.5, "duration": 0.65, "intensity": 1.0, "easing": "spring_damped", "layerOrder": 4, "mask": "overlay", "evidence": "ESTIMATED" },
    { "id": "s3_an_graph", "target": "easing_graph", "category": "motion_graphic", "action": "bezier_curve_draw", "start": 16.0, "duration": 1.4, "intensity": 1.0, "easing": "cinematicEase", "layerOrder": 3, "mask": "overlay", "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "s3_music", "type": "music_cue", "at": 0.0, "duration": 35.5, "subtype": "minimal_editorial_pulse", "gainDb": -19, "rationale": "Subtle warm rhythmic bed ducked under talking-head voiceover." },
    { "id": "s3_wh1", "type": "sfx", "at": 6.68, "duration": 0.15, "leadSeconds": 0.12, "subtype": "whoosh_short", "gainDb": -7, "rationale": "Leads split-card storyboard plate entry by 0.12s." },
    { "id": "s3_pop1", "type": "sfx", "at": 6.88, "duration": 0.17, "subtype": "pop_soft_in", "gainDb": -8, "rationale": "Soft entrance pop as storyboard tile settles (0.20s after whoosh lead)." },
    { "id": "s3_pop2", "type": "sfx", "at": 12.55, "duration": 0.12, "subtype": "pop_soft", "gainDb": -8, "rationale": "Rotated pop variant on collage tile 1." },
    { "id": "s3_pop3", "type": "sfx", "at": 12.75, "duration": 0.23, "subtype": "pop_c", "gainDb": -8, "rationale": "Rotated pop variant on collage tile 2 (>= 0.18s spacing)." },
    { "id": "s3_sub1", "type": "subtitle", "at": 5.2, "duration": 1.6, "positionYPercent": 54, "highlightColorHex": "#FFD84A", "text": "Wide clarity", "rationale": "Mixed-font editorial subtitle pairing Inter + Playfair Display Italic." },
    { "id": "s3_tr_sum", "type": "transition", "at": 30.2, "duration": 0.3, "leadSeconds": 0.12, "subtype": "slide_card", "rationale": "Slide card transition into closing summary checklist." }
  ],
  "notes": "Validation Scenario 3: 18 shots, 30.0 cuts/min, median 1.90s, Profile C hybrid cadence."
}
```
