"""Builds and saves Exterior and Patient Room environments for Riverside Medical Center (`02_ENVIRONMENTS/Hospital/`).
1.4x R15-Architectural Scale Standard with EdgeSplit sharp normals and Is-Shadow-Ray glass bypass.
Renders hero Angle 01 & Angle 02 previews for visual verification.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
VIL_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Villains"
SCH_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/School"
HSE_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/House"
for p in (MC_DIR, VIL_DIR, SCH_DIR, HSE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _box, _cyl, _sphere
from build_villains import mat_metal, mat_emissive
from school_common import (
    mat_limestone, mat_glossy_floor_tiles, mat_wood_grain, mat_arch_glass,
    build_park_bench, build_potted_plant, build_classroom_door,
    build_modular_window, setup_school_scene, apply_arch_edge_splits,
)
from build_school_part1 import _add_3d_sign, _add_tree
from build_house import _cam_save, _add_wall_art, mat_mountain_art

BASE_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/Hospital"


# ==================== PROCEDURAL HOSPITAL MATERIALS ====================
def mat_concrete_panels(name="Hsp_CreamPanels", col1="#ebe7df", col2="#e5e0d7", mortar="#cfc9be"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.72
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath"); add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    brk = nt.nodes.new("ShaderNodeTexBrick")
    brk.offset = 0.0
    brk.inputs["Color1"].default_value = _hex(col1)
    brk.inputs["Color2"].default_value = _hex(col2)
    brk.inputs["Mortar"].default_value = _hex(mortar)
    brk.inputs["Scale"].default_value = 0.42
    brk.inputs["Mortar Size"].default_value = 0.010
    brk.inputs["Brick Width"].default_value = 1.6
    brk.inputs["Row Height"].default_value = 0.9
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.06
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0]); nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"]); nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brk.inputs["Vector"])
    nt.links.new(brk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brk.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_curtain_wall_glass(name="Hsp_CurtainGlass"):
    """Blue-tinted reflective medical glass with shadow-ray bypass for warm daylight transmission."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lp = nt.nodes.new("ShaderNodeLightPath")
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans.inputs["Color"].default_value = (0.88, 0.94, 1.0, 1.0)
    gls = nt.nodes.new("ShaderNodeBsdfPrincipled")
    gls.inputs["Base Color"].default_value = _hex("#4d79a8")
    gls.inputs["Roughness"].default_value = 0.04
    gls.inputs["IOR"].default_value = 1.52
    gls.inputs["Transmission Weight"].default_value = 0.62
    gls.inputs["Alpha"].default_value = 0.62
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    nt.links.new(gls.outputs["BSDF"], mix.inputs[1])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


