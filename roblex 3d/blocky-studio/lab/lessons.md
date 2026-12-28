# Lessons

Read this file before every stage of every video and apply what it says. After each finished video, add at most five
new lessons at the top of "Open" (newest first). A lesson must name the thing to change (a file, a field, a number)
and the evidence. When a lesson has been built into the engine or a preset default, move it to "Built in".
Remove a lesson that turned out to be wrong, and say so in the report.

## Open

From "soulmate-stops-69" (2026-12-24, visual 90, measured 50.5, final 62.3):
- **Check 9:16 horizontal frustum half-width (`tan(fov/2) * (9/16) * dist`) for multi-seat rows, curtains, and window glass Z-order (`soulmateWorld.ts`, `make_story.py`):** Seated pairs (`x = ±1.05, z = 1.2` at `zCam = 6.8`) stay inside `±1.37u` bounds; exterior `houseOutside` curtains (`z = -3.96`) must sit IN FRONT of dark window panes (`z = -4.02`); and window-down POV sets (`overShoulderSignDown`) must omit interior room floors (`y = 0`) that block street characters below (`y = -5.2`).
- **Keep ground/shoe-drop cameras clear of standing leg geometry and avoid excessive `dropKneesCry` torso pitch (`clips.ts`, `make_story.py`):** Low cameras at `z = 1.35..4.2` clip through legs placed at `z = 0.0` (keep character back at `z = -0.55`), and `dropKneesCry` with gentle `rootY: -0.72, torsoPitch: 14, headPitch: 14` keeps faces centered without black hair scalps dipping into bottom corners.
- **Keep running arms pumping (`runLeaning` alternating `shoulderPitch ±48°` opposite `hipPitch`, `clips.ts`) and check continuity across curtain beats:** Avoid premature curtain closes when the next shots return to an open window, and animate `tPoseCurtain` arms sweeping inward (`shoulderPitch: 78, shoulderRoll: 24 -> -10`) rather than stiff T-poses.
- **Prevent closing-eye finale shots from blinking open/shut mid-word (`blink=false` + explicit `[(0, "tearWide"), (68, "eyesClosed")]` in Shot 69):** Random auto-blinks at shot frame 0 invert closing-eye emotional beats; set `blink: false` whenever exact eye-open -> eye-close timing is scripted.
- **Add varied action-matching props & dark climax lighting (`RAIN_NIGHT`, `beeBetween`, `handOnScarf`, `swirlBurst`, `povNote` in `soulmateWorld.ts`):** Frame-by-frame reference recreation (`69` dynamic shots, `mean 1.75 s`) pushed quantitative `pacing` from low baselines up to `80 / 100` (`32 cuts/min`) alongside clean pure reference audio (`99 / 100` sound).

From "soulmate-stops-r7" R7 (2026-12-24, visual 91, measured 45.6, final 59.2):
- **Use untouched pure reference audio (`ref_raw.wav` sample-for-sample to `speech_end`, `sounds.json = []`, no `+5.5 dB` gain boost) when user provides ref audio without added SFX:** Boosting RMS in `mix_audio.py` or layering `rain_heavy` raised ambient background noise; zero-boost exact copy kept `sound: 99/100` with zero added noise.
- **Animate pouring->freeze opener cleanly in one pull-back shot (`freezeAt: 96` in `soulmateWorld.ts`):** Tall vertical streaks (`scale 0.65, 6.8, 0.65`) fall fast for `f < 96`, while actors/birds/jumper animate until `f = 96` (`"stops."`) when `effF` locks at `96` and drops turn into spherical water beads over `splashAt` ripples — and omit `fg` drops in frozen shots so no low-poly droplets clip near Beat 2's lens.
- **Mount diagonal-facade storefront signs cleanly ABOVE slanted awnings (`y = 5.35` above `y = 4.1, rot.z = -0.32` awning lip) and keep `z >= -2.3` for Beat 2 diagonal `CAFE` framing:** Awning thickness + tilt reaches `y = 4.73` and hides signs at `y = 4.45`.

