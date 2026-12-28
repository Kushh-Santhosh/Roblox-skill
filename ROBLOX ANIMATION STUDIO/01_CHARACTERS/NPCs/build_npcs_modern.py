"""Builds the 5 Modern & Service NPCs in Blender 5.3+ Cycles matching `sketch_npcs_modern_and_prop.jpg`:
- Doctor (`Doctor/doctor.blend`): parted black hair, rectangular dark glasses, white lab coat over light-blue shirt & dark tie, draped stethoscope & chest ID badge, dark pants.
- Nurse (`Nurse/nurse.blend`): dark-brown low back bun, white nurse cap w/ crimson cross emblem, open smile, cobalt-blue medical scrubs & ID badge, white sneakers.
- Principal Teacher (`Principal Teacher/principal_teacher.blend`): swept silver-grey hair & trimmed beard/mustache, rectangular glasses, brown tailored blazer w/ lapel crest over dark vest & striped tie.
- Police Officer (`Police Officer/police_officer.blend`): navy peaked cap w/ gold shield & shiny black visor, tactical black vest w/ front & back 'POLICE' badges over navy uniform, utility belt, black boots.
- Cafe Worker (`Cafe Worker/cafe_worker.blend`): brown cap, messy chestnut hair, open smile, white shirt under espresso barista apron w/ cream coffee-cup & steam emblem + back bow tie.
"""
import math
import os
import sys
import bpy

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
NPC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs"
for p in (MC_DIR, FAM_DIR, VIL_DIR, NPC_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import (
    _hex, mat_solid, mat_cotton_weave, mat_hair_strands,
    _smooth, _box, _cyl, _sphere, _curved_spike
)
from build_family import _base_rig, _add_arms
from build_villains import mat_metal
from build_npcs import (
    _npc_face, _npc_short_hair, _npc_bun_hair, _npc_pants_shoes, _render_npc
)


def _add_rect_glasses(name, neck_j, frame_m):
    for sx in (-1, 1):
        cx, cy, cz = sx * 0.132, -0.374, 0.345
        _box(f"{name}_GlTop_{sx}", (0.165, 0.016, 0.018), (cx, cy, cz + 0.056), frame_m, neck_j, bevel=0.004)
        _box(f"{name}_GlBot_{sx}", (0.165, 0.016, 0.018), (cx, cy, cz - 0.056), frame_m, neck_j, bevel=0.004)
        _box(f"{name}_GlIn_{sx}",  (0.018, 0.016, 0.125), (cx - sx * 0.075, cy, cz), frame_m, neck_j, bevel=0.004)
        _box(f"{name}_GlOut_{sx}", (0.018, 0.016, 0.125), (cx + sx * 0.075, cy, cz), frame_m, neck_j, bevel=0.004)
        _box(f"{name}_Temple_{sx}", (0.014, 0.33, 0.018), (sx * 0.21, -0.21, cz + 0.02), frame_m, neck_j, bevel=0.003)
    _box(f"{name}_Bridge", (0.095, 0.016, 0.018), (0, -0.376, 0.355), frame_m, neck_j, bevel=0.004)


def _badge_text(name, txt, loc, mat, parent, size=0.11, rot=(math.radians(90), 0, 0)):
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = txt; fd.size = size; fd.extrude = 0.008; fd.bevel_depth = 0.002
    fd.align_x = "CENTER"; fd.align_y = "CENTER"
    ob = bpy.data.objects.new(name, fd)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat); ob.parent = parent
    return ob


