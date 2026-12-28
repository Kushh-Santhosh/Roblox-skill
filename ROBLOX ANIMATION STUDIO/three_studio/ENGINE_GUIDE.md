# Storoblox Production & Engine Handbook (`three_studio/`)

Master workspace (self-contained Git repository on `main`):
`/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio`

When the user provides a **story script** (plus optional **storyboard PDF** and **VO audio clips**), **follow this exact end-to-end workflow and every production, realism, physics, animation, directing, caption, and QA rule below automatically — without asking the user to re-explain any convention.**

---

## 1. End-to-End Video Production Pipeline (Script + VO -> Final Reel)

Follow the stage-by-stage approval pipeline:

1. **Step 1 — Script, Beat Breakdown & Asset Audit:**
   - Parse the user's script (and storyboard PDF if provided — follow storyboard shots/actions strictly when supplied).
   - Check which existing characters (`public/v2/chars/`), props (`public/v2/props/`), buildings/sets (`public/v2/town/`), HDR skies (`public/v2/hdr/`), and 2K PBR textures (`public/v2/tex/`) already cover the story, vs what custom cast/props/sets need to be built.
   - If custom assets or textures are needed and the user offers to supply references, ask upfront before building the final render.
2. **Step 2 — Voice-Over Stitching & Word-Level Alignment:**
   - Stitch VO clips cleanly (see `scripts/prepare_reel005_audio.py` pattern: normalize, preserve beat pauses, extract per-word timestamps via `faster-whisper` into `public/transcript_words_<id>.json`).
   - Report any missing script lines cleanly so the user can supply missing VO clips.
   - **Audio / SFX / Music Policy:** NEVER add background music or noisy/unwanted SFX unless explicitly requested. Match sound effects (`public/audio/` / creator SFX) accurately to physical moments without clutter.
3. **Step 3 — Characters & Props Preview (Get Approval If Custom Cast Built):**
   - Reuse existing Blender-built R15 GLBs in `public/v2/chars/` (`noah_v3_blender.glb`, `grandma_rose_v3_blender.glb`, `ben_v3_blender.glb`, `milo_blender.glb`, `amy_blender.glb`, `lucy_blender.glb`, `mom_blender.glb`, `grandpa_blender.glb`, `little_girl_blender.glb`, etc.).
   - Use layered procedural hairstyles from Blender exports (never flat plain caps) and consistent assigned clothing silhouettes per recurring character.
   - Use the 2D expressive face rig (`comicFace2D.ts` / `public/v2/faces/*.png`) synced with per-word lip-sync + expression controllers (`src/animation/facial/`).
4. **Step 4 — World / Set Building & Still PNG Preview (`--gl=angle`):**
   - Build modular interior/exterior sets using `public/v2/town/`, `public/v2/props/`, `src/masterTown.ts`, and `src/realismEngine.ts`.
   - Enforce ALL **12 Realism Checklist** rules (Section 3) and **Collider Safety Rules** (Section 4).
   - Render set preview stills (via Remotion `--gl=angle`) for user review before final animation if creating a new story world, and apply all layout/lighting feedback cleanly.
5. **Step 5 — Physics, Animation, Multi-Character Interaction & Directing:**
   - Bake deterministic **60 Hz Rapier physics** via `createScenePhysicsBake()` (`src/envColliders.ts`, `src/physicsRig.ts`, `src/objectPhysics.ts`, `src/characterPhysics.ts`, `src/ragdollRig.ts`).
   - Drive actors with **Phase 4A–4F** (`src/animation/{core,locomotion,actions,emotions,facial,interactions}/`) wrapping `applyBodyPose()` & `updateBlenderHDFace()`.
   - Direct shots automatically or deterministically with **Phase 5A–5D** (`src/animation/{camera,directing}/`), supporting both **9:16 (`720x1280`)** and **16:9 (`1280x720`)** aspect-aware framing (`30 fps`).
