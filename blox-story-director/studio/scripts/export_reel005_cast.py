"""Builds & exports custom Reel 005 Blender cast:
1. `noah_blender.glb` (12yo boy: brown messy hair, blue hoodie w/ kangaroo pocket & drawstrings, denim jeans, white/blue sneakers)
2. `young_noah_blender.glb` (Young Noah: ~0.70x scale w/ cream baking apron + playful white flour smudges for kitchen cookie flashback!)
3. `grandma_rose_blender.glb` (~75yo: silver wavy hair & bun, glasses, LAVENDER ribbed cardigan over cream top, pearl jewelry, dark pants)
Reuses existing `mom_blender.glb` and renders `07_PROJECTS/Video 005/cast_005_preview.png` for creator approval!
"""
import json
import math
import os
import sys
import bpy

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
MC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character")
FAM_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family")
NPC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/NPCs")
THREE_SCRIPTS = os.path.join(ROOT_STUDIO, "three_studio/scripts")

for p in (MC_DIR, FAM_DIR, NPC_DIR, THREE_SCRIPTS):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    mat_solid, mat_cyl_rib_knit, mat_cotton_weave, mat_hair_strands,
    _box, _cyl, _sphere, _curved_spike,
)
from build_family import _base_rig, _add_face, _add_arms, _add_cargo_pants_shoes, mat_gradient_iris
from build_grandpa_and_lucy import _add_glasses
from export_blender_cast_v2 import (
    OUT_CHARS, _extract_head_skin_hex, _bake_primary_color_for_gltf,
)


def _uv_all_meshes():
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

OUT_PROJ = os.path.join(ROOT_STUDIO, "07_PROJECTS/Video 005")
os.makedirs(OUT_PROJ, exist_ok=True)
OUT_PREVIEW = os.path.join(OUT_PROJ, "cast_005_preview.png")


