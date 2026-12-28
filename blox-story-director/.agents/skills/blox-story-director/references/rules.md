# Rules, IP, Licences & Safety (`references/rules.md`)

> Incorporates Section 8 of our brief, `base/` originality/continuity rules, `Roblox/roblox-studio-agent-plugin` safety rules, `vyralcontent/content-skills`, and `DECISIONS.md`.

## 1. Originality & Trademarks
- **Original stories, characters, and worlds only.** Learn a channel's *style numbers*, never copy its hero, script, shots, or thumbnails 1:1.
- **No Roblox logo**, no official game soundtracks, and nothing implying official partnership or endorsement by Roblox Corporation.
- **Creator Store models (Studio mode):** Always inspect and **strip embedded scripts** before inserting any third-party asset into a place. Never execute untrusted Luau.

## 2. Music, SFX & Licence Compliance
- **No `CC BY-NC`** or unclear copyright audio. Every track and SFX must be original/synthesized, `CC0 1.0` (verified in `SFX_CREDITS_PATH`), or commercially licensed by the user.
- Keep `credits.json` provenance intact for every downloaded sound effect.
- **Research-repo licence rule:** From any repo with **no licence** (e.g. `remotion-dev/skills`), take **ideas only — never copy code**. See [vendor/SOURCES.md](../vendor/SOURCES.md).
- **Co-author credit:** Credit our friend as co-author of the foundation repo (`Kushh-Santhosh/Roblox-skill`) in `README.md` and `vendor/SOURCES.md`.

## 3. YouTube Rules & Monetisation Hygiene
- **Vary stories, hooks, settings, and formats** across a channel to stay compliant with YouTube's July 2026 inauthentic/repetitive-content policies. Avoid cookie-cutter mass-produced templates.
- **AI disclosure decision (GATE 3):** Clearly animated Roblox-style 3D stories generally **do not require** a realistic-AI altered-content label. If photorealistic AI footage or realistic cloned voices are inserted, **enable the YouTube disclosure label** and tell the user at GATE 3.
- **Respectful retellings:** Epics, mythology, and religious stories (e.g. *Ramayana*) must be accurate, dignified, and respectful — never mocked or trivialised.
- **No engagement-bait spam:** Invite real discussion with honest story questions rather than deceptive or coercive prompts.

## 4. Privacy, Credentials & Security
- Never ask for, read, type, or store a Roblox password, `.ROBLOSECURITY` cookie, or API key in any file inside the skill or git.
- Optional paid APIs (`ElevenLabs`, `NVIDIA NIM`) stay **off by default** and read keys strictly from environment variables. **TubeLab is skipped** (`D4`).
- Never store personal `<USER_HOME>` home paths or raw media binaries inside this skill.
- **Never upload or post** videos automatically. Hand over the GATE 3 package; the user uploads manually.
- **Roblox Studio MCP safety:** One upfront approval for setup; never close/force-quit Studio; never modify Studio settings files manually (the user toggles MCP in Studio).
