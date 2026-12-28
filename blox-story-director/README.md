# `blox-story-director`

Master Agent Skill for creating high-retention, Roblox-style 3D story videos (`9:16` Shorts/Reels/TikTok, `16:9` YouTube, and `1:1` Prestige Drama) from a one-line idea or full script — with free local Kokoro voice casting, `faster-whisper` word-clock synchronization, Profile A/B/C directing, `n8ao` + `pmndrs/postprocessing` + `three-gpu-pathtracer` prestige look, and automated 25-point QA.

## Co-Author Credit
Built on top of `Kushh-Santhosh/Roblox-skill` (`ROBLOX ANIMATION STUDIO/three_studio`, `09_RULEBOOK`, `01–06` assets & `credits.json`, and measured 26-video editing intelligence), **co-authored with Kushal's friend**.

## What Is Included Here
- `.agents/skills/blox-story-director/` — Full skill (`SKILL.md`, `AGENTS.md`, `DECISIONS.md`, `config.example.json`, `schemas/`, `templates/`, `references/`, `examples/`, `engines/`, `scripts/`, `vendor/SOURCES.md`).
- `studio/` — Engine source (`src/`, `src/prestige/`, `scripts/`, `Root.tsx`, `package.json`, `tsconfig.json`) and [SETUP.md](studio/SETUP.md) to recreate the working `studio/` folder from `ROBLOX ANIMATION STUDIO/three_studio/`.
- `PLAN.md`, `DECISIONS.md`, `VOICES.md`, `REFERENCE-LOOK-ADDON.md`, `ANTIGRAVITY-PROMPT-v2-MERGED.md`, `research/SOURCES.md`.
- `episodes/` — Text-only production plans and word clocks (`script.txt`, `plan.json`, `cast.json`, `world.json`, `words.json`) with zero media binaries.

## Quick Setup
1. Copy `.agents/skills/blox-story-director/` into your workspace `.agents/skills/blox-story-director/`.
2. Recreate `studio/` from `ROBLOX ANIMATION STUDIO/three_studio/` using [studio/SETUP.md](studio/SETUP.md).
3. Run `python3 .agents/skills/blox-story-director/scripts/validate_skill.py` and `python3 .agents/skills/blox-story-director/scripts/setup_check.py`.
