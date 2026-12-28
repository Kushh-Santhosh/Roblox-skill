"""Builds reusable `Grandpa` (`CHAR_GPA_01`), `Grandmother` (`CHAR_GMA_01`), and `Lucy` hero cast rigs in `01_CHARACTERS/NPCs/`."""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
FAM_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Family"
NPC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs"
for p in (MC_DIR, FAM_DIR, NPC_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cyl_rib_knit, mat_cotton_weave, mat_hair_strands, _box, _cyl, _sphere, _curved_spike
from build_family import _base_rig, _add_face, _add_arms, _add_cargo_pants_shoes, mat_gradient_iris


def _add_glasses(name, neck_j, frame_hex="#1c1e24", y_ofs=-0.365):
    frm_m = mat_solid(f"{name}_GlassFrm", frame_hex, roughness=0.22, coat=0.5)
    lens_m = mat_solid(f"{name}_GlassLens", "#e4f0ff", roughness=0.04, coat=1.0)
    lens_m.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.88
    lens_m.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.50
    for sx in (-1, 1):
        cx = sx * 0.132
        _box(f"{name}_GlTop_{sx}", (0.16, 0.022, 0.022), (cx, y_ofs, 0.402), frm_m, neck_j, bevel=0.005)
        _box(f"{name}_GlBot_{sx}", (0.15, 0.022, 0.018), (cx, y_ofs, 0.285), frm_m, neck_j, bevel=0.005)
        _box(f"{name}_GlIn_{sx}",  (0.018, 0.022, 0.12), (cx - sx * 0.072, y_ofs, 0.344), frm_m, neck_j, bevel=0.004)
        _box(f"{name}_GlOut_{sx}", (0.018, 0.022, 0.12), (cx + sx * 0.072, y_ofs, 0.344), frm_m, neck_j, bevel=0.004)
        _box(f"{name}_GlArm_{sx}", (0.018, 0.26, 0.018), (cx + sx * 0.08, y_ofs + 0.13, 0.37), frm_m, neck_j, bevel=0.004)
        _box(f"{name}_GlLens_{sx}", (0.135, 0.010, 0.10), (cx, y_ofs + 0.004, 0.344), lens_m, neck_j, bevel=0.002)
    _box(f"{name}_GlBridge", (0.11, 0.022, 0.020), (0, y_ofs, 0.368), frm_m, neck_j, bevel=0.005)


def build_grandpa(name="Grandpa", loc=(0, 0, 0), yaw_deg=0.0):
    """CHAR_GPA_01: Silver swept hair & full beard, black glasses, cream shirt, dark brown knit vest, brown plaid scarf."""
    skin_m   = mat_solid("GPA_Skin", "#e3b991", roughness=0.50, sss=0.14, spec=0.28)
    hair_m   = mat_hair_strands("GPA_Hair", "#d9d9dc", "#aeb2bc")
    shirt_m  = mat_cotton_weave("GPA_Shirt", "#f5e8d6", "#e4d5c0", bump_str=0.06)
    vest_m   = mat_cyl_rib_knit("GPA_Vest", "#4b3428", "#342218", rib_count=34.0, bump_str=0.24)
    scarf_m  = mat_cyl_rib_knit("GPA_Scarf", "#7e5846", "#3d261c", rib_count=18.0, bump_str=0.22)
    pants_m  = mat_cotton_weave("GPA_Pants", "#2c2c30", "#1e1f22", bump_str=0.07)
    shoe_m   = mat_solid("GPA_Shoe", "#141518", roughness=0.42, coat=0.12)
    sole_m   = mat_solid("GPA_Sole", "#24262c", roughness=0.55)
    iris_m   = mat_gradient_iris("GPA_Iris", "#1c3862", "#3472b8", "#7cb8f0")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=1.0, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.03, mouth="smile")
    _add_glasses(name, neck_j)

    # Full Contoured Silver-White Beard & Mustache matching CHAR_GPA_01
    _cyl(f"{name}_BeardJaw", 0.366, 0.366, 0.16, (0, 0, 0.145), hair_m, neck_j, segs=56, bevel=0.055, subsurf=1)
    _box(f"{name}_ChinBeard", (0.34, 0.14, 0.12), (0, -0.305, 0.125), hair_m, neck_j, bevel=0.045)
    for mx, mz, r in [(-0.085, 0.238, 0.036), (-0.032, 0.248, 0.042), (0.032, 0.248, 0.042), (0.085, 0.238, 0.036)]:
        _sphere(f"{name}_Must_{mx}", r, (mx, -0.354, mz), hair_m, scale=(1.1, 0.65, 0.9), parent=neck_j)

    # Lush Swept Back Silver Hair Crown & Side Locks
    _sphere(f"{name}_HairCrown", 0.39, (0, 0.02, 0.62), hair_m, scale=(1.05, 1.08, 0.72), parent=neck_j)
    _box(f"{name}_HairBack", (0.74, 0.26, 0.44), (0, 0.24, 0.44), hair_m, neck_j, bevel=0.08)
    for sx in (-1, 1):
        for si, (ox, oy, oz) in enumerate([(0.34, -0.06, 0.48), (0.35, 0.08, 0.44), (0.14, -0.26, 0.68), (0.24, -0.18, 0.66)]):
            pts = [(sx * ox, oy, oz, 0.082), (sx * (ox + 0.08), oy + 0.06, oz + 0.04, 0.062), (sx * (ox + 0.12), oy + 0.16, oz - 0.08, 0.012)]
            _curved_spike(f"{name}_Wave_{sx}_{si}", pts, hair_m, neck_j)

    # Torso: Cream Shirt + Ribbed Brown Knit Vest + Draped Scarf Tails
    _box(f"{name}_ShirtBase", (0.85, 0.50, 0.93), (0, 0, 0.48), shirt_m, torso_j, bevel=0.06)
    _box(f"{name}_VestMain",  (0.88, 0.54, 0.86), (0, 0, 0.44), vest_m, torso_j, bevel=0.06)
    _box(f"{name}_CollarV",   (0.28, 0.08, 0.18), (0, -0.25, 0.86), shirt_m, torso_j, bevel=0.02)
    _cyl(f"{name}_ScarfNeck", 0.34, 0.36, 0.18, (0, 0, 0.92), scarf_m, torso_j, segs=32, bevel=0.04)
    for sx in (-1, 1):
        _box(f"{name}_ScarfTail_{sx}", (0.17, 0.06, 0.62), (sx * 0.17, -0.265, 0.54), scarf_m, torso_j, bevel=0.025)
    _box(f"{name}_ScarfBack", (0.48, 0.08, 0.58), (0, 0.27, 0.60), scarf_m, torso_j, bevel=0.03)

    _add_arms(name, torso_j, skin_m, shirt_m, shirt_m, shirt_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=False)
    return root


