"""Builds 3 Villains + 1 Monster in Blender 5.3+ Cycles matching all 4 Villains sketches:
- Main Villain (`Villains/Main Villain/main_villain.blend`): arched tattered hood, tousled black hair, neon-purple narrowed eyes, jagged purple lightning half-mask, gunmetal pauldrons w/ glowing sigils, chest chains, tapered purple-tipped cape (+flare clearing legs) w/ back sigil, double thigh straps, buckled combat boots.
- Villain 2 (`Villains/Villain 2/villain_2.blend`): spiky snow-white hair, spiky ruby crown, glowing red eyes + cheek cross scar, silver cross earring, high gold-trimmed royal coat, draped crimson damask cape w/ ruby brooch, gold chains & large back gold cross emblem.
- Villain 3 (`Villains/Villain 3/villain_3.blend`): wild charcoal-purple hair, curved bone kabuki mask w/ glowing red eyes & crimson sun sigil, talisman earring & front/back hanging parchment talismans, crimson neck scarf, gunmetal pauldrons, gold-rune robe trim, rope belt, giant back bone sun emblem.
- Monster 1 (`Villains/Monster 1/monster_1.blend`): sculpted ragged spiked hood over pitch-black void maw w/ slanted glowing red eyes & interlocking curved fangs, fine magma-cracked obsidian body, exposed ivory ribcage & glowing crimson core, curved bone shoulder/spine spikes, iron arm chains, curved forward bone claws.
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
for p in (MC_DIR, FAM_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    _hex, mat_solid, mat_cotton_weave, mat_hair_strands,
    _smooth, _box, _cyl, _sphere, _curved_spike
)
from build_family import _base_rig


# ==================== PROCEDURAL MATERIALS ====================
def mat_emissive(name, col_hex, strength=5.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    col = _hex(col_hex)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Emission Color"].default_value = col
    bsdf.inputs["Emission Strength"].default_value = strength
    return m


def mat_metal(name, col_hex="#343842", roughness=0.28, metallic=0.88):
    m = mat_solid(name, col_hex, roughness=roughness, coat=0.35, spec=0.85)
    m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = metallic
    return m


def mat_tattered_cloak(name, top_col="#1a1821", tip_col="#6a20d8", glow_str=0.50):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Sheen Weight"].default_value = 0.35

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.02; ramp.color_ramp.elements[0].color = _hex(tip_col)
    ramp.color_ramp.elements[1].position = 0.32; ramp.color_ramp.elements[1].color = _hex(top_col)

    eramp = nt.nodes.new("ShaderNodeValToRGB")
    eramp.color_ramp.elements[0].position = 0.0; eramp.color_ramp.elements[0].color = _hex(tip_col)
    eramp.color_ramp.elements[1].position = 0.22; eramp.color_ramp.elements[1].color = (0, 0, 0, 1)

    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 140.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.09

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(sep.outputs["Z"], eramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(eramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = glow_str
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_crimson_damask(name="V2_Damask"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Sheen Weight"].default_value = 0.65

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (14.0, 14.0, 14.0)
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "RINGS"; wave.inputs["Scale"].default_value = 3.5; wave.inputs["Distortion"].default_value = 4.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[0].color = _hex("#3b050a")
    ramp.color_ramp.elements[1].position = 0.68; ramp.color_ramp.elements[1].color = _hex("#780f18")

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.10
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_magma_skin(name="M1_Magma"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex("#19171c")
    bsdf.inputs["Roughness"].default_value = 0.80

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "DISTANCE_TO_EDGE"
    vor.inputs["Scale"].default_value = 8.5

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = _hex("#ff1808")
    cr.color_ramp.elements[1].position = 0.032; cr.color_ramp.elements[1].color = (0, 0, 0, 1)

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.16
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 24.0

    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 3.8
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ==================== CUSTOM GEOMETRY HELPERS ====================
def _draped_cape(name, top_w, bot_w, height, depth, n_jag, loc, mat, parent, rot=(math.radians(10), 0, 0)):
    """Creates a shoulder-tapered draped cape/coat panel with vertical cloth waves & clean jagged bottom hem.
    NOTE: Positive X rotation (`+rot_x`) angles the bottom (`-Z`) cleanly BACKWARD (`+Y`) clear of the legs!
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    cols = n_jag * 2 + 1
    rows = 4
    grid_f, grid_b = [], []
    for ri in range(rows):
        v = ri / (rows - 1)  # 0=top, 1=bottom
        z_base = (0.5 - v) * height
        w_cur = top_w + (bot_w - top_w) * (v ** 0.85)
        y_arch = 0.04 * math.sin(v * math.pi)
        rf, rb = [], []
        for ci in range(cols):
            u = ci / (cols - 1)
            x = (-0.5 + u) * w_cur
            fold = 0.025 * math.sin(u * math.tau * 3.0) * v
            z = z_base
            if ri == rows - 1 and (ci % 2 == 1):
                z -= (0.14 + 0.05 * ((ci // 2) % 2)) * height
            rf.append(bm.verts.new((x, -depth * 0.5 + y_arch + fold, z)))
            rb.append(bm.verts.new((x,  depth * 0.5 + y_arch + fold, z)))
        grid_f.append(rf); grid_b.append(rb)

    for ri in range(rows - 1):
        for ci in range(cols - 1):
            bm.faces.new((grid_f[ri][ci], grid_f[ri + 1][ci], grid_f[ri + 1][ci + 1], grid_f[ri][ci + 1]))
            bm.faces.new((grid_b[ri][ci + 1], grid_b[ri + 1][ci + 1], grid_b[ri + 1][ci], grid_b[ri][ci]))
    for ci in range(cols - 1):
        bm.faces.new((grid_f[0][ci], grid_f[0][ci + 1], grid_b[0][ci + 1], grid_b[0][ci]))
        bm.faces.new((grid_f[-1][ci + 1], grid_f[-1][ci], grid_b[-1][ci], grid_b[-1][ci + 1]))
    for ri in range(rows - 1):
        bm.faces.new((grid_f[ri][0], grid_b[ri][0], grid_b[ri + 1][0], grid_f[ri + 1][0]))
        bm.faces.new((grid_f[ri][-1], grid_f[ri + 1][-1], grid_b[ri + 1][-1], grid_b[ri][-1]))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _chain_arc(name, p0, p1, sag, links, mat, parent, link_r=0.015):
    p0v, p1v = Vector(p0), Vector(p1)
    d = p1v - p0v
    yaw = math.atan2(d.y, d.x)
    for i in range(links):
        t = (i + 0.5) / links
        pos = p0v.lerp(p1v, t)
        pos.z -= math.sin(t * math.pi) * sag
        bpy.ops.mesh.primitive_torus_add(
            major_radius=link_r * 1.45, minor_radius=link_r * 0.42,
            major_segments=14, minor_segments=8, location=pos
        )
        lk = bpy.context.active_object; lk.name = f"{name}_Lk_{i}"
        lk.rotation_euler = (math.radians(90 if i % 2 == 0 else 25), math.radians(15), yaw)
        lk.data.materials.append(mat); lk.parent = parent


def _cross_sigil(name, scale, loc, mat, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    g.scale = (scale, scale, scale)
    if parent:
        g.parent = parent
    _box(f"{name}_V", (0.045, 0.025, 0.46), (0, 0, -0.04), mat, g, bevel=0.008)
    _box(f"{name}_H", (0.28, 0.025, 0.045), (0, 0, 0.07), mat, g, bevel=0.008)
    _box(f"{name}_Core", (0.095, 0.032, 0.095), (0, 0, 0.07), mat, g, bevel=0.01, rot=(0, math.radians(45), 0))
    for sx in (-1, 1):
        _box(f"{name}_Wing_{sx}", (0.025, 0.022, 0.12), (sx * 0.07, 0, 0.07), mat, g, bevel=0.005, rot=(0, sx * 0.5, 0))
    return g


def _sun_sigil(name, r, depth, loc, mat, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent:
        g.parent = parent
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=r * 0.20, major_segments=24, minor_segments=8, location=(0, 0, 0))
    ring = bpy.context.active_object; ring.name = f"{name}_Ring"
    ring.rotation_euler = (math.radians(90), 0, 0)
    ring.scale = (1, 1, depth / max(r * 0.36, 0.004))
    ring.data.materials.append(mat); ring.parent = g
    for ri in range(8):
        ang = ri * (math.tau / 8)
        l_ray = r * (1.85 if ri == 4 else (1.25 if ri % 2 == 0 else 0.72))
        _cyl(f"{name}_Ray_{ri}", r * 0.15, 0.002, l_ray, (math.sin(ang) * (r + l_ray * 0.45), 0, math.cos(ang) * (r + l_ray * 0.45)),
             mat, g, segs=12, bevel=0, rot=(0, ang, 0), subsurf=0)
    _sphere(f"{name}_Dot", r * 0.25, (0, 0, 0), mat, scale=(1, 0.5, 1), parent=g, subsurf=0)
    return g


def _sculpted_hood(name, neck_j, cloth_m, spikes=False, spike_m=None):
    """Open front-facing arched peaked assassin/demon hood sculpted cleanly in bmesh (`zero face occlusion!`)."""
    mesh = bpy.data.meshes.new(name + "_HoodM")
    bm = bmesh.new()
    # U-arch cowl built along y from front rim (-0.34) to back (+0.44), open below eye/brow front (`z > 0.56 at front`)
    u_segs = 18  # arch around head from left cheek (-X) over crown (+Z) to right cheek (+X)
    v_rings = 8  # depth from front edge (-0.34) to back crown (+0.42)
    grid = []
    for vi in range(v_rings):
        vt = vi / (v_rings - 1)  # 0=front opening, 1=back
        y = -0.34 + vt * 0.76
        # Back closes inward cleanly into rounded back dome
        rad_scale = 1.0 - (vt ** 2.8) * 0.72
        # Pointed peak at very front-top of hood!
        peak_lift = (1.0 - vt) * 0.08
        ring = []
        for ui in range(u_segs):
            ut = ui / (u_segs - 1)
            ang = -math.pi * 0.58 + ut * (math.pi * 1.16)  # sweeps from lower-left cheek over crown to lower-right cheek
            x = math.sin(ang) * 0.455 * rad_scale
            z = 0.42 + math.cos(ang) * 0.445 * rad_scale + peak_lift * (max(0.0, math.cos(ang)) ** 2)
            # Tuck back bottom slightly lower at nape
            if vt > 0.6:
                z -= (vt - 0.6) * 0.15
            ring.append(bm.verts.new((x, y, z)))
        grid.append(ring)

    # Close back cap center vertex
    back_center = bm.verts.new((0.0, 0.44, 0.42))
    for vi in range(v_rings - 1):
        for ui in range(u_segs - 1):
            bm.faces.new((grid[vi][ui], grid[vi][ui + 1], grid[vi + 1][ui + 1], grid[vi + 1][ui]))
    for ui in range(u_segs - 1):
        bm.faces.new((grid[-1][ui], grid[-1][ui + 1], back_center))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh); bm.free()

    hood = bpy.data.objects.new(name + "_HoodCowl", mesh)
    bpy.context.collection.objects.link(hood); hood.data.materials.append(cloth_m); hood.parent = neck_j
    sol = hood.modifiers.new("Solid", "SOLIDIFY"); sol.thickness = 0.045; sol.offset = 0.5
    _smooth(hood, subsurf=1)
    # Rear hood neck drape resting over shoulders (`y=+0.34, z=0.0..0.3`)
    _draped_cape(f"{name}_HoodDrapeB", 0.54, 0.72, 0.42, 0.05, 4, (0, 0.38, 0.12), cloth_m, neck_j, rot=(math.radians(14), 0, 0))
    if spikes and spike_m:
        for sx, sz in [(-0.15, 0.88), (0.15, 0.88), (0.0, 0.94)]:
            _cyl(f"{name}_HoodSpk_{sx}", 0.035, 0.004, 0.16, (sx, -0.02, sz), spike_m, neck_j, rot=(-0.18, sx * 0.42, 0), subsurf=0)


def _add_combat_boots(name, pelvis, pants_m, boot_m, strap_m, buckle_m, thigh_straps=True, tattered_cuff=None):
    _box(f"{name}_PelvisBridge", (0.90, 0.49, 0.14), (0, 0, -0.02), pants_m, pelvis, bevel=0.04)
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.24, 0, -0.02)
        _box(f"{name}_Thigh_{side}", (0.46, 0.49, 0.46), (0, 0, -0.19), pants_m, hip, bevel=0.055)
        if thigh_straps and side == "L":
            for sz in (-0.15, -0.28):
                _box(f"{name}_ThighStrap_{sz}", (0.48, 0.51, 0.05), (0, 0, sz), strap_m, hip, bevel=0.01)
                _box(f"{name}_ThighBkl_{sz}", (0.09, 0.04, 0.065), (0, -0.258, sz), buckle_m, hip, bevel=0.006)
        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.43)
        if tattered_cuff:
            _draped_cape(f"{name}_ShinTatter_{side}", 0.50, 0.56, 0.36, 0.52, 4, (0, 0, -0.16), tattered_cuff, knee, rot=(0, 0, 0))
        else:
            _box(f"{name}_Shin_{side}", (0.47, 0.50, 0.22), (0, 0, -0.10), pants_m, knee, bevel=0.045)
        _box(f"{name}_BootShaft_{side}", (0.48, 0.51, 0.22), (0, 0, -0.28), boot_m, knee, bevel=0.04)
        _box(f"{name}_BootToe_{side}", (0.46, 0.60, 0.14), (0, -0.05, -0.40), boot_m, knee, bevel=0.06)
        _box(f"{name}_BootSole_{side}", (0.48, 0.62, 0.08), (0, -0.05, -0.475), boot_m, knee, bevel=0.025)
        if not tattered_cuff:
            _box(f"{name}_BootStrap_{side}", (0.50, 0.53, 0.045), (0, 0, -0.24), strap_m, knee, bevel=0.01)
            _box(f"{name}_BootBkl_{side}", (0.09, 0.04, 0.065), (0, -0.268, -0.24), buckle_m, knee, bevel=0.006)


# -------------------- 1. MAIN VILLAIN (HUMAN) --------------------
def build_main_villain(name="MainVillain", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("MV_Skin", "#e6bba0", roughness=0.46, sss=0.12)
    hair_m = mat_hair_strands("MV_Hair", "#1e1e26", "#0e0e14")
    cloak_m = mat_tattered_cloak("MV_Cloak", "#1b1922", "#6d22d9", glow_str=0.55)
    coat_m = mat_cotton_weave("MV_Coat", "#191820", "#111016", bump_str=0.08)
    mask_m = mat_cotton_weave("MV_Mask", "#14141a", "#0c0c10", bump_str=0.07)
    steel_m = mat_metal("MV_Steel", "#4a4f5c", roughness=0.24)
    glow_p = mat_emissive("MV_GlowPurple", "#a838ff", strength=5.8)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)

    # Coat torso + neck scarf + belt + tapered front coat tails & tapered billowing rear cape (`+10° clears legs cleanly!`)
    _box(f"{name}_CoatChest", (0.94, 0.50, 0.88), (0, 0, 0.46), coat_m, torso_j, bevel=0.055)
    _box(f"{name}_Belt", (0.98, 0.53, 0.09), (0, 0, 0.28), mask_m, torso_j, bevel=0.02)
    _box(f"{name}_Buckle", (0.14, 0.05, 0.11), (0, -0.27, 0.28), steel_m, torso_j, bevel=0.01)
    _cyl(f"{name}_Scarf", 0.30, 0.36, 0.20, (0, -0.02, 0.90), coat_m, torso_j, bevel=0.05)

    for sx in (-1, 1):
        _draped_cape(f"{name}_CoatTailF_{sx}", 0.30, 0.42, 0.78, 0.045, 4, (sx * 0.29, -0.26, -0.10), cloak_m, torso_j, rot=(math.radians(-6), 0, 0))
        _draped_cape(f"{name}_PauldronTatter_{sx}", 0.44, 0.48, 0.40, 0.44, 4, (sx * 0.68, 0, 0.72), cloak_m, torso_j, rot=(0, sx * 0.06, 0))
        _box(f"{name}_Pauldron_{sx}", (0.45, 0.48, 0.14), (sx * 0.67, 0, 0.87), steel_m, torso_j, bevel=0.045, rot=(0, sx * -0.18, 0))
        _cross_sigil(f"{name}_PaulSigil_{sx}", 0.28, (sx * 0.895, 0.0, 0.84), glow_p, torso_j, rot=(0, 0, math.radians(-90 * sx)))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.062, minor_radius=0.014, major_segments=20, minor_segments=8, location=(sx * 0.28, -0.275, 0.80))
        rg = bpy.context.active_object; rg.name = f"{name}_ChestRing_{sx}"
        rg.rotation_euler = (math.radians(80), 0, 0); rg.data.materials.append(steel_m); rg.parent = torso_j

    # Tapered billowing cape angled `+10°` BACKWARD so lower legs NEVER poke through!
    _draped_cape(f"{name}_CapeMain", 0.78, 1.30, 1.38, 0.06, 7, (0, 0.34, 0.22), cloak_m, torso_j, rot=(math.radians(11), 0, 0))
    _cross_sigil(f"{name}_BackSigil", 1.05, (0, 0.375, 0.44), glow_p, torso_j, rot=(math.radians(11), 0, 0))
    _chain_arc(f"{name}_ChestChain", (-0.26, -0.29, 0.78), (0.26, -0.29, 0.76), 0.24, 14, steel_m, torso_j, link_r=0.014)

    # Organic Peaked Cowl + Tousled Bangs + Glowing Purple Eyes + Jagged Lightning-Bolt Half Mask!
    _sculpted_hood(name, neck_j, coat_m)
    _sphere(f"{name}_HairDome", 0.375, (0, 0.01, 0.54), hair_m, scale=(1.03, 1.05, 0.72), parent=neck_j, subsurf=2)
    for i, pts in enumerate([
        [(0.0, -0.28, 0.64, 0.115), (-0.18, -0.37, 0.50, 0.098), (-0.30, -0.32, 0.38, 0.035)],
        [(0.0, -0.28, 0.64, 0.115), (0.18, -0.37, 0.50, 0.098), (0.30, -0.32, 0.38, 0.035)],
        [(0.02, -0.30, 0.60, 0.075), (0.04, -0.38, 0.45, 0.055), (0.00, -0.37, 0.34, 0.018)],
    ]):
        _curved_spike(f"{name}_Bang_{i}", pts, hair_m, neck_j)

    _cyl(f"{name}_MaskCyl", 0.365, 0.365, 0.27, (0, -0.01, 0.20), mask_m, neck_j, segs=48, bevel=0.035, subsurf=1)
    # Sharp zig-zag glowing purple lightning crack across viewer-right mask cheek (`+X`)!
    _curved_spike(f"{name}_CrackL", [
        (0.06, -0.362, 0.17, 0.006),
        (0.13, -0.352, 0.23, 0.009),
        (0.10, -0.356, 0.26, 0.008),
        (0.20, -0.326, 0.31, 0.010),
        (0.26, -0.285, 0.27, 0.007),
        (0.32, -0.220, 0.32, 0.005),
    ], glow_p, neck_j)
    for sx in (-1, 1):
        _box(f"{name}_EyeGlow_{sx}", (0.115, 0.032, 0.042), (sx * 0.125, -0.345, 0.36), glow_p, neck_j, bevel=0.014, rot=(0, sx * -0.14, 0))
        _box(f"{name}_Brow_{sx}", (0.13, 0.038, 0.028), (sx * 0.125, -0.352, 0.415), hair_m, neck_j, bevel=0.008, rot=(0, sx * -0.18, 0))

    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j; sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), coat_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh; elb.location = (0, 0, -0.39)
        _box(f"{name}_LoArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), coat_m, elb, bevel=0.045)
        _box(f"{name}_Cuff_{side}", (0.41, 0.43, 0.15), (0, 0, -0.255), cloak_m, elb, bevel=0.035)
        hj = bpy.data.objects.new(f"{name}_Hand_{side}", None); bpy.context.collection.objects.link(hj); hj.parent = elb; hj.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.30, 0.32, 0.18), (0, 0, -0.055), skin_m, hj, bevel=0.055)

    _add_combat_boots(name, pelvis, mask_m, coat_m, mask_m, steel_m, thigh_straps=True)
    return root


