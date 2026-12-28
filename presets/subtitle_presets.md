# Subtitle Presets

Exact machine-readable subtitle presets implementing all 5 empirical typography systems from [references/typography_and_subtitles.md](../references/typography_and_subtitles.md).

---

## 1. Quick Preset Lookup

| Preset ID (`timeline.schema.json`) | Profile | `Y%` | Chunking | Base / Highlight Hex | Font Pairing |
|---|---|---|---|---|---|
| `studio_bold_center` | A | `52%` (`79%` prop reveal) | `1–2 words` UPPER | `#FFFFFF` / `#FFD84A` | `Futura` / `Arial Black` / `Impact` (`900`) |
| `natural_lowercase_low` | A | `66–71%` | `1–2 words` lower | `#FFFFFF` / `#FFD84A` | Clean geometric bold sans (`700–800`) |
| `top_anchor_emphasis` | A | `14–22%` | `2–4 words` mixed + CAPS | `#FFFFFF` / `#FFD84A` | Bold sans (`800`) + tight drop shadow |
| `prestige_color_shift` | B | `84–90%` | `1 word` (short phrase) | `#FFFFFF` -> `#FF3B30` -> `#4B8BFF` | Geometric bold sans (`700`) + soft outer glow |
| `editorial_mixed_serif` | C | `46–62%` | `2–6 words`, 2-tier | `#E8E8EC` / `#FFFFFF` + accent | `Inter` (light/regular) + `Playfair Display Italic` (or `Montserrat` + `Anton`) |
| `none` | Any | — | — | — | Clean export / burned captions disabled |

---

## 2. Preset JSON Configurations

### A. `studio_bold_center` (Profile A Studio Default)
```json
{
  "preset": "studio_bold_center",
  "positionYPercent": 52,
  "propRevealFallbackYPercent": 79,
  "safeMarginXPercent": 8,
  "chunkWords": 2,
  "textTransform": "uppercase",
  "fontFamily": "Futura, Arial Black, sans-serif",
  "fontWeight": 900,
  "fontSizePxAt720x1280": 44,
  "fillHex": "#FFFFFF",
  "highlightColorHex": "#FFD84A",
  "strokePx": 4,
  "strokeHex": "#0A0A0F",
  "shadow": "0 4px 14px rgba(0,0,0,0.65)",
  "autoClearPauseThresholdSec": 0.9,
  "autoClearTailSec": 0.48,
  "maxHighlightPerPhrase": 1
}
```

### B. `natural_lowercase_low` (Profile A Classic Lower-Third)
```json
{
  "preset": "natural_lowercase_low",
  "positionYPercent": 69,
  "safeMarginXPercent": 8,
  "chunkWords": 2,
  "textTransform": "lowercase",
  "fontFamily": "Montserrat, Inter, sans-serif",
  "fontWeight": 800,
  "fontSizePxAt720x1280": 40,
  "fillHex": "#FFFFFF",
  "highlightColorHex": "#FFD84A",
  "strokePx": 3,
  "strokeHex": "#000000",
  "autoClearPauseThresholdSec": 0.9,
  "autoClearTailSec": 0.48
}
```

### C. `top_anchor_emphasis` (Low-Action / Prop-Heavy Frames)
```json
{
  "preset": "top_anchor_emphasis",
  "positionYPercent": 18,
  "safeMarginXPercent": 8,
  "chunkWords": 4,
  "textTransform": "mixed_with_caps_keyword",
  "fontFamily": "Inter, Arial Black, sans-serif",
  "fontWeight": 800,
  "fontSizePxAt720x1280": 36,
  "fillHex": "#FFFFFF",
  "highlightColorHex": "#FFD84A",
  "shadow": "0 3px 10px rgba(0,0,0,0.8)",
  "autoClearPauseThresholdSec": 0.9,
  "autoClearTailSec": 0.48
}
```

### D. `prestige_color_shift` (Profile B Cinematic Act-Coded)
```json
{
  "preset": "prestige_color_shift",
  "positionYPercent": 86,
  "safeMarginXPercent": 10,
  "chunkWords": 1,
  "textTransform": "sentence_or_upper_peak",
  "fontFamily": "Inter, Montserrat, sans-serif",
  "fontWeight": 700,
  "fontSizePxAt720x1280": 38,
  "actColorMap": {
    "calm_setup": "#FFFFFF",
    "tension_conflict": "#FF3B30",
    "grief_resolution": "#4B8BFF"
  },
  "outerGlowBlurPx": 12,
  "autoClearPauseThresholdSec": 0.9,
  "autoClearTailSec": 0.5
}
```

### E. `editorial_mixed_serif` (Profile C Talking-Head & Motion-GFX)
```json
{
  "preset": "editorial_mixed_serif",
  "positionYPercent": 54,
  "safeMarginXPercent": 9,
  "chunkWords": 5,
  "fontLeadIn": { "family": "Inter, sans-serif", "weight": 400, "sizePxAt720x1280": 24, "trackingEm": 0.06, "fillHex": "#E8E8EC" },
  "fontKeyword": { "family": "Playfair Display, Georgia, serif", "style": "italic", "weight": 700, "sizePxAt720x1280": 54, "fillHex": "#FFFFFF" },
  "accentColorHex": "#FFD84A",
  "contrastMinRatio": 4.5,
  "autoClearPauseThresholdSec": 0.9,
  "autoClearTailSec": 0.45
}
```

---

## 3. Hard Placement Overrides
- **Never** cross eyes or mouth.
- On center-screen letters, notebooks, or macro props, nudge `studio_bold_center` from `52%` down to **`79%`** for the exact duration of that insert.
- On `PART 2` / ending cliffhanger cards, clear spoken captions `0.45–0.53 s` after the last spoken syllable ends.