def build_grandmother(name="Grandmother", loc=(0, 0, 0), yaw_deg=0.0):
    """CHAR_GMA_01: Silver wavy bun, pearl earrings & pendant, glasses, purple scarf, cream knit cardigan, dark pants."""
    skin_m   = mat_solid("GMA_Skin", "#e3b991", roughness=0.48, sss=0.14, spec=0.28)
    hair_m   = mat_hair_strands("GMA_Hair", "#d9d9dc", "#aeb2bc")
    card_m   = mat_cyl_rib_knit("GMA_Cardigan", "#e8e0d6", "#d2c8bc", rib_count=34.0, bump_str=0.24)
    top_m    = mat_cotton_weave("GMA_Top", "#f5f5f5", "#e2e4ea", bump_str=0.05)
    scarf_m  = mat_cyl_rib_knit("GMA_Scarf", "#7a4b8f", "#5b3270", rib_count=24.0, bump_str=0.20)
    pants_m  = mat_cotton_weave("GMA_Pants", "#2c2c30", "#1c1d22", bump_str=0.07)
    shoe_m   = mat_solid("GMA_Shoe", "#d8dce2", roughness=0.42, coat=0.12)
    sole_m   = mat_solid("GMA_Sole", "#22242a", roughness=0.52)
    pearl_m  = mat_solid("GMA_Pearl", "#fbfaf6", roughness=0.12, coat=0.8)
    iris_m   = mat_gradient_iris("GMA_Iris", "#3b2008", "#8f5222", "#d89048")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.97, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.03, lashes=True, mouth="smile")
    _add_glasses(name, neck_j)

    # Silver Wavy Hair + High Back Granny Bun + Pearl Stud Earrings
    _sphere(f"{name}_HairCrown", 0.388, (0, 0.02, 0.60), hair_m, scale=(1.04, 1.06, 0.72), parent=neck_j)
    _sphere(f"{name}_HairBun",   0.22,  (0, 0.38, 0.56), hair_m, scale=(1.05, 0.88, 1.05), parent=neck_j)
    _box(f"{name}_HairBack", (0.72, 0.24, 0.42), (0, 0.24, 0.38), hair_m, neck_j, bevel=0.08)
    for sx in (-1, 1):
        _sphere(f"{name}_Earring_{sx}", 0.035, (sx * 0.365, -0.02, 0.24), pearl_m, parent=neck_j)
        pts = [(sx * 0.06, -0.32, 0.64, 0.085), (sx * 0.24, -0.26, 0.56, 0.072), (sx * 0.35, -0.04, 0.42, 0.045)]
        _curved_spike(f"{name}_Bang_{sx}", pts, hair_m, neck_j)

    # White Inner Shirt + Cream Cable-Knit Open Cardigan + Purple Neck Scarf + Pearl Pendant
    _box(f"{name}_TopInner", (0.82, 0.48, 0.90), (0, 0, 0.47), top_m, torso_j, bevel=0.06)
    for sx in (-1, 1):
        _box(f"{name}_CardPanel_{sx}", (0.28, 0.50, 0.92), (sx * 0.29, -0.02, 0.47), card_m, torso_j, bevel=0.045)
    _box(f"{name}_CardBack", (0.86, 0.16, 0.92), (0, 0.185, 0.47), card_m, torso_j, bevel=0.045)
    _cyl(f"{name}_ScarfLoop", 0.33, 0.35, 0.17, (0, 0, 0.91), scarf_m, torso_j, segs=32, bevel=0.04)
    _box(f"{name}_ScarfTail", (0.19, 0.07, 0.48), (0.15, -0.26, 0.58), scarf_m, torso_j, bevel=0.025, rot=(0, math.radians(-10), 0))
    _sphere(f"{name}_Pendant", 0.032, (0, -0.255, 0.72), pearl_m, parent=torso_j)

    _add_arms(name, torso_j, skin_m, card_m, card_m, card_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=False)
    return root


