"""Builds Dad, Mom, Younger Brother, and Younger Sister in Blender 5.3+ Cycles matching all 4 Family sketches:
- Dad (`Family/Dad/dad.blend`): swept messy brown hair, beard & mustache, blue eyes, dark brown 4-pocket field jacket over cream knit sweater, brown cargo pants.
- Mom (`Family/Mom/mom.blend`): low back bun, cheek curls, gold hoops, amber-brown eyes, gold coin necklace, cream buttoned knit cardigan, brown top, leather belt & gold buckle, light-blue denim jeans.
- Younger Brother (`Family/Younger Brother/younger_brother.blend`): short messy curls, green eyes, freckles, open smile, white star headphones, olive hoodie, charcoal cargo pants, black backpack w/ star charm, olive sneakers.
- Younger Sister (`Family/Younger Sister/younger_sister.blend`): high wavy ponytail + scrunchie, star hair clips, golden-amber eyes, cream star hoodie w/ sleeve stripes, dark pleated skirt, dusty-pink backpack w/ plush bunny charm, leg warmers.
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
if MC_DIR not in sys.path:
    sys.path.insert(0, MC_DIR)

from build_main_char import (
    _hex, mat_solid, mat_cyl_rib_knit, mat_cotton_weave, mat_hair_strands,
    _smooth, _box, _cyl, _sphere, _curved_spike
)


def mat_gradient_iris(name, col_bot, col_mid, col_top):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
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
    ramp.color_ramp.elements[0].color = _hex(col_bot)
    mid = ramp.color_ramp.elements.new(0.55)
    mid.color = _hex(col_mid)
    ramp.color_ramp.elements[-1].position = 0.85
    ramp.color_ramp.elements[-1].color = _hex(col_top)

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def _star_mesh(name, outer_r, inner_r, depth, loc, mat, parent=None, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    pts = []
    for i in range(10):
        ang = i * (math.pi / 5.0)
        r = outer_r if i % 2 == 0 else inner_r
        pts.append((math.sin(ang) * r, 0, math.cos(ang) * r))
    front = [bm.verts.new((x, -depth * 0.5, z)) for (x, _, z) in pts]
    back = [bm.verts.new((x, depth * 0.5, z)) for (x, _, z) in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(10):
        ni = (i + 1) % 10
        bm.faces.new((front[i], front[ni], back[ni], back[i]))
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


def _hollow_star_mesh(name, outer_r, inner_r, tube_r, loc, mat, parent=None, rot=(0, 0, 0)):
    """Creates a clean 5-pointed outline star clip using a cyclic NURBS curve."""
    cd = bpy.data.curves.new(name + "_C", type="CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = tube_r
    cd.bevel_resolution = 3
    sp = cd.splines.new("POLY")
    sp.points.add(9)
    for i in range(10):
        ang = i * (math.pi / 5.0)
        r = outer_r if i % 2 == 0 else inner_r
        sp.points[i].co = (math.sin(ang) * r, 0.0, math.cos(ang) * r, 1.0)
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.08, lashes=False, mouth="smile", freckles=False, beard=False):
    white_m = mat_solid(f"{name}_EyeW", "#f6f8fb", roughness=0.05, coat=1.0, spec=0.8)
    pupil_m = mat_solid(f"{name}_Pupil", "#0b0d14", roughness=0.03, coat=1.0, spec=0.9)
    lash_m = mat_solid(f"{name}_Lash", "#1c1314", roughness=0.35)
    glint_m = mat_solid(f"{name}_Glint", "#ffffff", roughness=0.05, coat=1.0)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.2

    for sx in (-1, 1):
        ex, ey, ez = sx * 0.128, -0.316, 0.340
        _sphere(f"{name}_Sclera_{sx}", 0.075, (ex, ey, ez), white_m, scale=(0.95, 0.50, 1.08), parent=neck_j)
        _sphere(f"{name}_Iris_{sx}", 0.051, (ex, ey - 0.022, ez), iris_m, scale=(0.94, 0.46, 1.06), parent=neck_j)
        _sphere(f"{name}_Pupil_{sx}", 0.026, (ex, ey - 0.034, ez), pupil_m, scale=(0.92, 0.42, 1.04), parent=neck_j)
        _sphere(f"{name}_GlintB_{sx}", 0.014, (ex - 0.021, ey - 0.044, ez + 0.021), glint_m, parent=neck_j, subsurf=0)
        _sphere(f"{name}_GlintS_{sx}", 0.006, (ex + 0.016, ey - 0.042, ez - 0.015), glint_m, parent=neck_j, subsurf=0)
        _box(f"{name}_UpperLash_{sx}", (0.114, 0.026, 0.016), (ex, ey - 0.028, ez + 0.068), lash_m, neck_j, bevel=0.005, rot=(0, sx * 0.10, 0))
        if lashes:
            _box(f"{name}_LashWing_{sx}", (0.040, 0.022, 0.012), (ex + sx * 0.066, ey - 0.022, ez + 0.056), lash_m, neck_j, bevel=0.004, rot=(0, sx * -0.45, 0))
        _box(f"{name}_Brow_{sx}", (0.125, 0.032, 0.028 if not beard else 0.036), (ex, ey - 0.034, ez + 0.106), hair_m, neck_j, bevel=0.010, rot=(0, sx * brow_tilt, 0))

    if freckles:
        freck_m = mat_solid(f"{name}_Freck", "#b8764c", roughness=0.55)
        for sx in (-1, 1):
            for fi, (fx, fz) in enumerate([(0.15, 0.25), (0.19, 0.26), (0.17, 0.22), (0.22, 0.24)]):
                _sphere(f"{name}_Freck_{sx}_{fi}", 0.0075, (sx * fx, -0.342, fz), freck_m, scale=(1, 0.4, 1), parent=neck_j, subsurf=0)

    if mouth == "open_happy":
        dark_m = mat_solid(f"{name}_MouthIn", "#4e181e", roughness=0.45)
        tongue_m = mat_solid(f"{name}_Tongue", "#e66e7a", roughness=0.42)
        teeth_m = mat_solid(f"{name}_Teeth", "#f8f8fa", roughness=0.25)
        _sphere(f"{name}_MouthCav", 0.052, (0, -0.335, 0.205), dark_m, scale=(1.2, 0.40, 0.78), parent=neck_j)
        _box(f"{name}_UpperTeeth", (0.088, 0.025, 0.018), (0, -0.348, 0.232), teeth_m, neck_j, bevel=0.005)
        _sphere(f"{name}_TongueOrb", 0.032, (0, -0.345, 0.184), tongue_m, scale=(1.25, 0.45, 0.65), parent=neck_j)
    else:
        mc = bpy.data.curves.new(f"{name}_MouthC", type="CURVE")
        mc.dimensions = "3D"; mc.bevel_depth = 0.008; mc.bevel_resolution = 4
        sp = mc.splines.new("NURBS")
        mpts = [(-0.048, -0.342, 0.214), (0, -0.352, 0.194), (0.048, -0.342, 0.214)]
        sp.points.add(len(mpts) - 1)
        for i, pt in enumerate(mpts):
            sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        sp.use_endpoint_u = True
        mo = bpy.data.objects.new(f"{name}_Mouth", mc)
        bpy.context.collection.objects.link(mo); mo.data.materials.append(lash_m); mo.parent = neck_j

    if beard:
        beard_m = mat_hair_strands(f"{name}_Beard", "#452b1c", "#2d1a0f")
        # Solid contoured lower-jaw beard hugging head cleanly (matching sketch_dad.jpg!)
        _cyl(f"{name}_BeardWrap", 0.362, 0.362, 0.135, (0, 0, 0.148), beard_m, neck_j, segs=56, bevel=0.048, subsurf=1)
        _box(f"{name}_ChinDrop", (0.30, 0.12, 0.105), (0, -0.305, 0.135), beard_m, neck_j, bevel=0.042)
        _box(f"{name}_Mustache", (0.20, 0.048, 0.038), (0, -0.345, 0.242), beard_m, neck_j, bevel=0.016)
        for sx in (-1, 1):
            _cyl(f"{name}_SideBurn_{sx}", 0.068, 0.068, 0.24, (sx * 0.315, -0.14, 0.255), beard_m, neck_j, bevel=0.025, subsurf=1)
            _box(f"{name}_CheekBeard_{sx}", (0.14, 0.20, 0.13), (sx * 0.245, -0.225, 0.185), beard_m, neck_j, bevel=0.045, rot=(0, 0, sx * -0.45))


def _base_rig(name, skin_m, scale=1.0, loc=(0, 0, 0), yaw_deg=0.0):
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))
    root.scale = (scale, scale, scale)

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis); pelvis.parent = root
    pelvis.location = (0, 0, 0.94)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j); torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.04)

    neck_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(neck_j); neck_j.parent = torso_j
    neck_j.location = (0, 0, 0.96)
    _cyl(f"{name}_Neck", 0.16, 0.16, 0.14, (0, 0, 0.04), skin_m, neck_j, bevel=0.02)
    _cyl(f"{name}_Head", 0.352, 0.352, 0.62, (0, 0, 0.39), skin_m, neck_j, segs=56, bevel=0.11, subsurf=1)
    return root, pelvis, torso_j, neck_j


def _add_arms(name, torso_j, skin_m, upper_m, lower_m, cuff_m):
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpperArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), upper_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (0, 0, -0.39)
        _box(f"{name}_LowerArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), lower_m, elb, bevel=0.045)
        _box(f"{name}_Cuff_{side}", (0.41, 0.43, 0.15), (0, 0, -0.255), cuff_m, elb, bevel=0.036)
        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.30, 0.32, 0.18), (0, 0, -0.055), skin_m, hand_j, bevel=0.055)


def _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=True, wide_jeans=False):
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.24, 0, -0.02)
        if wide_jeans:
            _box(f"{name}_DenimLeg_{side}", (0.48, 0.51, 0.72), (0, 0, -0.34), pants_m, hip, bevel=0.05)
        else:
            _box(f"{name}_Thigh_{side}", (0.46, 0.49, 0.44), (0, 0, -0.20), pants_m, hip, bevel=0.055)
        if pockets:
            _box(f"{name}_CargoPkt_{side}", (0.08, 0.24, 0.25), (sx * 0.23, 0.0, -0.26), pants_m, hip, bevel=0.02)
            _box(f"{name}_CargoFlap_{side}", (0.095, 0.25, 0.07), (sx * 0.235, 0.0, -0.16), pants_m, hip, bevel=0.015)
        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.43)
        if not wide_jeans:
            _box(f"{name}_Shin_{side}", (0.47, 0.50, 0.32), (0, 0, -0.15), pants_m, knee, bevel=0.05)
        _box(f"{name}_PantCuff_{side}", (0.495 if wide_jeans else 0.49, 0.525 if wide_jeans else 0.52, 0.09), (0, 0, -0.29), pants_m, knee, bevel=0.025)
        _box(f"{name}_ShoeBody_{side}", (0.44, 0.56, 0.14), (0, -0.04, -0.39), shoe_m, knee, bevel=0.055)
        _box(f"{name}_ShoeSole_{side}", (0.46, 0.58, 0.08), (0, -0.04, -0.47), sole_m, knee, bevel=0.03)
        for li in range(2):
            _box(f"{name}_Lace_{side}_{li}", (0.24, 0.05, 0.025), (0, -0.14 - li * 0.08, -0.315), shoe_m, knee, bevel=0.008)


# -------------------- 1. DAD --------------------
def build_dad(name="Dad", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Dad_Skin", "#ebc0a2", roughness=0.48, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("Dad_Hair", "#543828", "#342014")
    jacket_m = mat_cotton_weave("Dad_Jacket", "#49372c", "#3b2c22", bump_str=0.08)
    knit_m = mat_cyl_rib_knit("Dad_InnerKnit", "#efe6d6", "#dcd0bc", rib_count=34.0, bump_str=0.20)
    pants_m = mat_cotton_weave("Dad_Pants", "#47372c", "#382a20", bump_str=0.07)
    shoe_m = mat_solid("Dad_Shoe", "#f2f3f5", roughness=0.42, coat=0.10)
    sole_m = mat_solid("Dad_Sole", "#e2e4e8", roughness=0.58)
    snap_m = mat_solid("Dad_Snap", "#989da8", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.04, loc=loc, yaw_deg=yaw_deg)

    # Cream ribbed knit inner sweater + Open Dark Brown Field Jacket (4 cargo chest pockets + lapel collar)
    _box(f"{name}_InnerSweater", (0.48, 0.48, 0.88), (0, -0.02, 0.46), knit_m, torso_j, bevel=0.04)
    _box(f"{name}_JktBack", (0.96, 0.24, 0.92), (0, 0.14, 0.46), jacket_m, torso_j, bevel=0.06)
    _box(f"{name}_JktWaistBand", (0.98, 0.52, 0.12), (0, 0.01, 0.04), jacket_m, torso_j, bevel=0.025)
    for sx in (-1, 1):
        _box(f"{name}_JktPanel_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), jacket_m, torso_j, bevel=0.045)
        for pz in (0.64, 0.32):
            _box(f"{name}_ChestPkt_{sx}_{pz}", (0.22, 0.06, 0.18), (sx * 0.32, -0.275, pz), jacket_m, torso_j, bevel=0.015)
            _box(f"{name}_ChestFlap_{sx}_{pz}", (0.23, 0.075, 0.065), (sx * 0.32, -0.28, pz + 0.06), jacket_m, torso_j, bevel=0.012)
            _sphere(f"{name}_Snap_{sx}_{pz}", 0.012, (sx * 0.32, -0.318, pz + 0.055), snap_m, parent=torso_j, subsurf=0)
        _box(f"{name}_Collar_{sx}", (0.22, 0.28, 0.12), (sx * 0.24, -0.02, 0.94), jacket_m, torso_j, bevel=0.025, rot=(0.22, sx * -0.18, sx * 0.14))

    # Rich swept wavy hair covering crown, temples, and full back nape with zero gaps!
    _sphere(f"{name}_HairDome", 0.390, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.375, (0, 0.13, 0.39), hair_m, scale=(1.03, 0.90, 0.96), parent=neck_j, subsurf=2)
    dad_waves = [
        # Soft voluminous parted front waves curving gracefully outward & back
        [(0.06, -0.26, 0.68, 0.125), (0.22, -0.35, 0.62, 0.110), (0.34, -0.28, 0.49, 0.065), (0.36, -0.16, 0.40, 0.032)],
        [(-0.04, -0.26, 0.68, 0.125), (-0.21, -0.35, 0.61, 0.110), (-0.34, -0.28, 0.49, 0.065), (-0.36, -0.16, 0.40, 0.032)],
        [(0.05, -0.20, 0.75, 0.130), (-0.08, -0.27, 0.80, 0.115), (-0.24, -0.22, 0.74, 0.075), (-0.33, -0.12, 0.66, 0.035)],
        [(-0.04, -0.18, 0.76, 0.135), (0.12, -0.24, 0.82, 0.118), (0.27, -0.18, 0.75, 0.075), (0.35, -0.08, 0.65, 0.035)],
        # Side & crown cascading layered locks sweeping back
        [(-0.28, -0.10, 0.68, 0.118), (-0.37, -0.08, 0.60, 0.105), (-0.39, 0.06, 0.50, 0.072), (-0.37, 0.18, 0.42, 0.035)],
        [(0.28, -0.10, 0.68, 0.118), (0.37, -0.08, 0.60, 0.105), (0.39, 0.06, 0.50, 0.072), (0.37, 0.18, 0.42, 0.035)],
        [(-0.16, 0.04, 0.75, 0.132), (-0.26, 0.18, 0.78, 0.115), (-0.32, 0.30, 0.66, 0.068)],
        [(0.00, 0.06, 0.76, 0.138), (0.04, 0.22, 0.80, 0.120), (0.06, 0.34, 0.68, 0.070)],
        [(0.16, 0.04, 0.75, 0.132), (0.26, 0.18, 0.78, 0.115), (0.32, 0.30, 0.66, 0.068)],
        # Full dense rear layers covering down to hairline
        [(-0.24, 0.20, 0.58, 0.125), (-0.32, 0.34, 0.48, 0.105), (-0.31, 0.35, 0.32, 0.065), (-0.28, 0.32, 0.20, 0.025)],
        [(0.00, 0.24, 0.60, 0.135), (0.02, 0.40, 0.50, 0.112), (0.01, 0.40, 0.34, 0.072), (0.00, 0.36, 0.20, 0.028)],
        [(0.24, 0.20, 0.58, 0.125), (0.32, 0.34, 0.48, 0.105), (0.31, 0.35, 0.32, 0.065), (0.28, 0.32, 0.20, 0.025)],
        [(-0.12, 0.26, 0.46, 0.118), (-0.15, 0.39, 0.36, 0.095), (-0.14, 0.38, 0.21, 0.045)],
        [(0.12, 0.26, 0.46, 0.118), (0.15, 0.39, 0.36, 0.095), (0.14, 0.38, 0.21, 0.045)],
    ]
    for i, pts in enumerate(dad_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    iris_blue = mat_gradient_iris("Dad_IrisBlue", "#0a2c62", "#1b74d8", "#4cb6ff")
    _add_face(name, neck_j, hair_m, iris_blue, brow_tilt=-0.06, beard=True)
    _add_arms(name, torso_j, skin_m, jacket_m, jacket_m, jacket_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=True)
    return root


# -------------------- 2. MOM --------------------
def build_mom(name="Mom", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Mom_Skin", "#eec0a2", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("Mom_Hair", "#5a3c2a", "#3c2416")
    card_m = mat_cyl_rib_knit("Mom_Cardigan", "#f1e8d6", "#ded2bc", rib_count=28.0, bump_str=0.24)
    inner_m = mat_cyl_rib_knit("Mom_BrownTop", "#5c4032", "#473024", rib_count=34.0, bump_str=0.18)
    jeans_m = mat_cotton_weave("Mom_Jeans", "#809cb8", "#6b87a4", bump_str=0.07)
    belt_m = mat_solid("Mom_Belt", "#543624", roughness=0.45)
    gold_m = mat_solid("Mom_Gold", "#e8c058", roughness=0.22, coat=0.6, spec=0.85)
    gold_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.88
    btn_m = mat_solid("Mom_Button", "#c8a274", roughness=0.52)
    shoe_m = mat_solid("Mom_Shoe", "#f2f3f5", roughness=0.42, coat=0.10)
    sole_m = mat_solid("Mom_Sole", "#e2e4e8", roughness=0.58)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.96, loc=loc, yaw_deg=yaw_deg)

    # Brown ribbed inner top (`tucked cleanly inside`) + Cream chunky ribbed cardigan w/ front patch pockets + belt!
    _box(f"{name}_InnerTop", (0.48, 0.46, 0.84), (0, -0.02, 0.48), inner_m, torso_j, bevel=0.035)
    _box(f"{name}_CardBack", (0.96, 0.24, 0.90), (0, 0.14, 0.46), card_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_CardPanel_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), card_m, torso_j, bevel=0.045)
        # Lower Cardigan Patch Pockets matching `sketch_mom.jpg`!
        _box(f"{name}_CardPkt_{sx}", (0.21, 0.04, 0.22), (sx * 0.31, -0.275, 0.22), card_m, torso_j, bevel=0.018)
        for bz in (0.58, 0.38, 0.18):
            _cyl(f"{name}_Btn_{sx}_{bz}", 0.032, 0.032, 0.032, (sx * 0.175, -0.28, bz), btn_m, torso_j, rot=(math.radians(90), 0, 0), subsurf=0)
    # Brown leather belt + Gold rectangular buckle (`sized cleanly inside open cardigan front`)
    _box(f"{name}_Belt", (0.42, 0.48, 0.085), (0, -0.02, 0.08), belt_m, torso_j, bevel=0.02)
    _box(f"{name}_Buckle", (0.14, 0.05, 0.105), (0, -0.265, 0.08), gold_m, torso_j, bevel=0.01)
    # Gold chain V-necklace & round gold medallion
    for sx in (-1, 1):
        _cyl(f"{name}_ChainSeg_{sx}", 0.006, 0.006, 0.24, (sx * 0.065, -0.258, 0.78), gold_m, torso_j, rot=(0, sx * 0.48, 0), subsurf=0)
    _cyl(f"{name}_CoinCharm", 0.032, 0.032, 0.012, (0, -0.266, 0.67), gold_m, torso_j, rot=(math.radians(90), 0, 0), subsurf=0)

    # Lush voluminous wavy parted bangs + sweeping waves to twisted low bun + graceful tendrils!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.365, (0, 0.12, 0.41), hair_m, scale=(1.04, 0.90, 0.88), parent=neck_j, subsurf=2)
    _sphere(f"{name}_BackBun", 0.185, (0, 0.43, 0.33), hair_m, scale=(1.15, 0.95, 1.02), parent=neck_j, subsurf=2)
    mom_waves = [
        # Lush wavy parted curtain framing bangs
        [(-0.02, -0.28, 0.65, 0.120), (-0.22, -0.35, 0.58, 0.115), (-0.36, -0.26, 0.42, 0.098), (-0.36, -0.05, 0.34, 0.070), (-0.20, 0.32, 0.33, 0.048)],
        [(0.02, -0.28, 0.65, 0.120), (0.22, -0.35, 0.58, 0.115), (0.36, -0.26, 0.42, 0.098), (0.36, -0.05, 0.34, 0.070), (0.20, 0.32, 0.33, 0.048)],
        # Upper crown waves sweeping diagonally back into bun
        [(-0.14, -0.14, 0.72, 0.125), (-0.30, -0.06, 0.66, 0.115), (-0.36, 0.14, 0.52, 0.095), (-0.18, 0.36, 0.36, 0.055)],
        [(0.14, -0.14, 0.72, 0.125), (0.30, -0.06, 0.66, 0.115), (0.36, 0.14, 0.52, 0.095), (0.18, 0.36, 0.36, 0.055)],
        # Soft free-hanging S-curls beside jawline (clear of cheek skin!)
        [(-0.34, -0.24, 0.40, 0.045), (-0.38, -0.25, 0.23, 0.036), (-0.33, -0.23, 0.08, 0.016)],
        [(0.34, -0.24, 0.40, 0.045), (0.38, -0.25, 0.23, 0.036), (0.33, -0.23, 0.08, 0.016)],
        # Twisted bun wrap ridges
        [(-0.14, 0.36, 0.40, 0.065), (0.0, 0.52, 0.43, 0.070), (0.14, 0.36, 0.32, 0.062)],
        [(-0.12, 0.38, 0.26, 0.062), (0.0, 0.52, 0.24, 0.068), (0.12, 0.38, 0.38, 0.058)],
    ]
    for i, pts in enumerate(mom_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)
    # Gold hoop earrings!
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.010, major_segments=24, minor_segments=10, location=(sx * 0.355, -0.02, 0.24))
        hp = bpy.context.active_object; hp.name = f"{name}_Hoop_{sx}"
        hp.rotation_euler = (0, math.radians(90), 0); hp.data.materials.append(gold_m); hp.parent = neck_j

    iris_brown = mat_gradient_iris("Mom_IrisBrown", "#2d1408", "#6b381e", "#9e5c32")
    _add_face(name, neck_j, hair_m, iris_brown, brow_tilt=0.08, lashes=True)
    _add_arms(name, torso_j, skin_m, card_m, card_m, card_m)
    _add_cargo_pants_shoes(name, pelvis, jeans_m, shoe_m, sole_m, pockets=False, wide_jeans=True)
    return root


# -------------------- 3. YOUNGER BROTHER --------------------
def build_younger_brother(name="YoungerBrother", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("YB_Skin", "#eec0a2", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("YB_Hair", "#5a3c2a", "#382214")
    hood_m = mat_cotton_weave("YB_Hoodie", "#4d603f", "#3e4e32", bump_str=0.06)
    pants_m = mat_cotton_weave("YB_Pants", "#333842", "#272b33", bump_str=0.07)
    pack_m = mat_cotton_weave("YB_Pack", "#2e323a", "#22252b", bump_str=0.08)
    white_m = mat_solid("YB_White", "#f2f3f5", roughness=0.38, coat=0.12)
    olive_shoe = mat_solid("YB_Shoe", "#4f6240", roughness=0.45)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.86, loc=loc, yaw_deg=yaw_deg)

    # Olive hoodie torso + front kangaroo pocket + white under-tee strip + drawstrings + rear hood + black straps!
    _box(f"{name}_Hoodie", (0.94, 0.50, 0.88), (0, 0, 0.48), hood_m, torso_j, bevel=0.065)
    _box(f"{name}_TeeHem", (0.95, 0.51, 0.12), (0, 0, 0.03), white_m, torso_j, bevel=0.03)
    _box(f"{name}_KangaPkt", (0.52, 0.10, 0.28), (0, -0.24, 0.28), hood_m, torso_j, bevel=0.04)
    _box(f"{name}_RearHood", (0.76, 0.36, 0.36), (0, 0.28, 0.86), hood_m, torso_j, bevel=0.10)
    for sx in (-1, 1):
        _cyl(f"{name}_Draw_{sx}", 0.014, 0.014, 0.32, (sx * 0.12, -0.275, 0.72), white_m, torso_j, subsurf=0)
        _box(f"{name}_PackStrapF_{sx}", (0.10, 0.05, 0.72), (sx * 0.31, -0.255, 0.58), pack_m, torso_j, bevel=0.015)
        _box(f"{name}_PackStrapT_{sx}", (0.11, 0.54, 0.05), (sx * 0.31, 0.01, 0.94), pack_m, torso_j, bevel=0.015)

    # Charcoal Mini Backpack + 2 front buckle straps + hanging White 5-point Star Charm (`viewer-right in BACK!`)
    _box(f"{name}_Backpack", (0.64, 0.34, 0.68), (0, 0.38, 0.48), pack_m, torso_j, bevel=0.08)
    _box(f"{name}_PackFlap", (0.65, 0.20, 0.24), (0, 0.47, 0.66), pack_m, torso_j, bevel=0.05)
    for sx in (-1, 1):
        _box(f"{name}_BkStrap_{sx}", (0.06, 0.04, 0.30), (sx * 0.16, 0.565, 0.54), pack_m, torso_j, bevel=0.01)
    _star_mesh(f"{name}_PackStar", 0.065, 0.028, 0.025, (-0.23, 0.575, 0.42), white_m, torso_j)

    # White & Black Over-Ear Headphones resting snugly around collar (`star earcups clearly visible from FRONT & LEFT!`)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.31, minor_radius=0.055, major_segments=36, minor_segments=14, location=(0, 0.01, 0.97))
    hb = bpy.context.active_object; hb.name = f"{name}_HeadphoneBand"
    hb.scale = (1.02, 0.92, 0.72); hb.data.materials.append(white_m); _smooth(hb, subsurf=1); hb.parent = torso_j
    for sx in (-1, 1):
        _cyl(f"{name}_CupW_{sx}", 0.135, 0.135, 0.095, (sx * 0.275, -0.22, 0.975), white_m, torso_j, rot=(0, math.radians(82 * sx), math.radians(-38 * sx)), bevel=0.032)
        _cyl(f"{name}_PadB_{sx}", 0.125, 0.125, 0.05, (sx * 0.225, -0.195, 0.975), pack_m, torso_j, rot=(0, math.radians(82 * sx), math.radians(-38 * sx)), bevel=0.02)
        _star_mesh(f"{name}_CupStar_{sx}", 0.062, 0.026, 0.02, (sx * 0.315, -0.248, 0.975), pack_m, torso_j, rot=(0, 0, math.radians(52 * sx)))

    # Messy Swept Curly Mop Hair (`curved layered locks hugging head silhouette, zero stiff upward nubs!`)
    _sphere(f"{name}_HairDome", 0.390, (0, 0.01, 0.555), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.372, (0, 0.12, 0.40), hair_m, scale=(1.03, 0.90, 0.94), parent=neck_j, subsurf=2)
    yb_waves = [
        # Sweeping tousled bangs arching diagonally across brow
        [(-0.04, -0.26, 0.67, 0.120), (-0.22, -0.35, 0.57, 0.105), (-0.34, -0.28, 0.46, 0.052)],
        [(0.04, -0.26, 0.67, 0.120), (0.22, -0.35, 0.57, 0.105), (0.34, -0.28, 0.46, 0.052)],
        [(-0.14, -0.22, 0.69, 0.125), (0.04, -0.33, 0.62, 0.115), (0.22, -0.31, 0.52, 0.060)],
        # Broad flowing curved crown curls curving backward/sideways cleanly (`no sharp spikes!`)
        [(-0.18, -0.14, 0.74, 0.125), (-0.06, -0.18, 0.82, 0.115), (0.14, -0.14, 0.77, 0.065)],
        [(0.18, -0.14, 0.74, 0.125), (0.02, -0.12, 0.81, 0.112), (-0.18, -0.06, 0.74, 0.065)],
        [(-0.24, 0.00, 0.72, 0.122), (-0.35, -0.02, 0.64, 0.105), (-0.38, 0.12, 0.52, 0.060)],
        [(0.24, 0.00, 0.72, 0.122), (0.35, -0.02, 0.64, 0.105), (0.38, 0.12, 0.52, 0.060)],
        [(-0.16, 0.10, 0.72, 0.125), (-0.25, 0.24, 0.70, 0.108), (-0.30, 0.34, 0.56, 0.060)],
        [(0.00, 0.12, 0.73, 0.130), (0.03, 0.28, 0.71, 0.112), (0.04, 0.36, 0.56, 0.062)],
        [(0.16, 0.10, 0.72, 0.125), (0.25, 0.24, 0.70, 0.108), (0.30, 0.34, 0.56, 0.060)],
        [(-0.22, 0.24, 0.54, 0.125), (-0.28, 0.39, 0.42, 0.108), (-0.28, 0.37, 0.22, 0.052)],
        [(0.00, 0.26, 0.56, 0.132), (0.00, 0.42, 0.44, 0.115), (0.00, 0.39, 0.22, 0.055)],
        [(0.22, 0.24, 0.54, 0.125), (0.28, 0.39, 0.42, 0.108), (0.28, 0.37, 0.22, 0.052)],
        [(-0.11, 0.28, 0.44, 0.120), (-0.13, 0.41, 0.33, 0.098), (-0.12, 0.38, 0.19, 0.042)],
        [(0.11, 0.28, 0.44, 0.120), (0.13, 0.41, 0.33, 0.098), (0.12, 0.38, 0.19, 0.042)],
    ]
    for i, pts in enumerate(yb_waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)

    iris_green = mat_gradient_iris("YB_IrisGreen", "#134e22", "#2f9446", "#66d278")
    _add_face(name, neck_j, hair_m, iris_green, brow_tilt=0.05, mouth="open_happy", freckles=True)
    _add_arms(name, torso_j, skin_m, hood_m, hood_m, hood_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, olive_shoe, white_m, pockets=True)
    return root


# -------------------- 4. YOUNGER SISTER --------------------
def build_younger_sister(name="YoungerSister", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("YS_Skin", "#f0c2a4", roughness=0.46, sss=0.14, spec=0.28)
    hair_m = mat_hair_strands("YS_Hair", "#5a3c2a", "#3c2416")
    hood_m = mat_cotton_weave("YS_CreamHoodie", "#f2e9d8", "#e4d8c2", bump_str=0.05)
    brown_m = mat_solid("YS_Brown", "#4e3324", roughness=0.58)
    skirt_m = mat_cotton_weave("YS_Skirt", "#513628", "#3e271b", bump_str=0.05)
    pink_m = mat_cotton_weave("YS_PinkPack", "#c8908c", "#b07874", bump_str=0.07)
    warm_m = mat_cyl_rib_knit("YS_LegWarmers", "#f2e9d8", "#dcd0bc", rib_count=22.0, bump_str=0.25)
    shoe_m = mat_solid("YS_Shoe", "#f4f4f6", roughness=0.40, coat=0.12)
    sole_m = mat_solid("YS_Sole", "#e5e6ea", roughness=0.56)
    clip_m = mat_solid("YS_StarClip", "#ebd2a2", roughness=0.35)
    ring_m = mat_solid("YS_Ring", "#cfd4de", roughness=0.25, spec=0.8)
    ring_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.85

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.82, loc=loc, yaw_deg=yaw_deg)

    # Cream hoodie + Brown star chest applique + drawstrings + pocket + rear hood + pink backpack straps!
    _box(f"{name}_Hoodie", (0.92, 0.49, 0.86), (0, 0, 0.47), hood_m, torso_j, bevel=0.065)
    _star_mesh(f"{name}_ChestStar", 0.145, 0.062, 0.04, (0, -0.255, 0.56), brown_m, torso_j)
    _box(f"{name}_KangaPkt", (0.48, 0.09, 0.25), (0, -0.235, 0.25), hood_m, torso_j, bevel=0.04)
    _box(f"{name}_RearHood", (0.74, 0.34, 0.34), (0, 0.27, 0.85), hood_m, torso_j, bevel=0.10)
    for sx in (-1, 1):
        _cyl(f"{name}_Draw_{sx}", 0.012, 0.012, 0.24, (sx * 0.11, -0.265, 0.76), hood_m, torso_j, subsurf=0)
        _box(f"{name}_PackStrapF_{sx}", (0.09, 0.045, 0.70), (sx * 0.30, -0.245, 0.58), pink_m, torso_j, bevel=0.015)
        _box(f"{name}_PackStrapT_{sx}", (0.10, 0.52, 0.045), (sx * 0.30, 0.01, 0.93), pink_m, torso_j, bevel=0.015)

    # Dusty Pink Backpack + Cute Hanging Cream Bunny Plush Charm (`viewer-right in BACK & protruding off rear in LEFT!`)
    _box(f"{name}_PinkPack", (0.62, 0.34, 0.66), (0, 0.37, 0.46), pink_m, torso_j, bevel=0.08)
    _box(f"{name}_PinkPkt", (0.46, 0.12, 0.28), (0, 0.51, 0.34), pink_m, torso_j, bevel=0.04)
    bun = bpy.data.objects.new(f"{name}_BunnyCharm", None)
    bpy.context.collection.objects.link(bun); bun.parent = torso_j; bun.location = (-0.24, 0.57, 0.24)
    _cyl(f"{name}_BunRing", 0.024, 0.024, 0.008, (0, 0, 0.155), ring_m, bun, rot=(math.radians(90), 0, 0), subsurf=0)
    _sphere(f"{name}_BunHead", 0.068, (0, 0, 0.075), hood_m, parent=bun, subsurf=1)
    _sphere(f"{name}_BunBody", 0.062, (0, 0, -0.025), hood_m, scale=(0.92, 0.85, 1.25), parent=bun, subsurf=1)
    for ex in (-1, 1):
        _sphere(f"{name}_BunEar_{ex}", 0.024, (ex * 0.042, 0.0, 0.135), hood_m, scale=(0.75, 0.55, 2.3), parent=bun, subsurf=1, rot=(0, ex * -0.35, 0))
        _sphere(f"{name}_BunArm_{ex}", 0.022, (ex * 0.055, -0.015, 0.00), hood_m, scale=(0.8, 0.8, 1.4), parent=bun, subsurf=0)
        _sphere(f"{name}_BunFoot_{ex}", 0.025, (ex * 0.032, -0.025, -0.10), hood_m, parent=bun, subsurf=0)

    # Full Lush High Bouncy Wavy Ponytail + Ruffled Scrunchie + Hollow Outline Star Clips + Curtain Waves!
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.362, (0, 0.12, 0.41), hair_m, scale=(1.04, 0.90, 0.88), parent=neck_j, subsurf=2)
    # Ruffled cream scrunchie high & clearly visible above crown (`made of 8 overlapping soft puffs`)
    for si in range(8):
        ang = si * (math.tau / 8)
        _sphere(f"{name}_ScrPuff_{si}", 0.076, (math.cos(ang) * 0.12, 0.22 + math.sin(ang) * 0.06, 0.80 + math.sin(ang) * 0.07), hood_m, parent=neck_j, subsurf=1)

    ys_locks = [
        # Lush curtain bangs + long front face-framing tendrils past cheeks
        [(-0.02, -0.29, 0.64, 0.112), (-0.21, -0.35, 0.56, 0.108), (-0.35, -0.26, 0.40, 0.088), (-0.36, -0.10, 0.30, 0.055)],
        [(0.02, -0.29, 0.64, 0.112), (0.21, -0.35, 0.56, 0.108), (0.35, -0.26, 0.40, 0.088), (0.36, -0.10, 0.30, 0.055)],
        [(-0.33, -0.22, 0.40, 0.048), (-0.37, -0.23, 0.20, 0.042), (-0.32, -0.19, 0.00, 0.022)],
        [(0.33, -0.22, 0.40, 0.048), (0.37, -0.23, 0.20, 0.042), (0.32, -0.19, 0.00, 0.022)],
        # Seamless solid overlapping S-wavy ponytail (`7 layered strands, zero daylight gaps in BACK!`)
        [(0.00, 0.22, 0.82, 0.165), (0.04, 0.54, 0.88, 0.195), (-0.06, 0.66, 0.52, 0.205), (0.06, 0.54, 0.12, 0.195), (-0.04, 0.65, -0.26, 0.155), (0.02, 0.56, -0.52, 0.055)],
        [(-0.08, 0.22, 0.80, 0.155), (-0.18, 0.52, 0.84, 0.185), (-0.24, 0.62, 0.48, 0.190), (-0.16, 0.50, 0.10, 0.180), (-0.22, 0.58, -0.24, 0.145), (-0.18, 0.50, -0.48, 0.050)],
        [(0.08, 0.22, 0.80, 0.155), (0.18, 0.52, 0.84, 0.185), (0.24, 0.62, 0.48, 0.190), (0.16, 0.50, 0.10, 0.180), (0.22, 0.58, -0.24, 0.145), (0.18, 0.50, -0.48, 0.050)],
        [(-0.12, 0.22, 0.76, 0.145), (-0.34, 0.46, 0.74, 0.170), (-0.44, 0.48, 0.40, 0.168), (-0.36, 0.36, 0.04, 0.150), (-0.40, 0.42, -0.26, 0.118), (-0.32, 0.34, -0.46, 0.045)],
        [(0.12, 0.22, 0.76, 0.145), (0.34, 0.46, 0.74, 0.170), (0.44, 0.48, 0.40, 0.168), (0.36, 0.36, 0.04, 0.150), (0.40, 0.42, -0.26, 0.118), (0.32, 0.34, -0.46, 0.045)],
        # Outer curls framing both shoulders in FRONT view
        [(-0.14, 0.20, 0.70, 0.125), (-0.42, 0.30, 0.56, 0.142), (-0.49, 0.18, 0.24, 0.140), (-0.45, 0.22, -0.08, 0.112), (-0.40, 0.16, -0.30, 0.042)],
        [(0.14, 0.20, 0.70, 0.125), (0.42, 0.30, 0.56, 0.142), (0.49, 0.18, 0.24, 0.140), (0.45, 0.22, -0.08, 0.112), (0.40, 0.16, -0.30, 0.042)],
    ]
    for i, pts in enumerate(ys_locks):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)
    # Hollow Outline Star Hair Clips pinned cleanly onto bangs!
    for sx in (-1, 1):
        _hollow_star_mesh(f"{name}_Clip_{sx}", 0.065, 0.032, 0.011, (sx * 0.28, -0.295, 0.52), clip_m, neck_j, rot=(0.25, sx * 0.30, math.radians(-28 * sx)))

    iris_amber = mat_gradient_iris("YS_IrisAmber", "#3a1e06", "#8c5218", "#d48c32")
    _add_face(name, neck_j, hair_m, iris_amber, brow_tilt=0.06, lashes=True, mouth="open_happy")

    # Hoodie Sleeves with Twin Brown Horizontal Stripes!
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.68, 0, 0.85)
        _box(f"{name}_UpperArm_{side}", (0.38, 0.40, 0.45), (0, 0, -0.18), hood_m, sh, bevel=0.055)
        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (0, 0, -0.39)
        _box(f"{name}_LowerArm_{side}", (0.38, 0.40, 0.27), (0, 0, -0.125), hood_m, elb, bevel=0.045)
        for sz in (-0.06, -0.14):
            _box(f"{name}_Stripe_{side}_{sz}", (0.395, 0.415, 0.042), (0, 0, sz), brown_m, elb, bevel=0.01)
        _box(f"{name}_Cuff_{side}", (0.40, 0.42, 0.14), (0, 0, -0.25), hood_m, elb, bevel=0.036)
        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.36)
        _box(f"{name}_HandBox_{side}", (0.29, 0.31, 0.17), (0, 0, -0.055), skin_m, hand_j, bevel=0.05)

    # Crisp Dark Cocoa Pleated Skirt (`pure local X tilt BEFORE Z rotation -> zero corner poke!`)
    n_pleats = 20
    for pi in range(n_pleats):
        ang = pi * (math.tau / n_pleats)
        _box(f"{name}_Pleat_{pi}", (0.16, 0.085, 0.34), (math.sin(ang) * 0.41, -math.cos(ang) * 0.235, 0.85), skirt_m, root, bevel=0.012,
             rot=(-0.18, 0.0, ang))
    _box(f"{name}_SkirtCore", (0.84, 0.45, 0.24), (0, 0, 0.91), skirt_m, root, bevel=0.04)

    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.23, 0, -0.04)
        _box(f"{name}_BareThigh_{side}", (0.37, 0.39, 0.34), (0, 0, -0.18), skin_m, hip, bevel=0.05)
        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.35)
        _box(f"{name}_LegWarmer_{side}", (0.46, 0.48, 0.40), (0, 0, -0.18), warm_m, knee, bevel=0.06)
        _box(f"{name}_ShoeBody_{side}", (0.44, 0.55, 0.14), (0, -0.04, -0.44), shoe_m, knee, bevel=0.055)
        _box(f"{name}_ShoeSole_{side}", (0.47, 0.58, 0.10), (0, -0.04, -0.52), sole_m, knee, bevel=0.035)
        for li in range(2):
            _box(f"{name}_Lace_{side}_{li}", (0.24, 0.05, 0.025), (0, -0.14 - li * 0.08, -0.365), shoe_m, knee, bevel=0.008)

    return root


def _render_char(fn_build, out_dir, slug, bg_col="#7c8ba2"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"
    scene.cycles.samples = 44
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600; scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("StudioW")
    scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex(bg_col); bg.inputs["Strength"].default_value = 0.65

    sun = bpy.data.lights.new("Key", "AREA")
    sun.energy = 600.0; sun.size = 5.0; sun.color = (1.0, 0.98, 0.95)
    so = bpy.data.objects.new("Key", sun); bpy.context.collection.objects.link(so)
    so.location = (-3.5, -5.5, 4.5)
    so.rotation_euler = (Vector((0, 0, 1.1)) - so.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 320.0; rim.size = 4.0; rim.color = (0.88, 0.92, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (2.5, 4.5, 3.5)
    ro.rotation_euler = (Vector((0, 0, 1.2)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("Floor", (20, 12, 0.2), (0, 0, -0.1), mat_solid("BgFloor", bg_col, roughness=0.75), bevel=0)
    _box("BackWall", (20, 0.2, 12), (0, 4.5, 5.5), mat_solid("BgWall", bg_col, roughness=0.85), bevel=0)

    fn_build(f"{slug}_Front", loc=(-1.85, 0, 0), yaw_deg=0)
    fn_build(f"{slug}_Left",  loc=(0.0,   0, 0), yaw_deg=-90)
    fn_build(f"{slug}_Back",  loc=(1.85,  0, 0), yaw_deg=180)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f"{slug}_turnaround.blend"))

    cam_d = bpy.data.cameras.new("Cam"); cam_d.lens = 42
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam); scene.camera = cam
    cam.location = (0, -7.8, 1.25)
    cam.rotation_euler = (Vector((0, 0, 1.20)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{slug}_turnaround.png")
    bpy.ops.render.render(write_still=True)

    # Save standalone `.blend` at origin
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn_build(slug, loc=(0, 0, 0), yaw_deg=0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f"{slug}.blend"))


if __name__ == "__main__":
    targets = [
        (build_dad, os.path.join(FAM_DIR, "Dad"), "dad", "#7e8ca2"),
        (build_mom, os.path.join(FAM_DIR, "Mom"), "mom", "#8890ab"),
        (build_younger_brother, os.path.join(FAM_DIR, "Younger Brother"), "younger_brother", "#7c8ba2"),
        (build_younger_sister, os.path.join(FAM_DIR, "Younger Sister"), "younger_sister", "#868ea8"),
    ]
    for fn, d, slug, bgc in targets:
        _render_char(fn, d, slug, bgc)
        print("FINISHED:", slug)
