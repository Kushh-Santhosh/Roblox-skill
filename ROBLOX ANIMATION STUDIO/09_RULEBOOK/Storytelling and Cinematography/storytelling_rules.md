# Storytelling and Cinematography — Master Directing Rules

## Channel Defaults (Approved by Creator)
- **Captions:** Word-by-word captions **centered vertically and horizontally (`top: 52%`, `translateY(-50%)`)** — never dropped low at the bottom edge — using bold white text, thick dark outline, and **yellow/golden highlight words** on key stressed words/beats, auto-clearing cleanly on silent pauses.
- **Music & Audio Policy:** Creator specifies music / SFX / voiceover instructions per video. When reference video audio is used, preserve ONLY that audio cleanly with zero unrequested music or extra SFX. Wait for explicit instruction on every new project.
- **Full Physical Realism:** Always animate complete physical actions (actually opening/closing doors/curtains, walking/running around streets, climbing bus doorways/stairs, picking up phones/letters, visible pouring rain freezing mid-air, birds taking fries & flying off, sitting cleanly ON furniture slats, unfreezing crowds) with rich environmental detail so viewers stay immersed.

---

## Master Directing Rules (`01–16`)

### 1. Main Objective
Create emotionally engaging, cinematic Roblox-style storytelling reels. The audience must understand everything through character actions, expressions, dialogue, camera work, and environmental storytelling — never simply place characters in a scene to stand and talk. Every shot must advance the story.

### 2. Understand the Script First
Before building any scenes, always:
1. Read the complete script.
2. Identify the story and central conflict.
3. Identify all characters and their relationships.
4. Map the emotional progression.
5. Note every twist and delayed reveal.
6. Identify all sets/locations (`02_ENVIRONMENTS/`).
7. Break the script into numbered storyboard shots before rendering.

### 3. Story Structure
Preserve the original script and its intended meaning across: Opening Hook -> Context -> Conflict -> Escalation -> Turning Point -> Climax -> Resolution/Cliffhanger (without forcing beats if the script uses a different structure).

### 4. Visual Storytelling (Show, Don't Just Tell)
Communicate emotion physically:
- Sadness: lowered shoulders, head drop (`sad_head_hang`), watery eyes + 3D `IOR 1.333` tears, stillness.
- Anger: clenched fists, tense shoulders, forward lean (`angry_yell` / `angry_stomp`), focused glare.
- Fear / Shock: trembling (`fear_trembling`), step-back (`step_back_startled`), wide eyes, frantic glances.

### 5. Camera Direction
Use purposeful cinematic camera shots: Wide shot (location/blocking), Medium shot (interactions), Close-up (expressions), Extreme close-up (eyes/key props), Over-the-shoulder (conversations), Low angle (dominance/power), High angle (vulnerability), Tracking shot, Dolly-in (tension), Dolly-out (reveal).

### 6. Camera Continuity
Maintain consistent screen direction, eye lines, character placement, and the **180-degree rule** for dialogue and confrontations unless intentionally breaking it for disorientation.

### 7. Scene Pacing
Match cut speed to story beat: fast cuts (`1–2s`) for hooks, chases, and action; longer held beats & short silences for emotional weight and twists; wide reveals for major environment discoveries.

### 8. Dialogue & Lip-Sync
Preserve approved dialogue verbatim. Synchronize mouth animation strictly to active speech (`Mouth` / `OpenMouth`); silent characters must not flap mouths while listening (keep subtle blinks/breathing).

### 9. Character Reactions
Every sudden noise, impact, betrayal, or reveal must trigger an immediate, believable physical & facial reaction on the listening character(s).

### 10. Action Choreography
Fights must stay readable: attacker, defender, attack direction, hit/block (`block_guard`), physical impact recoil (`hit_recoil`), and recovery — using clear anticipation, impact, recoil, and recovery.

