# Build blox-story-director: ONE master skill for Roblox-style story videos (v2, merged with our repo)

Paste everything below into Google Antigravity. Open an empty project folder first, for example `~/Projects/blox-story-director`.

---

## 0. Working rules for this whole job

- Use the **Gravitas** skill: write a task contract (scope, acceptance criteria) first, and record evidence before you mark anything verified. Install: `npx skills add udaysharmadev/Gravitas --skill gravitas --agent antigravity --yes`
- Use **Graphify** so you query a code graph instead of re-reading files: `uv tool install graphifyy`, `graphify antigravity install`, then run `/graphify` on `base/` and on `research/vendor/` once cloned.
- Use **skill-creator** from `anthropics/skills` to write and test the final skill: `npx skills add anthropics/skills --skill skill-creator -a antigravity -y`
- Use your strongest model for story, look and SKILL.md writing; a faster model for cloning, skimming, summarising and running checks.
- **Skim, don't read everything.** For each repo, read its README, SKILL.md / AGENTS.md and the files they point to. Use Graphify for the rest. Do not open every file.
- **Plan first.** Before building, write `PLAN.md` phase by phase and stop for my approval.
- **Safety.** Clone research repos read-only. Don't run their install scripts or `curl | bash` lines. Never use `--bypass-audit`. Never ask for or store a Roblox password, `.ROBLOSECURITY` cookie or any API key in a tracked file. Note each repo's licence; from a repo with no licence, take ideas only, never code.

## 1. Goal

Build ONE Agent Skill, `blox-story-director`, in `.agents/skills/blox-story-director/`, that any agent (Antigravity first, also Claude Code, Codex, Gemini CLI) uses every time I ask for a Roblox-style story video.

I give it a script or a one-line idea (a 30-second Ramayana scene, or a 3-minute movie-style script). It produces a polished, high-retention MP4, 9:16 by default and 16:9 on request, 15 s to 3 min. I never name a technique: it applies the story, directing, camera, lighting, colour, physics, sound, caption and VFX know-how by itself.

It is one skill, not 50 skills loaded at once. Our own repo is the foundation. The 51 research repos only add lessons, which you distil into its reference files. Keep SKILL.md short and use progressive disclosure.

## 2. The foundation: our repo (my friend's and my work)

Clone it first:

```
git lfs install
git clone https://github.com/Kushh-Santhosh/Roblox-skill.git base
```

It is about 4.5 GB because it holds sample videos and renders. Keep the clone outside the skill folder. Never copy `.mp4`, `.mov`, `.wav`, `.m4a`, `.blend`, `.glb` or `.hdr` files into the skill or into git. Point to them with a setting instead.

What is in it, and what each part becomes:

| Part of our repo | What it is | Use in blox-story-director |
|---|---|---|
| `roblex 3d/Roblox-skill/` (`SKILL.md`, `AGENTS.md`, `references/`, `analysis/`, `workflows/`, `presets/`, `schemas/`, `validation/`, `scripts/validate_skill.py`) | Editing intelligence measured from 26 reference videos and 1,199 screenshots: style profiles A (viral fast-cut), B (cinematic prestige), C (kinetic editorial), presets, JSON timeline schemas, a 25-point checklist | Core of the editing brain. Keep the three profiles, the [MEASURED]/[ESTIMATED] rule, the schemas and the validator. Merge `references/` into ours instead of duplicating. |
| `ROBLOX ANIMATION STUDIO/three_studio/` (`ENGINE_GUIDE.md`, `AGENTS.md`, `CLAUDE.md`, `src/`) | Our three.js + Remotion engine: physics rig, ragdoll, locomotion, emotions, 2D face rig with lip-sync, camera and directing modules, continuity, realism engine, Video001-005 directors | The default render engine (`engines/code/`). Its 10-step pipeline in ENGINE_GUIDE.md is the base of our pipeline. Keep its hard rules and its determinism tests. |
| `ROBLOX ANIMATION STUDIO/09_RULEBOOK/` | Character bible, world, animation, physics, storytelling and cinematography rules, realism checklist | Merge into `references/` (one topic, one file). |
| `ROBLOX ANIMATION STUDIO/01-06` and `three_studio/public/v2/` | Characters (R15 GLBs), sets, props, VFX builders, sound effects with credits | Asset library. Reference by path from a config setting; don't copy into the skill. Keep `credits.json` licences. |
| `ROBLOX ANIMATION STUDIO/07_PROJECTS/` and `review/` | Real episodes: shot breakdowns, storyboards, review boards, check and fix frames | Worked examples for `examples/` and proof of what "good" looks like. Learn from the fix frames for `troubleshooting.md`. |
| `roblex 3d/blocky-3d-story-video/` and `Roblox-skill/blocky-3d-story-video.skill` | Earlier packaged skill: titles, script, VO, character sheets, storyboard, render, review, with approval at each step | Keep its step-by-step approvals and first-run setup. The `.skill` file is a zip: unzip it into `base-unzipped/` to read it. |
| `roblex 3d/blocky-studio/`, `roblex 3d/blender-studio/` | Blocky studio and Blender studio work | `engines/blender/` and extra code-engine ideas. |
| `roblex 3d/nvidia-nim-mcp/` | Small MCP server for NVIDIA NIM models | Optional helper only. Reads `NVIDIA_API_KEY` from the environment. Never write a key into any file in the skill. |
| `roblox-shorts/`, `reels/`, `sample videos/`, `out/` | Our finished shorts and samples | Reference for the look and pacing we want. Run reference analysis on them (rea-video or reverse-video) and save a `style.json` for each. |

