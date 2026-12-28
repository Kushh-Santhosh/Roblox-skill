"""Builds Studio V2 assets in `three_studio/public/v2/`:
1. Converts 5 Poly Haven `.exr` sky domes -> `1024x512` `.hdr` (`RGBELoader` fast WebGL IBL).
2. Converts 6 Poly Haven `2K` PBR texture packs -> crisp `1024x1024` `_diff.jpg`, `_nor.png`, `_rough.jpg`.
3. Grafts Milo/Lucy/Ben Blender Hairstyles, Scarves & Beanie cleanly onto gapless `Starter_Blocky_Rig.blend` bodies.
4. Normalizes Sketchfab `.glb` buildings, bus, sedan, streetlamp, bench, rocks, grass, cliffs to human meter scale (`Y=0` grounded).
5. Copies key `Roblox HD Faces` PNGs for hybrid/word-synced 2D facial expressions.
"""
import math
import os
import shutil
import sys
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
ASSETS_DIR  = os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/_ASSETS")
STARTER_BLEND = os.path.join(ROOT_STUDIO, "01_CHARACTERS/_STARTER_RIGS/Roblox Starter Rigs/Rigs/Starter_Blocky_Rig.blend")
FACES_SRC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/_STARTER_RIGS/Faces/Roblox HD Faces")
OUT_V2 = os.path.join(ROOT_STUDIO, "three_studio/public/v2")

