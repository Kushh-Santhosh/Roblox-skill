"""Universal Blender 5.3+ Cycles Skills & VFX Library (`studio/vfx_library.py`).
Supports 6 VFX categories (Fire, Lightning, Ice, Energy Blast, Teleportation, Shields),
custom color themes, Compositor Fog Glow bloom, dynamic point lights, and 1-line character attachment.
"""
import math
import random
import bpy
import bmesh
from mathutils import Vector

D2R = math.radians


def _hex(h):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


VFX_THEMES = {
    "fire":    ("#fff2b0", "#ff8414", "#c81e06", (1.00, 0.48, 0.14)),
    "orange":  ("#fff2b0", "#ff8414", "#c81e06", (1.00, 0.48, 0.14)),
    "blue":    ("#e2faff", "#22a4ff", "#0942b8", (0.24, 0.68, 1.00)),
    "cyan":    ("#e8ffff", "#32e8ff", "#0b78b8", (0.30, 0.90, 1.00)),
    "purple":  ("#f6ddff", "#a436ff", "#48099e", (0.68, 0.28, 1.00)),
    "crimson": ("#ffe0e0", "#ff2630", "#8c0810", (1.00, 0.20, 0.24)),
    "gold":    ("#fffbe0", "#ffbe26", "#b86406", (1.00, 0.78, 0.24)),
    "white":   ("#ffffff", "#dceeff", "#7cb2ff", (0.88, 0.94, 1.00)),
    "ice":     ("#f2fdff", "#72e2ff", "#1c84cc", (0.50, 0.88, 1.00)),
}


def setup_vfx_compositor(scene, threshold=1.5, size=7, strength=0.42):
    """Enables Blender 5.3 Compositor `Fog Glow` Glare tuned for saturated AgX VFX colors."""
    scene.use_nodes = True
    ng = bpy.data.node_groups.new("VFX_Compositor", "CompositorNodeTree")
    scene.compositing_node_group = ng
    rl = ng.nodes.new("CompositorNodeRLayers")
    glare = ng.nodes.new("CompositorNodeGlare")
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Threshold"].default_value = threshold
    glare.inputs["Size"].default_value = size
    glare.inputs["Strength"].default_value = strength
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    out = ng.nodes.new("NodeGroupOutput")
    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], out.inputs["Image"])


