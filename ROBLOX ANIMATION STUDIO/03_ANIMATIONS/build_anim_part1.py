"""Builds playable `.blend` packs & studio showcase renders for Walking, Running, Fighting & Reactions (`03_ANIMATIONS/`)."""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
ANIM_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/03_ANIMATIONS"
for p in (STUDIO_DIR, MC_DIR, ANIM_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, _box
from anim_library import resolve_rig, apply_animation


def setup_anim_stage(samples=42, w=1600, h=900, floor_len=64.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = w; scene.render.resolution_y = h
    scene.render.fps = 24
    scene.frame_start = 1; scene.frame_end = 25
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("AnimStageW"); scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#6e7e96")
    bg.inputs["Strength"].default_value = 0.72

    key = bpy.data.lights.new("Key", "AREA"); key.energy = 1100; key.size = 7.0; key.color = (1.0, 0.97, 0.93)
    ko = bpy.data.objects.new("Key", key); bpy.context.collection.objects.link(ko)
    ko.location = (-4.5, -7.5, 5.5)
    ko.rotation_euler = (Vector((0, 0, 1.1)) - ko.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA"); rim.energy = 520; rim.size = 6.0; rim.color = (0.82, 0.90, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (4.5, 6.0, 4.5)
    ro.rotation_euler = (Vector((0, 0, 1.1)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("StageFloor", (floor_len, 14, 0.2), (0, 0, -0.1), mat_solid("StgFlr", "#7b8a9f", roughness=0.68), bevel=0)
    _box("StageWall",  (floor_len, 0.2, 12), (0, 5.0, 5.8), mat_solid("StgWall", "#8494aa", roughness=0.85), bevel=0)
    return scene


def add_floor_label(text, x, y=-1.35):
    fd = bpy.data.curves.new("Lbl_" + text, type="FONT")
    fd.body = text; fd.size = 0.25; fd.extrude = 0.018; fd.align_x = "CENTER"
    ob = bpy.data.objects.new("Lbl_" + text, fd); bpy.context.collection.objects.link(ob)
    ob.location = (x, y, 0.09); ob.rotation_euler = (math.radians(38), 0, 0)
    ob.data.materials.append(mat_solid("Lbl_Wht", "#f2f4f8", roughness=0.4))
    return ob


def build_pack(category, items, blend_name, png_name, cam_dist=-11.5, spacing=2.35, yaw=40.0, lens=28):
    """Spawns animated Main Character lineup for a category, saves playable .blend & renders keyframe preview PNG."""
    scene = setup_anim_stage(samples=42, floor_len=64.0)
    from build_main_char import build_main_character

    half = (len(items) - 1) * 0.5
    peak_frames = []
    for idx, (anim_name, label, peak_f, loops) in enumerate(items):
        x = (idx - half) * spacing
        px_name = f"MC_{anim_name}"
        build_main_character(name=px_name, loc=(x, 0, 0), yaw_deg=yaw)
        rig = resolve_rig(px_name)
        apply_animation(rig, category, anim_name, start_frame=1, speed=1.0, loops=loops)
        add_floor_label(label, x)
        peak_frames.append(peak_f)

    # Set scene to showcase frame (`average peak action frame`) for clear crisp silhouette render
    scene.frame_set(peak_frames[0])

    # Camera framed symmetrically across lineup (`lens=28` keeps all 4..6 poses cleanly inside frame!)
    cd = bpy.data.cameras.new("PackCamD"); cd.lens = lens
    cam = bpy.data.objects.new("PackCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam
    cam.location = (0.0, cam_dist, 1.95)
    cam.rotation_euler = (Vector((0.0, 0.0, 1.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    out_dir = os.path.join(ANIM_DIR, category)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, blend_name))
    scene.render.filepath = os.path.join(out_dir, png_name)
    bpy.ops.render.render(write_still=True)


def main():
    build_pack("Walking", [
        ("casual_walk",    "01. CASUAL",    10, 2),
        ("confident_walk", "02. CONFIDENT", 10, 2),
        ("angry_stomp",    "03. ANGRY",     10, 2),
        ("sad_walk",       "04. SAD",       10, 2),
        ("sneak_tiptoe",   "05. SNEAK",     10, 2),
    ], "walking_pack.blend", "walking_sheet.png", cam_dist=-10.8, spacing=2.30, yaw=46.0, lens=28)

    build_pack("Running", [
        ("normal_run",   "01. NORMAL RUN",   10, 2),
        ("panic_sprint", "02. PANIC SPRINT", 10, 2),
        ("hero_dash",    "03. HERO DASH",    10, 2),
        ("tired_jog",    "04. TIRED JOG",    10, 2),
    ], "running_pack.blend", "running_sheet.png", cam_dist=-9.6, spacing=2.45, yaw=48.0, lens=28)

    build_pack("Fighting", [
        ("punch_right_hook", "01. HOOK",   13, 1),
        ("punch_combo_123",  "02. COMBO",  12, 1),
        ("block_guard",      "03. GUARD",  13, 1),
        ("kick_roundhouse",  "04. KICK",   13, 1),
        ("hit_recoil",       "05. HIT",     6, 1),
        ("weapon_swing",     "06. SWING",  14, 1),
    ], "fighting_pack.blend", "fighting_sheet.png", cam_dist=-13.2, spacing=2.45, yaw=34.0, lens=28)

    build_pack("Reactions", [
        ("shocked_gasp",       "01. GASP",      8, 1),
        ("double_take",        "02. DOUBLE",   13, 1),
        ("confused_tilt",      "03. CONFUSED", 11, 1),
        ("suspicious_squint",  "04. SQUINT",   13, 1),
        ("pointing_accusing",  "05. POINT",    11, 1),
        ("step_back_startled", "06. RECOIL",    9, 1),
    ], "reactions_pack.blend", "reactions_sheet.png", cam_dist=-12.8, spacing=2.30, yaw=28.0, lens=28)

    print("ANIM PART 1 PACKS BUILT & RENDERED SUCCESSFULLY")


if __name__ == "__main__":
    main()
