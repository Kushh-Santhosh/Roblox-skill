"""Builds and renders City environments Part 2: City Park, Parking Lot & Dark Alley (`02_ENVIRONMENTS/City/`)."""
import math
import os
import random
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

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive
from school_common import (
    mat_red_brick, mat_limestone, mat_glossy_floor_tiles, mat_wood_grain,
    mat_arch_glass, mat_chain_link, build_park_bench, build_potted_plant, setup_school_scene,
)
from build_house import _cam_save
from city_common import (
    mat_wet_asphalt, mat_shingle_roof, mat_flagstone_paver, mat_alley_brick,
    build_city_tree, build_sedan_car, build_city_street_lamp, build_trash_bin,
    build_flower_bush, build_skyline_backdrop, setup_city_night_world,
)


# ==================== 3. CITY PARK (84m x 56m Urban Park) ====================
def build_gazebo(name, loc, parent):
    """Cream octagonal timber gazebo with shingled roof, railings & glowing central lantern."""
    cream_m = mat_solid("Gzb_Cream", "#ebe5d8", roughness=0.48)
    stone_m = mat_solid("Gzb_Stone", "#c6c0b4", roughness=0.58)
    roof_m  = mat_shingle_roof("Gzb_Shingle")
    lamp_e  = mat_emissive("Gzb_Lantern", "#ffd98c", strength=9.0)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent

    # Raised octagonal stone foundation deck + front steps (`-Y` entrance)
    _cyl(f"{name}_Deck", 4.6, 4.7, 0.56, (0, 0, 0.28), stone_m, g, segs=8, subsurf=0)
    for si in range(3):
        _box(f"{name}_Step_{si}", (2.4, 0.48, 0.18), (0, -4.55 - si * 0.40, 0.44 - si * 0.16), stone_m, g, bevel=0.015)

    # 8 Columns & Railings (leave front `-Y` face open at idx=6)
    r_col = 4.05
    for i in range(8):
        ang = i * (math.tau / 8) + math.radians(22.5)
        cx, cy = math.cos(ang) * r_col, math.sin(ang) * r_col
        _box(f"{name}_Col_{i}", (0.24, 0.24, 3.25), (cx, cy, 2.15), cream_m, g, bevel=0.015)
        # Railing connecting `i` to `(i+1)%8` unless it's front south entrance (`cx, cy` around -Y)
        ang2 = ((i + 1) % 8) * (math.tau / 8) + math.radians(22.5)
        mx, my = (cx + math.cos(ang2) * r_col) * 0.5, (cy + math.sin(ang2) * r_col) * 0.5
        if my > -3.4:
            span = 2.0 * r_col * math.sin(math.pi / 8)
            rot_z = math.atan2(math.sin(ang2) * r_col - cy, math.cos(ang2) * r_col - cx)
            _box(f"{name}_RailTop_{i}", (span, 0.14, 0.10), (mx, my, 1.48), cream_m, g, bevel=0.01, rot=(0, 0, rot_z))
            _box(f"{name}_RailBot_{i}", (span, 0.14, 0.10), (mx, my, 0.72), cream_m, g, bevel=0.01, rot=(0, 0, rot_z))
            for bi in range(-2, 3):
                bx = mx + math.cos(rot_z) * (bi * 0.52)
                by = my + math.sin(rot_z) * (bi * 0.52)
                _box(f"{name}_Bal_{i}_{bi}", (0.07, 0.07, 0.72), (bx, by, 1.10), cream_m, g, bevel=0.005)

    # Octagonal fascia band, shingled conical roof & cupola spire
    _cyl(f"{name}_Fascia", 4.55, 4.45, 0.42, (0, 0, 3.88), cream_m, g, segs=8, subsurf=0)
    _cyl(f"{name}_Roof", 5.25, 0.35, 2.35, (0, 0, 5.15), roof_m, g, segs=8, subsurf=0)
    _cyl(f"{name}_Cupola", 0.95, 0.95, 0.55, (0, 0, 6.45), cream_m, g, segs=8, subsurf=0)
    _cyl(f"{name}_CupolaTop", 1.15, 0.06, 0.75, (0, 0, 7.05), roof_m, g, segs=8, subsurf=0)

    # Hanging interior warm lantern light
    _cyl(f"{name}_Lantern", 0.24, 0.18, 0.38, (0, 0, 3.32), lamp_e, g, segs=8, subsurf=0)
    pt = bpy.data.lights.new(f"{name}_Light", "POINT"); pt.energy = 380; pt.color = (1.0, 0.84, 0.55)
    po = bpy.data.objects.new(f"{name}_Light", pt); bpy.context.collection.objects.link(po)
    po.location = (0, 0, 3.20); po.parent = g
    return g


