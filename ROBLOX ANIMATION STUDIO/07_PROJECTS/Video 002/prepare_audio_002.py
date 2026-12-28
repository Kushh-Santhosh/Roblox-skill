"""Step 6.1: Merge 6 Reel 002 VO clips -> transcribe exact word timestamps -> layer minimal grounded SFX (ZERO BG music)."""
import json
import os
import subprocess
import sys

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
UP = "/Users/saitejas/.gemini/antigravity/brain/1845b0ff-48c4-4bbb-a159-649ea351fc83/.user_uploaded"
PROJ = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/07_PROJECTS/Video 002"
SFX_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/06_AUDIO/Sound Effects"
OUT_PUB = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio/public"
os.makedirs(PROJ, exist_ok=True)
os.makedirs(os.path.join(OUT_PUB, "audio"), exist_ok=True)

CLIPS = [os.path.join(UP, f"uploaded_media_{i}_1798221551051.mp3") for i in range(6)]
VO_WAV = os.path.join(PROJ, "vo_merged.wav")
TRANS_JSON = os.path.join(OUT_PUB, "transcript_words_002.json")
FINAL_AUDIO = os.path.join(OUT_PUB, "audio/reel002_audio.m4a")

SCRIPT_PROMPT = (
    "In this world, everyone can travel exactly 10 seconds into the past. You see, people use it for everything. "
    "If you drop your lunch, rewind. If you miss the school bus, rewind. Even teachers rewind when they make mistakes. "
    "But I was born different. Instead of going 10 seconds into the past, I can see 10 seconds into the future. "
    "Everyone thought my power was useless because I couldn't change what I saw. My name is Milo, and I was the only kid in school who couldn't rewind. "
    "Then one morning, something strange happened. While riding the school bus, I suddenly saw everyone screaming, the windows shattering, and the entire bus falling off a bridge. "
    "I blinked, and everything was normal again. I looked outside. We were approaching the same bridge. "
    "I screamed at the driver to stop, but he didn't believe me. I tried warning the other kids, but they laughed. "
    "Then I saw it again. Ten seconds into the future, the bridge was collapsing. I knew I couldn't stop the disaster alone, but then I remembered something. "
    "Everyone else could rewind. I shouted, When I say NOW, rewind and run! Nobody understood, but I kept watching the future. "
    "I saw the first crack appear. Then the second. I counted down. Three, two, one. NOW! "
    "Everyone rewound 10 seconds and jumped off the bus toward the roadside. "
    "I couldn't rewind, so I used my future vision to find the safest path and ran with them. "
    "Seconds later, the bridge collapsed, and the empty bus fell into the river. "
    "Everyone stood there in silence. We had all survived. Then a little girl ran toward me and hugged me. "
    "She said, You saved us! For the first time, I didn't feel different. I finally understood that I didn't need to change the past to save someone. Sometimes, seeing what's coming is enough."
)


