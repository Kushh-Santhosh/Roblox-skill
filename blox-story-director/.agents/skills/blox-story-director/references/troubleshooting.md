# Troubleshooting (`references/troubleshooting.md`)

> Real traps and fixes distilled from `base/review/` fix frames, `three_studio` production issues, `blocky-3d-story-video/references/troubleshooting.md`, `laSenu/roblox-in-this-town` (75 Studio traps), and `Stupi9/snx-style-3d-bugs-check`.

## 1. Three.js + Remotion (`engines/code/`, `STUDIO_ROOT`)
| Symptom | Root Cause | Fix |
|---|---|---|
| Blank/black frames or WebGL crash | Missing ANGLE GL backend in headless Chrome | Pass `--gl=angle` and `--browser-executable="$CHROME_PATH"` |
| Giant invisible collision box swallows room | Container `THREE.Group` named with `plaza`/`floor`/`ground`/`wall`/`sofa`/`stair` | Rename container neutrally; set `userData.physicsRole` on **leaf meshes** only |
| Character walks through a wall/column | Mesh name matches `IGNORE_NAME_RE` (e.g. `"Blocking..."` contains `"lock"`) | Rename obstacle cleanly (`"CenterObstructionColumn"`) |
| Characters intersect / overlap in crowd | Opposing walkers share one Z lane | Enforce one-way Z lanes (`>= 1.5 m Z`, `>= 8 m X` separation), `>= 1.5–2 m` MC clearance |
| Repeated stills differ in SHA-256 | `Math.random()` or `deltaTime` accumulation in scene code | Use seeded deterministic PRNG and evaluate purely from frame/time `t` |
| Washed-out / grey characters or blown whites | Blurred PMREM sky or bloom threshold too low | Use `applyCloudSkyToScene` + `createHorizonCloudLayer`, `enhanceCharacterHarmony`, bloom threshold **`1.42`** |
| Remotion encoder hangs or fails | Many tabs at high resolution on CPU GL | Lower `--concurrency` (`2–4` on laptops) or render JPEG `--sequence` then encode with `ffmpeg` |
| Characters look cut off / forehead-filled in `9:16` | Tight 16:9 FOV reused for portrait frame | Widen vertical FOV (`50–60°`) and pull camera back slightly |

## 2. Roblox Studio MCP (`engines/studio/`)
| Symptom | Root Cause | Fix |
|---|---|---|
| Rendered frames come out empty/black | Roblox Studio window minimised or covered | Keep Studio visible on screen during frame capture |
| Code poses don't move limbs | `AvatarJointUpgrade` enabled | Set `StarterPlayer.AvatarJointUpgrade = Disabled` manually in Studio Properties |
| Hair or accessory silently disappears | Accessory weld or load ordering issue | Verify welds after character assembly; inspect full-size face/head still |
| Flickering overlapping faces/parts | Coplanar Z-fighting parts | Offset decals/signs in front of supports with a real small gap (`>= 0.01 m`) |
| Unexpected behaviour / security risk | Hidden script inside Creator Store model | Strip all `Script`/`LocalScript`/`ModuleScript` instances on import |
| Camera shows tree bark or wall interior | Camera placed inside foliage/geometry | Run camera clearance check and inspect first 3 s as a `0.25 s` strip |

## 3. Blender (`engines/blender/`)
| Symptom | Root Cause | Fix |
|---|---|---|
| Flat muddy sky with ring seams | Sky dome coloured using its own inward-flipped normal | Colour by `Geometry > Incoming` (flipped) or World shader |
| Props pass through hands/tables/trees | Unchecked placement | Run BVH intersection check (`> 3.5 cm` overlap fails) and inspect red-circle hit sheet |
| Wrong expression (angry face when sleeping) | Trusted filename instead of image | Always visually inspect every face texture before assigning |
| Clock reads `7:00` instead of `6:00` | Minute wrap bug in clock helper | Verify every readable clock/sign/calendar visually against the script |
| Washed-out white VFX | Emission strength `14–22` under AgX | Keep VFX emission `3.6–5.8` under `AgX - Medium High Contrast`; softboxes `visible_glossy = False` |

## 4. Voice, Audio & Captions
| Symptom | Root Cause | Fix |
|---|---|---|
| Captions out of sync or misspelled epic names | Raw ASR text used directly | Align `faster-whisper` timestamps back to approved `script.txt` spelling |
| Green-grey fringe when keying captions | Blurred/semi-transparent drop shadow | Use **hard solid black** drop shadow on `#00FF00` background |
| Awkward pauses `> 0.8 s` | Unedited TTS sentence gaps | Run silence-tightening pass (`<= 0.65 s` cap) then re-align `words.json` |
| Loudness rejected / clipping | Unnormalized mix | Run `scripts/mix.sh` (EBU R128 `-14` to `-16 LUFS`, true peak `-1.0 dBTP`) |
| Music appears in `sfx_only` run | Ignored `D1` default | Re-run `plan_validate.py` — fails on any `music_cue` when `audioPolicy == "sfx_only"` |
