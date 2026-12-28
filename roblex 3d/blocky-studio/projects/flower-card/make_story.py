"""Writes polished story.json for 'Flower Card' (9:16 720x1280, every shot <= 2.0s, zero head-top clipping, zero caption overlap on macro cards, crisp zero-smear reaction shots, SFX only).

Usage: .venv/bin/python projects/flower-card/make_story.py
"""
import json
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
    "deadpan": "smug",
    "blank": "worried",
    "smug": "bigHappy",
    "bigHappy": "laugh",
    "laugh": "happyArcs",
    "angryFrown": "grittedAngry",
    "grittedAngry": "angryFrown",
}

SHOP_SUNNY = {
    "lights": {
        "hemi": {"sky": "#fff8ee", "ground": "#a88f75", "intensity": 1.88},
        "key": {"color": "#fff2dc", "intensity": 2.45, "from": [0.42, 0.82, 0.78], "shadow": True},
    },
    "fog": {"color": "#f5ede2", "density": 0.0009},
    "post": {
        "toneMapping": "none", "exposure": 1.05,
        "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.94},
        "ao": {"radius": 1.05, "intensity": 0.92},
        "grade": {"saturation": 1.12, "contrast": 1.03, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.98], "gamma": 1, "vignette": 0},
    },
}

ROOM_SUNNY = {
    "lights": {
        "hemi": {"sky": "#eef4fc", "ground": "#9e856d", "intensity": 1.86},
        "key": {"color": "#fff5e2", "intensity": 2.42, "from": [0.45, 0.80, 0.74], "shadow": True},
    },
    "fog": {"color": "#ebe3d8", "density": 0.0008},
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.16, "radius": 0.55, "threshold": 0.94},
        "ao": {"radius": 1.08, "intensity": 0.92},
        "grade": {"saturation": 1.08, "contrast": 1.03, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.98], "gamma": 1, "vignette": 0},
    },
}

MACRO_DESK = {
    "lights": {
        "hemi": {"sky": "#fff8f0", "ground": "#b5987c", "intensity": 1.92},
        "key": {"color": "#fff6e6", "intensity": 2.25, "from": [0.30, 0.88, 0.60], "shadow": True},
    },
    "fog": {"color": "#efe7dc", "density": 0.0004},
    "post": {
        "toneMapping": "none", "exposure": 1.03,
        "bloom": {"strength": 0.12, "radius": 0.5, "threshold": 0.96},
        "ao": {"radius": 1.0, "intensity": 0.88},
        "grade": {"saturation": 1.10, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.98], "gamma": 1, "vignette": 0},
    },
}

def cam(target, pos, push=0.18, drift=(0.0, 0.0), fov=46, shake=None, ease="smooth"):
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

def A(ch, x, z, yaw=0, face="blank", faces=None, clips=None, talk=None, look=None, prop=None, propColor=None, y=0.0, path=None):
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
    if propColor:
        d["propColor"] = propColor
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

# Overhead macro card framing cleanly in UPPER 58% above the 71% caption baseline!
def M_TOP(tx=0.0, tz=0.65, py=6.8, pz=3.1, push=0.14, drift=(0.0, 0.0), fov=48):
    return cam([tx, 0.14, tz], [tx + 0.05, py, pz], push=push, drift=drift, fov=fov)

# Single-character living room close-up helper with comfortable full-head headroom (`pz >= 4.2`)
def L_CU(x, z=-2.2, px=None, pz=4.3, ty=3.85, push=0.14, drift=(0.0, 0.0), fov=45, shake=None):
    return cam([x, ty, z], [px if px is not None else x, 4.25, pz], push=push, drift=drift, fov=fov, shake=shake)

# 01. "I accidentally sent my girlfriend" (Planner on table, ONE hero bouquet held cleanly by stunned Emma!)
S("01_hook_living_room", 0, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.9, -2.5, yaw=20, face="sweatShock", faces=[(0, "sweatShock"), (14, "nervous")], clips=[{"clip": "shrugOut", "at": 4}], look=[0.04, 0]),
      A("emma", 1.8, -2.6, yaw=-18, face="angryFrown", faces=[(0, "angryFrown"), (16, "deadpan")], prop="bouquet", clips=[{"clip": "readLetter", "at": 0}], look=[-0.04, 0]),
  ],
  cam([-0.1, 3.6, -2.5], [0.2, 4.4, 7.8], push=0.18, fov=50),
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "pop_soft_in", "at": 6}])

