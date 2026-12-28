# Physics Rules

## Master Simulation & Physical Continuity Rules (Blender 5.3+ Cycles)
1. **Render & Engine Standard:** Fast Three.js + Remotion WebGL (`--gl=angle`, `720x1280`, `30 fps`, H.264 `yuv420p`, `sunset.hdr` / `snow.hdr` / `rain.hdr` / `night.hdr` IBL lighting) backed by custom Blender-built GLB cast & hero sets (`ROBLOX ANIMATION STUDIO/three_studio/`), or Blender 5.3+ Cycles `METAL` GPU when requested.
2. **Gravity & World Scale:** All physical objects respond cleanly to downward gravity and match ~`2.35m` R15 character scale — objects never float unintentionally, props sit cleanly on supporting bench/table planes, and extra handheld props hide automatically when close-ups would cause clipping.
3. **Zero Character / Prop Intersection:** Never overlap characters or walk through bodies, umbrellas, benches, or walls. Enforce separate one-way Z lanes (`>= 1.5m Z` and `>= 8m X` spacing) for all walking crowds and `>= 1.5m–2.0m` clearance around the MC's running path. Check imported GLB prop axes (`e.g. prop_bench.glb rotated -PI/2`) so actors sit cleanly ON seats facing the camera.
4. **Momentum & Mass:** Apply believable acceleration/deceleration and mass scaling so heavy furniture/vehicles feel weighty while letters, glasses, and cups react nimbly.
5. **Character Impacts:** Detect collision -> apply force along impact direction -> trigger reaction animation (`hit_recoil` / `step_back_startled`) -> lose balance or fall naturally -> recover smoothly. Minor hits must never launch characters unrealistically across a set.
6. **Falling:** Use loss of balance, natural body rotation, gravity, ground collision, and grounded resting pose (`slow_fall_knees`, `backward_collapse`, `forward_collapse`, `side_fall`).
7. **Object Interactions:** Pushing, pulling, dropping, opening doors, and throwing must obey believable grip contact (`attach_prop_to_character`) and physics release timing.
8. **Destruction & Debris:** Fractures, impacts, and broken glass/wood must obey weighted debris trajectories with `PASSIVE` ground bounce — zero floating shards or gratuitous destruction.
9. **Secondary Effects & Cloth/Water:** Window curtains, scarves, capes, and banners use `CLOTH` + `WIND`/`TURBULENCE` with pinned top/collar vertex groups. Rain, `IOR 1.333` crying tears, puddle splashes, dust, smoke, sparks, fire, and debris must follow air drag and floor/wall collisions.
10. **Supernatural Abilities (`04_SKILLS_AND_VFX/`):** Magic/VFX abilities may override standard movement only within consistent power rules (e.g., Teleportation shifts location cleanly while Lightning/Energy impacts still exert shockwave forces on nearby objects).
11. **Simulation Stability:** Bake and inspect physics caches cleanly with proper collision margin shapes (`CONVEX_HULL` / `BOX` / `MESH`) so sims never explode or jitter.
12. **Shot-to-Shot Continuity:** Physical states (broken objects, open doors, wet puddles, fallen bodies, held props) persist across connected shots and never randomly reset.

## Completed Stage 4 VFX Library (`studio/vfx_library.py`)
- **Compositor Bloom:** `setup_vfx_compositor(scene, threshold=1.5, size=7, strength=0.42)` enables Blender 5.3 `scene.compositing_node_group` with `CompositorNodeGlare` (`Type = "Fog Glow"`).
- **AgX Color Saturation Rule:** Keep procedural VFX emission `Strength` in the `3.6–5.8` range under `AgX - Medium High Contrast` (values `14–22` clip to pure white and wash out core-to-edge gradients). Set stage `AREA` softboxes to `visible_glossy = False` so dark reflective floors mirror VFX glow cleanly.
- **Themes (`VFX_THEMES`):** `fire`, `orange`, `blue`, `cyan`, `purple`, `crimson`, `gold`, `white`, `ice`.
- **Reusable Procedural Shaders:** `mat_vfx_flame`, `mat_vfx_plasma`, `mat_vfx_ice_crystal`, `mat_vfx_hex_shield`.
- **6 Modular VFX Spawners & Packs (`04_SKILLS_AND_VFX/`):**
  - **Fire** (`spawn_fire_vfx`): `fire_vfx.blend` / `fire_vfx_sheet.png` — Hand Flame, Fireball & Sparks, Flame Slash Arc, Ground Flame Pillar & Ring, Body Aura.
  - **Lightning** (`spawn_lightning_vfx`): `lightning_vfx.blend` / `lightning_vfx_sheet.png` — Hand Charge, Electric Orb & Arcs, Directed Bolt, Electric Shockwave & Pillars, Overload Aura.
  - **Ice** (`spawn_ice_vfx`): `ice_vfx.blend` / `ice_vfx_sheet.png` — Hand Frost, Ice Shard Projectile, Ground Spikes, Frost Barrier Dome, Blizzard Aura.
  - **Energy Blast** (`spawn_energy_vfx`): `energy_blast_vfx.blend` / `energy_blast_vfx_sheet.png` — Charge Orb, Energy Beam, Spiral Beam, Radial Burst + Floating Debris.
  - **Teleportation** (`spawn_teleport_vfx`): `teleportation_vfx.blend` / `teleportation_vfx_sheet.png` — Teleport Charge Rings, Portal Vortex, Cube Dissolve Vanish, Blink Streak, Arrival Shockwave.
  - **Shields** (`spawn_shield_vfx`): `shields_vfx.blend` / `shields_vfx_sheet.png` — Small Hex Hand Shield, Large Curved Wall, Full-Body Bubble Shield, Ground Dome Shield, Impact Block Shockwave.
  - **Snow (`04_SKILLS_AND_VFX/Snow/`, `spawn_snow_vfx`):** `snow_vfx.blend` / `snow_vfx_sheet.png` — Layered Far / Mid / Near depth snow particles (`crystal_flake`, `fluffy_chunk`, `wind_streak`) w/ translucent AgX glow.
- **Combined Battle Showcase:** `vfx_battle_showcase.blend` / `vfx_battle_showcase.png` + H.264 loopable `vfx_motion_preview.mp4`.