# -------------------- 2. VILLAIN 2 (DARK CRIMSON PRINCE) --------------------
def build_villain_2(name="Villain2", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("V2_Skin", "#edd0ba", roughness=0.44, sss=0.12)
    hair_m = mat_hair_strands("V2_Hair", "#dce0e8", "#9ca4b2")
    coat_m = mat_cotton_weave("V2_Coat", "#15161b", "#0d0e12", bump_str=0.06)
    cape_m = mat_crimson_damask("V2_Cape")
    gold_m = mat_metal("V2_Gold", "#cda664", roughness=0.22, metallic=0.90)
    steel_m = mat_metal("V2_Steel", "#2c3038", roughness=0.26, metallic=0.90)
    ruby_m = mat_emissive("V2_Ruby", "#d40e1a", strength=2.6)
    eye_red = mat_emissive("V2_EyeRed", "#ff161a", strength=5.0)
    scar_m = mat_emissive("V2_Scar", "#b81018", strength=1.5)
    black_m = mat_solid("V2_Blk", "#101115", roughness=0.45)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)

    # Royal Gold-Trimmed Coat + High Stand Collar + Crimson Shoulder Sash & Flowing Damask Cape (+11°)!
    _box(f"{name}_Coat", (0.94, 0.50, 0.90), (0, 0, 0.46), coat_m, torso_j, bevel=0.05)
    _box(f"{name}_Belt", (0.98, 0.53, 0.085), (0, 0, 0.28), coat_m, torso_j, bevel=0.02)
    _box(f"{name}_Buckle", (0.14, 0.05, 0.105), (0, -0.27, 0.28), gold_m, torso_j, bevel=0.01)
    _box(f"{name}_HiCollarB", (0.78, 0.12, 0.24), (0, 0.26, 0.99), coat_m, torso_j, bevel=0.02)
    _box(f"{name}_HiCollarGoldB", (0.80, 0.13, 0.03), (0, 0.265, 1.10), gold_m, torso_j, bevel=0.008)
    # Draped crimson damask collar fold wrapping across chest toward ruby brooch!
    _curved_spike(f"{name}_CrimsonSash", [(-0.34, -0.22, 0.90, 0.09), (0.0, -0.27, 0.84, 0.095), (0.36, -0.24, 0.88, 0.09)], cape_m, torso_j)
    for sx in (-1, 1):
        _box(f"{name}_HiCollarS_{sx}", (0.12, 0.54, 0.24), (sx * 0.36, 0.01, 0.99), coat_m, torso_j, bevel=0.02)
        _box(f"{name}_Pauldron_{sx}", (0.46, 0.50, 0.12), (sx * 0.67, 0, 0.88), coat_m, torso_j, bevel=0.04, rot=(0, sx * -0.18, 0))
        _box(f"{name}_PaulGold_{sx}", (0.48, 0.52, 0.035), (sx * 0.67, 0, 0.93), gold_m, torso_j, bevel=0.01, rot=(0, sx * -0.18, 0))
        _draped_cape(f"{name}_CoatSkirtF_{sx}", 0.28, 0.40, 0.72, 0.045, 3, (sx * 0.29, -0.26, -0.06), coat_m, torso_j, rot=(math.radians(-6), 0, 0))
        _box(f"{name}_LapelG_{sx}", (0.035, 0.03, 0.76), (sx * 0.14, -0.262, 0.56), gold_m, torso_j, bevel=0.005)

    # Flowing Tapered Crimson Damask Cape (`+11° backward tilt clears legs completely!`) + Large Gold Cross!
    _draped_cape(f"{name}_CrimsonCape", 0.78, 1.32, 1.40, 0.06, 7, (0.05, 0.34, 0.22), cape_m, torso_j, rot=(math.radians(11), 0, 0))
    _cross_sigil(f"{name}_BackCross", 1.15, (0.05, 0.375, 0.42), gold_m, torso_j, rot=(math.radians(11), 0, 0))
    _box(f"{name}_BroochGold", (0.14, 0.05, 0.14), (0.36, -0.26, 0.84), gold_m, torso_j, bevel=0.02, rot=(0, math.radians(45), 0))
    _sphere(f"{name}_BroochRuby", 0.048, (0.36, -0.285, 0.84), ruby_m, scale=(0.8, 0.5, 1.1), parent=torso_j, subsurf=0)
    _chain_arc(f"{name}_GoldChain1", (-0.28, -0.27, 0.84), (0.34, -0.27, 0.84), 0.16, 14, gold_m, torso_j, link_r=0.012)
    _chain_arc(f"{name}_GoldChain2", (-0.24, -0.27, 0.80), (0.34, -0.27, 0.82), 0.24, 15, gold_m, torso_j, link_r=0.011)

    # Spiky Tousled Snow-Silver Hair + Dark Spiky Crown + Cross Earring!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.01, 0.55), hair_m, scale=(1.03, 1.06, 0.72), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.368, (0, 0.12, 0.40), hair_m, scale=(1.03, 0.90, 0.94), parent=neck_j, subsurf=2)
    for i, pts in enumerate([
        [(0.0, -0.28, 0.65, 0.122), (-0.20, -0.36, 0.54, 0.105), (-0.36, -0.24, 0.44, 0.046)],
        [(0.0, -0.28, 0.65, 0.122), (0.20, -0.36, 0.54, 0.105), (0.36, -0.24, 0.44, 0.046)],
        [(-0.24, -0.02, 0.70, 0.120), (-0.39, 0.04, 0.62, 0.100), (-0.42, 0.18, 0.50, 0.042)],
        [(0.24, -0.02, 0.70, 0.120), (0.39, 0.04, 0.62, 0.100), (0.42, 0.18, 0.50, 0.042)],
        [(-0.18, 0.22, 0.56, 0.122), (-0.27, 0.38, 0.44, 0.105), (-0.27, 0.36, 0.24, 0.045)],
        [(0.00, 0.25, 0.58, 0.130), (0.02, 0.41, 0.45, 0.110), (0.00, 0.38, 0.24, 0.045)],
        [(0.18, 0.22, 0.56, 0.122), (0.27, 0.38, 0.44, 0.105), (0.27, 0.36, 0.24, 0.045)],
    ]):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    _cyl(f"{name}_CrownBand", 0.31, 0.34, 0.10, (0, 0.0, 0.80), steel_m, neck_j, bevel=0.015, subsurf=0)
    for ci in range(6):
        ang = ci * (math.tau / 6)
        _cyl(f"{name}_CrnSpk_{ci}", 0.055, 0.005, 0.20 if ci == 0 else 0.14,
             (math.sin(ang) * 0.31, -math.cos(ang) * 0.31, 0.90 + (0.02 if ci == 0 else 0)), steel_m, neck_j, segs=6, bevel=0, subsurf=0)
    _sphere(f"{name}_CrownGem", 0.036, (0, -0.345, 0.84), ruby_m, scale=(0.8, 0.6, 1.2), parent=neck_j, subsurf=0)
    _cross_sigil(f"{name}_CrossEar", 0.18, (0.37, -0.02, 0.22), gold_m, neck_j, rot=(0, 0, math.radians(-90)))

    # Intense Crimson Eyes + Under-Eye Cheek Cross Scar + Serious Mouth
    for sx in (-1, 1):
        _box(f"{name}_Sclera_{sx}", (0.125, 0.030, 0.055), (sx * 0.125, -0.335, 0.345), black_m, neck_j, bevel=0.012)
        _sphere(f"{name}_IrisR_{sx}", 0.036, (sx * 0.125, -0.342, 0.345), eye_red, scale=(0.95, 0.45, 1.05), parent=neck_j, subsurf=0)
        _box(f"{name}_Brow_{sx}", (0.13, 0.035, 0.028), (sx * 0.125, -0.345, 0.405), hair_m, neck_j, bevel=0.008, rot=(0, sx * -0.14, 0))
    _box(f"{name}_ScarV", (0.012, 0.015, 0.09), (-0.125, -0.355, 0.245), scar_m, neck_j, bevel=0.003)
    _box(f"{name}_ScarH", (0.048, 0.015, 0.012), (-0.125, -0.355, 0.262), scar_m, neck_j, bevel=0.003)
    _box(f"{name}_Mouth", (0.095, 0.02, 0.016), (0, -0.350, 0.210), black_m, neck_j, bevel=0.005)

    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None); bpy.context.collection.objects.link(sh); sh.parent = torso_j; sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), coat_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None); bpy.context.collection.objects.link(elb); elb.parent = sh; elb.location = (0, 0, -0.39)
        _box(f"{name}_LoArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), coat_m, elb, bevel=0.045)
        _box(f"{name}_Cuff_{side}", (0.41, 0.43, 0.15), (0, 0, -0.255), coat_m, elb, bevel=0.035)
        _box(f"{name}_CuffGold_{side}", (0.42, 0.44, 0.025), (0, 0, -0.19), gold_m, elb, bevel=0.006)
        hj = bpy.data.objects.new(f"{name}_Hand_{side}", None); bpy.context.collection.objects.link(hj); hj.parent = elb; hj.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.30, 0.32, 0.18), (0, 0, -0.055), black_m, hj, bevel=0.055)

    _add_combat_boots(name, pelvis, coat_m, coat_m, coat_m, gold_m, thigh_straps=True)
    return root


