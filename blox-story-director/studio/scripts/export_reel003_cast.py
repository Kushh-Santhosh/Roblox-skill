"""Exports all additional Reel 003 ('Pure White Heart') Blender characters cleanly for Three.js Studio V2:
- `monster_1_blender.glb` (`Villains/Monster 1`: keeps glowing red eyes, void maw, curved ivory fangs, magma dark armor & crimson chest slit!)
- `younger_brother_blender.glb` (Orphan Kid w/ headphones)
- `friend4_blender.glb` (Fear Girl - Invisibility power)
- `rival_student_blender.glb` (Anger Boy - Super Strength power)
- `town_guard_blender.glb` (Strongest City Hero #1)
- `helmet_guard_blender.glb` (Strongest City Hero #2)
- `police_officer_blender.glb` (Strongest City Hero #3 / Protector)
- `town_resident_m_blender.glb` & `elder_woman_blender.glb` (Town / Orphanage residents)
"""
import json
import os
import sys
import bpy

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
SCRIPTS_DIR = os.path.join(ROOT_STUDIO, "three_studio/scripts")
OUT_CHARS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/chars")

for p in (
    SCRIPTS_DIR,
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Friends"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Villains"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs"),
):
    if p not in sys.path:
        sys.path.insert(0, p)

from export_blender_cast_v2 import export_clean_blender_char, _bake_primary_color_for_gltf
from build_family import build_younger_brother
from build_friends import build_friend_4
from build_villains import build_monster_1
from build_npcs import (
    build_rival_student,
    build_town_guard,
    build_helmet_guard,
    build_town_resident_m,
    build_elder_woman,
)
from build_npcs_modern import build_police_officer


def export_monster_preserve_face():
    os.makedirs(OUT_CHARS, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_monster_1("monster_1", (0, 0, 0), 0.0)

    # Only drop hidden curve helper objects AFTER converting curves->mesh so spikes & fangs stay sharp!
    for ob in list(bpy.data.objects):
        if ob.hide_render and "HairLeafProfile" not in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)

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

    # Add quick box UVs where missing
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
    # Keep M1_Skin dark charcoal base (`#19171c`) + clean RedCore emission cleanly baked
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        if "M1_Skin" in mat.name:
            ec = bsdf.inputs.get("Emission Color")
            if ec:
                for l in list(ec.links):
                    mat.node_tree.links.remove(l)
                ec.default_value = (0.0, 0.0, 0.0, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 0.0
        elif "M1_RedCore" in mat.name:
            # Make crimson chest core & eyes radiate strongly so Three.js bloom catches them!
            bsdf.inputs["Emission Strength"].default_value = 3.2

    out_path = os.path.join(OUT_CHARS, "monster_1_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"MONSTER_1 OK -> {os.path.getsize(out_path)//1024} KB")


def main():
    meta_path = os.path.join(OUT_CHARS, "cast_meta.json")
    meta = {}
    if os.path.exists(meta_path):
        with open(meta_path) as f:
            meta = json.load(f)

    export_monster_preserve_face()
    meta["monster_1"] = "#060508"

    extra_specs = [
        ("younger_brother", lambda n, l, y: build_younger_brother(n, l, y), False, 1.0),
        ("friend4",         lambda n, l, y: build_friend_4(n, l, y),        False, 1.0),
        ("rival_student",   lambda n, l, y: build_rival_student(n, l, y),   False, 1.0),
        ("town_guard",      lambda n, l, y: build_town_guard(n, l, y),      False, 1.0),
        ("helmet_guard",    lambda n, l, y: build_helmet_guard(n, l, y),    False, 1.0),
        ("police_officer",  lambda n, l, y: build_police_officer(n, l, y),  False, 1.0),
        ("town_resident_m", lambda n, l, y: build_town_resident_m(n, l, y), False, 1.0),
        ("elder_woman",     lambda n, l, y: build_elder_woman(n, l, y),     False, 1.0),
    ]
    for slug, fn, is_gpa, sc in extra_specs:
        meta[slug] = export_clean_blender_char(slug, fn, is_grandpa=is_gpa, root_scale=sc)

    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)
    print("REEL003_CAST_DONE")


if __name__ == "__main__":
    main()
