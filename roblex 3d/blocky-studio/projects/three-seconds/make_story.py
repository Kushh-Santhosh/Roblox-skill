"""Writes final polished story.json for 'Three Seconds' ("The 3-Second Silence" — front-facing Kitchen Island sink staging, zero backs-of-heads, zero cropped faces/headers, preserved crying/blank expressions, 9:16 <= 2.0s cuts, SFX ONLY).

Usage: .venv/bin/python projects/three-seconds/make_story.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))

PAIR = {
    "neutralTalk": "worried",
    "worried": "nervous",
    "nervous": "worried",
    "sweatNer": "nervous",
    "sweatShock": "sweatNer",
    "crying": "crying",
    "disgust": "deadpan",
    "deadpan": "blank",
    "blank": "worried",
    "smug": "blank",
    "bigHappy": "happyArcs",
    "happyArcs": "bigHappy",
    "angryFrown": "grittedAngry",
    "grittedAngry": "angryFrown",
}

DINING_EVENING = {
    "lights": {
        "hemi": {"sky": "#d2dcf0", "ground": "#7c6048", "intensity": 1.68},
        "key": {"color": "#ffdfb4", "intensity": 2.15, "from": [0.35, 0.78, 0.80], "shadow": True},
    },
    "fog": {"color": "#1f2738", "density": 0.0018},
    "post": {
        "toneMapping": "none", "exposure": 0.98,
        "bloom": {"strength": 0.18, "radius": 0.55, "threshold": 0.92},
        "ao": {"radius": 1.1, "intensity": 0.96},
        "grade": {"saturation": 1.04, "contrast": 1.06, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.99], "gamma": 1, "vignette": 0.06},
    },
}

KITCHEN_COOL = {
    "lights": {
        "hemi": {"sky": "#b4cae8", "ground": "#5a504a", "intensity": 1.56},
        "key": {"color": "#e0ecff", "intensity": 2.05, "from": [0.25, 0.75, 0.85], "shadow": True},
    },
    "fog": {"color": "#141a26", "density": 0.0020},
    "post": {
        "toneMapping": "none", "exposure": 0.96,
        "bloom": {"strength": 0.18, "radius": 0.6, "threshold": 0.90},
        "ao": {"radius": 1.1, "intensity": 0.98},
        "grade": {"saturation": 0.96, "contrast": 1.08, "lift": [0, 0, 0.01], "gain": [0.96, 1.0, 1.05], "gamma": 1, "vignette": 0.10},
    },
}

KITCHEN_WARM_FINALE = {
    "lights": {
        "hemi": {"sky": "#ffeed6", "ground": "#947456", "intensity": 1.85},
        "key": {"color": "#ffe3b0", "intensity": 2.48, "from": [0.20, 0.88, 0.75], "shadow": True},
    },
    "fog": {"color": "#efe2cc", "density": 0.0008},
    "post": {
        "toneMapping": "none", "exposure": 1.06,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.88},
        "ao": {"radius": 1.05, "intensity": 0.90},
        "grade": {"saturation": 1.12, "contrast": 1.03, "lift": [0.01, 0, 0], "gain": [1.05, 1.01, 0.95], "gamma": 1, "vignette": 0},
    },
}

MACRO_DESK = {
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
}

def cam(target, pos, push=0.12, drift=(0.0, 0.0), fov=46, shake=None, ease="smooth"):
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

def A(ch, x, z, yaw=0, face="blank", faces=None, clips=None, talk=None, look=None, prop=None, y=0.0, path=None, blink=True):
    d = {"character": ch, "pos": [x, z], "yaw": yaw}
    if not blink:
        d["blink"] = False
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

def D_N(face="blank", faces=None, talk=None, look=None, yaw=68):
    return A("narrator", -2.5, -2.2, yaw=yaw, y=1.15, face=face, faces=faces, clips=[{"clip": "sit", "at": 0}], talk=talk, look=look)

def D_E(face="blank", faces=None, talk=None, look=None, yaw=-68, blink=True):
    return A("emma", 2.5, -2.2, yaw=yaw, y=1.15, face=face, faces=faces, clips=[{"clip": "sit", "at": 0}], talk=talk, look=look, blink=blink)

def M_TOP(tx=0.0, tz=0.55, py=7.4, pz=3.2, push=0.06, fov=48):
    return cam([tx, 0.14, tz], [tx + 0.05, py, pz], push=push, fov=fov)

# 01. "I noticed my girlfriend waiting" (Wide dining two-shot w/ full margins around shoulders!)
S("01_noticed_waiting", 0, "diningRoomQuiet", {}, DINING_EVENING,
  [D_N(face="worried", talk=[0, 4], look=[0.04, 0]), D_E(face="blank", look=[-0.04, 0])],
  cam([0.0, 3.6, -2.2], [0.2, 4.4, 11.4], push=0.08, fov=54),
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "pop_soft_in", "at": 6}])

# 02. "three exact seconds before"
S("02_three_exact_seconds", 5, "audiologyMacro", {"item": "threeSecClock"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.65, py=6.4, pz=2.8, push=0.08, fov=46),
  sfx=[{"type": "clock_tick", "at": 2}, {"type": "clock_tick", "at": 16}])

# 03. "answering anything I said."
S("03_answering_anything", 9, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="blank", faces=[(0, "blank"), (18, "worried")], yaw=-20, look=[-0.04, 0])],
  cam([2.5, 3.85, -2.2], [1.4, 4.2, 3.6], push=0.08, fov=45))

# 04. "Psychologists call that the hesitation"
S("04_psychologists_call", 13, "diningRoomQuiet", {}, DINING_EVENING,
  [D_N(face="nervous", faces=[(0, "nervous"), (16, "worried")], yaw=22, look=[0.04, 0])],
  cam([-2.5, 3.85, -2.2], [-1.4, 4.2, 3.6], push=0.08, fov=45),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.2}])

# 05a. "of someone hiding"
S("05a_someone_hiding", 18, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="deadpan", yaw=-26, look=[-0.04, 0])],
  cam([2.5, 3.9, -2.2], [3.4, 4.2, 3.6], push=0.08, fov=45))

# 05b. "a huge secret."
S("05b_huge_secret", 21, "diningRoomQuiet", {}, DINING_EVENING,
  [D_N(face="worried", look=[0.04, 0]), D_E(face="deadpan", look=[-0.04, 0])],
  cam([0.0, 3.5, -2.2], [0.0, 4.3, 11.4], push=0.08, fov=54),
  sfx=[{"type": "hit", "at": 6}])

# 06. "At dinner, Emma would"
S("06_at_dinner_stare", 24, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="deadpan", faces=[(0, "deadpan"), (14, "blank")], yaw=-38, look=[-0.03, 0])],
  cam([2.5, 3.85, -2.2], [-0.8, 4.2, 3.8], push=0.08, fov=45),
  sfx=[{"type": "clock_tick", "at": 8}])

# 07a. "stare straight at me,"
S("07a_stare_straight", 28, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="blank", faces=[(0, "blank"), (18, "blank")], yaw=-16, look=[-0.02, 0], blink=False)],
  cam([2.5, 3.85, -2.2], [2.2, 4.15, 3.4], push=0.08, fov=45))

# 07b. "pause silently,"
S("07b_pause_silently", 32, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="blank", faces=[(0, "blank"), (16, "blank")], blink=False, yaw=-14, look=[-0.02, 0])],
  cam([2.5, 3.85, -2.2], [2.4, 4.15, 3.2], push=0.08, fov=44),
  sfx=[{"type": "hiss", "at": 4}])

# 08a. "then give short,"
S("08a_short_rehearsed", 34, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="smug", faces=[(0, "blank"), (10, "smug")], yaw=-22, talk=[35, 38])],
  cam([2.5, 3.85, -2.2], [3.3, 4.15, 3.6], push=0.08, fov=45),
  sfx=[{"type": "click", "at": 8}])

# 08b. "rehearsed replies."
S("08b_rehearsed_replies", 37, "diningRoomQuiet", {}, DINING_EVENING,
  [D_N(face="worried", faces=[(0, "worried"), (14, "nervous")], yaw=24, look=[0.04, 0])],
  cam([-2.5, 3.85, -2.2], [-1.3, 4.15, 3.6], push=0.08, fov=45))

# 09. "It felt like she was carefully"
S("09_carefully_filtering", 39, "diningRoomQuiet", {}, DINING_EVENING,
  [D_N(face="nervous", look=[0.04, 0]), D_E(face="blank", look=[-0.04, 0])],
  cam([0.0, 3.6, -2.2], [-0.3, 4.3, 11.4], push=0.08, fov=54))

# 10. "filtering every single word."
S("10_every_single_word", 45, "diningRoomQuiet", {}, DINING_EVENING,
  [D_E(face="deadpan", faces=[(0, "deadpan"), (16, "worried")], yaw=-18)],
  cam([2.5, 3.85, -2.2], [1.7, 4.15, 3.5], push=0.08, fov=45),
  sfx=[{"type": "riser", "at": 0, "lead": 1.4}])

# 11. "Tonight, I tested her." (Jake sneaking into kitchen behind the island toward Emma!)
S("11_tonight_tested_her", 49, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("narrator", -3.2, -4.4, yaw=82, face="angryFrown", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-3.2, -4.4]}, {"f": 26, "pos": [-1.8, -4.4]}])],
  cam([-2.2, 3.6, -4.4], [-0.4, 4.3, 3.4], push=0.14, fov=50),
  sfx=[{"type": "transition", "at": 0}])

# 12a. "While Emma stood washing dishes" (Front Kitchen Island shot: Emma FACING camera looking down washing dishes at sink!)
S("12a_washing_dishes", 53, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.0, -3.9, yaw=0, face="blank", faces=[(0, "blank"), (18, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False)],
  cam([0.0, 3.2, -2.6], [1.2, 4.1, 3.5], push=0.10, fov=50),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 12b. "at the kitchen sink," (Closer front angle over sink faucet, drying plates & silver frying pan on island edge!)
S("12b_at_kitchen_sink", 57, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.0, -3.9, yaw=6, face="blank", faces=[(0, "blank"), (20, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False)],
  cam([0.0, 3.2, -2.8], [-1.6, 4.2, 3.0], push=0.10, fov=49))

# 13. "I stepped right behind her and whispered," (Front-facing two-shot: Emma looking down at sink, Jake creeping RIGHT BEHIND her!)
S("13_stepped_behind", 62, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [
      A("emma", 0.2, -3.7, yaw=-6, face="blank", faces=[(0, "blank"), (24, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False),
      A("narrator", -1.4, -5.0, yaw=14, face="nervous", faces=[(0, "nervous"), (16, "angryFrown")], clips=[{"clip": "walk", "at": 0}],
        path=[{"f": 0, "pos": [-2.0, -5.0]}, {"f": 24, "pos": [-1.2, -4.9]}], talk=[69, 72]),
  ],
  cam([-0.4, 3.9, -4.2], [0.8, 4.3, 3.6], push=0.10, fov=48),
  sfx=[{"type": "hiss", "at": 8}])

# 14. '"Are you hiding something?"' (Tight front-3/4 two-shot: Jake whispering right behind Emma's unblinking front face!)
S("14_hiding_something", 69, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [
      A("emma", 0.4, -3.7, yaw=-8, face="blank", faces=[(0, "blank"), (24, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False),
      A("narrator", -1.1, -4.9, yaw=16, face="angryFrown", talk=[69, 72]),
  ],
  cam([-0.3, 4.0, -4.2], [-0.8, 4.2, 2.2], push=0.08, fov=46))

# 15. "Nothing. She didn't move." (Close-up right on Emma's completely blank unblinking FRONT eyes looking down at sink!)
S("15_nothing_didnt_move", 73, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.0, -3.7, yaw=0, face="blank", faces=[(0, "blank"), (24, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False)],
  cam([0.0, 4.0, -3.7], [0.4, 4.15, 0.8], push=0.07, fov=45),
  sfx=[{"type": "clock_tick", "at": 6}])

# 16a. "Furious, I pushed" (Crisp furious CU on Jake with clean top hair margin!)
S("16a_furious_pushed", 77, "kitchenTest", {"panMode": "counter", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("narrator", -1.6, -4.6, yaw=16, face="grittedAngry", faces=[(0, "angryFrown"), (10, "grittedAngry")])],
  cam([-1.6, 3.85, -4.6], [-2.2, 4.1, 0.6], push=0.07, fov=46, shake={"f0": 0, "f1": 14, "ampDeg": [0.55, 0.35]}),
  sfx=[{"type": "whoosh-2", "at": 0}])

# 16b. "a metal pan off" (Clear front view of shiny silver pan tumbling straight off left island corner onto floor!)
S("16b_metal_pan_off", 80, "kitchenTest", {"panMode": "falling", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("narrator", -1.8, -3.7, yaw=12, face="grittedAngry", clips=[{"clip": "shrugOut", "at": 0}])],
  cam([-2.5, 2.0, -1.2], [-0.4, 3.5, 3.8], push=0.10, fov=50),
  sfx=[{"type": "drop", "at": 10}])

# 17. "the counter. Crash." (Tile floor pan framed CLEANLY IN UPPER 58% above 'counter/crash' captions!)
S("17_counter_crash", 84, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.2, -3.7, yaw=0, face="blank", faces=[(0, "blank"), (24, "blank")], blink=False)],
  cam([-2.2, 0.5, 1.4], [0.4, 3.0, 5.2], push=0.08, fov=50, shake={"f0": 8, "f1": 22, "ampDeg": [0.70, 0.45]}),
  sound="hit",
  sfx=[{"type": "extra_hit", "at": 8}])

# 18. "Still, she didn't even flinch." (Front two-shot: Emma calmly facing sink, stunned Jake behind her, silver pan visible bottom-left!)
S("18_didnt_even_flinch", 87, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [
      A("emma", 0.5, -3.7, yaw=0, face="blank", faces=[(0, "blank"), (24, "blank")], clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04], blink=False),
      A("narrator", -1.5, -4.8, yaw=22, face="sweatShock"),
  ],
  cam([-0.5, 3.2, -3.6], [0.2, 4.2, 4.4], push=0.08, fov=52),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.4}])

# 19a. "Emma only spun around" (Shocked turn toward camera-left catching Jake!)
S("19a_spun_around", 92, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.2, -3.7, yaw=-65, faces=[(0, "blank"), (8, "sweatShock")], clips=[{"clip": "rest", "at": 0}], look=[-0.04, 0])],
  cam([0.2, 3.9, -3.7], [-2.8, 4.2, 1.4], push=0.08, fov=46),
  sfx=[{"type": "whoosh_quick", "at": 4}])

# 19b. "when my shadow crossed the wall." (Emma on right reacting cleanly as dark silhouette sweeps subway backsplash!)
S("19b_shadow_wall", 96, "kitchenTest", {"panMode": "floor", "drawerMode": "closed", "shadowSweep": True}, KITCHEN_COOL,
  [A("emma", 0.8, -3.7, yaw=-55, face="sweatShock", clips=[{"clip": "rest", "at": 0}], look=[-0.04, 0])],
  cam([-0.2, 4.2, -4.8], [0.4, 4.4, 4.8], push=0.08, fov=52),
  sfx=[{"type": "hit", "at": 4}])

# 20a. 'I yelled, "Why do you' (Jake glaring furiously across island!)
S("20a_i_yelled_why", 102, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("narrator", -1.4, -4.6, yaw=18, face="grittedAngry", faces=[(0, "grittedAngry"), (12, "angryFrown")], talk=[102, 111])],
  cam([-1.4, 3.85, -4.6], [-0.4, 4.1, 0.8], push=0.07, fov=46, shake={"f0": 4, "f1": 22, "ampDeg": [0.55, 0.35]}),
  sfx=[{"type": "extra_hit", "at": 4}])

# 20b. 'treat me like I\'m invisible?!"' (Generous two-shot margins keeping arms & faces inside!)
S("20b_like_im_invisible", 107, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [
      A("narrator", -1.6, -4.4, yaw=30, face="angryFrown", clips=[{"clip": "shrugOut", "at": 0}], talk=[107, 111]),
      A("emma", 1.4, -3.7, yaw=-35, face="crying", faces=[(0, "worried"), (10, "crying")]),
  ],
  cam([0.0, 3.6, -4.0], [0.2, 4.3, 6.4], push=0.08, fov=52))

# 21. "Tears suddenly poured down her face." (Tears stay ON through the entire emotional CU!)
S("21_tears_poured", 112, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 0.6, -3.7, yaw=-16, face="crying", faces=[(0, "crying"), (24, "crying")], clips=[{"clip": "rest", "at": 0}])],
  cam([0.6, 3.9, -3.7], [0.2, 4.15, 1.4], push=0.07, fov=45),
  sfx=[{"type": "drip", "at": 4}])

# 22a. "Slowly, she slid"
S("22a_slowly_slid", 118, "kitchenTest", {"panMode": "floor", "drawerMode": "closed"}, KITCHEN_COOL,
  [A("emma", 1.6, -3.8, yaw=18, face="crying", faces=[(0, "crying"), (18, "crying")], clips=[{"clip": "readLetter", "at": 0}], look=[0.04, 0.04])],
  cam([1.6, 2.6, -2.4], [2.4, 3.8, 3.2], push=0.08, fov=50))

# 22b. "an envelope out of the drawer:" (Island drawer slides forward cleanly showing printed Oakwood Audiology sheet!)
S("22b_out_of_drawer", 122, "kitchenTest", {"panMode": "floor", "drawerMode": "opening"}, KITCHEN_COOL,
  [],
  cam([2.4, 1.6, -0.4], [1.6, 3.8, 3.4], push=0.10, fov=46),
  sfx=[{"type": "click", "at": 4}, {"type": "pop_soft_in", "at": 12}])

# 23a. '"Audiology Report:' (Full crisp clinic header & borders cleanly in UPPER 58%!)
S("23a_audiology_report", 127, "audiologyMacro", {"item": "audiologyReport"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.72, py=7.9, pz=3.5, push=0.05, fov=49),
  sfx=[{"type": "ting", "at": 4}])

# 23b. '80% Hearing Loss."' (Header + 80% HEARING LOSS both stay cleanly inside margins above caption!)
S("23b_80_hearing_loss", 129, "audiologyMacro", {"item": "audiologyReport"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.70, py=7.4, pz=3.2, push=0.05, fov=48),
  sfx=[{"type": "hit", "at": 2}, {"type": "riser_fear", "at": 4, "lead": 1.2}])

# 24. "My chest went numb."
S("24_chest_went_numb", 132, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("narrator", -1.4, -3.7, yaw=18, face="sweatShock", prop="audiologyReport", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  cam([-1.4, 3.85, -3.7], [-0.4, 4.15, 2.0], push=0.07, fov=46),
  sfx=[{"type": "extra_hit", "at": 2}])

# 25a. 'She whispered, "You'
S("25a_she_whispered", 136, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("emma", 1.2, -3.7, yaw=-18, face="crying", faces=[(0, "crying"), (18, "crying")], talk=[138, 144])],
  cam([1.2, 3.9, -3.7], [0.4, 4.15, 1.6], push=0.07, fov=45))

# 25b. 'got your dream transfer next month."'
S("25b_dream_transfer", 139, "audiologyMacro", {"item": "transferLetter"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.68, py=7.4, pz=3.2, push=0.06, fov=48),
  sfx=[{"type": "bell_pop", "at": 4}])

# 26a. "I didn't want pity"
S("26a_didnt_want_pity", 145, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("emma", 1.2, -3.7, yaw=-20, face="crying", faces=[(0, "crying"), (16, "crying")], talk=[145, 152])],
  cam([1.2, 3.9, -3.7], [2.0, 4.15, 1.8], push=0.07, fov=45))

# 26b. "to ruin your future."
S("26b_ruin_your_future", 149, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [
      A("narrator", -1.6, -3.7, yaw=30, face="crying", faces=[(0, "worried"), (10, "crying")], prop="audiologyReport", clips=[{"clip": "readLetter", "at": 0}], look=[0.04, 0]),
      A("emma", 1.6, -3.7, yaw=-30, face="crying", faces=[(0, "crying"), (24, "crying")], talk=[149, 152]),
  ],
  cam([0.0, 3.6, -3.7], [0.2, 4.3, 6.6], push=0.08, fov=52))

# 27a. "Those three seconds were me"
S("27a_those_three_seconds", 153, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("emma", 1.2, -3.7, yaw=-18, face="crying", faces=[(0, "crying"), (18, "crying")], talk=[153, 162])],
  cam([1.2, 3.9, -3.7], [0.4, 4.15, 1.6], push=0.07, fov=45),
  sfx=[{"type": "drip", "at": 8}])

# 27b. 'trying to read your lips."' (Tears stay visible!)
S("27b_read_your_lips", 157, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("narrator", -1.4, -3.7, yaw=18, face="crying", faces=[(0, "crying"), (22, "crying")], look=[0.04, 0])],
  cam([-1.4, 3.9, -3.7], [-0.6, 4.15, 1.6], push=0.07, fov=45))

# 28. "Tears hit my own face."
S("28_tears_hit_face", 163, "kitchenTest", {"panMode": "floor", "drawerMode": "open"}, KITCHEN_COOL,
  [A("narrator", -1.4, -3.7, yaw=12, face="crying", faces=[(0, "crying"), (22, "crying")])],
  cam([-1.4, 3.9, -3.7], [-1.4, 4.15, 1.6], push=0.07, fov=45),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 29a. "I stepped into the"
S("29a_stepped_bright", 168, "kitchenTest", {"panMode": "floor", "drawerMode": "open", "brightPool": True}, KITCHEN_WARM_FINALE,
  [A("narrator", -1.8, -3.8, yaw=68, face="crying", faces=[(0, "crying"), (12, "worried")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-2.2, -3.8]}, {"f": 18, "pos": [-1.3, -3.8]}])],
  cam([-1.4, 3.7, -3.8], [-0.4, 4.3, 3.4], push=0.10, fov=50),
  sfx=[{"type": "ting", "at": 4}])

# 29b. "bright light so she could see clearly." (Wide golden pool framing both fully inside margins!)
S("29b_see_clearly", 172, "kitchenTest", {"panMode": "floor", "drawerMode": "open", "brightPool": True}, KITCHEN_WARM_FINALE,
  [
      A("narrator", -1.4, -3.8, yaw=60, face="worried", faces=[(0, "worried"), (14, "bigHappy")], look=[0.04, 0]),
      A("emma", 1.4, -3.8, yaw=-60, face="crying", faces=[(0, "crying"), (16, "worried")], look=[-0.04, 0]),
  ],
  cam([0.0, 3.7, -3.8], [0.0, 4.2, 6.4], push=0.08, fov=52))

# 30a. '"Read this right now.' (Clean hair headroom at top!)
S("30a_read_this_now", 179, "kitchenTest", {"panMode": "floor", "drawerMode": "open", "brightPool": True}, KITCHEN_WARM_FINALE,
  [A("narrator", -1.2, -3.8, yaw=20, face="bigHappy", faces=[(0, "worried"), (8, "bigHappy")], talk=[179, 182])],
  cam([-1.2, 3.85, -3.8], [-0.4, 4.15, 1.8], push=0.07, fov=46),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 30b. 'I\'m not leaving without you."' (+ 1.0s warm golden pullback hold!)
S("30b_not_leaving_without_you", 183, "kitchenTest", {"panMode": "floor", "drawerMode": "open", "brightPool": True}, KITCHEN_WARM_FINALE,
  [
      A("narrator", -1.4, -3.8, yaw=46, face="bigHappy", faces=[(0, "bigHappy"), (16, "happyArcs")], clips=[{"clip": "shrugOut", "at": 6}], talk=[183, 187], look=[0.04, 0]),
      A("emma", 1.4, -3.8, yaw=-46, face="crying", faces=[(0, "crying"), (12, "happyArcs")], look=[-0.04, 0]),
  ],
  cam([0.0, 3.7, -3.8], [0.0, 4.2, 6.4], push=-0.14, fov=52),
  sfx=[{"type": "snap", "at": 14}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/three-seconds.wav",
    "width": 720,
    "height": 1280,
    "names": ["Emma"],
    "sfx": [],
    "endHoldFrames": 30,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/three-seconds/story.json")