### 11. Emotional Scenes
Give emotional beats room to breathe with facial close-ups, subtle body language, atmosphere, and restraint (don't overuse constant screaming).

### 12. Suspense & Twists
Delay reveals until the exact script line intends them. Build tension with reaction shots, strategic close-ups, camera creep/dolly-in, silence, and targeted SFX.

### 13. Editing & Transitions
Prefer crisp cinematic cuts anchored to spoken beats and match-on-action; avoid gratuitous flashy transitions or random constant shake.

### 14. Audio Direction
Follow per-video creator music rules while layering grounded SFX from `06_AUDIO/Sound Effects/` (footsteps, rain/thunder, doors, phone chimes, cloth/impacts, risers, intentional silence) balanced cleanly beneath dialogue.

### 15. Audience Retention
Hook curiosity immediately in Shot 1 (0–2s). Cut slow dead air; every shot adds plot info, tension, reaction, or prop/world detail.

### 16. Final Quality Control
Before delivering any final reel in `08_RENDERED_VIDEOS/`, verify:
- Script fidelity, cast identity consistency, action-to-dialogue match, 180-degree & spatial continuity, grounded physics & collisions, authentic facial expressions, word-by-word gold-highlight caption accuracy, A/V & lip-sync timing, and emotional ending impact.

### 17. Learned Sample SFX Placement Rules (Mandatory When SFX-Only or Multi-Power Reels)
Extracted directly from creator sample superpower reels (`sample_superpowers.mp3`, `sample_stone_powers.mp3`) + `06_AUDIO/Sound Effects/usage.md`:
1. **Hook & Fast Montage Punctuation (0–18s):** Sync crisp micro-accents (`pop`, `pop_b`, `pop_c`, `pop_soft`, `bell_pop`, `whoosh_short`, `fire`) directly onto each listed power, example, or UI/icon flash; rotate pop variants so consecutive hits never sound identical.
2. **Directional Camera & Location Cuts:** Start a subtle `whoosh_quick` / `whoosh-1..3` 0.12s before major whip-pans or location cuts, landing `transition.wav` or `pop_soft_in` cleanly on the exact cut frame.
3. **Anticipation Risers Before Twists/Reveals:** Lead big story shifts (monster attack, heart awakening, power surge) with `riser_fear.wav` (~2.0s–3.0s lead) or `riser.wav` / `riser_burst.wav` (~1.2s–1.8s lead) so the crescendo lands squarely on the reveal beat.
4. **Physical Foley & World Presence (Zero Dead Air in SFX-Only Reels):** Because there is no music bed, keep low ducked world ambience (`rain_light` / distant rumble / `crowd_panic` at `-12 dB` to `-14 dB`) beneath chaos, and anchor every physical beat with grounded impact Foley (`hit`, `extra_hit`, `break`, `drop`, `thunder`, `fire`).
5. **Intentional Silence Before Emotional Dialogue:** Cut loud crowd/disaster tails 0.5–1.0s before intimate turning-point whispers or realizations (e.g., trapped child crying, `"You saved me because you love us"`), leaving only gentle room tone + a single soft chime (`bell_pop` / `pop_soft` at `-10 dB`) after the hug.
6. **Dialogue Clarity & Ducking:** Never mask VO with full-volume SFX; keep punctuation hits `-6 dB` to `-3 dB`, ambience/crowds `-14 dB` to `-10 dB`, and separate competing transients cleanly across frames.

---

## Production Workflow (`Steps 1–7`)
1. **Step 1 — Script Analysis:** Parse story, cast, relationships, beats, twists, locations.
2. **Step 2 — Asset Identification:** Reuse `01_CHARACTERS/`, `02_ENVIRONMENTS/`, `03_ANIMATIONS/`, `04_SKILLS_AND_VFX/`, `05_PROPS/`, `06_AUDIO/`.
3. **Step 3 — Shot Breakdown (`07_PROJECTS/Video XXX/`):** Shot #, location, cast, positions, actions, expressions, dialogue, camera angle + movement, lighting/sky mode, physics, SFX, duration.
4. **Step 4 — Animation & Prop Staging:** Map `anim_library` clips, eye/tear keyframes, and `props_library` attachments (`Hand_R/L`, `HeadJ`, `TorsoJ`).
5. **Step 5 — Blender 5.3+ Scene Execution:** Assemble modular shots using verified `studio/` Python modules (never invent unsupported helpers without implementing them cleanly first).
6. **Step 6 — Visual & Continuity QC:** Visually inspect storyboard stills/frames + verify physics/continuity before final export.
7. **Step 7 — Final Render & Assembly:** Export Cycles `METAL` GPU `720x1280` `9:16` H.264 MP4 into `08_RENDERED_VIDEOS/`.

- **Captions Framing:** Keep word-by-word captions **centered (`top: 52%`, `translateY(-50%)`)** across the frame — never low near the bottom edge.
- **Rain / Weather Freezes:** Make 3D raindrops clearly visible in size/opacity, show them actively pouring first, and then visibly snap dead-still in mid-air at the freeze beat.
- **Bird & Small Prop Retrieval:** Orient benches cleanly facing `+Z`, seat characters directly ON the seat slats (`zero sleeve clipping, no overlapping handheld cups in close-ups`), place `chips/fries` beside seated characters on the open plank, and animate birds hopping beside the prop, plucking a visible fry into their beak, and flying clearly away into the sky.
- **Zero Character Clipping (Hero + Crowd):** Never allow opposing-direction walkers in the same Z lane. Enforce strict one-way lanes per sidewalk (`>= 1.5m Z separation`, `>= 8m X wrap spacing`) and keep active running/walking MC paths `>= 1.5m–2.0m` clear of all crowds (moving or frozen).
- **Clear Road & Camera Sightlines:** Never place benches across town roads or active walking sidewalks, and always keep camera paths inside unobstructed road/aisle coordinates clear of streetlamps, shop facades, ceilings, and seated extras.
- **Smooth Continuous Montages (`every shop / bus / face`):** Connect fast cuts with continuous match-on-action motion (running into storefronts -> tracking sprint -> climbing open bus steps -> walking down unobstructed center aisle with full headroom -> fluid crane-up to whole-city top view covering frozen town faces).
- **Time Unfreeze / "World Never Stopped Again":** Explicitly hold background NPCs frozen first, then switch all of them into active walking/moving motion simultaneously past the motionless MC without overlapping lanes.
- **Nuanced Facial Emotion Calibration:** Match expression intensity accurately to emotional tone — quiet regret/stunned guilt uses subtle downcast sadness (`sad` / straight mouth + widening `surprise` on realization), NOT exaggerated wailing cartoon cry-mouths.
- **Mandatory Full-Timeline Visual QA:** Before final delivery, extract `ffmpeg` contact sheets across ALL scene blocks (`0–100%` of the video duration, including opening, beach, bus, overhead wide, crowd unfreeze, reunion bench, finale) and inspect every strip for overlaps, blocked cameras, floating props, and caption positioning.

---

### 18. Short-Film Cinema Craft Rules (`Reference Standard — Pt 1 & Pt 2`)
1. **Director-Led Shot List (No Rigid PDF Storyboard Needed):** Creator supplies **Script + Voiceover (VO) + any key custom beat/twist notes**; the studio drafts the complete shot breakdown (`1–2.5s` moving beats, ECU hooks, foreground framing, micro-reaction holds, location list) for rapid creator approval before building missing assets & rendering.
2. **Opening ECU Hook (`0–2s`):** Begin directly inside the world with an atmospheric extreme close-up (`worn texture, object clue, or trembling eye`) + subtle depth-of-field bokeh and breathing before pulling out to the hero.
3. **Foreground Depth Framing & OTS:** Frame key dialogue, eavesdropping, and confrontations *past* foreground elements (shoulders, doorframes, railings, fences, window glass, table mugs) and animate `BokehPass` shallow depth-of-field so background crowds stay softly blurred behind razor-sharp leads.
4. **Show Clues & Emotion Through Inserts + Micro-Acting:** Cut rapidly (`0.6–1.4s`) to physical clue inserts (`e.g., bruised arm, hidden note, flickering TV, spilled bills`), then hold silent 1.5s reaction close-ups (`eye gaze shift -> brow drop -> blink -> glistening 3D tear`) instead of explaining everything out loud.
5. **Memory Ghosts & Time Progression:** Express past memories or flashbacks via **warm golden translucent ghost overlays** or continuous **single-shot lighting transitions** (`warm tungsten -> cold night blue`, `sunset -> twilight`) plus subtle age/costume changes (hair streaks, hoodie/coat swaps, bruise/bandage states).
6. **Lived-In Storytelling Worlds:** Every interior needs rich surface PBR textures (knit wool, leather, wood grain, grunge brick) plus human clutter (tabletop mugs, plates, framed photos, wall posters, lamps, neon signs, luggage/boxes) lit with warm-vs-cool contrast and emissive window/practical glows.
7. **Full-Body Weight & Secondary Motion:** Drive drops, knockdowns, props, and impacts with deterministic **Rapier 3D rigid-body physics** (`src/physicsRig.ts`) paired with spring-damped head/hair/collar follow-through and subtle camera impact shake.
