# Optional Blender Final Pass (`engines/blender/final_pass.md`)

**Off by default** (`"BLENDER_FINAL_PASS_ENABLED": false` in `config.json`).

For hero prestige shots needing true ray-traced bounce light, export the staged Three.js scene as glTF and render in Blender Cycles or EEVEE via external tools (**GPL-3.0 tools are used externally only — zero GPL code is copied into this skill**):

1. Export hero scene/shot from `STUDIO_ROOT` to `<EPISODE_DIR>/export/scene.glb`.
2. Connect external **`mcp-for-blender`** (GPL-3.0) to drive Blender Cycles/EEVEE lighting, camera, and `AgX - Medium High Contrast` grade (`VFX emission 3.6–5.8`).
3. Optional hair/loose-cloth jiggle via external **`blender-wiggle-2`** (GPL-3.0) — verify version compatibility with your installed Blender before running.
4. For Studio-route animations, external **`Blender-Animations-Plugin`** (GPL-3.0) bridges Roblox Studio rigs and Blender.
5. Follow the **`unrender`** (MIT) level-by-level matching method: light → materials → camera/lens effects, comparing before/after stills against your reference.
