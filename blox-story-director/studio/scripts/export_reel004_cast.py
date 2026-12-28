"""Sculpts & exports Reel 004 ('My Shadow Kept Trying To Kill Me') custom Blender characters:
1. `shadow_guide_blender.glb` (`01_CHARACTERS/Shadow_Guide/`) — Seamless fluid pitch-black faceless
   Shadow Guide with V-tapered silhouette, swirling smoky tail base, layered translucent smoke wisps,
   and 5-clawed reaching hands matching SHADOW GUIDE reference sheet.
2. `dark_creature_blender.glb` (`01_CHARACTERS/Villains/Dark_Creature/`) — Towering ~3.6m seamless
   nightmare Dark Creature with craggy smoky armor, ragged dark mane, blazing slanted crimson eyes,
   crimson chest fissure veins, tattered smoke shoulder/hip drapes, and huge dark clawed hands matching
   DARK CREATURE reference sheet.
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT_STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
OUT_CHARS = os.path.join(ROOT_STUDIO, "three_studio/public/v2/chars")
OUT_PREVIEW = os.path.join(ROOT_STUDIO, "07_PROJECTS/Video 004/cast_004_preview.png")
SHADOW_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Shadow_Guide")
CREATURE_DIR = os.path.join(ROOT_STUDIO, "01_CHARACTERS/Villains/Dark_Creature")


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def _mat_pbr(name, col_hex, rough=0.88, metal=0.0, alpha=1.0, emit_hex=None, emit_s=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(col_hex)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99:
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else "HASHED"
    if emit_hex and emit_s > 0:
        bsdf.inputs["Emission Color"].default_value = _hex(emit_hex)
        bsdf.inputs["Emission Strength"].default_value = emit_s
    return m


def _smooth_mesh(ob):
    for p in ob.data.polygons:
        p.use_smooth = True


def _add_taper_box(name, size_xyz, loc, mat, parent, top_w=1.0, bot_w=1.0, top_d=1.0, bot_d=1.0, bevel=0.06, rot=(0, 0, 0), segs=3):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size_xyz
    ob.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True)
    for v in ob.data.vertices:
        t = (v.co.z / max(0.01, size_xyz[2])) + 0.5
        v.co.x *= bot_w * (1.0 - t) + top_w * t
        v.co.y *= bot_d * (1.0 - t) + top_d * t
    if bevel > 0:
        mod = ob.modifiers.new("Bev", "BEVEL")
        mod.width = bevel
        mod.segments = segs
    sub = ob.modifiers.new("Sub", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    tex = bpy.data.textures.get("CharSmokeTex") or bpy.data.textures.new("CharSmokeTex", type="CLOUDS")
    tex.noise_scale = 0.35
    tex.noise_depth = 2
    disp = ob.modifiers.new("Disp", "DISPLACE")
    disp.texture = tex
    disp.strength = 0.032 if "Dark" in name or "dark" in name else 0.016
    _smooth_mesh(ob)
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def _add_draped_tatter(name, top_w, bot_w, height, depth, pts_hem, loc, mat, parent, rot=(0, 0, 0)):
    """Creates a ragged sawtooth smoke-cape / tatter drape strip."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=pts_hem * 2, y_subdivisions=4, size=1.0, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.rotation_euler = rot
    for v in ob.data.vertices:
        u = v.co.x + 0.5  # 0..1 across width
        w = v.co.y + 0.5  # 0..1 bottom..top
        width_here = bot_w * (1.0 - w) + top_w * w
        jag = (0.14 * height * ((abs(math.sin(u * math.pi * pts_hem))))) * (1.0 - w)
        v.co.x = (u - 0.5) * width_here
        v.co.z = (w - 0.5) * height - jag
        v.co.y = math.sin(u * math.pi) * depth * 0.5 + (1.0 - w) * 0.08 * math.cos(u * math.pi * pts_hem)
    mod_s = ob.modifiers.new("Sol", "SOLIDIFY")
    mod_s.thickness = 0.025
    _smooth_mesh(ob)
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def _add_curve_ribbon(name, pts_rad, mat, parent, bev_res=6, rot=(0, 0, 0)):
    cd = bpy.data.curves.new(name + "_Curve", type="CURVE")
    cd.dimensions = "3D"
    cd.resolution_u = 12
    cd.bevel_depth = 1.0
    cd.bevel_resolution = bev_res
    cd.use_fill_caps = True
    sp = cd.splines.new("NURBS")
    sp.points.add(len(pts_rad) - 1)
    for i, (x, y, z, r) in enumerate(pts_rad):
        sp.points[i].co = (x, y, z, 1.0)
        sp.points[i].radius = r
    sp.use_endpoint_u = True
    ob = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    ob.rotation_euler = rot
    ob.data.materials.append(mat)
    return ob