From "soulmate-stops" R3 (2026-12-24, visual 87, measured 45.8, final 58.2):
- **Never chain `.position.set(...)` directly onto `scene.add(...)` (`soulmateWorld.ts`):** In Three.js `scene.add(obj)` returns `scene`, so chaining `.position.set(x, 11.4, -14)` shifted the entire `THREE.Scene` into the sky across 18 shots; always instantiate a child `const g = buildSeagull(...); g.position.set(...); scene.add(g);`.
- **Auto-clear frozen captions on silent pause gaps (`end = nextF - wEnd > 28 ? wEnd + 16 : undefined` in `build-video.ts` + `Captions.tsx` + `storyboard.ts`), and lift handheld-sign cameras (`ty = 2.15` in Beat 35):** Pausing words previously froze for 6–13s directly over hand-drawn signs and blown road papers (`UP HERE, LOUD BOY!`, `I LIKE SOUP TOO!`, `SORRY I COULDN'T COME DOWN`), while shifting camera target lower puts active-speech signs above the `0.709` caption baseline.
- **Give `build-video.ts` explicit `at` (seconds) shot support + render `BadgeOverlay` (`PART 1`, `Final.tsx`):** Mid-silence reveals stay synced without splitting fake spoken words, and stripping `at` alongside `cue` keeps strict Zod `shotsFile.parse` clean.
- **Enforce `>= 4.5` studs side-by-side bench spacing (`miloOlderBlue` `-2.25`, `grandpaCoat` `+2.25` on `7.8`-stud bench without overlap of `grandmaScarfOnBench`) and `grandmaBun` full-cap radii (`0.68`/`0.66`, `hair.ts`):** Tight `3.3`-stud bench spacing intersected outer cuffs and left the empty bench scarf poking through Milo's lap, while undersized hair caps leaked tan scalp under overhead lights.
- **Aim moving runner cameras to track destination center (`[0, 3.3, 0.2]` from `[0.8, 4.1, 7.8]` for `[0, -4.2] -> [0, 0.8]` in `19_milo_runs_sorry`) and make shop display jars translucent (`opacity: 0.36`, `"CANDY SHOP"` header):** Fixed tight side targets slice fast-running actors in half off the frame border once they pass `z = 0`.

From "grim-reaper-v2" R5 (2026-12-23, visual 91, measured 60.2, final 69.4):
- **Build multi-layered tapered feather fans (`buildFeatheredWing`, 10 primaries + 6 coverts + arched ridge in `grimReaperWorld.ts`) and `"angelRobe"` (`outfits.ts`) instead of flat wing planks:** Fanned tapered wings, jewelled ruby-gold crowns seated outside parted `angelFlow` curtain bangs (`x = ±0.38`), extruded quadratic crescent scythe blades (`ExtrudeGeometry`), and embossed eagle emblems raised quantitative `detail` (`12 -> 30`) and overall score to a record `69.4`.
- **Use `side: THREE.DoubleSide` + overlapping solid box cheek walls on `reaperHood` (`hair.ts`) without detached `TorusGeometry` front ribs:** Single-sided cylinders/spheres become backface-culled from inside the hood opening against bright walls; `DoubleSide` + physical `0.28`-thick cheek walls sealed all background light leaks across Shots 3, 9, 10, 13, 40, and 47.
- **Mount two-handed chest props on `av.lean` when closing palms (`bookSlamTwoHand` `pitch=68, roll=-28`, `build.ts` `readonly lean`, `reel.ts`):** Attaching `archangelBook` to `R.handAnchor` during symmetric inward shoulder roll skewed the book into her cheek while `L` grasped air; centering `[0, 3.08, 1.78]` on `av.lean` clamped both closing hands squarely onto the book covers.