# 02. "flowers with another girl's" (Macro roses + card cleanly above caption)
S("02_olivia_card_intro", 5, "cardMacroDesk", {"item": "oliviaCard"}, MACRO_DESK,
  [],
  M_TOP(tx=0.10, tz=0.65, py=6.8, pz=3.1, push=0.14, fov=48),
  sfx=[{"type": "click", "at": 4}])

# 03. "name on the card." (Clean margins keeping entire card including 'tonight.' inside 9:16!)
S("03_name_on_card", 9, "cardMacroDesk", {"item": "oliviaCard"}, MACRO_DESK,
  [],
  M_TOP(tx=0.10, tz=0.65, py=6.3, pz=2.8, push=0.12, fov=47),
  sfx=[{"type": "hit", "at": 4}])

# 04. "I had ordered a huge" (Flower Shop: clean 3/4 wide showing Florist, bouquet, tablet AND uncropped Jake on right!)
S("04_ordered_flower_shop", 13, "flowerShop", {}, SHOP_SUNNY,
  [
      A("florist", -1.5, -4.6, yaw=14, face="bigHappy", faces=[(0, "bigHappy"), (16, "happyArcs")], clips=[{"clip": "rest", "at": 0}]),
      A("narrator", 2.4, -1.6, yaw=-72, face="smug", faces=[(0, "smug"), (14, "bigHappy")], clips=[{"clip": "rest", "at": 0}]),
  ],
  cam([0.2, 3.6, -2.8], [-1.2, 4.4, 7.2], push=0.14, fov=54),
  sfx=[{"type": "transition", "at": 0}, {"type": "pop", "at": 8}])

# 05. "bouquet for my girlfriend Emma." (Clear counter showcase: Florist, bouquet, & OLIVIA tablet completely unobstructed above captions!)
S("05_bouquet_counter", 18, "flowerShop", {}, SHOP_SUNNY,
  [
      A("florist", -1.5, -4.6, yaw=12, face="happyArcs", clips=[{"clip": "rest", "at": 0}]),
      A("narrator", 2.8, -1.8, yaw=-85, face="bigHappy", clips=[{"clip": "rest", "at": 0}]),
  ],
  cam([-0.7, 3.1, -2.5], [0.2, 4.1, 4.8], push=0.14, fov=52),
  sfx=[{"type": "bell_pop", "at": 6}])

# 06. "When the flowers arrived," (Wide foyer shot: Emma fully inside frame turning toward Courier delivering bouquet!)
S("06_flowers_arrived", 23, "coupleLivingRoom", {"tableMode": "planner", "door": "opening"}, ROOM_SUNNY,
  [
      A("courier", 7.8, -9.2, yaw=-35, face="bigHappy", prop="bouquet", clips=[{"clip": "walk", "at": 0}],
        path=[{"f": 0, "pos": [8.4, -9.8]}, {"f": 28, "pos": [6.0, -5.8]}]),
      A("emma", 3.4, -4.4, yaw=115, face="bigHappy", faces=[(0, "bigHappy"), (16, "laugh")], clips=[{"clip": "rest", "at": 0}], look=[0.04, 0]),
  ],
  cam([5.2, 3.6, -6.4], [1.2, 4.6, 5.8], push=0.16, fov=54),
  sfx=[{"type": "pop_soft_in", "at": 4}, {"type": "click", "at": 14}])

# 07. "the card said," (Emma reading white floral card in hand, full head framed cleanly)
S("07_the_card_said", 27, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-16, face="blank", faces=[(0, "blank"), (14, "worried")], prop="flowerCard", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  L_CU(1.4, px=-0.2, pz=4.4, ty=3.75, push=0.16, fov=45),
  sfx=[{"type": "click", "at": 6}])

# 08. '"To my beautiful Olivia.'
S("08_to_beautiful_olivia", 30, "cardMacroDesk", {"item": "oliviaCard"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.65, py=6.8, pz=3.1, push=0.14, fov=48),
  sfx=[{"type": "ting", "at": 4}])

# 09. "I can't wait to see you tonight." (Full horizontal card cleanly framed without clipping 'tonight.')
S("09_see_you_tonight", 34, "cardMacroDesk", {"item": "oliviaCard"}, MACRO_DESK,
  [],
  M_TOP(tx=0.10, tz=0.65, py=6.4, pz=2.9, push=0.12, fov=47),
  sfx=[{"type": "clock_tick", "at": 6}])