def _make_uvs(ob):
    if ob.type != "MESH" or len(ob.data.polygons) == 0:
        return
    if not ob.data.uv_layers:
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


def build_shadow_guide(name="shadow_guide", loc=(0, 0, 0), yaw_deg=0.0):
    """Seamless V-tapered faceless Shadow Guide w/ smoky swirling tail & 5-clawed reaching hands."""
    m_core = _mat_pbr("SG_Core", "#020203", rough=0.94, metal=0.0)
    m_wisp = _mat_pbr("SG_Wisp", "#090a10", rough=0.96, alpha=0.42)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis)
    pelvis.parent = root
    pelvis.location = (0, 0, 0.96)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j)
    torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.0)

    # Seamless torso overlapping pelvis (`-0.08..0.98`) with athletic V-taper & broad shoulders!
    _add_taper_box(f"{name}_TorsoCore", (0.76, 0.42, 1.02), (0, 0, 0.48), m_core, torso_j, top_w=1.18, bot_w=0.68, top_d=1.08, bot_d=0.78, bevel=0.10)
    _add_taper_box(f"{name}_ChestShroud", (0.86, 0.48, 0.92), (0, 0.03, 0.56), m_wisp, torso_j, top_w=1.24, bot_w=0.62, bevel=0.12)
    # Ragged trailing shadow mantle draping softly from shoulders down past waist!
    _add_draped_tatter(f"{name}_BackVeil", 0.92, 1.18, 1.35, 0.14, 7, (0, 0.24, 0.22), m_wisp, torso_j, rot=(math.radians(10), 0, 0))

    # Seamless continuous Shadow Tail extending directly from waist (`z=+0.15 down to -0.92`)
    _add_curve_ribbon(
        f"{name}_TailMain",
        [
            (0.0, 0.0, 0.22, 0.27),
            (-0.04, 0.04, -0.14, 0.21),
            (-0.15, 0.10, -0.46, 0.145),
            (-0.05, 0.18, -0.74, 0.082),
            (0.14, 0.22, -0.94, 0.024),
        ],
        m_core, pelvis,
    )
    for wi, pts in enumerate([
        [(0.12, 0.06, 0.38, 0.11), (0.28, 0.18, 0.08, 0.08), (0.18, 0.26, -0.34, 0.05), (-0.08, 0.24, -0.78, 0.015)],
        [(-0.14, 0.06, 0.44, 0.105), (-0.30, 0.20, 0.18, 0.075), (-0.26, 0.30, -0.22, 0.045), (-0.04, 0.22, -0.64, 0.012)],
        [(0.0, 0.16, 0.65, 0.11), (0.14, 0.36, 0.48, 0.07), (0.04, 0.48, 0.16, 0.04), (-0.18, 0.42, -0.22, 0.012)],
    ]):
        _add_curve_ribbon(f"{name}_SmokeWisp_{wi}", pts, m_wisp, pelvis)

    # Faceless sleek dark head overlapping neck (`ZERO gap, ZERO eyes`) + swept organic smoke tendrils!
    head_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(head_j)
    head_j.parent = torso_j
    head_j.location = (0, -0.02, 0.94)
    _add_taper_box(f"{name}_Neck", (0.28, 0.26, 0.28), (0, 0, 0.06), m_core, head_j, top_w=0.9, bot_w=1.15, bevel=0.06)
    _add_taper_box(f"{name}_Head", (0.44, 0.46, 0.56), (0, -0.01, 0.36), m_core, head_j, top_w=1.02, bot_w=0.84, bevel=0.14)
    for hi, (ox, oz, mx, my, mz, tx, ty, tz) in enumerate([
        (-0.12, 0.54, -0.22, 0.18, 0.68, -0.32, 0.46, 0.72),
        (0.0,   0.58,  0.04, 0.22, 0.76,  0.08, 0.52, 0.80),
        (0.14,  0.54,  0.24, 0.18, 0.68,  0.34, 0.46, 0.70),
        (-0.18, 0.36, -0.32, 0.20, 0.42, -0.44, 0.46, 0.32),
        (0.18,  0.36,  0.32, 0.20, 0.42,  0.44, 0.46, 0.32),
    ]):
        _add_curve_ribbon(
            f"{name}_CrownWisp_{hi}",
            [(ox, 0.05, oz, 0.068), (mx, my, mz, 0.042), (tx, ty, tz, 0.008)],
            m_wisp if hi % 2 == 1 else m_core, head_j,
        )

    # Seamless tapered arms hugging shoulders + 5 slender curved claws
    for side, sgn in (("L", 1), ("R", -1)):
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh)
        sh.parent = torso_j
        sh.location = (sgn * 0.46, 0.0, 0.84)
        _add_taper_box(f"{name}_ShoulderPad_{side}", (0.30, 0.30, 0.30), (0, 0, 0.0), m_core, sh, top_w=1.08, bot_w=0.90, bevel=0.09)
        _add_curve_ribbon(
            f"{name}_UpperArm_{side}",
            [(0, 0, 0.05, 0.135), (sgn * 0.04, 0.0, -0.18, 0.105), (sgn * 0.05, 0.0, -0.40, 0.092)],
            m_core, sh,
        )
        _add_curve_ribbon(
            f"{name}_ShTrail_{side}",
            [(0, 0.04, 0.05, 0.115), (sgn * 0.16, 0.18, 0.12, 0.065), (sgn * 0.28, 0.38, 0.18, 0.012)],
            m_wisp, sh,
        )

        el = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(el)
        el.parent = sh
        el.location = (sgn * 0.05, 0.0, -0.38)
        _add_curve_ribbon(
            f"{name}_Forearm_{side}",
            [(0, 0, 0.03, 0.095), (0, -0.02, -0.18, 0.08), (0, -0.02, -0.36, 0.07)],
            m_core, el,
        )

        hd = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hd)
        hd.parent = el
        hd.location = (0, -0.02, -0.34)
        _add_taper_box(f"{name}_Palm_{side}", (0.16, 0.11, 0.18), (0, 0, -0.06), m_core, hd, bevel=0.04)
        for fi, (fx, cl) in enumerate([(-0.068, 0.16), (-0.034, 0.21), (0.0, 0.23), (0.036, 0.20), (0.070, 0.14)]):
            _add_curve_ribbon(
                f"{name}_Claw_{side}_{fi}",
                [(fx * sgn, 0.0, -0.10, 0.020), (fx * sgn * 1.15, -0.03, -0.10 - cl * 0.55, 0.013), (fx * sgn * 1.0, -0.08, -0.10 - cl, 0.004)],
                m_core, hd,
            )

    for side, sgn in (("L", 1), ("R", -1)):
        hp = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hp)
        hp.parent = pelvis
        hp.location = (sgn * 0.18, 0, -0.04)
        kn = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(kn)
        kn.parent = hp
        kn.location = (0, 0, -0.45)

    return root


