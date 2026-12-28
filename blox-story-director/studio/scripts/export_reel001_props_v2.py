"""Builds and normalizes Reel 001 V2 custom props & sets in `three_studio/public/v2/`:
1. `v2/props/umbrella_real.glb` & `umbrella_elegant.glb` (`normalized from user's Sketchfab downloads -> handle at origin, +Z up, ~1.08m diameter`).
2. `v2/props/bus_interior_v2.glb` (`see-through yellow school bus cabin w/ transparent windows, vinyl seats, black aisle, yellow grab pole`).
3. `v2/town/hero_apartment_v2.glb` (`3-story brick apartment for Master Town w/ ground candy-jar café window, 2nd floor flower boxes, 3rd floor cozy fairy-lit bedroom + articulated Curtain_L / Curtain_R + bed, desk, bookshelf, armchair + removable scarf/beanie/marker`).
4. `v2/props/beach_extras_v2.glb` (`Sailboat_A`, `Sailboat_B`, `BeachUmbrella`, `BenchRedScarf`, `PartyBunting`).
5. `v2/town/classroom_real.glb` (`clean normalized Sketchfab classroom with chalkboard, apple prop, and camera-clear walls`).
"""
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
ASSETS_BUILDINGS = os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/_ASSETS/03_Sketchfab_Models/Buildings_Sets")
OUT_PROPS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/props")
OUT_TOWN  = os.path.join(ROOT_STUDIO, "three_studio/public/v2/town")

MC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character")
if MC_DIR not in sys.path:
    sys.path.insert(0, MC_DIR)
from build_main_char import _hex, mat_solid, _box, _cyl, _sphere


def _bounds_world(objs):
    pts = []
    for o in objs:
        if o.type == "MESH":
            for v in o.bound_box:
                pts.append(o.matrix_world @ Vector(v))
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def normalize_umbrella(src_name, dst_name, target_height=1.08, neutral_hex="#f2f4f8"):
    os.makedirs(OUT_PROPS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS_BUILDINGS, src_name))
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    mn, mx = _bounds_world(meshes)
    cur_h = max(0.001, mx.z - mn.z)
    scale = target_height / cur_h
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5

    root = bpy.data.objects.new("UmbRoot", None)
    bpy.context.collection.objects.link(root)
    for o in bpy.data.objects:
        if o != root and o.parent is None:
            o.parent = root
    bpy.context.view_layer.update()
    root.scale = (scale, scale, scale)
    root.location = (-cx * scale, -cy * scale, -mn.z * scale)
    bpy.context.view_layer.update()

    # Make single material tint-ready neutral white/silver so Three.js can color red/blue/yellow umbrellas cleanly!
    mat = mat_solid("UmbNeutral", neutral_hex, roughness=0.42, coat=0.1)
    for m in meshes:
        if len(m.data.materials) <= 1:
            m.data.materials.clear()
            m.data.materials.append(mat)

    out_path = os.path.join(OUT_PROPS, dst_name)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"UMB OK: {dst_name} ({os.path.getsize(out_path)//1024} KB)")


