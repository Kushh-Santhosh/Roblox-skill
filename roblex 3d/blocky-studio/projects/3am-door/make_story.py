"""Writes story.json for 'The 3 AM Door' (Round 2: constant natural eyes, dynamic camera, wide/close variety, climax contrast).
usage: .venv/bin/python projects/3am-door/make_story.py   (run from blocky-studio)"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["words"]
fr = lambda i: round(W[i]["t"] * 30)

shots = []

# ---------------------------------------------------------------- scenes
BEDROOM_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#9eb2db", "ground": "#5c4838", "intensity": 1.65},
        "key": {"color": "#ffe2bc", "intensity": 2.8, "from": [0.35, 0.72, 0.85], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.94},
        "ao": {"radius": 1.3, "intensity": 1.0},
        "grade": {"saturation": 1.08, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.06, 1.0, 0.94], "gamma": 1, "vignette": 0},
    },
}
DARK_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#7c90b8", "ground": "#3a353a", "intensity": 1.45},
        "key": {"color": "#ecdcc8", "intensity": 2.35, "from": [0.4, 0.75, 0.8], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 1.0,
        "bloom": {"strength": 0.22, "radius": 0.65, "threshold": 0.94},
        "ao": {"radius": 1.4, "intensity": 1.1},
        "grade": {"saturation": 1.02, "contrast": 1.05, "lift": [0, 0, 0], "gain": [0.98, 0.99, 1.03], "gamma": 1, "vignette": 0},
    },
}
CLIMAX_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#52668e", "ground": "#1c1a22", "intensity": 0.95},
        "key": {"color": "#d4e2ff", "intensity": 2.65, "from": [0.45, 0.65, 0.78], "shadow": True},
    },
    "post": {
        "toneMapping": "none", "exposure": 0.92,
        "bloom": {"strength": 0.24, "radius": 0.7, "threshold": 0.93},
        "ao": {"radius": 1.5, "intensity": 1.25},
        "grade": {"saturation": 1.04, "contrast": 1.12, "lift": [0, 0, 0], "gain": [0.92, 0.96, 1.08], "gamma": 1, "vignette": 0},
    },
}
KITCH_LIGHTS = {
    "lights": {
        "hemi": {"sky": "#e6ddd2", "ground": "#8a7a6a", "intensity": 1.9},
        "key": {"color": "#ffe8c6", "intensity": 2.5, "from": [0.45, 0.8, 0.7], "shadow": True},
    },
    "fog": {"color": "#d8dce6", "density": 0.0022},
}

SCENES = {
    "bed_empty": dict(
        set="bedroom",
        setParams={"doorVisible": False, "clockText": "3:00"},
        look="NIGHT_HOUSE",
        lookOverrides=BEDROOM_LIGHTS,
        shadow={"focus": [0, 2, -6], "extent": 26},
    ),
    "bed_door": dict(
        set="bedroom",
        setParams={"doorVisible": True, "doorOpen": 0.0, "doorGlow": 0.7, "clockText": "3:00"},
        look="NIGHT_HOUSE",
        lookOverrides=BEDROOM_LIGHTS,
        shadow={"focus": [0, 2, -6], "extent": 26},
    ),
    "bed_ajar": dict(
        set="bedroom",
        setParams={"doorVisible": True, "doorOpen": 0.58, "doorGlow": 0.9, "clockText": "3:00"},
        look="NIGHT_HOUSE",
        lookOverrides=BEDROOM_LIGHTS,
        shadow={"focus": [1, 2, -7], "extent": 26},
    ),
    "kitchen": dict(
        set="kitchen",
        setParams={
            "table": {"x": -4.0, "z": -7.8, "yaw": 0, "length": 10.0, "width": 2.4, "height": 2.8, "color": "#c8a468"},
            "chairs": [{"x": -5.5, "z": -9.4, "yaw": 12}, {"x": -2.5, "z": -9.4, "yaw": -12}],
        },
        look="INTERIOR_NEUTRAL",
        lookOverrides=KITCH_LIGHTS,
        shadow={"focus": [0, 2, -4], "extent": 26},
    ),
    "dark": dict(
        set="darkHouse",
        setParams={"upstairsDoorOpen": 0.48},
        look="NIGHT_HOUSE",
        lookOverrides=DARK_LIGHTS,
        shadow={"focus": [-2, 3, -5], "extent": 32},
    ),
    "climax": dict(
        set="darkHouse",
        setParams={"upstairsDoorOpen": 0.62},
        look="NIGHT_HOUSE",
        lookOverrides=CLIMAX_LIGHTS,
        shadow={"focus": [-9, 7, -9], "extent": 26},
    ),
}

# ---------------------------------------------------------------- helpers
# Constant white-sclera eyes only (no hollowShock solid-black eye swaps)
PAIR = {
    "neutralTalk": "eyesClosedTalk",
    "bigHappy": "smug",
    "smug": "bigHappy",
    "worried": "nervous",
    "nervous": "worried",
    "blank": "worried",
    "deadpan": "blank",
    "dotSmile": "happyArcs",
    "happyArcs": "dotSmile",
    "angryFrown": "angryTalk",
    "angryTalk": "angryFrown",
    "scream": "nervous",
    "grittedAngry": "angryTalk",
    "disgust": "deadpan",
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


def cam(target, frm, push=0.28, whip=None, out=None, shake=None, fov=45, rise=0, pan=None, to=None):
    t = list(target)
    p0 = list(frm)
    near = math.dist(p0, t) < 9.5
    p1 = list(to) if to else [p0[i] + (t[i] - p0[i]) * (min(push, 0.06) if near else push * 1.3) for i in range(3)]
    p1[1] += rise
    if not to:
        p1[0] += (1.1 if near else 0.9) * (1 if p0[0] >= t[0] else -1) * (-1 if len(shots) % 2 else 1)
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


def med(x, z, side=2.6, dist=11.2, h=4.4, ty=4.0, y0=0.0, **kw):
    return cam([x, y0 + ty, z], [x + side, y0 + h, z + dist], **kw)


def close(x, z, side=1.3, dist=7.6, h=4.8, ty=4.7, y0=0.0, **kw):
    return cam([x, y0 + ty, z], [x + side, y0 + h, z + dist], **kw)


def track(target, frm, delta, push=0.0, shake=None, fov=45):
    t1 = [target[i] + delta[i] for i in range(3)]
    p1 = [frm[i] + delta[i] + (t1[i] - frm[i] - delta[i]) * push for i in range(3)]
    c = {"fov": fov, "keys": [{"u": 0, "pos": list(frm), "target": list(target)}, {"u": 1, "pos": p1, "target": t1, "ease": "linear"}]}
    if shake:
        c["shake"] = shake
    return c


IMPACT = lambda f=0: [{"f0": f, "f1": f + 10, "ampDeg": [0.5, 0.5], "mode": "alt", "decay": 0.75}]
DREAD = lambda f=0, n=32: [{"f0": f, "f1": f + n, "ampDeg": [0.25, 0.35], "mode": "random"}]

DUST_MOTES = {"type": "embers", "count": 160, "box": [28, 12, 22], "centre": [0, 5, -4], "size": 0.14, "gain": 0.55, "rise": 0.35, "wind": [0.15, 0, 0.05]}
BED_DUST = {"type": "embers", "count": 70, "box": [20, 10, 18], "centre": [0, 5, -4], "size": 0.12, "gain": 0.45, "rise": 0.25, "wind": [0.08, 0, 0.04]}


def S(sid, cue, scene, actors, camera, vfx=(), sound=None, sfx=(), **kw):
    s = {"id": sid, "cue": cue, **SCENES[scene], "actors": actors, "camera": camera}
    if vfx:
        s["vfx"] = list(vfx)
    if sound:
        s["sound"] = sound
    if sfx:
        s["sfx"] = list(sfx)
    s.update(kw)
    shots.append(s)


# ---------------------------------------------------------------- 34 shots (174 words, ~50 s)
# 1. Wide bedroom 3 AM establishing shot (bed, clock, window, rug, bookshelf)
S("01_3am", 0, "bed_empty",
  [A("me", -3.0, -5.2, yaw=18, face="worried", faces=[(4, "nervous")], talk=True, look=[0.04, 0])],
  cam([-1.2, 4.2, -7.2], [9.5, 7.2, 7.8], push=0.28, fov=47),
  vfx=[BED_DUST],
  sfx=[{"type": "clock_tick", "at": 0, "dur": 2.4, "gain": -4}])

# 2. Mysterious door appears (no face-blocking handUpQuick; shrugOut keeps face + door clear)
S("02_door_appears", 6, "bed_door",
  [A("me", -2.2, -5.8, yaw=36, face="blank", faces=[(9, "scream")], clips=[("shrugOut", 8)], talk=True, look=[0.04, -0.02])],
  cam([0.8, 4.1, -8.8], [-5.8, 4.5, 2.2], whip=-6.8, push=0.25, fov=45),
  vfx=[BED_DUST],
  sound="hit",
  sfx=[{"type": "whoosh_air", "at": 0}, {"type": "bell_pop", "word": 9}])

# 3. The weirdest part? (tight close-up)
S("03_weirdest", 13, "bed_door",
  [A("me", -0.8, -5.2, yaw=15, face="smug", faces=[(14, "worried")], clips=[("shrugOut", 13)], talk=True)],
  close(-0.8, -5.2, side=1.3, dist=7.6, h=4.8, ty=4.7),
  sfx=[{"type": "pop_soft", "at": 0}])

# 4. Nobody else can see it (staggered triangle depth in front of empty back wall)
S("04_nobody_sees", 16, "bed_empty",
  [A("me", -2.1, -4.6, yaw=35, face="worried", faces=[(19, "nervous")], clips=[("pointUp", 17)], talk=True, look=[0.03, 0]),
   A("mom", 0.9, -6.4, yaw=-25, face="blank", faces=[(18, "deadpan")], look=[-0.03, 0]),
   A("dad", 3.3, -5.3, yaw=-38, face="deadpan", faces=[(19, "angryFrown")], look=[-0.04, 0])],
  cam([0.7, 4.1, -5.6], [0.6, 4.7, 7.6], push=0.26, fov=45),
  sfx=[{"type": "pop_c", "word": 19}])

# 5. I told my parents (wide-medium kitchen with table+chairs behind actors; staggered depth)
S("05_told_parents", 21, "kitchen",
  [A("me", -1.9, -2.2, yaw=55, face="worried", faces=[(23, "nervous")], clips=[("shrugOut", 22)], talk=True, look=[0.04, 0]),
   A("mom", 0.9, -3.5, yaw=-45, face="angryFrown", faces=[(23, "deadpan")], look=[-0.04, 0]),
   A("dad", 2.9, -4.6, yaw=-60, face="deadpan", faces=[(24, "smug")], look=[-0.04, 0])],
  cam([0.5, 4.0, -3.6], [0.5, 4.8, 12.2], push=0.28, fov=45),
  sfx=[{"type": "transition", "at": 0}])

# 6. They said I was imagining things (staggered two-shot)
S("06_imagining", 25, "kitchen",
  [A("mom", 0.7, -3.2, yaw=-15, face="angryFrown", faces=[(29, "deadpan")], clips=[("shrugOut", 27)], look=[-0.03, 0]),
   A("dad", 3.1, -4.4, yaw=-24, face="smug", faces=[(30, "bigHappy")], look=[-0.02, 0])],
  cam([1.9, 4.1, -3.8], [1.2, 4.5, 6.8], push=0.25, fov=43),
  sfx=[{"type": "pop_soft_in", "word": 30}])

# 7. So one night, I decided to open it
S("07_open_door", 32, "bed_ajar",
  [A("me", -0.8, -6.6, yaw=70, face="nervous", faces=[(36, "deadpan"), (38, "worried")], clips=[("reachForward", 38)], talk=True, look=[0.04, 0])],
  cam([1.2, 4.1, -8.8], [-5.2, 4.5, 0.6], push=0.28, fov=45),
  vfx=[BED_DUST],
  sound="hit",
  sfx=[{"type": "transition", "at": 0}, {"type": "click", "word": 38}])

# 8. Behind the door was an exact copy of my house (true wide establishing shot of darkHouse)
S("08_copy_house", 40, "dark",
  [A("me", -9.6, -10.2, y=6.0, yaw=110, face="nervous", faces=[(45, "blank")], look=[0.03, 0.02], talk=True)],
  cam([-3.2, 5.2, -7.2], [10.5, 10.6, 8.8], whip=7.5, push=0.28, fov=48),
  vfx=[DUST_MOTES],
  sound="hit",
  sfx=[{"type": "whoosh_air", "at": 0}])

# 9. except everything was dark (tight close-up on landing)
S("09_dark", 50, "dark",
  [A("me", -10.5, -10.2, y=6.0, yaw=95, face="worried", faces=[(53, "nervous")], talk=True, look=[0.04, 0])],
  close(-10.5, -10.2, side=1.6, dist=7.6, h=4.8, ty=4.7, y0=6.0),
  vfx=[DUST_MOTES])

# 10. and covered in dust (wide dusty living room pan)
S("10_dust", 54, "dark",
  [A("me", -10.5, -10.2, y=6.0, yaw=105, face="nervous", faces=[(56, "worried")], talk=True)],
  cam([4.5, 3.8, -7.2], [11.5, 5.8, 6.2], push=0.30, fov=46),
  vfx=[DUST_MOTES],
  sfx=[{"type": "pop_b", "at": 0}, {"type": "drip", "word": 55, "gain": -4}])

# 11. I slowly walked downstairs
S("11_walk_downstairs", 58, "dark",
  [A("me", -9.5, -10.2, y=6.0, yaw=90, face="nervous", faces=[(60, "worried")],
     clips=[HELD("walk")], path=[{"f": 0, "pos": [-9.5, -10.2], "y": 6.0}, {"u": 1, "pos": [-1.2, -10.2], "y": 0.5}], talk=True)],
  track([-9.5, 9.7, -10.2], [-2.5, 10.1, -0.5], [8.3, -5.5, 0.0], push=0.08),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 12. and saw my family (staggered depth)
S("12_saw_family", 62, "dark",
  [A("me", -0.5, -7.8, yaw=52, face="blank", faces=[(64, "worried")], talk=True, look=[0.04, 0]),
   A("mom", 4.8, -3.2, yaw=-108, face="nervous", faces=[(65, "worried")], look=[-0.04, 0]),
   A("dad", 7.4, -5.2, yaw=-118, face="blank", faces=[(65, "nervous")], look=[-0.04, 0])],
  cam([4.2, 4.0, -4.6], [-4.8, 4.8, 4.2], push=0.28),
  vfx=[DUST_MOTES],
  sound="hit")

# 13. standing in the living room (staggered)
S("13_living_room", 66, "dark",
  [A("mom", 4.6, -3.0, yaw=-32, face="worried", faces=[(69, "nervous")], look=[-0.04, 0]),
   A("dad", 7.2, -4.8, yaw=-40, face="nervous", faces=[(69, "worried")], look=[-0.04, 0])],
  cam([5.8, 4.1, -4.0], [3.6, 4.5, 7.6], push=0.28),
  vfx=[DUST_MOTES])

# 14. But they looked terrified when they saw me (no arm-over-face blocking)
S("14_terrified", 71, "dark",
  [A("mom", 4.5, -3.3, yaw=-25, face="scream", faces=[(75, "nervous")], clips=[("shrugOut", 73)], look=[-0.03, 0]),
   A("dad", 7.2, -4.5, yaw=-32, face="worried", faces=[(76, "scream")], look=[-0.04, 0])],
  cam([5.8, 4.3, -3.8], [4.4, 4.7, 6.4], whip=7.0, push=0.26),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh_short", "at": 0}, {"type": "pop_soft", "word": 74}])

# 15. My mom immediately grabbed my arm and whispered,
S("15_mom_grabbed", 79, "dark",
  [A("me", 1.2, -3.6, yaw=82, face="nervous", faces=[(83, "worried")], talk=[79, 86], look=[0.04, 0]),
   A("mom", 3.9, -3.6, yaw=-85, face="nervous", faces=[(82, "scream")], clips=[("reachForward", 82)], look=[-0.04, 0])],
  cam([2.5, 4.1, -3.6], [2.4, 4.5, 6.8], push=0.26),
  vfx=[DUST_MOTES],
  sound="hit",
  sfx=[{"type": "whoosh_quick", "word": 82}])

# 16. "You need to get back (tight close-up, arm clear of face)
S("16_get_back", 87, "dark",
  [A("mom", 3.9, -3.6, yaw=-28, face="nervous", faces=[(90, "scream")], clips=[("shrugOut", 88)], talk=True, look=[-0.04, 0])],
  close(3.9, -3.6, side=-1.3, dist=7.6, h=4.8, ty=4.7),
  vfx=[DUST_MOTES])

# 17. before it notices you're here." (tight close-up)
S("17_notices_here", 92, "dark",
  [A("me", 1.2, -3.6, yaw=28, face="worried", faces=[(94, "nervous")], look=[0.04, -0.02])],
  close(1.2, -3.6, side=1.3, dist=7.6, h=4.8, ty=4.7),
  vfx=[DUST_MOTES],
  sfx=[{"type": "pop_soft_in", "word": 94}])

# 18. I asked her what she meant,
S("18_what_meant", 97, "dark",
  [A("me", 1.2, -3.6, yaw=25, face="worried", faces=[(100, "blank")], clips=[("shrugOut", 98)], talk=True)],
  close(1.2, -3.6, side=1.4, dist=7.8, h=4.8, ty=4.7),
  vfx=[DUST_MOTES])

# 19. but suddenly, (tight shock close-up + whip-in + impact shake)
S("19_suddenly", 103, "dark",
  [A("me", 1.2, -3.6, yaw=18, face="nervous", faces=[(104, "scream")], look=[-0.04, -0.05], talk=True)],
  close(1.2, -3.6, side=1.2, dist=7.5, h=4.7, ty=4.7, whip=5.5, shake=IMPACT(0)),
  sound="hit")

# 20. I heard footsteps coming from upstairs.
S("20_footsteps", 106, "dark",
  [],
  cam([-11.5, 9.2, -10.2], [2.5, 3.2, -1.5], push=0.30, fov=46),
  vfx=[DUST_MOTES],
  sfx=[{"type": "pop_b", "at": 0}])

# 21. My dad looked at me and said,
S("21_dad_looked", 111, "dark",
  [A("dad", 6.2, -4.4, yaw=-35, face="angryFrown", faces=[(114, "worried")], talk=True, look=[-0.04, 0])],
  close(6.2, -4.4, side=-1.5, dist=7.8, h=4.8, ty=4.7, whip=-6.5),
  vfx=[DUST_MOTES],
  sfx=[{"type": "whoosh_short", "at": 0}])

# 22. "Don't turn around.
S("22_dont_turn", 118, "dark",
  [A("dad", 6.2, -4.4, yaw=-30, face="angryTalk", faces=[(119, "nervous")], clips=[("pointUp", 118)], talk=True, look=[-0.04, 0])],
  close(6.2, -4.4, side=-1.3, dist=7.6, h=4.8, ty=4.7),
  sound="hit")

# 23. Whatever you do, (side-angled tight close-up)
S("23_whatever_do", 121, "dark",
  [A("me", 1.4, -3.4, yaw=12, face="nervous", faces=[(122, "worried")], blink=False, look=[-0.03, 0])],
  close(1.4, -3.4, side=-1.8, dist=7.6, h=4.8, ty=4.7),
  vfx=[DUST_MOTES])

# 24. don't let it see your face." (3-person wide-medium)
S("24_see_face", 124, "dark",
  [A("me", 1.4, -3.4, yaw=20, face="nervous", faces=[(127, "worried")]),
   A("mom", 4.4, -3.6, yaw=-40, face="scream", faces=[(126, "nervous")], look=[-0.04, -0.03]),
   A("dad", 6.6, -4.5, yaw=-50, face="nervous", faces=[(127, "angryTalk")], talk=[124, 129], look=[-0.04, -0.03])],
  cam([4.0, 4.1, -3.8], [-1.8, 4.6, 7.6], push=0.26),
  vfx=[DUST_MOTES])

# 25. Then I heard my own (whip-in reaction close-up from right)
S("25_own_voice", 130, "dark",
  [A("me", 1.4, -3.4, yaw=15, face="blank", faces=[(133, "nervous")], talk=True, look=[-0.05, 0])],
  close(1.4, -3.4, side=2.0, dist=7.6, h=4.8, ty=4.7, whip=5.0),
  sfx=[{"type": "pop_soft", "word": 134}])

# 26. voice coming from behind me. (low-ish push-in showing dark stairs looming behind)
S("26_behind_me", 135, "dark",
  [A("me", 1.4, -3.4, yaw=15, face="worried", faces=[(137, "nervous")], talk=True, blink=False, look=[-0.05, -0.02])],
  cam([0.2, 4.6, -4.4], [3.2, 4.6, 5.2], push=0.28),
  vfx=[DUST_MOTES])

# 27. "Mom? Dad?
S("27_mom_dad", 140, "dark",
  [A("mom", 4.2, -3.6, yaw=-26, face="scream", faces=[(141, "nervous")], look=[-0.04, -0.04]),
   A("dad", 6.9, -4.2, yaw=-34, face="nervous", faces=[(141, "scream")], look=[-0.04, -0.04])],
  cam([5.5, 4.2, -3.9], [4.2, 4.6, 6.4], push=0.25),
  vfx=[DUST_MOTES],
  sound="hit",
  sfx=[{"type": "riser_fear", "at": 0, "lead": 7.15}])

# 28. Who is that standing with you?"
S("28_who_is_that", 142, "dark",
  [A("me", 1.4, -3.4, yaw=12, face="nervous", faces=[(145, "scream")], blink=False, look=[0, -0.04])],
  close(1.4, -3.4, side=-1.5, dist=7.6, h=4.8, ty=4.7),
  vfx=[DUST_MOTES])

# 29. I slowly turned around,
S("29_turned_around", 148, "dark",
  [A("me", 1.4, -3.4, yaw=None, face="worried", faces=[(150, "nervous")],
     path=[{"f": 0, "pos": [1.4, -3.4]}, {"u": 1, "pos": [0.8, -3.4]}], talk=True)],
  cam([1.1, 4.3, -3.4], [-4.5, 4.6, 0.2], push=0.26),
  vfx=[DUST_MOTES])

# 30. and standing at the top of the stairs (climax lighting! dramatic low-angle whip-in)
S("30_top_stairs", 152, "climax",
  [A("doppelganger", -11.5, -9.8, y=6.0, yaw=110, face="blank", faces=[(156, "smug")], look=[0.02, 0.04])],
  cam([-11.5, 9.8, -9.8], [-2.5, 3.6, -2.0], whip=7.5, push=0.26, fov=45),
  vfx=[DUST_MOTES],
  sound="hit",
  sfx=[{"type": "riser_burst", "at": 0, "lead": 2.31}, {"type": "whoosh_air", "at": 0}])

# 31. was another version of me. (medium-close from lower right)
S("31_another_me", 160, "climax",
  [A("doppelganger", -11.5, -9.8, y=6.0, yaw=110, face="smug", faces=[(162, "bigHappy")], look=[0.01, 0.03])],
  cam([-11.5, 10.3, -9.8], [-2.8, 9.6, -3.8], push=0.24),
  vfx=[DUST_MOTES],
  sfx=[{"type": "pop_c", "word": 162}])

# 32. It smiled and said, (tight terrified reaction close-up on me)
S("32_it_smiled", 165, "climax",
  [A("me", 1.0, -3.8, yaw=-45, face="nervous", faces=[(167, "scream")], look=[-0.04, -0.05], talk=True)],
  close(1.0, -3.8, side=-1.4, dist=7.6, h=4.8, ty=4.7),
  vfx=[DUST_MOTES])

# 33. "Finally. (whip-in tight close-up on doppelganger)
S("33_finally", 169, "climax",
  [A("doppelganger", -11.5, -9.8, y=6.0, yaw=110, face="smug", faces=[(169, "bigHappy")], talk=True, blink=False)],
  cam([-11.5, 10.6, -9.8], [-4.2, 10.7, -6.8], whip=-5.5, push=0.06),
  sound="hit")

# 34. I found the door." (low-angle dread close-up on doppelganger)
S("34_found_door", 170, "climax",
  [A("doppelganger", -11.5, -9.8, y=6.0, yaw=110, face="bigHappy", faces=[(172, "smug"), (173, "bigHappy")], talk=[170, 173], blink=False, look=[0, 0.02])],
  cam([-11.5, 10.7, -9.8], [-4.6, 9.6, -6.6], push=0.06, shake=DREAD(0, 36)),
  vfx=[DUST_MOTES])

# ---------------------------------------------------------------- write story.json
for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/3am-door.wav",
    "names": ["AM", "Mom", "Dad"],
    "sfx": [],
    "endHoldFrames": 32,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/3am-door/story.json")
