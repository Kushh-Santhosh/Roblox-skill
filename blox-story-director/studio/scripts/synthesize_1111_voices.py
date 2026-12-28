#!/usr/bin/env python3
"""Synthesize all emotional character voices for '11:11 — The Unsent Message' (Profile B Prestige).

Implements VOICES.md + storyboard voice emotion rules:
- Noah: Kokoro 'rant' blend (am_puck 0.6 + am_michael 0.4), un-pitch-corrected asetrate speed-up
  per emotion (excited 1.32x +1.5dB, calm/tender 1.18-1.22x, sad 1.15x -2.5dB, whisper -4dB).
- Mia: Kokoro 'soft' blend (af_heart 0.7 + af_nicole 0.3, speed 0.95):
  - Year-old message lines: 300-3400 Hz phone band-pass EQ + slight shake + quiet room noise.
  - Real reply ("It's okay, Noah. Goodnight."): warm, slow, NO phone EQ.
- Jake: Kokoro 'am_fenrir' (young male, never Noah's voice), deadpan beat before 'five dollars.'
- faster-whisper word timings extracted from the FINAL assembled voice track and aligned to script.txt.
"""
from __future__ import annotations

import difflib
import json
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly

STUDIO_ROOT = Path(__file__).resolve().parent.parent
EP_DIR = STUDIO_ROOT.parent / "episodes" / "11-11-unsent-message"
KOKORO_DIR = STUDIO_ROOT / ".models" / "kokoro"
WHISPER_DIR = STUDIO_ROOT / ".models" / "whisper"
SR = 24000


def trim_sil(x: np.ndarray, thresh: float = 0.008, lead_s: float = 0.02, trail_s: float = 0.05) -> np.ndarray:
    x = np.asarray(x, dtype=np.float32).flatten()
    if x.size == 0:
        return x
    hop = int(SR * 0.01)
    nf = (x.size + hop - 1) // hop
    xp = np.pad(x, (0, nf * hop - x.size))
    rms = np.sqrt(np.mean(xp.reshape(nf, hop) ** 2, axis=1) + 1e-12)
    voiced = rms >= thresh
    if not np.any(voiced):
        return x
    first = int(np.argmax(voiced))
    last = int(len(voiced) - 1 - np.argmax(voiced[::-1]))
    s0 = max(0, first * hop - int(lead_s * SR))
    s1 = min(x.size, (last + 1) * hop + int(trail_s * SR))
    return x[s0:s1]


def ffmpeg_filter(arr: np.ndarray, af: str) -> np.ndarray:
    with tempfile.TemporaryDirectory() as td:
        in_p = Path(td) / "in.wav"
        out_p = Path(td) / "out.wav"
        sf.write(str(in_p), arr.astype(np.float32), SR, subtype="PCM_16")
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(in_p), "-af", af, "-ar", str(SR), "-ac", "1", str(out_p)],
            check=True,
        )
        out, _ = sf.read(str(out_p), dtype="float32")
        return np.asarray(out, dtype=np.float32).flatten()


def rms_normalize(arr: np.ndarray, target_rms: float = 0.10) -> np.ndarray:
    r = float(np.sqrt(np.mean(arr * arr) + 1e-12))
    if r < 1e-6:
        return arr
    return np.clip(arr * (target_rms / r), -0.95, 0.95)


def db_gain(arr: np.ndarray, db: float) -> np.ndarray:
    return np.clip(arr * (10.0 ** (db / 20.0)), -0.98, 0.98)


def synth_noah(kokoro: Kokoro, style: np.ndarray, text: str, rant_speed: float = 1.24, gain_db: float = 0.0, extra_af: str = "") -> np.ndarray:
    raw, _ = kokoro.create(text, voice=style, speed=1.0, lang="en-us")
    trimmed = trim_sil(raw, lead_s=0.015, trail_s=0.03)
    rate = int(round(SR * rant_speed))
    af = f"asetrate={rate},aresample={SR}"
    if extra_af:
        af = f"{af},{extra_af}"
    proc = ffmpeg_filter(trimmed, af)
    proc = rms_normalize(proc, 0.10)
    return db_gain(proc, gain_db)


