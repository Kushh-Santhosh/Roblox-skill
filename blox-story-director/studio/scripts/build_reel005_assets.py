"""Builds & exports all custom Reel 005 ('The Grandma Who Never Forgot Her Love') Blender sets & hero props:
1. `public/v2/town/grandma_house_v5.glb` — Connected House Hallway + Grandma's Bedroom with openable hinged
   oak door (`BedroomDoorPivot`), lavender-quilted bed, bedside table + lamp, quilted armchair + footstool,
   mullioned window + curtains, wall clock (`ClockHourHand`, `ClockMinHand`), and framed family photos.
2. `public/v2/town/grandma_kitchen_v5.glb` — Sunny Flashback Kitchen (`butcher-block counter, rolling pin,
   flour bowl & flour dust patches, baking sheet w/ golden cookies, sunny window`) for Shot 9 & album photo!
3. `public/v2/props/reel005_props_v5.glb` + high-res handwritten Notebook & Photo Album textures (`Pillow`):
   - `GrandmaNotebook` (`worn old brown leather cover, dark brown thread spine, cream aged lined pages,
     animated PageTurnPivot, repeated memory entries texture & final handwritten note texture!`)
   - `PhotoAlbum` (`worn cloth album, animated page-turn pivot, cookies/birthday/beach spreads`)
   - `FlowerBouquet` (`pastel lavender/pink flowers wrapped in kraft paper + cream ribbon`)
4. Renders clean multi-angle Cycles preview PNGs in `07_PROJECTS/Video 005/` for creator approval!
"""
import math
import os
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
OUT_TOWN = os.path.join(ROOT_STUDIO, "three_studio/public/v2/town")
OUT_PROPS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/props")
TEX_DIR = os.path.join(ROOT_STUDIO, "three_studio/public/v2/tex")
OUT_PROJ = os.path.join(ROOT_STUDIO, "07_PROJECTS/Video 005")
os.makedirs(OUT_TOWN, exist_ok=True)
os.makedirs(OUT_PROPS, exist_ok=True)
os.makedirs(OUT_PROJ, exist_ok=True)


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def _mat(name, col_hex, rough=0.68, metal=0.0, alpha=1.0, emit_hex=None, emit_s=0.0):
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