Fix these while merging:
- Our files contain hard-coded paths from my friend's Mac (`/Users/<name>/Downloads/roblex reels/...`). Replace every one with a setting like `STUDIO_ROOT` in `config.json` or `.env`, so the skill works on my Mac and anyone's.
- Don't change the original files in `base/`. Build the new skill in its own folder.
- Where our repo and a research repo disagree, our measured rules win, unless a research repo shows a clearly better result on a still or test render. Note each such change in `DECISIONS.md`.

## 3. The 51 research skills: clone into `research/vendor/` (git clone --depth 1), skim, take the lessons

Top ten (read fully):
1. https://github.com/laSenu/roblox-in-this-town  (knowledge core: viral_patterns, story, directing, camera, world/light, faces, pipeline, troubleshooting)
2. https://github.com/playlikemen/roblox-reels-skill  (code pipeline: roblox-reels, captions, roblox-in-this-town)
3. https://github.com/Clara-Vale-Studio/roblox-animation  (Antigravity installer `bash install.sh antigravity`; 110 s / 85-shot sample = long mode reference)
4. https://github.com/JuneYaooo/rea-video  (reference video breakdown; Antigravity: `npx skills add JuneYaooo/rea-video -g -a antigravity -y`)
5. https://github.com/kelano86/reverse-video  (teardown.md + style.json: measured cuts, wpm, palette, loudness)
6. https://github.com/remotion-dev/skills  (`npx skills add remotion-dev/skills -a antigravity -y`)
7. Roblox Studio built-in MCP: https://create.roblox.com/docs/studio/mcp  and https://github.com/Roblox/roblox-studio-agent-plugin
8. https://github.com/yuzhang-zhong/roblox-style-video  (director, storyboard check, publish kit)
9. https://github.com/thewh1teagle/kokoro-onnx  and  https://github.com/SYSTRAN/faster-whisper  (free voice + word timings)
10. https://github.com/owoevan-dev/music-skill  and  https://github.com/owoevan-dev/sfx-skill  (original music and SFX)

Skill building and reliability:
- https://github.com/anthropics/skills (skill-creator) · https://github.com/vercel-labs/skills · https://github.com/udaysharmadev/Gravitas · https://github.com/Graphify-Labs/graphify · https://github.com/Leonxlnx/cook (build, still, compare, fix loop)

Reference analysis and style:
- https://github.com/kelano86/style-short · https://github.com/edenfunf/reelmimic · https://github.com/yt-dlp/yt-dlp · https://github.com/Breakthrough/PySceneDetect

Script, hook, packaging:
- https://github.com/Jakeschincariol/youtube-agent-skill · https://github.com/vyralcontent/content-skills · https://github.com/AgriciDaniel/claude-youtube · https://github.com/TubeLabHQ/youtube-research-skills (paid data; optional)