def build_playground(name, loc, parent):
    """Colorful steel/plastic playground structure + double slide + 2-seat swing set on red mat."""
    mat_m   = mat_solid("PG_RubberMat", "#8c332d", roughness=0.72)
    red_m   = mat_solid("PG_Red", "#b82424", roughness=0.35)
    yel_m   = mat_solid("PG_Yellow", "#e0ab24", roughness=0.35)
    blue_m  = mat_solid("PG_Blue", "#2258a6", roughness=0.30)
    chain_m = mat_metal("PG_Metal", "#adb4be", roughness=0.25)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent

    _cyl(f"{name}_Pad", 6.8, 6.8, 0.08, (0, 0, 0.04), mat_m, g, segs=32, subsurf=0)

    # Main Playset Tower (`x=-1.6, y=-0.4`)
    for px in (-2.6, -0.6):
        for py in (-1.4, 0.6):
            _cyl(f"{name}_Post_{px}_{py}", 0.09, 0.09, 4.2, (px, py, 2.1), red_m, g, subsurf=0)
    _box(f"{name}_Deck", (2.2, 2.2, 0.14), (-1.6, -0.4, 1.55), yel_m, g, bevel=0.02)
    # Pitched blue canopy roof
    _box(f"{name}_RoofL", (2.6, 1.5, 0.12), (-1.6, -0.95, 4.35), blue_m, g, bevel=0.02, rot=(math.radians(24), 0, 0))
    _box(f"{name}_RoofR", (2.6, 1.5, 0.12), (-1.6,  0.15, 4.35), blue_m, g, bevel=0.02, rot=(math.radians(-24), 0, 0))
    # Protective yellow railings & steps
    _box(f"{name}_RailB", (2.1, 0.08, 0.68), (-1.6, 0.6, 1.98), yel_m, g, bevel=0.01)
    for si in range(5):
        _box(f"{name}_Stair_{si}", (0.8, 0.34, 0.12), (-3.1 - si * 0.25, -0.4, 1.32 - si * 0.28), yel_m, g, bevel=0.01)
    # Double Blue Slides sloping down front (`-Y`)
    for sx in (-2.1, -1.1):
        _box(f"{name}_Slide_{sx}", (0.68, 2.6, 0.14), (sx, -2.55, 0.85), blue_m, g, bevel=0.04, rot=(math.radians(-30), 0, 0))
        _box(f"{name}_SlideSideL_{sx}", (0.06, 2.6, 0.28), (sx - 0.32, -2.55, 0.94), blue_m, g, bevel=0.01, rot=(math.radians(-30), 0, 0))
        _box(f"{name}_SlideSideR_{sx}", (0.06, 2.6, 0.28), (sx + 0.32, -2.55, 0.94), blue_m, g, bevel=0.01, rot=(math.radians(-30), 0, 0))

    # A-Frame Swing Set (`x=+3.4, y=+1.2`)
    for sx in (1.9, 4.9):
        for sy, tilt in ((-1.0, 22), (1.0, -22)):
            _cyl(f"{name}_SwLeg_{sx}_{sy}", 0.06, 0.06, 3.1, (sx, 1.2 + sy * 0.55, 1.45), yel_m, g,
                 rot=(math.radians(tilt), 0, 0), subsurf=0)
    _cyl(f"{name}_SwBar", 0.08, 0.08, 3.4, (3.4, 1.2, 2.85), red_m, g, rot=(0, math.radians(90), 0), subsurf=0)
    for swx in (2.8, 4.0):
        for cy in (-0.22, 0.22):
            _cyl(f"{name}_Ch_{swx}_{cy}", 0.015, 0.015, 2.05, (swx + cy * 0.3, 1.2, 1.82), chain_m, g, subsurf=0)
        _box(f"{name}_Seat_{swx}", (0.48, 0.24, 0.06), (swx, 1.2, 0.78), blue_m, g, bevel=0.015)
    return g


