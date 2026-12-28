"""Stitches Reel 004 VO parts 1..5 cleanly, normalizes dialogue, extracts word timestamps via faster-whisper,
and prints sentence/shot boundary anchors for the 28-shot Autonomous Shadow storyboard director + SFX mixer.
"""
import json
import os
import subprocess
import wave
import numpy as np
from faster_whisper import WhisperModel

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
VO_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel004")
OUT_VO_WAV = os.path.join(VO_DIR, "reel004_vo_full.wav")
OUT_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_004.json")

SCRIPT_PROMPT = (
    "In this world, everyone's shadow has a different superpower. You see, shadows can move on their own "
    "and protect their owners. Some shadows can fight, some can fly, and others can create shields. "
    "But my shadow was different. It kept trying to kill me. My name is Max, and every night, my shadow "
    "tried to pull me out of bed. At school, it pushed me down the stairs. And once, it even tried to choke "
    "me while I was sleeping. Everyone told me my shadow was evil, so I started avoiding it. But one night, "
    "I woke up and saw it standing beside my bed, pointing at my bedroom window. I looked outside, but there "
    "was nothing there. Suddenly, my shadow grabbed me and threw me across the room. I was furious. "
    "But then something crashed through my window. It was a giant creature made entirely of darkness. "
    "I tried running, but it followed me everywhere. My shadow kept attacking me, dragging me away, and "
    "throwing me behind walls. I thought it was trying to kill me again. But then I noticed something strange. "
    "The creature never attacked my shadow. It only attacked me. That's when I realized my shadow wasn't "
    "fighting me. It was fighting something I couldn't see. The creature reached for me, but my shadow "
    "stretched across the entire room and trapped it inside a giant black shield. Then I finally understood. "
    "My shadow had been trying to keep me away from danger all along. And the next morning, I noticed "
    "something terrifying. Everyone else's shadows were pointing toward the sky. But mine was pointing "
    "directly behind me."
)

PARTS = [os.path.join(VO_DIR, f"part{i}.mp3") for i in range(1, 6)]


def load_pcm44k(path: str) -> np.ndarray:
    tmp = path + ".tmp.wav"
    subprocess.run(
        [FF, "-y", "-i", path, "-ac", "1", "-ar", "44100", "-sample_fmt", "s16", tmp],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    with wave.open(tmp, "rb") as w:
        raw = w.readframes(w.getnframes())
    os.remove(tmp)
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    thresh = 0.008
    idx = np.where(np.abs(arr) > thresh)[0]
    if len(idx) > 0:
        pad = int(0.06 * 44100)
        s = max(0, int(idx[0]) - pad)
        e = min(len(arr), int(idx[-1]) + pad)
        arr = arr[s:e]
    pk = float(np.max(np.abs(arr))) if len(arr) else 1.0
    if pk > 0.01:
        arr = arr * (0.82 / pk)
    return arr


def main():
    sr = 44100
    segs = []
    gaps = [0.22, 0.28, 0.24, 0.38]  # Slight dramatic beat before twist & morning cliffhanger
    part_offsets = []
    t_cursor = 0.15
    segs.append(np.zeros(int(t_cursor * sr), dtype=np.float32))

    for i, p in enumerate(PARTS):
        clip = load_pcm44k(p)
        dur = len(clip) / sr
        part_offsets.append((i + 1, round(t_cursor, 3), round(t_cursor + dur, 3), round(dur, 3)))
        segs.append(clip)
        t_cursor += dur
        if i < len(gaps):
            g = gaps[i]
            segs.append(np.zeros(int(g * sr), dtype=np.float32))
            t_cursor += g

    # Add clean 1.2s suspense quick-turn cliffhanger tail after final line!
    segs.append(np.zeros(int(1.2 * sr), dtype=np.float32))
    full = np.concatenate(segs)
    pcm16 = np.clip(full * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(OUT_VO_WAV, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm16.tobytes())

    total_dur = len(full) / sr
    print(f"VO STITCHED: {OUT_VO_WAV} dur={total_dur:.3f}s frames@30={int(round(total_dur*30))}")
    for po in part_offsets:
        print(f"  Part {po[0]}: {po[1]:.3f}s -> {po[2]:.3f}s ({po[3]:.3f}s)")

    vo_16k = OUT_VO_WAV + ".16k.wav"
    subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", OUT_VO_WAV, "-ar", "16000", "-ac", "1", vo_16k], check=True)
    with wave.open(vo_16k, "rb") as wf:
        arr_16k = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    os.remove(vo_16k)

    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(arr_16k, word_timestamps=True, language="en", initial_prompt=SCRIPT_PROMPT)
    words = []
    for seg in segments:
        print(f"SEG [{seg.start:6.2f} -> {seg.end:6.2f}]: {seg.text.strip()}")
        if seg.words:
            for wd in seg.words:
                txt = wd.word.strip()
                if txt:
                    words.append({"start": round(float(wd.start), 3), "end": round(float(wd.end), 3), "word": txt})

    with open(OUT_JSON, "w") as f:
        json.dump({"duration": round(total_dur, 3), "partOffsets": part_offsets, "words": words}, f, indent=2)
    print(f"TRANSCRIPT OK: {len(words)} words -> {OUT_JSON}")


if __name__ == "__main__":
    main()
