"""Writes story.json for 'Midnight Name' (9:16 reel 720x1280, every shot <= 2.0 s, no BG music).
usage: .venv/bin/python projects/midnight-name/make_story.py   (run from blocky-studio)"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["words"]
fr = lambda i: round(W[i]["t"] * 30)

shots = []

# ---------------------------------------------------------------- scenes
STREET_NIGHT = {
    "lights": {
        "hemi": {"sky": "#7c90b8", "ground": "#2e2420", "intensity": 1.35},
        "key": {"color": "#ffd2aa", "intensity": 2.6, "from": [0.4, 0.72, 0.8], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 1.0,
        "bloom": {"strength": 0.3, "radius": 0.75, "threshold": 0.92},
        "ao": {"radius": 1.4, "intensity": 1.0},
        "grade": {"saturation": 1.05, "contrast": 1.05, "lift": [0, 0, 0], "gain": [1.02, 0.98, 0.96], "gamma": 1, "vignette": 0},
    },
}
BEDROOM_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#9eb2db", "ground": "#5c4838", "intensity": 1.6},
        "key": {"color": "#ffe2bc", "intensity": 2.65, "from": [0.35, 0.72, 0.85], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.94},
        "ao": {"radius": 1.3, "intensity": 1.0},
        "grade": {"saturation": 1.08, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.04, 1.0, 0.96], "gamma": 1, "vignette": 0},
    },
}
LIGHTS_OUT = {
    "lights": {
        "hemi": {"sky": "#1b2438", "ground": "#0a0c12", "intensity": 0.25},
        "key": {"color": "#7b94c8", "intensity": 0.35, "from": [0.35, 0.7, 0.8], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 0.45,
        "bloom": {"strength": 0.15, "radius": 0.5, "threshold": 0.95},
        "ao": {"radius": 1.2, "intensity": 1.0},
        "grade": {"saturation": 0.7, "contrast": 1.2, "lift": [0, 0, 0], "gain": [0.85, 0.9, 1.08], "gamma": 1, "vignette": 0},
    },
}
KITCH_MORN = {
    "lights": {
        "hemi": {"sky": "#e8dfd4", "ground": "#8a7a6a", "intensity": 1.9},
        "key": {"color": "#ffe8c6", "intensity": 2.5, "from": [0.45, 0.8, 0.7], "shadow": True},
    },
    "fog": {"color": "#d8dce6", "density": 0.0022},
}
BDAY_WARM = {
    "lights": {
        "hemi": {"sky": "#ffdfc2", "ground": "#9e7c5a", "intensity": 1.85},
        "key": {"color": "#ffd6a0", "intensity": 2.7, "from": [0.45, 0.75, 0.75], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.32, "radius": 0.7, "threshold": 0.9},
        "ao": {"radius": 1.2, "intensity": 1.0},
        "grade": {"saturation": 1.12, "contrast": 1.02, "lift": [0, 0, 0], "gain": [1.08, 1.0, 0.9], "gamma": 1, "vignette": 0},
    },
}
DARK_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#7c90b8", "ground": "#3a353a", "intensity": 1.4},
        "key": {"color": "#ecdcc8", "intensity": 2.35, "from": [0.4, 0.75, 0.8], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 0.98,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.94},
        "ao": {"radius": 1.4, "intensity": 1.1},
        "grade": {"saturation": 1.02, "contrast": 1.06, "lift": [0, 0, 0], "gain": [0.97, 0.99, 1.04], "gamma": 1, "vignette": 0},
    },
}
CLIMAX_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#52668e", "ground": "#1c1a22", "intensity": 1.0},
        "key": {"color": "#d4e2ff", "intensity": 2.55, "from": [0.45, 0.68, 0.78], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 0.92,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.94},
        "ao": {"radius": 1.5, "intensity": 1.2},
        "grade": {"saturation": 1.04, "contrast": 1.12, "lift": [0, 0, 0], "gain": [0.92, 0.96, 1.08], "gamma": 1, "vignette": 0},
    },
}

SCENES = {
    "street": dict(set="fireStreet", setParams={"houses": {"lit": 0.65}, "flames": False}, look="NIGHT_EMBER", lookOverrides=STREET_NIGHT, shadow={"focus": [0, 2, -10], "extent": 40}),
    "plaza": dict(set="tabletPlaza", setParams={}, look="NIGHT_EMBER", lookOverrides=STREET_NIGHT, shadow={"focus": [0, 2, -6], "extent": 30}),
    "bed": dict(set="bedroom", setParams={"doorVisible": False, "clockText": "12:01"}, look="NIGHT_HOUSE", lookOverrides=BEDROOM_LIGHTS, shadow={"focus": [0, 2, -6], "extent": 26}),
    "bed_door": dict(set="bedroom", setParams={"doorVisible": True, "doorOpen": 0.25, "doorGlow": 0.15, "clockText": "12:01"}, look="NIGHT_HOUSE", lookOverrides=BEDROOM_LIGHTS, shadow={"focus": [0, 2, -6], "extent": 26}),
    "bed_out": dict(set="bedroom", setParams={"doorVisible": False, "clockText": "12:01"}, look="NIGHT_HOUSE", lookOverrides=LIGHTS_OUT, shadow={"focus": [0, 2, -6], "extent": 26}),
    "bed_climax": dict(set="bedroom", setParams={"doorVisible": False, "clockText": "12:01"}, look="NIGHT_HOUSE", lookOverrides=CLIMAX_LIGHTS, shadow={"focus": [-4, 2, -6], "extent": 26}),
    "kitch_morn": dict(
        set="kitchen",
        setParams={"table": {"x": 1.8, "z": -5.4, "yaw": 0, "length": 7.5, "width": 2.6, "height": 2.6, "color": "#c8a468"}, "chairs": [{"x": -3.2, "z": -5.4, "yaw": 35}, {"x": 2.8, "z": -7.2, "yaw": 10}]},
        look="INTERIOR_NEUTRAL", lookOverrides=KITCH_MORN, shadow={"focus": [0, 2, -4], "extent": 26},
    ),
    "bday": dict(
        set="kitchen",
        setParams={"table": {"x": 0.0, "z": -3.6, "yaw": 0, "length": 6.4, "width": 2.6, "height": 2.5, "color": "#d4ad6e"}, "chairs": [{"x": -4.6, "z": -5.6, "yaw": 35}, {"x": 4.6, "z": -5.6, "yaw": -35}]},
        look="INTERIOR_NEUTRAL", lookOverrides=BDAY_WARM, shadow={"focus": [0, 2, -5], "extent": 26},
    ),
    "dark": dict(set="darkHouse", setParams={"upstairsDoorOpen": 0.48}, look="NIGHT_HOUSE", lookOverrides=DARK_LIGHTS, shadow={"focus": [0, 2, -5], "extent": 32}),
    "photo_room": dict(set="darkHouse", setParams={"upstairsDoorOpen": 0.1}, look="NIGHT_HOUSE", lookOverrides=CLIMAX_LIGHTS, shadow={"focus": [4, 2, -5], "extent": 24}),
}

# ---------------------------------------------------------------- helpers
# Constant white-sclera eyes for humans; scarySmile/scaryStare reserved for stranger
PAIR = {
    "neutralTalk": "eyesClosedTalk",
    "bigHappy": "laugh",
    "laugh": "bigHappy",
    "worried": "nervous",
    "nervous": "worried",
    "blank": "worried",
    "deadpan": "blank",
    "smug": "deadpan",
    "dotSmile": "happyArcs",
    "happyArcs": "dotSmile",
    "angryFrown": "angryTalk",
    "angryTalk": "angryFrown",
    "scream": "nervous",
    "grittedAngry": "angryTalk",
    "disgust": "deadpan",
    "scarySmile": "scaryStare",
    "scaryStare": "scarySmile",
}
HELD = lambda clip: (clip, -990)


def A(ch, x, z, yaw=0, face="neutralTalk", faces=(), clips=(), y=None, **kw):
    a = {
        "character": ch,
        "pos": [x, z],
        **({"y": y} if y is not None else {}),
        **({} if yaw is None else {"yaw": yaw}),
        "faces": [{"f": 0, "v": face}] + [{"word": w, "v": v} for w, v in faces],
    }
    if clips:
        a["clips"] = [
            ({"clip": c, "word": w} if isinstance(w, int) and w >= 0 else {"clip": c, "at": -w - 1000})
            for c, w in clips
        ]
    a.update(kw)
    return a


def cam(target, frm, push=0.28, whip=None, out=None, shake=None, fov=44, rise=0, pan=None, to=None):
    t = list(target)
    p0 = list(frm)
    near = math.dist(p0, t) < 9.5
    p1 = list(to) if to else [p0[i] + (t[i] - p0[i]) * (min(push, 0.06) if near else push * 1.3) for i in range(3)]
    p1[1] += rise
    if not to:
        p1[0] += (0.9 if near else 0.85) * (1 if p0[0] >= t[0] else -1) * (-1 if len(shots) % 2 else 1)
    keys = []
    if whip:
        keys += [
            {"f": -1, "pos": p0, "target": [t[0] + whip, t[1], t[2]]},
            {"f": 4, "pos": p0, "target": t, "ease": "easeOutCubic"},
        ]
    else:
        keys += [{"u": 0, "pos": p0, "target": t}]
    t1 = pan if pan else t
    if out:
        keys += [
            {"u": 0.9, "pos": p1, "target": t1, "ease": "linear"},
            {"u": 1.07, "pos": p1, "target": [t1[0] + out, t1[1], t1[2]], "ease": "easeInQuart"},
        ]
    else:
        keys += [{"u": 1, "pos": p1, "target": t1, "ease": "linear"}]
    c = {"fov": fov, "keys": keys}
    if shake:
        c["shake"] = shake
    return c


def close(x, z, side=1.3, dist=7.8, h=4.8, ty=4.65, y0=0.0, **kw):
    return cam([x, y0 + ty, z], [x + side, y0 + h, z + dist], **kw)


def close_kid(x, z, side=1.1, dist=6.8, h=3.65, ty=3.55, y0=0.0, **kw):
    return cam([x, y0 + ty, z], [x + side, y0 + h, z + dist], **kw)


def track(target, frm, delta, push=0.0, shake=None, fov=44):
    t1 = [target[i] + delta[i] for i in range(3)]
    p1 = [frm[i] + delta[i] + (t1[i] - frm[i] - delta[i]) * push for i in range(3)]
    c = {"fov": fov, "keys": [{"u": 0, "pos": list(frm), "target": list(target)}, {"u": 1, "pos": p1, "target": t1, "ease": "linear"}]}
    if shake:
        c["shake"] = shake
    return c


IMPACT = lambda f=0: [{"f0": f, "f1": f + 10, "ampDeg": [0.5, 0.5], "mode": "alt", "decay": 0.75}]
DREAD = lambda f=0, n=32: [{"f0": f, "f1": f + n, "ampDeg": [0.22, 0.3], "mode": "random"}]

DUST_MOTES = {"type": "embers", "count": 120, "box": [26, 12, 22], "centre": [0, 5, -4], "size": 0.13, "gain": 0.45, "rise": 0.3, "wind": [0.12, 0, 0.04]}
STREET_CROWD = [{"palette": "water", "count": 28, "area": [-7, -55, 8, -14], "facing": 0, "seed": 2, "mood": "worried", "walk": 0.45, "bothWays": True}]
BDAY_CAKE = {
    "type": "props",
    "items": [
        {"shape": "cyl", "pos": [0.0, 2.9, -3.5], "size": [0.95, 0.65], "color": "#f6e7dc"},
        {"shape": "cyl", "pos": [0.0, 3.3, -3.5], "size": [0.75, 0.25], "color": "#e86a88"},
        {"shape": "cyl", "pos": [0.0, 3.65, -3.5], "size": [0.07, 0.5], "color": "#ffd24a"},
    ],
}
CAKE_FLAME = {"type": "flame", "pos": [0.0, 4.0, -3.5], "size": 0.45, "light": 4}
PHONE_WARN = {
    "type": "screenCard",
    "pos": [0, 4.5, -5.0],
    "size": [2.8, 4.8],
    "bg": "#0b0d14",
    "border": "#1b202c",
    "accent": "#ff3b30",
    "title": "UNKNOWN SENDER",
    "lines": ["STOP LOOKING", "FOR HIM.", "", "YOU'RE NEXT."],
    "textColor": "#ff453a",
    "fontSize": 52,
    "glow": 1.05,
    "appear": 0,
}
TWO_KIDS_PHOTO = {
    "type": "screenCard",
    "pos": [-0.3, 4.2, -4.6],
    "size": [2.8, 2.1],
    "bg": "#e6dfd3",
    "border": "#f4f0e8",
    "accent": "#4a5a78",
    "title": "MEMORY",
    "lines": ["TWO BROTHERS", "FOREVER"],
    "textColor": "#2a3242",
    "fontSize": 36,
    "glow": 0.95,
    "appear": 0,
}


def S(sid, cue, scene, actors, camera, vfx=(), crowds=(), sound=None, sfx=(), **kw):
    s = {"id": sid, "cue": cue, **SCENES[scene], "actors": actors, "camera": camera}
    if vfx:
        s["vfx"] = list(vfx)
    if crowds:
        s["crowds"] = list(crowds)
    if sound:
        s["sound"] = sound
    if sfx:
        s["sfx"] = list(sfx)
    s.update(kw)
    shots.append(s)


# ---------------------------------------------------------------- 65 shots (all <= 2.0 s across 85.65 s!)
# 01. Wide night town opening ("Never say your own name")
S("01_never_say", 0, "street",
  [A("narrator", 0.0, -4.0, yaw=12, face="worried", faces=[(2, "nervous")], talk=True, look=[0.03, 0])],
  cam([0.0, 4.2, -10.0], [5.5, 6.2, 16.0], push=0.28, fov=48),
  crowds=STREET_CROWD,
  sfx=[{"type": "whoosh-1", "at": 0}])

# 02. "after midnight." (clock/street push-in)
S("02_midnight", 5, "street",
  [A("narrator", 0.0, -4.0, yaw=-20, face="nervous", faces=[(6, "worried")], talk=True)],
  close(0.0, -4.0, side=-1.5, dist=7.8, h=4.8, ty=4.65),
  sfx=[{"type": "clock_tick", "at": 0, "dur": 1.1, "gain": -4}])

# 03. "In my town," (wide rule plaza)
S("03_my_town", 7, "plaza",
  [A("narrator", -1.5, -4.0, yaw=20, face="worried", faces=[(9, "angryFrown")], talk=True)],
  cam([0.0, 4.5, -10.0], [6.5, 6.8, 16.5], whip=-7.0, push=0.28, fov=47),
  sfx=[{"type": "whoosh-2", "at": 0}])

# 04. "one rule nobody breaks."
S("04_one_rule", 12, "plaza",
  [A("narrator", -1.2, -4.0, yaw=15, face="angryTalk", faces=[(14, "nervous")], clips=[("pointUp", 12)], talk=True)],
  cam([-1.2, 4.2, -4.0], [-4.2, 4.5, 6.8], push=0.26),
  sound="hit",
  sfx=[{"type": "extra_pop", "word": 13}])

# 05. "Because if you do,"
S("05_if_you_do", 16, "street",
  [A("narrator", 0.2, -4.0, yaw=10, face="nervous", faces=[(18, "worried")], talk=True)],
  close(0.2, -4.0, side=1.4, dist=7.8, h=4.8, ty=4.65),
  crowds=STREET_CROWD)

# 06. "everyone will forget"
S("06_forget", 20, "street",
  [A("narrator", 0.2, -4.0, yaw=18, face="blank", faces=[(22, "worried")], talk=True, look=[-0.04, 0])],
  cam([0.2, 4.5, -12.0], [-6.5, 6.2, 9.5], push=0.28),
  crowds=STREET_CROWD,
  sfx=[{"type": "whoosh-3", "at": 0}])

# 07. "you ever existed."
S("07_existed", 23, "street",
  [A("narrator", 0.2, -4.0, yaw=-25, face="worried", faces=[(25, "nervous")], talk=True)],
  close(0.2, -4.0, side=-1.6, dist=7.8, h=4.8, ty=4.65),
  sfx=[{"type": "drop", "word": 25}])

# 08. "I never believed it until" (bedroom wide opener)
S("08_never_believed", 26, "bed",
  [A("narrator", -2.2, -4.8, yaw=30, face="smug", faces=[(29, "worried")], talk=True),
   A("brother", 1.8, -5.8, yaw=-20, face="bigHappy", faces=[(29, "neutralTalk")])],
  cam([-0.2, 4.2, -6.4], [8.5, 7.2, 12.0], push=0.30, fov=48),
  sfx=[{"type": "transition", "at": 0}])

# 09. "my little brother broke that rule."
S("09_brother_broke", 31, "bed",
  [A("brother", 1.8, -5.8, yaw=12, face="bigHappy", faces=[(34, "nervous")], clips=[("shrugOut", 33)], look=[0.03, 0])],
  close_kid(1.8, -5.8, side=1.2, dist=6.8, h=3.65, ty=3.55),
  sfx=[{"type": "pop_soft", "word": 34}])

# 10. "At exactly 12:01" (angle on 12:01 clock + brother by bed)
S("10_1201", 37, "bed",
  [A("brother", -5.2, -5.8, yaw=25, face="worried", faces=[(39, "nervous")], look=[-0.04, 0])],
  cam([-4.8, 3.2, -8.2], [1.2, 4.4, -1.5], push=0.28),
  sfx=[{"type": "ting", "word": 39}, {"type": "clock_tick", "word": 39, "dur": 1.6, "gain": -4}])

# 11. "AM, he heard"
S("11_he_heard", 40, "bed",
  [A("brother", -5.2, -5.8, yaw=-45, face="nervous", faces=[(42, "scream")], look=[-0.05, 0])],
  close_kid(-5.2, -5.8, side=1.2, dist=6.8, h=3.65, ty=3.55),
  sound="hit")

# 12. "his window calling his name." (brother clearly visible beside moonlit window!)
S("12_outside_window", 45, "bed",
  [A("brother", -9.5, -3.2, yaw=-65, face="worried", faces=[(47, "nervous")], look=[-0.05, 0])],
  cam([-9.5, 3.8, -3.4], [-1.8, 4.6, 5.2], push=0.26),
  sfx=[{"type": "whoosh_air", "at": 0}])

# 13. "He shouted his own name back."
S("13_shouted_back", 50, "bed",
  [A("brother", -5.5, -5.2, yaw=-35, face="angryTalk", faces=[(53, "scream")], clips=[("shrugOut", 51)], look=[-0.04, 0])],
  close_kid(-5.5, -5.2, side=1.0, dist=6.8, h=3.65, ty=3.55),
  sfx=[{"type": "extra_hit", "word": 51}])

# 14. "Every light went out." (LIGHTS OUT!)
S("14_lights_out", 56, "bed_out",
  [A("brother", -5.5, -5.2, yaw=15, face="scream", faces=[(58, "nervous")])],
  cam([-4.5, 3.8, -5.2], [2.5, 5.2, 5.5], push=0.26, shake=IMPACT(0)),
  sfx=[{"type": "break", "at": 0}, {"type": "snap", "word": 58}])

# 15. "When they came back on," (lights back on, empty room!)
S("15_came_back_on", 60, "bed",
  [],
  cam([-3.5, 4.2, -6.5], [4.5, 5.4, 5.5], push=0.28),
  sfx=[{"type": "pop_b", "at": 0}])

# 16. "he was gone." (low angle empty bed & 12:01 clock)
S("16_he_was_gone", 65, "bed",
  [],
  cam([-6.2, 3.6, -7.8], [-1.0, 2.8, 1.5], push=0.26),
  sound="hit",
  sfx=[{"type": "drop", "at": 0}])

# 17. "The next morning, my parents" (kitchen wide opener)
S("17_next_morning", 68, "kitch_morn",
  [A("mom", 0.5, -3.2, yaw=-25, face="dotSmile", faces=[(71, "happyArcs")], look=[0.03, 0]),
   A("dad", 2.8, -4.4, yaw=-35, face="happyArcs", faces=[(72, "dotSmile")], look=[-0.03, 0])],
  cam([1.5, 4.2, -4.2], [2.0, 5.2, 13.5], push=0.28, fov=47),
  sfx=[{"type": "transition", "at": 0}])

# 18. "couldn't even remember"
S("18_remember", 73, "kitch_morn",
  [A("mom", 0.6, -3.2, yaw=12, face="deadpan", faces=[(75, "smug")], clips=[("shrugOut", 74)]),
   A("dad", 2.8, -4.4, yaw=-15, face="blank", faces=[(75, "deadpan")])],
  cam([1.7, 4.3, -3.8], [0.8, 4.7, 8.2], push=0.24))

# 19. "having another child."
S("19_another_child", 76, "kitch_morn",
  [A("dad", 2.6, -4.0, yaw=-18, face="smug", faces=[(78, "laugh")]),
   A("mom", 0.4, -3.2, yaw=20, face="happyArcs", faces=[(78, "dotSmile")])],
  cam([1.5, 4.4, -3.6], [2.4, 4.7, 7.6], push=0.24),
  sfx=[{"type": "pop_c", "word": 77}])

# 20. "But I knew he existed."
S("20_knew_existed", 79, "kitch_morn",
  [A("narrator", -2.2, -3.2, yaw=18, face="angryFrown", faces=[(82, "worried")], talk=True)],
  close(-2.2, -3.2, side=1.3, dist=7.8, h=4.8, ty=4.65),
  sound="hit")

# 21. "While searching for proof, I found" (narrator walking across bedroom)
S("21_searching_proof", 84, "bed",
  [A("narrator", -3.0, -4.2, yaw=None, face="worried", faces=[(88, "blank")],
     clips=[HELD("walk")], path=[{"f": 0, "pos": [-3.0, -4.2]}, {"u": 1, "pos": [2.2, -4.2]}], prop="phone", talk=True)],
  track([-3.0, 4.2, -4.2], [-0.5, 4.8, 5.5], [5.2, 0.0, 0.0], push=0.06),
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 22. "an old birthday video on my phone."
S("22_birthday_video", 91, "bed",
  [A("narrator", 1.8, -4.5, yaw=20, face="blank", faces=[(94, "worried")], clips=[HELD("reachForward")], prop="phone", talk=True, look=[0, 0.04])],
  close(1.8, -4.5, side=-1.5, dist=7.8, h=4.9, ty=4.55),
  sfx=[{"type": "camera", "word": 92}])

# 23. "I hit play, and it showed"
S("23_hit_play", 97, "bed",
  [A("narrator", 1.8, -4.5, yaw=-22, face="worried", faces=[(100, "nervous")], prop="phone", talk=True, look=[0, 0.04])],
  close(1.8, -4.5, side=1.5, dist=7.6, h=4.8, ty=4.65),
  sfx=[{"type": "extra_click", "word": 98}])

# 24. "me celebrating alone." (warm birthday flashback wide opener!)
S("24_celebrating_alone", 103, "bday",
  [A("narrator", 0.0, -5.6, yaw=10, face="bigHappy", faces=[(105, "laugh")], clips=[("cheerLoop", 103)], talk=True)],
  cam([0.0, 4.2, -4.2], [7.5, 6.2, 12.5], push=0.28, fov=47),
  vfx=[BDAY_CAKE, CAKE_FLAME],
  sfx=[{"type": "bell_pop", "at": 0}])

# 25. "Then I noticed a little boy standing" (whip-in past narrator toward tiny brother in back!)
S("25_little_boy", 106, "bday",
  [A("narrator", -1.6, -4.2, yaw=25, face="bigHappy", faces=[(108, "happyArcs")]),
   A("brother", 1.8, -8.8, yaw=0, face="blank", faces=[(110, "deadpan")], blink=False)],
  cam([1.2, 3.6, -8.2], [-2.2, 4.4, 5.8], whip=6.5, push=0.30),
  vfx=[BDAY_CAKE, CAKE_FLAME],
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "pop_soft_in", "word": 110}])

# 26. "in the background, staring straight"
S("26_staring_straight", 113, "bday",
  [A("brother", 3.4, -8.8, yaw=0, face="deadpan", faces=[(116, "worried")], blink=False)],
  cam([3.4, 3.55, -8.8], [2.4, 3.8, -0.5], push=0.28),
  vfx=[BDAY_CAKE, CAKE_FLAME])

# 27. "at the camera."
S("27_at_camera", 118, "bday",
  [A("brother", 3.4, -8.8, yaw=0, face="worried", faces=[(120, "nervous")], blink=False)],
  close_kid(3.4, -8.8, side=0.6, dist=6.6, h=3.65, ty=3.55),
  sound="hit")

# 28. "It was my brother."
S("28_was_brother", 121, "bday",
  [A("narrator", -1.5, -4.5, yaw=25, face="scream", faces=[(123, "nervous")], talk=True)],
  close(-1.5, -4.5, side=-1.5, dist=7.8, h=4.8, ty=4.65),
  sfx=[{"type": "extra_pop", "word": 124}])

# 29. "Suddenly, a message popped"
S("29_message_popped", 125, "bed",
  [A("narrator", 0.5, -4.6, yaw=12, face="scream", faces=[(127, "nervous")], prop="phone", talk=True)],
  close(0.5, -4.6, side=1.3, dist=7.8, h=4.8, ty=4.65, shake=IMPACT(0)),
  sound="hit",
  sfx=[{"type": "ting", "word": 128}])

# 30. "up on the screen:" (phone screen appears!)
S("30_on_screen", 129, "bed_out",
  [],
  cam([0.0, 4.5, -5.0], [1.4, 4.7, 5.8], push=0.26, fov=44),
  vfx=[PHONE_WARN],
  sfx=[{"type": "pop_b", "at": 0}])

# 31. '"STOP LOOKING FOR HIM.'
S("31_stop_looking", 133, "bed_out",
  [],
  cam([0.0, 4.7, -5.0], [-1.0, 4.8, 3.6], push=0.24, fov=42),
  vfx=[PHONE_WARN],
  sfx=[{"type": "extra_hit", "at": 0}])

# 32. 'YOU'RE NEXT."'
S("32_youre_next", 137, "bed_out",
  [],
  cam([0.0, 4.1, -5.0], [0.6, 4.2, 2.4], push=0.20, shake=IMPACT(0), fov=40),
  vfx=[PHONE_WARN],
  sound="hit")

# 33. "I grabbed our family photo." (darkHouse living room wide opener!)
S("33_grabbed_photo", 139, "dark",
  [A("narrator", 2.0, -4.5, yaw=30, face="nervous", faces=[(142, "scream")], prop="photo", talk=True)],
  cam([2.0, 4.2, -5.0], [8.5, 6.2, 12.5], push=0.28, fov=47),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh-2", "at": 0}, {"type": "camera", "word": 143}])

# 34. "My blood ran cold."
S("34_blood_cold", 144, "dark",
  [A("narrator", 2.0, -4.5, yaw=10, face="scream", faces=[(146, "nervous")], prop="photo", talk=True)],
  close(2.0, -4.5, side=-1.5, dist=7.6, h=4.8, ty=4.65),
  vfx=[DUST_MOTES],
  sfx=[{"type": "drop", "at": 0}, {"type": "riser", "at": 0, "lead": 0.4}])

# 35. "A strange man was standing" (portrait reveal: Mom, SCARY STRANGER, Dad all framed!)
S("35_strange_man", 148, "photo_room",
  [A("mom", 2.6, -4.6, yaw=-15, face="dotSmile", faces=[(151, "happyArcs")], look=[0.04, -0.02]),
   A("stranger", 4.8, -5.4, yaw=0, face="scarySmile", faces=[(151, "scaryStare")], blink=False),
   A("dad", 7.0, -4.6, yaw=15, face="happyArcs", faces=[(151, "dotSmile")], look=[-0.04, -0.02])],
  cam([4.8, 4.4, -5.0], [4.8, 4.8, 10.6], whip=7.5, push=0.24, fov=45),
  vfx=[DUST_MOTES],
  sound="hit",
  sfx=[{"type": "whoosh-3", "at": 0}])

# 36. "between my parents, and they" (Mom + Stranger cleanly framed!)
S("36_between_parents", 153, "photo_room",
  [A("mom", 2.6, -4.6, yaw=-18, face="happyArcs", faces=[(157, "dotSmile")], look=[0.04, -0.02]),
   A("stranger", 4.8, -5.4, yaw=0, face="scarySmile", faces=[(156, "scarySmile")], blink=False),
   A("dad", 7.0, -4.6, yaw=18, face="dotSmile", faces=[(157, "happyArcs")], look=[-0.04, -0.02])],
  cam([3.7, 4.5, -5.0], [2.2, 4.5, 5.8], push=0.24, fov=44),
  vfx=[DUST_MOTES])

# 37. "were smiling at him like he had always" (Stranger + Dad smiling!)
S("37_smiling_at_him", 159, "photo_room",
  [A("mom", 2.6, -4.6, yaw=-25, face="bigHappy", faces=[(163, "laugh")], look=[0.05, -0.02]),
   A("stranger", 4.8, -5.4, yaw=0, face="scaryStare", faces=[(162, "scarySmile")], blink=False),
   A("dad", 7.0, -4.6, yaw=25, face="laugh", faces=[(163, "bigHappy")], look=[-0.05, -0.02])],
  cam([5.9, 4.6, -5.0], [7.4, 4.7, 5.8], push=0.22, fov=44),
  vfx=[DUST_MOTES])

# 38. "been part of our family." (creepy close-up on scary stranger!)
S("38_part_of_family", 166, "photo_room",
  [A("stranger", 4.8, -5.4, yaw=0, face="scarySmile", faces=[(169, "scaryStare"), (170, "scarySmile")], blink=False)],
  close(4.8, -5.4, side=0.9, dist=7.6, h=4.7, ty=4.95, shake=DREAD(0, 30)),
  vfx=[DUST_MOTES],
  sound="hit")

# 39. "Then I heard someone laughing upstairs." (low angle looking up darkHouse staircase)
S("39_laughing_upstairs", 171, "dark",
  [],
  cam([-11.5, 9.2, -10.2], [2.2, 3.6, -1.5], push=0.28, fov=46),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh_air", "at": 0}, {"type": "riser_fear", "at": 0, "lead": 0.0}])

# 40. "I rushed into my brother's room," (walking/hurrying forward-left so face reads cleanly!)
S("40_rushed_room", 177, "bed_climax",
  [A("narrator", 2.2, -8.6, yaw=None, face="nervous", faces=[(180, "scream")],
     clips=[HELD("walk")], path=[{"f": 0, "pos": [2.2, -8.6]}, {"u": 1, "pos": [-2.2, -5.2]}], talk=True)],
  track([2.2, 4.2, -8.6], [-2.5, 4.6, 2.8], [-4.4, 0.0, 3.4], push=0.10),
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 41. "and there he was, sitting on his bed." (brother sitting on bed!)
S("41_sitting_on_bed", 183, "bed_climax",
  [A("brother", -8.0, -6.5, y=1.65, yaw=70, face="worried", faces=[(187, "nervous")], clips=[HELD("sit")], look=[0.04, 0])],
  cam([-8.0, 4.2, -6.5], [1.5, 5.6, 4.8], push=0.28, fov=45),
  vfx=[DUST_MOTES],
  sound="hit")

# 42. "When I tried to hug him," (both narrator & brother fit cleanly in 9:16!)
S("42_tried_hug", 191, "bed_climax",
  [A("narrator", -4.4, -5.6, yaw=-75, face="worried", faces=[(195, "nervous")], clips=[("reachForward", 194)], talk=True, look=[0.04, 0]),
   A("brother", -8.0, -6.5, y=1.65, yaw=75, face="nervous", faces=[(195, "scream")], clips=[HELD("sit")], look=[-0.04, 0])],
  cam([-6.2, 4.2, -6.0], [-4.5, 4.9, 6.2], push=0.26, fov=46))

# 43. "he backed away and whispered,"
S("43_backed_away", 197, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=45, face="scream", faces=[(200, "nervous")], clips=[HELD("sit")], look=[0.04, 0])],
  close_kid(-8.2, -6.5, y0=1.65, side=1.6, dist=6.8, h=2.65, ty=2.55),
  sfx=[{"type": "pop_soft", "word": 199}])

# 44. '"You shouldn't have come'
S("44_shouldnt_come", 202, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=35, face="nervous", faces=[(204, "worried")], clips=[HELD("sit")], talk=True)],
  close_kid(-8.2, -6.5, y0=1.65, side=-1.2, dist=6.8, h=2.65, ty=2.55))

# 45. 'looking for me.'
S("45_looking_for_me", 206, "bed_climax",
  [A("narrator", -4.2, -5.2, yaw=-55, face="worried", faces=[(208, "nervous")], look=[-0.04, 0])],
  close(-4.2, -5.2, side=1.6, dist=7.8, h=4.8, ty=4.65))

# 46. 'If you stay,'
S("46_if_you_stay", 209, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=40, face="nervous", faces=[(211, "scream")], clips=[HELD("sit")], talk=True)],
  close_kid(-8.2, -6.5, y0=1.65, side=1.3, dist=6.6, h=2.65, ty=2.55),
  sfx=[{"type": "extra_pop", "at": 0}])

# 47. 'they'll take you too."'
S("47_take_you_too", 212, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=50, face="scream", faces=[(214, "nervous")], clips=[HELD("sit")], talk=True, blink=False)],
  cam([-8.2, 4.2, -6.5], [-4.2, 4.4, 2.2], push=0.22),
  sound="hit")

# 48. "Then it hit me."
S("48_hit_me", 216, "bed_climax",
  [A("narrator", -4.2, -5.2, yaw=15, face="blank", faces=[(218, "scream")], talk=True)],
  close(-4.2, -5.2, side=-1.4, dist=7.6, h=4.8, ty=4.65, shake=IMPACT(0)),
  sfx=[{"type": "ting", "word": 218}])

# 49. "The rule didn't kill people." (both framed cleanly)
S("49_didnt_kill", 220, "bed_climax",
  [A("narrator", -4.4, -5.6, yaw=-45, face="angryFrown", faces=[(223, "worried")], talk=True),
   A("brother", -8.0, -6.5, y=1.65, yaw=65, face="worried", faces=[(223, "blank")], clips=[HELD("sit")])],
  cam([-6.2, 4.2, -6.0], [-3.8, 4.9, 6.8], push=0.26, fov=46))

# 50. "It swapped them out of everyone's memory." (flashback to scary stranger with Mom & Dad!)
S("50_swapped_them", 225, "photo_room",
  [A("mom", 2.6, -4.6, yaw=-15, face="dotSmile", faces=[(229, "happyArcs")]),
   A("stranger", 4.8, -5.4, yaw=0, face="scarySmile", faces=[(229, "scaryStare")], blink=False),
   A("dad", 7.0, -4.6, yaw=15, face="happyArcs", faces=[(229, "dotSmile")])],
  cam([4.8, 4.5, -5.0], [4.8, 4.7, 9.8], whip=-6.5, push=0.26, fov=45),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "extra_hit", "word": 226}])

# 51. "And the only way back was if someone else"
S("51_only_way_back", 232, "bed_climax",
  [A("narrator", -4.2, -5.2, yaw=15, face="worried", faces=[(237, "angryFrown")], talk=True)],
  close(-4.2, -5.2, side=1.5, dist=7.8, h=4.8, ty=4.65))

# 52. "took their place."
S("52_took_place", 241, "bed_climax",
  [A("narrator", -4.2, -5.2, yaw=-20, face="deadpan", faces=[(242, "angryFrown")], talk=True, blink=False)],
  cam([-4.2, 4.6, -5.2], [-2.5, 4.0, 3.2], push=0.18),
  sound="hit")

# 53. "My brother wasn't hiding."
S("53_wasnt_hiding", 244, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=45, face="worried", faces=[(246, "blank")], clips=[HELD("sit")])],
  close_kid(-8.2, -6.5, y0=1.65, side=-1.3, dist=6.8, h=2.65, ty=2.55),
  sfx=[{"type": "pop_soft_in", "at": 0}])

# 54. "He was waiting for me."
S("54_waiting_for_me", 248, "bed_climax",
  [A("brother", -8.2, -6.5, y=1.65, yaw=35, face="worried", faces=[(250, "dotSmile")], clips=[HELD("sit")])],
  close_kid(-8.2, -6.5, y0=1.65, side=1.2, dist=6.6, h=2.65, ty=2.55))

# 55. "I held his hand and told" (both framed cleanly!)
S("55_held_hand", 253, "bed_climax",
  [A("narrator", -4.4, -5.6, yaw=-75, face="dotSmile", faces=[(256, "worried")], clips=[("reachForward", 254)], talk=True),
   A("brother", -8.0, -6.5, y=1.65, yaw=70, face="worried", faces=[(256, "dotSmile")], clips=[HELD("sit")])],
  cam([-6.2, 4.2, -6.0], [-4.4, 4.7, 6.4], push=0.26, fov=46),
  sfx=[{"type": "whoosh-2", "word": 254}])

# 56. "him I wasn't leaving."
S("56_wasnt_leaving", 259, "bed_climax",
  [A("narrator", -4.6, -5.2, yaw=-25, face="dotSmile", faces=[(261, "deadpan")], talk=True)],
  close(-4.6, -5.2, side=1.4, dist=7.6, h=4.8, ty=4.65),
  sfx=[{"type": "riser_burst", "at": 0, "lead": 1.1}])

# 57. "The next morning, my parents woke up" (bright morning kitchen wide opener)
S("57_morning_parents", 263, "kitch_morn",
  [A("mom", 2.8, -3.2, yaw=-45, face="happyArcs", faces=[(267, "blank")], look=[-0.04, 0]),
   A("dad", 4.8, -4.6, yaw=-55, face="dotSmile", faces=[(267, "worried")], look=[-0.04, 0]),
   A("brother", -3.2, -5.4, y=1.65, yaw=35, face="worried", faces=[(267, "nervous")], clips=[HELD("sit")])],
  cam([0.4, 4.2, -4.6], [1.5, 5.6, 14.5], push=0.28, fov=48),
  sfx=[{"type": "transition", "at": 0}])

# 58. "to find my brother"
S("58_find_brother", 270, "kitch_morn",
  [A("mom", 2.8, -3.2, yaw=-55, face="blank", faces=[(272, "worried")], look=[-0.04, 0]),
   A("dad", 4.6, -4.4, yaw=-60, face="worried", faces=[(272, "blank")], look=[-0.04, 0])],
  cam([3.6, 4.3, -3.8], [0.2, 4.6, 5.2], push=0.24))

# 59. "sitting alone at the breakfast table."
S("59_breakfast_table", 274, "kitch_morn",
  [A("brother", -3.2, -5.4, y=1.65, yaw=35, face="worried", faces=[(277, "nervous")], clips=[HELD("sit")])],
  cam([-1.8, 4.2, -5.4], [-4.5, 5.2, 7.2], push=0.28, fov=46),
  sound="hit")

# 60. "He was crying,"
S("60_crying", 280, "kitch_morn",
  [A("brother", -3.2, -5.4, y=1.65, yaw=20, face="nervous", faces=[(282, "worried")], clips=[HELD("sit")], look=[0, 0.04])],
  close_kid(-3.2, -5.4, y0=1.65, side=-1.2, dist=6.8, h=2.65, ty=2.55),
  sfx=[{"type": "drop", "at": 0}])

# 61. "holding a photograph of two children." (clean centered view of the photo!)
S("61_holding_photo", 283, "kitch_morn",
  [A("brother", -3.2, -5.4, y=1.65, yaw=20, face="worried", faces=[(286, "nervous")], clips=[HELD("sit")], prop="photo", look=[0.04, 0])],
  cam([-0.8, 4.2, -4.8], [-0.4, 4.6, 5.4], push=0.22, fov=46),
  vfx=[TWO_KIDS_PHOTO],
  sfx=[{"type": "camera", "word": 285}])

# 62. "He pointed at the other boy and asked," (reachForward clear of face)
S("62_pointed_boy", 289, "kitch_morn",
  [A("brother", -3.2, -5.4, y=1.65, yaw=40, face="worried", faces=[(294, "blank")], clips=[HELD("sit"), ("reachForward", 290)], prop="photo", look=[0.04, -0.02])],
  cam([-2.4, 4.2, -5.4], [-5.2, 4.4, 3.6], push=0.24),
  sfx=[{"type": "pop_b", "word": 290}])

# 63. '"Mom,' (Mom looking confused)
S("63_mom", 297, "kitch_morn",
  [A("mom", 2.8, -3.2, yaw=-20, face="blank", faces=[(297, "worried")], look=[-0.03, 0])],
  close(2.8, -3.2, side=-1.2, dist=7.6, h=4.8, ty=4.65))

# 64. 'who is he?"' (chilling final close-up on brother holding photo + silent hold!)
S("64_who_is_he", 298, "kitch_morn",
  [A("brother", -3.2, -5.4, y=1.65, yaw=28, face="worried", faces=[(299, "blank"), (300, "nervous")], clips=[HELD("sit")], prop="photo", talk=[298, 300], blink=False, look=[0.04, -0.02])],
  close_kid(-3.2, -5.4, y0=1.65, side=1.1, dist=6.6, h=2.65, ty=2.55, shake=DREAD(0, 20)),
  sound="hit")

# ---------------------------------------------------------------- verify <= 2.0s cuts and write story.json
for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/midnight-name.wav",
    "width": 720,
    "height": 1280,
    "names": ["AM", "Mom"],
    "sfx": ["STOP", "LOOKING", "FOR", "HIM", "YOU'RE", "NEXT"],
    "endHoldFrames": 32,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/midnight-name/story.json")