def build_dark_creature(name="dark_creature", loc=(0, 0, 0), yaw_deg=0.0):
    """Towering ~3.6m seamless smoky nightmare Dark Creature matching DARK CREATURE sheet."""
    m_void = _mat_pbr("DC_Body", "#08090d", rough=0.90, metal=0.04)
    m_smoke = _mat_pbr("DC_SmokeShell", "#0d0e14", rough=0.96, alpha=0.44)
    m_eye = _mat_pbr("DC_EyeCrimson", "#ff1c14", rough=0.18, emit_hex="#ff140c", emit_s=4.8)
    m_vein = _mat_pbr("DC_CoreVeins", "#d91210", rough=0.28, emit_hex="#ea1612", emit_s=3.2)
    m_claw = _mat_pbr("DC_ClawObsidian", "#15161e", rough=0.42, metal=0.22)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))

    S = 1.48

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis)
    pelvis.parent = root
    pelvis.location = (0, 0, 1.00 * S)

    # Solid dark pelvis core bridging torso & legs seamlessly (ZERO hip gap!)
    _add_taper_box(f"{name}_PelvisCore", (0.72 * S, 0.48 * S, 0.42 * S), (0, 0, 0.0), m_void, pelvis, top_w=0.92, bot_w=1.05, bevel=0.08 * S)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j)
    torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.02 * S)

    # Muscular broad V-tapered hunched beast torso overlapping pelvis smoothly (`z = -0.10..1.05*S`)
    _add_taper_box(f"{name}_TorsoCore", (0.98 * S, 0.56 * S, 1.08 * S), (0, -0.02 * S, 0.52 * S), m_void, torso_j, top_w=1.24, bot_w=0.68, top_d=1.12, bot_d=0.80, bevel=0.11 * S)
    _add_taper_box(f"{name}_SmokeMantle", (1.10 * S, 0.64 * S, 1.02 * S), (0, 0.03 * S, 0.56 * S), m_smoke, torso_j, top_w=1.28, bot_w=0.65, bevel=0.13 * S)

    # Tattered Dark Shadow Mantle & Waist Shreds (`zero gap silhouette!`)
    _add_draped_tatter(f"{name}_BackCape", 1.18 * S, 1.48 * S, 1.42 * S, 0.16 * S, 8, (0, 0.30 * S, 0.25 * S), m_smoke, torso_j, rot=(math.radians(11), 0, 0))
    _add_draped_tatter(f"{name}_WaistRags", 0.72 * S, 1.05 * S, 0.78 * S, 0.12 * S, 6, (0, -0.22 * S, -0.18 * S), m_smoke, pelvis, rot=(math.radians(-6), 0, 0))

    # Glowing Crimson Spiderweb Core Veins (`y = -0.375*S so they shine crisply proud of chest!`)
    for vi, pts in enumerate([
        [(0.0, -0.375 * S, 0.68 * S, 0.020 * S), (-0.12 * S, -0.380 * S, 0.60 * S, 0.014 * S), (-0.28 * S, -0.340 * S, 0.50 * S, 0.005 * S)],
        [(0.0, -0.375 * S, 0.68 * S, 0.020 * S), (0.14 * S,  -0.380 * S, 0.62 * S, 0.014 * S), (0.30 * S,  -0.335 * S, 0.53 * S, 0.005 * S)],
        [(0.0, -0.375 * S, 0.68 * S, 0.022 * S), (0.01 * S,  -0.355 * S, 0.48 * S, 0.014 * S), (-0.04 * S, -0.315 * S, 0.28 * S, 0.005 * S)],
        [(-0.08 * S, -0.380 * S, 0.64 * S, 0.013 * S), (-0.18 * S, -0.365 * S, 0.78 * S, 0.009 * S), (-0.26 * S, -0.325 * S, 0.88 * S, 0.004 * S)],
        [(0.08 * S,  -0.380 * S, 0.64 * S, 0.013 * S), (0.19 * S,  -0.365 * S, 0.78 * S, 0.009 * S), (0.28 * S,  -0.325 * S, 0.88 * S, 0.004 * S)],
    ]):
        _add_curve_ribbon(f"{name}_ChestVein_{vi}", pts, m_vein, torso_j)

    # Flowing Ragged Back & Shoulder Smoke Tendrils
    for bi, (bx, bz, mx, my, mz, tx, ty, tz) in enumerate([
        (-0.34, 0.94, -0.52, 0.22, 1.18, -0.72, 0.48, 1.38),
        (0.0,   1.00,  0.02, 0.26, 1.28,  0.04, 0.54, 1.48),
        (0.34,  0.94,  0.52, 0.22, 1.18,  0.72, 0.48, 1.38),
        (-0.46, 0.78, -0.68, 0.24, 0.90, -0.88, 0.46, 1.02),
        (0.46,  0.78,  0.68, 0.24, 0.90,  0.88, 0.46, 1.02),
    ]):
        _add_curve_ribbon(
            f"{name}_BackTendril_{bi}",
            [(bx * S, 0.16 * S, bz * S, 0.085 * S), (mx * S, my * S, mz * S, 0.050 * S), (tx * S, ty * S, tz * S, 0.010 * S)],
            m_void if bi % 2 == 0 else m_smoke, torso_j,
        )

    # Menacing Beast Skull Head overlapping heavy traps/neck (`zero neck gap!`) + Blazing Crimson Eyes (NO block mouth!)
    head_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(head_j)
    head_j.parent = torso_j
    head_j.location = (0, -0.10 * S, 0.98 * S)
    _add_taper_box(f"{name}_NeckTrap", (0.38 * S, 0.36 * S, 0.32 * S), (0, 0.02 * S, 0.06 * S), m_void, head_j, top_w=0.88, bot_w=1.22, bevel=0.07 * S)
    _add_taper_box(f"{name}_HeadCore", (0.48 * S, 0.52 * S, 0.58 * S), (0, -0.02 * S, 0.30 * S), m_void, head_j, top_w=1.08, bot_w=0.76, bevel=0.14 * S)

    # Fierce Angry Slanted Crimson Eyes (`seated cleanly inside skull face — zero jutting ends!`)
    for side, sgn in (("L", 1), ("R", -1)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sgn * 0.095 * S, -0.275 * S, 0.34 * S))
        eye = bpy.context.active_object
        eye.name = f"{name}_GlowEye_{side}"
        eye.scale = (0.095 * S, 0.04 * S, 0.032 * S)
        eye.rotation_euler = (0, math.radians(-sgn * 22), math.radians(sgn * 14))
        eye.data.materials.append(m_eye)
        eye.parent = head_j

    # Swept smoky head mane wisps
    for hi, (hx, hz, mx, my, mz, tx, ty, tz) in enumerate([
        (-0.14, 0.48, -0.28, 0.24, 0.62, -0.46, 0.58, 0.74),
        (-0.04, 0.54, -0.10, 0.28, 0.72, -0.18, 0.65, 0.88),
        (0.06,  0.54,  0.12, 0.28, 0.72,  0.22, 0.65, 0.88),
        (0.16,  0.48,  0.30, 0.24, 0.62,  0.48, 0.58, 0.74),
        (-0.20, 0.32, -0.36, 0.22, 0.38, -0.54, 0.52, 0.44),
        (0.20,  0.32,  0.36, 0.22, 0.38,  0.54, 0.52, 0.44),
    ]):
        _add_curve_ribbon(
            f"{name}_HeadSpike_{hi}",
            [(hx * S, 0.0 * S, hz * S, 0.075 * S), (mx * S, my * S, mz * S, 0.045 * S), (tx * S, ty * S, tz * S, 0.008 * S)],
            m_void if hi % 2 == 0 else m_smoke, head_j,
        )

    # Massive Clawed Arms + Tattered Shoulder Wraps
    for side, sgn in (("L", 1), ("R", -1)):
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh)
        sh.parent = torso_j
        sh.location = (sgn * 0.58 * S, -0.02 * S, 0.86 * S)
        _add_taper_box(f"{name}_Pauldron_{side}", (0.38 * S, 0.38 * S, 0.38 * S), (0, 0, 0.02 * S), m_void, sh, top_w=1.15, bot_w=0.88, bevel=0.10 * S)
        _add_curve_ribbon(
            f"{name}_UpperArm_{side}",
            [(0, 0, 0.04 * S, 0.165 * S), (sgn * 0.04 * S, -0.02 * S, -0.24 * S, 0.135 * S), (sgn * 0.06 * S, -0.04 * S, -0.48 * S, 0.12 * S)],
            m_void, sh,
        )
        _add_curve_ribbon(
            f"{name}_ArmWisp_{side}",
            [(0, 0.04 * S, 0.08 * S, 0.115 * S), (sgn * 0.18 * S, 0.24 * S, 0.22 * S, 0.065 * S), (sgn * 0.34 * S, 0.48 * S, 0.34 * S, 0.010 * S)],
            m_smoke, sh,
        )

        el = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(el)
        el.parent = sh
        el.location = (sgn * 0.06 * S, -0.04 * S, -0.46 * S)
        _add_curve_ribbon(
            f"{name}_Forearm_{side}",
            [(0, 0, 0.04 * S, 0.125 * S), (0, -0.04 * S, -0.24 * S, 0.115 * S), (0, -0.06 * S, -0.46 * S, 0.105 * S)],
            m_void, el,
        )

        hd = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hd)
        hd.parent = el
        hd.location = (0, -0.06 * S, -0.44 * S)
        _add_taper_box(f"{name}_MonsterPalm_{side}", (0.24 * S, 0.16 * S, 0.22 * S), (0, -0.02 * S, -0.06 * S), m_void, hd, bevel=0.045 * S)
        for ci, (cx, clen) in enumerate([(-0.105, 0.26), (-0.052, 0.35), (0.0, 0.40), (0.052, 0.34), (0.105, 0.23)]):
            _add_curve_ribbon(
                f"{name}_MonsterClaw_{side}_{ci}",
                [(cx * sgn * S, -0.02 * S, -0.10 * S, 0.032 * S),
                 (cx * sgn * 1.25 * S, -0.10 * S, -0.10 * S - clen * 0.55 * S, 0.020 * S),
                 (cx * sgn * 1.05 * S, -0.22 * S, -0.10 * S - clen * S, 0.004 * S)],
                m_claw, hd,
            )

    # Striding Legs overlapping Pelvis smoothly (`zero hip gap!`)
    for side, sgn in (("L", 1), ("R", -1)):
        hp = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hp)
        hp.parent = pelvis
        hp.location = (sgn * 0.24 * S, 0, -0.02 * S)
        _add_curve_ribbon(
            f"{name}_Thigh_{side}",
            [(0, 0, 0.08 * S, 0.165 * S), (0, -0.04 * S, -0.22 * S, 0.135 * S), (0, -0.02 * S, -0.50 * S, 0.105 * S)],
            m_void, hp,
        )
        kn = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(kn)
        kn.parent = hp
        kn.location = (0, -0.02 * S, -0.48 * S)
        _add_curve_ribbon(
            f"{name}_Shin_{side}",
            [(0, 0, 0.05 * S, 0.108 * S), (0, 0.04 * S, -0.24 * S, 0.088 * S), (0, -0.02 * S, -0.48 * S, 0.098 * S)],
            m_void, kn,
        )

    for ti in range(6):
        ang = (ti / 6.0) * math.pi * 2.0
        _add_curve_ribbon(
            f"{name}_LowerTendril_{ti}",
            [(math.cos(ang) * 0.22 * S, math.sin(ang) * 0.18 * S, 0.06 * S, 0.075 * S),
             (math.cos(ang) * 0.34 * S, math.sin(ang) * 0.28 * S, -0.35 * S, 0.045 * S),
             (math.cos(ang) * 0.46 * S, math.sin(ang) * 0.38 * S, -0.78 * S, 0.008 * S)],
            m_smoke, pelvis,
        )

    return root