def build_noah(name="Noah", loc=(0, 0, 0), yaw_deg=0.0, scale=0.88, baking_flour=False):
    """Noah (12yo): Messy brown layered hair, blue hoodie + drawstrings + pocket, blue denim jeans, white sneakers."""
    skin_m = mat_solid(f"{name}_Skin", "#eec0a2", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands(f"{name}_Hair", "#563826", "#342014")
    hoodie_m = mat_cyl_rib_knit(f"{name}_Hoodie", "#2d60a8", "#204882", rib_count=34.0, bump_str=0.18)
    cuff_m = mat_solid(f"{name}_Cuff", "#234a82", roughness=0.68)
    cord_m = mat_solid(f"{name}_Cord", "#f2ede2", roughness=0.55)
    jeans_m = mat_cotton_weave(f"{name}_Jeans", "#37557d", "#263d5c", bump_str=0.10)
    shoe_m = mat_solid(f"{name}_Shoe", "#f2f4f7", roughness=0.38, coat=0.12)
    sole_m = mat_solid(f"{name}_Sole", "#294b7d", roughness=0.52)
    iris_m = mat_gradient_iris(f"{name}_Iris", "#16468a", "#2b82df", "#6ec2ff")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=scale, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.05, mouth="smile")

    # Layered sculpted messy brown hair (`29 curved layered ribbon locks + textured crown dome matching Main Character sketch!`)
    _sphere(f"{name}_HairCrown", 0.378, (0, 0.01, 0.545), hair_m, scale=(1.03, 1.05, 0.72), parent=neck_j)
    _sphere(f"{name}_HairTopDome", 0.355, (0, 0.00, 0.60), hair_m, scale=(1.02, 1.04, 0.60), parent=neck_j)
    _sphere(f"{name}_HairBackBase", 0.358, (0, 0.11, 0.44), hair_m, scale=(1.02, 0.88, 0.82), parent=neck_j)
    spikes = [
        [(-0.24, -0.22, 0.60, 0.112), (-0.30, -0.34, 0.50, 0.095), (-0.32, -0.35, 0.40, 0.032)],
        [(-0.13, -0.27, 0.63, 0.122), (-0.17, -0.38, 0.52, 0.102), (-0.21, -0.39, 0.42, 0.035)],
        [(0.01, -0.29, 0.64, 0.128), (-0.01, -0.40, 0.53, 0.106), (-0.04, -0.41, 0.43, 0.035)],
        [(0.15, -0.27, 0.63, 0.122), (0.19, -0.38, 0.52, 0.100), (0.23, -0.39, 0.42, 0.035)],
        [(0.26, -0.21, 0.59, 0.110), (0.31, -0.32, 0.49, 0.090), (0.33, -0.34, 0.39, 0.032)],
        [(-0.22, -0.16, 0.67, 0.115), (-0.31, -0.27, 0.65, 0.096), (-0.36, -0.33, 0.56, 0.038)],
        [(-0.08, -0.19, 0.69, 0.120), (-0.12, -0.31, 0.68, 0.100), (-0.16, -0.37, 0.59, 0.038)],
        [(0.08, -0.19, 0.69, 0.120), (0.13, -0.31, 0.68, 0.100), (0.17, -0.37, 0.59, 0.038)],
        [(0.23, -0.16, 0.66, 0.115), (0.32, -0.26, 0.64, 0.095), (0.37, -0.32, 0.55, 0.038)],
        [(-0.22, -0.06, 0.68, 0.118), (-0.30, -0.08, 0.77, 0.098), (-0.35, -0.02, 0.74, 0.042)],
        [(-0.10, -0.08, 0.71, 0.124), (-0.13, -0.12, 0.81, 0.102), (-0.16, -0.04, 0.82, 0.045)],
        [(0.03, -0.07, 0.72, 0.128), (0.04, -0.09, 0.83, 0.105), (0.06, 0.02, 0.82, 0.045)],
        [(0.16, -0.07, 0.70, 0.122), (0.22, -0.10, 0.80, 0.100), (0.26, -0.02, 0.78, 0.044)],
        [(0.25, -0.03, 0.66, 0.114), (0.34, -0.04, 0.74, 0.092), (0.38, 0.03, 0.69, 0.040)],
        [(-0.18, 0.08, 0.70, 0.120), (-0.25, 0.18, 0.77, 0.096), (-0.29, 0.28, 0.71, 0.042)],
        [(0.00, 0.09, 0.72, 0.125), (0.01, 0.21, 0.80, 0.100), (0.02, 0.31, 0.74, 0.045)],
        [(0.18, 0.08, 0.70, 0.120), (0.25, 0.18, 0.77, 0.096), (0.29, 0.28, 0.71, 0.042)],
        [(-0.24, 0.20, 0.58, 0.118), (-0.33, 0.32, 0.54, 0.092), (-0.35, 0.36, 0.44, 0.038)],
        [(-0.08, 0.24, 0.61, 0.124), (-0.11, 0.38, 0.58, 0.098), (-0.12, 0.42, 0.48, 0.040)],
        [(0.10, 0.24, 0.61, 0.124), (0.14, 0.38, 0.58, 0.098), (0.15, 0.42, 0.48, 0.040)],
        [(0.24, 0.20, 0.58, 0.118), (0.33, 0.32, 0.54, 0.092), (0.35, 0.36, 0.44, 0.038)],
        [(-0.21, 0.26, 0.45, 0.110), (-0.26, 0.36, 0.36, 0.084), (-0.27, 0.38, 0.27, 0.032)],
        [(-0.06, 0.28, 0.47, 0.115), (-0.07, 0.39, 0.37, 0.088), (-0.08, 0.41, 0.27, 0.032)],
        [(0.09, 0.28, 0.47, 0.115), (0.10, 0.39, 0.37, 0.088), (0.11, 0.41, 0.27, 0.032)],
        [(0.22, 0.26, 0.45, 0.110), (0.27, 0.36, 0.36, 0.084), (0.28, 0.38, 0.27, 0.032)],
        [(-0.30, -0.02, 0.54, 0.105), (-0.37, -0.03, 0.42, 0.082), (-0.38, -0.05, 0.31, 0.028)],
        [(-0.29, 0.12, 0.52, 0.102), (-0.37, 0.14, 0.40, 0.080), (-0.38, 0.15, 0.29, 0.028)],
        [(0.30, -0.02, 0.54, 0.105), (0.37, -0.03, 0.42, 0.082), (0.38, -0.05, 0.31, 0.028)],
        [(0.29, 0.12, 0.52, 0.102), (0.37, 0.14, 0.40, 0.080), (0.38, 0.15, 0.29, 0.028)],
    ]
    for idx, pts in enumerate(spikes):
        _curved_spike(f"{name}_Lock_{idx}", pts, hair_m, neck_j)

    # Blue hoodie torso + hood collar + kangaroo front pocket + drawstrings
    _box(f"{name}_HoodieTorso", (0.86, 0.52, 0.94), (0, 0, 0.47), hoodie_m, torso_j, bevel=0.06)
    _box(f"{name}_HoodCollar", (0.64, 0.42, 0.24), (0, 0.08, 0.90), hoodie_m, torso_j, bevel=0.06)
    _box(f"{name}_HoodBack", (0.62, 0.22, 0.34), (0, 0.28, 0.76), hoodie_m, torso_j, bevel=0.06)
    _box(f"{name}_Pocket", (0.56, 0.08, 0.26), (0, -0.26, 0.20), cuff_m, torso_j, bevel=0.03)
    for sx in (-1, 1):
        _cyl(f"{name}_String_{sx}", 0.018, 0.018, 0.28, (sx * 0.09, -0.27, 0.70), cord_m, torso_j, segs=10)
        _sphere(f"{name}_StringTip_{sx}", 0.022, (sx * 0.09, -0.27, 0.56), cord_m, parent=torso_j)

    if baking_flour:
        apron_m = mat_cotton_weave(f"{name}_Apron", "#f5efe6", "#dfd6c7", bump_str=0.06)
        flour_m = mat_solid(f"{name}_Flour", "#fbfaf7", roughness=0.92)
        _box(f"{name}_ApronFront", (0.76, 0.06, 0.78), (0, -0.275, 0.38), apron_m, torso_j, bevel=0.02)
        _cyl(f"{name}_ApronNeck", 0.22, 0.22, 0.04, (0, -0.02, 0.88), apron_m, torso_j, segs=20)
        for sx, px, pz, pr in [(-1, -0.14, 0.24, 0.055), (1, 0.16, 0.26, 0.045)]:
            _sphere(f"{name}_CheekFlour_{idx}_{sx}", pr, (px, -0.352, pz), flour_m, scale=(1.1, 0.28, 0.8), parent=neck_j, subsurf=0)
        for sx, fx, fz, fr in [(-1, -0.16, 0.42, 0.11), (1, 0.14, 0.24, 0.13), (0, 0.02, 0.56, 0.08)]:
            _sphere(f"{name}_ApronFlour_{sx}_{fx}", fr, (fx, -0.305, fz), flour_m, scale=(1.2, 0.22, 0.9), parent=torso_j, subsurf=0)

    _add_arms(name, torso_j, skin_m, hoodie_m, hoodie_m, cuff_m)
    _add_cargo_pants_shoes(name, pelvis, jeans_m, shoe_m, sole_m, pockets=False)
    return root