def merge_vo():
    # Concatenate 6 VO MP3s cleanly with 0.14s gaps + 1.8s clean tail pad for ending wide pull-away!
    inputs = []
    filter_parts = []
    for i, c in enumerate(CLIPS):
        inputs += ["-i", c]
        pad = 0.14 if i < 5 else 1.80
        filter_parts.append(f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=pad_dur={pad}[a{i}];")
    cat = "".join(f"[a{i}]" for i in range(6)) + "concat=n=6:v=0:a=1,dynaudnorm=f=150:g=11[vo]"
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y", *inputs, "-filter_complex", "".join(filter_parts) + cat, "-map", "[vo]", VO_WAV]
    subprocess.check_call(cmd)
    print("MERGED VO:", VO_WAV)


def transcribe():
    import wave
    import numpy as np
    from faster_whisper import WhisperModel
    vo_16k = os.path.join(PROJ, "vo_16k.wav")
    subprocess.check_call([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", VO_WAV, "-ar", "16000", "-ac", "1", vo_16k])
    with wave.open(vo_16k, "rb") as wf:
        arr = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(arr, word_timestamps=True, initial_prompt=SCRIPT_PROMPT)
    words = []
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
    with open(TRANS_JSON, "w") as f:
        json.dump({"words": words}, f, indent=2)
    print(f"TRANSCRIBED {len(words)} words -> {TRANS_JSON}")
    for w in words:
        if any(k in w["word"].lower() for k in [
            "world", "lunch", "bus", "teachers", "different", "future", "milo", "morning",
            "screaming", "shattering", "blinked", "outside", "driver", "laughed", "collapsing",
            "alone", "rewind", "shouted", "now", "crack", "second", "three", "jumped",
            "river", "survived", "girl", "saved", "first", "understood", "enough"
        ]):
            print(f"  {w['start']:6.2f}..{w['end']:6.2f}: {w['word']}")


def mix_audio():
    # Read exact timestamps from transcribed words for surgical minimal SFX!
    with open(TRANS_JSON) as f:
        words = json.load(f)["words"]

    def find_t(substr, after=0.0):
        for w in words:
            if w["start"] >= after and substr in w["word"].lower():
                return w["start"]
        return None

    events = []
    # Minimal grounded physical & time-effect SFX ONLY (zero music!)
    t_rew1 = find_t("past", 2.0) or 3.8
    events.append(("whoosh_short.wav", t_rew1, 0.24))

    t_lunch = find_t("lunch", 4.0)
    if t_lunch: events.append(("whoosh_quick.wav", t_lunch + 0.45, 0.26))

    t_bus1 = find_t("bus", 7.0)
    if t_bus1: events.append(("whoosh_quick.wav", t_bus1 + 0.45, 0.26))

    t_teach = find_t("mistakes", 10.0)
    if t_teach: events.append(("whoosh_quick.wav", t_teach + 0.15, 0.24))

    t_fut1 = find_t("future", 14.0)
    if t_fut1: events.append(("ting.wav", t_fut1 - 0.15, 0.20))

    t_shat = find_t("shattering", 24.0)
    if t_shat: events.append(("break.wav", t_shat, 0.36))

    t_bridge_col = find_t("collapsing", 41.0)
    if t_bridge_col: events.append(("break.wav", t_bridge_col - 0.2, 0.30))

    t_c1 = find_t("crack", 54.0)
    if t_c1: events.append(("snap.wav", t_c1, 0.38))
    t_c2 = find_t("second", (t_c1 or 55.0) + 0.4)
    if t_c2: events.append(("snap.wav", t_c2, 0.40))

    t_now = find_t("now", 59.0)
    if t_now:
        events.append(("whoosh-1.wav", t_now, 0.34))
        events.append(("ting.wav", t_now + 0.05, 0.22))

    t_river = find_t("river", 67.0)
    if t_river:
        events.append(("break.wav", t_river - 1.1, 0.32))
        events.append(("splash.wav", t_river - 0.35, 0.46))

    inputs = ["-i", VO_WAV]
    filters = ["[0:a]volume=1.0[vo];"]
    labels = ["[vo]"]
    for idx, (sfx_name, t_ms_s, vol) in enumerate(events, start=1):
        p = os.path.join(SFX_DIR, sfx_name)
        if not os.path.exists(p):
            continue
        delay_ms = max(0, int(round(t_ms_s * 1000)))
        inputs += ["-i", p]
        filters.append(f"[{idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume={vol},adelay={delay_ms}|{delay_ms}[s{idx}];")
        labels.append(f"[s{idx}]")

    mix = "".join(labels) + f"amix=inputs={len(labels)}:duration=first:normalize=0,alimiter=limit=0.94[out]"
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y", *inputs, "-filter_complex", "".join(filters) + mix, "-map", "[out]", "-c:a", "aac", "-b:a", "192k", FINAL_AUDIO]
    subprocess.check_call(cmd)
    print(f"MIXED REEL 002 AUDIO ({len(events)} targeted SFX cues, ZERO BG music) -> {FINAL_AUDIO}")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode in ("all", "prep"):
        merge_vo()
        transcribe()
    if mode in ("all", "mix"):
        mix_audio()
