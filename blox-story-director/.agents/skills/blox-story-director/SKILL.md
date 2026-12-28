---
name: blox-story-director
description: Create polished, high-retention Roblox-style 3D story videos (9:16 Shorts/Reels/TikTok by default, 16:9 YouTube on request, 15 s to 3 min) from a script or one-line idea — including "In this town, ..." rule stories, dramatic mini-films, and respectful myth or epic retellings (such as Ramayana episodes). Handles story breakdown, directing, camera, lighting, colour, PBR look, physics, 2D face lip-sync, voice (free local Kokoro by default), faster-whisper word timings, Shorts-safe captions, SFX, optional music, automated QA, and publish packaging without the user needing to name any technique. Use whenever the user asks for a Roblox-style video, blocky 3D story short, town-rule reel, animated story MP4 from script/idea, or wants to review, score, or remake a Roblox story edit.
---

# `blox-story-director`

One master skill that turns a **one-line idea** or **full script** into a checked, high-retention Roblox-style MP4 — **9:16** by default, **16:9** on request, **15 s to 180 s**. The user never has to name camera moves, lighting, shaders, or editing rules: apply the measured know-how automatically.

Read [AGENTS.md](AGENTS.md) and [DECISIONS.md](DECISIONS.md) before changing anything in `STUDIO_ROOT`.

## 1. Inputs & Defaults

| Input | Default | Options / Rules |
|---|---|---|
| Script or idea | Required | Supplied scripts are kept **word for word**; one-line ideas are expanded to hit structure |
| Length | Auto (`~4 wps`) | `15 s` to `180 s` (videos `> 90 s` use [long-form mode](references/long-form.md)) |
| Format | `9:16` (`720x1280` / `1080x1920`) | `16:9` (`1280x720` / `1920x1080`) on request |
| Style profile | `auto` (from mood) | `PROFILE_A_FAST_CUT` · `PROFILE_B_CINEMATIC` · `PROFILE_C_KINETIC_HYBRID` ([details](references/style-profiles.md)) |
| Engine | `code` (`STUDIO_ROOT` Three.js + Remotion) | `code` (default) · `studio` (Roblox Studio MCP) · `blender` (optional) |
| Reference video | None | If provided, analyse into `style.json` ([reference-analysis.md](references/reference-analysis.md)) |
| Voice | `kokoro` (free local ONNX, auto-cast) | Main/narrator = `"rant"` (`am_puck 0.6 + am_michael 0.4`, `1.28x` no pitch correction); other females = `"soft"` (`af_heart 0.7 + af_nicole 0.3`, `0.95x`); distinct pools (`pool_male`/`pool_female`); `reference_clone` (local Chatterbox, **off by default**, consent note only); `elevenlabs` (paid, **off by default**) |
| Audio policy | **`sfx_only`** *(follow `base/`, `D1`)* | Default is voice + SFX, **no music**. At **GATE 1**, ask **"music or no music?"** — switch to `music_and_sfx` only if the user says yes |
| Approval mode | `ask` (3 gates) | `ask` (default) · `auto` (runs straight through without pausing) |

Config lives in `config.json` (copy from [config.example.json](config.example.json)). **Never** run the engine from `base/`; copy `three_studio` to `STUDIO_ROOT` (`./studio`, gitignored) and keep all media binaries outside this skill.

## 2. Style Profile Auto-Selector

| Profile | Trigger Mood | Cuts/min | Median Shot | FPS | Captions |
|---|---|---|---|---|---|
| **A — Viral Fast-Cut** | Town rules, superpowers, comedy, mystery, twist hooks | `30–43` | `1.4–1.83 s` | `30–60` | Bold uppercase `1–3` words, `#FFD84A` keyword, `52% Y` (or `71.5% Y` nudge) |
| **B — Cinematic Prestige (`prestige-drama`)** | Deep drama, grief, fighting, family, multi-act films, epic/myth arcs | `16–25` | `2.0–4.0 s` (`2–5 s` holds) | `24` (`1:1`/`9:16`/`16:9`) | `"prestige-rounded"` lowercase 1-word w/ act outline (`78% Y` on `1:1`/`16:9`, `72% Y` on `9:16`) or minimalist bottom-safe |
| **C — Kinetic Editorial** | Explainers, split-screen, motion-graphics hybrids | `25–42` | `1.33–2.33 s` | `30` | Muted context sans + oversized stressed keyword |

Tag every measured number `[MEASURED]` and every projection `[ESTIMATED]`.

## 3. Model Routing

