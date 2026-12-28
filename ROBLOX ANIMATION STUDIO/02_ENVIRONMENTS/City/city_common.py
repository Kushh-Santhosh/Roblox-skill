"""Shared procedural materials and modular urban props for `02_ENVIRONMENTS/City/` (1.4x R15 Scale)."""
import math
import random
import sys
import bpy

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
SCH_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/School"
for p in (MC_DIR, VIL_DIR, SCH_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive
from school_common import mat_red_brick, mat_wood_grain, mat_arch_glass


def mat_alley_brick(name="City_DarkBrick", col1="#5c261b", col2="#421810", mortar="#1f1714"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.80
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.5
    brk.inputs["Color1"].default_value = _hex(col1)
    brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex(mortar)
    brk.inputs["Scale"].default_value = 2.6
    brk.inputs["Mortar Size"].default_value = 0.025
    brk.inputs["Brick Width"].default_value = 0.65
    brk.inputs["Row Height"].default_value = 0.25
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.28
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0]); nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"]); nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def build_city_tree(name, loc, leaf_hex="#3c6122", scale=1.0, parent=None, seed=99):
    """Natural urban oak tree with upward-reaching branches hidden inside canopy."""
    rng = random.Random(seed + hash(name) % 1000)
    bark_m = mat_solid(f"{name}_Bark", "#422b1c", roughness=0.86)
    leaf_m = mat_solid(f"{name}_Leaf", leaf_hex, roughness=0.68, sss=0.16)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _cyl(f"{name}_Trunk", 0.30, 0.18, 2.9, (0, 0, 1.45), bark_m, g, bevel=0.04)
    for bi, ang in enumerate((0.5, 2.6, 4.7)):
        _cyl(f"{name}_Br_{bi}", 0.12, 0.06, 1.25, (math.cos(ang) * 0.32, math.sin(ang) * 0.32, 2.95),
             bark_m, g, rot=(-math.sin(ang) * 0.45, math.cos(ang) * 0.45, 0), subsurf=0)
    for ci in range(26):
        ang = ci * 2.39996
        rad = 0.30 + 1.22 * math.sqrt(ci / 26.0)
        cx, cy = math.cos(ang) * rad, math.sin(ang) * rad
        cz = 3.25 + 1.28 * (1.0 - (rad / 1.75) ** 2) + rng.uniform(-0.18, 0.22)
        cr = rng.uniform(0.45, 0.72)
        sp = _sphere(f"{name}_Canopy_{ci}", cr, (cx, cy, cz), leaf_m, scale=(1.12, 1.12, 0.86), parent=g, segs=12, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))
    return g