def build_grandma_rose(name="GrandmaRose", loc=(0, 0, 0), yaw_deg=0.0, baking_flour=False):
    """Grandma Rose (~75yo): Grey wavy hair & bun, glasses, LAVENDER ribbed cardigan, cream top, pearl jewelry."""
    skin_m = mat_solid(f"{name}_Skin", "#e3b991", roughness=0.48, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands(f"{name}_Hair", "#d8dae0", "#afb4c0")
    card_m = mat_cyl_rib_knit(f"{name}_Cardigan", "#9c80c4", "#7c60a4", rib_count=34.0, bump_str=0.24)
    top_m = mat_cotton_weave(f"{name}_Top", "#f6f2eb", "#e5dfd4", bump_str=0.05)
    scarf_m = mat_cyl_rib_knit(f"{name}_Scarf", "#c8b2e2", "#9f84c2", rib_count=24.0, bump_str=0.18)
    pants_m = mat_cotton_weave(f"{name}_Pants", "#2f3138", "#202228", bump_str=0.07)
    shoe_m = mat_solid(f"{name}_Shoe", "#dcdde2", roughness=0.42, coat=0.12)
    sole_m = mat_solid(f"{name}_Sole", "#24262c", roughness=0.52)
    pearl_m = mat_solid(f"{name}_Pearl", "#fbfaf6", roughness=0.12, coat=0.8)
    iris_m = mat_gradient_iris(f"{name}_Iris", "#3b2008", "#8f5222", "#d89048")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.97, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.03, lashes=True, mouth="smile")
    _add_glasses(name, neck_j, frame_hex="#262830")

    _sphere(f"{name}_HairCrown", 0.388, (0, 0.02, 0.60), hair_m, scale=(1.04, 1.06, 0.72), parent=neck_j)
    _sphere(f"{name}_HairBun", 0.22, (0, 0.38, 0.56), hair_m, scale=(1.05, 0.88, 1.05), parent=neck_j)
    _box(f"{name}_HairBack", (0.72, 0.24, 0.42), (0, 0.24, 0.38), hair_m, neck_j, bevel=0.08)
    for sx in (-1, 1):
        _sphere(f"{name}_Earring_{sx}", 0.035, (sx * 0.365, -0.02, 0.24), pearl_m, parent=neck_j)
        pts = [(sx * 0.06, -0.32, 0.64, 0.085), (sx * 0.24, -0.26, 0.56, 0.072), (sx * 0.35, -0.04, 0.42, 0.045)]
        _curved_spike(f"{name}_Bang_{sx}", pts, hair_m, neck_j)

    # Cream knit blouse + Lavender open cardigan + soft lavender scarf + pearl pendant
    _box(f"{name}_TopInner", (0.82, 0.48, 0.90), (0, 0, 0.47), top_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_CardPanel_{sx}", (0.28, 0.50, 0.92), (sx * 0.29, -0.02, 0.47), card_m, torso_j, bevel=0.045)
    _box(f"{name}_CardBack", (0.86, 0.16, 0.92), (0, 0.185, 0.47), card_m, torso_j, bevel=0.045)
    _cyl(f"{name}_ScarfLoop", 0.33, 0.35, 0.17, (0, 0, 0.91), scarf_m, torso_j, segs=32, bevel=0.04)
    _sphere(f"{name}_Pendant", 0.032, (0, -0.255, 0.72), pearl_m, parent=torso_j)

    if baking_flour:
        apron_m = mat_cotton_weave(f"{name}_Apron", "#faf5ec", "#e2dacb", bump_str=0.06)
        flour_m = mat_solid(f"{name}_Flour", "#ffffff", roughness=0.92)
        _box(f"{name}_ApronFront", (0.78, 0.05, 0.80), (0, -0.28, 0.38), apron_m, torso_j, bevel=0.02)
        _sphere(f"{name}_CheekFlour", 0.048, (0.15, -0.355, 0.24), flour_m, scale=(1.1, 0.25, 0.8), parent=neck_j, subsurf=0)
        _sphere(f"{name}_ApronFlour", 0.13, (-0.12, -0.31, 0.34), flour_m, scale=(1.2, 0.22, 0.9), parent=torso_j, subsurf=0)

    _add_arms(name, torso_j, skin_m, card_m, card_m, card_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=False)
    return root


def _export_one(slug, fn, **kwargs):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn(**kwargs)
    drop_face_3d = (
        "_Sclera_", "_Iris_", "_Pupil_", "_Glint", "_UpperLash_", "_LashWing_",
        "_Brow_", "_Mouth", "OpenMouth", "LidCap", "_Tongue", "_Teeth",
    )
    for ob in list(bpy.data.objects):
        if any(tok in ob.name for tok in drop_face_3d):
            bpy.data.objects.remove(ob, do_unlink=True)
        elif ob.hide_render and "HairLeafProfile" not in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)
        elif "_GlLens" in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)
        elif "_Gl" in ob.name:
            ob.location.y -= 0.014

    for ob in bpy.data.objects:
        if ob.name.endswith("_Shoulder_L") or ob.name.endswith("_Shoulder_R"):
            ob.location.x *= 0.91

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

    _uv_all_meshes()
    _bake_primary_color_for_gltf()
    skin_hex = _extract_head_skin_hex()
    out_glb = os.path.join(OUT_CHARS, f"{slug}_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"EXPORTED -> {out_glb} ({os.path.getsize(out_glb)//1024} KB), skin={skin_hex}")
    return skin_hex


def render_preview():
    from build_family import build_mom
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_noah("Noah", (-2.1, 0, 0), 12.0, scale=0.88)
    build_noah("YoungNoah", (-0.7, 0, 0), 8.0, scale=0.68, baking_flour=True)
    build_grandma_rose("GrandmaRose", (0.75, 0, 0), -8.0)
    build_mom("Mom", (2.2, 0, 0), -14.0)

    bpy.ops.mesh.primitive_plane_add(size=24.0, location=(0, 0, 0))
    fl = bpy.context.active_object
    fl.data.materials.append(mat_solid("Floor", "#dcd3c6", roughness=0.72))

    # Warm clean studio lighting
    for name, loc, e in [
        ("Key", (-4.5, -5.5, 5.5), 950.0),
        ("Fill", (4.5, -4.5, 3.8), 420.0),
        ("Rim", (0.0, 5.0, 4.5), 650.0),
    ]:
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = e
        ld.size = 4.5
        ld.color = (1.0, 0.94, 0.86)
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (math.radians(55 if loc[1] < 0 else -50), 0, math.radians(-28 if loc[0] < 0 else (28 if loc[0] > 0 else 180)))

    world = bpy.data.worlds.new("W")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.88, 0.83, 0.76, 1.0)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.75

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 42.0
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.collection.objects.link(co)
    co.location = (0.05, -7.2, 1.85)
    co.rotation_euler = (math.radians(84), 0, 0)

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
    sc.render.filepath = OUT_PREVIEW
    bpy.ops.render.render(write_still=True)
    print(f"CAST PREVIEW RENDERED -> {OUT_PREVIEW}")


if __name__ == "__main__":
    meta_path = os.path.join(OUT_CHARS, "cast_meta.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    meta["noah"] = _export_one("noah", build_noah, name="Noah", scale=0.88, baking_flour=False)
    meta["young_noah"] = _export_one("young_noah", build_noah, name="YoungNoah", scale=0.68, baking_flour=True)
    meta["grandma_rose"] = _export_one("grandma_rose", build_grandma_rose, name="GrandmaRose", baking_flour=False)
    meta["grandma_baking"] = _export_one("grandma_baking", build_grandma_rose, name="GrandmaBake", baking_flour=True)
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)
    render_preview()