# ==================== PROCEDURAL VFX SHADERS ====================
def mat_vfx_flame(name, theme="fire", strength=4.2):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    core_h, mid_h, edge_h, _ = VFX_THEMES.get(theme, VFX_THEMES["fire"])
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.8, 1.8, 0.75)
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 6.5; ns.inputs["Detail"].default_value = 7.0; ns.inputs["Distortion"].default_value = 1.8
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.45

    inv_f = nt.nodes.new("ShaderNodeMath"); inv_f.operation = "SUBTRACT"; inv_f.inputs[0].default_value = 1.0
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.clamp = True; mr.inputs["From Min"].default_value = 0.14; mr.inputs["From Max"].default_value = 0.52

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15; ramp.color_ramp.elements[0].color = _hex(edge_h)
    e_mid = ramp.color_ramp.elements.new(0.45); e_mid.color = _hex(mid_h)
    ramp.color_ramp.elements[-1].position = 0.85; ramp.color_ramp.elements[-1].color = _hex(core_h)

    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
    nt.links.new(lw.outputs["Facing"], inv_f.inputs[1])
    nt.links.new(ns.outputs["Fac"], mul.inputs[0]); nt.links.new(inv_f.outputs["Value"], mul.inputs[1])
    nt.links.new(mul.outputs["Value"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(mr.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


def mat_vfx_plasma(name, theme="blue", strength=4.2):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    core_h, mid_h, _, _ = VFX_THEMES.get(theme, VFX_THEMES["blue"])
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = strength
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.35
    mix_c = nt.nodes.new("ShaderNodeMix"); mix_c.data_type = "RGBA"
    mix_c.inputs["A"].default_value = _hex(core_h)
    mix_c.inputs["B"].default_value = _hex(mid_h)
    nt.links.new(lw.outputs["Fresnel"], mix_c.inputs["Factor"])
    nt.links.new(mix_c.outputs["Result"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return m


def mat_vfx_ice_crystal(name, theme="ice", transparent_mix=0.0):
    mat_name = f"{name}_{'T' if transparent_mix > 0 else 'S'}"
    if mat_name in bpy.data.materials:
        return bpy.data.materials[mat_name]
    core_h, mid_h, edge_h, _ = VFX_THEMES.get(theme, VFX_THEMES["ice"])
    m = bpy.data.materials.new(mat_name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(mid_h)
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["IOR"].default_value = 1.31
    bsdf.inputs["Transmission Weight"].default_value = 0.85
    bsdf.inputs["Coat Weight"].default_value = 0.85

    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.32
    mix_e = nt.nodes.new("ShaderNodeMix"); mix_e.data_type = "RGBA"
    mix_e.inputs["A"].default_value = _hex(edge_h); mix_e.inputs["B"].default_value = _hex(core_h)
    nt.links.new(lw.outputs["Fresnel"], mix_e.inputs["Factor"])
    nt.links.new(mix_e.outputs["Result"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.8 if transparent_mix > 0 else 2.6
    if transparent_mix > 0:
        out = nt.nodes.get("Material Output")
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix_sh = nt.nodes.new("ShaderNodeMixShader")
        mix_sh.inputs["Fac"].default_value = 1.0 - transparent_mix
        nt.links.new(bsdf.outputs["BSDF"], mix_sh.inputs[2])
        nt.links.new(tr.outputs["BSDF"], mix_sh.inputs[1])
        nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    return m


def mat_vfx_hex_shield(name, theme="blue", strength=4.2):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    core_h, mid_h, edge_h, _ = VFX_THEMES.get(theme, VFX_THEMES["blue"])
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = strength
    em_fill = nt.nodes.new("ShaderNodeEmission"); em_fill.inputs["Strength"].default_value = 0.55
    em_fill.inputs["Color"].default_value = _hex(edge_h)
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")

    mix_base = nt.nodes.new("ShaderNodeMixShader")
    mix_base.inputs["Fac"].default_value = 0.16
    nt.links.new(tr.outputs["BSDF"], mix_base.inputs[1])
    nt.links.new(em_fill.outputs["Emission"], mix_base.inputs[2])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "DISTANCE_TO_EDGE"
    vor.inputs["Scale"].default_value = 5.5
    vor.inputs["Randomness"].default_value = 0.45  # geometric honeycombed shield cells
    mr_e = nt.nodes.new("ShaderNodeMapRange"); mr_e.clamp = True
    mr_e.inputs["From Min"].default_value = 0.0; mr_e.inputs["From Max"].default_value = 0.075
    mr_e.inputs["To Min"].default_value = 1.0; mr_e.inputs["To Max"].default_value = 0.0

    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.28
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MAXIMUM"

    mix_col = nt.nodes.new("ShaderNodeMix"); mix_col.data_type = "RGBA"
    mix_col.inputs["A"].default_value = _hex(mid_h); mix_col.inputs["B"].default_value = _hex(core_h)
    nt.links.new(lw.outputs["Fresnel"], mix_col.inputs["Factor"])
    nt.links.new(mix_col.outputs["Result"], em.inputs["Color"])

    mix_final = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    nt.links.new(vor.outputs["Distance"], mr_e.inputs["Value"])
    nt.links.new(mr_e.outputs["Result"], mx.inputs[0]); nt.links.new(lw.outputs["Fresnel"], mx.inputs[1])
    nt.links.new(mx.outputs["Value"], mix_final.inputs["Fac"])
    nt.links.new(mix_base.outputs["Shader"], mix_final.inputs[1])
    nt.links.new(em.outputs["Emission"], mix_final.inputs[2])
    nt.links.new(mix_final.outputs["Shader"], out.inputs["Surface"])
    return m


# ==================== GEOMETRY PRIMITIVE HELPERS ====================
def _add_light(name, loc, rgb, energy, parent):
    lt = bpy.data.lights.new(name + "_L", "POINT")
    lt.energy = energy; lt.color = rgb; lt.shadow_soft_size = 0.25
    lo = bpy.data.objects.new(name + "_L", lt)
    bpy.context.collection.objects.link(lo)
    lo.location = loc; lo.parent = parent
    return lo


def _mesh_sphere(name, r, loc, mat, parent, scale=(1, 1, 1), segs=18):
    mesh = bpy.data.meshes.new(name + "_M")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(10, segs // 2), radius=r)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.scale = scale; ob.data.materials.append(mat); ob.parent = parent
    return ob


def _curve_ribbon(name, pts_rad, mat, parent, res=12):
    cd = bpy.data.curves.new(name + "_C", type="CURVE")
    cd.dimensions = "3D"; cd.bevel_depth = 0.10; cd.bevel_resolution = 3; cd.resolution_u = res; cd.use_fill_caps = True
    sp = cd.splines.new("NURBS"); sp.points.add(len(pts_rad) - 1)
    for i, (x, y, z, r) in enumerate(pts_rad):
        sp.points[i].co = (x, y, z, 1.0); sp.points[i].radius = r
    sp.use_endpoint_u = True
    ob = bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat); ob.parent = parent
    return ob


def _jagged_bolt(name, p0, p1, mat, parent, segs=9, amp=0.16, radius=0.055, seed=1):
    rng = random.Random(seed)
    p0v, p1v = Vector(p0), Vector(p1)
    cd = bpy.data.curves.new(name + "_C", type="CURVE")
    cd.dimensions = "3D"; cd.bevel_depth = radius; cd.bevel_resolution = 2; cd.use_fill_caps = True
    sp = cd.splines.new("POLY"); sp.points.add(segs)
    for i in range(segs + 1):
        t = i / segs
        pt = p0v.lerp(p1v, t)
        if 0 < i < segs:
            pt += Vector((rng.uniform(-amp, amp), rng.uniform(-amp, amp), rng.uniform(-amp, amp)))
        sp.points[i].co = (pt.x, pt.y, pt.z, 1.0)
        sp.points[i].radius = 1.0 - 0.55 * abs(t - 0.2)
    ob = bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat); ob.parent = parent
    return ob


def _crystal_spike(name, h, r, loc, mat, parent, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name + "_M")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=r, radius2=r * 0.04, depth=h)
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(mat); ob.parent = parent
    return ob


def _animate_scale_pulse(group, start_f, end_f, peak_scale=1.0, hold=False):
    group.scale = (0.01, 0.01, 0.01); group.keyframe_insert("scale", frame=max(1, start_f))
    mid = start_f + max(2, (end_f - start_f) // 3)
    group.scale = (peak_scale, peak_scale, peak_scale); group.keyframe_insert("scale", frame=mid)
    if hold:
        group.scale = (peak_scale * 1.04, peak_scale * 1.04, peak_scale * 1.04)
        group.keyframe_insert("scale", frame=end_f)
    else:
        group.scale = (0.01, 0.01, 0.01); group.keyframe_insert("scale", frame=end_f)


# ==================== 1. FIRE VFX ====================
def spawn_fire_vfx(name, variant="fireball", loc=(0, 0, 1.2), theme="fire", scale=1.0, parent=None, rng_seed=7):
    rng = random.Random(rng_seed)
    flame_m = mat_vfx_flame(f"MatFlame_{theme}", theme=theme, strength=4.2)
    core_m  = mat_vfx_plasma(f"MatFlameCore_{theme}", theme=theme, strength=5.4)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["fire"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant in ("hand_flame", "fire_aura"):
        n_t = 7 if variant == "hand_flame" else 12
        rad = 0.14 if variant == "hand_flame" else 0.72
        ht  = 0.55 if variant == "hand_flame" else 1.85
        for i in range(n_t):
            ang = i * (math.tau / n_t)
            r0 = rad * rng.uniform(0.6, 1.1)
            _curve_ribbon(f"{name}_Tongue_{i}", [
                (math.cos(ang) * r0, math.sin(ang) * r0, 0.0, 1.4),
                (math.cos(ang + 0.3) * r0 * 0.8, math.sin(ang + 0.3) * r0 * 0.8, ht * 0.5, 1.1),
                (rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), ht, 0.25),
            ], flame_m, g)
        for ei in range(10):
            _mesh_sphere(f"{name}_Ember_{ei}", 0.028, (rng.uniform(-rad * 1.4, rad * 1.4), rng.uniform(-rad * 1.4, rad * 1.4), rng.uniform(0.1, ht * 1.2)), core_m, g, segs=8)
        _add_light(name, (0, 0, ht * 0.4), rgb, 220 if variant == "hand_flame" else 480, g)

    elif variant == "fireball":
        _mesh_sphere(f"{name}_Core", 0.24, (0, 0, 0), core_m, g)
        _mesh_sphere(f"{name}_Shell", 0.36, (0, 0.05, 0), flame_m, g, scale=(1.0, 1.35, 1.0))
        for ti in range(6):
            ang = ti * (math.tau / 6)
            _curve_ribbon(f"{name}_Tail_{ti}", [
                (math.cos(ang) * 0.22, 0.05, math.sin(ang) * 0.22, 1.6),
                (math.cos(ang) * 0.26, 0.65, math.sin(ang) * 0.26, 1.0),
                (rng.uniform(-0.12, 0.12), 1.35, rng.uniform(-0.12, 0.12), 0.2),
            ], flame_m, g)
        for ei in range(8):
            _mesh_sphere(f"{name}_Ember_{ei}", 0.032, (rng.uniform(-0.4, 0.4), rng.uniform(0.1, 1.4), rng.uniform(-0.4, 0.4)), core_m, g, segs=8)
        _add_light(name, (0, 0, 0), rgb, 340, g)

    elif variant == "flame_slash":
        pts = []
        for si in range(9):
            a = D2R(-105 + si * 26.25)
            r = 1.45
            rad_s = 1.8 * math.sin(math.pi * si / 8.0) + 0.35
            pts.append((math.sin(a) * r, -math.cos(a) * r, (si - 4) * 0.14, rad_s))
        _curve_ribbon(f"{name}_SlashArc", pts, flame_m, g, res=16)
        _curve_ribbon(f"{name}_SlashCore", [(p[0] * 0.97, p[1] * 0.97, p[2], p[3] * 0.35) for p in pts], core_m, g, res=16)
        _add_light(name, (0, -1.2, 0.1), rgb, 320, g)

    elif variant == "flame_pillar":
        for i in range(9):
            ang = i * (math.tau / 9)
            _curve_ribbon(f"{name}_Pillar_{i}", [
                (math.cos(ang) * 0.65, math.sin(ang) * 0.65, 0.0, 2.2),
                (math.cos(ang + 0.9) * 0.56, math.sin(ang + 0.9) * 0.56, 1.5, 1.8),
                (math.cos(ang + 1.8) * 0.42, math.sin(ang + 1.8) * 0.42, 3.2, 0.35),
            ], flame_m, g)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.85, minor_radius=0.14, location=(0, 0, 0.12))
        tr = bpy.context.active_object; tr.name = f"{name}_Ring"; tr.data.materials.append(core_m); tr.parent = g
        _add_light(name, (0, 0, 1.5), rgb, 550, g)

    elif variant in ("fire_ring", "fire_burst"):
        n = 12
        for i in range(n):
            ang = i * (math.tau / n)
            r = 1.25 if variant == "fire_ring" else 0.25
            h_end = 0.95 if variant == "fire_ring" else 1.75
            r_end = 1.35 if variant == "fire_ring" else 1.85
            _curve_ribbon(f"{name}_Spike_{i}", [
                (math.cos(ang) * r, math.sin(ang) * r, 0.08, 1.6),
                (math.cos(ang + 0.45) * (r + r_end) * 0.5, math.sin(ang + 0.45) * (r + r_end) * 0.5, h_end * 0.55, 1.2),
                (math.cos(ang + 0.25) * r_end, math.sin(ang + 0.25) * r_end, h_end, 0.20),
            ], flame_m, g)
        if variant == "fire_burst":
            _mesh_sphere(f"{name}_BurstCore", 0.48, (0, 0, 0.35), core_m, g)
        _add_light(name, (0, 0, 0.4), rgb, 420, g)
    return g


# ==================== 2. LIGHTNING VFX ====================
def spawn_lightning_vfx(name, variant="lightning_orb", loc=(0, 0, 1.2), theme="blue", scale=1.0, parent=None, rng_seed=19):
    rng = random.Random(rng_seed)
    core_m = mat_vfx_plasma(f"MatBoltCore_{theme}", theme=theme, strength=5.8)
    arc_m  = mat_vfx_plasma(f"MatBoltArc_{theme}", theme=theme, strength=4.2)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["blue"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant in ("hand_sparks", "lightning_orb", "electric_aura"):
        cr = 0.12 if variant == "hand_sparks" else (0.28 if variant == "lightning_orb" else 0.65)
        if variant != "electric_aura":
            _mesh_sphere(f"{name}_Core", cr * 0.72, (0, 0, 0), core_m, g)
            _mesh_sphere(f"{name}_Halo", cr * 1.15, (0, 0, 0), mat_vfx_flame(f"MatElH_{theme}", theme, 10.0), g)
        n_arcs = 6 if variant != "electric_aura" else 10
        for i in range(n_arcs):
            a1 = rng.uniform(0, math.tau); a2 = a1 + rng.uniform(0.9, 2.2)
            z1 = rng.uniform(-cr, cr) if variant != "electric_aura" else rng.uniform(0.1, 1.9)
            z2 = rng.uniform(-cr, cr) if variant != "electric_aura" else rng.uniform(0.2, 2.0)
            p0 = (math.cos(a1) * cr * 1.2, math.sin(a1) * cr * 1.2, z1)
            p1 = (math.cos(a2) * cr * 1.3, math.sin(a2) * cr * 1.3, z2)
            _jagged_bolt(f"{name}_Arc_{i}", p0, p1, arc_m, g, segs=7, amp=0.14, radius=0.032, seed=rng_seed + i)
        _add_light(name, (0, 0, 0.2), rgb, 320, g)

    elif variant in ("lightning_bolt", "lightning_pillar"):
        for bi in range(4 if variant == "lightning_pillar" else 2):
            ox = rng.uniform(-0.4, 0.4) if variant == "lightning_pillar" else 0.0
            _jagged_bolt(f"{name}_Main_{bi}", (ox, rng.uniform(-0.3, 0.3), 4.2), (ox * 0.4, 0.0, 0.0),
                         core_m, g, segs=12, amp=0.28, radius=0.065, seed=rng_seed + bi * 11)
            _jagged_bolt(f"{name}_Fork_{bi}", (ox + 0.1, 0, 2.2), (ox + rng.uniform(-1.1, 1.1), rng.uniform(-0.8, 0.8), 0.3),
                         arc_m, g, segs=8, amp=0.18, radius=0.032, seed=rng_seed + bi * 23)
        bpy.ops.mesh.primitive_torus_add(major_radius=1.1, minor_radius=0.08, location=(0, 0, 0.08))
        tr = bpy.context.active_object; tr.name = f"{name}_ShockRing"; tr.data.materials.append(arc_m); tr.parent = g
        _add_light(name, (0, 0, 1.2), rgb, 600, g)

    elif variant == "electric_ring":
        bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.06, location=(0, 0, 0.12))
        tr = bpy.context.active_object; tr.name = f"{name}_ERing"; tr.data.materials.append(arc_m); tr.parent = g
        for i in range(8):
            a = i * (math.tau / 8)
            _jagged_bolt(f"{name}_RingArc_{i}", (math.cos(a) * 1.25, math.sin(a) * 1.25, 0.1),
                         (math.cos(a + 0.5) * 1.25, math.sin(a + 0.5) * 1.25, 0.55), arc_m, g, segs=5, amp=0.12, radius=0.028, seed=i)
        _add_light(name, (0, 0, 0.3), rgb, 380, g)
    return g


# ==================== 3. ICE VFX ====================
def spawn_ice_vfx(name, variant="ice_spikes", loc=(0, 0, 0.0), theme="ice", scale=1.0, parent=None, rng_seed=31):
    rng = random.Random(rng_seed)
    ice_m  = mat_vfx_ice_crystal(f"MatIce_{theme}", theme=theme)
    glow_m = mat_vfx_plasma(f"MatIceRing_{theme}", theme=theme, strength=10.0)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["ice"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant == "hand_frost":
        for i in range(5):
            a = i * (math.tau / 5)
            _crystal_spike(f"{name}_HF_{i}", rng.uniform(0.32, 0.55), 0.075, (math.cos(a) * 0.08, math.sin(a) * 0.08, 0.18),
                           ice_m, g, rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), a))
        _add_light(name, (0, 0, 0.1), rgb, 180, g)

    elif variant == "ice_shard":
        for i, (ox, oz, sc) in enumerate([(0, 0, 1.0), (-0.28, 0.18, 0.65), (0.28, -0.14, 0.65)]):
            _crystal_spike(f"{name}_Shard_{i}", 1.15 * sc, 0.16 * sc, (ox, 0, oz), ice_m, g, rot=(D2R(90), 0, 0))
        _add_light(name, (0, -0.2, 0), rgb, 220, g)

    elif variant in ("ice_spikes", "frost_nova"):
        _crystal_spike(f"{name}_MainSpire", 2.35 if variant == "ice_spikes" else 0.95, 0.34, (0, 0, 1.1), ice_m, g)
        n = 10
        for i in range(n):
            a = i * (math.tau / n)
            dist = 0.52 if variant == "ice_spikes" else 1.05
            tilt = D2R(26 if variant == "ice_spikes" else 48)
            h = rng.uniform(1.1, 1.85) if variant == "ice_spikes" else rng.uniform(0.6, 1.05)
            _crystal_spike(f"{name}_Sp_{i}", h, rng.uniform(0.14, 0.24),
                           (math.cos(a) * dist, math.sin(a) * dist, h * 0.42),
                           ice_m, g, rot=(-math.sin(a) * tilt, math.cos(a) * tilt, a))
        bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.06, location=(0, 0, 0.08))
        tr = bpy.context.active_object; tr.name = f"{name}_FrostRing"; tr.data.materials.append(glow_m); tr.parent = g
        _add_light(name, (0, 0, 0.9), rgb, 360, g)

    elif variant == "ice_dome":
        ice_tr = mat_vfx_ice_crystal(f"MatIceDome_{theme}", theme=theme, transparent_mix=0.45)
        mesh = bpy.data.meshes.new(name + "_DomeM")
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.55)
        bm.to_mesh(mesh); bm.free()
        ob = bpy.data.objects.new(f"{name}_Dome", mesh); bpy.context.collection.objects.link(ob)
        ob.location = (0, 0, 1.15); ob.data.materials.append(ice_tr); ob.parent = g
        _add_light(name, (0, 0, 1.1), rgb, 320, g)
    return g


# ==================== 4. ENERGY BLAST VFX ====================
def spawn_energy_vfx(name, variant="charge_orb", loc=(0, 0, 1.2), theme="purple", scale=1.0, parent=None, rng_seed=44):
    rng = random.Random(rng_seed)
    core_m = mat_vfx_plasma(f"MatEnCore_{theme}", theme=theme, strength=5.8)
    plas_m = mat_vfx_plasma(f"MatEnPlas_{theme}", theme=theme, strength=4.2)
    halo_m = mat_vfx_flame(f"MatEnHalo_{theme}", theme=theme, strength=3.6)
    rock_m = bpy.data.materials.new(f"{name}_RockM"); rock_m.use_nodes = True
    rock_m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.17, 0.20, 1.0)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["purple"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant == "charge_orb":
        _mesh_sphere(f"{name}_Core", 0.24, (0, 0, 0), core_m, g)
        _mesh_sphere(f"{name}_Shell", 0.42, (0, 0, 0), halo_m, g)
        for ri, rot in enumerate([(35, 15, 0), (-40, 25, 45), (10, -50, 20)]):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.52 + ri * 0.08, minor_radius=0.025, rotation=tuple(D2R(a) for a in rot))
            tr = bpy.context.active_object; tr.name = f"{name}_OrbRing_{ri}"; tr.data.materials.append(plas_m); tr.parent = g
        _add_light(name, (0, 0, 0), rgb, 380, g)

    elif variant in ("energy_beam", "spiral_beam"):
        _mesh_sphere(f"{name}_MuzzleCore", 0.34, (0, 0, 0), core_m, g)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=4.6, location=(0, -2.3, 0), rotation=(D2R(90), 0, 0))
        bm_in = bpy.context.active_object; bm_in.name = f"{name}_BeamIn"; bm_in.data.materials.append(core_m); bm_in.parent = g
        bpy.ops.mesh.primitive_cylinder_add(radius=0.32, depth=4.5, location=(0, -2.25, 0), rotation=(D2R(90), 0, 0))
        bm_out = bpy.context.active_object; bm_out.name = f"{name}_BeamOut"; bm_out.data.materials.append(halo_m); bm_out.parent = g
        # Concentric burst rings + spiral ribbon
        for ri, y_pos in enumerate((-0.4, -1.2, -2.1)):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.58 - ri * 0.08, minor_radius=0.032, location=(0, y_pos, 0), rotation=(D2R(90), 0, 0))
            tr = bpy.context.active_object; tr.name = f"{name}_BRing_{ri}"; tr.data.materials.append(plas_m); tr.parent = g
        if variant == "spiral_beam":
            pts = [(math.cos(i * 0.85) * 0.48, -i * 0.36, math.sin(i * 0.85) * 0.48, 0.75) for i in range(13)]
            _curve_ribbon(f"{name}_Spiral", pts, plas_m, g)
        _add_light(name, (0, -1.2, 0), rgb, 520, g)

    elif variant == "radial_burst":
        _mesh_sphere(f"{name}_BlastCore", 0.55, (0, 0, 0.45), core_m, g)
        for ri, rr in enumerate((1.1, 1.8)):
            bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.06, location=(0, 0, 0.10))
            tr = bpy.context.active_object; tr.name = f"{name}_Shock_{ri}"; tr.data.materials.append(plas_m); tr.parent = g
        for di in range(10):
            a = di * (math.tau / 10)
            r = rng.uniform(0.9, 1.9)
            _crystal_spike(f"{name}_Debris_{di}", rng.uniform(0.18, 0.35), 0.14,
                           (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.35, 1.35)),
                           rock_m, g, rot=(rng.uniform(0, 3), rng.uniform(0, 3), 0))
        _add_light(name, (0, 0, 0.6), rgb, 580, g)
    return g