- **Strongest model:** story shaping, hook design, directing/blocking, visual-quality critique, `SKILL.md` and reference edits.
- **Faster model:** file skimming, running scripts (`setup_check.py`, `plan_validate.py`, `qa_report.py`), batch still sheets, mechanical checks.

## 4. The 11-Step Pipeline (with 3 Gates)

Every episode writes to `<EPISODES_ROOT>/<slug>/` (outside this skill).

1. **Setup check (first run):** Run `python3 scripts/setup_check.py --config config.json`. Verify `STUDIO_ROOT`, `ASSETS_ROOT`, `ffmpeg`, Node/Chrome, Python venv (`kokoro_onnx`, `faster_whisper`, `PIL`, `cv2`), and optional Studio MCP/Blender.
2. **Trend & reference check:** Note what works in this format right now (skip paid TubeLab). If the user passed a reference video, extract `style.json` ([reference-analysis.md](references/reference-analysis.md)) — copy style, never content.
3. **Script, beat breakdown & asset audit:** Shape the script (or preserve user text verbatim). Hook = rule/premise line + hero readable by `1.5 s`. Pick Profile A/B/C. Audit existing GLBs, sets, HDRs, and CC0 SFX under `ASSETS_ROOT`.
   - **GATE 1 (ask mode):** Show script, hook, asset audit, and **explicitly ask: "Music or no music?"** Keep `audioPolicy = "sfx_only"` unless the user says yes to music.
4. **Cast & world bible:** Author `cast.json` (1 recurring hero with signature look, 1–2 partners, extras per place) and `world.json` (2–4 revisited places, one mood light & colour world per place). Read [characters-and-faces.md](references/characters-and-faces.md).
5. **Voice & word timings:** Apply automatic Kokoro casting without asking: **main character / `"In this town"` narrator (boy or girl)** always gets `"rant"` (`am_puck 0.6 + am_michael 0.4`, speed `1.0`, then `RANT_SPEED = 1.28x` **without pitch correction** via `ffmpeg asetrate=<24000*RANT_SPEED>,aresample=24000`, allowed `1.15–1.35`); **every other female character** gets `"soft"` (`af_heart 0.7 + af_nicole 0.3`, speed `0.95`, no pitch change) unless `cast.json` overrides; **everyone else** gets a distinct voice from `pool_male` (`am_michael`, `am_fenrir`, `bm_george`) or `pool_female` (`af_bella`, `bf_emma`, `af_heart`) by age/gender/mood — never reusing `"rant"`. `reference_clone` (local MIT Chatterbox) is off by default and allowed **only** with a written `voiceConsentNote` in `cast.json` (never clone creators/actors/online voices). Generate `faster-whisper` word timings into `words.json` from the **FINAL processed audio (after speed-up)** and re-align to the script. **The voice is the clock.** Target **`4.5–6.0 wps`** for `"rant"` lines after speed-up (`3.5–4.7 wps` unsped Profile A) and no pause `> 0.8 s`. Read [voice-and-sound.md](references/voice-and-sound.md).
6. **Shot plan JSON timeline:** Author `plan.json` (one visible change per sentence, mixed shot sizes, `W(line, word)` anchoring, 180° continuity). Run `python3 scripts/plan_validate.py <episode>/plan.json` — must pass before rendering. Read [directing-camera.md](references/directing-camera.md) and [physics-and-animation.md](references/physics-and-animation.md).
7. **Visual quality layer per place:** Build plain Level 0 first, then add **one** named technique per level (up to ~6 levels), shooting before/after stills with `scripts/shoot.py --pair` and checking determinism with `--same`. Keep only levels that visibly improve the still. Read [visual-quality-layer.md](references/visual-quality-layer.md).
8. **First scene render (`5–15 s`):** Render Scene 1 with mixed audio (`scripts/mix.sh`) and inspect its contact sheet.
   - **GATE 2 (ask mode):** User listens to the voice and watches Scene 1 before full render.
9. **Full render, mix, captions & grade:** Render all shots/chapters (for `> 90 s`, follow [long-form.md](references/long-form.md)), mix audio (`scripts/mix.sh` honoring `audioPolicy`), add Shorts-safe captions ([captions.md](references/captions.md)), and apply tone mapping/LUT grade.
10. **QA & targeted fixes:** Run `python3 scripts/qa_report.py`. Inspect the phone-size contact sheet and 25-point checklist. Re-render **only** failing shots. Read [troubleshooting.md](references/troubleshooting.md) for any defect.
11. **Package:** Prepare 3 thumbnail options, title options, description, chapters (if long-form), and AI-label decision (animated Roblox-style needs no label unless photorealistic AI is inserted).
    - **GATE 3 (ask mode):** User approves. **Never upload or post — the user uploads manually.**

