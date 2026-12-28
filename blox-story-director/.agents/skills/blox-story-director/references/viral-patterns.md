# Viral Patterns (`references/viral-patterns.md`)

> Synthesised from `base/` (`Roblox-skill/analysis/style_patterns.md`, 26 videos / 1,199 screenshots) and `laSenu/roblox-in-this-town` + `playlikemen/roblox-reels-skill`.

## 1. What Viral Roblox Story Shorts Share `[MEASURED]`
- **First 1.5 seconds:** Hero face and the weird rule/premise are readable *with sound off*. Motion begins on frame 1 — never start on a dead black frame or empty wide establishing shot.
- **Few places, revisited:** Keep **2–4 places** and revisit them so **49–83%** of cuts return to a place the viewer already recognises. Each place is populated with extras doing what belongs there.
- **One visible change per sentence:** Every spoken sentence shifts shot size, prop state, character expression, or location.
- **Tight shot cadence (Profile A):** Median shot length **`1.4–2.6 s`** (top viral fast-cut shorts reach `1.17–1.83 s`). Nothing sits completely static past **`3.0 s`**.
- **Voice is the clock:** Narrator hits **`3.5–4.7 wps`** (`210–282 wpm`) with no dead pause exceeding **`0.8 s`**. Cuts, pops, stickers, and face swaps land directly on spoken words (`W(line, word)`).
- **Camera feel:** Wide lens (higher FOV for 9:16), slightly above head height like a player camera, creeping forward gently on almost every hold.
- **Refrain / signature beat:** A short recurring line or gesture anchored to the hero returns at the climax and the ending callback.
- **Colour & readability:** Brighter, saturated characters pop against textured environments (`brightness 0.27–0.55`, `saturation 0.45–0.75`). One coherent colour world per place.
- **Captions:** Synced `1–3` words, stressed keyword highlighted, clear of Shorts/Reels UI overlays.
- **Sound:** Clear voice upfront (`-14` to `-16 LUFS`), crisp SFX timed to visible actions. Default `audioPolicy = "sfx_only"` (see [DECISIONS.md](../DECISIONS.md) `D1`).

## 2. What Weak Shorts Do Wrong
- Start with 3 seconds of logo, title fade-in, or empty scenery.
- Use random cuts or props that do not belong to the script.
- Put faces in profile, turned away, or blocked by a tree/lamp/listener's head.
- Keep one expression frozen for an entire scene.
- Leave awkward `1.0–2.0 s` silences between TTS sentences.
- Place captions across hero eyes or behind the right-side/bottom Shorts buttons.
- End flat without a twist, callback, or genuine discussion prompt.
