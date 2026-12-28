# `PLAN.md` — Building `blox-story-director`

> **Status:** Gate A complete — awaiting your approval before creating `.agents/skills/blox-story-director/`.
> **Brief:** [ANTIGRAVITY-PROMPT-v2-MERGED.md](ANTIGRAVITY-PROMPT-v2-MERGED.md)
> **Sources ledger:** [research/SOURCES.md](research/SOURCES.md)
> **Gravitas contract:** [.gravitas/sessions/blox-story-director-plan/contract.json](.gravitas/sessions/blox-story-director-plan/contract.json)
> **Knowledge graphs:** `graphs/base/graphify-out/GRAPH_REPORT.md` (3,600 nodes, 12,901 edges, 139 communities) · `graphs/vendor/graphify-out/GRAPH_REPORT.md` (37,547 nodes, 92,762 edges, 1,011 communities) · merged `graphify-out/graph.json` (41,099 nodes, 105,663 edges)

---

## 1. Executive Overview & Design Principles

Build **ONE** master Agent Skill at `.agents/skills/blox-story-director/` that works in **Antigravity** (primary), **Claude Code**, **Codex**, and **Gemini CLI**.

- **Input → Output:** Given a one-line idea or a full script (preserved word-for-word), produce a polished, high-retention MP4 — **9:16** default, **16:9** on request, **15 s to 180 s** — without requiring the user to name a single film, lighting, shader, or editing technique.
- **Progressive disclosure (`skill-creator`):** Keep `SKILL.md` lean (`< 500` lines) as the orchestrator; push depth into 13 focused `references/*.md` files, schemas, templates, and executable `scripts/`.
- **Foundation first:** Our repository `Kushh-Santhosh/Roblox-skill` (`base/` at commit `383ce31`, co-authored with our friend) is the foundation. The **52 research repos** in `research/vendor/` contribute distilled lessons only — not 50 separate skills loaded at once.
- **Read-only foundation:** Never modify any file in `base/` (`0` dirty files verified). Never run install scripts or `curl | bash` lines from research repos. Never use `--bypass-audit`.
- **Clean-room & privacy boundaries:**
  - Zero `.mp4`, `.mov`, `.wav`, `.m4a`, `.mp3`, `.blend`, `.glb`, `.hdr` binaries inside the skill (assets live under `STUDIO_ROOT` configured via `config.json` / `.env`).
  - Zero API keys, Roblox passwords, or `.ROBLOSECURITY` cookies in any tracked file.
  - Zero hard-coded `/Users/<name>` paths — all **152 occurrences across 63 files** found in `base/` are replaced in the skill copy with `STUDIO_ROOT` / relative config paths.
- **Licence & co-author rules:**
  - Credit our friend as co-author of the base in `README.md` and `vendor/SOURCES.md`.
  - From any repo with **no licence** (`remotion-dev/skills` at `f5a5c35`), take **ideas only — never copy code**.
  - `0xpratzyy/subtle` (`f7cdcf9`) was verified **MIT** (`Copyright (c) 2026 Refs`); `anthropics/skills` (`719bc4d`) carries per-skill Apache-2.0 `LICENSE.txt`.
  - `resemble-ai/chatterbox` (`cc812d3`) is marked **retired Aug 2026** and excluded.
  - Preserve `base/ROBLOX ANIMATION STUDIO/06_AUDIO/Sound Effects/credits.json` (28 entries: `CC0 1.0 (public domain)` and `the user's own sound pack`).
- **Model routing:** Strongest model for story, directing/look, and `SKILL.md` writing; faster model for skimming, script execution, batch stills, and mechanical checks.

### Discovered Foundation Inventory (`base/` @ `383ce31`, 8.6 GB)

