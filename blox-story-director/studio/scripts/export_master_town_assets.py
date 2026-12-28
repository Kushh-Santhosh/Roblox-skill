"""Extracts & normalizes clean residential houses, 2 standalone shops, vintage streetlamps,
trees, photorealistic bushes, and classic cars into `three_studio/public/v2/town/` (`grounded Y=0`).
"""
import math
import os
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
ASSETS_MODELS = os.path.join(ROOT_STUDIO, "02_ENVIRONMENTS/_ASSETS/03_Sketchfab_Models")
OUT_TOWN = os.path.join(ROOT_STUDIO, "three_studio/public/v2/town")


def _export_normalized(target_objs, out_name, axis, target_m, min_z_override=None):
    os.makedirs(OUT_TOWN, exist_ok=True)
    meshes = [o for o in target_objs if o.type == "MESH"]
    mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for v in o.bound_box:
            wv = o.matrix_world @ Vector(v)
            mn.x = min(mn.x, wv.x); mn.y = min(mn.y, wv.y); mn.z = min(mn.z, wv.z)
            mx.x = max(mx.x, wv.x); mx.y = max(mx.y, wv.y); mx.z = max(mx.z, wv.z)
    sz = mx - mn
    cur = sz.z if axis == "z" else sz.x if axis == "x" else max(sz.x, sz.y)
    sc = target_m / max(0.001, cur)
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5
    z0 = mn.z if min_z_override is None else min_z_override

    grp = bpy.data.objects.new(out_name.replace(".glb", ""), None)
    bpy.context.collection.objects.link(grp)
    roots = [o for o in bpy.data.objects if o.parent is None and o != grp]
    for r in roots:
        r.parent = grp
    grp.scale = (sc, sc, sc)
    grp.location = (-cx * sc, -cy * sc, -z0 * sc)

    dst = os.path.join(OUT_TOWN, out_name)
    bpy.ops.export_scene.gltf(
        filepath=dst,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"TOWN ASSET OK: {out_name} -> scaled size=({sz.x*sc:.2f}, {sz.y*sc:.2f}, {sz.z*sc:.2f}) ({os.path.getsize(dst)//1024} KB)")


def norm_whole_glb(rel_src, out_name, axis, target_m):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS_MODELS, rel_src))
    _export_normalized(list(bpy.data.objects), out_name, axis, target_m)


def extract_subset_from_glb(rel_src, out_name, token_list, axis, target_m):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS_MODELS, rel_src))
    # Bake world matrices & delete objects not matching tokens
    kept = []
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            if any(tok in o.name for tok in token_list):
                mw = o.matrix_world.copy()
                o.parent = None
                o.matrix_world = mw
                kept.append(o)
            else:
                bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.type != "MESH" and o not in kept:
            bpy.data.objects.remove(o, do_unlink=True)
    _export_normalized(kept, out_name, axis, target_m)


def extract_trees_from_forest():
    """Extracts 1 complete standalone tall tree (`Trunk + adjacent Canopy cluster`) cleanly from low_poly_tree_scene_free.glb."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS_MODELS, "Trees_Nature/low_poly_tree_scene_free.glb"))
    # Find tall Bark/Trunk object cleanly inside X=[-20..20], Y=[-20..20]
    trunks = [
        o for o in bpy.data.objects
        if o.type == "MESH" and ("Bark" in o.name or "Trunk" in o.name) and o.dimensions.z > 2.5
    ]
    print("FOREST TRUNKS FOUND:", len(trunks))
    if not trunks:
        return
    hero_trunk = sorted(trunks, key=lambda o: o.dimensions.z, reverse=True)[0]
    def _center(ob):
        pts = [ob.matrix_world @ Vector(v) for v in ob.bound_box]
        return sum(pts, Vector((0, 0, 0))) / 8.0
    tpos = _center(hero_trunk)
    kept = []
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            c = _center(o)
            dist_xy = ((c.x - tpos.x)**2 + (c.y - tpos.y)**2) ** 0.5
            if dist_xy < 3.8 and "Grass" not in o.name:
                mw = o.matrix_world.copy()
                o.parent = None
                o.matrix_world = mw
                kept.append(o)
            else:
                bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.type != "MESH" and o not in kept:
            bpy.data.objects.remove(o, do_unlink=True)
    _export_normalized(kept, "town_tree.glb", "z", 6.2)


def main():
    # Residential Houses (3 distinct architectural styles!)
    norm_whole_glb("Buildings_Sets/autumn_house.glb",                   "house_autumn.glb",    "z", 8.6)
    norm_whole_glb("Buildings_Sets/le_mans_house_1_row.glb",            "house_lemans.glb",    "z", 9.6)
    norm_whole_glb("Buildings_Sets/rowhouses_on_29th_st._baltimore.glb","house_baltimore.glb", "x", 24.0)

    # ONLY 2 Individual Realistic Shops (Dyas + Opt, spaced apart across the town lane!)
    extract_subset_from_glb("Buildings_Sets/greater_london_highstreetshops.glb", "shop_dyas.glb", ["Dyas"], "z", 7.4)
    extract_subset_from_glb("Buildings_Sets/greater_london_highstreetshops.glb", "shop_opt.glb",  ["Opt_", "OptFloor"], "z", 7.4)

    # Vintage Lamp, Bush, Classic Oldsmobile Car, Tree
    norm_whole_glb("Buildings_Sets/vintage_streetlamp.glb",                  "vintage_lamp.glb",  "z", 3.9)
    norm_whole_glb("Trees_Nature/photorealistic_bush.glb",                   "bush_real.glb",     "z", 1.15)
    norm_whole_glb("Buildings_Sets/oldsmobile_cutlass_supreme_sedan_71.glb", "sedan_classic.glb", "max_xy", 4.6)
    extract_trees_from_forest()
    print("MASTER_TOWN_ASSETS_OK")


if __name__ == "__main__":
    main()
