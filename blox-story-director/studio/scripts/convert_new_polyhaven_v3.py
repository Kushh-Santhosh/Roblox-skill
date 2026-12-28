"""Converts the newly downloaded Poly Haven 2K PBR textures & interior .blend models into Three.js v2 assets:
- 8 PBR packs -> three_studio/public/v2/tex/ (`brown_leather`, `denim`, `dirty_carpet`, `dirty_concrete`, `knit_fleece`, `painted_concrete`, `painted_metal`, `jacquard`)
- 5 Interior GLBs -> three_studio/public/v2/props/ (`sofa_03`, `armchair_modern`, `coffee_table_modern`, `tea_set`, `ceramic_pot`)
"""
import os
import bpy
from mathutils import Vector

STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
TEX_ROOT = os.path.join(STUDIO, "02_ENVIRONMENTS/_ASSETS/02_PBR_Textures")
SET_ROOT = os.path.join(STUDIO, "02_ENVIRONMENTS/_ASSETS/03_Sketchfab_Models/Buildings_Sets")
OUT_TEX = os.path.join(STUDIO, "three_studio/public/v2/tex")
OUT_PROPS = os.path.join(STUDIO, "three_studio/public/v2/props")
os.makedirs(OUT_TEX, exist_ok=True)
os.makedirs(OUT_PROPS, exist_ok=True)

NEW_PBR = {
    "brown_leather": "brown_leather_2k.blend",
    "denim": "denim_fabric_06_2k.blend",
    "dirty_carpet": "dirty_carpet_2k.blend",
    "dirty_concrete": "dirty_concrete_2k.blend",
    "knit_fleece": "knitted_fleece_2k.blend",
    "painted_concrete": "painted_concrete_02_2k.blend",
    "painted_metal": "painted_metal_shutter_2k.blend",
    "jacquard": "quatrefoil_jacquard_fabric_2k.blend",
}

def _convert_tex(src_file, dst_file, fmt, is_color):
    if os.path.exists(dst_file) and os.path.getsize(dst_file) > 10_000:
        return
    sc = bpy.context.scene
    im = bpy.data.images.load(src_file)
    try:
        im.colorspace_settings.name = "sRGB" if is_color else "Non-Color"
    except Exception:
        pass
    im.scale(1024, 1024)
    sc.render.image_settings.file_format = fmt
    if fmt == "JPEG":
        sc.render.image_settings.quality = 88
    im.save_render(dst_file, scene=sc)
    bpy.data.images.remove(im)

bpy.ops.wm.read_factory_settings(use_empty=True)
for short_name, folder_name in NEW_PBR.items():
    tdir = os.path.join(TEX_ROOT, folder_name, "textures")
    if not os.path.isdir(tdir):
        print("MISSING PBR DIR:", tdir)
        continue
    files = sorted(os.listdir(tdir))
    def pick(substrs):
        for s in substrs:
            for f in files:
                if s in f and not f.startswith("."):
                    return os.path.join(tdir, f)
        return None

    f_diff = pick(["_diff_", "_albedo_"])
    f_nor = pick(["_nor_gl_", "_nor_"])
    f_rough = pick(["_rough_"])
    f_disp = pick(["_disp_"])
    if f_diff:
        _convert_tex(f_diff, os.path.join(OUT_TEX, f"{short_name}_diff.jpg"), "JPEG", True)
    if f_nor:
        _convert_tex(f_nor, os.path.join(OUT_TEX, f"{short_name}_nor.png"), "PNG", False)
    if f_rough:
        _convert_tex(f_rough, os.path.join(OUT_TEX, f"{short_name}_rough.jpg"), "JPEG", False)
    if f_disp:
        _convert_tex(f_disp, os.path.join(OUT_TEX, f"{short_name}_disp.png"), "PNG", False)
    print(f"PBR V3 OK: {short_name} (diff={bool(f_diff)} nor={bool(f_nor)} rough={bool(f_rough)} disp={bool(f_disp)})")


# Normalize & export all 5 new Poly Haven .blend models (`Roblox scale ~1.22x real meters`)
MODELS = [
    ("sofa_03_2k.blend/sofa_03_2k.blend", "sofa_03.glb", 1.05),
    ("modern_arm_chair_01_2k.blend/modern_arm_chair_01_2k.blend", "armchair_modern.glb", 1.02),
    ("modern_coffee_table_02_2k.blend/modern_coffee_table_02_2k.blend", "coffee_table_modern.glb", 0.56),
    ("tea_set_01_2k.blend/tea_set_01_2k.blend", "tea_set.glb", 0.36),
    ("ceramic_pot_2k.blend/ceramic_pot_2k.blend", "ceramic_pot.glb", 0.52),
]

for rel_blend, out_glb, target_h in MODELS:
    src_blend = os.path.join(SET_ROOT, rel_blend)
    dst_glb = os.path.join(OUT_PROPS, out_glb)
    if not os.path.exists(src_blend):
        print("MISSING BLEND:", src_blend)
        continue
    bpy.ops.wm.open_mainfile(filepath=src_blend)
    # Remove any cameras/lights bundled in Poly Haven blend
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT", "EMPTY") and not any(c.type == "MESH" for c in o.children_recursive):
            bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        print("NO MESHES IN:", src_blend)
        continue

    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        mw = o.matrix_world
        for v in o.data.vertices:
            wp = mw @ v.co
            mn.x = min(mn.x, wp.x); mn.y = min(mn.y, wp.y); mn.z = min(mn.z, wp.z)
            mx.x = max(mx.x, wp.x); mx.y = max(mx.y, wp.y); mx.z = max(mx.z, wp.z)

    h = max(0.01, mx.z - mn.z)
    scale = target_h / h
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5
    bz = mn.z

    root = bpy.data.objects.new("PropRoot", None)
    bpy.context.collection.objects.link(root)
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = root
        o.matrix_world = mw
    root.scale = (scale, scale, scale)
    root.location = (-cx * scale, -cy * scale, -bz * scale)
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for o in meshes:
        o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Pack external image textures before GLB export & ensure safe UV presence
    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass
    bpy.ops.export_scene.gltf(
        filepath=dst_glb,
        export_format="GLB",
        export_apply=True,
        export_image_format="JPEG",
        export_jpeg_quality=88,
    )
    print(f"GLB OK: {out_glb} ({os.path.getsize(dst_glb)//1024} KB)")