def build_city_park():
    scene = setup_school_scene(samples=54, sun_elev=8.5, sun_az=135.0, sky_strength=0.66)
    bpy.data.objects["SunKey"].data.energy = 2.4
    root = bpy.data.objects.new("City_Park", None); bpy.context.collection.objects.link(root)

    grass_m = mat_solid("CP_Grass", "#325820", roughness=0.82)
    path_m  = mat_flagstone_paver("CP_PathStone", "#ccc4b6", "#b2aa9c", "#7e776c", scale=1.15)
    rock_m  = mat_solid("CP_Rock", "#736e66", roughness=0.86)
    shrub_m = mat_solid("CP_Hedge", "#2f5920", roughness=0.70, sss=0.16)

    # Expansive park lawn & central circular flagstone plaza (`r=8.5m`)
    _box("ParkLawn", (240, 220, 0.25), (0, 15.0, -0.14), grass_m, root, bevel=0)
    _cyl("CenterPlaza", 8.6, 8.6, 0.06, (3.5, 6.5, 0.02), path_m, root, segs=36, subsurf=0)

    # Smooth sweeping curved flagstone walkway leading from foreground bottom-left up into plaza + branch paths
    for i in range(28):
        t = i / 27.0
        px = -26.0 + t * 56.0
        py = -16.0 + t * 32.0 + math.sin(t * math.tau * 0.85) * 4.5
        ang = math.atan2(32.0 + math.cos(t * math.tau * 0.85) * 4.5 * math.tau * 0.85, 56.0)
        _box(f"PathSeg_{i}", (2.6, 3.8, 0.05), (px, py, 0.02), path_m, root, bevel=0.01, rot=(0, 0, ang))
    # Branch path to Playground (`x=14, y=-8`)
    for i in range(12):
        t = i / 11.0
        px = 3.5 + t * 14.5
        py = 6.5 - t * 15.0
        _box(f"PlayPath_{i}", (2.2, 2.8, 0.05), (px, py, 0.018), path_m, root, bevel=0.01, rot=(0, 0, math.radians(-45)))

    # Hero Gazebo & Children's Playground
    build_gazebo("HeroGazebo", (3.5, 7.2, 0.0), root)
    build_playground("HeroPlayground", (18.5, -8.5, 0.0), root)

    # Foreground Hero Bench + Trash Bin + Street Lamp + Hydrangeas + Boulders (`lamp` clear of Gazebo center)
    build_park_bench("ParkBench_FG", (-16.2, -13.2, 0.0), parent=root, rot=(0, 0, math.radians(-32)))
    build_trash_bin("ParkBin_FG", (-13.6, -12.6, 0.0), style="slatted", parent=root)
    build_city_street_lamp("ParkLamp_FG", (-18.2, -11.4, 0.0), h=5.0, style="lantern", parent=root)
    build_flower_bush("ParkFlw_FG1", (-18.5, -14.8, 0.0), flower_hex="#f0e4e8", scale=1.15, seed=55, parent=root)

    # Midground benches, lamps, flower beds & mossy rocks around Gazebo & Playground
    for lx, ly in [(-4.0, -3.0), (10.5, 1.0), (-9.0, 11.5), (14.5, -15.5)]:
        build_city_street_lamp(f"ParkLamp_{lx}_{ly}", (lx, ly, 0.0), h=5.0, style="lantern", parent=root)
    build_park_bench("ParkBench_PG", (11.5, -14.5, 0.0), parent=root, rot=(0, 0, math.radians(150)))
    for bx, by, fhex in [(8.8, 6.2, "#e89ab2"), (-1.8, 7.2, "#f0dce4"), (3.5, 12.2, "#e89ab2"), (8.5, -4.5, "#dce4f2")]:
        build_flower_bush(f"GzbBush_{bx}_{by}", (bx, by, 0.0), flower_hex=fhex, scale=0.95, seed=int(abs(bx * 10)), parent=root)
    for rx, ry, rs in [(-11.0, -7.0, 0.72), (-10.2, -6.4, 0.45), (12.0, -1.5, 0.65), (-5.5, 14.0, 0.80)]:
        sp = _sphere(f"Rock_{rx}_{ry}", rs, (rx, ry, rs * 0.42), rock_m, scale=(1.3, 1.0, 0.72), parent=root, segs=8, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))

    # Rich Park Oak Trees + Perimeter Park Treeline & Distant City Skyline silhouette
    for tx, ty, sc in [(-22.0, -12.0, 1.35), (-18.0, 3.0, 1.30), (-8.5, 18.0, 1.40),
                       (16.0, 16.0, 1.40), (26.0, 4.0, 1.35), (32.0, -10.0, 1.30),
                       (-2.0, -20.0, 1.25), (6.0, -22.0, 1.20), (-28.0, 15.0, 1.45), (30.0, 22.0, 1.50),
                       (-16.0, 28.0, 1.45), (-4.0, 30.0, 1.50), (10.0, 29.0, 1.45), (24.0, 28.0, 1.45),
                       (38.0, 15.0, 1.40), (42.0, -2.0, 1.35), (-32.0, -5.0, 1.40)]:
        build_city_tree(f"ParkTree_{tx}_{ty}", (tx, ty, 0.0), leaf_hex="#3f6622", scale=sc, parent=root)

    build_skyline_backdrop("ParkSkyline", 10.0, 115.0, width=190.0, night=False, parent=root)

    cp_dir = os.path.join(CITY_DIR, "CityPark")
    _cam_save(scene, cp_dir, "city_city_park.blend", [
        ("city_park_angle01.png", (-21.5, -18.2, 2.55), ( 5.5,  5.5, 2.8), 28),
        ("city_park_angle02.png", ( 28.0, -22.5, 3.60), (11.5, -0.5, 2.4), 28),
    ])


