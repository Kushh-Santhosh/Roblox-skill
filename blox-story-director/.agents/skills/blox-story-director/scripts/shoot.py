#!/usr/bin/env python3
"""Visual quality ladder still shooter for Remotion (STUDIO_ROOT).

Supports:
  - Single still capture
  - --pair before/after side-by-side sheet (level N-1 vs level N)
  - --same SHA-256 determinism check (renders twice and compares hashes)
  - --strip multi-level progression strip (levels 0..K)
  - Blank/flat frame guard
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageStat


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def is_blank_or_flat(img_path: Path) -> tuple[bool, str]:
    im = Image.open(img_path).convert("RGB")
    stat = ImageStat.Stat(im)
    mean_avg = sum(stat.mean) / 3.0
    std_avg = sum(stat.stddev) / 3.0
    if mean_avg < 3.0:
        return True, f"nearly pure black (mean={mean_avg:.2f})"
    if mean_avg > 252.0:
        return True, f"nearly pure white (mean={mean_avg:.2f})"
    if std_avg < 1.5:
        return True, f"flat single colour (std={std_avg:.2f})"
    return False, f"ok (mean={mean_avg:.1f}, std={std_avg:.1f})"


def render_still(studio: Path, comp: str, frame: int, out_path: Path, level: int | None, chrome: str, gl: str, scale: float) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["npx", "remotion", "still", comp, str(out_path.resolve()), f"--frame={frame}", f"--gl={gl}", f"--scale={scale}"]
    if chrome and Path(chrome).exists():
        cmd.append(f"--browser-executable={chrome}")
    if level is not None:
        cmd.append(f"--props={json.dumps({'level': level})}")
    res = subprocess.run(cmd, cwd=str(studio), capture_output=True, text=True)
    if res.returncode != 0 or not out_path.exists():
        raise RuntimeError(f"remotion still failed (level={level}):\n{res.stderr[-1200:] or res.stdout[-1200:]}")
    blank, reason = is_blank_or_flat(out_path)
    if blank:
        raise RuntimeError(f"Blank/flat still detected at {out_path}: {reason}")


def make_sheet(items: list[tuple[str, Path]], out_path: Path, thumb_w: int = 360) -> None:
    imgs = []
    for label, p in items:
        im = Image.open(p).convert("RGB")
        h = int(im.height * (thumb_w / im.width))
        resized = im.resize((thumb_w, h), Image.Resampling.LANCZOS)
        imgs.append((label, resized))
    max_h = max(im.height for _, im in imgs)
    pad = 12
    bar = 34
    canvas = Image.new("RGB", (len(imgs) * thumb_w + (len(imgs) + 1) * pad, max_h + bar + pad * 2), (18, 20, 26))
    draw = ImageDraw.Draw(canvas)
    for idx, (label, im) in enumerate(imgs):
        x = pad + idx * (thumb_w + pad)
        draw.text((x + 6, pad + 8), label, fill=(255, 216, 74))
        canvas.paste(im, (x, pad + bar))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, quality=92)


def main() -> int:
    ap = argparse.ArgumentParser(description="Shoot Remotion stills for visual quality ladder & determinism")
    ap.add_argument("--studio", default=os.environ.get("STUDIO_ROOT", "./studio"))
    ap.add_argument("--comp", required=True, help="Remotion composition ID")
    ap.add_argument("--frame", type=int, default=30)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--level", type=int, default=None, help="Single level to shoot")
    ap.add_argument("--pair", type=int, default=None, help="Shoot before/after sheet for level N-1 vs N")
    ap.add_argument("--label", default="", help="Label for --pair")
    ap.add_argument("--strip", type=int, default=None, help="Shoot levels 0..K strip sheet")
    ap.add_argument("--same", action="store_true", help="Shoot twice and assert identical SHA-256")
    ap.add_argument("--gl", default="angle")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--chrome", default=os.environ.get("CHROME_PATH", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    args = ap.parse_args()

    studio = Path(args.studio).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.pair is not None:
        n = args.pair
        before = out_dir / f"level_{n-1}_f{args.frame}.png"
        after = out_dir / f"level_{n}_f{args.frame}.png"
        render_still(studio, args.comp, args.frame, before, n - 1, args.chrome, args.gl, args.scale)
        render_still(studio, args.comp, args.frame, after, n, args.chrome, args.gl, args.scale)
        sheet = out_dir / f"pair_{n-1}_vs_{n}.jpg"
        tag = f" ({args.label})" if args.label else ""
        make_sheet([(f"L{n-1} before", before), (f"L{n} after{tag}", after)], sheet)
        print(f"PAIR OK: {sheet}")
        return 0

    if args.strip is not None:
        items: list[tuple[str, Path]] = []
        for lv in range(args.strip + 1):
            p = out_dir / f"level_{lv}_f{args.frame}.png"
            render_still(studio, args.comp, args.frame, p, lv, args.chrome, args.gl, args.scale)
            items.append((f"Level {lv}", p))
        sheet = out_dir / "level_strip.jpg"
        make_sheet(items, sheet, thumb_w=300)
        print(f"STRIP OK: {sheet}")
        return 0

    if args.same:
        p1 = out_dir / f"det1_f{args.frame}.png"
        p2 = out_dir / f"det2_f{args.frame}.png"
        render_still(studio, args.comp, args.frame, p1, args.level, args.chrome, args.gl, args.scale)
        render_still(studio, args.comp, args.frame, p2, args.level, args.chrome, args.gl, args.scale)
        h1, h2 = sha256_file(p1), sha256_file(p2)
        print(f"SHA256 #1: {h1}")
        print(f"SHA256 #2: {h2}")
        if h1 != h2:
            print("VERDICT: FAIL -- non-deterministic render!")
            return 1
        print("VERDICT: PASS -- deterministic SHA-256 match")
        return 0

    out_p = out_dir / f"still_f{args.frame}.png"
    render_still(studio, args.comp, args.frame, out_p, args.level, args.chrome, args.gl, args.scale)
    print(f"STILL OK: {out_p}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