# 1. Doctor (White Lab Coat, Stethoscope, Blue Shirt/Tie, Rectangular Glasses)
def build_doctor(name="Doctor", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Doc_Skin", "#eec2a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("Doc_Hair", "#24252a", "#141519")
    coat_m = mat_cotton_weave("Doc_LabCoat", "#f2f3f5", "#e2e5ea", bump_str=0.05)
    shirt_m = mat_cotton_weave("Doc_BlueShirt", "#cad6e6", "#b4c4d8", bump_str=0.05)
    tie_m = mat_solid("Doc_Tie", "#243044", roughness=0.48)
    pants_m = mat_cotton_weave("Doc_Pants", "#262830", "#1b1d23", bump_str=0.07)
    tube_m = mat_solid("Doc_ScopeTube", "#22252b", roughness=0.35)
    metal_m = mat_metal("Doc_Steel", "#c2c7d1", roughness=0.20)
    frame_m = mat_solid("Doc_Frames", "#15161a", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_InnerShirt", (0.48, 0.46, 0.88), (0, -0.02, 0.46), shirt_m, torso_j, bevel=0.035)
    _box(f"{name}_Tie", (0.085, 0.03, 0.48), (0, -0.265, 0.58), tie_m, torso_j, bevel=0.01)
    _box(f"{name}_CoatBack", (0.96, 0.24, 0.90), (0, 0.14, 0.46), coat_m, torso_j, bevel=0.06)
    _box(f"{name}_CoatBackSk", (0.94, 0.16, 0.62), (0, 0.20, -0.04), coat_m, torso_j, bevel=0.05)
    for sx in (-1, 1):
        _box(f"{name}_CoatP_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), coat_m, torso_j, bevel=0.045)
        _box(f"{name}_CoatTail_{sx}", (0.34, 0.055, 0.60), (sx * 0.30, -0.255, -0.04), coat_m, torso_j, bevel=0.025)
        _box(f"{name}_Lapel_{sx}", (0.12, 0.04, 0.36), (sx * 0.18, -0.275, 0.72), coat_m, torso_j, bevel=0.015, rot=(0, sx * -0.18, 0))
    # Chest ID Badge
    _box(f"{name}_IDBadge", (0.11, 0.025, 0.14), (0.32, -0.28, 0.48), shirt_m, torso_j, bevel=0.008)
    _box(f"{name}_IDStrip", (0.09, 0.03, 0.03), (0.32, -0.285, 0.52), tie_m, torso_j, bevel=0.004)
    # Stethoscope draped over shoulders & chest!
    _curved_spike(f"{name}_ScopeL", [(-0.18, 0.20, 0.96, 0.022), (-0.22, -0.12, 0.93, 0.022), (-0.20, -0.29, 0.72, 0.020), (-0.18, -0.29, 0.54, 0.018)], tube_m, torso_j)
    _curved_spike(f"{name}_ScopeR", [(0.18, 0.20, 0.96, 0.022), (0.22, -0.12, 0.93, 0.022), (0.20, -0.29, 0.72, 0.020), (0.18, -0.29, 0.54, 0.018)], tube_m, torso_j)
    _cyl(f"{name}_ScopeChest", 0.055, 0.055, 0.025, (-0.18, -0.295, 0.52), metal_m, torso_j, rot=(math.radians(90), 0, 0), subsurf=0)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.06, mouth="frown")
    _add_rect_glasses(name, neck_j, frame_m)
    _add_arms(name, torso_j, skin_m, coat_m, coat_m, coat_m)
    _npc_pants_shoes(name, pelvis, pants_m, pants_m, frame_m, pockets=False)
    return root


# 2. Nurse (White Red-Cross Nurse Cap, Dark Bun, Cobalt Scrubs & ID, White Sneakers)
def build_nurse(name="Nurse", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Nrs_Skin", "#eec2a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("Nrs_Hair", "#432b1d", "#29180e")
    scrub_m = mat_cotton_weave("Nrs_Scrubs", "#365692", "#284170", bump_str=0.05)
    white_m = mat_solid("Nrs_White", "#f4f5f7", roughness=0.42)
    red_m = mat_solid("Nrs_RedCross", "#c81e28", roughness=0.35)
    badge_m = mat_solid("Nrs_BadgeB", "#9ab4d8", roughness=0.4)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.95, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_ScrubTop", (0.92, 0.49, 0.88), (0, 0, 0.46), scrub_m, torso_j, bevel=0.055)
    _box(f"{name}_VNeck", (0.18, 0.03, 0.18), (0, -0.240, 0.80), skin_m, torso_j, bevel=0.015, rot=(0, math.radians(45), 0))
    _box(f"{name}_IDBadge", (0.11, 0.025, 0.14), (0.24, -0.265, 0.56), white_m, torso_j, bevel=0.008)
    _box(f"{name}_IDBand", (0.09, 0.03, 0.035), (0.24, -0.27, 0.60), badge_m, torso_j, bevel=0.004)

    _npc_bun_hair(name, neck_j, hair_m, bun_z=0.50, bun_y=0.39)
    # Iconic Nurse Cap perched cleanly atop crown w/ Crimson Cross (+)
    _box(f"{name}_NurseCap", (0.44, 0.20, 0.18), (0, -0.08, 0.82), white_m, neck_j, bevel=0.035, rot=(math.radians(-12), 0, 0))
    _box(f"{name}_CrossV", (0.038, 0.02, 0.105), (0, -0.185, 0.83), red_m, neck_j, bevel=0.004, rot=(math.radians(-12), 0, 0))
    _box(f"{name}_CrossH", (0.105, 0.02, 0.038), (0, -0.185, 0.83), red_m, neck_j, bevel=0.004, rot=(math.radians(-12), 0, 0))

    _npc_face(name, neck_j, hair_m, brow_tilt=0.05, mouth="open_happy")
    _add_arms(name, torso_j, skin_m, scrub_m, skin_m, skin_m)
    _npc_pants_shoes(name, pelvis, scrub_m, white_m, white_m, pockets=False)
    return root


# 3. Principal / Teacher (Silver Hair & Beard, Rect Glasses, Brown Tailored Blazer)
def build_principal_teacher(name="PrincipalTeacher", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Prn_Skin", "#ebc0a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("Prn_SilverHair", "#b8bcc4", "#848992")
    blaz_m = mat_cotton_weave("Prn_Tweed", "#49392e", "#362a21", bump_str=0.08)
    vest_m = mat_cotton_weave("Prn_Vest", "#2c2420", "#1e1815", bump_str=0.07)
    shirt_m = mat_solid("Prn_Shirt", "#f2efe8", roughness=0.48)
    gold_m = mat_metal("Prn_Gold", "#cda45a", roughness=0.25)
    frame_m = mat_solid("Prn_Frames", "#15161a", roughness=0.25)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_InnerVest", (0.48, 0.46, 0.88), (0, -0.02, 0.46), vest_m, torso_j, bevel=0.035)
    _box(f"{name}_ShirtV", (0.24, 0.04, 0.24), (0, -0.245, 0.82), shirt_m, torso_j, bevel=0.015)
    _box(f"{name}_Tie", (0.08, 0.03, 0.22), (0, -0.265, 0.72), blaz_m, torso_j, bevel=0.01)
    _box(f"{name}_BlazerB", (0.96, 0.24, 0.90), (0, 0.14, 0.46), blaz_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_BlazerP_{sx}", (0.34, 0.36, 0.90), (sx * 0.31, -0.09, 0.46), blaz_m, torso_j, bevel=0.045)
        _box(f"{name}_Lapel_{sx}", (0.11, 0.04, 0.32), (sx * 0.17, -0.275, 0.72), blaz_m, torso_j, bevel=0.015, rot=(0, sx * -0.18, 0))
    _box(f"{name}_LapelCrest", (0.095, 0.025, 0.11), (0.32, -0.28, 0.64), gold_m, torso_j, bevel=0.015)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.05, beard_m=hair_m)
    _add_rect_glasses(name, neck_j, frame_m)
    _add_arms(name, torso_j, skin_m, blaz_m, blaz_m, blaz_m)
    _npc_pants_shoes(name, pelvis, blaz_m, vest_m, vest_m, pockets=False)
    return root


# 4. Police Officer / Detective (Peaked Cap w/ Shield & Visor, Tactical Vest w/ 'POLICE' Front & Back)
def build_police_officer(name="PoliceOfficer", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Pol_Skin", "#e8bfa2", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("Pol_Hair", "#261c16", "#16100c")
    navy_m = mat_cotton_weave("Pol_Navy", "#1e2538", "#151a28", bump_str=0.06)
    vest_m = mat_cotton_weave("Pol_TacVest", "#181a22", "#101116", bump_str=0.09)
    gold_m = mat_metal("Pol_Gold", "#d8b058", roughness=0.22)
    silver_m = mat_metal("Pol_Silver", "#e8ecf2", roughness=0.25)
    boot_m = mat_solid("Pol_Boots", "#14151a", roughness=0.35)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Uniform", (0.94, 0.50, 0.90), (0, 0, 0.46), navy_m, torso_j, bevel=0.055)
    _box(f"{name}_TacVest", (0.96, 0.55, 0.62), (0, 0, 0.56), vest_m, torso_j, bevel=0.045)
    # Front & Back 'POLICE' Text Patches + Utility Belt + Gold Shield!
    _box(f"{name}_BadgeFront", (0.40, 0.03, 0.14), (0, -0.28, 0.68), vest_m, torso_j, bevel=0.01)
    _badge_text(f"{name}_TxtF", "POLICE", (0, -0.30, 0.68), silver_m, torso_j, size=0.105)
    _box(f"{name}_BadgeBack", (0.50, 0.03, 0.16), (0, 0.28, 0.68), vest_m, torso_j, bevel=0.01)
    _badge_text(f"{name}_TxtB", "POLICE", (0, 0.30, 0.68), silver_m, torso_j, size=0.125, rot=(math.radians(90), 0, math.radians(180)))
    _box(f"{name}_ChestShield", (0.09, 0.03, 0.11), (-0.28, -0.285, 0.72), gold_m, torso_j, bevel=0.015)

    _box(f"{name}_DutyBelt", (1.00, 0.55, 0.10), (0, 0, 0.18), boot_m, torso_j, bevel=0.02)
    _box(f"{name}_BeltBkl", (0.14, 0.05, 0.115), (0, -0.285, 0.18), silver_m, torso_j, bevel=0.01)
    for sx in (-1, 1):
        _box(f"{name}_Pouch_{sx}", (0.18, 0.08, 0.16), (sx * 0.26, -0.28, 0.16), boot_m, torso_j, bevel=0.015)
        _box(f"{name}_ShPatch_{sx}", (0.04, 0.14, 0.14), (sx * 0.875, 0, 0.78), gold_m, torso_j, bevel=0.01)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    # Dark Navy Peaked Police Cap + Glossy Black Visor + Gold Front Crest (`clear above hair bangs!`)
    _sphere(f"{name}_CapCrown", 0.415, (0, 0.01, 0.67), navy_m, scale=(1.04, 1.06, 0.62), parent=neck_j, subsurf=2)
    _cyl(f"{name}_CapBand", 0.405, 0.405, 0.11, (0, 0.0, 0.59), boot_m, neck_j, bevel=0.02, subsurf=1)
    _box(f"{name}_CapVisor", (0.64, 0.34, 0.045), (0, -0.37, 0.53), boot_m, neck_j, bevel=0.02, rot=(math.radians(14), 0, 0), subsurf=1)
    _box(f"{name}_CapCrest", (0.11, 0.03, 0.13), (0, -0.425, 0.69), gold_m, neck_j, bevel=0.02)

    _npc_face(name, neck_j, hair_m, brow_tilt=-0.16, mouth="frown")
    _add_arms(name, torso_j, skin_m, navy_m, navy_m, navy_m)
    _npc_pants_shoes(name, pelvis, navy_m, boot_m, boot_m, pockets=False)
    return root


# 5. Cafe Worker / Barista (Brown Cap, Coffee-Cup Apron w/ Back Bow, White Shirt)
def build_cafe_worker(name="CafeWorker", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("Cfe_Skin", "#eec2a4", roughness=0.46, sss=0.14)
    hair_m = mat_hair_strands("Cfe_Hair", "#342216", "#20140c")
    apron_m = mat_cotton_weave("Cfe_BrownApron", "#4d3629", "#38261c", bump_str=0.07)
    shirt_m = mat_solid("Cfe_White", "#f1ede4", roughness=0.48)
    pants_m = mat_cotton_weave("Cfe_Pants", "#2c2d33", "#1f2025", bump_str=0.07)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.98, loc=loc, yaw_deg=yaw_deg)
    _box(f"{name}_Shirt", (0.94, 0.50, 0.90), (0, 0, 0.46), shirt_m, torso_j, bevel=0.055)
    # Full Espresso-Brown Barista Apron + Cream Coffee Cup & Steam Emblem!
    _box(f"{name}_ApronBib", (0.66, 0.055, 0.56), (0, -0.258, 0.56), apron_m, torso_j, bevel=0.025)
    _box(f"{name}_ApronSkirt", (0.68, 0.045, 0.44), (0, -0.268, 0.04), apron_m, torso_j, bevel=0.02)
    _box(f"{name}_ApronBelt", (0.98, 0.53, 0.08), (0, 0, 0.24), apron_m, torso_j, bevel=0.02)
    for sx in (-1, 1):
        _box(f"{name}_ApronStr_{sx}", (0.075, 0.54, 0.04), (sx * 0.24, 0, 0.93), apron_m, torso_j, bevel=0.01)
    # Cream coffee-cup icon + handle + twin steam wisps!
    _cyl(f"{name}_CupBody", 0.075, 0.058, 0.11, (0, -0.292, 0.52), shirt_m, torso_j, bevel=0.01, subsurf=0)
    _box(f"{name}_CupHandle", (0.04, 0.025, 0.06), (0.085, -0.292, 0.53), shirt_m, torso_j, bevel=0.01)
    _box(f"{name}_NameTag", (0.12, 0.025, 0.045), (0.20, -0.29, 0.68), shirt_m, torso_j, bevel=0.005)
    # Back apron bow knot (`BACK` view!)
    _sphere(f"{name}_BowB", 0.065, (0, 0.27, 0.24), apron_m, parent=torso_j, subsurf=1)
    for sx in (-1, 1):
        _box(f"{name}_TailB_{sx}", (0.08, 0.03, 0.34), (sx * 0.07, 0.285, 0.09), apron_m, torso_j, bevel=0.01, rot=(0.12, 0, sx * 0.25))

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    # Brown Barista Baseball Cap (`forward brim clear above bangs!`)
    _sphere(f"{name}_CapDome", 0.412, (0, 0.01, 0.65), apron_m, scale=(1.02, 1.04, 0.70), parent=neck_j, subsurf=2)
    _box(f"{name}_CapBrimF", (0.64, 0.38, 0.045), (0, -0.39, 0.53), apron_m, neck_j, bevel=0.02, rot=(math.radians(14), 0, 0), subsurf=1)

    _npc_face(name, neck_j, hair_m, brow_tilt=0.05, mouth="open_happy")
    _add_arms(name, torso_j, skin_m, shirt_m, skin_m, skin_m)
    _npc_pants_shoes(name, pelvis, pants_m, pants_m, shirt_m, pockets=False)
    return root


if __name__ == "__main__":
    targets = [
        (build_doctor,            os.path.join(NPC_DIR, "Doctor"),            "doctor",            "#5e687e"),
        (build_nurse,             os.path.join(NPC_DIR, "Nurse"),             "nurse",             "#5e687e"),
        (build_principal_teacher, os.path.join(NPC_DIR, "Principal Teacher"), "principal_teacher", "#5a6378"),
        (build_police_officer,    os.path.join(NPC_DIR, "Police Officer"),    "police_officer",    "#50586e"),
        (build_cafe_worker,       os.path.join(NPC_DIR, "Cafe Worker"),       "cafe_worker",       "#60687c"),
    ]
    for fn, d, slug, bgc in targets:
        _render_npc(fn, d, slug, bgc)
        print("FINISHED:", slug)