def synth_mia(kokoro: Kokoro, style: np.ndarray, text: str, speed: float = 0.95, phone_eq: bool = False, gain_db: float = 0.0) -> np.ndarray:
    raw, _ = kokoro.create(text, voice=style, speed=speed, lang="en-us")
    trimmed = trim_sil(raw, lead_s=0.02, trail_s=0.05)
    if phone_eq:
        # Band-pass 300-3400 Hz + subtle tremolo/shake + faint room noise
        proc = ffmpeg_filter(trimmed, "highpass=f=300,lowpass=f=3400,tremolo=f=5.5:d=0.18")
        rng = np.random.default_rng(1111)
        noise = rng.normal(0, 0.0025, size=proc.size).astype(np.float32)
        proc = rms_normalize(proc, 0.088) + noise
    else:
        proc = rms_normalize(trimmed, 0.095)
    return db_gain(proc, gain_db)


def synth_jake(kokoro: Kokoro, style: np.ndarray, text: str, speed: float = 1.0, gain_db: float = 0.0) -> np.ndarray:
    raw, _ = kokoro.create(text, voice=style, speed=speed, lang="en-us")
    trimmed = trim_sil(raw, lead_s=0.015, trail_s=0.04)
    return db_gain(rms_normalize(trimmed, 0.098), gain_db)


def sil(sec: float) -> np.ndarray:
    return np.zeros(max(0, int(round(sec * SR))), dtype=np.float32)