| Path in `base/` | Verified contents |
|---|---|
| `roblex 3d/Roblox-skill/` | `SKILL.md` (`roblox-editing-intelligence v1.0.0`), `AGENTS.md`, 11 `references/*.md`, 5 `presets/*.md`, 4 `schemas/*.json`, 5 `workflows/*.md`, 5 `validation/*.md`, `analysis/`, `scripts/validate_skill.py` (287 lines) |
| `ROBLOX ANIMATION STUDIO/three_studio/` | `ENGINE_GUIDE.md` (12-point Realism Engine, Phases 1–5F), `AGENTS.md`, `src/` (Phases 1–6E + `Video001–005`), `public/v2/{chars,faces,hdr,tex,props,town}`, **22** `scripts/test_phase*.ts` scripts (Phases 1–5F **plus** 6A–6E: orchestrator, story pipeline, asset intelligence, scene assembly, camera, hair), `docs/PHASE6*.md`. Note: `package.json` only lists `@dimforge/rapier3d-compat@0.12.0` (see Decision #5). |
| `ROBLOX ANIMATION STUDIO/09_RULEBOOK/` | 6 files: `animation_rules.md`, `character_bible.md`, `physics_rules.md`, `realism_render_checklist.md`, `storytelling_rules.md`, `world_rules.md` |
| `ROBLOX ANIMATION STUDIO/06_AUDIO/Sound Effects/credits.json` | 28 entries (`CC0 1.0` + `the user's own sound pack`) |
| `ROBLOX ANIMATION STUDIO/07_PROJECTS/` & `review/` | `HeroCinemaDemo`, `Video 001`–`Video 005`, `beat01`–`beat17` QA/fix frames |
| `base-unzipped/blocky-3d-story-video/` | Extracted (3.1 MB) from `blocky-3d-story-video.skill`: 9-stage gated pipeline (`titles -> script -> VO -> characters -> beats/storyboard -> project -> render -> QA -> learn`), 10 `references/`, `lab/lessons.md`, `script_check.py`, `tighten_pauses.py`, `qa_score.py` |
| `roblex 3d/blocky-studio/package.json` | Full pinned runtime deps: `@remotion/cli@4.0.545`, `remotion@4.0.545`, `react@19.3.1`, `three@0.187.0`, `tsx@^4.23.15`, `zod@^3.25.76`, `typescript@5.9.3` |
| `roblex 3d/blender-studio/studio/` | `sets_town.py`, `char_r15.py`, `test_stage1.py`, `test_town_env.py` |
| `roblex 3d/nvidia-nim-mcp/` | `server.py` + `README.md` (reads `NVIDIA_API_KEY` from env; example README contains hard-coded `/Users/<name>` path to strip) |

*(Security check: `places.js` / `worlds2.js` regex hits were confirmed benign `sk-cla`, `sk-pin`, `sk-red` identifier prefixes — zero real secrets found.)*

---

## 2. Target Structure & Merge Matrix

Target root: `.agents/skills/blox-story-director/`

| Target file | Primary foundation source (`base/`) | Distilled research sources (`research/vendor/`) | Notes |
|---|---|---|---|
| `SKILL.md` | `Roblox-skill/SKILL.md`, `blocky-3d-story-video/SKILL.md`, `three_studio/ENGINE_GUIDE.md` | `laSenu/roblox-in-this-town` (3-layer rule, token budget), `anthropics/skills` (`skill-creator`) | `< 500` lines; pushy triggering description; orchestrates 11 steps, 3 gates, model routing, A/B/C auto-profile |
| `AGENTS.md` | `Roblox-skill/AGENTS.md`, `three_studio/AGENTS.md` | `laSenu` (fresh chat/video, `TOOLS.md`), `owoevan-dev/music-skill` (no personal paths) | Merged, shortened non-negotiable guardrails |
| `DECISIONS.md` | Conflict log vs `base/` | All relevant research comparisons | Records every divergence & why (see Section 3) |
| `config.example.json` | Derived from `three_studio` paths | — | `STUDIO_ROOT`, `ASSETS_ROOT`, `VOICE_ENGINE`, `RENDER_ENGINE`, `ASPECT`, `PROFILE`, `APPROVAL_MODE` |
| `vendor/SOURCES.md` | `Kushh-Santhosh/Roblox-skill@383ce31` (friend co-author credit) | Distilled from `research/SOURCES.md` (52 repos + Roblox MCP docs) | Every source: teaches, licence, commit, taken |
| `references/viral-patterns.md` | `Roblox-skill/analysis/style_patterns.md` | `laSenu/viral_patterns.md`, `playlikemen/roblox-reels` | Hook, length, cuts, camera, world, cast, captions, voice, sound |
| `references/style-profiles.md` | `Roblox-skill` Profiles A/B/C + `presets/*.md` | `kelano86/reverse-video` | Keeps `[MEASURED]` / `[ESTIMATED]` rule verbatim |
| `references/story-and-hook.md` | `09_RULEBOOK/storytelling_rules.md`, `blocky-3d-story-video/references/title-script-style.md` | `laSenu/story.md`, `yuzhang-zhong/story-design.md` (`story_arc.svg`), `Jakeschincariol/youtube-agent-skill`, `vyralcontent/content-skills` | Rule-line hooks, arcs, anti-bait comment prompts, respectful myth/epic retellings (e.g. Ramayana) |
| `references/directing-camera.md` | `Roblox-skill/references/cinematography.md`, `three_studio` Phases 5A–5F | `laSenu/{directing,camera_and_shots}.md`, `AustinZ21/cinematic-skills`, `Rylaispirit/cinematic-video-prompt-skill`, `yuzhang-zhong` | Shot size/sentence, cut on word, 180° rule, 9:16 vs 16:9 margins, player camera default |
| `references/characters-and-faces.md` | `09_RULEBOOK/character_bible.md`, `three_studio` (`comicFace2D.ts`, `animation/facial/`) | `laSenu/characters_and_faces.md`, `yuzhang-zhong` (8 Roblox traits, Visual+Performance DNA) | Recurring hero + 1–2 partners + extras per place; 2D face rig & lip-sync |
| `references/physics-and-animation.md` | `09_RULEBOOK/{physics_rules,animation_rules}.md`, `three_studio` Phases 1–3 & 4A–4F | `yuzhang-zhong` (`bounce`/motor6D notes), `dillydog580/animate-roblox-characters` | Rapier 60 Hz, collider naming safety (`FLOOR_NAME_RE`/`IGNORE_NAME_RE`), zero-overlap NPC lanes, anticipation/overshoot |
| `references/visual-quality-layer.md` | `09_RULEBOOK/realism_render_checklist.md`, `three_studio` 12-point Realism Engine | `codewithnishant-git/any-idea` (Level 0 → +1 technique ladder), `Leonxlnx/cook` (still-compare-fix), `majidmanzarpour/threejs-game-skills`, `gokayfem/shader-skills` | Per-place 3–6 level ladder, per-engine matrix (three.js / Studio / Blender) |
| `references/voice-and-sound.md` | `Roblox-skill/references/audio_design.md`, `06_AUDIO/Sound Effects/credits.json` | `thewh1teagle/kokoro-onnx`, `SYSTRAN/faster-whisper`, `mirli-ai/soundbox`, `elevenlabs/skills` (optional paid), `owoevan-dev/{music,sfx}-skill`, `Clara-Vale-Studio` | Narrator spec, `-14` to `-16 LUFS`, ducking `8–12 dB`, speech-boundary cut option, layered CC0 SFX (`chatterbox` excluded) |
| `references/captions.md` | `Roblox-skill/references/typography_and_subtitles.md`, `Video005Composition.tsx` | `playlikemen/captions` (71.5% Y, Shorts safe zone, green/alpha clips), `0xpratzyy/subtle` (MIT: keyword highlight + Hinglish) | Synced 1–3 words, stressed keyword highlight, safe areas, burned-in or alpha/green delivery |
| `references/long-form.md` | `three_studio` 16:9 support | `Clara-Vale-Studio/roblox-animation` (110.6s / 85-shot ref), `yuzhang-zhong` (`director.mjs` + arc notes), `AgriciDaniel/claude-youtube` | 3-min mode: 4–6 chapters (25–40 s), re-hooks every 20–30 s, single story bible, act music shifts |
| `references/reference-analysis.md` | `Roblox-skill/workflows/reference_analysis.md` | `JuneYaooo/rea-video` (layered `VIDEO.md`), `kelano86/reverse-video` (`teardown.md` + `style.json`), `kelano86/style-short`, `yt-dlp`, `PySceneDetect` | Copy style never content; run against `base/` samples (`roblox-shorts/`, `reels/`, `sample videos/`, `out/`) into external `style.json` files |
| `references/rules.md` | `Roblox-skill` continuity & originality rules | `Roblox/roblox-studio-agent-plugin` (MCP safety), `TubeLabHQ` (demonetization risk) | Original IP, no Roblox logo/official music, strip Creator Store scripts, no CC BY-NC, YouTube July 2026 rules & AI-label rule, respectful epic retellings |
| `references/troubleshooting.md` | `base/review/` fix frames, `three_studio` collider/`--gl=angle` traps, `blocky-3d-story-video/references/troubleshooting.md` | `laSenu` (75 Studio traps), `Stupi9/snx-style-3d-bugs-check` (BVH overlap, sky-dome normal, clock/face traps) | Symptom → cause → exact fix |
| `engines/code/` | Adapter over `STUDIO_ROOT` `three_studio` (Phases 1–6E) + optional `nvidia-nim-mcp` (`NVIDIA_API_KEY` from env) | `remotion-dev/skills` (**ideas only**), `playlikemen/roblox-reels` (`swangle` notes) | Keeps `Video001–005`, `realismEngine.ts`, and `base/` untouched; declares full pinned runtime deps |
| `engines/studio/` | — | `Roblox/roblox-studio-agent-plugin`, `create.roblox.com/docs/studio/mcp`, `Chrrxs/robloxstudio-mcp` (fallback), `laSenu`, `TabooHarmony/roblox-brain`, `EL4CTEO/roblox-skills` | Premium mode: official Studio MCP setup, safe handshake, Luau script-stripping |
| `engines/blender/` | `base/roblex 3d/blender-studio/studio/` | `CocajolaOffical/town-story-engine`, `Harishisonline/rblx-animates-skill`, `Stupi9`, `EL4CTEO/blender-skills`, `dillydog580` | Optional Blender route; BVH intersection check & rig guidance |
| `schemas/` | `Roblox-skill/schemas/{timeline,shot,animation,edit_decision}.schema.json` | — | Draft 2020-12 JSON schemas |
| `templates/` | `Roblox-skill` presets + `blocky-3d-story-video` templates | `kelano86/reverse-video` (`style.json`), `yuzhang-zhong` (`cast.json`/episode structure) | `plan.schema.json`, `cast.json`, `world.json`, `style.json`, `episode.md` |
| `examples/` | Distilled text/JSON from `07_PROJECTS/{Video 004,Video 005,HeroCinemaDemo}` | — | 2–3 worked examples; **no media binaries copied** |
| `scripts/` | `validate_skill.py` (extended), `qa_score.py` / `tighten_pauses.py` patterns | `any-idea` (`shoot.py` contract), `Clara-Vale-Studio` (`temporal.py` flicker check), `playlikemen` (safe-zone caption check), `kajisho5/ffmpeg-skill` | `setup_check.py`, `plan_validate.py`, `shoot.py`, `qa_report.py`, `validate_skill.py`, `mix.sh` |
| `README.md` | Co-author credit | `vercel-labs/skills` install notes | One-line usage, free vs paid costs, Antigravity & Claude Code setup |

---

## 3. Concrete Conflicts & `DECISIONS.md` Resolution Policy

*Rule: Where `base/` and a research repo disagree, our measured rules win unless a research repo shows a clearly better result on a still or test render.*

| # | Conflict | `base/` position | Research / Brief position | Resolution |
|---|---|---|---|---|
| 1 | **Background music default** | `three_studio` & `Roblox-skill`: *"NEVER add background music unless explicitly requested"* | Brief §5: *"music 8–12 dB under the voice"*; `Clara-Vale`, `roblox-reels`, `roblox-style-video` mix music by default | **User approved (follow `base/`):** Default `audioPolicy = "sfx_only"` (voice + SFX, NO music). At **GATE 1**, ask **"music or no music?"** and use `music_and_sfx` (`8–12 dB` under voice, `-14` to `-16 LUFS`) ONLY if the user says yes. |
| 2 | **Caption placement & word count** | `three_studio`: `top: 52%`, bold uppercase `#FFD84A`; `blocky-3d-story-video`: `71%` baseline, 1 white word | `playlikemen/captions`: `71.5%` mid-caps, 2–3 words, yellow keyword, Shorts safe zone (clear right 16%, bottom 25%, top 8%) | Profile-aware + safe-zone-enforced: Profile A defaults to `52% Y` (dropping to `71.5% Y` whenever a hero face/prop fills center), 1–3 synced words, stressed keyword `#FFD84A`; Profile B minimalist bottom-safe; optional separate green-screen / ProRes 4444 alpha output. |
| 3 | **Narrator pace (WPS)** | `blocky-3d-story-video`: `188 wpm` (`3.13 wps`) | Brief §5: `3.5–4.7 wps` (`210–282 wpm`, no pause `> 0.8 s`); `roblox-reels`: `3.5–3.8 wps` | Adopt Brief §5 target **`3.5–4.7 wps`** (no pause `> 0.8 s`) for Profile A viral shorts; Profile B prestige allows `3.0–3.8 wps` intentional holds; auto-offer `tighten_pauses` when TTS pauses exceed `0.8 s`. |
| 4 | **Transitions** | `blocky-3d-story-video`: hard cut + whip pan only | `Roblox-skill` & `yuzhang-zhong`: match-on-action, smash cut, dip-to-black, dissolve | Keep `Roblox-skill`'s measured grammar: crisp phrase cuts + match-on-action default; whip pan / smash cut for Profile A comedy/action; weighted eases & dip-to-black for Profile B / Long Mode act breaks. |
| 5 | **`three_studio` working copy & deps** | `three_studio/package.json` only lists `@dimforge/rapier3d-compat@0.12.0` (missing `remotion`/`three`/`react`/`tsx`/`zod`/`typescript`) | `blocky-studio/package.json` pins `remotion@4.0.545`, `three@0.187.0`, `react@19.3.1`, `tsx@^4.23.15`, `zod@^3.25.76`, `typescript@5.9.3` | **User approved:** Never run from `base/` or edit `base/`. Copy `three_studio` into gitignored `studio/` outside the skill, replace all `/Users/<name>` paths with `STUDIO_ROOT`, add the pinned deps there, and run all **22** determinism tests + SHA-256 still check from `studio/`. |

---

## 4. Pipeline, Quality Bar, Visual Quality Layer & Long Mode

### 4.1 Inputs & Defaults
- Script or one-line idea (scripts used **word for word**)
- Length: auto at ~`4 wps`, up to `180 s`
- Format: `9:16` (default) or `16:9`
- Style profile: `A` / `B` / `C` (auto-picked from script mood, overridable)
- Engine: `code` (default `three_studio`) / `studio` / `blender`
- Optional reference video (triggers `style.json` extraction)
- Voice: `kokoro` (default, free local) / `mirli` (free local) / `elevenlabs` (paid, env key) / user recording
- Approval: `ask` (default, 3 gates) or `auto`

### 4.2 11-Step Pipeline (with 3 Approval Gates)
1. **Setup check** (first run: `setup_check.py`, `STUDIO_ROOT`, ffmpeg, Python, Node/Chrome, voice models, Studio MCP if selected).
2. **Trend & reference check** (recent viral beats in this style; if reference given, extract `style.json` via `rea-video` / `reverse-video` principles).
3. **Script & beat breakdown + asset audit** (hook = rule line + hero readable by `1.5 s`, pick profile A/B/C, audit existing GLBs/sets/props in `STUDIO_ROOT`). **GATE 1: user approves script.**
4. **Cast & world bible** (`cast.json` + `world.json`: 1 recurring hero, 1–2 partners, extras per place, 2–4 revisited places).
5. **Voice & word timings** (Kokoro / Mirli / ElevenLabs / recording + `faster-whisper`; voice is the clock).
6. **Shot plan JSON timeline** (one visible change per sentence, mixed shot sizes, schema-valid; `plan_validate.py` + `validate_skill.py` must pass).
7. **Visual quality layer per place** (3–6 level technique ladder, proven with `shoot.py --pair` before/after stills + `--same` determinism).
8. **First scene render (`5–15 s`)**. **GATE 2: user listens to voice & watches scene 1.**
9. **Full render, sound mix (`mix.sh`), captions, grade.**
10. **QA (`qa_report.py`):** Section 5 metrics + 3-frame flicker check + phone-size contact sheet + 25-point checklist; re-render only failing shots.
11. **Package:** 3 thumbnail options, title, description, chapters, AI-label decision. **GATE 3: user approves.** *User uploads manually; never upload or post.*

### 4.3 Quality Bar (`qa_report.py` measured assertions)
- Hero readable by **`1.5 s`**, head **`10–15%`** of frame height.
- Shot length median **`1.4–2.6 s`**; nothing static **`> 3 s`**; **`49–83%`** of cuts revisit a place.
- Narrator **`3.5–4.7 wps`**, no pause **`> 0.8 s`**.
- Loudness **`-14` to `-16 LUFS`**; music **`8–12 dB`** under voice (when `audioPolicy=music_and_sfx`); SFX on visible events.
- Captions: every word synced, **`1–3` words**, stressed word highlighted, inside Shorts/Reels safe area (zero warnings).
- Brightness **`0.27–0.55`**, saturation **`0.45–0.75`**, one colour world per place.
- Zero blank, flickering (3-frame temporal check), or see-through frames; camera never inside geometry; zero blurry characters.

### 4.4 Visual Quality Layer (Automatic Technique Ladder)
Per place, build plain Level 0 first, then add **one** named technique per level (stop around ~6 levels; clean beats busy), shoot before/after with `shoot.py`, and keep only levels that measurably improve against the quality bar:
- **Light:** 1 mood light/place, warm practicals, hero rim light (Studio: Future; three.js: key/fill/rim + HDRI IBL + soft shadows; Blender: HDRI + area lights).
- **Materials:** Roblox PBR plastic (low metalness, subtle roughness noise).
- **Atmosphere:** depth haze, sun rays, height fog, scattering.
- **Colour:** ACES/AgX tone mapping, LUT grade, conservative bloom (`threshold ~1.42`).
- **Camera:** player-camera look, moving most frames, cut on words, eased dolly/crane/whip.
- **Depth of field:** off on characters, inserts only.
- **Motion:** spring physics, anticipation & overshoot, zero sliding, no default loops.
- **Physics & VFX (story beats only):** particles, raymarched smoke, blackbody fire, rigid-body debris, domain-warped terrain.
- **Motion blur:** light, fast moves only.

### 4.5 Long Mode (Up to 3 Minutes)
- Split into **4–6 chapters of `25–40 s`**, each with a mini-hook; re-hook every **`20–30 s`**.
- Single shared story bible (`cast.json`, `world.json`, colour palettes) across all chapters.
- Plan, render, and QA each chapter independently; shift music per act.
- **16:9** framing gets wider establishing shots and larger safe margins.

---

## 5. Phase-by-Phase Build Schedule (Post-Approval)

### Phase 0 — Setup, Recon, `SOURCES.md`, Graphs & `PLAN.md` *(Complete — Awaiting Approval)*
- Gravitas, Graphify (`0.9.137`), `skill-creator`, `git-lfs` (`3.8.1`) installed; Gravitas contract & G1–G8 evidence recorded.
- `base/` (`383ce31`), `base-unzipped/`, and 52/52 `research/vendor/` repos ready; zero install scripts run.
- Graphify graphs built (`graphs/base/`, `graphs/vendor/`, merged `graphify-out/graph.json`).

### Phase 1 — Skill Scaffold, Config, Schemas, Templates & `DECISIONS.md`
- Create `.agents/skills/blox-story-director/` tree, `config.example.json`, `AGENTS.md`, `DECISIONS.md`, `vendor/SOURCES.md`.
- Copy & validate Draft 2020-12 schemas from `base/roblex 3d/Roblox-skill/schemas/` + add `templates/plan.schema.json`, `cast.json`, `world.json`, `style.json`, `episode.md`.
- **Gate 1:** All JSON schemas parse cleanly and `validate_skill.py` stub passes schema checks.

### Phase 2 — `SKILL.md`, 13 Merged References & Worked Examples
- Write `< 500`-line `SKILL.md` (with `skill-creator` triggering patterns & progressive disclosure links).
- Distil & merge all 13 `references/*.md` files per the Section 2 matrix (zero duplicate topics).
- Add 2–3 text/JSON worked examples from `07_PROJECTS/{Video 004,Video 005,HeroCinemaDemo}` into `examples/` (no media files).
- **Gate 2:** Every internal Markdown link resolves; zero `/Users/` paths, keys, or media files.

### Phase 3 — Engines (`code/`, `studio/`, `blender/`) & `studio/` Working Copy
- Copy `base/ROBLOX ANIMATION STUDIO/three_studio` → gitignored `studio/` (outside the skill; `base/` untouched).
- Replace all hard-coded `/Users/<name>` paths in `studio/` with `STUDIO_ROOT` / system `ffmpeg` / `CHROME_PATH`, add pinned deps (`remotion@4.0.545`, `three@0.187.0`, `react@19.3.1`, `tsx`, `zod`, `typescript` + `@dimforge/rapier3d-compat@0.12.0`), and run `npx tsc --noEmit`, all **22** `test_phase*.ts` scripts (Phases 1–6E), and Remotion `--gl=angle` SHA-256 still determinism check.
- Set up `studio/.venv` for local voice (`kokoro-onnx` + `faster-whisper`) and QA tools.
- Document `engines/studio/` (official built-in Studio MCP + `Chrrxs` fallback + script-stripping) and `engines/blender/` (from `base/roblex 3d/blender-studio/` + `Stupi9` BVH checks).
- Run reference analysis on `base/` sample videos (`roblox-shorts/`, `reels/`, `sample videos/`, `out/`) into `studio/reference_styles/` (gitignored).
- **Gate 3:** `studio/` has 0 `/Users/` paths, `base/` has 0 dirty files, typecheck + 22/22 determinism tests + SHA-256 still match PASS.

### Phase 4 — Automation & QA Scripts (`scripts/`)
- Build/merge:
  - `setup_check.py`: validates `STUDIO_ROOT`, ffmpeg, Python, Node/Chrome, Kokoro/faster-whisper, optional Studio MCP.
  - `plan_validate.py`: validates `plan.schema.json` + `timeline/shot/animation/edit_decision` + semantic checks (SFX spacing, `audioPolicy=sfx_only` ban on `music_cue`, shot monotonicity, 180° rule flags, hero timing).
  - `shoot.py`: before/after stills (`--pair`), determinism check (`--same`), multi-level contact sheet (`--strip`).
  - `qa_report.py`: enforces all Section 4.3 metrics + 3-frame flicker detector (`temporal.py` idea) + phone-size contact sheet + 25-point checklist.
  - `validate_skill.py`: extended from `base/` with `.hdr`/`.ROBLOSECURITY`/`nvapi-` checks, `SKILL.md` `< 500` lines check, link check, zero personal `/Users/` paths, and `plan.schema.json` validation.
  - `mix.sh`: ffmpeg EBU R128 mastering (`-14` to `-16 LUFS`), `8–12 dB` voice-first ducking, optional speech-boundary music trim.
- **Gate 4:** `python3 .agents/skills/blox-story-director/scripts/validate_skill.py` exits `0` with **0 errors**.

### Phase 5 — End-to-End Proof Tests (Section 9)
- **Test 1 (30 s, 9:16):** One-line prompt (`"In this town, ..."`), Profile A, `audioPolicy = "sfx_only"`, local Kokoro + faster-whisper + `studio/` render. **Checkpoint:** run in `auto` mode through **first scene render (5–15 s) + voice**, then **stop and show the user**. After OK, finish Test 1 and full `qa_report.py` pass.
- **Test 2 (3 min, 16:9):** Full script (respectful Ramayana episode, 4–6 chapters of `25–40 s`, single story bible, per-chapter QA passing, wider 16:9 framing).
- **Paid tools policy:** **TubeLab skipped** (paid). **ElevenLabs optional and off by default.**
- **Gate 5:** Both tests pass all Section 4.3 QA checks and visual inspection; only failing shots re-rendered if any.

### Phase 6 — README, Trigger Check & Gravitas Closure
- Write `README.md`: one-line usage, cost breakdown (free local vs paid optional: ElevenLabs, TubeLab, NVIDIA NIM), setup for Antigravity and Claude Code, and co-author credit to our friend.
- Run optional `skill-creator` trigger check on `SKILL.md` description.
- Run `graphify update .`, re-run `validate_skill.py`, and finalize Gravitas completion receipt with evidence for every Section 9 criterion (`B1`–`B6`).

---

## 6. Done Criteria (Section 9)
- `PLAN.md` approved by you → skill built in `.agents/skills/blox-story-director/`.
- `validate_skill.py` passes with **0 errors**, and `three_studio` determinism tests (Phases 1–6E + SHA-256 still) pass.
- Zero hard-coded personal paths, keys, or media files anywhere in the skill.
- Test 1 (30 s 9:16 short) and Test 2 (3 min 16:9 Ramayana episode) pass all QA checks.
- `README.md` complete with usage, costs, Antigravity/Claude Code setup, and friend co-author credit.
- Gravitas evidence recorded for every check.

---

**Next step:** Review the 5 decisions in Section 3 and the phase schedule in Section 5. Reply **Approve** (or specify adjustments) and I will begin Phase 1.
