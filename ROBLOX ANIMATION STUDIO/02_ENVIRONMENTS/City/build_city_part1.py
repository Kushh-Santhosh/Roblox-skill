"""Builds and renders City environments Part 1: Main Street & Residential Street (`02_ENVIRONMENTS/City/`)."""
import math
import os
import sys
import bpy

CITY_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/City"
MC_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
SCH_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/School"
HSE_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/House"
for p in (CITY_DIR, MC_DIR, VIL_DIR, SCH_DIR, HSE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl
from build_villains import mat_metal, mat_emissive
from school_common import mat_red_brick, mat_limestone, mat_glossy_floor_tiles, mat_wood_grain, mat_arch_glass, build_park_bench, setup_school_scene
from build_school_part1 import _add_3d_sign
from build_house import _cam_save
from city_common import (
    mat_wet_asphalt, mat_siding_planks, mat_shingle_roof, mat_flagstone_paver,
    build_city_tree, build_sedan_car, build_city_street_lamp, build_trash_bin,
    build_flower_bush, build_traffic_light_pole, build_stop_sign, build_skyline_backdrop,
)


def _prism_gable(name, w, d, h, loc, mat, parent, rot=(0, 0, 0)):
    """Creates an exact triangular prism gable (along Y width `d`, ridge running along X `w`, height `h`)."""
    mesh = bpy.data.meshes.new(name + "_M")
    hw, hd = w * 0.5, d * 0.5
    verts = [
        (-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0),
        (-hw, 0, h), (hw, 0, h),
    ]
    faces = [
        (0, 1, 5, 4), (2, 3, 4, 5),
        (0, 4, 3), (1, 2, 5),
        (0, 3, 2, 1),
    ]
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    ob.data.polygons.foreach_set("use_smooth", [False] * len(ob.data.polygons))
    ob.data.update()
    if parent: ob.parent = parent
    return ob


# ==================== 1. MAIN STREET (96m x 28m Commercial Boulevard) ====================
def build_shop_building(name, w, d, h, loc, sign_txt, parent, facing_dir=1, has_awning=True):
    """Multi-story brick commercial storefront (`facing_dir=+1` faces -Y onto street, `-1` faces +Y)."""
    brick_m  = mat_red_brick(f"{name}_Brick")
    stone_m  = mat_limestone(f"{name}_Stone", "#dcd4c6", "#cec5b6")
    dark_m   = mat_solid(f"{name}_Iron", "#1f222a", roughness=0.35)
    awn_m    = mat_cotton_weave(f"{name}_Awning", "#1e345c", "#142442", bump_str=0.10)
    gls_m    = mat_arch_glass(f"{name}_Glass")
    warm_m   = mat_emissive(f"{name}_IntWarm", "#ffdda8", strength=2.4)
    sign_e   = mat_emissive(f"{name}_SignGlow", "#fff2d8", strength=3.6)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc
    if facing_dir < 0:
        g.rotation_euler = (0, 0, math.radians(180))
    if parent: g.parent = parent

    # Upper brick facade (`z=4.2..h`) + cornice trim
    _box(f"{name}_UpperBrick", (w, d, h - 4.2), (0, d * 0.5, 4.2 + (h - 4.2) * 0.5), brick_m, g, bevel=0.03)
    _box(f"{name}_Cornice", (w + 0.35, d + 0.35, 0.55), (0, d * 0.5, h), stone_m, g, bevel=0.03)
    _box(f"{name}_BeltCourse", (w + 0.25, d + 0.25, 0.32), (0, d * 0.5, 4.25), stone_m, g, bevel=0.02)

    # Upper floor apartment windows with cozy interior glow
    floors_z = [6.2, 9.6] if h > 11.5 else [6.4]
    for fz in floors_z:
        for wx in (-w * 0.33, 0.0, w * 0.33):
            _box(f"{name}_WinGlow_{fz}_{wx:.1f}", (2.4, 0.15, 2.0), (wx, 0.25, fz),
                 mat_solid(f"{name}_IntD_{fz}", "#2e221b", roughness=0.7), g, bevel=0)
            _box(f"{name}_WinFrm_{fz}_{wx:.1f}", (2.6, 0.18, 2.2), (wx, 0.06, fz), dark_m, g, bevel=0.02)
            _box(f"{name}_WinGls_{fz}_{wx:.1f}", (2.3, 0.04, 1.9), (wx, -0.02, fz), gls_m, g, bevel=0)
            _box(f"{name}_WinSill_{fz}_{wx:.1f}", (2.8, 0.26, 0.14), (wx, -0.05, fz - 1.1), stone_m, g, bevel=0.01)

    # Ground-floor rich warm wooden shop interior (depth behind glass!) + pendant bulbs + navy awning
    _box(f"{name}_ShopBack", (w - 0.6, d - 1.2, 4.2), (0, d * 0.5 + 0.8, 2.1),
         mat_solid(f"{name}_ShopDark", "#332318", roughness=0.72), g, bevel=0)
    for sx in (-w * 0.46, w * 0.46):
        _box(f"{name}_Pier_{sx:.1f}", (1.1, 0.6, 4.2), (sx, 0.2, 2.1), brick_m, g, bevel=0.02)
    # Interior counter + bistro tables + warm amber pendants visible inside storefront
    wood_int = mat_wood_grain(f"{name}_CntW", "#6a3e20", "#8e5832")
    _box(f"{name}_Counter", (w * 0.55, 0.9, 1.05), (0, 2.6, 0.52), wood_int, g, bevel=0.02)
    for px in (-w * 0.25, 0.0, w * 0.25):
        _cyl(f"{name}_IntLamp_{px:.1f}", 0.22, 0.16, 0.22, (px, 1.5, 3.25), sign_e, g, subsurf=0)
        _cyl(f"{name}_CafeTbl_{px:.1f}", 0.42, 0.42, 0.06, (px, 1.2, 0.85), wood_int, g, subsurf=0)
        _cyl(f"{name}_CafePed_{px:.1f}", 0.06, 0.06, 0.82, (px, 1.2, 0.41), dark_m, g, subsurf=0)
    # Glazed storefront mullions
    _box(f"{name}_FrontGlass", (w - 2.4, 0.05, 3.5), (0, 0.08, 1.95), gls_m, g, bevel=0)
    for mx in (-w * 0.36, -w * 0.12, w * 0.12, w * 0.36):
        _box(f"{name}_Mullion_{mx:.1f}", (0.14, 0.22, 3.8), (mx, 0.08, 1.95), dark_m, g, bevel=0.01)
    # Fascia signboard & 3D glowing lettering
    _box(f"{name}_Fascia", (w - 0.8, 0.38, 1.05), (0, -0.18, 4.15), dark_m, g, bevel=0.02)
    _add_3d_sign(f"{name}_Sign", sign_txt, (0, -0.40, 4.15), sign_e, g, size=0.68)
    if has_awning:
        _box(f"{name}_Awning", (w - 1.6, 1.65, 0.12), (0, -0.92, 3.38), awn_m, g, bevel=0.02, rot=(math.radians(24), 0, 0))
    return g


def build_main_street():
    scene = setup_school_scene(samples=54, sun_elev=7.5, sun_az=96.0, sky_strength=0.68)
    bpy.data.objects["SunKey"].data.energy = 2.4
    root = bpy.data.objects.new("City_MainStreet", None); bpy.context.collection.objects.link(root)

    asph_m   = mat_wet_asphalt("MS_WetRoad", dry_rough=0.58, wet_amount=0.48)
    side_m   = mat_flagstone_paver("MS_Sidewalk", "#cbc4b8", "#b9b1a4", "#8a8276", scale=0.85)
    curb_m   = mat_solid("MS_Curb", "#a9a49b", roughness=0.62)
    yel_m    = mat_solid("MS_YelLine", "#d9a226", roughness=0.48)
    wht_m    = mat_solid("MS_WhtLine", "#e6e8ec", roughness=0.48)
    shrub_m  = mat_solid("MS_PlanterBush", "#335c24", roughness=0.65, sss=0.18)
    planter_m = mat_solid("MS_PlanterStone", "#c8c2b6", roughness=0.60)

    # Boulevard road & sidewalks (`x=-55..+55`)
    _box("RoadSurface", (120, 14.0, 0.25), (0, 0, -0.14), asph_m, root, bevel=0)
    for sy in (-1, 1):
        _box(f"Sidewalk_{sy}", (120, 6.4, 0.28), (0, sy * 9.8, -0.04), side_m, root, bevel=0.02)
        _box(f"Curb_{sy}", (120, 0.35, 0.30), (0, sy * 6.7, -0.03), curb_m, root, bevel=0.02)
        _box(f"EdgeLine_{sy}", (110, 0.16, 0.015), (0, sy * 6.1, -0.01), wht_m, root, bevel=0)
    # Double yellow center lines
    for cy in (-0.18, 0.18):
        _box(f"CenterLine_{cy:.2f}", (110, 0.14, 0.015), (0, cy, -0.01), yel_m, root, bevel=0)
    # Front & far intersection crosswalks (`x=-34`, `x=+34`)
    for cx in (-34.0, 34.0):
        for yi in range(-5, 6, 2):
            _box(f"CW_{cx}_{yi}", (3.4, 0.72, 0.015), (cx, yi * 1.05, -0.01), wht_m, root, bevel=0)

    # 4 Shop Buildings per side (`8` storefronts total!)
    left_shops  = [("CAFE", 12.6), ("BAKERY", 11.4), ("BISTRO", 12.8), ("DELI", 11.8)]
    right_shops = [("COFFEE", 12.2), ("ROASTERS", 11.6), ("BOOKSTORE", 13.0), ("GALLERY", 11.5)]
    for i, (txt, bh) in enumerate(left_shops):
        bx = -27.0 + i * 18.0
        build_shop_building(f"ShopL_{i}", 17.6, 11.5, bh, (bx, 12.6, 0.0), txt, root, facing_dir=1)
    for i, (txt, bh) in enumerate(right_shops):
        bx = -27.0 + i * 18.0
        build_shop_building(f"ShopR_{i}", 17.6, 11.5, bh, (bx, -12.6, 0.0), txt, root, facing_dir=-1)

    # Street Lamps w/ city banners, Park Benches, Slatted Trash Bins, Planters & Oak Trees
    for sx in (-28.0, -14.0, 0.0, 14.0, 28.0):
        build_city_street_lamp(f"LampL_{sx}", (sx, 7.25, 0.1), h=5.5, style="lantern", banner=True, parent=root)
        build_city_street_lamp(f"LampR_{sx}", (sx + 4.0, -7.25, 0.1), h=5.5, style="lantern", banner=True, parent=root,
                               rot=(0, 0, math.radians(180)))
        if abs(sx) < 30:
            build_city_tree(f"OakL_{sx}", (sx - 5.5, 7.6, 0.1), leaf_hex="#406322", scale=1.12, parent=root)
            build_city_tree(f"OakR_{sx}", (sx - 2.0, -7.6, 0.1), leaf_hex="#4a6e26", scale=1.12, parent=root)

    # Hero foreground sidewalk bench, trash bin & planters near Cafe (`x=-28..-20`)
    build_park_bench("MainBench_1", (-27.0, 8.2, 0.1), parent=root)
    build_trash_bin("MainBin_1", (-25.2, 8.0, 0.1), style="slatted", parent=root)
    build_park_bench("MainBench_2", (2.0, -8.2, 0.1), parent=root, rot=(0, 0, math.radians(180)))
    for px in (-21.0, -12.0, 3.0, 18.0):
        _box(f"PlanterBox_{px}", (2.2, 1.0, 0.62), (px, 11.4, 0.41), planter_m, root, bevel=0.03)
        build_flower_bush(f"PlanterBush_{px}", (px, 11.4, 0.65), flower_hex="#dce4ef", scale=0.82, parent=root)

    # Traffic lights & STOP sign cleanly at intersections
    build_traffic_light_pole("IntersectionTL_R", (31.5, -7.2, 0.1), parent=root, rot=(0, 0, math.radians(90)))
    build_stop_sign("IntersectionStop", (31.5, 7.2, 0.1), parent=root, rot=(0, 0, math.radians(-90)))

    # Cruising & parked sedans along the sunset avenue
    build_sedan_car("Car_1", (-9.0,  3.1, 0.0), body_hex="#2f3845", parent=root, rot=(0, 0, math.radians(180)))
    build_sedan_car("Car_2", ( 4.5, -3.2, 0.0), body_hex="#7f8996", parent=root)
    build_sedan_car("Car_3", (22.0,  3.1, 0.0), body_hex="#4e5968", parent=root, rot=(0, 0, math.radians(180)))
    build_sedan_car("Car_4", (18.0, -3.2, 0.0), body_hex="#922b2b", parent=root)

    # Distant sunset skyline pushed back to horizon (`x=118`)
    build_skyline_backdrop("MainSkyline", 118.0, 0.0, width=150.0, night=False, parent=root)
    bpy.data.objects["MainSkyline"].rotation_euler = (0, 0, math.radians(90))
    bpy.data.objects["MainSkyline"].location = (118.0, 0.0, 0.0)

    ms_dir = os.path.join(CITY_DIR, "MainStreet")
    _cam_save(scene, ms_dir, "city_main_street.blend", [
        ("main_street_angle01.png", (-31.8, 4.6, 2.35), (14.0,  2.2, 3.1), 27),
        ("main_street_angle02.png", ( 42.0, -8.5, 4.20), (-12.0, 8.5, 3.6), 28),
    ])


# ==================== 2. RESIDENTIAL STREET (96m x 36m Suburban Avenue) ====================
def build_suburban_house(name, siding_m, roof_m, loc, parent, facing_dir=1):
    """Detailed 2-story gabled suburban home with brick porch piers, front porch & 2-car garage."""
    trim_m  = mat_solid(f"{name}_Trim", "#f2eee6", roughness=0.45)
    brick_m = mat_red_brick(f"{name}_Brick")
    door_m  = mat_wood_grain(f"{name}_DoorW", "#5a3218", "#7a4624")
    gls_m   = mat_arch_glass(f"{name}_WinG")
    warm_m  = mat_emissive(f"{name}_WarmG", "#ffdda8", strength=2.6)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc
    if facing_dir < 0:
        g.rotation_euler = (0, 0, math.radians(180))
    if parent: g.parent = parent

    # Main 2-story house volume (`x=-3.4..+3.4`, `y=0..8.5`, `z=0..6.2`) + Garage (`x=+3.4..+8.2`)
    _box(f"{name}_MainBody", (7.6, 8.2, 6.4), (-1.4, 4.2, 3.2), siding_m, g, bevel=0.03)
    _prism_gable(f"{name}_MainGable", 8.2, 8.8, 3.0, (-1.4, 4.2, 6.4), roof_m, g, rot=(0, 0, math.radians(90)))
    # Front cross-gable accent above porch (`z=6.2..9.0`)
    _box(f"{name}_FrontDormer", (4.4, 3.2, 2.2), (-1.4, 2.2, 5.8), siding_m, g, bevel=0.02)
    _prism_gable(f"{name}_FrontGable", 4.8, 4.2, 2.2, (-1.4, 2.2, 6.8), roof_m, g, rot=(0, 0, math.radians(90)))

    # Attached 2-Car Garage on right (`x=+5.0`, `y=1.2..8.2`)
    _box(f"{name}_GarageBody", (5.4, 7.2, 4.2), (5.0, 4.6, 2.1), siding_m, g, bevel=0.03)
    _prism_gable(f"{name}_GarageRoof", 5.8, 7.8, 2.0, (5.0, 4.6, 4.2), roof_m, g)
    _box(f"{name}_GarageDoor", (3.8, 0.14, 2.95), (5.0, 1.02, 1.48), trim_m, g, bevel=0.02)
    for gz in (0.75, 1.45, 2.15):
        _box(f"{name}_GarSeam_{gz}", (3.84, 0.16, 0.04), (5.0, 1.01, gz), mat_solid(f"{name}_GSm", "#c4c0b8"), g, bevel=0)

    # Covered Front Porch (`y=-1.8..+0.2`) w/ brick column pedestals & white pillars
    _box(f"{name}_PorchDeck", (7.8, 2.2, 0.42), (-1.4, -0.75, 0.21), mat_solid(f"{name}_PorchFl", "#b6b1a8"), g, bevel=0.02)
    _box(f"{name}_PorchRoof", (8.0, 2.5, 0.32), (-1.4, -0.85, 3.85), roof_m, g, bevel=0.02, rot=(math.radians(-10), 0, 0))
    for px in (-4.8, -2.5, -0.2, 1.8):
        _box(f"{name}_PierBrick_{px}", (0.56, 0.56, 1.25), (px, -1.65, 0.85), brick_m, g, bevel=0.02)
        _box(f"{name}_Pillar_{px}", (0.34, 0.34, 2.35), (px, -1.65, 2.60), trim_m, g, bevel=0.02)

    # Warm glowing front door + sidelights + 1st & 2nd floor glowing windows (visible in front of MainBody!)
    _box(f"{name}_FrontDoor", (1.25, 0.14, 2.75), (-1.4, 0.10, 1.58), door_m, g, bevel=0.02)
    _box(f"{name}_PorchLamp", (0.24, 0.24, 0.34), (-0.45, 0.02, 2.55), warm_m, g, bevel=0.02)
    for wx, wz, ww, wh in [(-3.4, 1.95, 1.5, 1.65), (0.6, 1.95, 1.5, 1.65), (-2.4, 5.15, 1.3, 1.55), (-0.4, 5.15, 1.3, 1.55)]:
        _box(f"{name}_WFrm_{wx}_{wz}", (ww + 0.22, 0.12, wh + 0.22), (wx, 0.08, wz), trim_m, g, bevel=0.02)
        _box(f"{name}_WGlow_{wx}_{wz}", (ww, 0.08, wh), (wx, 0.03, wz), warm_m, g, bevel=0)
        _box(f"{name}_WGls_{wx}_{wz}", (ww, 0.03, wh), (wx, -0.02, wz), gls_m, g, bevel=0)
    return g


def build_picket_fence(name, length, loc, parent):
    wht_m = mat_solid("Fence_White", "#eceae4", roughness=0.45)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent
    _box(f"{name}_RailTop", (length, 0.06, 0.08), (0, 0, 1.02), wht_m, g, bevel=0.008)
    _box(f"{name}_RailBot", (length, 0.06, 0.08), (0, 0, 0.34), wht_m, g, bevel=0.008)
    n_posts = max(2, int(length / 2.4))
    for i in range(n_posts + 1):
        _box(f"{name}_Post_{i}", (0.12, 0.12, 1.28), (-length * 0.5 + i * (length / n_posts), 0, 0.64), wht_m, g, bevel=0.01)
    n_pickets = max(4, int(length / 0.24))
    for i in range(n_pickets):
        px = -length * 0.48 + i * (length * 0.96 / max(1, n_pickets - 1))
        _box(f"{name}_Pkt_{i}", (0.11, 0.03, 1.15), (px, -0.04, 0.58), wht_m, g, bevel=0.008)
    return g


def build_mailbox(name, loc, parent):
    wood_m = mat_wood_grain("MB_Wood", "#54321c", "#784c2c")
    blk_m  = mat_metal("MB_Black", "#1c1f24", roughness=0.32)
    red_m  = mat_solid("MB_Flag", "#b41d24", roughness=0.35)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent
    _box(f"{name}_Post", (0.13, 0.13, 1.22), (0, 0, 0.61), wood_m, g, bevel=0.01)
    _box(f"{name}_Box", (0.28, 0.52, 0.28), (0, 0, 1.34), blk_m, g, bevel=0.04)
    _box(f"{name}_Flag", (0.02, 0.08, 0.16), (0.15, 0.08, 1.44), red_m, g, bevel=0.005)
    return g


def build_residential_street():
    scene = setup_school_scene(samples=54, sun_elev=8.5, sun_az=98.0, sky_strength=0.68)
    bpy.data.objects["SunKey"].data.energy = 2.5
    root = bpy.data.objects.new("City_ResidentialStreet", None); bpy.context.collection.objects.link(root)

    asph_m   = mat_wet_asphalt("RS_WetRoad", dry_rough=0.60, wet_amount=0.40)
    conc_m   = mat_glossy_floor_tiles("RS_Sidewalk", "#cbc5bb", "#beb8ae", "#8c867c", scale=0.75, rough=0.45)
    grass_m  = mat_solid("RS_Grass", "#3c6628", roughness=0.82)
    wht_m    = mat_solid("RS_DashLine", "#e4e6ea", roughness=0.48)
    cream_m  = mat_siding_planks("RS_SidingCream", "#dfd6c6", "#cec4b2")
    blue_m   = mat_siding_planks("RS_SidingBlue", "#68788c", "#586678")
    roof_m   = mat_shingle_roof("RS_Shingles")

    # Suburban street, dashed center line, grass verges, sidewalks & spacious lawns
    _box("RoadSurface", (120, 11.2, 0.25), (0, 0, -0.14), asph_m, root, bevel=0)
    _box("GroundLawns", (130, 68.0, 0.22), (0, 0, -0.22), grass_m, root, bevel=0)
    for dx in range(-45, 50, 5):
        _box(f"Dash_{dx}", (2.2, 0.16, 0.015), (dx, 0, -0.01), wht_m, root, bevel=0)

    for sy in (-1, 1):
        _box(f"Curb_{sy}", (120, 0.30, 0.26), (0, sy * 5.7, -0.02), conc_m, root, bevel=0.02)
        _box(f"Sidewalk_{sy}", (120, 2.2, 0.20), (0, sy * 7.8, -0.05), conc_m, root, bevel=0.02)

    # 4 Houses per side (`x=-27, -9, +9, +27`) + Driveways + Picket Fences + Mailboxes + Flower Bushes
    for i in range(4):
        hx = -27.0 + i * 18.0
        for sy, fdir in ((1, 1), (-1, -1)):
            sid_m = cream_m if (i + (0 if sy > 0 else 1)) % 2 == 0 else blue_m
            build_suburban_house(f"House_{sy}_{i}", sid_m, roof_m, (hx, sy * 13.5, 0.0), root, facing_dir=fdir)
            # Driveway from curb to garage
            drv_x = hx + (5.0 if fdir > 0 else -5.0)
            _box(f"Driveway_{sy}_{i}", (4.4, 9.2, 0.12), (drv_x, sy * 10.2, -0.04), conc_m, root, bevel=0.02)
            # Picket fence across front yard
            fnc_x = hx + (-1.4 if fdir > 0 else 1.4)
            build_picket_fence(f"Fence_{sy}_{i}", 7.6, (fnc_x, sy * 9.3, 0.0), root)
            # Mailbox & wheelie bin & hydrangea bushes
            build_mailbox(f"MB_{sy}_{i}", (fnc_x - 3.6, sy * 8.95, 0.0), root)
            build_trash_bin(f"Bin_{sy}_{i}", (drv_x + 2.4, sy * 11.8, 0.0), style="wheelie", parent=root)
            build_flower_bush(f"Hydr_{sy}_{i}", (hx - 3.0 * fdir, sy * 10.4, 0.0),
                              flower_hex="#b6cceb" if i % 2 == 0 else "#e6d8e4", scale=0.95, seed=20 + i * 3 + sy, parent=root)

    # Extended lawns + oak street trees & black lantern street lamps along grassy verges
    _box("HorizonLawn", (220, 180, 0.2), (10, 0, -0.26), grass_m, root, bevel=0)
    for lx in (-25.0, -7.0, 11.0, 29.0):
        build_city_street_lamp(f"RLampL_{lx}", (lx, 6.45, 0.05), h=4.8, style="lantern", banner=False, parent=root)
        build_city_street_lamp(f"RLampR_{lx}", (lx + 5.0, -6.45, 0.05), h=4.8, style="lantern", banner=False, parent=root)
        build_city_tree(f"ROakL_{lx}", (lx + 3.8, 6.45, 0.05), leaf_hex="#416824", scale=1.15, parent=root)
        build_city_tree(f"ROakR_{lx}", (lx - 1.5, -6.45, 0.05), leaf_hex="#4b7229", scale=1.12, parent=root)

    # Natural leafy treeline at both ends & behind backyards (NO fake skyscrapers in suburbs!)
    for ty in range(-32, 36, 8):
        build_city_tree(f"EndTreeE_{ty}", (56.0, ty, 0.0), leaf_hex="#3a5e20", scale=1.45, parent=root)
    for tx in range(-36, 48, 11):
        build_city_tree(f"BackTreeN_{tx}", (tx,  28.0, 0.0), leaf_hex="#3a5e20", scale=1.35, parent=root)
        build_city_tree(f"BackTreeS_{tx}", (tx, -28.0, 0.0), leaf_hex="#3a5e20", scale=1.35, parent=root)

    # Residential SUV & cruising sedans
    build_sedan_car("ResCar_Road1", (-4.0,  2.6, 0.0), body_hex="#4c5563", parent=root, rot=(0, 0, math.radians(180)))
    build_sedan_car("ResSUV_Drv",   (-14.0, -9.8, 0.0), body_hex="#1c222b", parent=root, rot=(0, 0, math.radians(90)), suv=True)
    build_sedan_car("ResCar_Drv2",  (-4.0,  10.0, 0.0), body_hex="#cfd4dc", parent=root, rot=(0, 0, math.radians(-90)))

    rs_dir = os.path.join(CITY_DIR, "ResidentialStreet")
    _cam_save(scene, rs_dir, "city_residential_street.blend", [
        ("residential_angle01.png", (-34.0, 8.2, 2.25), (14.0, -1.5, 2.8), 28),
        ("residential_angle02.png", (-15.5, -10.5, 3.1), (-9.0, 14.0, 3.3), 28),
    ])


if __name__ == "__main__":
    build_main_street()
    build_residential_street()
    print("CITY PART 1 BUILT & RENDERED SUCCESSFULLY")
