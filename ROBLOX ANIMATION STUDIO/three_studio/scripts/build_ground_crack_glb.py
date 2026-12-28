"""Generates a realistic 3D Blender-fractured courtyard stone ground mesh (`ground_fracture_v3.glb`)
with Voronoi-split beveled stone plates, dark jagged sunken crevices (`real 3D depth, NO plain white lines!`),
tilted broken slabs, and chiseled small stone debris chunks around the epicenter.
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector

OUT_PATH = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio/public/v2/town/ground_fracture_v3.glb"


def make_mat(name, rgba, rough=0.82, metal=0.04, emit=None, emit_s=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit is not None:
        bsdf.inputs["Emission Color"].default_value = emit
        bsdf.inputs["Emission Strength"].default_value = emit_s
    return m


def clip_poly_halfplane(poly, px, py, nx, ny):
    """Sutherland-Hodgman clip 2D polygon against half-plane (v - P) . N >= 0."""
    out = []
    if not poly:
        return out
    prev = poly[-1]
    prev_d = (prev[0] - px) * nx + (prev[1] - py) * ny
    for cur in poly:
        cur_d = (cur[0] - px) * nx + (cur[1] - py) * ny
        if cur_d >= 0:
            if prev_d < 0:
                t = prev_d / (prev_d - cur_d)
                out.append((prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])))
            out.append(cur)
        elif prev_d >= 0:
            t = prev_d / (prev_d - cur_d)
            out.append((prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])))
        prev, prev_d = cur, cur_d
    return out


def shrink_poly(poly, gap=0.055):
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    res = []
    for x, y in poly:
        dx, dy = x - cx, y - cy
        d = math.hypot(dx, dy)
        if d > 0.001:
            scale = max(0.25, (d - gap) / d)
            res.append((cx + dx * scale, cy + dy * scale))
        else:
            res.append((x, y))
    return cx, cy, res


def build_fracture_mesh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(42)

    mat_stone = make_mat("FractureStone", (0.28, 0.27, 0.26, 1.0), rough=0.86)
    mat_crevice = make_mat("FractureAbyss", (0.025, 0.022, 0.028, 1.0), rough=0.96)
    mat_ember = make_mat("FractureMineral", (0.65, 0.82, 1.0, 1.0), rough=0.4, emit=(0.68, 0.85, 1.0, 1.0), emit_s=0.65)

    # Dark sunken fracture abyss base plate (`real depth shadow under broken slabs!`)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=5.6, depth=0.05, location=(0, 0, 0.002))
    base = bpy.context.active_object
    base.name = "FractureAbyssBase"
    base.data.materials.append(mat_crevice)

    # Generate radial + random Voronoi seeds around epicenter (`0, 0`)
    sites = [(0.0, 0.0)]
    for r_ring, n_pts in [(0.75, 6), (1.75, 10), (3.1, 14), (4.6, 16)]:
        for k in range(n_pts):
            ang = (k / n_pts) * math.tau + rng.uniform(-0.18, 0.18)
            rad = r_ring + rng.uniform(-0.28, 0.28)
            sites.append((math.cos(ang) * rad, math.sin(ang) * rad))

    outer_r = 5.5
    box_poly = [(-outer_r, -outer_r), (outer_r, -outer_r), (outer_r, outer_r), (-outer_r, outer_r)]

    # Build shattered 3D beveled stone plates per Voronoi cell
    for i, (sx, sy) in enumerate(sites):
        poly = list(box_poly)
        for j, (ox, oy) in enumerate(sites):
            if i == j:
                continue
            dx, dy = ox - sx, oy - sy
            dist = math.hypot(dx, dy)
            if dist > 6.5:
                continue
            mx, my = (sx + ox) * 0.5, (sy + oy) * 0.5
            # Half-plane keeping points closer to (sx, sy) than (ox, oy)
            poly = clip_poly_halfplane(poly, mx, my, -dx / dist, -dy / dist)
            if len(poly) < 3:
                break
        if len(poly) < 3:
            continue

        dist_origin = math.hypot(sx, sy)
        if dist_origin > 5.05:
            continue

        # Gap narrows naturally toward outer edges so outer stone fades seamlessly into courtyard ground!
        gap = max(0.015, 0.095 * (1.0 - dist_origin / 5.4))
        cx, cy, shrunk = shrink_poly(poly, gap=gap)

        mesh = bpy.data.meshes.new(f"Slab_{i}")
        bm = bmesh.new()
        thick = 0.14 if dist_origin < 2.2 else 0.09
        bot_vs = [bm.verts.new((px, py, 0.0)) for px, py in shrunk]
        top_vs = [bm.verts.new((px, py, thick)) for px, py in shrunk]
        try:
            bm.faces.new(bot_vs[::-1])
            bm.faces.new(top_vs)
            n = len(shrunk)
            for k in range(n):
                nk = (k + 1) % n
                bm.faces.new([bot_vs[k], bot_vs[nk], top_vs[nk], top_vs[k]])
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.018, segments=1, affect="EDGES")
        except Exception:
            bm.free()
            continue

        bm.to_mesh(mesh)
        bm.free()

        ob = bpy.data.objects.new(f"Slab_{i}", mesh)
        bpy.context.collection.objects.link(ob)
        ob.data.materials.append(mat_stone)

        # Tilt & sink shards organically around epicenter for genuine broken-earth 3D relief!
        tilt_strength = max(0.0, 1.0 - dist_origin / 4.2)
        if dist_origin < 0.3:
            # Central impact crater sunken down + subtle glowing mineral core depth
            ob.location.z = -0.04
        else:
            ob.rotation_euler = (
                rng.uniform(-0.16, 0.16) * tilt_strength,
                rng.uniform(-0.16, 0.16) * tilt_strength,
                rng.uniform(-0.04, 0.04) * tilt_strength,
            )
            ob.location.z = rng.uniform(-0.02, 0.06) * tilt_strength

    # Chipped jagged loose stone fragments scattered along main crack seams
    for ci in range(28):
        ang = rng.uniform(0, math.tau)
        rad = rng.uniform(0.35, 3.6)
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=1,
            radius=rng.uniform(0.06, 0.14),
            location=(math.cos(ang) * rad, math.sin(ang) * rad, 0.11),
        )
        ch = bpy.context.active_object
        ch.name = f"Chip_{ci}"
        ch.scale = (rng.uniform(0.7, 1.4), rng.uniform(0.7, 1.3), rng.uniform(0.35, 0.65))
        ch.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
        ch.data.materials.append(mat_stone)

    # Subtle recessed center fracture ember glow deep inside the central gap (not flat white lines!)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.45, depth=0.015, location=(0, 0, 0.015))
    em = bpy.context.active_object
    em.name = "CenterFissureGlow"
    em.data.materials.append(mat_ember)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT_PATH, export_format="GLB", export_apply=True)
    print(f"BLENDER GROUND FRACTURE OK -> {os.path.getsize(OUT_PATH)//1024} KB")


if __name__ == "__main__":
    build_fracture_mesh()