6. **Step 6 — Render (`Scene-by-Scene` or `Full Reel`) + Mandatory Frame-by-Frame Visual QA:**
   - Render using Remotion with `--gl=angle` (`BypassSandbox` if sandboxed OpenGL blocks headless Chrome).
   - Extract full-timeline frames across `0%–100%` (contact sheets / key frames) and **visually inspect them via `read_file`** for:
     - Clipping, character-through-character overlaps, ground penetration, floating characters/props.
     - Camera obstructions (walls, streetlamps, NPCs blocking subjects) or characters clipped out of frame.
     - Cloud visibility, non-greyish warm character harmony, believable wet/shiny/dull PBR response.
     - Exact physical action match to the script (if the script says rain stops mid-air, bird steals fries, seated on bench, window approach, hug, crack in bridge, check it visibly happens!).
     - Centered word-by-word captions cleanly synced and never cropping/covering key visual beats.
   - Verify repeated still renders produce **identical SHA-256 hashes** (`determinism`).

---

## 2. Verified In-Repo Assets Inventory (`public/v2/`)

- **Characters (`public/v2/chars/`):**
  `noah_blender.glb`, `noah_v3_blender.glb`, `young_noah_blender.glb`, `grandma_rose_blender.glb`, `grandma_rose_v3_blender.glb`, `grandma_baking_blender.glb`, `grandmother_blender.glb`, `grandpa_blender.glb`, `mom_blender.glb`, `cinema_mom_blender.glb`, `cinema_boy_blender.glb`, `ben_blender.glb`, `ben_v2.glb`, `ben_v3_blender.glb`, `milo_blender.glb`, `milo_v2.glb`, `amy_blender.glb`, `lucy_blender.glb`, `lucy_v2.glb`, `little_girl_blender.glb`, `girl_soup_blender.glb`, `younger_brother_blender.glb`, `teacher_blender.glb`, `bus_driver_blender.glb`, `cafe_worker_blender.glb`, `police_officer_blender.glb`, `town_guard_blender.glb`, `helmet_guard_blender.glb`, `town_resident_m_blender.glb`, `elder_woman_blender.glb`, `town_f_blender.glb`, `student_f_blender.glb`, `student_g_blender.glb`, `rival_student_blender.glb`, `friend2_blender.glb`, `friend3_blender.glb`, `friend4_blender.glb`, `monster_1_blender.glb`, `dark_creature_blender.glb`, `shadow_guide_blender.glb`, plus `pigeon_blender.glb`, `seagull_blender.glb`, `white_sparrow_blender.glb`, `chips_cone_v2.glb`, `fry_single_v2.glb`, and skin-tone registry `cast_meta.json`.
- **2D Facial Expressions (`public/v2/faces/`):**
  `angry.png`, `crying.png`, `disbelief.png`, `friendly.png`, `glee.png`, `huh.png`, `laugh.png`, `love.png`, `mischievous.png`, `nervous.png`, `sad.png`, `shocked.png`, `smile.png`, `surprise.png`, `uhoh.png`, `wink.png`.
- **HDR Skies (`public/v2/hdr/`):**
  `day.hdr`, `day_clouds.hdr`, `day_furry.hdr`, `day_kloetzle.hdr`, `day_quarry.hdr`, `sunset.hdr`, `sunset_clouds.hdr`, `sunset_fire.hdr`, `sunset_glasshouse.hdr`, `sunset_safari.hdr`, `rain.hdr`, `rain_castel.hdr`, `rain_seal.hdr`, `snow.hdr`, `snow_field.hdr`, `snow_horn.hdr`, `night.hdr`, `night_stars.hdr`, `night_trees.hdr`.
- **2K PBR Texture Sets (`public/v2/tex/` — `_diff.jpg`, `_nor.png`, `_rough.jpg`, `_disp.png`):**
  `asphalt`, `brick`, `brown_leather`, `cobble_floor`, `cobblestone`, `corduroy`, `denim`, `dirty_carpet`, `dirty_concrete`, `grass`, `jacquard`, `knit_fleece`, `linen`, `mud_forest`, `old_stone`, `painted_concrete`, `painted_metal`, `plaster`, `red_brick`, `rock`, `sand`, `snow`, `wood`, `wood_floor`, `wood_planks`.
