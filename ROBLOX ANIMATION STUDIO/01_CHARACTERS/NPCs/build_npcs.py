"""Builds all 12 reusable NPCs in Blender 5.3+ Cycles matching both uploaded NPC sheets:
Sheet B (Front/Left/Back): Town Guard, Merchant, Village Elder, Student Glasses, Townsperson Female, Rival Student.
Sheet A (Unique Roles):   Helmet Guard, Student Female, Thug Beanie, Thug Masked, Elder Woman, Town Resident Male.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
NPC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs"
for p in (MC_DIR, FAM_DIR, VIL_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    _hex, mat_solid, mat_cyl_rib_knit, mat_cotton_weave, mat_hair_strands,
    _smooth, _box, _cyl, _sphere, _curved_spike
)
from build_family import _base_rig, _add_arms, _add_cargo_pants_shoes
from build_villains import mat_metal, _draped_cape, _cross_sigil


# ==================== SHARED NPC PARTS ====================
def _npc_face(name, neck_j, hair_m, brow_tilt=0.0, eye_style="oval_dot", mouth="smile",
              scar=False, stubble=False, beard_m=None, freckles=False, half_mask_m=None):
    black_m = mat_solid(f"{name}_Blk", "#121318", roughness=0.25, coat=0.5)
    glint_m = mat_solid(f"{name}_Glint", "#ffffff", roughness=0.05)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.0

    for sx in (-1, 1):
        ex, ey, ez = sx * 0.125, -0.340, 0.345
        if eye_style == "happy_closed":
            mc = bpy.data.curves.new(f"{name}_EyeC_{sx}", type="CURVE")
            mc.dimensions = "3D"; mc.bevel_depth = 0.008; mc.bevel_resolution = 3
            sp = mc.splines.new("NURBS")
            for pi, pt in enumerate([(ex - 0.045, ey, ez - 0.01), (ex, ey - 0.012, ez + 0.022), (ex + 0.045, ey, ez - 0.01)]):
                if pi > 0: sp.points.add(1)
                sp.points[pi].co = (pt[0], pt[1], pt[2], 1.0)
            sp.use_endpoint_u = True
            eo = bpy.data.objects.new(f"{name}_EyeArc_{sx}", mc)
            bpy.context.collection.objects.link(eo); eo.data.materials.append(black_m); eo.parent = neck_j
        else:
            _sphere(f"{name}_EyeO_{sx}", 0.036, (ex, ey, ez), black_m, scale=(0.82, 0.45, 1.32), parent=neck_j, subsurf=0)
            _sphere(f"{name}_EyeDot_{sx}", 0.012, (ex - 0.010, ey - 0.016, ez + 0.016), glint_m, parent=neck_j, subsurf=0)
        _box(f"{name}_Brow_{sx}", (0.118, 0.028, 0.028), (ex, ey - 0.010, ez + 0.088), hair_m, neck_j, bevel=0.008, rot=(0, sx * brow_tilt, 0))

    if scar:
        scar_m = mat_solid(f"{name}_ScarM", "#b87464", roughness=0.5)
        _box(f"{name}_Scar", (0.012, 0.015, 0.09), (-0.18, -0.352, 0.255), scar_m, neck_j, bevel=0.003, rot=(0, 0.35, 0))
    if freckles:
        fm = mat_solid(f"{name}_Freck", "#b8764c", roughness=0.55)
        for sx in (-1, 1):
            for fi, (fx, fz) in enumerate([(0.14, 0.26), (0.18, 0.27), (0.16, 0.23)]):
                _sphere(f"{name}_Fr_{sx}_{fi}", 0.007, (sx * fx, -0.348, fz), fm, scale=(1, 0.4, 1), parent=neck_j, subsurf=0)
    if stubble:
        sm = mat_solid(f"{name}_Stub", "#6e5242", roughness=0.75)
        _box(f"{name}_Must", (0.15, 0.022, 0.026), (0, -0.350, 0.238), sm, neck_j, bevel=0.008)
        for sx in (-1, 0, 1):
            _sphere(f"{name}_ChinSt_{sx}", 0.008, (sx * 0.04, -0.352, 0.145), sm, parent=neck_j, subsurf=0)

    if half_mask_m:
        _cyl(f"{name}_HalfMask", 0.365, 0.365, 0.26, (0, -0.01, 0.19), half_mask_m, neck_j, segs=48, bevel=0.035, subsurf=1)
    elif mouth == "open_happy":
        dm = mat_solid(f"{name}_MouthIn", "#4e181e", roughness=0.45)
        tm = mat_solid(f"{name}_Tongue", "#e66e7a", roughness=0.42)
        wm = mat_solid(f"{name}_Teeth", "#f8f8fa", roughness=0.25)
        _sphere(f"{name}_MouthCav", 0.052, (0, -0.338, 0.205), dm, scale=(1.2, 0.40, 0.78), parent=neck_j)
        _box(f"{name}_UpperTeeth", (0.086, 0.024, 0.018), (0, -0.350, 0.232), wm, neck_j, bevel=0.005)
        _sphere(f"{name}_TongueOrb", 0.032, (0, -0.348, 0.184), tm, scale=(1.25, 0.45, 0.65), parent=neck_j)
    elif mouth == "smirk":
        _box(f"{name}_Smirk", (0.095, 0.02, 0.016), (0.01, -0.350, 0.208), black_m, neck_j, bevel=0.005, rot=(0, -0.14, 0))
    elif mouth == "frown":
        _box(f"{name}_Frown", (0.09, 0.02, 0.016), (0, -0.350, 0.205), black_m, neck_j, bevel=0.005)
    else:
        mc = bpy.data.curves.new(f"{name}_MouthC", type="CURVE")
        mc.dimensions = "3D"; mc.bevel_depth = 0.008; mc.bevel_resolution = 4
        sp = mc.splines.new("NURBS")
        for i, pt in enumerate([(-0.045, -0.344, 0.214), (0, -0.353, 0.194), (0.045, -0.344, 0.214)]):
            if i > 0: sp.points.add(1)
            sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        sp.use_endpoint_u = True
        mo = bpy.data.objects.new(f"{name}_Mouth", mc)
        bpy.context.collection.objects.link(mo); mo.data.materials.append(black_m); mo.parent = neck_j

    if beard_m:
        _cyl(f"{name}_BeardWrap", 0.362, 0.362, 0.16, (0, 0, 0.14), beard_m, neck_j, segs=56, bevel=0.05, subsurf=1)
        _box(f"{name}_ChinBeard", (0.34, 0.16, 0.22), (0, -0.30, 0.06), beard_m, neck_j, bevel=0.06)
        _box(f"{name}_Mustache", (0.28, 0.06, 0.065), (0, -0.348, 0.238), beard_m, neck_j, bevel=0.025)
        for sx in (-1, 1):
            _cyl(f"{name}_SideBeard_{sx}", 0.072, 0.072, 0.26, (sx * 0.31, -0.14, 0.25), beard_m, neck_j, bevel=0.028, subsurf=1)


def _npc_short_hair(name, neck_j, hair_m, spiky=False):
    _sphere(f"{name}_HairDome", 0.386, (0, 0.01, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.370, (0, 0.12, 0.40), hair_m, scale=(1.03, 0.90, 0.94), parent=neck_j, subsurf=2)
    lift = 0.07 if spiky else 0.0
    waves = [
        [(-0.04, -0.27, 0.67, 0.120), (-0.21, -0.35, 0.57 + lift * 0.5, 0.108), (-0.35, -0.26, 0.45, 0.052)],
        [(0.04, -0.27, 0.67, 0.120), (0.21, -0.35, 0.57 + lift * 0.5, 0.108), (0.35, -0.26, 0.45, 0.052)],
        [(-0.05, -0.18, 0.74, 0.122), (-0.20, -0.23, 0.79 + lift, 0.100), (-0.32, -0.12, 0.73, 0.044)],
        [(0.04, -0.16, 0.75, 0.124), (0.18, -0.22, 0.80 + lift, 0.102), (0.32, -0.10, 0.74, 0.044)],
        [(-0.24, 0.02, 0.72, 0.120), (-0.36, 0.06, 0.66, 0.100), (-0.39, 0.22, 0.54, 0.046)],
        [(0.24, 0.02, 0.72, 0.120), (0.36, 0.06, 0.66, 0.100), (0.39, 0.22, 0.54, 0.046)],
        [(-0.20, 0.22, 0.58, 0.122), (-0.28, 0.39, 0.45, 0.105), (-0.28, 0.37, 0.22, 0.048)],
        [(0.00, 0.25, 0.60, 0.130), (0.02, 0.42, 0.46, 0.112), (0.00, 0.39, 0.22, 0.050)],
        [(0.20, 0.22, 0.58, 0.122), (0.28, 0.39, 0.45, 0.105), (0.28, 0.37, 0.22, 0.048)],
    ]
    for i, pts in enumerate(waves):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)


def _npc_bun_hair(name, neck_j, hair_m, bun_z=0.58, bun_y=0.38):
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.365, (0, 0.12, 0.41), hair_m, scale=(1.04, 0.90, 0.88), parent=neck_j, subsurf=2)
    _sphere(f"{name}_Bun", 0.185, (0, bun_y, bun_z), hair_m, scale=(1.12, 0.95, 1.0), parent=neck_j, subsurf=2)
    for i, pts in enumerate([
        [(-0.02, -0.28, 0.65, 0.118), (-0.22, -0.35, 0.56, 0.112), (-0.36, -0.24, 0.38, 0.088), (-0.33, -0.10, 0.22, 0.036)],
        [(0.02, -0.28, 0.65, 0.118), (0.22, -0.35, 0.56, 0.112), (0.36, -0.24, 0.38, 0.088), (0.33, -0.10, 0.22, 0.036)],
        [(-0.28, -0.06, 0.56, 0.102), (-0.34, 0.12, 0.48, 0.092), (-0.18, 0.34, 0.48, 0.055)],
        [(0.28, -0.06, 0.56, 0.102), (0.34, 0.12, 0.48, 0.092), (0.18, 0.34, 0.48, 0.055)],
    ]):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)


def _npc_backpack(name, torso_j, pack_m, buckle_m):
    for sx in (-1, 1):
        _box(f"{name}_BkStrF_{sx}", (0.09, 0.045, 0.70), (sx * 0.31, -0.255, 0.58), pack_m, torso_j, bevel=0.015)
        _box(f"{name}_BkStrT_{sx}", (0.10, 0.54, 0.045), (sx * 0.31, 0.01, 0.94), pack_m, torso_j, bevel=0.015)
    _box(f"{name}_Backpack", (0.62, 0.32, 0.66), (0, 0.37, 0.48), pack_m, torso_j, bevel=0.08)
    _box(f"{name}_BkFlap", (0.63, 0.18, 0.22), (0, 0.46, 0.66), pack_m, torso_j, bevel=0.045)
    for sx in (-1, 1):
        _box(f"{name}_BkStrap_{sx}", (0.055, 0.04, 0.26), (sx * 0.15, 0.555, 0.54), pack_m, torso_j, bevel=0.01)
        _box(f"{name}_BkBkl_{sx}", (0.08, 0.045, 0.06), (sx * 0.15, 0.56, 0.44), buckle_m, torso_j, bevel=0.008)


def _npc_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=False):
    _box(f"{name}_PelvisBridge", (0.90, 0.49, 0.14), (0, 0, -0.02), pants_m, pelvis, bevel=0.04)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=pockets)


# ==================== 12 NPC BUILDERS ====================
# 1. Town Guard (Crimson Scarf & Tattered Cape, Steel Pauldrons, Cheek Scar)
def build_town_guard(name="TownGuard", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("TG_Skin", "#e6bba0", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("TG_Hair", "#492f1e", "#2b1a0e")
    tunic_m = mat_cotton_weave("TG_Tunic", "#27272e", "#1b1b22", bump_str=0.08)
    scarf_m = mat_cotton_weave("TG_Crimson", "#6f1d27", "#4d1219", bump_str=0.09)
    steel_m = mat_metal("TG_Steel", "#5e636e", roughness=0.28)
    leath_m = mat_solid("TG_Leather", "#4b3222", roughness=0.52)
    bkl_m = mat_metal("TG_Buckle", "#989da8", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Tunic", (0.94, 0.50, 0.90), (0, 0, 0.46), tunic_m, torso_j, bevel=0.055)
    _cyl(f"{name}_Scarf", 0.34, 0.42, 0.22, (0, 0, 0.91), scarf_m, torso_j, bevel=0.06)
    _draped_cape(f"{name}_CapeB", 0.72, 1.05, 1.18, 0.05, 6, (0, 0.33, 0.34), scarf_m, torso_j, rot=(math.radians(11), 0, 0))
    _box(f"{name}_ChestStrap", (0.12, 0.52, 0.96), (0.04, 0, 0.52), leath_m, torso_j, bevel=0.02, rot=(0, math.radians(38), 0))
    _box(f"{name}_Belt", (0.98, 0.53, 0.10), (0, 0, 0.22), leath_m, torso_j, bevel=0.02)
    _box(f"{name}_Bkl", (0.14, 0.05, 0.12), (0, -0.27, 0.22), bkl_m, torso_j, bevel=0.01)
    for sx in (-1, 1):
        _box(f"{name}_BeltPkt_{sx}", (0.18, 0.08, 0.16), (sx * 0.24, -0.27, 0.18), leath_m, torso_j, bevel=0.015)
        for pzi, pw in enumerate([(0.88, 0.46), (0.79, 0.43)]):
            _box(f"{name}_Paul_{sx}_{pzi}", (pw[1], 0.48, 0.10), (sx * 0.67, 0, pw[0]), steel_m, torso_j, bevel=0.035, rot=(0, sx * -0.18, 0))
    _npc_short_hair(name, neck_j, hair_m, spiky=True)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.16, mouth="frown", scar=True)
    _add_arms(name, torso_j, skin_m, steel_m, tunic_m, steel_m)
    _npc_pants_shoes(name, pelvis, tunic_m, leath_m, leath_m, pockets=False)
    return root


# 2. Merchant (Cream Tied Headband, Apron w/ Back Bow & Pouches, Stubble)
def build_merchant(name="Merchant", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("MC_Skin", "#e6bba0", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("MC_Hair", "#5a3c28", "#3a2416")
    shirt_m = mat_cotton_weave("MC_Shirt", "#5e4638", "#483428", bump_str=0.08)
    apron_m = mat_cotton_weave("MC_Apron", "#dfd4c1", "#cabca6", bump_str=0.08)
    belt_m = mat_solid("MC_Belt", "#4d3324", roughness=0.52)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Shirt", (0.94, 0.50, 0.90), (0, 0, 0.46), shirt_m, torso_j, bevel=0.055)
    _box(f"{name}_ApronBib", (0.58, 0.06, 0.54), (0, -0.255, 0.56), apron_m, torso_j, bevel=0.025)
    _box(f"{name}_ApronSkirtF", (0.64, 0.045, 0.44), (0, -0.275, -0.02), apron_m, torso_j, bevel=0.02)
    _box(f"{name}_ApronBelt", (0.98, 0.52, 0.08), (0, 0, 0.24), belt_m, torso_j, bevel=0.02)
    for sx in (-1, 1):
        _box(f"{name}_ApronStr_{sx}", (0.075, 0.54, 0.04), (sx * 0.24, 0, 0.93), apron_m, torso_j, bevel=0.01)
        _box(f"{name}_ToolPkt_{sx}", (0.18, 0.08, 0.20), (sx * 0.24, -0.285, 0.14), belt_m, torso_j, bevel=0.015)
    # Back apron knot & trailing tails (`BACK` view!)
    _sphere(f"{name}_ApronKnotB", 0.065, (0, 0.27, 0.24), apron_m, parent=torso_j, subsurf=1)
    for sx in (-1, 1):
        _box(f"{name}_ApronTailB_{sx}", (0.08, 0.03, 0.34), (sx * 0.07, 0.285, 0.09), apron_m, torso_j, bevel=0.01, rot=(0.12, 0, sx * 0.25))

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    # Cream Cloth Headband sitting CLEARLY over brow & hair sides + Back Knot Tails!
    _cyl(f"{name}_Headband", 0.402, 0.402, 0.12, (0, 0.01, 0.52), apron_m, neck_j, segs=48, bevel=0.03, subsurf=1)
    _sphere(f"{name}_BandKnot", 0.075, (0, 0.41, 0.52), apron_m, parent=neck_j, subsurf=1)
    for sx in (-1, 1):
        _box(f"{name}_BandTail_{sx}", (0.075, 0.03, 0.24), (sx * 0.07, 0.43, 0.40), apron_m, neck_j, bevel=0.01, rot=(0.18, 0, sx * 0.35))
    _npc_face(name, neck_j, hair_m, mouth="open_happy", stubble=True)
    _add_arms(name, torso_j, skin_m, shirt_m, shirt_m, shirt_m)
    _npc_pants_shoes(name, pelvis, shirt_m, belt_m, belt_m, pockets=False)
    return root


# 3. Village Elder (Long Wavy Grey Hair + Full Beard, Plum Rune Robe & Shawl)
def build_village_elder(name="VillageElder", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("VE_Skin", "#e8c0a6", roughness=0.48, sss=0.14)
    hair_m = mat_hair_strands("VE_Hair", "#d0d4dc", "#9ca2ad")
    robe_m = mat_cotton_weave("VE_PlumRobe", "#322736", "#231b26", bump_str=0.08)
    trim_m = mat_cotton_weave("VE_CreamTrim", "#dcd2be", "#c4b8a2", bump_str=0.06)
    belt_m = mat_solid("VE_Belt", "#423026", roughness=0.52)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.98, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_InnerTunic", (0.50, 0.48, 0.90), (0, -0.02, 0.46), trim_m, torso_j, bevel=0.04)
    _box(f"{name}_RobeBack", (0.96, 0.24, 0.92), (0, 0.14, 0.46), robe_m, torso_j, bevel=0.06)
    _cyl(f"{name}_Shawl", 0.36, 0.45, 0.24, (0, 0, 0.90), robe_m, torso_j, bevel=0.06)
    _draped_cape(f"{name}_ShawlB", 0.78, 1.05, 1.24, 0.05, 6, (0, 0.33, 0.28), robe_m, torso_j, rot=(math.radians(11), 0, 0))
    _box(f"{name}_Belt", (0.98, 0.53, 0.09), (0, 0, 0.24), belt_m, torso_j, bevel=0.02)
    for sx in (-1, 1):
        _box(f"{name}_RobeFront_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), robe_m, torso_j, bevel=0.045)
        _box(f"{name}_RuneTrim_{sx}", (0.045, 0.03, 0.88), (sx * 0.14, -0.275, 0.46), trim_m, torso_j, bevel=0.006)
        _draped_cape(f"{name}_RobeSkirt_{sx}", 0.30, 0.38, 0.72, 0.045, 3, (sx * 0.28, -0.255, -0.08), robe_m, torso_j, rot=(math.radians(-6), 0, 0))

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    _npc_face(name, neck_j, hair_m, brow_tilt=0.05, beard_m=hair_m)
    _add_arms(name, torso_j, skin_m, robe_m, robe_m, trim_m)
    _npc_pants_shoes(name, pelvis, robe_m, belt_m, belt_m, pockets=False)
    return root


# 4. Student Glasses (Messy Black Hair, Round Wire Glasses, Cream Sweater-Vest, Brown Backpack)
def build_student_glasses(name="StudentGlasses", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("SG_Skin", "#eec2a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("SG_Hair", "#1e2026", "#111216")
    vest_m = mat_cyl_rib_knit("SG_Vest", "#ded5c3", "#cabfa9", rib_count=30.0, bump_str=0.18)
    shirt_m = mat_solid("SG_White", "#f4f4f6", roughness=0.5)
    tie_m = mat_solid("SG_Tie", "#46353a", roughness=0.55)
    pants_m = mat_cotton_weave("SG_Pants", "#2a2b30", "#1e1f23", bump_str=0.07)
    pack_m = mat_solid("SG_BrownPack", "#4d3528", roughness=0.55)
    frame_m = mat_solid("SG_Frames", "#15161a", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.96, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Vest", (0.94, 0.50, 0.90), (0, 0, 0.46), vest_m, torso_j, bevel=0.055)
    _box(f"{name}_ShirtV", (0.28, 0.04, 0.24), (0, -0.245, 0.80), shirt_m, torso_j, bevel=0.015)
    _box(f"{name}_Tie", (0.08, 0.03, 0.24), (0, -0.265, 0.72), tie_m, torso_j, bevel=0.01)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    _npc_face(name, neck_j, hair_m, mouth="smile")
    # Round Black Wireframe Glasses!
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.095, minor_radius=0.010, major_segments=24, minor_segments=8, location=(sx * 0.135, -0.375, 0.345))
        gl = bpy.context.active_object; gl.name = f"{name}_Lens_{sx}"
        gl.rotation_euler = (math.radians(90), 0, 0); gl.data.materials.append(frame_m); gl.parent = neck_j
        _box(f"{name}_Temple_{sx}", (0.012, 0.34, 0.014), (sx * 0.23, -0.21, 0.355), frame_m, neck_j, bevel=0.003)
    _box(f"{name}_Bridge", (0.08, 0.012, 0.014), (0, -0.378, 0.355), frame_m, neck_j, bevel=0.003)

    _add_arms(name, torso_j, skin_m, shirt_m, shirt_m, shirt_m)
    _npc_backpack(name, torso_j, pack_m, vest_m)
    _npc_pants_shoes(name, pelvis, pants_m, shirt_m, shirt_m, pockets=False)
    return root


# 5. Townsperson Female (Chestnut Wavy Bun, Plum Puff-Sleeve Dress, Cream Tied Apron)
def build_townsperson_f(name="TownspersonF", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("TF_Skin", "#eec0a2", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("TF_Hair", "#4a2f20", "#2d1a0f")
    top_m = mat_cotton_weave("TF_PlumTop", "#634b54", "#4d3940", bump_str=0.07)
    skirt_m = mat_cotton_weave("TF_BrnSkirt", "#523c2c", "#3f2c20", bump_str=0.07)
    apron_m = mat_cotton_weave("TF_Apron", "#e8dfd0", "#d4c8b6", bump_str=0.07)
    shoe_m = mat_solid("TF_Shoes", "#422d21", roughness=0.48)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.95, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Bodice", (0.92, 0.49, 0.88), (0, 0, 0.46), top_m, torso_j, bevel=0.055)
    _box(f"{name}_ApronBib", (0.52, 0.05, 0.48), (0, -0.255, 0.56), apron_m, torso_j, bevel=0.02)
    _box(f"{name}_Skirt", (0.98, 0.54, 0.64), (0, 0, 0.68), skirt_m, root, bevel=0.06)
    _box(f"{name}_ApronF", (0.66, 0.045, 0.54), (0, -0.275, 0.68), apron_m, root, bevel=0.025)
    # Cute back apron waist tie + bow (`BACK` view!)
    _box(f"{name}_ApronBandB", (0.98, 0.55, 0.08), (0, 0, 0.94), apron_m, root, bevel=0.02)
    _sphere(f"{name}_ApronBowB", 0.07, (0, 0.29, 0.94), apron_m, parent=root, subsurf=1)
    for sx in (-1, 1):
        _box(f"{name}_BowTail_{sx}", (0.08, 0.03, 0.34), (sx * 0.07, 0.30, 0.78), apron_m, root, bevel=0.01, rot=(0.12, 0, sx * 0.25))

    _npc_bun_hair(name, neck_j, hair_m, bun_z=0.55, bun_y=0.38)
    _npc_face(name, neck_j, hair_m, mouth="smile")
    _add_arms(name, torso_j, skin_m, top_m, top_m, apron_m)
    _npc_pants_shoes(name, pelvis, skin_m, shoe_m, shoe_m, pockets=False)
    return root


# 6. Rival Student (Smirking Blonde Hair, Freckles, Navy Gold-Piped Blazer & Crest)
def build_rival_student(name="RivalStudent", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("RS_Skin", "#e8bfa2", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("RS_Hair", "#bd9666", "#8c693e")
    navy_m = mat_cotton_weave("RS_Navy", "#252e42", "#1a2130", bump_str=0.06)
    gold_m = mat_solid("RS_GoldPiping", "#d6c8a8", roughness=0.4)
    shirt_m = mat_solid("RS_White", "#f4f4f6", roughness=0.48)
    tie_m = mat_solid("RS_CrimsonTie", "#6d2028", roughness=0.52)
    pants_m = mat_cotton_weave("RS_Pants", "#292a30", "#1c1d22", bump_str=0.07)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Shirt", (0.44, 0.46, 0.88), (0, -0.02, 0.46), shirt_m, torso_j, bevel=0.03)
    _box(f"{name}_Tie", (0.085, 0.03, 0.48), (0, -0.265, 0.58), tie_m, torso_j, bevel=0.01)
    _box(f"{name}_BlazerB", (0.96, 0.24, 0.90), (0, 0.14, 0.46), navy_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_BlazerP_{sx}", (0.35, 0.36, 0.90), (sx * 0.30, -0.09, 0.46), navy_m, torso_j, bevel=0.045)
        _box(f"{name}_Piping_{sx}", (0.025, 0.025, 0.88), (sx * 0.13, -0.27, 0.46), gold_m, torso_j, bevel=0.005)
    _box(f"{name}_Crest", (0.11, 0.03, 0.13), (0.32, -0.275, 0.64), gold_m, torso_j, bevel=0.015)

    _npc_short_hair(name, neck_j, hair_m, spiky=True)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.15, mouth="smirk", freckles=True)
    _add_arms(name, torso_j, skin_m, navy_m, navy_m, shirt_m)
    _npc_pants_shoes(name, pelvis, pants_m, pants_m, gold_m, pockets=False)
    return root


# 7. Helmet Guard (Steel Kettle Helmet + Silver Shield Cross Surcoat)
def build_helmet_guard(name="HelmetGuard", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("HG_Skin", "#e6bba0", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("HG_Hair", "#362216", "#20130b")
    navy_m = mat_cotton_weave("HG_Navy", "#262d3d", "#1b202c", bump_str=0.08)
    steel_m = mat_metal("HG_Steel", "#686e7a", roughness=0.28)
    silver_m = mat_metal("HG_Silver", "#bcc2ce", roughness=0.22)
    leath_m = mat_solid("HG_Leather", "#3a291f", roughness=0.52)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Surcoat", (0.94, 0.50, 0.90), (0, 0, 0.46), navy_m, torso_j, bevel=0.055)
    _box(f"{name}_Shield", (0.32, 0.05, 0.36), (0, -0.265, 0.58), silver_m, torso_j, bevel=0.035)
    _box(f"{name}_ShieldIn", (0.26, 0.055, 0.30), (0, -0.268, 0.58), navy_m, torso_j, bevel=0.025)
    _cross_sigil(f"{name}_ShieldCr", 0.55, (0, -0.295, 0.59), silver_m, torso_j)
    _box(f"{name}_Belt", (0.98, 0.53, 0.10), (0, 0, 0.22), leath_m, torso_j, bevel=0.02)
    _box(f"{name}_Bkl", (0.14, 0.05, 0.12), (0, -0.27, 0.22), silver_m, torso_j, bevel=0.01)
    for sx in (-1, 1):
        _box(f"{name}_Paul_{sx}", (0.46, 0.48, 0.14), (sx * 0.67, 0, 0.87), steel_m, torso_j, bevel=0.04, rot=(0, sx * -0.18, 0))

    # Steel Dome Kettle Helmet!
    _sphere(f"{name}_HelmDome", 0.405, (0, 0.0, 0.54), steel_m, scale=(1.04, 1.06, 0.82), parent=neck_j, subsurf=2)
    _cyl(f"{name}_HelmBrim", 0.50, 0.44, 0.05, (0, 0.0, 0.52), steel_m, neck_j, bevel=0.015, subsurf=1)
    _cyl(f"{name}_HelmFinial", 0.035, 0.008, 0.10, (0, 0.0, 0.90), silver_m, neck_j, subsurf=0)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.10, mouth="frown")
    _add_arms(name, torso_j, skin_m, steel_m, navy_m, steel_m)
    _npc_pants_shoes(name, pelvis, navy_m, leath_m, leath_m, pockets=False)
    return root


# 8. Student Female (Long Black Hair, Navy Gold-Piped Blazer, Crimson Ribbon Bow, Pleated Skirt)
def build_student_f(name="StudentF", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("SF_Skin", "#eec2a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("SF_Hair", "#1b1c22", "#101015")
    navy_m = mat_cotton_weave("SF_Navy", "#252e42", "#1a2130", bump_str=0.06)
    gold_m = mat_solid("SF_Gold", "#d6c8a8", roughness=0.4)
    shirt_m = mat_solid("SF_White", "#f4f4f6", roughness=0.48)
    bow_m = mat_solid("SF_BowRed", "#732028", roughness=0.50)
    pack_m = mat_solid("SF_BrownPack", "#5e4332", roughness=0.55)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.94, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Shirt", (0.44, 0.46, 0.88), (0, -0.02, 0.46), shirt_m, torso_j, bevel=0.03)
    # Crimson Ribbon Bow!
    _sphere(f"{name}_BowKnot", 0.045, (0, -0.265, 0.78), bow_m, parent=torso_j, subsurf=0)
    for sx in (-1, 1):
        _box(f"{name}_BowLp_{sx}", (0.11, 0.03, 0.065), (sx * 0.065, -0.265, 0.79), bow_m, torso_j, bevel=0.012, rot=(0, sx * -0.25, 0))
    _box(f"{name}_BlazerB", (0.94, 0.24, 0.88), (0, 0.14, 0.46), navy_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_BlazerP_{sx}", (0.34, 0.36, 0.88), (sx * 0.30, -0.09, 0.46), navy_m, torso_j, bevel=0.045)
        _box(f"{name}_Piping_{sx}", (0.025, 0.025, 0.86), (sx * 0.13, -0.27, 0.46), gold_m, torso_j, bevel=0.005)
    _box(f"{name}_Crest", (0.10, 0.03, 0.12), (0.31, -0.275, 0.64), gold_m, torso_j, bevel=0.012)

    # Long Black Cascading Hair (`clear behind backpack` + full nape coverage!)
    _sphere(f"{name}_HairDome", 0.382, (0, 0.02, 0.55), hair_m, scale=(1.04, 1.07, 0.74), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBackCap", 0.368, (0, 0.12, 0.38), hair_m, scale=(1.04, 0.90, 0.96), parent=neck_j, subsurf=2)
    _box(f"{name}_BackHair", (0.78, 0.14, 0.88), (0, 0.24, 0.0), hair_m, neck_j, bevel=0.06, subsurf=1)
    for i, pts in enumerate([
        [(-0.02, -0.29, 0.64, 0.112), (-0.21, -0.35, 0.55, 0.105), (-0.34, -0.25, 0.38, 0.08), (-0.35, -0.18, 0.15, 0.035)],
        [(0.02, -0.29, 0.64, 0.112), (0.21, -0.35, 0.55, 0.105), (0.34, -0.25, 0.38, 0.08), (0.35, -0.18, 0.15, 0.035)],
    ]):
        _curved_spike(f"{name}_HairW_{i}", pts, hair_m, neck_j)
    _npc_face(name, neck_j, hair_m, mouth="smile")
    _add_arms(name, torso_j, skin_m, navy_m, navy_m, shirt_m)
    _npc_backpack(name, torso_j, pack_m, gold_m)

    # Full Wrap Pleated Navy Skirt (`completely wraps bare thighs!`) + White Socks & Loafers
    for pi in range(20):
        ang = pi * (math.tau / 20)
        _box(f"{name}_Pleat_{pi}", (0.18, 0.085, 0.36), (math.sin(ang) * 0.48, -math.cos(ang) * 0.275, 0.83), navy_m, root, bevel=0.012, rot=(-0.18, 0.0, ang))
    _box(f"{name}_SkirtCore", (0.96, 0.54, 0.34), (0, 0, 0.86), navy_m, root, bevel=0.04)
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None); bpy.context.collection.objects.link(hip); hip.parent = pelvis; hip.location = (sx * 0.23, 0, -0.04)
        _box(f"{name}_BareLeg_{side}", (0.37, 0.39, 0.56), (0, 0, -0.28), skin_m, hip, bevel=0.05)
        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None); bpy.context.collection.objects.link(knee); knee.parent = hip; knee.location = (0, 0, -0.43)
        _box(f"{name}_Sock_{side}", (0.39, 0.41, 0.26), (0, 0, -0.24), shirt_m, knee, bevel=0.035)
        _box(f"{name}_Loafer_{side}", (0.43, 0.55, 0.14), (0, -0.04, -0.39), bow_m, knee, bevel=0.05)
        _box(f"{name}_Sole_{side}", (0.45, 0.57, 0.08), (0, -0.04, -0.47), gold_m, knee, bevel=0.025)
    return root


# 9. Thug Beanie (Ribbed Black Beanie, Sleeveless Vest, Bare Arms + Wrist Wraps, Cheek Scar)
def build_thug_beanie(name="ThugBeanie", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("TB_Skin", "#e6bba0", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("TB_Hair", "#1e1e22", "#121216")
    beanie_m = mat_cyl_rib_knit("TB_Beanie", "#222328", "#16171a", rib_count=32.0, bump_str=0.22)
    vest_m = mat_cotton_weave("TB_Vest", "#212126", "#16161a", bump_str=0.09)
    wrap_m = mat_cotton_weave("TB_Wrap", "#d8ceb8", "#c2b69e", bump_str=0.10)
    silver_m = mat_metal("TB_Silver", "#cfd5df", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.03, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_InnerBlk", (0.50, 0.48, 0.88), (0, -0.02, 0.46), vest_m, torso_j, bevel=0.04)
    _box(f"{name}_VestB", (0.94, 0.24, 0.88), (0, 0.14, 0.46), vest_m, torso_j, bevel=0.05)
    for sx in (-1, 1):
        _box(f"{name}_VestP_{sx}", (0.34, 0.36, 0.88), (sx * 0.30, -0.09, 0.46), vest_m, torso_j, bevel=0.04)
    _box(f"{name}_Belt", (0.98, 0.52, 0.09), (0, 0, 0.08), vest_m, torso_j, bevel=0.02)
    _box(f"{name}_Bkl", (0.14, 0.05, 0.105), (0, -0.27, 0.08), silver_m, torso_j, bevel=0.01)
    for sx in (-1, 1):
        _cyl(f"{name}_Chain_{sx}", 0.006, 0.006, 0.24, (sx * 0.065, -0.255, 0.78), silver_m, torso_j, rot=(0, sx * 0.48, 0), subsurf=0)

    # Ribbed Knit Beanie!
    _sphere(f"{name}_BeanieDome", 0.388, (0, 0.01, 0.62), beanie_m, scale=(1.02, 1.04, 0.75), parent=neck_j, subsurf=2)
    _cyl(f"{name}_BeanieCuff", 0.398, 0.398, 0.14, (0, 0.01, 0.53), beanie_m, neck_j, bevel=0.04, subsurf=1)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.16, mouth="frown", scar=True, stubble=True)
    # Sleeveless muscular bare arms w/ Beige Bandage Wrist Wraps!
    _add_arms(name, torso_j, skin_m, skin_m, skin_m, wrap_m)
    _npc_pants_shoes(name, pelvis, vest_m, vest_m, silver_m, pockets=True)
    return root


# 10. Thug Masked (Wild Black Hair, Half-Mask, Sleeveless Strap Vest, Shoulder Tattoo)
def build_thug_masked(name="ThugMasked", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("TM_Skin", "#e4b89c", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("TM_Hair", "#1b1c20", "#0f1014")
    vest_m = mat_cotton_weave("TM_Vest", "#2c2b30", "#1e1e22", bump_str=0.08)
    mask_m = mat_cotton_weave("TM_Mask", "#18181c", "#101014", bump_str=0.08)
    ink_m = mat_solid("TM_Tattoo", "#2d323b", roughness=0.55)
    steel_m = mat_metal("TM_Steel", "#808694", roughness=0.28)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Vest", (0.94, 0.50, 0.88), (0, 0, 0.46), vest_m, torso_j, bevel=0.055)
    _box(f"{name}_ChestStr", (0.14, 0.52, 0.94), (-0.06, 0, 0.52), mask_m, torso_j, bevel=0.02, rot=(0, math.radians(-35), 0))
    _box(f"{name}_Belt", (0.98, 0.53, 0.095), (0, 0, 0.08), vest_m, torso_j, bevel=0.02)
    _box(f"{name}_Bkl", (0.14, 0.05, 0.11), (0, -0.27, 0.08), steel_m, torso_j, bevel=0.01)

    _npc_short_hair(name, neck_j, hair_m, spiky=True)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.18, half_mask_m=mask_m)
    _add_arms(name, torso_j, skin_m, skin_m, mask_m, mask_m)
    # Shoulder Tribal Tattoo Band on Viewer-Left (`-X` arm)!
    arm_r = bpy.data.objects[f"{name}_Shoulder_R"]
    _box(f"{name}_TattooRing", (0.39, 0.41, 0.09), (0, 0, -0.14), ink_m, arm_r, bevel=0.02)
    _npc_pants_shoes(name, pelvis, mask_m, mask_m, steel_m, pockets=True)
    return root


# 11. Elder Woman (Silver Bun, Happy Closed Eyes, Cream Knitted Shawl)
def build_elder_woman(name="ElderWoman", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("EW_Skin", "#eec2a6", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("EW_Hair", "#ccd0d8", "#9ca2ad")
    shawl_m = mat_cyl_rib_knit("EW_Shawl", "#e8dfd0", "#d4c8b4", rib_count=26.0, bump_str=0.20)
    dress_m = mat_cotton_weave("EW_Dress", "#4f382b", "#3b281f", bump_str=0.08)
    shoe_m = mat_solid("EW_Shoes", "#3b2a20", roughness=0.48)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.92, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_DressBody", (0.94, 0.50, 0.88), (0, 0, 0.46), dress_m, torso_j, bevel=0.06)
    # Soft Smooth Cozy Knit Shoulder Shawl wrapping chest & upper back cleanly!
    _box(f"{name}_ShawlChest", (0.98, 0.54, 0.44), (0, 0, 0.72), shawl_m, torso_j, bevel=0.08)
    _cyl(f"{name}_ShawlNeck", 0.34, 0.42, 0.16, (0, 0, 0.90), shawl_m, torso_j, bevel=0.06)
    _box(f"{name}_Skirt", (0.98, 0.54, 0.64), (0, 0, 0.68), dress_m, root, bevel=0.06)

    _npc_bun_hair(name, neck_j, hair_m, bun_z=0.68, bun_y=0.34)
    _npc_face(name, neck_j, hair_m, eye_style="happy_closed", mouth="smile")
    _add_arms(name, torso_j, skin_m, shawl_m, dress_m, dress_m)
    _npc_pants_shoes(name, pelvis, skin_m, shoe_m, shoe_m, pockets=False)
    return root


# 12. Town Resident Male (Cream Linen Shirt, Brown Vest, Buckled Belt)
def build_town_resident_m(name="TownResidentM", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("RM_Skin", "#e8bfa2", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("RM_Hair", "#3d2618", "#26160c")
    shirt_m = mat_cotton_weave("RM_Linen", "#e2d7c4", "#ccc0ac", bump_str=0.07)
    vest_m = mat_cotton_weave("RM_Vest", "#493528", "#36261c", bump_str=0.08)
    pants_m = mat_cotton_weave("RM_Pants", "#382a20", "#281e16", bump_str=0.08)
    bkl_m = mat_metal("RM_Buckle", "#989da8", roughness=0.28)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Shirt", (0.50, 0.48, 0.90), (0, -0.02, 0.46), shirt_m, torso_j, bevel=0.04)
    _box(f"{name}_VestB", (0.94, 0.24, 0.90), (0, 0.14, 0.46), vest_m, torso_j, bevel=0.055)
    for sx in (-1, 1):
        _box(f"{name}_VestP_{sx}", (0.34, 0.36, 0.90), (sx * 0.30, -0.09, 0.46), vest_m, torso_j, bevel=0.045)
    _box(f"{name}_Belt", (0.98, 0.52, 0.09), (0, 0, 0.08), vest_m, torso_j, bevel=0.02)
    _box(f"{name}_Bkl", (0.14, 0.05, 0.105), (0, -0.27, 0.08), bkl_m, torso_j, bevel=0.01)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.06, mouth="frown", stubble=True)
    _add_arms(name, torso_j, skin_m, shirt_m, shirt_m, shirt_m)
    _npc_pants_shoes(name, pelvis, pants_m, vest_m, vest_m, pockets=False)
    return root


# ==================== RENDER ENGINE ====================
def _render_npc(fn_build, out_dir, slug, bg_col="#6f7a92"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600; scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("NpcStudioW")
    scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex(bg_col); bg.inputs["Strength"].default_value = 0.62

    key = bpy.data.lights.new("Key", "AREA")
    key.energy = 600.0; key.size = 5.0; key.color = (1.0, 0.98, 0.95)
    ko = bpy.data.objects.new("Key", key); bpy.context.collection.objects.link(ko)
    ko.location = (-3.5, -5.5, 4.5)
    ko.rotation_euler = (Vector((0, 0, 1.1)) - ko.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 340.0; rim.size = 4.0; rim.color = (0.88, 0.92, 1.0)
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

    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn_build(slug, loc=(0, 0, 0), yaw_deg=0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f"{slug}.blend"))


if __name__ == "__main__":
    targets = [
        (build_town_guard,      os.path.join(NPC_DIR, "Town Guard"),         "town_guard",      "#545c70"),
        (build_merchant,        os.path.join(NPC_DIR, "Merchant"),           "merchant",        "#666e82"),
        (build_village_elder,   os.path.join(NPC_DIR, "Village Elder"),      "village_elder",   "#586075"),
        (build_student_glasses, os.path.join(NPC_DIR, "Student Glasses"),    "student_glasses", "#6d7890"),
        (build_townsperson_f,   os.path.join(NPC_DIR, "Townsperson Female"), "townsperson_f",   "#6b7389"),
        (build_rival_student,   os.path.join(NPC_DIR, "Rival Student"),      "rival_student",   "#606a82"),
        (build_helmet_guard,    os.path.join(NPC_DIR, "Helmet Guard"),       "helmet_guard",    "#50586c"),
        (build_student_f,       os.path.join(NPC_DIR, "Student Female"),     "student_f",       "#6a748c"),
        (build_thug_beanie,     os.path.join(NPC_DIR, "Thug Beanie"),        "thug_beanie",     "#4a5060"),
        (build_thug_masked,     os.path.join(NPC_DIR, "Thug Masked"),        "thug_masked",     "#4a5060"),
        (build_elder_woman,     os.path.join(NPC_DIR, "Elder Woman"),        "elder_woman",     "#6b7389"),
        (build_town_resident_m, os.path.join(NPC_DIR, "Town Resident Male"), "town_resident_m", "#656d82"),
    ]
    start = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 0
    end   = int(sys.argv[sys.argv.index("--") + 2]) if "--" in sys.argv else len(targets)
    for fn, d, slug, bgc in targets[start:end]:
        _render_npc(fn, d, slug, bgc)
        print("FINISHED:", slug)