# ==================== 4. PARKING LOT (84m x 54m Retail Plaza Lot) ====================
def build_parking_lot():
    scene = setup_school_scene(samples=54, sun_elev=4.5, sun_az=145.0, sky_strength=0.45)
    bpy.data.objects["SunKey"].data.energy = 1.65
    root = bpy.data.objects.new("City_ParkingLot", None); bpy.context.collection.objects.link(root)

    asph_m  = mat_wet_asphalt("PL_WetAsphalt", dry_rough=0.46, wet_amount=0.52)
    conc_m  = mat_solid("PL_Concrete", "#b0aca4", roughness=0.58)
    beige_m = mat_limestone("PL_StoreWall", "#ccb89d", "#bfa98e")
    dark_m  = mat_solid("PL_DarkMetal", "#252930", roughness=0.35)
    gls_m   = mat_arch_glass("PL_StoreGlass")
    warm_m  = mat_emissive("PL_StoreGlow", "#ffdda2", strength=3.4)
    wht_m   = mat_solid("PL_WhiteLine", "#e6e8ec", roughness=0.45)
    yel_m   = mat_solid("PL_YelPaint", "#dca020", roughness=0.40)
    hnd_m   = mat_solid("PL_BluePad", "#1d5ba6", roughness=0.42)
    grass_m = mat_solid("PL_IslandGrass", "#325820", roughness=0.80)

    # Wide Asphalt Lot + Concrete Storefront Sidewalk (`y=+18..+24`) + perimeter greenery
    _box("LotAsphalt", (220, 180, 0.25), (0, 0, -0.14), asph_m, root, bevel=0)
    _box("StoreSidewalk", (72, 6.2, 0.22), (4.0, 20.5, 0.02), conc_m, root, bevel=0.02)
    _box("BackFence", (110, 0.35, 3.2), (-4.0, -24.0, 1.6), dark_m, root, bevel=0.02)

    # Modern Commercial Store Building (`y=+23.5..+34`) with recessed glass lobby (`open interior cavity!`)
    _box("StoreWingL", (16.0, 11.0, 7.6), (-10.0, 29.0, 3.8), beige_m, root, bevel=0.04)
    _box("StoreWingR", (16.0, 11.0, 7.6), ( 20.0, 29.0, 3.8), beige_m, root, bevel=0.04)
    _box("StoreTopBand", (14.2, 11.0, 3.4), (5.0, 29.0, 5.9), beige_m, root, bevel=0.04)
    _box("StoreBackWall", (14.2, 2.0, 4.4), (5.0, 33.5, 2.2), mat_solid("Store_IntWall", "#2c2119", roughness=0.72), root, bevel=0)
    _box("StoreIntFloor", (14.2, 10.0, 0.16), (5.0, 28.5, 0.08), conc_m, root, bevel=0)
    _box("StoreFascia", (47.0, 11.6, 1.3), (5.0, 28.6, 7.8), dark_m, root, bevel=0.03)
    _box("StoreCanopy", (24.0, 3.4, 0.40), (5.0, 22.0, 4.65), dark_m, root, bevel=0.03)
    for sx in (-1.0, 3.0, 7.0, 11.0):
        _cyl(f"StoreIntLamp_{sx}", 0.25, 0.25, 0.25, (sx, 25.4, 3.7), warm_m, root, subsurf=0)
        _box(f"StoreShelf_{sx}", (2.4, 0.8, 2.0), (sx, 28.2, 1.0), dark_m, root, bevel=0.02)
        pt = bpy.data.lights.new(f"StorePt_{sx}", "POINT"); pt.energy = 260; pt.color = (1.0, 0.82, 0.52)
        po = bpy.data.objects.new(f"StorePt_{sx}", pt); bpy.context.collection.objects.link(po)
        po.location = (sx, 25.4, 3.4); po.parent = root
    _box("StoreFrontGlass", (14.2, 0.06, 4.1), (5.0, 23.4, 2.1), gls_m, root, bevel=0)
    for mx in (-1.5, 2.0, 5.0, 8.0, 11.5):
        _box(f"StoreMul_{mx}", (0.14, 0.22, 4.2), (mx, 23.4, 2.1), dark_m, root, bevel=0.01)
    # Canopy warm downlights, wall sconces & yellow/black safety bollards
    for lx in (-4.0, 0.5, 5.0, 9.5, 14.0):
        _box(f"CanopyLamp_{lx}", (0.35, 0.35, 0.06), (lx, 21.6, 4.44), warm_m, root, bevel=0)
        _box(f"Bollard_{lx}", (0.22, 0.22, 1.15), (lx, 17.8, 0.58), yel_m, root, bevel=0.02)
        _box(f"BolCap_{lx}", (0.24, 0.24, 0.14), (lx, 17.8, 1.02), dark_m, root, bevel=0.01)
    for px in (-4.5, 14.5):
        build_potted_plant(f"StorePlant_{px}", (px, 19.2, 0.14), scale=0.95, parent=root)

    # White Parking Stall Stripes & Concrete/Yellow Wheel Stops (`y=-8..+8` center bays + front row `y=+13`)
    for row_y, dir_s in ((14.5, -1), (2.5, 1), (-3.5, -1), (-15.5, 1)):
        for sx in range(-24, 25, 4):
            # Stall divider lines
            _box(f"Line_{row_y}_{sx}", (0.14, 5.4, 0.015), (sx - 2.0, row_y, 0.0), wht_m, root, bevel=0)
            # Wheel stop at head of bay
            ws_y = row_y - dir_s * 2.1
            _box(f"WStop_{row_y}_{sx}", (2.1, 0.26, 0.18), (sx, ws_y, 0.09), conc_m, root, bevel=0.02)
            _box(f"WStopY_{row_y}_{sx}", (0.65, 0.28, 0.19), (sx, ws_y, 0.10), yel_m, root, bevel=0.01)

    # Blue Handicap Stalls near Storefront (`x=0, x=4, y=+14.5`)
    for hx in (0.0, 4.0):
        _box(f"HndPad_{hx}", (2.4, 2.4, 0.012), (hx, 14.5, 0.002), hnd_m, root, bevel=0)
        _cyl(f"HndWheel_{hx}", 0.58, 0.58, 0.016, (hx, 14.5, 0.005), wht_m, root, segs=20, subsurf=0)
        _cyl(f"HndInner_{hx}", 0.44, 0.44, 0.018, (hx, 14.5, 0.006), hnd_m, root, segs=20, subsurf=0)
        _box(f"HndSeat_{hx}", (0.55, 0.16, 0.020), (hx + 0.1, 14.7, 0.008), wht_m, root, bevel=0)

    # White Directional Paint Arrow on Main Driving Lane (`y=+8.5`)
    for ax in (-12.0, 12.0):
        _box(f"ArrowShaft_{ax}", (2.6, 0.35, 0.015), (ax, 8.5, 0.002), wht_m, root, bevel=0)
        _box(f"ArrowHeadL_{ax}", (1.1, 0.35, 0.015), (ax + 1.1, 8.85, 0.002), wht_m, root, bevel=0, rot=(0, 0, math.radians(-38)))
        _box(f"ArrowHeadR_{ax}", (1.1, 0.35, 0.015), (ax + 1.1, 8.15, 0.002), wht_m, root, bevel=0, rot=(0, 0, math.radians(38)))

    # Curbed Landscaped Tree Islands + Twin-Head Floodlight Masts
    for ix, iy in [(-18.0, -0.5), (14.0, -0.5), (-18.0, -15.5), (18.0, -15.5)]:
        _box(f"IslandCurb_{ix}_{iy}", (3.4, 11.2 if iy == -0.5 else 5.2, 0.24), (ix, iy, 0.10), conc_m, root, bevel=0.04)
        _box(f"IslandSoil_{ix}_{iy}", (2.9, 10.6 if iy == -0.5 else 4.6, 0.26), (ix, iy, 0.12), grass_m, root, bevel=0)
        build_city_tree(f"PLTree_{ix}_{iy}", (ix, iy, 0.15), leaf_hex="#3c6022", scale=1.15, parent=root)
        build_city_street_lamp(f"PLFlood_{ix}_{iy}", (ix, iy + 2.5 if iy == -0.5 else iy, 0.12), h=7.8, style="flood", parent=root)

    # Perimeter fence & lush trees bordering horizon (`eliminates ocean-void edge!`)
    _box("EastFence", (0.35, 80.0, 3.2), (44.0, 0.0, 1.6), dark_m, root, bevel=0.02)
    for px, py in [(34.0, 10.0), (36.0, -5.0), (32.0, 26.0), (-28.0, 25.0), (-32.0, 10.0),
                   (40.0, 18.0), (42.0, 2.0), (42.0, -14.0), (42.0, 32.0), (26.0, 38.0)]:
        build_city_tree(f"PLPerimTree_{px}_{py}", (px, py, 0.0), leaf_hex="#35571e", scale=1.35, parent=root)

    # Parked Sedans & SUVs cleanly positioned inside stalls
    parked = [
        ("PLCar_1", (-8.0,  2.5, 0.0), "#252b34",  90, False),
        ("PLCar_2", ( 0.0,  2.5, 0.0), "#e8eaee",  90, True),
        ("PLCar_3", ( 4.0,  2.5, 0.0), "#9da5b0",  90, False),
        ("PLCar_4", (-4.0, -3.5, 0.0), "#334766", -90, False),
        ("PLCar_5", ( 8.0, -3.5, 0.0), "#8e262b", -90, True),
        ("PLCar_6", (-12.0, 14.5, 0.0), "#b2b8c0", 90, False),
        ("PLCar_7", ( 12.0, 14.5, 0.0), "#22262e", 90, True),
    ]
    for cn, cloc, chex, crot, csuv in parked:
        build_sedan_car(cn, cloc, body_hex=chex, parent=root, rot=(0, 0, math.radians(crot)), suv=csuv)

    build_skyline_backdrop("PLSkyline", -10.0, 118.0, width=190.0, night=False, parent=root)

    pl_dir = os.path.join(CITY_DIR, "ParkingLot")
    _cam_save(scene, pl_dir, "city_parking_lot.blend", [
        ("parking_lot_angle01.png", (-24.5, -13.5, 2.85), ( 9.5,  8.5, 2.6), 28),
        ("parking_lot_angle02.png", (-13.5,   7.2, 2.65), ( 6.5, 22.0, 2.5), 28),
    ])


