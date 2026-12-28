# Video 003 — "Pure White Heart" (Leo) — 27-Shot Production & SFX Plan

**Audio Policy:** **SFX-Only (NO background music)**. Synced strictly to creator sample SFX placement rules (`09_RULEBOOK/Storytelling and Cinematography/storytelling_rules.md` §17 + `06_AUDIO/Sound Effects/usage.md`).
**VO Status:** Clips #1 & #2 uploaded (`uploaded_media_0` & `uploaded_media_1`) are identical duplicates (`"I grew up in an orphanage..."`). **Missing Part 1 VO:** `"In this world, your heart gives you a superpower based on the strongest emotion you've ever felt... My name is Leo, and I was the only kid whose heart had never glowed."` Clips #3–#6 are ready.

---

## Cast Manifest (`three_studio/public/v2/chars/`)
| Role in Reel 003 | Blender Asset | Visual Treatment & Heart FX |
|---|---|---|
| **Leo (MC)** | `milo_blender.glb` | Starts with unlit/dim heart; awakens blinding **Pure White Heart Core + Halo** (`#ffffff` HDR emissive > 1.42 -> bloom!) |
| **Trapped Little Girl** | `little_girl_blender.glb` | Orphanage child (`crying` under concrete rubble -> relieved `smile`/`love` hug) |
| **Anger Boy (Super Strength)** | `rival_student_blender.glb` | Red glowing chest heart + red aura lifting massive boulder; ground crack ring |
| **Fear Girl (Invisibility)** | `friend4_blender.glb` | Blue-violet glowing heart fading torso opacity cleanly (`transparent: true, opacity: 1 -> 0.14`) behind wall |
| **Love / Healing Girl** | `amy_blender.glb` | Emerald-green glowing heart + hand-to-friend healing particles |
| **Injured Friend** | `ben_blender.glb` | Seated/kneeling friend healed by Love Girl |
| **Orphanage Teacher** | `teacher_blender.glb` | Holds testing clipboard/file; later joins hand-holding chain |
| **City's Strongest Heroes** | `town_guard_blender.glb`, `helmet_guard_blender.glb`, `police_officer_blender.glb` | Futuristic heroic chest glows (`red/gold/cyan`) attacking Monster 1 with fire/lightning blasts |
| **Orphanage Kids & Citizens** | `younger_brother_blender.glb`, `girl_soup_blender.glb`, `friend2_blender.glb`, `friend3_blender.glb`, `student_f_blender.glb`, `student_g_blender.glb`, `town_f_blender.glb`, `town_resident_m_blender.glb` | Crowd powers, panic evacuation, later multi-colored glowing hearts streaming beams into Leo |
| **Giant City Monster** | `monster_1_blender.glb` (`4.2x` scale) | Magma-cracked obsidian ribs, glowing red core/eyes, ivory fangs & claws |

---

