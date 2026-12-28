"""Generates projects/grim-reaper/story.json — fast-cut 3D Grim Reaper story matching the reference video's VO & details
with our persistent #f6c724 LEGO-yellow hero (ages 7 -> 13 -> 18), particles, smoke, 6-winged Archangel, and B&W shock ending.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))

PAIR = {
    "neutralTalk": "worried",
    "bigHappy": "happyArcs",
    "angryFrown": "grittedAngry",
    "angryTalk": "angryFrown",
    "smug": "deadpan",
    "hollowShock": "sweatShock",
    "deadpan": "blank",
    "blank": "blank",
    "worried": "nervous",
    "nervous": "sweatNer",
    "grittedAngry": "angryFrown",
    "sweatNer": "nervous",
    "sweatShock": "sweatShock",
    "crying": "crying",
    "scream": "scream",
    "reaperEyes": "reaperEyes",
    "reaperLaugh": "reaperLaugh",
}

SCHOOL_DAY = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#dcebff", "ground": "#6e7366", "intensity": 1.85},
            "key": {"color": "#fff4df", "intensity": 2.25, "from": [0.35, 0.88, 0.65], "shadow": True},
        },
        "fog": {"color": "#9ab2cf", "density": 0.0014},
        "post": {
            "toneMapping": "none", "exposure": 1.02,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.0, "intensity": 0.92},
            "grade": {"saturation": 1.04, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.0, 0.99, 1.02], "gamma": 1, "vignette": 0.10},
        },
    },
}

HOSPITAL_CRISP = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#e8f6ff", "ground": "#94aab8", "intensity": 1.82},
            "key": {"color": "#ffffff", "intensity": 2.15, "from": [-0.25, 0.88, 0.72], "shadow": True},
        },
        "fog": {"color": "#b8d0de", "density": 0.0012},
        "post": {
            "toneMapping": "none", "exposure": 1.00,
            "bloom": {"strength": 0.22, "radius": 0.55, "threshold": 0.85},
            "ao": {"radius": 1.0, "intensity": 0.92},
            "grade": {"saturation": 0.96, "contrast": 1.07, "lift": [0, 0, 0.01], "gain": [0.96, 1.0, 1.04], "gamma": 1, "vignette": 0.12},
        },
    },
}

HOME_WARM = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffeacc", "ground": "#6e5238", "intensity": 1.70},
            "key": {"color": "#ffe2b8", "intensity": 2.15, "from": [-0.30, 0.85, 0.75], "shadow": True},
        },
        "fog": {"color": "#38281c", "density": 0.0014},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.14, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.05, "intensity": 0.95},
            "grade": {"saturation": 1.04, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.03, 0.99, 0.95], "gamma": 1, "vignette": 0.14},
        },
    },
}

SUNSET_CITY = {
    "look": "SUN_VALLEY",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffbb7a", "ground": "#463a47", "intensity": 1.65},
            "key": {"color": "#ffd296", "intensity": 2.25, "from": [0.35, 0.78, 0.72], "shadow": True},
        },
        "fog": {"color": "#b56c4e", "density": 0.0022},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.24, "radius": 0.6, "threshold": 0.82},
            "ao": {"radius": 1.05, "intensity": 0.96},
            "grade": {"saturation": 1.08, "contrast": 1.09, "lift": [0, 0, 0], "gain": [1.06, 0.98, 0.92], "gamma": 1, "vignette": 0.16},
        },
    },
}

NIGHT_ROOF = {
    "look": "NIGHT_HOUSE",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#b4c9f0", "ground": "#403e4a", "intensity": 1.82},
            "key": {"color": "#fff0d6", "intensity": 2.45, "from": [-0.20, 0.82, 0.78], "shadow": True},
        },
        "fog": {"color": "#152038", "density": 0.0016},
        "post": {
            "toneMapping": "none", "exposure": 1.02,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.02, "intensity": 0.92},
            "grade": {"saturation": 1.04, "contrast": 1.08, "lift": [0, 0, 0.01], "gain": [1.02, 0.99, 0.98], "gamma": 1, "vignette": 0.14},
        },
    },
}

GOLDEN_SKY = {
    "look": "FIRE_WARM",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffd470", "ground": "#6e4a24", "intensity": 1.65},
            "key": {"color": "#ffe296", "intensity": 1.98, "from": [0.18, 0.84, 0.72], "shadow": True},
        },
        "fog": {"color": "#cf8634", "density": 0.0018},
        "post": {
            "toneMapping": "none", "exposure": 0.96,
            "bloom": {"strength": 0.14, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.0, "intensity": 0.92},
            "grade": {"saturation": 1.12, "contrast": 1.08, "lift": [0, 0, 0], "gain": [1.04, 0.99, 0.88], "gamma": 1, "vignette": 0.14},
        },
    },
}

MACRO_GLOW = {
    "look": "NIGHT_HOUSE",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#fff0cc", "ground": "#6b4e30", "intensity": 1.75},
            "key": {"color": "#ffe6b0", "intensity": 2.05, "from": [0.25, 0.88, 0.68], "shadow": True},
        },
        "fog": {"color": "#0d0f14", "density": 0.0005},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.08, "radius": 0.5, "threshold": 0.96},
            "ao": {"radius": 1.0, "intensity": 0.90},
            "grade": {"saturation": 1.04, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.0, 0.99, 0.96], "gamma": 1, "vignette": 0.10},
        },
    },
}

BW_SHOCK = {
    "look": "NIGHT_HOUSE",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffffff", "ground": "#505050", "intensity": 1.85},
            "key": {"color": "#ffffff", "intensity": 2.35, "from": [0.15, 0.85, 0.75], "shadow": True},
        },
        "fog": {"color": "#202020", "density": 0.0010},
        "post": {
            "toneMapping": "none", "exposure": 1.04,
            "bloom": {"strength": 0.18, "radius": 0.5, "threshold": 0.88},
            "ao": {"radius": 1.05, "intensity": 0.96},
            "grade": {"saturation": 0.0, "contrast": 1.28, "lift": [0, 0, 0], "gain": [1.06, 1.06, 1.06], "gamma": 1, "vignette": 0.26},
        },
    },
}

def cam(target, pos, push=0.14, fov=49, shake=None):
    tx, ty, tz = target
    px, py, pz = pos
    eff_push = push if abs(push) > 1e-4 else 0.14
    k0 = {"f": 0, "pos": [px, py, pz], "target": [tx, ty, tz]}
    k1 = {
        "f": 120,
        "pos": [round(px + (tx - px) * eff_push * 1.45, 3), round(py + (ty - py) * eff_push * 1.45, 3), round(pz + (tz - pz) * eff_push * 1.45, 3)],
        "target": [tx, ty, tz],
    }
    out = {"fov": fov, "keys": [k0, k1]}
    if shake:
        out["shake"] = [shake]
    return out

def CU(x, z, side=0.6, dz=4.8, ty=3.55, py=3.88, push=0.11, fov=48, shake=None):
    return cam([x, ty, z], [x + side, py, z + dz], push=push, fov=fov, shake=shake)

def MED2(x, z, dx=0.4, dz=6.8, ty=3.15, py=3.95, push=0.10, fov=53):
    return cam([x, ty, z], [x + dx, py, z + dz], push=push, fov=fov)

def M_TOP(tx=0.0, tz=0.80, py=7.5, pz=3.3, push=0.05, fov=48):
    return cam([tx, 0.15, tz], [tx, py, pz], push=push, fov=fov)

def A(ch, x, z, yaw=0, y=0.0, face="worried", faces=None, clips=None, talk=None, look=None, prop=None, path=None, blink=True):
    d = {"character": ch, "pos": [x, z]}
    if abs(y) > 1e-4: d["y"] = y
    if yaw: d["yaw"] = yaw
    if clips: d["clips"] = clips
    d["faces"] = [{"f": f, "v": v} for f, v in faces] if faces else [{"f": 0, "v": face}]
    if path: d["path"] = path
    if talk: d["talkWords"] = talk
    if look: d["look"] = look
    if prop: d["prop"] = prop
    if not blink: d["blink"] = False
    return d

with open(os.path.join(HERE, "words.json"), encoding="utf-8") as f:
    WORDS = json.load(f)["words"]

FPS = 30
def wf(idx): return round(WORDS[idx]["t"] * FPS)

shots = []

def S(id_, cue_word, set_name, set_params, look_cfg, actors, camera, sfx=None, vfx=None):
    t0 = wf(cue_word)
    clean_actors = []
    for a in actors:
        ca = {k: v for k, v in a.items() if k != "talkWords"}
        if "talkWords" in a:
            w0, w1 = a["talkWords"]
            ranges = []
            for wi in range(w0, w1 + 1):
                s_f = max(0, wf(wi) - t0)
                e_f = max(s_f + 3, round(WORDS[wi]["end"] * FPS) - t0) if "end" in WORDS[wi] else s_f + 5
                ranges.append([s_f, e_f])
            ca["talk"] = ranges
        clean_actors.append(ca)

    sh = {
        "id": id_,
        "cue": cue_word,
        "set": set_name,
        "setParams": set_params,
        "look": look_cfg["look"],
        "actors": clean_actors,
        "camera": camera,
        "motionBlur": "off",
    }
    if "lookOverrides" in look_cfg:
        sh["lookOverrides"] = look_cfg["lookOverrides"]
    if sfx:
        sh["sfx"] = sfx
    if vfx:
        sh["vfx"] = vfx
    shots.append(sh)

# 01. "Everyone in my school" (0..3) — Brick MAPLE HIGH entrance + clock + classmates & guardian angels cleanly inside borders!
S("01_everyone_school", 0, "schoolCourtyard", {}, SCHOOL_DAY,
  [A("studentA", -1.2, -0.5, yaw=12, face="bigHappy"),
   A("angelA", -2.2, -1.7, yaw=18, prop="guardianAngel", face="happyArcs"),
   A("studentB", 1.2, -0.5, yaw=-12, face="bigHappy"),
   A("angelB", 2.2, -1.7, yaw=-18, prop="guardianAngel", face="dotSmile")],
  cam([0.0, 3.8, -2.2], [0.0, 4.5, 10.6], push=0.09, fov=55),
  sfx=[{"type": "pop_soft_in", "at": 0}])

# 02. "had a guardian angel." (4..7) — Warm two-shot of student & glowing white-winged guardian angel (halo well inside top margin!)
S("02_guardian_angel", 4, "schoolCourtyard", {}, SCHOOL_DAY,
  [A("studentA", -1.2, -0.5, yaw=22, face="bigHappy"),
   A("angelA", 1.1, -1.3, yaw=-25, prop="guardianAngel", face="happyArcs")],
  MED2(0.0, -0.8, dx=0.0, dz=7.6, ty=3.45, py=4.25, push=0.07, fov=55),
  sfx=[{"type": "ting", "at": 4}])

# 03. "Mine was the Grim Reaper." (8..12) — Persistent hero Silas looking back in dread as massive crimson-eyed Death looms behind!
S("03_mine_reaper", 8, "schoolCourtyard", {}, SUNSET_CITY,
  [A("narrator", -0.4, 0.2, yaw=16, face="sweatShock", faces=[(0, "worried"), (10, "sweatShock")]),
   A("death", 0.9, -1.8, yaw=-14, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False)],
  cam([0.1, 3.6, -0.4], [-0.8, 4.0, 6.2], push=0.09, fov=51),
  sfx=[{"type": "hit", "at": 4}, {"type": "riser", "at": 0, "lead": 0.9}])

# 04. "When I asked my mom why," (13..18) — Home dining table with plates & bowls, Silas asking Mom
S("04_asked_mom_why", 13, "diningRoomQuiet", {}, HOME_WARM,
  [A("narrator", -1.4, -2.0, yaw=30, face="worried", talk=[13, 18]),
   A("mom", 1.4, -2.0, yaw=-30, face="nervous")],
  MED2(0.0, -2.0, dx=0.0, dz=6.6))

# 05. "she started crying." (19..21) — Close-up on Mom breaking into tears
S("05_started_crying", 19, "diningRoomQuiet", {}, HOME_WARM,
  [A("mom", 0.0, -2.2, yaw=6, face="crying", faces=[(0, "worried"), (7, "crying")])],
  CU(0.0, -2.2, side=-0.5, dz=4.6, push=0.08))

# 06. "Apparently, I was supposed to die" (22..27) — Full pulsing green ECG monitor inside hospital ward!
S("06_apparently_ecg", 22, "hospitalDelivery", {}, HOSPITAL_CRISP,
  [],
  cam([-2.4, 3.6, -4.3], [-1.7, 3.8, 0.2], push=0.09, fov=48),
  sfx=[{"type": "ting", "at": 2}])

# 07. "the day I was born." (28..32) — Mom in hospital bed cradling clearly visible swaddled LEGO-yellow newborn baby!
S("07_day_i_born", 28, "hospitalDelivery", {}, HOSPITAL_CRISP,
  [A("momGown", 1.0, -2.4, yaw=-18, y=0.5, prop="babyBlue", face="crying", faces=[(0, "crying"), (12, "crying")], clips=[{"clip": "sit", "at": 0}])],
  cam([0.8, 3.0, -2.0], [0.2, 3.8, 4.6], push=0.10, fov=53))

# 08a. "But for some reason," (33..36) — Mom holding swaddled baby looking up in sudden chill
S("08a_but_some_reason", 33, "hospitalDelivery", {}, HOSPITAL_CRISP,
  [A("momGown", 1.0, -2.4, yaw=-18, y=0.5, prop="babyBlue", face="sweatShock", clips=[{"clip": "sit", "at": 0}])],
  cam([0.8, 3.1, -2.0], [-0.4, 3.9, 4.8], push=0.10, fov=53),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.4}])

# 08b. "Death refused" (37..38) — Towering hooded Death beside hospital bed & swaddled baby
S("08b_death_refused", 37, "hospitalDelivery", {}, HOSPITAL_CRISP,
  [A("death", -1.5, -2.2, yaw=26, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (16, "reaperEyes")], blink=False),
   A("momGown", 1.3, -2.3, yaw=-22, y=0.5, prop="babyBlue", face="sweatShock", clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 3.3, -2.2], [0.0, 4.2, 6.4], push=0.10, fov=55))

# 09. "to take me." (39..41) — Chilling tight CU on Death's glowing crimson eyes under deep black hood!
S("09_to_take_me", 39, "hospitalDelivery", {}, NIGHT_ROOF,
  [A("death", 0.0, -2.0, yaw=0, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False)],
  cam([0.0, 4.95, -2.0], [0.1, 5.0, 2.8], push=0.10, fov=46),
  sfx=[{"type": "extra_hit", "at": 2}])

# 10. "He followed me everywhere." (42..45) — Young Silas walking down street with shadowy hooded Death stalking behind!
S("10_followed_everywhere", 42, "cityCrosswalkTruck", {"phase": "after"}, SUNSET_CITY,
  [A("narratorTeen13", 0.0, 0.2, yaw=10, face="worried", clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.0, -0.4]}, {"f": 34, "pos": [0.0, 1.4]}]),
   A("death", 0.2, -1.8, yaw=5, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (16, "reaperEyes")], blink=False, clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.2, -2.4]}, {"f": 34, "pos": [0.2, -0.6]}])],
  cam([0.1, 3.2, 0.2], [0.5, 4.1, 7.6], push=0.07, fov=54))

# 11. "When I fell off a rooftop at 7," (46..53) — 7-year-old Silas falling center-frame off red-brick highrise ledge!
S("11_rooftop_at_7", 46, "cityRooftopCatch", {}, SUNSET_CITY,
  [A("narratorKid7", 1.2, -2.5, y=5.6, yaw=-12, face="scream", faces=[(0, "scream"), (16, "scream")],
     clips=[{"clip": "fallFlail", "at": 0}], path=[{"f": 0, "pos": [1.2, -2.5], "y": 5.6}, {"f": 30, "pos": [1.4, -1.8], "y": 3.4}])],
  cam([0.4, 4.2, -2.1], [0.6, 2.8, 7.6], push=0.09, fov=55),
  sfx=[{"type": "whoosh_air", "at": 8}])

# 12. "he caught me with one hand." (54..59) — Full Death (hood + crimson eyes + outstretched arm) gripping 7yo Silas mid-air!
S("12_caught_one_hand", 54, "cityRooftopCatch", {}, SUNSET_CITY,
  [A("death", -0.8, -2.0, y=0.2, yaw=28, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (16, "reaperEyes")], blink=False, clips=[{"clip": "catchOneHand", "at": 0}]),
   A("narratorKid7", 0.65, -1.1, y=1.6, yaw=-22, face="sweatShock")],
  cam([0.0, 3.8, -1.6], [0.2, 4.3, 6.6], push=0.10, fov=55),
  sfx=[{"type": "hit", "at": 4}])

# 13. '"Not yet, kid."' (60..62) — Dramatic close-up of crimson-eyed Death holding little Silas safe!
S("13_not_yet_kid_1", 60, "cityRooftopCatch", {}, SUNSET_CITY,
  [A("death", -0.7, -2.0, y=0.2, yaw=24, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (14, "reaperEyes")], blink=False, clips=[{"clip": "catchOneHand", "at": 0}]),
   A("narratorKid7", 0.65, -1.0, y=1.6, yaw=-24, face="sweatShock")],
  cam([0.0, 4.3, -1.6], [-0.3, 4.7, 5.6], push=0.10, fov=53),
  sfx=[{"type": "pop_soft_in", "at": 0}])

# 14a. "When a truck nearly" (63..66) — Teal truck ('JP 465', bright headlights!) barreling down crosswalk
S("14a_truck_nearly", 63, "cityCrosswalkTruck", {"phase": "approach"}, SUNSET_CITY,
  [],
  cam([-1.4, 2.3, -0.3], [4.0, 3.6, 7.2], push=0.11, fov=53),
  sfx=[{"type": "riser_burst", "at": 0, "lead": 1.6}])

# 14b. "hit me at 13," (67..70) — Terrified 13yo Silas turning into oncoming headlights!
S("14b_hit_me_13", 67, "cityCrosswalkTruck", {"phase": "approach"}, SUNSET_CITY,
  [A("narratorTeen13", 1.6, 0.2, yaw=-75, face="hollowShock", faces=[(0, "hollowShock"), (16, "sweatShock")])],
  cam([0.4, 2.5, 0.0], [4.2, 3.7, 6.8], push=0.11, fov=53))

# 15. "he stopped it with his scythe." (71..76) — Smooth crescent scythe slashes down onto teal truck amid tire smoke & sparks, full Silas inside right margin!
S("15_stopped_with_scythe", 71, "cityCrosswalkTruck", {"phase": "impact"}, SUNSET_CITY,
  [A("death", 0.2, 0.0, yaw=-78, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False, clips=[{"clip": "castForward", "at": 0}]),
   A("narratorTeen13", 1.85, 1.85, yaw=-35, face="sweatShock")],
  cam([-0.4, 3.6, 0.2], [0.5, 4.7, 13.6], push=0.08, fov=56, shake={"f0": 2, "f1": 14, "ampDeg": [0.65, 0.45]}),
  sfx=[{"type": "extra_hit", "at": 2}, {"type": "snap", "at": 3}])

# 16. '"Not yet, kid."' (77..79) — Fierce CU showing both full Death hood & full teen Silas inside borders!
S("16_not_yet_kid_2", 77, "cityCrosswalkTruck", {"phase": "impact"}, SUNSET_CITY,
  [A("death", -0.9, 0.0, yaw=-12, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False),
   A("narratorTeen13", 1.9, 0.8, yaw=-25, face="sweatShock")],
  cam([0.4, 4.0, 0.3], [0.7, 4.7, 8.6], push=0.10, fov=55))

# 17a. "For 18 years," (80..82) — Older narrator walking sidewalk calmly at sunset
S("17a_for_18_years", 80, "cityCrosswalkTruck", {"phase": "after"}, SUNSET_CITY,
  [A("narrator", 0.0, 0.4, yaw=8, face="worried", clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.0, -0.2]}, {"f": 30, "pos": [0.0, 1.2]}]),
   A("death", 0.1, -1.8, yaw=4, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False, clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.1, -2.4]}, {"f": 30, "pos": [0.1, -1.0]}])],
  cam([0.0, 3.4, 0.4], [-0.5, 4.1, 7.4], push=0.07, fov=53))

# 17b. "those were the only words" (83..87) — Side angle walking past streetlamps with faithful Death trailing
S("17b_those_only_words", 83, "cityCrosswalkTruck", {"phase": "after"}, SUNSET_CITY,
  [A("narrator", 0.0, 0.8, yaw=12, face="worried", clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.0, 0.2]}, {"f": 34, "pos": [0.0, 1.8]}]),
   A("death", 0.1, -1.4, yaw=6, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False, clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [0.1, -2.0]}, {"f": 34, "pos": [0.1, -0.4]}])],
  cam([0.1, 3.3, 0.2], [2.4, 4.0, 6.8], push=0.08, fov=52))

# 18. "he ever said to me." (88..92) — Tight 2-shot over shoulder of Death towering behind narrator
S("18_ever_said_to_me", 88, "cityCrosswalkTruck", {"phase": "after"}, NIGHT_ROOF,
  [A("narrator", 0.0, 0.6, yaw=12, face="nervous"),
   A("death", 0.2, -1.4, yaw=0, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False)],
  cam([0.1, 4.1, 0.0], [1.2, 4.3, 5.8], push=0.09, fov=50))

# 19. "Then, on my 18th birthday," (93..97) — Night rooftop party with festoon lights & glowing 18-candle birthday cake!
S("19_18th_birthday_cake", 93, "birthdayPatioNight", {"cakeVisible": True, "coffinState": "none"}, NIGHT_ROOF,
  [A("narrator", 0.0, -2.8, yaw=0, face="bigHappy", faces=[(0, "bigHappy"), (12, "happyArcs")])],
  cam([0.0, 3.3, -2.0], [0.5, 4.3, 3.4], push=0.08, fov=52),
  sfx=[{"type": "transition", "at": 0}, {"type": "ting", "at": 10}])

# 20a. "he showed up" (98..100) — Hooded Death steps onto moonlit rooftop carrying coffin!
S("20a_he_showed_up", 98, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("death", 1.2, -3.4, yaw=-20, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False)],
  cam([0.8, 3.6, -2.6], [-1.2, 4.8, 4.2], push=0.08, fov=52))

# 20b. "carrying a golden coffin." (101..104) — Full Silas, full Death & huge double-size gold-crimson casket with clean margins!
S("20b_golden_coffin", 101, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("narrator", -2.6, 0.0, yaw=48, face="sweatNer"),
   A("death", 0.5, -4.0, yaw=-12, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False)],
  cam([-0.3, 3.2, -1.8], [0.0, 5.6, 10.6], push=0.09, fov=56),
  sfx=[{"type": "hit", "at": 8}])

# 21. "It was twice my size." (105..109) — Wide high-angle showing entire giant coffin dwarfing full Silas & full Death!
S("21_twice_my_size", 105, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("narrator", -2.7, 0.2, yaw=55, face="sweatShock"),
   A("death", 0.5, -4.0, yaw=-10, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (14, "reaperEyes")], blink=False)],
  cam([-0.3, 2.2, -1.8], [-0.4, 8.6, 8.6], push=0.09, fov=56))

# 22. '"Is that for me?"' (110..113) — Tight anxious CU on Silas asking
S("22_is_that_for_me", 110, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("narrator", 0.0, -1.8, yaw=8, face="sweatNer", talk=[110, 113])],
  CU(0.0, -1.8, side=-0.5, dz=4.6, push=0.08))

# 23a. "He laughed for" (114..116) — Silas jolting in shock hearing Death laugh
S("23a_he_laughed", 114, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("narrator", 0.0, -1.8, yaw=0, face="hollowShock")],
  CU(0.0, -1.8, side=0.6, dz=4.6, push=0.08))

# 23b. "the first time in 18 years." (117..122) — Sinister crimson-eyed Reaper squinting in laughter!
S("23b_first_time_18", 117, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("death", 0.0, -2.4, yaw=0, prop="reaperCloak", face="reaperLaugh", faces=[(0, "reaperEyes"), (8, "reaperLaugh")], blink=False)],
  cam([0.0, 4.95, -2.4], [0.2, 5.1, 3.0], push=0.10, fov=46),
  sfx=[{"type": "riser", "at": 2, "lead": 1.2}])

# 24. '"You\'ll see."' (123..124) — Extreme intense crimson eyes zoom!
S("24_youll_see", 123, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed"}, NIGHT_ROOF,
  [A("death", 0.0, -2.4, yaw=0, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False)],
  cam([0.0, 5.05, -2.4], [0.0, 5.1, 1.8], push=0.10, fov=44),
  sfx=[{"type": "extra_hit", "at": 0}])

# 25a. "Suddenly, the entire" (125..127) — Silas & Death crane their necks & raise arms skyward as glowing golden embers rain!
S("25a_suddenly_entire", 125, "birthdayPatioNight", {"cakeVisible": False, "coffinState": "closed", "goldSky": True}, GOLDEN_SKY,
  [A("narrator", -1.6, -1.2, yaw=20, face="hollowShock", clips=[{"clip": "lookUpShock", "at": 0}]),
   A("death", 1.6, -2.8, yaw=-15, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (16, "reaperEyes")], blink=False, look=[0, -32])],
  cam([0.0, 3.8, -2.2], [0.0, 4.2, 7.0], push=0.09, fov=55),
  sfx=[{"type": "thunder", "at": 2}],
  vfx=[{"type": "embers", "count": 480, "centre": [0, 7, -3], "hot": "#fff6b8", "cool": "#f59d2a"}])

# 25b. "sky turned gold." (128..130) — Wide upward shot into swirling golden clouds & embers!
S("25b_sky_turned_gold", 128, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("narrator", -1.2, -1.2, yaw=150, face="sweatShock")],
  cam([0.0, 6.4, -5.0], [0.0, 2.8, 3.8], push=0.08, fov=56),
  vfx=[{"type": "embers", "count": 520, "centre": [0, 8, -4], "hot": "#fff6b8", "cool": "#f59d2a"}])

# 26a. "Every guardian angel in the city" (131..136) — Terrified winged city angels looking skyward
S("26a_angels_city", 131, "goldenSkyAscent", {"mode": "plazaKneel"}, GOLDEN_SKY,
  [A("angelA", -1.3, -1.5, yaw=15, prop="guardianAngel", face="sweatShock"),
   A("angelB", 1.3, -2.3, yaw=-15, prop="guardianAngel", face="sweatNer")],
  cam([0.0, 3.4, -1.8], [0.0, 3.8, 5.8], push=0.08, fov=54),
  vfx=[{"type": "embers", "count": 420, "centre": [0, 6, -3], "hot": "#fff6b8", "cool": "#f59d2a"}])

# 26b. "dropped to their knees." (137..140) — Winged guardian angels dropping to their knees in reverence!
S("26b_dropped_knees", 137, "goldenSkyAscent", {"mode": "plazaKneel"}, GOLDEN_SKY,
  [A("angelA", -1.2, -1.5, yaw=18, prop="guardianAngel", face="sweatNer", clips=[{"clip": "kneel", "at": 0}]),
   A("angelB", 1.4, -2.4, yaw=-18, prop="guardianAngel", face="scaredClosed", clips=[{"clip": "kneel", "at": 2}])],
  cam([0.0, 2.4, -1.8], [-1.5, 4.1, 5.2], push=0.08, fov=54),
  sfx=[{"type": "drop", "at": 4}],
  vfx=[{"type": "embers", "count": 420, "centre": [0, 6, -3], "hot": "#fff6b8", "cool": "#f59d2a"}])

# 27a. "A gigantic angel with" (141..144) — High silhouette descending from golden clouds!
S("27a_gigantic_angel", 141, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -3.5, y=4.8, yaw=0, prop="archangelBook", face="angryFrown",
     path=[{"f": 0, "pos": [0.0, -3.5], "y": 5.2}, {"f": 28, "pos": [0.0, -3.5], "y": 3.4}])],
  cam([0.0, 7.6, -3.5], [0.0, 4.2, 7.2], push=0.08, fov=55),
  sfx=[{"type": "riser_burst", "at": 0, "lead": 1.5}],
  vfx=[{"type": "embers", "count": 520, "centre": [0, 8, -4], "hot": "#fff8c4", "cool": "#f5a524"}])

# 27b. "six golden wings descended" (145..148) — Full clear view of all SIX fanned golden wings inside 9:16 borders!
S("27b_six_wings_descended", 145, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -3.5, y=3.0, yaw=0, prop="archangelBook", face="angryFrown",
     path=[{"f": 0, "pos": [0.0, -3.5], "y": 3.2}, {"f": 24, "pos": [0.0, -3.5], "y": 1.2}])],
  cam([0.0, 5.2, -3.5], [0.0, 5.2, 11.2], push=0.09, fov=56),
  vfx=[{"type": "embers", "count": 520, "centre": [0, 8, -4], "hot": "#fff8c4", "cool": "#f5a524"}])

# 28. "from the clouds, holding a glowing golden book." (149..156) — Full Archangel holding golden book above Silas & Death cleanly bordered!
S("28_holding_golden_book", 149, "goldenSkyAscent", {"mode": "battle"}, GOLDEN_SKY,
  [A("archangel", 0.0, -4.5, y=1.0, yaw=0, prop="archangelBook", face="angryFrown", clips=[{"clip": "readLetter", "at": 0}]),
   A("narrator", -2.3, 0.8, yaw=138, face="sweatShock"),
   A("death", 2.3, 0.6, yaw=-142, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False)],
  cam([0.0, 4.6, -2.8], [0.0, 4.5, 9.8], push=0.09, fov=56),
  sfx=[{"type": "ting", "at": 8}])

# 29. "She flipped it open and pointed at my name." (157..165) — Crisp macro open parchment pages: AGE 18 | SILAS!
S("29_flipped_open_book", 157, "reaperMacro", {"item": "openBook"}, MACRO_GLOW,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.8, pz=3.1, push=0.07, fov=48),
  sfx=[{"type": "whoosh_quick", "at": 2}, {"type": "hit", "at": 10}])

# 30a. '"This boy was supposed' (166..169) — Fierce Six-Winged Archangel physically points at SILAS's name on open book!
S("30a_boy_supposed", 166, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -2.5, yaw=0, prop="archangelOpenBook", face="angryTalk", talk=[166, 179], clips=[{"clip": "pointAtName", "at": 0}])],
  cam([0.0, 5.4, -2.5], [0.6, 5.6, 6.6], push=0.08, fov=54),
  sfx=[{"type": "pop_b", "at": 0}])

# 30b. "to die 18 years ago." (170..174) — Over-Silas low-angle reaction looking UP at the towering feathered Archangel above!
S("30b_die_18_ago", 170, "goldenSkyAscent", {"mode": "battle"}, GOLDEN_SKY,
  [A("archangel", 0.7, -4.4, y=0.6, yaw=-6, prop="archangelOpenBook", face="angryFrown", talk=[170, 179], clips=[{"clip": "pointAtName", "at": 0}]),
   A("narrator", -2.3, -1.2, yaw=125, face="sweatShock")],
  cam([0.2, 4.8, -2.5], [-1.0, 4.8, 7.2], push=0.09, fov=55))

# 31. 'Why is he still alive?"' (175..179) — Tight wrathful confrontational glare holding the open fate book!
S("31_why_still_alive", 175, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -2.5, yaw=0, prop="archangelOpenBook", face="grittedAngry", talk=[175, 179], clips=[{"clip": "readLetter", "at": 0}])],
  cam([0.0, 5.8, -2.5], [-0.4, 6.0, 5.6], push=0.08, fov=51))

# 32. "Death stepped in front of me." (180..185) — Hooded Grim Reaper visibly strides BETWEEN Archangel & Silas with clean separation!
S("32_death_stepped_front", 180, "goldenSkyAscent", {"mode": "battle"}, GOLDEN_SKY,
  [A("archangel", -0.4, -5.0, y=0.6, yaw=12, prop="archangelBook", face="angryFrown"),
   A("death", -0.4, -1.6, yaw=-15, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False,
     clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [-1.2, -0.2]}, {"f": 18, "pos": [0.0, -1.8]}]),
   A("narrator", 1.8, 0.6, yaw=-28, face="sweatNer")],
  cam([0.2, 4.0, -1.8], [2.4, 4.6, 8.2], push=0.09, fov=56),
  sfx=[{"type": "whoosh-1", "at": 0}])

# 33. '"Because I like the kid."' (186..190) — Iconic crimson-eyed Reaper close-up!
S("33_because_like_kid", 186, "goldenSkyAscent", {"mode": "battle"}, NIGHT_ROOF,
  [A("death", 0.0, -2.0, yaw=0, prop="reaperScythe", face="reaperEyes", faces=[(0, "reaperEyes"), (14, "reaperEyes")], blink=False)],
  cam([0.0, 4.95, -2.0], [-0.2, 5.05, 3.0], push=0.10, fov=46),
  sfx=[{"type": "hit", "at": 4}])

# 34. "The angel slammed her book shut." (191..196) — Two-handed furious SLAM snapping the glowing golden book shut dead-center!
S("34_slammed_book_shut", 191, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -2.4, yaw=0, prop="archangelBook", face="angryFrown", clips=[{"clip": "bookSlamTwoHand", "at": 2}])],
  cam([0.0, 5.2, -2.4], [0.4, 5.5, 8.2], push=0.10, fov=55),
  sfx=[{"type": "snap", "at": 6}, {"type": "extra_hit", "at": 7}])

# 35. '"Then I\'ll take his life myself."' (197..202) — Furious Archangel pointing hand down toward Silas in vow!
S("35_take_life_myself", 197, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.0, -2.4, yaw=0, prop="archangelBook", face="grittedAngry", talk=[197, 202], clips=[{"clip": "castForward", "at": 0}])],
  cam([0.0, 5.6, -2.4], [-0.5, 5.8, 6.4], push=0.09, fov=53))

# 36. "She drew her golden sword" (203..207) — Heroic action drawing blazing golden sword UP out of scabbard amid embers!
S("36_drew_golden_sword", 203, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.4, -2.4, yaw=-8, prop="archangelSword", face="angryTalk", clips=[{"clip": "swordDrawUp", "at": 0}])],
  cam([-0.4, 5.4, -2.4], [-0.4, 5.6, 10.6], push=0.09, fov=56),
  sfx=[{"type": "riser_burst", "at": 0, "lead": 1.1}],
  vfx=[{"type": "embers", "count": 560, "centre": [0, 7, -3], "hot": "#fff8c4", "cool": "#ffae2b"}])

# 37. "and the ground began to shake." (208..213) — Wide showdown behind Death (pushed left so Archangel face & 6 wings stay clear!) over shaking coffin!
S("37_ground_began_shake", 208, "goldenSkyAscent", {"mode": "battle"}, GOLDEN_SKY,
  [A("archangel", 0.6, -4.8, y=0.8, yaw=-6, prop="archangelSword", face="angryFrown", clips=[{"clip": "swordRaise", "at": 0}]),
   A("death", -2.2, 0.2, yaw=138, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (18, "reaperEyes")], blink=False)],
  cam([0.1, 4.7, -3.2], [-0.6, 4.4, 8.8], push=0.08, fov=56, shake={"f0": 0, "f1": 22, "ampDeg": [0.75, 0.55]}),
  sfx=[{"type": "thunder", "at": 2}])

# 38. '"I decide who lives."' (214..217) — Upward heroic Archangel blazing sword CU!
S("38_i_decide_who_lives", 214, "goldenSkyAscent", {"mode": "sky"}, GOLDEN_SKY,
  [A("archangel", 0.4, -2.4, yaw=0, prop="archangelSword", face="grittedAngry", talk=[214, 217], clips=[{"clip": "swordRaise", "at": 0}])],
  cam([-0.4, 5.6, -2.4], [0.4, 5.5, 9.2], push=0.08, fov=55))

# 39a. "Death calmly pulled an hourglass" (218..222) — Death + entire held golden hourglass cleanly centered in frame!
S("39a_pulled_hourglass", 218, "goldenSkyAscent", {"mode": "battle"}, NIGHT_ROOF,
  [A("death", 0.0, -2.0, yaw=18, prop="reaperHourglass", face="reaperEyes", faces=[(0, "reaperEyes"), (22, "reaperEyes")], blink=False, clips=[{"clip": "reachForward", "at": 0}])],
  cam([0.1, 4.0, -1.5], [1.6, 4.6, 7.6], push=0.09, fov=54),
  sfx=[{"type": "clock_tick", "at": 4}])

# 39b. "from beneath his cloak." (223..226) — Closer shot of golden hourglass raised in Death's hand
S("39b_beneath_cloak", 223, "reaperMacro", {"item": "hourglass"}, MACRO_GLOW,
  [],
  cam([0.0, 3.8, 0.0], [0.8, 4.6, 6.8], push=0.09, fov=49))

# 40. "The last grain of sand fell." (227..232) — Crisp macro: falling golden sand grains inside hourglass + Death's crimson eyes peeking behind glass!
S("40_last_grain_fell", 227, "reaperMacro", {"item": "hourglass"}, MACRO_GLOW,
  [],
  cam([0.0, 4.2, 0.0], [0.0, 4.4, 6.2], push=0.11, fov=48),
  sfx=[{"type": "ting", "at": 10}])

# 41a. '"And I' (233..234) — Fierce Death eyes closeup
S("41a_and_i", 233, "goldenSkyAscent", {"mode": "battle"}, NIGHT_ROOF,
  [A("death", 0.0, -2.0, yaw=0, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False)],
  cam([0.0, 4.95, -2.0], [0.2, 5.05, 2.8], push=0.10, fov=46))

# 41b. 'decide who dies."' (235..237) — Closer piercing crimson eyes + shadow wisps!
S("41b_decide_dies", 235, "goldenSkyAscent", {"mode": "battle"}, NIGHT_ROOF,
  [A("death", 0.0, -2.0, yaw=0, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (14, "reaperEyes")], blink=False)],
  cam([0.0, 4.95, -2.0], [0.0, 5.05, 2.2], push=0.11, fov=44),
  sfx=[{"type": "extra_hit", "at": 4}])

# 42. "He kicked open the golden coffin" (238..243) — Side-3/4 view showing entire Death clearly kicking golden coffin wide open before stunned Archangel!
S("42_kicked_open_coffin", 238, "birthdayPatioNight", {"coffinState": "kickOpen", "goldSky": True}, GOLDEN_SKY,
  [A("death", -3.0, -1.4, yaw=46, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (16, "reaperEyes")], blink=False, clips=[{"clip": "highKick", "at": 2}]),
   A("archangel", 1.6, -5.2, y=0.4, yaw=-15, prop="archangelSword", face="sweatShock")],
  cam([-0.4, 3.6, -2.0], [0.0, 5.4, 11.4], push=0.09, fov=56, shake={"f0": 4, "f1": 14, "ampDeg": [0.55, 0.40]}),
  sfx=[{"type": "break", "at": 4}, {"type": "hit", "at": 5}])

# 43. "and pointed inside." (244..246) — Full Death (both red eyes unobstructed above lowered pointing arm!) into wide-open coffin + Silas!
S("43_pointed_inside", 244, "birthdayPatioNight", {"coffinState": "open", "goldSky": True}, GOLDEN_SKY,
  [A("death", -3.0, -1.5, yaw=32, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (14, "reaperEyes")], blink=False, clips=[{"clip": "reaperPointIn", "at": 0}]),
   A("narrator", 2.6, 0.3, yaw=-45, face="hollowShock")],
  cam([-0.1, 3.6, -1.6], [0.0, 5.2, 11.4], push=0.09, fov=56),
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 44. '"Get in,"' (247..248) — Dramatic angle across open golden coffin toward stunned Archangel with Death gesturing inside!
S("44_get_in", 247, "birthdayPatioNight", {"coffinState": "open", "goldSky": True}, GOLDEN_SKY,
  [A("archangel", 0.8, -3.8, yaw=0, prop="archangelSword", face="sweatShock"),
   A("death", -2.5, 0.4, yaw=132, prop="reaperCloak", face="reaperEyes", faces=[(0, "reaperEyes"), (12, "reaperEyes")], blink=False, clips=[{"clip": "reaperPointIn", "at": 0}])],
  cam([-0.2, 4.6, -2.0], [0.8, 4.8, 9.8], push=0.09, fov=56),
  sfx=[{"type": "snap", "at": 0}])

# 45. '"bitch."' (249..end) — Punchy high-contrast B&W SHOCK FREEZE-FRAME with Silas & Six-Winged Archangel!
S("45_bitch_bw_shock", 249, "birthdayPatioNight", {"coffinState": "open", "goldSky": True}, BW_SHOCK,
  [A("narrator", -1.65, -1.0, yaw=14, face="scream", faces=[(0, "scream"), (24, "scream")], blink=False),
   A("archangel", 1.65, -3.4, y=0.5, yaw=-14, prop="archangel", face="sweatShock", faces=[(0, "sweatShock"), (24, "sweatShock")], blink=False)],
  cam([0.0, 4.9, -2.2], [0.0, 4.8, 6.8], push=0.10, fov=55, shake={"f0": 0, "f1": 10, "ampDeg": [0.55, 0.40]}),
  sfx=[{"type": "camera_shutter", "at": 0}, {"type": "extra_hit", "at": 1}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/grim-reaper.wav",
    "width": 720,
    "height": 1280,
    "names": ["Reaper", "SILAS", "Death", "MAPLE"],
    "sfx": [],
    "endHoldFrames": 32,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/grim-reaper/story.json")
