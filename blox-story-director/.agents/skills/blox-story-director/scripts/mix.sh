#!/usr/bin/env bash
set -euo pipefail
# Audio mixer for blox-story-director.
# Default policy: sfx_only (voice + timed SFX, NO background music — per DECISIONS.md D1).
# Switch to music_and_sfx ONLY when approved at GATE 1.
#
# Usage:
#   bash mix.sh --voice voice.wav --out mixed.wav [--policy sfx_only|music_and_sfx] \
#               [--music bgm.wav] [--sfx-spec cues.json] [--duration SEC] [--lufs -15]

VOICE=""
OUT=""
POLICY="sfx_only"
MUSIC=""
SFX_SPEC=""
DURATION=""
TARGET_LUFS="-15"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --voice) VOICE="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --policy) POLICY="$2"; shift 2 ;;
    --music) MUSIC="$2"; shift 2 ;;
    --sfx-spec) SFX_SPEC="$2"; shift 2 ;;
    --duration) DURATION="$2"; shift 2 ;;
    --lufs) TARGET_LUFS="$2"; shift 2 ;;
    *) echo "Unknown arg: $1" >&2; exit 2 ;;
  esac
done

if [[ -z "$VOICE" || -z "$OUT" ]]; then
  echo "Usage: mix.sh --voice <voice.wav> --out <mixed.wav> [--policy sfx_only|music_and_sfx] [--music bgm.wav] [--sfx-spec cues.json] [--duration SEC]" >&2
  exit 2
fi

if [[ "$POLICY" == "sfx_only" && -n "$MUSIC" ]]; then
  echo "ERROR: --music passed while audioPolicy=sfx_only (DECISIONS.md D1). Omit --music or get GATE 1 approval for music_and_sfx." >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"

python3 - "$VOICE" "$OUT" "$POLICY" "$MUSIC" "$SFX_SPEC" "$DURATION" "$TARGET_LUFS" <<'PYEOF'
import json, pathlib, subprocess, sys

voice, out, policy, music, sfx_spec, dur_arg, target_lufs = sys.argv[1:8]
inputs = ["-i", voice]
filters = []
mix_labels = ["[vo]"]
filters.append("[0:a]aresample=48000,highpass=f=80,volume=1.0[vo]")

next_idx = 1
if sfx_spec and pathlib.Path(sfx_spec).exists():
    cues = json.loads(pathlib.Path(sfx_spec).read_text(encoding="utf-8"))
    for i, c in enumerate(cues):
        spath = c.get("file", "")
        if not spath or not pathlib.Path(spath).exists():
            continue
        at_ms = int(round(float(c.get("at", 0.0)) * 1000))
        gain_db = float(c.get("gain_db", -6.0))
        lbl = f"[sfx{i}]"
        inputs.extend(["-i", spath])
        filters.append(f"[{next_idx}:a]aresample=48000,volume={gain_db}dB,adelay={at_ms}|{at_ms}{lbl}")
        mix_labels.append(lbl)
        next_idx += 1

if policy == "music_and_sfx" and music and pathlib.Path(music).exists():
    inputs.extend(["-stream_loop", "-1", "-i", music])
    # Place music ~10 dB under voice (8-12 dB target) and sidechain-duck slightly on speech
    filters.append(f"[{next_idx}:a]aresample=48000,volume=-10dB[bgm_raw]")
    filters.append("[bgm_raw][vo]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=250[bgm]")
    mix_labels.append("[bgm]")
    next_idx += 1

n_in = len(mix_labels)
if n_in == 1:
    filters.append(f"[vo]loudnorm=I={target_lufs}:TP=-1.0:LRA=9[aout]")
else:
    filters.append(f"{''.join(mix_labels)}amix=inputs={n_in}:duration=first:dropout_transition=0:normalize=0[premix]")
    filters.append(f"[premix]loudnorm=I={target_lufs}:TP=-1.0:LRA=9[aout]")

cmd = ["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[aout]"]
if dur_arg:
    cmd.extend(["-t", dur_arg])
cmd.extend(["-ar", "48000", "-ac", "2", out])

res = subprocess.run(cmd, capture_output=True, text=True)
if res.returncode != 0:
    print(res.stderr[-2000:], file=sys.stderr)
    sys.exit(res.returncode)
print(f"MIX OK ({policy}, target {target_lufs} LUFS, {n_in} track(s)) -> {out}")
PYEOF