# -------------------- 3. VILLAIN 3 (THE MASKED CULTIST) --------------------
def build_villain_3(name="Villain3", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("V3_Skin", "#1d1a20", roughness=0.55)
    hair_m = mat_hair_strands("V3_Hair", "#2c242c", "#161117")
    robe_m = mat_cotton_weave("V3_Robe", "#19171e", "#100f14", bump_str=0.08)
    scarf_m = mat_cotton_weave("V3_CrimsonScarf", "#6d1420", "#4a0c15", bump_str=0.09)
    mask_m = mat_solid("V3_BoneMask", "#ded5c4", roughness=0.52)
    steel_m = mat_metal("V3_Steel", "#464954", roughness=0.30)
    rune_m = mat_emissive("V3_RuneGold", "#dcc496", strength=2.4)
    red_glow = mat_emissive("V3_RedSigil", "#d91620", strength=4.2)
    black_m = mat_solid("V3_Void", "#09090d", roughness=0.5)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)

    _box(f"{name}_Robe", (0.94, 0.50, 0.88), (0, 0, 0.46), robe_m, torso_j, bevel=0.055)
    _cyl(f"{name}_NeckScarf", 0.34, 0.42, 0.24, (0, 0, 0.90), scarf_m, torso_j, bevel=0.06)
    _draped_cape(f"{name}_ScarfTailB", 0.22, 0.34, 0.92, 0.04, 4, (-0.33, 0.35, 0.44), scarf_m, torso_j, rot=(math.radians(11), 0, 0))
    _cyl(f"{name}_RopeBelt", 0.38, 0.38, 0.09, (0, 0, 0.28), scarf_m, torso_j, bevel=0.025, subsurf=1)
    _box(f"{name}_BeltBkl", (0.14, 0.05, 0.10), (0, -0.27, 0.32), steel_m, torso_j, bevel=0.01)

    for sx in (-1, 1):
        _draped_cape(f"{name}_RobeFront_{sx}", 0.28, 0.40, 0.78, 0.045, 4, (sx * 0.29, -0.26, -0.06), robe_m, torso_j, rot=(math.radians(-6), 0, 0))
        _box(f"{name}_RuneTrimV_{sx}", (0.04, 0.025, 0.72), (sx * 0.13, -0.275, 0.48), rune_m, torso_j, bevel=0.005)
        for pzi, pw in enumerate([(0.88, 0.46), (0.80, 0.42)]):
            _box(f"{name}_Paul_{sx}_{pzi}", (pw[1], 0.48, 0.09), (sx * 0.67, 0, pw[0]), steel_m, torso_j, bevel=0.03, rot=(0, sx * -0.18, 0))

    # Tapered Back Cloak (`+11°`) + Crisp Bone-Ivory Sun Circle Emblem + Back Scarf Talisman!
    _draped_cape(f"{name}_BackCloak", 0.78, 1.28, 1.36, 0.06, 7, (0, 0.34, 0.22), robe_m, torso_j, rot=(math.radians(11), 0, 0))
    _sun_sigil(f"{name}_BackSun", 0.20, 0.025, (0.0, 0.375, 0.46), mask_m, torso_j, rot=(math.radians(11), 0, 0))
    _chain_arc(f"{name}_BackChain", (-0.34, 0.32, 0.80), (0.34, 0.37, 0.48), 0.14, 13, steel_m, torso_j, link_r=0.013)

    # 2 Front Hanging Ofuda Talismans CLEARLY in front of robes (`y = -0.31`) + 1 Back Talisman (`y = +0.43`)!
    for tx, ty, tz in [(-0.24, -0.31, 0.02), (0.12, -0.31, -0.10), (-0.22, 0.43, 0.12)]:
        _box(f"{name}_Talisman_{tx}_{tz}", (0.13, 0.018, 0.28), (tx, ty, tz), mask_m, torso_j, bevel=0.004)
        _sun_sigil(f"{name}_TalSig_{tx}_{tz}", 0.032, 0.008, (tx, ty + (-0.012 if ty < 0 else 0.012), tz + 0.02), red_glow, torso_j)

    # Wild Charcoal-Purple Hair + Bone-Ivory Kabuki Mask w/ Forehead Sun Sigil & Talisman Earring!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.06, 0.72), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.368, (0, 0.12, 0.40), hair_m, scale=(1.04, 0.90, 0.94), parent=neck_j, subsurf=2)
    for i, pts in enumerate([
        [(-0.04, -0.26, 0.68, 0.122), (-0.25, -0.35, 0.60, 0.108), (-0.44, -0.20, 0.52, 0.048)],
        [(0.04, -0.26, 0.68, 0.122), (0.25, -0.35, 0.60, 0.108), (0.44, -0.20, 0.52, 0.048)],
        [(-0.24, 0.02, 0.72, 0.125), (-0.44, 0.08, 0.66, 0.105), (-0.46, 0.24, 0.54, 0.045)],
        [(0.24, 0.02, 0.72, 0.125), (0.44, 0.08, 0.66, 0.105), (0.46, 0.24, 0.54, 0.045)],
        [(-0.20, 0.22, 0.56, 0.122), (-0.29, 0.39, 0.44, 0.105), (-0.29, 0.37, 0.22, 0.045)],
        [(0.00, 0.25, 0.58, 0.130), (0.02, 0.42, 0.46, 0.112), (0.00, 0.39, 0.22, 0.048)],
        [(0.20, 0.22, 0.56, 0.122), (0.29, 0.39, 0.44, 0.105), (0.29, 0.37, 0.22, 0.045)],
    ]):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    _cyl(f"{name}_MaskBase", 0.368, 0.368, 0.52, (0, -0.02, 0.34), mask_m, neck_j, segs=48, bevel=0.05, subsurf=1)
    _sun_sigil(f"{name}_MaskSun", 0.065, 0.014, (0, -0.388, 0.49), red_glow, neck_j)
    for sx in (-1, 1):
        _box(f"{name}_MaskEyeHole_{sx}", (0.125, 0.035, 0.065), (sx * 0.13, -0.368, 0.35), black_m, neck_j, bevel=0.018, rot=(0, sx * -0.18, 0))
        _sphere(f"{name}_MaskRedEye_{sx}", 0.028, (sx * 0.13, -0.382, 0.35), red_glow, scale=(1.1, 0.4, 0.7), parent=neck_j, subsurf=0)
        for dx in (0.09, 0.18):
            _box(f"{name}_MaskSlit_{sx}_{dx}", (0.014, 0.02, 0.22), (sx * dx, -0.372, 0.21), black_m, neck_j, bevel=0.003)
    _box(f"{name}_EarTal", (0.015, 0.075, 0.16), (0.375, -0.02, 0.18), mask_m, neck_j, bevel=0.004)
    _sun_sigil(f"{name}_EarSig", 0.022, 0.008, (0.385, -0.02, 0.19), red_glow, neck_j, rot=(0, 0, math.radians(-90)))

    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None); bpy.context.collection.objects.link(sh); sh.parent = torso_j; sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), robe_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None); bpy.context.collection.objects.link(elb); elb.parent = sh; elb.location = (0, 0, -0.39)
        _box(f"{name}_LoArm_{side}", (0.40, 0.42, 0.28), (0, 0, -0.13), robe_m, elb, bevel=0.045)
        _box(f"{name}_SleeveRune_{side}", (0.42, 0.44, 0.025), (0, 0, -0.22), rune_m, elb, bevel=0.005)
        hj = bpy.data.objects.new(f"{name}_Hand_{side}", None); bpy.context.collection.objects.link(hj); hj.parent = elb; hj.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.30, 0.32, 0.18), (0, 0, -0.055), black_m, hj, bevel=0.055)

    _add_combat_boots(name, pelvis, robe_m, black_m, robe_m, steel_m, thigh_straps=False, tattered_cuff=robe_m)
    return root


