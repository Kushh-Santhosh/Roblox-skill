# Sources & Credits (`vendor/SOURCES.md`)

> Verified from shallow clones (`--depth 1`) on 2026-12-28. Zero install scripts from any research repo were executed.
> **Licence rule:** From any repo with **no licence**, take **ideas only — never copy code**.
> **Co-author credit:** Our friend is co-author of the foundation repository (`Kushh-Santhosh/Roblox-skill`).

## Foundation Repository (Co-Authored)

| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| `Kushh-Santhosh/Roblox-skill` (co-authored with our friend) | `383ce31` | Private/Internal (co-authored base) | 26 reference videos / 1,199 screenshots measured editing intelligence; `three_studio` Three.js + Remotion engine (Phases 1–6E); `09_RULEBOOK`; `01–06` assets & `credits.json`; `07_PROJECTS/` episodes & `review/` fix frames; `blocky-3d-story-video.skill`; `blender-studio`; `nvidia-nim-mcp` | Core foundation: Profiles A/B/C, `[MEASURED]/[ESTIMATED]`, JSON schemas, `validate_skill.py`, `three_studio` engine (copied to gitignored `studio/`), rulebook, episodes/fix frames, gated approval flow, Blender bridge |

## Top 10 Research Sources

| # | Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|---|
| 1 | `laSenu/roblox-in-this-town` | `b135266` | MIT | 3-layer rule (foundation/baseline/style), measured viral patterns, 75 Studio traps, `TOOLS.md` token budget | Distilled into `viral-patterns.md`, `story-and-hook.md`, `directing-camera.md`, `characters-and-faces.md`, `troubleshooting.md`, `AGENTS.md` |
| 2 | `playlikemen/roblox-reels-skill` | `fd5397d` | MIT | Three.js + Remotion pipeline, `W(line, word)` timing, Shorts-safe captions (`71.5% Y`, `3.2% H`, hard shadow, green/alpha clip) | Distilled into `captions.md`, word-anchored shot timing, `swangle` rendering notes |
| 3 | `Clara-Vale-Studio/roblox-animation` | `da96495` | Apache-2.0 | 110.6 s / 85-shot long-mode ref, `temporal.py` 3-frame flicker detector, speech-boundary music mix | Distilled into `long-form.md`, flicker check in `qa_report.py`, boundary mix option in `mix.sh` |
| 4 | `JuneYaooo/rea-video` | `357da0a` | Apache-2.0 | Layered `VIDEO.md` video breakdown, 43 capability primitives, JEV review loop | Distilled into `reference-analysis.md` |
| 5 | `kelano86/reverse-video` | `0b4e1b3` | MIT | Free local `teardown.md` + `style.json` (OpenCV cuts/moves, YuNet face, Whisper WPM, RapidOCR, Demucs+AST+CLAP) | `style.json` template & local analysis workflow in `reference-analysis.md` |
| 6 | `remotion-dev/skills` | `f5a5c35` | **NONE — ideas only, never code** | Official Remotion skill layout & best practices | Ideas only; zero code copied |
| 7a | Roblox Studio Built-in MCP Docs (`create.roblox.com/docs/studio/mcp`) | docs | Documentation | Official setup for enabling Studio's built-in MCP server | Reference in `engines/studio/README.md` |
| 7b | `Roblox/roblox-studio-agent-plugin` | `57d7204` | MIT | Official MCP tool catalogue & safe handshake rules | Baked into `engines/studio/README.md` and `rules.md` |
| 8 | `yuzhang-zhong/roblox-style-video` | `ea48855` | MIT | 13-gate `drift_check`, `director` + `story_arc.svg`, publish kit, 20 moods / 74 SFX cues, positive-prompt rule | Distilled into `plan_validate.py`, `story-and-hook.md`, `characters-and-faces.md`, `voice-and-sound.md`, Step 11 packaging |
| 9a | `thewh1teagle/kokoro-onnx` | `7b80126` | MIT | Local ONNX TTS (~300 MB / ~110 MB quantized), fast on Apple Silicon | Default free local voice engine |
| 9b | `SYSTRAN/faster-whisper` | `6195942` | MIT | CTranslate2 Whisper, fast word-level timestamps | Default free local word-timing clock |
| 10a | `owoevan-dev/music-skill` | `dada3d3` | MIT | Deterministic editable score composition, code-keyed cache, strict privacy checks | Original monetizable music policy & privacy-lint pattern in `validate_skill.py` |
| 10b | `owoevan-dev/sfx-skill` | `acad15e` | MIT | Layered SFX synthesis, 6,718 CC0 FSD50K catalog, click/loop-seam checks | Layered SFX design & audio QA rules in `voice-and-sound.md` |

