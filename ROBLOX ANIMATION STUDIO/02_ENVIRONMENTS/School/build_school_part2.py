"""Builds and saves Principal's Office and Rooftop environments for Riverside High School (`02_ENVIRONMENTS/School/`).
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
    mat_chain_link, build_school_crest, build_school_banner, build_park_bench,
    build_potted_plant, build_classroom_door, build_modular_window, build_bookshelf,
    setup_school_scene, apply_arch_edge_splits
)


def _render_part2(scene, loc, target, out_path, lens=25):
    apply_arch_edge_splits()
    _cam_render(scene, loc, target, out_path, lens=lens)


from build_school_part1 import _cam_render, _add_3d_sign


# ==================== 4. PRINCIPAL'S OFFICE (8.6m x 7.2m x 4.4m) ====================
def build_and_render_principal_office():
    scene = setup_school_scene(samples=60, sun_elev=20.0, sun_az=68.0, sky_strength=0.75)
    root = bpy.data.objects.new("School_Principal_Office", None); bpy.context.collection.objects.link(root)

    walnut_m = mat_wood_grain("PrO_Walnut", "#3a2112", "#5e3820", roughness=0.34)
    wall_m = mat_solid("PrO_Wall", "#dfd5c3", roughness=0.72)
    carpet_m = mat_cotton_weave("PrO_Carpet", "#5d6068", "#484a52", bump_str=0.14)
    rug_m = mat_cotton_weave("PrO_Rug", "#7a7e88", "#656972", bump_str=0.12)
    leather_m = mat_solid("PrO_LeatherBlk", "#18191f", roughness=0.35, coat=0.25)
    fab_m = mat_cotton_weave("PrO_BeigeFab", "#b8aa98", "#9e907e", bump_str=0.12)
    gold_m = mat_metal("PrO_Brass", "#deb452", roughness=0.22)
    ceil_m = mat_glossy_floor_tiles("PrO_Ceil", "#eef0f4", "#e6e8ed", "#c4c8d0", scale=1.4, rough=0.65)
    led_m = mat_emissive("PrO_LED", "#fff5e4", strength=5.5)
    sconce_m = mat_emissive("PrO_Sconce", "#ffd288", strength=8.5)
    lamp_m = mat_emissive("PrO_BankerLamp", "#ffe08a", strength=7.5)

    W, D, H = 8.6, 7.2, 4.4
    _box("Floor", (W, D, 0.2), (0, 0, -0.1), carpet_m, root, bevel=0)
    _box("CenterRug", (5.8, 4.8, 0.03), (0, 0.2, 0.015), rug_m, root, bevel=0.01)
    _box("Ceiling", (W, D, 0.2), (0, 0, H + 0.1), ceil_m, root, bevel=0)
    for ly in (-1.5, 1.5):
        _box(f"LED_{ly}", (2.2, 1.1, 0.04), (0, ly, H - 0.01), led_m, root, bevel=0)
        lt = bpy.data.lights.new(f"OffL_{ly}", "AREA"); lt.energy = 110; lt.size = 1.8; lt.color = (1.0, 0.94, 0.86)
        lo = bpy.data.objects.new(f"OffL_{ly}", lt); bpy.context.collection.objects.link(lo)
        lo.location = (0, ly, H - 0.12); lo.parent = root

    # Walnut Back Feature Wall (`y = +3.6`), Right Wall (`x = +4.3`) w/ Entry Door & Certificates, Back Wall (`y = -3.6`)
    _box("FrontWalnut", (W, 0.35, H), (0, D * 0.5, H * 0.5), walnut_m, root, bevel=0)
    _box("FeatureInset", (3.2, 0.12, 3.8), (0, D * 0.5 - 0.18, 2.0), walnut_m, root, bevel=0.02)
    _box("BackWall", (W, 0.35, H), (0, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("RWall", (0.35, D, H), (W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("RWain", (0.38, D, 1.35), (W * 0.5, 0, 0.675), walnut_m, root, bevel=0.01)
    build_classroom_door("OffDoor", (W * 0.5 - 0.16, -1.8, 0.0), root, rot=(0, 0, math.radians(90)))

    # Left Window Wall (`x = -4.3`) + Walnut Credenza Cabinet + Potted Plants!
    for wy in (-3.6, 3.6):
        _box(f"LCol_{wy}", (0.35, 1.6, H), (-W * 0.5, wy, H * 0.5), walnut_m, root, bevel=0)
    _box("LBot", (0.35, D, 1.45), (-W * 0.5, 0, 0.725), walnut_m, root, bevel=0)
    _box("LTop", (0.35, D, 0.75), (-W * 0.5, 0, H - 0.375), wall_m, root, bevel=0)
    build_modular_window("OffWin", 5.2, 2.2, (-W * 0.5, 0.0, 2.55), root, rot=(0, 0, math.radians(90)), blinds=True)
    _box("Credenza", (0.80, 4.6, 1.20), (-W * 0.5 + 0.52, 0.0, 0.60), walnut_m, root, bevel=0.02)
    build_potted_plant("CredPlant1", (-W * 0.5 + 0.52, -1.6, 1.20), scale=0.80, parent=root)
    build_potted_plant("CredPlant2", (-W * 0.5 + 0.52,  1.8, 1.20), scale=0.95, parent=root)

    # School Crest, Gold Lettering, Twin Brass Wall Sconces, Built-in Bookshelves & Gold Trophies!
    build_school_crest("OffCrest", (0, D * 0.5 - 0.25, 3.25), scale=1.05, parent=root)
    _add_3d_sign("OffTitle", "RIVERSIDE\nHIGH SCHOOL", (0, D * 0.5 - 0.25, 2.35), gold_m, root, size=0.34)
    for sx in (-1.35, 1.35):
        _box(f"SconceF_{sx}", (0.14, 0.14, 0.36), (sx, D * 0.5 - 0.26, 2.65), sconce_m, root, bevel=0.03)
        pt = bpy.data.lights.new(f"SconceL_{sx}", "POINT"); pt.energy = 140; pt.color = (1.0, 0.76, 0.42)
        po = bpy.data.objects.new(f"SconceL_{sx}", pt); bpy.context.collection.objects.link(po)
        po.location = (sx, D * 0.5 - 0.42, 2.65); po.parent = root
    for sx in (-2.75, 2.75):
        build_bookshelf(f"OffShelf_{sx}", 1.9, 3.8, 0.55, (sx, D * 0.5 - 0.45, 0.0), walnut_m, root)
        _cyl(f"TrophyBase_{sx}", 0.10, 0.14, 0.25, (sx - 0.2, D * 0.5 - 0.40, 3.18), gold_m, root, subsurf=0)
        _cyl(f"TrophyCup_{sx}", 0.14, 0.06, 0.22, (sx - 0.2, D * 0.5 - 0.40, 3.38), gold_m, root, subsurf=0)
    # Corner Standing Maroon Banner (`clearly forward of shelf!`) + Framed Certificates on Right Wall
    _cyl("FlagPole", 0.035, 0.035, 3.2, (3.85, D * 0.5 - 0.95, 1.6), gold_m, root, subsurf=0)
    build_school_banner("OffFlag", (3.85, D * 0.5 - 0.95, 2.2), scale=0.82, parent=root, rot=(0, 0, math.radians(-30)))
    for cy in (-0.4, 0.7, 1.8):
        _box(f"CertFrame_{cy}", (0.04, 0.75, 0.92), (W * 0.5 - 0.20, cy, 2.55), gold_m, root, bevel=0.01)
        _box(f"CertMat_{cy}", (0.05, 0.62, 0.78), (W * 0.5 - 0.21, cy, 2.55), mat_solid(f"CM_{cy}", "#f4eee0"), root, bevel=0)

    # Executive Walnut Desk + Laptop + Gold Banker's Lamp + Leather Chair + 2 Beige Visitor Armchairs + Coffee Table!
    _box("ExecDeskTop", (2.8, 1.35, 0.10), (0, 1.25, 1.12), walnut_m, root, bevel=0.025)
    _box("ExecDeskBody", (2.6, 1.15, 1.08), (0, 1.25, 0.54), walnut_m, root, bevel=0.025)
    _box("DeskLaptopB", (0.48, 0.34, 0.03), (0.35, 1.15, 1.19), leather_m, root, bevel=0.005)
    _box("DeskLaptopS", (0.48, 0.03, 0.32), (0.35, 1.30, 1.34), leather_m, root, bevel=0.005, rot=(math.radians(-18), 0, 0))
    _box("NamePlate", (0.42, 0.10, 0.10), (0, 0.72, 1.22), gold_m, root, bevel=0.01)
    # Banker's Lamp (`-0.85, 1.20`)
    _cyl("LampBase", 0.14, 0.10, 0.06, (-0.95, 1.15, 1.20), gold_m, root, subsurf=0)
    _cyl("LampStem", 0.025, 0.025, 0.42, (-0.95, 1.15, 1.42), gold_m, root, subsurf=0)
    _box("LampShade", (0.36, 0.22, 0.14), (-0.95, 1.15, 1.62), lamp_m, root, bevel=0.04)
    # Black Leather Executive Chair
    _box("ExChairSeat", (0.88, 0.80, 0.16), (0, 2.30, 0.74), leather_m, root, bevel=0.05)
    _box("ExChairBack", (0.84, 0.18, 1.10), (0, 2.66, 1.32), leather_m, root, bevel=0.06, rot=(math.radians(-6), 0, 0))
    # Visitor Armchairs + Round Coffee Table
    for sx in (-1, 1):
        ac = bpy.data.objects.new(f"VisChair_{sx}", None); bpy.context.collection.objects.link(ac)
        ac.location = (sx * 1.45, -0.55, 0.0); ac.rotation_euler = (0, 0, math.radians(26 * sx)); ac.parent = root
        _box(f"VCSeat_{sx}", (1.10, 0.98, 0.35), (0, 0, 0.56), fab_m, ac, bevel=0.06)
        _box(f"VCBack_{sx}", (1.10, 0.24, 0.75), (0, -0.40, 0.95), fab_m, ac, bevel=0.06)
        for ax in (-0.48, 0.48):
            _box(f"VCArm_{sx}_{ax}", (0.20, 0.92, 0.52), (ax, 0, 0.76), fab_m, ac, bevel=0.05)
    _cyl("CoffeeTop", 0.68, 0.68, 0.08, (0, -0.65, 0.66), walnut_m, root, bevel=0.02)
    _cyl("CoffeePed", 0.12, 0.28, 0.62, (0, -0.65, 0.31), walnut_m, root, subsurf=0)
    build_potted_plant("CoffeePlant", (0, -0.65, 0.70), scale=0.45, parent=root)

    out_dir = os.path.join(SCH_DIR, "Principal_Office")
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "school_principal_office.blend"))
    _render_part2(scene, (0.2, -3.2, 2.0), (0.0, 2.4, 1.5), os.path.join(out_dir, "principal_office_angle01.png"), lens=25)
    _render_part2(scene, (3.2, 2.4, 2.2), (-1.4, -0.2, 1.1), os.path.join(out_dir, "principal_office_angle02.png"), lens=26)
    print("FINISHED: school_principal_office")


# ==================== 5. SCHOOL ROOFTOP (24m x 14m Sunset Terrace) ====================
def build_and_render_rooftop():
    scene = setup_school_scene(samples=52, sun_elev=4.5, sun_az=-18.0, sky_strength=0.65)
    root = bpy.data.objects.new("School_Rooftop", None); bpy.context.collection.objects.link(root)

    conc_m = mat_glossy_floor_tiles("Rf_Concrete", "#9a9690", "#8e8a84", "#68645e", scale=0.9, rough=0.52)
    wall_m = mat_limestone("Rf_Parapet", "#b8b0a4", "#a69e92")
    brick_m = mat_red_brick("Rf_Brick")
    fence_m = mat_chain_link("Rf_ChainLink")
    steel_m = mat_metal("Rf_Galv", "#6e7480", roughness=0.35)
    dark_m = mat_solid("Rf_Dark", "#22242a", roughness=0.45)
    oak_m = mat_wood_grain("Rf_Oak", "#7a4c28", "#b37b48", roughness=0.42)
    bush_m = mat_solid("Rf_Bush", "#386028", roughness=0.72, sss=0.20)
    bulb_m = mat_emissive("Rf_OrangeGlow", "#ffb858", strength=8.5)
    city_m = mat_solid("Rf_City", "#2b3042", roughness=0.85)
    city_lit = mat_emissive("Rf_CityLit", "#ffd68a", strength=2.2)

    W, D = 24.0, 14.0
    _box("Deck", (W, D, 0.4), (0, 0, -0.2), conc_m, root, bevel=0)
    # Low Concrete Perimeter Parapet Wall (`h=0.65m`)
    _box("ParN", (W, 0.45, 0.70), (0, D * 0.5, 0.35), wall_m, root, bevel=0.02)
    _box("ParS", (W, 0.45, 0.70), (0, -D * 0.5, 0.35), wall_m, root, bevel=0.02)
    _box("ParW", (0.45, D, 0.70), (-W * 0.5, 0, 0.35), wall_m, root, bevel=0.02)
    _box("ParE", (0.45, D, 0.70), ( W * 0.5, 0, 0.35), wall_m, root, bevel=0.02)

    # Chain-Link Fence (`z=0.70..3.10m`) around North (`+Y`), East (`+X`), West (`-X`)!
    for fx in range(-12, 13, 3):
        _cyl(f"FPostN_{fx}", 0.05, 0.05, 2.5, (fx, D * 0.5, 1.90), steel_m, root, subsurf=0)
    _cyl("FRailNTop", 0.04, 0.04, W, (0, D * 0.5, 3.10), steel_m, root, rot=(0, math.radians(90), 0), subsurf=0)
    _box("FMeshN", (W, 0.02, 2.35), (0, D * 0.5, 1.90), fence_m, root, bevel=0)
    for sx in (-W * 0.5, W * 0.5):
        for fy in range(-6, 8, 3):
            _cyl(f"FPostS_{sx}_{fy}", 0.05, 0.05, 2.5, (sx, fy, 1.90), steel_m, root, subsurf=0)
        _cyl(f"FRailSTop_{sx}", 0.04, 0.04, D, (sx, 0, 3.10), steel_m, root, rot=(math.radians(90), 0, 0), subsurf=0)
        _box(f"FMeshS_{sx}", (0.02, D, 2.35), (sx, 0, 1.90), fence_m, root, bevel=0)

    # Red-Brick Stairwell Access Building (`x = -10.5..-4.5, y = 2.0..6.5`) + Door + Warm Sconce + Ladder + HVAC + CCTV + Trash Bin!
    _box("StairBldg", (5.8, 4.6, 4.2), (-7.8, 4.0, 2.1), brick_m, root, bevel=0.03)
    _box("StairCap", (6.1, 4.9, 0.25), (-7.8, 4.0, 4.3), wall_m, root, bevel=0.02)
    _box("HVAC", (2.6, 1.8, 1.0), (-7.8, 4.2, 4.9), dark_m, root, bevel=0.03)
    # Dark steel exit door on front (`y = 1.7`) + ROOFTOP sign + glowing bulkhead sconce!
    _box("ExitDoor", (1.65, 0.14, 3.10), (-7.4, 1.70, 1.55), dark_m, root, bevel=0.02)
    _box("DoorGlass", (0.45, 0.16, 0.90), (-7.4, 1.70, 2.15), mat_solid("DrGls", "#9cb4c8", roughness=0.1), root, bevel=0)
    _box("WallLight", (0.62, 0.16, 0.26), (-7.4, 1.65, 3.45), bulb_m, root, bevel=0.03)
    pt = bpy.data.lights.new("RfDoorL", "POINT"); pt.energy = 260; pt.color = (1.0, 0.72, 0.36)
    po = bpy.data.objects.new("RfDoorL", pt); bpy.context.collection.objects.link(po)
    po.location = (-7.4, 1.35, 3.45); po.parent = root
    _box("SignPlaque", (0.95, 0.08, 0.36), (-5.8, 1.68, 2.45), mat_solid("SgW", "#e8e6e0"), root, bevel=0.01)
    _add_3d_sign("SignTxt", "ROOFTOP", (-5.8, 1.62, 2.45), dark_m, root, size=0.18)
    _box("TrashBin", (0.75, 0.75, 1.15), (-5.6, 1.25, 0.58), dark_m, root, bevel=0.04)
    # Vertical steel ladder + CCTV
    for lx in (-4.82, -4.42):
        _cyl(f"LadR_{lx}", 0.03, 0.03, 4.4, (lx, 1.55, 2.2), steel_m, root, subsurf=0)
    for rz in range(1, 9):
        _cyl(f"LadStep_{rz}", 0.02, 0.02, 0.44, (-4.62, 1.55, rz * 0.48), steel_m, root, rot=(0, math.radians(90), 0), subsurf=0)
    _box("CCTV", (0.20, 0.38, 0.16), (-5.2, 1.45, 3.75), mat_solid("CamW", "#e2e4ea"), root, bevel=0.03, rot=(math.radians(-22), 0, math.radians(-30)))

    # 2 Wooden Picnic Tables (`with Notebooks + Backpack props!`) + Park Benches + Planters + Lamp Banners
    for tx, ty in [(2.5, 0.5), (3.0, -4.0)]:
        pg = bpy.data.objects.new(f"Picnic_{tx}_{ty}", None); bpy.context.collection.objects.link(pg)
        pg.location = (tx, ty, 0); pg.parent = root
        _box(f"PTTop_{tx}", (3.0, 1.25, 0.10), (0, 0, 1.05), oak_m, pg, bevel=0.02)
        for sy in (-0.98, 0.98):
            _box(f"PTBench_{tx}_{sy}", (3.0, 0.45, 0.09), (0, sy, 0.64), oak_m, pg, bevel=0.02)
        for sx in (-1.05, 1.05):
            _box(f"PTLeg_{tx}_{sx}", (0.10, 2.2, 0.10), (sx, 0, 0.60), dark_m, pg, bevel=0.01)
            _box(f"PTPost_{tx}_{sx}", (0.10, 0.10, 1.05), (sx, 0, 0.525), dark_m, pg, bevel=0.01)
    # Stacked Notebooks & Backpack on Hero Picnic Table (`2.5, 0.5`)
    _box("TableBook1", (0.45, 0.34, 0.06), (2.2, 0.45, 1.13), mat_solid("BkBlu", "#284c82"), root, bevel=0.008)
    _box("TablePack", (0.45, 0.32, 0.52), (3.2, 0.55, 1.36), mat_solid("PkBlk", "#242834"), root, bevel=0.06)

    for px, py in [(-3.8, 5.8), (8.5, 5.8), (10.5, -2.0)]:
        _box(f"RfPlanter_{px}_{py}", (2.0, 0.95, 0.62), (px, py, 0.31), wall_m, root, bevel=0.03)
        _box(f"RfBush_{px}_{py}", (1.8, 0.78, 0.52), (px, py, 0.78), bush_m, root, bevel=0.16, subsurf=1)
    for bx, by, rz in [(-1.0, 5.9, 180), (6.0, 5.9, 180), (10.8, 1.5, -90)]:
        build_park_bench(f"RfBench_{bx}_{by}", (bx, by, 0), root, rot=(0, 0, math.radians(rz)))
    for lx in (-1.5, 7.5):
        _cyl(f"RfPole_{lx}", 0.08, 0.06, 4.6, (lx, 6.4, 2.3), dark_m, root, subsurf=0)
        _box(f"RfLamp_{lx}", (0.34, 0.34, 0.42), (lx, 6.4, 4.8), bulb_m, root, bevel=0.04)
        build_school_banner(f"RfBanner_{lx}", (lx, 6.2, 3.2), scale=0.80, parent=root)

    # Stylized Distant City Skyline Silhouette (`beyond north chain-link fence y = +22..+44`)
    for ci, (cx, cy, cw, ch) in enumerate([(-24, 34, 6, 16), (-14, 38, 8, 22), (-4, 36, 7, 14), (7, 40, 9, 26), (18, 35, 7, 18), (28, 39, 8, 20)]):
        _box(f"CityB_{ci}", (cw, 6, ch), (cx, cy, ch * 0.5 - 6.0), city_m, root, bevel=0.1)
        _box(f"CityWin_{ci}", (cw * 0.6, 0.2, 0.35), (cx, cy - 3.05, ch * 0.45 - 3.0), city_lit, root, bevel=0)

    out_dir = os.path.join(SCH_DIR, "Rooftop")
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "school_rooftop.blend"))
    _render_part2(scene, (-10.5, -5.2, 2.6), (3.5, 4.5, 1.5), os.path.join(out_dir, "rooftop_angle01.png"), lens=24)
    _render_part2(scene, (9.5, -5.8, 2.8), (-6.0, 3.5, 2.0), os.path.join(out_dir, "rooftop_angle02.png"), lens=26)
    print("FINISHED: school_rooftop")


if __name__ == "__main__":
    build_and_render_principal_office()
    build_and_render_rooftop()
