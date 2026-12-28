"""Shared Blender 5.3+ Cycles procedural PBR materials and modular props for Riverside High School (`02_ENVIRONMENTS/School/`).
R15-Architectural Scale Standard: 1.4x real human scale (doors 1.65m x 3.25m, ceiling 4.4m) so ~2.7m stylized Roblox rigs move naturally.
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
for p in (MC_DIR, VIL_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _smooth, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive


# ==================== ARCHITECTURAL PROCEDURAL MATERIALS ====================
def mat_red_brick(name="Sch_RedBrick"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.78

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.1, 1.1, 1.1)
    # Use X+Y -> U and Z -> V so vertical brick courses wrap cleanly on ALL wall faces!
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")

    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.5
    brk.inputs["Color1"].default_value = _hex("#7c3828")
    brk.inputs["Color2"].default_value = _hex("#5c281c")
    brk.inputs["Mortar"].default_value = _hex("#cfc6b8")
    brk.inputs["Scale"].default_value = 2.4
    brk.inputs["Mortar Size"].default_value = 0.025
    brk.inputs["Mortar Smooth"].default_value = 0.1
    brk.inputs["Brick Width"].default_value = 0.65
    brk.inputs["Row Height"].default_value = 0.25

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.28
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_limestone(name="Sch_Limestone", col1="#dfd5c4", col2="#d0c4b0"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.72
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.5
    brk.inputs["Color1"].default_value = _hex(col1)
    brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex("#b5aa98")
    brk.inputs["Scale"].default_value = 0.9
    brk.inputs["Mortar Size"].default_value = 0.014
    brk.inputs["Brick Width"].default_value = 1.2
    brk.inputs["Row Height"].default_value = 0.6
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.10
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_glossy_floor_tiles(name="Sch_FloorTiles", col_a="#d2d5dc", col_b="#c4c8d0", border="#585d68", scale=1.4, rough=0.14):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Coat Weight"].default_value = 0.65
    bsdf.inputs["Coat Roughness"].default_value = 0.08

    tc = nt.nodes.new("ShaderNodeTexCoord")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.0
    brk.inputs["Color1"].default_value = _hex(col_a)
    brk.inputs["Color2"].default_value = _hex(col_b)
    brk.inputs["Mortar"].default_value = _hex(border)
    brk.inputs["Scale"].default_value = scale
    brk.inputs["Mortar Size"].default_value = 0.015
    brk.inputs["Mortar Smooth"].default_value = 0.0
    brk.inputs["Brick Width"].default_value = 1.0
    brk.inputs["Row Height"].default_value = 1.0

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.06
    nt.links.new(tc.outputs["Object"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _arch_box(name, size, loc, mat, parent=None, bevel=0.0, rot=(0, 0, 0)):
    """Architectural box with sharp EdgeSplit normals so walls, floors, desks & glass stay 100% flat (zero lens distortion)."""
    ob = _box(name, size, loc, mat, parent=parent, bevel=bevel, segs=2, rot=rot, subsurf=0)
    if bevel <= 0.0:
        ob.data.polygons.foreach_set("use_smooth", [False] * len(ob.data.polygons))
        ob.data.update()
    else:
        es = ob.modifiers.new("EdgeSplit", "EDGE_SPLIT")
        es.split_angle = math.radians(32.0)
    return ob


def mat_wood_grain(name="Sch_Oak", col_dark="#6f4626", col_light="#926038", roughness=0.40):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Coat Weight"].default_value = 0.22

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 4.5, 1.2)
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"
    wave.inputs["Scale"].default_value = 1.4; wave.inputs["Distortion"].default_value = 1.6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.20; ramp.color_ramp.elements[0].color = _hex(col_dark)
    ramp.color_ramp.elements[1].position = 0.85; ramp.color_ramp.elements[1].color = _hex(col_light)
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_arch_glass(name="Sch_Glass"):
    """Architectural glass with shadow-ray transparent bypass so sunlight beams pass cleanly indoors!"""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lp = nt.nodes.new("ShaderNodeLightPath")
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans.inputs["Color"].default_value = (0.96, 0.98, 1.0, 1.0)
    gls = nt.nodes.new("ShaderNodeBsdfPrincipled")
    gls.inputs["Base Color"].default_value = (0.94, 0.97, 1.0, 1.0)
    gls.inputs["Roughness"].default_value = 0.02
    gls.inputs["Transmission Weight"].default_value = 0.85
    gls.inputs["IOR"].default_value = 1.48
    gls.inputs["Alpha"].default_value = 0.35
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    nt.links.new(gls.outputs["BSDF"], mix.inputs[1])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


def mat_chain_link(name="Sch_ChainLink"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    wire = nt.nodes.new("ShaderNodeBsdfPrincipled")
    wire.inputs["Base Color"].default_value = _hex("#7e848e")
    wire.inputs["Metallic"].default_value = 0.85
    wire.inputs["Roughness"].default_value = 0.35
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    mix_sh = nt.nodes.new("ShaderNodeMixShader")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    w1 = nt.nodes.new("ShaderNodeTexWave"); w1.wave_type = "BANDS"; w1.bands_direction = "DIAGONAL"
    w1.inputs["Scale"].default_value = 5.2; w1.inputs["Distortion"].default_value = 0.0
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = (1, 1, 1, 1)
    cr.color_ramp.elements[1].position = 0.16; cr.color_ramp.elements[1].color = (0, 0, 0, 1)
    rot_m = nt.nodes.new("ShaderNodeMapping"); rot_m.inputs["Rotation"].default_value = (0, math.radians(90), 0)
    w2 = nt.nodes.new("ShaderNodeTexWave"); w2.wave_type = "BANDS"; w2.bands_direction = "DIAGONAL"
    w2.inputs["Scale"].default_value = 5.2; w2.inputs["Distortion"].default_value = 0.0
    cr2 = nt.nodes.new("ShaderNodeValToRGB"); cr2.color_ramp.interpolation = "CONSTANT"
    cr2.color_ramp.elements[0].position = 0.0; cr2.color_ramp.elements[0].color = (1, 1, 1, 1)
    cr2.color_ramp.elements[1].position = 0.16; cr2.color_ramp.elements[1].color = (0, 0, 0, 1)
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MAXIMUM"

    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0]); nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"]); nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], w1.inputs["Vector"]); nt.links.new(w1.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(comb.outputs["Vector"], rot_m.inputs["Vector"]); nt.links.new(rot_m.outputs["Vector"], w2.inputs["Vector"])
    nt.links.new(w2.outputs["Fac"], cr2.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], mx.inputs[0]); nt.links.new(cr2.outputs["Color"], mx.inputs[1])
    nt.links.new(mx.outputs["Value"], mix_sh.inputs["Fac"])
    nt.links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(wire.outputs["BSDF"], mix_sh.inputs[2])
    nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    return m


# ==================== MODULAR PROPS & ARCHITECTURAL HELPERS ====================
def build_school_crest(name, loc, scale=1.0, parent=None, rot=(0, 0, 0)):
    navy_m = mat_solid("Crest_Navy", "#1b2232", roughness=0.45)
    gold_m = mat_metal("Crest_Gold", "#dcb65c", roughness=0.25)
    page_m = mat_solid("Crest_Page", "#f4efe4", roughness=0.5)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _box(f"{name}_Rim", (0.76, 0.06, 0.86), (0, 0, 0), gold_m, g, bevel=0.06)
    _box(f"{name}_Fill", (0.66, 0.075, 0.76), (0, 0, 0), navy_m, g, bevel=0.05)
    # Open Book Pages!
    for sx in (-1, 1):
        _box(f"{name}_BookP_{sx}", (0.20, 0.03, 0.24), (sx * 0.11, -0.04, 0.05), page_m, g, bevel=0.008, rot=(0, 0, sx * -0.18))
    # Gold Laurel Arc
    bpy.ops.mesh.primitive_torus_add(major_radius=0.25, minor_radius=0.022, major_segments=20, minor_segments=8, location=(0, -0.04, -0.05))
    lr = bpy.context.active_object; lr.name = f"{name}_Laurel"; lr.rotation_euler = (math.radians(90), 0, 0)
    lr.data.materials.append(gold_m); lr.parent = g
    return g


def build_school_banner(name, loc, scale=1.0, parent=None, rot=(0, 0, 0)):
    mar_m = mat_cotton_weave("Ban_Maroon", "#6a1a24", "#4c1018", bump_str=0.08)
    gold_m = mat_metal("Ban_Gold", "#dcb65c", roughness=0.25)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _cyl(f"{name}_PoleTop", 0.025, 0.025, 1.04, (0, 0, 0.68), gold_m, g, rot=(0, math.radians(90), 0), subsurf=0)
    _box(f"{name}_Cloth", (0.86, 0.035, 1.32), (0, 0, 0), mar_m, g, bevel=0.015)
    _box(f"{name}_Point", (0.60, 0.035, 0.60), (0, 0, -0.58), mar_m, g, bevel=0.01, rot=(0, math.radians(45), 0))
    build_school_crest(f"{name}_Crest", (0, -0.03, 0.08), scale=0.62, parent=g)
    return g


def build_park_bench(name, loc, parent=None, rot=(0, 0, 0)):
    oak_m = mat_wood_grain("Bn_Oak", "#7a4c28", "#b37b48", roughness=0.42)
    iron_m = mat_metal("Bn_Iron", "#1c1e24", roughness=0.35, metallic=0.85)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    for si in range(3):
        _box(f"{name}_Seat_{si}", (2.1, 0.19, 0.06), (0, -0.20 + si * 0.21, 0.64), oak_m, g, bevel=0.012)
        _box(f"{name}_Back_{si}", (2.1, 0.06, 0.18), (0, 0.32, 0.88 + si * 0.21), oak_m, g, bevel=0.012, rot=(math.radians(10), 0, 0))
    for sx in (-0.88, 0.88):
        _box(f"{name}_LegF_{sx}", (0.08, 0.08, 0.64), (sx, -0.24, 0.32), iron_m, g, bevel=0.012)
        _box(f"{name}_LegB_{sx}", (0.08, 0.08, 1.32), (sx, 0.28, 0.66), iron_m, g, bevel=0.012)
        _box(f"{name}_Arm_{sx}", (0.08, 0.58, 0.06), (sx, 0.02, 0.86), iron_m, g, bevel=0.015)
    return g


def build_potted_plant(name, loc, scale=1.0, parent=None):
    pot_m = mat_solid("Pot_Cream", "#cfc5b4", roughness=0.55)
    leaf_m = mat_solid("Leaf_Grn", "#2d6028", roughness=0.45, sss=0.22)
    stem_m = mat_solid("Stem_Brn", "#4c3522", roughness=0.7)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _cyl(f"{name}_Pot", 0.22, 0.30, 0.55, (0, 0, 0.275), pot_m, g, bevel=0.02)
    _cyl(f"{name}_Trunk", 0.035, 0.02, 0.85, (0, 0, 0.88), stem_m, g, subsurf=0)
    for li in range(9):
        ang = li * (math.tau / 9)
        lz = 0.78 + (li % 3) * 0.22
        _sphere(f"{name}_Leaf_{li}", 0.16, (math.cos(ang) * 0.20, math.sin(ang) * 0.20, lz), leaf_m,
                scale=(1.4, 0.8, 0.35), parent=g, rot=(0.35, 0.25, ang), subsurf=0)
    return g


def build_classroom_door(name, loc, parent=None, rot=(0, 0, 0), w=1.60, h=3.20):
    oak_m = mat_wood_grain("Dr_Oak", "#7a4a24", "#ab703d", roughness=0.38)
    frm_m = mat_solid("Dr_Frame", "#383538", roughness=0.45)
    gls_m = mat_arch_glass("Dr_Glass")
    mtl_m = mat_metal("Dr_Handle", "#c2c6ce", roughness=0.22)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    _box(f"{name}_FrameL", (0.12, 0.24, h), (-w * 0.5, 0, h * 0.5), frm_m, g, bevel=0.01)
    _box(f"{name}_FrameR", (0.12, 0.24, h), ( w * 0.5, 0, h * 0.5), frm_m, g, bevel=0.01)
    _box(f"{name}_FrameT", (w + 0.12, 0.24, 0.12), (0, 0, h), frm_m, g, bevel=0.01)
    _box(f"{name}_Leaf", (w - 0.10, 0.08, h - 0.12), (0, 0, h * 0.5), oak_m, g, bevel=0.015)
    _box(f"{name}_Glass", (0.56, 0.09, 1.05), (0, 0, h * 0.65), gls_m, g, bevel=0)
    _box(f"{name}_Handle", (0.18, 0.08, 0.05), (w * 0.34, -0.06, h * 0.42), mtl_m, g, bevel=0.01)
    return g


def build_modular_window(name, w, h, loc, parent=None, rot=(0, 0, 0), blinds=False):
    frm_m = mat_solid("Win_Frame", "#2c2e35", roughness=0.38)
    gls_m = mat_arch_glass("Win_Glass")
    bld_m = mat_solid("Win_Blinds", "#dfd6c4", roughness=0.55)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    _arch_box(f"{name}_Pane", (w - 0.1, 0.03, h - 0.1), (0, 0, 0), gls_m, g, bevel=0)
    for sx in (-w * 0.5, 0.0, w * 0.5):
        _box(f"{name}_MulV_{sx:.2f}", (0.09, 0.18, h), (sx, 0, 0), frm_m, g, bevel=0.008)
    for sz in (-h * 0.5, 0.0, h * 0.5):
        _box(f"{name}_MulH_{sz:.2f}", (w + 0.08, 0.18, 0.09), (0, 0, sz), frm_m, g, bevel=0.008)
    if blinds:
        for bi in range(4):
            _box(f"{name}_Blind_{bi}", (w - 0.12, 0.06, 0.025), (0, -0.05, h * 0.42 - bi * 0.14), bld_m, g, bevel=0, rot=(math.radians(18), 0, 0))
    return g


def build_bookshelf(name, w, h, d, loc, wood_m, parent=None, rot=(0, 0, 0)):
    book_cols = ["#7a2024", "#223b66", "#2a5632", "#c28c32", "#dfd4bf", "#4e344e"]
    book_mats = [mat_solid(f"Bk_{c}", c, roughness=0.58) for c in book_cols]
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    _box(f"{name}_Back", (w, 0.05, h), (0, d * 0.48, h * 0.5), wood_m, g, bevel=0.01)
    for sx in (-w * 0.48, w * 0.48):
        _box(f"{name}_Side_{sx:.2f}", (0.06, d, h), (sx, 0, h * 0.5), wood_m, g, bevel=0.01)
    n_shelves = max(3, int(h / 0.65))
    for si in range(n_shelves + 1):
        sz = 0.05 + si * ((h - 0.10) / n_shelves)
        _box(f"{name}_Shelf_{si}", (w - 0.04, d, 0.05), (0, 0, sz), wood_m, g, bevel=0.008)
        if si < n_shelves:
            n_bks = 7
            for bi in range(n_bks):
                bx = -w * 0.38 + bi * (w * 0.76 / max(1, n_bks - 1))
                bh = 0.32 + ((si + bi) % 3) * 0.05
                _box(f"{name}_Book_{si}_{bi}", (0.09, d * 0.65, bh), (bx, -0.02, sz + 0.03 + bh * 0.5), book_mats[(si * 3 + bi) % len(book_mats)], g, bevel=0.006)
    return g


def setup_school_scene(samples=64, res=(1600, 900), sun_elev=26.0, sun_az=-42.0, sky_strength=0.80):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = res[0]; scene.render.resolution_y = res[1]
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("SchoolSkyW"); scene.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = sky_strength
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = True
    sky.sun_elevation = math.radians(sun_elev)
    sky.sun_rotation = math.radians(sun_az)
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Physical directional key SUN synced nicely for crisp architectural shadows!
    sun = bpy.data.lights.new("SunKey", "SUN")
    sun.energy = 4.2; sun.angle = math.radians(4.5)
    sun.color = (1.0, 0.94, 0.86) if sun_elev > 15 else (1.0, 0.72, 0.48)
    so = bpy.data.objects.new("SunKey", sun); bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(90.0 - sun_elev), 0.0, math.radians(sun_az))
    return scene


def apply_arch_edge_splits():
    """Splits sharp >32° architectural normals on ALL box/beveled architecture objects so floors, walls & glass stay razor-flat."""
    skip_words = ("Canopy", "Leaf", "Tree", "Bush", "Pot", "Clock", "Pole", "Picket", "Mount", "Trunk", "Br_", "Sconce", "Bulb", "Bowl")
    for ob in bpy.data.objects:
        if ob.type != "MESH" or any(w in ob.name for w in skip_words):
            continue
        if len(ob.data.polygons) == 6:
            ob.data.polygons.foreach_set("use_smooth", [False] * 6)
            ob.data.update()
        elif "EdgeSplit" not in ob.modifiers and "Bevel" in ob.modifiers:
            es = ob.modifiers.new("EdgeSplit", "EDGE_SPLIT")
            es.split_angle = math.radians(32.0)
