# Visual Effects & Realism Standards

Synthesizes measured and battle-tested VFX rules from `REF_01`–`REF_09`, `realism_render_checklist.md`, `physics_rules.md`, `04_SKILLS_AND_VFX/references/sheet_04_energy_blast.jpg`, and `three_studio`.

---

## 1. Selective HDR Bloom & Emissive Discipline

- **Three.js / Remotion (`EffectComposer`):** `UnrealBloomPass` with **`threshold: 1.42–1.85`**, `strength: 0.13–0.28`, `radius: 0.30`. Keep HDR sky backgrounds **below** bloom threshold (`bgIntensity: 0.56–0.72`) so clouds and white shirts never wash out.
- **Blender 5.3+ Cycles (`AgX`):** `CompositorNodeGlare` (`Fog Glow`, `threshold: 1.5`, `size: 7`, `strength: 0.42`). Keep procedural VFX emission strength inside **`3.6–5.8`** (`14–22` clips to flat white and destroys color gradients).
- **Glossy floor reflections:** On dark stages, set overhead `AREA` softboxes to `visible_glossy = False` so floors mirror VFX glow cleanly instead of rectangular white cards.

---

## 2. Depth of Field (`BokehPass` / Physical Lens)

| Shot Context | Aperture / F-Stop | `dofMaxBlur` (Three.js) | Rule |
|---|---|---|---|
| Wide establishing / crowds | Sharp (`f/8–f/11`) | `0.000–0.001` | Keep environmental world details & skyline readable |
| Medium dialogue | Subtle (`f/4.0–f/5.6`) | `0.0014–0.0028` | Slight separation from background props |
| Dramatic close-up / ECU | Shallow (`f/2.8–f/3.5`) | `0.0036–0.0080` | Isolate hero face against bokeh lights (`REF_09` ring lights) |
| Packed crowd isolation | Very shallow (`f/2.0–f/2.8`) | `0.006–0.012` | Blur foreground/background extras without blurring hero eyes |

---

## 3. Motion Blur & Camera Shake

- **Impact-only camera shake:** Trigger `sampleImpactShake` ONLY on physical impacts, explosions, crashes, punches, slams, or thunder (`0.18–0.45 s` exponential decay). Never shake continuously on routine dialogue (`3am-door-r2` lesson).
- **Close-up sharpness guard:** Always set **`motionBlur: "off"`** on tight `< 1.0 s` reaction/dialogue close-ups and `shake` beats where facial expression is the punchline (`confession-booth` R3 lesson). Directional motion blur smears eyes and brows.
- **Hook-open directional blur:** Brief `0.25–0.45 s` motion blur opening (`REF_01`, `REF_02`, `REF_05`) works well for kinetic cold-opens when landing cleanly into a sharp hero frame.

---

## 4. Atmospheric & Elemental VFX

| Effect | Key Rule | Failure Mode to Avoid |
|---|---|---|
| **Rain & Time Freeze** | Oversized translucent streaks fall fast -> snap to spherical droplets at freeze cue; omit foreground droplets near lens | Invisible rain or blobs clipping the camera |
| **Volumetric Golden Hour** | Additive shafts (`opacity: 0.06–0.10`) + backlit floating dust motes aligned to low sun vector | Harsh unmotivated orange streaks across interior ceilings |
| **Snow Layers** | 3-depth parallax (`far`, `mid`, `near`) crystal flakes + soft wind streaks | Flat white noise overlay washing out contrast |
| **Energy Blasts / Powers** | 5-part modular stack: Charge Orb -> Ring -> Trail/Beam -> Shockwave -> Floating Debris (`sheet_04_energy_blast.jpg`) | Single glowing sphere with zero recoil or ground fracture |
| **Teleport / Invisibility** | Opacity fade (`1.0 -> 0.0` or cube-dissolve scatter) + brief arrival ring/streak | Half-transparent stuck character or pop without motion cue |
| **Smoke / Steam** | Localized billowing puffs around impacts, monsters, or fires | Room-sized steam clouds turning small interiors into flat grey fog |
| **Memory Flashback** | Golden luminous ghost aura (`REF_01`) or desaturated high-contrast monochrome | Confusing present-day timeline with flashback |
| **Clouds & Horizon** | Visible HDR sky dome clouds (`day_quarry`, `sunset_fire`, `rain_seal`, `night_stars`) + `360°` terrain border | Blurred PMREM sky or empty void horizon |

---

## 5. PBR Surface Finish & Realism Checklist (3D Edits)

- **`wet_puddle`:** `roughness 0.14`, `clearcoat 0.94`, `clearcoatRoughness 0.06` (rain asphalt, wet docks).
- **`shiny_gloss`:** `roughness 0.22`, `clearcoat 0.72` (vehicles, glazed tiles, boxing gloves leather sheen).
- **`satin`:** `roughness 0.46`, `clearcoat 0.18` (painted metal, wood rails).
- **`dull_matte`:** `roughness 0.90`, `clearcoat 0.0`, `normalScale 1.25` (brick, concrete, stone, soil, craggy cliffs).
- **Alpha-cutout foliage** (`alphaTest`, `DoubleSide`), **GPU-instanced grass/flowers**, **SSS flowers**, and **planar water reflections** (`Reflector`) are mandatory on realistic outdoor sets.
- **Persistent eye consistency:** Never flash solid-black `hollowShock` eyes against white-sclera eyes unless the character is permanently possessed.
- **Overlay textures (Profile C / finishing):** Subtle film grain, dust specks, paper crease textures, halftone dot waves, and light sweeps (`[USER_ASSETS]/plug ins/`).
