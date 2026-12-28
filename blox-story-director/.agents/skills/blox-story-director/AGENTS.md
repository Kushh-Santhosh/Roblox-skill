# `blox-story-director` — Mandatory Agent Guardrails

Follow these guardrails every time this skill runs. They merge the safety rules from our foundation (`Roblox-skill` + `three_studio`) and proven research lessons.

## 1. Non-Negotiable Production Rules
- **Foundation untouched:** Never modify files inside `base/` or existing `Video001`–`Video005` / `realismEngine.ts` / Phase demos inside `studio/`. All new stories and tests are strictly additive.
- **Working copy isolation:** Always run the code engine from `STUDIO_ROOT` (`./studio`, gitignored), never from `base/`. Keep all `.mp4`, `.mov`, `.wav`, `.m4a`, `.mp3`, `.blend`, `.glb`, `.hdr` binaries outside this skill folder.
- **Audio policy (`D1`):** Default `audioPolicy = "sfx_only"` (voice + SFX, NO background music). At **GATE 1**, explicitly ask **"music or no music?"** and switch to `music_and_sfx` (music `8–12 dB` under voice, `-14` to `-16 LUFS`) only when the user says yes.
- **100% Determinism:** Zero `Math.random()`, zero `Date.now()`, and zero `deltaTime` accumulation during frame evaluation. Evaluating any timeline forward, backward, or shuffled must match (`maxDiff <= 1e-6`), and repeated `remotion still` renders must produce identical SHA-256 hashes.
- **Script preservation:** When the user supplies a script, use it word for word. Never rewrite their story silently.
- **Honest evidence:** Tag measurements `[MEASURED]` and projections `[ESTIMATED]`. Never claim a render or audio mix passed unless a script checked it or you inspected the frames.

## 2. 3D Collider, Layout & Visual Safety Rules
- **Collider naming rule (`envColliders.ts`):** Never put keywords like `plaza`, `floor`, `ground`, `wall`, `sofa`, or `stair` on parent container `THREE.Group` names — assign `userData.physicsRole` on leaf meshes or tight compound furniture groups only.
- **Ignore-regex trap:** Never put substrings matching `IGNORE_NAME_RE` (for example `"lock"` inside `"BlockingWall"`) in obstacle or wall mesh names.
- **Zero overlaps & clean sightlines:** Walking NPCs stay in separate one-way Z lanes (`>= 1.5m Z`, `>= 8.0m X` separation). Main characters keep `>= 1.5–2.0m` lateral clearance from stationary crowds. Nothing may block the camera-to-subject sightline.
- **Visual-before-render:** Always inspect stills (`shoot.py`) before full renders. Check the first 3 seconds, hero readability by `1.5 s`, faces turned toward camera, and zero clipping/floating/blank frames.

## 3. Token & Session Discipline
- **One video = one fresh chat** when possible; long sessions re-read history every step.
- **Keep a one-page `TOOLS.md`** inside `STUDIO_ROOT` listing commands, measured render times, existing sets/anchors, and cast GLBs so agents read it instead of scanning source files.
- **Plan place by place:** Write, still-check, and approve Place 1 (`5–15 s`) before rendering all remaining places/chapters.
- **Model routing:** Use your strongest model for story, directing/look, and `SKILL.md` / reference writing; use a faster model for skimming, script runs, batch stills, and mechanical checks.

## 4. Security, Privacy & Platform Rules
- Never store API keys, Roblox passwords, `.ROBLOSECURITY` cookies, personal home paths (`<USER_HOME>` placeholder only), or media files inside this skill or git.
- Optional integrations (`ElevenLabs`, `NVIDIA NIM`) stay **off by default** and read keys strictly from environment variables.
- **Paid tools excluded:** Do not call or recommend TubeLab.
- **Roblox Studio MCP:** Never ask for or type passwords, never force-quit Studio, never edit Studio settings files, and strip scripts from Creator Store models before use.
- **Never upload or post** finished videos on the user's behalf. The user uploads manually after GATE 3.
