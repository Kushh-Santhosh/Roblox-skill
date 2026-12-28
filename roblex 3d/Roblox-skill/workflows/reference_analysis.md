# Workflow: Reference Analysis

Systematic procedure for converting raw reference videos, audio files, screenshots, or storyboards into empirical editing rules tagged `[MEASURED]` or `[ESTIMATED]`.

---

## 1. When to Run This Workflow

- Onboarding a new reference reel, creator channel, or aesthetic benchmark.
- Auditing an unfamiliar style before proposing a `PROFILE_A`, `PROFILE_B`, or `PROFILE_C` edit plan.
- Updating [references/reference_manifest.md](../references/reference_manifest.md) and [analysis/style_patterns.md](../analysis/style_patterns.md).

---

## 2. Step-by-Step Procedure

### Step 1 — Inventory & Logical Pathing
1. Assign each accessible source a unique ID (`REF_XX`, `AUD_XX`, `IMG_XX`).
2. Record **logical root tokens only** (e.g., `[STUDIO_ARCHIVE]`, `[TALKING_HEAD_REFS]`, `[SESSION_UPLOADS]`, `[USER_ASSETS]`) — never commit personal OS user paths.
3. Log exact limitations for inaccessible sources (e.g., unexported Figma `.fig` boards, unuploaded Part 2 clips). Do **not** fabricate measurements.

### Step 2 — Technical Video Telemetry (`[MEASURED]`)
Extract frame-level stats using OpenCV (`cv2.VideoCapture` at `6 fps` sampling) or `ffprobe`:
- Native resolution, aspect ratio (`9:16`, `3:4`, `1:1`, `16:9`), FPS, total duration (`s`).
- Hard-cut detection: mean absolute frame difference + HSV histogram delta to compute:
  - Total cuts & `cuts/min`
  - Median shot length, mean shot length, min/max shot length
- Color & luminance profile (sampled across active video region):
  - Mean luma (`0–255`), mean saturation (`0–255`), warmth index (`R − B`).
- Watch out for **split-card presentation videos** (bright off-white canvas with small storyboard + final preview tiles, like `REF_11` and `REF_26`) — record those separately so their high canvas luminance does not skew cinematic color averages.

### Step 3 — Audio Telemetry (`[MEASURED]`)
Decode mono audio (`16 kHz`, `50 ms` RMS windows) using `ffmpeg` / `imageio_ffmpeg` + `numpy`:
- Mean RMS (`dBFS`), P95 level (`dBFS`), true peak (`dBFS`).
- Count pauses `>= 350 ms` below silence threshold (`-42 dBFS`).
- Trailing silent hold (`s`) at the end of the file (`~0.01–0.04 s` for seamless loop hooks vs `>= 1.0 s` for dramatic breath/twist endings).

### Step 4 — Visual Contact Sheet Inspection
1. Generate chronological contact sheets covering hook (`0–3 s`), midpoint, climax, and closing frame (`PART 2` / loop end).
2. Inspect and record:
   - Shot scale distribution (`wide` / `medium` / `close_up` / `insert` / `graphic_plate`).
   - Camera height & movement behavior (locked, push-in, handheld, crane, whip-pan).
   - Subtitle preset match (`Y%`, casing, font hierarchy, highlight color, auto-clear behavior).
   - Motion graphics & VFX patterns (glows, particles, cutouts, grid collages, progress bars).
   - Continuity compliance (180-degree line, eye style consistency, face readability).

### Step 5 — Rule Distillation & Tagging
1. Separate **hard empirical facts (`[MEASURED]`)** from **creative interpretations (`[ESTIMATED]`)**.
2. Abstract creator-specific plot elements into reusable structural rules (e.g., *"Hold a silent reveal frame for `~1.08 s` with subtitles cleared"* rather than *"show the notebook at `0:42`"*).
3. Update the matching profile in [analysis/style_patterns.md](../analysis/style_patterns.md) and cross-check against [references/quality_standards.md](../references/quality_standards.md).

---

## 3. Outputs Produced
- Updated source row(s) in [references/reference_manifest.md](../references/reference_manifest.md).
- Quantitative telemetry summary table (`cuts/min`, median shot, RMS/peak, luma/sat/warmth).
- Visual breakdown note under `analysis/video_breakdowns/` or `analysis/screenshot_analysis/`.
- Any newly identified technique added to `shot_library.md`, `transition_library.md`, or `animation_library.md`.
