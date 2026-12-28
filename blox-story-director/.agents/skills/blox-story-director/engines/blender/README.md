# Blender Engine (`engines/blender/` — Optional)

Optional high-detail render route using Blender 4.2+ / 5.3+ (Cycles/EEVEE), building on our foundation's `blender-studio/studio/` scripts (`sets_town.py`, `char_r15.py`, `test_stage1.py`, `test_town_env.py`) plus verified research patterns (`CocajolaOffical/town-story-engine`, `Harishisonline/rblx-animates-skill`, `Stupi9/snx-style-skills`, `EL4CTEO/blender-skills`, `dillydog580/animate-roblox-characters`).

## Key Rules
- **Path parameterization:** Always resolve asset directories from `STUDIO_ROOT` / `ASSETS_ROOT` — never hard-code personal home paths.
- **Lighting & AgX:** Use `AgX - Medium High Contrast`, keep VFX emission `3.6–5.8` (values `14–22` clip pure white), enable Fog Glow compositor glare (`threshold=1.5`, `size=7`, `strength=0.42`), set stage `AREA` softboxes to `visible_glossy = False`.
- **Sky dome trap:** Colour sky domes by `Geometry > Incoming` (flipped) or World shader — never the dome's own inward-flipped normal.
- **3D intersection check (`Stupi9`):** Block final renders until BVH overlap check finds `0` unallowed crossings `> 3.5 cm` and the red-circle hit sheet is inspected.
- **Face & prop audit:** Visually inspect every expression texture and readable clock/sign/calendar before rendering.
- **Rigs:** Use authentic R6/R15 Roblox proportions with rigid chamfered block hands (`dillydog580` guidelines).

See [studio_bridge.md](studio_bridge.md) for pipeline integration.

## Optional Prestige Final Pass (`final_pass.md`)
See [final_pass.md](final_pass.md) for optional glTF export → external `mcp-for-blender` (GPL-3.0, off by default via `BLENDER_FINAL_PASS_ENABLED: false`) Cycles/EEVEE render + `blender-wiggle-2` hair pass.
