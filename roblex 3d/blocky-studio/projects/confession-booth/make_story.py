"""Writes final polished story.json for 'Confession Booth' (9:16 720x1280, every shot <= 2.0s, centered CUs zero cropping/arm-occlusion, crisp zero-smear shake, eerie midnight-blue finale, SFX only).

Usage: .venv/bin/python projects/confession-booth/make_story.py
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))

PAIR = {
    "neutralTalk": "bigHappy",
    "worried": "nervous",
    "nervous": "worried",
    "sweatNer": "nervous",
    "sweatShock": "sweatNer",
    "crying": "worried",
    "disgust": "deadpan",
    "deadpan": "worried",
    "blank": "worried",
    "smug": "bigHappy",
    "bigHappy": "laugh",
    "laugh": "happyArcs",
    "angryFrown": "grittedAngry",
    "grittedAngry": "furiousRed",
    "furiousRed": "rageScream",
    "rageScream": "furiousRed",
}

DAY_SUN = {
    "lights": {
        "hemi": {"sky": "#eef4ff", "ground": "#7c9466", "intensity": 1.85},
        "key": {"color": "#fff5dc", "intensity": 2.55, "from": [0.45, 0.85, 0.72], "shadow": True},
    },
    "fog": {"color": "#d6ecff", "density": 0.0012},
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.20, "radius": 0.6, "threshold": 0.92},
        "ao": {"radius": 1.1, "intensity": 0.92},
        "grade": {"saturation": 1.12, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.02, 1.01, 0.98], "gamma": 1, "vignette": 0},
    },
}

CHURCH_WARM = {
    "lights": {
        "hemi": {"sky": "#ffdca8", "ground": "#5c341d", "intensity": 1.78},
        "key": {"color": "#ffe2b0", "intensity": 2.45, "from": [0.35, 0.72, 0.88], "shadow": True},
    },
    "fog": {"color": "#3d261a", "density": 0.0022},
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.20, "radius": 0.65, "threshold": 0.92},
        "ao": {"radius": 1.1, "intensity": 0.96},
        "grade": {"saturation": 1.08, "contrast": 1.05, "lift": [0, 0, 0], "gain": [1.03, 1.0, 0.96], "gamma": 1, "vignette": 0.04},
    },
}

# Genuinely eerie dark midnight-blue candlelit finale look (satisfies bright->dark arc & distinct blue atmosphere)
CHURCH_EERIE = {
    "lights": {
        "hemi": {"sky": "#527ed4", "ground": "#131726", "intensity": 1.25},
        "key": {"color": "#80acff", "intensity": 1.65, "from": [0.24, 0.60, 0.90], "shadow": True},
    },
    "fog": {"color": "#0b1326", "density": 0.0046},
    "post": {
        "toneMapping": "none", "exposure": 0.80,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.90},
        "ao": {"radius": 1.15, "intensity": 1.0},
        "grade": {"saturation": 0.94, "contrast": 1.12, "lift": [0, 0, 0.015], "gain": [0.76, 0.88, 1.22], "gamma": 1, "vignette": 0.22},
    },
}

def cam(target, pos, push=0.20, drift=(0.0, 0.0), fov=46, shake=None, ease="smooth"):
    tx, ty, tz = target
    px, py, pz = pos
    dx, dy, dz = tx - px, ty - py, tz - pz
    keys = [
        {"f": 0, "pos": [px, py, pz], "target": [tx, ty, tz], "ease": ease},
        {"u": 1, "pos": [round(px + dx * push + drift[0], 3), round(py + dy * push * 0.4 + drift[1], 3), round(pz + dz * push, 3)], "target": [tx, ty, tz], "ease": ease},
    ]
    c = {"fov": fov, "keys": keys}
    if shake:
        c["shake"] = shake if isinstance(shake, list) else [shake]
    return c

def A(ch, x, z, yaw=0, face="blank", faces=None, clips=None, talk=None, look=None, prop=None, y=0.0, path=None):
    d = {"character": ch, "pos": [x, z], "yaw": yaw}
    if y:
        d["y"] = y
    if faces:
        d["faces"] = [{"f": f, "v": v} for f, v in faces]
    else:
        d["faces"] = [{"f": 0, "v": face}]
    if clips:
        d["clips"] = clips
    if talk:
        d["talk"] = talk
    if look:
        d["look"] = look
    if prop:
        d["prop"] = prop
    if path:
        d["path"] = path
    return d

shots = []
def S(sid, cue_word, set_name, set_params, look_ov, actors, camera, sound=None, sfx=None):
    sh = {
        "id": sid,
        "cue": cue_word,
        "set": set_name,
        "setParams": set_params,
        "look": "INTERIOR_NEUTRAL",
        "lookOverrides": look_ov,
        "actors": actors,
        "camera": camera,
        "motionBlur": "off",
    }
    if sound:
        sh["sound"] = sound
    if sfx:
        sh["sfx"] = sfx
    shots.append(sh)

def B_N(face="blank", faces=None, clip="confessSit", yaw=16, talk=None, look=None):
    return A("narrator", -2.0, -0.35, yaw=yaw, y=0.90, face=face, faces=faces, clips=[{"clip": clip, "at": 0}], talk=talk, look=look)

def B_P(ch, face="blank", faces=None, clip="confessSit", yaw=-16, talk=None, look=None):
    return A(ch, 2.0, -0.35, yaw=yaw, y=0.90, face=face, faces=faces, clips=[{"clip": clip, "at": 0}], talk=talk, look=look)

# Centered single-chamber CU helpers (accounts cleanly for forward head lean, keeps full head & purple collar inside 9:16)
def cam_L(px=-2.0, py=3.95, pz=5.3, yaw=16, lean=True, ty=3.70, push=0.15, drift=(0.0, 0.0), fov=45, shake=None):
    off_x = 0.55 * math.sin(math.radians(yaw)) if lean else 0.0
    tx = round(-2.0 + off_x, 2)
    return cam([tx, ty, -0.20], [px, py, pz], push=push, drift=drift, fov=fov, shake=shake)

def cam_R(px=2.0, py=3.95, pz=5.3, yaw=-16, lean=True, ty=3.70, push=0.15, drift=(0.0, 0.0), fov=45, shake=None):
    off_x = 0.55 * math.sin(math.radians(yaw)) if lean else 0.0
    tx = round(2.0 + off_x, 2)
    return cam([tx, ty, -0.20], [px, py, pz], push=push, drift=drift, fov=fov, shake=shake)

def cam_SPLIT(pz=9.2, push=0.14, fov=50, shake=None):
    return cam([0.0, 3.65, -0.35], [0.0, 3.95, pz], push=push, fov=fov, shake=shake)

# 01. "I dressed up as a priest"
S("01_dressed_priest", 0, "churchInterior", {"boothDoor": "closed", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("narrator", 0.0, -6.5, yaw=12, face="smug", faces=[(0, "smug"), (18, "bigHappy")], clips=[{"clip": "shrugOut", "at": 8}], look=[0.02, 0.03])],
  cam([0.0, 3.6, -6.5], [1.4, 4.3, 2.8], push=0.22, fov=48),
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "pop_soft_in", "at": 8}])

# 02. "and snuck into a confession booth" (Front-3/4 angle from door side so smug sneaking face is clearly visible from frame 0!)
S("02_snuck_booth", 6, "churchInterior", {"boothDoor": "opening", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("narrator", 2.8, -3.0, yaw=76, face="smug", faces=[(0, "smug"), (14, "laugh")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [2.8, -3.0]}, {"f": 30, "pos": [6.4, -3.0]}])],
  cam([4.6, 3.6, -3.0], [7.6, 4.1, 3.2], push=0.20, fov=50),
  sfx=[{"type": "transition", "at": 4}, {"type": "click", "at": 18}])

# 03. "as a prank."
S("03_as_a_prank", 12, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="laugh", faces=[(0, "laugh"), (18, "smug")], yaw=10)],
  cam_L(yaw=10, lean=False, pz=5.4, push=0.16, fov=45),
  sfx=[{"type": "bell_pop", "at": 6}])

# 04. "Five seconds later,"
S("04_five_secs", 15, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="blank", faces=[(0, "blank"), (14, "nervous")], clip="confessLean", yaw=20, look=[0.04, 0])],
  cam_L(px=-2.0, pz=5.3, yaw=20, push=0.14, drift=(0.15, 0), fov=45),
  sfx=[{"type": "clock_tick", "at": 2}, {"type": "clock_tick", "at": 14}])

# 05a. "someone actually" (Front-3/4 aisle shot showing worried Emily walking cleanly in-frame from frame 0!)
S("05a_someone_actually", 18, "churchInterior", {"boothDoor": "open", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("emily", 2.8, -3.0, yaw=76, face="worried", faces=[(0, "worried"), (14, "blank")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [2.8, -3.0]}, {"f": 24, "pos": [5.0, -3.0]}])],
  cam([3.8, 3.6, -3.0], [6.6, 4.1, 3.8], push=0.18, fov=50),
  sfx=[{"type": "whoosh-1", "at": 0}])

# 05b. "walked in." (Door closes cleanly behind Emily!)
S("05b_walked_in", 20, "churchInterior", {"boothDoor": "slamming", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("emily", 5.0, -3.0, yaw=82, face="worried", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [4.8, -3.0]}, {"f": 22, "pos": [6.8, -3.0]}])],
  cam([5.8, 3.6, -3.0], [5.4, 4.2, 4.2], push=0.20, fov=48),
  sfx=[{"type": "click", "at": 16}, {"type": "drop", "at": 18}])

# 06. "I froze when I realized"
S("06_i_froze", 22, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatShock", clip="confessLean", yaw=22, look=[0.04, 0])],
  cam_L(px=-2.2, pz=5.2, yaw=22, push=0.15, fov=44),
  sfx=[{"type": "hit", "at": 4}])

# 07. "it was my girlfriend, Emily." (Sunny park flashback w/ floating pink hearts!)
S("07_girlfriend_emily", 27, "parkDate", {}, DAY_SUN,
  [
      A("narrator", -1.15, -2.5, yaw=12, face="bigHappy", faces=[(0, "bigHappy"), (16, "laugh")], clips=[{"clip": "rest", "at": 0}], look=[0.04, 0]),
      A("emily", 1.15, -2.5, yaw=-14, face="happyArcs", faces=[(0, "happyArcs"), (16, "laugh")], clips=[{"clip": "rest", "at": 0}], look=[-0.04, 0]),
  ],
  cam([0.0, 3.9, -2.5], [0.0, 4.2, 7.6], push=0.16, fov=52),
  sfx=[{"type": "pop", "at": 4}, {"type": "ting", "at": 12}])

# 08. "I panicked and whispered,"
S("08_panicked_whisper", 32, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatNer", faces=[(0, "sweatNer"), (18, "sweatShock")], clip="confessLean", yaw=24)],
  cam_L(px=-1.3, pz=5.3, yaw=24, push=0.15, fov=45),
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 09. '"Go ahead, my child.'
S("09_go_ahead_child", 36, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="sweatNer", clip="confessLean", yaw=28, talk=[36, 42]),
      B_P("emily", face="worried", clip="confessSit", yaw=-22),
  ],
  cam_SPLIT(pz=8.8, push=0.16),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 10. 'God is listening."' (Centered angled CU, grille edge on right, ZERO clipping!)
S("10_god_listening", 40, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatNer", clip="confessLean", yaw=24, talk=[40, 42])],
  cam_L(px=-1.0, pz=5.3, yaw=24, push=0.15, fov=45))

# 11. 'She sighed, "I'
S("11_she_sighed", 43, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("emily", face="crying", faces=[(0, "crying"), (14, "worried")], clip="confessSit", yaw=-14, talk=[45, 57])],
  cam_R(px=2.2, pz=5.2, yaw=-14, lean=False, push=0.14, drift=(-0.15, 0), fov=45),
  sfx=[{"type": "drip", "at": 6}])

# 12. "don't love my boyfriend anymore."
S("12_dont_love_bf", 46, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("emily", face="worried", faces=[(0, "worried"), (18, "crying")], clip="confessLean", yaw=-24, talk=[46, 50])],
  cam_R(px=1.0, pz=5.3, yaw=-24, push=0.16, fov=45),
  sfx=[{"type": "extra_hit", "at": 12}])

# 13a. "I've been cheating on him"
S("13a_cheating_on_him", 51, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="blank", faces=[(0, "blank"), (14, "sweatShock")], clip="confessSit", yaw=18),
      B_P("emily", face="crying", clip="confessLean", yaw=-26, talk=[51, 57]),
  ],
  cam_SPLIT(pz=8.7, push=0.16),
  sfx=[{"type": "riser_fear", "at": 2, "lead": 1.1}])

# 13b. 'every weekend."'
S("13b_every_weekend", 56, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("emily", face="worried", faces=[(0, "worried"), (16, "crying")], clip="confessLean", yaw=-18, talk=[56, 57])],
  cam_R(px=1.4, pz=5.2, yaw=-18, push=0.15, fov=44),
  sfx=[{"type": "extra_hit", "at": 8}])

# 14. "What?!" (Crisp shake [0.65, 0.45], zero smear blur!)
S("14_what_shock", 58, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatShock", clip="confessLean", yaw=14, talk=[58, 58])],
  cam_L(px=-2.0, pz=5.1, yaw=14, push=0.18, fov=44, shake={"f0": 0, "f1": 16, "ampDeg": [0.65, 0.45], "decay": 0.85}),
  sound="hit",
  sfx=[{"type": "extra_hit", "at": 0}])

# 15a. "I took a deep breath"
S("15_deep_breath", 59, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="angryFrown", faces=[(0, "angryFrown"), (16, "grittedAngry")], clip="confessSit", yaw=14)],
  cam_L(px=-2.3, pz=5.2, yaw=14, lean=False, push=0.14, drift=(0.18, 0), fov=45),
  sfx=[{"type": "riser", "at": 0, "lead": 1.0}])

# 15b. "and said," (Face turns crimson RED!)
S("16_and_said", 64, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="grittedAngry", faces=[(0, "grittedAngry"), (10, "furiousRed")], clip="confessLean", yaw=16)],
  cam_L(px=-2.0, pz=5.1, yaw=16, push=0.18, fov=44),
  sfx=[{"type": "fire", "at": 8}])

# 16a. '"God is very'
S("17_god_very", 66, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="furiousRed", clip="confessLean", yaw=28, talk=[66, 69]),
      B_P("emily", face="crying", clip="confessSit", yaw=-16),
  ],
  cam_SPLIT(pz=8.7, push=0.16),
  sfx=[{"type": "whoosh-2", "at": 0}])

# 16b. 'disappointed in you.'
S("18_disappointed", 69, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="furiousRed", faces=[(0, "furiousRed"), (18, "rageScream")], clip="confessLean", yaw=20, talk=[69, 71])],
  cam_L(px=-1.4, py=3.75, pz=5.1, yaw=20, push=0.16, fov=44, shake={"f0": 4, "f1": 22, "ampDeg": [0.65, 0.45]}))

# 17. 'Repent immediately, and leave!"' (Crimson rage scream, crisp & legible!)
S("19_repent_leave", 72, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="rageScream", clip="confessLean", yaw=14, talk=[72, 75])],
  cam_L(px=-2.0, pz=5.0, yaw=14, push=0.16, fov=43, shake={"f0": 0, "f1": 30, "ampDeg": [0.75, 0.50], "decay": 0.90}),
  sfx=[{"type": "hit", "at": 2}, {"type": "thunder", "at": 10}])

# 18a. "She ran"
S("20_emily_bursts_out", 76, "churchInterior", {"boothDoor": "open", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("emily", 7.0, -3.0, yaw=-95, face="crying", clips=[{"clip": "runLeaning", "at": 0}],
     path=[{"f": 0, "pos": [7.0, -3.0]}, {"f": 30, "pos": [0.4, -1.0]}])],
  cam([2.8, 3.4, -2.0], [-4.5, 4.4, 6.2], push=0.22, fov=48),
  sfx=[{"type": "whoosh-3", "at": 0}, {"type": "click", "at": 4}])

# 18b. "out crying." (Emily running down crimson aisle toward sunlit open doors — zero glare washout!)
S("21_emily_runs_exit", 78, "churchInterior", {"boothDoor": "open", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("emily", 0.0, 1.0, yaw=0, face="crying", clips=[{"clip": "runLeaning", "at": 0}],
     path=[{"f": 0, "pos": [0.0, 0.5]}, {"f": 34, "pos": [0.0, 15.5]}])],
  cam([0.0, 3.5, 9.0], [1.8, 4.6, -4.5], push=0.22, fov=48),
  sfx=[{"type": "drip", "at": 6}, {"type": "transition", "at": 20}])

# 19. "Next, my own dad stepped in." (Dad cleanly inside frame from frame 0!)
S("22_next_dad_in", 80, "churchInterior", {"boothDoor": "opening", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("dad", 3.0, -3.0, yaw=76, face="blank", faces=[(0, "blank"), (18, "worried")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [3.0, -3.0]}, {"f": 36, "pos": [6.6, -3.0]}])],
  cam([4.6, 3.6, -3.0], [7.2, 4.1, 4.0], push=0.20, fov=50),
  sfx=[{"type": "pop_soft_in", "at": 4}, {"type": "click", "at": 24}])

# 20. "I disguised my voice and whispered,"
S("23_disguised_voice", 86, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatNer", faces=[(0, "sweatNer"), (18, "nervous")], clip="confessLean", yaw=22, talk=[92, 94])],
  cam_L(px=-1.3, pz=5.3, yaw=22, push=0.15, fov=45),
  sfx=[{"type": "whoosh_quick", "at": 2}])

# 21. '"Go ahead, brother."'
S("24_go_ahead_brother", 92, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="nervous", clip="confessLean", yaw=26, talk=[92, 94]),
      B_P("dad", face="blank", faces=[(0, "blank"), (14, "worried")], clip="confessSit", yaw=-20),
  ],
  cam_SPLIT(pz=8.7, push=0.16),
  sfx=[{"type": "click", "at": 6}])

# 22. 'He said, "I\'ve been hiding a huge' (Clean centered Dad face, hands lowered!)
S("25_hiding_secret", 95, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("dad", face="worried", faces=[(0, "worried"), (16, "nervous")], clip="confessLean", yaw=-16, talk=[97, 105])],
  cam_R(px=2.2, pz=5.3, yaw=-16, push=0.15, drift=(-0.15, 0), fov=45),
  sfx=[{"type": "riser_fear", "at": 6, "lead": 1.0}])

# 23. 'secret from my family."' (Centered Dad face toward screen — ZERO left-edge clip!)
S("26_from_family", 102, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("dad", face="nervous", clip="confessLean", yaw=-22, talk=[102, 105])],
  cam_R(px=1.1, pz=5.3, yaw=-22, push=0.15, fov=45))

# 24a. "I asked," (Centered Narrator face — ZERO right-edge clip!)
S("27_i_asked", 106, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="blank", faces=[(0, "blank"), (10, "nervous")], clip="confessLean", yaw=18, talk=[108, 109])],
  cam_L(px=-2.2, pz=5.3, yaw=18, push=0.15, fov=45))

# 24b. '"What secret?"'
S("28_what_secret", 108, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="nervous", clip="confessLean", yaw=24, talk=[108, 109])],
  cam_L(px=-1.1, pz=5.3, yaw=24, push=0.15, fov=45),
  sfx=[{"type": "extra_click", "at": 4}])

# 25. "He whispered," (Cleanly centered face, ZERO arm occlusion!)
S("29_he_whispered", 110, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("dad", face="worried", clip="confessLean", yaw=-20)],
  cam_R(px=1.6, pz=5.3, yaw=-20, push=0.15, fov=45),
  sfx=[{"type": "riser", "at": 0, "lead": 1.0}])

# 26. '"My son isn\'t actually mine.' (Centered Dad face — ZERO edge clip!)
S("30_son_not_mine", 112, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_P("dad", face="worried", faces=[(0, "worried"), (14, "nervous")], clip="confessLean", yaw=-16, talk=[112, 116])],
  cam_R(px=2.0, pz=5.2, yaw=-16, push=0.15, drift=(-0.15, 0), fov=45),
  sfx=[{"type": "hit", "at": 12}])

# 27. "He's adopted, and he still"
S("31_adopted_still", 117, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="blank", faces=[(0, "blank"), (14, "sweatShock")], clip="confessSit", yaw=16),
      B_P("dad", face="worried", clip="confessLean", yaw=-24, talk=[117, 123]),
  ],
  cam_SPLIT(pz=8.7, push=0.16),
  sfx=[{"type": "extra_hit", "at": 8}])

# 28. 'doesn\'t know."'
S("32_doesnt_know", 122, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="sweatShock", clip="confessSit", yaw=10)],
  cam_L(px=-2.0, pz=5.1, yaw=10, lean=False, push=0.18, fov=44, shake={"f0": 2, "f1": 16, "ampDeg": [0.65, 0.45]}),
  sfx=[{"type": "hit", "at": 2}])

# 29a. "My blood ran" (Dark chilling blue shift!)
S("33_blood_ran", 124, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_N(face="sweatShock", faces=[(0, "sweatShock"), (14, "sweatNer")], clip="confessSit", yaw=8)],
  cam_L(px=-2.1, pz=5.1, yaw=8, lean=False, push=0.16, drift=(0.15, 0), fov=44),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.1}])

# 29b. "cold."
S("34_cold", 126, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_N(face="sweatShock", faces=[(0, "sweatShock"), (18, "grittedAngry")], clip="confessSit", yaw=10)],
  cam_L(px=-2.0, pz=4.9, yaw=10, lean=False, push=0.16, fov=43),
  sfx=[{"type": "hiss", "at": 6}])

# 30. "I shouted," (SNAP turn crimson RED — sharp crisp reaction!)
S("35_i_shouted", 128, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="furiousRed", faces=[(0, "furiousRed"), (10, "rageScream")], clip="confessLean", yaw=16)],
  cam_L(px=-1.7, py=3.75, pz=5.0, yaw=16, push=0.18, fov=43, shake={"f0": 0, "f1": 18, "ampDeg": [0.65, 0.45]}),
  sfx=[{"type": "fire", "at": 0}])

# 31. '"God will never forgive you!'
S("36_god_never_forgive", 130, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="rageScream", clip="confessLean", yaw=28, talk=[130, 134]),
      B_P("dad", face="sweatShock", clip="confessSit", yaw=-18),
  ],
  cam_SPLIT(pz=8.7, push=0.16, shake={"f0": 0, "f1": 30, "ampDeg": [0.65, 0.45], "decay": 0.9}),
  sfx=[{"type": "hit", "at": 2}, {"type": "thunder", "at": 12}])

# 32a. "A meteor is hitting your" (Full fiery meteor + flame tail comfortably inside sky!)
S("37_meteor_house", 135, "meteorHouse", {}, DAY_SUN,
  [],
  cam([-0.5, 10.6, -10.5], [2.8, 4.4, 25.5], push=0.14, fov=58),
  sfx=[{"type": "fire", "at": 0}, {"type": "whoosh-2", "at": 2}])

# 32b. "house tomorrow!"
S("38_house_tomorrow", 140, "meteorHouse", {}, DAY_SUN,
  [],
  cam([-1.0, 10.2, -10.5], [-3.8, 4.2, 23.0], push=0.16, fov=56, shake={"f0": 6, "f1": 24, "ampDeg": [0.65, 0.45]}),
  sfx=[{"type": "thunder", "at": 0}, {"type": "extra_hit", "at": 12}])

# 33. 'Get out!"' (Dad scrambling forward inward from booth chamber — full panicked face & body clearly visible!)
S("39_dad_get_out", 142, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="rageScream", clip="confessLean", yaw=28, talk=[142, 143]),
      A("dad", 1.9, -0.35, yaw=-14, y=0.65, face="sweatShock", clips=[{"clip": "runLeaning", "at": 0}],
        path=[{"f": 0, "pos": [1.9, -0.35]}, {"f": 18, "pos": [1.4, 1.5]}]),
  ],
  cam_SPLIT(pz=10.6, push=0.14, shake={"f0": 0, "f1": 14, "ampDeg": [0.60, 0.40]}),
  sfx=[{"type": "hit", "at": 0}, {"type": "drop", "at": 14}])

# 34. "A minute later, a real priest"
S("40_real_priest_enters", 144, "churchInterior", {"boothDoor": "closed", "frontDoorsOpen": True}, CHURCH_WARM,
  [A("father", 0.0, 14.5, yaw=180, face="blank", faces=[(0, "blank"), (18, "worried")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.0, 15.0]}, {"f": 36, "pos": [0.0, 8.0]}])],
  cam([0.0, 4.0, 12.0], [0.0, 4.3, -2.5], push=0.20, fov=48),
  sfx=[{"type": "transition", "at": 0}, {"type": "click", "at": 14}])

# 35. "stepped into the other side."
S("41_stepped_other_side", 150, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [
      B_N(face="blank", clip="confessSit", yaw=16),
      B_P("father", face="blank", faces=[(0, "blank"), (18, "worried")], clip="confessSit", yaw=-16),
  ],
  cam_SPLIT(pz=8.7, push=0.14),
  sfx=[{"type": "pop_soft_in", "at": 6}])

# 36. "Confused, I asked,"
S("42_confused_asked", 155, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="blank", faces=[(0, "blank"), (14, "nervous")], clip="confessSit", yaw=20, look=[0.04, 0.03])],
  cam_L(px=-2.2, pz=5.2, yaw=20, lean=False, push=0.14, drift=(0.15, 0), fov=45))

# 37a. '"Father, what could you'
S("43_father_could_you", 158, "confessionBooth", {"eerie": False}, CHURCH_WARM,
  [B_N(face="nervous", clip="confessLean", yaw=24, talk=[158, 165])],
  cam_L(px=-1.2, pz=5.3, yaw=24, push=0.15, fov=45))

# 37b. 'possibly have to confess?"' (Cool dark eerie blue atmosphere creeps in!)
S("44_possibly_confess", 162, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [
      B_N(face="nervous", clip="confessLean", yaw=28, talk=[162, 165]),
      B_P("father", face="worried", clip="confessSit", yaw=-22),
  ],
  cam_SPLIT(pz=8.7, push=0.14),
  sfx=[{"type": "riser_fear", "at": 4, "lead": 1.3}])

# 38. "He sighed,"
S("45_he_sighed", 166, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_P("father", face="worried", faces=[(0, "worried"), (16, "deadpan")], clip="confessSit", yaw=-16)],
  cam_R(px=2.2, pz=5.2, yaw=-16, lean=False, push=0.14, drift=(-0.15, 0), fov=45),
  sfx=[{"type": "hiss", "at": 4}])

# 39a. '"I miss my old friend'
S("46_miss_friend", 168, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_P("father", face="worried", clip="confessLean", yaw=-22, talk=[168, 173])],
  cam_R(px=1.2, pz=5.3, yaw=-22, push=0.15, fov=45))

# 39b. 'Jake."'
S("47_jake_freeze", 173, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_N(face="sweatShock", faces=[(0, "sweatShock"), (12, "sweatNer")], clip="confessSit", yaw=14)],
  cam_L(px=-2.0, pz=5.1, yaw=14, lean=False, push=0.16, fov=44),
  sfx=[{"type": "hit", "at": 2}])

# 40. "He died five years ago"
S("48_died_five_years", 174, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_P("father", face="worried", faces=[(0, "worried"), (14, "deadpan")], clip="confessLean", yaw=-24, talk=[174, 180])],
  cam_R(px=1.1, pz=5.3, yaw=-24, push=0.15, fov=45),
  sfx=[{"type": "extra_hit", "at": 10}])

# 41. 'dressed just like that."' (Framing narrator's purple stole & gold priest cross!)
S("49_dressed_like_that", 179, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_N(face="sweatShock", clip="confessSit", yaw=12)],
  cam_L(px=-2.0, py=3.5, pz=5.2, yaw=12, lean=False, ty=3.2, push=0.15, fov=45),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.3}])

# 42. "My heart stopped."
S("50_heart_stopped", 183, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_N(face="sweatShock", clip="confessSit", yaw=6)],
  cam_L(px=-2.0, pz=5.0, yaw=6, lean=False, push=0.16, fov=44, shake={"f0": 0, "f1": 18, "ampDeg": [0.60, 0.40], "decay": 0.9}),
  sound="hit",
  sfx=[{"type": "hit", "at": 0}])

# 43. "Then he whispered through the screen,"
S("51_whispered_screen", 186, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_P("father", face="deadpan", faces=[(0, "deadpan"), (16, "smug")], clip="confessLean", yaw=-24)],
  cam_R(px=1.1, pz=5.3, yaw=-24, push=0.15, fov=45),
  sfx=[{"type": "hiss", "at": 6}])

# 44. '"Anyway, I think it\'s time'
S("52_anyway_time", 192, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [
      B_N(face="sweatShock", clip="confessSit", yaw=20),
      B_P("father", face="deadpan", faces=[(0, "deadpan"), (16, "smug")], clip="confessLean", yaw=-26, talk=[192, 201]),
  ],
  cam_SPLIT(pz=8.7, push=0.15),
  sfx=[{"type": "clock_tick", "at": 4}])

# 45a. "you left this booth,"
S("53_left_this_booth", 197, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [B_P("father", face="deadpan", faces=[(0, "deadpan"), (16, "smug")], clip="confessLean", yaw=-16, talk=[197, 201])],
  cam_R(px=2.0, pz=5.1, yaw=-16, push=0.15, fov=44))

# 45b. 'Jake."' (+ 1.0s chilling pullback hold)
S("54_jake_ending", 201, "confessionBooth", {"eerie": True}, CHURCH_EERIE,
  [
      B_N(face="sweatShock", clip="confessSit", yaw=14),
      B_P("father", face="smug", faces=[(0, "smug"), (14, "deadpan")], clip="confessLean", yaw=-20, talk=[201, 201]),
  ],
  cam_SPLIT(pz=8.8, push=-0.14),
  sfx=[{"type": "hit", "at": 2}, {"type": "snap", "at": 16}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/confession-booth.wav",
    "width": 720,
    "height": 1280,
    "names": ["Emily", "Jake", "Father", "God"],
    "sfx": [],
    "endHoldFrames": 30,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/confession-booth/story.json")