# -------------------- 4. MONSTER 1 (ABYSSAL RIB-CAGE CREATURE) --------------------
def build_monster_1(name="Monster1", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_magma_skin("M1_Skin")
    rag_m = mat_cotton_weave("M1_Rags", "#242128", "#18151b", bump_str=0.14)
    bone_m = mat_solid("M1_Bone", "#d8cebf", roughness=0.52)
    red_core = mat_emissive("M1_RedCore", "#ff1408", strength=6.8)
    steel_m = mat_metal("M1_Iron", "#555a66", roughness=0.35, metallic=0.88)
    void_m = mat_solid("M1_Void", "#060508", roughness=0.72)

    # IMPORTANT: Use void_m for head so zero glowing TV-frame rectangle appears around Monster's face!
    root, pelvis, torso_j, neck_j = _base_rig(name, void_m, scale=1.08, loc=loc, yaw_deg=yaw_deg)

    _box(f"{name}_TorsoCore", (0.98, 0.54, 0.90), (0, 0, 0.46), skin_m, torso_j, bevel=0.07)
    _box(f"{name}_RedSlit", (0.075, 0.04, 0.46), (0, -0.27, 0.56), red_core, torso_j, bevel=0.02)
    for rz, rw in [(0.70, 0.64), (0.58, 0.60), (0.46, 0.54), (0.34, 0.46)]:
        for sx in (-1, 1):
            _curved_spike(f"{name}_Rib_{sx}_{rz}", [
                (sx * 0.06, -0.28, rz, 0.026),
                (sx * (rw * 0.35), -0.295, rz + 0.02, 0.032),
                (sx * (rw * 0.52), -0.18, rz - 0.03, 0.024),
            ], bone_m, torso_j)

    # Tapered tattered mantle (+11° clearing legs!) + Curved Bone Shoulder & Spine Spikes!
    _draped_cape(f"{name}_MantleBack", 0.78, 1.24, 1.28, 0.06, 6, (0, 0.33, 0.25), rag_m, torso_j, rot=(math.radians(11), 0, 0))
    _draped_cape(f"{name}_WaistRagsF", 0.68, 0.86, 0.68, 0.05, 5, (0, -0.275, -0.08), rag_m, torso_j, rot=(math.radians(-6), 0, 0))
    _box(f"{name}_RagBelt", (1.02, 0.56, 0.11), (0, 0, 0.22), rag_m, torso_j, bevel=0.03)
    for sx in (-1, 1):
        _draped_cape(f"{name}_ShRag_{sx}", 0.44, 0.50, 0.38, 0.44, 4, (sx * 0.68, 0, 0.74), rag_m, torso_j, rot=(0, sx * 0.06, 0))
        _curved_spike(f"{name}_ShSpk1_{sx}", [(sx * 0.50, 0.02, 0.88, 0.058), (sx * 0.56, 0.06, 1.06, 0.036), (sx * 0.62, 0.12, 1.20, 0.005)], bone_m, torso_j)
        _curved_spike(f"{name}_ShSpk2_{sx}", [(sx * 0.60, 0.08, 0.85, 0.044), (sx * 0.70, 0.14, 1.00, 0.028), (sx * 0.78, 0.20, 1.12, 0.005)], bone_m, torso_j)
    for bx, bz, tip_y in [(-0.12, 0.86, 0.58), (0.12, 0.86, 0.58), (-0.09, 0.64, 0.62), (0.09, 0.64, 0.62), (0.0, 0.42, 0.60)]:
        _curved_spike(f"{name}_SpnSpk_{bx}_{bz}", [(bx, 0.30, bz, 0.062), (bx * 1.1, tip_y * 0.82, bz + 0.16, 0.038), (bx * 1.2, tip_y, bz + 0.30, 0.005)], bone_m, torso_j)

    # Dramatic arched peaked cowl + Pitch-Black Void Face (`extended forward slightly so teeth & eyes shine inside dark cowl!`)
    _sculpted_hood(name, neck_j, rag_m, spikes=True, spike_m=bone_m)
    _box(f"{name}_VoidBackdrop", (0.64, 0.12, 0.62), (0, -0.28, 0.34), void_m, neck_j, bevel=0.04)
    for sx in (-1, 1):
        _box(f"{name}_RedEye_{sx}", (0.125, 0.035, 0.052), (sx * 0.14, -0.355, 0.49), red_core, neck_j, bevel=0.018, rot=(0, sx * -0.26, 0))
    # 7 Upper Curved Fangs (`big terrifying jagged row`) + 6 Interlocking Lower Fangs pointing UP!
    for fi in range(7):
        fx = (-0.21 + fi * 0.07)
        h_f = 0.19 if fi in (0, 2, 4, 6) else 0.14
        _curved_spike(f"{name}_UpFang_{fi}", [(fx, -0.34, 0.38, 0.026), (fx, -0.38, 0.38 - h_f * 0.5, 0.017), (fx, -0.35, 0.38 - h_f, 0.002)], bone_m, neck_j)
    for fi in range(6):
        fx = (-0.175 + fi * 0.07)
        h_f = 0.15 if fi in (1, 3, 4) else 0.11
        _curved_spike(f"{name}_LoFang_{fi}", [(fx, -0.34, 0.12, 0.023), (fx, -0.37, 0.12 + h_f * 0.5, 0.015), (fx, -0.345, 0.12 + h_f, 0.002)], bone_m, neck_j)

    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None); bpy.context.collection.objects.link(sh); sh.parent = torso_j; sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpArm_{side}", (0.42, 0.44, 0.46), (0, 0, -0.18), skin_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None); bpy.context.collection.objects.link(elb); elb.parent = sh; elb.location = (0, 0, -0.39)
        _box(f"{name}_LoArm_{side}", (0.41, 0.43, 0.36), (0, 0, -0.16), skin_m, elb, bevel=0.045)
        _draped_cape(f"{name}_ArmRag_{side}", 0.44, 0.48, 0.24, 0.46, 3, (0, 0, -0.26), rag_m, elb, rot=(0, 0, 0))
        if side == "L":
            for cz in (-0.08, -0.17):
                bpy.ops.mesh.primitive_torus_add(major_radius=0.27, minor_radius=0.022, major_segments=24, minor_segments=10, location=(0, 0, cz))
                ch = bpy.context.active_object; ch.name = f"{name}_ArmChain_{cz}"
                ch.data.materials.append(steel_m); ch.parent = elb
        hj = bpy.data.objects.new(f"{name}_Hand_{side}", None); bpy.context.collection.objects.link(hj); hj.parent = elb; hj.location = (0, 0, -0.37)
        _box(f"{name}_HandBox_{side}", (0.34, 0.36, 0.20), (0, 0, -0.06), void_m, hj, bevel=0.055)
        # 3 Huge Ivory Bone Talons curving menacingly forward & inward!
        for ci, cy in enumerate((-0.11, 0.0, 0.11)):
            _curved_spike(f"{name}_Claw_{side}_{ci}", [
                (0.0, cy, -0.10, 0.042),
                (sx * 0.02, cy - 0.08, -0.24, 0.032),
                (sx * -0.08, cy - 0.16, -0.38, 0.005),
            ], bone_m, hj)

    _add_combat_boots(name, pelvis, skin_m, void_m, rag_m, steel_m, thigh_straps=False, tattered_cuff=rag_m)
    return root


