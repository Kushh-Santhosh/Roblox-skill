"""Mixes Reel 005 ('The Grandma Who Never Forgot Her Love') Audio — VO + STORY SFX ONLY (NO background music).
Creator handles background music separately. Keeps door creak, subtle clock ticks, page turns, morning birds,
hand touch, and teardrop Foley crisply balanced beneath Noah's narration.
"""
import json
import os
import subprocess

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
VO_WAV = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel005/reel005_vo_full.wav")
TRANS_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_005.json")
SFX_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Sound Effects")
OUT_M4A = os.path.join(ROOT_STUDIO, "three_studio/public/audio/reel005_audio.m4a")


def find_t(words, substr, after=0.0):
    for w in words:
        if w["start"] >= after and substr in w["word"].lower():
            return w["start"]
    return None


def main():
    os.makedirs(os.path.dirname(OUT_M4A), exist_ok=True)
    with open(TRANS_JSON) as f:
        words = json.load(f)["words"]

    t_album = find_t(words, "album", 16.5) or 19.6
    t_smile = find_t(words, "smiles", 20.0) or 21.5
    t_hand = find_t(words, "hand", 34.0) or 35.3
    t_morn = find_t(words, "morning", 39.0) or 39.8
    t_pillow = find_t(words, "pillow", 51.0) or 52.8
    t_page = find_t(words, "page", 55.0) or 56.3
    t_tear = find_t(words, "loves", 62.5) or 63.6
    t_last = find_t(words, "last", 64.5) or 65.4

    cues = [
        ("door_open_creak.wav", 0.12, 0.28, 1.35, 0.35),
        ("clock_tick.wav", 10.60, 0.16, 3.20, 0.50),
        ("book_page_turn.wav", max(16.8, t_album - 0.6), 0.34, 1.4, 0.25),
        ("book_page_turn.wav", t_smile - 0.3, 0.32, 1.4, 0.25),
        ("pop_soft.wav", t_hand - 0.05, 0.20, None, 0),
        ("morning_birds.wav", max(39.4, t_morn - 0.3), 0.20, 2.75, 0.55),
        ("book_page_turn.wav", t_pillow - 0.4, 0.35, 1.4, 0.25),
        ("book_page_turn.wav", t_page - 0.5, 0.32, 1.4, 0.25),
        ("drip.wav", t_tear - 0.15, 0.30, None, 0),
        ("book_page_turn.wav", t_last - 0.4, 0.36, 1.5, 0.25),
    ]

    inputs = ["-i", VO_WAV]
    filters = ["[0:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=1.0[vo];"]
    labels = ["[vo]"]
    valid = 0
    for idx, (fname, start_s, vol, trim_dur, fade_out) in enumerate(cues, start=1):
        p = os.path.join(SFX_DIR, fname)
        if not os.path.exists(p):
            print("WARNING missing SFX:", fname)
            continue
        valid += 1
        delay_ms = max(0, int(round(start_s * 1000)))
        inputs += ["-i", p]
        chain = f"[{idx}:a]aformat=sample_rates=44100:channel_layouts=stereo"
        if trim_dur is not None:
            chain += f",atrim=duration={trim_dur}"
            if fade_out > 0:
                fade_st = max(0.05, trim_dur - fade_out)
                chain += f",afade=t=out:st={fade_st:.2f}:d={fade_out:.2f}"
        chain += f",volume={vol:.3f},adelay={delay_ms}|{delay_ms}[s{idx}];"
        filters.append(chain)
        labels.append(f"[s{idx}]")

    mix = "".join(labels) + f"amix=inputs={len(labels)}:duration=first:normalize=0,alimiter=limit=0.95[out]"
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y", *inputs, "-filter_complex", "".join(filters) + mix, "-map", "[out]", "-c:a", "aac", "-b:a", "192k", OUT_M4A]
    subprocess.run(cmd, check=True)
    print(f"REEL 005 VO + {valid} SFX-ONLY MIX OK (NO BG MUSIC) -> {OUT_M4A}")


if __name__ == "__main__":
    main()
