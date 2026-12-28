"""Builds playable `.blend` packs & studio showcase renders for Emotions, Death & Multi-Cast Reel Demo (`03_ANIMATIONS/`)."""
import math
import os
import subprocess
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
GF_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Girlfriend"
FAM_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
VIL_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
NPC_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs"
ANIM_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/03_ANIMATIONS"
for p in (STUDIO_DIR, MC_DIR, GF_DIR, FAM_DIR, VIL_DIR, NPC_DIR, ANIM_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _hex, mat_solid, _box
from build_girlfriend import build_girlfriend
from build_family import build_dad
from build_villains import build_main_villain
from build_npcs_modern import build_police_officer
from anim_library import resolve_rig, apply_animation, apply_static_pose
from build_anim_part1 import setup_anim_stage, add_floor_label, build_pack


def build_emotions_pack():
    scene = setup_anim_stage(samples=42, floor_len=64.0)
    items = [
        ("crying_breakdown", "01. CRYING",   19, -6.2, 20.0),
        ("angry_yell",       "02. ANGRY",     9, -3.7, 18.0),
        ("happy_laugh",      "03. LAUGH",     7, -1.2, 18.0),
        ("sad_head_hang",    "04. SAD",      13,  1.2, 24.0),
        ("fear_trembling",   "05. FEAR",      7,  3.7, 22.0),
    ]
    for anim_name, lbl, pf, x, yaw in items:
        px = f"MC_{anim_name}"
        build_main_character(name=px, loc=(x, 0, 0), yaw_deg=yaw)
        rig = resolve_rig(px)
        apply_animation(rig, "Emotions", anim_name, start_frame=1, loops=1)
        add_floor_label(lbl, x)

    # 06. Emotional 2-Character Hug (`Main Character` + `Girlfriend`)!
    hx = 6.3
    build_main_character(name="MC_HugA", loc=(hx - 0.30, 0, 0), yaw_deg=-75.0)
    build_girlfriend(name="GF_HugB", loc=(hx + 0.30, 0, 0), yaw_deg=105.0)
    apply_animation(resolve_rig("MC_HugA"), "Emotions", "hug_emotional", start_frame=1, loops=1)
    apply_animation(resolve_rig("GF_HugB"), "Emotions", "hug_emotional", start_frame=1, loops=1)
    add_floor_label("06. HUG", hx)

    scene.frame_set(13)
    cd = bpy.data.cameras.new("EmoteCamD"); cd.lens = 28
    cam = bpy.data.objects.new("EmoteCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = (0.0, -13.2, 1.95)
    cam.rotation_euler = (Vector((0.0, 0.0, 1.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    out_dir = os.path.join(ANIM_DIR, "Emotions")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "emotions_pack.blend"))
    scene.render.filepath = os.path.join(out_dir, "emotions_sheet.png")
    bpy.ops.render.render(write_still=True)


def build_death_pack():
    scene = setup_anim_stage(samples=42, floor_len=64.0)
    items = [
        ("backward_collapse", "01. BACK FALL",    20, -7.5, 30.0),
        ("slow_fall_knees",   "02. KNEEL FALL",   18, -4.5, 28.0),
        ("forward_collapse",  "03. FACE DOWN",    18, -1.5, 30.0),
        ("side_fall",         "04. SIDE FALL",    18,  1.5, 24.0),
        ("unconscious_still", "05. UNCONSCIOUS",   2,  4.5, 28.0),
        ("hospital_bed_injured", "06. BED REST",   2,  7.5, 28.0),
    ]
    for anim_name, lbl, pf, x, yaw in items:
        px = f"MC_{anim_name}"
        z_off = 0.68 if anim_name == "hospital_bed_injured" else 0.0
        build_main_character(name=px, loc=(x, 0, z_off), yaw_deg=yaw)
        rig = resolve_rig(px)
        apply_animation(rig, "Death", anim_name, start_frame=1, loops=1)
        if anim_name == "hospital_bed_injured":
            _box("SampleCot", (1.6, 2.3, 0.60), (x, 0.45, 0.30), mat_solid("CotW", "#d8dce2"), bevel=0.04)
        add_floor_label(lbl, x)

    # Frame 18 shows full final collapse poses cleanly across the stage!
    scene.frame_set(18)
    cd = bpy.data.cameras.new("DeathCamD"); cd.lens = 28
    cam = bpy.data.objects.new("DeathCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = (0.0, -15.5, 2.35)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.90)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    out_dir = os.path.join(ANIM_DIR, "Death")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "death_pack.blend"))
    scene.render.filepath = os.path.join(out_dir, "death_sheet.png")
    bpy.ops.render.render(write_still=True)


def build_multi_cast_and_motion_reel():
    """Proves universal cross-character compatibility & renders an actual 24 FPS animated MP4 via Blender VSE."""
    scene = setup_anim_stage(samples=36, floor_len=64.0)

    # 5 Different Cast Members each running distinct studio animations simultaneously!
    build_main_character(name="MC_Hero",       loc=(-4.8, 0, 0), yaw_deg=24.0)
    build_girlfriend(name="GF_Shocked",        loc=(-2.4, 0, 0), yaw_deg=18.0)
    build_dad(name="Dad_Accuse",               loc=( 0.0, 0, 0), yaw_deg=-16.0)
    build_main_villain(name="Vil_Attack",      loc=( 2.4, 0, 0), yaw_deg=32.0)
    build_police_officer(name="Cop_Sprint",    loc=( 4.8, 0, 0), yaw_deg=45.0)

    apply_animation(resolve_rig("MC_Hero"),    "Emotions",  "crying_breakdown",  start_frame=1, loops=2)
    apply_animation(resolve_rig("GF_Shocked"), "Reactions", "shocked_gasp",      start_frame=1, loops=2)
    apply_animation(resolve_rig("Dad_Accuse"), "Reactions", "pointing_accusing", start_frame=1, loops=2)
    apply_animation(resolve_rig("Vil_Attack"), "Fighting",  "punch_right_hook",  start_frame=1, loops=2)
    apply_animation(resolve_rig("Cop_Sprint"), "Running",   "panic_sprint",      start_frame=1, loops=2)

    for lbl, x in [("MAIN CHAR (CRY)", -4.8), ("GIRLFRIEND (GASP)", -2.4),
                   ("DAD (POINT)", 0.0), ("VILLAIN (HOOK)", 2.4), ("POLICE (SPRINT)", 4.8)]:
        add_floor_label(lbl, x)

    cd = bpy.data.cameras.new("CastCamD"); cd.lens = 28
    cam = bpy.data.objects.new("CastCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = (0.0, -11.5, 1.95)
    cam.rotation_euler = (Vector((0.0, 0.0, 1.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ANIM_DIR, "multi_cast_showcase.blend"))
    scene.frame_set(13)
    scene.render.filepath = os.path.join(ANIM_DIR, "multi_cast_showcase.png")
    bpy.ops.render.render(write_still=True)

    # Render smooth 48-frame (2.0 sec) 24 FPS sequence & encode MP4 directly with Blender VSE (zero external ffmpeg needed!)
    frames_dir = os.path.join(ANIM_DIR, "_tmp_frames")
    os.makedirs(frames_dir, exist_ok=True)
    scene.cycles.samples = 20
    scene.render.resolution_x = 960; scene.render.resolution_y = 540
    for f in range(1, 49):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(frames_dir, f"f_{f:03d}.png")
        bpy.ops.render.render(write_still=True)

    # Encode MP4 via Blender 5.3 native VSE (`strips` + `media_type='VIDEO'`)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    vse = bpy.context.scene
    vse.sequence_editor_create()
    strip = vse.sequence_editor.strips.new_image(
        name="AnimSeq",
        filepath=os.path.join(frames_dir, "f_001.png"),
        channel=1, frame_start=1
    )
    for f in range(2, 49):
        strip.elements.append(f"f_{f:03d}.png")
    vse.render.fps = 24
    vse.frame_start = 1; vse.frame_end = 48
    vse.render.resolution_x = 960; vse.render.resolution_y = 540
    vse.render.image_settings.media_type = "VIDEO"
    vse.render.image_settings.file_format = "FFMPEG"
    vse.render.ffmpeg.format = "MPEG4"
    vse.render.ffmpeg.codec = "H264"
    vse.render.ffmpeg.constant_rate_factor = "MEDIUM"
    vse.render.filepath = os.path.join(ANIM_DIR, "multi_cast_motion_preview.mp4")
    bpy.ops.render.render(animation=True)

    for fn in os.listdir(frames_dir):
        os.remove(os.path.join(frames_dir, fn))
    os.rmdir(frames_dir)
    print("MULTI-CAST SHOWCASE & MP4 PREVIEW RENDERED SUCCESSFULLY")


if __name__ == "__main__":
    build_emotions_pack()
    build_death_pack()
    build_multi_cast_and_motion_reel()