def _mat_img(name, img_path, rough=0.65):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(img_path, check_existing=True)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def _mat_pbr_tex(name, prefix, tint_rgb=(1.0, 1.0, 1.0), uv_scale=1.0, rough_mult=1.0, norm_str=0.8):
    """Builds a real 2K PBR Cycles+GLB material from `public/v2/tex/{prefix}_{diff,nor,rough}`."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    diff_p = os.path.join(TEX_DIR, f"{prefix}_diff.jpg")
    nor_p = os.path.join(TEX_DIR, f"{prefix}_nor.png")
    rough_p = os.path.join(TEX_DIR, f"{prefix}_rough.jpg")

    if os.path.exists(diff_p):
        t_diff = nt.nodes.new("ShaderNodeTexImage")
        t_diff.image = bpy.data.images.load(diff_p, check_existing=True)
        nt.links.new(mp.outputs["Vector"], t_diff.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (tint_rgb[0], tint_rgb[1], tint_rgb[2], 1.0)
        nt.links.new(t_diff.outputs["Color"], mix.inputs[6])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    if os.path.exists(rough_p):
        t_r = nt.nodes.new("ShaderNodeTexImage")
        t_r.image = bpy.data.images.load(rough_p, check_existing=True)
        t_r.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t_r.inputs["Vector"])
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = rough_mult
        nt.links.new(t_r.outputs["Color"], mul.inputs[0])
        nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])

    if os.path.exists(nor_p):
        t_n = nt.nodes.new("ShaderNodeTexImage")
        t_n.image = bpy.data.images.load(nor_p, check_existing=True)
        t_n.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t_n.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = norm_str
        nt.links.new(t_n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    return m


def _mat_fabric(name, col_hex, scale=55.0, bump_str=0.14):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(col_hex)
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Sheen Weight"].default_value = 0.35
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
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


def _sph(name, rad, loc, mat, parent=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=rad, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _plane_uv(name, w, h, loc, mat, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _disc_uv(name, rad, loc, mat, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_circle_add(vertices=36, radius=rad, fill_type="NGON", location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    uv_layer = ob.data.uv_layers.new(name="UVMap")
    verts = ob.data.vertices
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            v = verts[ob.data.loops[li].vertex_index].co
            uv_layer.data[li].uv = (0.5 + (v.x / (2.0 * rad)), 0.5 + (v.y / (2.0 * rad)))
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _cone(name, r_bot, r_top, h, loc, mat, parent=None, segs=22, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r_bot, radius2=r_top, depth=h, location=loc, rotation=rot)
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
                        uv_layer.data[li].uv = (v.x * 0.45, v.y * 0.45)
                    elif ax >= ay:
                        uv_layer.data[li].uv = (v.y * 0.45, v.z * 0.45)
                    else:
                        uv_layer.data[li].uv = (v.x * 0.45, v.z * 0.45)


def export_glb(path):
    _uv_all()
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"EXPORTED -> {path} ({os.path.getsize(path)//1024} KB)")


def _find_handwriting_font(size):
    return None


def get_paper_texture_paths():
    return (
        os.path.join(OUT_PROPS, "nb_entries_page.png"),
        os.path.join(OUT_PROPS, "nb_final_page.png"),
        os.path.join(OUT_PROPS, "album_memories_side.png"),
    )


def render_family_wall_photos():
    """Renders 4 additional unique 3D family photos (`total 5 unique photos w/ cookies_flashback_photo.png`)."""
    import sys
    sys.path.insert(0, os.path.join(ROOT_STUDIO, "three_studio/scripts"))
    sys.path.insert(0, os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family"))
    from export_reel005_cast import build_noah, build_grandma_rose
    from build_family import build_mom

    def _snap(out_file, setup_fn, bg_rgb=(0.94, 0.89, 0.82)):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        setup_fn()
        for nm, loc, en in [("Key", (-2.8, -4.5, 4.0), 780.0), ("Fill", (3.2, -3.5, 3.0), 420.0)]:
            ld = bpy.data.lights.new(nm, type="AREA")
            ld.energy = en; ld.size = 3.6; ld.color = (1.0, 0.94, 0.86)
            lo = bpy.data.objects.new(nm, ld)
            bpy.context.collection.objects.link(lo)
            lo.location = loc
            lo.rotation_euler = (math.radians(60), 0, math.radians(-24 if loc[0] < 0 else 24))
        w = bpy.data.worlds.new("WP")
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes["Background"].inputs["Color"].default_value = (*bg_rgb, 1.0)
        w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.85
        cd = bpy.data.cameras.new("C")
        cd.lens = 42.0
        co = bpy.data.objects.new("C", cd)
        bpy.context.collection.objects.link(co)
        co.location = (0.0, -3.85, 1.75)
        co.rotation_euler = (math.radians(85), 0, 0)
        sc = bpy.context.scene
        sc.camera = co; sc.render.engine = "CYCLES"
        try:
            sc.cycles.device = "GPU"
            bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "METAL"
        except Exception:
            pass
        sc.cycles.samples = 24
        sc.render.resolution_x = 640
        sc.render.resolution_y = 512
        out_p = os.path.join(OUT_PROPS, out_file)
        sc.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"PHOTO -> {out_p}")
        return out_p

    def p1():
        # Bedside photo: Grandma Rose + Noah smiling together on warm wood porch
        bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 2.2, 0), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(_mat("Bg1", "#d9c2a8", rough=0.85))
        build_grandma_rose("GrandmaP", (-0.65, 0, 0), yaw_deg=-10.0)
        build_noah("NoahP", (0.65, 0, 0), yaw_deg=10.0, scale=0.86)

    def p2():
        # Wall portrait 0: Full Family Portrait (Mom + Grandma Rose + Noah)
        bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 2.2, 0), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(_mat("Bg2", "#dce4ea", rough=0.85))
        build_mom("MomF", (-1.15, 0.25, 0), yaw_deg=-12.0)
        build_grandma_rose("GrandmaF", (0.0, 0.0, 0), yaw_deg=0.0)
        build_noah("NoahF", (1.12, 0.2, 0), yaw_deg=12.0, scale=0.84)

    def p3():
        # Wall portrait 2: Sunny Outdoor Park Day (blue sky backdrop + green grass + Grandma & Young Noah)
        bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 3.0, 0), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(_mat("SkyP", "#8ccaf5", rough=0.9))
        bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
        bpy.context.active_object.data.materials.append(_mat("GrassP", "#6da856", rough=0.9))
        build_grandma_rose("GrandmaO", (-0.65, 0, 0), yaw_deg=-8.0)
        build_noah("YoungNoahO", (0.60, 0, 0), yaw_deg=14.0, scale=0.70)

    def p4():
        # Hallway frame: Mom + Young Noah smiling warmly in golden indoor room
        bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 2.2, 0), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(_mat("Bg4", "#f0dec4", rough=0.85))
        build_mom("MomH", (-0.62, 0, 0), yaw_deg=-12.0)
        build_noah("NoahH", (0.58, 0, 0), yaw_deg=14.0, scale=0.72)

    return {
        "table": _snap("photo_grandma_noah_table.png", p1),
        "family": _snap("photo_family_portrait.png", p2),
        "cookies": os.path.join(OUT_PROPS, "cookies_flashback_photo.png"),
        "park": _snap("photo_park_picnic.png", p3, bg_rgb=(0.62, 0.84, 0.98)),
        "hall": _snap("photo_mom_young_noah.png", p4),
    }


def build_grandma_house(photos=None):
    """Connected Bedroom + Hallway w/ 2K PBR textures, minimalist warm cove/sconce lights, numbered clock, and 5 unique photos."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if photos is None:
        photos = {
            "table": os.path.join(OUT_PROPS, "photo_grandma_noah_table.png"),
            "family": os.path.join(OUT_PROPS, "photo_family_portrait.png"),
            "cookies": os.path.join(OUT_PROPS, "cookies_flashback_photo.png"),
            "park": os.path.join(OUT_PROPS, "photo_park_picnic.png"),
            "hall": os.path.join(OUT_PROPS, "photo_mom_young_noah.png"),
        }

    m_wood_fl = _mat_pbr_tex("BedroomWoodFloor", "wood_floor", tint_rgb=(0.94, 0.84, 0.72), uv_scale=1.6, rough_mult=0.72, norm_str=0.85)
    m_wall = _mat_pbr_tex("BedroomWallCream", "plaster", tint_rgb=(0.98, 0.95, 0.90), uv_scale=1.4, rough_mult=1.05, norm_str=0.55)
    m_oak = _mat_pbr_tex("FurnitureOak", "wood_planks", tint_rgb=(0.72, 0.52, 0.36), uv_scale=1.2, rough_mult=0.78, norm_str=0.75)
    m_trim = _mat("BedroomTrimWhite", "#f6f2ea", rough=0.48)
    m_lav_quilt = _mat_fabric("BedLavenderQuilt", "#a892c8", scale=60.0, bump_str=0.18)
    m_sheet = _mat_fabric("BedCreamSheet", "#f7f3eb", scale=55.0, bump_str=0.12)
    m_chair = _mat_fabric("ArmchairFabric", "#bfa8d4", scale=52.0, bump_str=0.20)
    m_curtain = _mat_fabric("CurtainSheer", "#f4eee4", scale=45.0, bump_str=0.14)
    m_lamp_shade = _mat("LampWarmShade", "#ffeed0", rough=0.40, emit_hex="#ffcf88", emit_s=2.8)
    m_warm_led = _mat("MinimalWarmLED", "#ffd6a0", rough=0.25, emit_hex="#ffbb70", emit_s=2.4)
    m_brass = _mat("BrassMetal", "#c9a65b", rough=0.26, metal=0.86)
    m_clock_face = _mat_img("ClockCreamFace", os.path.join(OUT_PROPS, "clock_dial_v5.png"), rough=0.36)
    m_clock_hand = _mat("ClockHandDark", "#1d2028", rough=0.3)
    m_hall_rug = _mat_fabric("HallRunnerRug", "#9a5f68", scale=48.0, bump_str=0.22)
    m_ceram = _mat("VaseCeramic", "#f2ece2", rough=0.28)
    m_petal = _mat("VaseLavender", "#b48ce0", rough=0.65)
    m_stem = _mat("VaseGreenStem", "#4b7a44", rough=0.7)

    m_pic_table = _mat_img("PicTable", photos["table"], rough=0.45) if os.path.exists(photos["table"]) else _mat("PicFb1", "#e6c8a8")
    m_pic_family = _mat_img("PicFamily", photos["family"], rough=0.45) if os.path.exists(photos["family"]) else _mat("PicFb2", "#d8c4ae")
    m_pic_cookies = _mat_img("PicCookies", photos["cookies"], rough=0.45) if os.path.exists(photos["cookies"]) else _mat("PicFb3", "#e6c8a8")
    m_pic_park = _mat_img("PicPark", photos["park"], rough=0.45) if os.path.exists(photos["park"]) else _mat("PicFb4", "#c8e0c4")
    m_pic_hall = _mat_img("PicHall", photos["hall"], rough=0.45) if os.path.exists(photos["hall"]) else _mat("PicFb5", "#e2ceb8")

    root = bpy.data.objects.new("GrandmaHouse", None)
    bpy.context.collection.objects.link(root)

    # 1. BEDROOM FLOOR & CEILING (`Blender Y: -3.8 (open front) .. +4.0 (door+window wall), Z: 0..4.6`)
    _box("BedroomFloor", (9.2, 8.2, 0.20), (0, 0.1, -0.10), m_wood_fl, root, bevel=0.01)
    _box("BedroomCeiling", (9.2, 8.2, 0.20), (0, 0.1, 4.70), m_wall, root, bevel=0.01)

    # Left Wall (`x = -4.5`), Right Wall (`x = +4.5`)
    _box("BedWallLeft", (0.24, 8.2, 4.8), (-4.5, 0.1, 2.3), m_wall, root, bevel=0.01)
    _box("BedWallRight", (0.24, 8.2, 4.8), (4.5, 0.1, 2.3), m_wall, root, bevel=0.01)
    _box("BedBaseboardL", (0.06, 8.0, 0.18), (-4.35, 0.1, 0.09), m_trim, root, bevel=0.01)
    _box("BedBaseboardR", (0.06, 8.0, 0.18), (4.35, 0.1, 0.09), m_trim, root, bevel=0.01)

    # Back Wall @ Blender Y = +4.0 (`Three z = -4.0`, exact edge-to-edge abutting w/ bevel=0 -> zero gap, zero coplanar Z-fighting!)
    _box("BackWall_L", (1.32, 0.24, 4.60), (-3.84, 4.0, 2.30), m_wall, root, bevel=0.0)
    _box("BackWall_DoorHeader", (1.56, 0.24, 1.85), (-2.40, 4.0, 3.675), m_wall, root, bevel=0.0)
    _box("BackWall_Mid", (2.22, 0.24, 4.60), (-0.51, 4.0, 2.30), m_wall, root, bevel=0.0)
    _box("BackWall_WinUnder", (2.40, 0.24, 1.00), (1.80, 4.0, 0.50), m_wall, root, bevel=0.0)
    _box("BackWall_WinOver", (2.40, 0.24, 1.20), (1.80, 4.0, 4.00), m_wall, root, bevel=0.0)
    _box("BackWall_R", (1.50, 0.24, 4.60), (3.75, 4.0, 2.30), m_wall, root, bevel=0.0)

    # Minimalist aesthetic warm LED wall sconces / indirect cove bars in Bedroom
    _box("BedHeadboardGlowLED", (0.04, 2.15, 0.045), (-4.28, 0.65, 1.62), m_warm_led, root, bevel=0.01)
    _box("WinBackGlowLED_L", (0.04, 0.04, 3.10), (0.22, 3.84, 1.95), m_warm_led, root, bevel=0.01)
    _box("WinBackGlowLED_R", (0.04, 0.04, 3.10), (3.38, 3.84, 1.95), m_warm_led, root, bevel=0.01)
    _box("RightWallSconceLED", (0.04, 1.80, 0.04), (4.35, 1.48, 3.05), m_warm_led, root, bevel=0.01)

    # Door Frame + Openable Hinged Bedroom Door
    _box("DoorFrameL", (0.12, 0.28, 2.75), (-3.18, 4.0, 1.38), m_trim, root, bevel=0.01)
    _box("DoorFrameR", (0.12, 0.28, 2.75), (-1.62, 4.0, 1.38), m_trim, root, bevel=0.01)
    _box("DoorFrameTop", (1.68, 0.28, 0.14), (-2.40, 4.0, 2.78), m_trim, root, bevel=0.01)

    door_pivot = bpy.data.objects.new("BedroomDoorPivot", None)
    bpy.context.collection.objects.link(door_pivot)
    door_pivot.parent = root
    door_pivot.location = (-3.12, 3.92, 0.0)
    _box("DoorLeaf", (1.44, 0.09, 2.68), (0.72, 0.0, 1.34), m_oak, door_pivot, bevel=0.015)
    _sph("DoorKnobIn", 0.06, (1.28, -0.08, 1.22), m_brass, door_pivot)
    _sph("DoorKnobOut", 0.06, (1.28, 0.08, 1.22), m_brass, door_pivot)

    # Window Frame + Cross Mullions + Sheer Curtains
    _box("WinSill", (2.68, 0.34, 0.10), (1.80, 3.96, 1.02), m_trim, root, bevel=0.01)
    _box("WinTopTrim", (2.68, 0.30, 0.12), (1.80, 3.96, 3.42), m_trim, root, bevel=0.01)
    _box("WinMullV", (0.06, 0.12, 2.38), (1.80, 4.0, 2.22), m_trim, root, bevel=0.005)
    _box("WinMullH", (2.42, 0.12, 0.06), (1.80, 4.0, 2.22), m_trim, root, bevel=0.005)
    _cyl("CurtainRod", 0.025, 3.2, (1.80, 3.76, 3.58), m_brass, root, segs=12, rot=(0, math.pi / 2, 0))
    _box("CurtainL", (0.58, 0.16, 3.25), (0.58, 3.76, 1.95), m_curtain, root, bevel=0.04)
    _box("CurtainR", (0.58, 0.16, 3.25), (3.02, 3.76, 1.95), m_curtain, root, bevel=0.04)

    # 2. GRANDMA'S COZY BED
    _box("BedFrameBase", (2.65, 1.95, 0.38), (-2.85, 0.65, 0.25), m_oak, root, bevel=0.03)
    _box("BedHeadboard", (0.18, 2.04, 1.52), (-4.12, 0.65, 0.78), m_oak, root, bevel=0.03)
    _box("BedFootboard", (0.14, 2.00, 0.85), (-1.52, 0.65, 0.44), m_oak, root, bevel=0.03)
    _box("BedMattress", (2.45, 1.82, 0.34), (-2.82, 0.65, 0.58), m_sheet, root, bevel=0.06)
    _box("BedQuilt", (1.82, 1.86, 0.36), (-2.48, 0.65, 0.61), m_lav_quilt, root, bevel=0.07)
    _box("BedPillowA", (0.48, 0.72, 0.22), (-3.68, 0.26, 0.82), m_sheet, root, bevel=0.07)
    _box("BedPillowB", (0.48, 0.72, 0.22), (-3.68, 1.04, 0.82), m_sheet, root, bevel=0.07)

    # 3. BEDSIDE TABLE + GLOWING LAMP + UNIQUE PHOTO 1 (`Grandma Rose + Noah table frame`)
    _box("NightstandBody", (0.86, 0.74, 0.78), (-0.45, 3.32, 0.39), m_oak, root, bevel=0.025)
    _box("NightstandTop", (0.94, 0.82, 0.08), (-0.45, 3.32, 0.80), m_oak, root, bevel=0.02)
    _cyl("BedLampBase", 0.14, 0.28, (-0.70, 3.42, 0.98), m_brass, root, segs=16)
    _cyl("BedLampShade", 0.22, 0.32, (-0.70, 3.42, 1.24), m_lamp_shade, root, segs=20)
    _box("SideTableFrame", (0.28, 0.05, 0.34), (-0.18, 3.45, 1.01), m_oak, root, bevel=0.01, rot=(math.radians(-12), 0, math.radians(-18)))
    _plane_uv("SideTablePic", 0.22, 0.26, (-0.19, 3.418, 1.01), m_pic_table, root, rot=(math.radians(78), 0, math.radians(-18)))

    # 4. GRANDMA'S QUILTED ARMCHAIR
    chair_grp = bpy.data.objects.new("GrandmaArmchair", None)
    bpy.context.collection.objects.link(chair_grp)
    chair_grp.parent = root
    chair_grp.location = (1.95, 1.65, 0.0)
    chair_grp.rotation_euler = (0, 0, math.radians(-125))
    _box("ChairSeat", (1.28, 1.16, 0.42), (0, 0, 0.34), m_chair, chair_grp, bevel=0.08)
    _box("ChairBack", (1.28, 0.34, 1.22), (0, 0.48, 0.86), m_chair, chair_grp, bevel=0.09)
    _box("ChairArmL", (0.26, 1.12, 0.62), (-0.56, 0.04, 0.56), m_chair, chair_grp, bevel=0.07)
    _box("ChairArmR", (0.26, 1.12, 0.62), (0.56, 0.04, 0.56), m_chair, chair_grp, bevel=0.07)
    for lx in (-0.48, 0.48):
        for ly in (-0.44, 0.44):
            _cyl(f"ChairLeg_{lx}_{ly}", 0.05, 0.20, (lx, ly, 0.10), m_oak, chair_grp, segs=10)

    # 5. DETAILED NUMBERED WALL CLOCK + 3 MORE UNIQUE FAMILY PHOTOS ON BEDROOM WALLS
    _cyl("ClockRim", 0.36, 0.08, (-0.50, 3.85, 2.75), m_oak, root, segs=28, rot=(math.pi / 2, 0, 0))
    _disc_uv("ClockDial", 0.31, (-0.50, 3.798, 2.75), m_clock_face, root, rot=(math.pi / 2, 0, 0))
    _box("ClockHourHand", (0.025, 0.02, 0.15), (-0.50, 3.775, 2.81), m_clock_hand, root, bevel=0.004)
    _box("ClockMinHand", (0.018, 0.02, 0.22), (-0.41, 3.770, 2.75), m_clock_hand, root, bevel=0.004, rot=(0, math.pi / 2, 0))

    # WallFrame 0 (above nightstand: Family Portrait), WallFrame 1 (right wall front: Cookies), WallFrame 2 (right wall back: Park Day)
    _box("WallFrame_0", (0.74, 0.06, 0.60), (-0.50, 3.85, 1.88), m_oak, root, bevel=0.015)
    _plane_uv("WallPic_0", 0.62, 0.48, (-0.50, 3.812, 1.88), m_pic_family, root, rot=(math.pi / 2, 0, 0))

    _box("WallFrame_1", (0.06, 0.72, 0.60), (4.36, 0.80, 2.25), m_oak, root, bevel=0.015)
    _plane_uv("WallPic_1", 0.60, 0.48, (4.322, 0.80, 2.25), m_pic_cookies, root, rot=(math.pi / 2, 0, -math.pi / 2))

    _box("WallFrame_2", (0.06, 0.72, 0.60), (4.36, 2.15, 2.25), m_oak, root, bevel=0.015)
    _plane_uv("WallPic_2", 0.60, 0.48, (4.322, 2.15, 2.25), m_pic_park, root, rot=(math.pi / 2, 0, -math.pi / 2))

    # 6. HOUSE HALLWAY (`textured wood + plaster + minimalist wall sconces + vase + unique Mom+YoungNoah photo`)
    _box("HallFloor", (4.8, 8.2, 0.20), (-2.35, 8.1, -0.10), m_wood_fl, root, bevel=0.01)
    _box("HallCeiling", (4.8, 8.2, 0.20), (-2.35, 8.1, 4.70), m_wall, root, bevel=0.01)
    _box("HallWallLeft", (0.24, 8.2, 4.8), (-4.5, 8.1, 2.3), m_wall, root, bevel=0.01)
    _box("HallWallRight", (0.24, 8.2, 4.8), (-0.15, 8.1, 2.3), m_wall, root, bevel=0.01)
    _box("HallBaseboardL", (0.06, 8.0, 0.16), (-4.35, 8.1, 0.08), m_trim, root, bevel=0.01)
    _box("HallBaseboardR", (0.06, 8.0, 0.16), (-0.30, 8.1, 0.08), m_trim, root, bevel=0.01)
    _box("HallRunner", (1.65, 6.8, 0.025), (-2.35, 7.8, 0.012), m_hall_rug, root, bevel=0.005)
    _box("HallTable", (0.62, 1.45, 0.84), (-0.58, 7.2, 0.42), m_oak, root, bevel=0.02)
    _cyl("HallVase", 0.11, 0.26, (-0.58, 7.2, 0.97), m_ceram, root, segs=18)
    _cyl("HallVaseStem", 0.015, 0.20, (-0.58, 7.2, 1.14), m_stem, root, segs=8)
    _sph("HallVaseBloom", 0.085, (-0.58, 7.2, 1.24), m_petal, root, scale=(1.2, 1.2, 0.8))

    _box("HallPhotoFrame", (0.06, 0.76, 0.62), (-0.28, 7.2, 2.15), m_oak, root, bevel=0.01)
    _plane_uv("HallPhotoPic", 0.64, 0.50, (-0.318, 7.2, 2.15), m_pic_hall, root, rot=(math.pi / 2, 0, -math.pi / 2))

    # Minimalist warm vertical LED wall sconces framing hallway entrance & walls
    _box("HallSconceL", (0.04, 0.04, 1.65), (-4.35, 6.4, 2.25), m_warm_led, root, bevel=0.01)
    _box("HallSconceR", (0.04, 0.04, 1.65), (-0.30, 5.5, 2.25), m_warm_led, root, bevel=0.01)
    _cyl("HallPendant", 0.24, 0.22, (-2.35, 7.2, 4.15), m_lamp_shade, root, segs=18)

    export_glb(os.path.join(OUT_TOWN, "grandma_house_v5.glb"))
    return root