def main() -> int:
    EP_DIR.mkdir(parents=True, exist_ok=True)
    kokoro = Kokoro(str(KOKORO_DIR / "kokoro-v1.0.onnx"), str(KOKORO_DIR / "voices-v1.0.bin"))
    noah_style = np.add(kokoro.get_voice_style("am_puck") * 0.6, kokoro.get_voice_style("am_michael") * 0.4)
    mia_style = np.add(kokoro.get_voice_style("af_heart") * 0.7, kokoro.get_voice_style("af_nicole") * 0.3)
    jake_style = kokoro.get_voice_style("am_fenrir")

    # Build each spoken beat matching the 36-shot storyboard exactly!
    # Tuple: (shot_ids, speaker, voiceId, mood_tag, outline_mode, italic, script_text, audio_array, pre_gap_s, post_gap_s)
    beats: list[dict[str, Any]] = []

    def add_beat(shots: list[int], speaker: str, voice_id: str, outline: str, italic: bool, text: str, audio: np.ndarray, pre_gap: float = 0.12, post_gap: float = 0.18):
        beats.append({
            "shots": shots,
            "speaker": speaker,
            "voiceId": voice_id,
            "outline": outline,
            "italic": italic,
            "text": text,
            "audio": audio,
            "pre_gap": pre_gap,
            "post_gap": post_gap,
        })

    # Shot 1-2: City at 11:11, calm, mysterious, slower
    add_beat([1, 2], "noah", "rant", "white", False,
             "In this world, at 11:11, you hear the last message someone almost sent you.",
             synth_noah(kokoro, noah_style, "In this world, at eleven eleven, you hear the last message someone almost sent you.", rant_speed=1.18, gain_db=-0.5),
             pre_gap=0.45, post_gap=0.35)

    # Shot 3: Jake's room, playful, beat pause before "five dollars"
    add_beat([3], "noah", "rant", "white", False,
             'Some people hear "I love you." My friend Jake heard',
             synth_noah(kokoro, noah_style, "Some people hear, I love you. My friend Jake heard", rant_speed=1.24, gain_db=0.0),
             pre_gap=0.10, post_gap=0.28)
    add_beat([3], "jake", "am_fenrir", "white", False,
             '"You owe me five dollars."',
             synth_jake(kokoro, jake_style, "You owe me... five dollars.", speed=1.0, gain_db=0.0),
             pre_gap=0.05, post_gap=0.05)

    # Shot 4-5: Noah's room flashback + calendar flip, quiet, flat (0.6s pause before "Tonight")
    add_beat([4], "noah", "rant", "white", False,
             "I muted Mia the night we broke up.",
             synth_noah(kokoro, noah_style, "I muted Mia the night we broke up.", rant_speed=1.18, gain_db=-2.0),
             pre_gap=0.05, post_gap=0.28)
    add_beat([5], "noah", "rant", "white", False,
             "For a whole year, I heard nothing.",
             synth_noah(kokoro, noah_style, "For a whole year, I heard nothing.", rant_speed=1.16, gain_db=-2.0),
             pre_gap=0.15, post_gap=0.48)

    # Shot 6-7: Present Noah thumb over Unmute (hold), soft + insert tap
    add_beat([6, 7], "noah", "rant", "white", False,
             "Tonight, I unmuted her.",
             synth_noah(kokoro, noah_style, "Tonight, I unmuted her.", rant_speed=1.16, gain_db=-1.5),
             pre_gap=0.10, post_gap=0.45)

    # Shot 8: Clock 11:10 -> 11:11, whispered
    add_beat([8], "noah", "rant", "white", False,
             "11:11.",
             synth_noah(kokoro, noah_style, "Eleven eleven.", rant_speed=1.15, gain_db=-4.0, extra_af="highpass=f=120"),
             pre_gap=0.10, post_gap=0.55)

    # --- END OF SHOTS 1-8 CHECKPOINT ---

    # Shot 9: Mia phone EQ, soft, hesitant
    add_beat([9], "mia", "soft", "white", True,
             '"Noah... are you still awake?"',
             synth_mia(kokoro, mia_style, "Noah... are you still awake?", speed=0.92, phone_eq=True, gain_db=-0.5),
             pre_gap=0.20, post_gap=0.25)

    # Shot 10: Noah ECU eyes, fast, excited, almost a laugh
    add_beat([10], "noah", "rant", "white", False,
             "My heart jumped. She still misses me.",
             synth_noah(kokoro, noah_style, "My heart jumped. She still misses me.", rant_speed=1.32, gain_db=1.5),
             pre_gap=0.08, post_gap=0.14)

    # Shot 11: Grabs sneakers, fast, energetic
    add_beat([11], "noah", "rant", "white", False,
             "I grabbed my shoes.",
             synth_noah(kokoro, noah_style, "I grabbed my shoes.", rant_speed=1.32, gain_db=1.2),
             pre_gap=0.05, post_gap=0.16)

    # Shot 12: Doorway freeze, slows (Red outline starts Shot 12!)
    add_beat([12], "noah", "rant", "red", False,
             "But her voice kept going.",
             synth_noah(kokoro, noah_style, "But her voice kept going.", rant_speed=1.17, gain_db=-1.0),
             pre_gap=0.15, post_gap=0.35)

    # Shot 13-14: Hospital corridor memory, Mia crying, shaky, short gasps, phone EQ
    add_beat([13, 14], "mia", "soft", "red", True,
             '"My dad\'s in the hospital. I\'m scared. I don\'t know who else to call."',
             synth_mia(kokoro, mia_style, "My dad's in the hospital. I'm scared. I don't know who else to call.", speed=0.95, phone_eq=True, gain_db=-0.5),
             pre_gap=1.50, post_gap=0.40)

    # Shot 15: Noah close-up, shocked, flat, 0.4s pause after
    add_beat([15], "noah", "rant", "red", False,
             "I froze.",
             synth_noah(kokoro, noah_style, "I froze.", rant_speed=1.15, gain_db=-1.5),
             pre_gap=0.15, post_gap=0.45)

    # Shot 16: Dad laughing memory, confused, slower
    add_beat([16], "noah", "rant", "red", False,
             "Her dad came home months ago.",
             synth_noah(kokoro, noah_style, "Her dad came home months ago.", rant_speed=1.18, gain_db=-1.0),
             pre_gap=0.10, post_gap=0.25)

    # Shot 17: Phone insert "1 year ago", quiet, heavy
    add_beat([17], "noah", "rant", "red", False,
             "This wasn't from tonight. It was from a year ago.",
             synth_noah(kokoro, noah_style, "This wasn't from tonight. It was from a year ago.", rant_speed=1.15, gain_db=-2.5),
             pre_gap=0.15, post_gap=0.35)

    # Shot 18: Flashback Noah asleep, whispered, long pause after
    add_beat([18], "noah", "rant", "red", False,
             "The last time she needed me... I was asleep.",
             synth_noah(kokoro, noah_style, "The last time she needed me... I was asleep.", rant_speed=1.15, gain_db=-3.5, extra_af="highpass=f=110"),
             pre_gap=0.20, post_gap=0.65)

    # Shot 19: Noah sits back on bed, slowest and saddest, longest pause (Blue outline starts Shot 19!)
    add_beat([19], "noah", "rant", "blue", False,
             "And she hasn't almost texted me since.",
             synth_noah(kokoro, noah_style, "And she hasn't almost texted me since.", rant_speed=1.15, gain_db=-2.8),
             pre_gap=0.45, post_gap=1.60)

    # Shot 20-22: Street in rain -> window, steady, quiet
    add_beat([20, 21, 22], "noah", "rant", "blue", False,
             "I still walked to her house. Through the window, she was laughing with friends. She looked happy.",
             synth_noah(kokoro, noah_style, "I still walked to her house. Through the window, she was laughing with friends. She looked happy.", rant_speed=1.19, gain_db=-1.5),
             pre_gap=0.25, post_gap=0.40)

    # Shot 23-24: Noah half gold/blue -> typing, tender, soft, slow
    add_beat([23, 24], "noah", "rant", "blue", False,
             'So I typed, "I\'m sorry. I should\'ve been awake."',
             synth_noah(kokoro, noah_style, "So I typed, I'm sorry. I should've been awake.", rant_speed=1.16, gain_db=-2.0),
             pre_gap=0.25, post_gap=0.35)

    # Shot 25-26: Thumb hovers, accepting, walks away
    add_beat([25, 26], "noah", "rant", "blue", False,
             "I didn't send it. She didn't need me barging back in.",
             synth_noah(kokoro, noah_style, "I didn't send it. She didn't need me barging back in.", rant_speed=1.17, gain_db=-1.8),
             pre_gap=0.35, post_gap=1.70)

    # Shot 27-28: Next night, warm, wonder (+ muffled unsent voice in Mia's bedroom)
    add_beat([27, 28], "noah", "rant", "white", False,
             "But the next night, at 11:11, she heard it anyway.",
             synth_noah(kokoro, noah_style, "But the next night, at eleven eleven, she heard it anyway.", rant_speed=1.20, gain_db=-0.5),
             pre_gap=0.40, post_gap=2.20)

    # Shot 29-30: Mia types -> Noah room 11:12 buzz
    add_beat([29, 30], "noah", "rant", "white", False,
             "At 11:12, my phone buzzed.",
             synth_noah(kokoro, noah_style, "At eleven twelve, my phone buzzed.", rant_speed=1.22, gain_db=0.0),
             pre_gap=1.10, post_gap=0.50)

    # Shot 31: Mia real reply, warm, slow, NO phone EQ
    add_beat([31], "mia", "soft", "white", True,
             '"It\'s okay, Noah. Goodnight."',
             synth_mia(kokoro, mia_style, "It's okay, Noah. Goodnight.", speed=0.88, phone_eq=False, gain_db=-0.5),
             pre_gap=0.15, post_gap=0.50)

    # Shot 32: Night after, calm, hopeful
    add_beat([32], "noah", "rant", "white", False,
             "The night after, I listened again at 11:11.",
             synth_noah(kokoro, noah_style, "The night after, I listened again at eleven eleven.", rant_speed=1.19, gain_db=-1.0),
             pre_gap=0.30, post_gap=2.00)  # Shot 33: 2.0s intentional silence!

    # Shot 34: Phone insert "No new messages", whispered after 1s (Blue outline shots 33-34)
    add_beat([34], "noah", "rant", "blue", False,
             "Nothing.",
             synth_noah(kokoro, noah_style, "Nothing.", rant_speed=1.15, gain_db=-4.0, extra_af="highpass=f=120"),
             pre_gap=0.85, post_gap=0.55)

    # Shot 35: Top-down pull out, last line slow, warm + Shot 36 PART 2? card
    add_beat([35], "noah", "rant", "white", False,
             "She wasn't holding anything back anymore.",
             synth_noah(kokoro, noah_style, "She wasn't holding anything back anymore.", rant_speed=1.16, gain_db=-1.5),
             pre_gap=0.35, post_gap=4.20)  # room for pull-out fade + Shot 36 black PART 2? card (keeps >= 75s)

    # Assemble timeline + audio segments, track exact beat timestamps
    parts: list[np.ndarray] = []
    cur_t = 0.0
    beat_records: list[dict[str, Any]] = []
    shots_1_8_end_s = 0.0

    for idx, b in enumerate(beats):
        parts.append(sil(b["pre_gap"]))
        cur_t += b["pre_gap"]
        start_s = cur_t
        parts.append(b["audio"])
        dur_s = len(b["audio"]) / float(SR)
        cur_t += dur_s
        end_s = cur_t
        parts.append(sil(b["post_gap"]))
        cur_t += b["post_gap"]

        beat_records.append({
            "beatIndex": idx,
            "shots": b["shots"],
            "speaker": b["speaker"],
            "voiceId": b["voiceId"],
            "outline": b["outline"],
            "italic": b["italic"],
            "text": b["text"],
            "start": round(start_s, 3),
            "end": round(end_s, 3),
        })
        if max(b["shots"]) <= 8:
            shots_1_8_end_s = round(cur_t, 3)

    full_audio = np.concatenate(parts)
    full_wav = EP_DIR / "voice_full.wav"
    sf.write(str(full_wav), full_audio, SR, subtype="PCM_16")

    # Also write muffled Noah unsent message for Shot 28 sound cue
    muffled = synth_noah(kokoro, noah_style, "I'm sorry. I should've been awake.", rant_speed=1.16, gain_db=-8.0, extra_af="lowpass=f=850")
    sf.write(str(EP_DIR / "noah_unsent_muffled.wav"), muffled, SR, subtype="PCM_16")

    # Write shots 1-8 voice clip
    s18_samples = full_audio[: int(round(shots_1_8_end_s * SR))]
    s18_wav = EP_DIR / "voice_1_8.wav"
    sf.write(str(s18_wav), s18_samples, SR, subtype="PCM_16")

    # Run faster-whisper on each beat segment of the FINAL voice_full.wav & align to exact script tokens
    model = WhisperModel("base.en", device="cpu", compute_type="int8", download_root=str(WHISPER_DIR))
    all_words: list[dict[str, Any]] = []
    for br in beat_records:
        i0 = max(0, int(round((br["start"] - 0.04) * SR)))
        i1 = min(len(full_audio), int(round((br["end"] + 0.04) * SR)))
        seg_audio = full_audio[i0:i1]
        seg_16 = resample_poly(seg_audio, 2, 3).astype(np.float32)
        t_offset = i0 / float(SR)

        segments, _ = model.transcribe(seg_16, word_timestamps=True, language="en", beam_size=5)
        heard: list[dict[str, Any]] = []
        for s in segments:
            if not s.words:
                continue
            for w in s.words:
                wt = w.word.strip()
                if wt:
                    heard.append({"word": wt, "start": t_offset + float(w.start), "end": t_offset + float(w.end)})

        tokens = [t for t in br["text"].split() if t.strip()]
        if not heard:
            # Uniform fallback inside beat bounds
            step = (br["end"] - br["start"]) / max(1, len(tokens))
            for k, tok in enumerate(tokens):
                all_words.append({
                    "start": round(br["start"] + k * step, 3),
                    "end": round(br["start"] + (k + 1) * step, 3),
                    "word": tok,
                    "speaker": br["speaker"],
                    "voiceId": br["voiceId"],
                    "outline": br["outline"],
                    "italic": br["italic"],
                    "shotHint": br["shots"][min(len(br["shots"]) - 1, int(k * len(br["shots"]) / max(1, len(tokens))))],
                })
            continue

        s_norm = [re.sub(r"[^a-z0-9]", "", t.lower()) for t in tokens]
        h_norm = [re.sub(r"[^a-z0-9]", "", h["word"].lower()) for h in heard]
        sm = difflib.SequenceMatcher(a=s_norm, b=h_norm, autojunk=False)
        aligned: list[dict[str, Any] | None] = [None] * len(tokens)
        for tag, i1_t, i2_t, j1_h, j2_h in sm.get_opcodes():
            if tag == "equal":
                for k in range(i2_t - i1_t):
                    aligned[i1_t + k] = {"start": heard[j1_h + k]["start"], "end": heard[j1_h + k]["end"]}
            elif tag == "replace" and (j2_h - j1_h) > 0:
                ts = heard[j1_h]["start"]
                te = heard[j2_h - 1]["end"]
                step = max(0.05, (te - ts) / (i2_t - i1_t))
                for k in range(i2_t - i1_t):
                    aligned[i1_t + k] = {"start": ts + k * step, "end": ts + (k + 1) * step}

        # Interpolate gaps
        n = len(aligned)
        k = 0
        while k < n:
            if aligned[k] is not None:
                k += 1
                continue
            m = k
            while m < n and aligned[m] is None:
                m += 1
            tl = aligned[k - 1]["end"] if k > 0 and aligned[k - 1] is not None else br["start"]
            tr = aligned[m]["start"] if m < n and aligned[m] is not None else br["end"]
            if tr <= tl:
                tr = tl + 0.12 * (m - k)
            step = (tr - tl) / (m - k)
            for idx_g in range(k, m):
                aligned[idx_g] = {"start": tl + (idx_g - k) * step, "end": tl + (idx_g - k + 1) * step}
            k = m

        for idx_t, tok in enumerate(tokens):
            it = aligned[idx_t]
            assert it is not None
            st = max(br["start"], min(br["end"] - 0.04, float(it["start"])))
            en = max(st + 0.05, min(br["end"], float(it["end"])))
            all_words.append({
                "start": round(st, 3),
                "end": round(en, 3),
                "word": tok,
                "speaker": br["speaker"],
                "voiceId": br["voiceId"],
                "outline": br["outline"],
                "italic": br["italic"],
                "shotHint": br["shots"][min(len(br["shots"]) - 1, int(idx_t * len(br["shots"]) / max(1, len(tokens))))],
            })

    # Enforce strict monotonic non-overlapping timestamps across entire episode
    for i in range(len(all_words) - 1):
        if all_words[i]["end"] > all_words[i + 1]["start"]:
            all_words[i]["end"] = round(max(all_words[i]["start"] + 0.03, all_words[i + 1]["start"]), 3)

    full_dur = round(len(full_audio) / float(SR), 3)
    words_payload = {
        "schemaVersion": "1.0.0",
        "episodeId": "11-11-unsent-message",
        "engine": "kokoro-onnx",
        "voiceId": "rant",
        "mainCharacterId": "noah",
        "durationSeconds": full_dur,
        "shots1To8EndSeconds": shots_1_8_end_s,
        "wordCount": len(all_words),
        "beats": beat_records,
        "words": all_words,
    }
    (EP_DIR / "words.json").write_text(json.dumps(words_payload, indent=2) + "\n", encoding="utf-8")

    summary = {
        "full_duration_s": full_dur,
        "shots_1_8_end_s": shots_1_8_end_s,
        "word_count": len(all_words),
        "beat_count": len(beat_records),
    }
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
