"""Builds & exports all Reel 002 V2 World Sets, Hero School Bus & Story Props:
1. `02_ENVIRONMENTS/Streets/RiverBridge/river_bridge.blend` + `river_bridge_preview.png` + `v2/town/river_bridge_v2.glb`
2. `v2/props/bus_hero_v2.glb` (complete exterior + R15-headroom walk-through interior, spinning wheels, steering wheel, driver cab)
3. `v2/props/props_reel002_v2.glb` (LunchTray + individual food items, 5 individual Books, GlassShard, BridgeChunk)
4. `v2/town/school_exterior_v2.glb` & `v2/town/school_hallway_v2.glb` (cleanly baked from existing Blender school blends)
"""
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
OUT_PROPS   = os.path.join(ROOT_STUDIO, "three_studio/public/v2/props")
OUT_TOWN    = os.path.join(ROOT_STUDIO, "three_studio/public/v2/town")
OUT_BRIDGE_DIR = os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/Streets/RiverBridge")

MC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character")
VIL_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Villains")
for p in (MC_DIR, VIL_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)
from build_main_char import mat_solid, _box, _cyl, _sphere
from build_villains import mat_metal


def _bake_mats_for_gltf():
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        bc = bsdf.inputs.get("Base Color")
        if bc and bc.is_linked:
            src = bc.links[0].from_node
            col = None
            if src.type == "VALTORGB" and len(src.color_ramp.elements) > 0:
                elems = src.color_ramp.elements
                col = tuple(elems[len(elems) // 2].color)
            elif src.type == "MIX" and len(src.inputs) > 6:
                col = tuple(src.inputs[6].default_value)
            elif src.type == "TEX_IMAGE" and src.image is not None:
                continue  # Keep real image textures
            if col is not None:
                for l in list(bc.links):
                    nt.links.remove(l)
                bc.default_value = col
        for k in ("Roughness", "Metallic", "Normal", "Coat Weight", "Specular IOR Level"):
            inp = bsdf.inputs.get(k)
            if inp and inp.is_linked:
                for l in list(inp.links):
                    nt.links.remove(l)


def _export_cloud_hdrs():
    """Convert user's downloaded EXR cloud skies to crisp HDR files for unblurred Three.js sky backgrounds."""
    out_hdr = os.path.join(ROOT_STUDIO, "three_studio/public/v2/hdr")
    os.makedirs(out_hdr, exist_ok=True)
    pairs = [
        ("02_ENVIRONMENTS/_ASSETS/01_HDRI_Skies/Day/furry_clouds_4k.exr", "day_clouds.hdr"),
        ("02_ENVIRONMENTS/_ASSETS/01_HDRI_Skies/Sunset/the_sky_is_on_fire_2k.exr", "sunset_clouds.hdr"),
    ]
    for src_rel, dst_name in pairs:
        src_p = os.path.join(ROOT_STUDIO, src_rel)
        dst_p = os.path.join(out_hdr, dst_name)
        if not os.path.exists(src_p):
            continue
        img = bpy.data.images.load(src_p)
        img.scale(2048, 1024)
        sc = bpy.context.scene
        sc.render.image_settings.file_format = "HDR"
        img.save_render(dst_p, scene=sc)
        bpy.data.images.remove(img)
        print(f"HDR SKY OK: {dst_name} ({os.path.getsize(dst_p)//1024} KB)")


def _export_school_blend(src_rel, dst_name):
    os.makedirs(OUT_TOWN, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT_STUDIO, src_rel))
    # Convert FONT & CURVE -> MESH so text signs ("RIVERSIDE HIGH SCHOOL") & trims export intact
    bpy.ops.object.select_all(action="DESELECT")
    curves = [o for o in bpy.data.objects if o.type in ("FONT", "CURVE")]
    if curves:
        for o in curves:
            o.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target="MESH")
    # Remove cameras & lamps inside architectural blend so Three.js uses its own HDRI lighting
    for ob in list(bpy.data.objects):
        if ob.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(ob, do_unlink=True)
    _bake_mats_for_gltf()
    # Explicit rich architectural palette overrides so procedural brick/stone/foliage never wash white!
    rich_colors = {
        "Ext_Brick":      (0.36, 0.065, 0.048, 1.0),  # Classic rich red brick
        "Ext_Stone":      (0.76, 0.71,  0.63,  1.0),  # Warm limestone trim
        "Ext_Roof":       (0.05, 0.055, 0.07,  1.0),  # Slate roof
        "Ext_Pavers":     (0.34, 0.36,  0.40,  1.0),  # Stone courtyard pavers
        "Ext_Asphalt":    (0.04, 0.045, 0.055, 1.0),  # Dark street tarmac
        "Ext_Grass":      (0.08, 0.22,  0.055, 1.0),  # Vibrant green lawn
        "Ext_SignText":   (0.10, 0.11,  0.14,  1.0),
        "CherryTree_Leaf":(0.86, 0.32,  0.50,  1.0),  # Pink sakura blossoms
        "OakTree_Leaf":   (0.07, 0.23,  0.045, 1.0),  # Lush green oak foliage
        "Ban_Maroon":     (0.24, 0.03,  0.05,  1.0),
        "Hwy_Wall":       (0.78, 0.73,  0.65,  1.0),  # Warm cream hallway walls
        "Hwy_Maroon":     (0.24, 0.03,  0.055, 1.0),  # Rich maroon wainscot
        "Hwy_LockerBlue": (0.04, 0.11,  0.34,  1.0),  # Crisp cobalt school lockers
        "Hwy_Ceiling":    (0.45, 0.43,  0.40,  1.0),
        "Hwy_Cork":       (0.34, 0.20,  0.09,  1.0),
        "Dr_Oak":         (0.24, 0.11,  0.045, 1.0),
    }
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        for prefix, col in rich_colors.items():
            if mat.name.startswith(prefix):
                bc = bsdf.inputs.get("Base Color")
                if bc:
                    for l in list(bc.links):
                        mat.node_tree.links.remove(l)
                    bc.default_value = col
                break
        if "Glass" in mat.name:
            bsdf.inputs["Alpha"].default_value = 0.22
            mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"
    out_path = os.path.join(OUT_TOWN, dst_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
    )
    print(f"SCHOOL GLB OK: {dst_name} ({os.path.getsize(out_path)//1024} KB)")