# 10. 'Love, Jake."'
S("10_love_jake", 41, "cardMacroDesk", {"item": "oliviaCard"}, MACRO_DESK,
  [],
  M_TOP(tx=0.10, tz=0.72, py=6.1, pz=2.8, push=0.12, fov=46),
  sfx=[{"type": "drop", "at": 4}])

# 11. "Emma read it twice,"
S("11_read_it_twice", 43, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-18, face="worried", faces=[(0, "worried"), (14, "angryFrown")], prop="flowerCard", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  L_CU(1.4, px=2.4, pz=4.3, ty=3.85, push=0.14, fov=44),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.2}])

# 12. "and slowly stared at me."
S("12_slowly_stared", 47, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-26, face="deadpan", faces=[(0, "deadpan"), (18, "angryFrown")], look=[-0.04, 0])],
  L_CU(1.4, px=-0.4, pz=4.2, ty=3.9, push=0.16, fov=43),
  sfx=[{"type": "hiss", "at": 4}])

# 13. "I immediately panicked and yelled,"
S("13_panicked_yelled", 52, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=18, face="sweatShock", clips=[{"clip": "shrugOut", "at": 0}], talk=[57, 64])],
  L_CU(-1.4, px=-1.0, pz=4.3, ty=3.85, push=0.16, fov=45, shake={"f0": 4, "f1": 24, "ampDeg": [0.60, 0.40]}),
  sfx=[{"type": "hit", "at": 2}, {"type": "whoosh-2", "at": 6}])

# 14. '"Babe, I swear I'
S("14_babe_i_swear", 57, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.8, -2.4, yaw=24, face="sweatNer", clips=[{"clip": "shrugOut", "at": 0}], talk=[57, 64]),
      A("emma", 1.8, -2.4, yaw=-24, face="deadpan", look=[-0.04, 0]),
  ],
  cam([0.0, 3.6, -2.1], [0.0, 4.2, 7.6], push=0.16, fov=49))

# 15. "don't know any Olivia!"
S("15_dont_know_olivia", 61, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=20, face="sweatShock", clips=[{"clip": "shrugOut", "at": 0}], talk=[61, 64])],
  L_CU(-1.4, px=0.4, pz=4.6, ty=3.85, push=0.16, fov=45, shake={"f0": 0, "f1": 18, "ampDeg": [0.55, 0.35]}),
  sfx=[{"type": "extra_hit", "at": 6}])

# 16a. "The flower shop must have"
S("16a_flower_shop_excuse", 65, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.8, -2.4, yaw=22, face="sweatNer", talk=[65, 73]),
      A("emma", 1.8, -2.4, yaw=-22, face="deadpan", faces=[(0, "deadpan"), (14, "smug")], look=[-0.04, 0]),
  ],
  cam([0.0, 3.6, -2.3], [0.5, 4.2, 7.4], push=0.15, fov=49))

# 16b. 'mixed up the cards!"'
S("16b_mixed_up_cards", 70, "flowerShop", {}, SHOP_SUNNY,
  [A("florist", 0.0, -4.4, yaw=0, face="worried", faces=[(0, "worried"), (12, "blank")], clips=[{"clip": "shrugOut", "at": 0}])],
  cam([0.0, 3.4, -3.5], [1.4, 4.2, 4.0], push=0.16, fov=48),
  sfx=[{"type": "whoosh_quick", "at": 0}, {"type": "bell_pop", "at": 6}])

# 17. "But instead of screaming,"
S("17_instead_of_screaming", 74, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-16, face="deadpan", faces=[(0, "deadpan"), (14, "smug")], look=[-0.03, 0])],
  L_CU(1.4, px=0.8, pz=4.2, ty=3.9, push=0.16, fov=43),
  sfx=[{"type": "pop_soft_in", "at": 8}])

# 18. "Emma suddenly burst out laughing."
S("18_burst_out_laughing", 78, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-10, face="laugh", faces=[(0, "laugh"), (18, "bigHappy")], clips=[{"clip": "shrugOut", "at": 4}])],
  L_CU(1.4, px=2.2, pz=4.4, ty=3.85, push=0.16, fov=45),
  sfx=[{"type": "pop", "at": 4}])

