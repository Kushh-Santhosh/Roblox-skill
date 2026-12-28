# Recreating `studio/` from `ROBLOX ANIMATION STUDIO/three_studio`

`studio/` is kept outside the skill and gitignored for media/dependencies. To rebuild it from `main`:

1. Copy `ROBLOX ANIMATION STUDIO/three_studio` → `studio/` and `06_AUDIO/Sound Effects` → `studio/public/sfx/`.
2. Overlay `blox-story-director/studio/src/`, `blox-story-director/studio/scripts/`, `package.json`, and `tsconfig.json` into `studio/`.
3. Replace any legacy personal home paths with `STUDIO_ROOT` (none remain in the overlaid files).
4. Install Node dependencies in `studio/`:
   ```bash
   cd studio && npm install
   ```
5. Create Python 3.12 venv (`studio/.venv`) via `uv`:
   ```bash
   uv venv --python 3.12 studio/.venv
   uv pip install --python studio/.venv/bin/python kokoro-onnx faster-whisper soundfile pillow numpy scipy opencv-python-headless jsonschema
   ```
6. Download Kokoro v1.0 ONNX models (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) into `studio/.models/kokoro/` and Whisper `base.en` into `studio/.models/whisper/`.
7. Verify:
   ```bash
   cd studio && npx tsc --noEmit
   ```
