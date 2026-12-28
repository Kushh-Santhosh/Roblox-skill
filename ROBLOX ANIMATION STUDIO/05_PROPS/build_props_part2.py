"""Builds playable `.blend` packs & showcase sheets for `Weapons`, `Furniture`, `Accessories` & `props_showcase` (`05_PROPS/`)."""
import math
import os
import sys
import bpy

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
GF_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Girlfriend"
VIL_DIR    = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
PROPS_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/05_PROPS"
for p in (STUDIO_DIR, MC_DIR, GF_DIR, VIL_DIR, PROPS_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import build_main_character
from build_girlfriend import build_girlfriend
from build_villains import build_main_villain
from anim_library import resolve_rig, apply_static_pose
from props_library import (
    spawn_car_prop, spawn_phone_prop, spawn_weapon_prop,
    spawn_furniture_prop, spawn_accessory_prop, attach_prop_to_character,
)
from build_props_part1 import setup_prop_stage, add_prop_label, save_and_render


def build_weapons_pack():
    scene = setup_prop_stage(samples=48)
    slots = [
        (-5.0, "void_sword",    "01. VOID SWORD",    (0, 0.2, 0.35), (math.radians(-12), math.radians(16), math.radians(68))),
        (-3.0, "flame_sword",   "02. FLAME SWORD",   (0, 0.2, 0.35), (math.radians(-12), math.radians(16), math.radians(68))),
        (-1.0, "demon_katana",  "03. DEMON KATANA",  (0, 0.2, 0.35), (math.radians(-10), math.radians(16), math.radians(70))),
        ( 1.0, "reaper_scythe", "04. REAPER SCYTHE", (0, 0.2, 0.05), (0, math.radians(6), math.radians(-28))),
        ( 3.0, "war_hammer",    "05. WAR HAMMER",    (0, 0.2, 0.25), (math.radians(-10), math.radians(-14), math.radians(32))),
        ( 5.0, "assault_rifle", "06. ASSAULT RIFLE", (0, 0.2, 0.85), (math.radians(-6), 0, math.radians(-115))),
    ]
    for x, var, lbl, ofs, rot in slots:
        sc = 1.40 if var == "assault_rifle" else 1.0
        spawn_weapon_prop(f"Wep_{var}", variant=var, loc=(x + ofs[0], ofs[1], ofs[2]), rot=rot, scale=sc)
        add_prop_label(lbl, x, y=-1.55, size=0.18)
    save_and_render(scene, os.path.join(PROPS_DIR, "Weapons"), "weapons_pack.blend", "weapons_sheet.png",
                    cam_loc=(0, -13.2, 2.4), target=(0, 0.2, 1.05), lens=28)


def build_furniture_pack():
    scene = setup_prop_stage(samples=48)
    slots = [
        (-8.2, "king_bed",        "01. KING BED",        math.radians(-22)),
        (-4.1, "l_sofa",          "02. L-SHAPED SOFA",   math.radians(-20)),
        ( 0.0, "pc_gaming_setup", "03. PC GAMING SETUP", math.radians(-18)),
        ( 4.1, "kitchen_unit",    "04. KITCHEN UNIT",    math.radians(-20)),
        ( 8.2, "dining_table_set","05. DINING SET",      math.radians(-18)),
    ]
    for x, var, lbl, rz in slots:
        spawn_furniture_prop(f"Furn_{var}", variant=var, loc=(x, 0.3, 0), rot=(0, 0, rz))
        add_prop_label(lbl, x, y=-2.45, size=0.28)
    save_and_render(scene, os.path.join(PROPS_DIR, "Furniture"), "furniture_pack.blend", "furniture_sheet.png",
                    cam_loc=(0, -20.0, 5.2), target=(0, 0.3, 0.9), lens=28)


def build_accessories_pack():
    scene = setup_prop_stage(samples=48)
    slots = [
        (-5.0, "headphones_rgb", "01. RGB HEADPHONES", 1.7, (0, 0, 0.25), (math.radians(-8), 0, math.radians(-20))),
        (-3.0, "tech_visor",     "02. TECH VISOR",     2.0, (0, 0, 0.55), (math.radians(-10), 0, math.radians(-22))),
        (-1.0, "backpack_tech",  "03. BACKPACK",       1.4, (0, 0, 0.25), (0, 0, math.radians(148))),
        ( 1.0, "crown",          "04. GOLD CROWN",     2.2, (0, 0, 0.45), (math.radians(14), 0, 0)),
        ( 3.0, "angel_wings",    "05. ANGEL WINGS",    1.1, (0, 0, 0.10), (0, 0, math.radians(18))),
        ( 5.0, "demon_wings",    "06. DEMON WINGS",    1.1, (0, 0, 0.10), (0, 0, math.radians(-18))),
    ]
    for x, var, lbl, sc, ofs, rot in slots:
        spawn_accessory_prop(f"Acc_{var}", variant=var, loc=(x + ofs[0], ofs[1], ofs[2]), rot=rot, scale=sc)
        add_prop_label(lbl, x, y=-1.35, size=0.18)
    save_and_render(scene, os.path.join(PROPS_DIR, "Accessories"), "accessories_pack.blend", "accessories_sheet.png",
                    cam_loc=(0, -12.6, 2.4), target=(0, 0, 0.85), lens=28)


def build_props_showcase():
    """Renders Main Character, Girlfriend & Villain interacting with ALL 5 upgraded Stage 5 prop packs!"""
    scene = setup_prop_stage(samples=52)

    # Background Hero Props: CAR_01 Luxury Sports Sedan + CAR_02 Luxury SUV
    spawn_car_prop("Showcase_Sedan", variant="car_01_sedan", loc=(-3.9, 2.7, 0), rot=(0, 0, math.radians(38)), door_open_deg=38.0)
    spawn_car_prop("Showcase_SUV",   variant="car_02_suv",   loc=( 4.1, 2.9, 0), rot=(0, 0, math.radians(-38)), roof_rack=True)

    # Main Character wearing RGB Headphones + holding PHONE_01 Pro + Void Sword
    mc = build_main_character("MainChar", (0, 0, 0))
    mc_rig = resolve_rig("MainChar"); apply_static_pose(mc_rig, "heroic_stand")
    mc.location = (-2.0, -0.4, 0); mc.rotation_euler = (0, 0, math.radians(-10))
    hp = spawn_accessory_prop("MC_Headphones", variant="headphones_rgb", scale=1.24)
    attach_prop_to_character(hp, mc_rig, slot="HeadJ", offset=(0, 0.02, 0.14), rot=(0, 0, 0))
    ph = spawn_phone_prop("MC_Phone", variant="phone_01_pro", scale=0.92)
    attach_prop_to_character(ph, mc_rig, slot="Hand_L", offset=(0.04, -0.10, -0.16), rot=(math.radians(-78), 0, math.radians(-15)))
    sw = spawn_weapon_prop("MC_VoidSword", variant="void_sword", scale=0.88)
    attach_prop_to_character(sw, mc_rig, slot="Hand_R", offset=(0.0, -0.06, -0.18), rot=(math.radians(-108), 0, math.radians(-8)))

    # Girlfriend wearing Angel Wings + holding Rose Bouquet
    gf = build_girlfriend("Girlfriend", (0, 0, 0))
    gf_rig = resolve_rig("Girlfriend"); apply_static_pose(gf_rig, "confident_idle")
    gf.location = (0.2, -0.3, 0); gf.rotation_euler = (0, 0, math.radians(8))
    aw = spawn_accessory_prop("GF_AngelWings", variant="angel_wings", scale=1.36)
    attach_prop_to_character(aw, gf_rig, slot="TorsoJ", offset=(0, 0.28, -0.32), rot=(0, 0, 0))
    bq = spawn_accessory_prop("GF_Bouquet", variant="flower_bouquet", scale=1.12)
    attach_prop_to_character(bq, gf_rig, slot="Hand_R", offset=(0.04, -0.18, -0.06), rot=(math.radians(32), 0, 0))

    # Villain wearing Demon Wings + Tech Visor + wielding Reaper Scythe
    vil = build_main_villain("MainVillain", (0, 0, 0))
    vil_rig = resolve_rig("MainVillain"); apply_static_pose(vil_rig, "heroic_stand")
    vil.location = (2.4, -0.5, 0); vil.rotation_euler = (0, 0, math.radians(22))
    dw = spawn_accessory_prop("Vil_DemonWings", variant="demon_wings", scale=1.38)
    attach_prop_to_character(dw, vil_rig, slot="TorsoJ", offset=(0, 0.28, -0.32), rot=(0, 0, 0))
    tv = spawn_accessory_prop("Vil_TechVisor", variant="tech_visor", scale=0.86, glow_color="#b028ff")
    attach_prop_to_character(tv, vil_rig, slot="HeadJ", offset=(0, -0.34, 0.28), rot=(0, 0, 0))
    scy = spawn_weapon_prop("Vil_Scythe", variant="reaper_scythe", scale=0.92)
    attach_prop_to_character(scy, vil_rig, slot="Hand_R", offset=(0.04, -0.08, -0.72), rot=(math.radians(18), 0, math.radians(-20)))

    save_and_render(scene, PROPS_DIR, "props_showcase.blend", "props_showcase.png",
                    cam_loc=(0, -11.8, 2.5), target=(0.1, 0.8, 1.2), lens=28)


if __name__ == "__main__":
    if "--showcase-only" in sys.argv:
        build_accessories_pack()
        build_props_showcase()
    else:
        build_weapons_pack()
        build_furniture_pack()
        build_accessories_pack()
        build_props_showcase()
    print("STAGE5_PART2_PROPS_OK")
