# Blender Studio Bridge (`engines/blender/studio_bridge.md`)

Connects `blox-story-director` episodes to optional Blender 4.2+/5.3+ rendering without storing `.blend` files inside the skill.

## Workflow
1. Read `STUDIO_ROOT` and `ASSETS_ROOT` from `config.json`.
2. Reuse `base/roblex 3d/blender-studio/studio/` (`sets_town.py`, `char_r15.py`) by copying into `<STUDIO_ROOT>/blender/` (outside the skill).
3. Author scene script reading `<EPISODE_DIR>/cast.json`, `world.json`, and `plan.json`.
4. Render Level 0 → N stills via `scripts/shoot.py` and verify zero intersections (`> 3.5 cm`).
5. Render final frames to `<EPISODE_DIR>/frames/`, then encode with `ffmpeg` and mix audio with `scripts/mix.sh` honoring `audioPolicy` (default `sfx_only`).