# ==================== PROCEDURAL URBAN MATERIALS ====================
def mat_wet_asphalt(name="City_WetAsphalt", dry_rough=0.62, wet_amount=0.45):
    """PBR asphalt with realistic glossy puddle patches that reflect sunset skies & streetlights."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]

    tc = nt.nodes.new("ShaderNodeTexCoord")
    # Micro grain for dry tarmac
    grain = nt.nodes.new("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 95.0; grain.inputs["Detail"].default_value = 6.0
    # Large puddle mask (`0 = glossy puddle`, `1 = dry asphalt`)
    puddle = nt.nodes.new("ShaderNodeTexNoise"); puddle.inputs["Scale"].default_value = 0.22; puddle.inputs["Detail"].default_value = 3.5

    cr_col = nt.nodes.new("ShaderNodeValToRGB")
    cr_col.color_ramp.elements[0].position = 0.35; cr_col.color_ramp.elements[0].color = _hex("#16181d")
    cr_col.color_ramp.elements[1].position = 0.72; cr_col.color_ramp.elements[1].color = _hex("#2d3038")

    cr_rgh = nt.nodes.new("ShaderNodeValToRGB")
    cr_rgh.color_ramp.elements[0].position = max(0.05, wet_amount - 0.12); cr_rgh.color_ramp.elements[0].color = (0.04, 0.04, 0.04, 1.0)
    cr_rgh.color_ramp.elements[1].position = min(0.95, wet_amount + 0.18); cr_rgh.color_ramp.elements[1].color = (dry_rough, dry_rough, dry_rough, 1.0)

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.07
    nt.links.new(tc.outputs["Object"], grain.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], puddle.inputs["Vector"])
    nt.links.new(puddle.outputs["Fac"], cr_col.inputs["Fac"])
    nt.links.new(cr_col.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(puddle.outputs["Fac"], cr_rgh.inputs["Fac"])
    nt.links.new(cr_rgh.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(grain.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_siding_planks(name="City_SidingCream", col1="#dfd7c8", col2="#d1c8b8"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.62
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    w = nt.nodes.new("ShaderNodeTexWave"); w.wave_type = "BANDS"; w.bands_direction = "Y"
    w.wave_profile = "SAW"; w.inputs["Scale"].default_value = 3.8; w.inputs["Distortion"].default_value = 0.0
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = _hex(col2)
    cr.color_ramp.elements[1].position = 0.85; cr.color_ramp.elements[1].color = _hex(col1)
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.14
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], comb.inputs["X"]); nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], w.inputs["Vector"])
    nt.links.new(w.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(w.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_shingle_roof(name="City_Shingles", col1="#262a32", col2="#1e2228"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.78
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.inputs["Color1"].default_value = _hex(col1); brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex("#15181c"); brk.inputs["Scale"].default_value = 2.6
    brk.inputs["Mortar Size"].default_value = 0.025
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.18
    nt.links.new(tc.outputs["Object"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_flagstone_paver(name="City_Flagstone", col1="#c2b9aa", col2="#a69d8e", mortar="#6e685e", scale=1.2):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.42
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.inputs["Color1"].default_value = _hex(col1); brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex(mortar); brk.inputs["Scale"].default_value = scale
    brk.inputs["Mortar Size"].default_value = 0.022; brk.inputs["Brick Width"].default_value = 0.85
    brk.inputs["Row Height"].default_value = 0.55
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.12
    nt.links.new(tc.outputs["Object"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ==================== REUSABLE URBAN PROPS ====================
def build_sedan_car(name, loc, body_hex="#687382", parent=None, rot=(0, 0, 0), suv=False):
    """Detailed modern sedan or compact SUV (~5.6m x 2.2m) facing +X."""
    body_m  = mat_solid(f"{name}_Paint", body_hex, roughness=0.20)
    glass_m = mat_solid(f"{name}_Win", "#151d28", roughness=0.06)
    tire_m  = mat_solid(f"{name}_Tire", "#1a1c20", roughness=0.72)
    rim_m   = mat_metal(f"{name}_Rim", "#c8ced6", roughness=0.20)
    dark_m  = mat_solid(f"{name}_Trim", "#22252c", roughness=0.45)
    head_e  = mat_emissive(f"{name}_HeadE", "#fff4d8", strength=6.5)
    tail_e  = mat_emissive(f"{name}_TailE", "#d81e24", strength=4.2)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent

    body_h = 0.88 if suv else 0.72
    cab_h  = 0.76 if suv else 0.64
    cab_len = 3.15 if suv else 2.48
    cab_x  = -0.35 if suv else -0.15

    _box(f"{name}_Body", (5.15, 2.08, body_h), (0, 0, 0.42 + body_h * 0.5), body_m, g, bevel=0.09)
    _box(f"{name}_Cabin", (cab_len, 1.82, cab_h), (cab_x, 0, 0.42 + body_h + cab_h * 0.42), body_m, g, bevel=0.08)
    _box(f"{name}_WindshieldF", (0.14, 1.72, cab_h * 0.86), (cab_x + cab_len * 0.48, 0, 0.42 + body_h + cab_h * 0.36),
         glass_m, g, bevel=0.02, rot=(0, math.radians(-30), 0))
    _box(f"{name}_WindshieldR", (0.14, 1.70, cab_h * 0.82), (cab_x - cab_len * 0.48, 0, 0.42 + body_h + cab_h * 0.36),
         glass_m, g, bevel=0.02, rot=(0, math.radians(32 if not suv else 18), 0))
    _box(f"{name}_SideWin", (cab_len * 0.78, 1.85, cab_h * 0.68), (cab_x, 0, 0.42 + body_h + cab_h * 0.38), glass_m, g, bevel=0.01)

    # Bumpers, grille & lights
    _box(f"{name}_FrontBumper", (0.26, 2.10, 0.24), (2.52, 0, 0.44), dark_m, g, bevel=0.04)
    _box(f"{name}_RearBumper", (0.24, 2.10, 0.24), (-2.52, 0, 0.44), dark_m, g, bevel=0.04)
    _box(f"{name}_Grille", (0.08, 1.04, 0.28), (2.58, 0, 0.72), dark_m, g, bevel=0.02)
    for sy in (-0.78, 0.78):
        _box(f"{name}_Head_{sy:.1f}", (0.10, 0.34, 0.16), (2.56, sy, 0.78), head_e, g, bevel=0.02)
        _box(f"{name}_Tail_{sy:.1f}", (0.08, 0.34, 0.16), (-2.56, sy, 0.82), tail_e, g, bevel=0.02)
        _box(f"{name}_Mirror_{sy:.1f}", (0.14, 0.22, 0.14), (cab_x + cab_len * 0.34, sy * 1.28, 0.42 + body_h + 0.08),
             body_m, g, bevel=0.02)

    wr = 0.40 if suv else 0.36
    for wx in (-1.52, 1.56):
        for wy in (-0.98, 0.98):
            _cyl(f"{name}_Tire_{wx:.1f}_{wy:.1f}", wr, wr, 0.26, (wx, wy, wr), tire_m, g,
                 rot=(math.radians(90), 0, 0), bevel=0.04, subsurf=0)
            _cyl(f"{name}_Rim_{wx:.1f}_{wy:.1f}", wr * 0.58, wr * 0.58, 0.28, (wx, wy, wr), rim_m, g,
                 rot=(math.radians(90), 0, 0), bevel=0.015, subsurf=0)
    return g


def build_city_street_lamp(name, loc, h=5.6, style="lantern", banner=False, parent=None, rot=(0, 0, 0)):
    """Ornate black cast-iron street lamp (`lantern`) or modern parking flood pole (`flood`)."""
    iron_m = mat_metal("CityLamp_Iron", "#1c1f26", roughness=0.32, metallic=0.85)
    glow_m = mat_emissive("CityLamp_Glow", "#ffd88e", strength=8.5)
    ban_m  = mat_cotton_weave("CityLamp_Ban", "#1e3a66", "#162a4a", bump_str=0.08)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent

    if style == "flood":
        _box(f"{name}_Base", (0.48, 0.48, 0.85), (0, 0, 0.42), mat_solid("CityLamp_Conc", "#8e949c"), g, bevel=0.03)
        _cyl(f"{name}_Pole", 0.11, 0.08, h, (0, 0, h * 0.5 + 0.3), iron_m, g, subsurf=0)
        for sx in (-0.85, 0.85):
            _box(f"{name}_Arm_{sx}", (0.85, 0.10, 0.10), (sx * 0.55, 0, h + 0.28), iron_m, g, bevel=0.01)
            _box(f"{name}_Head_{sx}", (0.58, 0.38, 0.10), (sx * 0.95, 0, h + 0.24), iron_m, g, bevel=0.015)
            _box(f"{name}_Lens_{sx}", (0.50, 0.32, 0.04), (sx * 0.95, 0, h + 0.19), glow_m, g, bevel=0)
        pt = bpy.data.lights.new(f"{name}_Pt", "POINT"); pt.energy = 650; pt.color = (1.0, 0.88, 0.68)
        po = bpy.data.objects.new(f"{name}_Pt", pt); bpy.context.collection.objects.link(po)
        po.location = (0, 0, h - 0.15); po.parent = g
    else:
        _cyl(f"{name}_Plinth", 0.22, 0.16, 0.85, (0, 0, 0.42), iron_m, g, bevel=0.02, subsurf=0)
        _cyl(f"{name}_Pole", 0.10, 0.06, h - 0.8, (0, 0, 0.8 + (h - 0.8) * 0.5), iron_m, g, subsurf=0)
        _cyl(f"{name}_Collar", 0.18, 0.12, 0.14, (0, 0, h - 0.05), iron_m, g, subsurf=0)
        _cyl(f"{name}_Glass", 0.18, 0.26, 0.48, (0, 0, h + 0.24), glow_m, g, segs=8, subsurf=0)
        _cyl(f"{name}_Cap", 0.30, 0.04, 0.22, (0, 0, h + 0.56), iron_m, g, segs=8, subsurf=0)
        pt = bpy.data.lights.new(f"{name}_Pt", "POINT"); pt.energy = 260; pt.color = (1.0, 0.82, 0.52)
        po = bpy.data.objects.new(f"{name}_Pt", pt); bpy.context.collection.objects.link(po)
        po.location = (0, 0, h + 0.24); po.parent = g
        if banner:
            _cyl(f"{name}_ArmB", 0.02, 0.02, 0.72, (0, 0.36, h - 1.15), iron_m, g, rot=(math.radians(90), 0, 0), subsurf=0)
            _box(f"{name}_BanCloth", (0.04, 0.62, 1.35), (0, 0.42, h - 1.85), ban_m, g, bevel=0.01)
    return g


def build_trash_bin(name, loc, style="slatted", parent=None):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc
    if parent: g.parent = parent
    if style == "wheelie":
        grn_m = mat_solid("Bin_Green", "#2a4a2c", roughness=0.52)
        _box(f"{name}_Body", (0.64, 0.58, 1.05), (0, 0, 0.55), grn_m, g, bevel=0.04)
        _box(f"{name}_Lid", (0.68, 0.62, 0.12), (0, 0, 1.12), grn_m, g, bevel=0.03)
    else:
        blk_m = mat_metal("Bin_BlackMetal", "#1d2026", roughness=0.35, metallic=0.80)
        _cyl(f"{name}_Body", 0.32, 0.36, 0.98, (0, 0, 0.49), blk_m, g, bevel=0.02, subsurf=0)
        _cyl(f"{name}_Rim", 0.38, 0.34, 0.14, (0, 0, 1.02), blk_m, g, bevel=0.015, subsurf=0)
    return g


def build_flower_bush(name, loc, flower_hex="#c6d8ef", scale=1.0, seed=11, parent=None):
    rng = random.Random(seed)
    leaf_m = mat_solid("Bush_DarkGrn", "#2d5622", roughness=0.65, sss=0.18)
    flw_m  = mat_solid(f"Flw_{flower_hex}", flower_hex, roughness=0.55, sss=0.25)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    for i in range(6):
        ang = i * (math.tau / 6)
        r = 0.28 + rng.uniform(0.0, 0.14)
        sp = _sphere(f"{name}_Lf_{i}", rng.uniform(0.32, 0.46), (math.cos(ang) * r, math.sin(ang) * r, 0.30),
                     leaf_m, scale=(1.1, 1.1, 0.85), parent=g, segs=10, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))
    for i in range(5):
        ang = i * 2.39996
        r = 0.15 + 0.24 * (i / 5.0)
        sp = _sphere(f"{name}_Fl_{i}", rng.uniform(0.14, 0.20), (math.cos(ang) * r, math.sin(ang) * r, 0.56 + rng.uniform(-0.06, 0.10)),
                     flw_m, parent=g, segs=8, subsurf=0)
        sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))
    return g


def build_traffic_light_pole(name, loc, parent=None, rot=(0, 0, 0)):
    blk_m = mat_metal("TL_Iron", "#1a1d24", roughness=0.32)
    red_e = mat_emissive("TL_Red", "#ff2626", strength=5.0)
    yel_m = mat_solid("TL_YelOff", "#4a3812", roughness=0.4)
    grn_e = mat_emissive("TL_Grn", "#28f06a", strength=7.5)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    _cyl(f"{name}_Mast", 0.16, 0.12, 7.2, (0, 0, 3.6), blk_m, g, subsurf=0)
    _cyl(f"{name}_Arm", 0.10, 0.08, 7.8, (3.9, 0, 6.9), blk_m, g, rot=(0, math.radians(90), 0), subsurf=0)
    for lx in (3.2, 6.2):
        _box(f"{name}_Box_{lx}", (0.38, 0.36, 1.08), (lx, 0, 6.45), blk_m, g, bevel=0.02)
        for sz, m in ((0.32, red_e if lx < 4 else yel_m), (0.0, yel_m), (-0.32, grn_e if lx > 4 else red_e)):
            _cyl(f"{name}_Lens_{lx}_{sz}", 0.11, 0.11, 0.08, (lx, -0.18, 6.45 + sz), m, g,
                 rot=(math.radians(90), 0, 0), subsurf=0)
    return g


def build_stop_sign(name, loc, parent=None, rot=(0, 0, 0)):
    galv_m = mat_metal("Sign_Galv", "#aeb5be", roughness=0.28)
    red_m  = mat_solid("Sign_StopRed", "#a8141c", roughness=0.32)
    wht_m  = mat_solid("Sign_StopWht", "#f2f3f5", roughness=0.32)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent
    _cyl(f"{name}_Post", 0.045, 0.045, 2.8, (0, 0, 1.4), galv_m, g, subsurf=0)
    _cyl(f"{name}_Oct", 0.42, 0.42, 0.04, (0, 0, 2.85), red_m, g,
         rot=(math.radians(90), math.radians(22.5), 0), segs=8, subsurf=0)
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = "STOP"; fd.size = 0.24; fd.extrude = 0.015; fd.align_x = "CENTER"; fd.align_y = "CENTER"
    ob = bpy.data.objects.new(name + "_Label", fd); bpy.context.collection.objects.link(ob)
    ob.location = (0, -0.025, 2.85); ob.rotation_euler = (math.radians(90), 0, 0)
    ob.data.materials.append(wht_m); ob.parent = g
    return g


def build_skyline_backdrop(name, center_x, y_pos, width=180.0, night=False, parent=None):
    """Distant low-contrast city skyline silhouette on the far horizon (`scale` kept subtle & realistic)."""
    rng = random.Random(303)
    sil_m = mat_solid("Skyline_Sil", "#121822" if night else "#586678", roughness=0.85)
    win_e = mat_emissive("Skyline_WinE", "#ffe2a8", strength=2.6) if night else None
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = (center_x, y_pos, 0); g.parent = parent
    n = 18
    for i in range(n):
        tx = -width * 0.45 + i * (width * 0.9 / max(1, n - 1)) + rng.uniform(-2.0, 2.0)
        tw = rng.uniform(5.5, 10.5)
        td = rng.uniform(5.5, 9.5)
        th = rng.uniform(14.0, 34.0) if not night else rng.uniform(18.0, 46.0)
        _box(f"{name}_Tower_{i}", (tw, td, th), (tx, rng.uniform(-5.0, 5.0), th * 0.5 - 0.5), sil_m, g, bevel=0.05)
        if night and i % 2 == 0:
            for wz in range(6, int(th) - 3, 4):
                _box(f"{name}_Win_{i}_{wz}", (tw * 0.65, 0.2, 0.85), (tx, -td * 0.52, wz), win_e, g, bevel=0)
    return g


def setup_city_night_world(samples=64, res=(1600, 900)):
    """Deep blue cinematic night sky + cool rim moonlight for `DarkAlley`."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = res[0]; scene.render.resolution_y = res[1]
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("CityNightW"); scene.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 1.25
    bg.inputs["Color"].default_value = _hex("#162640")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    moon = bpy.data.lights.new("MoonKey", "SUN")
    moon.energy = 1.45; moon.angle = math.radians(6.0); moon.color = (0.64, 0.80, 1.0)
    mo = bpy.data.objects.new("MoonKey", moon); bpy.context.collection.objects.link(mo)
    mo.rotation_euler = (math.radians(52.0), 0.0, math.radians(-24.0))
    return scene