# ==================== 5. TELEPORTATION VFX ====================
def spawn_teleport_vfx(name, variant="teleport_rings", loc=(0, 0, 0.0), theme="purple", scale=1.0, parent=None, rng_seed=61):
    rng = random.Random(rng_seed)
    plas_m = mat_vfx_plasma(f"MatTelPlas_{theme}", theme=theme, strength=4.2)
    halo_m = mat_vfx_flame(f"MatTelHalo_{theme}", theme=theme, strength=2.2)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["purple"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant in ("teleport_rings", "dissolve_shards"):
        for ri, (rz, rr) in enumerate([(0.06, 0.98), (0.65, 0.86), (1.35, 0.82)]):
            bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.032, location=(0, 0, rz))
            tr = bpy.context.active_object; tr.name = f"{name}_TelRing_{ri}"; tr.data.materials.append(plas_m); tr.parent = g
        # Vertical warp streaks around body
        for si in range(12):
            a = si * (math.tau / 12)
            _curve_ribbon(f"{name}_Warp_{si}", [
                (math.cos(a) * 0.82, math.sin(a) * 0.82, 0.05, 0.35),
                (math.cos(a) * 0.82, math.sin(a) * 0.82, rng.uniform(1.4, 2.4), 0.15),
            ], plas_m, g)
        if variant == "dissolve_shards":
            for ci in range(24):
                a = rng.uniform(0, math.tau); rr = rng.uniform(0.25, 0.78)
                bpy.ops.mesh.primitive_cube_add(size=rng.uniform(0.08, 0.18),
                                                location=(math.cos(a) * rr, math.sin(a) * rr, rng.uniform(0.4, 2.3)))
                cb = bpy.context.active_object; cb.name = f"{name}_Cube_{ci}"; cb.data.materials.append(plas_m); cb.parent = g
        _add_light(name, (0, 0, 1.0), rgb, 380, g)

    elif variant == "vortex_portal":
        bpy.ops.mesh.primitive_torus_add(major_radius=1.35, minor_radius=0.09, location=(0, 0, 1.45), rotation=(D2R(90), 0, 0))
        tr = bpy.context.active_object; tr.name = f"{name}_PortalRim"; tr.data.materials.append(plas_m); tr.parent = g
        bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=0.045, location=(0, -0.02, 1.45), rotation=(D2R(90), D2R(18), 0))
        tr2 = bpy.context.active_object; tr2.name = f"{name}_InnerRim"; tr2.data.materials.append(plas_m); tr2.parent = g
        # Swirling dark translucent vortex disc inside the portal rings
        v_mat = mat_vfx_flame(f"MatPortalVortex_{theme}", theme=theme, strength=1.5)
        _mesh_sphere(f"{name}_VortexCore", 1.28, (0, 0.04, 1.45), v_mat, g, scale=(1.0, 0.04, 1.0))
        _add_light(name, (0, -0.3, 1.45), rgb, 420, g)

    elif variant == "blink_trail":
        for bi in range(8):
            _curve_ribbon(f"{name}_Blink_{bi}", [
                (rng.uniform(-0.45, 0.45), 0.1, rng.uniform(0.3, 1.9), 0.65),
                (rng.uniform(-0.45, 0.45), 2.2, rng.uniform(0.3, 1.9), 0.15),
            ], plas_m, g)
        _add_light(name, (0, 0.6, 1.0), rgb, 260, g)
    return g