def build_lucy(name="Lucy", loc=(0, 0, 0), yaw_deg=0.0):
    """Lucy: Yellow knit pompom beanie, dark brown bob hair, sky-blue polka scarf, coral sweater, lavender pants."""
    skin_m   = mat_solid("Lucy_Skin", "#f0c4a8", roughness=0.46, sss=0.14, spec=0.28)
    hair_m   = mat_hair_strands("Lucy_Hair", "#4b3122", "#2e1c12")
    beanie_m = mat_cyl_rib_knit("Lucy_Beanie", "#f4ca46", "#d8ab28", rib_count=32.0, bump_str=0.20)
    pom_m    = mat_solid("Lucy_Pom", "#f6f2e8", roughness=0.82)
    scarf_m  = mat_cyl_rib_knit("Lucy_Scarf", "#5da6d8", "#488ec0", rib_count=24.0, bump_str=0.18)
    dot_m    = mat_solid("Lucy_ScarfDot", "#f4f6fa", roughness=0.5)
    sweat_m  = mat_cyl_rib_knit("Lucy_Sweater", "#ea7a5a", "#d26042", rib_count=32.0, bump_str=0.20)
    pants_m  = mat_cotton_weave("Lucy_Pants", "#b0a2dc", "#9284c2", bump_str=0.06)
    shoe_m   = mat_solid("Lucy_Shoe", "#f2b8c6", roughness=0.42, coat=0.10)
    sole_m   = mat_solid("Lucy_Sole", "#f6f6f8", roughness=0.48)
    gold_m   = mat_solid("Lucy_Clip", "#f0c446", roughness=0.22, coat=0.5)
    iris_m   = mat_gradient_iris("Lucy_Iris", "#4e2206", "#b6641c", "#f4ad48")

    root, pelvis, torso_j, neck_j = _base_rig(name, skin_m, scale=0.96, loc=loc, yaw_deg=yaw_deg)
    _add_face(name, neck_j, hair_m, iris_m, brow_tilt=-0.04, lashes=True, mouth="smile", freckles=True)

    _cyl(f"{name}_HairCap", 0.378, 0.382, 0.24, (0, 0.02, 0.60), hair_m, neck_j, segs=44, bevel=0.06)
    _box(f"{name}_HairBack", (0.74, 0.28, 0.56), (0, 0.24, 0.38), hair_m, neck_j, bevel=0.07)
    for sx in (-1, 1):
        _box(f"{name}_SideLock_{sx}", (0.12, 0.24, 0.42), (sx * 0.34, -0.06, 0.34), hair_m, neck_j, bevel=0.04)
        _curved_spike(f"{name}_Bang_{sx}",
                      [(sx * 0.14, -0.32, 0.56, 0.082), (sx * 0.15, -0.36, 0.46, 0.058), (sx * 0.13, -0.38, 0.36, 0.008)],
                      hair_m, neck_j)

    beanie_grp = bpy.data.objects.new(f"{name}_BeanieGrp", None)
    bpy.context.collection.objects.link(beanie_grp); beanie_grp.parent = neck_j
    _sphere(f"{name}_BeanieDome", 0.405, (0, 0.02, 0.64), beanie_m, scale=(1.02, 1.02, 0.72), parent=beanie_grp)
    _cyl(f"{name}_BeanieCuff", 0.420, 0.420, 0.12, (0, 0.01, 0.56), beanie_m, beanie_grp, segs=36, bevel=0.03)
    _box(f"{name}_Hairband", (0.68, 0.06, 0.035), (0, -0.35, 0.55), gold_m, beanie_grp, bevel=0.01)
    _sphere(f"{name}_BeaniePom", 0.105, (0, 0.04, 0.96), pom_m, parent=beanie_grp)

    _box(f"{name}_TorsoBase", (0.84, 0.50, 0.92), (0, 0, 0.47), sweat_m, torso_j, bevel=0.065)

    scarf_grp = bpy.data.objects.new(f"{name}_ScarfGrp", None)
    bpy.context.collection.objects.link(scarf_grp); scarf_grp.parent = torso_j
    _cyl(f"{name}_ScarfRing", 0.30, 0.32, 0.18, (0, 0, 0.92), scarf_m, scarf_grp, segs=32, bevel=0.04)
    for dx, dy, dz in [(-0.14, -0.28, 0.56), (0.14, -0.28, 0.56), (-0.14, -0.28, 0.36), (0.14, -0.28, 0.36)]:
        _sphere(f"{name}_ScarfDot_{dx}_{dz}", 0.024, (dx, dy, dz), dot_m, scale=(1, 0.4, 1), parent=scarf_grp)
    _box(f"{name}_ScarfTailL", (0.16, 0.06, 0.50), (-0.14, -0.255, 0.48), scarf_m, scarf_grp, bevel=0.02)
    _box(f"{name}_ScarfTailR", (0.16, 0.06, 0.50), ( 0.14, -0.255, 0.48), scarf_m, scarf_grp, bevel=0.02)

    _add_arms(name, torso_j, skin_m, sweat_m, sweat_m, sweat_m)
    _add_cargo_pants_shoes(name, pelvis, pants_m, shoe_m, sole_m, pockets=False)
    return root


