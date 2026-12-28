# Long-Form Mode — Up to 3 Minutes (`references/long-form.md`)

> Synthesised from `Clara-Vale-Studio/roblox-animation` (110.6 s / 85-shot reference *The Last Bus*), `yuzhang-zhong/roblox-style-video` (director + story arc), `AgriciDaniel/claude-youtube`, and `base/` `three_studio` 16:9 support.

## 1. When Long Mode Activates
Automatically activate for any script over **`90 seconds`** (up to **`180 seconds`**, ~`650–750` words at `3.6–4.2 wps` or `550–680` words for dignified Profile B at `3.0–3.8 wps`).

## 2. Chapter Structure (4–6 Chapters)
- Split the story into **4–6 chapters of `25–40 seconds`** each.
- Give every chapter:
  - Its own **mini-hook** in its first 2 seconds.
  - A **re-hook / turn / new visual revelation every `20–30 s`** so retention never sags.
  - A clear closing beat (question, reveal, cliffhanger, or calm transition) into the next chapter.
- Example 3-minute (180 s) 5-chapter spine:
  - **Ch 1 (0–32 s):** Opening hook, world & stakes
  - **Ch 2 (32–68 s):** Inciting challenge / journey begins
  - **Ch 3 (68–106 s):** Escalation & complication
  - **Ch 4 (106–144 s):** Darkest turn / decisive choice
  - **Ch 5 (144–180 s):** Climax, resolution & reflection

## 3. Single Shared Story Bible
Create **one** `cast.json` and **one** `world.json` at the episode root before building Chapter 1. Every chapter inherits:
- Identical character GLBs, outfits, proportions, and Performance DNA.
- Consistent places, prop geometry, lighting logic, and act colour progression (`day → golden hour → dusk/storm → dawn`).
- Exact persistent physical states across chapter boundaries.

## 4. Isolate Plan, Render & QA Per Chapter
- **Never** generate a 90-shot monolith in one LLM turn. Plan, still-check (`shoot.py`), render, and run `qa_report.py` **one chapter at a time** into `episodes/<slug>/chapters/ch01/` … `ch06/`.
- Re-render **only** failing shots inside the affected chapter.
- Concatenate verified chapter MP4s cleanly with `ffmpeg` after every chapter passes QA.
- **Music per act (`D1`):** Only if the user approved music at GATE 1, shift music mood/intensity at act boundaries (calm → tension → climax → resolution). Under default `sfx_only`, shift ambient beds (wind, crowd, fire, silence) per act instead.

## 5. `16:9` Framing Rules
- Use wider establishing shots to showcase architecture, crowds, and epic scale.
- Leave larger safe margins (top/bottom `8%`, sides `8%`) and place two-shots on thirds with clear breathing room between characters.
- Keep `24 fps` for Profile B epic/cinematic stories or `30 fps` for faster narrative pacing.
- Include timestamped YouTube **chapters** in Step 11 packaging.

## Phase 4.5 — Series `"Countdown with Flashbacks"` Variant
For `2–3 min` dramas, alternate a recurring spine scene (e.g. a 1–10 count or ticking deadline) with 4–6 flashback chapters (`25–40 s` each). Keep colour world locked per memory vs spine so viewers know immediately when they are in the present vs a memory. End multi-part arcs with a clean black **`PART 2`** card.
