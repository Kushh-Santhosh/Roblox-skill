"""Builds unified `StoryStreet` (Rainy & Sunny) + `UpstairsBedroom` behind the 3rd-floor window (`02_ENVIRONMENTS/`).
Guarantees strict 180-degree & vertical continuity for street -> 3-story window -> Lucy's bedroom shots.
"""
import math
import os
import random
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
STREET_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/Streets/StoryStreet"
BED_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/House/UpstairsBedroom"
for p in (STUDIO_DIR, MC_DIR, STREET_DIR, BED_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cyl_rib_knit, _box, _cyl, _sphere
from sky_system import apply_realistic_day_sky, apply_realistic_night_sky
from props_library import mat_wood_prop, mat_pbr


def _3d_text(name, txt, loc, mat, parent=None, size=0.45, rot=(math.radians(90), 0, 0), extrude=0.015):
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = txt; fd.size = size; fd.extrude = extrude; fd.align_x = "CENTER"; fd.align_y = "CENTER"; fd.space_line = 1.05
    ob = bpy.data.objects.new(name, fd); bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(mat)
    if parent: ob.parent = parent
    return ob


def spawn_poster_sign(name, line1, line2="", arrow=None, heart=False, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    """Creates crisp readable hand-held/falling white poster card with bold black/red text & graphics."""
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    m_paper = mat_solid("PosterPaper", "#f8f7f4", roughness=0.58)
    m_blk   = mat_solid("PosterInkBlk", "#181a20", roughness=0.35)
    m_red   = mat_solid("PosterInkRed", "#d82428", roughness=0.32)

    _box(f"{name}_Card", (1.28, 0.025, 0.78), (0, 0, 0), m_paper, g, bevel=0.008)
    txt = f"{line1}\n{line2}" if line2 else line1
    longest = max(len(line1), len(line2))
    txt_sz = 0.105 if longest > 13 else 0.140
    _3d_text(f"{name}_TxtF", txt, (-0.04 if arrow else 0.0, -0.016, 0.02), m_blk, g, size=txt_sz, rot=(math.radians(90), 0, 0), extrude=0.004)
    _3d_text(f"{name}_TxtB", txt, (-0.04 if arrow else 0.0,  0.016, 0.02), m_blk, g, size=txt_sz, rot=(math.radians(90), 0, math.radians(180)), extrude=0.004)
    if arrow:
        _box(f"{name}_ArrStem", (0.032, 0.016, 0.24), (0.48, -0.016, 0.08), m_red, g, bevel=0.003)
        _cyl(f"{name}_ArrHead", 0.075, 0.005, 0.10, (0.48, -0.016, 0.23), m_red, g, segs=4)
    if heart:
        for hx in (-0.024, 0.024):
            _sphere(f"{name}_HeartLobe_{hx}", 0.030, (0.46 + hx, -0.018, -0.20), m_red, scale=(1.0, 0.45, 1.0), parent=g)
        _cyl(f"{name}_HeartTip", 0.042, 0.004, 0.055, (0.46, -0.018, -0.235), m_red, g, segs=4, rot=(math.radians(180), 0, 0))
    return g


def build_story_street_and_bedroom(mode="sun", curtain_open=1.0, rain=False, samples=44):
    """Unified Town Street (`Y=-8..+8`) + 3-Story Apartment (`Y=+8.5`) + Lucy's 3rd-Floor Bedroom (`Z=6.1..9.1`)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1280; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    if rain or mode == "rain":
        apply_realistic_day_sky(scene, sun_elev=16.0, sun_az=-35.0, cloud_coverage=0.88, sky_strength=0.55, sun_energy=0.9)
    elif mode == "night":
        apply_realistic_night_sky(scene, moon_elev=26.0, moon_az=-25.0, sky_strength=0.45)
    else:
        apply_realistic_day_sky(scene, sun_elev=36.0, sun_az=-28.0, cloud_coverage=0.38, sky_strength=1.05, sun_energy=2.4)

    root = bpy.data.objects.new("StoryWorldRoot", None); bpy.context.collection.objects.link(root)

    # 1. Asphalt Road (`Y=-4.5..4.5`), Sidewalks, Stripes, Puddles (`rain`)
    asph_m = mat_solid("St_Asphalt", "#252932" if rain else "#3c414d", roughness=0.14 if rain else 0.72, coat=0.85 if rain else 0.0)
    sw_m   = mat_solid("St_Sidewalk", "#9da2ac" if rain else "#c6c8ce", roughness=0.28 if rain else 0.70, coat=0.45 if rain else 0.0)
    stripe_m = mat_solid("St_Stripe", "#e8eaf0", roughness=0.55)
    _box("RoadAsphalt", (60, 9.0, 0.2), (0, 0, -0.10), asph_m, root, bevel=0)
    for sy in (-6.5, 6.5):
        _box(f"Sidewalk_{sy}", (60, 4.0, 0.26), (0, sy, -0.04), sw_m, root, bevel=0.02)
    for xi in range(-22, 24, 4):
        _box(f"Dash_{xi}", (1.9, 0.28, 0.02), (xi, 0, 0.005), stripe_m, root, bevel=0)

    # 2. North 3-Story Terracotta Apartment Building (`Y=+8.5..+14.0`) w/ Real 3rd-Floor Bedroom Inside!
    wall_terra = mat_solid("Apt_TerraWall", "#c88868", roughness=0.72)
    trim_wht   = mat_solid("Apt_TrimWht", "#f4f2ec", roughness=0.48)
    wood_pan   = mat_wood_prop("Bed_WoodWall", "#9a6c3e", "#bc8a56")
    flr_wood   = mat_wood_prop("Bed_Floor", "#784c28", "#9e6a3c")
    win_glass  = mat_pbr("Apt_Glass", "#cce2f8", roughness=0.04, transmission=0.86, ior=1.50)

    apt = bpy.data.objects.new("TerracottaApartment", None); bpy.context.collection.objects.link(apt); apt.parent = root
    # Left & Right Columns (`X=-4.6..-1.5`, `X=1.5..4.6`) + Lower 2 Floors Front Wall (`Z=0..6.0`)
    for sx in (-3.05, 3.05):
        _box(f"AptPillar_{sx}", (3.1, 0.40, 9.6), (sx, 8.5, 4.8), wall_terra, apt, bevel=0)
    _box("AptLowerMid", (3.0, 0.40, 6.1), (0, 8.5, 3.05), wall_terra, apt, bevel=0)
    _box("AptTopLintel", (3.0, 0.40, 0.7), (0, 8.5, 9.25), wall_terra, apt, bevel=0)
    _box("AptRoofLedge", (9.6, 5.8, 0.45), (0, 11.2, 9.8), trim_wht, apt, bevel=0.03)
    # 1st & 2nd Floor Windows (`dark glass in front of white frame` + Flower Box!)
    win_dark_glass = mat_pbr("Apt_DarkGlass", "#263a52", roughness=0.05, coat=1.0)
    for fz, has_box in [(1.55, False), (4.45, True)]:
        _box(f"AptWinFrame_{fz}", (2.2, 0.16, 1.8), (0, 8.32, fz), trim_wht, apt, bevel=0.02)
        _box(f"AptWinPane_{fz}", (1.9, 0.08, 1.5), (0, 8.23, fz), win_dark_glass, apt, bevel=0.01)
        _box(f"AptWinMullV_{fz}", (0.08, 0.10, 1.52), (0, 8.21, fz), trim_wht, apt, bevel=0.01)
        _box(f"AptWinMullH_{fz}", (1.92, 0.10, 0.08), (0, 8.21, fz), trim_wht, apt, bevel=0.01)
        if has_box:
            _box("FlowerBox", (2.1, 0.36, 0.32), (0, 8.08, fz - 1.02), trim_wht, apt, bevel=0.02)
            for fx, fcol in [(-0.7, "#ff7890"), (-0.25, "#ffdd55"), (0.25, "#68c878"), (0.7, "#ff7890")]:
                _sphere(f"Flw_{fx}", 0.18, (fx, 8.04, fz - 0.80), mat_solid(f"FCol_{fcol}", fcol), parent=apt)

    # Openable 3rd-Floor Window (`X=-1.5..+1.5, Z=6.1..8.9`) + Sliding Red Lace Curtains
    _box("WinSill3", (3.25, 0.50, 0.14), (0, 8.48, 6.12), trim_wht, apt, bevel=0.02)
    _box("WinHead3", (3.25, 0.50, 0.16), (0, 8.48, 8.92), trim_wht, apt, bevel=0.02)
    for sx in (-1.52, 1.52):
        _box(f"WinJamb_{sx}", (0.14, 0.50, 2.8), (sx, 8.48, 7.50), trim_wht, apt, bevel=0.02)

    curt_m = mat_solid("Bed_RedCurtain", "#e64a28", roughness=0.68)
    lace_m = mat_solid("Bed_WhiteLace", "#f6f5f2", roughness=0.72)
    for side, sx in [("L", -1), ("R", 1)]:
        # curtain_open: 0.0=closed (center meets at x=0), 1.0=open (bunched at x=±1.18)
        w = 1.48 - 0.92 * curtain_open
        cx = sx * (0.72 + 0.45 * curtain_open)
        cg = bpy.data.objects.new(f"Curtain_{side}", None); bpy.context.collection.objects.link(cg); cg.parent = apt
        cg.location = (cx, 8.66, 7.50)
        _box(f"CurtBody_{side}", (w, 0.06, 2.52), (0, 0, 0), curt_m, cg, bevel=0.02)
        _box(f"CurtTrim_{side}", (w, 0.07, 0.24), (0, 0, -1.16), lace_m, cg, bevel=0.01)

    # 3. Lucy's Real Bedroom Interior (`X=-3.2..3.2, Y=8.7..13.5, Z=6.1..9.3`)
    bed_grp = bpy.data.objects.new("UpstairsBedroom", None); bpy.context.collection.objects.link(bed_grp); bed_grp.parent = root
    bed_grp.location = (0, 11.1, 6.1)
    _box("BedFloor", (6.6, 5.0, 0.16), (0, 0, -0.08), flr_wood, bed_grp, bevel=0)
    _box("BedBackWall", (6.6, 0.2, 3.3), (0, 2.4, 1.65), wood_pan, bed_grp, bevel=0)
    _box("BedLeftWall", (0.2, 5.0, 3.3), (-3.2, 0, 1.65), wood_pan, bed_grp, bevel=0)
    _box("BedRightWall", (0.2, 5.0, 3.3), (3.2, 0, 1.65), wood_pan, bed_grp, bevel=0)
    _box("BedCeiling", (6.6, 5.0, 0.2), (0, 0, 3.35), mat_solid("BedCeil", "#f2ebe0"), bed_grp, bevel=0)
    # Warm Interior Lamp + Fairy String Lights (`Fog Glow`)
    lt_b = bpy.data.lights.new("BedWarmLight", "POINT"); lt_b.energy = 320; lt_b.color = (1.0, 0.88, 0.72)
    lo_b = bpy.data.objects.new("BedWarmLight", lt_b); bpy.context.collection.objects.link(lo_b)
    lo_b.location = (0, 0, 2.8); lo_b.parent = bed_grp
    m_bulb = mat_pbr("FairyBulb", "#ffdf88", emission=4.6)
    for bi in range(11):
        bx = -2.8 + bi * 0.56
        bz = 2.82 - 0.16 * math.sin(bi * 0.6)
        _sphere(f"Fairy_{bi}", 0.045, (bx, 2.24, bz), m_bulb, parent=bed_grp)
    # Wooden Sitting Chair facing -Y window (`(0, -1.35, 0)` local = `(0, 9.75, 6.1)` world!)
    _box("LucyChairSeat", (0.76, 0.74, 0.10), (0, -1.35, 0.58), wood_pan, bed_grp, bevel=0.02)
    _box("LucyChairBack", (0.76, 0.10, 1.15), (0, -0.98, 1.15), wood_pan, bed_grp, bevel=0.02)
    for lx, ly in [(-0.32, -1.66), (0.32, -1.66), (-0.32, -1.04), (0.32, -1.04)]:
        _box(f"CLeg_{lx}_{ly}", (0.08, 0.08, 0.56), (lx, ly, 0.28), wood_pan, bed_grp, bevel=0.01)
    # Cozy Bed + Bookshelf
    _box("BedMattress", (2.1, 1.4, 0.42), (-1.9, 1.3, 0.42), mat_solid("MatW", "#f4f2ec"), bed_grp, bevel=0.05)
    _box("BedBlanket",  (1.5, 1.44, 0.46), (-2.2, 1.3, 0.44), mat_solid("BlB", "#5c8ec8"), bed_grp, bevel=0.06)
    _box("BookShelf",   (1.8, 0.50, 1.75), (2.1, 2.05, 0.88), wood_pan, bed_grp, bevel=0.02)
    for shz in (0.45, 0.98, 1.45):
        for bi, bc in enumerate(["#e05848", "#4888d8", "#e8b838", "#48a868"]):
            _box(f"Bk_{shz}_{bi}", (0.18, 0.34, 0.32), (1.5 + bi * 0.24, 2.00, shz), mat_solid(f"BkM_{bc}", bc), bed_grp, bevel=0.01)

    # Flanking Houses w/ pitched roofs, windows + 360-Degree Town Perimeter Border
    for bx, col_h in [(-9.5, "#6488b4"), (9.5, "#d8a45c"), (-9.5, "#c47464"), (9.5, "#8ca4b8"), (-18.0, "#b87860"), (18.0, "#7c94b4")]:
        side_y = 9.0 if col_h not in ("#c47464", "#8ca4b8") else -9.0
        _box(f"House_{bx}_{side_y}", (7.5, 5.2, 6.2), (bx, side_y, 3.1), mat_solid(f"HM_{bx}_{side_y}", col_h), root, bevel=0.05)
        _box(f"Roof_{bx}_{side_y}",  (7.9, 5.6, 0.6), (bx, side_y, 6.3), mat_solid("RoofSlate", "#383e4a"), root, bevel=0.06)
        w_y = side_y - 2.62 if side_y > 0 else side_y + 2.62
        for wx_o in (-1.8, 1.8):
            _box(f"HW_{bx}_{side_y}_{wx_o}", (1.3, 0.12, 1.4), (bx + wx_o, w_y, 4.2), trim_wht, root, bevel=0.01)
            _box(f"HG_{bx}_{side_y}_{wx_o}", (1.05, 0.14, 1.15), (bx + wx_o, w_y, 4.2), win_dark_glass, root, bevel=0.0)
    # Far Street Skyline Blocks + Distant Hills enclosing East, West, North, South borders
    border_col = mat_solid("BorderTownHill", "#4a6248" if not rain else "#384654", roughness=0.88)
    bldg_far_m = mat_solid("BorderFarBldg", "#5e6878" if not rain else "#3e4654", roughness=0.78)
    for bxi in (-28.0, -22.0, 22.0, 28.0):
        _box(f"EndBlockN_{bxi}", (6.5, 6.0, 7.5), (bxi, 9.5, 3.75), bldg_far_m, root, bevel=0.04)
        _box(f"EndBlockS_{bxi}", (6.5, 6.0, 6.8), (bxi, -9.5, 3.4), bldg_far_m, root, bevel=0.04)
    for end_x in (-32.0, 32.0):
        _box(f"StreetEndWall_{end_x}", (4.0, 28.0, 7.0), (end_x, 0, 3.5), bldg_far_m, root, bevel=0.04)
    for hi in range(18):
        ang = hi * (2.0 * math.pi / 18.0)
        _cyl(f"TownBorderHill_{hi}", 20.0, 4.0, 18.0, (math.cos(ang) * 78.0, math.sin(ang) * 65.0, 7.0), border_col, root, segs=7)
    # Striped Blue/White CAFE on South Side (`X=-1.5, Y=-9.0`)
    _box("CafeWall", (7.6, 5.2, 5.8), (-1.5, -9.0, 2.9), mat_solid("CafeBlue", "#6ea4d4"), root, bevel=0.04)
    _box("CafeWin", (4.2, 0.14, 2.2), (-1.5, -6.4, 2.0), win_glass, root, bevel=0.02)
    for ai in range(9):
        _box(f"Awning_{ai}", (0.58, 1.4, 0.16), (-3.8 + ai * 0.58, -5.8, 3.45),
             mat_solid(f"AwM_{ai%2}", "#2460b4" if ai % 2 == 0 else "#f6f7fa"), root, bevel=0.02, rot=(math.radians(24), 0, 0))
    _3d_text("CafeSign", "CAFE", (-1.5, -6.32, 4.15), trim_wht, root, size=0.58, rot=(math.radians(90), 0, math.radians(180)))

    # Yellow School Bus (`X=10.5, Y=-2.2` parked/driving facing -X!)
    bus = bpy.data.objects.new("YellowSchoolBus", None); bpy.context.collection.objects.link(bus); bus.parent = root
    bus.location = (10.5, -2.2, 0)
    m_bus = mat_solid("BusYellow", "#f0b422", roughness=0.25, coat=0.7)
    _box("BusBody", (6.2, 2.25, 2.45), (0, 0, 1.55), m_bus, bus, bevel=0.08)
    _box("BusStripe", (6.24, 2.28, 0.16), (0, 0, 1.15), mat_solid("BusBlk", "#1e2024"), bus, bevel=0)
    for wx in (-2.0, -0.8, 0.4, 1.6):
        _box(f"BusWin_{wx}", (0.85, 2.28, 0.78), (wx, 0, 2.05), win_glass, bus, bevel=0.02)
    for wx, wy in [(-2.0, -1.1), (-2.0, 1.1), (1.9, -1.1), (1.9, 1.1)]:
        _cyl(f"BusW_{wx}_{wy}", 0.44, 0.44, 0.28, (wx, wy, 0.44), mat_solid("Tire", "#15161a"), bus, rot=(math.radians(90), 0, 0))

    # Colorful Overhead Street Bunting Strings (`Z=6.0m`)
    bun_cols = ["#ff5252", "#ffca28", "#42a5f5", "#66bb6a", "#ab47bc"]
    for bi in range(14):
        bx = -8.5 + bi * 1.3
        by = -4.2 + (bi / 13.0) * 8.4
        _box(f"Bunting_{bi}", (0.34, 0.04, 0.42), (bx, by, 5.85), mat_solid(f"BunM_{bi%5}", bun_cols[bi % 5]), root, bevel=0.01, rot=(0, math.radians(15), math.radians(-30)))

    # 5. Rain Streaks & Suspended Hero Water Droplet (`rain=True`)
    if rain:
        drop_m = mat_pbr("RainGlass", "#d8f0ff", roughness=0.02, coat=1.0, transmission=0.95, ior=1.333)
        rng = random.Random(303)
        for ri in range(140):
            _cyl(f"RainDrop_{ri}", 0.012, 0.012, rng.uniform(0.24, 0.48),
                 (rng.uniform(-9, 9), rng.uniform(-6, 6), rng.uniform(0.5, 6.5)), drop_m, root, segs=8)
        for pi in range(6):
            _cyl(f"Puddle_{pi}", rng.uniform(0.9, 1.6), rng.uniform(0.9, 1.6), 0.015,
                 (rng.uniform(-7, 7), rng.uniform(-3.5, 3.5), 0.012), drop_m, root, segs=24)

    os.makedirs(STREET_DIR, exist_ok=True); os.makedirs(BED_DIR, exist_ok=True)
    tag = "rain" if rain else "sun"
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(STREET_DIR, f"story_street_{tag}.blend"))
    if mode == "sun" and not rain:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BED_DIR, "upstairs_bedroom.blend"))

    cd = bpy.data.cameras.new("SCamD"); cd.lens = 24
    co = bpy.data.objects.new("SCam", cd); bpy.context.collection.objects.link(co)
    # Place street camera squarely on the open road (-5.2, -3.6, 2.2) looking cleanly across toward the 3-story building!
    co.location = (-5.2, -3.6, 2.2); co.rotation_euler = (Vector((0.2, 8.5, 4.6)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.filepath = os.path.join(STREET_DIR, f"story_street_{tag}_preview.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_story_street_and_bedroom(mode="rain", rain=True)
    build_story_street_and_bedroom(mode="sun",  rain=False)
    print("STAGE2_ADDON_STREET_BEDROOM_OK")