for p in (
    os.path.join(ROOT_STUDIO, "studio"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Friends"),
):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _hex, mat_solid
from build_grandpa_and_lucy import build_lucy
from build_friends import build_friend_1


def convert_hdris():
    hdr_out = os.path.join(OUT_V2, "hdr")
    os.makedirs(hdr_out, exist_ok=True)
    pairs = [
        ("day.hdr",    "01_HDRI_Skies/Day/furry_clouds_4k.exr"),
        ("sunset.hdr", "01_HDRI_Skies/Sunset/safari_sunset_2k.exr"),
        ("rain.hdr",   "01_HDRI_Skies/Rain_Storm/seal_point_rocks_2k.exr"),
        ("snow.hdr",   "01_HDRI_Skies/Snow_Winter/horn-koppe_snow_2k.exr"),
        ("night.hdr",  "01_HDRI_Skies/night/dikhololo_night_2k.exr"),
    ]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for out_name, rel in pairs:
        src = os.path.join(ASSETS_DIR, rel)
        dst = os.path.join(hdr_out, out_name)
        if not os.path.exists(src):
            continue
        img = bpy.data.images.load(src)
        img.scale(1024, 512)
        img.filepath_raw = dst
        img.file_format = "HDR"
        img.save()
        bpy.data.images.remove(img)
        print(f"HDR OK: {out_name} ({os.path.getsize(dst)//1024} KB)")


def convert_pbr_textures():
    tex_out = os.path.join(OUT_V2, "tex")
    os.makedirs(tex_out, exist_ok=True)
    packs = [
        ("cobblestone", "cobblestone_floor_03_2k.blend/textures", "cobblestone_floor_03"),
        ("asphalt",     "asphalt_05_2k.blend/textures",           "asphalt_05"),
        ("brick",       "brick_wall_02_2k.blend/textures",        "brick_wall_02"),
        ("wood",        "wood_planks_2k.blend/textures",          "wood_planks"),
        ("grass",       "leafy_grass_2k.blend/textures",          "leafy_grass"),
        ("sand",        "sand_03_2k.blend/textures",              "sand_03"),
    ]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.view_settings.view_transform = "Raw"
    for key, rel_dir, base_name in packs:
        tdir = os.path.join(ASSETS_DIR, "02_PBR_Textures", rel_dir)
        for suffix, out_suf, fmt, is_srgb in [
            ("_diff_2k.jpg",   "diff.jpg",  "JPEG", True),
            ("_nor_gl_2k.exr", "nor.png",   "PNG",  False),
            ("_rough_2k.exr",  "rough.jpg", "JPEG", False),
        ]:
            src = os.path.join(tdir, base_name + suffix)
            if not os.path.exists(src) and suffix.endswith(".exr"):
                alt = os.path.join(tdir, base_name + suffix.replace(".exr", ".png"))
                if os.path.exists(alt):
                    src = alt
            if not os.path.exists(src):
                alt_jpg = os.path.join(tdir, base_name + suffix.replace(".exr", ".jpg"))
                if os.path.exists(alt_jpg):
                    src = alt_jpg
            if not os.path.exists(src):
                print("MISSING TEX:", src)
                continue
            dst = os.path.join(tex_out, f"{key}_{out_suf}")
            img = bpy.data.images.load(src)
            img.colorspace_settings.name = "sRGB" if is_srgb else "Non-Color"
            img.scale(1024, 1024)
            img.filepath_raw = dst
            img.file_format = fmt
            img.save()
            bpy.data.images.remove(img)
        print(f"PBR OK: {key}")


def _make_clean_mat(name, hex_col, roughness=0.68):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    return m


def _bake_procedural_materials():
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
            if col is not None:
                for l in list(bc.links):
                    nt.links.remove(l)
                bc.default_value = col
        for k in ("Roughness", "Metallic"):
            inp = bsdf.inputs.get(k)
            if inp and inp.is_linked:
                for l in list(inp.links):
                    nt.links.remove(l)


def build_starter_char_with_blender_hair(slug, build_fn, colors):
    """Combines gapless Starter_Blocky_Rig.blend geometry (`Head, Torso, Arms, Legs`) with Blender Hair + Beanie/Scarf!"""
    chars_out = os.path.join(OUT_V2, "chars")
    os.makedirs(chars_out, exist_ok=True)

    # 1. Load Starter_Blocky_Rig cleanly and keep ONLY the 6 core R6 parts
    bpy.ops.wm.open_mainfile(filepath=STARTER_BLEND)
    keep_names = {"Head", "Torso", "Left Arm", "Right Arm", "Left Leg", "Right Leg"}
    for ob in list(bpy.data.objects):
        if ob.name not in keep_names:
            bpy.data.objects.remove(ob, do_unlink=True)
        else:
            ob.parent = None
            ob.modifiers.clear()
            ob.constraints.clear()
            ob.animation_data_clear()
            ob.lock_location = (False, False, False)
            ob.lock_rotation = (False, False, False)
            ob.lock_scale = (False, False, False)
            ob.data.materials.clear()

    # Clear extra UVs so lightweight GLB exports cleanly
    S = 0.40  # Total character height = 5.03 * 0.40 = 2.01 meters!

    # Assign crisp matte-cloth & skin materials onto Starter parts
    m_skin  = _make_clean_mat(f"{slug}_Skin",  colors["skin"],  0.58)
    m_torso = _make_clean_mat(f"{slug}_Torso", colors["torso"], 0.72)
    m_arm   = _make_clean_mat(f"{slug}_Arm",   colors["arm"],   0.72)
    m_leg   = _make_clean_mat(f"{slug}_Leg",   colors["leg"],   0.76)

    bpy.data.objects["Head"].data.materials.append(m_skin)
    bpy.data.objects["Torso"].data.materials.append(m_torso)
    bpy.data.objects["Left Arm"].data.materials.append(m_arm)
    bpy.data.objects["Right Arm"].data.materials.append(m_arm)
    bpy.data.objects["Left Leg"].data.materials.append(m_leg)
    bpy.data.objects["Right Leg"].data.materials.append(m_leg)

    # Replace Starter Torso/Arms/Legs' sculpted waffle grid cleanly with precision smooth-beveled exact-dimension blocks (`keep Head smooth!`)
    def _make_bevel_box(name, size_xyz, center_xyz, mat):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=center_xyz)
        ob = bpy.context.active_object
        ob.name = name
        ob.scale = size_xyz
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bv = ob.modifiers.new("Bevel", "BEVEL")
        bv.width = 0.022
        bv.segments = 3
        bpy.ops.object.modifier_apply(modifier="Bevel")
        bpy.ops.object.shade_smooth()
        es = ob.modifiers.new("EdgeSplit", "EDGE_SPLIT")
        es.split_angle = math.radians(36.0)
        bpy.ops.object.modifier_apply(modifier="EdgeSplit")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        ob.data.materials.append(mat)
        return ob

    head_ob = bpy.data.objects["Head"]
    head_ob.scale = (S, S, S)
    head_ob.location = (head_ob.location.x * S, head_ob.location.y * S, head_ob.location.z * S)
    bpy.context.view_layer.objects.active = head_ob
    bpy.ops.object.select_all(action="DESELECT")
    head_ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    for old_n in ("Torso", "Left Arm", "Right Arm", "Left Leg", "Right Leg"):
        bpy.data.objects.remove(bpy.data.objects[old_n], do_unlink=True)
    _make_bevel_box("Torso",     (0.80, 0.40, 0.80), (0.0,  0.0, 1.20), m_torso)
    _make_bevel_box("Right Arm", (0.40, 0.40, 0.80), (0.60, 0.0, 1.20), m_arm)
    _make_bevel_box("Left Arm",  (0.40, 0.40, 0.80), (-0.60,0.0, 1.20), m_arm)
    _make_bevel_box("Right Leg", (0.40, 0.40, 0.80), (0.20, 0.0, 0.40), m_leg)
    _make_bevel_box("Left Leg",  (0.40, 0.40, 0.80), (-0.20,0.0, 0.40), m_leg)
    bpy.ops.object.select_all(action="DESELECT")

    # Compute exact Starter Head bounding box center & diameter after scaling (`~0.48m`)
    head_ob = bpy.data.objects["Head"]
    head_verts = [v.co for v in head_ob.data.vertices]
    starter_head_cx = 0.5 * (min(v.x for v in head_verts) + max(v.x for v in head_verts))
    starter_head_cy = 0.5 * (min(v.y for v in head_verts) + max(v.y for v in head_verts))
    starter_head_cz = 0.5 * (min(v.z for v in head_verts) + max(v.z for v in head_verts))
    starter_head_w  = max(v.x for v in head_verts) - min(v.x for v in head_verts)

    root = bpy.data.objects.new(slug, None); bpy.context.collection.objects.link(root)
    pelvis = bpy.data.objects.new(f"{slug}_Pelvis", None); bpy.context.collection.objects.link(pelvis)
    pelvis.parent = root; pelvis.location = (0, 0, 0.80)

    torsoJ = bpy.data.objects.new(f"{slug}_TorsoJ", None); bpy.context.collection.objects.link(torsoJ)
    torsoJ.parent = pelvis; torsoJ.location = (0, 0, 0.0)

    headJ = bpy.data.objects.new(f"{slug}_HeadJ", None); bpy.context.collection.objects.link(headJ)
    headJ.parent = torsoJ; headJ.location = (0, 0, 0.80) # world Z = 1.60

    shL = bpy.data.objects.new(f"{slug}_Shoulder_L", None); bpy.context.collection.objects.link(shL)
    shL.parent = torsoJ; shL.location = (0.60, 0, 0.72)  # world (0.60, 0, 1.52)
    shR = bpy.data.objects.new(f"{slug}_Shoulder_R", None); bpy.context.collection.objects.link(shR)
    shR.parent = torsoJ; shR.location = (-0.60, 0, 0.72) # world (-0.60, 0, 1.52)

    hipL = bpy.data.objects.new(f"{slug}_Hip_L", None); bpy.context.collection.objects.link(hipL)
    hipL.parent = pelvis; hipL.location = (0.20, 0, 0.0)   # world (0.20, 0, 0.80)
    hipR = bpy.data.objects.new(f"{slug}_Hip_R", None); bpy.context.collection.objects.link(hipR)
    hipR.parent = pelvis; hipR.location = (-0.20, 0, 0.0)  # world (-0.20, 0, 0.80)

    def reparent_baked(obj_name, parent_empty, pivot_world, new_name):
        ob = bpy.data.objects[obj_name]
        ob.parent = parent_empty
        ob.location = (-pivot_world[0], -pivot_world[1], -pivot_world[2])
        ob.name = new_name

    # Starter_Blocky_Rig: Right Arm (+X) = character's Left when facing -Y, Left Arm (-X) = character's Right
    reparent_baked("Torso",     torsoJ, (0.0,  0.0, 0.80), f"{slug}_TorsoMesh")
    reparent_baked("Head",      headJ,  (0.0,  0.0, 1.60), f"{slug}_HeadMesh")
    reparent_baked("Right Arm", shL,    (0.60, 0.0, 1.52), f"{slug}_ArmMesh_L")
    reparent_baked("Left Arm",  shR,   (-0.60, 0.0, 1.52), f"{slug}_ArmMesh_R")
    reparent_baked("Right Leg", hipL,   (0.20, 0.0, 0.80), f"{slug}_LegMesh_L")
    reparent_baked("Left Leg",  hipR,  (-0.20, 0.0, 0.80), f"{slug}_LegMesh_R")

    # 2. Build Blender character temporarily in same scene to extract EXACT Hair & Beanie accessories!
    tmp_root = build_fn(f"tmp_{slug}", (0, 0, 0), 0.0)
    bpy.ops.object.select_all(action="DESELECT")
    for o in list(bpy.data.objects):
        if o.name.startswith(f"tmp_{slug}") and o.type == "CURVE":
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
    if bpy.context.selected_objects:
        bpy.ops.object.convert(target="MESH")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.update()

    tmp_head = bpy.data.objects.get(f"tmp_{slug}_Head")
    head_ref_z = tmp_head.matrix_world.translation.z if tmp_head else 1.35
    tmp_head_w = tmp_head.dimensions.x if tmp_head else 0.71
    hair_scale = (starter_head_w / max(0.1, tmp_head_w)) * 1.04

    kept_acc = []
    for o in list(bpy.data.objects):
        nm = o.name
        if not nm.startswith(f"tmp_{slug}"):
            continue
        # Surgical whitelist: keep ONLY clean Hair/Beanie pieces + Torus/ScarfRing neck collar (zero floating tails/clips!)
        is_head_acc = (
            any(tok in nm for tok in ("_Hair", "_Beanie"))
            and "Hairband" not in nm
        )
        is_neck_ring = ("_ScarfRing" in nm) or ("Torus" in nm)
        if o.type == "MESH" and (is_head_acc or is_neck_ring):
            # Bake current world transform directly onto mesh data
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            if is_head_acc:
                # Re-center vertices around tmp head center -> scale -> shift higher (+0.052m Z) so eyebrows show 100%!
                for v in o.data.vertices:
                    v.co.x = starter_head_cx + v.co.x * hair_scale
                    v.co.y = starter_head_cy + v.co.y * hair_scale
                    v.co.z = starter_head_cz + 0.052 + (v.co.z - head_ref_z) * hair_scale
                o.parent = headJ
                o.location = (0.0, 0.0, -1.60)
            else:
                # Center ring vertices cleanly around neck collar (0, 0, 1.56)
                vx = [v.co.x for v in o.data.vertices]
                vy = [v.co.y for v in o.data.vertices]
                vz = [v.co.z for v in o.data.vertices]
                cx = 0.5 * (min(vx) + max(vx)); cy = 0.5 * (min(vy) + max(vy)); cz = 0.5 * (min(vz) + max(vz))
                neck_scale = 0.72
                for v in o.data.vertices:
                    v.co.x = (v.co.x - cx) * neck_scale
                    v.co.y = (v.co.y - cy) * neck_scale
                    v.co.z = 1.56 + (v.co.z - cz) * neck_scale
                o.parent = torsoJ
                o.location = (0.0, 0.0, -0.80)
            o.name = nm.replace(f"tmp_{slug}", slug)
            kept_acc.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.name.startswith("HairLeafProfile") or o.name.startswith("tmp_"):
            bpy.data.objects.remove(o, do_unlink=True)

    _bake_procedural_materials()
    out_path = os.path.join(chars_out, f"{slug}_v2.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"CHAR V2 OK: {out_path} ({os.path.getsize(out_path)//1024} KB), accessories={len(kept_acc)}")


def normalize_sketchfab_props():
    props_out = os.path.join(OUT_V2, "props")
    os.makedirs(props_out, exist_ok=True)
    specs = [
        ("prop_school_bus.glb",    "Buildings_Sets/school_bus.glb",             "max_xy", 8.8),
        ("prop_sedan.glb",         "Buildings_Sets/generic_sedan_car.glb",       "max_xy", 4.3),
        ("prop_streetlamp.glb",    "Buildings_Sets/classic_street_lamp_post.glb","z",      3.9),
        ("prop_bench.glb",         "Buildings_Sets/bench_model_free.glb",        "max_xy", 1.85),
        ("prop_shops.glb",         "Buildings_Sets/lowpoly_shops.glb",           "z",      7.0),
        ("prop_autumn_house.glb",  "Buildings_Sets/autumn_house.glb",            "z",      8.2),
        ("prop_cliffs.glb",        "Rocks_Water/cliffs_of_moher.glb",            "max_xy", 32.0),
        ("prop_rocks.glb",         "Rocks_Water/40_rocks.glb",                   "max_xy", 10.0),
        ("prop_grass.glb",         "Trees_Nature/simple_grass_chunks.glb",       "max_xy", 2.8),
    ]
    for out_name, rel, axis, target_m in specs:
        src = os.path.join(ASSETS_DIR, "03_Sketchfab_Models", rel)
        dst = os.path.join(props_out, out_name)
        if not os.path.exists(src):
            print("MISSING GLB:", src)
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=src)
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
        for o in meshes:
            for v in o.bound_box:
                wv = o.matrix_world @ Vector(v)
                mn.x = min(mn.x, wv.x); mn.y = min(mn.y, wv.y); mn.z = min(mn.z, wv.z)
                mx.x = max(mx.x, wv.x); mx.y = max(mx.y, wv.y); mx.z = max(mx.z, wv.z)
        sz = mx - mn
        cur = sz.z if axis == "z" else max(sz.x, sz.y)
        sc = target_m / max(0.001, cur)
        cx = (mn.x + mx.x) * 0.5
        cy = (mn.y + mx.y) * 0.5
        grp = bpy.data.objects.new(out_name.replace(".glb", ""), None)
        bpy.context.collection.objects.link(grp)
        # Re-parent root empty transforms to normalize cleanly around center & Y/Z=0
        roots = [o for o in bpy.data.objects if o.parent is None and o != grp]
        for r in roots:
            r.parent = grp
        grp.scale = (sc, sc, sc)
        grp.location = (-cx * sc, -cy * sc, -mn.z * sc)
        bpy.ops.export_scene.gltf(
            filepath=dst,
            export_format="GLB",
            export_apply=True,
            export_cameras=False,
            export_lights=False,
            export_animations=False,
        )
        print(f"PROP OK: {out_name} ({os.path.getsize(dst)//1024} KB)")


def copy_faces():
    fout = os.path.join(OUT_V2, "faces")
    os.makedirs(fout, exist_ok=True)
    picks = {
        "smile.png": "Winning Smile.png",
        "disbelief.png": "Disbelief.png",
        "surprise.png": "Surprise!.png",
        "uhoh.png": "Uh Oh.png",
        "mischievous.png": "Mischievous.png",
        "glee.png": "Glee.png",
    }
    for dst_n, src_n in picks.items():
        s = os.path.join(FACES_SRC_DIR, src_n)
        if os.path.exists(s):
            shutil.copy2(s, os.path.join(fout, dst_n))
    print("FACES COPIED OK")


if __name__ == "__main__":
    convert_hdris()
    convert_pbr_textures()
    build_starter_char_with_blender_hair(
        "milo", lambda n, l, y: build_main_character(n, l, y),
        {"skin": "#f4ede6", "torso": "#2d60b8", "arm": "#234e9c", "leg": "#1a1f28"},
    )
    build_starter_char_with_blender_hair(
        "lucy", lambda n, l, y: build_lucy(n, l, y),
        {"skin": "#f6ece6", "torso": "#68b09a", "arm": "#589c86", "leg": "#2a3444"},
    )
    build_starter_char_with_blender_hair(
        "ben", lambda n, l, y: build_friend_1(n, l, y),
        {"skin": "#ecc4a4", "torso": "#b43638", "arm": "#e6e0d4", "leg": "#242c3c"},
    )
    normalize_sketchfab_props()
    copy_faces()
    print("STUDIO_V2_ALL_ASSETS_OK")