Directing, camera, visual quality:
- https://github.com/Stupi9/snx-style-skills · https://github.com/AustinZ21/cinematic-skills · https://github.com/Rylaispirit/cinematic-video-prompt-skill · https://github.com/majidmanzarpour/threejs-game-skills · https://github.com/gokayfem/shader-skills · https://github.com/codewithnishant-git/any-idea (level-by-level technique ladder; method only, very new)

Roblox Studio route:
- https://github.com/SandeshYaar/roblox-in-this-town (Antigravity port of #1) · https://github.com/Chrrxs/robloxstudio-mcp · https://github.com/TabooHarmony/roblox-brain · https://github.com/EL4CTEO/roblox-skills · https://github.com/Intelfy-Co/virality-skills

Code render route:
- https://github.com/fahniazz/shorts-studio-skills · https://github.com/artemnovitckii/claude-animation-skills · https://github.com/mromidev/claude-animated-shorts

Blender route and animation:
- https://github.com/CocajolaOffical/town-story-engine · https://github.com/Harishisonline/rblx-animates-skill · https://github.com/EL4CTEO/blender-skills · https://github.com/dillydog580/animate-roblox-characters · https://github.com/hildlabs/openrig-studio

Voice:
- https://github.com/elevenlabs/skills (paid, optional) · https://github.com/mirli-ai/soundbox · https://github.com/resemble-ai/chatterbox

Captions, edit, render, finish:
- https://github.com/kajisho5/ffmpeg-skill · https://github.com/heygen-com/hyperframes · https://github.com/0xpratzyy/subtle (no licence stated: ideas only) · https://github.com/DojoCodingLabs/remotion-superpowers · https://github.com/zhuyansen/awesome-claude-video-skills (to vet new finds)

For each repo write one line in `research/SOURCES.md`: what it teaches, licence, commit hash, and what you take from it.


## 4. What to build

```
.agents/skills/blox-story-director/
  SKILL.md                    orchestrator: when to use, inputs, pipeline, gates, model routing, style profile A/B/C
  AGENTS.md                   our guardrails (from base), merged and shortened
  references/
    viral-patterns.md         hook, length, cutting, camera, world, cast, captions, voice, sound
    style-profiles.md         profiles A, B, C with measured numbers (from base)
    story-and-hook.md         rule-line hooks, arcs, retellings (myths, epics), comment bait, long-form acts
    directing-camera.md       shot size per sentence, camera moves, cut on the word, 180-degree rule, 9:16 and 16:9
    characters-and-faces.md   character bible, 2D face rig, lip-sync, emotions (from base)
    physics-and-animation.md  physics rig, ragdoll, locomotion, anticipation and overshoot (from base)
    visual-quality-layer.md   per-scene technique ladder, per engine (section 6)
    voice-and-sound.md        narrator spec, loudness, ducking, SFX placement, music policy
    captions.md               styles, safe areas, highlight rules
    long-form.md              3-minute mode
    reference-analysis.md     rea-video / reverse-video, style.json, copy style never content
    rules.md                  Roblox and YouTube rules, licences, what never to copy
    troubleshooting.md        known render, Studio and caption traps with fixes (include our review fixes)
  engines/
    code/                     our three_studio engine (default)
    studio/                   Roblox Studio MCP toolkit (premium mode)
    blender/                  from our blender-studio, optional
  schemas/                    timeline, shot, animation, edit_decision (from base)
  scripts/  setup_check.py  plan_validate.py  shoot.py  qa_report.py  validate_skill.py  mix.sh
  templates/  plan.schema.json  cast.json  world.json  style.json  episode.md
  examples/                   2-3 of our real episodes as worked examples
  config.example.json         STUDIO_ROOT, assets path, voice choice, engine choice
  vendor/SOURCES.md           every source: what it teaches, licence, commit
```

