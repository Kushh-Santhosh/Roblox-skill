"""Stitches the 5 uploaded VO clips for 'confession-booth' with distinct character voices:
- Narrator (Jake): natural voice
- Girlfriend Emily: higher female pitch (+5.1 semitones / 1.34x) + bright EQ
- Dad: deeper father pitch (-3.2 semitones / 0.83x) + warm chest EQ
- Real Priest (Father): older gravitas pitch (-1.8 semitones / 0.90x)

Usage: .venv/bin/python projects/confession-booth/process_vo.py
"""
import os
import subprocess
import tempfile
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
UP_DIR = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
OUT_WAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "narration.wav")

CLIPS = {
    0: os.path.join(UP_DIR, "uploaded_media_0_1797333866333.mp3"),
    1: os.path.join(UP_DIR, "uploaded_media_1_1797333866333.mp3"),
    2: os.path.join(UP_DIR, "uploaded_media_1797334458708.mp3"),
    3: os.path.join(UP_DIR, "uploaded_media_3_1797333866333.mp3"),
    4: os.path.join(UP_DIR, "uploaded_media_4_1797333866333.mp3"),
}

# (clip_idx, start_s, end_s, voice_role)
SEGMENTS = [
    (0, 0.00, 14.48, "narrator"),
    (1, 0.00, 0.81, "narrator"),      # "She sighed,"
    (1, 0.81, 5.58, "emily"),         # "I don't love my boyfriend anymore. I've been cheating on him every weekend."
    (1, 5.58, 16.05, "narrator"),     # "What?! ... She ran out crying."
    (2, 0.00, 5.23, "narrator"),      # "Next, my own dad stepped in. ... He said,"
    (2, 5.23, 7.72, "dad"),           # "I've been hiding a huge secret from my family."
    (3, 0.00, 3.24, "narrator"),      # "I asked, what secret? He whispered,"
    (3, 3.24, 8.32, "dad"),           # "My son isn't actually mine. He's adopted, and he still doesn't know."
    (3, 8.32, 16.65, "narrator"),     # "My blood ran cold. I shouted, ... Get out!"
    (4, 0.00, 8.28, "narrator"),      # "A minute later, a real priest ... He sighed."
    (4, 8.28, 13.72, "father"),       # "I miss my old friend Jake. He died five years ago dressed just like that."
    (4, 13.72, 17.38, "narrator"),    # "My heart stopped. Then he whispered through the screen."
    (4, 17.38, 21.05, "father"),      # "Anyway, I think it's time you left this booth, Jake."
]

FILTERS = {
    "narrator": "anull",
    "emily": f"asetrate=48000*1.34,aresample=48000,atempo={1/1.34:.6f},highpass=f=150,equalizer=f=3200:t=q:w=1.2:g=3.0,volume=1.10",
    "dad": f"asetrate=48000*0.83,aresample=48000,atempo={1/0.83:.6f},equalizer=f=170:t=q:w=1.0:g=3.0,volume=1.15",
    "father": f"asetrate=48000*0.90,aresample=48000,atempo={1/0.90:.6f},equalizer=f=220:t=q:w=1.0:g=2.0,volume=1.10",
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
