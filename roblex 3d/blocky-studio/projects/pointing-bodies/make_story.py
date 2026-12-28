"""Generates projects/pointing-bodies/story.json — ~78 fast-cut (< 2.00s) shots across 6 custom horror sets,
using standing CU(ty=3.55, py=3.90, dist=4.7) & MED2 helpers for clean headroom & zero clipped edges.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))

PAIR = {
    "neutralTalk": "worried",
    "bigHappy": "happyArcs",
    "angryFrown": "grittedAngry",
    "smug": "deadpan",
    "hollowShock": "sweatShock",
    "deadpan": "blank",
    "blank": "blank",
    "worried": "nervous",
    "nervous": "sweatNer",
    "grittedAngry": "angryFrown",
    "sweatNer": "nervous",
    "sweatShock": "sweatShock",
    "hollowEvil": "hollowEvil",
    "eyesClosed": "eyesClosed",
    "scaredClosed": "scaredClosed",
    "crying": "crying",
}

CHAPEL_WARM = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffe6cc", "ground": "#5c3424", "intensity": 1.65},
            "key": {"color": "#ffd9a8", "intensity": 2.25, "from": [-0.30, 0.85, 0.72], "shadow": True},
        },
        "fog": {"color": "#2a1216", "density": 0.0018},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.05, "intensity": 0.96},
            "grade": {"saturation": 1.06, "contrast": 1.08, "lift": [0, 0, 0], "gain": [1.04, 0.96, 0.94], "gamma": 1, "vignette": 0.16},
        },
    },
}

TOWN_DAY = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#d4e3f7", "ground": "#6e685c", "intensity": 1.80},
            "key": {"color": "#fff5e4", "intensity": 2.20, "from": [0.35, 0.88, 0.65], "shadow": True},
        },
        "fog": {"color": "#8ea2bd", "density": 0.0015},
        "post": {
            "toneMapping": "none", "exposure": 1.00,
            "bloom": {"strength": 0.12, "radius": 0.5, "threshold": 0.94},
            "ao": {"radius": 1.05, "intensity": 0.94},
            "grade": {"saturation": 0.94, "contrast": 1.06, "lift": [0, 0, 0], "gain": [0.97, 0.99, 1.04], "gamma": 1, "vignette": 0.12},
        },
    },
}

PRECINCT_COOL = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#cde0f5", "ground": "#4d5460", "intensity": 1.65},
            "key": {"color": "#e6f0ff", "intensity": 2.10, "from": [-0.25, 0.82, 0.78], "shadow": True},
        },
        "fog": {"color": "#1c2430", "density": 0.0016},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.14, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.05, "intensity": 0.96},
            "grade": {"saturation": 0.92, "contrast": 1.08, "lift": [0, 0, 0.01], "gain": [0.94, 0.98, 1.06], "gamma": 1, "vignette": 0.14},
        },
    },
}

CCTV_NIGHT = {
    "look": "NIGHT_HOUSE",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#7c94b8", "ground": "#222936", "intensity": 1.35},
            "key": {"color": "#b8d0f2", "intensity": 1.75, "from": [-0.25, 0.86, 0.72], "shadow": True},
        },
        "fog": {"color": "#0d1422", "density": 0.0032},
        "post": {
            "toneMapping": "none", "exposure": 0.92,
            "bloom": {"strength": 0.16, "radius": 0.6, "threshold": 0.88},
            "ao": {"radius": 1.1, "intensity": 1.0},
            "grade": {"saturation": 0.42, "contrast": 1.16, "lift": [0, 0, 0.02], "gain": [0.88, 0.96, 1.14], "gamma": 1, "vignette": 0.28},
        },
    },
}

HOME_NIGHT = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#e8d6be", "ground": "#5c4632", "intensity": 1.55},
            "key": {"color": "#ffe2ba", "intensity": 2.10, "from": [-0.30, 0.85, 0.75], "shadow": True},
        },
        "fog": {"color": "#1a171c", "density": 0.0018},
        "post": {
            "toneMapping": "none", "exposure": 0.94,
            "bloom": {"strength": 0.15, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.08, "intensity": 0.98},
            "grade": {"saturation": 0.98, "contrast": 1.08, "lift": [0, 0, 0], "gain": [1.02, 0.98, 0.95], "gamma": 1, "vignette": 0.18},
        },
    },
}

BASEMENT_DREAD = {
    "look": "NIGHT_HOUSE",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#8ea2bd", "ground": "#282c34", "intensity": 1.38},
            "key": {"color": "#d4e0f2", "intensity": 1.88, "from": [0.10, 0.92, 0.65], "shadow": True},
        },
        "fog": {"color": "#0e121a", "density": 0.0028},
        "post": {
            "toneMapping": "none", "exposure": 0.88,
            "bloom": {"strength": 0.16, "radius": 0.6, "threshold": 0.88},
            "ao": {"radius": 1.15, "intensity": 1.05},
            "grade": {"saturation": 0.84, "contrast": 1.14, "lift": [0, 0, 0.02], "gain": [0.90, 0.95, 1.08], "gamma": 1, "vignette": 0.26},
        },
    },
}

MACRO_EVIDENCE = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#fff5e8", "ground": "#8f7458", "intensity": 1.82},
            "key": {"color": "#fff2dc", "intensity": 2.15, "from": [0.25, 0.88, 0.62], "shadow": True},
        },
        "fog": {"color": "#1a181c", "density": 0.0005},
        "post": {
            "toneMapping": "none", "exposure": 1.00,
            "bloom": {"strength": 0.12, "radius": 0.5, "threshold": 0.95},
            "ao": {"radius": 1.0, "intensity": 0.90},
            "grade": {"saturation": 1.04, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.0, 0.99, 0.98], "gamma": 1, "vignette": 0.08},
        },
    },
}

def cam(target, pos, push=0.0, fov=48, shake=None):
    tx, ty, tz = target
    px, py, pz = pos
    k0 = {"f": 0, "pos": [px, py, pz], "target": [tx, ty, tz]}
    if abs(push) > 1e-4:
        k1 = {
            "f": 48,
            "pos": [round(px + (tx - px) * push, 3), round(py + (ty - py) * push, 3), round(pz + (tz - pz) * push, 3)],
            "target": [tx, ty, tz],
        }
        keys = [k0, k1]
    else:
        keys = [k0]
    out = {"fov": fov, "keys": keys}
    if shake:
        out["shake"] = [shake]
    return out

def CU(x, z, side=0.6, dz=4.8, ty=3.52, py=3.85, push=0.07, fov=48, shake=None):
    return cam([x, ty, z], [x + side, py, z + dz], push=push, fov=fov, shake=shake)

def MED2(x, z, dx=0.4, dz=6.6, ty=3.15, py=3.95, push=0.06, fov=53):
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

def S(id_, cue_word, set_name, set_params, look_cfg, actors, camera, sound=None, sfx=None):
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
    if sound:
        sh["sound"] = sound
    if sfx:
        sh["sfx"] = sfx
    shots.append(sh)

# 01. "In this town," (0..2)
S("01_in_this_town", 0, "townStreetPointing", {"victim": "woman", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("cop", -2.8, -2.5, yaw=20, face="deadpan"), A("mom", 2.2, -3.0, yaw=-25, face="worried")],
  cam([0.0, 2.7, -1.5], [1.0, 4.4, 8.6], push=0.08, fov=53),
  sfx=[{"type": "hit", "at": 0}])

# 02. "whenever someone gets murdered," (3..6) — Victim on pavement pointing directly at terrified Silas on sidewalk!
S("02_gets_murdered", 3, "townStreetPointing", {"victim": "woman", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("cop", 1.8, -1.2, yaw=-45, face="sweatShock")],
  cam([0.2, 1.8, 0.2], [-2.0, 3.8, 6.6], push=0.09, fov=53),
  sfx=[{"type": "riser", "at": 0, "lead": 1.1}])

# 03. "their body points directly" (7..10) — Clear diagonal: prone victim's raised hand & finger pointing straight at target!
S("03_points_directly", 7, "townStreetPointing", {"victim": "woman", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("narrator", 1.8, -1.2, yaw=-45, face="sweatShock")],
  cam([0.4, 1.9, 0.2], [-1.2, 3.9, 6.8], push=0.09, fov=53))

# 04. "at their killer." (11..13) — Tight Silas dread CU with generous sky headroom!
S("04_at_their_killer", 11, "townStreetPointing", {"victim": "none"}, TOWN_DAY,
  [A("narrator", 0.0, -2.2, yaw=10, face="hollowShock", faces=[(0, "worried"), (8, "hollowShock")])],
  CU(0.0, -2.2, side=0.6, dz=4.9, ty=3.62, py=3.92, push=0.07),
  sfx=[{"type": "extra_hit", "at": 2}])

# 05a. "And yesterday," (14..16) — Red-carpet chapel + satin open coffin, Silas & Mom front-3/4
S("05a_and_yesterday", 14, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [A("narrator", -1.6, -0.4, yaw=35, face="worried"), A("mom", 1.6, -0.4, yaw=-35, face="crying")],
  cam([0.0, 2.8, -3.4], [0.0, 4.7, 6.8], push=0.07, fov=54),
  sfx=[{"type": "transition", "at": 0}])

# 05b. "at my grandfather's funeral," (17..19) — Crisp close view showing GRANDPA'S FACE inside white satin coffin!
S("05b_grandfathers_funeral", 17, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [],
  cam([-1.2, 2.0, -4.2], [-0.4, 4.4, -1.6], push=0.09, fov=45))

# 06. "his finger pointed" (20..22) — Open gap between Grandpa (`z=-4.2`) and Silas (`x=+2.35, z=-2.4`) so face + white cuff + pointing finger + Silas are 100% unobstructed!
S("06_finger_pointed", 20, "funeralChapel", {"armPhase": "raise", "targetFromX": 2.35, "targetZ": -2.4}, CHAPEL_WARM,
  [A("narrator", 2.35, -2.4, yaw=-62, face="sweatShock")],
  cam([0.1, 2.5, -3.2], [0.2, 5.2, 5.6], push=0.07, fov=56),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.0}])

# 07. "straight at me." (23..25) — Shocked Silas CU in chapel
S("07_straight_at_me", 23, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [A("narrator", 0.0, 0.5, yaw=0, face="sweatShock", faces=[(0, "sweatShock"), (14, "sweatShock")])],
  CU(0.0, 0.5, side=-0.4, dz=4.6, push=0.07, shake={"f0": 0, "f1": 14, "ampDeg": [0.45, 0.30]}),
  sfx=[{"type": "hit", "at": 2}])

# 08. "I'm Silas, I'm 13," (26..29) — Hero Silas speaking CU
S("08_im_silas", 26, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [A("narrator", 0.0, 0.5, yaw=8, face="worried", faces=[(0, "worried"), (12, "nervous")], talk=[26, 29])],
  CU(0.0, 0.5, side=0.8, dz=4.7, push=0.06),
  sfx=[{"type": "pop_soft_in", "at": 2}])

# 09. "and I hadn't seen my grandfather" (30..35) — Silas worried beside mom in chapel pews
S("09_hadnt_seen", 30, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [A("narrator", -1.2, 1.0, yaw=18, face="nervous"), A("mom", 1.2, 1.0, yaw=-20, face="crying")],
  MED2(0.0, 1.0, dx=-0.3, dz=6.6))

# 10. "in six months." (36..38) — Grandpa's peaceful face on white satin pillow inside coffin
S("10_six_months", 36, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [],
  cam([-1.3, 2.0, -4.2], [-2.1, 4.3, -1.7], push=0.08, fov=44))

# 11. "Everyone thought he died peacefully in his sleep," (39..46) — Full peaceful Grandpa face & folded suit inside coffin
S("11_peacefully_sleep", 39, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [],
  cam([-0.8, 2.0, -4.2], [1.4, 4.4, -1.5], push=0.08, fov=47))

# 12. "but when his body pointed at me," (47..53) — Open gap showing Grandpa's face + raised finger aiming straight at Silas on right!
S("12_pointed_at_me", 47, "funeralChapel", {"armPhase": "raise", "targetFromX": 2.35, "targetZ": -2.4}, CHAPEL_WARM,
  [A("narrator", 2.35, -2.4, yaw=-62, face="sweatShock")],
  cam([0.1, 2.5, -3.2], [-0.2, 5.2, 5.6], push=0.07, fov=56),
  sfx=[{"type": "extra_hit", "at": 10}])

# 13. "the police took me in for questioning." (54..60) — Front-3/4 interrogation with K-L / BIRTHS / DEEDS cabinets + corkboard cleanly visible!
S("13_police_questioning", 54, "policePrecinct", {}, PRECINCT_COOL,
  [A("cop", -1.4, -2.6, yaw=28, face="angryFrown", y=1.15, clips=[{"clip": "sit", "at": 0}]),
   A("narrator", 1.3, -2.0, yaw=-52, y=1.15, face="sweatNer", clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 3.45, -2.8], [0.0, 4.35, 6.4], push=0.05, fov=54),
  sfx=[{"type": "whoosh-1", "at": 0}])

# 14. "They asked me to walk across the room," (61..68) — Silas walks across chapel aisle while open coffin + Grandpa in background stay visible!
S("14_walk_across_room", 61, "funeralChapel", {"armPhase": "track", "targetFromX": -1.4, "targetToX": 2.0, "targetZ": -2.2}, CHAPEL_WARM,
  [A("cop", -2.5, -2.0, yaw=35, face="blank"),
   A("narrator", -1.4, -2.2, yaw=78, face="nervous", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-1.4, -2.2]}, {"f": 34, "pos": [2.0, -2.2]}])],
  cam([0.0, 2.7, -2.8], [0.0, 5.4, 6.8], push=0.05, fov=56),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 15. "and his finger followed me." (69..73) — Grandpa's face & pointing hand 100% clear on left while sweeping across toward Silas walking on right!
S("15_finger_followed", 69, "funeralChapel", {"armPhase": "track", "targetFromX": 0.4, "targetToX": 2.45, "targetZ": -2.3}, CHAPEL_WARM,
  [A("narrator", 0.5, -2.3, yaw=-52, face="sweatShock", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.5, -2.3]}, {"f": 34, "pos": [2.45, -2.3]}])],
  cam([0.0, 2.5, -3.2], [0.0, 5.2, 5.8], push=0.07, fov=56),
  sfx=[{"type": "whoosh_quick", "at": 4}])

# 16. "They even asked me to leave," (74..79)
S("16_asked_to_leave", 74, "funeralChapel", {"armPhase": "low"}, CHAPEL_WARM,
  [A("cop", -1.2, 1.2, yaw=35, face="angryFrown", clips=[{"clip": "reachForward", "at": 2}]),
   A("narrator", 1.1, 1.5, yaw=80, face="sweatNer", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.9, 1.5]}, {"f": 30, "pos": [2.2, 2.2]}])],
  cam([0.1, 3.1, 1.5], [0.0, 4.1, 8.2], push=0.05, fov=54))

# 17a. "but his entire body" (80..83) — Grandpa's torso arches up & twists inside coffin toward Silas on right!
S("17a_entire_body", 80, "funeralChapel", {"armPhase": "twist", "targetFromX": 2.35, "targetToX": 2.35, "targetZ": -2.2}, CHAPEL_WARM,
  [A("narrator", 2.35, -2.2, yaw=-62, face="sweatShock")],
  cam([0.1, 2.7, -3.2], [-0.8, 5.2, 5.4], push=0.07, fov=56),
  sfx=[{"type": "riser", "at": 0, "lead": 1.3}])

# 17b. "twisted inside the coffin" (84..87) — Second angle showing arched twisted Grandpa face & pointing arm locked onto Silas!
S("17b_twisted_coffin", 84, "funeralChapel", {"armPhase": "twist", "targetFromX": 2.35, "targetToX": 2.35, "targetZ": -2.2}, CHAPEL_WARM,
  [A("narrator", 2.35, -2.2, yaw=-62, face="sweatShock")],
  cam([0.1, 2.7, -3.2], [1.2, 5.2, 5.4], push=0.07, fov=56))

# 18. "to keep pointing at me." (88..92) — Silas frozen shock CU
S("18_keep_pointing", 88, "funeralChapel", {"armPhase": "twist"}, CHAPEL_WARM,
  [A("narrator", 0.0, 1.0, yaw=0, face="sweatShock")],
  CU(0.0, 1.0, side=0.5, dz=4.7, push=0.07),
  sfx=[{"type": "hit", "at": 2}])

# 19. "The next morning, another person died," (93..98)
S("19_another_died", 93, "townStreetPointing", {"victim": "woman", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("cop", -2.5, -1.8, yaw=25, face="worried"),
   A("narrator", 1.8, -1.2, yaw=-42, face="nervous")],
  cam([0.0, 2.2, 0.2], [2.2, 4.4, 7.6], push=0.07, fov=54),
  sfx=[{"type": "transition", "at": 0}])

# 20. "a woman I'd never met," (99..103) — Woman's raised finger points straight across at horrified Silas!
S("20_woman_never_met", 99, "townStreetPointing", {"victim": "woman", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("narrator", 1.8, -1.2, yaw=-45, face="sweatShock")],
  cam([0.4, 1.9, 0.2], [-2.2, 3.8, 6.6], push=0.09, fov=53))

# 21. "and she pointed at me too." (104..109) — Silas horrified CU
S("21_pointed_me_too", 104, "townStreetPointing", {"victim": "none"}, TOWN_DAY,
  [A("narrator", 0.0, -2.0, yaw=-10, face="sweatShock")],
  CU(0.0, -2.0, side=-0.7, dz=4.6, push=0.07),
  sfx=[{"type": "extra_hit", "at": 4}])

# 22. "Then my math teacher," (110..113) — Math teacher pointing straight at Silas with full margins!
S("22_math_teacher", 110, "townStreetPointing", {"victim": "teacher", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("narrator", 1.8, -1.2, yaw=-45, face="sweatShock")],
  cam([0.2, 2.0, 0.2], [1.6, 4.0, 7.4], push=0.08, fov=54),
  sfx=[{"type": "hit", "at": 4}])

# 23. "then a construction worker." (114..117) — Construction worker pointing straight at Silas with full margins!
S("23_construction_worker", 114, "townStreetPointing", {"victim": "worker", "aimTarget": [1.8, 2.5, -1.2]}, TOWN_DAY,
  [A("narrator", 1.8, -1.2, yaw=-45, face="sweatShock")],
  cam([0.2, 2.0, 0.2], [-1.8, 4.0, 7.4], push=0.08, fov=54),
  sfx=[{"type": "hit", "at": 4}])

# 24a. "By Friday," (118..119) — Precinct dread with Cop, Silas & filing cabinets/corkboard cleanly visible!
S("24a_by_friday", 118, "policePrecinct", {}, PRECINCT_COOL,
  [A("cop", -1.2, -3.0, yaw=20, face="angryFrown"),
   A("narrator", 1.1, -2.2, yaw=-18, face="sweatNer")],
  MED2(0.0, -2.6, dx=0.2, dz=7.6, ty=3.35, py=4.05, fov=54))

# 24b. "17 dead people" (120..122) — Tight Silas sweating CU in precinct
S("24b_17_dead_people", 120, "policePrecinct", {}, PRECINCT_COOL,
  [A("narrator", 0.0, -2.2, yaw=0, face="sweatShock")],
  CU(0.0, -2.2, side=0.5, dz=4.6, push=0.08),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.2}])

# 25. "were pointing at me." (123..126) — Trembling Silas street CU
S("25_pointing_at_me_17", 123, "townStreetPointing", {"victim": "none"}, TOWN_DAY,
  [A("narrator", 0.0, -2.0, yaw=0, face="sweatShock")],
  CU(0.0, -2.0, side=-0.3, dz=4.4, push=0.08, shake={"f0": 0, "f1": 14, "ampDeg": [0.45, 0.30]}))

# 26. "The whole town called me a murderer," (127..133)
S("26_called_murderer", 127, "townStreetPointing", {"killerGarage": False}, TOWN_DAY,
  [A("narrator", 0.0, -2.2, yaw=0, face="crying"),
   A("cop", -2.2, -3.0, yaw=30, face="angryFrown"),
   A("mom", 2.2, -3.0, yaw=-25, face="worried")],
  cam([0.0, 3.15, -2.5], [0.0, 4.1, 7.6], push=0.06, fov=54),
  sfx=[{"type": "whoosh-2", "at": 0}])

# 27. "and someone even painted the word 'KILLER'" (134..140) — Entire dripping red KILLER inside garage door!
S("27_painted_killer", 134, "townStreetPointing", {"killerGarage": True}, TOWN_DAY,
  [],
  cam([3.6, 2.3, -6.78], [3.4, 3.1, 2.4], push=0.10, fov=49),
  sfx=[{"type": "extra_hit", "at": 12}])

# 28. "across our garage." (141..143)
S("28_across_garage", 141, "townStreetPointing", {"killerGarage": True}, TOWN_DAY,
  [A("narrator", 1.4, -4.2, yaw=-15, face="sweatShock")],
  cam([2.6, 2.8, -5.4], [1.4, 3.7, 2.4], push=0.07, fov=52))

# 29. "Then our family doctor arrived" (144..148)
S("29_doctor_arrived", 144, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("doctor", 1.2, -2.5, yaw=-25, face="worried"),
   A("narrator", -1.2, -2.5, yaw=25, face="nervous")],
  MED2(0.0, -2.5, dx=0.0, dz=6.6))

# 30. "and asked to see the scar on my chest." (149..157) — Bright yellow chest + red stitched scar prominently framed above captions!
S("30_scar_on_chest", 149, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("silasScar", -1.0, -2.2, yaw=12, face="worried", prop="chestScar"),
   A("doctor", 1.2, -2.2, yaw=-35, face="deadpan", clips=[{"clip": "reachForward", "at": 4}])],
  MED2(0.0, -2.2, dx=0.0, dz=6.8, ty=3.20, py=3.75, fov=52),
  sfx=[{"type": "pop_soft_in", "at": 6}])

# 31a. "I'd received a heart transplant" (158..162) — Hero shot centered on Silas face + open yellow chest & crimson scar above caption!
S("31a_heart_transplant", 158, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("silasScar", 0.0, -2.2, yaw=4, face="nervous", prop="chestScar")],
  CU(0.0, -2.2, side=0.5, dz=5.6, ty=2.90, py=3.35, push=0.06, fov=50))

# 31b. "when I was six." (163..166) — Tighter reaction CU on Silas crying/worried
S("31b_when_six", 163, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("silasScar", 0.0, -2.2, yaw=4, face="crying", faces=[(0, "nervous"), (8, "crying")], prop="chestScar")],
  CU(0.0, -2.2, side=-0.5, dz=4.8, push=0.07))

# 32. "My mom finally confessed" (167..170) — Mom crying confession CU
S("32_mom_confessed", 167, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("mom", 0.0, -2.5, yaw=6, face="worried", faces=[(0, "worried"), (12, "crying")])],
  CU(0.0, -2.5, side=-0.7, dz=4.7, push=0.07),
  sfx=[{"type": "riser", "at": 0, "lead": 1.2}])

# 33a. "that the heart had belonged" (171..176) — Wide crisp newspaper front page!
S("33a_heart_belonged", 171, "evidenceMacro", {"item": "newspaper"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.84, py=7.5, pz=3.3, push=0.05, fov=49),
  sfx=[{"type": "hit", "at": 10}])

# 33b. "to a serial killer" (177..179) — Tighter pan onto SERIAL KILLER CAUGHT!
S("33b_serial_killer", 177, "evidenceMacro", {"item": "newspaper"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.68, py=6.4, pz=2.8, push=0.06, fov=48))

# 34. "who murdered dozens of people." (180..184) — Killer mugshot #04917-K
S("34_dozens_murdered", 180, "evidenceMacro", {"item": "newspaper"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=-0.3, tz=0.72, py=6.0, pz=2.7, push=0.06, fov=47))

# 35. "I thought that explained everything," (185..189)
S("35_explained_everything", 185, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("silasScar", 0.0, -2.2, yaw=-8, face="nervous", prop="chestScar")],
  CU(0.0, -2.2, side=-0.6, dz=4.9, ty=3.35, py=3.70, push=0.07))

# 36a. "until the doctor showed me" (190..194) — Doctor leaning forward holding security feed
S("36a_doctor_showed", 190, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("doctor", 0.0, -2.2, yaw=10, face="sweatNer", prop="phone", clips=[{"clip": "readLetter", "at": 0}])],
  CU(0.0, -2.2, side=0.7, dz=4.8, ty=3.35, py=3.75, push=0.07),
  sfx=[{"type": "click", "at": 6}])

# 36b. "our neighbor's security footage." (195..198) — Silas shock leaning in to watch!
S("36b_security_footage", 195, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("doctor", -1.1, -2.2, yaw=25, face="worried", prop="phone", clips=[{"clip": "readLetter", "at": 0}]),
   A("narrator", 1.1, -2.2, yaw=-25, face="hollowShock")],
  MED2(0.0, -2.2, dx=0.0, dz=6.4))

# 37. "At exactly 2:13 a.m.," (199..202) — CCTV monitor screen CAM-02 REC
S("37_at_213_cctv", 199, "evidenceMacro", {"item": "cctvScreen"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.8, pz=3.1, push=0.07, fov=48),
  sfx=[{"type": "ting", "at": 2}])

# 38. "I was walking outside barefoot" (203..207) — Full barefoot sleepwalk down moonlit CCTV driveway!
S("38_walking_barefoot", 203, "townStreetPointing", {"cctvMode": True}, CCTV_NIGHT,
  [A("silasBarefoot", 3.6, -4.0, yaw=10, face="eyesClosed", faces=[(0, "eyesClosed"), (18, "eyesClosed")], blink=False,
     clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [3.6, -4.8]}, {"f": 34, "pos": [3.6, -1.8]}])],
  cam([3.6, 2.45, -3.0], [5.8, 4.6, 5.2], push=0.07, fov=53),
  sfx=[{"type": "hiss", "at": 0}])

# 39a. "with my eyes" (208..210) — Silas sleepwalking CU eyes tightly closed!
S("39a_with_my_eyes", 208, "townStreetPointing", {"cctvMode": True}, CCTV_NIGHT,
  [A("silasBarefoot", 3.6, -2.5, yaw=0, face="eyesClosed", faces=[(0, "eyesClosed"), (16, "eyesClosed")], blink=False)],
  CU(3.6, -2.5, side=-0.4, dz=4.5, push=0.07))

# 39b. "completely closed." (211..212) — Tighter angle right on shut eyes!
S("39b_completely_closed", 211, "townStreetPointing", {"cctvMode": True}, CCTV_NIGHT,
  [A("silasBarefoot", 3.6, -2.5, yaw=8, face="eyesClosed", faces=[(0, "eyesClosed"), (16, "eyesClosed")], blink=False)],
  CU(3.6, -2.5, side=0.5, dz=4.3, push=0.07))

# 40. "That night, Mom locked my bedroom door," (213..219) — Steel deadbolt sliding shut!
S("40_locked_bedroom", 213, "homeInteriors", {"room": "bedroomLock", "lockAnim": True}, HOME_NIGHT,
  [],
  cam([1.1, 4.4, -5.3], [0.4, 4.2, -1.6], push=0.10, fov=46),
  sfx=[{"type": "snap", "at": 10}, {"type": "click", "at": 12}])

# 41. "and the doctor stayed to watch me." (220..226)
S("41_doctor_stayed", 220, "homeInteriors", {"room": "livingScar"}, HOME_NIGHT,
  [A("doctor", -1.2, -2.5, yaw=20, face="deadpan"), A("narrator", 1.2, -2.5, yaw=-20, face="worried")],
  MED2(0.0, -2.5, dx=-0.2, dz=6.4))

# 42. "But the next morning," (227..230)
S("42_next_morning", 227, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("narrator", 1.5, 0.2, yaw=-35, face="worried")],
  CU(1.5, 0.2, side=-0.8, dz=4.8, push=0.06),
  sfx=[{"type": "transition", "at": 0}])

# 43. "I woke up to find the doctor" (231..235)
S("43_find_doctor", 231, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("narrator", 0.0, 0.2, yaw=180, face="sweatShock")],
  cam([0.0, 3.52, 0.2], [-0.7, 3.85, -4.4], push=0.07, fov=48))

# 44a. "sitting motionless" (236..239) — Doctor slumped forward at dining table (`slumpTable`)!
S("44a_doctor_motionless", 236, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("doctor", -1.4, -2.2, yaw=35, y=1.15, face="eyesClosed", faces=[(0, "eyesClosed"), (20, "eyesClosed")], blink=False, clips=[{"clip": "slumpTable", "at": 0}])],
  cam([-1.2, 2.3, -2.2], [1.2, 3.8, 3.4], push=0.09, fov=49),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.3}])

# 44b. "at our dining table." (240..243) — Side angle showing lifeless Doctor slumped over dinner table
S("44b_at_dining_table", 240, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("doctor", -1.4, -2.2, yaw=35, y=1.15, face="eyesClosed", faces=[(0, "eyesClosed"), (20, "eyesClosed")], blink=False, clips=[{"clip": "slumpTable", "at": 0}])],
  cam([-1.2, 2.4, -2.2], [-2.8, 3.8, 3.2], push=0.08, fov=50))

# 45. "His arm slowly rose," (244..247) — Doctor's shut-eyes face + ENTIRE lifting arm, white cuff, skin hand & pointing finger cleanly inside frame!
S("45_arm_slowly_rose", 244, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("doctor", -1.1, -2.2, yaw=76, y=1.15, prop="pointingHand", face="eyesClosed", faces=[(0, "eyesClosed"), (20, "eyesClosed")], blink=False,
     clips=[{"clip": "sit", "at": 0}, {"clip": "pointSlow", "at": 0}])],
  cam([-0.15, 2.95, -2.2], [-0.15, 3.85, 5.6], push=0.06, fov=53))

# 46a. "and his finger pointed" (248..251) — Wide table: dead Doctor's white cuff + skin hand + pointing index finger aimed cleanly across table at Mom!
S("46a_finger_pointed", 248, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("doctor", -1.55, -2.2, yaw=86, y=1.15, prop="pointingHand", face="eyesClosed", faces=[(0, "eyesClosed"), (24, "eyesClosed")], blink=False,
     clips=[{"clip": "sit", "at": 0}, {"clip": "pointSlow", "at": 0}]),
   A("mom", 1.55, -2.2, yaw=-82, face="deadpan", faces=[(0, "deadpan"), (16, "smug")])],
  cam([0.0, 3.0, -2.2], [0.0, 4.0, 7.8], push=0.06, fov=54),
  sfx=[{"type": "hit", "at": 8}])

# 46b. "directly at my mother." (252..255) — Mom standing calm across table as dead finger points at her!
S("46b_at_mother", 252, "homeInteriors", {"room": "diningDoctor"}, HOME_NIGHT,
  [A("doctor", -1.8, -2.2, yaw=84, y=1.15, prop="pointingHand", face="eyesClosed", faces=[(0, "eyesClosed"), (24, "eyesClosed")], blink=False,
     clips=[{"clip": "sit", "at": 0}, {"clip": "pointSlow", "at": 0}]),
   A("mom", 1.8, -2.2, yaw=-70, face="smug")],
  CU(1.8, -2.2, side=-0.8, dz=4.8, push=0.07))

# 47a. "She simply sighed" (256..258) — Tight CU Mom turning cold -> pitch-black hollow eyes!
S("47a_simply_sighed", 256, "homeInteriors", {"room": "diningDoctor"}, BASEMENT_DREAD,
  [A("mom", 0.0, -2.2, yaw=0, face="deadpan", faces=[(0, "deadpan"), (10, "hollowEvil")], blink=False)],
  CU(0.0, -2.2, side=0.5, dz=4.5, push=0.07))

# 47b. "and said," (259..260) — Intense hollowEvil stare!
S("47b_and_said", 259, "homeInteriors", {"room": "diningDoctor"}, BASEMENT_DREAD,
  [A("mom", 0.0, -2.2, yaw=0, face="hollowEvil", faces=[(0, "hollowEvil"), (14, "hollowEvil")], blink=False)],
  CU(0.0, -2.2, side=-0.4, dz=4.2, push=0.08))

# 48. '"I really liked that doctor."' (261..265) — Mom's black eyes + jagged sharp teeth grinning as she speaks!
S("48_liked_that_doctor", 261, "homeInteriors", {"room": "diningDoctor"}, BASEMENT_DREAD,
  [A("mom", 0.0, -2.2, yaw=4, face="hollowEvil", faces=[(0, "hollowEvil"), (20, "hollowEvil")], talk=[261, 265], blink=False)],
  CU(0.0, -2.2, side=0.3, dz=4.2, push=0.07),
  sfx=[{"type": "extra_hit", "at": 4}])

# 49. "Then she opened the basement door." (266..271) — Mom completely inside left margin opening basement door!
S("49_opened_basement", 266, "homeInteriors", {"room": "basementDoor", "doorOpening": True}, BASEMENT_DREAD,
  [A("mom", -1.7, -4.6, yaw=20, face="hollowEvil", blink=False)],
  cam([-0.6, 3.4, -5.4], [0.4, 4.1, 3.4], push=0.08, fov=54),
  sfx=[{"type": "whoosh-3", "at": 4}])

# 50a. "Seventeen bodies were sitting neatly" (272..276) — Wide 3-tier concrete basement framing ALL 17 (6+6+5) heads & pointing fingers cleanly inside borders!
S("50a_17_bodies", 272, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [],
  cam([0.0, 2.7, -5.8], [0.8, 5.6, 8.8], push=0.06, fov=55),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.6}])

# 50b. "against the wall," (277..279) — Angled view capturing ALL 17 seated pointing arms cleanly bordered!
S("50b_against_wall", 277, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [],
  cam([0.0, 2.7, -5.8], [-1.0, 5.6, 8.8], push=0.06, fov=55))

# 51. "all pointing at me." (280..283) — Terrified Silas foreground with all 17 arms behind him pointing right at him!
S("51_all_pointing_me", 280, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("narrator", 0.3, -0.5, yaw=22, face="sweatShock")],
  cam([0.0, 2.8, -3.2], [2.0, 4.6, 5.8], push=0.07, fov=54, shake={"f0": 0, "f1": 14, "ampDeg": [0.45, 0.30]}),
  sfx=[{"type": "hit", "at": 2}])

# 52. "I turned toward Mom, terrified," (284..288)
S("52_turned_mom", 284, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("narrator", -1.4, -1.8, yaw=68, face="sweatShock"),
   A("mom", 1.4, -1.8, yaw=-68, face="hollowEvil", blink=False)],
  MED2(0.0, -1.8, dx=0.0, dz=6.6))

# 53. "and she handed me an old wedding photograph." (289..296)
S("53_handed_wedding_photo", 289, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("mom", 1.2, -1.8, yaw=-50, face="hollowEvil", prop="weddingPhoto", clips=[{"clip": "readLetter", "at": 0}], blink=False),
   A("narrator", -1.2, -1.8, yaw=50, face="sweatShock")],
  MED2(0.0, -1.8, dx=0.0, dz=6.2),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 54. "Standing beside her was the serial killer" (297..303) — Crisp Polaroid: "our wedding day"
S("54_standing_beside_her", 297, "evidenceMacro", {"item": "weddingPhoto"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.9, pz=3.1, push=0.06, fov=48),
  sfx=[{"type": "ting", "at": 2}])

# 55. "from the newspaper." (304..306) — Match flash to killer mugshot #04917-K!
S("55_from_newspaper", 304, "evidenceMacro", {"item": "newspaper"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=-0.35, tz=0.72, py=5.9, pz=2.6, push=0.06, fov=47),
  sfx=[{"type": "extra_hit", "at": 2}])

# 56a. "She gently touched my chest" (307..310) — Mom reaching gently toward Silas's chest (`chestTouch`)
S("56a_touched_chest", 307, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("narrator", -1.1, -1.8, yaw=35, face="sweatShock"),
   A("mom", 1.1, -1.8, yaw=-55, face="hollowEvil", clips=[{"clip": "chestTouch", "at": 2}], blink=False)],
  MED2(0.0, -1.8, dx=0.0, dz=6.2),
  sfx=[{"type": "hiss", "at": 4}])

# 56b. "and whispered," (311..313) — Symmetric 2-shot keeping both Silas & Mom cleanly inside left/right borders!
S("56b_and_whispered", 311, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("narrator", -1.0, -1.8, yaw=35, face="crying"),
   A("mom", 1.0, -1.8, yaw=-55, face="hollowEvil", clips=[{"clip": "chestTouch", "at": 0}], blink=False)],
  MED2(0.0, -1.8, dx=0.0, dz=6.8))

# 57a. '"You never needed a heart' (314..317) — Mom sinister hollowEvil CU
S("57a_never_needed", 314, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("mom", 0.0, -1.8, yaw=-6, face="hollowEvil", faces=[(0, "hollowEvil"), (20, "hollowEvil")], talk=[314, 320], blink=False)],
  CU(0.0, -1.8, side=0.6, dz=4.4, push=0.07))

# 57b. 'transplant, sweetheart."' (318..320) — Extreme cold push on hollowEvil smile!
S("57b_transplant_sweetheart", 318, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("mom", 0.0, -1.8, yaw=4, face="hollowEvil", faces=[(0, "hollowEvil"), (20, "hollowEvil")], talk=[314, 320], blink=False)],
  CU(0.0, -1.8, side=-0.5, dz=4.1, push=0.08))

# 57b. 'sweetheart.' (320..320) -> quick terrifying beat or fold into 58a? Keep 320 clean inside 57a! Let's check word 321!
# 58. 'I just wanted your father back."' (321..326) — Tearful Silas CU realizing the horror!
S("58_wanted_father_back", 321, "horrorBasement", {"allPointing": True}, BASEMENT_DREAD,
  [A("narrator", 0.0, -1.8, yaw=6, face="crying", faces=[(0, "sweatShock"), (10, "crying")])],
  CU(0.0, -1.8, side=-0.5, dz=4.5, push=0.08),
  sfx=[{"type": "hit", "at": 10}])

# 59a. "Then the clock" (327..329) — Wide red glowing 02:13 AM wall clock!
S("59a_then_clock", 327, "evidenceMacro", {"item": "clock213"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.8, pz=3.0, push=0.06, fov=48),
  sfx=[{"type": "snap", "at": 4}])

# 59b. "struck 2:13 a.m." (330..332) — Crisp punch-in onto 02:13 A.M.!
S("59b_struck_213", 330, "evidenceMacro", {"item": "clock213"}, MACRO_EVIDENCE,
  [],
  M_TOP(tx=0.0, tz=0.76, py=5.8, pz=2.5, push=0.08, fov=46),
  sfx=[{"type": "ting", "at": 2}])

# 60. "My eyes slowly closed," (333..336) — Extreme CU Silas closing eyes cleanly (`eyesClosed`, zero blink!)
S("60_my_eyes_closed", 333, "horrorBasement", {"allPointing": True, "clockVisible": True}, BASEMENT_DREAD,
  [A("narrator", 0.0, -1.8, yaw=0, face="eyesClosed", faces=[(0, "blank"), (8, "eyesClosed")], blink=False)],
  CU(0.0, -1.8, side=0.2, dz=4.3, push=0.09),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.4}])

# 61a. "and a voice" (337..339) — Mom watching Silas stiffen in basement!
S("61a_and_a_voice", 337, "horrorBasement", {"allPointing": True, "clockVisible": True}, BASEMENT_DREAD,
  [A("narrator", -1.1, -1.8, yaw=20, face="eyesClosed", blink=False),
   A("mom", 1.1, -1.8, yaw=-25, face="hollowEvil", blink=False)],
  MED2(0.0, -1.8, dx=0.0, dz=6.0))

# 61b. "came out of my mouth." (340..344) — Tight on Silas's eyes snapping open hollow black!
S("61b_out_of_mouth", 340, "horrorBasement", {"allPointing": True, "clockVisible": True}, BASEMENT_DREAD,
  [A("narrator", 0.0, -1.8, yaw=0, face="hollowEvil", faces=[(0, "eyesClosed"), (10, "hollowEvil")], blink=False)],
  CU(0.0, -1.8, side=-0.3, dz=4.3, push=0.09))

# 62. '"Morning, honey. Who\'s next?"' (345..348 + 1.1s eerie freeze hold!) — LEGO Silas possessed by serial-killer father (`hollowEvil` + pitch-shifted deep voice!)
S("62_morning_honey_next", 345, "horrorBasement", {"allPointing": True, "clockVisible": True}, BASEMENT_DREAD,
  [A("narrator", 0.0, -1.8, yaw=0, face="hollowEvil", faces=[(0, "hollowEvil"), (20, "hollowEvil")], talk=[345, 348], blink=False)],
  CU(0.0, -1.8, side=0.0, dz=4.2, push=0.10),
  sfx=[{"type": "extra_hit", "at": 0}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/pointing-bodies.wav",
    "width": 720,
    "height": 1280,
    "names": ["Silas", "KILLER", "Friday"],
    "sfx": [],
    "endHoldFrames": 32,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/pointing-bodies/story.json")
