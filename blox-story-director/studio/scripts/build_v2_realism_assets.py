import os, glob, math, shutil
import bpy
from mathutils import Vector

STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
SKY_ROOT = os.path.join(STUDIO, "02_ENVIRONMENTS/_ASSETS/01_HDRI_Skies")
TEX_ROOT = os.path.join(STUDIO, "02_ENVIRONMENTS/_ASSETS/02_PBR_Textures")
MODEL_ROOT = os.path.join(STUDIO, "02_ENVIRONMENTS/_ASSETS/03_Sketchfab_Models")

OUT_HDR = os.path.join(STUDIO, "three_studio/public/v2/hdr")
OUT_TEX = os.path.join(STUDIO, "three_studio/public/v2/tex")
OUT_PROPS = os.path.join(STUDIO, "three_studio/public/v2/props")
os.makedirs(OUT_HDR, exist_ok=True)
os.makedirs(OUT_TEX, exist_ok=True)
os.makedirs(OUT_PROPS, exist_ok=True)

# 1. Convert ALL 12 saved EXR skies -> clean 2048x1024 .hdr files
SKY_MAP = {
    "Day/quarry_03_4k.exr": "day_quarry.hdr",
    "Day/furry_clouds_4k.exr": "day_furry.hdr",
    "Day/kloetzle_blei_4k.exr": "day_kloetzle.hdr",
    "Sunset/the_sky_is_on_fire_2k.exr": "sunset_fire.hdr",
    "Sunset/safari_sunset_2k.exr": "sunset_safari.hdr",
    "Sunset/glasshouse_sunset_2k.exr": "sunset_glasshouse.hdr",
    "Rain_Storm/seal_point_rocks_2k.exr": "rain_seal.hdr",
    "Rain_Storm/castel_st_angelo_roof_2k.exr": "rain_castel.hdr",
    "Snow_Winter/horn-koppe_snow_2k.exr": "snow_horn.hdr",
    "Snow_Winter/snow_field_2_2k.exr": "snow_field.hdr",
    "night/aarfontein_night_2k.exr": "night_stars.hdr",
    "night/dikhololo_night_2k.exr": "night_trees.hdr",
}

sc = bpy.context.scene
for rel, dst_name in SKY_MAP.items():
    src = os.path.join(SKY_ROOT, rel)
    dst = os.path.join(OUT_HDR, dst_name)
    if not os.path.exists(src):
        print("MISSING EXR:", src)
        continue
    if os.path.exists(dst) and os.path.getsize(dst) > 100_000:
        print("SKIP EXISTING HDR:", dst_name)
        continue
    img = bpy.data.images.load(src)
    img.scale(2048, 1024)
    sc.render.image_settings.file_format = "HDR"
    img.save_render(dst, scene=sc)
    bpy.data.images.remove(img)
    print(f"HDR OK: {dst_name} ({os.path.getsize(dst)//1024} KB)")

# Ensure day_clouds.hdr has rich cumulus quarry clouds & keep sunset_clouds.hdr as crisp fire clouds
shutil.copy2(os.path.join(OUT_HDR, "day_quarry.hdr"), os.path.join(OUT_HDR, "day_clouds.hdr"))

# 2. Convert ALL 14 2K PBR Texture Packs -> 1024x1024 diff/nor/rough/disp
PBR_PACKS = {
    "asphalt": "asphalt_05_2k.blend",
    "brick": "brick_wall_02_2k.blend",
    "cobblestone": "cobblestone_02_2k.blend",
    "cobble_floor": "cobblestone_floor_03_2k.blend",
    "grass": "leafy_grass_2k.blend",
    "mud_forest": "mud_forest_2k.blend",
    "old_stone": "old_stone_wall_2k.blend",
    "plaster": "plastered_wall_02_2k.blend",
    "rock": "rock_06_2k.blend",
    "sand": "sand_03_2k.blend",
    "snow": "snow_01_2k.blend",
    "wood_floor": "wood_floor_2k.blend",
    "wood_planks": "wood_planks_2k.blend",
}

def _convert_tex(src_file, dst_file, fmt, is_color):
    if os.path.exists(dst_file) and os.path.getsize(dst_file) > 10_000:
        return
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

for short_name, folder_name in PBR_PACKS.items():
    tdir = os.path.join(TEX_ROOT, folder_name, "textures")
    if not os.path.isdir(tdir):
        print("MISSING PBR DIR:", tdir)
        continue
    files = sorted(os.listdir(tdir))
    def pick(substr):
        for f in files:
            if substr in f and not f.startswith("."):
                return os.path.join(tdir, f)
        return None
    f_diff = pick("_diff_")
    f_nor = pick("_nor_gl_") or pick("_nor_")
    f_rough = pick("_rough_")
    f_disp = pick("_disp_")
    if f_diff:
        _convert_tex(f_diff, os.path.join(OUT_TEX, f"{short_name}_diff.jpg"), "JPEG", True)
    if f_nor:
        _convert_tex(f_nor, os.path.join(OUT_TEX, f"{short_name}_nor.png"), "PNG", False)
    if f_rough:
        _convert_tex(f_rough, os.path.join(OUT_TEX, f"{short_name}_rough.jpg"), "JPEG", False)
    if f_disp:
        _convert_tex(f_disp, os.path.join(OUT_TEX, f"{short_name}_disp.png"), "PNG", False)
    print(f"PBR OK: {short_name} (diff={bool(f_diff)} nor={bool(f_nor)} rough={bool(f_rough)} disp={bool(f_disp)})")