From "grim-reaper" R2 (2026-12-23, visual 91, measured 58.0, final 67.9):
- **Center rear cowl `SphereGeometry` `phiStart` around `-Z` (`Math.PI * 0.88, Math.PI * 1.24`, cheek panels at `±0.72` in `hair.ts`):** Three.js `phi = PI/2` faces `+Z` (the front face), so `phiStart = 0.44 * PI` wrapped across Death's right/center eye; centering around `1.5 * PI` kept BOTH glowing crimson eyes 100% unobstructed across every front & 3/4 angle.
- **Verify raised handheld weapon world coordinates with Three.js matrix checks before rendering (`reel.ts`):** `castForward` (`pitch=90°`) + raw `rotation.x = -0.46*PI` drove `reaperScythe` downward into asphalt (`y=0.57`), while `swordRaise` (`pitch=118°`) + `rotation.x = -0.14*PI` hid `archangelSword` behind the torso; setting scythe `pos=(0, 0.8, -1.4), rotX=0.48*PI` and sword `rot=(0.55*PI, 0, -0.25*PI)` kept both hero blades gleaming inside 9:16 bounds.
- **Keep backdrop clouds out of the center halo/silhouette band (`|x| >= 12.0` in `grimReaperWorld.ts`) and keep `babyBlue` at `y = 2.30` (`reel.ts`):** Mid-screen background spheres behind `y = 5..12` look like horns/clutter behind Archangel halos, and cradling newborns above `y = 2.75` overlaps crying parents' mouths.
- **Run SFX-only `--no-music` mix cleanly + stage `highKick` / `pointed_inside` at 3/4 yaw (`46°`) with atmospheric `makeParticleVfx` embers & smoke (`grimReaperWorld.ts`, `make_story.py`):** 3/4 yaw exposes both Reaper eyes during side action beats, billowing impact puffs + rising embers add depth without touching text legibility, and keeping `--no-music` scored `sound: 98/100`.

From "pointing-bodies-v2" R4 (2026-12-20, visual 91, measured 56.6, final 66.9):
- **Use quaternion world-target aiming (`aimCorpseArm` via `setFromUnitVectors((0, -1, 0), dirLocal)`) instead of manual Euler arm signs (`pointingBodiesWorld.ts`):** Earlier Euler `+1.48` drove prone arms down into asphalt (`world y = -1.49`) and seated basement arms backward into walls (`world z = -1.49`); vector-locked aiming + protruding `0.56`-stud pointing index fingers guarantee every victim, Grandpa, and all 17 basement bodies point directly at Silas.
- **Show coffin corpses fully inside satin bounds (`grandpa.group.x = 0.55`, head `-1.43`, front rim `y = 1.36`) with camera-facing `"L"` arm (`z = -3.32`) and Silas offset (`x = 2.35, z = -2.4`):** Previously Grandpa's head clipped outside the `-2.58` coffin wall and Silas at `x = 1.35` blocked the outstretched arm; widening the gap + arching `bodyPivot.rotation.x` during `twist` pushed visual QA to 91.
- **Attach `pointingHand` prop (`reel.ts`) at chest-level `pointSlow` (`R.shoulderPitch: 26 -> 76`, `clips.ts`):** Keeping the Doctor's pointing arm at `76` deg prevents the dark sleeve from covering his face while exposing a crisp white cuff + skin hand + index finger pointing straight at Mom.

From "pointing-bodies" R2 (2026-12-19, visual 88, measured 56.5, final 65.9):
- **Mount chest decals/overlays at `z >= 0.54` (`src/engine/programs/reel.ts`):** `av.torso` front surface sits at `z = +0.50` in avatar root space; placing the surgical scar overlay at `z = 0.44` buried it inside the shirt mesh, whereas `z = 0.54` kept the open-chest skin and stitches crisp in medium & CU shots.
- **Stage large crowd reveals (`17+` seated bodies) onto compact staggered risers (`pointingBodiesWorld.ts`, `6 + 6 + 5` rows at `1.45` spacing):** Wide 2-row lines (`~17` studs) clip outer figures in 9:16 portrait frames (`fov 54`); compact 3-tier bleachers fit every figure inside frame borders while raising back rows into clear silhouette.

