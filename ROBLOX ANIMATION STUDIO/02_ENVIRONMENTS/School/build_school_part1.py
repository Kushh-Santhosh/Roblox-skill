"""Builds and saves Exterior, Hallway, and Classroom environments for Riverside High School (`02_ENVIRONMENTS/School/`).
Renders hero Angle 01 & Angle 02 previews for visual verification.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
SCH_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/School"
for p in (MC_DIR, VIL_DIR, SCH_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive
from school_common import (
    mat_red_brick, mat_limestone, mat_glossy_floor_tiles, mat_wood_grain,
    mat_arch_glass, build_school_crest, build_school_banner, build_park_bench,
    build_potted_plant, build_classroom_door, build_modular_window, build_bookshelf,
    setup_school_scene, apply_arch_edge_splits
)


def _cam_render(scene, loc, target, out_path, lens=32):
    apply_arch_edge_splits()
    cd = bpy.data.cameras.new("CamD"); cd.lens = lens
    cam = bpy.data.objects.new("Cam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = loc
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)


def _add_3d_sign(name, txt, loc, mat, parent, size=0.68, rot=(math.radians(90), 0, 0)):
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = txt; fd.size = size; fd.extrude = 0.04; fd.bevel_depth = 0.008
    fd.align_x = "CENTER"; fd.align_y = "CENTER"; fd.space_line = 0.92
    ob = bpy.data.objects.new(name, fd); bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(mat); ob.parent = parent
    return ob


def _add_tree(name, loc, leaf_hex="#466e2c", scale=1.0, parent=None):
    import random
    rng = random.Random(42 if "Cherry" in name else 99)
    bark_m = mat_solid(f"{name}_Bark", "#4a3222", roughness=0.85)
    leaf_m = mat_solid(f"{name}_Leaf", leaf_hex, roughness=0.68, sss=0.22)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _cyl(f"{name}_Trunk", 0.32, 0.20, 2.5, (0, 0, 1.25), bark_m, g, bevel=0.05)
    for bi, ang in enumerate((0.4, 2.5, 4.6)):
        _cyl(f"{name}_Br_{bi}", 0.14, 0.07, 1.7, (math.cos(ang) * 0.55, math.sin(ang) * 0.55, 2.5), bark_m, g,
             rot=(math.sin(ang) * 0.65, -math.cos(ang) * 0.65, 0), subsurf=0)
    # Natural multi-cluster stylized IcoSphere leaves (22 organic puffs, NOT 5 giant rubber balloons!)
    for ci in range(22):
        ang = ci * 2.39996
        rad = 0.4 + 1.15 * math.sqrt(ci / 22.0)
        cx, cy = math.cos(ang) * rad, math.sin(ang) * rad
        cz = 3.1 + 1.15 * (1.0 - (rad / 1.7) ** 2) + rng.uniform(-0.22, 0.25)
        cr = rng.uniform(0.42, 0.72)
        sp = _sphere(f"{name}_Canopy_{ci}", cr, (cx, cy, cz), leaf_m, scale=(1.1, 1.1, 0.85), parent=g, segs=12, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))
    return g


# ==================== 1. SCHOOL EXTERIOR ====================
def build_and_render_exterior():
    scene = setup_school_scene(samples=52, sun_elev=24.0, sun_az=-38.0, sky_strength=0.85)
    root = bpy.data.objects.new("School_Exterior", None); bpy.context.collection.objects.link(root)

    brick_m = mat_red_brick("Ext_Brick")
    stone_m = mat_limestone("Ext_Stone")
    paver_m = mat_glossy_floor_tiles("Ext_Pavers", "#c9c4bb", "#b4afa5", "#76726a", scale=0.8, rough=0.34)
    asph_m = mat_solid("Ext_Asphalt", "#2c2e34", roughness=0.68)
    grass_m = mat_solid("Ext_Grass", "#3c6228", roughness=0.82)
    roof_m = mat_solid("Ext_Roof", "#3a3d45", roughness=0.75)
    iron_m = mat_metal("Ext_Iron", "#202228", roughness=0.32)
    sign_m = mat_solid("Ext_SignText", "#262830", roughness=0.35)
    bulb_m = mat_emissive("Ext_WarmBulb", "#ffcf82", strength=6.5)
    int_glow = mat_emissive("Ext_IntGlow", "#ffe8c4", strength=1.4)

    # Plaza ground + street road + grass strips
    _box("PlazaFloor", (44, 24, 0.3), (0, -8, -0.15), paver_m, root, bevel=0)
    _box("StreetAsphalt", (54, 10, 0.25), (0, -24.5, -0.18), asph_m, root, bevel=0)
    _box("SidewalkCurb", (54, 2.5, 0.28), (0, -18.8, -0.12), stone_m, root, bevel=0.02)
    for xi in range(-18, 20, 4):
        _box(f"Crosswalk_{xi}", (1.2, 3.6, 0.02), (xi, -22.5, -0.04), mat_solid("CW_W", "#e4e6ea"), root, bevel=0)

    # Central Grand Entrance Portico (`width 10m, z=1.0..10.2m`) + Steps (`z=0..1.0m`)
    for si in range(5):
        _box(f"EntStep_{si}", (10.4 + si * 0.4, 3.8 + si * 0.55, 0.22), (0, -1.0 - si * 0.28, 0.90 - si * 0.20), stone_m, root, bevel=0.015)
    _box("PorticoBase", (10.2, 11.0, 9.6), (0, 5.2, 5.2), stone_m, root, bevel=0.04)
    _box("PorticoCanopy", (10.8, 3.4, 0.55), (0, -1.1, 4.45), stone_m, root, bevel=0.04)
    for sx in (-4.4, -1.8, 1.8, 4.4):
        _box(f"PortCol_{sx}", (0.65, 0.75, 3.6), (sx, -2.3, 2.6), stone_m, root, bevel=0.03)
    # 4 Multi-Pane Glass Entrance Doors + Warm Sconces + Interior Lobby Warm Backlight
    _box("LobbyBacking", (7.8, 0.2, 3.4), (0, 0.6, 2.6), int_glow, root, bevel=0)
    build_modular_window("LobbyDoors", 7.4, 3.1, (0, -0.35, 2.55), root)
    for sx in (-3.8, -1.6, 1.6, 3.8):
        _box(f"Sconce_{sx}", (0.24, 0.22, 0.55), (sx, -2.68, 2.9), bulb_m, root, bevel=0.02)
        lt = bpy.data.lights.new(f"SconceL_{sx}", "POINT"); lt.energy = 180; lt.color = (1.0, 0.78, 0.48)
        lo = bpy.data.objects.new(f"SconceL_{sx}", lt); bpy.context.collection.objects.link(lo)
        lo.location = (sx, -2.9, 2.9); lo.parent = root

    # School Crest & 3D Embossed Title!
    build_school_crest("FacadeCrest", (0, -0.36, 8.2), scale=1.55, parent=root)
    _add_3d_sign("FacadeTitle", "RIVERSIDE\nHIGH SCHOOL", (0, -0.36, 6.1), sign_m, root, size=0.82)

    # Left & Right 2-Story Red-Brick Wings + Side Courtyard Wings!
    for sx in (-1, 1):
        # Main rear facade wings (`x = ±12.5`)
        _box(f"MainWing_{sx}", (15.0, 10.0, 8.8), (sx * 12.6, 5.2, 4.4), brick_m, root, bevel=0.03)
        _box(f"WingRoof_{sx}", (15.4, 10.4, 0.45), (sx * 12.6, 5.2, 9.0), stone_m, root, bevel=0.03)
        _box(f"WingFlat_{sx}", (14.4, 9.4, 0.30), (sx * 12.6, 5.2, 9.2), roof_m, root, bevel=0)
        # Forward Courtyard Wings (`x = ±17.5, y = -4.5`)
        _box(f"SideWing_{sx}", (6.5, 11.5, 8.8), (sx * 17.5, -5.0, 4.4), brick_m, root, bevel=0.03)
        _box(f"SideRoof_{sx}", (6.9, 11.9, 0.45), (sx * 17.5, -5.0, 9.0), stone_m, root, bevel=0.03)
        # Windows along Front Facade & Side Courtyard
        for fl_z in (2.5, 6.2):
            for wx in (sx * 7.2, sx * 10.6, sx * 13.8):
                _box(f"IntGlow_{wx}_{fl_z}", (2.4, 0.15, 2.2), (wx, 0.35, fl_z), int_glow, root, bevel=0)
                build_modular_window(f"Win_{wx}_{fl_z}", 2.6, 2.4, (wx, 0.18, fl_z), root)
            for wy in (-2.5, -6.5):
                _box(f"SideInt_{sx}_{wy}_{fl_z}", (0.15, 2.4, 2.2), (sx * 14.3, wy, fl_z), int_glow, root, bevel=0)
                build_modular_window(f"SideWin_{sx}_{wy}_{fl_z}", 2.6, 2.4, (sx * 14.22, wy, fl_z), root, rot=(0, 0, math.radians(90)))

    # Courtyard Trees (`shifted cleanly clear of central entrance title sign!`)
    _cyl("TreeBedPink", 2.0, 2.1, 0.45, (-12.5, -10.5, 0.22), stone_m, root, bevel=0.04)
    _cyl("TreeSoilPink", 1.75, 1.75, 0.48, (-12.5, -10.5, 0.24), grass_m, root, bevel=0)
    _add_tree("CherryTree", (-12.5, -10.5, 0.4), leaf_hex="#f2a2bc", scale=1.12, parent=root)

    _cyl("TreeBedOak", 2.4, 2.5, 0.50, (9.5, -10.2, 0.25), stone_m, root, bevel=0.04)
    _cyl("TreeSoilOak", 2.1, 2.1, 0.52, (9.5, -10.2, 0.26), grass_m, root, bevel=0)
    _add_tree("OakTree", (9.5, -10.2, 0.45), leaf_hex="#4b752c", scale=1.22, parent=root)

    # Courtyard Lamp Posts + School Banners + Benches + Concrete Flower Planters
    for lx in (-9.8, 9.8):
        _cyl(f"LampPole_{lx}", 0.10, 0.08, 4.4, (lx, -6.5, 2.2), iron_m, root, subsurf=0)
        _box(f"Lantern_{lx}", (0.36, 0.36, 0.48), (lx, -6.5, 4.6), bulb_m, root, bevel=0.04)
        build_school_banner(f"YardBanner_{lx}", (lx, -6.3, 3.1), scale=0.85, parent=root)
        build_park_bench(f"YardBench_{lx}", (lx * 0.95, -12.5, 0.0), root, rot=(0, 0, math.radians(-20 if lx < 0 else 20)))
    for px in (-4.8, 4.8):
        _box(f"PlanterBox_{px}", (2.4, 1.1, 0.65), (px, -4.5, 0.32), stone_m, root, bevel=0.03)
        _box(f"PlanterBush_{px}", (2.1, 0.85, 0.55), (px, -4.5, 0.80), grass_m, root, bevel=0.18, subsurf=1)

    # Perimeter Iron Fence & Brick Pillars along Front Road (`y = -17.6`)
    for fx in range(-18, 22, 6):
        _box(f"FencePil_{fx}", (0.75, 0.75, 2.4), (fx, -17.6, 1.2), brick_m, root, bevel=0.02)
        if abs(fx) > 3 and fx < 18:
            _box(f"FenceTop_{fx}", (5.2, 0.08, 0.08), (fx + 3.0, -17.6, 2.0), iron_m, root, bevel=0)
            _box(f"FenceBot_{fx}", (5.2, 0.08, 0.08), (fx + 3.0, -17.6, 0.3), iron_m, root, bevel=0)
            for bx in range(1, 10):
                _cyl(f"Picket_{fx}_{bx}", 0.03, 0.03, 2.0, (fx + bx * 0.52, -17.6, 1.15), iron_m, root, subsurf=0)

    out_dir = os.path.join(SCH_DIR, "Exterior")
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "school_exterior.blend"))
    _cam_render(scene, (-11.5, -21.0, 4.2), (0.0, 1.0, 4.4), os.path.join(out_dir, "exterior_angle01.png"), lens=28)
    _cam_render(scene, (16.5, -18.5, 8.5), (-1.5, -2.0, 3.2), os.path.join(out_dir, "exterior_angle02.png"), lens=30)
    print("FINISHED: school_exterior")


# ==================== 2. SCHOOL HALLWAY (42m x 5.6m x 4.4m) ====================
def build_and_render_hallway():
    scene = setup_school_scene(samples=56, sun_elev=22.0, sun_az=72.0, sky_strength=0.90)
    root = bpy.data.objects.new("School_Hallway", None); bpy.context.collection.objects.link(root)

    wall_m = mat_solid("Hwy_Wall", "#ece3d3", roughness=0.72)
    mar_m = mat_solid("Hwy_Maroon", "#6d1b24", roughness=0.58)
    floor_m = mat_glossy_floor_tiles("Hwy_Floor", "#d4d7de", "#c5c9d2", "#525763", scale=1.2, rough=0.11)
    ceil_m = mat_glossy_floor_tiles("Hwy_Ceiling", "#eef0f4", "#e6e8ed", "#c4c8d0", scale=1.4, rough=0.65)
    led_m = mat_emissive("Hwy_LED", "#fff8ec", strength=6.5)
    lock_m = mat_metal("Hwy_LockerBlue", "#223b6c", roughness=0.38, metallic=0.35)
    slv_m = mat_metal("Hwy_Silver", "#bcc2cc", roughness=0.25)
    cork_m = mat_solid("Hwy_Cork", "#b88a58", roughness=0.82)

    L, W, H = 42.0, 5.6, 4.4
    _box("Floor", (W + 0.4, L, 0.2), (0, 0, -0.1), floor_m, root, bevel=0)
    _box("Ceiling", (W + 0.4, L, 0.2), (0, 0, H + 0.1), ceil_m, root, bevel=0)
    # Recessed LED Ceiling Panels + Soft Area Fill Lights!
    for ly in range(-15, 18, 6):
        _box(f"LED_{ly}", (1.6, 1.0, 0.04), (0, ly, H - 0.01), led_m, root, bevel=0)
        lt = bpy.data.lights.new(f"HallL_{ly}", "AREA"); lt.energy = 120; lt.size = 1.5; lt.color = (1.0, 0.96, 0.90)
        lo = bpy.data.objects.new(f"HallL_{ly}", lt); bpy.context.collection.objects.link(lo)
        lo.location = (0, ly, H - 0.12); lo.parent = root

    # Left Wall (`x = -2.8m`) w/ Sunlit Window Gaps (`let golden afternoon sun in!`), Maroon Trim, Benches, Plants, Banners
    for wy in range(-18, 22, 7):
        _box(f"LWallPil_{wy}", (0.35, 1.8, H), (-W * 0.5, wy, H * 0.5), wall_m, root, bevel=0.01)
        _box(f"LMid_{wy}", (0.35, 5.2, 1.25), (-W * 0.5, wy + 3.5, 0.625), wall_m, root, bevel=0)
        _box(f"LTop_{wy}", (0.35, 5.2, 0.85), (-W * 0.5, wy + 3.5, H - 0.425), wall_m, root, bevel=0)
        _box(f"LMar_{wy}", (0.38, 7.0, 0.22), (-W * 0.5, wy + 3.5, 1.32), mar_m, root, bevel=0)
        if wy < 16:
            build_modular_window(f"HWin_{wy}", 5.2, 2.3, (-W * 0.5, wy + 3.5, 2.40), root, rot=(0, 0, math.radians(90)))
    for by in (-9.0, 5.0):
        build_park_bench(f"HBench_{by}", (-W * 0.5 + 0.65, by, 0.0), root, rot=(0, 0, math.radians(-90)))
    for py in (-14.0, -3.5, 10.5):
        build_potted_plant(f"HPlant_{py}", (-W * 0.5 + 0.65, py, 0.0), scale=1.25, parent=root)
        build_school_banner(f"HBannerL_{py}", (-W * 0.5 + 0.22, py, 3.3), scale=0.82, parent=root, rot=(0, 0, math.radians(90)))

    # Right Wall (`x = +2.8m`) Solid Backing + Blue Locker Banks + Oak Classroom Doors + Notice Boards!
    _box("RWall", (0.35, L, H), (W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("RMaroon", (0.38, L, 0.22), (W * 0.5, 0, 1.32), mar_m, root, bevel=0)
    for dy in (-10.0, 6.0):
        build_classroom_door(f"HDoor_{dy}", (W * 0.5 - 0.16, dy, 0.0), root, rot=(0, 0, math.radians(-90)))
        build_school_banner(f"HBannerR_{dy}", (W * 0.5 - 0.22, dy + 2.2, 3.2), scale=0.75, parent=root, rot=(0, 0, math.radians(-90)))
    # 2 Banks of Tall Navy-Blue School Lockers (`z = 0..2.85m`)
    for bank_y in (-3.0, 13.0):
        for li in range(6):
            ly = bank_y - 2.0 + li * 0.72
            _box(f"Locker_{bank_y}_{li}", (0.62, 0.68, 2.85), (W * 0.5 - 0.45, ly, 1.425), lock_m, root, bevel=0.015)
            _box(f"LockVent_{bank_y}_{li}", (0.04, 0.36, 0.24), (W * 0.5 - 0.76, ly, 2.45), slv_m, root, bevel=0.005)
            _box(f"LockHdl_{bank_y}_{li}", (0.05, 0.06, 0.18), (W * 0.5 - 0.76, ly + 0.20, 1.45), slv_m, root, bevel=0.005)
    # Notice Board
    _box("NoticeBd", (0.10, 2.2, 1.4), (W * 0.5 - 0.20, -15.5, 2.25), cork_m, root, bevel=0.02)
    for pi, (py, pz) in enumerate([(-16.0, 2.45), (-15.3, 2.30), (-14.8, 2.50)]):
        _box(f"Note_{pi}", (0.03, 0.32, 0.42), (W * 0.5 - 0.26, py, pz), mat_solid(f"NtP_{pi}", "#f6efe0"), root, bevel=0)

    # End Wall Glazed Double Exit Doors (`y = +21` and `y = -21`)
    for ey in (-L * 0.5, L * 0.5):
        _box(f"EndWallL_{ey}", (1.5, 0.35, H), (-W * 0.5 + 0.75, ey, H * 0.5), wall_m, root, bevel=0)
        _box(f"EndWallR_{ey}", (1.5, 0.35, H), ( W * 0.5 - 0.75, ey, H * 0.5), wall_m, root, bevel=0)
        _box(f"EndWallT_{ey}", (W, 0.35, 1.2), (0, ey, H - 0.6), wall_m, root, bevel=0)
        build_modular_window(f"EndDoors_{ey}", 2.8, 3.2, (0, ey, 1.6), root)

    out_dir = os.path.join(SCH_DIR, "Hallway")
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "school_hallway.blend"))
    _cam_render(scene, (-0.3, -17.5, 2.1), (0.1, 8.0, 1.8), os.path.join(out_dir, "hallway_angle01.png"), lens=28)
    _cam_render(scene, (-1.4, 14.5, 2.2), (0.8, -4.0, 1.7), os.path.join(out_dir, "hallway_angle02.png"), lens=28)
    print("FINISHED: school_hallway")


# ==================== 3. SCHOOL CLASSROOM (12.6m x 9.8m x 4.4m) ====================
def build_and_render_classroom():
    scene = setup_school_scene(samples=56, sun_elev=23.0, sun_az=70.0, sky_strength=0.90)
    root = bpy.data.objects.new("School_Classroom", None); bpy.context.collection.objects.link(root)

    wall_m = mat_solid("Cls_Wall", "#ece3d2", roughness=0.72)
    mar_m = mat_solid("Cls_Maroon", "#6d1b24", roughness=0.58)
    floor_m = mat_glossy_floor_tiles("Cls_Floor", "#d4d7de", "#c7cbd4", "#989da6", scale=1.3, rough=0.16)
    ceil_m = mat_glossy_floor_tiles("Cls_Ceiling", "#eef0f4", "#e6e8ed", "#c4c8d0", scale=1.4, rough=0.65)
    led_m = mat_emissive("Cls_LED", "#fff8ec", strength=6.2)
    oak_m = mat_wood_grain("Cls_Oak", "#784924", "#ad7442", roughness=0.38)
    chalk_m = mat_solid("Cls_ChalkGreen", "#1c3f2e", roughness=0.82)
    navy_m = mat_solid("Cls_ChairBlue", "#223b66", roughness=0.45)
    mtl_m = mat_metal("Cls_Steel", "#2a2d34", roughness=0.35)
    cab_m = mat_metal("Cls_GreyCab", "#9ca2ad", roughness=0.42)
    cork_m = mat_solid("Cls_Cork", "#b88a58", roughness=0.82)
    chalk_w = mat_solid("Cls_ChalkW", "#f4f4f0", roughness=0.85)

    W, D, H = 12.6, 9.8, 4.4
    _box("Floor", (W, D, 0.2), (0, 0, -0.1), floor_m, root, bevel=0)
    _box("Ceiling", (W, D, 0.2), (0, 0, H + 0.1), ceil_m, root, bevel=0)
    for lx in (-3.2, 3.2):
        for ly in (-2.4, 2.4):
            _box(f"LED_{lx}_{ly}", (1.8, 1.0, 0.04), (lx, ly, H - 0.01), led_m, root, bevel=0)
            lt = bpy.data.lights.new(f"ClsL_{lx}_{ly}", "AREA"); lt.energy = 140; lt.size = 1.6; lt.color = (1.0, 0.97, 0.92)
            lo = bpy.data.objects.new(f"ClsL_{lx}_{ly}", lt); bpy.context.collection.objects.link(lo)
            lo.location = (lx, ly, H - 0.12); lo.parent = root

    # Front Wall (`y = +4.9`) w/ Green Chalkboard, Clock, Speakers, Cork Board, Banner
    _box("FrontWall", (W, 0.35, H), (0, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("BackWall",  (W, 0.35, H), (0, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("FrontMar",  (W, 0.38, 0.22), (0, D * 0.5, 1.32), mar_m, root, bevel=0)
    _box("RWall",     (0.35, D, H), (W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("RMar",      (0.38, D, 0.22), (W * 0.5, 0, 1.32), mar_m, root, bevel=0)
    build_classroom_door("ClsDoor", (W * 0.5 - 0.16, 3.0, 0.0), root, rot=(0, 0, math.radians(90)))
    # Left Window Wall (`x = -6.3`) w/ Venetian Blinds letting sunlight onto desks!
    for wy in (-4.9, 0.0, 4.9):
        _box(f"LCol_{wy}", (0.35, 1.4, H), (-W * 0.5, wy, H * 0.5), wall_m, root, bevel=0)
    _box("LWallBot", (0.35, D, 1.25), (-W * 0.5, 0, 0.625), wall_m, root, bevel=0)
    _box("LWallTop", (0.35, D, 0.85), (-W * 0.5, 0, H - 0.425), wall_m, root, bevel=0)
    for wy in (-2.45, 2.45):
        build_modular_window(f"ClsWin_{wy}", 4.2, 2.3, (-W * 0.5, wy, 2.40), root, rot=(0, 0, math.radians(90)), blinds=True)
        build_potted_plant(f"WinPlant_{wy}", (-W * 0.5 + 0.45, wy, 1.25), scale=0.75, parent=root)

    # Chalkboard + Equations + Detailed Analog Clock + Ceiling Projector!
    _box("BoardFrame", (5.8, 0.12, 2.2), (-0.4, D * 0.5 - 0.20, 2.45), oak_m, root, bevel=0.02)
    _box("ChalkBoard", (5.5, 0.14, 1.95), (-0.4, D * 0.5 - 0.22, 2.45), chalk_m, root, bevel=0.01)
    _add_3d_sign("ChalkText", "y = mx + c      Class 10-A", (-0.4, D * 0.5 - 0.30, 2.75), chalk_w, root, size=0.28)
    _cyl("WallClockRim", 0.33, 0.33, 0.07, (-0.4, D * 0.5 - 0.19, 3.88), mtl_m, root, rot=(math.radians(90), 0, 0), subsurf=0)
    _cyl("WallClock", 0.29, 0.29, 0.08, (-0.4, D * 0.5 - 0.20, 3.88), mat_solid("ClkW", "#f4f4f6"), root, rot=(math.radians(90), 0, 0), subsurf=0)
    _box("ClkHandH", (0.03, 0.02, 0.16), (-0.4, D * 0.5 - 0.25, 3.94), mtl_m, root, bevel=0)
    _box("ClkHandM", (0.18, 0.02, 0.025), (-0.31, D * 0.5 - 0.25, 3.88), mtl_m, root, bevel=0)
    for sx in (-2.4, 1.6):
        _box(f"Speaker_{sx}", (0.34, 0.24, 0.48), (sx, D * 0.5 - 0.26, 3.80), mtl_m, root, bevel=0.02)
    # Ceiling Projector
    _cyl("ProjMount", 0.06, 0.06, 0.55, (-0.4, 1.2, H - 0.28), cab_m, root, subsurf=0)
    _box("ProjBody", (0.58, 0.46, 0.20), (-0.4, 1.2, H - 0.58), mat_solid("ProjW", "#eef0f5"), root, bevel=0.03)

    # Bookshelf (Front-Left), Filing Cabinet w/ Drawers & Cork Board w/ Notes (Front-Right), Back Wall Corkboard!
    build_bookshelf("ClsBookshelf", 1.8, 2.9, 0.55, (-4.7, D * 0.5 - 0.50, 0.0), oak_m, root)
    build_potted_plant("ShelfPlant", (-4.7, D * 0.5 - 0.50, 2.9), scale=0.85, parent=root)
    _box("FilingCab", (0.85, 0.78, 1.95), (4.6, D * 0.5 - 0.55, 0.975), cab_m, root, bevel=0.02)
    for di in range(4):
        dz = 0.30 + di * 0.45
        _box(f"CabDraw_{di}", (0.76, 0.04, 0.38), (4.6, D * 0.5 - 0.95, dz), cab_m, root, bevel=0.01)
        _box(f"CabHdl_{di}", (0.20, 0.04, 0.04), (4.6, D * 0.5 - 0.98, dz + 0.04), mtl_m, root, bevel=0.005)
    _box("FrontCork", (1.8, 0.08, 1.3), (3.4, D * 0.5 - 0.20, 2.45), cork_m, root, bevel=0.02)
    for ni, (nx, nz, nc) in enumerate([(2.9, 2.65, "#f6e58d"), (3.4, 2.55, "#f4f4f6"), (3.9, 2.60, "#ffbe76"), (3.1, 2.15, "#f4f4f6"), (3.7, 2.10, "#dff9fb")]):
        _box(f"PinNote_{ni}", (0.32, 0.03, 0.36), (nx, D * 0.5 - 0.25, nz), mat_solid(f"PN_{ni}", nc), root, bevel=0)
    build_school_banner("ClsBanner", (5.5, D * 0.5 - 0.22, 2.75), scale=0.82, parent=root)
    # Rear Wall Bulletin Board (`visible in angle02!`)
    _box("BackMar", (W, 0.38, 0.22), (0, -D * 0.5, 1.32), mar_m, root, bevel=0)
    _box("BackCork", (3.6, 0.08, 1.5), (0, -D * 0.5 + 0.20, 2.45), cork_m, root, bevel=0.02)
    for ni, bx in enumerate((-1.1, -0.4, 0.3, 1.0)):
        _box(f"BNote_{ni}", (0.45, 0.03, 0.52), (bx, -D * 0.5 + 0.25, 2.45), mat_solid(f"BN_{ni}", "#f5ede0"), root, bevel=0)

    # Teacher Desk + Swivel Chair (`y = +3.3`)
    _box("TDeskTop", (2.4, 1.15, 0.10), (-0.4, 3.2, 1.12), oak_m, root, bevel=0.02)
    _box("TDeskBody", (2.2, 1.00, 1.08), (-0.4, 3.2, 0.54), oak_m, root, bevel=0.02)
    _box("TLaptopB", (0.48, 0.34, 0.03), (-0.4, 3.15, 1.19), mtl_m, root, bevel=0.005)
    _box("TLaptopS", (0.48, 0.03, 0.32), (-0.4, 3.30, 1.34), mtl_m, root, bevel=0.005, rot=(math.radians(-18), 0, 0))
    _box("TChairSeat", (0.68, 0.65, 0.12), (-0.4, 4.0, 0.72), mtl_m, root, bevel=0.03)
    _box("TChairBack", (0.68, 0.12, 0.78), (-0.4, 4.28, 1.12), mtl_m, root, bevel=0.03)

    # 3 Columns x 4 Rows = 12 Student Desks + Navy Chairs!
    for ci, dx in enumerate((-3.2, -0.4, 2.4)):
        for ri, dy in enumerate((1.1, -0.7, -2.5, -4.1)):
            dg = bpy.data.objects.new(f"SDesk_{ci}_{ri}", None); bpy.context.collection.objects.link(dg)
            dg.location = (dx, dy, 0); dg.parent = root
            _box(f"DTop_{ci}_{ri}", (1.35, 0.85, 0.08), (0, 0, 1.10), oak_m, dg, bevel=0.02)
            for lx in (-0.58, 0.58):
                for ly in (-0.34, 0.34):
                    _cyl(f"DLeg_{ci}_{ri}_{lx}_{ly}", 0.03, 0.03, 1.08, (lx, ly, 0.54), mtl_m, dg, subsurf=0)
            # Navy Molded Chair behind desk (`y = -0.68`)
            _box(f"CSeat_{ci}_{ri}", (0.62, 0.60, 0.08), (0, -0.68, 0.72), navy_m, dg, bevel=0.025)
            _box(f"CBack_{ci}_{ri}", (0.62, 0.08, 0.58), (0, -0.96, 1.08), navy_m, dg, bevel=0.025, rot=(math.radians(-6), 0, 0))
            for lx in (-0.25, 0.25):
                for ly in (-0.92, -0.44):
                    _cyl(f"CLeg_{ci}_{ri}_{lx}_{ly}", 0.025, 0.025, 0.70, (lx, ly, 0.35), mtl_m, dg, subsurf=0)

    out_dir = os.path.join(SCH_DIR, "Classroom")
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "school_classroom.blend"))
    _cam_render(scene, (-1.0, -4.6, 2.3), (-0.4, 3.8, 1.8), os.path.join(out_dir, "classroom_angle01.png"), lens=24)
    _cam_render(scene, (4.8, 4.1, 2.5), (-2.2, -1.8, 1.4), os.path.join(out_dir, "classroom_angle02.png"), lens=25)
    print("FINISHED: school_classroom")


if __name__ == "__main__":
    build_and_render_exterior()
    build_and_render_hallway()
    build_and_render_classroom()