def build_grandma_kitchen():
    """Sunny Flashback Kitchen (`butcher-block island, flour bowl, cookie tray w/ baked cookies, sunny window`)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_wall = _mat("KitWallPastel", "#f5ebd8", rough=0.82)
    m_cab = _mat("KitCabinetSage", "#9bb8a8", rough=0.62)
    m_wood = _mat("KitCounterWood", "#c99562", rough=0.45)
    m_tile = _mat("KitFloorTile", "#e2d6c4", rough=0.48)
    m_tray = _mat("KitCookieTray", "#8c929c", rough=0.32, metal=0.82)
    m_cookie = _mat("KitCookieGold", "#c68542", rough=0.72)
    m_chip = _mat("KitChocChip", "#3a2214", rough=0.55)
    m_flour = _mat("KitWhiteFlour", "#faf8f4", rough=0.92)
    m_bowl = _mat("KitCreamBowl", "#f4efe6", rough=0.25)

    root = bpy.data.objects.new("GrandmaKitchen", None)
    bpy.context.collection.objects.link(root)

    _box("KitFloor", (8.0, 7.0, 0.20), (0, 0, -0.10), m_tile, root, bevel=0.01)
    _box("KitBackWall", (8.0, 0.24, 4.4), (0, 2.8, 2.2), m_wall, root, bevel=0.01)
    _box("KitLeftWall", (0.24, 7.0, 4.4), (-3.9, 0, 2.2), m_wall, root, bevel=0.01)
    _box("KitBackCab", (6.8, 0.78, 1.05), (0, 2.30, 0.52), m_cab, root, bevel=0.02)
    _box("KitBackTop", (6.9, 0.84, 0.08), (0, 2.30, 1.08), m_wood, root, bevel=0.02)

    # Central Baking Island (`center stage @ (0, 0, 0)`)
    _box("IslandBase", (2.8, 1.15, 0.84), (0, -0.25, 0.42), m_cab, root, bevel=0.03)
    _box("IslandTop", (2.95, 1.30, 0.09), (0, -0.25, 0.88), m_wood, root, bevel=0.02)

    # Cookie Baking Tray + 6 Golden Chocolate-Chip Cookies (`on center of island`)
    _box("CookieTray", (0.76, 0.56, 0.03), (-0.38, -0.25, 0.94), m_tray, root, bevel=0.008)
    for cx, cy in [(-0.56, -0.38), (-0.38, -0.38), (-0.20, -0.38), (-0.56, -0.12), (-0.38, -0.12), (-0.20, -0.12)]:
        _cyl(f"Cookie_{cx}_{cy}", 0.072, 0.026, (cx, cy, 0.968), m_cookie, root, segs=16)
        _sph(f"Chip_{cx}_{cy}", 0.015, (cx + 0.02, cy - 0.01, 0.982), m_chip, root)

    # Mixing Bowl + Wooden Rolling Pin + Flour Mound & Dusting
    _cyl("MixingBowl", 0.20, 0.13, (0.58, -0.18, 0.99), m_bowl, root, segs=24)
    _cyl("FlourInBowl", 0.17, 0.05, (0.58, -0.18, 1.03), m_flour, root, segs=20)
    _cyl("RollingPin", 0.045, 0.46, (0.08, -0.52, 0.97), m_wood, root, segs=16, rot=(0, math.pi / 2, 0.25))
    _sph("FlourDustA", 0.18, (0.12, -0.18, 0.93), m_flour, root, scale=(1.4, 1.1, 0.14))
    _sph("FlourDustB", 0.14, (-0.12, -0.55, 0.93), m_flour, root, scale=(1.3, 1.2, 0.12))

    export_glb(os.path.join(OUT_TOWN, "grandma_kitchen_v5.glb"))
    return root


def render_kitchen_cookie_photo():
    """Renders an adorable high-res Flashback Photograph (`GrandmaBake + YoungNoah covered in flour in Kitchen`)!"""
    import sys
    sys.path.insert(0, os.path.join(ROOT_STUDIO, "three_studio/scripts"))
    from export_reel005_cast import build_noah, build_grandma_rose

    build_grandma_kitchen()
    build_grandma_rose("GrandmaBake", (-0.82, 0.65, 0.0), yaw_deg=-15.0, baking_flour=True)
    build_noah("YoungNoah", (0.78, 0.60, 0.28), yaw_deg=16.0, scale=0.72, baking_flour=True)

    for name, loc, e in [
        ("SunKey", (-3.5, -5.0, 4.8), 1100.0),
        ("Fill", (4.0, -4.0, 3.2), 520.0),
    ]:
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = e
        ld.size = 4.0
        ld.color = (1.0, 0.93, 0.82)
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (math.radians(58), 0, math.radians(-26 if loc[0] < 0 else 26))

    world = bpy.data.worlds.new("WK")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.98, 0.91, 0.80, 1.0)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.85

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 38.0
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.collection.objects.link(co)
    co.location = (0.0, -3.55, 1.62)
    co.rotation_euler = (math.radians(82), 0, 0)

    sc = bpy.context.scene
    sc.camera = co
    sc.render.engine = "CYCLES"
    try:
        sc.cycles.device = "GPU"
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "METAL"
    except Exception:
        pass
    sc.cycles.samples = 48
    sc.render.resolution_x = 1024
    sc.render.resolution_y = 1024
    photo_path = os.path.join(OUT_PROPS, "cookies_flashback_photo.png")
    sc.render.filepath = photo_path
    bpy.ops.render.render(write_still=True)
    print(f"COOKIES FLASHBACK PHOTO -> {photo_path}")
    return photo_path


def build_props_pack(entries_path, final_path, album_side_path, cookies_photo_path):
    """Exports `reel005_props_v5.glb`: GrandmaNotebook (hinged page turn), PhotoAlbum, and FlowerBouquet!"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_leather = _mat("NB_OldBrownLeather", "#5c3b24", rough=0.68)
    m_thread = _mat("NB_DarkThread", "#2b1a0e", rough=0.82)
    m_page_blank = _mat("NB_CreamPaper", "#efe4ca", rough=0.88)
    m_entries = _mat_img("NB_EntriesTex", entries_path, rough=0.86)
    m_final = _mat_img("NB_FinalTex", final_path, rough=0.86)
    m_tear = _mat("NB_TearWater", "#dff2ff", rough=0.05, alpha=0.72)

    m_alb_cov = _mat("Alb_BurgundyCloth", "#6d2f36", rough=0.78)
    m_alb_side = _mat_img("Alb_SideSpread", album_side_path, rough=0.62)
    m_alb_cookie = _mat_img("Alb_CookieSpread", cookies_photo_path, rough=0.52)

    m_kraft = _mat("Fl_KraftPaper", "#c69e74", rough=0.88)
    m_ribbon = _mat("Fl_CreamRibbon", "#f5ede0", rough=0.65)
    m_stem = _mat("Fl_GreenStem", "#3f7039", rough=0.72)
    m_pink = _mat("Fl_PinkPetal", "#e685a2", rough=0.62)
    m_lav = _mat("Fl_LavPetal", "#b48ce0", rough=0.62)
    m_cream = _mat("Fl_CreamPetal", "#faf0dc", rough=0.62)

    root = bpy.data.objects.new("Reel005Props", None)
    bpy.context.collection.objects.link(root)

    # 1. GRANDMA'S OLD BROWN NOTEBOOK (`centered open around (0, 0, 0)`, scale ~0.34m open width for handheld/overhead!)
    nb = bpy.data.objects.new("GrandmaNotebook", None)
    bpy.context.collection.objects.link(nb)
    nb.parent = root
    _box("NB_CoverBackL", (0.20, 0.27, 0.014), (-0.102, 0, 0.007), m_leather, nb, bevel=0.004)
    _box("NB_CoverBackR", (0.20, 0.27, 0.014), (0.102, 0, 0.007), m_leather, nb, bevel=0.004)
    _box("NB_Spine", (0.028, 0.272, 0.024), (0, 0, 0.012), m_leather, nb, bevel=0.005)
    for si in range(5):
        _box(f"NB_Thread_{si}", (0.032, 0.006, 0.006), (0, -0.09 + si * 0.045, 0.024), m_thread, nb, bevel=0.001)
    _box("NB_BlockL", (0.184, 0.252, 0.018), (-0.098, 0, 0.022), m_page_blank, nb, bevel=0.002)
    _box("NB_BlockR", (0.184, 0.252, 0.018), (0.098, 0, 0.022), m_page_blank, nb, bevel=0.002)

    # Left spread (`entries` face up) + Right spread (`final` or `entries`, swapped cleanly in Three.js or flipped via pivot!)
    _plane_uv("NB_LeftPage", 0.178, 0.244, (-0.098, 0, 0.033), m_entries, nb)
    _plane_uv("NB_RightPage", 0.178, 0.244, (0.098, 0, 0.033), m_final, nb)

    # Animated Hinged Turn Page (`rotates around Y axis 0 -> -180° at spine x=0!`)
    nb_turn = bpy.data.objects.new("NB_TurnPivot", None)
    bpy.context.collection.objects.link(nb_turn)
    nb_turn.parent = nb
    nb_turn.location = (0.0, 0.0, 0.035)
    _plane_uv("NB_TurnFront", 0.178, 0.244, (0.096, 0, 0.001), m_entries, nb_turn)
    _plane_uv("NB_TurnBack", 0.178, 0.244, (0.096, 0, -0.001), m_page_blank, nb_turn, rot=(math.pi, 0, 0))

    # 2. FAMILY PHOTO ALBUM (`centered at x = +0.8` offset cleanly in pack, separated in Three.js!)
    alb = bpy.data.objects.new("PhotoAlbum", None)
    bpy.context.collection.objects.link(alb)
    alb.parent = root
    alb.location = (0.85, 0, 0)
    _box("Alb_CoverL", (0.28, 0.34, 0.018), (-0.145, 0, 0.009), m_alb_cov, alb, bevel=0.004)
    _box("Alb_CoverR", (0.28, 0.34, 0.018), (0.145, 0, 0.009), m_alb_cov, alb, bevel=0.004)
    _box("Alb_Spine", (0.036, 0.344, 0.028), (0, 0, 0.014), m_alb_cov, alb, bevel=0.006)
    _box("Alb_PageBlockL", (0.26, 0.32, 0.022), (-0.14, 0, 0.026), m_page_blank, alb, bevel=0.002)
    _box("Alb_PageBlockR", (0.26, 0.32, 0.022), (0.14, 0, 0.026), m_page_blank, alb, bevel=0.002)
    _plane_uv("Alb_SpreadLeft", 0.24, 0.30, (-0.14, 0, 0.039), m_alb_side, alb)
    _plane_uv("Alb_SpreadRight", 0.24, 0.24, (0.14, 0, 0.039), m_alb_cookie, alb)

    # 3. BOUQUET OF GRANDMA'S FAVOURITE FLOWERS (`tapered florist kraft cone + leafy bouquet @ x = +1.7`)
    flw = bpy.data.objects.new("FlowerBouquet", None)
    bpy.context.collection.objects.link(flw)
    flw.parent = root
    flw.location = (1.70, 0, 0)
    _cone("BouqCone", 0.045, 0.175, 0.34, (0, 0, 0.20), m_kraft, flw, segs=22)
    _cyl("BouqRibbon", 0.068, 0.045, (0, 0, 0.11), m_ribbon, flw, segs=18)
    for li, ang in enumerate([0.2, 1.4, 2.6, 3.8, 5.1]):
        lx, ly = math.cos(ang) * 0.12, math.sin(ang) * 0.12
        _box(f"FlLeaf_{li}", (0.06, 0.14, 0.015), (lx, ly, 0.37), m_stem, flw, bevel=0.004, rot=(0.45 * math.sin(ang), -0.45 * math.cos(ang), ang))
    for fi, (fx, fy, fz, fm) in enumerate([
        (0.0, 0.0, 0.43, m_lav),
        (-0.085, 0.045, 0.40, m_pink),
        (0.085, 0.040, 0.40, m_cream),
        (-0.045, -0.080, 0.39, m_pink),
        (0.065, -0.075, 0.39, m_lav),
        (0.0, 0.095, 0.38, m_cream),
        (-0.09, -0.01, 0.38, m_lav),
    ]):
        _cyl(f"FlStem_{fi}", 0.009, 0.20, (fx * 0.5, fy * 0.5, 0.29), m_stem, flw, segs=8)
        _sph(f"FlBloom_{fi}", 0.056, (fx, fy, fz), fm, flw, scale=(1.15, 1.15, 0.68))
        _sph(f"FlCenter_{fi}", 0.022, (fx, fy, fz + 0.025), m_cream, flw, scale=(1.0, 1.0, 0.6))

    export_glb(os.path.join(OUT_PROPS, "reel005_props_v5.glb"))


