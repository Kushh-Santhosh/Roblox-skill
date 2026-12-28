"""Step 2 Audio Mix V2: Reel 003 ('Pure White Heart') — Clean SFX-ONLY (ZERO BG music, NO horror screech).
Removes `riser_fear.wav` & `crowd_panic.wav` on monster entrance per creator note; replaces with heavy
seismic footsteps (`hit`), building smash debris (`break`/`drop`), teleport burst, flight whooshes,
staggered white-particle swells, and clean intentional silence before emotional whispers.
"""
import json
import os
import subprocess

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
ROOT_STUDIO = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO"
VO_WAV = os.path.join(ROOT_STUDIO, "06_AUDIO/Voiceovers/reel003/reel003_vo_full.wav")
TRANS_JSON = os.path.join(ROOT_STUDIO, "three_studio/public/transcript_words_003.json")
SFX_DIR = os.path.join(ROOT_STUDIO, "06_AUDIO/Sound Effects")
OUT_M4A = os.path.join(ROOT_STUDIO, "three_studio/public/audio/reel003_audio.m4a")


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

    # Shot 1 Hook: Diverse superpower montage cues (fire, ice, lightning, levitate)
    cues.append(("transition.wav", 0.08, 0.22, 0.70, 0.15))
    cues.append(("fire.wav", 0.65, 0.14, 1.35, 0.35))
    t_super = find_t(words, "superpower", 1.0) or 1.9
    cues.append(("pop_soft_in.wav", t_super, 0.32, None, 0))
    cues.append(("whoosh_short.wav", 3.10, 0.24, None, 0))

    # Shot 2: Kids turn 13 ceremony (`sequential Red -> Purple -> Green chest awakenings`)
    t_13 = find_t(words, "13", 4.5) or 6.1
    cues.append(("whoosh-1.wav", t_13 - 0.85, 0.22, None, 0))
    cues.append(("loading_anim.wav", t_13 + 0.15, 0.18, 1.4, 0.3))
    cues.append(("pop.wav", t_13 + 0.55, 0.32, None, 0))
    cues.append(("pop_b.wav", t_13 + 1.25, 0.32, None, 0))
    cues.append(("pop_c.wav", t_13 + 1.95, 0.32, None, 0))

    # Shot 3: Anger -> lifts car on street + cracked pavement
    t_ang = find_t(words, "anger", 7.5) or 9.0
    cues.append(("whoosh_quick.wav", t_ang - 0.10, 0.26, None, 0))
    cues.append(("hit.wav", t_ang + 0.45, 0.32, 0.75, 0.2))
    cues.append(("break.wav", t_ang + 0.90, 0.30, 0.70, 0.15))

    # Shot 4: Fear -> invisible + instant teleport burst
    t_fear = find_t(words, "fear", 9.5) or 10.6
    cues.append(("whoosh_short.wav", t_fear, 0.26, None, 0))
    cues.append(("pop_soft_in.wav", t_fear + 0.55, 0.34, None, 0))  # Crisp teleport snap!

    # Shot 5: Love -> realistic wound healing sparkle
    t_love = find_t(words, "love", 11.5) or 12.2
    cues.append(("bell_pop.wav", t_love + 0.10, 0.32, None, 0))
    cues.append(("loading_soft.wav", t_love + 0.35, 0.24, 1.1, 0.35))

    # Shot 6: Leo walks up sadly (no glow)
    t_leo = find_t(words, "leo", 13.5) or 14.5
    cues.append(("whoosh_air.wav", t_leo - 0.15, 0.20, None, 0))

    # Shot 7 & 8: Orphanage Bedroom -> all kids laughing, Teacher closes file
    t_orph = find_t(words, "orphanage", 17.0) or 18.2
    cues.append(("transition.wav", t_orph - 0.65, 0.16, 0.7, 0.2))
    t_stop_test = find_t(words, "stopped", 22.0) or 23.4
    cues.append(("snap.wav", t_stop_test + 0.25, 0.34, None, 0))

    # Shot 9: Monster attacks city (`REMOVED riser_fear horror screech & screaming crowd_panic! Clean grounded seismic steps + smashing buildings`)
    t_mon = find_t(words, "monster", 25.0) or 26.4
    cues.append(("hit.wav", t_mon - 0.45, 0.40, 0.65, 0.18))   # Heavy seismic footstep #1
    cues.append(("hit.wav", t_mon + 0.45, 0.44, 0.65, 0.18))   # Heavy seismic footstep #2
    cues.append(("break.wav", t_mon + 0.90, 0.38, 0.85, 0.2))  # Building shattering

    # Shot 10: Strongest heroes battle & knocked aside
    t_hero = find_t(words, "heroes", 27.5) or 28.5
    cues.append(("fire.wav", t_hero + 0.15, 0.16, 1.6, 0.40))
    cues.append(("extra_hit.wav", t_hero + 1.05, 0.40, 0.85, 0.2))
    cues.append(("drop.wav", t_hero + 1.85, 0.34, None, 0))

    # Shot 11: Orphanage collapses
    t_col = find_t(words, "collapse", 32.0) or 34.0
    cues.append(("break.wav", t_col - 1.15, 0.36, 0.85, 0.15))
    cues.append(("hit.wav", t_col - 0.30, 0.38, 0.85, 0.2))
    cues.append(("drop.wav", t_col + 0.20, 0.32, None, 0))

    # Shot 12 & 14: Whip turn to little girl + failed rock lift -> INTENTIONAL SILENCE before crying!
    t_not = find_t(words, "noticed", 35.0) or 36.2
    cues.append(("whoosh-2.wav", t_not - 0.15, 0.24, None, 0))
    t_heavy = find_t(words, "heavy", 41.0) or 42.1
    cues.append(("extra_hit.wav", t_heavy - 0.05, 0.26, 0.60, 0.2))

    # Shot 16 & 17: Pure White Heart ignites brightly!
    t_glow = find_t(words, "glowing", 45.0) or 46.2
    cues.append(("riser.wav", max(44.4, t_glow - 1.05), 0.24, 1.05, 0.05))
    cues.append(("riser_burst.wav", t_glow - 0.05, 0.36, 1.35, 0.25))
    cues.append(("bell_pop.wav", t_glow + 0.10, 0.34, None, 0))
    t_white = find_t(words, "white", 50.0) or 51.2
    cues.append(("loading_soft.wav", t_white - 0.25, 0.26, 1.1, 0.3))

    # Shot 18: Ground cracks & quake
    t_shook = find_t(words, "shook", 52.0) or 52.9
    cues.append(("break.wav", t_shook - 0.10, 0.38, 0.8, 0.2))
    cues.append(("hit.wav", t_shook + 0.05, 0.44, 0.85, 0.25))
    cues.append(("whoosh_air.wav", t_shook + 0.20, 0.28, None, 0))

    # Shot 20 & 21: White particles pouring from 15 NPCs into airborne Leo
    t_str = find_t(words, "strength", 59.0) or 61.0
    cues.append(("pop_soft_in.wav", t_str - 1.10, 0.26, None, 0))
    cues.append(("pop.wav", t_str - 0.45, 0.26, None, 0))
    cues.append(("loading_soft.wav", t_str + 1.40, 0.26, 1.3, 0.3))

    # Shot 22 & 23: Lifts textured rock, helps girl, punches Monster -> Monster doesn't flinch!
    t_lift = find_t(words, "lifted", 64.5) or 65.3
    cues.append(("whoosh-3.wav", t_lift - 0.08, 0.26, None, 0))
    cues.append(("break.wav", t_lift + 0.35, 0.28, 0.65, 0.2))
    t_alone = find_t(words, "alone", 68.5) or 69.8
    cues.append(("extra_hit.wav", t_alone - 0.65, 0.38, 0.7, 0.2))  # Leo punches Monster (`heavy metallic thud`)!

    # Shot 24..26: Crowd united -> White vortex surge -> Flying blast pushes Monster out!
    t_flow = find_t(words, "flowed", 74.5) or 76.2
    cues.append(("riser_burst.wav", t_flow - 0.45, 0.40, 1.8, 0.1))
    t_push = find_t(words, "push", 77.0) or 78.3
    cues.append(("whoosh-1.wav", t_push - 0.22, 0.36, None, 0))
    cues.append(("thunder.wav", t_push - 0.10, 0.54, 2.6, 0.8))
    cues.append(("extra_hit.wav", t_push + 0.02, 0.48, 0.9, 0.25))

    # Shot 27: 15 NPCs cheer below airborne Leo -> soft descent -> silent hug whisper -> final chime
    t_cheer = find_t(words, "cheered", 79.5) or 80.1
    cues.append(("crowd_cheer.wav", t_cheer - 0.10, 0.18, 2.2, 0.85))
    t_hug = find_t(words, "hugged", 85.5) or 86.6
    cues.append(("pop_soft.wav", t_hug + 0.05, 0.20, None, 0))
    t_und = find_t(words, "understood", 89.5) or 90.6
    cues.append(("bell_pop.wav", t_und + 0.55, 0.22, None, 0))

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
    print(f"REEL 003 SFX-ONLY V2 OK ({valid_count} SFX cues, horror screech removed) -> {OUT_M4A}")


if __name__ == "__main__":
    main()
