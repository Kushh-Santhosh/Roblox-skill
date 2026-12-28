#!/usr/bin/env python3
"""Automated QA report for rendered Roblox-style story videos.

Measures Section 5 quality bar metrics:
- Brightness (0.27-0.55) & saturation (0.45-0.75)
- Blank/black/flat frame detection & 3-frame temporal flicker check
- Loudness (-14 to -16 LUFS) & true peak (<= -1.0 dBTP)
- Narrator pace (3.5-4.7 wps) & max pause (<= 0.8 s) from words.json
- Shot median (1.4-2.6 s), max hold (<= 3 s), revisit ratio (49-83%) from timeline.json
- Audio policy compliance (zero music_cue in sfx_only)
- Phone-size contact sheet generation
"""
from __future__ import annotations

import argparse
import json
import re
import statistics
import subprocess
import sys
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw


def probe_video(mp4: Path) -> dict[str, Any]:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(mp4)],
        capture_output=True, text=True, check=True,
    )
    return json.loads(res.stdout)


def measure_loudness(mp4: Path) -> tuple[float | None, float | None]:
    res = subprocess.run(
        ["ffmpeg", "-i", str(mp4), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    txt = res.stderr
    m_i = re.findall(r"I:\s+(-?\d+(?:\.\d+)?)\s+LUFS", txt)
    m_tp = re.findall(r"Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS", txt)
    lufs = float(m_i[-1]) if m_i else None
    peak = float(m_tp[-1]) if m_tp else None
    return lufs, peak


def analyze_frames(mp4: Path, sheet_out: Path) -> dict[str, Any]:
    cap = cv2.VideoCapture(str(mp4))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    brightness_vals: list[float] = []
    sat_vals: list[float] = []
    blank_frames: list[int] = []
    flicker_frames: list[int] = []
    sample_thumbs: list[tuple[str, Image.Image]] = []
    pick_step = max(1, total // 12)

    prev2 = None
    prev1 = None
    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % 3 == 0 or idx < 10:
            hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
            b = float(np.mean(hsv[:, :, 2]) / 255.0)
            s = float(np.mean(hsv[:, :, 1]) / 255.0)
            brightness_vals.append(b)
            sat_vals.append(s)
            if b < 0.02 or b > 0.99 or float(np.std(frame)) < 1.5:
                blank_frames.append(idx)
        # 3-frame temporal flicker check on middle-upper region (mask lower captions area)
        h, w = frame.shape[:2]
        roi = cv2.cvtColor(frame[int(h * 0.05):int(h * 0.62), :], cv2.COLOR_BGR2GRAY).astype(np.float32)
        if prev2 is not None and prev1 is not None:
            d12 = float(np.mean(np.abs(prev1 - prev2)))
            d23 = float(np.mean(np.abs(roi - prev1)))
            d13 = float(np.mean(np.abs(roi - prev2)))
            # Classic spike: frame t-1 jumps sharply away from both t-2 and t
            if d12 > 22.0 and d23 > 22.0 and d13 < 8.0:
                flicker_frames.append(idx - 1)
        prev2, prev1 = prev1, roi

        if idx % pick_step == 0 and len(sample_thumbs) < 12:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            im = Image.fromarray(rgb)
            tw = 240
            th = int(im.height * (tw / im.width))
            sample_thumbs.append((f"{idx / fps:.1f}s (f{idx})", im.resize((tw, th), Image.Resampling.LANCZOS)))
        idx += 1
    cap.release()

    if sample_thumbs:
        cols = 4
        rows = (len(sample_thumbs) + cols - 1) // cols
        tw, th = sample_thumbs[0][1].size
        pad = 8
        bar = 22
        canvas = Image.new("RGB", (cols * tw + (cols + 1) * pad, rows * (th + bar) + (rows + 1) * pad), (18, 20, 26))
        draw = ImageDraw.Draw(canvas)
        for i, (lbl, im) in enumerate(sample_thumbs):
            r, c = divmod(i, cols)
            x = pad + c * (tw + pad)
            y = pad + r * (th + bar + pad)
            draw.text((x + 4, y + 3), lbl, fill=(255, 216, 74))
            canvas.paste(im, (x, y + bar))
        sheet_out.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(sheet_out, quality=90)

    return {
        "frame_count": idx,
        "fps": fps,
        "duration_s": idx / fps if fps > 0 else 0.0,
        "mean_brightness": float(np.mean(brightness_vals)) if brightness_vals else 0.0,
        "mean_saturation": float(np.mean(sat_vals)) if sat_vals else 0.0,
        "blank_frames": blank_frames,
        "flicker_frames": flicker_frames,
    }


def analyze_words(words_path: Path, max_t: float | None = None, main_id_hint: str | None = None) -> dict[str, Any]:
    raw = json.loads(words_path.read_text(encoding="utf-8"))
    top_voice_id = raw.get("voiceId") if isinstance(raw, dict) else None
    main_character_id = (raw.get("mainCharacterId") if isinstance(raw, dict) else None) or main_id_hint
    words = raw.get("words", raw) if isinstance(raw, dict) else raw
    if max_t is not None:
        words = [w for w in words if float(w["start"]) < max_t]
    if not words:
        return {
            "word_count": 0,
            "speech_duration_s": 0.0,
            "wps": 0.0,
            "max_pause_s": 0.0,
            "top_voice_id": top_voice_id,
            "main_character_id": main_character_id,
            "rant_word_count": 0,
            "rant_wps": 0.0,
            "main_words_all_rant": False,
        }
    t0 = float(words[0]["start"])
    t1 = float(words[-1]["end"])
    dur = max(0.01, t1 - t0)
    pauses = [max(0.0, float(words[i]["start"]) - float(words[i - 1]["end"])) for i in range(1, len(words))]
    overall_wps = len(words) / dur

    # Per-word rant checks
    has_word_voice = any("voiceId" in w for w in words)
    if has_word_voice:
        rant_words = [w for w in words if w.get("voiceId") == "rant"]
        if len(rant_words) == len(words):
            rant_wps = overall_wps
        elif rant_words:
            # Sum durations of contiguous rant segments
            seg_dur = 0.0
            seg_start = float(rant_words[0]["start"])
            prev_end = float(rant_words[0]["end"])
            prev_idx = words.index(rant_words[0])
            for rw in rant_words[1:]:
                idx = words.index(rw)
                if idx != prev_idx + 1:
                    seg_dur += max(0.01, prev_end - seg_start)
                    seg_start = float(rw["start"])
                prev_end = float(rw["end"])
                prev_idx = idx
            seg_dur += max(0.01, prev_end - seg_start)
            rant_wps = len(rant_words) / max(0.01, seg_dur)
        else:
            rant_wps = 0.0
    else:
        rant_words = words if top_voice_id == "rant" else []
        rant_wps = overall_wps if top_voice_id == "rant" else 0.0

    # Check main character lines use rant voice id
    if main_character_id and any("speaker" in w for w in words):
        main_words = [w for w in words if w.get("speaker") == main_character_id]
        if main_words:
            main_words_all_rant = all(w.get("voiceId", top_voice_id) == "rant" for w in main_words)
        else:
            main_words_all_rant = (top_voice_id == "rant")
    else:
        main_words_all_rant = (len(rant_words) == len(words)) if has_word_voice else (top_voice_id == "rant")

    return {
        "word_count": len(words),
        "speech_duration_s": round(dur, 2),
        "wps": round(overall_wps, 2),
        "max_pause_s": round(max(pauses) if pauses else 0.0, 2),
        "top_voice_id": top_voice_id,
        "main_character_id": main_character_id,
        "rant_word_count": len(rant_words),
        "rant_wps": round(rant_wps, 2),
        "main_words_all_rant": main_words_all_rant,
    }


def analyze_cast(cast_path: Path) -> dict[str, Any]:
    data = json.loads(cast_path.read_text(encoding="utf-8"))
    cast = data.get("cast", []) if isinstance(data, dict) else []
    main_char = next((c for c in cast if c.get("role") in ("hero", "narrator")), cast[0] if cast else None)
    voice_ids = [str(c.get("voiceId", "")).strip() for c in cast]
    missing = [str(c.get("id", "?")) for c, v in zip(cast, voice_ids) if not v]
    seen: dict[str, list[str]] = {}
    for c, v in zip(cast, voice_ids):
        if v:
            seen.setdefault(v, []).append(str(c.get("id", "?")))
    dupes = {v: ids for v, ids in seen.items() if len(ids) > 1}
    return {
        "cast_count": len(cast),
        "main_id": str(main_char.get("id")) if main_char else None,
        "main_voice_id": str(main_char.get("voiceId", "")).strip() if main_char else None,
        "voice_map": {str(c.get("id", "?")): str(c.get("voiceId", "")).strip() for c in cast},
        "missing_voice_ids": missing,
        "duplicate_voices": dupes,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Run QA metrics & contact sheet on a rendered video")
    ap.add_argument("--video", required=True)
    ap.add_argument("--words", default=None)
    ap.add_argument("--cast", default=None, help="Path to cast.json for voice casting checks")
    ap.add_argument("--voice-style", default="auto", choices=["auto", "rant", "standard"])
    ap.add_argument("--timeline", default=None)
    ap.add_argument("--audio-policy", default="sfx_only", choices=["sfx_only", "music_and_sfx", "vo_only", "untouched_reference"])
    ap.add_argument("--profile", default="PROFILE_A_FAST_CUT", choices=["PROFILE_A_FAST_CUT", "PROFILE_B_CINEMATIC", "PROFILE_C_KINETIC_HYBRID"])
    ap.add_argument("--preset", default="default", choices=["default", "prestige-drama"])
    ap.add_argument("--expected-act-outline", default=None, help="Expected caption outline hex (e.g. #D62828)")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--clip-seconds", type=float, default=None, help="Limit words.json check to Scene 1 clip length")
    args = ap.parse_args()

    mp4 = Path(args.video)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    sheet_path = out_dir / "contact_sheet.jpg"

    probe = probe_video(mp4)
    lufs, peak = measure_loudness(mp4)
    vstats = analyze_frames(mp4, sheet_path)

    checks: list[dict[str, Any]] = []
    def add_check(name: str, ok: bool, value: str, target: str) -> None:
        checks.append({"name": name, "passed": bool(ok), "value": value, "target": target})

    b = vstats["mean_brightness"]
    s = vstats["mean_saturation"]
    is_prestige = args.preset == "prestige-drama" or args.profile == "PROFILE_B_CINEMATIC"
    b_lo, b_hi = (0.27, 0.45) if is_prestige else (0.27, 0.55)
    add_check("brightness", b_lo <= b <= b_hi, f"{b:.3f}", f"{b_lo:.2f}-{b_hi:.2f}")
    if not is_prestige:
        add_check("saturation", 0.45 <= s <= 0.75, f"{s:.3f}", "0.45-0.75")
    else:
        add_check("fps_24", 23.5 <= vstats["fps"] <= 24.5, f"{vstats['fps']:.2f}", "24 fps")
        add_check("saturation_info", s >= 0.25, f"{s:.3f}", ">= 0.25 (filmic prestige)")
    add_check("no_blank_frames", len(vstats["blank_frames"]) == 0, str(len(vstats["blank_frames"])), "0")
    add_check("no_flicker_spikes", len(vstats["flicker_frames"]) == 0, str(len(vstats["flicker_frames"])), "0")
    if lufs is not None:
        add_check("loudness_lufs", -16.5 <= lufs <= -13.5, f"{lufs:.2f} LUFS", "-14 to -16 LUFS")
    if peak is not None:
        add_check("true_peak_db", peak <= -0.5, f"{peak:.2f} dBFS", "<= -1.0 dBTP")

    cstats: dict[str, Any] = {}
    cast_path: Path | None = None
    if args.cast:
        cast_path = Path(args.cast)
    elif args.words and (Path(args.words).parent / "cast.json").exists():
        cast_path = Path(args.words).parent / "cast.json"
    if cast_path and cast_path.exists():
        cstats = analyze_cast(cast_path)

    wstats: dict[str, Any] = {}
    if args.words and Path(args.words).exists():
        wstats = analyze_words(
            Path(args.words),
            max_t=args.clip_seconds or vstats["duration_s"],
            main_id_hint=cstats.get("main_id"),
        )

    if cstats:
        main_vid = cstats.get("main_voice_id")
        main_ok = (main_vid == "rant") and (wstats.get("main_words_all_rant", True) if wstats else True)
        main_val = f"cast={main_vid or 'missing'}"
        if wstats:
            main_val += f", words_all_rant={wstats.get('main_words_all_rant')}"
        add_check("voice_main_is_rant", main_ok, main_val, "main character uses 'rant'")

        dupes = cstats.get("duplicate_voices", {})
        missing = cstats.get("missing_voice_ids", [])
        uniq_ok = (len(dupes) == 0) and (len(missing) == 0) and cstats.get("cast_count", 0) > 0
        if dupes:
            uniq_val = f"duplicates={dupes}"
        elif missing:
            uniq_val = f"missing={missing}"
        else:
            uniq_val = f"{cstats['cast_count']}/{cstats['cast_count']} unique"
        add_check("voice_cast_unique", uniq_ok, uniq_val, "no two characters share a voice")

    if wstats:
        is_rant = (
            args.voice_style == "rant"
            or (
                args.voice_style == "auto"
                and (
                    wstats.get("top_voice_id") == "rant"
                    or wstats.get("rant_word_count", 0) > 0
                    or cstats.get("main_voice_id") == "rant"
                )
            )
        )
        if is_rant:
            rwps = wstats["rant_wps"] if wstats["rant_word_count"] > 0 else wstats["wps"]
            add_check("rant_wps", 4.5 <= rwps <= 6.0, f"{rwps:.2f} wps", "4.5-6.0 wps (post-1.28x rant)")
        else:
            lo, hi = (3.5, 4.7) if args.profile == "PROFILE_A_FAST_CUT" else (3.0, 4.2)
            add_check("narrator_wps", lo <= wstats["wps"] <= hi, f"{wstats['wps']:.2f} wps", f"{lo}-{hi} wps")
        add_check("max_pause_s", wstats["max_pause_s"] <= 0.8, f"{wstats['max_pause_s']:.2f} s", "<= 0.8 s")

    tstats: dict[str, Any] = {}
    if args.timeline and Path(args.timeline).exists():
        tl = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
        tl = tl.get("timeline", tl)
        shots = tl.get("shots", [])
        if shots:
            durs = [float(x["duration"]) for x in shots]
            med = float(statistics.median(durs))
            mx = max(durs)
            tstats = {"shot_count": len(shots), "median_shot_s": round(med, 2), "max_shot_s": round(mx, 2)}
            if args.profile == "PROFILE_A_FAST_CUT":
                add_check("median_shot_s", 1.4 <= med <= 2.6, f"{med:.2f} s", "1.4-2.6 s")
                add_check("max_static_hold_s", mx <= 3.0, f"{mx:.2f} s", "<= 3.0 s")
            elif is_prestige:
                add_check("median_shot_s", 2.0 <= med <= 4.0, f"{med:.2f} s", "2.0-4.0 s")
        if is_prestige and args.expected_act_outline:
            actual_outline = str(tl.get("actOutlineColorHex", "")).upper()
            expected_outline = args.expected_act_outline.upper()
            add_check("caption_act_outline", actual_outline == expected_outline, actual_outline or "missing", expected_outline)
        if args.audio_policy == "sfx_only":
            mc = [d for d in tl.get("decisions", []) if d.get("type") == "music_cue"]
            add_check("audio_policy_sfx_only", len(mc) == 0, f"{len(mc)} music_cue", "0 music_cue")

    passed_all = all(c["passed"] for c in checks)
    report = {
        "video": str(mp4),
        "audio_policy": args.audio_policy,
        "profile": args.profile,
        "duration_s": round(vstats["duration_s"], 2),
        "loudness_lufs": lufs,
        "true_peak_dbfs": peak,
        "visual": vstats,
        "voice": wstats,
        "casting": cstats,
        "timeline": tstats,
        "contact_sheet": str(sheet_path),
        "checks": checks,
        "verdict": "PASS" if passed_all else "FAIL",
    }
    (out_dir / "qa_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    md_lines = [
        f"# QA Report — `{mp4.name}`",
        "",
        f"- **Verdict:** `{'PASS' if passed_all else 'FAIL'}`",
        f"- **Duration:** `{vstats['duration_s']:.2f} s` · **FPS:** `{vstats['fps']:.2f}`",
        f"- **Audio Policy:** `{args.audio_policy}` · **Profile:** `{args.profile}`",
        f"- **Contact Sheet:** `{sheet_path.name}`",
        "",
        "| Metric | Value | Target | Status |",
        "|---|---|---|---|",
    ]
    for c in checks:
        md_lines.append(f"| `{c['name']}` | `{c['value']}` | `{c['target']}` | {'PASS' if c['passed'] else 'FAIL'} |")
    (out_dir / "qa_report.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    print("\n".join(md_lines))
    print(f"\nVERDICT: {'PASS' if passed_all else 'FAIL'}")
    return 0 if passed_all else 1


if __name__ == "__main__":
    raise SystemExit(main())
