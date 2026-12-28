# Code Engine (`engines/code/` — Default)

Runs our upgraded `three_studio` engine (**Three.js + Remotion + Rapier 60 Hz**, Phases 1–6E) from a gitignored working copy at `STUDIO_ROOT` (`./studio`). **Never** run from `base/` or copy GLBs/HDRs/MP4s into this skill.

## Setup (Once per Machine)
1. Copy `base/ROBLOX ANIMATION STUDIO/three_studio` into `./studio` (outside this skill, gitignored) using `scripts/bootstrap_studio.sh`.
2. Replace any legacy personal paths inside `studio/` with `STUDIO_ROOT` / system `ffmpeg` / `CHROME_PATH`.
3. Install pinned dependencies inside `studio/`:
   - `dependencies`: `@dimforge/rapier3d-compat@0.12.0`, `@remotion/cli@4.0.545`, `remotion@4.0.545`, `react@19.3.1`, `react-dom@19.3.1`, `three@0.187.0`, `tsx@^4.23.15`, `zod@^3.25.76`
   - `devDependencies`: `@types/react@19.3.0`, `@types/three@0.187.0`, `typescript@5.9.3`
4. Create `studio/.venv` (Python 3.12 via `uv`) with `kokoro-onnx`, `faster-whisper`, `soundfile`, `pillow`, `numpy`, `scipy`, `opencv-python-headless`.

## Verification Commands (Run inside `STUDIO_ROOT`)
```bash
npx tsc --noEmit
for f in scripts/test_phase*.ts; do npx tsx "$f" || exit 1; done
npx remotion still <CompositionId> /tmp/det1.png --frame=30 --gl=angle --browser-executable="$CHROME_PATH"
npx remotion still <CompositionId> /tmp/det2.png --frame=30 --gl=angle --browser-executable="$CHROME_PATH"
shasum -a 256 /tmp/det1.png /tmp/det2.png
```

## Optional Helper: NVIDIA NIM MCP
`base/roblex 3d/nvidia-nim-mcp/server.py` is optional and **off by default** (`NVIDIA_NIM_ENABLED: false`). It reads `NVIDIA_API_KEY` from the environment — never store keys in files.

## Hard Rules
- Never modify `Video001`–`Video005`, `src/realismEngine.ts`, or existing GLBs/Phase demos.
- Keep all new episodes strictly additive in `studio/src/`.
- Always pass `--gl=angle` on macOS headless Chrome (or `--gl=swangle` on CPU-only Linux without GPU).
