#!/usr/bin/env python3
"""Environment & setup check for blox-story-director (stdlib Python 3)."""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path


def check_cmd(name: str, required: bool = True) -> tuple[str, str]:
    path = shutil.which(name)
    if path:
        return ("PASS", path)
    return ("FAIL" if required else "WARN", "not found on PATH")


def main() -> int:
    ap = argparse.ArgumentParser(description="Check blox-story-director environment")
    ap.add_argument("--config", default=None, help="Path to config.json")
    args = ap.parse_args()

    skill_root = Path(__file__).resolve().parent.parent
    cfg_path = Path(args.config) if args.config else skill_root / "config.example.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}

    rows: list[tuple[str, str, str]] = []
    studio_root = Path(os.environ.get("STUDIO_ROOT", cfg.get("STUDIO_ROOT", "./studio")))
    assets_root = Path(os.environ.get("ASSETS_ROOT", cfg.get("ASSETS_ROOT", str(studio_root / "public/v2"))))

    rows.append(("PASS" if studio_root.exists() else "WARN", "STUDIO_ROOT", f"{studio_root} ({'exists' if studio_root.exists() else 'missing — run engines/code/bootstrap_studio.sh'})"))
    rows.append(("PASS" if assets_root.exists() else "WARN", "ASSETS_ROOT", f"{assets_root} ({'exists' if assets_root.exists() else 'missing'})"))

    for tool, req in [("ffmpeg", True), ("ffprobe", True), ("node", True), ("npm", True), ("npx", True), ("git", True), ("uv", False), ("blender", False), ("yt-dlp", False)]:
        st, info = check_cmd(tool, req)
        rows.append((st, tool, info))

    chrome_candidates = [
        os.environ.get("CHROME_PATH", ""),
        cfg.get("CHROME_PATH", ""),
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        shutil.which("google-chrome") or "",
        shutil.which("chromium") or "",
    ]
    chrome_found = next((c for c in chrome_candidates if c and Path(c).exists()), "")
    rows.append(("PASS" if chrome_found else "WARN", "CHROME_PATH", chrome_found or "not found (needed for headless Remotion WebGL)"))

    venv_py = studio_root / ".venv" / "bin" / "python"
    py_exe = str(venv_py) if venv_py.exists() else sys.executable
    rows.append(("PASS" if venv_py.exists() else "WARN", "studio/.venv", py_exe))

    mods = ["kokoro_onnx", "faster_whisper", "soundfile", "PIL", "cv2", "numpy", "scipy", "jsonschema"]
    if Path(py_exe).exists() and py_exe != sys.executable:
        check_code = "import json, importlib.util; print(json.dumps({m: bool(importlib.util.find_spec(m)) for m in " + repr(mods) + "}))"
        res = subprocess.run([py_exe, "-c", check_code], capture_output=True, text=True)
        mod_map = json.loads(res.stdout.strip()) if res.returncode == 0 else {m: False for m in mods}
    else:
        mod_map = {m: bool(importlib.util.find_spec(m)) for m in mods}
    for m, ok in mod_map.items():
        rows.append(("PASS" if ok else "WARN", f"py:{m}", "installed" if ok else "missing in active python"))

    # Kokoro model check (outside skill)
    kokoro_dir = studio_root / ".models" / "kokoro"
    has_kokoro = (kokoro_dir / "kokoro-v1.0.onnx").exists() and (kokoro_dir / "voices-v1.0.bin").exists()
    rows.append(("PASS" if has_kokoro else "WARN", "kokoro_models", str(kokoro_dir) if has_kokoro else f"not downloaded yet ({kokoro_dir})"))

    # Policy confirmation
    rows.append(("PASS", "default_audioPolicy", cfg.get("DEFAULT_AUDIO_POLICY", "sfx_only")))
    rows.append(("PASS", "elevenlabs_default", "OFF" if not cfg.get("ELEVENLABS_ENABLED", False) else "ENABLED"))

    hard_fail = 0
    for st, name, info in rows:
        print(f"[{st:4s}] {name:22s} {info}")
        if st == "FAIL":
            hard_fail += 1

    if hard_fail:
        print(f"\nVERDICT: FAIL -- {hard_fail} required tool(s) missing")
        return 1
    print("\nVERDICT: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
