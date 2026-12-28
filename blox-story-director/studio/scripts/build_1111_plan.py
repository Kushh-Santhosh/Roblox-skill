#!/usr/bin/env python3
"""Build schema-valid 36-shot plan.json and storyboard-synced sfx_cues for 11-11-unsent-message."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
EP = ROOT / "episodes" / "11-11-unsent-message"

# Exact 36 shots mapped to words.json beats (0.00 -> 79.341 s)
# (id, start, end, shotType, cameraAngle, cameraMove, easing, location, subjects, action, lightingMood, motionBlur, shallowFocus)
SHOTS = [
    ("s01", 0.000, 2.750, "wide", "high_angle", "crane_down", "cinematicEase", "city_night", ["City", "Plane"], "slow crane down past blinking plane to Noah's window with 11:11 glow", "midnight_cool_blue", False, False),
    ("s02", 2.750, 4.880, "medium", "eye_level", "slow_push_in", "cinematicEase", "city_night", ["Windows", "Residents"], "many windows lean toward glowing phones at 11:11", "midnight_cool_blue", False, False),
    ("s03", 4.880, 9.120, "medium_close_up", "eye_level", "whip_pan", "easeOut", "jakes_room", ["Jake"], "quick push in on Jake deadpan half-closed eyes one brow up", "daylight", True, False),
    ("s04", 9.120, 11.150, "insert", "high_angle", "static", "smoothstep", "noah_bedroom", ["Noah", "Phone"], "cold flashback insert of Noah tapping Mute, hurt eyes down", "overcast_rain", False, True),
    ("s05", 11.150, 13.250, "wide", "eye_level", "static", "smoothstep", "noah_bedroom", ["Calendar", "Window"], "calendar pages flip over empty room while snow/sun/rain seasons pass", "daylight", False, False),
    ("s06", 13.250, 14.350, "medium", "eye_level", "slow_push_in", "slowSettle", "noah_bedroom", ["Noah", "Phone"], "present Noah on bed thumb over Unmute, hold, nervous lip bite", "midnight_cool_blue", False, False),
    ("s07", 14.350, 14.950, "insert", "high_angle", "static", "smoothstep", "noah_bedroom", ["Noah", "Phone"], "thumb taps Unmute", "midnight_cool_blue", False, True),
    ("s08", 14.950, 15.880, "extreme_close_up", "eye_level", "slow_push_in", "slowSettle", "noah_bedroom", ["Clock"], "digital clock flips 11:10 to 11:11, whispered 11:11", "midnight_cool_blue", False, True),
    # --- Shots 1-8 checkpoint ends at 15.880 s ---
    ("s09", 15.880, 18.750, "close_up", "eye_level", "slow_push_in", "cinematicEase", "noah_bedroom", ["Noah"], "phone glow on Noah face, hair moving slightly, eyes widen as Mia speaks", "midnight_cool_blue", False, False),
    ("s10", 18.750, 20.450, "extreme_close_up", "eye_level", "slow_push_in", "easeOut", "noah_bedroom", ["Noah"], "ECU eyes light up with sparkle, small smile, blush", "midnight_cool_blue", False, False),
    ("s11", 20.450, 21.520, "medium", "eye_level", "whip_pan", "easeOut", "noah_bedroom", ["Noah"], "match-on-action grabs sneakers, hoodie strings swing, whip pan to door", "midnight_cool_blue", True, False),
    ("s12", 21.520, 23.020, "medium", "eye_level", "static", "slowSettle", "noah_bedroom", ["Noah"], "doorway Noah freezes mid-step, smile drops, eyes widen", "midnight_cool_blue", False, False),
    ("s13", 23.020, 25.020, "wide", "eye_level", "slow_push_in", "cinematicEase", "hospital_corridor", ["Mia"], "hospital corridor memory wide, Mia alone on bench, flickering light", "overcast_rain", False, False),
    ("s14", 25.020, 28.820, "close_up", "eye_level", "slow_push_in", "slowSettle", "hospital_corridor", ["Mia"], "Mia close-up crying tears overlay, shaking shoulders, darting eyes", "overcast_rain", False, False),
    ("s15", 28.820, 30.120, "close_up", "eye_level", "slow_push_in", "slowSettle", "noah_bedroom", ["Noah"], "Noah close-up shocked, small pupils, colour drains slightly", "overcast_rain", False, False),
    ("s16", 30.120, 31.720, "insert", "eye_level", "slow_push_in", "smoothstep", "mia_house", ["MiaDad"], "faded memory insert of Mia's dad laughing warmly at dinner table", "memory_gold", False, True),
    ("s17", 31.720, 34.370, "insert", "high_angle", "static", "smoothstep", "noah_bedroom", ["Phone"], "phone timestamp 1 year ago shallow focus, brows rise then pull together", "overcast_rain", False, True),
    ("s18", 34.370, 37.420, "medium_close_up", "high_angle", "slow_push_in", "slowSettle", "noah_bedroom", ["Noah", "Phone"], "flashback Noah asleep a year ago, phone buzzing face-down ignored", "midnight_cool_blue", False, False),
    ("s19", 37.420, 41.020, "wide", "eye_level", "slow_pull_out", "slowSettle", "noah_bedroom", ["Noah"], "present wide Noah sits back on bed small in empty room, hold 3s, wet eyes", "midnight_cool_blue", False, False),
    ("s20", 41.020, 43.220, "wide", "eye_level", "tracking_side", "cinematicEase", "rain_street", ["Noah"], "street in rain wide tracking under orange lights, hood up, puddles", "overcast_rain", True, False),
    ("s21", 43.220, 44.420, "ots_left", "eye_level", "static", "smoothstep", "mia_house", ["Noah", "Mia", "Friend1", "Friend2"], "OTS outside window: warm gold room, Mia laughing with two friends, rain on glass", "warm_interior", False, False),
    ("s22", 44.420, 45.720, "close_up", "eye_level", "slow_push_in", "cinematicEase", "mia_house", ["Mia"], "Mia close-up through the glass genuinely happy", "warm_interior", False, False),
    ("s23", 45.720, 47.020, "close_up", "eye_level", "slow_push_in", "slowSettle", "mia_house", ["Noah"], "Noah close-up half gold from window half cold blue, bittersweet smile, wet eyes", "midnight_cool_blue", False, False),
    ("s24", 47.020, 48.420, "insert", "high_angle", "static", "smoothstep", "mia_house", ["Phone"], "insert Noah types I'm sorry. I should've been awake.", "midnight_cool_blue", False, True),
    ("s25", 48.420, 50.420, "insert", "high_angle", "static", "slowSettle", "mia_house", ["Noah", "Phone"], "thumb hovers over Send then pulls away, screen dims, tear rolls", "midnight_cool_blue", False, True),
    ("s26", 50.420, 52.720, "wide", "eye_level", "tracking_behind", "slowSettle", "rain_street", ["Noah"], "Noah walks away from behind in rain, window light fading, at peace", "overcast_rain", True, False),
    ("s27", 52.720, 55.120, "wide", "high_angle", "crane_down", "cinematicEase", "city_night", ["City", "Plane"], "next night city same crane as shot 1, plane flying other way, 11:11", "midnight_cool_blue", False, False),
    ("s28", 55.120, 57.820, "medium", "eye_level", "slow_push_in", "cinematicEase", "mia_bedroom", ["Mia", "Phone"], "Mia bedroom medium: phone lights up, she hears Noah's muffled unsent message", "midnight_cool_blue", False, False),
    ("s29", 57.820, 59.120, "close_up", "eye_level", "slow_push_in", "slowSettle", "mia_bedroom", ["Mia"], "Mia close-up soft smile wet eyes, types reply", "midnight_cool_blue", False, False),
    ("s30", 59.120, 60.770, "insert", "high_angle", "static", "smoothstep", "noah_bedroom", ["Clock", "Phone"], "Noah room insert clock 11:12, phone buzzes on pillow", "midnight_cool_blue", False, True),
    ("s31", 60.770, 63.370, "close_up", "eye_level", "slow_push_in", "slowSettle", "noah_bedroom", ["Noah"], "Noah close-up reading, warm light growing on face, relieved smile", "golden_hour", False, False),
    ("s32", 63.370, 65.990, "wide", "eye_level", "slow_push_in", "cinematicEase", "noah_bedroom", ["Noah", "Clock"], "night after wide: clock 11:11, Noah holds phone to ear, calm hopeful", "midnight_cool_blue", False, False),
    ("s33", 65.990, 67.990, "close_up", "eye_level", "static", "slowSettle", "noah_bedroom", ["Noah"], "Noah close-up 2s intentional silence, quiet acceptance", "midnight_cool_blue", False, False),
    ("s34", 67.990, 69.860, "insert", "high_angle", "static", "smoothstep", "noah_bedroom", ["Phone"], "phone insert No new messages shallow focus, Nothing whispered after 1s", "midnight_cool_blue", False, True),
    ("s35", 69.860, 72.960, "wide", "high_angle", "slow_pull_out", "cinematicEase", "city_night", ["Noah", "City", "Plane"], "top-down wide Noah lies back, pull out through ceiling to city sky fading", "midnight_cool_blue", False, False),
    ("s36", 72.960, 75.295, "wide", "eye_level", "static", "slowSettle", "city_night", ["TitleCard"], "black card PART 2? in rounded caption font", "midnight_cool_blue", False, False),
]


def main() -> int:
    cast_data = json.loads((EP / "cast.json").read_text(encoding="utf-8"))
    world_data = json.loads((EP / "world.json").read_text(encoding="utf-8"))

    shots_json = []
    for (sid, st, en, stype, ang, mov, eas, loc, subjs, act, mood, _mb, _sf) in SHOTS:
        shots_json.append({
            "id": sid,
            "start": round(st, 3),
            "duration": round(en - st, 3),
            "shotType": stype,
            "cameraAngle": ang,
            "cameraMove": mov,
            "easing": eas,
            "location": loc,
            "lineOfActionSide": "A",
            "subjects": subjs,
            "action": act,
            "lightingMood": mood,
        })

    # Storyboard-tied SFX decisions (zero music, >= 0.18s apart, distinct pops)
    sfx_cues = [
        {"file": "studio/public/sfx/rain_light.wav", "at": 0.00, "gain_db": -24.0, "label": "City night wind hum (shot 1)", "dur": 4.8},
        {"file": "studio/public/sfx/ting.wav", "at": 3.85, "gain_db": -12.0, "label": "11:11 soft chime (shot 2)"},
        {"file": "studio/public/sfx/pop_b.wav", "at": 7.95, "gain_db": -7.5, "label": "Comic bonk on five dollars (shot 3)"},
        {"file": "studio/public/sfx/click.wav", "at": 10.20, "gain_db": -6.0, "label": "Tap Mute (shot 4)"},
        {"file": "studio/public/sfx/book_page_turn.wav", "at": 11.55, "gain_db": -8.0, "label": "Calendar page flips (shot 5)"},
        {"file": "studio/public/sfx/extra_click.wav", "at": 15.20, "gain_db": -6.0, "label": "Tap Unmute (shot 7)"},
        {"file": "studio/public/sfx/clock_tick.wav", "at": 15.72, "gain_db": -9.0, "label": "Heavy 11:11 tick (shot 8)"},
        # After shot 8:
        {"file": "studio/public/sfx/pop_soft_in.wav", "at": 19.05, "gain_db": -9.0, "label": "Heartbeat pulse (shot 10)"},
        {"file": "studio/public/sfx/whoosh_quick.wav", "at": 20.70, "gain_db": -7.0, "label": "Whip pan grab shoes (shot 11)"},
        {"file": "studio/public/sfx/loading_soft.wav", "at": 23.35, "gain_db": -14.0, "label": "Hospital flicker buzz & monitor beep (shot 13)"},
        {"file": "studio/public/sfx/whoosh_air.wav", "at": 29.10, "gain_db": -11.0, "label": "Shocked breath-in before I froze (shot 15)"},
        {"file": "studio/public/sfx/hiss.wav", "at": 32.05, "gain_db": -16.0, "label": "Soft glitch on 1 year ago (shot 17)"},
        {"file": "studio/public/sfx/loading_anim.wav", "at": 35.15, "gain_db": -14.0, "label": "Muffled phone buzz face-down (shot 18)"},
        {"file": "studio/public/sfx/rain_light.wav", "at": 41.25, "gain_db": -16.0, "label": "Rain on street walk (shot 20-26)", "dur": 11.2},
        {"file": "studio/public/sfx/click.wav", "at": 47.40, "gain_db": -10.0, "label": "Typing unsent message (shot 24)"},
        {"file": "studio/public/sfx/ting.wav", "at": 54.60, "gain_db": -13.0, "label": "Next night 11:11 chime (shot 27-28)"},
        {"file": "episodes/11-11-unsent-message/noah_unsent_muffled.wav", "at": 55.95, "gain_db": -2.0, "label": "Mia hears Noah muffled unsent message (shot 28)"},
        {"file": "studio/public/sfx/extra_click.wav", "at": 58.30, "gain_db": -11.0, "label": "Mia typing reply (shot 29)"},
        {"file": "studio/public/sfx/loading_soft.wav", "at": 59.65, "gain_db": -11.0, "label": "11:12 phone buzz on pillow (shot 30)"},
        {"file": "studio/public/sfx/clock_tick.wav", "at": 63.65, "gain_db": -11.0, "label": "Night after 11:11 tick (shot 32)"},
        # Shot 33 (66.22 - 68.22): intentional silence (room tone only)
        {"file": "studio/public/sfx/clock_tick.wav", "at": 73.25, "gain_db": -12.0, "label": "Final soft tick on PART 2? card (shot 36)"},
    ]

    sfx_1_8 = [c for c in sfx_cues if float(c["at"]) < 15.880]

    decisions = []
    for i, c in enumerate(sfx_cues, 1):
        decisions.append({
            "id": f"d{i:02d}",
            "type": "sfx",
            "at": round(float(c["at"]), 3),
            "duration": 0.4,
            "subtype": Path(c["file"]).stem,
            "rationale": c["label"],
        })

    plan = {
        "schemaVersion": "1.0.0",
        "episodeId": "11-11-unsent-message",
        "title": "11:11 — The Unsent Message",
        "logline": "At 11:11, you hear the last message someone almost sent you — and Noah realizes Mia's plea was from a year ago.",
        "aspectRatio": "1:1",
        "styleProfile": "PROFILE_B_CINEMATIC",
        "profilePreset": "prestige-drama",
        "actOutlineColorHex": "#D62828",
        "engine": "code",
        "voice": "kokoro",
        "audioPolicy": "sfx_only",
        "musicApprovedAtGate1": False,
        "approvalMode": "auto",
        "durationSeconds": 75.295,
        "heroReadableBySeconds": 1.2,
        "cast": cast_data["cast"],
        "places": world_data["places"],
        "timeline": {
            "schemaVersion": "1.0.0",
            "projectId": "11-11-unsent-message",
            "title": "11:11 — The Unsent Message",
            "styleProfile": "PROFILE_B_CINEMATIC",
            "aspectRatio": "1:1",
            "resolution": {"width": 1080, "height": 1080},
            "fps": 24,
            "durationSeconds": 75.295,
            "audioPolicy": "sfx_only",
            "masterLoudnessLufs": -15.0,
            "subtitlePreset": "prestige-rounded",
            "shots": shots_json,
            "animations": [
                {"id": "a01", "target": "noah_hair_strings", "category": "hair_secondary", "action": "spring_hair_hood_strings", "start": 0.0, "duration": 75.0, "easing": "smoothstep"}
            ],
            "decisions": decisions,
        },
    }

    (EP / "plan.json").write_text(json.dumps(plan, indent=2) + "\n", encoding="utf-8")
    (EP / "sfx_cues.json").write_text(json.dumps(sfx_cues, indent=2) + "\n", encoding="utf-8")
    (EP / "sfx_cues_1_8.json").write_text(json.dumps(sfx_1_8, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote plan.json ({len(shots_json)} shots, {len(sfx_cues)} SFX cues, {len(sfx_1_8)} cues in shots 1-8)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