# ==================== 5. DARK ALLEY (44m x 7.6m Night Brick Alley) ====================
def build_dark_alley():
    scene = setup_city_night_world(samples=64)
    root = bpy.data.objects.new("City_DarkAlley", None); bpy.context.collection.objects.link(root)

    asph_m   = mat_wet_asphalt("DA_WetPuddles", dry_rough=0.45, wet_amount=0.62)
    brick_m  = mat_alley_brick("DA_DarkBrick")
    conc_m   = mat_solid("DA_Concrete", "#585a60", roughness=0.72)
    iron_m   = mat_metal("DA_RustIron", "#24262c", roughness=0.48, metallic=0.82)
    dump_m   = mat_solid("DA_DumpGreen", "#1c4a2b", roughness=0.42)
    bag_m    = mat_solid("DA_TrashBag", "#111316", roughness=0.14)
    pal_m    = mat_wood_grain("DA_PalletW", "#7a5430", "#9c7042", roughness=0.68)
    card_m   = mat_solid("DA_Cardboard", "#966f44", roughness=0.78)
    yel_m    = mat_solid("DA_YelBollard", "#c88d18", roughness=0.38)
    amber_e  = mat_emissive("DA_AmberBulb", "#ff9e3d", strength=11.0)
    chain_m  = mat_chain_link("DA_ChainFence")

    W, L, H = 7.6, 44.0, 14.5
    _box("AlleyAsphalt", (W + 4.0, L + 14.0, 0.25), (0, 2.0, -0.14), asph_m, root, bevel=0)

    # Left & Right Brick Building Canyon Walls (`x=-3.8`, `x=+3.8`) w/ architectural pilasters & dark upper windows
    for side, sx in (("L", -1), ("R", 1)):
        _box(f"BrickWall_{side}", (0.8, L, H), (sx * (W * 0.5 + 0.4), 0, H * 0.5), brick_m, root, bevel=0)
        _box(f"BaseCurb_{side}", (0.45, L, 0.45), (sx * (W * 0.5 - 0.12), 0, 0.22), conc_m, root, bevel=0.02)
        for py in range(-18, 22, 8):
            _box(f"Pilaster_{side}_{py}", (0.45, 0.75, H), (sx * (W * 0.5 - 0.15), py, H * 0.5), brick_m, root, bevel=0.02)
            for wz in (5.5, 9.8):
                _box(f"DarkWin_{side}_{py}_{wz}", (0.14, 1.8, 2.3), (sx * (W * 0.5 - 0.04), py + 4.0, wz),
                     mat_solid(f"DW_{side}", "#131820", roughness=0.18), root, bevel=0.01)

    # Warm Orange Gooseneck Alley Wall Lights (casting dramatic warm amber pools onto wet puddles!)
    light_locs = [(-W * 0.5 + 0.35, -10.5, 4.1), (W * 0.5 - 0.35, -2.5, 4.4),
                  (-W * 0.5 + 0.35,   5.5, 4.4), (W * 0.5 - 0.35, 13.5, 4.4)]
    for li, (lx, ly, lz) in enumerate(light_locs):
        s_dir = 1 if lx < 0 else -1
        _box(f"LampBracket_{li}", (0.55, 0.10, 0.10), (lx + s_dir * 0.05, ly, lz + 0.18), iron_m, root, bevel=0.01)
        _cyl(f"LampShade_{li}", 0.32, 0.12, 0.22, (lx + s_dir * 0.28, ly, lz + 0.06), iron_m, root, subsurf=0)
        _sphere(f"LampBulb_{li}", 0.12, (lx + s_dir * 0.28, ly, lz - 0.04), amber_e, parent=root, segs=10, subsurf=0)
        pt = bpy.data.lights.new(f"AlleyPt_{li}", "POINT"); pt.energy = 320; pt.color = (1.0, 0.64, 0.28)
        po = bpy.data.objects.new(f"AlleyPt_{li}", pt); bpy.context.collection.objects.link(po)
        po.location = (lx + s_dir * 0.42, ly, lz - 0.25); po.parent = root

    # Hero Left Steel Service Door + Concrete Step + Electrical Box + Utility Pipes + Cardboard Boxes (`y=-10.5`)
    _box("DoorStep", (0.75, 2.2, 0.18), (-W * 0.5 + 0.35, -10.5, 0.09), conc_m, root, bevel=0.02)
    _box("DoorFrame", (0.24, 1.55, 3.15), (-W * 0.5 + 0.08, -10.5, 1.65), iron_m, root, bevel=0.01)
    _box("DoorLeaf", (0.14, 1.38, 2.98), (-W * 0.5 + 0.06, -10.5, 1.60), mat_solid("SteelDoor", "#3a4048", roughness=0.42), root, bevel=0.015)
    _box("DoorGrate", (0.18, 0.52, 0.58), (-W * 0.5 + 0.06, -10.5, 2.25), mat_solid("DoorMesh", "#1f2228"), root, bevel=0)
    _box("ElecBox", (0.34, 0.65, 0.85), (-W * 0.5 + 0.20, -12.4, 2.15), iron_m, root, bevel=0.02)
    for py_off in (-12.9, -12.6):
        _cyl(f"Pipe_{py_off}", 0.07, 0.07, 11.5, (-W * 0.5 + 0.15, py_off, 5.75), iron_m, root, subsurf=0)
    # Cardboard boxes stacked beside doorway
    _box("CardBox1", (0.68, 0.72, 0.56), (-W * 0.5 + 0.42, -11.75, 0.28), card_m, root, bevel=0.015)
    _box("CardBox2", (0.56, 0.58, 0.48), (-W * 0.5 + 0.40, -11.72, 0.80), card_m, root, bevel=0.015, rot=(0, 0, math.radians(12)))

    # Green Commercial Dumpsters + Black Trash Bags
    for di, (dx, dy, drot) in enumerate([(-2.65, -5.2, 4), (2.65, 4.0, 176), (-2.65, 11.5, -2)]):
        dg = bpy.data.objects.new(f"Dumpster_{di}", None); bpy.context.collection.objects.link(dg)
        dg.location = (dx, dy, 0.0); dg.rotation_euler = (0, 0, math.radians(drot)); dg.parent = root
        _box(f"DmpBody_{di}", (1.65, 2.45, 1.55), (0, 0, 0.90), dump_m, dg, bevel=0.04)
        _box(f"DmpLid_{di}", (1.72, 2.52, 0.16), (0, 0, 1.74), mat_solid(f"DLid_{di}", "#16181c"), dg, bevel=0.03,
             rot=(0, math.radians(-8), 0))
        for wy in (-0.9, 0.9):
            _cyl(f"DmpWheel_{di}_{wy}", 0.14, 0.14, 0.12, (0, wy, 0.14), mat_solid(f"DW_{di}", "#16181c"), dg,
                 rot=(0, math.radians(90), 0), subsurf=0)
    for bi, (bx, by, br) in enumerate([(-2.35, -7.0, 0.42), (-2.65, -7.4, 0.36), (2.35, 2.2, 0.44), (-2.4, 9.6, 0.40)]):
        sp = _sphere(f"TrashBag_{bi}", br, (bx, by, br * 0.65), bag_m, scale=(1.1, 1.1, 0.85), parent=root, segs=10, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))

    # Wall-Mounted AC Unit (`x=+3.55, y=-4.5, z=3.2`) + Wooden Shipping Pallet leaning below
    _box("ACBody", (0.58, 1.15, 0.82), (W * 0.5 - 0.34, -4.5, 3.2), mat_solid("AC_Grey", "#b4b8be", roughness=0.45), root, bevel=0.03)
    _cyl("ACFan", 0.30, 0.30, 0.08, (W * 0.5 - 0.64, -4.3, 3.2), mat_solid("AC_Dark", "#1d2026"), root,
         rot=(0, math.radians(90), 0), subsurf=0)
    # Leaning wooden pallet clearly resting on asphalt beside AC bay
    pg = bpy.data.objects.new("WoodPallet", None); bpy.context.collection.objects.link(pg)
    pg.location = (W * 0.5 - 0.58, -4.5, 0.78); pg.rotation_euler = (0, math.radians(-16), 0); pg.scale = (1.35, 1.35, 1.35); pg.parent = root
    for si in range(5):
        _box(f"PalSlat_{si}", (0.04, 1.25, 0.16), (-0.06, 0, -0.52 + si * 0.26), pal_m, pg, bevel=0.005)
    for bi in (-0.48, 0.0, 0.48):
        _box(f"PalRunner_{bi}", (0.12, 0.12, 1.28), (0.0, bi, 0.0), pal_m, pg, bevel=0.005)

    # Open Steel Fire Escape Balconies & Railings (`slatted beams, not dark plates!`)
    for side, sx, fz in (("L", -1, 5.6), ("R", 1, 9.2)):
        fx = sx * (W * 0.5 - 0.85)
        for bi in (-2.0, 0.0, 2.0):
            _box(f"FEBeam_{side}_{bi}", (1.5, 0.12, 0.10), (fx, -1.5 + bi, fz), iron_m, root, bevel=0.01)
        _box(f"FERail_{side}", (0.08, 4.2, 0.08), (fx - sx * 0.7, -1.5, fz + 1.05), iron_m, root, bevel=0.01)
        _box(f"FEStair_{side}", (0.75, 3.8, 0.08), (fx, 1.8, fz - 1.35), iron_m, root, bevel=0.01, rot=(math.radians(38), 0, 0))

    # Yellow Safety Bollards & Half-Open Chain-Link Gate at BOTH alley mouths (`y=+20.5` and `y=-22`)
    for bx in (-2.9, 2.9):
        _cyl(f"ExitBollard_{bx}", 0.16, 0.16, 1.25, (bx, 20.5, 0.62), yel_m, root, bevel=0.02, subsurf=0)
    _box("FenceGateL", (2.8, 0.08, 3.2), (-2.3, 21.0, 1.6), chain_m, root, bevel=0)
    _box("FencePostL", (0.12, 0.12, 3.3), (-0.9, 21.0, 1.65), iron_m, root, bevel=0.01)
    _box("FenceGateR", (2.6, 0.08, 3.2), (2.5, 21.8, 1.6), chain_m, root, bevel=0, rot=(0, 0, math.radians(-35)))

    # Lit Night City Cross-Streets & Distant Towering Skyscrapers at both ends!
    _box("CrossStreetN", (80, 16, 0.2), (0,  30.0, -0.12), asph_m, root, bevel=0)
    _box("CrossStreetS", (80, 16, 0.2), (0, -30.0, -0.12), asph_m, root, bevel=0)
    build_city_street_lamp("CrossLampN", (-4.5, 25.0, 0.0), h=5.5, style="lantern", parent=root)
    build_city_street_lamp("CrossLampS", ( 4.5, -24.5, 0.0), h=5.5, style="lantern", parent=root)
    build_skyline_backdrop("NightSkylineN", 0.0,  52.0, width=100.0, night=True, parent=root)
    build_skyline_backdrop("NightSkylineS", 0.0, -52.0, width=100.0, night=True, parent=root)
    bpy.data.objects["NightSkylineS"].rotation_euler = (0, 0, math.radians(180))

    da_dir = os.path.join(CITY_DIR, "DarkAlley")
    _cam_save(scene, da_dir, "city_dark_alley.blend", [
        ("dark_alley_angle01.png", ( 0.45, -16.8, 2.15), (-0.35,  14.0, 2.6), 26),
        ("dark_alley_angle02.png", (-1.15,   9.5, 2.25), ( 1.40,  -9.0, 2.2), 26),
    ])


if __name__ == "__main__":
    build_city_park()
    build_parking_lot()
    build_dark_alley()
    print("CITY PART 2 BUILT & RENDERED SUCCESSFULLY")
