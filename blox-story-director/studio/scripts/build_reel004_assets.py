"""Builds & exports all custom Reel 004 Blender environments & props cleanly as GLBs:
1. `public/v2/props/training_dummy_v4.glb` — Pivoted heavy padded combat training dummy (`swings on hit!`)
2. `public/v2/town/school_staircase_v4.glb` — Open-camera-side multi-flight School Staircase & Hallway
   with concrete/terrazzo steps, pipe rails, sunlit hallway window, and lockers!
3. `public/v2/town/max_house_v4.glb` — Modular Bedroom (bed, warm lamp, intact glass pane + 18 individual
   shatter shards `WindowGlassIntact` & `GlassShard_0..17`), Hallway tracking corridor, and Living Room
   (cover spur wall + plush sofa + side table/lamp) all open cleanly toward camera sightlines!
"""
import math
import os
import random
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
OUT_TOWN = os.path.join(ROOT_STUDIO, "three_studio/public/v2/town")
OUT_PROPS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/props")
OUT_PREVIEW = os.path.join(ROOT_STUDIO, "07_PROJECTS/Video 004/sets_004_preview.png")


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def _mat(name, col_hex, rough=0.65, metal=0.0, alpha=1.0, emit_hex=None, emit_s=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(col_hex)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99:
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else "HASHED"
    if emit_hex and emit_s > 0:
        bsdf.inputs["Emission Color"].default_value = _hex(emit_hex)
        bsdf.inputs["Emission Strength"].default_value = emit_s
    return m


def _box(name, size, loc, mat, parent=None, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size
    ob.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = ob.modifiers.new("Bev", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _cyl(name, rad, h, loc, mat, parent=None, segs=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=rad, depth=h, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _uv_all():
    for ob in bpy.data.objects:
        if ob.type == "MESH" and len(ob.data.polygons) > 0 and not ob.data.uv_layers:
            uv_layer = ob.data.uv_layers.new(name="UVMap")
            verts = ob.data.vertices
            for poly in ob.data.polygons:
                n = poly.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                for li in poly.loop_indices:
                    v = verts[ob.data.loops[li].vertex_index].co
                    if az >= ax and az >= ay:
                        uv_layer.data[li].uv = (v.x * 0.5, v.y * 0.5)
                    elif ax >= ay:
                        uv_layer.data[li].uv = (v.y * 0.5, v.z * 0.5)
                    else:
                        uv_layer.data[li].uv = (v.x * 0.5, v.z * 0.5)


def export_glb(path):
    _uv_all()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"EXPORTED -> {path} ({os.path.getsize(path)//1024} KB)")


def build_training_dummy():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_iron = _mat("DummyBaseIron", "#2b303a", rough=0.45, metal=0.75)
    m_wood = _mat("DummyWood", "#6f4b2f", rough=0.72)
    m_pad = _mat("DummyCanvasRed", "#9a2a24", rough=0.82)
    m_strap = _mat("DummyStrap", "#e6d8be", rough=0.65)

    root = bpy.data.objects.new("TrainingDummy", None)
    bpy.context.collection.objects.link(root)
    # Heavy circular weighted floor stand
    _cyl("DummyFloorPlate", 0.52, 0.12, (0, 0, 0.06), m_iron, root, segs=24)

    # Pivoted spring shaft (`rotates around X/Y when shadow punches it!`)
    pivot = bpy.data.objects.new("DummySwingPivot", None)
    bpy.context.collection.objects.link(pivot)
    pivot.parent = root
    pivot.location = (0, 0, 0.12)

    _cyl("DummyPost", 0.09, 1.85, (0, 0, 0.92), m_wood, pivot, segs=16)
    _cyl("DummyTorsoBag", 0.32, 1.05, (0, 0, 1.32), m_pad, pivot, segs=24)
    _cyl("DummyTargetBand", 0.33, 0.14, (0, 0, 1.48), m_strap, pivot, segs=24)
    _cyl("DummyHeadPad", 0.22, 0.34, (0, 0, 2.02), m_pad, pivot, segs=20)
    return root


def build_school_staircase():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_tile = _mat("StairTerrazzo", "#b8b4aa", rough=0.38)
    m_nosing = _mat("StairNosing", "#282b33", rough=0.55)
    m_wall = _mat("SchoolWallCream", "#ddd5c5", rough=0.85)
    m_wain = _mat("SchoolWainscot", "#6e292e", rough=0.72)
    m_rail = _mat("SchoolRailMetal", "#525866", rough=0.35, metal=0.85)
    m_locker = _mat("SchoolLockerBlue", "#2d4c72", rough=0.45, metal=0.35)
    m_frame = _mat("SchoolWindowFrame", "#262930", rough=0.5)
    m_light = _mat("SchoolCeilingGlow", "#fff2d8", rough=0.2, emit_hex="#ffe8bd", emit_s=3.0)

    root = bpy.data.objects.new("SchoolStaircase", None)
    bpy.context.collection.objects.link(root)

    # Wide Lower Ground Landing + Corridor (`x: -7..+7, y: -3..+3`, bottom at z=0)
    _box("LowerFloor", (15.0, 6.2, 0.24), (0, 0, -0.12), m_tile, root, bevel=0.01)

    # Back Wall (`y = +3.0`) running full height + Lower Wainscot (`CAMERA sits on -Y side open to stairs!`)
    _box("BackWall", (16.0, 0.32, 7.6), (0, 3.10, 3.6), m_wall, root, bevel=0.01)
    _box("BackWainscot", (15.8, 0.36, 1.35), (0, 3.06, 0.68), m_wain, root, bevel=0.01)

    # Tall sunlit window opening frame on upper landing back wall (`glass proud at y=2.98 so glow shines cleanly!`)
    _box("WinFrame", (3.2, 0.28, 2.4), (-3.8, 3.04, 4.4), m_frame, root, bevel=0.02)
    _box("WinGlow", (2.8, 0.34, 2.1), (-3.8, 2.98, 4.4), m_light, root, bevel=0.01)

    # Lockers lined neatly along Lower Right Corridor (`x = +3.5 .. +6.5, back wall`)
    for i in range(5):
        lx = 3.2 + i * 0.72
        _box(f"Locker_{i}", (0.68, 0.56, 2.25), (lx, 2.68, 1.12), m_locker, root, bevel=0.02)

    # 10 Wide Sweeping School Steps rising Left (`x: -2.4 -> +2.2`, top landing `x: -6.8 .. -2.4`, `z = 2.60`)
    n_steps = 10
    step_dx = 0.48
    step_dz = 0.26
    for s in range(n_steps):
        sx = 2.2 - s * step_dx
        sz = (s + 1) * step_dz
        # Solid riser + tread block
        _box(f"Step_{s}", (step_dx + 0.04, 4.4, sz), (sx, 0.6, sz * 0.5), m_tile, root, bevel=0.015)
        _box(f"StepNose_{s}", (0.09, 4.42, 0.04), (sx + step_dx * 0.45, 0.6, sz + 0.01), m_nosing, root, bevel=0.008)

    # Upper Landing Platform (`x: -6.8 .. -2.3, z = 2.60`)
    _box("UpperLanding", (4.8, 4.4, 2.60), (-4.6, 0.6, 1.30), m_tile, root, bevel=0.01)

    # Back-side Wall Handrail (`sloping seamlessly parallel down steps from left-top (-2.35, 3.55) to right-bot (+2.25, 0.95)!`)
    rail_len = math.hypot(n_steps * step_dx, n_steps * step_dz)
    rail_ang = math.atan2(n_steps * step_dz, n_steps * step_dx)
    _cyl("BackHandrailSlope", 0.045, rail_len, (-0.05, 2.72, 2.28), m_rail, root, segs=14, rot=(0, math.radians(90) + rail_ang, 0))
    _cyl("FrontBalusterLow", 0.035, 1.0, (2.25, -1.45, 0.50), m_rail, root, segs=12)
    _cyl("FrontBalusterHigh", 0.035, 1.0, (-2.35, -1.45, 3.10), m_rail, root, segs=12)
    _cyl("FrontLowRailBar", 0.035, rail_len, (-0.05, -1.45, 2.28), m_rail, root, segs=12, rot=(0, math.radians(90) + rail_ang, 0))

    # Ceiling Beam + Glowing Overhead Strip Fixtures
    _box("CeilingSlab", (16.0, 6.6, 0.25), (0, 0.2, 7.2), m_wall, root, bevel=0.0)
    _box("LightBarA", (3.6, 0.45, 0.12), (-3.8, 0.6, 7.02), m_light, root, bevel=0.01)
    _box("LightBarB", (3.6, 0.45, 0.12), (2.2, 0.6, 7.02), m_light, root, bevel=0.01)
    return root


def build_max_house():
    """Builds 3 open-sightline connected residential spaces:
    - Bedroom bay centered near `(0, 0, 0)`: back window at `y = +3.2` (`Three z = -3.2`), intact pane + 18 shards, Bed + Lamp
    - Hallway bay centered at `(x = +22, y = 0, z = 0)`: 18m corridor open on -Y (`Three +Z`) for crisp side tracking
    - Living Room bay centered at `(x = +46, y = 0, z = 0)`: cover spur wall + plush L-Sofa + coffee table + floor arena
    """
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_wood = _mat("HouseWoodFloor", "#5c3f2b", rough=0.48)
    m_wall = _mat("HouseWallSlate", "#384150", rough=0.86)
    m_trim = _mat("HouseTrimCream", "#dcd4c4", rough=0.65)
    m_bed_frame = _mat("BedWalnut", "#442c1d", rough=0.52)
    m_sheet = _mat("BedSheetWhite", "#edeae2", rough=0.85)
    m_duvet = _mat("BedDuvetNavy", "#24354e", rough=0.82)
    m_lamp = _mat("BedLampGlow", "#ffcf82", rough=0.25, emit_hex="#ffb448", emit_s=3.4)
    m_sofa = _mat("LivingSofaCloth", "#464d59", rough=0.84)
    m_rug = _mat("LivingRugBeige", "#8c7f70", rough=0.92)
    m_glass = _mat("WindowGlass", "#9ec8e8", rough=0.06, metal=0.1, alpha=0.35)
    m_frame = _mat("WindowFrameDark", "#1d2129", rough=0.52)

    root = bpy.data.objects.new("MaxHouse", None)
    bpy.context.collection.objects.link(root)

    # =========================================================================
    # BAY 1: MAX'S BEDROOM (center x=0, open front -Y, open ceiling top-right)
    # =========================================================================
    bed_grp = bpy.data.objects.new("BedroomBay", None)
    bpy.context.collection.objects.link(bed_grp)
    bed_grp.parent = root

    _box("BedroomFloor", (11.5, 9.2, 0.24), (0, -0.4, -0.12), m_wood, bed_grp, bevel=0.01)
    # Back Wall (`y = +3.6`) with clean open Window Aperture (`x: -1.4..+1.4, z: 1.0..3.6`)!
    _box("BedBackWallL", (4.35, 0.32, 4.8), (-3.55, 3.6, 2.4), m_wall, bed_grp, bevel=0.01)
    _box("BedBackWallR", (4.35, 0.32, 4.8), (3.55, 3.6, 2.4), m_wall, bed_grp, bevel=0.01)
    _box("BedBackWallBot", (2.85, 0.32, 1.05), (0.0, 3.6, 0.52), m_wall, bed_grp, bevel=0.01)
    _box("BedBackWallTop", (2.85, 0.32, 1.25), (0.0, 3.6, 4.18), m_wall, bed_grp, bevel=0.01)
    # Side Left Wall (`x = -5.5`) & Side Right Wall (`x = +5.5`)
    _box("BedWallL", (0.32, 9.2, 4.8), (-5.55, -0.4, 2.4), m_wall, bed_grp, bevel=0.01)
    _box("BedWallR", (0.32, 9.2, 4.8), (5.55, -0.4, 2.4), m_wall, bed_grp, bevel=0.01)
    _box("BedCeiling", (11.5, 9.2, 0.22), (0, -0.4, 4.9), m_wall, bed_grp, bevel=0.0)

    # Window Trim Frame (`x: -1.4..+1.4, z: 1.05..3.55, y = +3.6`) + Intact Pane + 18 Individual Shards!
    _box("WinSill", (3.05, 0.48, 0.10), (0, 3.55, 1.05), m_trim, bed_grp, bevel=0.02)
    _box("WinHead", (3.05, 0.42, 0.10), (0, 3.58, 3.56), m_trim, bed_grp, bevel=0.02)
    _box("WinJambL", (0.10, 0.42, 2.55), (-1.42, 3.58, 2.30), m_frame, bed_grp, bevel=0.01)
    _box("WinJambR", (0.10, 0.42, 2.55), (1.42, 3.58, 2.30), m_frame, bed_grp, bevel=0.01)
    _box("WinCrossH", (2.78, 0.08, 0.06), (0, 3.60, 2.32), m_frame, bed_grp, bevel=0.005)
    _box("WindowGlassIntact", (2.76, 0.04, 2.42), (0, 3.60, 2.30), m_glass, bed_grp, bevel=0.002)

    rng = random.Random(42)
    for si in range(18):
        sx = rng.uniform(-1.1, 1.1)
        sz = rng.uniform(1.2, 3.3)
        w = rng.uniform(0.18, 0.42)
        h = rng.uniform(0.16, 0.38)
        _box(
            f"GlassShard_{si}", (w, 0.035, h),
            (sx, 3.58, sz), m_glass, bed_grp, bevel=0.003,
            rot=(rng.uniform(-0.3, 0.3), rng.uniform(-0.5, 0.5), rng.uniform(-0.4, 0.4)),
        )

    # Max's Bed against Left Wall (`head against Left Wall x = -5.2, bed extends toward center-left x = -2.4, y = +0.2`)
    # Keeping bed slightly toward -X & +Y leaves huge center & right room for shadow stretching & throwing Max!
    _box("BedFrame", (2.95, 2.05, 0.36), (-3.85, 0.55, 0.28), m_bed_frame, bed_grp, bevel=0.03)
    _box("BedHeadboard", (0.18, 2.15, 1.35), (-5.28, 0.55, 0.72), m_bed_frame, bed_grp, bevel=0.03)
    _box("BedMattress", (2.78, 1.92, 0.28), (-3.80, 0.55, 0.58), m_sheet, bed_grp, bevel=0.05)
    _box("BedBlanket", (2.05, 1.94, 0.31), (-3.42, 0.55, 0.60), m_duvet, bed_grp, bevel=0.05)
    _box("BedPillow", (0.48, 1.15, 0.18), (-4.82, 0.55, 0.78), m_sheet, bed_grp, bevel=0.06)

    # Warm Glowing Nightstand + Bedside Lamp beside Headboard (`y = +2.15`)
    _box("Nightstand", (0.72, 0.72, 0.78), (-4.95, 2.15, 0.39), m_bed_frame, bed_grp, bevel=0.02)
    _cyl("LampBase", 0.12, 0.28, (-4.95, 2.15, 0.92), m_frame, bed_grp, segs=16)
    _cyl("LampShade", 0.22, 0.30, (-4.95, 2.15, 1.18), m_lamp, bed_grp, segs=18)

    # =========================================================================
    # BAY 2: HOUSE HALLWAY CORRIDOR (`center x = +22.0, runs along X from +12..+32, open -Y camera side!`)
    # =========================================================================
    hall_grp = bpy.data.objects.new("HallwayBay", None)
    bpy.context.collection.objects.link(hall_grp)
    hall_grp.parent = root
    hx = 22.0

    _box("HallFloor", (22.0, 4.4, 0.24), (hx, 0.0, -0.12), m_wood, hall_grp, bevel=0.01)
    _box("HallBackWall", (22.0, 0.30, 4.6), (hx, 2.15, 2.3), m_wall, hall_grp, bevel=0.01)
    _box("HallBaseboard", (22.0, 0.34, 0.22), (hx, 2.12, 0.11), m_trim, hall_grp, bevel=0.01)
    _box("HallCeiling", (22.0, 4.4, 0.22), (hx, 0.0, 4.7), m_wall, hall_grp, bevel=0.0)
    # Framed Corridor Wall Art + Warm Sconces (`visual motion reference markers for fast tracking!`)
    for fi in range(6):
        fx = 13.5 + fi * 3.4
        _box(f"HallFrame_{fi}", (0.95, 0.08, 1.15), (fx, 1.98, 2.05), m_frame, hall_grp, bevel=0.02)
        _box(f"HallArt_{fi}", (0.78, 0.10, 0.96), (fx, 1.97, 2.05), m_trim, hall_grp, bevel=0.01)
        _box(f"HallLamp_{fi}", (0.28, 0.14, 0.28), (fx + 1.7, 1.95, 2.85), m_lamp, hall_grp, bevel=0.02)

    # =========================================================================
    # BAY 3: HOUSE LIVING ROOM (`center x = +48.0, 14m wide x 12m deep, cover wall + L-Sofa + wide shield arena`)
    # =========================================================================
    liv_grp = bpy.data.objects.new("LivingRoomBay", None)
    bpy.context.collection.objects.link(liv_grp)
    liv_grp.parent = root
    lx = 48.0

    _box("LivingFloor", (16.0, 13.0, 0.24), (lx, 0.0, -0.12), m_wood, liv_grp, bevel=0.01)
    _box("LivingRug", (8.2, 6.2, 0.03), (lx + 0.5, 0.4, 0.015), m_rug, liv_grp, bevel=0.01)
    _box("LivingBackWall", (16.0, 0.34, 5.8), (lx, 6.2, 2.9), m_wall, liv_grp, bevel=0.01)
    _box("LivingLeftWall", (0.34, 13.0, 5.8), (lx - 7.8, 0.0, 2.9), m_wall, liv_grp, bevel=0.01)
    _box("LivingRightWall", (0.34, 13.0, 5.8), (lx + 7.8, 0.0, 2.9), m_wall, liv_grp, bevel=0.01)
    _box("LivingCeiling", (16.0, 13.0, 0.24), (lx, 0.0, 5.9), m_wall, liv_grp, bevel=0.0)

    # Interior Cover Pillar / Half Wall (`x = lx - 3.6, y = +1.2`) where Max's shadow drags him behind cover!
    _box("LivingCoverWall", (2.4, 0.42, 3.2), (lx - 3.6, 1.4, 1.6), m_wall, liv_grp, bevel=0.03)
    _box("LivingCoverTrim", (2.46, 0.48, 0.18), (lx - 3.6, 1.4, 0.09), m_trim, liv_grp, bevel=0.01)

    # Plush 3-Seater Sofa (`x = lx + 2.8, y = +1.8`) where Shadow throws Max behind Sofa to dodge claw attack!
    _box("SofaBase", (3.6, 1.35, 0.45), (lx + 2.8, 1.8, 0.24), m_sofa, liv_grp, bevel=0.06)
    _box("SofaBackrest", (3.6, 0.38, 1.10), (lx + 2.8, 2.30, 0.78), m_sofa, liv_grp, bevel=0.08)
    _box("SofaArmL", (0.36, 1.35, 0.82), (lx + 1.15, 1.8, 0.42), m_sofa, liv_grp, bevel=0.07)
    _box("SofaArmR", (0.36, 1.35, 0.82), (lx + 4.45, 1.8, 0.42), m_sofa, liv_grp, bevel=0.07)

    # Glowing Corner Floor Lamp (`practical amber room lighting`)
    _cyl("LivLampPole", 0.05, 2.35, (lx - 6.2, 4.8, 1.18), m_frame, liv_grp, segs=12)
    _cyl("LivLampShade", 0.34, 0.42, (lx - 6.2, 4.8, 2.45), m_lamp, liv_grp, segs=18)

    return root


def render_sets_preview():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Stage Bedroom + School Staircase side-by-side cleanly for visual Cycles check
    st = build_school_staircase()
    st.location = (-13.0, 0.0, 0.0)
    # Append Bedroom bay only in preview
    # Actually simplest: import max_house_v4 & scale/place beside staircase!
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_TOWN, "max_house_v4.glb"))
    for ob in bpy.data.objects:
        if ob.parent is None and ("MaxHouse" in ob.name or "Bedroom" in ob.name or "Living" in ob.name):
            ob.location.x += 5.0

    w = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.12, 0.14, 0.19, 1.0)
    w.node_tree.nodes["Background"].inputs[1].default_value = 1.1

    ld = bpy.data.lights.new("SunKey", type="SUN")
    ld.energy = 2.8
    ld.color = (1.0, 0.92, 0.80)
    lo = bpy.data.objects.new("SunKey", ld)
    bpy.context.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(52), 0, math.radians(-28))

    cam_d = bpy.data.cameras.new("SetsCam")
    cam_d.lens = 28.0
    cam_o = bpy.data.objects.new("SetsCam", cam_d)
    bpy.context.collection.objects.link(cam_o)
    cam_o.location = (-3.0, -24.0, 7.5)
    cam_o.rotation_euler = (Vector((-3.0, 1.0, 1.8)) - cam_o.location).to_track_quat("-Z", "Y").to_euler()

    sc = bpy.context.scene
    sc.camera = cam_o
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception:
        pass
    sc.render.resolution_x = 1440
    sc.render.resolution_y = 720
    sc.render.filepath = OUT_PREVIEW
    os.makedirs(os.path.dirname(OUT_PREVIEW), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print(f"SETS PREVIEW SAVED -> {OUT_PREVIEW}")


def main():
    build_training_dummy()
    export_glb(os.path.join(OUT_PROPS, "training_dummy_v4.glb"))

    build_school_staircase()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/School/school_staircase_v4.blend"))
    export_glb(os.path.join(OUT_TOWN, "school_staircase_v4.glb"))

    build_max_house()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/House/max_house_v4.blend"))
    export_glb(os.path.join(OUT_TOWN, "max_house_v4.glb"))

    render_sets_preview()
    print("REEL004_ASSETS_OK")


if __name__ == "__main__":
    main()
