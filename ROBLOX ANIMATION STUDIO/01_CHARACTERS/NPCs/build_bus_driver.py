"""Builds the reusable School Bus Driver NPC (`01_CHARACTERS/NPCs/Bus Driver/bus_driver.blend`):
- Light sky-blue collared transit shirt, navy tie, navy vest w/ gold crest badge & silver ID plate
- Classic peaked navy bus-driver cap w/ shiny black visor & gold school-bus emblem
- Warm tousled brown hair + trimmed mustache, charcoal work trousers & black shoes.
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

from build_main_char import mat_solid, mat_cotton_weave, mat_hair_strands, _box, _cyl, _sphere
from build_family import _base_rig, _add_arms
from build_villains import mat_metal
from build_npcs import _npc_face, _npc_short_hair, _npc_pants_shoes, _render_npc


def build_bus_driver(name="BusDriver", loc=(0, 0, 0), yaw_deg=0.0):
    """Build articulated R15 School Bus Driver character."""
    skin_m  = mat_solid("BDrv_Skin", "#e8b896", roughness=0.46, sss=0.14)
    hair_m  = mat_hair_strands("BDrv_Hair", "#3d2c24", "#221712")
    shirt_m = mat_cotton_weave("BDrv_Shirt", "#96b8dc", "#7ea2c8", bump_str=0.05)
    vest_m  = mat_cotton_weave("BDrv_Vest", "#1f2c42", "#141e2e", bump_str=0.07)
    tie_m   = mat_solid("BDrv_Tie", "#182236", roughness=0.46)
    pants_m = mat_cotton_weave("BDrv_Pants", "#252830", "#191b22", bump_str=0.07)
    visor_m = mat_solid("BDrv_Visor", "#14161c", roughness=0.24)
    gold_m  = mat_metal("BDrv_Gold", "#e0b43c", roughness=0.22)
    silv_m  = mat_metal("BDrv_Silver", "#dce2ec", roughness=0.24)

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.02, loc=loc, yaw_deg=yaw_deg)

    # Collared light-blue driver shirt + navy tie + transit vest & gold/silver badges
    _box(f"{name}_Shirt", (0.94, 0.50, 0.90), (0, 0, 0.46), shirt_m, torso_j, bevel=0.055)
    _box(f"{name}_VestBack", (0.96, 0.24, 0.86), (0, 0.14, 0.45), vest_m, torso_j, bevel=0.055)
    for sx in (-1, 1):
        _box(f"{name}_VestF_{sx}", (0.33, 0.36, 0.86), (sx * 0.31, -0.09, 0.45), vest_m, torso_j, bevel=0.045)
        _box(f"{name}_ShEp_{sx}", (0.14, 0.08, 0.04), (sx * 0.36, -0.02, 0.91), vest_m, torso_j, bevel=0.01)
    _box(f"{name}_Tie", (0.085, 0.03, 0.48), (0, -0.265, 0.58), tie_m, torso_j, bevel=0.01)
    _box(f"{name}_GoldCrest", (0.10, 0.028, 0.115), (-0.28, -0.28, 0.68), gold_m, torso_j, bevel=0.015)
    _box(f"{name}_NamePlate", (0.15, 0.026, 0.052), (0.28, -0.28, 0.68), silv_m, torso_j, bevel=0.008)
    _box(f"{name}_Belt", (0.98, 0.53, 0.09), (0, 0, 0.16), visor_m, torso_j, bevel=0.018)
    _box(f"{name}_Buckle", (0.12, 0.045, 0.105), (0, -0.28, 0.16), gold_m, torso_j, bevel=0.01)

    _npc_short_hair(name, neck_j, hair_m, spiky=False)
    # Peaked navy Bus Driver Cap w/ gold ribbon emblem & glossy black visor
    _sphere(f"{name}_CapCrown", 0.415, (0, 0.01, 0.67), vest_m, scale=(1.04, 1.06, 0.62), parent=neck_j, subsurf=2)
    _cyl(f"{name}_CapBand", 0.405, 0.405, 0.11, (0, 0.0, 0.59), visor_m, neck_j, bevel=0.02, subsurf=1)
    _box(f"{name}_CapVisor", (0.64, 0.34, 0.045), (0, -0.37, 0.53), visor_m, neck_j, bevel=0.02, rot=(math.radians(14), 0, 0), subsurf=1)
    _box(f"{name}_CapEmblem", (0.12, 0.032, 0.11), (0, -0.425, 0.68), gold_m, neck_j, bevel=0.018)

    # Trim mustache (`kept well above 2D mouth during GLB export`)
    _npc_face(name, neck_j, hair_m, brow_tilt=-0.04, mouth="smile")
    _box(f"{name}_Must_B", (0.20, 0.05, 0.055), (0, -0.365, 0.255), hair_m, neck_j, bevel=0.022)

    _add_arms(name, torso_j, skin_m, shirt_m, shirt_m, shirt_m)
    _npc_pants_shoes(name, pelvis, pants_m, visor_m, visor_m, pockets=False)
    return root


if __name__ == "__main__":
    out_dir = os.path.join(NPC_DIR, "Bus Driver")
    os.makedirs(out_dir, exist_ok=True)
    _render_npc(build_bus_driver, out_dir, "bus_driver", "#5a647a")
    print("BUS_DRIVER_BLEND_OK")
