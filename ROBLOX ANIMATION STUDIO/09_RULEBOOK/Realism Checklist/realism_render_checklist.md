# 12-Point Realism & Render Checklist (`09_RULEBOOK` — Mandatory from Reel 003+)

> **Approved Visual Standard:** Calibrated to `08_RENDERED_VIDEOS/Drafts/Demo_V3_Sunset_World.mp4` (`src/ShowcaseV3Composition.tsx` + `src/realismEngine.ts`). Every reel from `Video 003` onward must match this visual fidelity (`clouds visible, non-greyish cast in warm light, wet/shiny/dull PBR materials, bokeh motes, bloom threshold ~1.42, displaced cliffs, alpha-cut foliage, instanced grass/SSS flowers, and planar water reflections`).

Every future reel (`07_PROJECTS/Video 003+`) built in `three_studio` MUST import `src/realismEngine.ts` and pass ALL 12 items below before rendering final MP4:

1. **Visible Sky Clouds (`Day`, `Sunset`, `Rain`, `Night`):**
   - Never put blurred `PMREM` textures on `scene.background`.
   - Use `loadSkyPresetHDR` + `applyCloudSkyToScene` with balanced `bgIntensity: 0.56..0.72` (below HDR bloom threshold `1.42`) and `skyYawRad` aimed so crisp clouds appear directly behind the camera sightline.
   - Pair outdoor scenes with `createHorizonCloudLayer` (`seamless 360° BackSide procedural cumulus shader`) when extra sunlit cloud structure is needed in narrow `9:16` horizon views.
   - Available presets in `public/v2/hdr/` (see `02_ENVIRONMENTS/_ASSETS/01_HDRI_Skies/sky_catalog_sheet.jpg`):
     - Day Puffy Clouds: `day_quarry` (best 3D cumulus), `day_furry`, `day_kloetzle`
     - Sunset / Golden Hour: `sunset_fire` (pink-gold rays), `sunset_safari`, `sunset_glasshouse`
     - Storm / Rain: `rain_seal`, `rain_castel`
     - Winter / Snow: `snow_horn`, `snow_field`
     - Night Stars: `night_stars`, `night_trees`

2. **Non-Greyish Rich Character Color Harmony:**
   - Every character spawned via `spawnV2Actor` automatically runs `enhanceBlenderCastTextures` + `enhanceCharacterHarmony` (`HSL saturation boost`, low cold sky wash `envMapIntensity: 0.38..0.55`, warm peach skin sheen, matte ribbed fabrics `roughness 0.82 + sheen 0.42`, specular hair sheen).
   - Match directional key & hemisphere fill (`warm golden sun + cool deep shadow fill`) so characters blend organically into world lighting without turning chalky grey.

3. **Full PBR Textures Everywhere (`13` Converted 2K Packs in `public/v2/tex/`):**
   - Load `_diff.jpg`, `_nor.png`, `_rough.jpg` (and `_disp.png` where displaced) via `loadPbrPackV3`.
   - Packs available: `asphalt`, `brick`, `cobblestone`, `cobble_floor`, `grass`, `mud_forest`, `old_stone`, `plaster`, `rock`, `sand`, `snow`, `wood_floor`, `wood_planks`.

4. **Physical Wet / Shiny / Satin / Dull Surface Shading:**
   - Apply `makePhysicalSurfaceMat(pbr, finish)` across all sets:
     - `wet_puddle`: `roughness 0.14`, `clearcoat 0.94`, `clearcoatRoughness 0.06` (rain asphalt, wet docks, riverside roads)
     - `shiny_gloss`: `roughness 0.22`, `clearcoat 0.72` (cars, school bus, glazed tile)
     - `satin`: `roughness 0.46`, `clearcoat 0.18` (painted metal, wood rails)
     - `dull_matte`: `roughness 0.90`, `clearcoat 0.0`, `normalScale 1.25` (brick, cobblestone, stone walls, dirt, craggy mountains)

5. **Warm Sun & Practical Building Light + Crisp Highlights & Shadows:**
   - Warm low-angle golden directional sun (`#ffa454`–`#ffd098`, `2048×2048` `PCFShadowMap`) for sculpted highlights and shadows.
   - Use `enableBuildingWindowGlow` on shops, houses, classrooms, and streetlamps so warm amber light shines OUT of windows & globes onto nearby characters and sidewalks.

