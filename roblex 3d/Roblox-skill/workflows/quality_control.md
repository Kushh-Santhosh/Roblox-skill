# Workflow: Quality Control & Iterative Scoring

Repeatable QA pass to audit any finished edit plan, JSON timeline, or rendered video before final delivery — preventing pacing sags, audio clutter, visual clipping, and continuity breaks.

---

## 1. When to Run This Workflow
- After completing any timeline via [voiceover_to_edit.md](voiceover_to_edit.md), [storyboard_to_edit.md](storyboard_to_edit.md), or [raw_footage_to_final_edit.md](raw_footage_to_final_edit.md).
- Whenever auditing an existing user timeline or rendered MP4.
- Before pushing updates to this skill repository (`python3 scripts/validate_skill.py`).

---

## 2. Two-Pass Audit Protocol

### Pass A — Hard-Fail Automated / Structural Checks (MUST Score 100%)
If ANY item fails, **stop and fix** before scoring creative polish:

1. **Schema Validity:** JSON timeline parses and satisfies [schemas/timeline.schema.json](../schemas/timeline.schema.json) (`additionalProperties: false`, valid enums, positive durations, monotonic shot order, zero out-of-bounds timestamps).
2. **Audio Policy Compliance:** Zero unrequested music in `sfx_only` or `untouched_reference` projects.
3. **180-Degree Continuity:** Adjacent dialogue/interaction shots stay on matching `lineOfActionSide` unless tagged `intentional_cross` with rationale.
4. **Eye & Face Consistency:** Consistent eye style across every shot; zero captions covering hero eyes/mouths.
5. **Measured vs Estimated Integrity:** Zero fabricated telemetry for inaccessible sources.
6. **Clean Ending:** Zero clipped final syllable, zero lingering caption over a silent final card, trailing hold matches profile (`0.01–0.04 s` loop vs `0.8–2.2 s` dramatic tail).
7. **Repository/Privacy Hygiene (for skill changes):** Zero personal OS home paths, emails, API keys, or unapproved raw media committed.

### Pass B — Creative & Craft Scoring (25-Point Checklist)
Score the edit plan/render using [validation/evaluation_checklist.md](../validation/evaluation_checklist.md) across 5 weighted dimensions:
- **Pacing & Hook Retention** (compare `cuts/min`, median shot duration, and `0–3 s` visual hook against target Profile `A`, `B`, or `C`).
- **Cinematography & Framing** (scale variety, weighted easing, headroom, wide-room clarity, aspect safety).
- **Character Acting & Visual Polish** (visible verbs, lighting motivation, PBR textures, consistent wardrobe/hair, clean VFX).
- **Typography & Motion Graphics** (safe margins, single-keyword highlight budget, auto-clear on pauses `> 0.90 s`, max 2 fonts).
- **Audio & SFX Sync** (loudness hierarchy, rotated pop variants, `-0.12 s` whooshes, riser end-lock, `>= 0.18 s` spacing, pre-reveal silences).

| Score Band | Verdict | Next Action |
|---|---|---|
| **23–25 / 25** (0 hard-fails) | **SHIP** | Ready for render / publication |
| **19–22 / 25** (0 hard-fails) | **PASS w/ POLISH** | Fix noted low-severity gaps, re-verify |
| **< 19 / 25** OR any hard-fail | **REVISE** | Return to failed stage in `SKILL.md` §4 and re-audit |

---

## 3. Common Defect -> Fix Matrix

| Symptom | Root Cause | Exact Fix |
|---|---|---|
| Zoom/push-in feels robotic or rushed | Linear easing or `< 1.0 s` large FOV/distance jump | Switch to `cinematicEase` or `slowSettle`, extend move to `>= 2.0–3.5 s` |
| Viewer confused during room fight | Camera too close (`< 2.5 m` inside small room) | Pull camera back to `wide`/`full`, keep hero + attacker + exit in frame |
| SFX sounds muddy or repetitive | Same `pop` repeated or `< 0.18 s` spacing | Rotate `pop` / `pop_b` / `pop_c` / `pop_soft`; cull weaker overlapping hit |
| Riser cuts off too early/late | Riser anchored at `start = revealTime` | Recalculate `start = revealTime - riserLength` |
| Caption blocks letter/prop reveal | Fixed `52% Y` center caption over center prop | Add nudge decision to `79% Y` during insert shot |
| Emotional scene feels rushed | Ambience or fast cuts continue over crying/hug | Fade ambience `0.5–1.0 s` prior (`silence_prep`), hold `2.0–3.3 s` CU |
| Flat, plastic room look | Missing PBR textures or unmotivated wash light | Add wall/floor/furniture PBR maps; key from practical lamp/window |

---

## 4. Automated Verification Command
Run from the repository root:

```bash
python3 scripts/validate_skill.py
```

Confirms valid Draft 2020-12 schemas, embedded JSON timeline conformance, zero broken Markdown links, and zero privacy/media violations.
