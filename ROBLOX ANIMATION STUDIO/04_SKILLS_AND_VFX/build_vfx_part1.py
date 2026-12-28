"""Builds playable `.blend` packs & studio showcase renders for Fire, Lightning & Ice VFX (`04_SKILLS_AND_VFX/`)."""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
VFX_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/04_SKILLS_AND_VFX"
for p in (STUDIO_DIR, MC_DIR, VIL_DIR, VFX_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _hex, mat_solid, _box
from build_villains import build_main_villain
from anim_library import resolve_rig, apply_static_pose, apply_animation
from vfx_library import setup_vfx_compositor, spawn_fire_vfx, spawn_lightning_vfx, spawn_ice_vfx


def setup_vfx_stage(samples=44, w=1600, h=900):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = w; scene.render.resolution_y = h
    scene.render.fps = 24; scene.frame_start = 1; scene.frame_end = 25
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("VFXStageW"); scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#0e1420")
    bg.inputs["Strength"].default_value = 0.42

    setup_vfx_compositor(scene, threshold=1.55, size=7, strength=0.40)

    key = bpy.data.lights.new("VFXKey", "AREA"); key.energy = 380; key.size = 8.0; key.color = (0.85, 0.90, 1.0)
    ko = bpy.data.objects.new("VFXKey", key); bpy.context.collection.objects.link(ko)
    ko.location = (-4.5, -8.5, 5.5)
    ko.visible_glossy = False
    ko.rotation_euler = (Vector((0, 0, 1.1)) - ko.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("VFXRim", "AREA"); rim.energy = 320; rim.size = 7.0; rim.color = (0.72, 0.85, 1.0)
    ro = bpy.data.objects.new("VFXRim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (5.0, 6.5, 4.5)
    ro.visible_glossy = False
    ro.rotation_euler = (Vector((0, 0, 1.1)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    flr_m = mat_solid("VFX_DarkFlr", "#1a202c", roughness=0.22, coat=0.45)
    wall_m = mat_solid("VFX_DarkWall", "#141924", roughness=0.72)
    _box("VFXFloor", (70, 20, 0.2), (0, 0, -0.1), flr_m, bevel=0)
    _box("VFXWall",  (70, 0.2, 16), (0, 6.5, 7.5), wall_m, bevel=0)
    return scene


def add_vfx_label(text, x, y=-1.65):
    fd = bpy.data.curves.new("VLbl_" + text, type="FONT")
    fd.body = text; fd.size = 0.26; fd.extrude = 0.018; fd.align_x = "CENTER"
    ob = bpy.data.objects.new("VLbl_" + text, fd); bpy.context.collection.objects.link(ob)
    ob.location = (x, y, 0.10); ob.rotation_euler = (math.radians(38), 0, 0)
    ob.data.materials.append(mat_solid("VLbl_Wht", "#eef2f8", roughness=0.35))
    return ob


def _save_and_render(scene, folder, blend_name, png_name, cam_dist=-13.0):
    cd = bpy.data.cameras.new("VFXCamD"); cd.lens = 28
    cam = bpy.data.objects.new("VFXCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = (0.0, cam_dist, 2.15)
    cam.rotation_euler = (Vector((0.0, 0.0, 1.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    out_dir = os.path.join(VFX_DIR, folder)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, blend_name))
    scene.render.filepath = os.path.join(out_dir, png_name)
    bpy.ops.render.render(write_still=True)


# ==================== 1. FIRE VFX PACK ====================
def build_fire_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.8, -2.9, 0.0, 2.9, 5.8]

    # 1. Hand Flame + Fireball Throw (angled diagonally so fiery tail reads clearly!)
    build_main_character("MC_F1", loc=(xs[0], 0, 0), yaw_deg=-42)
    apply_animation(resolve_rig("MC_F1"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    fb = spawn_fire_vfx("FX_Fireball", "fireball", loc=(xs[0] + 0.85, -0.75, 1.38), theme="fire", scale=0.85)
    fb.rotation_euler = (0, 0, math.radians(-58))
    add_vfx_label("01. FIREBALL", xs[0])

    # 2. Flame Slash Arc (Hero)
    build_main_character("MC_F2", loc=(xs[1], 0, 0), yaw_deg=26)
    apply_animation(resolve_rig("MC_F2"), "Fighting", "weapon_swing", start_frame=1)
    scene.frame_set(13)
    spawn_fire_vfx("FX_FlameSlash", "flame_slash", loc=(xs[1], 0.0, 1.25), theme="fire", scale=0.82)
    add_vfx_label("02. FLAME SLASH", xs[1])

    # 3. Flame Pillar Uprising (Villain Purple Fire!)
    build_main_villain("Vil_F3", loc=(xs[2], 0, 0), yaw_deg=18)
    apply_static_pose(resolve_rig("Vil_F3"), "heroic_stand", expr="rage")
    spawn_fire_vfx("FX_PillarPurp", "flame_pillar", loc=(xs[2], 0, 0.0), theme="purple", scale=0.85)
    add_vfx_label("03. PILLAR (PURPLE)", xs[2])

    # 4. Blue Flame Aura Mode
    build_main_character("MC_F4", loc=(xs[3], 0, 0), yaw_deg=20)
    apply_static_pose(resolve_rig("MC_F4"), "confident_idle", expr="determined")
    spawn_fire_vfx("FX_AuraBlue", "fire_aura", loc=(xs[3], 0, 0.0), theme="blue", scale=0.92)
    add_vfx_label("04. BLUE AURA", xs[3])

    # 5. Fire Burst Explosion
    spawn_fire_vfx("FX_FireBurst", "fire_burst", loc=(xs[4], 0, 0.15), theme="fire", scale=0.92)
    add_vfx_label("05. FIRE BURST", xs[4])

    _save_and_render(scene, "Fire", "fire_vfx.blend", "fire_vfx_sheet.png", cam_dist=-12.8)


# ==================== 2. LIGHTNING VFX PACK ====================
def build_lightning_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.8, -2.9, 0.0, 2.9, 5.8]

    # 1. Hand Lightning Orb (Hero Cyan/Blue)
    build_main_character("MC_L1", loc=(xs[0], 0, 0), yaw_deg=24)
    apply_animation(resolve_rig("MC_L1"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    spawn_lightning_vfx("FX_Orb", "lightning_orb", loc=(xs[0] - 0.45, -1.05, 1.38), theme="blue", scale=0.95)
    add_vfx_label("01. LIGHTNING ORB", xs[0])

    # 2. High-Voltage Hero Aura
    build_main_character("MC_L2", loc=(xs[1], 0, 0), yaw_deg=22)
    apply_static_pose(resolve_rig("MC_L2"), "heroic_stand", expr="determined")
    spawn_lightning_vfx("FX_AuraCyan", "electric_aura", loc=(xs[1], 0, 0.0), theme="cyan", scale=1.0)
    add_vfx_label("02. HERO AURA", xs[1])

    # 3. Villain Purple Lightning Pillar Strike
    build_main_villain("Vil_L3", loc=(xs[2], 0, 0), yaw_deg=20)
    apply_animation(resolve_rig("Vil_L3"), "Emotions", "angry_yell", start_frame=1)
    scene.frame_set(9)
    spawn_lightning_vfx("FX_PillarPurp", "lightning_pillar", loc=(xs[2], 0, 0.0), theme="purple", scale=0.95)
    add_vfx_label("03. STRIKE (PURPLE)", xs[2])

    # 4. Crimson Lightning Shock Ring
    build_main_character("MC_L4", loc=(xs[3], 0, 0), yaw_deg=22)
    apply_animation(resolve_rig("MC_L4"), "Fighting", "block_guard", start_frame=1)
    scene.frame_set(12)
    spawn_lightning_vfx("FX_RingRed", "electric_ring", loc=(xs[3], 0, 0.0), theme="crimson", scale=0.95)
    add_vfx_label("04. RING (CRIMSON)", xs[3])

    # 5. Sky Lightning Bolt Strike
    spawn_lightning_vfx("FX_SkyBolt", "lightning_bolt", loc=(xs[4], 0, 0.0), theme="blue", scale=1.0)
    add_vfx_label("05. SKY BOLT", xs[4])

    _save_and_render(scene, "Lightning", "lightning_vfx.blend", "lightning_vfx_sheet.png", cam_dist=-12.8)


# ==================== 3. ICE VFX PACK ====================
def build_ice_pack():
    scene = setup_vfx_stage(samples=46)
    xs = [-5.8, -2.9, 0.0, 2.9, 5.8]

    # 1. Hand Frost Crystals
    build_main_character("MC_I1", loc=(xs[0], 0, 0), yaw_deg=24)
    apply_animation(resolve_rig("MC_I1"), "Reactions", "pointing_accusing", start_frame=1)
    scene.frame_set(12)
    spawn_ice_vfx("FX_HandFrost", "hand_frost", loc=(xs[0] - 0.35, -0.95, 1.38), theme="ice", scale=0.95)
    add_vfx_label("01. HAND FROST", xs[0])

    # 2. Ice Shard Barrage (`angled diagonally to showcase sharp crystal spears!`)
    sh = spawn_ice_vfx("FX_Shard", "ice_shard", loc=(xs[1], -0.2, 1.35), theme="ice", scale=1.05)
    sh.rotation_euler = (0, 0, math.radians(-68))
    add_vfx_label("02. ICE SHARDS", xs[1])

    # 3. Ground Erupting Ice Spikes
    spawn_ice_vfx("FX_Spikes", "ice_spikes", loc=(xs[2], 0, 0.0), theme="ice", scale=0.95)
    add_vfx_label("03. ICE SPIKES", xs[2])

    # 4. Frozen Ice Dome Trap (Crimson Cursed Ice!)
    build_main_character("MC_I4", loc=(xs[3], 0, 0), yaw_deg=18)
    apply_static_pose(resolve_rig("MC_I4"), "kneel_hurt", expr="hurt")
    spawn_ice_vfx("FX_IceDome", "ice_dome", loc=(xs[3], 0, 0.0), theme="ice", scale=0.95)
    add_vfx_label("04. ICE DOME", xs[3])

    # 5. Dark/Crimson Frost Nova
    build_main_villain("Vil_I5", loc=(xs[4], 0, 0), yaw_deg=20)
    apply_static_pose(resolve_rig("Vil_I5"), "heroic_stand", expr="angry")
    spawn_ice_vfx("FX_FrostNova", "frost_nova", loc=(xs[4], 0, 0.0), theme="purple", scale=0.95)
    add_vfx_label("05. FROST NOVA", xs[4])

    _save_and_render(scene, "Ice", "ice_vfx.blend", "ice_vfx_sheet.png", cam_dist=-12.8)


if __name__ == "__main__":
    build_fire_pack()
    build_lightning_pack()
    build_ice_pack()
    print("VFX PART 1 PACKS BUILT & RENDERED SUCCESSFULLY")