Inputs: script or idea (a script is used word for word); length (auto from word count at about 4 words a second, up to 180 s); format 9:16 (default) or 16:9; style profile A/B/C (auto-picked from the script's mood, overridable); engine code (default) / studio / blender; optional reference video; voice kokoro (default) / mirli / elevenlabs / my recording; approval ask (default) or auto.

Pipeline (our ENGINE_GUIDE steps, extended; each step writes to the episode folder):
1. Setup check (first run).
2. Trend and reference check: what went viral in this style in the last 1-2 weeks; if a reference is given, analyse it and save style.json.
3. Script and beat breakdown, shaped to the hit structure; hook = rule line + hero readable by 1.5 s; pick style profile. Asset audit: which characters, props, sets already exist. GATE 1: I approve the script.
4. Cast and world bible: one recurring hero with a signature look, 1-2 partners, extras per place, 2-4 places revisited.
5. Voice and word timings with faster-whisper (voice is the clock).
6. Shot plan as a schema-valid JSON timeline: one visible change per sentence, mixed shot sizes; plan_validate.py and validate_skill.py must pass.
7. Visual quality layer per place, proven on stills.
8. First scene render (5-15 s). GATE 2: I listen to the voice and watch the first scene.
9. Full render, sound mix, captions, grade.
10. QA: qa_report.py against the quality bar + phone-size contact sheet + our 25-point checklist; re-render only failing shots.
11. Package: 3 thumbnail options, title, description, chapters, AI-label decision. GATE 3: I approve. I upload myself; never upload or post.

## 5. Quality bar (qa_report.py must measure these)

- Hero readable by 1.5 s, head 10-15% of frame height.
- Shot length median 1.4-2.6 s; nothing static over 3 s; 49-83% of cuts revisit a place.
- Narrator 3.5-4.7 words a second, no pause over 0.8 s.
- Loudness -14 to -16 LUFS; music 8-12 dB under the voice; SFX on visible events.
- Captions: every word synced, 1-3 words, stressed word highlighted, inside the Shorts/Reels safe area.
- Brightness 0.27-0.55, saturation 0.45-0.75, one colour world per place.
- No blank, flickering or see-through frames; camera never inside geometry; no blurry characters.

## 6. Visual quality layer (must work without me naming techniques)

For every place, write a technique ladder: pick 3-6 graphics techniques this scene needs, build the plainest version first, then add ONE technique per level, shoot a before/after still with shoot.py, and keep the level only if it improves against the quality bar. Stop at about 6 levels: clean beats busy. Cover, per engine (Studio / three.js / Blender):
- Light: one mood light per place, warm practicals, rim light on the hero (Studio: Future lighting; three.js: key/fill/rim + HDRI image-based lighting + soft shadow maps; Blender: HDRI + area lights).
- Materials: Roblox plastic look (PBR, low metalness, slight roughness noise).
- Atmosphere: depth haze, sun rays, height fog, light scattering.
- Colour: tone mapping (ACES/AgX), LUT grade, bloom kept light.
- Camera: player-camera look, moving most of the time, cuts on words, dolly/crane/whip with easing.
- Depth of field: off on characters, only on inserts.
- Motion: spring physics, anticipation and overshoot, no sliding, no default loops.
- Physics and VFX on story beats only: particles, raymarched smoke, blackbody fire, rigid-body debris, domain-warped terrain.
- Motion blur: light, only on fast moves.

## 7. Long mode (up to 3 minutes)

Split into 4-6 chapters of 25-40 s, each with a mini-hook; re-hook every 20-30 s; one story bible keeps cast, places and colours consistent; plan, render and QA each chapter separately; music changes per act; 16:9 gets wider shots and bigger margins.

## 8. Rules baked into rules.md

- Original stories, characters and worlds only; learn a channel's style, never copy its characters, videos or look one to one.
- No Roblox logo, official game music or anything implying an official partnership; strip scripts from Creator Store models.
- Music and SFX must be original or licensed for monetised use (no CC BY-NC).
- Vary stories and formats across a channel (YouTube's July 2026 inauthentic-content rules); label realistic AI content when required, animated Roblox-style needs no label.
- Retellings of epics and religious stories are respectful.

- Credit my friend as co-author of the base in the README and SOURCES.md.

## 9. Done means

- PLAN.md approved by me, then the skill built.
- `validate_skill.py` passes with zero errors, and the three_studio determinism tests still pass.
- No hard-coded personal paths, keys or media files anywhere in the skill.
- Test 1: a 30-second 9:16 short from one line ("In this town, ..."), all QA checks passing.
- Test 2: a 3-minute 16:9 story from a full script (a Ramayana episode), all chapters passing QA.
- A README with one-line usage, costs (what is free, what is paid) and setup for Antigravity and Claude Code.
- Gravitas evidence recorded for every check.
