"""Builds Friend 1, Friend 2, Friend 3, and Friend 4 in Blender 5.3+ Cycles matching all 4 Friends sketches:
- Friend 1 (`Friends/Friend 1/friend_1.blend`): sandy-blonde swept hair, brown eyes, brown/cream varsity jacket w/ 'R' patch & cream hoodie, silver dog-tag, dark cargo pants, charcoal backpack, brown/white sneakers.
- Friend 2 (`Friends/Friend 2/friend_2.blend`): jet-black tousled anime hair, blue eyes, silver hoop earring, silver chain, faded indigo denim jacket over black hoodie, black cargo pants, black backpack, black/white sneakers.
- Friend 3 (`Friends/Friend 3/friend_3.blend`): backwards cream/green star cap over curly brown hair, green eyes, black headphones, dog-tag, olive/cream plaid flannel over white tee, black wristwatch, dark cargo pants, olive/cream sneakers.
- Friend 4 (`Friends/Friend 4/friend_4.blend`): high messy bun + long wavy brown hair w/ star clip, violet eyes, silver hoops & star necklace, cream star headphones, cropped black twin-stripe jacket w/ 'A' patch over cream hoodie, cream star backpack, grey cargo pants.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
FR_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Friends"
for p in (MC_DIR, FAM_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    _hex, mat_solid, mat_cyl_rib_knit, mat_cotton_weave, mat_hair_strands,
    _smooth, _box, _cyl, _sphere, _curved_spike
)
from build_family import (
    mat_gradient_iris, _star_mesh, _hollow_star_mesh, _add_face,
    _base_rig, _add_arms, _add_cargo_pants_shoes, _render_char
)


def mat_denim_washed(name="DenimWashed", col_dark="#263447", col_fade="#3b4f6a"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Sheen Weight"].default_value = 0.22

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.0, 1.0)

    twill = nt.nodes.new("ShaderNodeTexWave")
    twill.wave_type = "BANDS"; twill.bands_direction = "DIAGONAL"
    twill.inputs["Scale"].default_value = 72.0; twill.inputs["Distortion"].default_value = 0.6

    wash = nt.nodes.new("ShaderNodeTexNoise")
    wash.inputs["Scale"].default_value = 2.2; wash.inputs["Detail"].default_value = 3.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.28; ramp.color_ramp.elements[0].color = _hex(col_dark)
    ramp.color_ramp.elements[1].position = 0.78; ramp.color_ramp.elements[1].color = _hex(col_fade)

    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.14

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.09

    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], twill.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wash.inputs["Vector"])
    nt.links.new(wash.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix.inputs["A"])
    nt.links.new(twill.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(twill.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_plaid_flannel(name="PlaidFlannel", col_dark="#2e3e2a", col_mid="#586a4f", col_cream="#ded7c3"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.88
    bsdf.inputs["Sheen Weight"].default_value = 0.35

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.8, 1.8, 1.8)

    # Orthogonal square plaid on ALL faces: vertical lines driven by (X + Y), horizontal by Z!
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")

    wx = nt.nodes.new("ShaderNodeTexWave"); wx.wave_type = "BANDS"; wx.bands_direction = "X"; wx.wave_profile = "SAW"
    wx.inputs["Scale"].default_value = 3.6; wx.inputs["Distortion"].default_value = 0.0
    wz = nt.nodes.new("ShaderNodeTexWave"); wz.wave_type = "BANDS"; wz.bands_direction = "Z"; wz.wave_profile = "SAW"
    wz.inputs["Scale"].default_value = 3.6; wz.inputs["Distortion"].default_value = 0.0

    ramp_x = nt.nodes.new("ShaderNodeValToRGB")
    ramp_x.color_ramp.interpolation = "CONSTANT"
    ramp_x.color_ramp.elements[0].position = 0.0; ramp_x.color_ramp.elements[0].color = _hex(col_dark)
    e1 = ramp_x.color_ramp.elements.new(0.40); e1.color = _hex(col_mid)
    e2 = ramp_x.color_ramp.elements.new(0.74); e2.color = _hex(col_cream)

    ramp_z = nt.nodes.new("ShaderNodeValToRGB")
    ramp_z.color_ramp.interpolation = "CONSTANT"
    ramp_z.color_ramp.elements[0].position = 0.0; ramp_z.color_ramp.elements[0].color = _hex(col_dark)
    f1 = ramp_z.color_ramp.elements.new(0.40); f1.color = _hex(col_mid)
    f2 = ramp_z.color_ramp.elements.new(0.74); f2.color = _hex(col_cream)

    mix_p = nt.nodes.new("ShaderNodeMix"); mix_p.data_type = "RGBA"; mix_p.blend_type = "MIX"
    mix_p.inputs["Factor"].default_value = 0.5

    weave = nt.nodes.new("ShaderNodeTexNoise"); weave.inputs["Scale"].default_value = 180.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08

    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Z"])
    nt.links.new(comb.outputs["Vector"], wx.inputs["Vector"])
    nt.links.new(comb.outputs["Vector"], wz.inputs["Vector"])
    nt.links.new(wx.outputs["Fac"], ramp_x.inputs["Fac"])
    nt.links.new(wz.outputs["Fac"], ramp_z.inputs["Fac"])
    nt.links.new(ramp_x.outputs["Color"], mix_p.inputs["A"])
    nt.links.new(ramp_z.outputs["Color"], mix_p.inputs["B"])
    nt.links.new(mix_p.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mp.outputs["Vector"], weave.inputs["Vector"])
    nt.links.new(weave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _letter_patch(name, letter, loc, mat, parent, size=0.18):
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = letter
    fd.size = size
    fd.extrude = 0.014
    fd.bevel_depth = 0.004
    fd.align_x = "CENTER"
    fd.align_y = "CENTER"
    ob = bpy.data.objects.new(name, fd)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (math.radians(90), 0, 0)
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def _add_backpack(name, torso_j, pack_m, buckle_m, style="twin_buckle", emblem_mat=None, y_shift=0.0, strap_x=0.31):
    for sx in (-1, 1):
        _box(f"{name}_PackStrapF_{sx}", (0.10, 0.05, 0.72), (sx * strap_x, -0.255, 0.58), pack_m, torso_j, bevel=0.015)
        _box(f"{name}_PackStrapT_{sx}", (0.11, 0.54 + y_shift, 0.05), (sx * strap_x, 0.01 + y_shift * 0.5, 0.94), pack_m, torso_j, bevel=0.015)
    _box(f"{name}_Backpack", (0.64, 0.34, 0.68), (0, 0.38 + y_shift, 0.48), pack_m, torso_j, bevel=0.08)
    _box(f"{name}_PackHandle", (0.18, 0.04, 0.09), (0, 0.36 + y_shift, 0.84), pack_m, torso_j, bevel=0.015)
    if style == "twin_buckle":
        _box(f"{name}_PackFlap", (0.65, 0.20, 0.24), (0, 0.47 + y_shift, 0.66), pack_m, torso_j, bevel=0.05)
        for sx in (-1, 1):
            _box(f"{name}_BkStrap_{sx}", (0.06, 0.04, 0.28), (sx * 0.16, 0.565 + y_shift, 0.54), pack_m, torso_j, bevel=0.01)
            _box(f"{name}_BkBuckle_{sx}", (0.085, 0.048, 0.065), (sx * 0.16, 0.57 + y_shift, 0.44), buckle_m, torso_j, bevel=0.008)
    else:
        _box(f"{name}_ZipPkt", (0.46, 0.12, 0.28), (0, 0.51 + y_shift, 0.34), pack_m, torso_j, bevel=0.04)
        if emblem_mat:
            _hollow_star_mesh(f"{name}_PackStar", 0.075, 0.036, 0.014, (0, 0.575 + y_shift, 0.33), emblem_mat, torso_j)


def _add_dual_sneakers(name, pelvis, pants_m, upper_m, vamp_m, sole_m, pockets=True):
    # Waist pelvis bridge eliminating any torso-to-hip gap!
    _box(f"{name}_PelvisBridge", (0.90, 0.49, 0.14), (0, 0, -0.02), pants_m, pelvis, bevel=0.04)
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.24, 0, -0.02)
        _box(f"{name}_Thigh_{side}", (0.46, 0.49, 0.46), (0, 0, -0.19), pants_m, hip, bevel=0.055)
        if pockets:
            _box(f"{name}_CargoPkt_{side}", (0.08, 0.24, 0.25), (sx * 0.23, 0.0, -0.26), pants_m, hip, bevel=0.02)
            _box(f"{name}_CargoFlap_{side}", (0.095, 0.25, 0.07), (sx * 0.235, 0.0, -0.16), pants_m, hip, bevel=0.015)
        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.43)
        _box(f"{name}_Shin_{side}", (0.47, 0.50, 0.32), (0, 0, -0.15), pants_m, knee, bevel=0.05)
        _box(f"{name}_PantCuff_{side}", (0.49, 0.52, 0.09), (0, 0, -0.29), pants_m, knee, bevel=0.025)
        _box(f"{name}_ShoeBody_{side}", (0.44, 0.56, 0.14), (0, -0.04, -0.39), upper_m, knee, bevel=0.055)
        _box(f"{name}_ShoeVamp_{side}", (0.37, 0.24, 0.115), (0, -0.22, -0.395), vamp_m, knee, bevel=0.045)
        _box(f"{name}_ShoeSole_{side}", (0.46, 0.58, 0.085), (0, -0.04, -0.47), sole_m, knee, bevel=0.03)
        for li in range(2):
            _box(f"{name}_Lace_{side}_{li}", (0.24, 0.05, 0.025), (0, -0.14 - li * 0.08, -0.315), vamp_m, knee, bevel=0.008)


# -------------------- 1. FRIEND 1 --------------------
def build_friend_1(name="Friend1", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("F1_Skin", "#ecc0a2", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("F1_Hair", "#c4996b", "#926a42")
    var_m = mat_cotton_weave("F1_Varsity", "#4b3123", "#3a2519", bump_str=0.08)
    cream_m = mat_cotton_weave("F1_Cream", "#f0e7d6", "#dfd3be", bump_str=0.06)
    tee_m = mat_solid("F1_Tee", "#f4f4f6", roughness=0.55)
    pants_m = mat_cotton_weave("F1_Pants", "#383333", "#2b2727", bump_str=0.07)
    pack_m = mat_cotton_weave("F1_Pack", "#2c2e34", "#212227", bump_str=0.08)
    silver_m = mat_solid("F1_Silver", "#cfd5df", roughness=0.22, coat=0.6, spec=0.85)
    silver_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.88

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)

    # White tee + Silver Dog-Tag Necklace + Cream Hood Collar + Open Brown/Cream Varsity Jacket w/ 'R'!
    _box(f"{name}_InnerTee", (0.48, 0.46, 0.88), (0, -0.02, 0.46), tee_m, torso_j, bevel=0.035)
    for sx in (-1, 1):
        _cyl(f"{name}_TagChain_{sx}", 0.006, 0.006, 0.24, (sx * 0.065, -0.255, 0.78), silver_m, torso_j, rot=(0, sx * 0.48, 0), subsurf=0)
    _box(f"{name}_DogTag", (0.065, 0.016, 0.095), (0, -0.264, 0.66), silver_m, torso_j, bevel=0.007)
    _box(f"{name}_HoodRear", (0.76, 0.36, 0.34), (0, 0.26, 0.88), cream_m, torso_j, bevel=0.10)
    for sx in (-1, 1):
        _cyl(f"{name}_HoodStr_{sx}", 0.014, 0.014, 0.28, (sx * 0.12, -0.275, 0.76), cream_m, torso_j, subsurf=0)
        _box(f"{name}_HoodRim_{sx}", (0.14, 0.28, 0.12), (sx * 0.18, -0.04, 0.94), cream_m, torso_j, bevel=0.035)
    # Brown Varsity Body + Twin Cream/Brown Ribbed Hem + Silver Snaps + Chenille 'R' on viewer-right!
    _box(f"{name}_JktBack", (0.96, 0.24, 0.90), (0, 0.14, 0.46), var_m, torso_j, bevel=0.06)
    _box(f"{name}_VarHemB", (0.98, 0.52, 0.10), (0, 0.01, 0.05), var_m, torso_j, bevel=0.025)
    _box(f"{name}_VarHemStripe", (0.99, 0.53, 0.032), (0, 0.01, 0.05), cream_m, torso_j, bevel=0.01)
    for sx in (-1, 1):
        _box(f"{name}_JktPanel_{sx}", (0.34, 0.36, 0.88), (sx * 0.31, -0.09, 0.46), var_m, torso_j, bevel=0.045)
        for bz in (0.64, 0.38, 0.12):
            _sphere(f"{name}_Snap_{sx}_{bz}", 0.016, (sx * 0.16, -0.275, bz), silver_m, parent=torso_j, subsurf=0)
    _letter_patch(f"{name}_PatchR", "R", (0.31, -0.285, 0.64), cream_m, torso_j, size=0.22)

    # Cream Varsity Sleeves w/ Dark Brown Striped Cuffs!
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpperArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), cream_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (0, 0, -0.39)
        _box(f"{name}_LowerArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), cream_m, elb, bevel=0.045)
        _box(f"{name}_Cuff_{side}", (0.41, 0.43, 0.15), (0, 0, -0.255), var_m, elb, bevel=0.036)
        _box(f"{name}_CuffStr_{side}", (0.42, 0.44, 0.036), (0, 0, -0.255), cream_m, elb, bevel=0.01)
        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.30, 0.32, 0.18), (0, 0, -0.055), skin_m, hand_j, bevel=0.055)

    # Sandy-Blonde Fluffy Parted Swept Hair
    _sphere(f"{name}_HairDome", 0.388, (0, 0.01, 0.555), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.372, (0, 0.12, 0.40), hair_m, scale=(1.03, 0.90, 0.94), parent=neck_j, subsurf=2)
    f1_waves = [
        [(-0.04, -0.27, 0.67, 0.125), (-0.22, -0.35, 0.59, 0.112), (-0.36, -0.26, 0.48, 0.055)],
        [(0.04, -0.27, 0.67, 0.125), (0.22, -0.35, 0.59, 0.112), (0.36, -0.26, 0.48, 0.055)],
        [(-0.05, -0.18, 0.74, 0.125), (-0.20, -0.23, 0.79, 0.102), (-0.32, -0.12, 0.73, 0.045)],
        [(0.04, -0.16, 0.75, 0.128), (0.18, -0.22, 0.80, 0.105), (0.32, -0.10, 0.74, 0.045)],
        [(-0.02, -0.06, 0.75, 0.128), (0.04, 0.08, 0.81, 0.108), (-0.10, 0.22, 0.76, 0.052)],
        [(-0.24, 0.02, 0.72, 0.122), (-0.36, 0.06, 0.66, 0.102), (-0.39, 0.22, 0.55, 0.048)],
        [(0.24, 0.02, 0.72, 0.122), (0.36, 0.06, 0.66, 0.102), (0.39, 0.22, 0.55, 0.048)],
        [(-0.20, 0.22, 0.58, 0.125), (-0.28, 0.39, 0.45, 0.108), (-0.28, 0.37, 0.22, 0.048)],
        [(0.00, 0.25, 0.60, 0.132), (0.02, 0.42, 0.46, 0.115), (0.00, 0.39, 0.22, 0.052)],
        [(0.20, 0.22, 0.58, 0.125), (0.28, 0.39, 0.45, 0.108), (0.28, 0.37, 0.22, 0.048)],
    ]
    for i, pts in enumerate(f1_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    iris_chestnut = mat_gradient_iris("F1_IrisBrown", "#2a0904", "#7e2512", "#ba4a24")
    _add_face(name, neck_j, hair_m, iris_chestnut, brow_tilt=0.05, mouth="open_happy")
    _add_backpack(name, torso_j, pack_m, silver_m, style="twin_buckle")
    _add_dual_sneakers(name, pelvis, pants_m, var_m, tee_m, tee_m, pockets=True)
    return root


# -------------------- 2. FRIEND 2 --------------------
def build_friend_2(name="Friend2", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("F2_Skin", "#eec2a4", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("F2_Hair", "#24262b", "#111216")
    denim_m = mat_denim_washed("F2_Denim", "#314258", "#587091")
    hood_m = mat_cotton_weave("F2_BlackHood", "#1f2126", "#16181c", bump_str=0.06)
    pants_m = mat_cotton_weave("F2_Pants", "#1c1e22", "#141518", bump_str=0.07)
    tee_m = mat_solid("F2_White", "#f2f3f5", roughness=0.45)
    silver_m = mat_solid("F2_Silver", "#d5dbe4", roughness=0.18, coat=0.7, spec=0.9)
    silver_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.92

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)

    # Black Hoodie + White Tee Hem + Silver Curb Chain + Washed Indigo Denim Jacket w/ Twin Pockets!
    _box(f"{name}_InnerHood", (0.50, 0.48, 0.88), (0, -0.02, 0.46), hood_m, torso_j, bevel=0.04)
    _box(f"{name}_TeeHem", (0.56, 0.50, 0.12), (0, -0.01, 0.03), tee_m, torso_j, bevel=0.03)
    _box(f"{name}_RearHood", (0.76, 0.36, 0.36), (0, 0.27, 0.87), hood_m, torso_j, bevel=0.10)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.205, minor_radius=0.017, major_segments=32, minor_segments=10, location=(0, -0.075, 0.83))
    ch = bpy.context.active_object; ch.name = f"{name}_CurbChain"
    ch.rotation_euler = (math.radians(40), 0, 0); ch.data.materials.append(silver_m); ch.parent = torso_j

    _box(f"{name}_DenimBack", (0.96, 0.24, 0.88), (0, 0.14, 0.47), denim_m, torso_j, bevel=0.06)
    _box(f"{name}_DenimHem", (0.97, 0.51, 0.10), (0, 0.01, 0.07), denim_m, torso_j, bevel=0.025)
    for sx in (-1, 1):
        _box(f"{name}_DenimPanel_{sx}", (0.34, 0.36, 0.88), (sx * 0.31, -0.09, 0.47), denim_m, torso_j, bevel=0.045)
        _box(f"{name}_DenimCollar_{sx}", (0.22, 0.26, 0.12), (sx * 0.25, -0.02, 0.94), denim_m, torso_j, bevel=0.025, rot=(0.22, sx * -0.16, sx * 0.14))
        _box(f"{name}_DenimPkt_{sx}", (0.21, 0.05, 0.17), (sx * 0.32, -0.275, 0.64), denim_m, torso_j, bevel=0.015)
        _box(f"{name}_DenimFlap_{sx}", (0.22, 0.065, 0.065), (sx * 0.32, -0.28, 0.70), denim_m, torso_j, bevel=0.012)
        _sphere(f"{name}_PktBtn_{sx}", 0.015, (sx * 0.32, -0.315, 0.695), silver_m, parent=torso_j, subsurf=0)
        for bz in (0.56, 0.36, 0.16):
            _sphere(f"{name}_PlkBtn_{sx}_{bz}", 0.015, (sx * 0.16, -0.275, bz), silver_m, parent=torso_j, subsurf=0)

    # Silver Hoop Earrings!
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.046, minor_radius=0.010, major_segments=24, minor_segments=10, location=(sx * 0.355, -0.02, 0.24))
        hp = bpy.context.active_object; hp.name = f"{name}_Hoop_{sx}"
        hp.rotation_euler = (0, math.radians(90), 0); hp.data.materials.append(silver_m); hp.parent = neck_j

    # Cool Tousled Jet-Black Anime Hair (`asymmetrical swept bangs + layered dynamic crown`)
    _sphere(f"{name}_HairDome", 0.388, (0, 0.01, 0.555), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.372, (0, 0.12, 0.40), hair_m, scale=(1.03, 0.90, 0.94), parent=neck_j, subsurf=2)
    f2_waves = [
        [(-0.04, -0.26, 0.68, 0.122), (-0.22, -0.35, 0.58, 0.108), (-0.35, -0.26, 0.44, 0.048)],
        [(0.06, -0.26, 0.68, 0.122), (0.24, -0.35, 0.58, 0.108), (0.36, -0.26, 0.44, 0.048)],
        [(-0.03, -0.20, 0.74, 0.124), (-0.18, -0.25, 0.79, 0.102), (-0.30, -0.14, 0.74, 0.042)],
        [(0.04, -0.18, 0.74, 0.124), (0.18, -0.24, 0.79, 0.102), (0.30, -0.12, 0.74, 0.042)],
        [(-0.24, -0.02, 0.72, 0.122), (-0.36, 0.02, 0.65, 0.102), (-0.39, 0.18, 0.52, 0.045)],
        [(0.24, -0.02, 0.72, 0.122), (0.36, 0.02, 0.65, 0.102), (0.39, 0.18, 0.52, 0.045)],
        [(-0.20, 0.22, 0.58, 0.125), (-0.28, 0.39, 0.45, 0.108), (-0.28, 0.37, 0.22, 0.046)],
        [(0.00, 0.25, 0.60, 0.132), (0.02, 0.42, 0.46, 0.115), (0.00, 0.39, 0.22, 0.050)],
        [(0.20, 0.22, 0.58, 0.125), (0.28, 0.39, 0.45, 0.108), (0.28, 0.37, 0.22, 0.046)],
    ]
    for i, pts in enumerate(f2_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    iris_blue = mat_gradient_iris("F2_IrisBlue", "#082458", "#1668cc", "#48acfc")
    _add_face(name, neck_j, hair_m, iris_blue, brow_tilt=-0.12, mouth="smile")
    _add_arms(name, torso_j, skin_m, denim_m, denim_m, denim_m)
    _add_backpack(name, torso_j, hood_m, silver_m, style="twin_buckle")
    _add_dual_sneakers(name, pelvis, pants_m, hood_m, tee_m, tee_m, pockets=True)
    return root


# -------------------- 3. FRIEND 3 --------------------
def build_friend_3(name="Friend3", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("F3_Skin", "#ecc0a2", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("F3_Hair", "#5b3b28", "#392214")
    plaid_m = mat_plaid_flannel("F3_Flannel", "#2e3e2a", "#5c6f52", "#dfd8c3")
    tee_m = mat_solid("F3_Tee", "#f4f2ec", roughness=0.52)
    pants_m = mat_cotton_weave("F3_Pants", "#34302e", "#262321", bump_str=0.07)
    blk_m = mat_cotton_weave("F3_Black", "#25272d", "#1b1c20", bump_str=0.08)
    cap_cr = mat_cotton_weave("F3_CapCream", "#eae2d0", "#d8ceba", bump_str=0.06)
    cap_gr = mat_cotton_weave("F3_CapGreen", "#495b3e", "#3a4a31", bump_str=0.07)
    silver_m = mat_solid("F3_Silver", "#cfd5df", roughness=0.22, coat=0.6, spec=0.85)
    silver_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.88

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)

    # Cream White Inner Tee + Silver Dog-Tag + Open Olive/Cream Plaid Flannel Shirt!
    _box(f"{name}_InnerTee", (0.48, 0.46, 0.88), (0, -0.02, 0.46), tee_m, torso_j, bevel=0.035)
    for sx in (-1, 1):
        _cyl(f"{name}_TagChain_{sx}", 0.006, 0.006, 0.24, (sx * 0.065, -0.255, 0.78), silver_m, torso_j, rot=(0, sx * 0.48, 0), subsurf=0)
    _box(f"{name}_DogTag", (0.065, 0.016, 0.095), (0, -0.264, 0.66), silver_m, torso_j, bevel=0.007)

    _box(f"{name}_FlannelBack", (0.96, 0.24, 0.90), (0, 0.14, 0.46), plaid_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_FlannelPanel_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), plaid_m, torso_j, bevel=0.045)
        _box(f"{name}_FlannelCollar_{sx}", (0.20, 0.24, 0.10), (sx * 0.24, -0.02, 0.93), plaid_m, torso_j, bevel=0.02, rot=(0.22, sx * -0.15, sx * 0.12))
        for bz in (0.64, 0.42, 0.20):
            _cyl(f"{name}_FBtn_{sx}_{bz}", 0.020, 0.020, 0.02, (sx * 0.16, -0.275, bz), cap_cr, torso_j, rot=(math.radians(90), 0, 0), subsurf=0)

    # Plaid Sleeves + Black Wristwatch on Left Wrist (`local +X`)!
    _add_arms(name, torso_j, skin_m, plaid_m, plaid_m, plaid_m)
    # Find Left Elbow (`+X`) and mount black watch right above hand
    elb_l = bpy.data.objects[f"{name}_Elbow_L"]
    _box(f"{name}_WatchBand", (0.33, 0.35, 0.075), (0, 0, -0.35), blk_m, elb_l, bevel=0.02)
    _cyl(f"{name}_WatchFace", 0.085, 0.085, 0.045, (0.17, 0.0, -0.35), blk_m, elb_l, rot=(0, math.radians(90), 0), bevel=0.015, subsurf=0)

    # Matte Black Over-Ear Headphones around neck w/ White U-Headphone Icon
    bpy.ops.mesh.primitive_torus_add(major_radius=0.31, minor_radius=0.055, major_segments=36, minor_segments=14, location=(0, 0.01, 0.97))
    hb = bpy.context.active_object; hb.name = f"{name}_HeadphoneBand"
    hb.scale = (1.02, 0.92, 0.72); hb.data.materials.append(blk_m); _smooth(hb, subsurf=1); hb.parent = torso_j
    for sx in (-1, 1):
        _cyl(f"{name}_CupB_{sx}", 0.14, 0.14, 0.095, (sx * 0.28, -0.22, 0.975), blk_m, torso_j, rot=(0, math.radians(82 * sx), math.radians(-38 * sx)), bevel=0.032)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.048, minor_radius=0.008, major_segments=20, minor_segments=8, location=(sx * 0.322, -0.252, 0.975))
        ui = bpy.context.active_object; ui.name = f"{name}_HpIcon_{sx}"
        ui.rotation_euler = (0, math.radians(82 * sx), math.radians(-38 * sx)); ui.data.materials.append(tee_m); ui.parent = torso_j

    # Curly Brown Hair + Backwards Cream/Green Baseball Cap w/ Black Star & Front Buckle Strap!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.01, 0.54), hair_m, scale=(1.03, 1.05, 0.72), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.372, (0, 0.12, 0.38), hair_m, scale=(1.03, 0.90, 0.92), parent=neck_j, subsurf=2)
    f3_waves = [
        [(-0.04, -0.28, 0.62, 0.118), (-0.22, -0.36, 0.53, 0.105), (-0.36, -0.26, 0.42, 0.055)],
        [(0.04, -0.28, 0.62, 0.118), (0.22, -0.36, 0.53, 0.105), (0.36, -0.26, 0.42, 0.055)],
        [(-0.26, -0.10, 0.56, 0.115), (-0.38, -0.10, 0.48, 0.095), (-0.39, 0.05, 0.38, 0.055)],
        [(0.26, -0.10, 0.56, 0.115), (0.38, -0.10, 0.48, 0.095), (0.39, 0.05, 0.38, 0.055)],
        [(-0.20, 0.22, 0.48, 0.118), (-0.28, 0.37, 0.38, 0.102), (-0.28, 0.35, 0.20, 0.045)],
        [(0.00, 0.24, 0.50, 0.125), (0.00, 0.40, 0.39, 0.108), (0.00, 0.36, 0.20, 0.045)],
        [(0.20, 0.22, 0.48, 0.118), (0.28, 0.37, 0.38, 0.102), (0.28, 0.35, 0.20, 0.045)],
    ]
    for i, pts in enumerate(f3_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    # Backwards Cream Cap Dome + Forest Green Backwards Brim + Forehead Strap + Back Star Patch!
    _sphere(f"{name}_CapDome", 0.398, (0, 0.02, 0.62), cap_cr, scale=(1.02, 1.04, 0.72), parent=neck_j, subsurf=2)
    _box(f"{name}_CapBrimBack", (0.64, 0.40, 0.045), (0, 0.42, 0.51), cap_gr, neck_j, bevel=0.02, rot=(math.radians(-16), 0, 0), subsurf=1)
    _box(f"{name}_CapStrapF", (0.28, 0.055, 0.065), (0, -0.375, 0.66), blk_m, neck_j, bevel=0.015)
    _box(f"{name}_CapBuckleF", (0.06, 0.07, 0.075), (0.06, -0.385, 0.66), silver_m, neck_j, bevel=0.008)
    _hollow_star_mesh(f"{name}_CapStarB", 0.105, 0.050, 0.014, (0, 0.422, 0.675), blk_m, neck_j, rot=(math.radians(15), 0, 0))

    iris_green = mat_gradient_iris("F3_IrisGreen", "#11461e", "#2b8c42", "#62ce72")
    _add_face(name, neck_j, hair_m, iris_green, brow_tilt=0.05, mouth="open_happy")
    _add_backpack(name, torso_j, blk_m, silver_m, style="twin_buckle")
    _add_dual_sneakers(name, pelvis, pants_m, cap_gr, cap_cr, tee_m, pockets=True)
    return root


# -------------------- 4. FRIEND 4 --------------------
def build_friend_4(name="Friend4", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("F4_Skin", "#eec2a4", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("F4_Hair", "#4f3324", "#311e13")
    jkt_m = mat_cotton_weave("F4_BlackJkt", "#2b2c32", "#1f2025", bump_str=0.07)
    hood_m = mat_cotton_weave("F4_CreamHood", "#f0e7d6", "#ded3be", bump_str=0.05)
    pants_m = mat_cotton_weave("F4_GreyPants", "#858991", "#6e727a", bump_str=0.07)
    shoe_m = mat_cotton_weave("F4_ShoeBrn", "#52433d", "#3d312c", bump_str=0.05)
    white_m = mat_solid("F4_White", "#f4f4f6", roughness=0.42, coat=0.10)
    clip_m = mat_solid("F4_ClipGold", "#e8d2ab", roughness=0.35)
    silver_m = mat_solid("F4_Silver", "#d5dbe4", roughness=0.20, coat=0.6, spec=0.88)
    silver_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.88
    star_grey = mat_solid("F4_StarGrey", "#787c84", roughness=0.45)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.95, loc=loc, yaw_deg=yaw_deg)

    # Cream Inner Hoodie (`reaching waist cleanly`) + Silver Star Necklace + Cropped Black Twin-Stripe Jacket w/ White 'A' Patch!
    _box(f"{name}_InnerHood", (0.86, 0.49, 0.94), (0, 0.0, 0.42), hood_m, torso_j, bevel=0.055)
    _box(f"{name}_RearHood", (0.76, 0.36, 0.34), (0, 0.27, 0.87), hood_m, torso_j, bevel=0.10)
    for sx in (-1, 1):
        _cyl(f"{name}_NeckChain_{sx}", 0.005, 0.005, 0.22, (sx * 0.06, -0.255, 0.78), silver_m, torso_j, rot=(0, sx * 0.48, 0), subsurf=0)
    _star_mesh(f"{name}_NeckStar", 0.042, 0.018, 0.016, (0, -0.265, 0.67), silver_m, torso_j)

    _box(f"{name}_JktBack", (0.96, 0.24, 0.82), (0, 0.14, 0.50), jkt_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_JktPanel_{sx}", (0.34, 0.36, 0.82), (sx * 0.31, -0.09, 0.50), jkt_m, torso_j, bevel=0.045)
        _box(f"{name}_JktCollar_{sx}", (0.20, 0.26, 0.10), (sx * 0.23, -0.02, 0.92), jkt_m, torso_j, bevel=0.02, rot=(0.22, sx * -0.15, sx * 0.12))
    _letter_patch(f"{name}_PatchA", "A", (0.31, -0.285, 0.63), white_m, torso_j, size=0.22)

    # Cropped Black Sleeves w/ Twin White Horizontal Stripes!
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpperArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), jkt_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (0, 0, -0.39)
        _box(f"{name}_LowerArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), jkt_m, elb, bevel=0.045)
        for sz in (-0.04, -0.12):
            _box(f"{name}_Stripe_{side}_{sz}", (0.395, 0.415, 0.038), (0, 0, sz), white_m, elb, bevel=0.008)
        _box(f"{name}_Cuff_{side}", (0.40, 0.42, 0.14), (0, 0, -0.25), jkt_m, elb, bevel=0.036)
        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.29, 0.31, 0.17), (0, 0, -0.055), skin_m, hand_j, bevel=0.05)

    # Cream Over-Ear Headphones around neck w/ Grey Star Emblems!
    bpy.ops.mesh.primitive_torus_add(major_radius=0.31, minor_radius=0.055, major_segments=36, minor_segments=14, location=(0, 0.01, 0.97))
    hb = bpy.context.active_object; hb.name = f"{name}_HeadphoneBand"
    hb.scale = (1.02, 0.92, 0.72); hb.data.materials.append(hood_m); _smooth(hb, subsurf=1); hb.parent = torso_j
    for sx in (-1, 1):
        _cyl(f"{name}_CupC_{sx}", 0.135, 0.135, 0.09, (sx * 0.275, -0.22, 0.975), hood_m, torso_j, rot=(0, math.radians(82 * sx), math.radians(-38 * sx)), bevel=0.032)
        _star_mesh(f"{name}_CupStar_{sx}", 0.058, 0.025, 0.02, (sx * 0.315, -0.248, 0.975), star_grey, torso_j, rot=(0, 0, math.radians(52 * sx)))

    # Silver Hoop Earrings!
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.048, minor_radius=0.009, major_segments=24, minor_segments=10, location=(sx * 0.352, -0.02, 0.24))
        hp = bpy.context.active_object; hp.name = f"{name}_Hoop_{sx}"
        hp.rotation_euler = (0, math.radians(90), 0); hp.data.materials.append(silver_m); hp.parent = neck_j

    # High Messy Topknot Bun + Long Flowing Wavy Chocolate Hair + Hollow Star Hair Clip!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.362, (0, 0.12, 0.41), hair_m, scale=(1.04, 0.90, 0.88), parent=neck_j, subsurf=2)
    _box(f"{name}_BackHairWall", (0.80, 0.16, 0.94), (0, 0.24, -0.05), hair_m, neck_j, bevel=0.07, subsurf=1, rot=(0.06, 0, 0))
    # High Coiled Messy Topknot Pile on Crown w/ rich wrapped curls
    _sphere(f"{name}_TopKnot", 0.210, (0, 0.15, 0.88), hair_m, scale=(1.1, 1.15, 0.95), parent=neck_j, subsurf=2)
    f4_waves = [
        [(-0.02, -0.29, 0.64, 0.112), (-0.21, -0.35, 0.56, 0.108), (-0.35, -0.26, 0.40, 0.088), (-0.36, -0.10, 0.30, 0.055)],
        [(0.02, -0.29, 0.64, 0.112), (0.21, -0.35, 0.56, 0.108), (0.35, -0.26, 0.40, 0.088), (0.36, -0.10, 0.30, 0.055)],
        [(-0.33, -0.22, 0.40, 0.048), (-0.38, -0.20, 0.14, 0.052), (-0.35, -0.22, -0.18, 0.045), (-0.32, -0.16, -0.40, 0.020)],
        [(0.33, -0.22, 0.40, 0.048), (0.38, -0.20, 0.14, 0.052), (0.35, -0.22, -0.18, 0.045), (0.32, -0.16, -0.40, 0.020)],
        # Wrapped topknot curls framing the coiled bun organically
        [(-0.20, 0.12, 0.82, 0.110), (-0.08, 0.34, 0.98, 0.120), (0.18, 0.24, 0.94, 0.095), (0.22, 0.06, 0.84, 0.065)],
        [(-0.18, 0.04, 0.94, 0.105), (0.04, 0.10, 1.05, 0.110), (0.20, 0.26, 0.88, 0.085)],
        [(0.00, 0.25, 0.58, 0.140), (0.04, 0.29, 0.22, 0.130), (-0.02, 0.26, -0.16, 0.120), (0.03, 0.29, -0.46, 0.085), (0.00, 0.26, -0.64, 0.028)],
        [(-0.26, 0.24, 0.54, 0.135), (-0.34, 0.28, 0.18, 0.138), (-0.30, 0.24, -0.18, 0.125), (-0.32, 0.28, -0.44, 0.085), (-0.28, 0.24, -0.62, 0.026)],
        [(0.26, 0.24, 0.54, 0.135), (0.34, 0.28, 0.18, 0.138), (0.30, 0.24, -0.18, 0.125), (0.32, 0.28, -0.44, 0.085), (0.28, 0.24, -0.62, 0.026)],
    ]
    for i, pts in enumerate(f4_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)
    _hollow_star_mesh(f"{name}_ClipL", 0.068, 0.033, 0.011, (-0.28, -0.295, 0.52), clip_m, neck_j, rot=(0.25, -0.30, math.radians(28)))

    iris_violet = mat_gradient_iris("F4_IrisViolet", "#3b146e", "#7e34c6", "#c280fc")
    _add_face(name, neck_j, hair_m, iris_violet, brow_tilt=0.06, lashes=True, mouth="open_happy")
    _add_backpack(name, torso_j, hood_m, silver_m, style="zip_star", emblem_mat=star_grey, y_shift=0.07, strap_x=0.41)
    _add_dual_sneakers(name, pelvis, pants_m, shoe_m, hood_m, white_m, pockets=True)
    return root


if __name__ == "__main__":
    targets = [
        (build_friend_1, os.path.join(FR_DIR, "Friend 1"), "friend_1", "#7e8ca4"),
        (build_friend_2, os.path.join(FR_DIR, "Friend 2"), "friend_2", "#7e8ca4"),
        (build_friend_3, os.path.join(FR_DIR, "Friend 3"), "friend_3", "#7e8ca4"),
        (build_friend_4, os.path.join(FR_DIR, "Friend 4"), "friend_4", "#868ea8"),
    ]
    for fn, d, slug, bgc in targets:
        _render_char(fn, d, slug, bgc)
        print("FINISHED:", slug)
