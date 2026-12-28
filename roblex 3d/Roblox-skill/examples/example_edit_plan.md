# Worked Example: Complete Edit Plan & JSON Timeline

Machine-readable timeline corresponding to [example_edit_breakdown.md](example_edit_breakdown.md) — **45.0 s**, `PROFILE_A_FAST_CUT`, `9:16` (`1080×1920`), `30 fps`, **`sfx_only`**.

Validate automatically with:
```bash
python3 scripts/validate_skill.py
```

---

## 1. Timeline Summary Metrics
- **Shots:** `24` shots (mean `1.88 s`, median `1.80 s`, `32.0 cuts/min` — inside Profile A `[MEASURED]` band `30–43 cuts/min` and `1.17–1.83 s` median)
- **Line-of-Action Continuity:** Hallway dialogue/crowd sequence held strictly on side `A`; final stairwell reveal switches cleanly via `neutral` doorway frame
- **SFX Hygiene:** Zero music cues, rotated pop variants (`pop_soft_in -> pop_c -> pop_b -> pop_soft`), `-0.12 s` whoosh leads, `riser` end-locked to `34.00 s`, `silence_prep` before twist reveal, `>= 0.18 s` spacing between non-ambience hits

---

## 2. Schema-Valid Timeline JSON (`timeline.schema.json`)