6. **Atmospheric Distance Fog:**
   - Always set horizon-matched `THREE.FogExp2` (`#e49d6a` golden hour `0.0022–0.0032`, `#566678` rain, `#101826` night) to separate foreground, midground, and mountain horizon cleanly.

7. **Volumetric Golden-Hour Light Shafts & Dust Motes:**
   - Add `createVolumetricGoldenHourRig(sunPos, targetPos)` on warm/sunlit outdoor and windowed indoor scenes (`opacity: 0.06..0.10`, additive shafts + drifting backlit dust motes).

8. **Vertex-Displaced Craggy Mountains & Cliffs:**
   - Never use smooth spheres or clay blobs for mountains/cliffs.
   - Use `createDisplacedMountainRidge(rockPbr, ...)` for subdivided multi-octave ridged fBm terrain with Poly Haven `rock` PBR normals and matte crevices.

9. **Alpha-Cutout Foliage (`alphaTest`, `DoubleSide`):**
   - Run `upgradeAlphaCutFoliage` on all trees, bushes, and branches (`bush_alpha.glb`, `prop_tree_a/b/c.glb`) so leaf clusters show serrated edges and sky light perforations instead of solid blobs.

10. **GPU Instancing (`THREE.InstancedMesh`):**
    - Use `createInstancedNatureScatter` for all repetitive grass tufts (`grass_tufts.glb`), wildflowers (`foliage_pack_v2.glb`), ferns, stones, and treeline belts, animating wind sway via `updateWind(t)`.

11. **Subsurface Scattering (SSS) on Flowers:**
    - Apply `applyFlowerSSS` to flower templates (`Flowers_01..04`) so petals exhibit translucent backlit sunlight scatter compatible with instancing and water reflections.

12. **Real-Time Planar Water Reflections + Emissive Bloom (`EffectComposer`):**
    - Use `createPlanarReflectiveWater` (`Reflector` + animated normal ripple sheen) on rivers, lakes, pools, and wet plaza basins so sky clouds, mountains, bridges, buildings, and cast reflect sharply.
    - Render all new scenes through `createRealismComposer` (`EffectComposer -> RenderPass -> UnrealBloomPass(threshold: 1.42) -> OutputPass`) so emissive lamps, windows, headlights, sun highlights, and VFX glow without washing out the sky or faces.

13. **Shallow Depth-of-Field (`BokehPass`) & Impact Camera Feel:**
    - Use `composer.setDepthOfField(focusDist, aperture, maxblur)` on dramatic hero close-ups, ECU clue inserts, and packed crowd scenes (`maxblur: 0.004–0.012`) to separate foreground framing and blurred crowd bokeh cleanly from the lead character.
    - Add physical impact recoil (`cameraImpactShake`) only on real hits, crashes, or thunder/drops.

14. **Expressive Animated 2D Gaze, Brows, Blinks & Injury/Sweat Overlays:**
    - Pass `FaceCinemaOpts` (`lookX, lookY, browMode, eyelidDroop, bruiseLevel, flushLevel`) to `updateBlenderHDFace` so eyes glance toward targets/props, eyebrows arch or furrow cleanly with each micro-beat, and bruises/tears/sweat appear directly on characters when the script calls for injury or grief.

15. **Tactile Clothing Fabrics & Lived-In Interior Clutter:**
    - Never leave walls, tables, or sweaters flat plastic: dress hero interiors with Poly Haven PBR fabrics (`knit`, `leather`, `denim`, `carpet`) + human props (framed portraits, wall posters, mugs, plates, lamps, cardboard boxes, paperwork).

16. **Deterministic Rapier 3D Physics & Spring Secondary Motion (`src/physicsRig.ts`):**
    - Pre-bake falling props, knockdowns, stacked clutter, and rigid collisions via `createRapierTimelineBake` (`@dimforge/rapier3d-compat`), and drive natural hair-bang sway, breathing, and hit follow-through with `SpringSecondarySolver`.