From "blue-mug" R5 (2026-12-18, visual 91, measured 56.5, final 66.9):
- **Populate dinner tables with 3D food + utensils and build physically connected rooms for prop fetches (`blueMugWorld.ts`, `make_story.py`):** Empty plates break sit-down dinner realism; adding pasta, sauce, meatballs, veggies, forks/knives, salad bowls, and bread rolls plus a connected kitchen (stove/oven, fridge, backsplash) with continuous enter -> fetch -> return blocking raised visual QA from 79 to 91.
- **Keep `pz >= 7.6` (`fov 54`, `push <= 0.05`) on 9:16 3-person dining rows (`x = -2.0, 0.0, +2.0`) and omit outer neighbors in side CUs:** Closer wide cams (`pz = 5.2..6.8`) slice outer eyes/shoulders of `dad` and `emma` at left/right edges, while tight CUs that include neighbors clip half-faces on edges.
- **Keep foreground chair backrests low (`height 0.65`, top `y = 1.45` at `z = +0.45`) or place tabletop cameras strictly inside the table (`z <= 0.3`):** Tall foreground chair backs occlude tabletop hero props when shooting `-Z`, and always sanitize em-dashes (`—` -> `-`) in `words.json` plus include `hemi` + `key` + `fog` inside `lookOverrides`.

From "three-seconds" R2 (2026-12-17, visual 88, measured 57.2, final 66.4):
- **Use a waist-high front kitchen island (`y = 1.98`, actor `z = -3.9`) instead of a wall counter facing away (`threeSecondsWorld.ts`):** Placing sink actors at a back wall facing `-Z` forces multiple shots into backs-of-heads; a central `1.98`-tall island keeps both faces/torsos cleanly visible toward `+Z` cameras while placing the illuminated subway backsplash (`z = -5.95`) behind them for creeping shadow beats.
- **Explicitly lock second-keyframe expressions in `make_story.py` (`faces: [(0, v), (k, v)]`) when holding `blank` or `crying`:** Default auto-pairing (`PAIR[v]`) overrides single-key `crying` or unblinking `blank` mid-shot; pinning explicit pairs keeps tear drops and zero-blink stillness continuous across reaction beats.
- **Render floor props upright/tilted right-side-up (`rotation.set(0.04, 0.62, 0.08)` on `y = 0.14`) rather than inverted:** Turning a skillet bottom-up (`z = 2.95`) hides the rim and handle silhouette against floor tiles, whereas slight right-side-up tilt keeps both basin and black handle immediately readable.

From "flower-card" R3 (2026-12-16, visual 81, measured 56.5, final 63.8):
- **Never chain `.position.set(...)` on `scene.add(...)` (`flowerWorld.ts`):** `scene.add(mesh)` returns `scene`, not `mesh`, which shifted the entire `coupleLivingRoom` scene up `+2.18` studs so close-up cameras aimed at knees/waists; always set `mesh.position.set(...)` before `scene.add(mesh)`.
- **Keep macro card/phone inserts in the upper 58% (`M_TOP` `tz=+0.65..+0.95`, `py=6.3..6.9`):** Aiming the overhead camera slightly forward in `+Z` leaves bare desk surface behind the `0.709` caption line so readable text cards, phones, envelopes, and invitations never touch captions or edge borders.
- **Use chest-height `readLetter` (`shoulderPitch: 38`) for handheld phones/bouquets in front-facing two-shots:** `holdPhone` (`shoulderPitch: 88, shoulderRoll: -36`) swings the right hand across the speaker's own eye/mouth on center two-shot cameras; keeping held props at chest height clears 100% of expressions.

From "confession-booth" R3 (2026-12-15, visual 87, measured 53.8, final 63.8):
- **Use `"motionBlur": "off"` on dialogue/reaction `shake` shots:** Any `shake` with `ampDeg > 0.45` (`BLUR_DEG` in `reel.ts`) triggers `SAMPLES = 8` directional blur that smears tight close-up expressions; disabling motion blur (`"motionBlur": "off"`) keeps shock and crimson-rage faces sharp.
- **Avoid room-sized `steam` VFX inside small booths & scale `cam_SPLIT` margins:** A `scale: 1.2` `steam` cloud washes contrast into grey fog; for two-chamber split `9:16` booths (`x = ±2.0`), keep `cam_SPLIT` at `pz >= 9.2` (`push <= 0.12`) so outer ears/hair stay cleanly off frame borders, and keep `confessLean` `camera.target` offset forward along `yaw`.
- **Keep midnight-blue horror finales visibly cool/dark (`exposure 0.80`, `fog #0b1326`, `gain [0.76, 0.88, 1.22]`):** Subtle blue tints get overpowered by warm mahogany wood; pushing key intensity and blue gain clearly creates a dark eerie blue finale arc.

