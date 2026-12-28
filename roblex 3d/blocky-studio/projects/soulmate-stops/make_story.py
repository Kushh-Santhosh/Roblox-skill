"""Generates projects/soulmate-stops/story.json — frame-by-frame faithful, motion-packed 69-shot 3D adaptation
recreating EVERY camera cut, reaction, match-cut, prop animation, and environmental detail of the reference reel
with persistent LEGO-yellow handsomeFlow Milo (orange -> green -> purple -> older blue hoodie) and pure ref audio.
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
    "tearWide": "tearWide",
    "scream": "scream",
    "glassesSmile": "glassesSmile",
    "glassesWink": "glassesWink",
    "heartGlasses": "glassesWink",
    "glassesTeacher": "glassesTeacher",
}

RAIN_TOWN = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#b4c8e0", "ground": "#464d59", "intensity": 1.65},
            "key": {"color": "#dce8f6", "intensity": 1.85, "from": [-0.35, 0.85, 0.65], "shadow": True},
        },
        "fog": {"color": "#7b8fa6", "density": 0.0020},
        "post": {
            "toneMapping": "none", "exposure": 0.96,
            "bloom": {"strength": 0.12, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.0, "intensity": 0.95},
            "grade": {"saturation": 0.96, "contrast": 1.08, "lift": [0, 0, 0.01], "gain": [0.97, 0.99, 1.04], "gamma": 1, "vignette": 0.16},
        },
    },
}

RAIN_NIGHT = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#7c94b8", "ground": "#2e3440", "intensity": 1.38},
            "key": {"color": "#c6daf6", "intensity": 1.55, "from": [-0.35, 0.85, 0.65], "shadow": True},
        },
        "fog": {"color": "#44546b", "density": 0.0028},
        "post": {
            "toneMapping": "none", "exposure": 0.88,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.88},
            "ao": {"radius": 1.0, "intensity": 0.98},
            "grade": {"saturation": 0.92, "contrast": 1.12, "lift": [0, 0, 0.015], "gain": [0.95, 0.98, 1.05], "gamma": 1, "vignette": 0.22},
        },
    },
}

SUNNY_DAY = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#e2f0ff", "ground": "#8a8068", "intensity": 1.88},
            "key": {"color": "#fff5e2", "intensity": 2.30, "from": [0.35, 0.88, 0.65], "shadow": True},
        },
        "fog": {"color": "#a8c6e4", "density": 0.0010},
        "post": {
            "toneMapping": "none", "exposure": 1.02,
            "bloom": {"strength": 0.08, "radius": 0.55, "threshold": 0.94},
            "ao": {"radius": 1.0, "intensity": 0.90},
            "grade": {"saturation": 1.08, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.01, 1.0, 0.98], "gamma": 1, "vignette": 0.10},
        },
    },
}

SNOW_WINTER = {
    "look": "DAY_COOL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#d8e4f0", "ground": "#a8b4c4", "intensity": 1.72},
            "key": {"color": "#eef4fc", "intensity": 1.85, "from": [-0.30, 0.84, 0.72], "shadow": True},
        },
        "fog": {"color": "#c6d2e0", "density": 0.0028},
        "post": {
            "toneMapping": "none", "exposure": 0.98,
            "bloom": {"strength": 0.10, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.0, "intensity": 0.92},
            "grade": {"saturation": 0.82, "contrast": 1.06, "lift": [0.01, 0.01, 0.02], "gain": [0.97, 0.99, 1.03], "gamma": 1, "vignette": 0.16},
        },
    },
}

WARM_ROOM = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#ffeacc", "ground": "#75583d", "intensity": 1.75},
            "key": {"color": "#ffe2b8", "intensity": 2.15, "from": [0.22, 0.85, 0.76], "shadow": True},
        },
        "fog": {"color": "#453122", "density": 0.0012},
        "post": {
            "toneMapping": "none", "exposure": 0.99,
            "bloom": {"strength": 0.12, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.0, "intensity": 0.93},
            "grade": {"saturation": 1.05, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.04, 0.99, 0.95], "gamma": 1, "vignette": 0.12},
        },
    },
}

def cam(target, pos, push=0.12, fov=52, end_target=None, end_pos=None, dur_f=60):
    tx, ty, tz = target
    px, py, pz = pos
    k0 = {"f": 0, "pos": [px, py, pz], "target": [tx, ty, tz]}
    if end_pos is not None or end_target is not None:
        k1 = {"f": dur_f, "pos": end_pos or [px, py, pz], "target": end_target or [tx, ty, tz], "ease": "smooth"}
    else:
        eff_push = push if abs(push) > 1e-4 else 0.12
        k1 = {
            "f": 90,
            "pos": [round(px + (tx - px) * eff_push * 1.35, 3), round(py + (ty - py) * eff_push * 1.35, 3), round(pz + (tz - pz) * eff_push * 1.35, 3)],
            "target": [tx, ty, tz],
        }
    return {"fov": fov, "keys": [k0, k1]}

def CU(x, z, side=0.5, dz=4.6, ty=3.55, py=3.85, push=0.12, fov=48):
    return cam([x, ty, z], [x + side, py, z + dz], push=push, fov=fov)

def A(ch, x, z, yaw=0, y=0.0, face="worried", faces=None, clips=None, talk=None, look=None, prop=None, propColor=None, path=None, blink=True):
    d = {"character": ch, "pos": [x, z]}
    if abs(y) > 1e-4: d["y"] = y
    if yaw: d["yaw"] = yaw
    if clips: d["clips"] = clips
    d["faces"] = [{"f": f, "v": v} for f, v in faces] if faces else [{"f": 0, "v": face}]
    if path: d["path"] = path
    if talk: d["talkWords"] = talk
    if look: d["look"] = look
    if prop: d["prop"] = prop
    if propColor: d["propColor"] = propColor
    if not blink: d["blink"] = False
    return d

with open(os.path.join(HERE, "words.json"), encoding="utf-8") as f:
    WORDS = json.load(f)["words"]

FPS = 30
def wf(idx): return round(WORDS[idx]["t"] * FPS)

shots = []

def S(id_, cue_word, set_name, set_params, look_cfg, actors, camera, crowds=None, at=None):
    t0 = wf(cue_word) if cue_word is not None else round(at * FPS)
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
        "set": set_name,
        "setParams": set_params,
        "look": look_cfg["look"],
        "actors": clean_actors,
        "camera": camera,
        "motionBlur": "off",
    }
    if at is not None:
        sh["at"] = round(at, 3)
    else:
        sh["cue"] = cue_word
    if "lookOverrides" in look_cfg:
        sh["lookOverrides"] = look_cfg["lookOverrides"]
    if crowds:
        sh["crowds"] = crowds
    shots.append(sh)

UMBRELLA_CROWD = [
    A("pedGreen", 2.25, -1.6, y=0.95, yaw=8, face="bigHappy", clips=[{"clip": "armsUp", "at": 0}], blink=False),
    A("pedSuit", -2.3, -3.5, yaw=-15, prop="umbrella", propColor="#2868b8", face="worried", clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "midStrideFreeze", "at": 0}], blink=False),
    A("pedGirlBlue", 0.55, -4.4, yaw=8, prop="umbrella", propColor="#7b52c9", face="dotSmile", clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "midStrideFreeze", "at": 0}], blink=False),
    A("pedKidGirl", 3.1, -4.8, yaw=-12, prop="umbrella", propColor="#d83830", face="blank", clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "midStrideFreeze", "at": 0}], blink=False),
]

# ==================== ACT I: OPENING HOOK & RAIN FREEZE (0.00s..10.73s) ====================
# 01 (#1, 0.00s..4.47s): Macro right-eye hook (`PART 1`) in POURING rain -> smooth pull-back revealing busy street -> exact freeze on "stops." (`f=96`)
S("01_hook_world_stops", 0, "rainyTownStreet", {"freezeAt": 96, "rainDensity": 200, "splashAt": [2.25, -1.6]}, RAIN_TOWN,
  [A("miloKidOrange", -1.25, 1.5, yaw=4, face="dotSmile", faces=[(0, "dotSmile"), (72, "bigHappy")], talk=[0, 13]),
   A("pedGreen", 2.25, -3.2, yaw=8, face="bigHappy", blink=False,
     clips=[{"clip": "walk", "at": 0}, {"clip": "armsUp", "at": 72}],
     path=[{"f": 0, "pos": [2.25, -4.2], "y": 0}, {"f": 72, "pos": [2.25, -2.5], "y": 0}, {"f": 96, "pos": [2.25, -1.6], "y": 0.95}, {"f": 134, "pos": [2.25, -1.6], "y": 0.95}]),
   A("pedSuit", -2.3, -3.5, yaw=-15, prop="umbrella", propColor="#2868b8", face="worried", blink=False,
     clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-2.3, -5.2]}, {"f": 96, "pos": [-2.3, -3.5]}, {"f": 134, "pos": [-2.3, -3.5]}]),
   A("pedGirlBlue", 0.55, -4.4, yaw=8, prop="umbrella", propColor="#7b52c9", face="dotSmile", blink=False,
     clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.55, -6.0]}, {"f": 96, "pos": [0.55, -4.4]}, {"f": 134, "pos": [0.55, -4.4]}]),
   A("pedKidGirl", 3.1, -4.8, yaw=-12, prop="umbrella", propColor="#d83830", face="blank", blink=False,
     clips=[{"clip": "holdUmbrella", "at": 0}, {"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [3.1, -6.4]}, {"f": 96, "pos": [3.1, -4.8]}, {"f": 134, "pos": [3.1, -4.8]}])],
  {"fov": 49, "keys": [
    {"f": 0, "pos": [-1.25, 3.68, 3.95], "target": [-1.25, 3.62, 1.50]},
    {"f": 62, "pos": [-1.18, 3.68, 3.65], "target": [-1.20, 3.62, 1.50], "ease": "smooth"},
    {"f": 94, "pos": [-0.25, 3.95, 7.60], "target": [-0.55, 3.50, -0.50], "ease": "smooth"},
    {"f": 110, "pos": [0.20, 4.35, 10.80], "target": [0.10, 3.55, -1.60], "ease": "smooth"},
    {"f": 134, "pos": [0.20, 4.18, 10.10], "target": [0.10, 3.55, -1.60]},
  ]})

# 02 (#2, 4.47s..6.53s): Glowing CAFE facade — Milo reaching forward touching bobbing crystal droplet!
S("02_only_two_move", 14, "rainyTownStreet", {"frozen": True, "heldDroplet": [-4.20, 2.84, -1.72]}, RAIN_TOWN,
  [A("miloKidOrange", -3.05, -2.3, yaw=-52, face="eyesClosed", faces=[(0, "eyesClosed"), (26, "happyArcs")], clips=[{"clip": "castForward", "at": 0}], talk=[14, 18])],
  cam([-3.95, 3.45, -2.00], [1.95, 3.70, 4.25], push=0.10, fov=56))

# 03 (#3, 6.53s..8.50s): Milo walking & turning excitedly (`spinLook`) past jumping green kid & umbrella commuters
S("03_mine_every_day", 19, "rainyTownStreet", {"frozen": True, "splashAt": [2.25, -1.6]}, RAIN_TOWN,
  [A("miloKidOrange", -0.55, 1.4, yaw=20, face="bigHappy", clips=[{"clip": "walk", "at": 0}, {"clip": "spinLook", "at": 4}],
     path=[{"f": 0, "pos": [-0.55, 1.6]}, {"f": 56, "pos": [-0.25, 0.2]}])] + UMBRELLA_CROWD,
  cam([0.1, 3.0, -1.4], [2.4, 5.1, 7.6], end_pos=[1.8, 4.6, 6.5], dur_f=56, fov=56))

# 04 (#4, 8.50s..10.73s): Milo worried peering toward floating magnifying crystal orb zooming smoothly toward camera (`zoomCrystalDrop`)!
S("04_never_seen_her", 25, "rainyTownStreet", {"frozen": True, "heroCrystalDrop": [0.15, 2.75, -1.2], "zoomCrystalDrop": True, "splashAt": [2.25, -1.6]}, RAIN_TOWN,
  [A("miloKidOrange", -1.25, 0.9, yaw=32, face="worried", faces=[(0, "worried"), (26, "nervous")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-1.25, 1.0]}, {"f": 66, "pos": [-0.95, 0.1]}])] + UMBRELLA_CROWD,
  cam([0.25, 3.25, -1.6], [-0.55, 3.90, 7.9], push=0.14, fov=57))

# ==================== ACT II: MATH CLASSROOM & CHALK->FRY MATCH-CUT (10.73s..14.97s) ====================
# 05 (#5, 10.73s): Teacher yelling at chalkboard
S("05_teacher_yells", 29, "mathClassroom", {"frozen": True}, SUNNY_DAY,
  [A("teacher", 0.0, -2.4, yaw=10, prop="chalkStick", face="glassesTeacher", blink=False, clips=[{"clip": "pointSlow", "at": 0}])],
  cam([0.0, 4.1, -2.4], [0.4, 4.2, 6.4], push=0.12, fov=56))

# 06 (#6, 11.60s): High rear classroom shot behind Ben & Amy looking up toward Teacher & "7 x 8 = 56" chalkboard!
S("06_classroom_rear", None, "mathClassroom", {"frozen": True}, SUNNY_DAY,
  [A("teacher", 0.0, -3.5, yaw=0, prop="chalkStick", face="glassesTeacher", blink=False, clips=[{"clip": "castForward", "at": 0}]),
   A("ben", -1.05, 1.2, yaw=172, face="happyArcs", clips=[{"clip": "sit", "at": 0}]),
   A("amy", 1.05, 1.2, yaw=-172, face="bigHappy", clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 3.8, -2.5], [0.0, 4.3, 6.8], push=0.14, fov=58),
  at=11.60)

# 07 (#7, 12.23s): Solo CU of blushing happy Ben waving his hand!
S("07_ben_blushes", None, "mathClassroom", {"frozen": True}, SUNNY_DAY,
  [A("ben", -1.5, 0.55, yaw=12, face="happyArcs", faces=[(0, "happyArcs"), (8, "bigHappy")], clips=[{"clip": "classroomRaise", "at": 0}])],
  CU(-1.5, 0.55, side=0.3, dz=4.4, ty=2.8, py=3.2, fov=48),
  at=12.23)

# 08 (#8, 12.83s): Solo CU of adorable smiling Amy blushing at her desk!
S("08_amy_smiles", None, "mathClassroom", {"frozen": True}, SUNNY_DAY,
  [A("amy", 1.5, 0.55, yaw=-12, face="dotSmile", faces=[(0, "dotSmile"), (10, "bigHappy")], clips=[{"clip": "sit", "at": 0}])],
  CU(1.5, 0.55, side=-0.3, dz=4.4, ty=2.8, py=3.2, fov=48),
  at=12.83)

# 09 (#9, 13.67s): Teacher -> fast tilt DOWN to yellow chalk stick dropping between black shoes!
S("09_teacher_chalk_drops", None, "mathClassroom", {"frozen": True, "droppingChalk": True}, SUNNY_DAY,
  [A("teacher", 0.0, -2.4, yaw=0, prop="chalkStick", face="glassesTeacher", blink=False, clips=[{"clip": "castForward", "at": 0}])],
  cam([0.0, 3.8, -2.0], [0.0, 4.0, 4.2], end_target=[0.1, 0.3, -1.5], end_pos=[0.0, 1.5, 2.2], dur_f=22, fov=50),
  at=13.67)

# ==================== ACT III: GRANDPARENTS BEACH, HEART EYES, GULL WRESTLE & SPRINT (14.43s..21.37s) ====================
# 10 (#10, 14.43s): Match-cut: Lone yellow french fry on golden sand between beach sneakers!
S("10_fry_on_sand", None, "oceanBeach", {"winter": False, "seagulls": False, "fryOnSand": True}, SUNNY_DAY,
  [A("grandma", -1.4, -0.5, yaw=70, face="glassesSmile"),
   A("grandpa", 1.4, -0.5, yaw=-70, face="glassesSmile")],
  cam([0.0, 0.1, -0.5], [0.0, 2.4, 2.2], push=0.14, fov=46),
  at=14.43)

# 11 (#11, 14.97s): Wide sunny beach — Grandma & Grandpa staring at each other with tiny frozen bee hovering between them!
S("11_grandparents_bee", 37, "oceanBeach", {"winter": False, "seagulls": True, "beeBetween": True}, SUNNY_DAY,
  [A("grandma", -1.45, -0.5, yaw=70, face="glassesSmile"),
   A("grandpa", 1.45, -0.5, yaw=-70, prop="friesCarton", face="glassesSmile")],
  cam([0.0, 3.2, -0.6], [0.0, 3.8, 8.2], push=0.12, fov=55))

# 12 (#12, 16.00s): Grandma CU — eyes morph into RED HEARTS (`heartGlasses`), then playful WINK (`glassesWink`)!
S("12_grandma_heart_wink", None, "oceanBeach", {"winter": False, "seagulls": True, "beeBetween": True}, SUNNY_DAY,
  [A("grandma", 0.0, -0.5, yaw=-10, face="heartGlasses", faces=[(0, "heartGlasses"), (24, "glassesWink")])],
  CU(0.0, -0.5, side=-0.3, dz=4.4, ty=3.7, py=4.0),
  at=16.00)

# 13 (#13, 17.30s): Rear 3/4 behind Grandma as gull swoops down toward Grandpa!
S("13_gull_swoops_behind", None, "oceanBeach", {"winter": False, "wrestlingGull": True}, SUNNY_DAY,
  [A("grandma", -1.4, -0.2, yaw=115, face="glassesSmile"),
   A("grandpa", 1.2, -1.2, yaw=-45, prop="friesCarton", face="bigHappy")],
  cam([0.0, 3.6, -0.8], [-3.2, 4.1, 4.8], push=0.14, fov=56),
  at=17.30)

# 14 (#14, 17.84s): Grandpa wrestling plump flapping gull right off his golden chips!
S("14_grandpa_wrestles_gull", 49, "oceanBeach", {"winter": False, "wrestlingGull": True}, SUNNY_DAY,
  [A("grandpa", 0.2, -0.5, yaw=-25, prop="friesCarton", face="scream", clips=[{"clip": "armsUp", "at": 0}])],
  cam([0.1, 3.6, -0.2], [-1.8, 3.9, 5.2], push=0.14, fov=53))

# 15 (#15, 19.10s): Grandma & Grandpa sprinting joyfully down the sandy shoreline together!
S("15_go_go_go_sprint", 51, "oceanBeach", {"winter": False, "seagulls": True}, SUNNY_DAY,
  [A("grandma", -2.2, -0.4, yaw=10, face="glassesSmile", talk=[51, 53], clips=[{"clip": "runLeaning", "at": 0}], path=[{"f": 0, "pos": [-2.2, -2.5]}, {"f": 70, "pos": [-2.2, 1.5]}]),
   A("grandpa", 2.2, -0.4, yaw=-10, prop="friesCarton", face="bigHappy", clips=[{"clip": "runLeaning", "at": 0}], path=[{"f": 0, "pos": [2.2, -2.5]}, {"f": 70, "pos": [2.2, 1.5]}])],
  cam([0.0, 3.0, -0.4], [0.0, 4.1, 11.4], end_pos=[0.0, 3.8, 9.6], dur_f=70, fov=57))

# ==================== ACT IV: WINTER BENCH, GULL HOP & SKY MATCH-CUT (21.37s..35.00s) ====================
# 16 (#16, 22.14s): Wide snowy bench slowly panning down/left onto empty fringed red scarf & fries as white gull steps in!
S("16_last_winter_bench_pan", 54, "oceanBeach", {"winter": True, "grandmaScarfOnBench": True, "seagulls": True}, SNOW_WINTER,
  [A("grandpaCoat", 1.5, -1.7, yaw=0, face="worried", faces=[(0, "worried"), (24, "blank")], clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 2.8, -1.8], [0.0, 4.2, 9.2], end_target=[-1.1, 1.2, -1.4], end_pos=[-0.4, 2.4, 4.2], dur_f=140, fov=55))

# 17 (#17, 26.97s): Warm loving CU of Grandpa looking down softly at gull
S("17_grandpa_warm_cu", None, "oceanBeach", {"winter": True, "grandmaScarfOnBench": True, "seagulls": True}, SNOW_WINTER,
  [A("grandpaCoat", 1.5, -1.7, yaw=-18, face="worried", faces=[(0, "worried"), (20, "dotSmile")], clips=[{"clip": "sit", "at": 0}])],
  cam([1.5, 3.2, -1.7], [0.2, 3.5, 3.4], push=0.14, fov=46),
  at=26.97)

# 18 (#18, 28.66s): Plump white gull hopping RIGHT ONTO THE BENCH beside fringed red scarf & fries!
S("18_gull_hops_bench", 58, "oceanBeach", {"winter": True, "grandmaScarfOnBench": True, "gullOnBench": True}, SNOW_WINTER,
  [A("grandpaCoat", 1.5, -1.7, yaw=-18, face="crying", clips=[{"clip": "sit", "at": 0}])],
  cam([-0.8, 1.65, -1.7], [-0.4, 2.55, 4.5], push=0.14, fov=53))

# 19 (#19, 31.66s): Grandpa tears rolling down -> closing eyes in peace ("Go on, then. You win.")
S("19_you_win_tears", 65, "oceanBeach", {"winter": True, "grandmaScarfOnBench": True, "gullOnBench": True}, SNOW_WINTER,
  [A("grandpaCoat", 1.5, -1.7, yaw=-12, face="crying", faces=[(0, "crying"), (24, "eyesClosed")], talk=[65, 69], clips=[{"clip": "sit", "at": 0}])],
  cam([1.5, 3.25, -1.7], [0.5, 3.55, 3.4], push=0.14, fov=46))

# 20 (#20, 33.90s): White seagull bursting off bench flapping UP into winter sky!
S("20_gull_flies_up", None, "oceanBeach", {"winter": True, "grandmaScarfOnBench": True, "gullFlyingUp": True}, SNOW_WINTER,
  [A("grandpaCoat", 1.5, -1.7, yaw=-10, face="eyesClosed", clips=[{"clip": "sit", "at": 0}])],
  cam([-1.5, 2.5, -1.6], [0.0, 2.8, 6.2], end_target=[0.5, 8.5, -1.5], end_pos=[0.0, 4.2, 5.8], dur_f=32, fov=55),
  at=33.90)

# ==================== ACT V: SUNNY TOWN SPRINT, CANDY SHOP & BUS WINDOW (35.00s..46.77s) ====================
# 21 (#21, 35.00s): Sky match-cut — colorful triangle bunting & 5 gulls soaring under blue clouds!
S("21_sunny_bunting_sky", None, "festiveBuntingTown", {"skyGullsOnly": True}, SUNNY_DAY,
  [],
  cam([0.0, 10.2, -7.0], [0.0, 4.2, 4.5], push=0.14, fov=56),
  at=35.00)

# 22 (#22, 35.16s): Green-hoodie Milo sprinting joyfully straight toward camera down sunny bunting street!
S("22_milo_sprints_street", 70, "festiveBuntingTown", {"mode": "street"}, SUNNY_DAY,
  [A("miloKidGreen", 0.0, -4.0, yaw=8, face="bigHappy", clips=[{"clip": "runLeaning", "at": 0}, {"clip": "wave", "word": 74}],
     path=[{"f": 0, "pos": [0.0, -6.5]}, {"f": 85, "pos": [0.0, 1.8]}]),
   A("pedGreen", -2.8, -2.2, yaw=20, face="blank", clips=[{"clip": "midStrideFreeze", "at": 0}], blink=False),
   A("pedKidGirl", 2.4, -1.5, yaw=-25, face="blank", clips=[{"clip": "midStrideFreeze", "at": 0}], blink=False)],
  cam([0.0, 3.2, -0.5], [0.0, 4.2, 10.2], end_pos=[0.0, 3.8, 7.2], dur_f=85, fov=56),
  crowds=[{"palette": "fire", "count": 16, "area": [-5, -18, 5, -5], "facing": 0, "walk": 0.0, "mood": "stunned"}])

# 23 (#23, 38.47s): Milo waving BOTH arms wildly ("Hello, I'm Milo!")
S("23_hello_im_milo", 77, "festiveBuntingTown", {"mode": "street"}, SUNNY_DAY,
  [A("miloKidGreen", 0.0, 0.2, yaw=8, face="bigHappy", talk=[77, 79], clips=[{"clip": "armsUp", "at": 0}])],
  cam([0.0, 3.2, 0.2], [0.2, 3.6, 5.2], push=0.14, fov=52))

# 24 (#24, 40.37s): Milo leaning eagerly up close to frozen little girl shouting "I like soup! Do you like soup?"
S("24_i_like_soup", None, "festiveBuntingTown", {"mode": "street"}, SUNNY_DAY,
  [A("miloKidGreen", -1.0, 0.2, yaw=55, face="bigHappy", talk=[80, 86], clips=[{"clip": "confessLean", "at": 0}]),
   A("pedKidGirl", 1.8, -0.2, yaw=-75, face="worried", blink=False)],
  cam([0.2, 3.1, 0.0], [0.4, 3.5, 6.2], push=0.12, fov=53),
  at=40.37)

# 25 (#25, 42.74s): Milo pressing BOTH hands & nose up against bright CANDY SHOP window!
S("25_candy_shop_press", 87, "festiveBuntingTown", {"mode": "shopWindow"}, SUNNY_DAY,
  [A("miloKidGreen", 0.75, 0.2, yaw=-28, face="bigHappy", talk=[87, 90], clips=[{"clip": "reachBothHands", "at": 0}])],
  cam([0.0, 3.8, -1.8], [-0.4, 3.8, 6.8], push=0.14, fov=57))

# 26 (#26, 44.16s): Inside yellow bus looking OUT framed windows as Milo leans in peering at commuters!
S("26_bus_inside_look", 91, "festiveBuntingTown", {"mode": "busInside"}, SUNNY_DAY,
  [A("miloKidGreen", -0.4, -0.8, yaw=16, face="sweatNer", talk=[91, 92], clips=[{"clip": "reachBothHands", "at": 0}],
     path=[{"f": 0, "pos": [-0.8, -0.8]}, {"f": 32, "pos": [0.2, -0.8]}]),
   A("pedSuit", 2.8, -2.2, yaw=-20, face="blank", blink=False)],
  cam([0.0, 3.2, -0.5], [0.2, 3.5, 6.4], push=0.12, fov=55))

# 27 (#27, 45.08s): Milo running face-to-face checking pedestrian eyes ("every face.")
S("27_every_face_run", 93, "festiveBuntingTown", {"mode": "street"}, SUNNY_DAY,
  [A("miloKidGreen", 0.4, 0.2, yaw=-45, face="worried", clips=[{"clip": "runLeaning", "at": 0}], path=[{"f": 0, "pos": [0.8, 0.4]}, {"f": 28, "pos": [0.1, 0.0]}]),
   A("pedGirlBlue", -1.8, 0.0, yaw=65, face="blank", blink=False)],
  cam([-0.6, 3.2, 0.2], [0.4, 3.5, 5.2], push=0.12, fov=52))

# 28 (#28, 46.13s): Rear tracking shot as Milo trots eagerly along sidewalk (`walk`)
S("28_street_walk_away", None, "festiveBuntingTown", {"mode": "street"}, SUNNY_DAY,
  [A("miloKidGreen", 0.2, 0.2, yaw=172, face="bigHappy", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.2, 1.2]}, {"f": 18, "pos": [0.6, -1.2]}]),
   A("pedKidGirl", -2.2, -0.5, yaw=20, face="blank", blink=False)],
  cam([-0.2, 3.2, -0.2], [0.6, 3.8, 5.4], push=0.14, fov=54),
  at=46.13)

# ==================== ACT VI: BRICK TOWNHOUSE DISCOVERY & LUCY'S WINDOW SIGNS (46.32s..72.72s) ====================
# 29 (#29, 46.32s): Outside brick house — Milo waving wildly below, camera beginning tilt UP!
S("29_milo_yells_by_house", 95, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "none"}, SUNNY_DAY,
  [A("miloKidGreen", 0.2, 0.2, yaw=165, face="bigHappy", talk=[95, 97], clips=[{"clip": "armsUp", "at": 0}]),
   A("pedKidGirl", -2.4, 0.4, yaw=25, face="blank", blink=False)],
  cam([0.0, 3.2, -0.5], [0.4, 3.6, 6.2], end_target=[0.0, 5.8, -3.5], end_pos=[0.0, 4.2, 6.8], dur_f=24, fov=55))

# 30 (#30, 47.17s): Camera tilting UP brick wall straight onto 2nd-floor window & flower box where Lucy peeks!
S("30_tilt_up_window", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "none"}, SUNNY_DAY,
  [A("lucy", 0.0, -4.3, y=6.2, yaw=0, prop="scarfAndHat", face="dotSmile")],
  cam([0.0, 5.5, -4.0], [0.0, 4.0, 7.2], end_target=[0.0, 8.2, -4.2], end_pos=[0.0, 7.6, 4.2], dur_f=12, fov=52),
  at=47.17)

# 31 (#31, 47.57s): Rapid push right into open red-curtained 2nd-floor window!
S("31_zoom_into_window", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "none"}, SUNNY_DAY,
  [A("lucy", 0.0, -4.3, y=6.2, yaw=0, prop="scarfAndHat", face="happyArcs", clips=[{"clip": "wave", "at": 0}])],
  cam([0.0, 8.4, -4.2], [0.0, 8.2, 4.2], end_target=[0.0, 8.6, -4.3], end_pos=[0.0, 8.4, 1.2], dur_f=12, fov=50),
  at=47.57)

# 32 (#32, 48.00s): Inside 2nd-floor bedroom window — Lucy behind posterboard & red felt marker ("but her name was Lucy.")
S("32_her_name_lucy", None, "lucyBedroom", {"curtains": "open", "posterOnSill": True}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="scarfAndHat", face="dotSmile", clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 2.9, -1.5], [0.0, 3.4, 5.4], push=0.14, fov=52),
  at=48.00)

# 33 (#33, 49.08s): Tight 3/4 profile of Lucy smiling/leaning eagerly down writing marker notes ("She was too sick to come...")
S("33_too_sick_writing", 105, "lucyBedroom", {"curtains": "open", "posterOnSill": True}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=18, prop="scarfAndHat", face="dotSmile", faces=[(0, "dotSmile"), (22, "worried")], clips=[{"clip": "confessLean", "at": 0}])],
  cam([0.0, 2.9, -1.2], [1.4, 3.5, 2.8], end_target=[0.2, 2.4, -1.0], end_pos=[1.2, 3.1, 2.4], dur_f=44, fov=48))

# 34 (#34, 50.60s): Warm low front CU of beaming Lucy sitting (`"downstairs."`)
S("34_lucy_smiling_front", None, "lucyBedroom", {"curtains": "open"}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="scarfAndHat", face="bigHappy", clips=[{"clip": "sit", "at": 0}])],
  CU(0.0, -1.8, side=-0.3, dz=4.4, ty=3.1, py=3.4, fov=48),
  at=50.60)

# 35 (#35, 51.17s): Lucy holds UP crisp "UP HERE, LOUD BOY! ↑" cleanly above caption baseline!
S("35_holds_up_here", None, "lucyBedroom", {"curtains": "open"}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="lucySign", propColor="UP_HERE", face="bigHappy", clips=[{"clip": "holdSign", "at": 0}])],
  cam([0.0, 2.35, -1.4], [0.0, 3.0, 5.2], push=0.12, fov=52),
  at=51.17)

# 36 (#36, 53.00s): Exterior street low shot — oblivious Milo yelling left while tiny Lucy waves "UP HERE, LOUD BOY!" above!
S("36_street_milo_oblivious", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "UP_HERE"}, SUNNY_DAY,
  [A("miloKidGreen", -0.4, 0.2, yaw=-35, face="bigHappy", clips=[{"clip": "pointSlow", "at": 0}]),
   A("pedKidGirl", -2.8, 0.4, yaw=25, face="blank", blink=False)],
  cam([0.0, 4.8, -2.5], [1.0, 3.8, 10.2], push=0.12, fov=57),
  at=53.00)

# 37 (#37, 54.37s): High over-Lucy's-shoulder window POV looking straight DOWN past cardboard at oblivious Milo below!
S("37_pov_looking_down", None, "lucyBedroom", {"curtains": "open", "wallNotes": False, "overShoulderSignDown": True}, SUNNY_DAY,
  [A("miloKidGreen", -0.4, 2.2, y=-5.2, yaw=18, face="worried"),
   A("pedSuit", 2.2, 2.4, y=-5.2, yaw=-25, face="blank", blink=False)],
  cam([0.0, -3.8, 2.2], [0.0, 6.2, -1.6], push=0.10, fov=58),
  at=54.37)

# 38 (#38, 55.67s): Quick CU of Lucy giggling/leaning forward writing giant "LOOK UP!!!"
S("38_lucy_draws_lookup", None, "lucyBedroom", {"curtains": "open", "posterOnSill": True}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="scarfAndHat", face="bigHappy", clips=[{"clip": "confessLean", "at": 0}])],
  cam([0.0, 3.0, -1.5], [0.3, 3.5, 3.6], push=0.14, fov=48),
  at=55.67)

# 39 (#39, 56.70s): Exterior street: "↑ LOOK UP!!!" shining at 2nd-floor window while Milo spins around cluelessly (`spinLook`)!
S("39_look_up_window", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "LOOK_UP"}, SUNNY_DAY,
  [A("miloKidGreen", 0.4, 0.2, yaw=20, face="worried", clips=[{"clip": "spinLook", "at": 0}, {"clip": "wave", "at": 36}]),
   A("pedKidGirl", -2.5, 0.2, yaw=20, face="blank", blink=False)],
  cam([0.0, 4.8, -2.5], [-0.5, 3.6, 10.2], push=0.12, fov=57),
  at=56.70)

# ==================== ACT VII: MOM'S WARNING & RED CURTAINS CLOSE (58.83s..84.50s) ====================
# 40 (#40, 58.83s..64.00s): Bedroom — Lucy smiling turns sad as Mom steps beside her ("Leave him alone, Lucy.")
S("40_mom_enters_bedroom", None, "lucyBedroom", {"curtains": "open", "wallNotes": True}, WARM_ROOM,
  [A("lucy", -1.65, -1.8, yaw=12, prop="scarfAndHat", face="dotSmile", faces=[(0, "dotSmile"), (42, "worried"), (80, "crying")], clips=[{"clip": "sit", "at": 0}]),
   A("lucyMom", 2.4, -2.0, yaw=-24, face="worried", talk=[112, 120], clips=[{"clip": "walk", "at": 0}, {"clip": "shrugOut", "at": 36}],
     path=[{"f": 0, "pos": [2.8, -2.0]}, {"f": 38, "pos": [1.65, -2.0]}])],
  cam([0.0, 3.2, -1.8], [0.2, 3.8, 7.6], push=0.12, fov=55),
  at=58.83)

# 41 (#41, 64.00s..71.30s): Lucy holding "I LIKE SOUP TOO!" smile fading to heartbreak as Mom's warning lands
S("41_soup_to_curtain_wipe", None, "lucyBedroom", {"curtains": "open"}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="lucySign", propColor="SOUP_TOO", face="worried", faces=[(0, "bigHappy"), (75, "worried"), (140, "crying")], clips=[{"clip": "holdSign", "at": 0}])],
  cam([0.0, 2.35, -1.4], [0.0, 3.0, 5.4], push=0.12, fov=52),
  at=64.00)

# 42 (#42, 71.30s): Purple-hoodie older kid Milo hunched dejectedly below "I'M RIGHT HERE" window
S("42_purple_milo_wide", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "RIGHT_HERE"}, SUNNY_DAY,
  [A("miloKidPurple", 0.0, 0.8, yaw=-14, face="crying", clips=[{"clip": "confessLean", "at": 0}]),
   A("pedGirlBlue", -2.8, -0.5, yaw=20, face="blank", blink=False)],
  cam([0.0, 4.2, -1.4], [0.0, 3.8, 10.6], push=0.12, fov=56),
  at=71.30)

# 43 (#43, 72.72s): Tight tearful CU of purple-hoodie Milo crying ("What's wrong with me?")
S("43_whats_wrong_cu", 121, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "RIGHT_HERE"}, RAIN_TOWN,
  [A("miloKidPurple", 0.0, 0.4, yaw=-8, face="crying", talk=[121, 124], clips=[{"clip": "dropKneesCry", "at": 0}])],
  cam([0.0, 2.4, 0.4], [0.15, 2.75, 4.6], push=0.14, fov=50))

# 44 (#44, 74.13s): Inside bedroom — heartbroken Lucy holding "I'M RIGHT HERE" cleanly ABOVE caption line!
S("44_lucy_holding_right_here", None, "lucyBedroom", {"curtains": "open"}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="lucySign", propColor="RIGHT_HERE", face="sweatShock", clips=[{"clip": "holdSign", "at": 0}])],
  cam([0.0, 2.15, -1.5], [0.2, 2.80, 5.8], push=0.12, fov=54),
  at=74.13)

# 45 (#45, 75.32s): Street exterior — purple Milo gesturing angrily ("If you don't want me...") under window
S("45_stop_looking_street", 125, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "open", "windowSign": "RIGHT_HERE"}, RAIN_TOWN,
  [A("miloKidPurple", 0.0, 0.8, yaw=-12, face="crying", talk=[125, 130], clips=[{"clip": "armsUp", "at": 0}])],
  cam([0.0, 4.4, -1.4], [0.2, 3.8, 10.2], push=0.12, fov=56))

# 46 (#46, 76.90s): Bedroom tearful CU — Lucy lowers sign as tears stream, whispering `"Okay."`
S("46_lucy_lowers_okay", None, "lucyBedroom", {"curtains": "open"}, WARM_ROOM,
  [A("lucy", 0.0, -1.8, yaw=0, prop="scarfAndHat", face="crying", talk=[135, 135], clips=[{"clip": "sit", "at": 0}])],
  CU(0.0, -1.8, side=-0.3, dz=4.4, ty=3.1, py=3.5, fov=48),
  at=76.90)

# 47 (#47, 81.60s): Looking in from brick window — weeping Lucy pulling bright RED CURTAINS snap shut right across her face!
S("47_curtains_snap_shut", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "closingAnim", "curtainStartF": 2, "windowSign": "none"}, RAIN_TOWN,
  [A("lucy", 0.0, -4.3, y=6.2, yaw=0, prop="scarfAndHat", face="crying", clips=[{"clip": "tPoseCurtain", "at": 0}])],
  cam([0.0, 8.2, -4.3], [0.0, 8.4, 1.8], push=0.12, fov=50),
  at=81.60)

# 48 (#48, 82.64s): Exterior street — shut red curtains above while dejected purple Milo walks away ("The world never stopped...")
S("48_world_never_stopped", 136, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "closed", "windowSign": "none"}, RAIN_TOWN,
  [A("miloKidPurple", -1.0, 0.2, yaw=20, face="crying", clips=[{"clip": "walk", "at": 0}], path=[{"f": 0, "pos": [-0.8, -0.4]}, {"f": 55, "pos": [-1.2, 1.4]}]),
   A("pedKidGirl", 2.0, -0.5, yaw=-35, face="blank", blink=False)],
  cam([0.0, 4.6, -2.2], [0.0, 3.8, 10.2], push=0.12, fov=56))

# ==================== ACT VIII: SUNNY BEACH BENCH YEARS LATER & SPRINT BACK (84.50s..102.60s) ====================
# 49 (#49, 84.50s): Sunny beach bench (`benchInSummer`) — older blue-hoodie Milo slumped beside Grandpa & empty red fringed scarf!
S("49_bench_transition", None, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "seagulls": False}, SUNNY_DAY,
  [A("miloOlderBlue", -2.25, -1.7, yaw=12, face="worried", clips=[{"clip": "confessLean", "at": 0}]),
   A("grandpaCoat", 2.25, -1.7, yaw=-15, face="worried", clips=[{"clip": "sit", "at": 0}])],
  cam([0.0, 3.0, -1.7], [0.0, 3.8, 9.0], push=0.12, fov=56),
  at=84.50)

# 50 (#50, 86.52s): Tight CU of older blue-hoodie Milo clenching BOTH fists (`fistClench`, "I told her to stop looking at me.")
S("50_fist_clench_cu", 141, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "seagulls": False}, SUNNY_DAY,
  [A("miloOlderBlue", 0.0, -1.7, yaw=4, face="crying", faces=[(0, "worried"), (20, "crying")], talk=[141, 148], clips=[{"clip": "fistClench", "at": 0}])],
  cam([0.0, 3.0, -1.7], [-0.2, 3.35, 4.7], push=0.12, fov=52))

# 51 (#51, 89.43s): Grandpa sitting softly on sunny beach bench holding fries beside empty red fringed scarf
S("51_grandpa_fries_bench", None, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "seagulls": False}, SUNNY_DAY,
  [A("grandpaCoat", 1.8, -1.7, yaw=-15, prop="friesCarton", face="worried", clips=[{"clip": "sit", "at": 0}])],
  cam([0.8, 2.8, -1.7], [0.2, 3.4, 5.4], push=0.12, fov=52),
  at=89.43)

# 52 (#52, 90.32s): Emotional push-in CU of Grandpa crying ("Milo, I'd give anything for one more look.")
S("52_grandpa_one_more_look", 149, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "seagulls": False}, SUNNY_DAY,
  [A("grandpaCoat", 1.8, -1.7, yaw=-12, face="crying", talk=[149, 156], clips=[{"clip": "sit", "at": 0}])],
  cam([1.8, 3.25, -1.7], [0.6, 3.55, 3.2], push=0.16, fov=46))

# 53 (#53, 95.97s): Tight detail on bench — Grandpa's resting hand beside Grandma's empty red fringed scarf & fries!
S("53_hand_on_red_scarf", None, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "handOnScarf": True, "seagulls": False}, SUNNY_DAY,
  [],
  cam([-0.45, 1.4, -1.75], [-0.35, 2.45, 3.4], push=0.14, fov=49),
  at=95.97)

# 54 (#54, 96.77s): Macro CU of older Milo — eyes softly closed -> SNAPPING WIDE OPEN in shocked realization (`eyesClosed -> hollowShock`)!
S("54_milo_realization", None, "oceanBeach", {"winter": False, "benchInSummer": True, "seagulls": False}, SUNNY_DAY,
  [A("miloOlderBlue", 0.0, -1.7, yaw=4, face="eyesClosed", faces=[(0, "eyesClosed"), (8, "hollowShock")], clips=[{"clip": "sit", "at": 0}])],
  CU(0.0, -1.7, side=-0.2, dz=4.0, ty=3.7, py=3.9, fov=46),
  at=96.77)

# 55 (#55, 97.30s): Older Milo BOLTING UP off bench and sprinting toward town while Grandpa watches!
S("55_milo_bolts_off_bench", None, "oceanBeach", {"winter": False, "benchInSummer": True, "grandmaScarfOnBench": True, "seagulls": False}, SUNNY_DAY,
  [A("miloOlderBlue", -2.0, -1.7, yaw=18, face="worried", clips=[{"clip": "runLeaning", "at": 0}], path=[{"f": 0, "pos": [-2.0, -1.6]}, {"f": 28, "pos": [-1.2, 2.6]}]),
   A("grandpaCoat", 2.0, -1.7, yaw=-20, face="hollowShock", clips=[{"clip": "sit", "at": 0}])],
  cam([-0.2, 3.0, -1.0], [0.2, 3.7, 7.6], push=0.12, fov=55),
  at=97.30)

# 56 (#56, 98.27s): Dynamic 3/4 street angle — older Milo SPRINTING full speed down town sidewalk!
S("56_side_sprint_street", None, "rainyTownStreet", {"frozen": False}, RAIN_NIGHT,
  [A("miloOlderBlue", -1.2, -3.5, yaw=28, face="crying", clips=[{"clip": "runLeaning", "at": 0}], path=[{"f": 0, "pos": [-1.5, -4.0]}, {"f": 42, "pos": [0.8, 1.5]}])],
  cam([-0.2, 3.0, -0.8], [2.8, 3.6, 4.8], push=0.14, fov=54),
  at=98.27)

# 57 (#57, 99.02s): Outside townhouse — Milo skids to a stop arms wide yelling "I'm sorry! I didn't mean..."!
S("57_house_skid_sorry", 157, "rainyTownStreet", {"frozen": False, "townhouseBehind": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.2, yaw=8, face="scream", talk=[157, 162], clips=[{"clip": "armsUp", "at": 0}])],
  cam([0.0, 4.4, -0.5], [0.0, 3.8, 7.2], push=0.14, fov=55))

# 58 (#58, 100.30s): Tight screaming crying CU ("...it. Please, look at...")
S("58_screaming_cu", None, "rainyTownStreet", {"frozen": False}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.0, yaw=4, face="scream", faces=[(0, "scream"), (36, "crying")], talk=[162, 165])],
  CU(0.0, 0.0, side=-0.3, dz=4.4, ty=4.45, py=4.65, fov=48),
  at=100.30)

# ==================== ACT IX: BLOWN PAPER EXPLOSION, POV NOTE & EMPTY CHAIR FINALE (102.60s..120.80s) ====================
# 59 (#59, 102.60s): Desperate Milo shouting ("me!") as single white paper flutters down from sky!
S("59_paper_flutters_down", None, "rainyTownStreet", {"frozen": False, "townhouseBehind": True, "fallingSinglePaper": True}, RAIN_NIGHT,
  [A("miloOlderBlue", -0.4, 0.2, yaw=8, face="crying", talk=[166, 166], clips=[{"clip": "armsUp", "at": 0}]),
   A("pedKidGirl", 2.4, -0.6, yaw=-25, face="worried", blink=False)],
  cam([0.0, 3.8, 0.2], [0.2, 4.0, 7.8], push=0.12, fov=55),
  at=102.60)

# 60 (#60, 103.53s): Down onto Milo's sneakers on asphalt as `"UP HERE, LOUD BOY! ↑"` glides right in front of his toes!
S("60_lands_by_shoes", None, "rainyTownStreet", {"frozen": False, "fallingSinglePaper": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, -0.55, yaw=0, face="hollowShock")],
  cam([0.0, 0.45, 1.35], [-0.45, 2.35, 4.2], push=0.14, fov=50),
  at=103.53)

# 61 (#61, 105.53s): Tight CU of Milo frozen staring DOWN in shock!
S("61_milo_shock_down", None, "rainyTownStreet", {"frozen": False}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.0, yaw=4, face="hollowShock", faces=[(0, "hollowShock"), (16, "worried")], look=[0, 0.04])],
  CU(0.0, 0.0, side=-0.2, dz=4.2, ty=4.4, py=4.65, fov=48),
  at=105.53)

# 62 (#62, 106.43s): EXPLOSION of 24 swirling handwritten notes pouring down out of Lucy's 2nd-floor window over Milo!!
S("62_window_paper_explosion", None, "rainyTownStreet", {"frozen": False, "townhouseBehind": True, "swirlBurst": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.4, yaw=12, face="hollowShock", clips=[{"clip": "lookUpShock", "at": 0}]),
   A("pedGreen", 3.2, -1.8, yaw=-30, face="worried", blink=False)],
  cam([0.0, 4.8, -0.5], [0.2, 3.6, 8.8], push=0.14, fov=56),
  at=106.43)

# 63 (#63, 107.70s): Overhead aerial looking down at Milo surrounded by a carpet of Lucy's notes!
S("63_aerial_paper_carpet", None, "rainyTownStreet", {"frozen": False, "scatteredPapers": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, -0.5, yaw=15, face="crying", clips=[{"clip": "dropKneesCry", "at": 4}]),
   A("pedGreen", 3.2, -3.5, yaw=-35, face="worried"),
   A("pedSuit", -3.4, -4.0, yaw=40, face="worried")],
  cam([0.0, 1.5, -1.8], [0.8, 12.8, 6.2], push=0.12, fov=56),
  at=107.70)

# 64 (#64, 108.73s): Milo dropping to knees snatching note off wet street amid swirling papers (`grabPaperRise`)!
S("64_kneel_snatch_note", None, "rainyTownStreet", {"frozen": False, "swirlBurst": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, -0.2, yaw=10, face="crying", clips=[{"clip": "grabPaperRise", "at": 0}])],
  cam([0.0, 2.2, 0.0], [1.4, 3.2, 4.8], push=0.14, fov=52),
  at=108.73)

# 65 (#65, 109.53s): Hero POV CU — Milo's gloved hands hold `"SORRY I COULDN'T COME DOWN. ❤️"` trembling in front of camera!
S("65_pov_sorry_note", None, "rainyTownStreet", {"frozen": False, "scatteredPapers": True, "povNote": True}, RAIN_NIGHT,
  [A("pedKidGirl", 1.8, -3.2, yaw=-15, face="worried", blink=False)],
  cam([0.0, 3.05, 1.85], [0.0, 3.15, 6.25], push=0.14, fov=54),
  at=109.53)

# 66 (#66, 111.50s): Tight heartbroken CU — silent shock -> eyes closed sobbing (`worried -> eyesClosed`)!
S("66_milo_sobbing_close", None, "rainyTownStreet", {"frozen": False}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.0, yaw=4, face="worried", faces=[(0, "worried"), (22, "eyesClosed")])],
  CU(0.0, 0.0, side=-0.2, dz=4.2, ty=4.4, py=4.6, fov=48),
  at=111.50)

# 67 (#67, 113.23s): Outside 2nd-floor window — bright RED CURTAINS billowing in breeze over empty blue armchair!
S("67_curtains_billowing", None, "festiveBuntingTown", {"mode": "houseOutside", "curtains": "billowing", "windowSign": "none"}, RAIN_NIGHT,
  [],
  cam([0.0, 8.2, -4.0], [0.0, 5.4, 4.8], push=0.14, fov=49),
  at=113.23)

# 68 (#68, 114.70s): Cozy bedroom push-in — empty wheelchair/armchair with long draped sky-blue scarf & yellow pom-pom beanie!
S("68_empty_chair_interior", None, "lucyBedroom", {"curtains": "open", "chairEmpty": True, "wallNotes": True}, WARM_ROOM,
  [],
  cam([0.0, 2.6, -1.6], [0.0, 3.3, 5.4], push=0.16, fov=52),
  at=114.70)

# 69 (#69, 116.56s..120.80s): Macro crying face CU closing softly ("I looked everywhere, except up.") — visual bookend to Shot #1!
S("69_except_up_eye", 167, "rainyTownStreet", {"frozen": True}, RAIN_NIGHT,
  [A("miloOlderBlue", 0.0, 0.0, yaw=4, face="tearWide", faces=[(0, "tearWide"), (68, "eyesClosed")], talk=[167, 171], blink=False)],
  cam([0.0, 4.55, 0.0], [0.0, 4.60, 2.85], push=0.16, fov=46))

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/soulmate-stops.wav",
    "width": 720,
    "height": 1280,
    "badge": {"text": "PART 1", "untilFrame": 78},
    "names": ["Milo", "Lucy", "Ben", "Amy", "PART"],
    "sfx": [],
    "endHoldFrames": 32,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/soulmate-stops/story.json")
