# Captions (`references/captions.md`)

> Follows **`DECISIONS.md` D5**. Synthesised from `base/Roblox-skill/references/typography_and_subtitles.md`, `three_studio/src/Video005Composition.tsx`, `playlikemen/roblox-reels-skill/skills/captions`, and `0xpratzyy/subtle` (MIT).

## 1. Core Caption Rules
- **100% word-synced** to `words.json` — every spoken word appears on the exact frame it starts.
- **1–3 words per chunk** (never a paragraph wall). Never cross a sentence boundary or pause `> 0.30 s`. Never end a chunk on a glue word (`the`, `of`, `with`, `and`, `to`) or split a proper name.
- **Stressed keyword highlight:** Highlight at most **1 keyword per chunk** (default **`#FFD84A`** gold/yellow).
- **Clear on pause:** Fade/drop caption `0.25–0.50 s` after the last spoken word whenever silence exceeds `0.8–0.9 s`.
- **Keep punctuation** for readability unless the user explicitly asks to strip it.

## 2. Profile Styles & Placement (`D5`)
| Profile | Placement | Typography | Colours |
|---|---|---|---|
| **A — Viral Fast-Cut (9:16)** | **`52% Y`** centered (default `Video005` style), nudging to **`71.5% Y`** whenever a hero face or central prop sits in the middle | Bold uppercase heavy sans (`Futura` / `Arial Black` / `Impact`), size **`3.2–4.2%`** of frame height, dark stroke + **hard** drop shadow | `#FFFFFF` base, `#FFD84A` keyword |
| **B — Cinematic Prestige** | Bottom safe area (**`71.5–74% Y`**) | Clean single-word or short 2-word phrase, subtle outline | `#FFFFFF` base, `#FF3B30` tension, `#4B8BFF` grief |
| **C — Kinetic Editorial** | Upper or mid safe band (never over face) | Max 2 font families: muted context sans + bold/italic keyword | High-contrast neutral + accent |

## 3. Shorts / Reels Safe Area (Hard Rule)
Keep every caption (including peak pop scale `1.06x`) **inside** the visible safe rectangle:
- **Top bar clear:** top **`8%`** of height
- **Bottom UI clear (title/channel/audio):** bottom **`25%`** of height
- **Right action buttons clear:** right **`16%`** of width
- **Left edge padding:** left **`8%`** of width

Never ship a video with a caption intersecting a hero's eyes/mouth or crossing the safe area.

## 4. Hinglish & Epic Proper Nouns
Inspired by `0xpratzyy/subtle` (MIT): preserve exact canonical spelling of cultural/epic names (e.g., *Ayodhya*, *Rama*, *Sita*, *Hanuman*, *Lakshmana*, *Ravana*, *Lanka*) in captions by aligning `faster-whisper` tokens back to the approved script text rather than raw ASR output.

## 5. Optional Separate Caption Clips
When the creator wants to tweak captions in After Effects or DaVinci Resolve, export alongside the clean MP4:
- `captions_green.mp4` (pure `#00FF00` background, **hard** unblurred shadow so Keylight leaves no green-grey fringe)
- `captions_alpha.mov` (ProRes 4444 alpha)
- `captions.json` (chunk timing manifest)

## Phase 4.5 — `"prestige-rounded"` Preset (Profile B Drama)
- **Format:** **1 word at a time**, **lowercase**, heavy rounded open-licence font (`Fredoka` / `Nunito Black`).
- **Colour:** White fill (`#FFFFFF`), thick **act-coloured outline**:
  - Fight / ring / early acts: **red** (`#D62828`)
  - Sad memories / night / rain: **blue** (`#2563EB`)
  - Warm / tender moments: **pink** (`#E11D74`)
- **Placement:** Centered at **`78% Y`** on `1:1` and `16:9` (**`72% Y`** on `9:16` Shorts to clear the bottom-25% UI bar). **Never** over a face.
- **Emphasis:** Shouted/impact words scale **`1.3x`**.
