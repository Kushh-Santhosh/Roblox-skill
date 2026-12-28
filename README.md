# Roblox Editing Intelligence Skill

A structured, evidence-backed AI editing skill built from empirical analysis of **26 reference videos**, **1,199+ categorized studio & storyboard screenshots**, **5 production reels**, and battle-tested Three.js / Remotion / Blender rulebooks.

Instead of vague creative advice, this repository converts real frame-rate, cut-rate, shot-duration, luminance, saturation, warmth, audio RMS/peak, caption-geometry, and continuity measurements into **actionable editing rules, reusable presets, step-by-step workflows, JSON schemas, and validated example edit plans**.

---

## What's Inside

```text
Roblox-skill/
├── SKILL.md                         # Master skill entry point (role, style profiles, 10-stage loop)
├── README.md                        # Installation, usage, and architecture guide
├── AGENTS.md                        # Agent operating guardrails & verification rules
├── references/                      # Domain-specific single-source-of-truth standards (11 docs)
├── analysis/                        # Empirical video & screenshot breakdowns + technique libraries
├── workflows/                       # End-to-end procedures (ref, raw footage, VO, storyboard, QC)
├── presets/                         # Concrete camera, transition, subtitle, motion & audio presets
├── schemas/                         # JSON Schema Draft 2020-12 specs (shot, animation, decision, timeline)
├── examples/                        # Worked breakdown & schema-valid timeline plan
├── validation/                      # 25-point checklist, 3 validated scenarios & QA report
├── scripts/validate_skill.py        # Automated link, schema, timeline & privacy validator
├── extra-sounds/                    # Preserved CC0 WAV Foley/ambience bundle + credits.json
├── blocky-3d-story-video.skill      # Preserved packaged companion skill bundle
└── README.txt                       # Preserved original bundle readme
```

### Three Ready-to-Use Style Profiles
- **Profile A — Viral Roblox Fast-Cut:** `30–43 cuts/min`, `1.17–1.83 s` median shots, bold word-by-word captions, hook-proof-escalation rhythm, SFX-driven retention.
- **Profile B — Cinematic Prestige Roblox:** `16–25 cuts/min`, `2.0–3.33 s` median shots, `24 fps` filmic cadence, weighted `slowSettle`/`cinematicEase` motion, shallow DoF, color-coded emotional captions.
- **Profile C — Kinetic Editorial / Motion-Graphics Hybrid:** `25–42 cuts/min`, mixed-font editorial typography, photo/UI cutouts, grid collages, and A-roll/B-roll rhythmic alternation.

---

## Installation & Agent Usage

### Antigravity / Claude Code / Codex / Cursor
Clone or copy this repository into your agent's skills directory (or point the agent at the repository root):

```bash
# Example: install as a local skill
git clone https://github.com/Kushh-Santhosh/Roblox-skill.git
# Then add the folder path to your agent's skills config or reference SKILL.md directly
```

When starting an editing task, instruct your AI agent:
> "Read `SKILL.md` and `AGENTS.md`, select the matching style profile, and generate a validated edit plan and JSON timeline using the appropriate workflow under `workflows/`."

### Automated Integrity Check
Verify all internal Markdown links, JSON schemas, embedded timeline examples, and privacy boundaries:

```bash
python3 scripts/validate_skill.py
```

---

## Privacy & Copyright Notice

This repository contains **only derived analysis, original documentation, reusable editing rules, presets, JSON schemas, and synthetic worked examples**.

- **No copyrighted reference videos, private footage, raw audio packs, `.blend`/`.glb`/`.fig` source files, credentials, or personal paths** are stored in this repository.
- Source files referenced during analysis are catalogued using logical archive identifiers (`[STUDIO_ARCHIVE]/...`) inside [references/reference_manifest.md](references/reference_manifest.md).
- Any missing or inaccessible source material (such as unexported Figma `.fig` boards) is explicitly documented rather than fabricated.