# 3. Extract Normalized Modular Foliage, Flowers, Ferns & Grass from Sketchfab GLBs
def _normalize_group_at_origin(objs, target_h):
    deps = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != "MESH":
            continue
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
    root = bpy.data.objects.new("Root", None)
    bpy.context.collection.objects.link(root)
    for o in objs:
        o.parent = root
    root.scale = (scale, scale, scale)
    root.location = (-cx * scale, -cy * scale, -bz * scale)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for o in objs:
        o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return root

# 3a. Export normalized alpha-cut `bush_alpha.glb` from `photorealistic_bush.glb`
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(MODEL_ROOT, "Trees_Nature/photorealistic_bush.glb"))
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
if meshes:
    _normalize_group_at_origin(meshes, 1.35)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT_PROPS, "bush_alpha.glb"),
        export_format="GLB",
        export_apply=True,
    )
    print("FOLIAGE OK: bush_alpha.glb")

# 3b. Extract clean individual flowers & ferns from `stylized_foliage.glb`
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(MODEL_ROOT, "Trees_Nature/stylized_foliage.glb"))
by_mat = {}
for o in bpy.data.objects:
    if o.type != "MESH" or not o.data.materials:
        continue
    mn = o.data.materials[0].name
    by_mat.setdefault(mn, []).append(o)
print("STYLIZED FOLIAGE GROUPS:", {k: len(v) for k, v in by_mat.items()})

# Re-export each flower/fern variant cleanly centered at origin into `foliage_pack_v2.glb`
keep_prefixes = ("Flowers_", "Fern_")
kept_roots = []
for gname, gobjs in sorted(by_mat.items()):
    if not gname.startswith(keep_prefixes):
        continue
    # Only grab the FIRST mesh cluster for each category so instancing can clone a single crisp flower/fern!
    hero = gobjs[0]
    mw = hero.matrix_world.copy()
    hero.parent = None
    hero.matrix_world = mw
    mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
    for v in hero.data.vertices:
        wp = hero.matrix_world @ v.co
        mn.x = min(mn.x, wp.x); mn.y = min(mn.y, wp.y); mn.z = min(mn.z, wp.z)
        mx.x = max(mx.x, wp.x); mx.y = max(mx.y, wp.y); mx.z = max(mx.z, wp.z)
    h = max(0.01, mx.z - mn.z)
    target_h = 0.42 if gname.startswith("Flowers_") else 0.72
    s = target_h / h
    cx = (mn.x + mx.x) * 0.5; cy = (mn.y + mx.y) * 0.5; bz = mn.z
    hero.location = (hero.location.x - cx, hero.location.y - cy, hero.location.z - bz)
    bpy.context.view_layer.update()
    hero.scale = (hero.scale.x * s, hero.scale.y * s, hero.scale.z * s)
    # Apply transforms around world origin after centering
    for v in hero.data.vertices:
        v.co = Vector(((mw @ v.co).x - cx, (mw @ v.co).y - cy, (mw @ v.co).z - bz)) * s
    hero.matrix_world.identity()
    hero.name = gname
    kept_roots.append(hero)

bpy.ops.object.select_all(action="DESELECT")
for o in list(bpy.data.objects):
    if o not in kept_roots:
        bpy.data.objects.remove(o, do_unlink=True)
    else:
        o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT_PROPS, "foliage_pack_v2.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
)
print("FOLIAGE OK: foliage_pack_v2.glb", [o.name for o in kept_roots])

# 3c. Extract crisp grass tufts from `simple_grass_chunks.glb` -> `grass_tufts.glb`
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(MODEL_ROOT, "Trees_Nature/simple_grass_chunks.glb"))
gm = [o for o in bpy.data.objects if o.type == "MESH"]
if gm:
    # Keep ONLY clean grassy foliage blades (ignore giant dirt slabs if present)
    picked = sorted(gm, key=lambda o: len(o.data.vertices))[:3]
    for i, o in enumerate(picked):
        mw = o.matrix_world.copy()
        o.parent = None
        mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
        for v in o.data.vertices:
            wp = mw @ v.co
            mn.x = min(mn.x, wp.x); mn.y = min(mn.y, wp.y); mn.z = min(mn.z, wp.z)
            mx.x = max(mx.x, wp.x); mx.y = max(mx.y, wp.y); mx.z = max(mx.z, wp.z)
        h = max(0.01, mx.z - mn.z)
        s = 0.48 / h
        cx = (mn.x + mx.x) * 0.5; cy = (mn.y + mx.y) * 0.5; bz = mn.z
        for v in o.data.vertices:
            v.co = Vector(((mw @ v.co).x - cx, (mw @ v.co).y - cy, (mw @ v.co).z - bz)) * s
        o.matrix_world.identity()
        o.name = f"GrassTuft_{i}"
    bpy.ops.object.select_all(action="DESELECT")
    for o in list(bpy.data.objects):
        if o not in picked:
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT_PROPS, "grass_tufts.glb"),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )
    print("FOLIAGE OK: grass_tufts.glb")