def build_bus_interior():
    """See-through Yellow School Bus Cabin Interior (`open clear windows looking out onto sunset Master Town!`)."""
    os.makedirs(OUT_PROPS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    m_yellow = mat_solid("BusYellow", "#eab426", roughness=0.34, coat=0.35)
    m_trim   = mat_solid("BusTrim", "#242830", roughness=0.48)
    m_floor  = mat_solid("BusFloor", "#1d2026", roughness=0.72)
    m_seat   = mat_solid("BusSeat", "#2f6b4f", roughness=0.68)
    m_pole   = mat_solid("BusPole", "#f4c22e", roughness=0.22, coat=0.6)
    m_ceil   = mat_solid("BusCeil", "#e2dfd6", roughness=0.65)
    m_glass  = mat_solid("BusClearGlass", "#dff2ff", roughness=0.04, coat=0.9)
    bsdf = m_glass.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Alpha"].default_value = 0.14
    m_glass.blend_method = "BLEND" if hasattr(m_glass, "blend_method") else "OPAQUE"

    root = bpy.data.objects.new("BusInteriorV2", None)
    bpy.context.collection.objects.link(root)

    # Length along X (-4.8 .. +4.8), width Y (-1.35 .. +1.35), floor Z=0.62, roof Z=2.92 (Blender Z-up)
    _box("BusFloorBase", (9.6, 2.7, 0.12), (0, 0, 0.58), m_floor, root, bevel=0.02)
    _box("BusChassisUnder", (9.8, 2.5, 0.45), (0, 0, 0.30), m_trim, root, bevel=0.04)
    _box("BusRoofTop", (9.6, 2.72, 0.14), (0, 0, 2.90), m_yellow, root, bevel=0.04)
    _box("BusCeilLiner", (9.2, 2.52, 0.05), (0, 0, 2.81), m_ceil, root, bevel=0.01)

    # Lower side walls (below windows Z=0.60..1.42) — leave WIDE OPEN passenger doorway (`X=-4.0..-2.4`) on front/sidewalk wall (+Y_bl / +Z_3js)!
    for sy in (-1.31, 1.31):
        if sy > 0:
            # Far wall solid
            _box(f"BusLowerWall_{sy}", (9.6, 0.10, 0.86), (0, sy, 1.03), m_yellow, root, bevel=0.02)
            _box(f"BusStripeExt_{sy}", (9.64, 0.03, 0.12), (0, sy + 0.05, 1.35), m_trim, root, bevel=0.005)
        else:
            # Sidewalk entrance wall (Blender -Y -> Three.js +Z!): open doorway gap X=-4.0..-2.4 with 2 recessed black steps!
            _box("BusLowerWall_DoorL", (0.75, 0.10, 0.86), (-4.42, sy, 1.03), m_yellow, root, bevel=0.02)
            _box("BusLowerWall_DoorR", (7.15, 0.10, 0.86), (1.22, sy, 1.03), m_yellow, root, bevel=0.02)
            _box("BusStripeExt_DoorR", (7.18, 0.03, 0.12), (1.22, sy - 0.05, 1.35), m_trim, root, bevel=0.005)
            _box("BusStep1", (1.55, 0.42, 0.12), (-3.20, sy + 0.12, 0.24), m_floor, root)
            _box("BusStep2", (1.55, 0.42, 0.12), (-3.20, sy + 0.32, 0.44), m_floor, root)

        _box(f"BusUpperHeader_{sy}", (9.6, 0.10, 0.32), (0, sy, 2.66), m_yellow, root, bevel=0.02)
        # Window vertical pillars every 1.4m leaving WIDE clear viewing panes!
        for wx in [-4.5, -3.9, -2.3, -1.7, -0.3, 1.1, 2.5, 3.9]:
            _box(f"BusPillar_{sy}_{wx}", (0.16, 0.10, 1.08), (wx, sy, 1.98), m_yellow, root, bevel=0.015)
        # Single very thin translucent glass sheet (stopping clear of doorway on -Y sidewalk side!)
        if sy > 0:
            _box(f"BusWinGlass_{sy}", (8.8, 0.018, 1.04), (-0.3, sy, 1.98), m_glass, root, bevel=0.0)
        else:
            _box(f"BusWinGlass_{sy}", (6.8, 0.018, 1.04), (1.2, sy, 1.98), m_glass, root, bevel=0.0)

    for sx in (-4.75, 4.75):
        _box(f"BusEndWall_{sx}", (0.12, 2.64, 2.24), (sx, 0, 1.74), m_yellow, root, bevel=0.03)

    # Rows of school bus bench seats (`left & right sides leaving center aisle`)
    for ix, sx in enumerate([-3.6, -2.2, -0.8, 0.6, 2.0, 3.4]):
        for sy, side in [(-0.78, "R"), (0.78, "L")]:
            _box(f"SeatCush_{ix}_{side}", (0.58, 0.96, 0.14), (sx, sy, 1.04), m_seat, root, bevel=0.03)
            _box(f"SeatBack_{ix}_{side}", (0.14, 0.96, 0.86), (sx + 0.24, sy, 1.48), m_seat, root, bevel=0.03)
            _box(f"SeatLeg_{ix}_{side}", (0.08, 0.08, 0.40), (sx, sy, 0.80), m_trim, root, bevel=0.01)

    # Iconic Yellow Vertical Grab Poles (`matches ref 00:43-00:44!`)
    for px, py in [(-1.45, -0.36), (0.05, 0.36), (1.35, -0.36)]:
        _cyl(f"GrabPole_{px}", 0.028, 0.028, 2.20, (px, py, 1.72), m_pole, root, segs=16)

    out_path = os.path.join(OUT_PROPS, "bus_interior_v2.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"BUS V2 OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def build_hero_apartment():
    """3-Story Terracotta Brick Apartment (`Hero lot in Master Town`) + Interactive Fairy-Lit 3rd-Floor Bedroom & Ground Candy Café!"""
    os.makedirs(OUT_TOWN, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    m_brick  = mat_solid("AptBrick", "#b56a46", roughness=0.78)
    m_trim   = mat_solid("AptWhiteTrim", "#f2eee6", roughness=0.52)
    m_cornice= mat_solid("AptCornice", "#7b7876", roughness=0.70)
    m_glass  = mat_solid("AptGlass", "#cfe6f5", roughness=0.06, coat=0.9)
    m_glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.16
    m_dark_w = mat_solid("AptWindowDark", "#252b34", roughness=0.25)
    m_wood   = mat_solid("BedroomWood", "#b87a4b", roughness=0.62)
    m_floor  = mat_solid("BedroomFloor", "#a66c40", roughness=0.58)
    m_curt   = mat_solid("OrangeCurtain", "#eb5022", roughness=0.62)
    m_hem    = mat_solid("CurtainHem", "#f6f2ea", roughness=0.68)
    m_bed_b  = mat_solid("BedBlanket", "#64a4d8", roughness=0.70)
    m_pillow = mat_solid("BedPillow", "#f6f4ee", roughness=0.72)
    m_chair  = mat_solid("ChairTeal", "#1d7a88", roughness=0.60)
    m_ch_w   = mat_solid("ChairWood", "#7c4c2a", roughness=0.55)
    m_scarf  = mat_solid("EmptyBlueScarf", "#5da6d8", roughness=0.68)
    m_beanie = mat_solid("EmptyYellowBeanie", "#f4ca46", roughness=0.65)
    m_pom    = mat_solid("EmptyPom", "#f6f2e8", roughness=0.80)
    m_marker = mat_solid("RedMarker", "#d62228", roughness=0.35)
    m_flower_box = mat_solid("FlowerBoxWood", "#5d3b24", roughness=0.68)
    m_fairy  = mat_solid("FairyWarm", "#ffd884", roughness=0.2)
    m_fairy.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1.0, 0.82, 0.42, 1.0)
    m_fairy.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 4.5

    root = bpy.data.objects.new("HeroApartmentV2", None)
    bpy.context.collection.objects.link(root)

    # Dimensions: Front facade lies on Blender Y = -3.8 (`faces Three.js -Z road`? Notice Blender +Y -> Three.js +Z! Wait: in Three.js GLB loader Y-up:
    # Blender (X, Y, Z) maps to Three.js (X, Z, -Y)! So Blender -Y maps to Three.js +Z facing road at Z=0!)
    # Let's keep building centered at X=0, front wall at Blender Y=-2.2 (`facing -Y = Three.js +Z toward road!`), depth Y=-2.2..+3.8!
    yf = -2.2
    # Main solid shell sides & back & floors (`leaving ground storefront window & 3rd floor Hero Window cleanly OPEN!`)
    _box("AptBackWall",  (9.2, 0.35, 11.2), (0, 3.8, 5.6), m_brick, root, bevel=0.02)
    _box("AptLeftWall",  (0.35, 6.2, 11.2), (-4.5, 0.8, 5.6), m_brick, root, bevel=0.02)
    _box("AptRightWall", (0.35, 6.2, 11.2), ( 4.5, 0.8, 5.6), m_brick, root, bevel=0.02)
    _box("AptRoofTop",   (9.6, 6.6, 0.55),  (0, 0.8, 11.25), m_cornice, root, bevel=0.04)

    # Floors inside (`Ground Z=0.02, Floor2 Z=3.4, Floor3 Bedroom Z=6.55`)
    _box("AptGroundFloor", (9.0, 6.0, 0.14), (0, 0.8, 0.04), m_floor, root)
    _box("AptFloor2",      (9.0, 6.0, 0.18), (0, 0.8, 3.40), m_floor, root)
    _box("AptFloor3Bed",   (9.0, 6.0, 0.20), (0, 0.8, 6.55), m_floor, root)

    # Front facade segments framing OPEN windows (`Front wall at yf=-2.2`)
    # Horizontal bands: Floor 1->2 band (Z=2.95..3.75), Floor 2->3 band (Z=6.15..6.95), Top header (Z=9.45..11.05)
    for nm, zc, h in [("Band12", 3.35, 0.82), ("Band23", 6.55, 0.82), ("BandTop", 10.25, 1.65)]:
        _box(f"AptFront_{nm}", (9.2, 0.34, h), (0, yf, zc), m_brick, root, bevel=0.02)
        _box(f"AptLedge_{nm}", (9.4, 0.44, 0.16), (0, yf - 0.06, zc - h * 0.48), m_trim, root, bevel=0.02)

    # Side brick piers per floor (`Floor 1: open center X=-2.4..+2.4; Floor 2: brick wall w/ 2 flower-box windows; Floor 3: open Hero Window X=-1.65..+1.65!`)
    _box("F1_PierL", (2.2, 0.34, 2.95), (-3.5, yf, 1.48), m_brick, root)
    _box("F1_PierR", (2.2, 0.34, 2.95), ( 3.5, yf, 1.48), m_brick, root)
    _box("F1_CafeBase", (4.8, 0.36, 0.90), (0, yf, 0.45), m_trim, root, bevel=0.02)
    _box("F1_CafeGlass", (4.7, 0.04, 2.02), (0, yf, 1.92), m_glass, root)

    # 2nd floor closed facade + two realistic paned flower-box windows
    _box("F2_FrontSolid", (9.2, 0.34, 2.40), (0, yf, 4.95), m_brick, root)
    for wx in (-2.2, 2.2):
        _box(f"F2_WinFrm_{wx}", (1.9, 0.14, 1.7), (wx, yf - 0.15, 5.05), m_trim, root, bevel=0.02)
        _box(f"F2_WinGl_{wx}",  (1.62, 0.08, 1.42), (wx, yf - 0.21, 5.05), m_dark_w, root)
        _box(f"F2_WinMullV_{wx}", (0.07, 0.06, 1.44), (wx, yf - 0.25, 5.05), m_trim, root)
        _box(f"F2_WinMullH_{wx}", (1.64, 0.06, 0.07), (wx, yf - 0.25, 5.05), m_trim, root)
        _box(f"F2_FlwBox_{wx}", (1.9, 0.34, 0.32), (wx, yf - 0.32, 4.08), m_flower_box, root, bevel=0.02)
        for fi, fcol in enumerate(["#ef6b9e", "#f4d248", "#88c45e", "#e87e54", "#b47be8"]):
            _sphere(f"F2_Blm_{wx}_{fi}", 0.14, (wx - 0.65 + fi * 0.32, yf - 0.34, 4.30),
                    mat_solid(f"Blm_{fi}", fcol, roughness=0.7), parent=root, subsurf=0)

    # 3rd floor Piers leaving WIDE open Hero Bedroom Window (`X = -1.70 .. +1.70`, `Z = 6.95 .. 9.45`)!
    _box("F3_PierL", (2.9, 0.34, 2.55), (-3.15, yf, 8.20), m_brick, root)
    _box("F3_PierR", (2.9, 0.34, 2.55), ( 3.15, yf, 8.20), m_brick, root)
    _box("HeroWinSill", (3.70, 0.56, 0.18), (0, yf - 0.10, 6.94), m_trim, root, bevel=0.02)
    _box("HeroWinTop",  (3.70, 0.50, 0.18), (0, yf - 0.08, 9.48), m_trim, root, bevel=0.02)
    for sx in (-1.78, 1.78):
        _box(f"HeroWinJamb_{sx}", (0.18, 0.44, 2.54), (sx, yf - 0.06, 8.21), m_trim, root, bevel=0.02)

    # ---- GROUND CANDY SHOP COUNTER + 5 CANDY JARS INSIDE WINDOW ----
    candy_grp = bpy.data.objects.new("CandyCounterGrp", None); bpy.context.collection.objects.link(candy_grp); candy_grp.parent = root
    _box("CandyCounter", (4.2, 0.85, 1.05), (0, yf + 0.68, 0.54), m_wood, candy_grp, bevel=0.02)
    for ji, jx in enumerate([-1.3, -0.65, 0.0, 0.65, 1.3]):
        _cyl(f"JarBody_{ji}", 0.16, 0.16, 0.44, (jx, yf + 0.56, 1.30), m_glass, candy_grp, segs=18)
        _cyl(f"JarLid_{ji}", 0.13, 0.13, 0.06, (jx, yf + 0.56, 1.54), m_trim, candy_grp, segs=16)
        ccol = ["#eb3b48", "#3a8ee8", "#f4c236", "#58c468", "#e87e3a"][ji]
        mc = mat_solid(f"Candy_{ji}", ccol, roughness=0.25, coat=0.6)
        for ci in range(7):
            _sphere(f"Cand_{ji}_{ci}", 0.055, (jx + math.sin(ci*1.9)*0.07, yf + 0.56 + math.cos(ci*1.7)*0.06, 1.15 + (ci%3)*0.08),
                    mc, parent=candy_grp, subsurf=0)

    # ---- 3RD FLOOR COZY FAIRY-LIT BEDROOM (`inside Hero Window Z=6.65`) ----
    bed_grp = bpy.data.objects.new("BedroomInt", None); bpy.context.collection.objects.link(bed_grp); bed_grp.parent = root
    _box("BedBackPlank", (8.6, 0.18, 2.90), (0, 1.95, 8.10), m_wood, bed_grp)
    # Bed on left
    _box("BedFrame", (2.2, 2.8, 0.46), (-2.35, 0.35, 6.88), m_ch_w, bed_grp, bevel=0.03)
    _box("BedMattress", (2.05, 2.5, 0.32), (-2.35, 0.35, 7.22), m_pillow, bed_grp, bevel=0.04)
    _box("BedQuilt", (2.08, 1.85, 0.34), (-2.35, 0.02, 7.24), m_bed_b, bed_grp, bevel=0.04)
    # Bookshelf on right (`visible behind Lucy like ref!`)
    _box("BookShelf", (1.65, 0.52, 2.15), (2.25, 1.65, 7.72), m_ch_w, bed_grp, bevel=0.02)
    bcols = ["#d6423c", "#3a78c8", "#e8b434", "#4ea86a", "#9c56b8"]
    for ri, rz in enumerate([7.25, 7.75, 8.25]):
        for bi in range(5):
            _box(f"Book_{ri}_{bi}", (0.18, 0.32, 0.34), (1.72 + bi * 0.25, 1.58, rz),
                 mat_solid(f"BkM_{ri}_{bi}", bcols[(ri+bi)%5], roughness=0.5), bed_grp, bevel=0.01)

    # Warm fairy-light string across back bedroom wall (`X=-3.2..+3.2, Y=1.82`)
    for fi in range(13):
        fx = -3.0 + fi * 0.50
        fz = 9.05 - math.sin((fi / 12.0) * math.pi) * 0.26
        _sphere(f"FairyBulb_{fi}", 0.055, (fx, 1.80, fz), m_fairy, parent=bed_grp, subsurf=0)

    # Lucy's Hero Wooden Chair centered at `(0, -0.85, 6.65)` facing road (`-Y`)!
    _box("LucyChairSeat", (0.86, 0.78, 0.12), (0, -0.85, 7.22), m_chair, bed_grp, bevel=0.02)
    _box("LucyChairBack", (0.86, 0.14, 1.24), (0, -0.50, 7.86), m_chair, bed_grp, bevel=0.02)
    for lx in (-0.36, 0.36):
        for ly in (-1.18, -0.52):
            _box(f"LucyCLeg_{lx}_{ly}", (0.10, 0.10, 0.56), (lx, ly, 6.94), m_ch_w, bed_grp, bevel=0.01)
    # Removable Empty-Chair Climax Props (`shown ONLY at 01:53-01:56 when Lucy is gone!`)
    empty_grp = bpy.data.objects.new("EmptyChairClimaxProps", None); bpy.context.collection.objects.link(empty_grp); empty_grp.parent = bed_grp
    _box("EmptyScarfBack", (0.42, 0.18, 0.92), (0, -0.52, 7.92), m_scarf, empty_grp, bevel=0.03)
    _box("EmptyScarfSeat", (0.42, 0.48, 0.08), (0, -0.78, 7.31), m_scarf, empty_grp, bevel=0.02)
    _sphere("EmptyBeanie", 0.22, (0.16, -0.92, 7.42), m_beanie, scale=(1.0, 1.0, 0.72), parent=empty_grp)
    _sphere("EmptyBeaniePom", 0.075, (0.16, -0.92, 7.60), m_pom, parent=empty_grp)
    _cyl("EmptyRedMarker", 0.024, 0.024, 0.22, (-0.18, -0.94, 7.32), m_marker, empty_grp, rot=(0, math.radians(88), 0.3))

    # Articulated Orange Curtains (`Curtain_L` & `Curtain_R` pivoted on left/right window edges so scale.x closes cleanly!)
    for side, sx in [("L", -1), ("R", 1)]:
        curt_p = bpy.data.objects.new(f"Curtain_{side}", None); bpy.context.collection.objects.link(curt_p); curt_p.parent = root
        curt_p.location = (sx * 1.66, yf - 0.16, 9.38)
        # Curtain panels extend inward toward X=0 by width ~1.68 (`origin at outer jamb so scaling X pulls smoothly!`)
        for pleat in range(5):
            px = -sx * (0.18 + pleat * 0.32)
            py = (0.04 if pleat % 2 == 0 else -0.04)
            _box(f"CurtPlt_{side}_{pleat}", (0.34, 0.10, 2.22), (px, py, -1.16), m_curt, curt_p, bevel=0.025)
            _box(f"CurtHem_{side}_{pleat}", (0.34, 0.11, 0.24), (px, py, -2.26), m_hem, curt_p, bevel=0.02)

    out_path = os.path.join(OUT_TOWN, "hero_apartment_v2.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"HERO APT V2 OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def build_beach_and_bunting_extras():
    os.makedirs(OUT_PROPS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_hull = mat_solid("BoatHull", "#e88438", roughness=0.45)
    m_sail = mat_solid("BoatSail", "#f6f5f0", roughness=0.58)
    m_mast = mat_solid("BoatMast", "#7a4c2a", roughness=0.60)
    m_umb_w = mat_solid("BeachUmbW", "#f8f6f2", roughness=0.52)
    m_umb_r = mat_solid("BeachUmbR", "#eb4634", roughness=0.52)
    m_scarf = mat_solid("GrandmaScarfRed", "#eb4634", roughness=0.72)
    m_fringe= mat_solid("ScarfFringeW", "#f2ece4", roughness=0.78)

    # Sailboat (`centered at 0`)
    sb = bpy.data.objects.new("SailboatV2", None); bpy.context.collection.objects.link(sb)
    _box("Hull", (2.6, 0.9, 0.55), (0, 0, 0.28), m_hull, sb, bevel=0.14)
    _cyl("Mast", 0.045, 0.04, 2.8, (0, 0, 1.85), m_mast, sb)
    _box("SailMain", (1.45, 0.04, 2.10), (-0.75, 0, 1.75), m_sail, sb, bevel=0.01)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_PROPS, "sailboat_v2.glb"), export_format="GLB", export_apply=True)

    # Beach Umbrella (`centered at 0`)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_umb_w = mat_solid("BeachUmbW", "#f8f6f2", roughness=0.52)
    m_umb_r = mat_solid("BeachUmbR", "#eb4634", roughness=0.52)
    m_pole  = mat_solid("BeachPole", "#d8c4a4", roughness=0.45)
    bu = bpy.data.objects.new("BeachUmbrellaV2", None); bpy.context.collection.objects.link(bu)
    _cyl("Pole", 0.045, 0.045, 2.7, (0, 0, 1.35), m_pole, bu)
    for si in range(8):
        ang = si * (math.pi / 4.0)
        _box(f"CanopySeg_{si}", (0.72, 1.25, 0.05), (math.cos(ang)*0.64, math.sin(ang)*0.64, 2.65),
             m_umb_r if si % 2 == 0 else m_umb_w, bu, bevel=0.02, rot=(math.radians(16)*math.sin(ang), math.radians(-16)*math.cos(ang), ang))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_PROPS, "beach_umbrella_v2.glb"), export_format="GLB", export_apply=True)

    # Grandma's Red Fringed Scarf for Bench (`matches 00:22-00:32 & 01:25-01:36`)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_scarf  = mat_solid("GrandmaScarfRed", "#eb4634", roughness=0.72)
    m_fringe = mat_solid("ScarfFringeW", "#f2ece4", roughness=0.78)
    sc = bpy.data.objects.new("GrandmaBenchScarfV2", None); bpy.context.collection.objects.link(sc)
    _box("ScarfBack", (0.48, 0.14, 0.54), (0, 0.16, 0.72), m_scarf, sc, bevel=0.03)
    _box("ScarfSeat", (0.48, 0.44, 0.08), (0, -0.02, 0.48), m_scarf, sc, bevel=0.025)
    _box("ScarfDraped", (0.46, 0.08, 0.42), (0, -0.24, 0.28), m_scarf, sc, bevel=0.02)
    for fi in range(7):
        _cyl(f"Fringe_{fi}", 0.014, 0.012, 0.12, (-0.18 + fi*0.06, -0.24, 0.04), m_fringe, sc)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_PROPS, "grandma_scarf_v2.glb"), export_format="GLB", export_apply=True)
    print("BEACH EXTRAS V2 OK")


def export_clean_sketchfab_classroom():
    """Copies normalized Sketchfab `classroom.glb` removing heavy volumetric light/dust meshes that block cameras."""
    os.makedirs(OUT_TOWN, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS_BUILDINGS, "classroom.glb"))
    for ob in list(bpy.data.objects):
        if any(k in ob.name for k in ("light_rays", "dust_effects", "projector")):
            bpy.data.objects.remove(ob, do_unlink=True)
    out_path = os.path.join(OUT_TOWN, "classroom_real.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"CLASSROOM V2 OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def main():
    normalize_umbrella("umbrella.glb", "umbrella_real.glb", target_height=1.08)
    normalize_umbrella("elegant_umbrella.glb", "umbrella_elegant.glb", target_height=1.08)
    build_bus_interior()
    build_hero_apartment()
    build_beach_and_bunting_extras()
    export_clean_sketchfab_classroom()
    print("ALL_REEL001_PROPS_V2_DONE")


if __name__ == "__main__":
    main()
