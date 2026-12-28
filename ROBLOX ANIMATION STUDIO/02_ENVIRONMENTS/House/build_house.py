"""Builds Living Room, Bedroom (Main), and Dining Room in Blender 5.3+ Cycles (`02_ENVIRONMENTS/House/`).
1.4x R15-Architectural Scale Standard + EdgeSplit flat normals + shadow-transparent windows.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
SCH_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/School"
HSE_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/House"
for p in (MC_DIR, VIL_DIR, SCH_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive
from school_common import (
    mat_limestone, mat_wood_grain, build_modular_window, build_bookshelf,
    build_potted_plant, setup_school_scene, apply_arch_edge_splits
)


# ==================== HOUSE PROCEDURAL MATERIALS ====================
def mat_hardwood_planks(name="Hse_Planks", col1="#7c4f2a", col2="#643e1f", rough=0.26):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Coat Weight"].default_value = 0.32
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.38
    brk.inputs["Color1"].default_value = _hex(col1)
    brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex("#3b2312")
    brk.inputs["Scale"].default_value = 1.4
    brk.inputs["Mortar Size"].default_value = 0.008
    brk.inputs["Brick Width"].default_value = 1.8
    brk.inputs["Row Height"].default_value = 0.28
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.06
    nt.links.new(tc.outputs["Object"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_rug_geometric(name="Hse_GeoRug", base_hex="#cfc4b2", line_hex="#8e8270"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.90; bsdf.inputs["Sheen Weight"].default_value = 0.45
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w1 = nt.nodes.new("ShaderNodeTexWave"); w1.wave_type = "BANDS"; w1.bands_direction = "DIAGONAL"
    w1.inputs["Scale"].default_value = 1.8; w1.inputs["Distortion"].default_value = 0.0
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = _hex(line_hex)
    cr.color_ramp.elements[1].position = 0.12; cr.color_ramp.elements[1].color = _hex(base_hex)
    weave = nt.nodes.new("ShaderNodeTexNoise"); weave.inputs["Scale"].default_value = 160.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.12
    nt.links.new(tc.outputs["Object"], w1.inputs["Vector"])
    nt.links.new(w1.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tc.outputs["Object"], weave.inputs["Vector"])
    nt.links.new(weave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_mountain_art(name="Hse_MtnArt", sky_hex="#e6c496", mtn_hex="#344258", emit=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.45
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    # Natural asymmetric mountain ridge via multi-octave Noise (no uniform sawtooth wave!)
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 2.4; noise.inputs["Detail"].default_value = 5.0
    add_z = nt.nodes.new("ShaderNodeMath"); add_z.operation = "ADD"
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 0.48
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "LINEAR"
    cr.color_ramp.elements[0].position = 0.62; cr.color_ramp.elements[0].color = _hex(mtn_hex)
    cr.color_ramp.elements[1].position = 0.72; cr.color_ramp.elements[1].color = _hex(sky_hex)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(tc.outputs["Generated"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], mul.inputs[0])
    nt.links.new(sep.outputs["Z"], add_z.inputs[0]); nt.links.new(mul.outputs["Value"], add_z.inputs[1])
    nt.links.new(add_z.outputs["Value"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    if emit > 0:
        nt.links.new(cr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


# ==================== SHARED HOME ARCHITECTURAL HELPERS ====================
def _cam_save(scene, out_dir, blend_name, shots):
    apply_arch_edge_splits()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, blend_name))
    for img_name, loc, target, lens in shots:
        cd = bpy.data.cameras.new("CamD"); cd.lens = lens
        cam = bpy.data.objects.new("Cam", cd); bpy.context.collection.objects.link(cam)
        scene.camera = cam; cam.location = loc
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(out_dir, img_name)
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)


def _add_coffered_ceiling(name, W, D, H, beam_m, ceil_m, parent, spot_positions):
    _box(f"{name}_Slab", (W, D, 0.2), (0, 0, H + 0.1), ceil_m, parent, bevel=0)
    for bx in (-W * 0.25, 0.0, W * 0.25):
        _box(f"{name}_BeamX_{bx:.1f}", (0.28, D, 0.28), (bx, 0, H - 0.12), beam_m, parent, bevel=0.01)
    for by in (-D * 0.25, 0.0, D * 0.25):
        _box(f"{name}_BeamY_{by:.1f}", (W, 0.28, 0.28), (0, by, H - 0.12), beam_m, parent, bevel=0.01)
    spot_m = mat_emissive(f"{name}_SpotE", "#fff4df", strength=7.5)
    for si, (sx, sy) in enumerate(spot_positions):
        _cyl(f"{name}_Spot_{si}", 0.14, 0.14, 0.04, (sx, sy, H - 0.01), spot_m, parent, subsurf=0)


def _add_drum_pendant(name, loc, ceiling_h, shade_m, rod_m, parent, r=0.58, energy=280):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent
    rod_h = max(0.3, ceiling_h - loc[2] - 0.18)
    _cyl(f"{name}_Rod", 0.02, 0.02, rod_h, (0, 0, 0.18 + rod_h * 0.5), rod_m, g, subsurf=0)
    _cyl(f"{name}_Drum", r, r, 0.36, (0, 0, 0), shade_m, g, segs=40, bevel=0.02, subsurf=0)
    pt = bpy.data.lights.new(f"{name}_Light", "POINT"); pt.energy = energy; pt.color = (1.0, 0.88, 0.72)
    po = bpy.data.objects.new(f"{name}_Light", pt); bpy.context.collection.objects.link(po)
    po.location = (0, 0, -0.15); po.parent = g


def _add_curtains(name, w_span, h, loc, fab_m, rod_m, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.parent = parent
    _cyl(f"{name}_Rod", 0.028, 0.028, w_span + 1.4, (0, -0.14, h + 0.12), rod_m, g, rot=(0, math.radians(90), 0), subsurf=0)
    for side in (-1, 1):
        cx = side * (w_span * 0.5 + 0.35)
        for fi in range(4):
            _cyl(f"{name}_Fold_{side}_{fi}", 0.10, 0.12, h + 0.10, (cx + (fi - 1.5) * 0.16, -0.12 + (fi % 2) * 0.04, h * 0.5), fab_m, g, subsurf=0)


def _add_wall_art(name, w, h, loc, frame_m, art_m, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.parent = parent
    _box(f"{name}_Frame", (w + 0.12, 0.06, h + 0.12), (0, 0, 0), frame_m, g, bevel=0.01)
    _box(f"{name}_Canvas", (w, 0.075, h), (0, 0, 0), art_m, g, bevel=0)


def _add_lamp(name, loc, base_m, shade_m, parent, h_stem=0.45, r_shade=0.22, energy=130):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent
    _cyl(f"{name}_Base", r_shade * 0.45, r_shade * 0.35, h_stem * 0.45, (0, 0, h_stem * 0.22), base_m, g, bevel=0.02)
    _cyl(f"{name}_Stem", 0.025, 0.025, h_stem * 0.55, (0, 0, h_stem * 0.72), base_m, g, subsurf=0)
    _cyl(f"{name}_Shade", r_shade, r_shade * 0.76, h_stem * 0.55, (0, 0, h_stem + h_stem * 0.22), shade_m, g, subsurf=0)
    pt = bpy.data.lights.new(f"{name}_L", "POINT"); pt.energy = energy; pt.color = (1.0, 0.80, 0.50)
    po = bpy.data.objects.new(f"{name}_L", pt); bpy.context.collection.objects.link(po)
    po.location = (0, 0, h_stem + 0.1); po.parent = g


# ==================== 1. FAMILY LIVING ROOM (11.2m x 8.4m x 4.4m) ====================
def build_living_room():
    scene = setup_school_scene(samples=58, sun_elev=18.0, sun_az=72.0, sky_strength=0.82)
    root = bpy.data.objects.new("House_LivingRoom", None); bpy.context.collection.objects.link(root)

    plank_m = mat_hardwood_planks("LR_Planks", "#82542e", "#694121")
    wall_m  = mat_solid("LR_CreamWall", "#e8dfd0", roughness=0.72)
    trim_m  = mat_solid("LR_WhiteTrim", "#f2eee6", roughness=0.52)
    walnut_m = mat_wood_grain("LR_Walnut", "#4a2c18", "#6d4428", roughness=0.36)
    stone_m = mat_limestone("LR_FireplaceStone", "#8f867c", "#746c63")
    sofa_m  = mat_cotton_weave("LR_BeigeSofa", "#d2c8ba", "#bfb4a4", bump_str=0.14)
    navy_m  = mat_cotton_weave("LR_NavyPillow", "#25344d", "#1a2538", bump_str=0.10)
    rug_m   = mat_rug_geometric("LR_Rug", "#cfc4b2", "#8e8270")
    iron_m  = mat_metal("LR_BlackIron", "#1a1b20", roughness=0.30)
    gold_m  = mat_metal("LR_Brass", "#d4aa56", roughness=0.25)
    curt_m  = mat_cotton_weave("LR_Curtains", "#ded5c4", "#cbc0ae", bump_str=0.10)
    fire_m  = mat_emissive("LR_FireGlow", "#ff7418", strength=8.0)
    shade_m = mat_emissive("LR_ShadeGlow", "#ffe4b2", strength=4.8)
    sconce_m = mat_emissive("LR_SconceGlow", "#ffd082", strength=7.5)
    art_m   = mat_mountain_art("LR_Art", "#eab888", "#2d3c4e")

    W, D, H = 11.2, 8.4, 4.4
    _box("Floor", (W + 4, D + 4, 0.2), (0, 0, -0.1), plank_m, root, bevel=0)
    _box("AreaRug", (6.2, 5.2, 0.03), (-0.4, -0.2, 0.015), rug_m, root, bevel=0.01)
    _add_coffered_ceiling("LRCeil", W, D, H, trim_m, wall_m, root, [(-3.8, -2.8), (3.8, -2.8), (-3.8, 2.8), (3.8, 2.8)])
    _add_drum_pendant("LRPendant", (-0.4, 0.2, 3.45), H, shade_m, iron_m, root, r=0.68, energy=260)

    # Walls: Front Fireplace Wall (`y=+4.2`), Right TV Wall (`x=+5.6`), Rear Entry Arch & Staircase (`y=-4.2`), Left Window Wall (`x=-5.6`)
    _box("FrontWall", (W, 0.35, H), (0, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("RWall", (0.35, D, H), (W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    # Left Wall w/ Tall Sunlit French Windows + Curtains!
    for wy in (-4.2, 4.2):
        _box(f"LCol_{wy}", (0.35, 1.5, H), (-W * 0.5, wy, H * 0.5), wall_m, root, bevel=0)
    _box("LBot", (0.35, D, 0.75), (-W * 0.5, 0, 0.375), wall_m, root, bevel=0)
    _box("LTop", (0.35, D, 0.65), (-W * 0.5, 0, H - 0.325), wall_m, root, bevel=0)
    build_modular_window("LRWin", 6.2, 3.0, (-W * 0.5, 0, 2.25), root, rot=(0, 0, math.radians(90)))
    _add_curtains("LRCurt", 6.4, 3.85, (-W * 0.5 + 0.22, 0, 0.0), curt_m, iron_m, root, rot=(0, 0, math.radians(90)))
    # Rear Entry Arch + Enclosed Stairwell Hall Alcove (`so angle02 sees cozy indoor stairs, NOT exterior sky!`)
    for sx in (-4.2, 4.2):
        _box(f"RearPil_{sx}", (3.0, 0.35, H), (sx, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("RearTop", (W, 0.35, 1.1), (0, -D * 0.5, H - 0.55), wall_m, root, bevel=0)
    _box("ArchTrim", (5.4, 0.42, 0.25), (0, -D * 0.5, 3.35), trim_m, root, bevel=0.01)
    _box("HallAlcoveB", (W, 0.35, H), (0, -D * 0.5 - 4.4, H * 0.5), wall_m, root, bevel=0)
    _box("HallAlcoveR", (0.35, 4.8, H), (W * 0.5, -D * 0.5 - 2.2, H * 0.5), wall_m, root, bevel=0)
    _box("HallAlcoveL", (0.35, 4.8, H), (-W * 0.5, -D * 0.5 - 2.2, H * 0.5), wall_m, root, bevel=0)
    _box("HallAlcoveCeil", (W, 4.8, 0.2), (0, -D * 0.5 - 2.2, H + 0.1), wall_m, root, bevel=0)
    for si in range(7):
        _box(f"Stair_{si}", (1.8, 0.45, 0.32), (3.8, -D * 0.5 - 1.2 - si * 0.45, 0.16 + si * 0.32), walnut_m, root, bevel=0.01)

    # Front Stone Fireplace, Glowing Logs, Walnut Mantel, Mountain Painting, Twin Sconces & Built-in Bookcases!
    _box("Chimney", (3.2, 0.85, H), (0, D * 0.5 - 0.42, H * 0.5), stone_m, root, bevel=0.03)
    _box("Hearth", (3.6, 1.25, 0.22), (0, D * 0.5 - 0.55, 0.11), stone_m, root, bevel=0.02)
    _box("FireboxVoid", (1.65, 0.55, 1.25), (0, D * 0.5 - 0.65, 0.84), iron_m, root, bevel=0.01)
    _box("FireLogs", (1.0, 0.35, 0.28), (0, D * 0.5 - 0.68, 0.42), fire_m, root, bevel=0.06)
    fl_pt = bpy.data.lights.new("FireL", "POINT"); fl_pt.energy = 320; fl_pt.color = (1.0, 0.52, 0.16)
    fl_o = bpy.data.objects.new("FireL", fl_pt); bpy.context.collection.objects.link(fl_o)
    fl_o.location = (0, D * 0.5 - 1.15, 0.72); fl_o.parent = root
    _box("MantelShelf", (3.5, 0.50, 0.16), (0, D * 0.5 - 0.75, 1.85), walnut_m, root, bevel=0.02)
    _add_wall_art("MantelArt", 2.0, 1.25, (0, D * 0.5 - 0.86, 2.85), walnut_m, art_m, root)
    for sx in (-2.0, 2.0):
        _box(f"LRSconce_{sx}", (0.14, 0.14, 0.36), (sx, D * 0.5 - 0.22, 2.55), sconce_m, root, bevel=0.03)
        pt = bpy.data.lights.new(f"LRScL_{sx}", "POINT"); pt.energy = 120; pt.color = (1.0, 0.76, 0.42)
        po = bpy.data.objects.new(f"LRScL_{sx}", pt); bpy.context.collection.objects.link(po)
        po.location = (sx, D * 0.5 - 0.40, 2.55); po.parent = root
    for sx in (-3.6, 3.6):
        build_bookshelf(f"LRBooks_{sx}", 2.6, 3.8, 0.62, (sx, D * 0.5 - 0.45, 0.0), walnut_m, root)

    # L-Shaped Sectional Sofa along Left Window (`back at x=-3.68`) + Chaise returning at Back (`y=-2.2`) so Fireplace is 100% OPEN!
    _box("SofaBaseMain", (1.45, 4.8, 0.42), (-3.1, 0.0, 0.25), sofa_m, root, bevel=0.06)
    _box("SofaBaseChaise", (3.2, 1.45, 0.42), (-1.4, -1.70, 0.25), sofa_m, root, bevel=0.06)
    _box("SofaBackL", (0.35, 4.8, 0.95), (-3.68, 0.0, 0.70), sofa_m, root, bevel=0.07)
    _box("SofaBackB", (3.2, 0.35, 0.95), (-1.4, -2.28, 0.70), sofa_m, root, bevel=0.07)
    _box("SofaArmN", (1.45, 0.32, 0.75), (-3.1, 2.25, 0.55), sofa_m, root, bevel=0.07)
    for si in range(3):
        _box(f"CushL_{si}", (1.10, 1.42, 0.24), (-3.0, -1.25 + si * 1.48, 0.56), sofa_m, root, bevel=0.06)
        _box(f"PillL_{si}", (0.24, 0.55, 0.52), (-3.40, -1.25 + si * 1.48, 0.92), navy_m if si == 1 else sofa_m, root, bevel=0.06, rot=(0, math.radians(-18), 0))
    _box("Ottoman", (1.25, 1.15, 0.58), (1.3, 0.2, 0.30), sofa_m, root, bevel=0.07)

    # Walnut Coffee Table w/ Books & Plant (`center`)
    _box("CoffeeTop", (1.9, 1.15, 0.10), (-0.5, -0.1, 0.65), walnut_m, root, bevel=0.025)
    for lx in (-0.80, 0.80):
        for ly in (-0.45, 0.45):
            _box(f"CTLeg_{lx}_{ly}", (0.09, 0.09, 0.60), (-0.5 + lx, -0.1 + ly, 0.30), walnut_m, root, bevel=0.01)
    build_potted_plant("CTPlant", (-0.5, -0.1, 0.70), scale=0.55, parent=root)

    # Right Wall Walnut TV Console + Wide Flatscreen TV + Floor Lamp + Plants!
    _box("TVConsole", (0.78, 3.8, 1.05), (W * 0.5 - 0.52, 0.2, 0.525), walnut_m, root, bevel=0.025)
    _box("TVScreen", (0.10, 2.8, 1.55), (W * 0.5 - 0.25, 0.2, 2.15), iron_m, root, bevel=0.02)
    _add_lamp("LRFloorLamp", (W * 0.5 - 0.75, 3.0, 0.0), gold_m, shade_m, root, h_stem=2.15, r_shade=0.35, energy=140)
    build_potted_plant("LRPlant1", (-W * 0.5 + 0.75, -2.9, 0.0), scale=1.25, parent=root)
    build_potted_plant("LRPlant2", ( W * 0.5 - 0.75, -2.6, 0.0), scale=1.05, parent=root)

    _cam_save(scene, os.path.join(HSE_DIR, "LivingRoom"), "house_living_room.blend", [
        ("living_room_angle01.png", (-2.2, -3.5, 2.2), (0.0, 2.4, 1.6), 22),
        ("living_room_angle02.png", (-4.4, -1.8, 2.0), (4.2, 0.2, 1.4), 24),
    ])
    print("FINISHED: house_living_room")


# ==================== 2. BEDROOM MAIN (7.0m x 5.6m x 4.0m) ====================
def build_bedroom_main():
    scene = setup_school_scene(samples=58, sun_elev=8.0, sun_az=20.0, sky_strength=0.45)
    root = bpy.data.objects.new("House_Bedroom_Main", None); bpy.context.collection.objects.link(root)

    plank_m = mat_hardwood_planks("BM_Planks", "#744825", "#5b361a")
    wall_m  = mat_solid("BM_DarkSlate", "#2c3442", roughness=0.72)
    walnut_m = mat_wood_grain("BM_Walnut", "#4a2e1a", "#6e472a", roughness=0.36)
    rug_m   = mat_cotton_weave("BM_GreyRug", "#7a7e86", "#666a72", bump_str=0.14)
    sheet_m = mat_cotton_weave("BM_Sheets", "#e6e2da", "#d4cfc6", bump_str=0.08)
    navy_m  = mat_cotton_weave("BM_NavyDuvet", "#14264f", "#0d1a38", bump_str=0.12)
    iron_m  = mat_metal("BM_Black", "#17181d", roughness=0.32)
    led_amb = mat_emissive("BM_WarmLED", "#ffaa46", strength=5.5)
    shade_m = mat_emissive("BM_LampShade", "#ffd998", strength=6.5)
    mon_m   = mat_mountain_art("BM_MonitorSky", "#ffaa68", "#1d2638", emit=2.6)
    art_m   = mat_mountain_art("BM_MtnPoster", "#7b8ca4", "#1b222e")

    W, D, H = 7.0, 5.6, 4.0
    _box("Floor", (W, D, 0.2), (0, 0, -0.1), plank_m, root, bevel=0)
    _box("BedRug", (4.6, 4.0, 0.03), (-0.8, 0.1, 0.015), rug_m, root, bevel=0.01)
    _box("Ceiling", (W, D, 0.2), (0, 0, H + 0.1), wall_m, root, bevel=0)
    _cyl("CeilSpot", 0.16, 0.16, 0.04, (0, 0, H - 0.01), led_amb, root, subsurf=0)
    c_lt = bpy.data.lights.new("BMCeilL", "AREA"); c_lt.energy = 85; c_lt.size = 2.0; c_lt.color = (1.0, 0.86, 0.72)
    c_lo = bpy.data.objects.new("BMCeilL", c_lt); bpy.context.collection.objects.link(c_lo)
    c_lo.location = (0, 0, H - 0.15); c_lo.parent = root

    # Walls (`dark slate bedroom` + Sunset Blinded Window at Back `y=+2.8`)
    _box("LWall", (0.35, D, H), (-W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("RWall", (0.35, D, H), ( W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("SWall", (W, 0.35, H), (0, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    for wx in (-2.4, 2.4):
        _box(f"NCol_{wx}", (2.2, 0.35, H), (wx, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("NBot", (2.6, 0.35, 1.35), (0, D * 0.5, 0.675), wall_m, root, bevel=0)
    _box("NTop", (2.6, 0.35, 0.75), (0, D * 0.5, H - 0.375), wall_m, root, bevel=0)
    build_modular_window("BMWin", 2.6, 1.9, (0, D * 0.5, 2.30), root, blinds=True)

    # Low Walnut Bed (`x = -1.7, y = -0.3`) w/ Warm LED Underglow & Headboard Backlight + Navy Duvet + Pillows!
    _box("BedFrame", (2.9, 2.5, 0.36), (-1.8, -0.3, 0.24), walnut_m, root, bevel=0.03)
    _box("BedLED", (2.8, 2.4, 0.06), (-1.8, -0.3, 0.05), led_amb, root, bevel=0)
    bed_lt = bpy.data.lights.new("BedUndL", "POINT"); bed_lt.energy = 110; bed_lt.color = (1.0, 0.68, 0.28)
    bed_lo = bpy.data.objects.new("BedUndL", bed_lt); bpy.context.collection.objects.link(bed_lo)
    bed_lo.location = (-1.8, -0.3, 0.14); bed_lo.parent = root
    _box("Headboard", (0.20, 2.55, 1.25), (-W * 0.5 + 0.25, -0.3, 0.85), walnut_m, root, bevel=0.04)
    _box("HeadLED", (0.06, 2.45, 0.08), (-W * 0.5 + 0.18, -0.3, 1.48), led_amb, root, bevel=0)
    _box("Mattress", (2.65, 2.30, 0.34), (-1.85, -0.3, 0.56), sheet_m, root, bevel=0.08)
    _box("NavyDuvet", (1.85, 2.36, 0.38), (-1.40, -0.3, 0.58), navy_m, root, bevel=0.09)
    for py in (-0.82, 0.22):
        _box(f"Pillow_{py}", (0.55, 0.78, 0.22), (-2.85, py, 0.82), sheet_m, root, bevel=0.08, rot=(0, math.radians(-14), 0))
    _add_wall_art("BedArt", 1.85, 1.15, (-W * 0.5 + 0.20, -0.3, 2.45), iron_m, art_m, root, rot=(0, 0, math.radians(90)))

    # Walnut Nightstand + Warm Table Lamp + Plant (`left of bed y = +1.8`)
    _box("Nightstand", (0.78, 0.82, 0.72), (-W * 0.5 + 0.52, 1.75, 0.36), walnut_m, root, bevel=0.025)
    _add_lamp("BedLamp", (-W * 0.5 + 0.52, 1.75, 0.72), walnut_m, shade_m, root, h_stem=0.45, r_shade=0.22, energy=140)
    build_potted_plant("BedPlant", (-W * 0.5 + 0.52, 2.15, 0.72), scale=0.48, parent=root)

    # Backlit Floating Shelves (`left of window` + `over desk on right wall`)
    _box("WindowShelf", (0.35, 1.2, 0.06), (-2.1, D * 0.5 - 0.22, 2.35), walnut_m, root, bevel=0.01, rot=(0, 0, math.radians(90)))
    _box("WinShelfLED", (0.06, 1.1, 0.03), (-2.1, D * 0.5 - 0.20, 2.31), led_amb, root, bevel=0, rot=(0, 0, math.radians(90)))
    build_potted_plant("ShfPlant", (-2.4, D * 0.5 - 0.25, 2.38), scale=0.48, parent=root)

    # Right Study & Gaming Setup (`x = +2.85, y = +0.5`) + Floating LED Shelf + Mountain Art + Wardrobe (`y = -1.8`)
    _box("DeskTop", (1.15, 2.8, 0.09), (W * 0.5 - 0.68, 0.6, 1.08), walnut_m, root, bevel=0.02)
    for dy in (-0.55, 1.75):
        _box(f"DeskPed_{dy}", (1.05, 0.52, 1.04), (W * 0.5 - 0.68, dy, 0.52), walnut_m, root, bevel=0.02)
    _box("DeskShelf", (0.36, 2.5, 0.07), (W * 0.5 - 0.34, 0.6, 2.45), walnut_m, root, bevel=0.015)
    _box("DeskShelfLED", (0.06, 2.4, 0.03), (W * 0.5 - 0.24, 0.6, 2.41), led_amb, root, bevel=0)
    dsl = bpy.data.lights.new("DeskStripL", "AREA"); dsl.energy = 80; dsl.size = 1.8; dsl.color = (1.0, 0.72, 0.35)
    dso = bpy.data.objects.new("DeskStripL", dsl); bpy.context.collection.objects.link(dso)
    dso.location = (W * 0.5 - 0.45, 0.6, 2.38); dso.parent = root
    # Widescreen Monitor w/ Sunset Wallpaper + Speakers + Ergonomic Gaming Chair + Wardrobe!
    _box("MonStand", (0.28, 0.34, 0.22), (W * 0.5 - 0.42, 0.6, 1.22), iron_m, root, bevel=0.01)
    _box("MonFrame", (0.06, 1.15, 0.66), (W * 0.5 - 0.44, 0.6, 1.62), iron_m, root, bevel=0.015)
    _box("MonScreen", (0.07, 1.08, 0.60), (W * 0.5 - 0.45, 0.6, 1.62), mon_m, root, bevel=0)
    for sy in (-0.15, 1.35):
        _box(f"DeskSpk_{sy}", (0.20, 0.18, 0.30), (W * 0.5 - 0.45, sy, 1.26), iron_m, root, bevel=0.015)
    for bi, b_col in enumerate(["#7a2024", "#223b66", "#2a5632", "#c28c32", "#dfd4bf"]):
        _box(f"ShfBk_{bi}", (0.22, 0.08, 0.34), (W * 0.5 - 0.34, -0.35 + bi * 0.14, 2.66), mat_solid(f"DkBk_{bi}", b_col), root, bevel=0.008)
    build_potted_plant("DeskShfPlant", (W * 0.5 - 0.34, 1.4, 2.49), scale=0.45, parent=root)
    gc = bpy.data.objects.new("GChair", None); bpy.context.collection.objects.link(gc)
    gc.location = (W * 0.5 - 1.55, 0.25, 0.0); gc.rotation_euler = (0, 0, math.radians(-32)); gc.parent = root
    _box("GChairSeat", (0.70, 0.68, 0.14), (0, 0, 0.72), iron_m, gc, bevel=0.04)
    _box("GChairBack", (0.14, 0.65, 1.02), (-0.30, 0, 1.24), iron_m, gc, bevel=0.04, rot=(0, math.radians(-8), 0))
    _box("Wardrobe", (0.95, 1.55, 3.15), (W * 0.5 - 0.62, -1.75, 1.575), walnut_m, root, bevel=0.03)
    _add_wall_art("WinMtnArt", 0.95, 1.20, (2.1, D * 0.5 - 0.20, 2.35), iron_m, art_m, root)

    _cam_save(scene, os.path.join(HSE_DIR, "Bedroom_Main"), "house_bedroom_main.blend", [
        ("bedroom_angle01.png", (0.2, -2.5, 1.85), (-0.5, 1.8, 1.15), 21),
        ("bedroom_angle02.png", (-0.8, 0.4, 1.75), (3.0, 0.6, 1.45), 24),
    ])
    print("FINISHED: house_bedroom_main")


# ==================== 3. DINING ROOM (7.0m x 5.6m x 4.0m) ====================
def build_dining_room():
    scene = setup_school_scene(samples=58, sun_elev=17.0, sun_az=12.0, sky_strength=0.85)
    root = bpy.data.objects.new("House_DiningRoom", None); bpy.context.collection.objects.link(root)

    plank_m = mat_hardwood_planks("DR_Planks", "#82542e", "#694121")
    wall_m  = mat_solid("DR_CreamWall", "#e6dccb", roughness=0.72)
    trim_m  = mat_solid("DR_WhiteTrim", "#f2eee6", roughness=0.52)
    walnut_m = mat_wood_grain("DR_Walnut", "#4a2c18", "#6d4428", roughness=0.36)
    fab_m   = mat_cotton_weave("DR_ChairBeige", "#d4cab9", "#bfb4a0", bump_str=0.12)
    rug_m   = mat_rug_geometric("DR_Rug", "#d5cbb8", "#9a8f7d")
    curt_m  = mat_cotton_weave("DR_Curtains", "#ded5c4", "#cbc0ae", bump_str=0.10)
    iron_m  = mat_metal("DR_Iron", "#22242a", roughness=0.32)
    shade_m = mat_emissive("DR_DrumLight", "#ffe5b5", strength=5.0)
    candle_m = mat_emissive("DR_Candle", "#ffc662", strength=7.5)
    bloom_m = mat_solid("DR_FlowerW", "#f4efe4", roughness=0.65, sss=0.25)
    art_m   = mat_mountain_art("DR_Art", "#eab888", "#2d3c4e")

    W, D, H = 7.0, 5.6, 4.0
    _box("Floor", (W, D, 0.2), (0, 0, -0.1), plank_m, root, bevel=0)
    _box("DiningRug", (5.0, 3.8, 0.03), (0, 0, 0.015), rug_m, root, bevel=0.01)
    _add_coffered_ceiling("DRCeil", W, D, H, trim_m, wall_m, root, [(-2.2, -1.6), (2.2, -1.6), (-2.2, 1.6), (2.2, 1.6)])
    _add_drum_pendant("DRPendant", (0, 0, 2.95), H, shade_m, iron_m, root, r=0.62, energy=240)

    # Walls: Sunlit Back Window + Curtains (`y=+2.8`), Left Sideboard Wall (`x=-3.5`), Right Wall w/ Doorway & Mountain Art (`x=+3.5`)
    _box("LWall", (0.35, D, H), (-W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("SWall", (W, 0.35, H), (0, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    for wx in (-2.5, 2.5):
        _box(f"NCol_{wx}", (2.0, 0.35, H), (wx, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("NBot", (3.2, 0.35, 0.90), (0, D * 0.5, 0.45), wall_m, root, bevel=0)
    _box("NTop", (3.2, 0.35, 0.60), (0, D * 0.5, H - 0.30), wall_m, root, bevel=0)
    build_modular_window("DRWin", 3.2, 2.5, (0, D * 0.5, 2.15), root)
    _add_curtains("DRCurt", 3.4, 3.65, (0, D * 0.5 - 0.22, 0.0), curt_m, iron_m, root)
    # Right Wall w/ Framed Mountain Art + Enclosed Adjacent Kitchen Hallway Alcove (`so angle02 sees cozy interior, zero open sky!`)
    _box("RWallF", (0.35, 3.4, H), (W * 0.5, 1.1, H * 0.5), wall_m, root, bevel=0)
    _box("RWallT", (0.35, 2.4, 0.9), (W * 0.5, -1.6, H - 0.45), wall_m, root, bevel=0)
    _box("KitAlcoveR", (0.35, 4.4, H), (W * 0.5 + 3.2, -0.6, H * 0.5), wall_m, root, bevel=0)
    _box("KitAlcoveB", (3.6, 0.35, H), (W * 0.5 + 1.6, -2.8, H * 0.5), wall_m, root, bevel=0)
    _box("KitAlcoveN", (3.6, 0.35, H), (W * 0.5 + 1.6, 1.6, H * 0.5), wall_m, root, bevel=0)
    _box("KitAlcoveC", (3.6, 4.4, 0.2), (W * 0.5 + 1.6, -0.6, H + 0.1), wall_m, root, bevel=0)
    _box("KitAlcoveF", (3.6, 4.4, 0.2), (W * 0.5 + 1.6, -0.6, -0.1), plank_m, root, bevel=0)
    _box("KitCounter", (0.9, 2.8, 1.1), (W * 0.5 + 2.5, -0.6, 0.55), walnut_m, root, bevel=0.02)
    _add_wall_art("DRArt1", 1.35, 1.05, (W * 0.5 - 0.20, 1.1, 2.25), walnut_m, art_m, root, rot=(0, 0, math.radians(-90)))

    # Center Walnut Dining Table + Cream Runner + Multi-Cluster Hydrangea Vase Centerpiece + Candles + 6 Beige Dining Chairs!
    _box("TableTop", (3.0, 1.55, 0.10), (0, 0, 1.06), walnut_m, root, bevel=0.025)
    _box("Runner", (0.62, 1.60, 0.02), (0, 0, 1.12), fab_m, root, bevel=0.005)
    for lx in (-1.28, 1.28):
        for ly in (-0.58, 0.58):
            _box(f"TLeg_{lx}_{ly}", (0.12, 0.12, 1.02), (lx, ly, 0.51), walnut_m, root, bevel=0.015)
    _cyl("Vase", 0.12, 0.09, 0.26, (0, 0, 1.25), bloom_m, root, bevel=0.02)
    leaf_g = mat_solid("DR_FlowerLeaf", "#345c26", roughness=0.55)
    for bi in range(14):
        ang = bi * 2.39996
        rr = 0.05 + 0.13 * math.sqrt(bi / 14.0)
        fl = _sphere(f"Flower_{bi}", 0.065 if bi % 2 == 0 else 0.052, (math.cos(ang) * rr, math.sin(ang) * rr, 1.44 + (bi % 3) * 0.04), bloom_m, parent=root, segs=10, subsurf=0)
        fl.data.polygons.foreach_set("use_smooth", [False] * len(fl.data.polygons))
    for li in range(5):
        ang = li * (math.tau / 5)
        _sphere(f"VLeaf_{li}", 0.07, (math.cos(ang) * 0.14, math.sin(ang) * 0.14, 1.40), leaf_g, scale=(1.3, 0.7, 0.3), parent=root, subsurf=0)
    for cy in (-0.28, 0.28):
        _cyl(f"Candle_{cy}", 0.045, 0.045, 0.12, (0, cy, 1.18), candle_m, root, subsurf=0)

    for si in range(3):
        cx = -0.95 + si * 0.95
        for side_y, r_z in [(-1.05, 0), (1.05, 180)]:
            cg = bpy.data.objects.new(f"DChair_{si}_{side_y}", None); bpy.context.collection.objects.link(cg)
            cg.location = (cx, side_y, 0); cg.rotation_euler = (0, 0, math.radians(r_z)); cg.parent = root
            _box(f"DCSeat_{si}_{side_y}", (0.64, 0.62, 0.12), (0, 0, 0.72), fab_m, cg, bevel=0.04)
            _box(f"DCBack_{si}_{side_y}", (0.62, 0.12, 0.84), (0, -0.26, 1.15), fab_m, cg, bevel=0.04, rot=(math.radians(-6), 0, 0))
            for lx in (-0.25, 0.25):
                for ly in (-0.24, 0.24):
                    _cyl(f"DCLeg_{si}_{side_y}_{lx}_{ly}", 0.03, 0.022, 0.68, (lx, ly, 0.34), walnut_m, cg, subsurf=0)

    # Left Wall Sideboard Buffet + Warm Table Lamp + Floating Shelf w/ Books & Trailing Plants + Corner Plant!
    _box("Sideboard", (0.76, 2.8, 1.12), (-W * 0.5 + 0.50, 0, 0.56), walnut_m, root, bevel=0.025)
    _add_lamp("DRSideLamp", (-W * 0.5 + 0.52, -0.9, 1.12), iron_m, shade_m, root, h_stem=0.45, r_shade=0.20, energy=120)
    _box("DRShelf", (0.36, 2.4, 0.07), (-W * 0.5 + 0.32, 0, 2.35), walnut_m, root, bevel=0.015)
    build_potted_plant("DRShfPlant", (-W * 0.5 + 0.32, -0.8, 2.38), scale=0.48, parent=root)
    build_potted_plant("DRCornerPl", (W * 0.5 - 0.65, D * 0.5 - 0.65, 0.0), scale=1.15, parent=root)

    _cam_save(scene, os.path.join(HSE_DIR, "DiningRoom"), "house_dining_room.blend", [
        ("dining_room_angle01.png", (-1.45, -2.55, 2.15), (0.0, 1.4, 1.35), 22),
        ("dining_room_angle02.png", (-2.6, -2.1, 1.95), (1.8, 1.2, 1.35), 25),
    ])
    print("FINISHED: house_dining_room")


if __name__ == "__main__":
    build_living_room()
    build_bedroom_main()
    build_dining_room()
