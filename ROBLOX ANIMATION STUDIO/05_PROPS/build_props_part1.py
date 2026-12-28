"""Builds playable `.blend` packs & showcase sheets for `Cars` and `Phones` (`05_PROPS/`) matched to ref sheets."""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
PROPS_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/05_PROPS"
for p in (STUDIO_DIR, MC_DIR, PROPS_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, _box
from vfx_library import setup_vfx_compositor
from props_library import spawn_car_prop, spawn_phone_prop


def setup_prop_stage(samples=48, w=1600, h=900, bg_strength=1.65):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = w; scene.render.resolution_y = h
    scene.render.fps = 24; scene.frame_start = 1; scene.frame_end = 24
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("PropStageW"); scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#3f4e66")
    bg.inputs["Strength"].default_value = bg_strength

    setup_vfx_compositor(scene, threshold=2.4, size=6, strength=0.22)

    for lname, energy, size, col, loc, target in [
        ("PropKey",  2500, 10.0, (1.00, 0.98, 0.95), (-6.0, -10.5, 7.5), (0, 0, 1.0)),
        ("PropFill", 1800, 10.0, (0.86, 0.92, 1.00), ( 7.0,  -9.5, 5.0), (0, 0, 1.0)),
        ("PropRim",  2300, 9.0,  (0.84, 0.93, 1.00), ( 0.0,   7.5, 6.0), (0, 0, 1.0)),
        ("PropTop",  1600, 12.0, (0.96, 0.98, 1.00), ( 0.0,  -2.0, 9.5), (0, 0, 0.8)),
    ]:
        ld = bpy.data.lights.new(lname, "AREA"); ld.energy = energy; ld.size = size; ld.color = col
        lo = bpy.data.objects.new(lname, ld); bpy.context.collection.objects.link(lo)
        lo.location = loc; lo.visible_glossy = False
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()

    flr_m = mat_solid("PropStudioFlr", "#2d384c", roughness=0.28, coat=0.35)
    wall_m = mat_solid("PropStudioWall", "#253042", roughness=0.80)
    _box("PropFloor", (80, 32, 0.2), (0, 0, -0.1), flr_m, bevel=0)
    _box("PropWall",  (80, 0.2, 20), (0, 9.5, 9.5), wall_m, bevel=0)
    return scene


def add_prop_label(text, x, y=-1.65, size=0.24, z=0.06):
    fd = bpy.data.curves.new("PLbl_" + text, type="FONT")
    fd.body = text; fd.size = size; fd.extrude = 0.014; fd.align_x = "CENTER"
    ob = bpy.data.objects.new("PLbl_" + text, fd); bpy.context.collection.objects.link(ob)
    ob.location = (x, y, z); ob.rotation_euler = (math.radians(38), 0, 0)
    ob.data.materials.append(mat_solid("PLbl_Wht", "#f2f5fa", roughness=0.32))
    return ob


def save_and_render(scene, folder, blend_name, png_name, cam_loc=(0, -13.5, 3.0), target=(0, 0, 1.0), lens=28):
    os.makedirs(folder, exist_ok=True)
    cd = bpy.data.cameras.new("PropCamD"); cd.lens = lens
    co = bpy.data.objects.new("PropCam", cd); bpy.context.collection.objects.link(co)
    co.location = cam_loc
    co.rotation_euler = (Vector(target) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, blend_name))
    scene.render.filepath = os.path.join(folder, png_name)
    bpy.ops.render.render(write_still=True)


def build_cars_pack():
    scene = setup_prop_stage(samples=48)
    slots = [
        (-8.2, "car_01_sedan",   "01. CAR_01 SEDAN",     0.0,  False),
        (-2.7, "car_02_suv",     "02. CAR_02 SUV",      42.0, True),
        ( 2.7, "police_cruiser", "03. POLICE CRUISER",   0.0,  False),
        ( 8.2, "delivery_truck", "04. DELIVERY TRUCK",   0.0,  False),
    ]
    for x, var, lbl, door, rr in slots:
        spawn_car_prop(f"Car_{var}", variant=var, loc=(x, 0.2, 0), rot=(0, 0, math.radians(34)), door_open_deg=door, roof_rack=rr)
        add_prop_label(lbl, x, y=-3.2, size=0.32)
    save_and_render(scene, os.path.join(PROPS_DIR, "Cars"), "cars_pack.blend", "cars_sheet.png",
                    cam_loc=(0, -21.2, 5.4), target=(0, 0.2, 1.0), lens=28)


def build_phones_pack():
    scene = setup_prop_stage(samples=48)
    ped_m = mat_solid("PedestalMat", "#38445c", roughness=0.32, coat=0.2)
    slots = [
        (-4.2, "phone_01_pro",       "01. PHONE_01 PRO",     2.7, -14),
        (-2.1, "phone_02_gaming",    "02. PHONE_02 GAMING",  2.7, -14),
        ( 0.0, "phone_02_gaming",    "03. GAMING RGB BACK",  2.7, 158),
        ( 2.1, "smartphone_call",    "04. INCOMING CALL",    2.7, -14),
        ( 4.2, "smartphone_cracked", "05. CRACKED ALERT",    2.7, -14),
    ]
    for idx, (px, var, lbl, sc, yaw) in enumerate(slots):
        _box(f"Ped_{idx}", (1.15, 0.90, 0.14), (px, 0, 0.07), ped_m, bevel=0.02)
        spawn_phone_prop(f"Phone_{idx}_{var}", variant=var, loc=(px, 0, 0.18), rot=(math.radians(-10), 0, math.radians(yaw)), scale=sc)
        add_prop_label(lbl, px, y=-1.35, size=0.19)
    save_and_render(scene, os.path.join(PROPS_DIR, "Phones"), "phones_pack.blend", "phones_sheet.png",
                    cam_loc=(0, -10.8, 2.3), target=(0, 0, 0.65), lens=28)


if __name__ == "__main__":
    build_cars_pack()
    build_phones_pack()
    print("STAGE5_PART1_PROPS_OK")
