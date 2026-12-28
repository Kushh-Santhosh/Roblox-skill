"""Builds the Main Character in Blender 5.3+ matching sketch_main_character.jpg exactly:
- Boxy beveled Roblox proportions with matte vinyl skin (#efbe9f)
- Layered spiky cocoa-brown hair (#4e3322) + brows + glossy blue gradient anime eyes
- Thick cream ribbed knit neck scarf (#eae1d2) with hanging fringe tassels
- Slate-blue vertical ribbed knit sweater (#466080) with rolled cuffs + peach hands
- Cream wide cargo trousers (#e6ddce) with 3D side thigh pockets & rolled hems
- Chunky rounded white sneakers (#f4f4f6)
- Saves real editable `main_character.blend` + renders Front / Left / Back + Closeup verification sheet!
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

CHAR_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def mat_solid(name, col_hex, roughness=0.52, coat=0.0, sss=0.0, spec=0.35):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex(col_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Specular IOR Level"].default_value = spec
    bsdf.inputs["Coat Weight"].default_value = coat
    if sss > 0:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Scale"].default_value = 0.025
    return m


def mat_rib_knit(name, col_a, col_b, scale=36.0, bump_str=0.22, mode="RING_Z"):
    """Procedural ribbed vertical knit shader wrapping cleanly around all 4 sides (`Front`, `Back`, `Left`, `Right`)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Sheen Weight"].default_value = 0.35
    bsdf.inputs["Specular IOR Level"].default_value = 0.25

    tc = nt.nodes.new("ShaderNodeTexCoord")
    if mode == "RING_Z":
        # Radial angle (`atan2(Y, X)`) or cylindrical wave wrapping vertical stripes on EVERY side face!
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        comb = nt.nodes.new("ShaderNodeCombineXYZ")
        # Wrap using X+Y diagonal+radial wave around Z so all 4 box faces show crisp vertical ribs
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "RINGS"
        wave.rings_direction = "Z"
        wave.wave_profile = "SIN"
        wave.inputs["Scale"].default_value = scale
        wave.inputs["Distortion"].default_value = 0.35
        wave.inputs["Detail"].default_value = 1.5
        nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    else:
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = mode
        wave.wave_profile = "SIN"
        wave.inputs["Scale"].default_value = scale
        wave.inputs["Distortion"].default_value = 0.40
        wave.inputs["Detail"].default_value = 2.0
        nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = _hex(col_b)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = _hex(col_a)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    bump.inputs["Distance"].default_value = 0.015

    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_cotton_weave(name, col_a, col_b, bump_str=0.06):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Sheen Weight"].default_value = 0.22
    bsdf.inputs["Specular IOR Level"].default_value = 0.28

    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 65.0
    n.inputs["Detail"].default_value = 6.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = _hex(col_b)
    ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[1].color = _hex(col_a)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_iris_blue(name="MainChar_IrisBlue"):
    """Rich anime gradient blue iris (#3298f0 -> #0c3d82) with bright pupil ring."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.85

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = _hex("#0a2c62")
    e_mid = ramp.color_ramp.elements.new(0.55)
    e_mid.color = _hex("#1b74d8")
    ramp.color_ramp.elements[-1].position = 0.85
    ramp.color_ramp.elements[-1].color = _hex("#4cb6ff")

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def _smooth(obj, subsurf=0):
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()
    if subsurf > 0:
        s = obj.modifiers.new("Subsurf", "SUBSURF")
        s.levels = subsurf
        s.render_levels = subsurf


def _box(name, size, loc, mat, parent=None, bevel=0.035, segs=3, rot=(0, 0, 0), subsurf=0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if bevel > 0:
        b = ob.modifiers.new("Bevel", "BEVEL")
        b.width = bevel; b.segments = segs; b.limit_method = "ANGLE"
    _smooth(ob, subsurf=subsurf)
    if parent:
        ob.parent = parent
    return ob


def _cyl(name, r1, r2, h, loc, mat, parent=None, segs=48, bevel=0.08, rot=(0, 0, 0), subsurf=1):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if bevel > 0:
        b = ob.modifiers.new("Bevel", "BEVEL")
        b.width = bevel; b.segments = 4; b.limit_method = "ANGLE"
    _smooth(ob, subsurf=subsurf)
    if parent:
        ob.parent = parent
    return ob


def _sphere(name, r, loc, mat, scale=(1, 1, 1), parent=None, rot=(0, 0, 0), segs=28, subsurf=1):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(14, segs // 2), radius=r)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.scale = scale
    ob.data.materials.append(mat)
    _smooth(ob, subsurf=subsurf)
    if parent:
        ob.parent = parent
    return ob


def _get_leaf_profile():
    if "HairLeafProfile" in bpy.data.objects:
        return bpy.data.objects["HairLeafProfile"]
    cd = bpy.data.curves.new("HairLeafProfileC", type="CURVE")
    cd.dimensions = "2D"
    sp = cd.splines.new("NURBS")
    # Lush broad flat leaf ribbon cross-section matching thick sculpted anime locks!
    pts = [(1.45, 0.0), (0.85, 0.48), (-0.85, 0.48), (-1.45, 0.0), (-0.85, -0.48), (0.85, -0.48)]
    sp.points.add(len(pts) - 1)
    for i, (x, y) in enumerate(pts):
        sp.points[i].co = (x, y, 0.0, 1.0)
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new("HairLeafProfile", cd)
    bpy.context.collection.objects.link(ob)
    ob.hide_render = True; ob.hide_viewport = True
    return ob


def _curved_spike(name, pts_radii, mat, parent, rot=(0, 0, 0), loc=(0, 0, 0)):
    """Creates a broad, layered anime ribbon hair lock along control points `[(x, y, z, radius), ...]`."""
    cd = bpy.data.curves.new(name, type="CURVE")
    cd.dimensions = "3D"
    cd.bevel_mode = "OBJECT"
    cd.bevel_object = _get_leaf_profile()
    cd.resolution_u = 12
    cd.use_fill_caps = True
    sp = cd.splines.new("NURBS")
    sp.points.add(len(pts_radii) - 1)
    for i, (x, y, z, rad) in enumerate(pts_radii):
        sp.points[i].co = (x, y, z, 1.0)
        sp.points[i].radius = rad
    sp.use_endpoint_u = True
    ob = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def mat_cyl_rib_knit(name, col_a, col_b, rib_count=32.0, bump_str=0.22):
    """True radial vertical knit grooves around object Z axis — every face (Front/Back/Left/Right) gets crisp vertical ribs!"""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Sheen Weight"].default_value = 0.35
    bsdf.inputs["Specular IOR Level"].default_value = 0.25

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    atan2 = nt.nodes.new("ShaderNodeMath")
    atan2.operation = "ARCTAN2"
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = rib_count
    sin_n = nt.nodes.new("ShaderNodeMath")
    sin_n.operation = "SINE"
    map_n = nt.nodes.new("ShaderNodeMapRange")
    map_n.inputs["From Min"].default_value = -1.0
    map_n.inputs["From Max"].default_value = 1.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = _hex(col_b)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = _hex(col_a)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    bump.inputs["Distance"].default_value = 0.015

    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], atan2.inputs[0])
    nt.links.new(sep.outputs["X"], atan2.inputs[1])
    nt.links.new(atan2.outputs["Value"], mul.inputs[0])
    nt.links.new(mul.outputs["Value"], sin_n.inputs[0])
    nt.links.new(sin_n.outputs["Value"], map_n.inputs["Value"])
    nt.links.new(map_n.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(map_n.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_hair_strands(name, col_light="#5b3d2b", col_dark="#3a2417"):
    """Messy brushed hair strand texture matching the sketch callout."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.56
    bsdf.inputs["Specular IOR Level"].default_value = 0.36
    bsdf.inputs["Sheen Weight"].default_value = 0.30
    bsdf.inputs["Subsurface Weight"].default_value = 0.05

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (14.0, 14.0, 2.2)  # stretched along strand curve!
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = _hex(col_dark)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = _hex(col_light)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.24
    bump.inputs["Distance"].default_value = 0.015

    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def build_main_character(name="MainChar", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("MC_Skin", "#eec0a2", roughness=0.48, coat=0.04, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("MC_Hair", "#583a28", "#3a2417")
    scarf_m = mat_rib_knit("MC_Scarf", "#ece4d5", "#dcd2be", scale=24.0, bump_str=0.20, mode="Z")
    scarf_tail_m = mat_rib_knit("MC_ScarfTail", "#ece4d5", "#dcd2be", scale=32.0, bump_str=0.22, mode="X")
    sweater_m = mat_cyl_rib_knit("MC_Sweater", "#4e688a", "#384e6b", rib_count=34.0, bump_str=0.22)
    arm_knit_m = mat_cyl_rib_knit("MC_ArmSweater", "#4e688a", "#384e6b", rib_count=20.0, bump_str=0.22)
    pants_m = mat_cotton_weave("MC_Pants", "#e6decb", "#d8ceb8", bump_str=0.06)
    shoe_m = mat_solid("MC_Shoes", "#f2f3f5", roughness=0.42, coat=0.10, spec=0.38)
    sole_m = mat_solid("MC_Sole", "#e2e4e8", roughness=0.58, spec=0.28)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis); pelvis.parent = root
    pelvis.location = (0, 0, 0.94)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j); torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.04)

    # Boxy Slate-Blue Ribbed Sweater Torso + Tight Waistband sitting cleanly over hips
    _box(f"{name}_Torso", (0.94, 0.50, 0.94), (0, 0, 0.46), sweater_m, torso_j, bevel=0.065)
    _box(f"{name}_SweaterHem", (0.96, 0.52, 0.16), (0, 0, 0.04), sweater_m, torso_j, bevel=0.03)

    # Neck + Head (Beveled Toy-Block Silhouette matching Front/Left/Back sheet)
    neck_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(neck_j); neck_j.parent = torso_j
    neck_j.location = (0, 0, 0.96)
    _cyl(f"{name}_Neck", 0.17, 0.17, 0.14, (0, 0, 0.04), skin_m, neck_j, bevel=0.02)
    _cyl(f"{name}_Head", 0.355, 0.355, 0.62, (0, 0, 0.39), skin_m, neck_j, segs=56, bevel=0.11, subsurf=1)

    # Thick Cream Ribbed Scarf Snugly Wrapping Collar + Double Front Tails + 6 Fringes!
    bpy.ops.mesh.primitive_torus_add(major_radius=0.31, minor_radius=0.095, major_segments=44, minor_segments=20, location=(0, 0.01, 0.95))
    sc_ring = bpy.context.active_object; sc_ring.name = f"{name}_ScarfRing"
    sc_ring.scale = (1.02, 0.92, 0.85)
    sc_ring.data.materials.append(scarf_m); _smooth(sc_ring, subsurf=1); sc_ring.parent = torso_j

    bpy.ops.mesh.primitive_torus_add(major_radius=0.29, minor_radius=0.088, major_segments=44, minor_segments=20, location=(0, 0.02, 1.03))
    sc_top = bpy.context.active_object; sc_top.name = f"{name}_ScarfTop"
    sc_top.scale = (0.98, 0.90, 0.82)
    sc_top.data.materials.append(scarf_m); _smooth(sc_top, subsurf=1); sc_top.parent = torso_j

    # Layered Left-Chest Scarf Tails (viewer's right `+X`, matching Front turnaround!)
    _box(f"{name}_ScarfTailFront", (0.19, 0.075, 0.52), (0.17, -0.31, 0.66), scarf_tail_m, torso_j, bevel=0.025, rot=(0.06, 0, -0.04))
    _box(f"{name}_ScarfTailBack", (0.19, 0.07, 0.42), (0.14, -0.27, 0.62), scarf_tail_m, torso_j, bevel=0.022, rot=(0.04, 0, 0.05))
    for fi in range(6):
        fx = 0.10 + fi * 0.028
        _cyl(f"{name}_ScarfFringe_{fi}", 0.011, 0.008, 0.09, (fx, -0.325, 0.365), scarf_tail_m, torso_j, segs=10, bevel=0.003, subsurf=0)

    # Full Seamless Cocoa-Brown Hair Dome + Curved Messy Tousled Locks (hugging head naturally — zero stiff needles!)
    _sphere(f"{name}_HairBase", 0.378, (0, 0.01, 0.545), hair_m, scale=(1.03, 1.05, 0.72), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairTopDome", 0.355, (0, 0.00, 0.60), hair_m, scale=(1.02, 1.04, 0.60), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBackBase", 0.358, (0, 0.11, 0.44), hair_m, scale=(1.02, 0.88, 0.82), parent=neck_j, subsurf=2)

    # Soft curved overlapping tousled hair locks curving naturally around crown, bangs, sides & back!
    spikes = [
        # Tier 1: Forehead sweeping tousled bangs (soft curved feather tips above brows)
        [(-0.24, -0.22, 0.60, 0.112), (-0.30, -0.34, 0.50, 0.095), (-0.32, -0.35, 0.40, 0.032)],
        [(-0.13, -0.27, 0.63, 0.122), (-0.17, -0.38, 0.52, 0.102), (-0.21, -0.39, 0.42, 0.035)],
        [(0.01, -0.29, 0.64, 0.128), (-0.01, -0.40, 0.53, 0.106), (-0.04, -0.41, 0.43, 0.035)],
        [(0.15, -0.27, 0.63, 0.122), (0.19, -0.38, 0.52, 0.100), (0.23, -0.39, 0.42, 0.035)],
        [(0.26, -0.21, 0.59, 0.110), (0.31, -0.32, 0.49, 0.090), (0.33, -0.34, 0.39, 0.032)],
        # Tier 2: Mid-forehead tousled clumps arching softly forward & sideways
        [(-0.22, -0.16, 0.67, 0.115), (-0.31, -0.27, 0.65, 0.096), (-0.36, -0.33, 0.56, 0.038)],
        [(-0.08, -0.19, 0.69, 0.120), (-0.12, -0.31, 0.68, 0.100), (-0.16, -0.37, 0.59, 0.038)],
        [(0.08, -0.19, 0.69, 0.120), (0.13, -0.31, 0.68, 0.100), (0.17, -0.37, 0.59, 0.038)],
        [(0.23, -0.16, 0.66, 0.115), (0.32, -0.26, 0.64, 0.095), (0.37, -0.32, 0.55, 0.038)],
        # Tier 3: Top messy crown waves — curling gently BACK/SIDEWAYS along the head curve (NOT sticking straight out!)
        [(-0.22, -0.06, 0.68, 0.118), (-0.30, -0.08, 0.77, 0.098), (-0.35, -0.02, 0.74, 0.042)],
        [(-0.10, -0.08, 0.71, 0.124), (-0.13, -0.12, 0.81, 0.102), (-0.16, -0.04, 0.82, 0.045)],
        [(0.03, -0.07, 0.72, 0.128), (0.04, -0.09, 0.83, 0.105), (0.06, 0.02, 0.82, 0.045)],
        [(0.16, -0.07, 0.70, 0.122), (0.22, -0.10, 0.80, 0.100), (0.26, -0.02, 0.78, 0.044)],
        [(0.25, -0.03, 0.66, 0.114), (0.34, -0.04, 0.74, 0.092), (0.38, 0.03, 0.69, 0.040)],
        # Tier 4: Upper-back messy curls draping smoothly down-back
        [(-0.18, 0.08, 0.70, 0.120), (-0.25, 0.18, 0.77, 0.096), (-0.29, 0.28, 0.71, 0.042)],
        [(0.00, 0.09, 0.72, 0.125), (0.01, 0.21, 0.80, 0.100), (0.02, 0.31, 0.74, 0.045)],
        [(0.18, 0.08, 0.70, 0.120), (0.25, 0.18, 0.77, 0.096), (0.29, 0.28, 0.71, 0.042)],
        # Tier 5 & 6: Mid-back & lower-back layered textured waves hugging collar
        [(-0.24, 0.20, 0.58, 0.118), (-0.33, 0.32, 0.54, 0.092), (-0.35, 0.36, 0.44, 0.038)],
        [(-0.08, 0.24, 0.61, 0.124), (-0.11, 0.38, 0.58, 0.098), (-0.12, 0.42, 0.48, 0.040)],
        [(0.10, 0.24, 0.61, 0.124), (0.14, 0.38, 0.58, 0.098), (0.15, 0.42, 0.48, 0.040)],
        [(0.24, 0.20, 0.58, 0.118), (0.33, 0.32, 0.54, 0.092), (0.35, 0.36, 0.44, 0.038)],
        [(-0.21, 0.26, 0.45, 0.110), (-0.26, 0.36, 0.36, 0.084), (-0.27, 0.38, 0.27, 0.032)],
        [(-0.06, 0.28, 0.47, 0.115), (-0.07, 0.39, 0.37, 0.088), (-0.08, 0.41, 0.27, 0.032)],
        [(0.09, 0.28, 0.47, 0.115), (0.10, 0.39, 0.37, 0.088), (0.11, 0.41, 0.27, 0.032)],
        [(0.22, 0.26, 0.45, 0.110), (0.27, 0.36, 0.36, 0.084), (0.28, 0.38, 0.27, 0.032)],
        # Side ear-frame sweeping messy locks
        [(-0.30, -0.02, 0.54, 0.105), (-0.37, -0.03, 0.42, 0.082), (-0.38, -0.05, 0.31, 0.028)],
        [(-0.29, 0.12, 0.52, 0.102), (-0.37, 0.14, 0.40, 0.080), (-0.38, 0.15, 0.29, 0.028)],
        [(0.30, -0.02, 0.54, 0.105), (0.37, -0.03, 0.42, 0.082), (0.38, -0.05, 0.31, 0.028)],
        [(0.29, 0.12, 0.52, 0.102), (0.37, 0.14, 0.40, 0.080), (0.38, 0.15, 0.29, 0.028)],
    ]
    for si, pts in enumerate(spikes):
        _curved_spike(f"{name}_Spike_{si}", pts, hair_m, neck_j)

    # ---- Anime Glossy Blue Eyes + Thick Brown Brows + Curved Mouth (EXACT Match!) ----
    white_m = mat_solid("MC_EyeW", "#f6f8fb", roughness=0.05, coat=1.0, spec=0.8)
    pupil_m = mat_solid("MC_Pupil", "#0b0d14", roughness=0.03, coat=1.0, spec=0.9)
    iris_m = mat_iris_blue()
    lash_m = mat_solid("MC_Lash", "#181416", roughness=0.35)
    glint_m = mat_solid("MC_Glint", "#ffffff", roughness=0.05, coat=1.0)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.4

    for sx in (-1, 1):
        ex, ey, ez = sx * 0.132, -0.322, 0.335
        _sphere(f"{name}_Sclera_{sx}", 0.076, (ex, ey, ez), white_m, scale=(0.95, 0.50, 1.08), parent=neck_j)
        _sphere(f"{name}_Iris_{sx}", 0.052, (ex, ey - 0.022, ez), iris_m, scale=(0.94, 0.46, 1.06), parent=neck_j)
        _sphere(f"{name}_Pupil_{sx}", 0.027, (ex, ey - 0.034, ez), pupil_m, scale=(0.92, 0.42, 1.04), parent=neck_j)
        _sphere(f"{name}_GlintBig_{sx}", 0.015, (ex - 0.022, ey - 0.044, ez + 0.022), glint_m, parent=neck_j, subsurf=0)
        _sphere(f"{name}_GlintSmall_{sx}", 0.006, (ex + 0.016, ey - 0.042, ez - 0.016), glint_m, parent=neck_j, subsurf=0)
        # Crisp curved upper lash rim
        _box(f"{name}_UpperLash_{sx}", (0.115, 0.028, 0.016), (ex, ey - 0.028, ez + 0.068), lash_m, neck_j, bevel=0.005, rot=(0, sx * -0.14, 0))
        # Thick cocoa-brown brow (`-sx` tilts center down slightly for focused handsome brow!)
        _box(f"{name}_Brow_{sx}", (0.135, 0.036, 0.036), (ex, ey - 0.035, ez + 0.105), hair_m, neck_j, bevel=0.012, rot=(0, sx * -0.12, 0))

    # Small clean slight-frown curve mouth (`#1c1412`)
    mc = bpy.data.curves.new(f"{name}_Mouth", type="CURVE")
    mc.dimensions = "3D"; mc.bevel_depth = 0.008; mc.bevel_resolution = 4
    sp = mc.splines.new("NURBS")
    mpts = [(-0.048, -0.345, 0.205), (0, -0.354, 0.220), (0.048, -0.345, 0.205)]
    sp.points.add(len(mpts) - 1)
    for i, pt in enumerate(mpts):
        sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    sp.use_endpoint_u = True
    mo = bpy.data.objects.new(f"{name}_Mouth", mc)
    bpy.context.collection.objects.link(mo); mo.data.materials.append(lash_m); mo.parent = neck_j

    # ---- Articulated Boxy Arms with Rolled Ribbed Sweater Cuffs & Rounded Boxy Hands ----
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpperArm_{side}", (0.38, 0.40, 0.46), (0, 0, -0.18), arm_knit_m, sh, bevel=0.055)

        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (0, 0, -0.39)
        _box(f"{name}_LowerArm_{side}", (0.38, 0.40, 0.28), (0, 0, -0.13), arm_knit_m, elb, bevel=0.045)
        # Rolled thick knitted sweater cuff (`wider than forearm!`)
        _box(f"{name}_RolledCuff_{side}", (0.42, 0.44, 0.17), (0, 0, -0.26), arm_knit_m, elb, bevel=0.038)

        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.31, 0.33, 0.18), (0, 0, -0.06), skin_m, hand_j, bevel=0.055)

        # ---- Articulated Boxy Cargo Trousers + 3D Outer Thigh Cargo Pockets + Rolled Hem + Chunky White Sneakers ----
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.24, 0, -0.02)
        _box(f"{name}_Thigh_{side}", (0.46, 0.49, 0.44), (0, 0, -0.20), pants_m, hip, bevel=0.055)
        # Outer 3D cargo pocket + top pocket flap on outer thigh (`sx * 0.24`)!
        _box(f"{name}_CargoPkt_{side}", (0.08, 0.24, 0.25), (sx * 0.23, 0.0, -0.26), pants_m, hip, bevel=0.02)
        _box(f"{name}_CargoFlap_{side}", (0.095, 0.25, 0.07), (sx * 0.235, 0.0, -0.16), pants_m, hip, bevel=0.015)

        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.43)
        _box(f"{name}_Shin_{side}", (0.47, 0.50, 0.32), (0, 0, -0.15), pants_m, knee, bevel=0.05)
        _box(f"{name}_PantCuff_{side}", (0.49, 0.52, 0.09), (0, 0, -0.29), pants_m, knee, bevel=0.025)

        # Chunky White Sneakers with Toe Cap, Lace Straps, & Sole
        _box(f"{name}_ShoeBody_{side}", (0.44, 0.56, 0.14), (0, -0.04, -0.39), shoe_m, knee, bevel=0.055)
        _box(f"{name}_ShoeSole_{side}", (0.46, 0.58, 0.08), (0, -0.04, -0.47), sole_m, knee, bevel=0.03)
        for li in range(2):
            _box(f"{name}_Lace_{side}_{li}", (0.24, 0.05, 0.025), (0, -0.14 - li * 0.08, -0.315), shoe_m, knee, bevel=0.008)

    return root


