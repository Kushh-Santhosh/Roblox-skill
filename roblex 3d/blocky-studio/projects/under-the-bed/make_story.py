"""Writes story.json for 'Under the Bed' R3 (reference-inspired realistic blocking, door opening/closing exit, oak floor, couple photo, round desk + pen cup, 9:16 720x1280, every shot <= 2.0 s, no BG music).
usage: .venv/bin/python projects/under-the-bed/make_story.py   (run from blocky-studio)"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["words"]

PAIR = {
    "neutralTalk": "bigHappy",
    "worried": "nervous",
    "nervous": "worried",
    "crying": "worried",
    "disgust": "deadpan",
    "deadpan": "blank",
    "blank": "worried",
    "smug": "bigHappy",
    "bigHappy": "laugh",
    "laugh": "happyArcs",
    "angryFrown": "grittedAngry",
}

ROOM_SUNNY = {
    "lights": {
        "hemi": {"sky": "#eef2f8", "ground": "#a88c72", "intensity": 1.85},
        "key": {"color": "#fff5e2", "intensity": 2.45, "from": [0.45, 0.80, 0.72], "shadow": True},
    },
    "fog": {"color": "#ece4da", "density": 0.0008},
    "post": {
        "toneMapping": "none", "exposure": 1.04,
        "bloom": {"strength": 0.18, "radius": 0.6, "threshold": 0.94},
        "ao": {"radius": 1.1, "intensity": 0.95},
        "grade": {"saturation": 1.08, "contrast": 1.03, "lift": [0, 0, 0], "gain": [1.02, 1.0, 0.98], "gamma": 1, "vignette": 0},
    },
}

ROOM_UNDER_BED = {
    "lights": {
        "hemi": {"sky": "#d2dae8", "ground": "#947c64", "intensity": 1.80},
        "key": {"color": "#ffe8cc", "intensity": 2.35, "from": [0.18, 0.32, 0.94], "shadow": True},
    },
    "fog": {"color": "#dcd4ca", "density": 0.0011},
    "post": {
        "toneMapping": "none", "exposure": 1.02,
        "bloom": {"strength": 0.18, "radius": 0.6, "threshold": 0.94},
        "ao": {"radius": 1.1, "intensity": 0.95},
        "grade": {"saturation": 1.02, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.0, 1.0, 1.02], "gamma": 1, "vignette": 0.03},
    },
}

def cam(target, pos, push=0.26, drift=(0.0, 0.0), fov=46, whip=False, shake=None, ease="smooth"):
    tx, ty, tz = target
    px, py, pz = pos
    dx, dy, dz = tx - px, ty - py, tz - pz
    keys = [
        {"f": -3 if whip else 0, "pos": [px, py, pz], "target": [tx, ty, tz], "ease": "snap" if whip else ease},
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
    }
    if sound:
        sh["sound"] = sound
    if sfx:
        sh["sfx"] = sfx
    shots.append(sh)

# 01. "I hid under the bed to" (Ref-style low wood-plank under-bed shot; face in upper-mid 45%, caption on planks below chin!)
S("01_hide_under_bed", 0, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_UNDER_BED,
  [A("narrator", -0.6, -5.8, yaw=0, face="nervous", faces=[(0, "nervous"), (18, "smug")], clips=[{"clip": "underBed", "at": 0}], look=[0.04, 0])],
  cam([-0.6, 0.35, -1.2], [0.0, 0.92, 4.4], push=0.20, fov=44, whip=True),
  sfx=[{"type": "whoosh-1", "at": 0}, {"type": "pop_soft_in", "at": 6}])

# 02. "test if my girlfriend Emma" (Cut to framed Couple Photo on nightstand/console, just like Ref 1.8s!)
S("02_couple_photo", 6, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [],
  cam([-5.75, 3.15, -3.5], [-4.2, 3.65, -0.4], push=0.22, fov=36),
  sfx=[{"type": "click", "at": 4}])

# 03. "really loved me." (Wide establishing couple bedroom showing bed, round desk, door, AND white shoes poking out under bed!)
S("03_shoes_poke_out", 11, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", -0.6, -0.55, yaw=180, face="nervous", clips=[{"clip": "underBed", "at": 0}])],
  cam([0.2, 2.2, -3.4], [4.8, 5.2, 8.6], push=0.26, fov=50),
  sfx=[{"type": "pop", "at": 4}])

# 04. "I left a fake breakup letter on the table" (Narrator seated comfortably upright on chair behind round table!)
S("04_fake_letter_desk", 14, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", 3.8, -2.8, yaw=88, y=1.15, face="smug", faces=[(0, "smug"), (22, "blank")], clips=[{"clip": "sit", "at": 0}, {"clip": "writeNote", "at": 0}], prop="pen", look=[0.04, 0.03])],
  cam([4.8, 4.3, -2.8], [6.8, 5.2, 2.6], push=0.22, fov=46, whip=True),
  sfx=[{"type": "whoosh_quick", "at": 0}, {"type": "pop_b", "at": 10}])

# 05. 'saying, "I\'m tired of you.' (Top-down readable breakup stationery w/ broken heart!)
S("05_letter_cu_1", 23, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [],
  cam([6.35, 2.9, -2.65], [6.35, 6.2, -0.45], push=0.08, drift=(-0.25, -0.05), fov=40),
  sfx=[{"type": "drop", "at": 2}])

# 06. 'Never call me again."' (Angled push over desk + pen cup + note)
S("06_letter_cu_2", 28, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [],
  cam([6.2, 2.9, -2.65], [7.8, 5.6, 0.2], push=0.14, drift=(-0.30, 0), fov=42),
  sfx=[{"type": "ting", "at": 2}])

# 07. "When Emma came home and read it," (Bedroom door swings OPEN as Emma steps inside!)
S("07_emma_opens_door", 32, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "opening"}, ROOM_SUNNY,
  [A("emma", -6.1, -11.4, yaw=8, face="blank", faces=[(0, "blank"), (20, "worried")], clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-6.1, -11.4]}, {"f": 40, "pos": [-5.2, -7.2]}], look=[0.02, 0.02])],
  cam([-5.8, 3.7, -9.6], [-2.2, 4.3, 1.2], push=0.26, fov=48),
  sfx=[{"type": "transition", "at": 0}, {"type": "extra_pop", "at": 10}])

# 08. "she stayed quiet for a moment," (Close-up on Emma at round desk eyeing the breakup letter)
S("08_emma_quiet", 39, "coupleBedroom", {"tableLetter": "breakup", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [A("emma", 4.0, -2.8, yaw=32, face="blank", faces=[(0, "blank"), (18, "smug")], look=[0.03, 0.04])],
  cam([4.0, 4.15, -2.8], [6.6, 4.65, 3.0], push=0.06, drift=(0.55, 0.0), fov=40),
  sfx=[{"type": "click", "at": 6}])

# 09. "then picked up a pen and wrote" (Emma seated comfortably upright on chair behind round oak table writing with pen!)
S("09_emma_writes", 45, "coupleBedroom", {"tableLetter": "breakup", "tablePen": False, "door": "open"}, ROOM_SUNNY,
  [A("emma", 3.8, -2.8, yaw=84, y=1.15, face="smug", faces=[(0, "smug"), (16, "happyArcs")], clips=[{"clip": "sit", "at": 0}, {"clip": "writeNote", "at": 0}], prop="pen", look=[0.04, 0.03])],
  cam([4.9, 4.25, -2.8], [7.6, 5.15, 2.6], push=0.22, fov=46),
  sfx=[{"type": "extra_click", "at": 6}])

# 10. "something underneath it." (Low bright wood-floor under-bed watch; face in mid-upper 46%, caption cleanly on wood planks!)
S("10_under_bed_watch", 52, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_UNDER_BED,
  [A("narrator", -0.6, -5.8, yaw=6, face="nervous", faces=[(0, "nervous"), (16, "worried")], clips=[{"clip": "underBed", "at": 0}], look=[0.04, 0])],
  cam([-0.6, 0.35, -1.2], [0.2, 0.92, 4.4], push=0.14, drift=(-0.25, 0), fov=42),
  sfx=[{"type": "riser_fear", "at": 0, "lead": 0.9}])

# 11. "Suddenly, she started dancing" (Emma dancing happily on open wood floor beside round desk; sneakers under bed in BG!)
S("11_emma_dance", 55, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -0.6, -0.55, yaw=180, face="worried", clips=[{"clip": "underBed", "at": 0}]),
      A("emma", 1.8, 0.8, yaw=-12, face="bigHappy", faces=[(0, "bigHappy"), (16, "laugh")], clips=[{"clip": "dance", "at": 0}]),
  ],
  cam([1.0, 3.2, -0.2], [4.2, 4.4, 9.2], push=0.26, fov=48, whip=True),
  sfx=[{"type": "whoosh-2", "at": 0}, {"type": "pop", "at": 8}])

# 12. "and grabbed her phone." (Emma pulling out glowing cyan phone cleanly inside frame)
S("12_grab_phone", 59, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.8, 0.6, yaw=22, face="laugh", faces=[(0, "laugh"), (18, "bigHappy")], clips=[{"clip": "holdPhone", "at": 6}], prop="phone")],
  cam([1.5, 3.75, 0.6], [5.8, 4.35, 8.2], push=0.22, fov=48),
  sfx=[{"type": "click", "at": 6}, {"type": "ting", "at": 14}])

# 13. '"Hey babe, that idiot' (Close 3/4 view showing Emma + cyan smartphone screen clearly)
S("13_hey_babe", 63, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.8, 0.6, yaw=-14, face="smug", faces=[(0, "smug"), (16, "bigHappy")], clips=[{"clip": "holdPhone", "at": 0}], talk=[63, 66], prop="phone")],
  cam([1.2, 3.85, 0.6], [-2.8, 4.3, 6.8], push=0.08, drift=(0.50, 0.0), fov=44),
  sfx=[{"type": "bell_pop", "at": 4}])

# 14. 'finally left me.' (Medium two-shot: Emma on phone + narrator sneakers sticking out under bed behind her)
S("14_finally_left_me", 67, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [
      A("narrator", -0.6, -0.55, yaw=180, face="disgust", clips=[{"clip": "underBed", "at": 0}]),
      A("emma", 2.0, -1.0, yaw=20, face="laugh", faces=[(0, "laugh"), (14, "smug")], clips=[{"clip": "holdPhone", "at": 0}], talk=[67, 69], prop="phone"),
  ],
  cam([0.8, 3.0, -1.0], [5.6, 3.9, 7.8], push=0.24, fov=48),
  sfx=[{"type": "hit", "at": 6}])

# 15. 'Now we can finally' (Emma celebrating on call — face in upper frame, ZERO caption collision!)
S("15_be_together", 70, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [A("emma", 1.8, 0.4, yaw=-8, face="bigHappy", faces=[(0, "bigHappy"), (16, "laugh")], clips=[{"clip": "holdPhone", "at": 0}], talk=[70, 75], prop="phone")],
  cam([1.4, 3.7, 0.4], [4.2, 4.3, 6.6], push=0.22, fov=46))

# 16. 'be together!"' (Well-lit under-bed cut: narrator crying on wood floor, face in mid-upper 46% clear of caption!)
S("16_together_react", 74, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_UNDER_BED,
  [A("narrator", -0.6, -5.8, yaw=0, face="crying", faces=[(0, "crying"), (18, "disgust")], clips=[{"clip": "underBed", "at": 0}], look=[0, -0.02])],
  cam([-0.6, 0.35, -1.2], [0.0, 0.95, 4.2], push=0.06, drift=(0.45, 0), fov=42, shake={"f0": 0, "f1": 24, "ampDeg": [0.8, 0.5]}),
  sound="hit")

# 17. "She hung up and" (Emma lowers phone with smug grin, turning toward open bedroom door)
S("17_hung_up", 76, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "open"}, ROOM_SUNNY,
  [A("emma", 0.6, -3.5, yaw=22, face="smug", faces=[(0, "smug"), (12, "bigHappy")], prop="phone")],
  cam([0.6, 3.85, -3.5], [3.2, 4.3, 2.8], push=0.24, fov=44),
  sfx=[{"type": "click", "at": 6}])

# 18. "walked out of the room." (Emma walks through bedroom doorway & CLOSES the hinged bedroom door behind her!)
S("18_walked_out_close_door", 80, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closing"}, ROOM_SUNNY,
  [A("emma", -4.8, -7.2, yaw=175, face="bigHappy", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [-4.8, -7.2]}, {"f": 32, "pos": [-6.1, -11.4]}])],
  cam([-5.8, 3.8, -9.8], [-1.8, 4.4, -0.5], push=0.22, fov=48),
  sfx=[{"type": "whoosh-3", "at": 0}, {"type": "click", "at": 26}])

# 19. "As soon as I heard the front door slam," (Clean wide entryway view — NO wall blocking camera -> front door slams shut!)
S("19_door_slam", 85, "coupleEntryway", {"door": "slamming"}, ROOM_SUNNY,
  [A("emma", 0.2, -4.0, yaw=172, face="smug", clips=[{"clip": "walk", "at": 0}],
     path=[{"f": 0, "pos": [0.2, -4.0]}, {"f": 28, "pos": [-0.3, -8.8]}])],
  cam([0.0, 3.8, -9.2], [0.4, 4.1, 2.6], push=0.24, fov=48, shake={"f0": 26, "f1": 46, "ampDeg": [2.4, 1.5], "decay": 0.85}),
  sfx=[{"type": "drop", "at": 26}, {"type": "extra_hit", "at": 28}])

# 20. "I crawled out from under the bed," (Crawling out on bright oak floor, camera tracks up cleanly so head never clips!)
S("20_crawl_out", 94, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closed"}, ROOM_UNDER_BED,
  [A("narrator", -0.6, -1.6, yaw=12, face="crying", faces=[(0, "crying"), (24, "worried")], clips=[{"clip": "crawlOut", "at": 0}])],
  {"fov": 48, "keys": [
      {"f": -3, "pos": [4.2, 2.4, 5.4], "target": [-0.6, 1.5, -1.2], "ease": "snap"},
      {"u": 1, "pos": [3.0, 3.9, 5.0], "target": [-0.6, 3.1, -1.2], "ease": "smooth"},
  ]},
  sfx=[{"type": "whoosh_quick", "at": 0}])

# 21. "completely heartbroken." (Tight emotional close-up: crying tears)
S("21_heartbroken", 101, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closed"}, ROOM_UNDER_BED,
  [A("narrator", -0.4, -1.6, yaw=12, face="crying", faces=[(0, "crying"), (20, "worried")], look=[0, 0.04])],
  cam([-0.4, 4.2, -1.6], [1.4, 4.4, 4.4], push=0.06, drift=(-0.75, 0.0), fov=38),
  sound="hit")

# 22. "I picked up the letter and" (Narrator picks up letter at desk cleanly)
S("22_picked_letter", 103, "coupleBedroom", {"tableLetter": "none", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", 3.8, -2.4, yaw=16, face="worried", faces=[(0, "worried"), (14, "blank")], clips=[{"clip": "readLetter", "at": 0}], prop="letterReply", look=[0.02, 0.04])],
  cam([3.8, 3.3, -2.0], [1.2, 4.2, 4.6], push=0.22, fov=44),
  sfx=[{"type": "pop_soft_in", "at": 4}])

# 23. "what she had written underneath my words." (Narrator stares stunned/shocked holding letter just below chest)
S("23_looked_words", 111, "coupleBedroom", {"tableLetter": "none", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", 3.8, -2.4, yaw=18, face="blank", faces=[(0, "blank"), (22, "nervous")], clips=[{"clip": "readLetter", "at": 0}], prop="letterReply", look=[0, 0.04])],
  cam([3.8, 4.1, -2.0], [5.8, 4.45, 3.6], push=0.08, drift=(0.65, 0), fov=40),
  sfx=[{"type": "riser", "at": 0, "lead": 1.2}])

# 24. 'It said, "I can see your' (Full reply paper cleanly in UPPER 58% above 71% caption line!)
S("24_reply_letter_cu", 118, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [],
  cam([6.35, 2.9, -2.15], [6.35, 6.45, 0.25], push=0.06, drift=(0.22, 0.04), fov=44),
  sfx=[{"type": "ting", "at": 4}])

# 25. 'feet under the bed, idiot."' (Low 3/4 side view on bright planks showing horizontal legs & white sneakers under bed!)
S("25_feet_reveal", 124, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", -0.6, -0.55, yaw=180, face="disgust", clips=[{"clip": "underBed", "at": 0}])],
  cam([-0.6, 0.65, -1.2], [3.4, 1.65, 2.0], push=0.24, drift=(0.0, 0.14), fov=42, whip=True),
  sfx=[{"type": "extra_hit", "at": 6}, {"type": "camera", "at": 10}])

# 26. "I'm going out to" (Comedic deadpan/disgust close-up, zero paper occlusion!)
S("26_buy_bread_react", 129, "coupleBedroom", {"tableLetter": "none", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", 2.0, -2.0, yaw=14, face="deadpan", faces=[(0, "deadpan"), (14, "disgust")], prop="letterReply", look=[0, 0.04])],
  cam([2.0, 4.2, -2.0], [0.2, 4.4, 4.2], push=0.06, drift=(0.45, 0.0), fov=38),
  sfx=[{"type": "bell_pop", "at": 8}])

# 27. 'buy bread."' + 1.0s comedic silent deadpan pullback hold
S("27_buy_bread_end", 133, "coupleBedroom", {"tableLetter": "reply", "tablePen": True, "door": "closed"}, ROOM_SUNNY,
  [A("narrator", 2.0, -2.0, yaw=14, face="disgust", faces=[(0, "disgust"), (18, "blank")], look=[0, 0.04])],
  cam([2.0, 4.1, -2.0], [1.4, 4.3, 4.0], push=-0.22, drift=(-0.45, 0.0), fov=42, shake={"f0": 4, "f1": 22, "ampDeg": [0.9, 0.6], "decay": 0.9}),
  sfx=[{"type": "snap", "at": 16}])

# ---------------------------------------------------------------- assign second face if shot has 1
for s in shots:
    for a in s.get("actors", []):
        fs = a.get("faces", [])
        if len(fs) == 1:
            fs.append({"f": 10, "v": PAIR.get(fs[0]["v"], "blank")})

out = {
    "audio": "audio/under-the-bed.wav",
    "width": 720,
    "height": 1280,
    "names": ["Emma"],
    "sfx": [],
    "endHoldFrames": 30,
    "shots": shots,
}
with open(os.path.join(HERE, "story.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(shots)} shots -> projects/under-the-bed/story.json")
