# Motion Graphics & Editorial Compositing

Rules for graphic elements, UI callouts, collages, cards, and layered motion derived from `REF_10`–`REF_26` (editorial/kinetic references), `REF_08`–`REF_09` (Roblox series graphics), `engagement-loop.md`, and the studio's DaVinci Resolve plugin archive.

---

## 1. Visual Graphic Archetypes Observed

| Archetype | Observed In | Function | Timing & Motion `[ESTIMATED]` |
|---|---|---|---|
| **Series Title / Part Pill** | `REF_08` (`PART 1`), `REF_09` (`PART 2`) | Series branding & cliffhanger retention | Enter `0.18 s` `easeOut` pop (`scale 0.85 -> 1.0`); hold `1.5–2.5 s` |
| **Diegetic Signs & Handheld Notes** | `REF_08`, `engagement-loop.md` | Carry facts/punchlines silently | Framed in upper `58%` of `9:16` so captions never overlap text |
| **Stat Badges & Counters** | `engagement-loop.md`, `REF_14` (`$100,000`) | Quantify growth, strength, money, or comments | Tick/count up over `0.6–1.2 s` (`easeOut`), bump scale `1.0 -> 1.15 -> 1.0` on target |
| **Character Name Tags** | `playbook.md` §10 | Introduce recurring characters quickly | Slide/fade `0.25 s`, hold `1.4–2.0 s`, auto-exit before scene cut |
| **Cutout Outline Highlight** | `REF_10` (`3.7 s` yellow contour stroke) | Separate subject from photo/B-roll background | Stroke draw-on `0.25–0.45 s` (`cinematicEase`), subtle drop shadow |
| **Solid-Color Chapter / Text Card** | `REF_20` (`3.7 s`, `18.3 s` deep burgundy card) | Reset viewer attention between talking-head segments | Hard cut in, crisp tracked caps (`FOR EXAMPLE`), `0.8–1.8 s` hold |
| **Grid Photo / Polaroid Collage** | `REF_15` (`39.8 s` green grid), `REF_23` (`20.0–22.5 s` frames) | Visualize memories, comparisons, or proof montages | Staggered tile arrival `0.06–0.10 s` apart (`easeOut`), gentle `1.0 -> 1.04` drift |
| **Sticky Notes / Editorial Labels** | `REF_23` (`12.5 s` Attention / Connection / Trust) | Break abstract concepts into 3 visual tokens | Pop sequentially synced to each spoken word (`pop_soft` / `click`) |
| **Black-Bar Highlight Text** | `REF_26` (`company`), `REF_20` (`really cool`) | Anchor stressed keyword over busy footage | Mask/wipe horizontal bar `0.15–0.22 s` behind white/inverted type |
| **Minimal UI Prompt / Toast** | `REF_10` (`HOW` toast), `REF_23` (finder window) | Modern social/app storytelling cue | Slide-up `8–18 px` + opacity `0 -> 1` in `0.16–0.22 s` |

---

## 2. Layer Hierarchy (Bottom to Top)

1. **Layer 0:** Background environment / solid editorial plate / blurred A-roll texture.
2. **Layer 1:** Main 3D scene / A-roll subject / B-roll footage.
3. **Layer 2:** Atmospheric depth / grain / subtle vignette / shadow catchers.
4. **Layer 3:** Subject cutouts, framed photos, props, particles, diegetic signs.
5. **Layer 4:** Motion-graphic UI overlays (stat badges, counters, sticky notes, highlight bars).
6. **Layer 5:** Subtitles / kinetic captions (never blocked by Layers 0–4).
7. **Layer 6:** Master color grade, selective bloom, subtle film grain, ending black card (`PART 2`).

---

## 3. Easing, Scale & Rotation Restraint

- **Entrances:** `easeOut` or `smootherstep` (`0.14–0.28 s`). Fast snap, soft landing.
- **Exits:** `easeIn` (`0.10–0.18 s`) or clean hard cut aligned to the next shot cut.
- **Idle drift:** Max scale creep `1.0 -> 1.05` over `1.5–3.0 s` (`linear` or `gentleDrift`).
- **Rotation bounds:** Keep paper/polaroid tilt within `±2° to ±7°`; never spin text randomly.
- **Motion hierarchy:** Only **one** hero graphic animates aggressively per frame; secondary badges remain calm or drift subtly.
- **Plugin workflow note:** When executing Profile C in DaVinci Resolve, reusable packs catalogued in `[USER_ASSETS]/plug ins/` (`Title Bundle`, `Grid Reveal`, `Carousel`, `Light Sweep`, `Depth Map`, `Paper Texture`, `Click FX`) map directly to these archetypes.