def build_river_bridge(render_preview=True):
    """Scenic River Gorge & Modular Breakable Highway Bridge (Blender Z-up -> Three.js Y-up)."""
    os.makedirs(OUT_BRIDGE_DIR, exist_ok=True)
    os.makedirs(OUT_TOWN, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    m_asphalt = mat_solid("Br_Asphalt", "#353a42", roughness=0.42)
    m_walk    = mat_solid("Br_Cobble",  "#8c929c", roughness=0.58)
    m_curb    = mat_solid("Br_Curb",    "#a4aab4", roughness=0.62)
    m_grass   = mat_solid("Br_Grass",   "#4a7038", roughness=0.82)
    m_cliff   = mat_solid("Br_Cliff",   "#68635c", roughness=0.88)
    m_conc    = mat_solid("Br_Concrete","#b2b6bd", roughness=0.64)
    m_steel   = mat_metal("Br_Steel",   "#4a647a", roughness=0.38)
    m_rail    = mat_metal("Br_Rail",    "#d4dae2", roughness=0.32)
    m_line_y  = mat_solid("Br_YellowLn","#ebc034", roughness=0.48)
    m_line_w  = mat_solid("Br_WhiteLn", "#eceef2", roughness=0.52)
    m_water   = mat_solid("Br_River",   "#2b627c", roughness=0.06, coat=0.95)
    m_crack   = mat_solid("Br_Crack",   "#14161a", roughness=0.95)
    m_lamp_p  = mat_metal("Br_LampPole","#1f232b", roughness=0.36)
    m_lamp_g  = mat_solid("Br_LampGlow","#ffdf9a", roughness=0.15)
    bsdf_g = m_lamp_g.node_tree.nodes["Principled BSDF"]
    if "Emission Color" in bsdf_g.inputs:
        bsdf_g.inputs["Emission Color"].default_value = (1.0, 0.85, 0.55, 1.0)
        bsdf_g.inputs["Emission Strength"].default_value = 3.2

    root = bpy.data.objects.new("RiverBridgeRoot", None)
    bpy.context.collection.objects.link(root)

    # 1. River Gorge Water (`Blender Z = -7.2m`, wide river flowing along Blender Y!)
    _box("RiverWater", (30.0, 140.0, 0.4), (0, 0, -7.4), m_water, root)
    _box("RiverBed", (36.0, 144.0, 0.5), (0, 0, -8.5), m_cliff, root)

    # 2. River Gorge Banks & Cliffs under West (X<-12) & East (X>+12) abutments
    for sx, bname in [(-1, "WestBank"), (1, "EastBank")]:
        cx = sx * 29.6
        _box(f"{bname}_Ground", (36.8, 96.0, 8.6), (cx, 0, -4.32), m_grass, root)
        _box(f"{bname}_CliffWall", (3.6, 56.0, 8.2), (sx * 12.2, 0, -4.2), m_cliff, root, bevel=0.35)
        # Roadway Approach Asphalt (X = ±11.6..±47.6 meeting BridgeSpan cleanly w/ ZERO gap!)
        _box(f"{bname}_Asphalt", (36.8, 8.2, 0.14), (cx, 0, -0.02), m_asphalt, root)
        # Approach double yellow line
        for sy in (-0.14, 0.14):
            _box(f"{bname}_YLine_{sy}", (36.8, 0.12, 0.012), (cx, sy, 0.055), m_line_y, root)
        # Approach Sidewalks & Roadside Grass Safety Shoulder (for evacuation!)
        for sy in (-5.2, 5.2):
            _box(f"{bname}_Walk_{sy}", (36.8, 2.4, 0.16), (cx, sy, 0.06), m_walk, root)
            _box(f"{bname}_Curb_{sy}", (36.8, 0.22, 0.18), (cx, sy - math.copysign(1.2, sy), 0.07), m_curb, root)
        # Abutment Concrete Pier Headwall sitting flush BELOW road surface (top Z = -0.14)
        _box(f"{bname}_Abutment", (2.4, 11.6, 4.4), (sx * 11.8, 0, -2.34), m_conc, root, bevel=0.06)
        # Riverbank rocky boulders & grass tufts framing cliff edges so terrain looks organic!
        for r_idx, ry in enumerate((-12.0, -7.8, 7.8, 12.0, 17.5, -17.5)):
            rx = sx * (12.8 + (r_idx % 3) * 1.4)
            _sphere(f"{bname}_Boulder_{r_idx}", 1.6 + (r_idx % 2) * 0.7, (rx, ry, -0.35), m_cliff,
                    scale=(1.3, 1.5, 0.72), parent=root, segs=10, subsurf=0)

        # Roadside streetlamps (`clear outside sidewalks Y=±5.8 so vehicles & evacuation run freely`)
        for lx in (sx * 16.5, sx * 26.5, sx * 36.5):
            for sy in (-5.9, 5.9):
                _cyl(f"{bname}_LampP_{lx}_{sy}", 0.07, 0.10, 4.2, (lx, sy, 2.1), m_lamp_p, root, segs=12)
                _box(f"{bname}_LampHead_{lx}_{sy}", (0.28, 0.28, 0.34), (lx, sy, 4.32), m_lamp_g, root, bevel=0.04)

    # Approach Steel Guardrails (`West & East`)
    for sx in (-1, 1):
        for gx in range(13, 38, 3):
            for sy in (-4.1, 4.1):
                _box(f"AppPost_{sx}_{gx}_{sy}", (0.12, 0.12, 0.92), (sx * gx, sy, 0.46), m_steel, root)
        for sy in (-4.02, 4.02):
            _box(f"AppRail_{sx}_{sy}", (25.0, 0.10, 0.24), (sx * 25.0, sy, 0.72), m_rail, root, bevel=0.02)

    # 3. Center Bridge Concrete Piers sitting in the river (`X = -6.0 & +6.0`)
    for px, pname in [(-5.8, "BridgePier_W"), (5.8, "BridgePier_E")]:
        for py in (-3.2, 3.2):
            _box(f"{pname}_{py}", (1.3, 1.5, 8.2), (px, py, -4.3), m_conc, root, bevel=0.08)
        _box(f"{pname}_Cap", (1.6, 10.6, 0.65), (px, 0, -0.55), m_conc, root, bevel=0.05)

    # 4. 4 Modular Breakable Bridge Deck Spans (`BridgeSpan_0..3`, each 5.85m long, animatable independently!)
    span_x = [-8.7, -2.9, 2.9, 8.7]
    for si, sx in enumerate(span_x):
        sp = bpy.data.objects.new(f"BridgeSpan_{si}", None)
        bpy.context.collection.objects.link(sp)
        sp.location = (sx, 0, 0)
        sp.parent = root
        _box(f"SpanSlab_{si}", (5.82, 10.4, 0.46), (0, 0, -0.22), m_conc, sp, bevel=0.03)
        _box(f"SpanAsp_{si}", (5.82, 8.2, 0.08), (0, 0, 0.01), m_asphalt, sp)
        for sy in (-0.14, 0.14):
            _box(f"SpanYLine_{si}_{sy}", (5.80, 0.12, 0.012), (0, sy, 0.054), m_line_y, sp)
        for sy in (-4.85, 4.85):
            _box(f"SpanWalk_{si}_{sy}", (5.82, 1.25, 0.16), (0, sy, 0.06), m_walk, sp)
        for gy in (-3.4, 0.0, 3.4):
            _box(f"SpanGirder_{si}_{gy}", (5.80, 0.36, 0.58), (0, gy, -0.72), m_steel, sp)

        # Modular Breakable Steel Guardrail Segment per span (`BridgeRail_F_0..3` & `BridgeRail_B_0..3`)
        for side_lbl, ry in [("F", -4.18), ("B", 4.18)]:  # Note: Blender -Y is front +Z in Three.js!
            rl = bpy.data.objects.new(f"BridgeRail_{side_lbl}_{si}", None)
            bpy.context.collection.objects.link(rl)
            rl.location = (sx, ry, 0.08)
            rl.parent = root
            for lx in (-2.4, 0.0, 2.4):
                _box(f"RPost_{si}_{side_lbl}_{lx}", (0.14, 0.14, 1.05), (lx, 0, 0.52), m_steel, rl)
            _box(f"RTop_{si}_{side_lbl}", (5.78, 0.14, 0.14), (0, 0, 1.02), m_rail, rl, bevel=0.02)
            _box(f"RMid_{si}_{side_lbl}", (5.78, 0.10, 0.20), (0, 0, 0.62), m_rail, rl, bevel=0.02)

    # 5. Architectural Steel Bridge Truss Arch Frame (`diagonal bracing + overhead crossbeam` framing X = -11.4..+11.4!)
    for side_lbl, tx in [("W", -11.3), ("E", 11.3)]:
        for sy in (-4.4, 4.4):
            _box(f"TrussCol_{side_lbl}_{sy}", (0.48, 0.48, 5.2), (tx, sy, 2.5), m_steel, root, bevel=0.04)
            # Angled steel diagonal brace from pier onto bridge span
            dir_x = 1.0 if tx < 0 else -1.0
            _box(f"TrussBrace_{side_lbl}_{sy}", (0.28, 0.28, 6.2), (tx + dir_x * 2.1, sy, 2.6), m_steel, root,
                 rot=(0, dir_x * math.radians(-42), 0), bevel=0.02)
        _box(f"TrussBeam_{side_lbl}", (0.48, 9.35, 0.50), (tx, 0, 5.05), m_steel, root, bevel=0.04)
    for sy in (-4.4, 4.4):
        _box(f"TrussTopChord_{sy}", (22.8, 0.36, 0.36), (0, sy, 5.05), m_steel, root, bevel=0.03)
        for dx in (-5.6, 0.0, 5.6):
            _box(f"TrussDiagL_{dx}_{sy}", (0.24, 0.24, 5.6), (dx - 1.6, sy, 2.6), m_steel, root, rot=(0, math.radians(36), 0))
            _box(f"TrussDiagR_{dx}_{sy}", (0.24, 0.24, 5.6), (dx + 1.6, sy, 2.6), m_steel, root, rot=(0, math.radians(-36), 0))
    for cx in (-5.6, 0.0, 5.6):
        _box(f"TrussCrossTie_{cx}", (0.30, 9.1, 0.30), (cx, 0, 5.05), m_steel, root)

    # 6. Animatable Asphalt Cracks (`BridgeCrack_1` & `BridgeCrack_2` — hidden until Shot 20!)
    for ci, cx in [(1, -2.4), (2, 2.4)]:
        cr = bpy.data.objects.new(f"BridgeCrack_{ci}", None)
        bpy.context.collection.objects.link(cr)
        cr.location = (cx, 0, 0.056)
        cr.parent = root
        for seg in range(7):
            sy = -3.4 + seg * 1.15
            ang = 0.42 if seg % 2 == 0 else -0.46
            _box(f"CrkSeg_{ci}_{seg}", (0.18 + (seg % 2) * 0.08, 1.32, 0.012), ((seg % 2) * 0.22 - 0.11, sy, 0), m_crack, cr, rot=(0, 0, ang))

    # Save .blend & render preview preview PNG (side-3/4 wide shot overlooking bridge + river)
    blend_path = os.path.join(OUT_BRIDGE_DIR, "river_bridge.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    if render_preview:
        scn = bpy.context.scene
        scn.render.engine = "CYCLES"
        scn.cycles.samples = 32
        scn.render.resolution_x = 1280
        scn.render.resolution_y = 720
        world = bpy.data.worlds.new("BrWorld")
        scn.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs["Color"].default_value = (0.45, 0.62, 0.85, 1.0)
            bg.inputs["Strength"].default_value = 1.1
        sun_d = bpy.data.lights.new("Sun", "SUN")
        sun_d.energy = 3.5
        sun_o = bpy.data.objects.new("Sun", sun_d)
        bpy.context.collection.objects.link(sun_o)
        sun_o.rotation_euler = (math.radians(48), math.radians(15), math.radians(-35))
        cd = bpy.data.cameras.new("PreviewCam"); cd.lens = 28
        cam = bpy.data.objects.new("PreviewCam", cd)
        bpy.context.collection.objects.link(cam)
        scn.camera = cam
        cam.location = (-22.0, -18.5, 9.2)
        cam.rotation_euler = (Vector((0.0, 0.0, -0.8)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scn.render.filepath = os.path.join(OUT_BRIDGE_DIR, "river_bridge_preview.png")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)
        bpy.data.objects.remove(sun_o, do_unlink=True); bpy.data.lights.remove(sun_d)

    out_path = os.path.join(OUT_TOWN, "river_bridge_v2.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True, export_cameras=False, export_lights=False)
    print(f"RIVER BRIDGE OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def build_hero_school_bus():
    """Full Exterior + Spacious R15 Walk-Through School Bus (`Driver Cab + Steering Wheel + Spinning Wheels + Clear Glass`)."""
    os.makedirs(OUT_PROPS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    m_yellow = mat_solid("HBusYellow", "#eab426", roughness=0.32, coat=0.4)
    m_trim   = mat_solid("HBusTrim",   "#20242c", roughness=0.46)
    m_floor  = mat_solid("HBusFloor",  "#1b1e24", roughness=0.72)
    m_seat   = mat_solid("HBusSeat",   "#2f6b4f", roughness=0.66)
    m_pole   = mat_solid("HBusPole",   "#f4c22e", roughness=0.22, coat=0.6)
    m_ceil   = mat_solid("HBusCeil",   "#e4e1d8", roughness=0.64)
    m_chrome = mat_metal("HBusChrome", "#cfd5de", roughness=0.18)
    m_headl  = mat_solid("HBusHeadLt", "#fff6d8", roughness=0.15)
    m_tire   = mat_solid("HBusTire",   "#181a1f", roughness=0.82)
    m_red    = mat_solid("HBusRed",    "#cf2828", roughness=0.36)
    m_glass  = mat_solid("HBusGlass",  "#dff2ff", roughness=0.04, coat=0.9)
    bsdf = m_glass.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Alpha"].default_value = 0.14
    m_glass.blend_method = "BLEND" if hasattr(m_glass, "blend_method") else "OPAQUE"

    root = bpy.data.objects.new("BusHeroV2", None)
    bpy.context.collection.objects.link(root)

    # Front nose faces -X (`or +X`: let's face +X East so driver drives forward along +X toward the Bridge cleanly!)
    # Wait: let's verify orientation! In Reel 001 `bus_interior_v2`, doorway is on Blender -Y (= Three.js +Z sidewalk), and East = +X.
    # Let FRONT nose of bus face +X (East), Rear face -X (West)! That puts boarding doorway on right-curb side (+Z_3js = -Y_bl) right next to sidewalk!
    # Interior floor Z_bl = 0.72, Ceiling Liner Z_bl = 3.48 (2.76m headroom for 2.35m R15!), Roof Z_bl = 3.58.
    _box("BusFloorBase", (10.4, 2.84, 0.14), (-0.3, 0, 0.72), m_floor, root, bevel=0.02)
    _box("BusChassis",   (11.6, 2.62, 0.42), (0.0, 0, 0.44), m_trim, root, bevel=0.04)
    _box("BusRoof",      (10.4, 2.86, 0.16), (-0.3, 0, 3.56), m_yellow, root, bevel=0.05)
    _box("BusCeilLiner", (10.0, 2.64, 0.05), (-0.3, 0, 3.46), m_ceil, root, bevel=0.01)

    # Iconic Yellow Engine Hood + Grille + Chrome Bumper + Headlights at Front (+X = +4.9..+6.2)
    _box("BusHood",      (1.55, 2.54, 1.12), (5.55, 0, 1.32), m_yellow, root, bevel=0.08)
    _box("BusGrille",    (0.14, 1.72, 0.72), (6.30, 0, 1.30), m_chrome, root, bevel=0.02)
    _box("BusBumperF",   (0.26, 2.84, 0.24), (6.36, 0, 0.56), m_chrome, root, bevel=0.03)
    _box("BusBumperR",   (0.26, 2.84, 0.24), (-5.65, 0, 0.56), m_chrome, root, bevel=0.03)
    for sy in (-0.98, 0.98):
        _cyl(f"BusHeadL_{sy}", 0.15, 0.15, 0.10, (6.32, sy, 1.24), m_headl, root, rot=(0, math.radians(90), 0), segs=16)
        _cyl(f"BusTailL_{sy}", 0.14, 0.14, 0.10, (-5.54, sy, 1.28), m_red, root, rot=(0, math.radians(90), 0), segs=16)
    # Red STOP Sign Arm on driver side (+Y_bl = Left)
    _box("BusStopArm", (0.04, 0.42, 0.42), (4.1, 1.48, 2.15), m_red, root, bevel=0.04)

    # Front windshield + pillars & rear wall
    _box("BusFrontDashWall", (0.28, 2.76, 0.96), (4.76, 0, 1.25), m_yellow, root, bevel=0.03)
    _box("BusFrontHeader",   (0.32, 2.78, 0.42), (4.74, 0, 3.36), m_yellow, root, bevel=0.03)
    _box("BusWindshield",    (0.04, 2.52, 1.46), (4.82, 0, 2.44), m_glass, root)
    for sy in (-1.34, 0.0, 1.34):
        _box(f"BusWindPillar_{sy}", (0.14, 0.12, 1.52), (4.80, sy, 2.44), m_yellow, root, bevel=0.02)
    _box("BusRearWall", (0.16, 2.82, 2.80), (-5.48, 0, 2.14), m_yellow, root, bevel=0.04)
    _box("BusRearGlass", (0.04, 1.60, 1.05), (-5.50, 0, 2.48), m_glass, root)

    # Driver Dashboard + Seat + Steering Wheel (Left/Driver side Blender +Y = +0.78, X = +3.9)
    _box("BusDashboard", (0.68, 1.15, 0.85), (4.35, 0.72, 1.22), m_trim, root, bevel=0.04)
    _cyl("BusSteerCol", 0.045, 0.045, 0.65, (4.05, 0.76, 1.68), m_trim, root, rot=(0, math.radians(-38), 0), segs=14)
    _cyl("BusSteerWheel", 0.28, 0.28, 0.055, (3.85, 0.76, 1.92), m_trim, root, rot=(0, math.radians(-52), 0), segs=22)
    _box("BusDrvSeatC", (0.58, 0.66, 0.14), (3.35, 0.78, 1.18), m_seat, root, bevel=0.03)
    _box("BusDrvSeatB", (0.14, 0.66, 0.92), (3.10, 0.78, 1.64), m_seat, root, bevel=0.03)

    # Side walls w/ WIDE OPEN front boarding doorway at X=+2.9..+4.5 on -Y sidewalk side (+Z_3js!)
    for sy in (-1.37, 1.37):
        if sy > 0:
            _box("BusWall_L", (10.2, 0.12, 1.02), (-0.35, sy, 1.26), m_yellow, root, bevel=0.02)
            _box("BusStripe_L", (10.24, 0.04, 0.14), (-0.35, sy + 0.06, 1.62), m_trim, root)
        else:
            _box("BusWall_R_Main", (8.2, 0.12, 1.02), (-1.35, sy, 1.26), m_yellow, root, bevel=0.02)
            _box("BusStripe_R", (8.24, 0.04, 0.14), (-1.35, sy - 0.06, 1.62), m_trim, root)
            _box("BusStep1", (1.65, 0.44, 0.12), (3.70, sy + 0.10, 0.34), m_floor, root)
            _box("BusStep2", (1.65, 0.44, 0.12), (3.70, sy + 0.32, 0.56), m_floor, root)

        _box(f"BusHeader_{sy}", (10.2, 0.12, 0.38), (-0.35, sy, 3.28), m_yellow, root, bevel=0.02)
        for wx in [-5.3, -3.7, -2.1, -0.5, 1.1, 2.75, 4.65]:
            _box(f"BusPillar_{sy}_{wx}", (0.18, 0.12, 1.34), (wx, sy, 2.44), m_yellow, root, bevel=0.02)
        _box(f"BusSideGlass_{sy}", (9.8 if sy > 0 else 8.0, 0.02, 1.30), (-0.3 if sy > 0 else -1.25, sy, 2.44), m_glass, root)

    # 5 Rows of Passenger Bench Seats (X = -4.3 .. +1.7) leaving center aisle wide open!
    for ix, sx in enumerate([-4.3, -2.8, -1.3, 0.2, 1.7]):
        for sy, side in [(-0.82, "R"), (0.82, "L")]:
            _box(f"SeatCush_{ix}_{side}", (0.60, 0.96, 0.14), (sx, sy, 1.18), m_seat, root, bevel=0.03)
            _box(f"SeatBack_{ix}_{side}", (0.14, 0.96, 0.88), (sx - 0.24, sy, 1.62), m_seat, root, bevel=0.03)
            _box(f"SeatLeg_{ix}_{side}",  (0.08, 0.08, 0.40), (sx, sy, 0.92), m_trim, root)

    # Yellow Grab Poles along aisle
    for px, py in [(-2.0, 0.36), (-0.5, -0.36), (1.0, 0.36), (2.8, -0.36)]:
        _cyl(f"GrabPole_{px}", 0.03, 0.03, 2.68, (px, py, 2.08), m_pole, root, segs=16)

    # 4 Spinning Wheel Assemblies (`Wheel_FR, Wheel_FL, Wheel_RR, Wheel_RL`)
    for wname, wx, wy in [("Wheel_FL", 4.5, 1.38), ("Wheel_FR", 4.5, -1.38), ("Wheel_RL", -3.3, 1.38), ("Wheel_RR", -3.3, -1.38)]:
        wg = bpy.data.objects.new(wname, None)
        bpy.context.collection.objects.link(wg)
        wg.location = (wx, wy, 0.52)
        wg.parent = root
        _cyl(f"{wname}_Tire", 0.52, 0.52, 0.34, (0, 0, 0), m_tire, wg, rot=(math.radians(90), 0, 0), segs=24)
        _cyl(f"{wname}_Rim",  0.28, 0.28, 0.36, (0, 0, 0), m_chrome, wg, rot=(math.radians(90), 0, 0), segs=16)

    out_path = os.path.join(OUT_PROPS, "bus_hero_v2.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"HERO BUS V2 OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def build_reel002_props():
    """Exports named animatable props in `v2/props/props_reel002_v2.glb` (LunchTray+Food, 5 Books, GlassShard, BridgeChunk)."""
    os.makedirs(OUT_PROPS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    m_tray   = mat_solid("TrayBlue", "#3a6ea8", roughness=0.35)
    m_bun    = mat_solid("BurgerBun", "#d69244", roughness=0.65)
    m_patty  = mat_solid("BurgerMeat", "#4e2818", roughness=0.72)
    m_lettuce= mat_solid("BurgerLett", "#4fa838", roughness=0.55)
    m_apple  = mat_solid("AppleRed", "#d92b2b", roughness=0.25, coat=0.4)
    m_juice  = mat_solid("JuiceOrange", "#f29224", roughness=0.38)
    m_fry    = mat_solid("LunchFry", "#f4c038", roughness=0.48)
    m_page   = mat_solid("BookPage", "#f4f2ea", roughness=0.72)
    m_glass  = mat_solid("ShardGlass", "#bfe8ff", roughness=0.05, coat=0.95)
    bsdf_g = m_glass.node_tree.nodes["Principled BSDF"]
    bsdf_g.inputs["Alpha"].default_value = 0.45
    m_glass.blend_method = "BLEND" if hasattr(m_glass, "blend_method") else "OPAQUE"
    m_chunk  = mat_solid("BridgeChunkMat", "#767a82", roughness=0.82)

    book_colors = ["#c43838", "#2d68b8", "#38884c", "#c88828", "#6d48a8"]

    # Lunch Tray + separate items
    lt = bpy.data.objects.new("LunchTray", None); bpy.context.collection.objects.link(lt)
    _box("TrayBase", (0.56, 0.38, 0.03), (0, 0, 0.015), m_tray, lt, bevel=0.012)
    for sx in (-1, 1):
        _box(f"TrayRimX_{sx}", (0.56, 0.025, 0.045), (0, sx * 0.18, 0.025), m_tray, lt, bevel=0.008)
        _box(f"TrayRimY_{sx}", (0.025, 0.38, 0.045), (sx * 0.27, 0, 0.025), m_tray, lt, bevel=0.008)

    lb = bpy.data.objects.new("LunchBurger", None); bpy.context.collection.objects.link(lb)
    _cyl("BunBot", 0.078, 0.075, 0.03, (0, 0, 0.015), m_bun, lb, segs=16)
    _cyl("Patty",  0.082, 0.082, 0.024, (0, 0, 0.042), m_patty, lb, segs=16)
    _cyl("Lett",   0.086, 0.086, 0.014, (0, 0, 0.058), m_lettuce, lb, segs=14)
    _sphere("BunTop", 0.078, (0, 0, 0.068), m_bun, scale=(1, 1, 0.55), parent=lb, segs=14, subsurf=0)

    la = bpy.data.objects.new("LunchApple", None); bpy.context.collection.objects.link(la)
    _sphere("AppleBody", 0.058, (0, 0, 0.058), m_apple, parent=la, segs=14, subsurf=0)
    _box("AppleStem", (0.012, 0.012, 0.032), (0, 0, 0.118), m_patty, la)

    lj = bpy.data.objects.new("LunchJuice", None); bpy.context.collection.objects.link(lj)
    _box("JuiceBox", (0.07, 0.05, 0.14), (0, 0, 0.07), m_juice, lj, bevel=0.006)
    _cyl("JuiceStraw", 0.006, 0.006, 0.05, (0.015, 0, 0.16), m_page, lj, segs=8)

    lf = bpy.data.objects.new("LunchFries", None); bpy.context.collection.objects.link(lf)
    _cyl("FryCup", 0.045, 0.06, 0.10, (0, 0, 0.05), m_apple, lf, segs=14)
    for fi in range(6):
        _box(f"L_Fry_{fi}", (0.014, 0.014, 0.09), ((fi % 3 - 1) * 0.018, (fi // 3 - 0.5) * 0.018, 0.105), m_fry, lf, bevel=0.002)

    # 5 Individual Textbooks (`BookItem_0..4`)
    for bi, ch in enumerate(book_colors):
        m_cov = mat_solid(f"BookCov_{bi}", ch, roughness=0.52)
        bk = bpy.data.objects.new(f"BookItem_{bi}", None); bpy.context.collection.objects.link(bk)
        _box(f"BkCoverB_{bi}", (0.28, 0.36, 0.014), (0, 0, 0.007), m_cov, bk, bevel=0.004)
        _box(f"BkPages_{bi}",  (0.26, 0.34, 0.046), (0.006, 0, 0.036), m_page, bk)
        _box(f"BkCoverT_{bi}", (0.28, 0.36, 0.014), (0, 0, 0.064), m_cov, bk, bevel=0.004)
        _box(f"BkSpine_{bi}",  (0.018, 0.36, 0.070), (-0.135, 0, 0.035), m_cov, bk, bevel=0.004)

    # Glass Shard + Bridge Concrete Chunk
    sh = bpy.data.objects.new("GlassShard_0", None); bpy.context.collection.objects.link(sh)
    _box("ShardTri", (0.14, 0.012, 0.22), (0, 0, 0), m_glass, sh, rot=(0.2, 0.3, 0.1))

    ch = bpy.data.objects.new("BridgeChunk_0", None); bpy.context.collection.objects.link(ch)
    _box("ChunkCore", (0.55, 0.42, 0.28), (0, 0, 0), m_chunk, ch, bevel=0.05)

    out_path = os.path.join(OUT_PROPS, "props_reel002_v2.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    print(f"PROPS REEL002 OK: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def main():
    _export_cloud_hdrs()
    build_river_bridge(render_preview=False)
    build_hero_school_bus()
    build_reel002_props()
    _export_school_blend("02_ENVIRONMENTS/School/Exterior/school_exterior.blend", "school_exterior_v2.glb")
    _export_school_blend("02_ENVIRONMENTS/School/Hallway/school_hallway.blend", "school_hallway_v2.glb")
    print("STEP5_WORLD_EXPORT_DONE")


if __name__ == "__main__":
    main()