- **Town / Set Buildings & Props (`public/v2/town/` & `public/v2/props/`):**
  Town/sets: `grandma_house_v5.glb`, `grandma_kitchen_v5.glb`, `hero_apartment_v2.glb`, `max_house_v4.glb`, `classroom_real.glb`, `school_exterior_v2.glb`, `school_hallway_v2.glb`, `school_staircase_v4.glb`, `river_bridge_v2.glb`, `ground_fracture_v3.glb`, `house_autumn.glb`, `house_baltimore.glb`, `house_lemans.glb`, `shop_dyas.glb`, `shop_opt.glb`, `sedan_classic.glb`, `vintage_lamp.glb`, `bush_real.glb`.
  Props: `armchair_modern.glb`, `sofa_03.glb`, `coffee_table_modern.glb`, `bookshelf_worn.glb`, `ceiling_lamp.glb`, `desk_lamp.glb`, `lantern.glb`, `frame_hanging.glb`, `frame_standing.glb`, `ceramic_pot.glb`, `tea_set.glb`, `cardboard_box.glb`, `chainlink_fence.glb`, `fire_escape.glb`, `iron_gate.glb`, `trashbag.glb`, `training_dummy_v4.glb`, `bus_hero_v2.glb`, `bus_interior_v2.glb`, `prop_school_bus.glb`, `prop_sedan.glb`, `prop_shops.glb`, `prop_autumn_house.glb`, `prop_bench.glb`, `prop_streetlamp.glb`, `prop_cliffs.glb`, `prop_rocks.glb`, `prop_grass.glb`, `prop_tree_a/b/c.glb`, `bush_alpha.glb`, `foliage_pack_v2.glb`, `grass_tufts.glb`, `umbrella_real.glb`, `umbrella_elegant.glb`, `beach_umbrella_v2.glb`, `sailboat_v2.glb`, `grandma_scarf_v2.glb`, `reel005_props_v5.glb`.

---

## 3. Mandatory 12-Point Realism Engine Checklist (`src/realismEngine.ts`)

Import and apply helpers from `src/realismEngine.ts` in every new story reel:

1. **Visible Clouds (`applyCloudSkyToScene` + `createHorizonCloudLayer`):** Never leave blurred PMREM sky backgrounds; render real sky domes/horizon cloud layers with daylight (`day_quarry`), golden hour (`sunset_fire` / `sunset_clouds`), rain (`rain_seal`), snow (`snow_horn`), or night (`night_stars`).
2. **Non-Greyish Vibrant Characters (`enhanceCharacterHarmony`):** Keep character skin warm and clothing/hair colors vibrant and harmonized to scene light — never washed-out or grey.
3. **2K PBR Textures + Explicit Finish (`loadPbrPackV3` + `makePhysicalSurfaceMat`):** Use explicit `SurfaceFinish` (`"wet_puddle"` clearcoat vs `"shiny_gloss"` cars/metals vs `"satin"` wood vs `"dull_matte"` stone/brick/soil). Never untextured flat walls/floors.
4. **Practical Light Sources + Shadows:** Light interiors/streets plausibly from windows/lamps/sun (`enableBuildingWindowGlow` + directional sun key light), with clear shadows and rim highlights — keep night scenes moody without becoming unreadable black.
5. **Atmospheric Depth & Golden Hour Volume (`createVolumetricGoldenHourRig`):** Use soft golden sun shafts / subtle fog only where motivated (avoid stray unmotivated harsh orange streaks).
6. **Displaced Craggy Cliffs/Hills (`createDisplacedMountainRidge`):** Add real terrain displacement instead of smooth plastic mounds.
7. **Alpha-Cutout Foliage (`upgradeAlphaCutFoliage`):** Crisp translucent leaf cutouts for trees and bushes.
8. **GPU-Instanced Nature Scatter (`createInstancedNatureScatter`):** Populate tufts/rocks/props cleanly without sparse bare ground.
9. **Translucent Flowers (`applyFlowerSSS`):** Subsurface-scattering petals/foliage response.
10. **Planar Reflective Water (`createPlanarReflectiveWater`):** Real planar reflections on rivers/lakes/puddles.
11. **Emissive + Selective Bloom (`createRealismComposer`):** Selective HDR bloom (keep threshold conservative ~`1.42` so whites/skin never blow out).
12. **Stylized Memory Ghosts & Impact Shake (`applyMemoryGhostStyle`, `sampleImpactShake`):** Reuse existing helpers cleanly without duplicating logic.

---

