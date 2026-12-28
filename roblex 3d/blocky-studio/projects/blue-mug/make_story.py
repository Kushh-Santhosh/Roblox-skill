"""Generates projects/blue-mug/story.json — 'The Blue Mug Dinner' (40+ crisp shots, <= 2.00 s each,
custom cobalt-blue mug, Asch Conformity open book slide, smoking burnt pie walk-out, zero clock ticks).
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))

PAIR = {
    "neutralTalk": "bigHappy",
    "laugh": "happyArcs",
    "bigHappy": "happyArcs",
    "angryTalk": "angryFrown",
    "angryFrown": "grittedAngry",
    "smug": "deadpan",
    "hollowShock": "sweatShock",
    "deadpan": "blank",
    "blank": "blank",
    "worried": "nervous",
    "disgust": "sweatNer",
    "scream": "sweatShock",
    "nervous": "sweatNer",
    "grittedAngry": "angryFrown",
    "happyArcs": "bigHappy",
    "dotSmile": "happyArcs",
    "crying": "crying",
    "sweatNer": "nervous",
    "sweatShock": "sweatShock",
}

DINING_WARM = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#fff2dd", "ground": "#7c6044", "intensity": 1.82},
            "key": {"color": "#ffe5bc", "intensity": 2.38, "from": [-0.30, 0.86, 0.72], "shadow": True},
        },
        "fog": {"color": "#d8cebc", "density": 0.0012},
        "post": {
            "toneMapping": "none", "exposure": 1.04,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.92},
            "ao": {"radius": 1.05, "intensity": 0.92},
            "grade": {"saturation": 1.08, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.04, 1.00, 0.96], "gamma": 1, "vignette": 0.06},
        },
    },
}

DINING_PRESSURE = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#c4d6ee", "ground": "#5c5048", "intensity": 1.56},
            "key": {"color": "#e2edff", "intensity": 2.08, "from": [-0.25, 0.80, 0.78], "shadow": True},
        },
        "fog": {"color": "#1a2030", "density": 0.0018},
        "post": {
            "toneMapping": "none", "exposure": 0.96,
            "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.1, "intensity": 0.98},
            "grade": {"saturation": 1.04, "contrast": 1.08, "lift": [0, 0, 0.01], "gain": [0.95, 0.98, 1.06], "gamma": 1, "vignette": 0.14},
        },
    },
}

DINING_FROZEN = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#a8c0e6", "ground": "#444048", "intensity": 1.42},
            "key": {"color": "#cce0ff", "intensity": 1.95, "from": [-0.20, 0.82, 0.78], "shadow": True},
        },
        "fog": {"color": "#121826", "density": 0.0022},
        "post": {
            "toneMapping": "none", "exposure": 0.92,
            "bloom": {"strength": 0.15, "radius": 0.55, "threshold": 0.90},
            "ao": {"radius": 1.1, "intensity": 1.00},
            "grade": {"saturation": 1.02, "contrast": 1.10, "lift": [0, 0, 0.02], "gain": [0.89, 0.95, 1.12], "gamma": 1, "vignette": 0.18},
        },
    },
}

MACRO_DESK = {
    "look": "INTERIOR_NEUTRAL",
    "lookOverrides": {
        "lights": {
            "hemi": {"sky": "#fff7eb", "ground": "#ab8e72", "intensity": 1.90},
            "key": {"color": "#fff5e2", "intensity": 2.25, "from": [0.30, 0.88, 0.60], "shadow": True},
        },
        "fog": {"color": "#ece4d8", "density": 0.0004},
        "post": {
            "toneMapping": "none", "exposure": 1.02,
            "bloom": {"strength": 0.12, "radius": 0.5, "threshold": 0.96},
            "ao": {"radius": 1.0, "intensity": 0.88},
            "grade": {"saturation": 1.08, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.98], "gamma": 1, "vignette": 0},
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

def M_TOP(tx=0.0, tz=0.68, py=7.6, pz=3.2, push=0.05, fov=48):
    return cam([tx, 0.15, tz], [tx, py, pz], push=push, fov=fov)

def A(ch, x, z, yaw=0, y=0.0, face="neutralTalk", faces=None, clips=None, talk=None, look=None, prop=None, path=None, blink=True):
    d = {"character": ch, "pos": [x, z]}
    if abs(y) > 1e-4: d["y"] = y
    if yaw: d["yaw"] = yaw
    if clips: d["clips"] = clips
    if faces:
        d["faces"] = [{"f": f, "v": v} for f, v in faces]
    else:
        d["faces"] = [{"f": 0, "v": face}]
    if path: d["path"] = path
    if talk:
        a, b = talk
        d["talk"] = [[{"word": w}, {"word": w}] if False else w for w in []]  # keep clean unused
        d["talkWords"] = [a, b]
    if look: d["look"] = look
    if prop: d["prop"] = prop
    if not blink: d["blink"] = False
    return d

# Wait — talk is [frameStart, frameEnd] OR look at how three-seconds did talkWords?
# Let's load words.json inside make_story.py and translate word indices cleanly -> exact local frames!
with open(os.path.join(HERE, "words.json"), encoding="utf-8") as f:
    WORDS = json.load(f)["words"]

FPS = 30
def wf(idx):
    return round(WORDS[idx]["t"] * FPS)

def w_end(idx):
    return round((WORDS[idx]["t"] + 0.30) * FPS)

shots = []

def S(id_, cue_word, set_name, set_params, look_cfg, actors, camera, sound=None, sfx=None):
    t0 = wf(cue_word)
    clean_actors = []
    for a in actors:
        ca = {k: v for k, v in a.items() if k != "talkWords"}
        if "talkWords" in a:
            w0, w1 = a["talkWords"]
            f0 = max(0, wf(w0) - t0)
            f1 = max(f0 + 4, w_end(w1) - t0)
            # Break long speech lines into brisk mouth segments per word gap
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

# Seated positions along the family dining table (table center [0, -2.2], top y=1.72)
DAD   = lambda face="deadpan", faces=None, clips=None, talk=None, look=None, yaw=6, blink=True: A("dad",  -2.0, -3.7, yaw=yaw, y=1.15, face=face, faces=faces, clips=clips or [{"clip": "sit", "at": 0}], talk=talk, look=look, blink=blink)
MOM   = lambda face="deadpan", faces=None, clips=None, talk=None, look=None, yaw=0, blink=True: A("mom",   0.0, -3.7, yaw=yaw, y=1.15, face=face, faces=faces, clips=clips or [{"clip": "sit", "at": 0}], talk=talk, look=look, blink=blink)
EMMA  = lambda face="deadpan", faces=None, clips=None, talk=None, look=None, yaw=-6, blink=True: A("emma", 2.0, -3.7, yaw=yaw, y=1.15, face=face, faces=faces, clips=clips or [{"clip": "sit", "at": 0}], talk=talk, look=look, blink=blink)
JAKE  = lambda face="worried", faces=None, clips=None, talk=None, look=None, yaw=180, blink=True: A("narrator", 0.0, -0.35, yaw=yaw, y=1.15, face=face, faces=faces, clips=clips or [{"clip": "sit", "at": 0}], talk=talk, look=look, blink=blink)

# 01. "I honestly thought my" (0..3) — Jake squinting/side-eyeing with generous hair headroom
S("01_hook_thought", 0, "familyDiningDinner", {"mugGlow": False}, DINING_WARM,
  [JAKE(face="smug", faces=[(0, "smug"), (16, "worried")], yaw=172, look=[0.04, 0])],
  cam([0.0, 3.92, -0.35], [-1.4, 4.18, -4.8], push=0.07, fov=49),
  sfx=[{"type": "pop_soft_in", "at": 2}])

# 02a. "girlfriend's dad was an idiot." (4..8) — Wide-medium Dad smugly staring at mug with Mom & Emma cleanly inside margins
S("02a_hook_dad", 4, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [DAD(face="smug", faces=[(0, "smug"), (14, "deadpan")], yaw=14), MOM(face="blank"), EMMA(face="deadpan")],
  cam([-0.2, 3.55, -2.8], [0.4, 4.4, 7.2], push=0.05, fov=53),
  sfx=[{"type": "hit", "at": 6}])

# 02b. "At dinner last night," (9..12) — Wide dining family setup + cobalt mug centered on runner
S("02b_at_dinner", 9, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [DAD(face="deadpan"), MOM(face="neutralTalk"), EMMA(face="happyArcs")],
  cam([0.0, 3.45, -2.8], [0.0, 4.45, 7.4], push=0.06, fov=53),
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 03. "he stared straight at a bright blue mug" (13..20) — Razor-sharp cobalt-blue mug macro!
S("03_bright_blue_mug", 13, "blueMugMacro", {"item": "cobaltMugCU"}, MACRO_DESK,
  [],
  cam([0.0, 0.95, -0.15], [0.0, 2.35, 3.85], push=0.12, fov=46),
  sfx=[{"type": "bell_pop", "at": 12}])

# 04. "and swore it was red." (21..25) — Tight CU on Dad dead serious, zero blink!
S("04_swore_red", 21, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [DAD(face="deadpan", faces=[(0, "deadpan"), (18, "blank")], yaw=8, blink=False)],
  cam([-2.0, 3.9, -3.7], [-1.3, 4.15, 0.9], push=0.07, fov=45),
  sfx=[{"type": "extra_hit", "at": 6}])

# 05a. "It was my first time" (26..30) — Jake nervous posture fixing collar across table
S("05a_first_time", 26, "familyDiningDinner", {}, DINING_WARM,
  [JAKE(face="nervous", faces=[(0, "nervous"), (14, "bigHappy")], yaw=180)],
  cam([0.0, 3.8, -0.35], [1.4, 4.15, -4.5], push=0.08, fov=48))

# 05b. "meeting Emma's parents." (31..33) — Wide warm three-shot of Dad, Mom, Emma at dinner table
S("05b_meeting_parents", 31, "familyDiningDinner", {}, DINING_WARM,
  [DAD(face="neutralTalk"), MOM(face="bigHappy"), EMMA(face="happyArcs")],
  cam([0.0, 3.55, -3.2], [-0.2, 4.4, 6.8], push=0.08, fov=53),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 06a. "Sitting dead center on the table" (34..39) — Full glowing cobalt mug + handle + runner cleanly inside margins (inside table radius, clear of z=0.45)!
S("06a_dead_center", 34, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [],
  cam([0.0, 2.05, -2.2], [0.9, 3.05, 0.3], push=0.08, fov=49))

# 06b. "was a bright cobalt-blue mug." (40..44) — Tight macro cobalt mug rotating/gleaming!
S("06b_cobalt_mug", 40, "blueMugMacro", {"item": "cobaltMugCU"}, MACRO_DESK,
  [],
  cam([0.0, 0.90, -0.10], [-1.3, 2.25, 3.25], push=0.12, fov=45),
  sfx=[{"type": "ting", "at": 6}])

# 07a. "Suddenly, her dad pointed at it and said," (45..52) — Dad points toward mug (`reachForward`)!
S("07a_dad_pointed", 45, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [DAD(face="deadpan", faces=[(0, "deadpan"), (14, "neutralTalk")], clips=[{"clip": "sit", "at": 0}, {"clip": "reachForward", "at": 4}], yaw=18)],
  cam([-1.6, 3.45, -3.2], [0.4, 4.25, 2.8], push=0.09, fov=49),
  sfx=[{"type": "whoosh-1", "at": 2}])

# 07b. '"Careful, that red mug is hot."' (53..58) — Dad talking smoothly with serious face
S("07b_red_mug_hot", 53, "familyDiningDinner", {"mugGlow": True}, DINING_WARM,
  [DAD(face="neutralTalk", faces=[(0, "neutralTalk"), (16, "deadpan")], clips=[{"clip": "sit", "at": 0}, {"clip": "reachForward", "at": 0}], yaw=14, talk=[53, 58])],
  cam([-2.0, 3.85, -3.7], [-1.0, 4.15, 1.0], push=0.07, fov=46))

# 08. "I chuckled softly." (59..61) — Jake laughing politely!
S("08_chuckled_softly", 59, "familyDiningDinner", {}, DINING_WARM,
  [JAKE(face="laugh", faces=[(0, "laugh"), (12, "bigHappy")], yaw=180)],
  cam([0.0, 3.85, -0.35], [-0.9, 4.15, -4.1], push=0.08, fov=46),
  sfx=[{"type": "pop", "at": 2}])

# 09a. "Wait—was that a joke?" (62..65) — Smile drops on Jake into worried confusion
S("09a_wait_joke", 62, "familyDiningDinner", {}, DINING_PRESSURE,
  [JAKE(face="worried", faces=[(0, "worried"), (12, "nervous")], yaw=176, look=[-0.04, 0])],
  cam([0.0, 3.85, -0.35], [0.8, 4.15, -4.0], push=0.08, fov=45),
  sfx=[{"type": "riser", "at": 0, "lead": 0.9}])

# 09b. "Nobody smiled." (66..67) — Wide three-shot across family cleanly inside margins!
S("09b_nobody_smiled", 66, "familyDiningDinner", {"mugGlow": False}, DINING_PRESSURE,
  [DAD(face="blank", faces=[(0, "blank"), (18, "blank")], blink=False),
   MOM(face="deadpan", faces=[(0, "deadpan"), (18, "deadpan")], blink=False),
   EMMA(face="blank", faces=[(0, "blank"), (18, "blank")], blink=False)],
  cam([0.0, 3.65, -3.5], [0.0, 4.35, 7.6], push=0.04, fov=54),
  sfx=[{"type": "hit", "at": 2}])

# 10a1. "Her mom" (68..69) — Mom tight CU deadpan (extra bun headroom!)
S("10a1_her_mom", 68, "familyDiningDinner", {}, DINING_PRESSURE,
  [MOM(face="deadpan", faces=[(0, "deadpan"), (14, "deadpan")], yaw=4, blink=False)],
  cam([0.0, 4.10, -3.7], [-0.8, 4.30, 1.2], push=0.06, fov=47))

# 10a2. "nodded seriously." (70..71) — Slight angle shift + solemn nod look with full bun headroom
S("10a2_nodded_seriously", 70, "familyDiningDinner", {}, DINING_PRESSURE,
  [MOM(face="blank", faces=[(0, "deadpan"), (10, "blank")], yaw=-4, blink=False)],
  cam([0.0, 4.05, -3.7], [0.7, 4.30, 1.3], push=0.06, fov=47))

# 10b1. '"We bought that' (72..74) — Mom speaking with Paris Eiffel art visible behind her!
S("10b1_we_bought", 72, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [MOM(face="neutralTalk", faces=[(0, "neutralTalk"), (18, "deadpan")], yaw=0, talk=[72, 78])],
  cam([0.0, 4.15, -4.0], [1.1, 4.35, 1.8], push=0.06, fov=49),
  sfx=[{"type": "click", "at": 4}])

# 10b2. 'red mug in Paris."' (75..78) — Clean Mom + Paris art + cobalt mug foreground (no sliced left Dad!)
S("10b2_mug_paris", 75, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [MOM(face="deadpan", yaw=4, talk=[72, 78])],
  cam([0.0, 3.7, -3.3], [-0.8, 4.2, 2.4], push=0.06, fov=49))

# 11a. "Then Emma stared" (79..82) — Emma locking cold stare on Jake (`blink=False`)
S("11a_then_emma_stared", 79, "familyDiningDinner", {}, DINING_PRESSURE,
  [EMMA(face="blank", faces=[(0, "blank"), (18, "blank")], yaw=-10, blink=False)],
  cam([2.0, 3.9, -3.7], [1.2, 4.15, 0.9], push=0.08, fov=45),
  sfx=[{"type": "whoosh-2", "at": 0}])

# 11b. "straight at me and asked," (83..86) — Clean angled gaze on Emma across cobalt mug (no sliced left Mom!)
S("11b_straight_asked", 83, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [EMMA(face="blank", faces=[(0, "blank"), (16, "blank")], yaw=-8, blink=False)],
  cam([1.4, 3.45, -3.1], [0.2, 4.15, 2.6], push=0.08, fov=49))

# 12a. '"Babe, pass' (87..88) — Emma female VO lip-sync!
S("12a_babe_pass", 87, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [EMMA(face="neutralTalk", faces=[(0, "neutralTalk"), (14, "neutralTalk")], yaw=-6, talk=[87, 92], blink=False)],
  cam([2.0, 3.85, -3.7], [2.2, 4.15, 0.8], push=0.07, fov=45))

# 12b. 'the red mug, please?"' (89..92) — Side-angle showing cobalt mug + Emma asking seriously
S("12b_red_mug_please", 89, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [EMMA(face="neutralTalk", faces=[(0, "neutralTalk"), (14, "blank")], yaw=-10, talk=[87, 92], blink=False)],
  cam([1.0, 3.25, -2.9], [-0.4, 4.05, 2.1], push=0.08, fov=49))

# 13. "My heart pounded." (93..95) — Jake sweating nervously!
S("13_heart_pounded", 93, "familyDiningDinner", {}, DINING_PRESSURE,
  [JAKE(face="sweatShock", faces=[(0, "sweatShock"), (14, "sweatShock")], yaw=180)],
  cam([0.0, 3.85, -0.35], [-0.4, 4.15, -4.1], push=0.08, fov=45, shake={"f0": 0, "f1": 14, "ampDeg": [0.40, 0.25]}),
  sfx=[{"type": "extra_hit", "at": 2}])

# 14a. "Three pairs of eyes" (96..99) — Dramatic symmetrical 3-pair stare cleanly inside borders!
S("14a_three_pairs", 96, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [DAD(face="blank", faces=[(0, "blank"), (18, "blank")], yaw=10, blink=False),
   MOM(face="blank", faces=[(0, "blank"), (18, "blank")], yaw=0, blink=False),
   EMMA(face="blank", faces=[(0, "blank"), (18, "blank")], yaw=-10, blink=False)],
  cam([0.0, 3.65, -3.5], [0.0, 4.35, 7.8], push=0.05, fov=54),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.6}])

# 14b. "locked onto mine." (100..102) — Closer lock on Mom & Dad cleanly inside margins!
S("14b_locked_onto_mine", 100, "familyDiningDinner", {"mugGlow": True}, DINING_PRESSURE,
  [DAD(face="deadpan", faces=[(0, "deadpan"), (16, "blank")], yaw=12, blink=False),
   MOM(face="blank", faces=[(0, "blank"), (16, "deadpan")], yaw=4, blink=False)],
  cam([-1.0, 3.85, -3.7], [-0.8, 4.20, 4.6], push=0.06, fov=50))

# 15a. "Everyone was silently pressuring me" (103..107) — Wide angled pressure cleanly inside margins!
S("15a_pressuring_me", 103, "familyDiningDinner", {}, DINING_FROZEN,
  [DAD(face="deadpan", yaw=14, blink=False), MOM(face="deadpan", yaw=4, blink=False), EMMA(face="deadpan", yaw=-8, blink=False)],
  cam([0.0, 3.7, -3.6], [2.2, 4.3, 7.2], push=0.06, fov=54))

# 15b. "to deny my own eyes." (108..112) — Jake sweating CU looking left-right!
S("15b_deny_eyes", 108, "familyDiningDinner", {}, DINING_FROZEN,
  [JAKE(face="sweatNer", faces=[(0, "sweatNer"), (14, "sweatShock")], yaw=180, look=[0.04, 0])],
  cam([0.0, 3.85, -0.35], [0.7, 4.1, -3.9], push=0.07, fov=44))

# 16. "I gripped the table and finally said," (113..119) — Jake hands forward gripping table edge (`readLetter`)!
S("16_gripped_table", 113, "familyDiningDinner", {"mugGlow": True}, DINING_FROZEN,
  [JAKE(face="nervous", faces=[(0, "nervous"), (16, "angryFrown")], clips=[{"clip": "sit", "at": 0}, {"clip": "readLetter", "at": 4}], yaw=180)],
  cam([0.0, 3.25, -1.2], [-1.5, 4.2, -4.4], push=0.10, fov=48),
  sfx=[{"type": "whoosh-3", "at": 0}])

# 17a. '"I\'m sorry.' (120..121) — Jake tense firm apology look
S("17a_im_sorry", 120, "familyDiningDinner", {"mugGlow": True}, DINING_FROZEN,
  [JAKE(face="angryFrown", faces=[(0, "angryFrown"), (14, "angryFrown")], yaw=180, talk=[120, 125])],
  cam([0.0, 3.85, -0.35], [1.2, 4.15, -4.0], push=0.08, fov=46))

# 17b. 'That mug is blue."' (122..125) — Jake points right at the bright cobalt mug below with clean headroom!
S("17b_mug_is_blue", 122, "familyDiningDinner", {"mugGlow": True}, DINING_FROZEN,
  [JAKE(face="grittedAngry", faces=[(0, "angryFrown"), (10, "grittedAngry")], clips=[{"clip": "sit", "at": 0}, {"clip": "reachForward", "at": 2}], yaw=180, talk=[120, 125])],
  cam([0.0, 3.60, -1.0], [-1.1, 4.15, -4.6], push=0.07, fov=49),
  sfx=[{"type": "hit", "at": 10}])

# 18. "Dead silence." (126..127) — Wide icy blue freeze cleanly inside side margins!
S("18_dead_silence", 126, "familyDiningDinner", {}, DINING_FROZEN,
  [DAD(face="blank", blink=False), MOM(face="blank", blink=False), EMMA(face="sweatShock", blink=False)],
  cam([0.0, 3.55, -3.4], [0.0, 4.35, 7.8], push=0.04, fov=54),
  sfx=[{"type": "pop_soft_in", "at": 0}])

# 19. "Her dad's face went icy cold." (128..133) — Tight CU Dad glaring coldly (`angryFrown`)!
S("19_dad_icy_cold", 128, "familyDiningDinner", {}, DINING_FROZEN,
  [DAD(face="angryFrown", faces=[(0, "angryFrown"), (14, "grittedAngry")], yaw=8, blink=False)],
  cam([-2.0, 3.9, -3.7], [-1.6, 4.15, 0.9], push=0.08, fov=46),
  sfx=[{"type": "extra_hit", "at": 6}])

# 20. "Suddenly, he started clapping" (134..137) — Full head & both raised clapping hands cleanly framed!
S("20_started_clapping", 134, "familyDiningDinner", {}, DINING_WARM,
  [DAD(face="laugh", faces=[(0, "bigHappy"), (8, "laugh")], clips=[{"clip": "sit", "at": 0}, {"clip": "cheerLoop", "at": 4}], yaw=10)],
  cam([-2.0, 4.00, -3.7], [-1.4, 4.35, 3.8], push=0.05, fov=50),
  sfx=[{"type": "clap", "at": 6}])

# 21a. "and slid an open book" (138..142) — Open book slides past mug with generous outer margins!
S("21a_slid_open_book", 138, "familyDiningDinner", {"bookMode": "sliding"}, DINING_WARM,
  [DAD(face="bigHappy", clips=[{"clip": "sit", "at": 0}, {"clip": "reachForward", "at": 0}], yaw=14),
   MOM(face="happyArcs"), EMMA(face="happyArcs")],
  cam([0.0, 2.85, -2.2], [0.6, 4.95, 6.2], push=0.05, fov=54),
  sfx=[{"type": "whoosh_quick", "at": 4}])

# 21b. "across the table:" (143..145) — Crisp tabletop framing showing open book + blue mug + Mom & Emma cleanly inside borders!
S("21b_across_table", 143, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [MOM(face="happyArcs"), EMMA(face="happyArcs")],
  cam([0.55, 2.65, -2.0], [-0.4, 4.8, 4.8], push=0.06, fov=51))

# 22a. '"Asch Conformity Study:' (146..148) — Full crisp upper-58% open book spread (100% inside borders!)
S("22a_asch_study", 146, "blueMugMacro", {"item": "aschBook"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.90, py=8.6, pz=3.7, push=0.04, fov=50),
  sfx=[{"type": "ting", "at": 2}])

# 22b. '75% lie' (149..150) — Clean push-in on right page highlighting `ASCH CONFORMITY STUDY: 75% LIE JUST TO FIT IN`!
S("22b_75_pct", 149, "blueMugMacro", {"item": "aschBook"}, MACRO_DESK,
  [],
  M_TOP(tx=0.92, tz=0.82, py=6.9, pz=3.0, push=0.05, fov=49),
  sfx=[{"type": "bell_pop", "at": 2}])

# 22c. 'just to fit in."' (151..154) — Centered zoom holding full yellow box inside margins!
S("22c_fit_in", 151, "blueMugMacro", {"item": "aschBook"}, MACRO_DESK,
  [],
  M_TOP(tx=0.96, tz=0.80, py=6.3, pz=2.7, push=0.05, fov=48))

# 23. "He smiled." (155..156) — Warm proud Dad smile CU!
S("23_he_smiled", 155, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [DAD(face="bigHappy", faces=[(0, "bigHappy"), (12, "happyArcs")], yaw=8)],
  cam([-2.0, 3.9, -3.7], [-1.4, 4.15, 0.9], push=0.07, fov=45))

# 24a. '"Emma\'s exes all called' (157..160) — Dad + Mom + Emma smiling cleanly inside margins!
S("24a_exes_called", 157, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [DAD(face="happyArcs", yaw=12, talk=[157, 164]), MOM(face="bigHappy"), EMMA(face="happyArcs", yaw=-12)],
  cam([0.0, 3.65, -3.6], [0.0, 4.35, 7.8], push=0.05, fov=54),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 24b. 'it red in seconds.' (161..164) — Emma smiling while Mom gets up & starts walking toward the kitchen!
S("24b_red_in_seconds", 161, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [
      EMMA(face="happyArcs", faces=[(0, "happyArcs"), (14, "laugh")], yaw=-10),
      A("mom", 0.4, -3.7, yaw=82, y=0.0, face="happyArcs", clips=[{"clip": "walk", "at": 0}],
        path=[{"f": 0, "pos": [0.4, -3.7]}, {"f": 32, "pos": [3.8, -3.5]}]),
  ],
  cam([2.0, 3.7, -3.6], [1.4, 4.35, 5.4], push=0.07, fov=52))

# 25. 'We needed someone with a spine."' (165..170) — Dad speaking proudly (safe left margin) while Mom walks INTO kitchen archway on right!
S("25_someone_with_spine", 165, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [
      DAD(face="bigHappy", faces=[(0, "bigHappy"), (18, "smug")], yaw=14, talk=[165, 170]),
      EMMA(face="happyArcs", yaw=-8),
      A("mom", 4.6, -3.4, yaw=88, y=0.0, face="happyArcs", clips=[{"clip": "walk", "at": 0}],
        path=[{"f": 0, "pos": [4.6, -3.4]}, {"f": 44, "pos": [9.8, -3.6]}]),
  ],
  cam([1.7, 3.65, -3.5], [0.8, 4.5, 9.4], push=0.05, fov=55),
  sfx=[{"type": "snap", "at": 10}])

# 26. "I sighed in relief-until" (171..174) — Jake breathing relief at table, then eyes glance toward kitchen!
S("26_sighed_relief", 171, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [JAKE(face="happyArcs", faces=[(0, "happyArcs"), (16, "worried")], yaw=180, look=[-0.04, 0])],
  cam([0.0, 3.85, -0.35], [-1.0, 4.15, -4.1], push=0.07, fov=46),
  sfx=[{"type": "pop_b", "at": 4}])

# 27a. "Mom walked out" (175..177) — Camera looking INTO the real kitchen (stove/oven/cabinets/fridge) as Mom emerges carrying smoking black pie cleanly above captions!
S("27a_mom_walked_out", 175, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [
      A("mom", 11.4, -3.8, yaw=-84, face="happyArcs",
        prop="burntPie", clips=[{"clip": "walk", "at": 0}, {"clip": "presentPlate", "at": 0}],
        path=[{"f": 0, "pos": [11.4, -3.8]}, {"f": 20, "pos": [8.4, -3.2]}]),
  ],
  cam([9.8, 2.85, -3.6], [3.6, 4.5, 2.6], push=0.08, fov=54),
  sfx=[{"type": "transition", "at": 0}])

# 27b. "holding a pitch-black," (178..180) — Mom walks THROUGH archway up toward the dining table carrying smoking pie past shocked Emma!
S("27b_holding_pitch_black", 178, "familyDiningDinner", {"bookMode": "open"}, DINING_WARM,
  [
      A("mom", 7.8, -3.1, yaw=-78, face="bigHappy",
        prop="burntPie", clips=[{"clip": "walk", "at": 0}, {"clip": "presentPlate", "at": 0}],
        path=[{"f": 0, "pos": [7.8, -3.1]}, {"f": 27, "pos": [3.6, -2.6]}]),
      EMMA(face="sweatShock", yaw=35, look=[-0.04, 0]),
  ],
  cam([4.6, 3.5, -3.0], [3.2, 4.45, 7.0], push=0.06, fov=54))

# 28. "smoking burnt pie." (181..183) — Mom beams proudly behind smoking pitch-black charred pie on the food-laden dinner table!
S("28_smoking_burnt_pie", 181, "familyDiningDinner", {"pieOnTable": True, "bookMode": "open"}, DINING_WARM,
  [
      A("mom", 1.1, -3.8, yaw=-12, y=0.0, face="happyArcs", clips=[{"clip": "rest", "at": 0}]),
  ],
  cam([0.55, 2.75, -2.4], [1.0, 4.2, 4.2], push=0.08, fov=52),
  sfx=[{"type": "hiss", "at": 2}, {"type": "extra_hit", "at": 6}])

# 29a. "Dad grinned." (184..185) — Smoking pie sits on table while Dad, Mom, Emma stay 100% inside borders!
S("29a_dad_grinned", 184, "familyDiningDinner", {"pieOnTable": True, "bookMode": "open"}, DINING_WARM,
  [DAD(face="smug", faces=[(0, "smug"), (12, "bigHappy")], yaw=14),
   A("mom", -0.85, -4.0, yaw=4, y=0.0, face="happyArcs", clips=[{"clip": "rest", "at": 0}]),
   EMMA(face="sweatNer", yaw=-12)],
  cam([0.0, 3.45, -2.5], [0.0, 4.35, 7.8], push=0.05, fov=54),
  sfx=[{"type": "pop_soft_in", "at": 2}])

# 29b. '"How\'s Mom\'s pie?"' (186..188) — Tight CU on Dad asking with mischievous grin!
S("29b_hows_moms_pie", 186, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [DAD(face="smug", faces=[(0, "smug"), (14, "bigHappy")], yaw=10, talk=[186, 188])],
  cam([-2.0, 3.9, -3.7], [-1.3, 4.15, 0.9], push=0.07, fov=45))

# 30a. "Behind him," (189..190) — Dad & Emma cleanly inside both side borders!
S("30a_behind_him", 189, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [DAD(face="bigHappy", yaw=16, look=[0.03, 0]),
   EMMA(face="sweatShock", faces=[(0, "sweatShock"), (14, "sweatShock")], clips=[{"clip": "sit", "at": 0}, {"clip": "shrugOut", "at": 2}], yaw=-14)],
  cam([0.0, 3.6, -3.4], [0.0, 4.3, 7.4], push=0.05, fov=54))

# 30b. "Emma whispered frantically," (191..193) — Clean framing on frantic Emma waving (`shrugOut`), no cropped edge Dad!
S("30b_emma_whispered", 191, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [
      A("mom", -0.85, -4.0, yaw=8, y=0.0, face="happyArcs", clips=[{"clip": "rest", "at": 0}]),
      EMMA(face="sweatShock", faces=[(0, "sweatShock"), (14, "nervous")], clips=[{"clip": "sit", "at": 0}, {"clip": "shrugOut", "at": 0}], yaw=-14),
  ],
  cam([1.6, 3.85, -3.6], [1.3, 4.2, 3.6], push=0.07, fov=50),
  sfx=[{"type": "whoosh_quick", "at": 2}])

# 31. '"Say delicious!"' (194..195) — Tight CU on frantic Emma whispering female line (`talk=[194, 195]`)!
S("31_say_delicious", 194, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [EMMA(face="sweatShock", faces=[(0, "sweatShock"), (12, "sweatNer")], clips=[{"clip": "sit", "at": 0}, {"clip": "shrugOut", "at": 0}], yaw=-10, talk=[194, 195])],
  cam([2.0, 3.9, -3.7], [1.6, 4.15, 0.9], push=0.07, fov=46),
  sfx=[{"type": "pop", "at": 0}])

# 32. "I stared at the smoke and blurted," (196..202) — Full hair headroom + smoking pie foreground + Jake sweating -> grin!
S("32_stared_at_smoke", 196, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [JAKE(face="sweatShock", faces=[(0, "sweatShock"), (20, "bigHappy")], yaw=180)],
  cam([0.0, 3.75, -0.5], [1.0, 4.15, -4.5], push=0.08, fov=49),
  sfx=[{"type": "riser", "at": 0, "lead": 1.3}])

# 33a. '"Best pie I\'ve ever' (203..205) — Jake grinning hugely with clean hair headroom over smoking pie!
S("33a_best_pie_ever", 203, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [JAKE(face="bigHappy", faces=[(0, "bigHappy"), (12, "happyArcs")], clips=[{"clip": "sit", "at": 0}, {"clip": "shrugOut", "at": 2}], yaw=180, talk=[203, 206])],
  cam([0.0, 3.85, -0.5], [-1.3, 4.15, -4.6], push=0.08, fov=49),
  sfx=[{"type": "snap", "at": 2}])

# 33b. 'tasted!"' (206..207 + 1.0s silent hold) — Wide family laughing warmly around smoking burnt pie!
S("33b_tasted_finale", 206, "familyDiningDinner", {"pieOnTable": True}, DINING_WARM,
  [
      DAD(face="laugh", yaw=10),
      A("mom", -0.85, -4.0, yaw=4, y=0.0, face="happyArcs", clips=[{"clip": "rest", "at": 0}]),
      EMMA(face="laugh", yaw=-12),
  ],
  cam([0.0, 3.45, -2.8], [-0.3, 4.3, 6.8], push=-0.10, fov=54),
  sfx=[{"type": "bell_pop", "at": 4}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/blue-mug.wav",
    "width": 720,
    "height": 1280,
    "names": ["Emma", "Paris", "Asch"],
    "sfx": [],
    "endHoldFrames": 30,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/blue-mug/story.json")
