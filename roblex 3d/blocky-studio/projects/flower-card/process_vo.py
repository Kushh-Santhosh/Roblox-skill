"""Stitches the 3 uploaded VO clips for 'flower-card' with female voice pitch on Emma's dialogue:
- Narrator (Jake): natural voice
- Girlfriend Emma: female pitch (+5.1 semitones / 1.34x) + crisp presence EQ

Usage: .venv/bin/python projects/flower-card/process_vo.py
"""
import os
import subprocess
import tempfile
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
UP_DIR = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
OUT_WAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "narration.wav")

CLIPS = {
    0: os.path.join(UP_DIR, "uploaded_media_0_1797437804097.mp3"),
    1: os.path.join(UP_DIR, "uploaded_media_1_1797437804097.mp3"),
    2: os.path.join(UP_DIR, "uploaded_media_2_1797437804097.mp3"),
}

# (clip_idx, start_s, end_s, voice_role)
SEGMENTS = [
    (0, 0.00, 23.30, "narrator"),
    (1, 0.00, 4.60, "narrator"),
    (1, 4.60, 6.75, "emma"),       # "Oh my God, it finally happened!"
    (1, 6.75, 9.95, "narrator"),   # "I asked, what happened? She ignored me and called someone."
    (1, 9.95, 13.95, "emma"),      # "Mom, you were right! He actually picked the fake name."
    (1, 13.95, 17.70, "narrator"), # "I just stood there confused. Then Emma smiled and explained,"
    (1, 17.70, 24.82, "emma"),     # "Jake, Olivia is the fake name... You finally spotted it."
    (2, 0.00, 17.80, "narrator"),  # "I let out a huge sigh... started laughing again."
    (2, 17.80, 25.65, "emma"),     # "Relax, idiot... helping me plan it."
]

FILTERS = {
    "narrator": "anull",
    "emma": f"asetrate=48000*1.34,aresample=48000,atempo={1/1.34:.6f},highpass=f=150,equalizer=f=3200:t=q:w=1.2:g=3.0,volume=1.10",
}

def main():
    with tempfile.TemporaryDirectory() as td:
        parts = []
        for idx, (clip_idx, t0, t1, role) in enumerate(SEGMENTS):
            out_p = os.path.join(td, f"seg_{idx:02d}_{role}.wav")
            af = f"atrim=start={t0}:end={t1},asetpts=PTS-STARTPTS,{FILTERS[role]},afade=t=in:st=0:d=0.015"
            subprocess.run(
                [FFMPEG, "-y", "-v", "error", "-i", CLIPS[clip_idx], "-ac", "1", "-ar", "48000", "-af", af, out_p],
                check=True,
            )
            parts.append(out_p)
        concat_txt = os.path.join(td, "list.txt")
        with open(concat_txt, "w", encoding="utf-8") as f:
            for p in parts:
                f.write(f"file '{p}'\n")
        raw_wav = os.path.join(td, "stitched.wav")
        subprocess.run(
            [FFMPEG, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", concat_txt, "-c:a", "pcm_s16le", raw_wav],
            check=True,
        )
        subprocess.run(
            [
                FFMPEG, "-y", "-v", "error", "-i", raw_wav,
                "-ac", "1", "-ar", "48000",
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000",
                OUT_WAV,
            ],
            check=True,
        )
    print(f"Wrote {OUT_WAV}")

if __name__ == "__main__":
    main()