## Additional 40 Research Repositories

| Source | Commit | Licence | Status / What we take |
|---|---|---|---|
| `anthropics/skills` | `719bc4d` | Per-skill Apache-2.0 (`LICENSE.txt`); no root LICENSE | Used `skill-creator` anatomy (`<500`-line `SKILL.md`, progressive disclosure) |
| `vercel-labs/skills` | `cf40f6e` | MIT | Cross-agent install instructions in `README.md` |
| `udaysharmadev/Gravitas` | `2ca8596` | MIT | Task contracts & evidence-backed verification ledger |
| `Graphify-Labs/graphify` | `1ecd1cd` | Apache-2.0 | Codebase knowledge graph mapping for `base/` & research corpus |
| `Leonxlnx/cook` | `5e321f1` | MIT | Build → still → compare → critic → fix refinement loop in `visual-quality-layer.md` |
| `kelano86/style-short` | `7b091fb` | MIT | Multi-video style vs content separation in `reference-analysis.md` |
| `edenfunf/reelmimic` | `0c3bfa1` | MIT | Multi-style code-rendered ideas only |
| `yt-dlp/yt-dlp` | `526601c` | Unlicense | External CLI for local reference metadata/media fetch (not vendored) |
| `Breakthrough/PySceneDetect` | `50123cb` | BSD-3-Clause | Optional cut-detection fallback in `reference-analysis.md` |
| `Jakeschincariol/youtube-agent-skill` | `a2feb21` | MIT | Hook formulas, chaptering & packaging checklist in `story-and-hook.md` |
| `vyralcontent/content-skills` | `349e495` | MIT | Anti-engagement-bait CTAs in `story-and-hook.md` & `rules.md` |
| `AgriciDaniel/claude-youtube` | `6b4b9d9` | MIT | Long-form YouTube chapter strategy in `long-form.md` |
| `TubeLabHQ/youtube-research-skills` | `2fef908` | MIT | **Skipped (paid API)** per user decision `D4` |
| `Stupi9/snx-style-skills` | `affe29e` | MIT | BVH 3D intersection check, sky-dome normal trap, clock/face checks in `troubleshooting.md` & `engines/blender/` |
| `AustinZ21/cinematic-skills` | `0e5b3fe` | MIT | Shot-planning/critique vocabulary in `directing-camera.md` |
| `Rylaispirit/cinematic-video-prompt-skill` | `389c193` | MIT | Camera/lighting cheat sheet & epic-scene framing notes in `directing-camera.md` |
| `majidmanzarpour/threejs-game-skills` | `def2d5b` | MIT | Three.js PBR/HDRI/VFX quality patterns in `visual-quality-layer.md` |
| `gokayfem/shader-skills` | `6b5b79a` | MIT | GLSL haze, smoke, fire, terrain shader concepts in `visual-quality-layer.md` |
| `codewithnishant-git/any-idea` | `3a93ef6` | MIT | Level-by-level technique ladder & `shoot.py` (`--pair`, `--same`, `--strip`) contract (method only) |
| `SandeshYaar/roblox-in-this-town` | `f8cf9b1` | MIT | Antigravity port notes for #1 |
| `Chrrxs/robloxstudio-mcp` | `9c5a4dd` | MIT | Community fallback behind official Studio MCP in `engines/studio/README.md` |
| `TabooHarmony/roblox-brain` | `df19f25` | MIT | Luau architecture & script-stripping safety notes |
| `EL4CTEO/roblox-skills` | `1cf65e4` | MIT | Studio R15/animation/audio reference notes |
| `Intelfy-Co/virality-skills` | `f09fc8d` | MIT | Thumbnail framing ideas for Step 11 |
| `fahniazz/shorts-studio-skills` | `63b9d9f` | MIT | Green-screen/alpha caption delivery notes |
| `artemnovitckii/claude-animation-skills` | `e225238` | MIT | Locked-horizon & composition discipline ideas |
| `mromidev/claude-animated-shorts` | `e3b817b` | MIT | Glide-camera & toon-world fallback ideas |
| `CocajolaOffical/town-story-engine` | `709befb` | MIT | Blender staging & character-sheet ideas in `engines/blender/` |
| `Harishisonline/rblx-animates-skill` | `77e9f64` | MIT | 60–120 s Blender story pipeline notes in `engines/blender/` |
| `EL4CTEO/blender-skills` | `d26a132` | MIT | Blender rigging/camera QA checklist in `engines/blender/` |
| `dillydog580/animate-roblox-characters` | `9f73625` | MIT | Studio-derived R6/R15 Blender rig animation/export rules |
| `hildlabs/openrig-studio` | `78f7cc5` | MIT | Motion-keyframe ideas only |
| `elevenlabs/skills` | `0b96c47` | MIT | **Optional paid voice, off by default** (`D4`; env key only) |
| `mirli-ai/soundbox` | `59d13e2` | MIT | Mirli (formerly Soundbox): optional free local SFX/music/TTS MCP alternative |
| `resemble-ai/chatterbox` | `cc812d3` | MIT | **Archived Aug 2026 — excluded as default TTS**; local-only exception strictly for consented `reference_clone` with `voiceConsentNote` (`D13`) |
| `kajisho5/ffmpeg-skill` | `460e629` | MIT | Self-verifying ffmpeg filtergraph patterns for `mix.sh` & `qa_report.py` |
| `heygen-com/hyperframes` | `e3234d1` | Apache-2.0 | Reference only; not adopted (`three_studio` remains default) |
| `0xpratzyy/subtle` | `f7cdcf9` | MIT (`Copyright (c) 2026 Refs`) | Keyword highlight & Hinglish caption ideas in `captions.md` |
| `DojoCodingLabs/remotion-superpowers` | `b784e09` | MIT | Remotion transition/caption composition ideas |
| `zhuyansen/awesome-claude-video-skills` | `9250ece` | Unlicense | Directory for vetting future skill finds |

