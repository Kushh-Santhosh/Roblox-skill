# Color Grading & Lighting Mood Guide

Empirical luminance, saturation, and warmth (`R - B`) benchmarks extracted from `[MEASURED]` frame analysis of `REF_01`–`REF_26`, plus studio color-harmony rules.

---

## 1. Measured Reference Color Telemetry

| Group | Mean Luma (`0–255`) | Mean Sat (`0–255`) | Warmth (`R - B`) | Key Observation |
|---|---|---|---|---|
| **Bright Daylight / Coastal (`REF_01`, `REF_02`, `REF_08`)** | `137.5 – 159.9` | `53.8 – 103.9` | `+2.6 to +17.1` | High legibility; vivid characters pop over textured sets |
| **Warm Golden Hour / Superpower (`REF_05`)** | `122.1` | `76.4` | `+22.5` | Crisp sunlit amber interior/exterior warmth |
| **Cool / Underwater / Night (`REF_03`, `REF_06`)** | `87.3 – 136.5` | `96.2 – 101.4` | `-11.6 to -24.8` | Noticeable cool blue cast signals mystery/ocean/danger |
| **Vivid Superhero Pop (`REF_04`)** | `106.7` | `154.6` | `+3.6` | Saturated primaries & glowing energy accents |
| **Cinematic Prestige Boxing (`REF_09`)** | `112.0` | `144.1` | **`+42.0`** | Deep warm arena tungsten + rich leather/skin tones |
| **Editorial Talking-Head (`REF_10`, `12`–`25` excl. showcase frames)** | `68.4 – 161.1` | `43.4 – 104.2` | `-5.7 to +44.1` | Warm skin key (`+14 to +30`) or moody dark contrast (`luma 68–96`) |

*(Note: `REF_11` and `REF_26` are split-card presentation videos on bright off-white canvases (`luma 188–192`, `sat 24–33`); excluded from editorial scene color averages so they do not skew grade targets.)*

---

## 2. Six Reusable Scene Mood Palettes

| Mood Token | Sky / Fog Tint | Key Light / Exposure | Warmth Bias | When to Use |
|---|---|---|---|---|
| `daylight` | Clear azure / cumulus `#b8d8ff` · fog `#c9dcf2` | Sun `#fff0d4`, `exposure 1.04–1.10` | `+5 to +14` | Normal world intro, school, comedy |
| `golden_hour` | Warm pink-amber HDR · fog `#e49d6a` (`0.0022–0.0032`) | Low sun `#ffa454–#ffd098`, `exposure 1.02–1.08` | `+20 to +38` | Heroic hooks, reunions, nostalgic endings |
| `overcast_rain` | Storm grey-blue · fog `#566678` | Soft sky `#a9b9cb`, wet specular puddles | `-8 to -18` | Sadness, grief, funerals, betrayals |
| `midnight_cool_blue` | Deep navy `#182848` · fog `#0b1326` | Moon `#c8dcff` + warm practical lamps, `exposure 0.80–0.92` | `-12 to -26` | Horror, 3 AM mystery, sneaking *(never warm orange sunset!)* |
| `danger_red` | Crimson haze `#4a0f16` | High-contrast key + red rim | `+35 to +55` | Monster attacks, alarms, villain rage |
| `memory_gold` / `memory_monochrome` | Soft amber halo OR desaturated B&W | Low saturation (`0.15`) or golden rim (`#ffcf70`) | `+28` / `0` | Flashbacks, "as it turns out", afterlife memories |

---

## 3. Character-to-World Harmony (Anti-Greyish Rule)

Derived from creator feedback & `realism_render_checklist.md`:
1. **Never let cold sky wash turn skin chalky grey:** Keep `envMapIntensity` low (`0.38–0.55`) on character skin/clothes, boost base HSL saturation mildly, and pair warm golden key with cooler deep shadow fill.
2. **Hero silhouette separation:** Give every main character one strong signature hue that contrasts cleanly against dominant background walls (e.g., cobalt blue jacket against warm amber wood; cream/gold outfit against slate-blue rain).
3. **Practical light motivation:** Warm glowing window/lamp light must physically motivate highlights on nearby faces and furniture — avoid unmotivated orange streaks floating across ceilings.
4. **Bright-to-Dark Emotional Arc:** Target a measurable luminance/warmth shift across acts (`blocky-studio` target: final third luma `×0.74` of opening third when escalating into climax/twist; or cool rain -> warm hopeful sunset when resolving emotional grief as in `Video 003` & `Video 005`).
5. **DaVinci Resolve Finishing Option:** Match log/Rec.709 footage using `[USER_ASSETS]/LUT + POWERGRADE/` and `WIP Essentials` subtle halation/glow + vignette (`<= 18%` edge darkening) so subtitles remain crisp.
