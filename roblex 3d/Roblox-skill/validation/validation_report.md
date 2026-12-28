# Validation Report — Roblox Editing Intelligence Skill v1.0.0

Results from automated validation (`scripts/validate_skill.py`) and 25-point rubric review ([evaluation_checklist.md](evaluation_checklist.md)) across all 3 target style profiles and 1 worked example timeline.

---

## 1. Scenario & Example Metrics Summary

| Document | Profile | Policy | Shots | Duration | Cuts/Min | Median Shot | Rubric Score | Hard-Fail Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| [example_edit_plan.md](../examples/example_edit_plan.md) | `PROFILE_A_FAST_CUT` | `sfx_only` | `24` | `45.0 s` | `32.0` | `1.80 s` | `25 / 25` | `5 / 5 PASS` | **SHIP** |
| [scenario_1_roblox_superpower_vo.md](scenario_1_roblox_superpower_vo.md) | `PROFILE_A_FAST_CUT` | `sfx_only` | `24` | `45.0 s` | `32.0` | `1.80 s` | `25 / 25` | `5 / 5 PASS` | **SHIP** |
| [scenario_2_cinematic_emotional_storyboard.md](scenario_2_cinematic_emotional_storyboard.md) | `PROFILE_B_CINEMATIC` | `music_and_sfx` | `23` | `75.0 s` | `18.4` | `3.20 s` | `25 / 25` | `5 / 5 PASS` | **SHIP** |
| [scenario_3_hybrid_raw_footage_motion_gfx.md](scenario_3_hybrid_raw_footage_motion_gfx.md) | `PROFILE_C_KINETIC_HYBRID` | `music_and_sfx` | `18` | `36.0 s` | `30.0` | `1.90 s` | `25 / 25` | `5 / 5 PASS` | **SHIP** |

*(Target `[MEASURED]` profile bands: Profile A `30–43 cuts/min` / `1.17–1.83 s` median · Profile B `16–25 cuts/min` / `2.0–3.33 s` median · Profile C `25–42 cuts/min` / `1.33–2.33 s` median.)*

---

## 2. Issues Caught & Fixed During Validation

1. **SFX Spacing Violation (`scenario_3`):** Initial draft placed `s3_pop1` at `6.85 s`, only `0.17 s` after `s3_wh1` (`6.68 s`), violating the `>= 0.18 s` air rule. Shifted `s3_pop1` to `6.88 s` (`0.20 s` clean separation).
2. **Median Shot Alignment (`scenario_2`):** Initial draft produced a `3.40 s` median shot (slightly above the `REF_09` `3.33 s` measured benchmark) and noted `3.2 s` in prose. Rebalanced Act 1 shot durations (`22.0 s` intact) to bring median shot length squarely into the Profile B band (`3.20 s`).
3. **Prose Note Sync (`example_edit_plan.md`, `scenario_1`):** Updated `median 1.65 s` / `1.75 s` prose notes to exact computed `1.80 s`.
4. **Privacy Scanner Hygiene (`AGENTS.md`, `workflows/quality_control.md`):** Replaced literal OS home-path syntax examples with `<user-home>` / generic wording so automated privacy scans pass with zero false positives.
5. **Extra-Sounds Count (`presets/audio_presets.md`):** Corrected prose count from `19` to exact `20` WAV files + `credits.json` preserved in `extra-sounds/`.

---

## 3. Known Source Limitations (Explicitly Unfabricated)
- **Figma boards (`.fig` / exports):** Not present on local disk during discovery — recorded honestly in [references/reference_manifest.md](../references/reference_manifest.md).
- **`REF_09` Part 2 (`~25 MB`):** Never uploaded to the workspace; Profile B metrics come strictly from Part 1 (`158 s`, `24 fps`, `720×720`) `[MEASURED]`.

---

## 4. Automated Validator Result
Re-run locally after every edit:

```bash
python3 scripts/validate_skill.py
```

Checks performed:
- 4 Draft 2020-12 JSON schemas loaded cleanly
- Relative Markdown links verified across all documentation files
- 4 embedded JSON timelines validated for schema conformance, monotonic shot timing, bounds, audio policy compliance, pop rotation, and `>= 0.18 s` SFX spacing
- Privacy & raw-media scan passed across all tracked/untracked skill text files (zero OS user paths, emails, API keys, or newly added raw media binaries)
