"""Step 2 Audio Mix: Reel 004 ('My Shadow Kept Trying To Kill Me') — Clean Atmospheric Thriller SFX-ONLY.
Zero background music unless requested; layers sharp glass shatters, heavy creature slams, smoky whooshes,
stair tumbles, shadow shield dome boom, and a sharp tension cutoff right at the final cliffhanger cut-to-black!
"""
import json
import os
import subprocess

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
VO_WAV = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel004/reel004_vo_full.wav")
TRANS_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_004.json")
SFX_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Sound Effects")
OUT_M4A = os.path.join(ROOT_STUDIO, "three_studio/public/audio/reel004_audio.m4a")


def find_t(words, substr, after=0.0):
    for w in words:
        if w["start"] >= after and substr in w["word"].lower():
            return w["start"]
    return None


def main():
    os.makedirs(os.path.dirname(OUT_M4A), exist_ok=True)
    with open(TRANS_JSON) as f:
        words = json.load(f)["words"]

    cues = []

    # 1.1 Aerial Hook: superpowers reveal whoosh + car lift rumble + shield pop
    cues.append(("transition.wav", 0.08, 0.20, 0.70, 0.15))
    cues.append(("whoosh-1.wav", 1.55, 0.22, None, 0))

    # 1.2 Ball blocked independently by Shadow!
    t_block = find_t(words, "blocks", 3.0) or find_t(words, "protect", 3.0) or 5.2
    cues.append(("whoosh_quick.wav", t_block - 0.55, 0.24, None, 0))
    cues.append(("hit.wav", t_block - 0.15, 0.36, 0.55, 0.15))

    # 1.3 Training ground montage: Punch Dummy -> Fly -> Shield!
    t_fight = find_t(words, "fight", 6.0) or 7.1
    cues.append(("extra_hit.wav", t_fight + 0.10, 0.34, 0.65, 0.15))
    t_fly = find_t(words, "fly", 7.0) or 8.3
    cues.append(("whoosh_air.wav", t_fly, 0.26, None, 0))
    t_shd = find_t(words, "shields", 8.0) or 9.6
    cues.append(("pop_soft_in.wav", t_shd - 0.10, 0.28, None, 0))

    # 1.4 Quiet street creepy turn
    t_kill = find_t(words, "kill", 10.5) or 13.4
    cues.append(("riser.wav", max(11.0, t_kill - 0.8), 0.18, 1.1, 0.2))

    # 2.1 Bedroom: Pull out of bed!
    t_pull = find_t(words, "pull", 14.0) or 16.5
    cues.append(("whoosh-2.wav", t_pull - 0.10, 0.25, None, 0))
    cues.append(("drop.wav", t_pull + 0.45, 0.30, None, 0))

    # 2.2 School staircase push & tumble!
    t_push = find_t(words, "pushed", 17.5) or 18.6
    cues.append(("whoosh_quick.wav", t_push - 0.05, 0.26, None, 0))
    cues.append(("hit.wav", t_push + 0.22, 0.32, 0.45, 0.1))
    cues.append(("drop.wav", t_push + 0.55, 0.34, None, 0))

    # 2.3 Choking gasp & struggle!
    t_choke = find_t(words, "choke", 19.5) or 20.6
    cues.append(("riser.wav", t_choke - 0.20, 0.20, 1.0, 0.2))
    cues.append(("whoosh_short.wav", t_choke + 0.75, 0.24, None, 0))

    # 3.1/3.2 Bed wake + quiet wind outside window
    t_win = find_t(words, "window", 26.5) or 29.3
    cues.append(("pop_soft.wav", t_win - 0.20, 0.18, None, 0))

    # 3.3 Thrown violently across bedroom!
    t_threw = find_t(words, "threw", 32.5) or 35.1
    cues.append(("whoosh-1.wav", t_threw - 0.25, 0.32, None, 0))
    cues.append(("extra_hit.wav", t_threw + 0.35, 0.40, 0.75, 0.2))

    # 4.1 WINDOW SHATTER CRASH!
    t_crash = find_t(words, "crashed", 37.5) or 38.6
    cues.append(("break.wav", t_crash - 0.06, 0.55, 1.25, 0.25))
    cues.append(("hit.wav", t_crash + 0.04, 0.48, 0.75, 0.2))

    # 4.2 Giant Darkness Creature climbs in!
    t_dark = find_t(words, "darkness", 39.5) or 41.8
    cues.append(("hit.wav", t_dark - 0.55, 0.42, 0.65, 0.2))
    cues.append(("riser_burst.wav", t_dark - 0.20, 0.28, 1.2, 0.25))

    # 4.3/4.4 Hallway chase + dragged behind wall & sofa!
    t_drag = find_t(words, "dragging", 44.5) or 46.5
    cues.append(("whoosh-2.wav", t_drag - 0.45, 0.28, None, 0))
    cues.append(("whoosh-3.wav", t_drag + 0.55, 0.30, None, 0))
    cues.append(("extra_hit.wav", t_drag + 0.90, 0.36, 0.65, 0.15))

    # 5.3 Sudden creature lunge dodge!
    t_atk = find_t(words, "attacked", 53.5) or 55.2
    cues.append(("whoosh_quick.wav", t_atk - 0.15, 0.32, None, 0))

    # 6.1 GIANT BLACK SHIELD DOME EXPANSION & TRAP!
    t_shield = find_t(words, "shield", 62.5) or 65.4
    cues.append(("riser_burst.wav", t_shield - 1.35, 0.34, 1.4, 0.15))
    cues.append(("thunder.wav", t_shield - 0.25, 0.50, 2.2, 0.7))
    cues.append(("extra_hit.wav", t_shield - 0.05, 0.45, 0.85, 0.2))

    # 6.2/6.3 Warm understanding touch
    t_und = find_t(words, "understood", 66.0) or 67.6
    cues.append(("bell_pop.wav", t_und + 0.25, 0.22, None, 0))

    # 6.5/6.6 Terrifying sky-pointing shadows -> sharp horror sting right on whip-turn!
    t_sky = find_t(words, "sky", 74.5) or 76.2
    cues.append(("riser.wav", t_sky + 0.20, 0.28, 2.8, 0.15))
    cues.append(("snap.wav", 80.15, 0.42, None, 0))  # Crisp terrifying cut-to-black sting!

    inputs = ["-i", VO_WAV]
    filters = ["[0:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=1.0[vo];"]
    labels = ["[vo]"]
    valid_count = 0

    for idx, (fname, start_s, vol, trim_dur, fade_out) in enumerate(cues, start=1):
        p = os.path.join(SFX_DIR, fname)
        if not os.path.exists(p):
            print("WARNING missing SFX:", fname)
            continue
        valid_count += 1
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
    print(f"REEL 004 SFX-ONLY MIX OK ({valid_count} SFX cues) -> {OUT_M4A}")


if __name__ == "__main__":
    main()