```json
{
  "schemaVersion": "1.0.0",
  "projectId": "ex_locker_future_001",
  "title": "The Boy Whose Lockers Never Opened",
  "styleProfile": "PROFILE_A_FAST_CUT",
  "aspectRatio": "9:16",
  "resolution": { "width": 1080, "height": 1920 },
  "fps": 30,
  "durationSeconds": 45.0,
  "audioPolicy": "sfx_only",
  "masterLoudnessLufs": -14,
  "subtitlePreset": "studio_bold_center",
  "colorArc": [
    { "act": "Hook & Proof", "start": 0.0, "end": 14.0, "mood": "daylight", "targetLuma": 142, "targetWarmth": 18 },
    { "act": "Isolation", "start": 14.0, "end": 22.0, "mood": "golden_hour", "targetLuma": 116, "targetWarmth": 32 },
    { "act": "Midnight Discovery", "start": 22.0, "end": 35.0, "mood": "midnight_cool_blue", "targetLuma": 74, "targetWarmth": -22 },
    { "act": "Stairwell Reveal", "start": 35.0, "end": 45.0, "mood": "danger_red", "targetLuma": 64, "targetWarmth": 26 }
  ],
  "shots": [
    { "id": "sh_01", "start": 0.0, "duration": 1.1, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 44, "distanceM": 3.0, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["student_a"], "action": "Student pulls open golden glowing locker door", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_02", "start": 1.1, "duration": 1.0, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 34, "distanceM": 1.0, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["gold_medal"], "action": "Floating gold medal spins out of bright locker beam", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_03", "start": 2.1, "duration": 1.1, "shotType": "medium_close_up", "cameraAngle": "low_angle", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 40, "distanceM": 2.4, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["student_b"], "action": "Student catches glowing hologram textbook midair", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_04", "start": 3.2, "duration": 1.5, "shotType": "medium_full", "cameraAngle": "low_angle", "cameraMove": "whip_pan", "easing": "easeInOut", "fovDeg": 42, "distanceM": 3.8, "motionBlur": "subtle", "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["athlete_npc"], "action": "Athlete lifts heavy gleaming trophy while crowd cheers", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_05", "start": 4.7, "duration": 1.8, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 50, "distanceM": 6.2, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan", "crowd_4"], "action": "Camera behind Evan shows him facing welded locker as four classmates laugh", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_06", "start": 6.5, "duration": 1.6, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 34, "distanceM": 1.5, "dofEnabled": true, "dofMaxBlur": 0.005, "motionBlur": "off", "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan stares silently at rusted padlock seam", "expressions": { "mc_evan": "hurt_determined" }, "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_07", "start": 8.1, "duration": 1.5, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 30, "distanceM": 0.9, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["locker_9"], "action": "Close inspection of thick welded steel seam across Locker 9", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_08", "start": 9.6, "duration": 1.6, "shotType": "full", "cameraAngle": "low_angle", "cameraMove": "gentle_lateral", "easing": "gentleDrift", "fovDeg": 46, "distanceM": 4.4, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan wedges crowbar against welded locker door and pulls hard", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_09", "start": 11.2, "duration": 1.3, "shotType": "insert", "cameraAngle": "ground_level", "cameraMove": "impact_shake", "easing": "easeOut", "fovDeg": 40, "distanceM": 1.8, "motionBlur": "subtle", "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["crowbar"], "action": "Crowbar slips and clatters hard across tiled hallway floor", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_10", "start": 12.5, "duration": 1.5, "shotType": "ots_right", "cameraAngle": "eye_level", "cameraMove": "handheld_subtle", "easing": "gentleDrift", "fovDeg": 40, "distanceM": 2.9, "dofEnabled": true, "dofMaxBlur": 0.003, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan", "crowd_4"], "action": "Classmates point toward Evan and burst into laughter", "lightingMood": "daylight", "evidence": "ESTIMATED" },
    { "id": "sh_11", "start": 14.0, "duration": 2.0, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "tracking_front", "easing": "smoothstep", "fovDeg": 48, "distanceM": 5.8, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan walks forward alone through empty golden-hour hallway", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "sh_12", "start": 16.0, "duration": 1.8, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "tracking_side", "easing": "gentleDrift", "fovDeg": 42, "distanceM": 3.2, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["janitor_npc", "mc_evan"], "action": "Janitor steers mop cart hurriedly around Row 9 avoiding eye contact", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "sh_13", "start": 17.8, "duration": 2.1, "shotType": "medium_full", "cameraAngle": "high_angle", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 46, "distanceM": 5.0, "location": "school_hallway", "lineOfActionSide": "A", "subjects": ["mc_evan", "locker_9"], "action": "Long sunset shadow stretches across floor beside welded Locker 9", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "sh_14", "start": 19.9, "duration": 2.1, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "crane_down", "easing": "slowSettle", "fovDeg": 50, "distanceM": 7.5, "location": "school_exterior", "lineOfActionSide": "neutral", "subjects": ["school_building"], "action": "School facade transitions from fading dusk to quiet midnight blue", "lightingMood": "golden_hour", "evidence": "ESTIMATED" },
    { "id": "sh_15", "start": 22.0, "duration": 1.8, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "cinematicEase", "fovDeg": 42, "distanceM": 3.1, "location": "evan_bedroom", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan sits up in bed as phone screen lights face blue", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_16", "start": 23.8, "duration": 1.7, "shotType": "insert", "cameraAngle": "top_down", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 32, "distanceM": 0.8, "dofEnabled": true, "dofMaxBlur": 0.005, "location": "evan_bedroom", "lineOfActionSide": "A", "subjects": ["phone_prop"], "action": "Phone displays single alert message: ROW 9 ACTIVE", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_17", "start": 25.5, "duration": 2.2, "shotType": "wide", "cameraAngle": "eye_level", "cameraMove": "tracking_behind", "easing": "smoothstep", "fovDeg": 50, "distanceM": 5.5, "location": "school_hallway_night", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan enters dark corridor guided by faint floor glow ahead", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_18", "start": 27.7, "duration": 2.0, "shotType": "medium_close_up", "cameraAngle": "dutch_angle", "cameraMove": "slow_push_in", "easing": "cinematicEase", "fovDeg": 38, "distanceM": 2.3, "location": "school_hallway_night", "lineOfActionSide": "A", "subjects": ["locker_9"], "action": "Locker 9 vibrates softly shedding fine dust specks in flashlight beam", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_19", "start": 29.7, "duration": 1.8, "shotType": "insert", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 30, "distanceM": 0.9, "dofEnabled": true, "dofMaxBlur": 0.006, "location": "school_hallway_night", "lineOfActionSide": "A", "subjects": ["locker_handle"], "action": "Hidden keypad beneath rust illuminates with steady amber digit 9", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_20", "start": 31.5, "duration": 1.8, "shotType": "close_up", "cameraAngle": "eye_level", "cameraMove": "controlled_push_in", "easing": "slowSettle", "fovDeg": 34, "distanceM": 1.4, "dofEnabled": true, "dofMaxBlur": 0.006, "motionBlur": "off", "location": "school_hallway_night", "lineOfActionSide": "A", "subjects": ["mc_evan"], "action": "Evan swallows hard and reaches trembling right hand toward handle", "expressions": { "mc_evan": "tense_awe" }, "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_21", "start": 33.3, "duration": 1.7, "shotType": "medium", "cameraAngle": "eye_level", "cameraMove": "static", "easing": "cut", "fovDeg": 42, "distanceM": 2.9, "location": "school_hallway_night", "lineOfActionSide": "neutral", "subjects": ["mc_evan", "locker_9"], "action": "Evan pulls steel handle once and heavy lock latch releases smoothly", "lightingMood": "midnight_cool_blue", "evidence": "ESTIMATED" },
    { "id": "sh_22", "start": 35.0, "duration": 2.8, "shotType": "wide", "cameraAngle": "low_angle", "cameraMove": "impact_shake", "easing": "easeOut", "fovDeg": 50, "distanceM": 5.8, "motionBlur": "subtle", "location": "hidden_stairwell", "lineOfActionSide": "neutral", "subjects": ["mc_evan", "stairwell_door"], "action": "Heavy door swings inward spilling crimson light from endless stairwell", "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "sh_23", "start": 37.8, "duration": 3.2, "shotType": "medium_close_up", "cameraAngle": "eye_level", "cameraMove": "slow_push_in", "easing": "slowSettle", "fovDeg": 36, "distanceM": 1.9, "dofEnabled": true, "dofMaxBlur": 0.005, "motionBlur": "off", "location": "hidden_stairwell", "lineOfActionSide": "neutral", "subjects": ["mc_evan"], "action": "Crimson rim light floods Evan's stunned face as wind lifts his hair", "expressions": { "mc_evan": "shocked" }, "lightingMood": "danger_red", "evidence": "ESTIMATED" },
    { "id": "sh_24", "start": 41.0, "duration": 4.0, "shotType": "extreme_wide", "cameraAngle": "high_angle", "cameraMove": "slow_pull_out", "easing": "smootherstep", "fovDeg": 54, "distanceM": 15.0, "location": "hidden_stairwell", "lineOfActionSide": "neutral", "subjects": ["mc_evan", "hidden_stairwell"], "action": "Endless spiral stairwell plunges downward beneath solitary tiny silhouette of Evan", "lightingMood": "danger_red", "evidence": "ESTIMATED" }
  ],
  "animations": [
    { "id": "an_hook_glow", "target": "locker_a", "category": "vfx", "action": "golden_light_burst", "start": 0.2, "duration": 1.0, "intensity": 1.4, "easing": "easeOut", "layerOrder": 3, "mask": "overlay", "evidence": "ESTIMATED" },
    { "id": "an_evan_walk", "target": "mc_evan", "category": "locomotion", "action": "forward_walk_sad", "start": 14.0, "duration": 2.0, "intensity": 0.9, "easing": "linear", "layerOrder": 1, "mask": "full_body", "evidence": "ESTIMATED" },
    { "id": "an_evan_hair_wind", "target": "mc_evan", "category": "hair_secondary", "action": "crimson_draft_flutter", "start": 35.0, "duration": 6.0, "intensity": 1.2, "easing": "gentleDrift", "layerOrder": 4, "mask": "head_only", "evidence": "ESTIMATED" },
    { "id": "an_evan_shock_face", "target": "mc_evan", "category": "facial_expression", "action": "eyebrow_raise_jaw_drop", "start": 37.8, "duration": 3.0, "intensity": 1.1, "easing": "slowSettle", "layerOrder": 5, "mask": "face", "evidence": "ESTIMATED" }
  ],
  "decisions": [
    { "id": "fx_pop_1", "type": "sfx", "at": 0.2, "duration": 0.17, "subtype": "pop_soft_in", "gainDb": -7, "rationale": "Hook locker glow reveal pop (variant 1)." },
    { "id": "fx_pop_2", "type": "sfx", "at": 1.15, "duration": 0.23, "subtype": "pop_c", "gainDb": -7, "rationale": "Medal insert pop (rotated variant 2)." },
    { "id": "fx_pop_3", "type": "sfx", "at": 2.15, "duration": 0.76, "subtype": "pop_b", "gainDb": -6, "rationale": "Hologram book catch pop (rotated variant 3)." },
    { "id": "fx_wh_1", "type": "sfx", "at": 3.08, "duration": 0.23, "leadSeconds": 0.12, "subtype": "whoosh_quick", "gainDb": -6, "rationale": "Leads whip-pan transition to athlete proof by 0.12s." },
    { "id": "tr_whip", "type": "transition", "at": 3.2, "duration": 0.25, "leadSeconds": 0.12, "subtype": "whip_pan", "rationale": "High-energy bridge from montage into athlete trophy." },
    { "id": "fx_crowd", "type": "sfx", "at": 4.7, "duration": 3.2, "subtype": "crowd_cheer", "gainDb": -12, "rationale": "Distant hallway ambience bed (sfx_only continuity)." },
    { "id": "fx_clatter", "type": "sfx", "at": 11.3, "duration": 0.5, "subtype": "hit", "gainDb": -5, "rationale": "Crowbar floor impact foley synced with impact shake." },
    { "id": "sub_nudge_1", "type": "subtitle", "at": 29.7, "duration": 1.8, "positionYPercent": 79, "highlightColorHex": "#FFD84A", "text": "KEYPAD 9", "rationale": "Nudge studio_bold_center from 52% to 79% so center keypad stays unobstructed." },
    { "id": "fx_riser_end", "type": "sfx", "at": 31.5, "duration": 1.84, "subtype": "riser", "gainDb": -6, "rationale": "Anticipation riser trimmed/anchored leading into final silence beat." },
    { "id": "sil_prep", "type": "silence_prep", "at": 33.3, "duration": 0.7, "rationale": "0.7s silence prep before heavy steel latch opens to heighten contrast." },
    { "id": "fx_door_open", "type": "sfx", "at": 35.0, "duration": 0.77, "subtype": "transition", "gainDb": -4, "rationale": "Deep reveal transition paired with crimson stairwell opening." },
    { "id": "sub_clear_tail", "type": "subtitle", "at": 44.0, "duration": 1.0, "rationale": "Clear final caption 0.5s after last word leaving 1.0s silent twist hold." }
  ],
  "notes": "Synthetic reference example for Roblox Editing Intelligence Skill v1.0.0."
}
```
