"""Builds playable `.blend` packs & studio showcase renders for Energy Blast, Teleportation, Shields & Battle MP4 (`04_SKILLS_AND_VFX/`)."""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
GF_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Girlfriend"
VIL_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
VFX_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/04_SKILLS_AND_VFX"
for p in (STUDIO_DIR, MC_DIR, GF_DIR, VIL_DIR, VFX_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _hex, mat_solid, _box
from build_girlfriend import build_girlfriend
from build_villains import build_main_villain
from anim_library import resolve_rig, apply_static_pose, apply_animation, D2R
from vfx_library import (
    setup_vfx_compositor, spawn_fire_vfx, spawn_lightning_vfx, spawn_ice_vfx,
    spawn_energy_vfx, spawn_teleport_vfx, spawn_shield_vfx,
)
from build_vfx_part1 import setup_vfx_stage, add_vfx_label, _save_and_render


# ==================== 4. ENERGY BLAST VFX PACK ====================
def build_energy_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.6, -2.0, 1.8, 5.4]

    # 1. Charge Orb (Arc Blue)
    build_main_character("MC_E1", loc=(xs[0], 0, 0), yaw_deg=24)
    apply_animation(resolve_rig("MC_E1"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    spawn_energy_vfx("FX_ChargeOrb", "charge_orb", loc=(xs[0] - 0.35, -0.95, 1.38), theme="blue", scale=0.88)
    add_vfx_label("01. CHARGE ORB", xs[0])

    # 2. Continuous Energy Beam (Violet — aimed forward out of extended right hand toward +X!)
    build_main_character("MC_E2", loc=(xs[1] - 0.65, 0, 0), yaw_deg=-90)
    apply_animation(resolve_rig("MC_E2"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    eb = spawn_energy_vfx("FX_Beam", "energy_beam", loc=(xs[1] + 0.15, 0.0, 1.38), theme="purple", scale=0.65)
    eb.rotation_euler = (0, 0, math.radians(90))
    add_vfx_label("02. ENERGY BEAM", xs[1])

    # 3. Spiral Beam Cannon (Gold — aimed forward toward +X!)
    build_main_villain("Vil_E3", loc=(xs[2] - 0.65, 0, 0), yaw_deg=-90)
    apply_animation(resolve_rig("Vil_E3"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    sb = spawn_energy_vfx("FX_Spiral", "spiral_beam", loc=(xs[2] + 0.15, 0.0, 1.38), theme="gold", scale=0.65)
    sb.rotation_euler = (0, 0, math.radians(90))
    add_vfx_label("03. SPIRAL BEAM", xs[2])

    # 4. Radial Shockwave Burst + Floating Debris (Crimson)
    spawn_energy_vfx("FX_RadialBurst", "radial_burst", loc=(xs[3], 0, 0.0), theme="crimson", scale=0.88)
    add_vfx_label("04. RADIAL BURST", xs[3])

    _save_and_render(scene, "Energy Blast", "energy_blast_vfx.blend", "energy_blast_vfx_sheet.png", cam_dist=-12.8)


# ==================== 5. TELEPORTATION VFX PACK ====================
def build_teleport_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.4, -1.8, 1.8, 5.4]

    # 1. Teleport Rings & Vertical Warp Streaks (Purple)
    build_main_character("MC_T1", loc=(xs[0], 0, 0), yaw_deg=20)
    apply_static_pose(resolve_rig("MC_T1"), "confident_idle", expr="determined")
    spawn_teleport_vfx("FX_TelRings", "teleport_rings", loc=(xs[0], 0, 0.0), theme="purple", scale=1.0)
    add_vfx_label("01. WARP RINGS", xs[0])

    # 2. Pixel / Shard Dissolve Vanish (Cyan)
    build_main_character("MC_T2", loc=(xs[1], 0, 0), yaw_deg=20)
    apply_static_pose(resolve_rig("MC_T2"), "heroic_stand", expr="closed")
    spawn_teleport_vfx("FX_Dissolve", "dissolve_shards", loc=(xs[1], 0, 0.0), theme="cyan", scale=1.0)
    add_vfx_label("02. DISSOLVE SHARDS", xs[1])

    # 3. Full Open Portal Vortex (Arcane Purple)
    spawn_teleport_vfx("FX_Portal", "vortex_portal", loc=(xs[2], 0, 0.0), theme="purple", scale=0.95)
    add_vfx_label("03. VORTEX PORTAL", xs[2])

    # 4. Blink Dash Trail (Crimson Villain!)
    build_main_villain("Vil_T4", loc=(xs[3], 0, 0), yaw_deg=44)
    apply_animation(resolve_rig("Vil_T4"), "Running", "hero_dash", start_frame=1)
    scene.frame_set(10)
    spawn_teleport_vfx("FX_Blink", "blink_trail", loc=(xs[3], 0, 0.0), theme="crimson", scale=0.95)
    add_vfx_label("04. BLINK TRAIL", xs[3])

    _save_and_render(scene, "Teleportation", "teleportation_vfx.blend", "teleportation_vfx_sheet.png", cam_dist=-12.8)


# ==================== 6. SHIELDS VFX PACK ====================
def build_shields_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.6, -2.0, 1.8, 5.6]

    # 1. Hexagonal Hand Shield (Blue)
    build_main_character("MC_S1", loc=(xs[0], 0, 0), yaw_deg=28)
    apply_animation(resolve_rig("MC_S1"), "Fighting", "block_guard", start_frame=1)
    scene.frame_set(12)
    spawn_shield_vfx("FX_HandShield", "hand_shield", loc=(xs[0] - 0.35, -0.82, 1.32), theme="blue", scale=0.95)
    add_vfx_label("01. HAND HEX", xs[0])

    # 2. Full-Body Bubble Shield (Hero Gold)
    build_main_character("MC_S2", loc=(xs[1], 0, 0), yaw_deg=18)
    apply_static_pose(resolve_rig("MC_S2"), "heroic_stand", expr="determined")
    spawn_shield_vfx("FX_BubbleGold", "bubble_shield", loc=(xs[1], 0, 0.0), theme="gold", scale=0.92)
    add_vfx_label("02. BUBBLE SHIELD", xs[1])

    # 3. Hemispherical Dome Shield Protecting Girlfriend (Cyan/Blue)
    build_girlfriend("GF_S3", loc=(xs[2], 0, 0), yaw_deg=12)
    apply_static_pose(resolve_rig("GF_S3"), "idle_neutral", expr="surprised")
    spawn_shield_vfx("FX_Dome", "dome_shield", loc=(xs[2], 0, 0.0), theme="blue", scale=0.95)
    add_vfx_label("03. DOME SHIELD", xs[2])

    # 4. Barrier Wall Shield (Villain Purple)
    build_main_villain("Vil_S4", loc=(xs[3], 0, 0), yaw_deg=22)
    apply_static_pose(resolve_rig("Vil_S4"), "confident_idle", expr="angry")
    spawn_shield_vfx("FX_WallPurp", "shield_wall", loc=(xs[3], -0.95, 0.0), theme="purple", scale=0.92)
    add_vfx_label("04. SHIELD WALL", xs[3])

    _save_and_render(scene, "Shields", "shields_vfx.blend", "shields_vfx_sheet.png", cam_dist=-13.2)


# ==================== 7. VFX BATTLE SHOWCASE + LIVE MP4 PREVIEW ====================
def build_vfx_battle_and_mp4():
    """Epic live clash: Hero (Lightning/Shields) + Girlfriend (Hex Dome) vs Villain (Fire/Teleport/Energy)."""
    scene = setup_vfx_stage(samples=36)

    build_girlfriend("GF_Shielded", loc=(-4.4, 0.8, 0), yaw_deg=14)
    apply_static_pose(resolve_rig("GF_Shielded"), "kneel_hurt", expr="shocked")
    dome = spawn_shield_vfx("Battle_Dome", "dome_shield", loc=(-4.4, 0.8, 0), theme="blue", scale=0.92)

    build_main_character("Hero_Clash", loc=(-1.6, 0.0, 0), yaw_deg=-52)
    apply_animation(resolve_rig("Hero_Clash"), "Fighting", "punch_right_hook", start_frame=1, loops=2)
    orb = spawn_lightning_vfx("Battle_HeroBolt", "lightning_orb", loc=(-0.7, -0.5, 1.38), theme="blue", scale=0.85)

    build_main_villain("Vil_Clash", loc=(2.4, 0.0, 0), yaw_deg=55)
    apply_animation(resolve_rig("Vil_Clash"), "Reactions", "pointing_accusing", start_frame=1, loops=2)
    pil = spawn_fire_vfx("Battle_VilFire", "flame_pillar", loc=(2.4, 0.0, 0.0), theme="purple", scale=0.82)
    tel = spawn_teleport_vfx("Battle_Portal", "vortex_portal", loc=(4.8, 0.6, 0.0), theme="purple", scale=0.90)
    ice = spawn_ice_vfx("Battle_Ice", "ice_spikes", loc=(0.4, 1.4, 0.0), theme="ice", scale=0.72)

    # Keyframe dynamic pulse/rotation cleanly across 36 frames (keep Vortex Portal upright!)
    for f in (1, 12, 24, 36):
        ang = D2R((f - 1) * 10.0)
        orb.rotation_euler = (ang, ang * 0.7, 0); orb.keyframe_insert("rotation_euler", frame=f)
        pil.rotation_euler = (0, 0, ang * 1.4); pil.keyframe_insert("rotation_euler", frame=f)
        ts = 0.88 + 0.08 * math.sin(f * 0.35)
        tel.scale = (ts, ts, ts); tel.keyframe_insert("scale", frame=f)
        s = 0.94 + 0.08 * math.sin(f * 0.35)
        dome.scale = (s, s, s); dome.keyframe_insert("scale", frame=f)

    cd = bpy.data.cameras.new("BatCamD"); cd.lens = 28
    cam = bpy.data.objects.new("BatCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = (0.2, -10.8, 2.05)
    cam.rotation_euler = (Vector((0.2, 0.0, 1.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(VFX_DIR, "vfx_battle_showcase.blend"))
    scene.frame_set(12)
    scene.render.filepath = os.path.join(VFX_DIR, "vfx_battle_showcase.png")
    bpy.ops.render.render(write_still=True)

    # Render smooth 36-frame MP4 via Blender 5.3 VSE
    frames_dir = os.path.join(VFX_DIR, "_tmp_frames")
    os.makedirs(frames_dir, exist_ok=True)
    scene.cycles.samples = 18
    scene.render.resolution_x = 960; scene.render.resolution_y = 540
    for f in range(1, 37):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(frames_dir, f"v_{f:03d}.png")
        bpy.ops.render.render(write_still=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    vse = bpy.context.scene
    vse.sequence_editor_create()
    strip = vse.sequence_editor.strips.new_image(
        name="VFXSeq",
        filepath=os.path.join(frames_dir, "v_001.png"),
        channel=1, frame_start=1
    )
    for f in range(2, 37):
        strip.elements.append(f"v_{f:03d}.png")
    vse.render.fps = 24; vse.frame_start = 1; vse.frame_end = 36
    vse.render.resolution_x = 960; vse.render.resolution_y = 540
    vse.render.image_settings.media_type = "VIDEO"
    vse.render.image_settings.file_format = "FFMPEG"
    vse.render.ffmpeg.format = "MPEG4"
    vse.render.ffmpeg.codec = "H264"
    vse.render.ffmpeg.constant_rate_factor = "MEDIUM"
    vse.render.filepath = os.path.join(VFX_DIR, "vfx_motion_preview.mp4")
    bpy.ops.render.render(animation=True)

    for fn in os.listdir(frames_dir):
        os.remove(os.path.join(frames_dir, fn))
    os.rmdir(frames_dir)
    print("VFX BATTLE SHOWCASE & MP4 RENDERED SUCCESSFULLY")


if __name__ == "__main__":
    build_energy_pack()
    build_teleport_pack()
    build_shields_pack()
    build_vfx_battle_and_mp4()