def render_turnaround(build_fn, folder, name_lbl):
    os.makedirs(folder, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = 44; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1280; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("W"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = _hex("#2c384e")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.4

    for ln, en, lc in [("Key", 1600, (-4, -6, 5)), ("Fill", 1100, (5, -5, 3)), ("Rim", 1400, (0, 5, 4))]:
        ld = bpy.data.lights.new(ln, "AREA"); ld.energy = en; ld.size = 6.0
        lo = bpy.data.objects.new(ln, ld); bpy.context.collection.objects.link(lo)
        lo.location = lc; lo.visible_glossy = False
        lo.rotation_euler = (Vector((0, 0, 1.1)) - lo.location).to_track_quat("-Z", "Y").to_euler()

    flr_m = mat_solid("Flr", "#242e40", roughness=0.35)
    _box("Flr", (30, 20, 0.2), (0, 0, -0.1), flr_m, bevel=0)

    build_fn(name_lbl, (0, 0, 0), 0.0)
    cd = bpy.data.cameras.new("C"); cd.lens = 35
    co = bpy.data.objects.new("C", cd); bpy.context.collection.objects.link(co)
    co.location = (0, -6.2, 1.4); co.rotation_euler = (Vector((0, 0, 1.25)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, f"{name_lbl.lower()}.blend"))

    build_fn(name_lbl + "_Side", (-2.2, 0.2, 0), 90.0)
    build_fn(name_lbl + "_Back", ( 2.2, 0.2, 0), 180.0)
    co.location = (0, -8.5, 1.6); co.rotation_euler = (Vector((0, 0, 1.2)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(folder, f"{name_lbl.lower()}_turnaround.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render_turnaround(build_grandpa,     os.path.join(NPC_DIR, "Grandpa"),     "Grandpa")
    render_turnaround(build_grandmother, os.path.join(NPC_DIR, "Grandmother"), "Grandmother")
    render_turnaround(build_lucy,        os.path.join(NPC_DIR, "Lucy"),        "Lucy")
    print("STAGE1_ADDON_GRANDPA_GMA_LUCY_OK")
