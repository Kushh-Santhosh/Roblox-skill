"""Builds & renders reusable White Story Poster Boards in Blender 5.3+ (`05_PROPS/Accessories/poster_boards.blend`)."""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
STREET_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/Streets/StoryStreet"
ACC_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/05_PROPS/Accessories"
for p in (STUDIO_DIR, MC_DIR, STREET_DIR, ACC_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, _box
from build_story_street import spawn_poster_sign


def build_poster_boards_pack():
    os.makedirs(ACC_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = 40; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("PW"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = _hex("#2c384e")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.4
    for ln, en, lc in [("Key", 1600, (-4, -6, 5)), ("Fill", 1000, (5, -5, 3))]:
        ld = bpy.data.lights.new(ln, "AREA"); ld.energy = en; ld.size = 6.0
        lo = bpy.data.objects.new(ln, ld); bpy.context.collection.objects.link(lo)
        lo.location = lc; lo.visible_glossy = False
        lo.rotation_euler = (Vector((0, 0, 1.0)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    _box("Flr", (30, 16, 0.2), (0, 0, -0.1), mat_solid("PFlr", "#242e40", roughness=0.35), bevel=0)

    specs = [
        ("Board_LoudBoy",   "UP HERE,",    "LOUD BOY!",    "^",  False, (-3.6, 0, 1.65)),
        ("Board_LookUp",    "LOOK UP!!!",  "",             "^",  False, (-1.2, 0, 1.65)),
        ("Board_SoupToo",   "I LIKE SOUP", "TOO!",         None, True,  ( 1.2, 0, 1.65)),
        ("Board_HiMilo",    "HI MILO!",    "I'M LUCY",     None, True,  ( 3.6, 0, 1.65)),
        ("Board_RightHere", "I'M RIGHT",   "HERE",         None, False, (-1.6, 0, 0.55)),
        ("Board_Sorry",     "SORRY I COULDN'T", "COME DOWN.", None, True, ( 1.6, 0, 0.55)),
    ]
    for nm, l1, l2, arr, hrt, lc in specs:
        spawn_poster_sign(nm, l1, l2, arrow=arr, heart=hrt, loc=lc, scale=1.45)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ACC_DIR, "poster_boards.blend"))
    cd = bpy.data.cameras.new("PC"); cd.lens = 30
    co = bpy.data.objects.new("PC", cd); bpy.context.collection.objects.link(co)
    co.location = (0, -9.2, 1.3); co.rotation_euler = (Vector((0, 0, 1.1)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.filepath = os.path.join(ACC_DIR, "poster_boards_sheet.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_poster_boards_pack()
    print("STAGE5_ADDON_BOARDS_OK")
