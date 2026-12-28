"""Stitches all 6 uploaded VO clips for 'pointing-bodies', keeping narration & Mom crisp
and pitch-shifting Silas's final possessed father line ("Morning, honey. Who's next?")
deep and ominous (-4.8 semitones / 0.758x).

Usage: .venv/bin/python projects/pointing-bodies/process_vo.py
"""
import os
import subprocess
import tempfile
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
UP_DIR = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
OUT_WAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "narration.wav")

CLIPS = {
    0: os.path.join(UP_DIR, "uploaded_media_0_1797694200087.mp3"),
    1: os.path.join(UP_DIR, "uploaded_media_1_1797694200087.mp3"),
    2: os.path.join(UP_DIR, "uploaded_media_2_1797694200087.mp3"),
    3: os.path.join(UP_DIR, "uploaded_media_3_1797694200087.mp3"),
    4: os.path.join(UP_DIR, "uploaded_media_4_1797694200087.mp3"),
    5: os.path.join(UP_DIR, "uploaded_media_5_1797694200087.mp3"),
}

SEGMENTS = [
    (0, 0.00, 18.70, "narrator"),
    (1, 0.00, 17.90, "narrator"),
    (2, 0.00, 14.80, "narrator"),
    (3, 0.00, 16.78, "narrator"),
    (4, 0.00, 17.25, "narrator"),
    (5, 0.00, 15.80, "narrator"),
    (5, 15.80, 17.80, "killerFather"),  # "Morning, honey. Who's next?"
]

FILTERS = {
    "narrator": "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-45dB",
    "killerFather": f"asetrate=48000*0.758,aresample=48000,atempo={1/0.758:.6f},lowpass=f=4500,bass=g=4,volume=1.18",
}

def main():
    with tempfile.TemporaryDirectory() as td:
        parts = []
        for idx, (cidx, t0, t1, role) in enumerate(SEGMENTS):
            out_p = os.path.join(td, f"seg_{idx:02d}_{role}.wav")
            af = f"atrim=start={t0}:end={t1},asetpts=PTS-STARTPTS,{FILTERS[role]},afade=t=in:st=0:d=0.015"
            subprocess.run(
                [FFMPEG, "-y", "-v", "error", "-i", CLIPS[cidx], "-ac", "1", "-ar", "48000", "-af", af, out_p],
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
            [FFMPEG, "-y", "-v", "error", "-i", raw_wav, "-ac", "1", "-ar", "48000",
             "-af", "loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000", OUT_WAV],
            check=True,
        )
    print(f"Wrote {OUT_WAV}")

if __name__ == "__main__":
    main()