## 5. Quality Bar (`qa_report.py` Enforces All)

- Hero readable by **`1.5 s`**, head **`10–15%`** of frame height.
- Shot length median **`1.4–2.6 s`** (Profile A); nothing static **`> 3 s`**; **`49–83%`** of cuts revisit a place.
- Voice casting & pace: main character / narrator uses `"rant"`, no two cast members share a voice; **`4.5–6.0 wps`** for `"rant"` lines after `1.28x` speed-up (`3.5–4.7 wps` unsped Profile A; `3.0–3.8 wps` Profile B holds), no pause **`> 0.8 s`**.
- Loudness **`-14` to `-16 LUFS`**, true peak `<= -1.0 dBTP`. If `audioPolicy == "sfx_only"`: **zero music**. If `audioPolicy == "music_and_sfx"` (GATE 1 approved): music **`8–12 dB`** under voice. SFX on visible events.
- Captions: every word synced, **`1–3` words**, stressed word highlighted, inside Shorts/Reels safe area (clear right `16%`, bottom `25%`, top `8%`).
- Brightness **`0.27–0.55`**, saturation **`0.45–0.75`**, one colour world per place.
- Zero blank, flickering (3-frame temporal check), or see-through frames; camera never inside geometry; no blurry characters.

## 6. Reference & Resource Map (Progressive Disclosure)

| Need | Read |
|---|---|
| Viral format baselines | [references/viral-patterns.md](references/viral-patterns.md) |
| Profiles A/B/C & `[MEASURED]` rules | [references/style-profiles.md](references/style-profiles.md) |
| Hooks, arcs, epic/myth retellings | [references/story-and-hook.md](references/story-and-hook.md) |
| Shot sizing, camera moves, 180°, 9:16/16:9 | [references/directing-camera.md](references/directing-camera.md) |
| Cast bible, 8 Roblox traits, 2D face/lip-sync | [references/characters-and-faces.md](references/characters-and-faces.md) |
| Rapier physics, locomotion, IK, collider safety | [references/physics-and-animation.md](references/physics-and-animation.md) |
| Level 0→6 visual quality ladder per engine | [references/visual-quality-layer.md](references/visual-quality-layer.md) |
| Voice, `sfx_only` default, LUFS, CC0 SFX | [references/voice-and-sound.md](references/voice-and-sound.md) |
| Caption styles, safe areas, alpha/green clip | [references/captions.md](references/captions.md) |
| 3-minute chaptered long mode | [references/long-form.md](references/long-form.md) |
| Reference breakdown (`style.json`) | [references/reference-analysis.md](references/reference-analysis.md) |
| IP, licences, YouTube 2026 rules, safety | [references/rules.md](references/rules.md) |
| Render, Studio, Blender & caption fixes | [references/troubleshooting.md](references/troubleshooting.md) |
| Code / Studio MCP / Blender engines | [engines/code/README.md](engines/code/README.md) · [engines/studio/README.md](engines/studio/README.md) · [engines/blender/README.md](engines/blender/README.md) |
| Worked examples (no media) | [examples/short_profile_a_town_rule.md](examples/short_profile_a_town_rule.md) · [examples/cinematic_profile_b_drama.md](examples/cinematic_profile_b_drama.md) · [examples/longform_16x9_epic_chapter.md](examples/longform_16x9_epic_chapter.md) |
| Schemas & templates | `schemas/*.schema.json` · `templates/{plan.schema.json,cast.json,world.json,style.json,episode.md}` |
| Sources & co-author credits | [vendor/SOURCES.md](vendor/SOURCES.md) |
| Decisions & conflict log | [DECISIONS.md](DECISIONS.md) |

## 7. Core Scripts

- `scripts/setup_check.py` — verify environment, `STUDIO_ROOT`, media/TTS tools
- `scripts/plan_validate.py` — validate `plan.json` + embedded timeline + `sfx_only` / pacing / 180° rules
- `scripts/shoot.py` — stills, `--pair` before/after, `--same` SHA-256 determinism, `--strip` ladder
- `scripts/mix.sh` — `sfx_only` (default) or `music_and_sfx` mix mastered to `-14` to `-16 LUFS`
- `scripts/qa_report.py` — measure Section 5 quality bar + 3-frame flicker + phone contact sheet + 25-point checklist
- `scripts/validate_skill.py` — validate schemas, examples, links, `SKILL.md` length, privacy/secret/media cleanliness