## 4. Non-Negotiable Storytelling, Staging, Caption & Safety Rules

1. **Strict Preservation (DO NOT BREAK PRODUCTION):**
   - **NEVER** modify `Video001`–`Video005` (`src/Video00*Composition.tsx`, `src/video00*Director*.ts`), `src/realismEngine.ts`, existing GLBs in `public/`, or existing completed Phase demos.
   - All new reels, tests, and engine extensions must be **strictly additive**.
2. **100% Determinism:**
   - Never call `Math.random()`, accumulate `deltaTime`, or mutate shared global state based on evaluation order.
   - Evaluating any timeline forward, backward, or in shuffled order MUST produce identical results (`maxDiff <= 1e-6`), and repeated `remotion still` renders MUST match SHA-256 bit-for-bit.
3. **Collider Safety Rule (`src/envColliders.ts`):**
   - **CRITICAL:** Never include keywords like `plaza`, `floor`, `ground`, `wall`, `sofa`, or `stair` in parent container `THREE.Group` names! `envColliders.ts` matches `FLOOR_NAME_RE` / `WALL_NAME_RE` recursively and would collapse child walls/props inside one giant cuboid.
   - **CRITICAL:** Avoid `IGNORE_NAME_RE` substrings inside obstacle/wall mesh names (for example `"Blocking..."` contains `"lock"` from hair locks, which causes `computeOrientedWorldBounds` to skip the mesh!). Use clear names like `"CenterObstructionColumn"` or `"StudioRearWall"`.
   - Only assign `userData.physicsRole` (`"floor"`, `"wall"`, `"stairs"`, `"furniture"`, `"vehicle"`, `"prop"`, `"ignore"`) on leaf meshes or tight compound furniture groups.
4. **Zero-Overlap Crowds, Vehicles & Clean Sightlines:**
   - Walking NPCs stay in strict one-way Z lanes (`>= 1.5m` Z spacing, `>= 8.0m` X spacing; NEVER place opposing walkers in the same Z lane).
   - Main character paths keep `>= 1.5m–2.0m` lateral clearance from stationary crowds; characters must NEVER walk through other characters, furniture, or closed walls.
   - Keep roads and sidewalks free of benches in street lanes; place exterior town benches cleanly off walkways.
   - Check scale logic (cars larger than characters; adequate headroom in vehicles/rooms so heads never clip roofs).
   - Ensure zero streetlamps, walls, or background extras block the camera-to-subject sightline.
