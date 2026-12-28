# Visual Quality Layer (`references/visual-quality-layer.md`)

> Automatically upgrades every place **without the user naming graphics techniques**. Synthesised from `base/09_RULEBOOK/realism_render_checklist.md`, `three_studio/src/realismEngine.ts` (12-point Realism Engine), `codewithnishant-git/any-idea` (level-by-level ladder method), `Leonxlnx/cook` (still-compare-fix loop), `majidmanzarpour/threejs-game-skills`, and `gokayfem/shader-skills`.

## 1. The Per-Place Technique Ladder Method
For every place, pick **3–6 techniques** that serve the story (clean beats busy; stop around Level 6):
1. Build **Level 0** first: flat colours, simple layout, full motion working end-to-end.
2. Add **ONE** named technique per level (`if (level >= N)`).
3. Shoot before/after stills with `scripts/shoot.py --pair` and run `--same` once at Level 0 and once at the final level to confirm SHA-256 determinism.
4. Inspect the side-by-side image and keep the level **only if** it visibly improves readability, depth, or mood against the quality bar (`brightness 0.27–0.55`, `saturation 0.45–0.75`).
5. Save a full progression strip (`shoot.py --strip`) in the episode folder.

## 2. Per-Engine Implementation Matrix

| Layer | `code` (Three.js + Remotion `STUDIO_ROOT`) | `studio` (Roblox Studio MCP) | `blender` (Optional Cycles/EEVEE) |
|---|---|---|---|
| **Light** | Key + fill + hero rim + HDRI IBL (`public/v2/hdr/*.hdr`) + soft shadow maps; warm window practicals (`enableBuildingWindowGlow`) | Future lighting technology, one mood sun/moon light, warm `PointLight`/`SpotLight` practicals, hero rim | HDRI world + motivated `AREA` practicals (`visible_glossy = False` on softboxes) + rim light |
| **Materials** | 2K PBR (`loadPbrPackV3` + `makePhysicalSurfaceMat`): explicit `wet_puddle`, `shiny_gloss`, `satin`, `dull_matte`; low metalness + slight roughness noise on plastic | `SmoothPlastic` with crisp bevels, `WoodPlanks`/`Concrete`/`Brick`, subtle roughness variance | Principled BSDF PBR plastic (low metalness, subtle procedural roughness noise) |
| **Atmosphere** | Visible sky dome + `createHorizonCloudLayer` (never blurred PMREM backgrounds!), subtle depth haze, `createVolumetricGoldenHourRig` | `Atmosphere` (`Density`/`Haze`), `SunRaysEffect`, height fog | World volume scatter (very light), depth haze |
| **Colour** | ACES tone mapping, LUT grade per act, conservative selective bloom (`createRealismComposer`, threshold **`1.42`**), `enhanceCharacterHarmony` (warm non-grey skin) | `ColorCorrectionEffect` + `BloomEffect` (low intensity so whites don't clip) | `AgX - Medium High Contrast` (VFX emission `3.6–5.8`), Fog Glow threshold `1.5`, strength `0.42` |
| **Camera** | Player-camera look, moving most frames, eased dolly/crane/whip | `Scriptable` camera, smooth `CFrame` interpolation on word cues | Eased camera curves, wide vertical FOV for 9:16 |
| **Depth of Field** | **OFF** on characters; subtle `BokehPass` only on prop inserts | OFF on characters; shallow DoF only on inserts | OFF on characters; inserts only |
| **Motion** | Spring physics, anticipation & overshoot, IK foot planting, no sliding | Motor6D / classic joints (`AvatarJointUpgrade = Disabled`), eased poses | Pose-to-pose holds + overshoot, no default loops |
| **Physics & VFX** *(story beats only)* | Particles, raymarched smoke, blackbody fire, rigid-body debris, displaced cliffs (`createDisplacedMountainRidge`), planar water (`createPlanarReflectiveWater`) | `ParticleEmitter`, `Beam`, rigid debris on impact only | Rigid-body shards, cloth capes/scarves, smoke/fire only on story beats |
| **Motion Blur** | Light, fast whip-pans only (OFF on tight dialogue) | OFF on dialogue | Light shutter only on fast moves |

## 3. 12-Point Realism Engine Checklist (`studio/src/realismEngine.ts`)
1. Visible clouds (`applyCloudSkyToScene` + `createHorizonCloudLayer`)
2. Non-greyish vibrant character harmony (`enhanceCharacterHarmony`)
3. 2K PBR textures + explicit `SurfaceFinish`
4. Motivated practical light sources + shadows
5. Soft atmospheric depth / golden-hour volume
6. Displaced craggy cliffs/hills (`createDisplacedMountainRidge`)
7. Alpha-cutout foliage (`upgradeAlphaCutFoliage`)
8. GPU-instanced nature scatter (`createInstancedNatureScatter`)
9. Translucent flowers (`applyFlowerSSS`)
10. Planar reflective water (`createPlanarReflectiveWater`)
11. Conservative emissive + selective bloom (`threshold ~1.42`)
12. Stylized memory ghosts & impact-only shake (`sampleImpactShake`)

## Phase 4.5 — Profile B `"prestige-drama"` Look, Lens, Fabrics & VFX Stack
- **AO + Postprocessing (`prestigeLookPass.ts`):** `n8ao` (CC0) ambient occlusion + `pmndrs/postprocessing` (Zlib) chain: soft highlight roll-off tone mapping, vignette, fine film grain, lamp/neon selective bloom, and **6 colour-world LUT presets**: `warm_gold_arena`, `cold_blue_night`, `grey_blue_rain`, `pink_neon_diner`, `purple_orange_dusk`, `red_neon_cage`.
- **Lens:** Bokeh `DepthOfFieldEffect` on close-ups focused on the nearest eye with round background highlights; rack-focus interpolation on reveals; motion blur (`@remotion/motion-blur`) on punches/fast moves.
- **Hero-shot path tracing (opt-in):** `three-gpu-pathtracer` wrapper (`PRESTIGE_PATHTRACE_ENABLED: false` default) for holds `>= 2 s`, falling back automatically to the raster look if frame render time exceeds `PATHTRACE_FRAME_BUDGET_MS`.
- **4K hero close-up fabrics (`heroMaterials.ts`):** High-res procedural knit/denim/leather/satin finishes for shots tighter than MCU — sheen on knit, clearcoat on leather, stitched/laced glove & shoe geometry.
- **Beat-only VFX (`prestigeVfx.ts`):** Arena dust motes in volumetric light shafts, rain streaks with splash rings & wet reflections, snow flurries, animated tear streaks.
