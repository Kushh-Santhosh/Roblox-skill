"""Stitches all 8 VO clips for 'blue-mug' (trimming duplicate lead-in on Clip 5)
and trims the user's clapping SFX into sfx/clap.wav.

Usage: .venv/bin/python projects/blue-mug/process_vo.py
"""
import os
import subprocess
import tempfile
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
UP_DIR = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.dirname(os.path.dirname(HERE))
OUT_WAV = os.path.join(HERE, "narration.wav")
OUT_CLAP = os.path.join(STUDIO, "sfx", "clap.wav")

CLIPS = {
    "c0":   os.path.join(UP_DIR, "uploaded_media_0_1797606119098.mp3"),
    "c1":   os.path.join(UP_DIR, "uploaded_media_1_1797606119098.mp3"),
    "c2":   os.path.join(UP_DIR, "uploaded_media_2_1797606119098.mp3"),
    "c3":   os.path.join(UP_DIR, "uploaded_media_3_1797606119098.mp3"),
    "cmid": os.path.join(UP_DIR, "uploaded_media_0_1797606405263.mp3"),
    "c4":   os.path.join(UP_DIR, "uploaded_media_4_1797606119098.mp3"),
    "c5":   os.path.join(UP_DIR, "uploaded_media_5_1797606119098.mp3"),
    "c6":   os.path.join(UP_DIR, "uploaded_media_6_1797606119098.mp3"),
    "clap": os.path.join(UP_DIR, "uploaded_media_1_1797606405263.mp3"),
}

# (clip_key, start_s, end_s_or_None, role)
SEGMENTS = [
    ("c0",   0.00, 19.10, "narrator"),  # Hook + blue mug + dad hot mug + nobody smiled
    ("c1",   0.00,  5.78, "narrator"),  # Mom Paris + Emma stared straight at me and asked
    ("c2",   0.00,  2.14, "female"),    # Emma: "Babe, pass the red mug, please?" (real female voice)
    ("c3",   0.00, 10.10, "narrator"),  # Heart pounded + I'm sorry. That mug is blue.
    ("cmid", 0.00, 10.38, "narrator"),  # Dead silence + clapping + Asch Conformity Study: 75%...
    ("c4",   0.00, 12.75, "narrator"),  # He smiled + burnt pie + Emma whispered frantically
    ("c5",   1.60,  3.20, "female"),    # Emma trimmed: "Say delicious!"
    ("c6",   0.00,  3.08, "narrator"),  # I stared at the smoke and blurted, Best pie...
]

FILTERS = {
    "narrator": "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB",
    "female": "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB,highpass=f=130,volume=1.08",
}

def main():
    with tempfile.TemporaryDirectory() as td:
        parts = []
        for idx, (key, t0, t1, role) in enumerate(SEGMENTS):
            out_p = os.path.join(td, f"seg_{idx:02d}.wav")
            af = (
                f"atrim=start={t0}:end={t1},asetpts=PTS-STARTPTS,"
                f"{FILTERS[role]},"
                f"afade=t=in:st=0:d=0.015,afade=t=out:st={max(0.1, (t1-t0)-0.08):.2f}:d=0.03"
            )
            # Re-clean trim safely using simple highpass + start trim + micro fade without risky duration subtraction after silenceremove
            af_safe = f"atrim=start={t0}:end={t1},asetpts=PTS-STARTPTS,{FILTERS[role]},afade=t=in:st=0:d=0.015"
            subprocess.run(
                [FFMPEG, "-y", "-v", "error", "-i", CLIPS[key], "-ac", "1", "-ar", "48000", "-af", af_safe, out_p],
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
    # Trim clean solo slow-clap sequence (0.55s -> 2.65s) into sfx/clap.wav
    subprocess.run(
        [FFMPEG, "-y", "-v", "error", "-i", CLIPS["clap"], "-ac", "1", "-ar", "48000",
         "-af", "atrim=start=0.55:end=2.65,asetpts=PTS-STARTPTS,highpass=f=120,loudnorm=I=-15:TP=-2:LRA=9,afade=t=in:st=0:d=0.02,afade=t=out:st=1.90:d=0.20",
         OUT_CLAP],
        check=True,
    )
    print(f"Wrote {OUT_WAV} and {OUT_CLAP}")

if __name__ == "__main__":
    main()