## 27-Shot Breakdown & Sample-Learned SFX Plan
| Shot | VO Line Summary | Camera & Action | Sets & VFX | Planned SFX Cues (Zero Music) |
|---|---|---|---|---|
| 1 | `"In this world, your heart gives you a superpower..."` | Wide establishing futuristic golden-hour city, powers active on streets | Futuristic Sunset City, floating power orbs & auras | `transition.wav` on open + `pop_soft_in.wav` / `bell_pop.wav` / `whoosh_quick.wav` across city powers (`-6 dB`) |
| 2 | `"You see, when kids turn 13, their hearts glow..."` | Medium shot in sunlit Testing Hall; row of 13yo kids igniting chest hearts | Heart Testing Hall, pulsing heart symbols & light rays | `whoosh-1.wav` cut + `loading_anim.wav` (`-8 dB`) + `pop.wav`, `pop_b.wav`, `pop_c.wav` staggered on each kid |
| 3 | `"Anger gives you super strength."` | Low-angle medium: angry boy clenches fists, heaves huge boulder overhead | Testing Hall courtyard, red chest glow, jagged ground crack | `hit.wav` (boulder heave) + `break.wav` (ground crack `-4 dB`) |
| 4 | `"Fear makes you invisible."` | Medium: frightened girl ducks behind stone pillar & fades transparent | Testing Hall wall, violet chest glow, fading wisps | `whoosh_short.wav` + `hiss.wav` (`0.9s` fade trim `-9 dB`) on vanish |
| 5 | `"And love gives you the power to heal anyone."` | Close-up: healing girl presses glowing emerald palm to injured friend | Testing Hall, green heart glow + ascending heal motes | `bell_pop.wav` + `loading_soft.wav` (`-8 dB`) gentle sparkle |
| 6 | `"My name is Leo, and I was the only kid whose heart had never glowed."` | Medium close-up: Leo alone center; warm background colors drain/dim around him | Testing Hall, Leo's dark unlit chest | `whoosh_air.wav` (`-7 dB`) + quiet empty room tone |
| 7 | `"I grew up in an orphanage..."` | Wide interior: Leo sits solitary near bed/window while orphans play in bg | Orphanage Bedroom (`warm window shafts + muted shadow`) | `transition.wav` (`-8 dB`) soft cut; quiet room air |
| 8 | `"The other kids called me powerless, and even the teachers stopped testing me."` | OTS from kids pointing/laughing at Leo; Teacher snaps testing folder shut | Orphanage Hall/Room, shallow-focus mood | `pop_soft.wav` + `clap.wav` / folder shut (`snap.wav` `-6 dB`) |
| 9 | `"But one day, a huge monster attacked our city."` | Extreme wide: towering Monster 1 emerges between skyscrapers; citizens flee | City Skyline darkened (`rain_seal` clouds + dust/smoke plumes) | `riser_fear.wav` (`2.2s` lead) -> `thunder.wav` + `crowd_panic.wav` (`-12 dB` ducked) |
| 10 | `"The strongest heroes tried to stop it, but the monster was too powerful."` | Low-angle action: armored heroes launch fire/lightning blasts -> swatted away | Damaged Street + fire/lightning VFX + shockwaves | `fire.wav` (`-10 dB`) + `extra_hit.wav` + `hit.wav` + `drop.wav` on hero knockback |
| 11 | `"Soon, it reached our orphanage, and the building began to collapse."` | Wide exterior: Monster 1 stomps toward Orphanage; masonry shears & falls | Orphanage Exterior + rigid rubble chunks + dust clouds | `break.wav` + `hit.wav` + `drop.wav` (`staggered debris impacts`) |
| 12 | `"Everyone ran, but I noticed a little girl trapped under the rubble."` | Tracking shot: orphans bolt past; Leo halts, whips around -> sees Little Girl pinned | Orphanage Courtyard rubble pile, dust motes | `whoosh-2.wav` (whip turn) + `crowd_panic.wav` fades OUT (`0.6s` clean silence prep) |
| 13 | `"I rushed toward her, even though I was terrified."` | Low-angle tracking: Leo sprints past falling concrete chunks toward Girl | Orphanage Courtyard (`falling rock shards, dust haze`) | `whoosh_quick.wav` + `break.wav` (`-7 dB` nearby stone) |
| 14 | `"I tried lifting the rocks, but they were too heavy."` | Low-angle close-up: Leo braces both hands under heavy slab, gritting teeth; slab drops | Heavy concrete slab + dust puff | `extra_hit.wav` (`-6 dB` strain thud) -> **drop into near-silence** |
| 15 | `"Then I heard her crying and held her hand."` | Close-up: Leo drops to knees & gently clasps Little Girl's hand | Soft warm rim light; **total disaster noise cut** | **Clean silence / soft breath room tone** (`no distracting SFX`) |
| 16 | `"Suddenly, my heart started glowing brighter than anyone had ever seen."` | Extreme close-up: Leo looks down as blinding white star bursts from chest | Intense Pure White HDR emissive core + bloom particles | `riser.wav` (`1.0s` lead) -> `riser_burst.wav` + `loading_anim.wav` peak |
| 17 | `"But it wasn't red, blue, or green. It was pure white."` | Close-up: white luminescent waves sweep over Leo, washing out RGB hues | White aura shell + light rays (`HDR > 1.8`) | `bell_pop.wav` + shimmering `loading_soft.wav` |
| 18 | `"The ground shook, and every person around me suddenly felt safe."` | Wide: expanding white shockwave ring ripples across courtyard; fleeing kids freeze & stare | Expanding energy torus + lifted dust motes | `hit.wav` (`sub-bass shockwave -5 dB`) + `whoosh_air.wav` |
| 19 | `"I discovered my power was something nobody had ever seen before."` | Medium low-angle: Leo rises into radiant white aura as crowd watches in awe | Heroic rim light + orbiting white motes | `pop_b.wav` subtle shimmer |
| 20 | `"I could turn other people's strongest emotions into strength."` | Medium: nearby kids' Red/Green/Blue hearts pulse and beam energy ribbons into Leo | Colored energy tendrils converging on Leo | `pop.wav`, `pop_b.wav`, `pop_c.wav` (`power-stream pulses`) |
| 21 | `"The more people cared about each other, the stronger I became."` | Wide group: children link hands together, heart glows intensifying | Multi-heart glow link + stronger energy streams | `loading_soft.wav` + warm swell `pop_soft_in.wav` |
| 22 | `"I lifted the rubble, rescued the girl, and stood between the monster and the orphanage."` | Low-angle heroic: Leo lifts massive slab effortlessly with one hand, pulls Girl clear, faces Monster | Levitating rubble chunk + dust burst + white halo | `whoosh-3.wav` + `break.wav` + heavy `hit.wav` hero stance |
| 23 | `"But I couldn't defeat it alone."` | Medium close-up: Leo braces as Monster 1's massive shadow falls over him | Monster claws raised, white aura flickering | `riser_fear.wav` (`-8 dB` tension build) |
| 24 | `"So I asked everyone to stand together and think about the people they loved."` | Wide: Leo signals crowd; kids, teacher & residents form united front joining hands | Whole crowd heart sparkles | `whoosh_quick.wav` + `bell_pop.wav` (`-7 dB`) |
| 25 | `"Their hearts began glowing, and their emotions flowed into me."` | Overhead/High crane shot: dozens of vibrant streams arc upward & merge into Leo's blazing white core | Overhead vortex of colored ribbons + radiant white core | `riser_burst.wav` (`rising vortex into climax`) |
| 26 | `"I became powerful enough to push the monster out of the city."` | Cinematic wide: Leo unleashes colossal white energy beam/wave hurling Monster 1 backward out of frame | Massive shockwave + beam + flying debris + dust | `thunder.wav` + `extra_hit.wav` + `whoosh_air.wav` (`climax blast`) |
| 27a | `"Everyone cheered, but I was still confused. If my power came from love..."` | Medium -> Close-up: crowd cheers behind, Leo gazes at hands/chest thoughtfully; white glow softens | Warm golden sunset return (`crowd_cheer` fading before whisper) | `crowd_cheer.wav` (`-10 dB`) fading cleanly **0.8s before** `"If my power..."` |
| 27b | `"Then the little girl hugged me... 'You saved me because you love us.' ... forgot I could love others first."` | Girl runs & hugs Leo -> Leo smiles & hugs back -> Wide slow pull-back as all orphans group-hug Leo | Warm sunset god-rays (`sunset_safari` + SSS flowers + clouds) | `pop_soft.wav` (`-11 dB` on girl hug) + `bell_pop.wav` (`-10 dB` gentle warm chime at final group hug) |

---

## Optional Extra SFX Request Check
Our `06_AUDIO/Sound Effects/` library already covers **95%+** cleanly (`crowd_panic`, `crowd_cheer`, `riser`, `riser_burst`, `riser_fear`, `hit`, `extra_hit`, `break`, `drop`, `thunder`, `fire`, `whoosh_*`, `pop_*`, `bell_pop`, `loading_anim`, `loading_soft`). If you happen to have a **Monster Roar** or **Energy Beam Charge/Blast** WAV/MP3 you'd like to drop in, great — otherwise our layered `thunder + extra_hit + riser_burst` already lands powerfully!