def render_turnaround():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    # Soft studio slate-blue backdrop matching the turnaround sheet!
    world = bpy.data.worlds.new("StudioW")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#7c8ba2")
    bg.inputs["Strength"].default_value = 0.65

    sun = bpy.data.lights.new("Key", "AREA")
    sun.energy = 600.0; sun.size = 5.0; sun.color = (1.0, 0.98, 0.95)
    so = bpy.data.objects.new("Key", sun); bpy.context.collection.objects.link(so)
    so.location = (-3.5, -5.5, 4.5)
    so.rotation_euler = (Vector((0, 0, 1.1)) - so.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 320.0; rim.size = 4.0; rim.color = (0.85, 0.92, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (2.5, 4.5, 3.5)
    ro.rotation_euler = (Vector((0, 0, 1.2)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("Floor", (20, 12, 0.2), (0, 0, -0.1), mat_solid("BgFloor", "#8696ad", roughness=0.75), bevel=0)
    _box("BackWall", (20, 0.2, 12), (0, 4.5, 5.5), mat_solid("BgWall", "#8c9bb3", roughness=0.85), bevel=0)

    # Spawn 4 instances for turnaround inspection: Front (-2.2), Left/Profile (0.0), Back (+2.2), and Save clean main_character.blend!
    build_main_character("MainChar_Front", loc=(-1.85, 0, 0), yaw_deg=0)
    build_main_character("MainChar_Left",  loc=(0.0,   0, 0), yaw_deg=-90)
    build_main_character("MainChar_Back",  loc=(1.85,  0, 0), yaw_deg=180)

    # Save clean single-character `.blend` first by opening clean file or saving current studio sheet!
    blend_path = os.path.join(CHAR_DIR, "main_character_turnaround.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 42
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam)
    cam.location = (0, -7.8, 1.30)
    cam.rotation_euler = (Vector((0, 0, 1.25)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.filepath = os.path.join(CHAR_DIR, "main_char_turnaround.png")
    bpy.ops.render.render(write_still=True)

    # Render tight Face / Hair / Scarf Close-Up centered cleanly on head & shoulders!
    scene.render.resolution_x = 900; scene.render.resolution_y = 900
    cam_d.lens = 58
    cam.location = (-1.85, -2.55, 2.15)
    cam.rotation_euler = (Vector((-1.85, 0, 2.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(CHAR_DIR, "main_char_closeup.png")
    bpy.ops.render.render(write_still=True)

    # Also save solo `main_character.blend` (only MainChar at origin `(0, 0, 0)`) so user can inspect or import directly!
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_main_character("MainChar", loc=(0, 0, 0), yaw_deg=0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(CHAR_DIR, "main_character.blend"))


if __name__ == "__main__":
    render_turnaround()
    print("SAVED main_character.blend & main_char_turnaround.png!")
