# Motion & Graphic Overlay Presets

Timing tokens, easing curves, and layout templates for motion graphics, title cards, cutouts, VFX envelopes, and character secondary motion. Aligns with [references/motion_graphics.md](../references/motion_graphics.md), [references/visual_effects.md](../references/visual_effects.md), and [schemas/animation.schema.json](../schemas/animation.schema.json).

---

## 1. Core Timing Tokens

| Token | Duration (`s`) | Easing | Typical Use |
|---|---|---|---|
| **Snap Pop** | `0.12–0.18` | `easeOut` / `spring_damped` | Icon pop-in, counter increment, badge stamp |
| **Card Slide** | `0.26–0.38` | `smootherstep` | Storyboard split-card, UI prompt, masked cutout |
| **Keyword Punch** | `0.18–0.24` | `easeOut` | Highlighted word scale `0.88 -> 1.04 -> 1.00` |
| **Title Card Hold** | `1.20–2.40` | `cinematicEase` | `PART 1 / PART 2`, chapter label, hook rule card |
| **Dread Reveal Build** | `1.80–3.50` | `easeIn` | Aura swell, darkness creep, ground-crack spread |
| **Settle / Recover** | `0.60–1.20` | `slowSettle` | Post-impact landing, breath settle, hair damping |

---

## 2. Easing Curves & Spring Defaults

| Name (`animation.schema.json`) | Mathematical Feel | Best For |
|---|---|---|
| `spring_damped` | Slight overshoot (`~4–6%`), fast settle (`zeta ~0.78`) | Cutouts, UI badges, pop-in cards (Profile C) |
| `cinematicEase` | Slow start, smooth mid, long graceful settle | Dolly pushes, crane rises, title reveals |
| `slowSettle` | Very gentle tail deceleration | Emotional close-ups, glowing heart reveals, dust settle |
| `smootherstep` | Zero velocity & zero acceleration at endpoints (`6t^5-15t^4+10t^3`) | Framing transitions, UI glides, camera arcs |
| `gentleDrift` | Near-linear soft curve with softened edges | Ambient floating dust, subtle lateral parallax |
| `easeOut` | Immediate burst, clean stop | Impact recoil, teleport flash, punchy word pops |
| `easeIn` | Gathering speed into impact | Pre-crash plunge, riser-matched glow surge |

---

## 3. Ready-to-Use Overlay & VFX Templates

| Template | Layout / Specs | Profile | Audio Pair |
|---|---|---|---|
| **Split-Card Storyboard vs Final** | Bright matte off-white canvas (`luma ~190`, `sat ~28`), side-by-side rounded tiles, thin drop shadow, small top label | C (`REF_11`, `REF_26`) | `whoosh_short` + `pop_soft_in` |
| **Hero Rule Card** | Centered minimal dark-tinted scrim (`rgba(0,0,0,0.45)`), uppercase rule headline + 1 keyword in `#FFD84A` | A / C | `pop_b` / `bell_pop` |
| **Act / Part End Card** | Full dark frame or frozen final silhouette, centered `PART 2` (clean tracked caps), `2.2 s` trailing hold | B (`REF_09`) | Silence or single low boom tail |
| **Subject Cutout + Paper Stroke** | Masked PNG/alpha subject, `4–6 px` crisp white outline, soft drop shadow, subtle `2–4%` drift scale | C | `pop_soft` |
| **Multi-Tile Grid Collage** | `2×2` or `3×2` rounded grid animating tiles staggered by `0.10–0.14 s` | C | Rotating `pop` / `pop_b` / `pop_c` |
| **Power Aura / Glow Burst** | Additive bloom (`threshold 1.42`, soft radius), emissive ramp `0 -> 1.8 -> 0.9`, paired w/ floating particles | A / B | `riser_burst` ending at peak |
| **Ground Crack & Shockwave** | Realistic displaced/cracked mesh geometry (never flat white lines!), dust puff particles, `0.35 s` `impact_shake` | A / B | `hit` / `break` + rumble |
| **Hair Secondary Motion** | Damped spring sway lagging head velocity (`0.08–0.15 s` phase lag); stronger flutter during wind/falling | A / B | None (visual realism layer) |

---

## 4. Clutter Budget
- **Max `1` primary graphic overlay** active simultaneously (plus subtitles).
- Keep `<= 25%` of screen area covered by UI cards in narrative Roblox shots (`Profile A/B`).
- Keep `motionBlur: "off"` on graphic plates and small serif typography so edges remain razor sharp.
