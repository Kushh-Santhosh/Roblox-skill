"""Exports the ENTIRE Reel 001 Blender Cast + Birds cleanly for Studio V2 Three.js:
- Preserves 100% sculpted messy hair spikes (`_Spike_*`), wavy locks, hats/beanie, knitted scarves + fringe,
  rolled sweater cuffs, cargo pockets, backpacks/satchels, pleated skirts, leg warmers, mustache (`Grandpa`), and glasses (`Grandpa/Grandmother/Teacher`)!
- Converts all CURVEs & FONTs cleanly to MESH while `HairLeafProfile` still exists.
- Strips ONLY 3D eyeballs/sclera/iris/pupil/lashes/brows/mouths so every character gets crisp 2D `Roblox HD Faces` + word-synced lip-sync + matched-skin blinks!
- Records exact `_Head` skin color hex in `three_studio/public/v2/chars/cast_meta.json`.
- Exports 14 expressive `Roblox HD Faces` PNGs to `three_studio/public/v2/faces/`.
"""
import json
import math
import os
import shutil
import sys
import bpy

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
FACES_SRC = os.path.join(ROOT_STUDIO, "01_CHARACTERS/_STARTER_RIGS/Faces/Roblox HD Faces")
OUT_CHARS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/chars")
OUT_FACES = os.path.join(ROOT_STUDIO, "three_studio/public/v2/faces")

for p in (
    os.path.join(ROOT_STUDIO, "studio"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Girlfriend"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Friends"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs/Birds"),
):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _box, _cyl, mat_solid
from build_girlfriend import build_girlfriend
from build_family import build_mom, build_younger_sister
from build_friends import build_friend_1, build_friend_2, build_friend_3
from build_npcs import build_townsperson_f, build_student_glasses, build_student_f
from build_npcs_modern import build_principal_teacher, build_cafe_worker
from build_bus_driver import build_bus_driver
from build_grandpa_and_lucy import build_grandpa, build_grandmother, build_lucy
from build_birds import spawn_bird


def _linear_to_srgb_hex(rgba):
    def c2s(c):
        c = max(0.0, min(1.0, float(c)))
        v = 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1.0 / 2.4)) - 0.055
        return max(0, min(255, int(round(v * 255))))
    return "#{:02x}{:02x}{:02x}".format(c2s(rgba[0]), c2s(rgba[1]), c2s(rgba[2]))


def _extract_head_skin_hex():
    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.name.endswith("_Head") and ob.data.materials:
            mat = ob.data.materials[0]
            if mat and mat.use_nodes and mat.node_tree:
                bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bsdf:
                    bc = bsdf.inputs.get("Base Color")
                    if bc and not bc.is_linked:
                        return _linear_to_srgb_hex(bc.default_value)
    return "#efbe9f"


def _bake_primary_color_for_gltf():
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


