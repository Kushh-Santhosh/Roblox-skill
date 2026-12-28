# Animation Rules

## Master Animation Guidelines (Blender 5.3+ R15 Studio)
1. **Animation Philosophy:** All character movement must feel natural, intentional, and physically believable — avoid robotic, stiff, or mechanical motion using smooth Blender keyframe/NLA curves and procedural R15 rig animation.
2. **Full-Body Movement:** Every action must involve coordinated hips, torso, shoulders, arms, head, and legs (e.g., walking swings arms + hips; punching rotates shoulder + torso + weight transfer; crying shakes shoulders + drops head; falling shows loss of balance + ground contact). Never animate arms alone while the body stays frozen.
3. **Weight, Momentum & Anticipation:** Include acceleration, deceleration, anticipation, follow-through, weight transfer, and recovery after movement — never snap positions unless explicitly supernatural.
4. **Smooth Transitions:** Blend smoothly between states (`Idle -> Walking -> Running -> Stopping`, `Standing -> Punching -> Recovery`, `Falling -> Getting Up`) with no sudden pose snapping.
5. **Emotional Full-Body Language:** Sadness = lowered head/relaxed shoulders/slow pacing; Anger = forward lean/tight fists/tense shoulders; Fear = hesitant step-back/tremble/glances; Happiness = relaxed bounce/gestures.
6. **Natural Character Interactions:** Hugs, handshakes, combat, and prop carrying require coordinated contact and spacing (`attach_prop_to_character` on `Hand_R`, `Hand_L`, `HeadJ`, `TorsoJ`).
7. **Emotion-Matched Timing:** Do not cut every shot at identical speed — use fast cuts (`~1–2s`) for action/urgency, longer beats with pauses for emotional weight and reveals, and clear anticipation/impact/recovery phases in combat.
8. **Animation Quality Cleanliness:** Zero foot sliding, zero joint snapping, zero floating body parts, zero unnatural rotations, and consistent facing direction.
9. **Universal Rig Reuse (`studio/anim_library.py`):** Every character in `01_CHARACTERS/` shares identical R15 pivot suffixes (`Pelvis, TorsoJ, HeadJ, Shoulder_L/R, Elbow_L/R, Hand_L/R, Hip_L/R, Knee_L/R`) plus face controls (`Brow_-1/1`, `Mouth/OpenMouth`, `LidCap_L/R`, and `IOR 1.333` refractive `Tear_L/R`). Call `resolve_rig(prefix)` then `apply_animation(...)`, `apply_static_pose(...)`, or `set_expression(...)` on ANY cast member.
10. **Dialogue & Lip-Sync:** Sync mouth movements cleanly to spoken dialogue ONLY while that character is speaking; keep silent listeners attentive with subtle breathing and eye/brow reactions.

---

## Completed Stage 3 Motion Library (`03_ANIMATIONS/`)

### 1. `Walking` (`Walking/walking_pack.blend`, `build_anim_part1.py`)
- `casual_walk`, `confident_walk`, `angry_stomp`, `sad_walk`, `sneak_tiptoe` (24-frame loopable cycles).

### 2. `Running` (`Running/running_pack.blend`, `build_anim_part1.py`)
- `normal_run`, `panic_sprint`, `hero_dash`, `tired_jog` (24-frame loopable cycles).

### 3. `Fighting` (`Fighting/fighting_pack.blend`, `build_anim_part1.py`)
- `punch_right_hook`, `punch_combo_123`, `block_guard`, `kick_roundhouse`, `hit_recoil`, `weapon_swing`.

### 4. `Emotions` (`Emotions/emotions_pack.blend`, `build_anim_part2.py`)
- `crying_breakdown` (with animated 3D `IOR 1.333` tears), `angry_yell`, `happy_laugh`, `sad_head_hang`, `fear_trembling`, `hug_emotional` (2-character embrace).

### 5. `Death` (`Death/death_pack.blend`, `build_anim_part2.py`)
- `backward_collapse`, `slow_fall_knees`, `forward_collapse`, `side_fall`, `unconscious_still`, `hospital_bed_injured` (subtle breathing loop).

### 6. `Reactions` (`Reactions/reactions_pack.blend`, `build_anim_part1.py`)
- `shocked_gasp`, `double_take`, `confused_tilt`, `suspicious_squint`, `pointing_accusing`, `step_back_startled`.

### 7. Facial Expressions (`19` presets) & Static Poses (`12` presets)
- **Expressions (`EXPRESSIONS`):** `neutral, happy, laughing, sad, crying, angry, rage, shocked, surprised, confused, suspicious, disgusted, tired, hurt, determined, thinking, smirk, awkward, closed`.
- **Static / Story Poses (`STATIC_POSES`):** `idle_neutral, confident_idle, arms_crossed, hand_on_chin, looking_back, sit_normal, sit_lean_back, sit_slumped, kneel_hurt, holding_phone, look_up_sky, heroic_stand`.
- **Multi-Cast Animated Demo:** `03_ANIMATIONS/multi_cast_showcase.blend` & `03_ANIMATIONS/multi_cast_motion_preview.mp4`.

## CREATOR LANE & CROWD SAFETY RULES
- Keep active running characters in an unobstructed sidewalk/curb lane (`minimum 1.3m lateral Z clearance from walking NPCs`).
- Never overlap props inside character hands or sleeves; offset held items slightly forward (`+0.15m`) or parent directly to the hand pivot cleanly.
- When scripting "frozen crowd unfreezes", freeze all surrounding crowd actors cleanly in mid-step (`frozen`) up to the cue timestamp, then drive immediate continuous travel (`walk`) right on the stressed word.
- Never place opposing-direction walking NPCs in the same Z lane; keep one-way flow per sidewalk/sub-lane (`minimum 8m X spacing` on wrap) and `>= 1.5m Z` lane separation so characters never walk through each other.
- Keep town roads and busy sidewalks clear of benches unless the bench is a dedicated story beat prop placed off active paths.
- Keep vertical reel captions centered (`top: 52%`, `translateY(-50%)`) rather than low at the bottom edge.
