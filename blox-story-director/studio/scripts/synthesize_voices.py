#!/usr/bin/env python3
"""Local free Kokoro voice synthesis, blending, post-speed-up Whisper alignment, and casting sample.

Implements VOICES.md defaults (DECISIONS.md D13):
- "rant" (main character / narrator): Kokoro blend am_puck 0.6 + am_michael 0.4, speed 1.0,
  then un-pitch-corrected speed-up by RANT_SPEED (default 1.28, allowed 1.15-1.35):
  ffmpeg -af "asetrate=<round(24000*RANT_SPEED)>,aresample=24000"
- "soft" (female default): Kokoro blend af_heart 0.7 + af_nicole 0.3, speed 0.95, no pitch change.
- Pools: male [am_michael, am_fenrir, bm_george], female [af_bella, bf_emma, af_heart].
- faster-whisper word timings are ALWAYS extracted from the FINAL processed audio (after speed-up)
  and re-aligned to exact script tokens via difflib.SequenceMatcher.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly

STUDIO_ROOT = Path(__file__).resolve().parent.parent
KOKORO_DIR = STUDIO_ROOT / ".models" / "kokoro"
WHISPER_DIR = STUDIO_ROOT / ".models" / "whisper"
SAMPLE_RATE = 24000

POOL_MALE = ["am_michael", "am_fenrir", "bm_george"]
POOL_FEMALE = ["af_bella", "bf_emma", "af_heart"]


def load_kokoro() -> Kokoro:
    onnx = KOKORO_DIR / "kokoro-v1.0.onnx"
    voices = KOKORO_DIR / "voices-v1.0.bin"
    if not onnx.exists() or not voices.exists():
        raise FileNotFoundError(f"Missing Kokoro models in {KOKORO_DIR}")
    return Kokoro(str(onnx), str(voices))


def resolve_voice(kokoro: Kokoro, voice_id: str) -> tuple[np.ndarray, float, bool]:
    """Return (style_vector, base_speed, is_rant)."""
    if voice_id == "rant":
        s_puck = kokoro.get_voice_style("am_puck")
        s_michael = kokoro.get_voice_style("am_michael")
        blend = np.add(s_puck * 0.6, s_michael * 0.4)
        return blend, 1.0, True
    if voice_id == "soft":
        s_heart = kokoro.get_voice_style("af_heart")
        s_nicole = kokoro.get_voice_style("af_nicole")
        blend = np.add(s_heart * 0.7, s_nicole * 0.3)
        return blend, 0.95, False
    return kokoro.get_voice_style(voice_id), 1.0, False


def trim_and_cap_silences(
    samples: np.ndarray,
    sr: int = SAMPLE_RATE,
    thresh: float = 0.008,
    max_internal_s: float = 0.30,
    keep_internal_s: float = 0.15,
    lead_s: float = 0.04,
    trail_s: float = 0.08,
) -> np.ndarray:
    """Trim leading/trailing silence and cap long internal silences with 10 ms cosine fades."""
    x = np.asarray(samples, dtype=np.float32).flatten()
    if x.size == 0:
        return x
    hop = max(1, int(sr * 0.01))  # 10 ms frames
    n_frames = (x.size + hop - 1) // hop
    pad_len = n_frames * hop - x.size
    xp = np.pad(x, (0, pad_len))
    frames = xp.reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    voiced = rms >= thresh
    if not np.any(voiced):
        return x

    first = int(np.argmax(voiced))
    last = int(len(voiced) - 1 - np.argmax(voiced[::-1]))
    s_start = max(0, first * hop - int(lead_s * sr))
    s_end = min(x.size, (last + 1) * hop + int(trail_s * sr))
    trimmed = x[s_start:s_end]

    # Cap internal silences > max_internal_s
    n_f = (trimmed.size + hop - 1) // hop
    tp = np.pad(trimmed, (0, n_f * hop - trimmed.size))
    rms2 = np.sqrt(np.mean(tp.reshape(n_f, hop) ** 2, axis=1) + 1e-12)
    sil = rms2 < thresh
    max_f = int(round(max_internal_s / 0.01))
    keep_f = int(round(keep_internal_s / 0.01))
    fade = min(int(sr * 0.01), max(1, keep_f * hop // 2))

    chunks: list[np.ndarray] = []
    i = 0
    while i < n_f:
        if not sil[i]:
            j = i
            while j < n_f and not sil[j]:
                j += 1
            chunks.append(tp[i * hop : j * hop])
            i = j
        else:
            j = i
            while j < n_f and sil[j]:
                j += 1
            run = tp[i * hop : j * hop]
            if (j - i) > max_f and keep_f > 0:
                half = (keep_f * hop) // 2
                left = run[:half].copy()
                right = run[-half:].copy()
                if fade > 1 and left.size >= fade and right.size >= fade:
                    win = np.linspace(1.0, 0.0, fade, dtype=np.float32)
                    left[-fade:] *= win
                    right[:fade] *= win[::-1]
                chunks.append(np.concatenate([left, right]))
            else:
                chunks.append(run)
            i = j
    return np.concatenate(chunks) if chunks else trimmed


def apply_rant_speedup(in_wav: Path, out_wav: Path, rant_speed: float = 1.28, sr: int = SAMPLE_RATE) -> int:
    """Speed up without pitch correction using asetrate=<round(sr*rant_speed)>,aresample=<sr>."""
    if not (1.15 <= rant_speed <= 1.35):
        raise ValueError(f"RANT_SPEED {rant_speed} outside allowed range [1.15, 1.35]")
    target_rate = int(round(sr * rant_speed))
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(in_wav),
        "-af", f"asetrate={target_rate},aresample={sr}",
        "-c:a", "pcm_s16le",
        str(out_wav),
    ]
    subprocess.run(cmd, check=True)
    return target_rate


def norm_tok(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def align_whisper_to_script(
    wav_path: Path,
    script_lines: list[str],
    speaker: str,
    voice_id: str,
) -> list[dict[str, Any]]:
    """Run faster-whisper via soundfile + scipy 16kHz resample (avoids PyAV metadata_errors bug)."""
    audio, sr = sf.read(str(wav_path), dtype="float32")
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    if sr != 16000:
        if sr == 24000:
            audio16 = resample_poly(audio, 2, 3).astype(np.float32)
        else:
            from math import gcd
            g = gcd(sr, 16000)
            audio16 = resample_poly(audio, 16000 // g, sr // g).astype(np.float32)
    else:
        audio16 = audio.astype(np.float32)

    total_dur = len(audio) / float(sr)
    model = WhisperModel(
        "base.en",
        device="cpu",
        compute_type="int8",
        download_root=str(WHISPER_DIR),
    )
    segments, _info = model.transcribe(audio16, word_timestamps=True, language="en", beam_size=5)
    heard: list[dict[str, Any]] = []
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            txt = w.word.strip()
            if txt:
                heard.append({"word": txt, "start": float(w.start), "end": float(w.end)})

    script_tokens: list[tuple[str, int]] = []
    for line_idx, line in enumerate(script_lines, 1):
        for tok in line.split():
            if tok.strip():
                script_tokens.append((tok.strip(), line_idx))

    if not heard:
        raise RuntimeError(f"faster-whisper returned 0 words for {wav_path}")

    s_norm = [norm_tok(t[0]) for t in script_tokens]
    h_norm = [norm_tok(h["word"]) for h in heard]
    sm = difflib.SequenceMatcher(a=s_norm, b=h_norm, autojunk=False)

    aligned: list[dict[str, Any] | None] = [None] * len(script_tokens)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                h = heard[j1 + k]
                tok, line_no = script_tokens[i1 + k]
                aligned[i1 + k] = {"word": tok, "line": line_no, "start": h["start"], "end": h["end"]}
        elif tag == "replace" and (j2 - j1) > 0:
            t_start = heard[j1]["start"]
            t_end = heard[j2 - 1]["end"]
            span = max(0.05 * (i2 - i1), t_end - t_start)
            step = span / (i2 - i1)
            for k in range(i2 - i1):
                tok, line_no = script_tokens[i1 + k]
                aligned[i1 + k] = {
                    "word": tok,
                    "line": line_no,
                    "start": t_start + k * step,
                    "end": t_start + (k + 1) * step,
                }

    # Interpolate any missing ("delete") tokens between neighbors
    n = len(aligned)
    i = 0
    while i < n:
        if aligned[i] is not None:
            i += 1
            continue
        j = i
        while j < n and aligned[j] is None:
            j += 1
        t_left = aligned[i - 1]["end"] if i > 0 and aligned[i - 1] is not None else 0.0
        t_right = aligned[j]["start"] if j < n and aligned[j] is not None else total_dur
        if t_right <= t_left:
            t_right = t_left + 0.14 * (j - i)
        step = (t_right - t_left) / (j - i)
        for k in range(i, j):
            tok, line_no = script_tokens[k]
            aligned[k] = {
                "word": tok,
                "line": line_no,
                "start": t_left + (k - i) * step,
                "end": t_left + (k - i + 1) * step,
            }
        i = j

    # Ensure strictly monotonic bounds within [0, total_dur]
    out: list[dict[str, Any]] = []
    prev_end = 0.0
    for item in aligned:
        assert item is not None
        st = max(prev_end, min(total_dur, float(item["start"])))
        en = max(st + 0.04, min(total_dur, float(item["end"])))
        if en > total_dur:
            en = total_dur
            st = min(st, en - 0.02)
        out.append({
            "start": round(st, 3),
            "end": round(en, 3),
            "word": item["word"],
            "line": item["line"],
            "speaker": speaker,
            "voiceId": voice_id,
        })
        prev_end = st
    # Clamp final overlaps cleanly on end times
    for idx in range(len(out) - 1):
        if out[idx]["end"] > out[idx + 1]["start"]:
            mid = round((out[idx]["start"] + out[idx + 1]["start"]) * 0.5, 3)
            out[idx]["end"] = max(out[idx]["start"] + 0.02, min(out[idx + 1]["start"], out[idx]["end"]))
            if out[idx]["end"] > out[idx + 1]["start"]:
                out[idx]["end"] = max(out[idx]["start"] + 0.01, mid)
    return out


def cmd_episode(args: argparse.Namespace) -> int:
    script_path = Path(args.script)
    cast_path = Path(args.cast)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    cast_data = json.loads(cast_path.read_text(encoding="utf-8"))
    cast_list = cast_data.get("cast", [])
    main_char = next((c for c in cast_list if c.get("role") in ("hero", "narrator")), cast_list[0])
    main_id = str(main_char["id"])
    main_voice = str(main_char.get("voiceId", ""))
    if main_voice != "rant":
        raise ValueError(f"Main character {main_id!r} must use voiceId='rant', got {main_voice!r}")
    all_vids = [str(c.get("voiceId", "")) for c in cast_list]
    if "" in all_vids or len(all_vids) != len(set(all_vids)):
        raise ValueError(f"Cast voices must all be assigned and unique, got {all_vids}")

    lines = [ln.strip() for ln in script_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    kokoro = load_kokoro()
    style_vec, base_speed, _ = resolve_voice(kokoro, main_voice)

    # Synthesize each line cleanly at speed 1.0 and join with tight rant-style sentence gap
    line_arrays: list[np.ndarray] = []
    gap_between = np.zeros(int(SAMPLE_RATE * 0.06), dtype=np.float32)
    for idx, line in enumerate(lines):
        wav, sr = kokoro.create(line, voice=style_vec, speed=base_speed, lang="en-us")
        if sr != SAMPLE_RATE:
            raise ValueError(f"Unexpected Kokoro sample rate {sr} != {SAMPLE_RATE}")
        trimmed = trim_and_cap_silences(wav, sr=SAMPLE_RATE, max_internal_s=0.22, keep_internal_s=0.10, lead_s=0.01, trail_s=0.03)
        line_arrays.append(trimmed)
        if idx < len(lines) - 1:
            line_arrays.append(gap_between)

    raw_audio = np.concatenate(line_arrays)
    raw_wav = out_dir / "voice_raw.wav"
    sf.write(str(raw_wav), raw_audio, SAMPLE_RATE, subtype="PCM_16")

    final_wav = out_dir / "voice.wav"
    target_rate = apply_rant_speedup(raw_wav, final_wav, rant_speed=args.rant_speed, sr=SAMPLE_RATE)

    words = align_whisper_to_script(final_wav, lines, speaker=main_id, voice_id=main_voice)
    final_audio, final_sr = sf.read(str(final_wav), dtype="float32")
    full_dur = len(final_audio) / float(final_sr)
    speech_dur = max(0.01, words[-1]["end"] - words[0]["start"])
    full_wps = len(words) / speech_dur

    words_payload = {
        "schemaVersion": "1.0.0",
        "engine": "kokoro-onnx",
        "voiceId": main_voice,
        "mainCharacterId": main_id,
        "blend": {"am_puck": 0.6, "am_michael": 0.4},
        "baseSpeed": base_speed,
        "rantSpeed": args.rant_speed,
        "ffmpegAsetrate": target_rate,
        "sampleRate": final_sr,
        "durationSeconds": round(full_dur, 3),
        "wordCount": len(words),
        "wps": round(full_wps, 2),
        "words": words,
    }
    words_path = out_dir / "words.json"
    words_path.write_text(json.dumps(words_payload, indent=2) + "\n", encoding="utf-8")

    s1_words = [w for w in words if w["line"] <= args.scene1_end_line]
    s1_end_s = min(full_dur, round(s1_words[-1]["end"] + 0.32, 3))
    s1_speech_dur = max(0.01, s1_words[-1]["end"] - s1_words[0]["start"])
    s1_wps = len(s1_words) / s1_speech_dur
    s1_pauses = [max(0.0, s1_words[i]["start"] - s1_words[i - 1]["end"]) for i in range(1, len(s1_words))]
    s1_max_pause = max(s1_pauses) if s1_pauses else 0.0

    s1_samples = final_audio[: int(round(s1_end_s * final_sr))]
    # Apply gentle 30 ms fade-out at scene1 cut
    fade_n = min(int(final_sr * 0.03), s1_samples.size)
    if fade_n > 1:
        s1_samples = s1_samples.copy()
        s1_samples[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)
    s1_wav = out_dir / "voice_scene1.wav"
    sf.write(str(s1_wav), s1_samples, final_sr, subtype="PCM_16")
    (out_dir / "scene1_end.txt").write_text(f"{s1_end_s:.3f}\n", encoding="utf-8")

    summary = {
        "voice_id": main_voice,
        "rant_speed": args.rant_speed,
        "ffmpeg_asetrate": target_rate,
        "raw_duration_s": round(len(raw_audio) / float(SAMPLE_RATE), 3),
        "full_duration_s": round(full_dur, 3),
        "full_word_count": len(words),
        "expected_word_count": sum(len(ln.split()) for ln in lines),
        "full_wps": round(full_wps, 2),
        "scene1_end_line": args.scene1_end_line,
        "scene1_last_word": s1_words[-1]["word"],
        "scene1_duration_s": round(s1_end_s, 3),
        "scene1_word_count": len(s1_words),
        "scene1_wps": round(s1_wps, 2),
        "scene1_max_pause_s": round(s1_max_pause, 3),
    }
    print(json.dumps(summary, indent=2))
    return 0


def measure_ebur128(wav_path: Path) -> tuple[float | None, float | None]:
    res = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(wav_path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    m_i = re.findall(r"I:\s+(-?\d+(?:\.\d+)?)\s+LUFS", res.stderr)
    m_tp = re.findall(r"Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS", res.stderr)
    return (float(m_i[-1]) if m_i else None, float(m_tp[-1]) if m_tp else None)


def cmd_sample(args: argparse.Namespace) -> int:
    out_wav = Path(args.out)
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    kokoro = load_kokoro()

    line_rant = "In this town, every lie you tell spawns a heavy red brick floating right above your head."
    line_soft = "Then Grandma Rose whispered the one rule nobody reads: the bricks float over whoever believes them."

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        # 1. Rant voice: am_puck 0.6 + am_michael 0.4, speed 1.0 -> 1.28x no pitch correction
        rant_style, rant_speed_base, _ = resolve_voice(kokoro, "rant")
        r_raw, r_sr = kokoro.create(line_rant, voice=rant_style, speed=rant_speed_base, lang="en-us")
        r_trim = trim_and_cap_silences(r_raw, sr=r_sr, max_internal_s=0.22, keep_internal_s=0.10, lead_s=0.03, trail_s=0.05)
        r_raw_p = tmp / "rant_raw.wav"
        r_fast_p = tmp / "rant_fast.wav"
        sf.write(str(r_raw_p), r_trim, SAMPLE_RATE, subtype="PCM_16")
        target_rate = apply_rant_speedup(r_raw_p, r_fast_p, rant_speed=args.rant_speed, sr=SAMPLE_RATE)
        r_fast, _ = sf.read(str(r_fast_p), dtype="float32")

        # 2. Soft female voice: af_heart 0.7 + af_nicole 0.3, speed 0.95, no pitch change
        soft_style, soft_speed_base, _ = resolve_voice(kokoro, "soft")
        s_raw, s_sr = kokoro.create(line_soft, voice=soft_style, speed=soft_speed_base, lang="en-us")
        s_trim = trim_and_cap_silences(s_raw, sr=s_sr, max_internal_s=0.28, keep_internal_s=0.14, lead_s=0.04, trail_s=0.10)

        gap_s = 0.50
        gap = np.zeros(int(SAMPLE_RATE * gap_s), dtype=np.float32)
        combined = np.concatenate([r_fast, gap, s_trim])
        comb_p = tmp / "combined.wav"
        sf.write(str(comb_p), combined, SAMPLE_RATE, subtype="PCM_16")

        # Two-pass loudnorm targeting exact -15.0 LUFS / -1.0 dBTP
        p1 = subprocess.run(
            [
                "ffmpeg", "-hide_banner", "-i", str(comb_p),
                "-af", "loudnorm=I=-15:TP=-1.0:LRA=11:print_format=json",
                "-f", "null", "-",
            ],
            capture_output=True, text=True, check=True,
        )
        m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.DOTALL)
        if m:
            st = json.loads(m.group(0))
            ln_filter = (
                f"loudnorm=I=-15:TP=-1.0:LRA=11"
                f":measured_I={st['input_i']}:measured_TP={st['input_tp']}"
                f":measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}"
                f":offset={st['target_offset']}:linear=true"
            )
        else:
            ln_filter = "loudnorm=I=-15:TP=-1.0:LRA=11"
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(comb_p),
                "-af", ln_filter,
                "-ar", str(SAMPLE_RATE),
                "-c:a", "pcm_s16le",
                str(out_wav),
            ],
            check=True,
        )

    lufs, peak = measure_ebur128(out_wav)
    final_data, sr = sf.read(str(out_wav), dtype="float32")
    info = {
        "out": str(out_wav),
        "rant_speed": args.rant_speed,
        "ffmpeg_asetrate": target_rate,
        "rant_line_s": round(len(r_fast) / float(SAMPLE_RATE), 3),
        "gap_s": gap_s,
        "soft_line_s": round(len(s_trim) / float(SAMPLE_RATE), 3),
        "total_duration_s": round(len(final_data) / float(sr), 3),
        "loudness_lufs": lufs,
        "true_peak_dbfs": peak,
        "rant_text": line_rant,
        "soft_text": line_soft,
    }
    print(json.dumps(info, indent=2))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Synthesize free local Kokoro voices for blox-story-director")
    sub = ap.add_subparsers(dest="cmd", required=True)

    ep = sub.add_parser("episode", help="Synthesize episode voice.wav, voice_scene1.wav, and post-speed-up words.json")
    ep.add_argument("--script", required=True)
    ep.add_argument("--cast", required=True)
    ep.add_argument("--out-dir", required=True)
    ep.add_argument("--rant-speed", type=float, default=1.28)
    ep.add_argument("--scene1-end-line", type=int, default=4)
    ep.set_defaults(func=cmd_episode)

    sp = sub.add_parser("sample", help="Render ~10s voice casting sample (rant + soft female)")
    sp.add_argument("--out", required=True)
    sp.add_argument("--rant-speed", type=float, default=1.28)
    sp.set_defaults(func=cmd_sample)

    args = ap.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