def export_glb_clean(slug, builder_fn, out_blend_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builder_fn(slug, (0, 0, 0), 0.0)

    bpy.ops.object.select_all(action="DESELECT")
    curves = [o for o in bpy.data.objects if o.type in ("CURVE", "FONT")]
    if curves:
        for o in curves:
            o.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target="MESH")

    for ob in bpy.data.objects:
        if ob.type == "MESH":
            _make_uvs(ob)

    os.makedirs(os.path.dirname(out_blend_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out_blend_path)

    os.makedirs(OUT_CHARS, exist_ok=True)
    glb_path = os.path.join(OUT_CHARS, f"{slug}_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    print(f"EXPORTED {slug} -> {glb_path} ({os.path.getsize(glb_path)//1024} KB)")


def render_preview_sheet():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_shadow_guide("shadow_guide", (-1.5, 0.0, 0.0), -18.0)
    build_dark_creature("dark_creature", (1.6, 0.2, 0.0), 18.0)

    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.data.materials.append(_mat_pbr("FloorSlate", "#2b303a", rough=0.52))

    bpy.ops.mesh.primitive_plane_add(size=22.0, location=(0, 6.0, 2.5), rotation=(math.radians(90), 0, 0))
    bg = bpy.context.active_object
    bg.data.materials.append(_mat_pbr("BgSlate", "#252b36", rough=0.95))

    w = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.21, 0.28, 1.0)
    w.node_tree.nodes["Background"].inputs[1].default_value = 1.5

    for lname, loc, en, col, sz in [
        ("KeyLight", (-3.5, -5.5, 6.5), 420.0, (0.95, 0.92, 1.0), 3.0),
        ("RimBack", (0.5, 5.2, 4.8), 900.0, (0.60, 0.78, 1.0), 4.0),
        ("WarmFill", (3.5, -4.5, 3.2), 280.0, (1.0, 0.50, 0.40), 2.5),
    ]:
        ld = bpy.data.lights.new(lname, type="AREA")
        ld.energy = en
        ld.color = col
        ld.size = sz
        lo = bpy.data.objects.new(lname, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        direction = Vector((0, 0, 1.8)) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("PreviewCam")
    cam_d.lens = 38.0
    cam_o = bpy.data.objects.new("PreviewCam", cam_d)
    bpy.context.collection.objects.link(cam_o)
    cam_o.location = (0.0, -8.4, 2.2)
    cam_o.rotation_euler = (Vector((0.0, 0.0, 1.80)) - cam_o.location).to_track_quat("-Z", "Y").to_euler()

    sc = bpy.context.scene
    sc.camera = cam_o
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception:
        pass
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 800
    sc.render.filepath = OUT_PREVIEW
    os.makedirs(os.path.dirname(OUT_PREVIEW), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print(f"PREVIEW SAVED -> {OUT_PREVIEW}")


def main():
    export_glb_clean(
        "shadow_guide",
        build_shadow_guide,
        os.path.join(SHADOW_DIR, "shadow_guide.blend"),
    )
    export_glb_clean(
        "dark_creature",
        build_dark_creature,
        os.path.join(CREATURE_DIR, "dark_creature.blend"),
    )

    meta_path = os.path.join(OUT_CHARS, "cast_meta.json")
    meta = {}
    if os.path.exists(meta_path):
        with open(meta_path) as f:
            meta = json.load(f)
    meta["shadow_guide"] = "#020203"
    meta["dark_creature"] = "#08090d"
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)

    render_preview_sheet()
    print("REEL004_CAST_OK")


if __name__ == "__main__":
    main()