def render_house_and_props_previews(photos=None):
    # A. Render Bedroom + Hallway Overview PNG (`sets_005_preview.png` & `hallway_005_preview.png`)
    build_grandma_house(photos)
    for name, loc, e in [
        ("Sun", (-4.0, -6.5, 6.0), 1150.0),
        ("HeadGlow", (-3.8, 0.65, 2.2), 260.0),
        ("WinBackGlow", (1.8, 3.2, 2.2), 280.0),
        ("Hall", (-2.35, 7.5, 3.8), 650.0),
        ("HallSconceGlow", (-2.35, 5.8, 2.4), 220.0),
        ("BedLamp", (-0.70, 3.42, 1.55), 320.0),
    ]:
        ld = bpy.data.lights.new(name, type="POINT")
        ld.energy = e
        ld.shadow_soft_size = 1.2
        ld.color = (1.0, 0.91, 0.78)
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc

    world = bpy.data.worlds.new("WH")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.78, 0.85, 0.94, 1.0)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.7

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 24.0
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.collection.objects.link(co)
    co.location = (0.2, -5.8, 2.35)
    co.rotation_euler = (math.radians(78), 0, 0)

    sc = bpy.context.scene
    sc.camera = co
    sc.render.engine = "CYCLES"
    try:
        sc.cycles.device = "GPU"
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "METAL"
    except Exception:
        pass
    sc.cycles.samples = 40
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 720
    sc.render.filepath = os.path.join(OUT_PROJ, "sets_005_preview.png")
    bpy.ops.render.render(write_still=True)

    # Also render Hallway perspective (`Shot 15-17 view looking toward Bedroom Door`)
    co.location = (-2.35, 11.2, 2.05)
    co.rotation_euler = (math.radians(86), 0, math.radians(180))
    sc.render.filepath = os.path.join(OUT_PROJ, "hallway_005_preview.png")
    bpy.ops.render.render(write_still=True)

    # B. Render Hero Props (`Notebook + Album + Flowers`) closeup preview (`props_005_preview.png`)
    bpy.ops.wm.open_mainfile if False else None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Build side-by-side preview cleanly from exported GLB
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_PROPS, "reel005_props_v5.glb"))
    bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0.8, 0, -0.02))
    fl = bpy.context.active_object
    fl.data.materials.append(_mat("DeskWood", "#8e623d", rough=0.58))

    ld = bpy.data.lights.new("TopKey", type="AREA")
    ld.energy = 180.0
    ld.size = 2.5
    lo = bpy.data.objects.new("TopKey", ld)
    bpy.context.collection.objects.link(lo)
    lo.location = (0.8, -1.5, 2.6)
    lo.rotation_euler = (math.radians(32), 0, 0)

    world2 = bpy.data.worlds.new("WP")
    bpy.context.scene.world = world2
    world2.use_nodes = True
    world2.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.65

    cd2 = bpy.data.cameras.new("CamP")
    cd2.lens = 36.0
    co2 = bpy.data.objects.new("CamP", cd2)
    bpy.context.collection.objects.link(co2)
    co2.location = (0.82, -1.45, 1.55)
    co2.rotation_euler = (math.radians(42), 0, 0)

    sc2 = bpy.context.scene
    sc2.camera = co2
    sc2.render.engine = "CYCLES"
    try:
        sc2.cycles.device = "GPU"
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "METAL"
    except Exception:
        pass
    sc2.cycles.samples = 40
    sc2.render.resolution_x = 1280
    sc2.render.resolution_y = 720
    sc2.render.filepath = os.path.join(OUT_PROJ, "props_005_preview.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    entries_p, final_p, alb_side_p = get_paper_texture_paths()
    photos = render_family_wall_photos()
    render_house_and_props_previews(photos)
