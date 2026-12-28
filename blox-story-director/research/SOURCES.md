# Research & Foundation Sources (`SOURCES.md`)

> Verified from local shallow clones (`--depth 1`) in `research/vendor/` on 2026-12-28.
> **No install scripts from any research repo were executed.**
> Licence rule: from any repo with **no licence**, take **ideas only — never copy code**.
> Credit rule: our friend is co-author of the foundation repository (`Kushh-Santhosh/Roblox-skill`).

## Foundation Repository

| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`Kushh-Santhosh/Roblox-skill`](https://github.com/Kushh-Santhosh/Roblox-skill) (`base/`, co-authored with our friend) | `383ce31` | Private/Internal (co-authored base) | 26 reference videos / 1,199 screenshots measured editing intelligence; `three_studio` three.js + Remotion engine; `09_RULEBOOK`; `01–06` assets & `credits.json`; `07_PROJECTS/` episodes & `review/` fixes; `blocky-3d-story-video.skill`; `blender-studio`; `nvidia-nim-mcp` | Core foundation: style profiles A/B/C, `[MEASURED]/[ESTIMATED]` rule, JSON schemas, `validate_skill.py`, `three_studio` engine (`engines/code/`), rulebook, episodes/fix frames, step-by-step approval flow, `engines/blender/`. Hard-coded `/Users/` paths replaced with `STUDIO_ROOT`. |

## Top 10 Research Sources (Read Thoroughly)

| # | Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|---|
| 1 | [`laSenu/roblox-in-this-town`](https://github.com/laSenu/roblox-in-this-town) | `b135266` | MIT | Pure knowledge core for Roblox Studio "In this town, ..." shorts: measured viral patterns, 75 Studio traps, 3-layer separation (foundation/baseline/style), token budget (`TOOLS.md`, fresh chat per video) | Merge into `viral-patterns.md`, `story-and-hook.md`, `directing-camera.md`, `characters-and-faces.md`, `troubleshooting.md`, `pipeline` token rules |
| 2 | [`playlikemen/roblox-reels-skill`](https://github.com/playlikemen/roblox-reels-skill) | `fd5397d` | MIT | Code render pipeline (three.js + Remotion): Kokoro + faster-whisper, `W(line, word)` word-anchored timing, Shorts-safe captions (`captions.py`, 71.5% height, 3.2% size, hard shadow, green/alpha clip), refrain pacing | Merge `captions.md` spec & safe-zone check, word-anchored shot timing, `swangle` rendering notes, alpha/green caption delivery option |
| 3 | [`Clara-Vale-Studio/roblox-animation`](https://github.com/Clara-Vale-Studio/roblox-animation) | `da96495` | Apache-2.0 | 110.6 s / 85-shot Three.js + Remotion long-mode reference (*The Last Bus*), `temporal.py` 3-frame flicker check, `storyboard.json` contact sheets, exact speech-boundary music mix | Merge long-form multi-scene discipline (`long-form.md`), `temporal.py`-style flicker check into `qa_report.py`, music start/end boundary rule |
| 4 | [`JuneYaooo/rea-video`](https://github.com/JuneYaooo/rea-video) | `357da0a` | Apache-2.0 | Reverse-engineering any video into layered `VIDEO.md` (token-efficient breakdown), 43 capability primitives, JEV review loop, honest uncertainty tagging | Merge layered breakdown & review loop concepts into `reference-analysis.md` |
| 5 | [`kelano86/reverse-video`](https://github.com/kelano86/reverse-video) | `0b4e1b3` | MIT | Free local style teardown (`teardown.md` + `style.json` + pacing map): OpenCV cuts/camera moves, YuNet face size, Whisper WPM/pauses, RapidOCR captions, Demucs + AST + CLAP audio | Adopt `style.json` schema & local measurement approach in `reference-analysis.md` and `templates/style.json` |
| 6 | [`remotion-dev/skills`](https://github.com/remotion-dev/skills) | `f5a5c35` | **NONE — ideas only, never code** | Official Remotion skill structure & best practices (`remotion-best-practices`, captions, create, render) | Ideas only for Remotion composition/caption organization; zero code copied |
| 7a | [Roblox Studio Built-in MCP Docs](https://create.roblox.com/docs/studio/mcp) | docs | Documentation | Official setup for enabling Studio's built-in MCP server | Reference link in `engines/studio/` setup check |
| 7b | [`Roblox/roblox-studio-agent-plugin`](https://github.com/Roblox/roblox-studio-agent-plugin) | `57d7204` | MIT | Official MCP tool catalogue (read-only vs mutating), safe onboarding handshake (one approval, never ask password, never close Studio, never edit settings) | Bake safe Studio MCP onboarding & tool rules into `engines/studio/` and `rules.md` |
| 8 | [`yuzhang-zhong/roblox-style-video`](https://github.com/yuzhang-zhong/roblox-style-video) | `ea48855` | MIT | 13-gate `drift_check.mjs` (geometry + acting + cinematic grammar + publish + story arc), `director.mjs` + `story_arc.svg`, publish kit (`cover.jpg`, delivery check), 20 music moods / 74 SFX cues, positive-prompt rule | Adopt multi-gate check structure in `plan_validate.py`/`qa_report.py`, story-arc notes, publish kit spec, music mood mapping, R6/R15 trait checklist |
| 9a | [`thewh1teagle/kokoro-onnx`](https://github.com/thewh1teagle/kokoro-onnx) | `7b80126` | MIT | Lightweight local ONNX TTS (~300 MB / ~110 MB quantized), fast on Apple Silicon CPU | Default free local narrator engine in `voice-and-sound.md` |
| 9b | [`SYSTRAN/faster-whisper`](https://github.com/SYSTRAN/faster-whisper) | `6195942` | MIT | CTranslate2 Whisper (up to 4× faster, PyAV bundled), word-level timestamps | Default free local word-timing clock in pipeline Step 5 |
| 10a | [`owoevan-dev/music-skill`](https://github.com/owoevan-dev/music-skill) | `dada3d3` | MIT | Deterministic editable score composition, code-keyed cache, loudness/spectrum analysis, strict no-personal-path test conventions | Original monetizable music policy, deterministic cache & privacy-lint pattern for `validate_skill.py` |
| 10b | [`owoevan-dev/sfx-skill`](https://github.com/owoevan-dev/sfx-skill) | `acad15e` | MIT | Layered SFX synthesis (attack/body/weight/tail), 6,718 CC0 FSD50K catalog, click/loop-seam/loudness QA checks, audition page pattern | Layered SFX policy & audio QA metrics in `voice-and-sound.md` and `qa_report.py` |

## Additional 40 Research Repositories

### Skill Building & Reliability
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`anthropics/skills`](https://github.com/anthropics/skills) | `719bc4d` | Per-skill Apache-2.0 (`LICENSE.txt`); no root LICENSE | Agent Skills spec & `skill-creator` eval/progressive-disclosure workflow | Used `skill-creator` workflow (`<500`-line `SKILL.md`, progressive disclosure, eval loop) |
| [`vercel-labs/skills`](https://github.com/vercel-labs/skills) | `cf40f6e` | MIT | Cross-agent skills CLI installer (`npx skills add`) | Reference install instructions in README |
| [`udaysharmadev/Gravitas`](https://github.com/udaysharmadev/Gravitas) | `2ca8596` | MIT | Task contracts, scope locks, evidence-backed verification ledger | Used as our engineering reliability runtime for this job |
| [`Graphify-Labs/graphify`](https://github.com/Graphify-Labs/graphify) | `1ecd1cd` | Apache-2.0 | Persistent AST+semantic codebase knowledge graph & `query`/`god-nodes`/`merge-graphs` | Used to map `base/` and `research/vendor/` without opening every file |
| [`Leonxlnx/cook`](https://github.com/Leonxlnx/cook) | `5e321f1` | MIT | Build -> still -> side-by-side compare -> zero-context critic -> fix loop | Adopt still-compare-fix refinement loop in pipeline Steps 7–10 & `visual-quality-layer.md` |

### Reference Analysis & Style
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`kelano86/style-short`](https://github.com/kelano86/style-short) | `7b091fb` | MIT | Extracting a channel's style numbers from 3 videos (style vs content separation) | Multi-video style averaging guidance in `reference-analysis.md` |
| [`edenfunf/reelmimic`](https://github.com/edenfunf/reelmimic) | `0c3bfa1` | MIT | Multi-style code-rendered video pipeline | Reference ideas only for style isolation |
| [`yt-dlp/yt-dlp`](https://github.com/yt-dlp/yt-dlp) | `526601c` | Unlicense | Local media/metadata fetch for reference analysis & most-replayed curves | External CLI dependency noted in `reference-analysis.md` (not vendored) |
| [`Breakthrough/PySceneDetect`](https://github.com/Breakthrough/PySceneDetect) | `50123cb` | BSD-3-Clause | Automated shot-boundary detection | Optional cut-detection fallback for `reference-analysis.md` & `qa_report.py` |

### Script, Hook, Packaging
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`Jakeschincariol/youtube-agent-skill`](https://github.com/Jakeschincariol/youtube-agent-skill) | `a2feb21` | MIT | 11 free channel skills: 21 hook formulas, chapters, retention, comment bait, packaging | Distil hook formulas, chaptering & packaging checklist into `story-and-hook.md` and Step 11 |
| [`vyralcontent/content-skills`](https://github.com/vyralcontent/content-skills) | `349e495` | MIT | Viral hooks, captions, CTAs that earn saves/sends without engagement-bait penalties | Distil anti-bait CTA guidance into `story-and-hook.md` & `rules.md` |
| [`AgriciDaniel/claude-youtube`](https://github.com/AgriciDaniel/claude-youtube) | `6b4b9d9` | MIT | YouTube strategy & long-form channel workflow | Packaging & chapter retention ideas for `long-form.md` |
| [`TubeLabHQ/youtube-research-skills`](https://github.com/TubeLabHQ/youtube-research-skills) | `2fef908` | MIT | Channel monetization-risk audit & niche research (paid API optional) | Optional paid trend check & demonetization-risk checklist in `rules.md` |

### Directing, Camera, Visual Quality
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`Stupi9/snx-style-skills`](https://github.com/Stupi9/snx-style-skills) | `affe29e` | MIT | Roblox-look Blender stories + strict 3D bug-check (`mod_intersect`, camera errors, sky dome normal trap, clock/face checks) | Merge geometry-intersection, sky-dome, and prop/face visual checks into `troubleshooting.md` & `engines/blender/` |
| [`AustinZ21/cinematic-skills`](https://github.com/AustinZ21/cinematic-skills) | `0e5b3fe` | MIT | `shot-director` & `still-to-film` shot planning/critique vocabulary | Distil shot-critique vocabulary into `directing-camera.md` |
| [`Rylaispirit/cinematic-video-prompt-skill`](https://github.com/Rylaispirit/cinematic-video-prompt-skill) | `389c193` | MIT | Camera angles, lighting & movement cheat sheet (plus oriental/epic scene notes) | Cross-check lighting/framing vocabulary for `directing-camera.md` (helpful for Ramayana scenes) |
| [`majidmanzarpour/threejs-game-skills`](https://github.com/majidmanzarpour/threejs-game-skills) | `def2d5b` | MIT | Three.js graphics/VFX/debug-profiler skills | Three.js PBR/HDRI/VFX quality patterns for `visual-quality-layer.md` |
| [`gokayfem/shader-skills`](https://github.com/gokayfem/shader-skills) | `6b5b79a` | MIT | GLSL/Shadertoy atmospheric, smoke, fire, terrain shader craft | Reference shader ideas for Section 6 VFX (blackbody fire, depth haze, domain-warped terrain) |
| [`codewithnishant-git/any-idea`](https://github.com/codewithnishant-git/any-idea) | `3a93ef6` | MIT | Level-by-level graphics upgrade ladder: plain Level 0 -> +1 named technique per level -> before/after `shoot.py` (`--pair`, `--same` determinism, `--strip`) | Method & `shoot.py` contract adopted directly in Section 6 `visual-quality-layer.md` (new repo; method only verified) |

### Roblox Studio Route
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`SandeshYaar/roblox-in-this-town`](https://github.com/SandeshYaar/roblox-in-this-town) | `f8cf9b1` | MIT | Antigravity port of `laSenu/roblox-in-this-town` | Antigravity adaptation notes & compatibility patterns |
| [`Chrrxs/robloxstudio-mcp`](https://github.com/Chrrxs/robloxstudio-mcp) | `9c5a4dd` | MIT | Alternative community Roblox Studio MCP bridge (live Luau, playtest, screenshots) | Document as fallback behind official built-in Studio MCP in `engines/studio/` |
| [`TabooHarmony/roblox-brain`](https://github.com/TabooHarmony/roblox-brain) | `df19f25` | MIT | Core Roblox Luau/architecture/performance/security skill pack | Luau safety & Creator Store script-stripping guidance for `engines/studio/` |
| [`EL4CTEO/roblox-skills`](https://github.com/EL4CTEO/roblox-skills) | `1cf65e4` | MIT | Roblox characters, animation & audio best practices | Studio R15/animation/audio notes for `engines/studio/` |
| [`Intelfy-Co/virality-skills`](https://github.com/Intelfy-Co/virality-skills) | `f09fc8d` | MIT | Roblox thumbnail & VFX conventions | Thumbnail framing ideas for pipeline Step 11 |

### Code Render Route
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`fahniazz/shorts-studio-skills`](https://github.com/fahniazz/shorts-studio-skills) | `63b9d9f` | MIT | Separate green-screen/ProRes alpha captions & multi-engine vertical short skills | Cross-check caption alpha delivery options |
| [`artemnovitckii/claude-animation-skills`](https://github.com/artemnovitckii/claude-animation-skills) | `e225238` | MIT | Multiple code-rendered animation presets (locked horizon, low-poly, breakdown) | Camera/composition discipline ideas |
| [`mromidev/claude-animated-shorts`](https://github.com/mromidev/claude-animated-shorts) | `e3b817b` | MIT | 55–70 s vertical cartoon-3D short workflow | Glide-camera & toon-world fallback ideas |

### Blender Route & Animation
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`CocajolaOffical/town-story-engine`](https://github.com/CocajolaOffical/town-story-engine) | `709befb` | MIT | Full Blender "In this town..." production skills (`make-town-video`, `new-character`, `town-story-scripts`) | Staging & character-sheet ideas for `engines/blender/` |
| [`Harishisonline/rblx-animates-skill`](https://github.com/Harishisonline/rblx-animates-skill) | `77e9f64` | MIT | 60–120 s Blender Roblox-style story kit & `ep_audio` workflow | Long-short Blender pipeline notes for `engines/blender/` |
| [`EL4CTEO/blender-skills`](https://github.com/EL4CTEO/blender-skills) | `d26a132` | MIT | Blender animation, rigging, camera framing & asset QA skills | Blender camera/rigging QA checklist for `engines/blender/` |
| [`dillydog580/animate-roblox-characters`](https://github.com/dillydog580/animate-roblox-characters) | `9f73625` | MIT | Authentic Studio-derived R6/R15 Blender rig animation & export | Rigging/export guidance for `engines/blender/` |
| [`hildlabs/openrig-studio`](https://github.com/hildlabs/openrig-studio) | `78f7cc5` | MIT | R6/R15 motion keyframing & preview studio | Motion-keyframe ideas only |

### Voice
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`elevenlabs/skills`](https://github.com/elevenlabs/skills) | `0b96c47` | MIT | Paid optional ElevenLabs voice/SFX/music API integration | Document as optional paid voice choice (reads key from env, never stored) |
| [`mirli-ai/soundbox`](https://github.com/mirli-ai/soundbox) | `59d13e2` | MIT | Mirli (formerly Soundbox): free local open-source SFX/music/TTS/voice-cloning MCP | Document as optional local voice/audio alternative in `voice-and-sound.md` |
| [`resemble-ai/chatterbox`](https://github.com/resemble-ai/chatterbox) | `cc812d3` | MIT | **Retired Aug 2026** (no longer maintained) | Noted as deprecated/excluded; do not adopt |

### Captions, Edit, Render, Finish
| Source | Commit | Licence | What it teaches | What we take |
|---|---|---|---|---|
| [`kajisho5/ffmpeg-skill`](https://github.com/kajisho5/ffmpeg-skill) | `460e629` | MIT | Self-verifying single-command ffmpeg cut/join/9:16/loudness/caption recipes | Reference ffmpeg filtergraph patterns for `mix.sh` & `qa_report.py` |
| [`heygen-com/hyperframes`](https://github.com/heygen-com/hyperframes) | `e3234d1` | Apache-2.0 | Programmatic HTML/video frame composition (12k-file monorepo) | Reference only; not adopted as engine (we keep `three_studio`) |
| [`0xpratzyy/subtle`](https://github.com/0xpratzyy/subtle) | `f7cdcf9` | MIT (`Copyright (c) 2026 Refs`) *(brief noted no licence; verified MIT at `f7cdcf9`)* | Local animated captions + Hinglish caption handling + keyword highlight | Highlighted-keyword & Hinglish caption ideas for `captions.md` (useful for Ramayana/Indian English names) |
| [`DojoCodingLabs/remotion-superpowers`](https://github.com/DojoCodingLabs/remotion-superpowers) | `b784e09` | MIT | Modular Remotion skills (`add-captions`, `add-music`, `add-transitions`, `add-voiceover`, `create-short`) | Ideas for Remotion transition & caption composition |
| [`zhuyansen/awesome-claude-video-skills`](https://github.com/zhuyansen/awesome-claude-video-skills) | `9250ece` | Unlicense | Curated directory of open-source agent video skills | Reference list for vetting future additions |

## Phase 4.5 — Profile B `"prestige-drama"` Look Add-On (11 Repos)

| # | Source | Commit | Licence | What we take |
|---|---|---|---|---|
| 1 | `pmndrs/postprocessing` | `a1f1035` | Zlib | Core bokeh DoF, tone mapping, LUT, vignette, grain, selective bloom (`prestigeLookPass.ts`) |
| 2 | `N8python/n8ao` | `15fd538` | CC0-1.0 | Core ambient occlusion (`prestigeLookPass.ts`) |
| 3 | `gkjohnson/three-gpu-pathtracer` | `a3e6ed6` | MIT | Optional `>= 2 s` hero-shot path tracer (`0.0.28` matches `three@0.187.0`; off by default) |
| 4 | `0beqz/realism-effects` | `061daea` | MIT | Requires `three ^0.151.3` vs `0.187.0` → **skipped (`D10`)**; replaced by `@remotion/motion-blur@4.0.545` |
| 5 | `pixiv/three-vrm` | `d381848` | MIT | Spring-bone physics method (`hairSpringSheen.ts`) |
| 6 | `agargaro/instanced-mesh` (`@three.ez/instanced-mesh`) | `56786de` | MIT | Instanced spectators with LOD & culling (`instancedCrowd.ts`) |
| 7 | `ahujasid/mcp-for-blender` | `ed60f22` | GPL-3.0 (external tool only) | Optional Blender final pass; zero code copied |
| 8 | `chingswy/unrender` | `71c4a26` | MIT | Level-by-level reference matching method (no `curl \| sh` run) |
| 9 | `Cautioned/Blender-Animations-Plugin` | `48a1ea0` | GPL-3.0 (external tool only) | Studio-route bridge only; zero code copied |
| 10 | `shteeve3d/blender-wiggle-2` | `02c4f0f` | GPL-3.0 (external tool only) | Blender hair jiggle only; zero code copied |
| 11 | `Francesco149/AnimuEyes` | `405591a` | NONE — idea only | Original anime eyes drawn independently via Pillow |
