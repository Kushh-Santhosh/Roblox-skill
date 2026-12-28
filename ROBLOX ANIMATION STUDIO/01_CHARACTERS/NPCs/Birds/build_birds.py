"""Builds reusable Animated Bird Rigs (`CHAR_BIRD_01` White Sparrow + Robin, Blue Jay, Cardinal, Goldfinch, Urban Pigeon)
in `01_CHARACTERS/NPCs/Birds/` with articulated `HeadJ`, `Wing_L`, `Wing_R`, `BeakLow`, and `Tail` pivots.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
BIRD_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs/Birds"
for p in (MC_DIR, BIRD_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, _box, _cyl, _sphere

BIRD_THEMES = {
    "white_sparrow": ("#f7f7f9", "#dadce2", "#e8eaf0", "#ffc134"),
    "robin":         ("#7a685e", "#5a4a42", "#e66e28", "#e8a828"),
    "blue_jay":      ("#2e74c8", "#184688", "#f0f4fa", "#2c3038"),
    "cardinal":      ("#d61e26", "#9c1018", "#d61e26", "#e88424"),
    "goldfinch":     ("#f4cf28", "#24262c", "#f4cf28", "#e89a28"),
    "pigeon":        ("#7c8898", "#485260", "#588a78", "#3a3e48"),
}


def spawn_bird(name="WhiteSparrow", variant="white_sparrow", loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0,
               wing_flap_deg=None, perched=False, head_yaw_deg=0.0, parent=None):
    """Builds an articulated bird matching `ref_birds.jpg` (`CHAR_BIRD_01`) with `Wing_L`, `Wing_R`, `HeadJ`, `Tail`."""
    if wing_flap_deg is None:
        wing_flap_deg = -68.0 if perched else 28.0
    body_h, wing_h, belly_h, beak_h = BIRD_THEMES.get(variant, BIRD_THEMES["white_sparrow"])
    m_body  = mat_solid(f"Bird_{variant}_Body",  body_h,  roughness=0.62, sss=0.08)
    m_wing  = mat_solid(f"Bird_{variant}_Wing",  wing_h,  roughness=0.58)
    m_belly = mat_solid(f"Bird_{variant}_Belly", belly_h, roughness=0.65)
    m_beak  = mat_solid(f"Bird_{variant}_Beak",  beak_h,  roughness=0.32, coat=0.3)
    m_leg   = mat_solid(f"Bird_{variant}_Leg",   "#ffc134" if variant == "white_sparrow" else "#d89428", roughness=0.38)
    m_eye   = mat_solid("BirdEyeBlk", "#0e1014", roughness=0.04, coat=1.0)
    m_glint = mat_solid("BirdEyeGlint", "#ffffff", roughness=0.04)
    m_glint.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    m_glint.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.0

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc; root.rotation_euler = rot; root.scale = (scale, scale, scale)
    if parent: root.parent = parent

    # Plump Sparrow Body & Soft Breast
    _sphere(f"{name}_Torso", 0.22, (0, 0, 0.28), m_body, scale=(0.92, 1.24, 0.92), parent=root)
    _sphere(f"{name}_Breast", 0.19, (0, -0.08, 0.25), m_belly, scale=(0.88, 1.0, 0.88), parent=root)

    # Articulated HeadJ (`looking around / chirping!`)
    head_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(head_j); head_j.parent = root
    head_j.location = (0, -0.15, 0.44); head_j.rotation_euler = (0, 0, math.radians(head_yaw_deg))
    _sphere(f"{name}_Head", 0.16, (0, 0, 0.04), m_body, scale=(0.98, 1.02, 0.96), parent=head_j)
    _cyl(f"{name}_UpperBeak", 0.038, 0.004, 0.11, (0, -0.18, 0.035), m_beak, head_j, segs=14, rot=(math.radians(-92), 0, 0))
    _cyl(f"{name}_LowerBeak", 0.028, 0.004, 0.09, (0, -0.16, 0.014), m_beak, head_j, segs=12, rot=(math.radians(-78), 0, 0))
    for sx in (-1, 1):
        _sphere(f"{name}_Eye_{sx}", 0.028, (sx * 0.112, -0.09, 0.068), m_eye, scale=(0.8, 0.9, 1.0), parent=head_j)
        _sphere(f"{name}_Glint_{sx}", 0.008, (sx * 0.125, -0.11, 0.082), m_glint, parent=head_j, subsurf=0)

    # Layered Feathered Wings (`Wing_L` & `Wing_R` pivots for flying/perched states!)
    for side, sx in [("L", -1), ("R", 1)]:
        wp = bpy.data.objects.new(f"{name}_Wing_{side}", None)
        bpy.context.collection.objects.link(wp); wp.parent = root
        wp.location = (sx * 0.17, -0.02, 0.34)
        wp.rotation_euler = (0, sx * math.radians(-wing_flap_deg), math.radians(-sx * 8))
        _box(f"{name}_WingCov_{side}", (0.28, 0.24, 0.045), (sx * 0.14, 0.04, 0), m_wing, wp, bevel=0.018)
        _box(f"{name}_WingPri_{side}", (0.24, 0.18, 0.030), (sx * 0.32, 0.08, -0.01), m_body, wp, bevel=0.012)

    # Fan Tail + Golden Legs & 3-Toed Claws
    tail_j = bpy.data.objects.new(f"{name}_TailJ", None)
    bpy.context.collection.objects.link(tail_j); tail_j.parent = root
    tail_j.location = (0, 0.24, 0.28); tail_j.rotation_euler = (math.radians(-22), 0, 0)
    _box(f"{name}_TailFan", (0.18, 0.24, 0.028), (0, 0.10, 0), m_wing, tail_j, bevel=0.010)
    for sx in (-1, 1):
        _cyl(f"{name}_Leg_{sx}", 0.016, 0.014, 0.15, (sx * 0.075, 0.01, 0.08), m_leg, root, segs=10)
        for ang in (-0.35, 0.0, 0.35):
            _box(f"{name}_Toe_{sx}_{ang}", (0.014, 0.08, 0.014), (sx * 0.075 + math.sin(ang) * 0.02, -0.03, 0.012), m_leg, root, bevel=0.005, rot=(0, 0, ang))
    return root


def build_birds_pack():
    os.makedirs(BIRD_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = 44; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("BirdW"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = _hex("#2d394e")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.4
    for ln, en, lc in [("Key", 1400, (-4, -6, 5)), ("Fill", 900, (5, -5, 3)), ("Rim", 1200, (0, 5, 4))]:
        ld = bpy.data.lights.new(ln, "AREA"); ld.energy = en; ld.size = 6.0
        lo = bpy.data.objects.new(ln, ld); bpy.context.collection.objects.link(lo)
        lo.location = lc; lo.visible_glossy = False
        lo.rotation_euler = (Vector((0, 0, 0.4)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    _box("BirdFlr", (30, 16, 0.2), (0, 0, -0.1), mat_solid("BFlr", "#242e40", roughness=0.32), bevel=0)

    # Hero White Sparrow (`sitting & flying`) + Flock Variants
    spawn_bird("HeroSparrow_Idle",   "white_sparrow", loc=(-3.2, 0, 0),    rot=(0, 0, math.radians(-22)), scale=1.35, perched=True)
    spawn_bird("HeroSparrow_Flying", "white_sparrow", loc=(-1.7, 0, 0.65), rot=(math.radians(10), 0, math.radians(-26)), scale=1.35, wing_flap_deg=34)
    for i, var in enumerate(["robin", "blue_jay", "cardinal", "goldfinch", "pigeon"]):
        spawn_bird(f"Bird_{var}", var, loc=(-0.2 + i * 1.15, 0.1, 0), rot=(0, 0, math.radians(-18)), scale=1.30, perched=True)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BIRD_DIR, "birds_pack.blend"))
    cd = bpy.data.cameras.new("BC"); cd.lens = 30
    co = bpy.data.objects.new("BC", cd); bpy.context.collection.objects.link(co)
    co.location = (0.6, -8.8, 1.5); co.rotation_euler = (Vector((0.6, 0, 0.42)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.filepath = os.path.join(BIRD_DIR, "birds_turnaround.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_birds_pack()
    print("STAGE1_ADDON_BIRDS_OK")
