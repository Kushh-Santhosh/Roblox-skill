"""Builds & exports Reference-Style Cinema Characters (`CinemaBoy` + `CinemaMom`) in Blender 5.3+:
- Matches Part 1 & Part 2 Nine Count reference aesthetic:
  - Softly beveled R15 Roblox silhouettes w/ real Poly Haven 2K PBR fabrics (`knit_fleece`, `denim`, `brown_leather`)
  - Layered messy sweeping hair locks draping naturally across forehead (`_Bang_*`) + Mom's long auburn waves w/ silver-grey highlight strands (`_WaveLock_*`)
  - Luminous painted anime/Roblox eyes + arched brows for Cycles hero portrait (`01_CHARACTERS/hero_cinema_character_preview.png`)
  - Exports clean animated Three.js GLBs (`cinema_boy_blender.glb`, `cinema_mom_blender.glb`) & registers `cast_meta.json`.
"""
import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
MC_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Main Character")
FAM_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Family")
THREE_SCRIPTS = os.path.join(ROOT_STUDIO, "three_studio/scripts")
OUT_TEX = os.path.join(ROOT_STUDIO, "three_studio/public/v2/tex")
OUT_CHARS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/chars")
OUT_PNG = os.path.join(ROOT_STUDIO, "01_CHARACTERS/hero_cinema_character_preview.png")

for p in (MC_DIR, FAM_DIR, THREE_SCRIPTS):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    _hex, mat_solid, mat_hair_strands, _box, _cyl, _sphere, _curved_spike,
)
from build_family import _base_rig, _add_face, _add_arms, _add_cargo_pants_shoes, mat_gradient_iris
from export_blender_cast_v2 import _extract_head_skin_hex, _bake_primary_color_for_gltf


