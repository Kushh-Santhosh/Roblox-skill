# Actionable Animation & Motion Library

Covers character acting, facial progression, lip-sync, dynamic hair secondary motion, continuous physics trajectories, and motion-graphics element animation. Compatible with [schemas/animation.schema.json](../schemas/animation.schema.json).

---

## 1. Line-to-Emotion / Pose Matrix (Roblox Cast)

Synthesized from `playbook.md` §3 and `03_ANIMATIONS/references/sheet_04_emotions.jpg`:

| Story Beat / Line Type | Facial Preset | Body Pose / Clip (`24 fps` cycle) | Timing & Framing |
|---|---|---|---|
| Setup / plotting / *"watch this"* | `smirk`, `cool` | `arms_crossed` or hand behind head | Medium; `0.2 s` snap-in, hold |
| Deadpan comeback (*"Bro..."*) | `cool`, `smirk`, `friendly` | One arm extended at target | Medium -> prop insert on punch word |
| Seeing the impossible | `surprise`, `huh` | Still or arms lifted slightly | Dedicated `0.5–1.0 s` reaction shot |
| Big reveal / shock | `shocked`, `disbelief` | `shocked_gasp` / `step_back_startled` | Close-up (`motionBlur: off`) |
| Anger / threat | `angry` | `angry_yell` / `angry_stomp` (forward lean, clenched fists) | Low angle, closer each beat |
| Crowd panic | `shocked` / `nervous` | Hands raised, `panic_sprint` (one-way lanes) | Wide shot |
| Caught / lying / anxious | `nervous` + `sweat` | Stiff shoulders, glancing eyes | Tight MCU |
| Defeat / grief / *"went silent"* | `sad`, `crying` (+ 3D `IOR 1.333` tears) | `sad_head_hang` / `crying_breakdown` | `static_emotional_cu`, slow settle |
| Love / reunion | `love`, `smile` | `hug_emotional` (2-char embrace) | Warm rim light, soft chime |
| Joy / victory | `glee`, `laugh` | `happy_laugh` (head tilt + bounce) | Medium / bright key |

---

## 2. Six Core Actionable Animation Techniques

### A. Expression Ladder Escalation (`facial_expression`)
- **Purpose:** Build emotional authenticity instead of locking one static face.
- **When to use:** Multi-beat confrontations, realizations, or rising dread.
- **Rule:** Never jump from `smile -> crying` in 1 frame unless shocked by an impact. Escalate step-by-step (e.g., `friendly -> huh -> nervous -> shocked -> crying`, or antagonist `smirk -> angry -> shocked -> nervous`).
- **Timing:** Trigger new expression on the exact stressed word; keep **`blink: false`** on scripted eye-open -> eye-close finales (`soulmate-stops-69`).
- **Quality check:** Zero `hollowShock` solid-black eye flashing on normal white-sclera characters.

### B. Speaker-Isolated Lip-Sync (`lip_sync`)
- **Purpose:** Guarantee clear comprehension of who is speaking in multi-character shots.
- **Rule:** Drive mouth visemes (`rest`, `mbp`, `aa`, `oh`, `ee`, `gasp`, `grin`) **strictly on the active speaker**. Silent listeners keep subtle breathing, blinks, and eye-gaze tracking toward speaker/prop.
- **Timing:** Word-level forced alignment (`<= 1` frame drift @ `30 fps`).

### C. Dynamic Layered Hair Secondary Motion (`hair_secondary`)
- **Purpose:** Eliminate rigid block-hair stiffness during movement (Phase 6E standard).
- **Rule:** Drive 7 stylized presets (`short_layered`, `medium_tousled`, `long_layered`, `spiky_hero`, `messy_fringe`, `side_parted`, `curly_stylized`) via **stateless causal finite differences** over `[t - 0.45 s, t]`.
- **Expected behaviors:** Stationary + `0` wind = exact `0` jitter; head turns = trailing yaw follow-through & settle; running = backward airflow drag (`+rotX`); sudden stop = damped overshoot settle (no rubbery oscillation); wind = head-local direction deflection.
- **Quality check:** Crown & bangs clear eyes/brows; back locks clamp against torso (`>= -0.05 rad`).

### D. Continuous Physics Trajectories (`physics_trajectory`)
- **Purpose:** Prevent characters from freezing in mid-air across cuts during falls, jumps, or throws.
- **Rule:** Define falls, flights, jumps, and thrown objects as continuous functions of `globalTime` (or 60 Hz pre-baked Rapier physics tracks) spanning EVERY shot cut until landing. Add squash/rebound + dust puff on landing.
- **Camera rule:** Keep falling/flying characters in a **wide static camera** so viewers see them cross the frame.

### E. Impact Choreography (`upper_body` / `emotion`)
- **Purpose:** Make punches, pushes, shoves, and collapses feel weighty and readable.
- **4-Phase timing (`24–30 fps`):** Anticipation (`0.12–0.22 s`) -> Impact apex (`0.04–0.08 s`, sync `hit` SFX + `sampleImpactShake` + sparks/sweat) -> Recoil (`0.18–0.30 s`) -> Recovery / Ragdoll (`0.35–1.2 s`).
- **Quality check:** Never clip attacker's fist through empty air far from defender's torso/head.

### F. Editorial Motion-Graphics Animation (`motion_graphic` / `subtitle_anim`)
- **Purpose:** Give titles, badges, cutouts, and captions crisp responsive energy (Profile C).
- **Parameters:** Entrance `0.14–0.26 s` (`easeOut`, opacity `0->1` + slide `12–24 px` OR scale `0.86->1.0`); Exit `0.10–0.18 s` (`easeIn`) or cut-aligned; Idle drift `<= 1.05×` scale creep.
- **Quality check:** Only 1 hero graphic moves aggressively per frame; subtitles stay legible throughout.