def export_clean_blender_char(slug, build_fn, is_grandpa=False, root_scale=1.0):
    os.makedirs(OUT_CHARS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root_ob = build_fn(slug, (0, 0, 0), 0.0)
    if root_scale != 1.0 and root_ob is not None:
        root_ob.scale = (root_scale, root_scale, root_scale)

    # 1. Strip ONLY 3D eye/lash/brow/mouth parts (keeping HairLeafProfile until AFTER curve->mesh!)
    drop_face_3d = (
        "_Sclera_", "_Iris_", "_Pupil_", "_Glint", "_UpperLash_", "_LashWing_",
        "_Brow_", "_Mouth", "OpenMouth", "LidCap", "_Tongue", "_Teeth",
    )
    for ob in list(bpy.data.objects):
        if any(tok in ob.name for tok in drop_face_3d):
            bpy.data.objects.remove(ob, do_unlink=True)
        elif ob.hide_render and "HairLeafProfile" not in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)

    # Special cleanup for Grandpa & glass-wearers:
    # - Keep Grandpa's silver mustache (`shifted cleanly above 2D mouth`), drop heavy chin beard box so mouth lip-sync shows cleanly!
    # - Nudge Glasses slightly forward (`-0.012`) so frames float nicely over curved 2D face surface!
    for ob in list(bpy.data.objects):
        if is_grandpa and ("BeardJaw" in ob.name or "ChinBeard" in ob.name):
            bpy.data.objects.remove(ob, do_unlink=True)
        elif (is_grandpa or "_Must_B" in ob.name) and "_Must_" in ob.name:
            # Keep mustache neatly under nose & above 2D mouth (`y ~ 0.258`), clear of eyes/glasses!
            ob.location.z -= 0.015
            ob.location.y -= 0.012
            ob.scale.z *= 0.58
        elif "_GlLens" in ob.name:
            # Remove cloudy physical glass lenses (`keeps crisp black frames cleanly over 2D HD eyes!`)
            bpy.data.objects.remove(ob, do_unlink=True)
        elif "_Gl" in ob.name:
            ob.location.y -= 0.014

    # 2. Tuck shoulders cleanly (`±0.68 -> ±0.62`)
    for ob in bpy.data.objects:
        if ob.name.endswith("_Shoulder_L"):
            ob.location.x *= 0.91
        elif ob.name.endswith("_Shoulder_R"):
            ob.location.x *= 0.91

    # 3. Convert hair spikes & wavy locks CURVEs cleanly to MESH while HairLeafProfile still exists!
    bpy.ops.object.select_all(action="DESELECT")
    curves = [o for o in bpy.data.objects if o.type in ("CURVE", "FONT") and "HairLeafProfile" not in o.name]
    if curves:
        for o in curves:
            o.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target="MESH")

    for ob in list(bpy.data.objects):
        if "HairLeafProfile" in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)

    skin_hex = _extract_head_skin_hex()

    # 4. Generate clean fast triplanar/box UVs directly on mesh data so hair strands & knit bump map cleanly!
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
                        uv_layer.data[li].uv = (v.x * 1.2, v.y * 1.2)
                    elif ax >= ay:
                        uv_layer.data[li].uv = (v.y * 1.2, v.z * 1.2)
                    else:
                        uv_layer.data[li].uv = (v.x * 1.2, v.z * 1.2)

    _bake_primary_color_for_gltf()
    out_path = os.path.join(OUT_CHARS, f"{slug}_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"CHAR_V2 OK: {slug} skin={skin_hex} -> {os.path.getsize(out_path)//1024} KB")
    return skin_hex


def export_extra_birds_and_fries():
    os.makedirs(OUT_CHARS, exist_ok=True)
    # 1. Seagull V2 (`bright white body, slate-grey wingtips, warm orange-yellow beak`)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    g = spawn_bird("Seagull", "white_sparrow", loc=(0, 0, 0), wing_flap_deg=0)
    m_slate = mat_solid("Gull_SlateTip", "#6b7788", roughness=0.58)
    m_beak  = mat_solid("Gull_Beak", "#f4a228", roughness=0.32)
    for o in bpy.data.objects:
        if "WingPri" in o.name or "TailFan" in o.name:
            o.data.materials.clear()
            o.data.materials.append(m_slate)
        elif "Beak" in o.name:
            o.data.materials.clear()
            o.data.materials.append(m_beak)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_CHARS, "seagull_blender.glb"), export_format="GLB", export_apply=True)

    # 2. White Sparrow & Pigeon (`re-exported cleanly`)
    for slug, var in [("white_sparrow", "white_sparrow"), ("pigeon", "pigeon")]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        spawn_bird(slug, var, loc=(0, 0, 0), wing_flap_deg=0)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_CHARS, f"{slug}_blender.glb"), export_format="GLB", export_apply=True)

    # 3. Overflowing Paper Cone of Golden French Fries / Chips + Single Loose Fry
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_paper = mat_solid("ChipPaper", "#f8f4e8", roughness=0.72)
    m_stripe = mat_solid("ChipStripe", "#f4ba32", roughness=0.65)
    m_fry = mat_solid("ChipGold", "#f4c038", roughness=0.45)
    m_crust = mat_solid("ChipCrust", "#dd9622", roughness=0.52)
    grp = bpy.data.objects.new("ChipsConeV2", None); bpy.context.collection.objects.link(grp)
    _cyl("CupBody", 0.050, 0.095, 0.21, (0, 0, 0.105), m_paper, grp, segs=20)
    _cyl("CupBand", 0.068, 0.084, 0.065, (0, 0, 0.13), m_stripe, grp, segs=20)
    for fi in range(14):
        ang = fi * 0.45
        rad = 0.018 + (fi % 3) * 0.022
        h = 0.14 + (fi % 4) * 0.022
        _box(f"Fry_{fi}", (0.022, 0.020, h), (math.cos(ang)*rad, math.sin(ang)*rad, 0.195 + (fi%2)*0.025),
             m_fry if fi % 3 else m_crust, grp, bevel=0.004, rot=(0.24 * math.sin(fi), -0.22 * math.cos(fi), ang))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_CHARS, "chips_cone_v2.glb"), export_format="GLB", export_apply=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_fry_single = mat_solid("ChipGoldSingle", "#f4c038", roughness=0.45)
    _box("SingleFry", (0.024, 0.022, 0.16), (0, 0, 0.012), m_fry_single, bevel=0.005, rot=(math.radians(88), 0, 0.3))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_CHARS, "fry_single_v2.glb"), export_format="GLB", export_apply=True)
    print("BIRDS & CHIPS V2 OK")