def mat_pbr_tinted(name, tex_prefix, tint_hex, rough_scale=1.0, bump_str=0.22, repeat=2.4):
    """Uses converted Poly Haven 2K PBR maps tinted cleanly to exact costume palette (`knit_fleece`, `denim`, `brown_leather`)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Sheen Weight"].default_value = 0.42 if "knit" in tex_prefix or "denim" in tex_prefix else 0.12
    bsdf.inputs["Specular IOR Level"].default_value = 0.30

    diff_p = os.path.join(OUT_TEX, f"{tex_prefix}_diff.jpg")
    nor_p = os.path.join(OUT_TEX, f"{tex_prefix}_nor.png")
    rough_p = os.path.join(OUT_TEX, f"{tex_prefix}_rough.jpg")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (repeat, repeat, repeat)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    # Keep rich exact garment color cleanly on Base Color (`no grey washout!`) + bake tactile 2K normal & roughness!
    bsdf.inputs["Base Color"].default_value = _hex(tint_hex)
    if os.path.exists(diff_p):
        t_diff = nt.nodes.new("ShaderNodeTexImage")
        t_diff.image = bpy.data.images.load(diff_p)
        t_diff.image.colorspace_settings.name = "sRGB"
        nt.links.new(mp.outputs["Vector"], t_diff.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "SOFT_LIGHT"
        mix.inputs[0].default_value = 0.28
        mix.inputs[6].default_value = _hex(tint_hex)
        nt.links.new(t_diff.outputs["Color"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    if os.path.exists(rough_p):
        t_r = nt.nodes.new("ShaderNodeTexImage")
        t_r.image = bpy.data.images.load(rough_p)
        t_r.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t_r.inputs["Vector"])
        math_n = nt.nodes.new("ShaderNodeMath")
        math_n.operation = "MULTIPLY"
        math_n.inputs[1].default_value = rough_scale
        nt.links.new(t_r.outputs["Color"], math_n.inputs[0])
        nt.links.new(math_n.outputs["Value"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = 0.78

    if os.path.exists(nor_p):
        t_n = nt.nodes.new("ShaderNodeTexImage")
        t_n.image = bpy.data.images.load(nor_p)
        t_n.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t_n.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = bump_str * 3.0
        nt.links.new(t_n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    return m


def _uv_project_all():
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
                        uv_layer.data[li].uv = (v.x * 1.1, v.y * 1.1)
                    elif ax >= ay:
                        uv_layer.data[li].uv = (v.y * 1.1, v.z * 1.1)
                    else:
                        uv_layer.data[li].uv = (v.x * 1.1, v.z * 1.1)


def build_cinema_boy(name="CinemaBoy", loc=(0, 0, 0), yaw_deg=0.0, scale=0.96):
    """Reference-style boy/teen (`Nine Count Noah`): sweeping messy chestnut bangs, crimson-lined dark hoodie, denim jeans, leather shoes."""
    skin_m = mat_solid(f"{name}_Skin", "#e6ac88", roughness=0.48, sss=0.14, spec=0.25)
    hair_m = mat_hair_strands(f"{name}_Hair", "#492715", "#29140a")
    hair_hi_m = mat_hair_strands(f"{name}_HairHi", "#6b3b20", "#3d2011")
    hoodie_m = mat_pbr_tinted(f"{name}_Hoodie", "knit_fleece", "#232833", rough_scale=1.12, bump_str=0.34, repeat=2.8)
    crimson_m = mat_pbr_tinted(f"{name}_Trim", "knit_fleece", "#be252e", rough_scale=1.02, bump_str=0.24, repeat=2.5)
    cord_m = mat_solid(f"{name}_Cord", "#f3eee5", roughness=0.52)
    jeans_m = mat_pbr_tinted(f"{name}_Jeans", "denim", "#2c4668", rough_scale=1.08, bump_str=0.26, repeat=2.8)
    shoe_m = mat_pbr_tinted(f"{name}_Shoe", "brown_leather", "#202228", rough_scale=0.84, bump_str=0.20, repeat=2.2)
    sole_m = mat_solid(f"{name}_Sole", "#eef1f5", roughness=0.42)
    iris_m = mat_gradient_iris(f"{name}_Iris", "#3b1f10", "#693b1f", "#9e6238")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=scale, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.04, mouth="smile")

    # Thick dome cap + sculpted messy downward-sweeping bangs brushing cleanly over eyebrows (`Reference Noah look!`)
    _sphere(f"{name}_HairCrown", 0.376, (0, 0.015, 0.54), hair_m, scale=(1.04, 1.06, 0.72), parent=neck_j)
    _sphere(f"{name}_HairTopDome", 0.358, (0, 0.005, 0.60), hair_m, scale=(1.03, 1.05, 0.60), parent=neck_j)
    _sphere(f"{name}_HairBackCap", 0.362, (0, 0.125, 0.42), hair_m, scale=(1.04, 0.90, 0.86), parent=neck_j)

    bang_locks = [
        # Forehead drooping curved fringe strands (named _Bang_* so Three.js hair spring animates them!)
        ([(-0.26, -0.18, 0.62, 0.115), (-0.33, -0.29, 0.51, 0.095), (-0.35, -0.31, 0.36, 0.032)], hair_m),
        ([(-0.16, -0.24, 0.64, 0.126), (-0.21, -0.36, 0.52, 0.105), (-0.24, -0.37, 0.38, 0.035)], hair_hi_m),
        ([(-0.04, -0.27, 0.65, 0.134), (-0.06, -0.38, 0.52, 0.112), (-0.08, -0.39, 0.37, 0.034)], hair_m),
        ([(0.08, -0.27, 0.65, 0.132), (0.10, -0.38, 0.52, 0.110), (0.12, -0.39, 0.38, 0.034)], hair_hi_m),
        ([(0.19, -0.23, 0.63, 0.122), (0.24, -0.35, 0.51, 0.102), (0.26, -0.36, 0.37, 0.034)], hair_m),
        ([(0.27, -0.17, 0.61, 0.112), (0.34, -0.28, 0.49, 0.094), (0.36, -0.30, 0.35, 0.030)], hair_m),
        # Upper overlapping crown sweeps
        ([(-0.22, -0.11, 0.69, 0.120), (-0.32, -0.20, 0.67, 0.100), (-0.38, -0.26, 0.54, 0.040)], hair_m),
        ([(-0.08, -0.14, 0.72, 0.128), (-0.11, -0.26, 0.71, 0.105), (-0.15, -0.34, 0.58, 0.042)], hair_hi_m),
        ([(0.09, -0.14, 0.72, 0.128), (0.13, -0.26, 0.71, 0.105), (0.17, -0.34, 0.58, 0.042)], hair_m),
        ([(0.23, -0.10, 0.68, 0.118), (0.33, -0.19, 0.66, 0.098), (0.39, -0.25, 0.53, 0.040)], hair_hi_m),
        # Cheek-hugging sideburns + back crown taper locks
        ([(-0.33, -0.02, 0.54, 0.104), (-0.37, -0.14, 0.39, 0.086), (-0.36, -0.20, 0.25, 0.030)], hair_m),
        ([(0.33, -0.02, 0.54, 0.104), (0.37, -0.14, 0.39, 0.086), (0.36, -0.20, 0.25, 0.030)], hair_m),
        ([(-0.18, 0.20, 0.66, 0.120), (-0.25, 0.33, 0.56, 0.098), (-0.27, 0.36, 0.36, 0.040)], hair_m),
        ([(0.00, 0.22, 0.67, 0.125), (0.00, 0.35, 0.57, 0.102), (0.00, 0.38, 0.35, 0.042)], hair_hi_m),
        ([(0.18, 0.20, 0.66, 0.120), (0.25, 0.33, 0.56, 0.098), (0.27, 0.36, 0.36, 0.040)], hair_m),
    ]
    for i, (pts, m_lock) in enumerate(bang_locks):
        _curved_spike(f"{name}_Bang_{i:02d}", pts, m_lock, parent=neck_j)

    # Zip-up Hoodie Torso w/ crimson collar lining, kangaroo pocket, rolled waist hem & drawstrings
    _box(f"{name}_Torso", (0.98, 0.52, 1.00), (0, 0, 0.50), hoodie_m, bevel=0.055, parent=torso_j)
    _box(f"{name}_ZipStripe", (0.04, 0.025, 0.96), (0, -0.262, 0.50), crimson_m, bevel=0.012, parent=torso_j)
    _box(f"{name}_Pocket", (0.64, 0.06, 0.30), (0, -0.258, 0.22), hoodie_m, bevel=0.028, parent=torso_j)
    _box(f"{name}_Hem", (1.01, 0.55, 0.12), (0, 0, 0.06), hoodie_m, bevel=0.032, parent=torso_j)
    _cyl(f"{name}_CollarOuter", 0.31, 0.33, 0.18, (0, 0.01, 0.99), hoodie_m, parent=torso_j)
    _cyl(f"{name}_CollarInner", 0.26, 0.28, 0.19, (0, 0.01, 1.00), crimson_m, parent=torso_j)
    _box(f"{name}_HoodBack", (0.66, 0.26, 0.34), (0, 0.28, 0.88), hoodie_m, bevel=0.055, parent=torso_j)
    _cyl(f"{name}_CordL", 0.016, 0.016, 0.28, (-0.10, -0.278, 0.81), cord_m, parent=torso_j)
    _cyl(f"{name}_CordR", 0.016, 0.016, 0.28, (0.10, -0.278, 0.81), cord_m, parent=torso_j)

    _add_arms(name, torso_j, skin_m, hoodie_m, hoodie_m, crimson_m)
    _add_cargo_pants_shoes(name, pelvis, jeans_m, shoe_m, sole_m, pockets=True)
    return root


def build_cinema_mom(name="CinemaMom", loc=(0, 0, 0), yaw_deg=0.0, scale=0.98):
    """Reference-style Mom (`Mara`): long auburn-chestnut hair w/ silver-grey highlight streaks, mustard knitted cardigan, cream sweater, denim jeans."""
    skin_m = mat_solid(f"{name}_Skin", "#e8b08e", roughness=0.48, sss=0.14, spec=0.24)
    hair_m = mat_hair_strands(f"{name}_Hair", "#63281b", "#38140b")
    silver_m = mat_hair_strands(f"{name}_HairSilver", "#d2ccc6", "#9a938d")
    card_m = mat_pbr_tinted(f"{name}_Cardigan", "knit_fleece", "#de9a2e", rough_scale=1.12, bump_str=0.38, repeat=2.8)
    inner_m = mat_pbr_tinted(f"{name}_InnerTop", "knit_fleece", "#f0e7d8", rough_scale=1.06, bump_str=0.26, repeat=2.6)
    jeans_m = mat_pbr_tinted(f"{name}_Jeans", "denim", "#37557a", rough_scale=1.06, bump_str=0.26, repeat=2.8)
    belt_m = mat_pbr_tinted(f"{name}_Belt", "brown_leather", "#5c3620", rough_scale=0.80, bump_str=0.22, repeat=2.0)
    gold_m = mat_solid(f"{name}_Gold", "#e4ba52", roughness=0.22, spec=0.75)
    shoe_m = mat_pbr_tinted(f"{name}_Shoe", "brown_leather", "#4a2e1d", rough_scale=0.78, bump_str=0.20, repeat=2.0)
    sole_m = mat_solid(f"{name}_Sole", "#241914", roughness=0.58)
    iris_m = mat_gradient_iris(f"{name}_Iris", "#1f4d32", "#3a8054", "#6bbd86")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=scale, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=0.05, mouth="smile")

    # Center-parted flowing auburn hair w/ silver-grey memory-age highlight streaks (`Part 1 & Part 2 Mom Mara!`)
    _sphere(f"{name}_HairCrown", 0.384, (0, 0.035, 0.545), hair_m, scale=(1.06, 1.08, 0.74), parent=neck_j)
    _sphere(f"{name}_HairPartL", 0.24, (-0.16, -0.05, 0.62), hair_m, scale=(1.15, 1.25, 0.68), parent=neck_j)
    _sphere(f"{name}_HairPartR", 0.24, (0.16, -0.05, 0.62), hair_m, scale=(1.15, 1.25, 0.68), parent=neck_j)
    _box(f"{name}_HairBackDrape", (0.80, 0.26, 0.94), (0, 0.29, 0.06), hair_m, bevel=0.07, parent=neck_j)
    mom_locks = [
        # Left & right curved face-framing S-waves (wider around cheeks + natural taper tips + silver highlight!)
        ([(-0.18, -0.22, 0.66, 0.118), (-0.34, -0.26, 0.42, 0.102), (-0.40, -0.14, 0.08, 0.052)], hair_m),
        ([(0.18, -0.22, 0.66, 0.118), (0.34, -0.26, 0.42, 0.102), (0.40, -0.14, 0.08, 0.052)], hair_m),
        ([(0.24, -0.17, 0.62, 0.074), (0.36, -0.21, 0.38, 0.062), (0.40, -0.10, 0.05, 0.034)], silver_m),
        ([(-0.25, -0.14, 0.62, 0.068), (-0.36, -0.18, 0.39, 0.058), (-0.40, -0.08, 0.06, 0.032)], silver_m),
        ([(-0.35, 0.08, 0.56, 0.112), (-0.42, 0.12, 0.24, 0.095), (-0.39, 0.14, -0.14, 0.055)], hair_m),
        ([(0.35, 0.08, 0.56, 0.112), (0.42, 0.12, 0.24, 0.095), (0.39, 0.14, -0.14, 0.055)], hair_m),
        ([(-0.16, 0.26, 0.58, 0.122), (-0.20, 0.34, 0.20, 0.104), (-0.22, 0.32, -0.20, 0.065)], hair_m),
        ([(0.16, 0.26, 0.58, 0.122), (0.20, 0.34, 0.20, 0.104), (0.22, 0.32, -0.20, 0.065)], hair_m),
    ]
    for i, (pts, m_lock) in enumerate(mom_locks):
        _curved_spike(f"{name}_WaveLock_{i:02d}", pts, m_lock, parent=neck_j)

    # Cozy Cream Turtleneck + Mustard Knitted Cardigan Panels + Gold Coin Pendant & Belt
    _box(f"{name}_InnerTorso", (0.90, 0.48, 0.96), (0, 0, 0.49), inner_m, bevel=0.05, parent=torso_j)
    _cyl(f"{name}_Turtleneck", 0.23, 0.25, 0.16, (0, 0, 1.00), inner_m, parent=torso_j)
    _box(f"{name}_CardL", (0.32, 0.52, 0.98), (-0.31, -0.01, 0.50), card_m, bevel=0.045, parent=torso_j)
    _box(f"{name}_CardR", (0.32, 0.52, 0.98), (0.31, -0.01, 0.50), card_m, bevel=0.045, parent=torso_j)
    _box(f"{name}_CardBack", (0.92, 0.18, 0.98), (0, 0.17, 0.50), card_m, bevel=0.045, parent=torso_j)
    _box(f"{name}_Belt", (0.94, 0.51, 0.10), (0, 0, 0.06), belt_m, bevel=0.02, parent=torso_j)
    _box(f"{name}_Buckle", (0.14, 0.04, 0.11), (0, -0.265, 0.06), gold_m, bevel=0.015, parent=torso_j)

    _add_arms(name, torso_j, skin_m, card_m, card_m, inner_m)
    _add_cargo_pants_shoes(name, pelvis, jeans_m, shoe_m, sole_m, pockets=False, wide_jeans=True)
    return root


# -------------------------------------------------------------------------
# 1. RENDER CYCLES METAL PORTRAIT & TURNAROUND PNG FOR CREATOR REVIEW!
# -------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
build_cinema_boy("CinemaBoy", (-1.08, 0.0, 0.0), yaw_deg=14.0, scale=0.96)
build_cinema_mom("CinemaMom", (1.08, 0.0, 0.0), yaw_deg=-14.0, scale=0.98)
_uv_project_all()

# Subtle floor stage
bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, 0))
fl = bpy.context.active_object
fl.data.materials.append(mat_solid("StudioFloor", "#232630", roughness=0.45, coat=0.18))

# Warm golden key + cool slate rim + balanced front fill (`no washed-out skin!`)
for nm, loc, rot, eng, col, sz in [
    ("WarmKey", (-2.8, -3.6, 3.8), (54, 0, -34), 860.0, (1.0, 0.90, 0.78), 3.4),
    ("CoolRim", (2.9, 2.9, 3.4), (62, 0, 140), 1350.0, (0.64, 0.82, 1.0), 2.8),
    ("SoftFill", (0.2, -4.4, 2.2), (76, 0, 4), 290.0, (0.94, 0.96, 1.0), 4.2),
]:
    ld = bpy.data.lights.new(nm, type="AREA")
    ld.energy = eng
    ld.color = col
    ld.size = sz
    lo = bpy.data.objects.new(nm, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = tuple(math.radians(a) for a in rot)

world = bpy.data.worlds.new("StudioW")
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.06, 0.07, 0.11, 1.0)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55

cd = bpy.data.cameras.new("Cam")
cd.lens = 40.0
co = bpy.data.objects.new("Cam", cd)
bpy.context.collection.objects.link(co)
co.location = (0.0, -5.25, 1.48)
co.rotation_euler = (math.radians(87.5), 0, 0)

sc = bpy.context.scene
sc.camera = co
sc.render.engine = "CYCLES"
try:
    sc.cycles.device = "GPU"
    bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "METAL"
except Exception:
    pass
sc.cycles.samples = 64
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.render.resolution_x = 1280
sc.render.resolution_y = 960
sc.render.filepath = OUT_PNG
bpy.ops.render.render(write_still=True)
print(f"HERO PNG RENDERED -> {OUT_PNG}")


# -------------------------------------------------------------------------
# 2. EXPORT RIGGED GLBs (`cinema_boy_blender.glb`, `cinema_mom_blender.glb`)
# -------------------------------------------------------------------------
meta_path = os.path.join(OUT_CHARS, "cast_meta.json")
cast_meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}

for slug, fn in [("cinema_boy", build_cinema_boy), ("cinema_mom", build_cinema_mom)]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn(slug, (0, 0, 0), 0.0)
    drop_face_3d = (
        "_Sclera_", "_Iris_", "_Pupil_", "_Glint", "_UpperLash_", "_LashWing_",
        "_Brow_", "_Mouth", "OpenMouth", "LidCap", "_Tongue", "_Teeth",
    )
    for ob in list(bpy.data.objects):
        if any(tok in ob.name for tok in drop_face_3d):
            bpy.data.objects.remove(ob, do_unlink=True)
        elif ob.hide_render and "HairLeafProfile" not in ob.name:
            bpy.data.objects.remove(ob, do_unlink=True)
    for ob in bpy.data.objects:
        if ob.name.endswith(("_Shoulder_L", "_Shoulder_R")):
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

    _uv_project_all()
    _bake_primary_color_for_gltf()
    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass
    skin_hex = _extract_head_skin_hex()
    cast_meta[slug] = skin_hex

    glb_path = os.path.join(OUT_CHARS, f"{slug}_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_image_format="JPEG",
        export_jpeg_quality=88,
    )
    print(f"GLB OK: {glb_path} ({os.path.getsize(glb_path)//1024} KB)")

with open(meta_path, "w") as f:
    json.dump(cast_meta, f, indent=2)
print("CAST META UPDATED:", meta_path)