5. **Show Full Physical Actions & Dynamic Cinematography:**
   - Literally animate every physical story beat in 3D (don't fake key story actions with idle standing).
   - Avoid static camera holds > `1–2s` unless deliberately lingering on a reveal; combine establishing wide shots, tracking shots, OTS/two-shots, listener reactions, and close-up reveals (`Phase 5C–5D`). Keep bodies comfortably framed inside portrait `720x1280` (adequate headroom; no sliced half-bodies unless intentional tight CU).
6. **Captions Standard (`src/Video005Composition.tsx` reference):**
   - Word-by-word synced subtitles placed **centered slightly below vertical center (`top: 52%`, `translateY(-50%)`)** — nudging down (`top: 79%`) ONLY if obstructing a central prop/text reveal like an overhead letter/notebook.
   - Bold uppercase heavy display font (`'Futura', 'Arial Black', 'Impact', sans-serif`, `fontWeight: 900`, `fontSize: 44`), dark stroke outline + drop shadow, `#FFFFFF` base text and `#FFD84A` yellow/gold keyword highlights.

---

## 5. Upgraded Modular Storoblox Engine (`Phases 1–5F` on `main`)

| Phase | System | Modules (`src/`) | Verification Script (`scripts/`) | Isolated Demo (`src/`) |
|---|---|---|---|---|
| **1** | Static Environment Colliders & Grounding | `envColliders.ts`, `physicsRig.ts` | `test_phase1_physics.ts` | `PhysicsFoundationDemo.tsx` |
| **2** | Dynamic Objects (Attach/Throw/Drop/Catch) | `objectPhysics.ts`, `physicsRig.ts` | `test_phase2_objects.ts` | `ObjectPhysicsDemo.tsx` |
| **3** | Character Gravity, Jump, Ragdoll & Recovery | `characterPhysics.ts`, `ragdollRig.ts`, `physicsRig.ts` | `test_phase3_character.ts` | `CharacterPhysicsDemo.tsx` |
| **4A** | Animation Core (Masks, Blending, Timeline) | `animation/core/*` | `test_phase4a_core.ts` | `AnimationCoreDemo.tsx` |
| **4B** | Locomotion & 2-Bone IK Foot Planting | `animation/locomotion/*` | `test_phase4b_locomotion.ts` | `LocomotionDemo.tsx` |
| **4C** | Upper-Body Actions & Gestures | `animation/actions/*` | `test_phase4c_actions.ts` | `UpperBodyActionsDemo.tsx` |
| **4D** | Emotional Acting (`0..1` intensity) | `animation/emotions/*` | `test_phase4d_emotions.ts` | `EmotionalActingDemo.tsx` |
| **4E** | Facial Animation & Viseme Lip-Sync | `animation/facial/*` | `test_phase4e_facial.ts` | `FacialLipSyncDemo.tsx` |
| **4F** | Multi-Character Interaction Coordinator | `animation/interactions/*` | `test_phase4f_interactions.ts` | `MultiCharacterInteractionDemo.tsx` |
| **5A** | Cinematic Camera Core & DOF Sync | `animation/camera/camera{Types,Transitions,Timeline,Controller}.ts` | `test_phase5a_camera.ts` | `CameraCoreDemo.tsx` (+ Landscape) |
| **5B** | Composable Camera Movements | `animation/camera/{cameraMovementTypes,cameraMovement,movementComposer}.ts` | `test_phase5b_camera_movement.ts` | `CameraMovementDemo.tsx` (+ Landscape) |
| **5C** | Aspect-Aware Shot Library (`9:16` & `16:9`) | `animation/camera/{shotTypes,shotLibrary,index}.ts` | `test_phase5c_shot_library.ts` | `CinematicShotLibraryDemo.tsx` (+ Landscape) |
| **5D** | Intelligent Cinematic Directing | `animation/directing/*` | `test_phase5d_directing.ts` | `IntelligentDirectingDemo.tsx` (+ Landscape) |
| **5E** | Screen-Space Composition & Collision/Occlusion Avoidance | `animation/composition/*`, `animation/camera/cameraCollision.ts` | `test_phase5e_composition.ts` | `AdvancedCompositionDemo.tsx` (+ Landscape) |
| **5F** | Spatial Continuity, 180-Degree Rule, Eyelines & Screen Direction | `animation/continuity/*` | `test_phase5f_continuity.ts` | `CinematicContinuityDemo.tsx` (+ Landscape) |

**Phase 5 Cinematic Camera Architecture Complete (`5A–5F`).** Keep all upgrades strictly modular and opt-in compatible.

---

## 6. Verification & Render Commands

Run from `/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio`:

```bash
# TypeScript check
npx tsc --noEmit

# Full Phase 1 – Phase 5E deterministic regression suite
npx tsx scripts/test_phase1_physics.ts
npx tsx scripts/test_phase2_objects.ts
npx tsx scripts/test_phase3_character.ts
npx tsx scripts/test_phase4a_core.ts
npx tsx scripts/test_phase4b_locomotion.ts
npx tsx scripts/test_phase4c_actions.ts
npx tsx scripts/test_phase4d_emotions.ts
npx tsx scripts/test_phase4e_facial.ts
npx tsx scripts/test_phase4f_interactions.ts
npx tsx scripts/test_phase5a_camera.ts
npx tsx scripts/test_phase5b_camera_movement.ts
npx tsx scripts/test_phase5c_shot_library.ts
npx tsx scripts/test_phase5d_directing.ts
npx tsx scripts/test_phase5e_composition.ts
npx tsx scripts/test_phase5f_continuity.ts

# Remotion 3D Video & Still Determinism Verification (requires --gl=angle)
npx remotion render <CompositionId> /tmp/out.mp4 --gl=angle --concurrency=4
npx remotion still <CompositionId> /tmp/det1.png --frame=150 --gl=angle
npx remotion still <CompositionId> /tmp/det2.png --frame=150 --gl=angle
shasum -a 256 /tmp/det1.png /tmp/det2.png
```
