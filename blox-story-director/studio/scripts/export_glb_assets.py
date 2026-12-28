"""Exports all `ROBLOX ANIMATION STUDIO` Blender assets cleanly to GLB for fast Three.js rendering (`three_studio/public/glb/`).
- Converts CURVE/FONT objects (hair locks, signs, tree canopies) to MESH so zero geometry is dropped.
- Removes stiff Blender `LidCap`/`OpenMouth`/`Mouth`/`Tear` meshes so Three.js drives smooth eyelids, tears & phoneme lip-sync.
- Extracts primary colors from procedural `ValToRGB` ramps directly onto `Principled BSDF` Base Color for rich PBR WebGL look.
"""
import math
import os
import sys
import bpy

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
OUT_GLB_DIR = os.path.join(ROOT_STUDIO, "three_studio/public/glb")
for p in (
    os.path.join(ROOT_STUDIO, "studio"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Girlfriend"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/Friends"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs"),
    os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs/Birds"),
    os.path.join(ROOT_STUDIO, "05_PROPS/Accessories"),
):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character, _box, _cyl, mat_solid
from build_girlfriend import build_girlfriend
from build_family import build_mom, build_younger_sister
from build_friends import build_friend_1, build_friend_2, build_friend_3
from build_npcs import build_townsperson_f, build_student_glasses, build_student_f, build_town_resident_m
from build_npcs_modern import build_principal_teacher, build_cafe_worker
from build_grandpa_and_lucy import build_grandpa, build_grandmother, build_lucy
from build_birds import spawn_bird
from props_library import spawn_accessory_prop


def _bake_procedural_materials_for_gltf():
    """Copies midpoint `ColorRamp` color onto `Principled BSDF Base Color` & resolves emission so GLTF exports exact colors."""
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        bc_in = bsdf.inputs.get("Base Color")
        if bc_in and bc_in.is_linked:
            src_node = bc_in.links[0].from_node
            col = None
            if src_node.type == "VALTORGB" and len(src_node.color_ramp.elements) > 0:
                elems = src_node.color_ramp.elements
                col = tuple(elems[len(elems) // 2].color)
            elif src_node.type == "MIX" and len(src_node.inputs) > 6:
                col = tuple(src_node.inputs[6].default_value)
            if col is not None:
                for l in list(bc_in.links):
                    nt.links.remove(l)
                bc_in.default_value = col
        # Disconnect procedural bump/roughness links that GLTF might complain about cleanly, keep values
        for in_name in ("Roughness", "Metallic"):
            inp = bsdf.inputs.get(in_name)
            if inp and inp.is_linked:
                for l in list(inp.links):
                    nt.links.remove(l)


def _prepare_and_export(glb_name, strip_face_overlays=True, strip_snow=False):
    os.makedirs(OUT_GLB_DIR, exist_ok=True)
    # 1. Strip old Blender face decals/overlays (LidCap, OpenMouth, Mouth curves, Tear) & static Snow spheres if Three.js handles them
    drop_tokens = ("LidCap", "OpenMouth", "_Mouth", "_Tear", "HairLeafProfile", "PropCam", "BCam", "SCam", "LGC")
    for ob in list(bpy.data.objects):
        nm = ob.name
        if any(tok in nm for tok in drop_tokens) and strip_face_overlays:
            bpy.data.objects.remove(ob, do_unlink=True)
        elif strip_snow and ("Snow_" in nm or "LakeSnowVFX" in nm or "RainDrop_" in nm):
            bpy.data.objects.remove(ob, do_unlink=True)
        elif ob.hide_render:
            bpy.data.objects.remove(ob, do_unlink=True)

    # 2. Convert CURVE / FONT objects cleanly to MESH so zero hair locks / signs / canopies are skipped!
    bpy.ops.object.select_all(action="DESELECT")
    conv_targets = [ob for ob in bpy.data.objects if ob.type in ("CURVE", "FONT")]
    if conv_targets:
        for ob in conv_targets:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = conv_targets[0]
        bpy.ops.object.convert(target="MESH")

    # 3. Bake procedural node colors onto Principled BSDF directly
    _bake_procedural_materials_for_gltf()

    # 4. Export lightweight GLB (`apply_modifiers=True` bakes crisp Bevels & Subsurfs!)
    out_path = os.path.join(OUT_GLB_DIR, glb_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"EXPORTED_GLB: {out_path} ({os.path.getsize(out_path)//1024} KB)")


def export_character(slug, build_fn, lift_mustache=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = build_fn(slug, (0, 0, 0), 0.0)
    if lift_mustache:
        # Raise Grandpa's mustache puffs slightly so his lip-sync mouth underneath is 100% readable!
        for ob in bpy.data.objects:
            if "_Must_" in ob.name:
                ob.location.z += 0.026
                ob.scale.z *= 0.72
    _prepare_and_export(f"{slug}.glb", strip_face_overlays=True)


def export_set_blend(blend_path, glb_name):
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    _prepare_and_export(glb_name, strip_face_overlays=False, strip_snow=True)


def main():
    chars = [
        ("milo",          lambda n, l, y: build_main_character(n, l, y), False),
        ("lucy",          lambda n, l, y: build_lucy(n, l, y),           False),
        ("grandpa",       lambda n, l, y: build_grandpa(n, l, y),        True),
        ("grandmother",   lambda n, l, y: build_grandmother(n, l, y),    False),
        ("mom",           lambda n, l, y: build_mom(n, l, y),            False),
        ("amy",           lambda n, l, y: build_girlfriend(n, l, y),     False),
        ("ben",           lambda n, l, y: build_friend_1(n, l, y),       False),
        ("girl_soup",     lambda n, l, y: build_younger_sister(n, l, y), False),
        ("teacher",       lambda n, l, y: build_principal_teacher(n, l, y), False),
        ("friend2",       lambda n, l, y: build_friend_2(n, l, y),       False),
        ("friend3",       lambda n, l, y: build_friend_3(n, l, y),       False),
        ("town_f",        lambda n, l, y: build_townsperson_f(n, l, y),  False),
        ("student_g",     lambda n, l, y: build_student_glasses(n, l, y),False),
        ("student_f",     lambda n, l, y: build_student_f(n, l, y),      False),
        ("cafe_worker",   lambda n, l, y: build_cafe_worker(n, l, y),    False),
        ("white_sparrow", lambda n, l, y: spawn_bird(n, "white_sparrow", l, wing_flap_deg=0), False),
        ("pigeon",        lambda n, l, y: spawn_bird(n, "pigeon", l, wing_flap_deg=0),        False),
    ]
    for slug, fn, mst in chars:
        export_character(slug, fn, lift_mustache=mst)

    # Props (`umbrella`, `chips_cone`)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    spawn_accessory_prop("Umbrella", variant="umbrella_open")
    _prepare_and_export("umbrella.glb", strip_face_overlays=False)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_p = mat_solid("ChipPaper", "#f4f2ec", roughness=0.72)
    m_c = mat_solid("ChipGold",  "#f4c242", roughness=0.45)
    g = bpy.data.objects.new("ChipsCone", None); bpy.context.collection.objects.link(g)
    _cyl("Cup", 0.048, 0.088, 0.20, (0, 0, 0.10), m_p, g, segs=18)
    for fi in range(6):
        ang = fi * 1.05
        _box(f"Chip_{fi}", (0.024, 0.024, 0.14), (math.cos(ang)*0.03, math.sin(ang)*0.03, 0.21), m_c, g, bevel=0.004, rot=(0.15, -0.15, ang))
    _prepare_and_export("chips_cone.glb", strip_face_overlays=False)

    # Sets (`Beach Summer/Winter`, `Classroom`, `StoryStreet Sun & Rain`)
    sets = [
        (os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/Parks/Beach/beach_summer.blend"),         "beach_summer.glb"),
        (os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/Parks/Beach/beach_winter.blend"),         "beach_winter.glb"),
        (os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/School/Classroom/school_classroom.blend"),"classroom.glb"),
        (os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/Streets/StoryStreet/story_street_sun.blend"),  "story_street_sun.glb"),
        (os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/Streets/StoryStreet/story_street_rain.blend"), "story_street_rain.glb"),
    ]
    for bp, gn in sets:
        export_set_blend(bp, gn)
    print("ALL_STUDIO_GLB_EXPORTS_OK")


if __name__ == "__main__":
    main()