def copy_hd_faces():
    os.makedirs(OUT_FACES, exist_ok=True)
    mapping = {
        "friendly.png":  "Friendly Smile.png",
        "smile.png":     "Winning Smile.png",
        "glee.png":      "Glee.png",
        "laugh.png":     "Laughing Fun Face.png",
        "love.png":      "True Love Smile.png",
        "wink.png":      "Happy Wink.png",
        "huh.png":       "O_o.png",
        "nervous.png":   "Sadfaic.png",
        "angry.png":     "Concerned.png",
        "sad.png":       "Sad.png",
        "crying.png":    "Crying.png",
        "shocked.png":   "Disbelief.png",
        "disbelief.png": "Disbelief.png",
        "surprise.png":  "Surprise!.png",
    }
    for dst, src_name in mapping.items():
        s = os.path.join(FACES_SRC, src_name)
        if os.path.exists(s):
            shutil.copy2(s, os.path.join(OUT_FACES, dst))
    print("HD FACES COPIED:", len(mapping))


def main():
    specs = [
        ("milo",        lambda n, l, y: build_main_character(n, l, y),    False, 1.0),
        ("amy",         lambda n, l, y: build_girlfriend(n, l, y),        False, 1.0),
        ("lucy",        lambda n, l, y: build_lucy(n, l, y),              False, 1.0),
        ("mom",         lambda n, l, y: build_mom(n, l, y),               False, 1.0),
        ("grandpa",     lambda n, l, y: build_grandpa(n, l, y),           True,  1.0),
        ("grandmother", lambda n, l, y: build_grandmother(n, l, y),       False, 1.0),
        ("ben",         lambda n, l, y: build_friend_1(n, l, y),          False, 1.0),
        ("girl_soup",   lambda n, l, y: build_younger_sister(n, l, y),    False, 1.0),
        ("little_girl", lambda n, l, y: build_younger_sister(n, l, y),    False, 0.80),
        ("teacher",     lambda n, l, y: build_principal_teacher(n, l, y), False, 1.0),
        ("bus_driver",  lambda n, l, y: build_bus_driver(n, l, y),        False, 1.0),
        ("friend2",     lambda n, l, y: build_friend_2(n, l, y),          False, 1.0),
        ("friend3",     lambda n, l, y: build_friend_3(n, l, y),          False, 1.0),
        ("town_f",      lambda n, l, y: build_townsperson_f(n, l, y),     False, 1.0),
        ("student_g",   lambda n, l, y: build_student_glasses(n, l, y),   False, 1.0),
        ("student_f",   lambda n, l, y: build_student_f(n, l, y),         False, 1.0),
        ("cafe_worker", lambda n, l, y: build_cafe_worker(n, l, y),       False, 1.0),
    ]
    meta = {}
    for slug, fn, is_gpa, sc in specs:
        meta[slug] = export_clean_blender_char(slug, fn, is_grandpa=is_gpa, root_scale=sc)
    with open(os.path.join(OUT_CHARS, "cast_meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    export_extra_birds_and_fries()
    copy_hd_faces()
    print("FULL_CAST_V2_DONE")


if __name__ == "__main__":
    main()