def mat_ecg_screen(name="Hsp_ECG"):
    """Emissive dark medical monitor shader with multi-channel glowing ECG & SpO2 waveforms."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = _hex("#091118")
    bsdf.inputs["Roughness"].default_value = 0.12

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    # Horizontal ECG trace bands across Z of generated coordinates
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"; wave.bands_direction = "Z"
    wave.wave_profile = "SAW"
    wave.inputs["Scale"].default_value = 5.5
    wave.inputs["Distortion"].default_value = 3.2
    wave.inputs["Detail"].default_value = 2.0

    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"
    e0 = cr.color_ramp.elements[0]; e0.position = 0.0; e0.color = _hex("#061018")
    e1 = cr.color_ramp.elements[1]; e1.position = 0.84; e1.color = _hex("#2cf27b")
    e2 = cr.color_ramp.elements.new(0.92); e2.color = _hex("#2ec8ff")

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(tc.outputs["Generated"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 3.2
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


# ==================== REUSABLE HOSPITAL PROPS ====================
def build_red_cross(name, loc, scale=1.0, parent=None, rot=(0, 0, 0), red_m=None):
    if red_m is None:
        red_m = mat_solid("Hsp_RedCross", "#c82028", roughness=0.30)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    _box(f"{name}_V", (0.34, 0.14, 1.00), (0, 0, 0), red_m, g, bevel=0.015)
    _box(f"{name}_H", (1.00, 0.14, 0.34), (0, 0, 0), red_m, g, bevel=0.015)
    return g


def build_glass_curtain_panel(name, w, h, cols, rows, loc, frame_m, glass_m, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.parent = parent
    _box(f"{name}_Glass", (w - 0.08, 0.05, h - 0.08), (0, 0, 0), glass_m, g, bevel=0)
    for ci in range(cols + 1):
        cx = -w * 0.5 + ci * (w / cols)
        _box(f"{name}_MV_{ci}", (0.11, 0.18, h), (cx, 0, 0), frame_m, g, bevel=0.008)
    for ri in range(rows + 1):
        rz = -h * 0.5 + ri * (h / rows)
        _box(f"{name}_MH_{ri}", (w + 0.08, 0.18, 0.11), (0, 0, rz), frame_m, g, bevel=0.008)
    return g


def build_ambulance(name, loc, parent=None, rot=(0, 0, 0)):
    """Detailed EMS Ambulance van (~6.2m x 2.3m x 2.8m) with glowing lightbar & red stripe."""
    body_m   = mat_solid("Amb_White", "#f0f2f5", roughness=0.24)
    red_m    = mat_solid("Amb_Red", "#961218", roughness=0.26)
    tire_m   = mat_solid("Amb_Tire", "#1a1c20", roughness=0.72)
    rim_m    = mat_metal("Amb_Rim", "#c6ccd4", roughness=0.22)
    chrome_m = mat_metal("Amb_Chrome", "#d6dce2", roughness=0.18)
    cab_g    = mat_solid("Amb_Windshield", "#151f2c", roughness=0.06)
    head_e   = mat_emissive("Amb_Headlight", "#fff3d4", strength=6.5)
    red_e    = mat_emissive("Amb_BeaconR", "#ff2630", strength=5.5)
    blue_e   = mat_emissive("Amb_BeaconB", "#268cff", strength=5.5)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent

    # Patient rear box (+X front cab, -X rear box in local space)
    _box(f"{name}_Box", (3.95, 2.32, 2.05), (-0.85, 0, 1.56), body_m, g, bevel=0.06)
    # Red waist stripe along both sides + rear
    _box(f"{name}_StripeBox", (3.99, 2.35, 0.24), (-0.85, 0, 1.38), red_m, g, bevel=0.01)
    _box(f"{name}_RoofCap", (3.75, 2.15, 0.14), (-0.85, 0, 2.62), body_m, g, bevel=0.04)
    # Side red crosses facing +Y / -Y (`rot=(0,0,0)` keeps width along X, thickness along Y)
    for sy in (-1.18, 1.18):
        build_red_cross(f"{name}_SideCross_{sy:.1f}", (-1.35, sy, 1.98), scale=0.66, parent=g,
                        rot=(0, 0, 0), red_m=red_m)
    # Rear doors dark windows + tail lights
    for ry in (-0.52, 0.52):
        _box(f"{name}_RearWin_{ry:.1f}", (0.06, 0.72, 0.60), (-2.84, ry, 1.96), cab_g, g, bevel=0.01)
        _box(f"{name}_TailL_{ry:.1f}", (0.06, 0.22, 0.34), (-2.84, ry * 1.95, 0.88), red_e, g, bevel=0.01)

    # Cab chassis + sloped windshield hood (+X forward)
    _box(f"{name}_CabBody", (1.65, 2.06, 1.18), (1.72, 0, 1.12), body_m, g, bevel=0.05)
    _box(f"{name}_CabHood", (1.05, 1.98, 0.62), (2.42, 0, 0.88), body_m, g, bevel=0.06,
         rot=(0, math.radians(11), 0))
    _box(f"{name}_CabRoof", (1.35, 1.96, 0.68), (1.62, 0, 1.94), body_m, g, bevel=0.05)
    _box(f"{name}_Windshield", (0.14, 1.82, 0.72), (2.15, 0, 1.72), cab_g, g, bevel=0.02,
         rot=(0, math.radians(-26), 0))
    _box(f"{name}_SideWin", (0.88, 2.08, 0.56), (1.62, 0, 1.72), cab_g, g, bevel=0.01)
    # Grille + headlights + front/rear bumpers
    _box(f"{name}_Grille", (0.08, 1.12, 0.42), (2.94, 0, 0.86), chrome_m, g, bevel=0.015)
    _box(f"{name}_FrontBumper", (0.28, 2.12, 0.24), (2.88, 0, 0.48), tire_m, g, bevel=0.03)
    _box(f"{name}_RearStep", (0.34, 2.26, 0.16), (-2.86, 0, 0.44), chrome_m, g, bevel=0.02)
    for sy in (-0.78, 0.78):
        _box(f"{name}_HeadL_{sy:.1f}", (0.10, 0.34, 0.20), (2.91, sy, 0.84), head_e, g, bevel=0.02)
        _box(f"{name}_Mirror_{sy:.1f}", (0.12, 0.18, 0.28), (1.92, sy * 1.48, 1.56), tire_m, g, bevel=0.02)

    # Rooftop emergency lightbar
    _box(f"{name}_BarBase", (0.32, 1.44, 0.10), (1.65, 0, 2.34), chrome_m, g, bevel=0.02)
    _box(f"{name}_BarRed", (0.30, 0.64, 0.14), (1.65, -0.36, 2.40), red_e, g, bevel=0.025)
    _box(f"{name}_BarBlue", (0.30, 0.64, 0.14), (1.65, 0.36, 2.40), blue_e, g, bevel=0.025)
    _box(f"{name}_RearBarR", (0.24, 0.45, 0.12), (-2.68, -0.68, 2.66), red_e, g, bevel=0.02)
    _box(f"{name}_RearBarB", (0.24, 0.45, 0.12), (-2.68, 0.68, 2.66), blue_e, g, bevel=0.02)

    # 4 Wheels
    for wx in (-1.62, 1.98):
        for wy in (-1.04, 1.04):
            _cyl(f"{name}_Tire_{wx:.1f}_{wy:.1f}", 0.44, 0.44, 0.28, (wx, wy, 0.44), tire_m, g,
                 rot=(math.radians(90), 0, 0), bevel=0.04, subsurf=0)
            _cyl(f"{name}_Rim_{wx:.1f}_{wy:.1f}", 0.25, 0.25, 0.30, (wx, wy, 0.44), rim_m, g,
                 rot=(math.radians(90), 0, 0), bevel=0.015, subsurf=0)
    return g


def build_hospital_bed(name, loc, parent=None, rot=(0, 0, 0)):
    """Detailed inclined hospital bed with casters, side rails, white sheets & cobalt blanket."""
    ivory_m  = mat_solid("Bed_Ivory", "#dedad0", roughness=0.40)
    frame_m  = mat_metal("Bed_Steel", "#969da6", roughness=0.28)
    blue_bum = mat_solid("Bed_BlueTrim", "#4b74ab", roughness=0.35)
    sheet_m  = mat_cotton_weave("Bed_Sheets", "#f2f1ec", "#e2e0da", bump_str=0.08)
    blank_m  = mat_cotton_weave("Bed_Blanket", "#2e4e7e", "#20395e", bump_str=0.14)
    caster_m = mat_solid("Bed_Caster", "#222428", roughness=0.55)

    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot
    if parent: g.parent = parent

    # Caster wheels + steel lower frame
    for cx in (-1.28, 1.28):
        for cy in (-0.56, 0.56):
            _cyl(f"{name}_Wheel_{cx:.1f}_{cy:.1f}", 0.09, 0.09, 0.06, (cx, cy, 0.09), caster_m, g,
                 rot=(math.radians(90), 0, 0), subsurf=0)
            _cyl(f"{name}_Post_{cx:.1f}_{cy:.1f}", 0.04, 0.04, 0.42, (cx, cy, 0.34), frame_m, g, subsurf=0)
    _box(f"{name}_Chassis", (2.82, 1.18, 0.12), (0, 0, 0.56), frame_m, g, bevel=0.02)

    # Flat lower mattress deck + raised angled upper torso section (`-X` is head)
    _box(f"{name}_MattLower", (1.82, 1.24, 0.24), (0.48, 0, 0.74), sheet_m, g, bevel=0.05)
    _box(f"{name}_MattUpper", (1.06, 1.24, 0.22), (-0.82, 0, 0.94), sheet_m, g, bevel=0.05,
         rot=(0, math.radians(-26), 0))
    # White pillow flush on inclined backrest
    _box(f"{name}_Pillow", (0.48, 0.76, 0.14), (-0.98, 0, 1.07), sheet_m, g, bevel=0.05,
         rot=(0, math.radians(-26), 0))
    # Cobalt-blue folded blanket over lower 60% of bed
    _box(f"{name}_BlanketTop", (1.42, 1.30, 0.06), (0.66, 0, 0.87), blank_m, g, bevel=0.025)
    for sy in (-0.64, 0.64):
        _box(f"{name}_BlanketSide_{sy:.1f}", (1.40, 0.05, 0.28), (0.66, sy, 0.74), blank_m, g, bevel=0.02)

    # Headboard & Footboard with blue accents
    _box(f"{name}_Headboard", (0.10, 1.34, 0.92), (-1.45, 0, 1.02), ivory_m, g, bevel=0.03)
    _box(f"{name}_Footboard", (0.10, 1.34, 0.76), (1.45, 0, 0.94), ivory_m, g, bevel=0.03)
    _box(f"{name}_FootAccent", (0.12, 0.92, 0.26), (1.46, 0, 0.88), blue_bum, g, bevel=0.02)
    for cy in (-0.64, 0.64):
        _box(f"{name}_Bump_{cy:.1f}", (0.12, 0.12, 0.14), (1.46, cy, 0.60), blue_bum, g, bevel=0.02)

    # Side Safety Rails
    for sy in (-0.66, 0.66):
        _box(f"{name}_RailTop_{sy:.1f}", (1.24, 0.05, 0.06), (-0.18, sy, 1.12), ivory_m, g, bevel=0.015)
        _box(f"{name}_RailBot_{sy:.1f}", (1.24, 0.04, 0.05), (-0.18, sy, 0.86), frame_m, g, bevel=0.01)
        for rx in (-0.72, 0.36):
            _cyl(f"{name}_RailV_{sy:.1f}_{rx:.1f}", 0.022, 0.022, 0.32, (rx, sy, 0.98), frame_m, g, subsurf=0)
    return g


def build_iv_stand(name, loc, parent=None):
    chrome_m = mat_metal("IV_Chrome", "#ced4dc", roughness=0.16)
    bag_m    = mat_arch_glass("IV_Saline")
    liq_m    = mat_solid("IV_Fluid", "#cfe6f5", roughness=0.22, sss=0.35)
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.parent = parent
    _cyl(f"{name}_Hub", 0.05, 0.06, 0.12, (0, 0, 0.10), chrome_m, g, subsurf=0)
    for ai in range(5):
        ang = ai * (math.tau / 5)
        _box(f"{name}_Leg_{ai}", (0.34, 0.04, 0.03), (math.cos(ang) * 0.17, math.sin(ang) * 0.17, 0.08),
             chrome_m, g, bevel=0.008, rot=(0, 0, ang))
    _cyl(f"{name}_PoleLow", 0.025, 0.022, 1.45, (0, 0, 0.84), chrome_m, g, subsurf=0)
    _cyl(f"{name}_PoleHi", 0.016, 0.016, 1.05, (0, 0, 2.02), chrome_m, g, subsurf=0)
    _box(f"{name}_Hook", (0.36, 0.02, 0.02), (0, 0, 2.52), chrome_m, g, bevel=0.005)
    # IV Bag + visible saline fluid interior + clear tubing
    _box(f"{name}_Bag", (0.14, 0.07, 0.28), (-0.15, 0, 2.28), bag_m, g, bevel=0.02)
    _box(f"{name}_Fluid", (0.11, 0.04, 0.22), (-0.15, 0, 2.26), liq_m, g, bevel=0.01)
    _cyl(f"{name}_Tube", 0.010, 0.010, 0.95, (-0.15, 0, 1.68), chrome_m, g, subsurf=0)
    return g


def build_patient_monitor(name, loc, parent=None, rot=(0, 0, 0)):
    chrome_m = mat_metal("Mon_Pole", "#b8bfc8", roughness=0.22)
    case_m   = mat_solid("Mon_Case", "#d8dce2", roughness=0.32)
    bezel_m  = mat_solid("Mon_Bezel", "#1a1e24", roughness=0.25)
    ecg_m    = mat_ecg_screen("Mon_ECG")
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.parent = parent
    for ai in range(4):
        ang = ai * (math.tau / 4) + 0.4
        _box(f"{name}_Leg_{ai}", (0.36, 0.045, 0.035), (math.cos(ang) * 0.18, math.sin(ang) * 0.18, 0.07),
             chrome_m, g, bevel=0.008, rot=(0, 0, ang))
    _cyl(f"{name}_Stand", 0.032, 0.028, 1.52, (0, 0, 0.84), chrome_m, g, subsurf=0)
    _box(f"{name}_Tray", (0.30, 0.24, 0.04), (0, 0, 1.18), case_m, g, bevel=0.01)
    # Monitor Head (+X facing viewer)
    _box(f"{name}_Body", (0.14, 0.56, 0.44), (0, 0, 1.82), case_m, g, bevel=0.02)
    _box(f"{name}_Bezel", (0.04, 0.52, 0.40), (0.06, 0, 1.82), bezel_m, g, bevel=0.01)
    _box(f"{name}_Screen", (0.02, 0.46, 0.34), (0.078, 0, 1.83), ecg_m, g, bevel=0)
    return g


# ==================== 1. HOSPITAL EXTERIOR ====================
def build_hospital_exterior():
    scene = setup_school_scene(samples=52, sun_elev=25.0, sun_az=-42.0, sky_strength=0.82)
    root = bpy.data.objects.new("Hospital_Exterior", None); bpy.context.collection.objects.link(root)

    cream_m = mat_concrete_panels("Hsp_CreamConcrete")
    grey_m  = mat_solid("Hsp_ConcreteGrey", "#8e949d", roughness=0.58)
    dark_m  = mat_solid("Hsp_DarkFrame", "#262a32", roughness=0.36)
    glass_m = mat_curtain_wall_glass("Hsp_BlueGlass")
    paver_m = mat_glossy_floor_tiles("Hsp_Sidewalk", "#cbc6bd", "#b7b2a8", "#8f8b83", scale=0.85, rough=0.38)
    asph_m  = mat_solid("Hsp_Asphalt", "#2b2d34", roughness=0.68)
    grass_m = mat_solid("Hsp_Grass", "#3c642a", roughness=0.82)
    shrub_m = mat_solid("Hsp_Shrub", "#2e5420", roughness=0.68, sss=0.18)
    red_m   = mat_solid("Hsp_RedCross", "#961218", roughness=0.28)
    sign_m  = mat_solid("Hsp_SignText", "#20232a", roughness=0.32)
    int_m   = mat_emissive("Hsp_IntGlow", "#ffe8c6", strength=1.75)
    lamp_m  = mat_emissive("Hsp_StreetLampE", "#fff2dc", strength=6.5)

    # Extended paved street, campus ground & distant backdrop horizon
    _box("Roadway", (140, 24, 0.25), (0, -16.5, -0.14), asph_m, root, bevel=0)
    _box("PlazaWalk", (84, 16, 0.24), (0, -1.5, -0.10), paver_m, root, bevel=0)
    _box("CampusLawn", (220, 180, 0.22), (0, 20.0, -0.24), grass_m, root, bevel=0)
    # Crosswalk stripes aligned in front of main entrance doors
    for xi in range(-4, 7, 2):
        _box(f"Crosswalk_{xi}", (0.85, 3.8, 0.02), (xi + 0.5, -10.5, 0.005), mat_solid("CW_W", "#e4e7ec"), root, bevel=0)
    # Foreground median curb island
    _box("ForegroundCurb", (68, 4.2, 0.26), (0, -22.5, 0.04), grey_m, root, bevel=0.03)
    _box("ForegroundLawn", (67.2, 3.4, 0.22), (0, -22.5, 0.14), grass_m, root, bevel=0)

    # Central 3-story Glass Atrium Core (`x=-6.6..+6.6, y=0..16, z=0..15.2`)
    _box("AtriumFrameL", (1.0, 16.0, 15.2), (-6.1, 8.0, 7.6), grey_m, root, bevel=0.04)
    _box("AtriumFrameR", (1.0, 16.0, 15.2), ( 6.1, 8.0, 7.6), grey_m, root, bevel=0.04)
    _box("AtriumParapet", (13.2, 16.0, 1.3), (0, 8.0, 14.6), grey_m, root, bevel=0.04)
    _box("AtriumCoreBack", (11.2, 11.0, 14.2), (0, 9.5, 7.1), int_m, root, bevel=0)
    # Two intermediate floor slabs visible inside atrium glass
    for fz in (5.0, 9.6):
        _box(f"AtriumSlab_{fz}", (11.2, 3.0, 0.45), (0, 1.8, fz), cream_m, root, bevel=0)
    # Upper 2-story Atrium Curtain Glass (`z=5.0..13.8`)
    build_glass_curtain_panel("AtriumGlassTop", 11.2, 8.6, 5, 3, (0, 0.22, 9.5), dark_m, glass_m, root)

    # Flanking 3-Story Left & Right Hospital Wings (`x=-24..-6.6` and `x=+6.6..+24`, `z=0..12.8`)
    for side, sx_dir in (("L", -1), ("R", 1)):
        cx = sx_dir * 15.3
        _box(f"Wing_{side}_Shell", (17.4, 15.2, 12.6), (cx, 8.2, 6.3), cream_m, root, bevel=0.04)
        _box(f"Wing_{side}_TopTrim", (17.8, 15.6, 0.62), (cx, 8.2, 12.7), grey_m, root, bevel=0.03)
        _box(f"Wing_{side}_MidTrim", (17.6, 15.4, 0.34), (cx, 8.2, 4.4), grey_m, root, bevel=0.02)
        _box(f"Wing_{side}_Plinth", (17.6, 15.4, 0.55), (cx, 8.2, 0.28), grey_m, root, bevel=0.02)
        # 3 floors of wide modern multi-pane hospital windows with recessed glowing room bays
        for fi, fz in enumerate((2.3, 6.4, 10.2)):
            for wi, wx_off in enumerate((-5.2, 0.0, 5.2)):
                wx = cx + wx_off
                _box(f"WinGlow_{side}_{fi}_{wi}", (4.0, 0.45, 2.2), (wx, 0.85, fz), int_m, root, bevel=0)
                build_glass_curtain_panel(f"Win_{side}_{fi}_{wi}", 4.2, 2.35, 3, 1, (wx, 0.55, fz), dark_m, glass_m, root)
        # Side elevation windows
        for fi, fz in enumerate((2.3, 6.4, 10.2)):
            for wy in (4.5, 11.2):
                _box(f"SideGlow_{side}_{fi}_{wy}", (0.4, 3.6, 2.2), (cx + sx_dir * 8.45, wy, fz), int_m, root, bevel=0)
                build_glass_curtain_panel(f"SideWin_{side}_{fi}_{wy}", 3.8, 2.35, 3, 1,
                                          (cx + sx_dir * 8.75, wy, fz), dark_m, glass_m, root,
                                          rot=(0, 0, math.radians(90)))
    # Side Tower Red Cross on Right Wing Corner (matches Angle 03)
    _box("RightTowerCorner", (5.4, 5.4, 13.6), (22.4, 13.8, 6.8), cream_m, root, bevel=0.04)
    build_red_cross("SideRedCross", (25.15, 13.8, 11.2), scale=1.85, parent=root, rot=(0, 0, math.radians(90)), red_m=red_m)

    # Drive-Under Canopy & Main Hospital Signboard (`RIVERSIDE MEDICAL CENTER` + Red Cross)
    _box("CanopySlab", (15.4, 6.2, 0.46), (0, -2.9, 4.45), grey_m, root, bevel=0.04)
    _box("SignFascia", (14.4, 1.35, 2.65), (0, -4.85, 5.95), cream_m, root, bevel=0.04)
    for px in (-6.4, -3.3, 3.3, 6.4):
        _box(f"CanopyPier_{px}", (0.68, 0.72, 4.4), (px, -5.0, 2.2), cream_m, root, bevel=0.03)
        _box(f"PierBase_{px}", (0.76, 0.80, 0.40), (px, -5.0, 0.20), grey_m, root, bevel=0.02)
    build_red_cross("HeroRedCross", (-4.45, -5.56, 5.95), scale=1.42, parent=root, red_m=red_m)
    _add_3d_sign("SignLine1", "RIVERSIDE", (1.25, -5.56, 6.42), sign_m, root, size=0.84)
    _add_3d_sign("SignLine2", "MEDICAL CENTER", (1.25, -5.56, 5.52), sign_m, root, size=0.68)

    # Automatic Glass Sliding Entrance Doors (`4` bays underneath canopy — hollow jambs, clear lobby view!)
    _box("LobbyFloor", (11.2, 4.2, 0.08), (0, 2.1, 0.04), paver_m, root, bevel=0)
    _box("DoorHeader", (8.8, 0.42, 0.45), (0, 0.24, 3.92), grey_m, root, bevel=0.02)
    for dx in (-2.05, 2.05):
        build_glass_curtain_panel(f"EntDoors_{dx}", 3.9, 3.6, 2, 1, (dx, 0.22, 1.82), dark_m, glass_m, root)
    for jx in (-4.15, 0.0, 4.15):
        _box(f"DoorJamb_{jx}", (0.32, 0.42, 3.8), (jx, 0.24, 1.9), grey_m, root, bevel=0.02)

    # Planters with natural irregular multi-puff hedges
    import random
    rng = random.Random(77)
    for side, px_list in (("L", (-11.5, -17.5)), ("R", (11.5, 17.5))):
        for pi, px in enumerate(px_list):
            _box(f"Planter_{side}_{pi}", (4.6, 1.8, 0.65), (px, -1.6, 0.32), cream_m, root, bevel=0.03)
            for bi in range(9):
                bx = px - 1.8 + bi * 0.45 + rng.uniform(-0.1, 0.1)
                by = -1.6 + rng.uniform(-0.35, 0.35)
                br = rng.uniform(0.38, 0.58)
                sp = _sphere(f"Shrub_{side}_{pi}_{bi}", br, (bx, by, 0.80), shrub_m,
                             scale=(1.1, 1.0, 0.82), parent=root, segs=10, subsurf=0)
                sp.data.polygons.foreach_set("use_smooth", [False] * len(sp.data.polygons))

    # Courtyard trees & rich campus perimeter forest
    for tx, ty, sc in [(-14.2, -3.5, 1.15), (-22.0, -1.5, 1.25), (14.5, -2.5, 1.15),
                       (21.5, -1.0, 1.20), (29.0, 4.5, 1.35), (34.0, 14.0, 1.45),
                       (-28.0, 6.0, 1.35), (-35.0, 14.0, 1.45), (24.0, -22.5, 1.08),
                       (-28.0, -22.5, 1.05), (40.0, -4.0, 1.35), (-40.0, -4.0, 1.35)]:
        _add_tree(f"Tree_{tx}_{ty}", (tx, ty, 0.0), leaf_hex="#3e6b2a", scale=sc, parent=root)

    # Modern curved street lights
    for lx, ly in [(-12.5, -7.8), (10.5, -7.8), (19.5, -7.8)]:
        _cyl(f"Pole_{lx}", 0.09, 0.07, 6.2, (lx, ly, 3.1), dark_m, root, subsurf=0)
        _box(f"PoleArm_{lx}", (0.10, 1.4, 0.12), (lx, ly - 0.65, 6.15), dark_m, root, bevel=0.02)
        _box(f"PoleHead_{lx}", (0.28, 0.52, 0.12), (lx, ly - 1.25, 6.08), lamp_m, root, bevel=0.02)

    # Entrance bench & trash bin
    build_park_bench("EntBenchR", (9.2, -1.6, 0.0), parent=root)
    _box("TrashBin", (0.62, 0.62, 1.05), (5.5, -4.6, 0.52), dark_m, root, bevel=0.04)

    # Hero Ambulance Van arriving/parked on left lane in front of Hospital
    build_ambulance("HeroAmbulance", (-10.8, -8.8, 0.0), parent=root, rot=(0, 0, math.radians(-8)))

    ext_dir = os.path.join(BASE_DIR, "Exterior")
    _cam_save(scene, ext_dir, "hospital_exterior.blend", [
        ("exterior_angle01.png", (-21.0, -26.5, 4.6), (1.0, 1.0, 5.2), 30),
        ("exterior_angle02.png", (33.0, -22.0, 8.8), (2.0, 3.0, 5.2), 30),
    ])


# ==================== 2. HOSPITAL PATIENT ROOM (8.4m x 5.6m x 4.0m) ====================
def build_patient_room():
    scene = setup_school_scene(samples=60, sun_elev=7.5, sun_az=174.0, sky_strength=0.80)
    root = bpy.data.objects.new("Hospital_PatientRoom", None); bpy.context.collection.objects.link(root)

    floor_m  = mat_glossy_floor_tiles("PR_VinylFloor", "#93979e", "#878b92", "#72767d", scale=1.2, rough=0.22)
    wall_m   = mat_solid("PR_CreamWall", "#e8dfd2", roughness=0.72)
    wain_m   = mat_solid("PR_Wainscot", "#cbc3b7", roughness=0.58)
    walnut_m = mat_wood_grain("PR_Walnut", "#54321c", "#74482a", roughness=0.40)
    oak_m    = mat_wood_grain("PR_Oak", "#8a5a32", "#b37c48", roughness=0.42)
    chrome_m = mat_metal("PR_Chrome", "#c8ced6", roughness=0.18)
    dark_m   = mat_solid("PR_DarkFrame", "#262a32", roughness=0.32)
    curt_m   = mat_cotton_weave("PR_Curtain", "#5c8ec2", "#4775a8", bump_str=0.12)
    chair_m  = mat_cotton_weave("PR_BlueChair", "#33527d", "#243b5c", bump_str=0.14)
    cab_m    = mat_solid("PR_Cabinet", "#d5cdc0", roughness=0.42)
    white_m  = mat_solid("PR_WhitePorc", "#f0eee9", roughness=0.28)
    ceil_m   = mat_glossy_floor_tiles("PR_CeilingGrid", "#f0ede6", "#eae6de", "#cbc7be", scale=1.1, rough=0.78)
    led_m    = mat_emissive("PR_CeilLED", "#fff7eb", strength=7.2)
    sconce_m = mat_emissive("PR_WallBar", "#fff0d6", strength=6.8)
    art_m    = mat_mountain_art("PR_MtnArt", "#e8bf90", "#2f4156")
    grass_m  = mat_solid("PR_OutGrass", "#3c6228", roughness=0.82)
    bldg_m   = mat_solid("PR_OutBldg", "#cfc9be", roughness=0.65)

    W, D, H = 8.4, 5.6, 4.0
    _box("Floor", (W + 4.5, D + 4.5, 0.2), (0, 0, -0.1), floor_m, root, bevel=0)

    # Acoustic grid ceiling + 3 glowing LED panels + area fill lights
    _box("CeilSlab", (W, D, 0.2), (0, 0, H + 0.1), ceil_m, root, bevel=0)
    for lx, ly in [(-1.8, -0.4), (1.8, -0.4), (1.8, 1.5)]:
        _box(f"CeilLED_{lx}_{ly}", (1.35, 0.85, 0.04), (lx, ly, H - 0.01), led_m, root, bevel=0)
    for lx, ly, en in [(-1.8, -0.3, 180), (1.8, 0.2, 160)]:
        ar = bpy.data.lights.new(f"CeilArea_{lx}", "AREA"); ar.energy = en; ar.size = 1.6; ar.color = (1.0, 0.96, 0.90)
        ao = bpy.data.objects.new(f"CeilArea_{lx}", ar); bpy.context.collection.objects.link(ao)
        ao.location = (lx, ly, H - 0.15); ao.parent = root

    # Headwall (`x=-4.2`): Walnut feature panels + Steel medical gas rail + LED linear wall light bar
    _box("HeadWallBack", (0.28, D, H), (-W * 0.5, 0, H * 0.5), walnut_m, root, bevel=0)
    for py in (-2.1, -0.9, 0.3, 1.5, 2.35):
        _box(f"WalnutSlat_{py:.1f}", (0.04, 0.06, H), (-W * 0.5 + 0.15, py, H * 0.5), dark_m, root, bevel=0)
    # Medical Gas Headwall Rail & Outlets
    _box("GasRail", (0.12, 3.8, 0.34), (-W * 0.5 + 0.18, 0.15, 1.68), chrome_m, root, bevel=0.015)
    for oy, ocol in [(-0.95, "#2b8a5a"), (-0.75, "#c98b24"), (-0.55, "#3a78c2"), (0.95, "#2b8a5a"), (1.15, "#3a78c2")]:
        _box(f"GasPort_{oy:.2f}", (0.04, 0.12, 0.16), (-W * 0.5 + 0.24, oy, 1.68), mat_solid(f"GP_{oy}", ocol), root, bevel=0.005)
    # Linear wall sconce bar above bed
    _box("HeadWallLightHousing", (0.22, 1.95, 0.10), (-W * 0.5 + 0.24, 0.25, 2.52), chrome_m, root, bevel=0.015)
    _box("HeadWallLightGlow", (0.18, 1.85, 0.06), (-W * 0.5 + 0.25, 0.25, 2.48), sconce_m, root, bevel=0)

    # Back Wall (`y=+2.8`) with large Sunset Window (`x=+0.65, w=4.3, h=2.3, z=2.26`) + dense dark mini-blinds
    _box("WinWallBot", (W, 0.32, 1.12), (0, D * 0.5, 0.56), wain_m, root, bevel=0)
    _box("WinWallTop", (W, 0.32, 0.65), (0, D * 0.5, H - 0.325), wall_m, root, bevel=0)
    _box("WinWallL", (2.8, 0.32, H), (-2.85, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("WinWallLWain", (2.8, 0.34, 1.12), (-2.85, D * 0.5, 0.56), wain_m, root, bevel=0)
    _box("WinWallR", (1.6, 0.32, H), (3.48, D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("WinWallRWain", (1.6, 0.34, 1.12), (3.48, D * 0.5, 0.56), wain_m, root, bevel=0)
    build_modular_window("PR_SunsetWin", 4.3, 2.30, (0.65, D * 0.5, 2.26), parent=root, blinds=False)
    for bi in range(8):
        _box(f"DarkBlind_{bi}", (4.18, 0.06, 0.025), (0.65, D * 0.5 - 0.08, 3.30 - bi * 0.085),
             dark_m, root, bevel=0, rot=(math.radians(22), 0, 0))
    # Lush sunset campus & distant buildings outside window
    _box("OutLawn", (80, 60, 0.3), (0, 32.0, -1.2), grass_m, root, bevel=0)
    for bx, by, bh in [(-8.0, 24.0, 9.0), (5.5, 28.0, 12.0), (16.0, 26.0, 8.0)]:
        _box(f"OutBldg_{bx}", (9.0, 7.0, bh), (bx, by, bh * 0.5 - 1.2), bldg_m, root, bevel=0.05)
    for tx, ty, sc in [(-3.0, 10.2, 1.25), (0.8, 12.0, 1.35), (4.8, 10.8, 1.25), (-6.8, 12.5, 1.40), (8.5, 14.0, 1.45)]:
        _add_tree(f"OutTree_{tx}", (tx, ty, -1.1), leaf_hex="#4b6b2b", scale=sc, parent=root)

    # Foot Wall (`x=+4.2`) with TV & Dresser
    _box("FootWall", (0.32, D, H), (W * 0.5, 0, H * 0.5), wall_m, root, bevel=0)
    _box("FootWain", (0.34, D, 1.12), (W * 0.5, 0, 0.56), wain_m, root, bevel=0)
    # Entrance Wall (`y=-2.8`) with Door + Enclosed Hallway Alcove (`y=-2.8..-5.8`)
    _box("EntWallL", (5.4, 0.32, H), (-1.5, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("EntWallLWain", (5.4, 0.34, 1.12), (-1.5, -D * 0.5, 0.56), wain_m, root, bevel=0)
    _box("EntWallR", (1.4, 0.32, H), (3.5, -D * 0.5, H * 0.5), wall_m, root, bevel=0)
    _box("EntWallTop", (1.8, 0.32, 0.82), (2.0, -D * 0.5, H - 0.41), wall_m, root, bevel=0)
    build_classroom_door("HospitalDoor", (2.0, -D * 0.5, -0.02), parent=root, w=1.60, h=3.24)
    # Enclosed Corridor behind door (floor continues smoothly so zero light leak under door)
    _box("CorrFloor", (6.0, 3.4, 0.2), (1.8, -D * 0.5 - 1.7, -0.1), floor_m, root, bevel=0)
    _box("CorrCeil", (6.0, 3.4, 0.2), (1.8, -D * 0.5 - 1.7, H + 0.1), ceil_m, root, bevel=0)
    _box("CorrBack", (6.0, 0.3, H), (1.8, -D * 0.5 - 3.2, H * 0.5), wall_m, root, bevel=0)

    # Privacy Curtain Track & Sky-Blue Pleated Curtain (`x=-3.9..-1.2, y=-1.65`)
    _box("CurtainTrack", (3.2, 0.06, 0.05), (-2.5, -1.68, H - 0.04), chrome_m, root, bevel=0)
    for fi in range(6):
        _cyl(f"CurtFold_{fi}", 0.085, 0.095, H - 0.18, (-3.92 + fi * 0.14, -1.68 + (fi % 2) * 0.03, (H - 0.10) * 0.5),
             curt_m, root, subsurf=0)

    # Hero Hospital Bed + Bedside Cabinet + IV Stand + ECG Patient Monitor
    build_hospital_bed("HeroHospitalBed", (-2.55, 0.25, 0.0), parent=root)
    # Rolling Bedside Cabinet (`x=-3.52, y=-1.05`) + Plant
    _box("BedCabinet", (0.74, 0.72, 1.02), (-3.52, -1.05, 0.56), cab_m, root, bevel=0.025)
    for dz in (0.34, 0.62, 0.88):
        _box(f"CabDrawer_{dz:.2f}", (0.04, 0.62, 0.22), (-3.14, -1.05, dz), cab_m, root, bevel=0.01)
    build_potted_plant("BedCabPlant", (-3.52, -1.05, 1.08), scale=0.62, parent=root)
    build_iv_stand("HeroIVStand", (-3.25, -1.48, 0.0), parent=root)
    build_patient_monitor("HeroECGMonitor", (-3.50, 1.48, 0.0), parent=root, rot=(0, 0, math.radians(-28)))

    # Corner Visitor Lounge under window (Side Table + Plant + Cobalt Armchair + Wall Art)
    _cyl("SideTableTop", 0.42, 0.42, 0.06, (1.55, 2.02, 0.76), oak_m, root, bevel=0.015, subsurf=0)
    for lx, ly in [(1.38, 1.88), (1.72, 1.88), (1.55, 2.18)]:
        _cyl(f"SideLeg_{lx}_{ly}", 0.03, 0.022, 0.74, (lx, ly, 0.37), oak_m, root, subsurf=0)
    build_potted_plant("SideTablePlant", (1.55, 2.02, 0.80), scale=0.55, parent=root)
    # Cobalt Visitor Armchair angled neatly beside window & visible in Angle 01
    chair = bpy.data.objects.new("VisitorArmchair", None); bpy.context.collection.objects.link(chair)
    chair.location = (2.78, 1.85, 0.0); chair.rotation_euler = (0, 0, math.radians(-136)); chair.parent = root
    _box("ChairSeat", (0.78, 0.76, 0.22), (0, 0, 0.48), chair_m, chair, bevel=0.05)
    _box("ChairBack", (0.18, 0.76, 0.68), (-0.34, 0, 0.84), chair_m, chair, bevel=0.05)
    for sy in (-0.36, 0.36):
        _box(f"ChairArm_{sy}", (0.72, 0.14, 0.44), (0, sy, 0.68), chair_m, chair, bevel=0.04)
        for sx in (-0.30, 0.30):
            _cyl(f"ChairLeg_{sx}_{sy}", 0.035, 0.025, 0.40, (sx, sy * 0.85, 0.20), walnut_m, chair, subsurf=0)

    # Foot wall (`x=+4.2`): Flatscreen Patient TV + Detailed Walnut Dresser + separate Wall Art
    _box("TVBezel", (0.10, 1.85, 1.12), (W * 0.5 - 0.19, 0.10, 2.48), dark_m, root, bevel=0.02)
    _box("TVScreen", (0.04, 1.74, 1.02), (W * 0.5 - 0.23, 0.10, 2.48), mat_solid("TV_Glass", "#141820", roughness=0.08), root, bevel=0)
    _box("WalnutDresser", (0.78, 2.25, 1.08), (W * 0.5 - 0.56, 0.10, 0.54), walnut_m, root, bevel=0.025)
    for dy_off in (-0.52, 0.52):
        for dz in (0.30, 0.62, 0.90):
            _box(f"DresserDraw_{dy_off:.2f}_{dz:.2f}", (0.04, 0.92, 0.22), (W * 0.5 - 0.96, 0.10 + dy_off, dz), walnut_m, root, bevel=0.01)
            _box(f"DresserPull_{dy_off:.2f}_{dz:.2f}", (0.03, 0.24, 0.03), (W * 0.5 - 0.99, 0.10 + dy_off, dz), chrome_m, root, bevel=0.005)
    build_potted_plant("DresserPlant", (W * 0.5 - 0.56, 0.50, 1.08), scale=0.65, parent=root)
    _add_wall_art("PR_WallArt", 1.15, 0.88, (W * 0.5 - 0.18, 2.02, 2.52), dark_m, art_m, root, rot=(0, 0, math.radians(-90)))

    # Handwashing Sink Unit & Sanitizer Dispenser near door (`x=-0.1, y=-2.38`)
    _box("SinkCab", (1.25, 0.72, 1.12), (-0.1, -D * 0.5 + 0.52, 0.56), white_m, root, bevel=0.02)
    _box("SinkBasin", (0.85, 0.50, 0.14), (-0.1, -D * 0.5 + 0.52, 1.15), white_m, root, bevel=0.03)
    _cyl("FaucetStem", 0.028, 0.025, 0.34, (-0.1, -D * 0.5 + 0.30, 1.34), chrome_m, root, subsurf=0)
    _box("SoapDisp", (0.14, 0.12, 0.26), (0.72, -D * 0.5 + 0.22, 1.65), white_m, root, bevel=0.02)

    pr_dir = os.path.join(BASE_DIR, "PatientRoom")
    _cam_save(scene, pr_dir, "hospital_patient_room.blend", [
        ("patient_room_angle01.png", ( 3.75, -2.35, 1.88), (-1.15,  0.85, 1.25), 22),
        ("patient_room_angle02.png", (-2.95,  2.20, 2.02), ( 2.20, -1.20, 1.35), 23),
    ])


if __name__ == "__main__":
    build_hospital_exterior()
    build_patient_room()
    print("HOSPITAL SETS BUILT & RENDERED SUCCESSFULLY")
