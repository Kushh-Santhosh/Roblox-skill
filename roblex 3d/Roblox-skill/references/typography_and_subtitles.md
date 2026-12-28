# Typography and Subtitles

Five observed subtitle systems extracted from `REF_01`–`REF_26`, `storytelling_rules.md`, `look.md`, and `ENGINE_GUIDE.md`.

---

## 1. Subtitle System Comparison

| Preset ID | Observed Source | Placement (`Y%` from top) | Case & Chunking | Visual Style | Best For |
|---|---|---|---|---|---|
| `studio_bold_center` | Studio Reels (`Video 003–005`, `ENGINE_GUIDE.md`) | `52%` centered (`translateY(-50%)`); nudge to `79%` ONLY during center-screen prop/letter reveals | `1–2 words`, ALL CAPS | Heavy display sans (`Futura`, `Arial Black`, `Impact`, `fontWeight 900`, `44 px` @ `720×1280`), thick dark stroke + drop shadow, `#FFFFFF` base + `#FFD84A` gold keywords | Profile A stories with expressive environments & fast cuts |
| `natural_lowercase_low` | `REF_01`, `REF_03`, `REF_04`, `REF_06`, `REF_07`, `look.md` | `66–71%` (`baseline 0.709` in `profile.json`) | `1–2 words`, lowercase | Clean bold sans-serif, white fill, crisp dark outline, optional `#FFD84A` yellow keyword highlight | Classic "In this town" Roblox stories keeping upper faces clear |
| `top_anchor_emphasis` | `REF_02`, `REF_05` | `14–22%` upper safe band | `2–4 word` phrase, mixed case w/ KEYWORD in ALL CAPS | White sans-serif w/ tight drop shadow, stressed noun/verb capped (`COMPASS`, `UMBRELLA`, `FIRE`) | Top-heavy compositions or low-frame prop action |
| `prestige_color_shift` | `REF_09` (Boxing cinema) | `84–90%` bottom safe band | `1 word` (occasionally short phrase) | Crisp bold geometric sans, subtle colored outer glow shifting by act: `#FFFFFF` calm -> `#FF3B30` orange-red tension -> `#4B8BFF` cool blue grief/resolution | Profile B dramatic cinematic stories |
| `editorial_mixed_serif` | `REF_10`, `REF_14`, `REF_15`, `REF_20`, `REF_23`, `REF_26` | `46–62%` anchored near lower chest / open negative space | `2–6 words`, 2-tier hierarchy | Small tracked sans lead-in (`Inter` / `Montserrat`, light/regular) paired with oversized high-contrast keyword (`Playfair Display Italic`, `DM Serif Display`, `Antonio`, or `Bebas`/`Anton` bold caps) | Profile C talking-head & motion-graphics hybrids |

---

## 2. Readability & Timing Rules

1. **Zero Face Overlap:** Never place a caption glyph across eyes or mouths. Shift `studio_bold_center` (`52% -> 79%`) on overhead letter/notebook inserts or macro prop reveals.
2. **Safe Margins:** Respect `>= 8%` horizontal side padding (`>= 58 px` @ `720 px` wide) and keep `top >= 10%`, `bottom <= 90%` to avoid platform UI icons on Reels/Shorts/TikTok.
3. **Word-Level Sync:** Trigger each word strictly on its forced-aligned speech start timestamp (tolerance `<= 1` frame at `30 fps`).
4. **Auto-Clear on Silent Pauses:** If silence between spoken word end `wEnd` and next word start `nextStart` exceeds `0.90 s` (`~27` frames at `30 fps`), clear the caption `0.45–0.53 s` (`~14–16` frames) after `wEnd` so frozen words never linger across silent reveals or handwritten signs.
5. **Contrast Guarantee:** Always supply either (a) dark stroke (`3–5 px` @ `720p`) + soft drop shadow, (b) subtle dark pill/highlight bar, or (c) luminance contrast ratio `>= 4.5:1` against background.
6. **Sanitize Punctuation:** Strip stray em-dashes or malformed unicode in subtitle transcripts before rendering; reserve `!` and `?` for genuinely emphatic lines.
7. **Font Pairing Limit (Profile C):** Use max `2` font families per video (e.g., `Inter` + `Playfair Display` OR `Montserrat` + `Anton`). Available OTF/TTF families inventoried in `[USER_ASSETS]/MotionText Pro V1/Fonts/` and `[USER_ASSETS]/plug ins/Title Bundle/`.
8. **Keyword Highlight Budget:** Highlight `1` stressed keyword per phrase (`rule object`, `name`, `number`, `emotional peak`). Highlighting every word eliminates hierarchy.