# 19. "She grabbed her phone and yelled,"
S("19_grabbed_phone", 83, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=18, face="bigHappy", clips=[{"clip": "holdPhone", "at": 4}], prop="phone", talk=[89, 94])],
  L_CU(1.4, px=3.4, pz=4.4, ty=3.85, push=0.16, fov=45),
  sfx=[{"type": "click", "at": 4}])

# 20a. '"Oh my God,' (Emma holds cyan phone at chest level 'readLetter' so eyes & laughing mouth stay 100% clear!)
S("20a_oh_my_god", 89, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.9, -2.4, yaw=22, face="blank", faces=[(0, "blank"), (14, "nervous")], look=[0.04, 0]),
      A("emma", 1.8, -2.2, yaw=-20, face="laugh", clips=[{"clip": "readLetter", "at": 0}], prop="phone", talk=[89, 94]),
  ],
  cam([0.0, 3.6, -2.3], [-0.4, 4.2, 7.6], push=0.16, fov=49),
  sfx=[{"type": "bell_pop", "at": 4}])

# 20b. 'it finally happened!"'
S("20b_finally_happened", 92, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-12, face="laugh", faces=[(0, "laugh"), (16, "happyArcs")], clips=[{"clip": "holdPhone", "at": 0}], prop="phone", talk=[92, 94])],
  L_CU(1.4, px=0.6, pz=4.3, ty=3.85, push=0.15, fov=44))

# 21. 'I asked, "What happened?"'
S("21_what_happened", 95, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=16, face="blank", faces=[(0, "blank"), (12, "nervous")], talk=[97, 98])],
  L_CU(-1.4, px=-2.0, pz=4.3, ty=3.85, push=0.14, fov=44))

# 22. "She ignored me and called someone." (Macro phone MOM screen framed cleanly in UPPER 58%!)
S("22_called_mom_screen", 99, "cardMacroDesk", {"item": "phoneMom"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.9, pz=3.1, push=0.15, fov=48),
  sfx=[{"type": "click", "at": 2}, {"type": "ting", "at": 10}])

# 23. '"Mom, you were right.'
S("23_mom_you_were_right", 105, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-12, face="happyArcs", faces=[(0, "happyArcs"), (16, "laugh")], clips=[{"clip": "holdPhone", "at": 0}], prop="phone", talk=[105, 114])],
  L_CU(1.4, px=0.2, pz=4.3, ty=3.85, push=0.16, fov=44))

# 24a. "He actually picked" (Phone lowered to chest level so Emma's eyes/mouth stay 100% unobstructed!)
S("24a_actually_picked", 109, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.9, -2.4, yaw=20, face="sweatNer", look=[0.04, 0]),
      A("emma", 1.8, -2.2, yaw=-20, face="laugh", clips=[{"clip": "readLetter", "at": 0}], prop="phone", talk=[109, 114]),
  ],
  cam([0.0, 3.6, -2.3], [0.5, 4.2, 7.4], push=0.16, fov=49))

# 24b. 'the fake name!"'
S("24b_the_fake_name", 112, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-20, face="smug", clips=[{"clip": "holdPhone", "at": 0}], prop="phone", talk=[112, 114])],
  L_CU(1.4, px=2.3, pz=4.3, ty=3.85, push=0.16, fov=44),
  sfx=[{"type": "pop", "at": 6}])

# 25. "I just stood there confused."
S("25_stood_confused", 115, "coupleLivingRoom", {"tableMode": "bouquet", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=12, face="blank", faces=[(0, "blank"), (14, "worried")], clips=[{"clip": "shrugOut", "at": 4}], look=[0.04, 0])],
  L_CU(-1.4, px=-0.4, pz=4.3, ty=3.85, push=0.14, fov=45))

# 26. "Then Emma smiled and explained."
S("26_smiled_explained", 120, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-16, face="bigHappy", faces=[(0, "bigHappy"), (16, "happyArcs")], look=[-0.03, 0])],
  L_CU(1.4, px=0.2, pz=4.3, ty=3.85, push=0.15, fov=44),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 27. '"Jake, Olivia is the fake name I'
S("27_jake_fake_name", 125, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.8, -2.4, yaw=22, face="worried", look=[0.04, 0]),
      A("emma", 1.8, -2.2, yaw=-20, face="bigHappy", talk=[125, 131]),
  ],
  cam([0.0, 3.6, -2.2], [-0.4, 4.2, 7.5], push=0.16, fov=49))