# ==================== 6. SHIELDS VFX ====================
def spawn_shield_vfx(name, variant="hand_shield", loc=(0, 0, 1.1), theme="blue", scale=1.0, parent=None):
    hex_m = mat_vfx_hex_shield(f"MatHexShield_{theme}", theme=theme, strength=3.8)
    rim_m = mat_vfx_plasma(f"MatShieldRim_{theme}", theme=theme, strength=4.5)
    _, _, _, rgb = VFX_THEMES.get(theme, VFX_THEMES["blue"])

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent

    if variant == "hand_shield":
        mesh = bpy.data.meshes.new(name + "_HexM")
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.64, radius2=0.64, depth=0.05)
        bm.to_mesh(mesh); bm.free()
        ob = bpy.data.objects.new(f"{name}_Buckler", mesh); bpy.context.collection.objects.link(ob)
        ob.rotation_euler = (D2R(90), 0, 0); ob.data.materials.append(hex_m); ob.parent = g
        bpy.ops.mesh.primitive_torus_add(major_radius=0.64, minor_radius=0.025, major_segments=6, rotation=(D2R(90), 0, 0))
        tr = bpy.context.active_object; tr.name = f"{name}_Rim"; tr.data.materials.append(rim_m); tr.parent = g
        _add_light(name, (0, -0.2, 0), rgb, 200, g)

    elif variant == "bubble_shield":
        _mesh_sphere(f"{name}_Bubble", 1.62, (0, 0, 1.15), hex_m, g, segs=24)
        bpy.ops.mesh.primitive_torus_add(major_radius=1.66, minor_radius=0.028, location=(0, 0, 1.15), rotation=(D2R(18), D2R(12), 0))
        tr = bpy.context.active_object; tr.name = f"{name}_Ring"; tr.data.materials.append(rim_m); tr.parent = g
        _add_light(name, (0, 0, 1.15), rgb, 320, g)

    elif variant == "dome_shield":
        mesh = bpy.data.meshes.new(name + "_DomeM")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=2.15)
        for v in list(bm.verts):
            if v.co.z < -0.02:
                bm.verts.remove(v)
        for f in bm.faces: f.smooth = True
        bm.to_mesh(mesh); bm.free()
        ob = bpy.data.objects.new(f"{name}_Dome", mesh); bpy.context.collection.objects.link(ob)
        ob.data.materials.append(hex_m); ob.parent = g
        bpy.ops.mesh.primitive_torus_add(major_radius=2.15, minor_radius=0.04, location=(0, 0, 0.04))
        tr = bpy.context.active_object; tr.name = f"{name}_BaseRing"; tr.data.materials.append(rim_m); tr.parent = g
        _add_light(name, (0, 0, 1.0), rgb, 380, g)

    elif variant == "shield_wall":
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.25))
        ob = bpy.context.active_object; ob.name = f"{name}_Wall"; ob.scale = (2.1, 0.08, 2.2)
        ob.data.materials.append(hex_m); ob.parent = g
        _add_light(name, (0, -0.3, 1.25), rgb, 300, g)
    return g