From "under-the-bed" R3 (2026-12-14, visual 86, measured 56.4):
- **Use `y=1.15` when pairing `sit` (`rootY: -1.35`) with chairs/tables (`coupleBedroom`) & 3/4 side views for `underBed` shoes:** Standing/default `y=0` with `sit` dips heads straight into a `2.75`-tall tabletop; and dead-on end-views of `underBed` legs make shoes read as flat rectangular slabs, whereas `pos` angled side-3/4 views show horizontal legs + sneakers cleanly on wood planks.
- **Keep low under-bed cameras at `target.y ~ 0.35`, `pos.y ~ 0.92` & frame inserts above `y = 71%`:** Aiming under-bed floor cameras low on the wood-plank horizon keeps the character's head in the upper-mid frame clear of captions (`baseline 0.709`), and framing overhead letter inserts into the upper 58% prevents captions from colliding with text punchlines.
- **Place working hinged doors (`door: "opening" | "closing"`) on interior walls instead of hiding doorways behind separate camera sets:** Showing characters open the hinged door when entering and pull it shut as they walk out keeps spatial continuity tight before cutting to exterior/foyer slam beats.

From persistent main-character setup (2026-12-14):
- **Always use the persistent LEGO-style `narrator` for the main character/narrator in all upcoming reels:** `skin: "#f6c724"`, `faceStyle: "lego"`, `hair: { style: "handsomeFlow", color: "#16181f" }` (preset saved in `data/cast.json` under `"narrator"`). Only the outfit changes per story; keep the face/hairstyle consistent across every video.

From "midnight-name" (2026-12-13, final 68.1: measured 67.3, visual 70.0):
- **Use low camera angles (`pos y 2.2–3.0`) on threat reveals:** Eye-level framing on scary strangers or lurking background figures reduces tension; shoot threat beats from below looking up (`ty 4.6–5.0`).
- **Dress dining/breakfast tables and illustrate photo cards (`props` / `screenCard`):** Never leave tables bare in breakfast/dinner shots (add plates/cups with `props`), and never show a text-only rectangle when the narration describes a photograph of people.
- **Keep midnight street scenes cool blue, not warm sunset:** `NIGHT_EMBER` reads as warm dusk/sunset on street shots; override sky/key to cool midnight blue (`#182848` / `#c8dcff`) when the scene is specifically midnight.
- **Break up 10+ second bedroom dialogue sequences:** Alternate OTS, tight single close-up, and angled two-shots rather than staying in the same room axis across 10+ consecutive beats.

From "3am-door-r2" (2026-12-12, final 72.0: measured 69.8, visual 77.0) and user feedback:
- **Never mix `hollowShock` (solid black eyes) with normal white-sclera expressions on the same character:** User noticed eyes flashing solid black then back to normal; keep `hollowShock` out of normal reaction shots and `PAIR` unless an intentionally possessed character stays that way.
- **Pull establishing shots out to `dist 18–24`:** `dist 12–15` still reads as medium in 3:4 portrait (`960` tall); use `dist 18–24` on room/location openers and keep `< 1 s` tight close-ups free of `whip` blur so facial punchlines stay sharp.
- **Avoid actor/railing clipping (`reachForward`, stair `railZ`):** Space interacting actors at least `3.2` studs apart on `reachForward` grabs, and place low-angle stair cameras above `y = 4.8` or clear of `railZ` so banister rails never cross the subject.