# 28. "saved on our flower account" (Macro phone BLOOM & CO. SAVED RECIPIENT: OLIVIA, 100% clear above caption!)
S("28_flower_account_phone", 132, "cardMacroDesk", {"item": "phoneAccount"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.70, py=6.6, pz=2.8, push=0.15, fov=48),
  sfx=[{"type": "ting", "at": 4}])

# 29a. "so vendors wouldn't hike up" (Full phone frame cleanly inside upper margins!)
S("29a_vendors_hike_up", 137, "cardMacroDesk", {"item": "phoneAccount"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.80, py=6.6, pz=2.9, push=0.14, fov=48),
  sfx=[{"type": "money", "at": 4}])

# 29b. "wedding prices."
S("29b_wedding_prices", 141, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-14, face="happyArcs", talk=[141, 143])],
  L_CU(1.4, px=2.4, pz=4.4, ty=3.5, push=0.16, fov=46))

# 30. 'You finally spotted it."'
S("30_finally_spotted_it", 144, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-18, face="smug", faces=[(0, "smug"), (14, "happyArcs")], talk=[144, 147])],
  L_CU(1.4, px=0.4, pz=4.3, ty=3.85, push=0.15, fov=44),
  sfx=[{"type": "bell_pop", "at": 6}])

# 31. "I let out a huge sigh of relief,"
S("31_sigh_of_relief", 148, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=12, face="bigHappy", faces=[(0, "bigHappy"), (16, "happyArcs")])],
  L_CU(-1.4, px=-2.0, pz=4.3, ty=3.85, push=0.14, fov=44),
  sfx=[{"type": "pop_soft_in", "at": 6}])

# 32. "until she handed me another envelope." (Wide spacing so arms never clip!)
S("32_handed_envelope", 156, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -2.0, -2.2, yaw=24, face="blank", faces=[(0, "blank"), (14, "worried")], look=[0.04, 0]),
      A("emma", 1.9, -2.2, yaw=-24, face="smug", prop="envelope", clips=[{"clip": "readLetter", "at": 0}]),
  ],
  cam([0.0, 3.6, -2.1], [0.3, 4.2, 7.6], push=0.16, fov=49),
  sfx=[{"type": "riser", "at": 0, "lead": 1.4}])

# 33a. "It had my name on the front," (Macro envelope 'Jake Miller' + wax seal cleanly in upper 58%!)
S("33a_name_on_envelope", 162, "cardMacroDesk", {"item": "envelopeJake"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.65, py=6.4, pz=2.8, push=0.15, fov=47),
  sfx=[{"type": "click", "at": 6}])

# 33b. "so I opened it."
S("33b_so_i_opened_it", 169, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=16, face="blank", prop="envelope", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  L_CU(-1.4, px=-0.3, pz=4.3, ty=3.7, push=0.16, fov=45),
  sfx=[{"type": "transition", "at": 2}])

# 34a. "Inside was a"
S("34a_inside_was", 173, "coupleLivingRoom", {"tableMode": "planner", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=14, face="worried", prop="invite", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  L_CU(-1.4, px=-2.2, pz=4.3, ty=3.75, push=0.14, fov=44))

# 34b. "luxury wedding invitation," (Full ivory gold-foil wedding card macro cleanly above caption!)
S("34b_luxury_invite_card", 176, "cardMacroDesk", {"item": "inviteNames"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.75, py=7.0, pz=3.1, push=0.14, fov=48),
  sfx=[{"type": "ting", "at": 4}])

# 35. "except the groom's name wasn't mine."
S("35_grooms_name_not_mine", 179, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=14, face="worried", faces=[(0, "worried"), (14, "sweatShock")], prop="invite", clips=[{"clip": "readLetter", "at": 0}], look=[0, 0.04])],
  L_CU(-1.4, px=-1.0, pz=4.2, ty=3.8, push=0.16, fov=44),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 1.4}])

# 36a. "It said"
S("36a_it_said", 185, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=12, face="sweatShock", prop="invite", clips=[{"clip": "readLetter", "at": 0}])],
  L_CU(-1.4, px=-0.4, pz=4.3, ty=3.85, push=0.14, fov=44))

