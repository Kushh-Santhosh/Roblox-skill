"""Stitches Reel 005 VO parts 0..3 cleanly, extracts word timestamps via faster-whisper,
and prints sentence/shot boundary anchors for the 26-shot Grandma Rose storyboard.
"""
import json
import os
import subprocess
import wave
import numpy as np
from faster_whisper import WhisperModel

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
UPLOAD_DIR = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
VO_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel005")
os.makedirs(VO_DIR, exist_ok=True)
OUT_VO_WAV = os.path.join(VO_DIR, "reel005_vo_full.wav")
OUT_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_005.json")

SCRIPT_PROMPT = (
    "I introduce myself to my grandma every single day. But yesterday, she told me she already had a grandson. "
    "The strange part? She was looking straight at me. My name is Noah, and Grandma Rose has been forgetting "
    "things lately. Sometimes she calls me a stranger. Sometimes she thinks I'm her neighbour. "
    "But every time I visit, I bring her the same old photo album. And there's one picture she always smiles at. "
    "It's a photo of us baking cookies when I was little. So yesterday, I asked her who the little boy was. "
    "She smiled and said, \"I wish I could meet him again.\" I couldn't believe she didn't recognize me. "
    "But then she suddenly held my hand and asked, \"Will you come visit me tomorrow?\" I promised I would. "
    "The next morning, I arrived with her favourite flowers. But my mom was standing outside her room, crying. "
    "Grandma had passed away during the night. I thought I'd never hear her call me by my name again. "
    "Then Mom handed me something she found under Grandma's pillow. It was a small notebook filled with my name. "
    "Every page had the same sentence written in Grandma's handwriting. \"Today, I forgot my Noah again. "
    "But I hope he never forgets how much his grandma loves him.\" I turned to the last page. And there was "
    "one final sentence. \"If you're reading this, my little boy, I'm sorry I couldn't remember your face. "
    "But loving you was the one thing I never forgot.\""
)

PARTS = [
    os.path.join(UPLOAD_DIR, f"uploaded_media_{i}_1798351758625.mp3")
    for i in range(4)
]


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
    # Respect storyboard pauses: beat before photo section, beat before crying/loss, beat before final note reveal
    gaps = [0.28, 0.45, 0.32]
    part_offsets = []
    t_cursor = 0.18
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

    # Add 3.2s emotional ending hold after "loving you was the one thing I never forgot." (Scene 25-26 hold & slow fade!)
    segs.append(np.zeros(int(3.20 * sr), dtype=np.float32))
    full = np.concatenate(segs)
    pcm16 = np.clip(full * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(OUT_VO_WAV, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm16.tobytes())

    total_dur = len(full) / sr
    print(f"VO STITCHED: {OUT_VO_WAV} dur={total_dur:.3f}s frames@30={int(round(total_dur * 30))}")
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