## Phase 4.5 — Profile B `"prestige-drama"` Look Add-On (11 Repos + `@remotion/motion-blur`)

| # | Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|---|
| 1 | `pmndrs/postprocessing` | `a1f1035` | Zlib | Unified pass chain: bokeh DoF, tone mapping, LUT, vignette, film grain, selective bloom | Core look/lens pass in `studio/src/prestige/prestigeLookPass.ts` |
| 2 | `N8python/n8ao` | `15fd538` | CC0-1.0 | Stable screen-space ambient occlusion that grounds characters & props | Core AO pass in `studio/src/prestige/prestigeLookPass.ts` |
| 3 | `gkjohnson/three-gpu-pathtracer` | `a3e6ed6` | MIT | GPU path tracing with denoising & DoF for bounced-light hero shots | Optional wrapper (`PRESTIGE_PATHTRACE_ENABLED: false` default, frame-budget fallback) |
| 4 | `0beqz/realism-effects` | `061daea` | MIT | Screen-space GI, motion blur, TRAA (unmaintained Feb 2024) | Tested peer dep: requires `three ^0.151.3` vs our `0.187.0` → **skipped (`D10`)**; use `postprocessing` + `n8ao` + `@remotion/motion-blur` |
| 5 | `pixiv/three-vrm` | `d381848` | MIT | Spring-bone physics method for hair & hood strings | Deterministic spring-bone method in `hairSpringSheen.ts` |
| 6 | `agargaro/instanced-mesh` (`@three.ez/instanced-mesh`) | `56786de` | MIT | Instanced meshes with culling, LOD, colour/pose variation | Crowd builder `instancedCrowd.ts` |
| 7 | `ahujasid/mcp-for-blender` | `ed60f22` | **GPL-3.0 — external tool only** | Drives Blender externally for optional Cycles/EEVEE final pass | External tool only (`BLENDER_FINAL_PASS_ENABLED: false`); **zero code copied** |
| 8 | `chingswy/unrender` | `71c4a26` | MIT | Rebuild reference photo in Blender by levels (light, materials, lens) | Method only in `engines/blender/final_pass.md` (no `curl \| sh` run) |
| 9 | `Cautioned/Blender-Animations-Plugin` | `48a1ea0` | **GPL-3.0 — external tool only** | Transfers animations between Roblox Studio and Blender | Studio-route external tool only; **zero code copied** |
| 10 | `shteeve3d/blender-wiggle-2` | `02c4f0f` | **GPL-3.0 — external tool only** | Jiggle bones for hair and loose cloth in Blender | Blender-route external tool only; **zero code copied** |
| 11 | `Francesco149/AnimuEyes` | `405591a` | **NONE — idea only, never code** | Procedural anime eye shader (Godot) | Concept only; original 16-expression anime face set drawn independently via Pillow |
| 12 | `@remotion/motion-blur` | `4.0.545` | Remotion licence | Camera/layer motion blur inside Remotion | Installed in `studio/` alongside `remotion@4.0.545` for fast moves/punches |