From "3am-door" (2026-12-12, final 68.8: measured 68.5, visual 69.5):
- **Camera push-ins too gentle (`camera` 46, frame change 2.20 vs 9.62):** Set `cam()` default `push` to `0.26–0.32` on medium/wide shots (keeping close-ups `<= 0.06` with `~1.0` sideways drift) and use whip-ins on reveals so every shot has clear visual momentum.
- **Too many consecutive medium shots:** Open every new location with a `wide` establishing shot (`dist 20–26`), reserve `close` (`dist 7.5–8.0`) for emotional beats, and vary angles on consecutive shots of the same character.
- **Arms crossing faces & flat row staging:** Do not use `handUpQuick` or `armsUp` when angled toward the camera where the raised arm overlaps the chin/face; stagger multi-character `z` depth and `yaw` rather than lining characters in a flat row against bare walls.
- **Climax lit identically to earlier scenes:** Give the climax (`30_top_stairs` onward) a higher-contrast `lookOverrides` (`exposure 0.92`, dimmer `hemi`, tighter directional/rim contrast) so the ending feels noticeably darker and tenser than the arrival.

From the user's sound pack (2026-11-21):
- **Use the user's 18 labelled sounds in every video**, as `sfx/usage.md` says: pops and clicks on appearances and changes,
  whooshes on whips, risers ending on reveals (`lead` = the riser's length), `transition` on changes of place or time,
  `riser_fear` before the disaster, `money` on money. They are added to the rain, fire and crowd layers, not instead of them.

From the user's frame-by-frame review and round 3 (2026-11-21, final 75.3: measured 83.5, visual 56):
- **Faces must be alive in every shot** (the user). Nobody holds one expression: the speaker's mouth follows the words
  (`talk` on the actor), everyone blinks (automatic), expressions change on the meaningful word, eyes look at things
  (`look`). The generator adds a second expression to any actor left on one.
- **Walking and running must really travel** (the user). Give the actor `to` or `path`; attach what belongs to them
  with `follow` on the effect; move the camera with them. Keep crowds out of the walker's lane.
- **Crowds have faces and move** (the user): set `mood` to fit the beat and `walk` above 0 in street scenes.
- **Never put a table or prop between two characters and the camera side-on** (the user). Use over-the-shoulder,
  then a close-up, then a front two-shot with furniture low in the frame.
- **Day scenes need haze as well as a blue sky.** Keep fog density near 0.004 with a pale blue fog colour, and add
  bloom 0.3: a clean sky without haze reads flatter than the target.
- **Caption on the face:** in any close-up, keep the chin above 62 % of the frame height (the mop shot and Grandma's
  close-up failed). Check the last frame of each close-up.
- **Reviewer scores vary by about 4 points** between runs on similar pictures. Do not read a 2-point change as real;
  compare item by item.
- **Check a patch script saved its file.** An assertion half-way through a patch aborted before writing, and a
  20-minute render started on the old shots. Verify one changed line after every patch.

From "rain-liars" round 2 (2026-11-21, final 76.6: measured 84.1, visual 59):
- **A push-in on a close-up ends on a torso.** For close-ups use a push of 8 % at most (or a sideways drift only),
  so the last frame still holds the whole head. Check the LAST frame of each close-up, not the middle one.
- **The day act is the weak act.** `DAY_SUN` and `DAY_COOL` skies read as flat grey: give day scenes a blue sky with
  cumulus (`sky.top` bluer, `cloudCover` 0.35, brighter `cloudLight`), a warm key with visible shadows, and haze.
- **One street, one square, one kitchen is too few places for 2 minutes.** Plan at least six distinct locations and
  open each with a wide or high establishing shot; use one low angle for the threat.
- **The hero's saturated top looks pasted in at night.** Lower its saturation a step, or tint characters with the
  scene (lower hemisphere light, stronger coloured key) so they take the firelight.
- **White-outs:** cap bloom on shots with many flames (`post.bloom.strength` 0.35) and keep the lightning frame's
  exposure at 1.1.

From "rain-liars" (2026-11-20, final 74.4: measured 82.7, visual 55):
- **Too few sound effects** (the user, 2026-11-21: "very less sfx"). Hit and whoosh are not enough. Every video gets
  recorded sounds for what is on screen: fetch them with `scripts/sfx_fetch.py` and place them with `sfx` on the
  shots (rain-liars went from 17 sounds to 120: rain under every cloud, fire, pops, drips, thunder, crowd).
- **Close-ups show too much torso and crop the head.** Use camera target y 4.6-4.8 and distance 7.5-8.5 for a
  close-up, so the face sits in the upper-middle and the torso takes under half the frame.
- **Night flames blow out to white discs.** Keep `flame` size at 3 or less at night, or lower its burst and halo
  gain in `src/engine/vfx/index.ts`; add a `steam` puff above each as smoke.
- **Crowds stand in one flat row; sets are bare.** Use two or three crowd bands at different depths and at least two
  props in every shot longer than 1.5 s (kitchen and street especially).
- **Day and dusk scenes are flatly lit and skies are flat.** `DUSK_MAGENTA` needs cloud cover and a key from the
  camera side; always add the street fog override to `DAY_SUN`.
- **A resolved story ends in daylight, which flattens the arc score.** Grade the coda as late afternoon (lower
  exposure, warmer key) instead of full day.
- **A long video must be rendered with `--timeout=180000`**, and storyboards in batches of about 17 frames
  (`--frames=a-b`, then rename to three-digit numbers); frame files from short ranges get two-digit names.

Earlier:
- **Scenes are too still.** Both test videos measured a frame-to-frame change of 1.3–1.7 against the target's 9.6
  (QA category "camera", 48–49 of 100). In `story.json`: push in 15–25 % on every shot instead of 8–15 %; use more
  whip-ins on new subjects; put a crowd, a moving effect (embers, flames, fireballs, rain) or a second gesture in
  every shot longer than 1.5 s.
- **Frames are too empty.** Edge density 6–9 % against the target's 13.6 % (category "detail", 50–56). Stage shots with
  crowds, props and textured walls behind the subject; avoid framings that are mostly plain ground or sky.
- **Night shots run too warm.** Warmth in the last third was 2.8–3.0 times the first third; the target's is 1.7
  (category "arc", 51–66). For night shots add `lookOverrides` with a less saturated key light
  (`"color": "#ffd8c0"`) or a lower `post.grade.gain` red, and check the storyboard's colour score.
- **Cut more often.** By this tool's detector the target has 40 cuts per minute and a mean shot of 1.46 s. One shot
  per sentence is the minimum; add cuts on clause starts and punchline words.
- **Pauses.** The stand-in voice left a median pause of 0.56–0.58 s; the target's is 0.36 s. Ask the narrator to keep
  the gaps between sentences short.

## Built in

- **Sub-frame pose drop fix on frame `0` (`src/engine/programs/reel.ts`):** Clamped clip evaluation time `clipLocal = Math.max(0, local)` so negative motion-blur sub-frames (`-0.875..-0.125`) never skip `c.at = 0` seated poses (`confessSit`, `confessLean`) into an upright ghost double.
- **`confessLean` arm clearance & non-glare doorway (`src/engine/anim/clips.ts`, `src/engine/sets/churchSet.ts`):** Lowered `confessLean` `shoulderPitch` from `46` to `24` and `torsoPitch` from `16` to `10` so angled booth close-ups never hide the speaker's chin behind their raised arm, and toned `churchInterior` open doorway sky plane down to `#ccbda6` so backlit entrances/exits avoid bloom washout.
- **`crying` expression (`src/engine/avatar/faces.ts`):** Added `crying` (`open` eyes + `worried` brows + `frown` + blue teardrops) so tearful beats visibly show tears instead of a dry face.
- **Bedside lamp bloom flare in `bedroom` (`src/engine/sets/houseInterior.ts`):** Lowered `lampShade` `emissiveIntensity` from `0.75` to `0.35` and `lampLight` intensity from `16` to `7.5` after Beat 1 showed a bright radial flare behind the narrator's shoulder.
- **Scenes are too still / frames too empty** (first two tests): push-ins of 15-25 %, crowds and effects in every shot. Camera rose from 48 to 78 and detail from 50-56 to 75 on rain-liars. Now the default in the story helpers (`projects/rain-liars/make_story.py`).
- **Pauses too long:** `scripts/tighten_pauses.py` shortens them in the recording.