def _render_villain(fn_build, out_dir, slug):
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
    scene.render.resolution_x = 1600; scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("DarkVillainW")
    scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#23202d"); bg.inputs["Strength"].default_value = 0.55

    key = bpy.data.lights.new("Key", "AREA")
    key.energy = 620.0; key.size = 5.0; key.color = (1.0, 0.96, 0.94)
    ko = bpy.data.objects.new("Key", key); bpy.context.collection.objects.link(ko)
    ko.location = (-3.6, -5.5, 4.4)
    ko.rotation_euler = (Vector((0, 0, 1.1)) - ko.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 460.0; rim.size = 4.2; rim.color = (0.85, 0.88, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (2.6, 4.4, 3.6)
    ro.rotation_euler = (Vector((0, 0, 1.2)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("Floor", (20, 12, 0.2), (0, 0, -0.1), mat_solid("BgFloor", "#23202c", roughness=0.72), bevel=0)
    _box("BackWall", (20, 0.2, 12), (0, 4.5, 5.5), mat_solid("BgWall", "#23202c", roughness=0.85), bevel=0)

    fn_build(f"{slug}_Front", loc=(-1.90, 0, 0), yaw_deg=0)
    fn_build(f"{slug}_Left",  loc=(0.0,   0, 0), yaw_deg=-90)
    fn_build(f"{slug}_Back",  loc=(1.90,  0, 0), yaw_deg=180)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f"{slug}_turnaround.blend"))

    cam_d = bpy.data.cameras.new("Cam"); cam_d.lens = 42
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam); scene.camera = cam
    cam.location = (0, -8.1, 1.30)
    cam.rotation_euler = (Vector((0, 0, 1.22)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{slug}_turnaround.png")
    bpy.ops.render.render(write_still=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn_build(slug, loc=(0, 0, 0), yaw_deg=0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f"{slug}.blend"))


if __name__ == "__main__":
    targets = [
        (build_main_villain, os.path.join(VIL_DIR, "Main Villain"), "main_villain"),
        (build_villain_2, os.path.join(VIL_DIR, "Villain 2"), "villain_2"),
        (build_villain_3, os.path.join(VIL_DIR, "Villain 3"), "villain_3"),
        (build_monster_1, os.path.join(VIL_DIR, "Monster 1"), "monster_1"),
    ]
    for fn, d, slug in targets:
        _render_villain(fn, d, slug)
        print("FINISHED:", slug)
