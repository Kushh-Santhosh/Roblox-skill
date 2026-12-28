# AGENTS.md — Operating Rules for AI Editing Agents

When using or extending `Roblox-skill`:

1. **Always start at `SKILL.md`**, then load only the specific `references/`, `analysis/`, `workflows/`, and `presets/` files needed for the active task (avoid duplicating rules across files).
2. **Evidence & Integrity:**
   - Tag empirical measurements from analyzed media as `[MEASURED]`.
   - Tag inferred, reconstructed, or target creative values as `[ESTIMATED]`.
   - Never fabricate metrics, timestamps, transcripts, or analyses for sources marked missing or inaccessible in `references/reference_manifest.md`.
3. **Strict Privacy & Repo Hygiene:**
   - Never commit `.mp4`, `.mov`, `.mp3`, `.wav`, `.m4a`, `.blend`, `.glb`, `.hdr`, `.fig`, `.drb`, `.drfx`, `.cube`, or `.env` files.
   - Never write absolute user home paths (`<user-home>` paths on macOS/Windows), email addresses, tokens, or API keys into tracked files. Use logical root tokens like `[STUDIO_ARCHIVE]/...`.
4. **Schema Validation Gate:**
   - Every JSON edit plan or timeline must validate cleanly against `schemas/timeline.schema.json` (monotonic non-overlapping clip timings where expected, positive durations, valid enums, defined audio tracks).
   - After modifying any Markdown, preset, schema, or example file, run `python3 scripts/validate_skill.py` and confirm `PASS` with zero errors.
5. **Editing Quality Gates:**
   - Verify every shot has a visible action verb, aspect-safe headroom, clear subject-to-caption separation, and 180-degree continuity.
   - Verify audio mixes strictly obey the user's music/SFX instructions (no unrequested music beds on SFX-only or untouched-reference edits).
   - Flag any unresolved ambiguity honestly before delivering final output.