# 36b. "Emma and Mark." (Full gold-trimmed wedding invitation cleanly inside top & bottom margins!)
S("36b_emma_and_mark", 187, "cardMacroDesk", {"item": "inviteNames"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.72, py=6.7, pz=3.0, push=0.12, fov=47),
  sfx=[{"type": "hit", "at": 2}])

# 37. "My heart dropped."
S("37_heart_dropped", 190, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("narrator", -1.4, -2.2, yaw=10, face="sweatShock")],
  L_CU(-1.4, px=-1.4, pz=4.2, ty=3.9, push=0.16, fov=43, shake={"f0": 0, "f1": 18, "ampDeg": [0.60, 0.40]}),
  sound="hit",
  sfx=[{"type": "extra_hit", "at": 0}])

# 38. "I looked up at her in pure shock,"
S("38_pure_shock_look_up", 193, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.8, -2.2, yaw=26, face="sweatShock", prop="invite", clips=[{"clip": "readLetter", "at": 0}], look=[0.04, -0.02]),
      A("emma", 1.8, -2.4, yaw=-24, face="bigHappy", faces=[(0, "bigHappy"), (16, "laugh")], look=[-0.04, 0]),
  ],
  cam([0.0, 3.7, -2.3], [-1.0, 3.7, 7.4], push=0.15, fov=49))

# 39. "and she started laughing again."
S("39_laughing_again", 201, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-14, face="laugh", faces=[(0, "laugh"), (16, "happyArcs")], clips=[{"clip": "shrugOut", "at": 2}])],
  L_CU(1.4, px=2.2, pz=4.4, ty=3.85, push=0.15, fov=45),
  sfx=[{"type": "bell_pop", "at": 4}])

# 40. '"Relax, idiot.'
S("40_relax_idiot", 206, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-18, face="smug", faces=[(0, "smug"), (14, "bigHappy")], talk=[206, 207])],
  L_CU(1.4, px=0.4, pz=4.3, ty=3.85, push=0.15, fov=44),
  sfx=[{"type": "pop", "at": 4}])

# 41. "Look at the groom's last name." (Gold box highlight straight around MILLER cleanly above caption!)
S("41_grooms_last_name", 208, "cardMacroDesk", {"item": "inviteLastName"}, MACRO_DESK,
  [],
  M_TOP(tx=0.0, tz=0.95, py=5.4, pz=2.6, push=0.16, fov=44),
  sfx=[{"type": "ting", "at": 4}, {"type": "click", "at": 14}])

# 42. "Mark is my brother."
S("42_mark_is_brother", 214, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -1.8, -2.2, yaw=22, face="sweatShock", faces=[(0, "sweatShock"), (14, "nervous")], look=[0.04, 0]),
      A("emma", 1.8, -2.2, yaw=-22, face="bigHappy", talk=[214, 217]),
  ],
  cam([0.0, 3.6, -2.2], [0.3, 4.2, 7.4], push=0.16, fov=49),
  sfx=[{"type": "pop_soft_in", "at": 6}])

# 43a. "You're only on the envelope because"
S("43a_only_on_envelope", 218, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.4, -2.2, yaw=-16, face="happyArcs", clips=[{"clip": "shrugOut", "at": 0}], talk=[218, 224])],
  L_CU(1.4, px=2.3, pz=4.4, ty=3.85, push=0.14, fov=45))

# 43b. 'you're helping me plan it!"' (+ 1.0s comedic relief pullback, wide spacing clear of arm clipping!)
S("43b_helping_me_plan_it", 224, "coupleLivingRoom", {"tableMode": "invite", "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -2.0, -2.2, yaw=18, face="deadpan", faces=[(0, "deadpan"), (16, "smug")], clips=[{"clip": "shrugOut", "at": 6}]),
      A("emma", 2.0, -2.2, yaw=-18, face="laugh", faces=[(0, "laugh"), (16, "happyArcs")], talk=[224, 228]),
  ],
  cam([0.0, 3.6, -2.2], [0.0, 4.2, 7.4], push=-0.16, fov=50),
  sfx=[{"type": "snap", "at": 14}])

for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/flower-card.wav",
    "width": 720,
    "height": 1280,
    "names": ["Emma", "Olivia", "Jake", "Mark", "Mom"],
    "sfx": [],
    "endHoldFrames": 30,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/flower-card/story.json")
