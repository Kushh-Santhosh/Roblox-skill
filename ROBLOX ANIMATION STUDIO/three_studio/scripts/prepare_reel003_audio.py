"""Stitches Reel 003 VO parts 1..6 cleanly, normalizes dialogue, extracts word timestamps via faster-whisper,
and prints sentence/shot boundary anchors for the 27-shot Pure White Heart director + SFX-only mixer.
"""
import json
import os
import subprocess
import wave
import numpy as np
from faster_whisper import WhisperModel

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
VO_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel003")
OUT_VO_WAV = os.path.join(VO_DIR, "reel003_vo_full.wav")
OUT_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_003.json")

SCRIPT_PROMPT = (
    "In this world, your heart gives you a superpower based on the strongest emotion you've ever felt. "
    "You see, when kids turn 13, their hearts glow and reveal their powers. Anger gives you super strength. "
    "Fear makes you invisible. And love gives you the power to heal anyone. My name is Leo, and I was the only kid "
    "whose heart had never glowed. I grew up in an orphanage, so everyone thought I had never experienced love. "
    "The other kids called me powerless, and even the teachers stopped testing me. But one day, a huge monster "
    "attacked our city. The strongest heroes tried to stop it, but the monster was too powerful. Soon, it reached "
    "our orphanage, and the building began to collapse. Everyone ran, but I noticed a little girl trapped under "
    "the rubble. I rushed toward her, even though I was terrified. I tried lifting the rocks, but they were too heavy. "
    "Then I heard her crying and held her hand. Suddenly, my heart started glowing brighter than anyone had ever seen. "
    "But it wasn't red, blue, or green. It was pure white. The ground shook, and every person around me suddenly felt safe. "
    "I discovered my power was something nobody had ever seen before. I could turn other people's strongest emotions "
    "into strength. The more people cared about each other, the stronger I became. I lifted the rubble, rescued the girl, "
    "and stood between the monster and the orphanage. But I couldn't defeat it alone. So I asked everyone to stand together "
    "and think about the people they loved. Their hearts began glowing, and their emotions flowed into me. I became powerful "
    "enough to push the monster out of the city. Everyone cheered, but I was still confused. If my power came from love, "
    "how could I have it when I had never been loved? Then the little girl hugged me and whispered, You saved me because you love us. "
    "And I finally understood. I had been searching for someone to love me, but I had forgotten that I could love others first."
)

PARTS = [os.path.join(VO_DIR, f"part{i}.mp3") for i in range(1, 7)]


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
    # Trim leading & trailing silence cleanly (`keep max 0.08s padding`)
    thresh = 0.008
    idx = np.where(np.abs(arr) > thresh)[0]
    if len(idx) > 0:
        pad = int(0.06 * 44100)
        s = max(0, int(idx[0]) - pad)
        e = min(len(arr), int(idx[-1]) + pad)
        arr = arr[s:e]
    # Normalize each clip peak cleanly to -1.5 dBFS (`0.84`)
    pk = float(np.max(np.abs(arr))) if len(arr) else 1.0
    if pk > 0.01:
        arr = arr * (0.82 / pk)
    return arr


def main():
    sr = 44100
    segs = []
    # Intentional dramatic gaps between parts (longer pause before emotional revelation parts 5 & 6)
    gaps = [0.22, 0.25, 0.25, 0.28, 0.35]
    part_offsets = []
    t_cursor = 0.15  # 0.15s crisp breath lead at video frame 0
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

    # Add clean 1.6s warm emotional fade-out tail at end for Shot 27 group hug!
    segs.append(np.zeros(int(1.6 * sr), dtype=np.float32))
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
