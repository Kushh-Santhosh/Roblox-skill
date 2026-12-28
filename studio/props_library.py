"""Universal Blender 5.3+ Cycles Props Library (`studio/props_library.py`).
Matched to all 6 Stage 5 Reference Sheets (`Cars`, `Phones`, `Weapons`, `Furniture`, `Accessories`)
scaled cleanly for ~2.2m R15 Roblox characters, with 1-line character attachment (`attach_prop_to_character`).
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

D2R = math.radians


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def _smooth(obj, subsurf=0):
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf; mod.render_levels = subsurf


def _box(name, size, loc, mat, parent=None, bevel=0.025, rot=(0, 0, 0), subsurf=0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc; obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bevel > 0:
        b = obj.modifiers.new("Bevel", "BEVEL")
        b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    _smooth(obj, subsurf=subsurf)
    if parent: obj.parent = parent
    return obj


def _cyl(name, r1, r2, depth, loc, mat, parent=None, segs=32, bevel=0.012, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc; obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bevel > 0:
        b = obj.modifiers.new("Bevel", "BEVEL")
        b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    _smooth(obj)
    if parent: obj.parent = parent
    return obj


def _sphere(name, radius, loc, mat, scale=(1, 1, 1), parent=None, segs=24, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(12, segs // 2), radius=radius)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc; obj.rotation_euler = rot; obj.scale = scale
    obj.data.materials.append(mat)
    _smooth(obj)
    if parent: obj.parent = parent
    return obj


def _torus(name, major_r, minor_r, loc, mat, parent=None, rot=(0, 0, 0), segs=32):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=segs, minor_segments=14,
        location=loc, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _smooth(obj)
    if parent:
        obj.parent = parent
        obj.location = loc
    return obj


def _curve_tube(name, pts_w, mat, parent=None, res_u=16, bevel_res=6):
    cd = bpy.data.curves.new(name + "_C", type="CURVE")
    cd.dimensions = "3D"; cd.bevel_resolution = bevel_res; cd.resolution_u = res_u; cd.use_fill_caps = True
    sp = cd.splines.new("NURBS")
    sp.points.add(len(pts_w) - 1)
    for i, (x, y, z, r) in enumerate(pts_w):
        sp.points[i].co = (x, y, z, 1.0)
        sp.points[i].radius = r
    sp.use_endpoint_u = True
    cd.bevel_depth = 1.0
    obj = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if parent: obj.parent = parent
    return obj


def _text_3d(name, body, size, loc, mat, parent=None, rot=(D2R(90), 0, 0), extrude=0.004):
    fd = bpy.data.curves.new(name + "_Txt", type="FONT")
    fd.body = body; fd.size = size; fd.extrude = extrude; fd.align_x = "CENTER"; fd.align_y = "CENTER"
    ob = bpy.data.objects.new(name, fd)
    bpy.context.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if parent: ob.parent = parent
    return ob


# ==================== PBR MATERIALS ====================
def mat_pbr(name, col_hex, roughness=0.4, metallic=0.0, coat=0.0, emission=0.0, transmission=0.0, ior=1.45):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    c = _hex(col_hex)
    bsdf.inputs["Base Color"].default_value = c
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = 0.06
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission > 0:
        bsdf.inputs["Emission Color"].default_value = c
        bsdf.inputs["Emission Strength"].default_value = emission
    return m


def mat_wood_prop(name, dark_hex="#4b2f1c", light_hex="#7c5234", roughness=0.48, coat=0.18):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Coat Weight"].default_value = coat
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (2.0, 8.0, 2.0)
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 4.5; wave.inputs["Distortion"].default_value = 4.2; wave.inputs["Detail"].default_value = 3.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25; ramp.color_ramp.elements[0].color = _hex(dark_hex)
    ramp.color_ramp.elements[1].position = 0.80; ramp.color_ramp.elements[1].color = _hex(light_hex)
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.14
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _new_root(name, loc, rot):
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc; root.rotation_euler = rot
    return root


# ==================== 1. CARS (`05_PROPS/Cars`) ====================
def spawn_car_prop(name="CarProp", variant="car_01_sedan", loc=(0, 0, 0), rot=(0, 0, 0), body_color=None, door_open_deg=0.0, roof_rack=False):
    """Spawns CAR_01 (Luxury Sports Sedan), CAR_02 (Luxury SUV), Police Cruiser, or Delivery Truck (`~4.5m` R15 scale)."""
    root = _new_root(name, loc, rot)
    # Alias legacy names cleanly
    if variant in ("sports_coupe", "family_sedan"):
        variant = "car_01_sedan"

    default_cols = {
        "car_01_sedan": "#12151c",
        "car_02_suv": "#edeff3",
        "police_cruiser": "#161920",
        "delivery_truck": "#eaeef4",
    }
    paint_hex = body_color or default_cols.get(variant, "#12151c")
    is_matte = paint_hex.lower() == "#1a1a1d"

    m_paint = mat_pbr(f"CarPaint_{variant}_{paint_hex}", paint_hex, roughness=0.42 if is_matte else 0.11, metallic=0.45, coat=0.0 if is_matte else 1.0)
    m_gloss_blk = mat_pbr("CarGlossBlack", "#0d0f14", roughness=0.14, metallic=0.4, coat=0.9)
    m_white = mat_pbr("CarWhite", "#f0f2f6", roughness=0.16, coat=0.95)
    m_trim = mat_pbr("CarDarkTrim", "#1b1d22", roughness=0.48)
    m_chrome = mat_pbr("CarChrome", "#dde2ea", roughness=0.10, metallic=1.0)
    m_tire = mat_pbr("CarTire", "#141518", roughness=0.82)
    m_caliper = mat_pbr("CarCaliperRed", "#d41622", roughness=0.22, metallic=0.6)
    m_glass = mat_pbr("CarTintedGlass", "#152232", roughness=0.04, coat=1.0, transmission=0.62, ior=1.52)
    m_led_blue = mat_pbr("CarHeadLEDBlue", "#cce8ff", roughness=0.06, emission=4.6)
    m_led_wht = mat_pbr("CarHeadLEDWht", "#f4f8ff", roughness=0.06, emission=4.4)
    m_tail = mat_pbr("CarTailLED", "#ff1a24", roughness=0.08, emission=4.2)
    m_seat_blk = mat_pbr("CarSeatBlack", "#1e2026", roughness=0.58)
    m_seat_tan = mat_pbr("CarSeatTan", "#98603a", roughness=0.52)
    m_amb_blue = mat_pbr("CarAmbBlue", "#2884ff", roughness=0.1, emission=3.4)
    m_amb_gold = mat_pbr("CarAmbGold", "#ff9824", roughness=0.1, emission=3.2)

    def _add_wheel(wname, wx, wy, r=0.40, w=0.27):
        hub = bpy.data.objects.new(f"{name}_{wname}", None)
        bpy.context.collection.objects.link(hub); hub.parent = root; hub.location = (wx, wy, r)
        _cyl(wname + "_Tire", r, r, w, (0, 0, 0), m_tire, parent=hub, segs=32, bevel=0.045, rot=(0, D2R(90), 0))
        _cyl(wname + "_OuterRim", r * 0.68, r * 0.68, w + 0.015, (0, 0, 0), m_gloss_blk, parent=hub, segs=24, bevel=0.012, rot=(0, D2R(90), 0))
        for si in range(5):
            _box(f"{wname}_Spoke{si}", (w + 0.025, 0.045, r * 1.25), (0, 0, 0), m_chrome, parent=hub, bevel=0.006, rot=(D2R(si * 36), 0, 0))
        _box(wname + "_Caliper", (w * 0.5, 0.14, 0.18), (0, -r * 0.36, 0), m_caliper, parent=hub, bevel=0.02)
        return hub

    if variant == "delivery_truck":
        for wn, wx, wy in [("Wheel_FL", -1.12, -1.65), ("Wheel_FR", 1.12, -1.65), ("Wheel_RL", -1.12, 1.45), ("Wheel_RR", 1.12, 1.45)]:
            _add_wheel(wn, wx, wy, r=0.44, w=0.28)
        _box(name + "_Chassis", (2.05, 5.2, 0.28), (0, -0.1, 0.56), m_trim, parent=root, bevel=0.03)
        _box(name + "_CabLower", (2.15, 1.55, 1.15), (0, -1.85, 1.18), m_paint, parent=root, bevel=0.08)
        _box(name + "_CabUpper", (2.05, 1.25, 0.92), (0, -1.68, 2.08), m_paint, parent=root, bevel=0.07)
        _box(name + "_Windshield", (1.88, 0.14, 0.72), (0, -2.30, 2.08), m_glass, parent=root, bevel=0.02, rot=(D2R(-12), 0, 0))
        _box(name + "_CargoBox", (2.28, 3.45, 2.15), (0, 0.92, 1.82), m_white, parent=root, bevel=0.06)
        _box(name + "_CargoStripe", (2.31, 3.35, 0.16), (0, 0.92, 1.55), mat_pbr("TruckAccent", "#2658b8", roughness=0.3), parent=root, bevel=0.01)
        for sx in (-0.82, 0.82):
            _box(name + "_HL", (0.32, 0.10, 0.18), (sx, -2.63, 1.05), m_led_wht, parent=root, bevel=0.02)
            _box(name + "_TL", (0.28, 0.08, 0.18), (sx, 2.65, 0.85), m_tail, parent=root, bevel=0.02)
        return root

    is_suv = (variant == "car_02_suv")
    is_cop = (variant == "police_cruiser")
    wb = 1.55 if is_suv else 1.48
    body_l = 4.68 if is_suv else 4.62
    wr = 0.43 if is_suv else 0.38
    body_z = 0.94 if is_suv else 0.80
    body_h = 0.78 if is_suv else 0.60
    cab_z = 1.62 if is_suv else 1.38
    cab_h = 0.68 if is_suv else 0.54
    cab_l = 2.65 if is_suv else 2.25

    for wn, wx, wy in [("Wheel_FL", -1.00, -wb), ("Wheel_FR", 1.00, -wb), ("Wheel_RL", -1.00, wb), ("Wheel_RR", 1.00, wb)]:
        _add_wheel(wn, wx, wy, r=wr, w=0.26)

    # Sculpted Chassis + Lower Rocker + Hood
    _box(name + "_Chassis", (1.96, body_l, 0.30), (0, 0, 0.48 if is_suv else 0.40), m_trim, parent=root, bevel=0.04)
    _box(name + "_BodyMain", (2.04, body_l - 0.06, body_h), (0, 0, body_z), m_paint, parent=root, bevel=0.10)
    _box(name + "_HoodSculpt", (1.58, 1.32, 0.10), (0, -1.42, body_z + body_h * 0.50), m_paint, parent=root, bevel=0.05)

    # Floating Black Roof Pillars on SUV vs Sleek Cabin on Sports Sedan
    roof_mat = m_gloss_blk if is_suv else (m_white if is_cop else m_paint)
    _box(name + "_CabinFrame", (1.76, cab_l, cab_h), (0, 0.18 if is_suv else 0.14, cab_z), m_paint, parent=root, bevel=0.11)
    _box(name + "_RoofCap", (1.72, cab_l * 0.94, 0.10), (0, 0.18 if is_suv else 0.14, cab_z + cab_h * 0.52), roof_mat, parent=root, bevel=0.05)
    _box(name + "_Windshield", (1.60, 0.12, cab_h * 0.84), (0, (0.18 if is_suv else 0.14) - cab_l * 0.50, cab_z), m_glass, parent=root, bevel=0.02, rot=(D2R(-32 if is_suv else -38), 0, 0))
    _box(name + "_RearGlass", (1.58, 0.12, cab_h * 0.82), (0, (0.18 if is_suv else 0.14) + cab_l * 0.50, cab_z), m_glass, parent=root, bevel=0.02, rot=(D2R(26 if is_suv else 40), 0, 0))
    _box(name + "_SideWindows", (1.80, cab_l * 0.78, cab_h * 0.74), (0, 0.18 if is_suv else 0.14, cab_z + 0.02), m_glass, parent=root, bevel=0.02)

    # Interior Luxury Dashboard, Ambient Light Strip, Seats & Steering Wheel
    s_mat = m_seat_tan if is_suv else m_seat_blk
    for sx in (-0.42, 0.42):
        _box(name + "_SeatF", (0.48, 0.48, 0.74), (sx, -0.10, body_z + 0.12), s_mat, parent=root, bevel=0.06)
        _box(name + "_SeatR", (0.48, 0.44, 0.70), (sx, 0.74, body_z + 0.12), s_mat, parent=root, bevel=0.06)
    _box(name + "_Dash", (1.56, 0.34, 0.28), (0, -0.78, body_z + 0.24), m_gloss_blk, parent=root, bevel=0.04)
    _box(name + "_DashAmbient", (1.50, 0.04, 0.03), (0, -0.62, body_z + 0.32), m_amb_gold if is_suv else m_amb_blue, parent=root, bevel=0.01)
    _box(name + "_NavScreen", (0.34, 0.04, 0.20), (0, -0.64, body_z + 0.38), m_amb_blue, parent=root, bevel=0.01)
    _cyl(name + "_SteerWheel", 0.20, 0.20, 0.045, (-0.42, -0.56, body_z + 0.32), m_trim, parent=root, segs=22, bevel=0.01, rot=(D2R(72), 0, 0))

    # Front Grille + Angel-Eye / DRL Headlights + Rear Taillights + Dual Exhaust
    _box(name + "_BumperF", (2.06, 0.24, 0.26), (0, -body_l * 0.50, body_z - body_h * 0.36), m_gloss_blk, parent=root, bevel=0.05)
    _box(name + "_BumperR", (2.06, 0.24, 0.26), (0, body_l * 0.50, body_z - body_h * 0.36), m_gloss_blk, parent=root, bevel=0.05)

    if variant == "car_01_sedan":
        # BMW Twin-Kidney Grille + Dual Blue-White Angel-Eye LEDs + Dual Exhaust
        for gx in (-0.23, 0.23):
            _box(name + "_Kidney", (0.40, 0.10, 0.28), (gx, -body_l * 0.50 - 0.02, body_z + 0.02), m_gloss_blk, parent=root, bevel=0.03)
        for sx in (-0.72, 0.72):
            _box(name + "_HL_Housing", (0.44, 0.12, 0.16), (sx, -body_l * 0.50, body_z + 0.06), m_gloss_blk, parent=root, bevel=0.02)
            _box(name + "_HL_DRL", (0.38, 0.06, 0.055), (sx, -body_l * 0.50 - 0.03, body_z + 0.02), m_led_blue, parent=root, bevel=0.01)
            _box(name + "_TL", (0.44, 0.10, 0.13), (sx, body_l * 0.50, body_z + 0.10), m_tail, parent=root, bevel=0.02)
            _box(name + "_Mirror", (0.20, 0.12, 0.11), (sx * 1.46, -0.78, body_z + 0.42), m_paint, parent=root, bevel=0.03)
        for ex in (-0.64, -0.52, 0.52, 0.64):
            _cyl(name + "_Exh", 0.052, 0.052, 0.16, (ex, body_l * 0.51, body_z - 0.34), m_chrome, parent=root, segs=16, rot=(D2R(90), 0, 0))
        _box(name + "_LipSpoiler", (1.76, 0.16, 0.05), (0, body_l * 0.48, body_z + 0.34), m_gloss_blk, parent=root, bevel=0.02)

    elif is_suv:
        # Range Rover Wide Honeycomb Black Grille + LED DRL + Full-Width Tail Bar
        _box(name + "_WideGrille", (1.18, 0.10, 0.28), (0, -body_l * 0.50 - 0.02, body_z + 0.08), m_gloss_blk, parent=root, bevel=0.03)
        _box(name + "_VentSideL", (0.24, 0.10, 0.22), (-0.72, -body_l * 0.50, body_z - 0.16), m_gloss_blk, parent=root, bevel=0.02)
        _box(name + "_VentSideR", (0.24, 0.10, 0.22), ( 0.72, -body_l * 0.50, body_z - 0.16), m_gloss_blk, parent=root, bevel=0.02)
        for sx in (-0.74, 0.74):
            _box(name + "_HL_DRL", (0.38, 0.10, 0.12), (sx, -body_l * 0.50 - 0.02, body_z + 0.12), m_led_wht, parent=root, bevel=0.02)
            _box(name + "_Mirror", (0.22, 0.13, 0.12), (sx * 1.46, -0.78, body_z + 0.44), m_gloss_blk, parent=root, bevel=0.03)
        _box(name + "_TailBar", (1.84, 0.10, 0.12), (0, body_l * 0.50 + 0.01, body_z + 0.16), m_tail, parent=root, bevel=0.02)
        for ex in (-0.64, 0.64):
            _box(name + "_ExhTip", (0.18, 0.14, 0.09), (ex, body_l * 0.50, body_z - 0.36), m_chrome, parent=root, bevel=0.02)
        if roof_rack:
            for rx in (-0.68, 0.68):
                _box(name + "_RackRail", (0.06, 2.2, 0.08), (rx, 0.20, cab_z + cab_h * 0.60), m_gloss_blk, parent=root, bevel=0.015)

    else:  # police_cruiser
        _box(name + "_DoorsWhite", (2.06, 1.42, body_h * 0.96), (0, 0.05, body_z), m_white, parent=root, bevel=0.03)
        _box(name + "_BullBar", (1.16, 0.16, 0.58), (0, -body_l * 0.53, body_z - 0.12), m_trim, parent=root, bevel=0.03)
        _box(name + "_LightbarBase", (1.32, 0.26, 0.08), (0, 0.08, cab_z + cab_h * 0.62), m_trim, parent=root, bevel=0.02)
        _box(name + "_LightRed", (0.58, 0.24, 0.12), (-0.35, 0.08, cab_z + cab_h * 0.68), mat_pbr("CopRed", "#ff1e28", emission=4.8), parent=root, bevel=0.02)
        _box(name + "_LightBlue", (0.58, 0.24, 0.12), (0.35, 0.08, cab_z + cab_h * 0.68), mat_pbr("CopBlue", "#1c78ff", emission=4.8), parent=root, bevel=0.02)
        for sx in (-0.72, 0.72):
            _box(name + "_HL", (0.36, 0.10, 0.14), (sx, -body_l * 0.50, body_z + 0.04), m_led_wht, parent=root, bevel=0.02)
            _box(name + "_TL", (0.38, 0.10, 0.14), (sx, body_l * 0.50, body_z + 0.08), m_tail, parent=root, bevel=0.02)

    # Articulated Driver Door (-X)
    dp = bpy.data.objects.new(name + "_Door_FL_Pivot", None)
    bpy.context.collection.objects.link(dp); dp.parent = root
    dp.location = (-1.01, -0.76, body_z)
    dp.rotation_euler = (0, 0, D2R(-door_open_deg))
    d_mat = m_white if is_cop else m_paint
    _box(name + "_Door_FL", (0.10, 1.06, body_h * 0.92), (0.0, 0.52, 0.0), d_mat, parent=dp, bevel=0.03)
    _box(name + "_DoorHandle_FL", (0.05, 0.18, 0.05), (-0.05, 0.86, 0.14), m_chrome, parent=dp, bevel=0.01)
    return root


# ==================== 2. PHONES (`05_PROPS/Phones`) ====================
def spawn_phone_prop(name="PhoneProp", variant="phone_01_pro", loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, body_color=None):
    """Spawns PHONE_01 (Flagship Pro), PHONE_02 (Gaming RGB), Call/Alert Phones, Security Tablet & Walkie Radio."""
    root = _new_root(name, loc, rot)
    root.scale = (scale, scale, scale)
    if variant == "smartphone_modern":
        variant = "phone_01_pro"

    m_ti = mat_pbr(f"PhoneTi_{body_color or 'def'}", body_color or "#3b404c", roughness=0.22, metallic=0.90)
    m_blk = mat_pbr("PhoneMatteBlk", "#14161c", roughness=0.35, metallic=0.55)
    m_glass = mat_pbr("PhoneDarkGlass", "#0a0e16", roughness=0.04, coat=1.0)
    m_lens = mat_pbr("PhoneCamLens", "#090b10", roughness=0.02, metallic=0.95, coat=1.0)
    m_blue_ui = mat_pbr("PhoneBlueWave", "#2288ff", roughness=0.08, emission=2.8)
    m_purp_ui = mat_pbr("PhoneRGBPurp", "#b82eff", roughness=0.08, emission=3.6)
    m_wht_ui = mat_pbr("PhoneWhtUI", "#f4f8ff", roughness=0.06, emission=3.2)
    m_green = mat_pbr("PhoneGreen", "#22e068", roughness=0.08, emission=3.8)
    m_red = mat_pbr("PhoneRed", "#ff2a38", roughness=0.08, emission=3.8)
    m_amber = mat_pbr("PhoneAmber", "#ffaa22", roughness=0.08, emission=3.4)

    if variant == "walkie_talkie":
        _box(name + "_Body", (0.14, 0.07, 0.32), (0, 0, 0.16), m_blk, parent=root, bevel=0.018)
        _box(name + "_Screen", (0.10, 0.012, 0.08), (0, -0.036, 0.22), m_green, parent=root, bevel=0.004)
        _box(name + "_Speaker", (0.10, 0.012, 0.10), (0, -0.036, 0.10), m_ti, parent=root, bevel=0.004)
        _cyl(name + "_Antenna", 0.014, 0.008, 0.24, (0.045, 0, 0.42), m_blk, parent=root, segs=12, bevel=0.003)
        return root

    if variant == "security_tablet":
        _box(name + "_Frame", (0.46, 0.035, 0.32), (0, 0, 0.16), m_ti, parent=root, bevel=0.015)
        _box(name + "_Display", (0.41, 0.012, 0.27), (0, -0.018, 0.16), m_glass, parent=root, bevel=0.004)
        for cx, cz, mc in [(-0.095, 0.22, m_blue_ui), (0.095, 0.22, m_blue_ui), (-0.095, 0.10, m_red), (0.095, 0.10, m_amber)]:
            _box(name + "_Feed", (0.18, 0.012, 0.11), (cx, -0.022, cz), mc, parent=root, bevel=0.002)
        return root

    w, t, h = 0.19, 0.025, 0.38
    frame_m = m_blk if variant == "phone_02_gaming" else m_ti
    _box(name + "_Body", (w, t, h), (0, 0, h * 0.5), frame_m, parent=root, bevel=0.014)
    _box(name + "_ScreenGlass", (w * 0.91, 0.010, h * 0.93), (0, -t * 0.50, h * 0.5), m_glass, parent=root, bevel=0.005)
    # Side power/volume buttons
    _box(name + "_BtnR", (0.008, 0.008, 0.048), (w * 0.51, 0, 0.24), m_ti, parent=root, bevel=0.002)
    _box(name + "_BtnL1", (0.008, 0.008, 0.035), (-w * 0.51, 0, 0.26), m_ti, parent=root, bevel=0.002)
    _box(name + "_BtnL2", (0.008, 0.008, 0.035), (-w * 0.51, 0, 0.21), m_ti, parent=root, bevel=0.002)
    # Triple Pro Rear Camera Module
    _box(name + "_CamIsland", (0.082, 0.014, 0.092), (-0.038, t * 0.54, h - 0.068), m_blk, parent=root, bevel=0.008)
    for lx, lz in [(-0.056, h - 0.044), (-0.022, h - 0.068), (-0.056, h - 0.092)]:
        _cyl(name + "_Lens", 0.015, 0.015, 0.018, (lx, t * 0.62, lz), m_lens, parent=root, segs=18, bevel=0.003, rot=(D2R(90), 0, 0))

    if variant == "phone_01_pro":
        _box(name + "_UI_BG", (w * 0.86, 0.008, h * 0.89), (0, -t * 0.54, h * 0.5), mat_pbr("PhoneDeepBlue", "#0b2458", emission=1.5), parent=root, bevel=0.004)
        _torus(name + "_WaveGlow", 0.055, 0.007, (0, -t * 0.57, 0.14), m_blue_ui, parent=root, rot=(D2R(72), D2R(20), 0))
        _box(name + "_DynIsland", (0.054, 0.006, 0.014), (0, -t * 0.58, 0.345), m_blk, parent=root, bevel=0.004)
        _text_3d(name + "_Clock", "10:24", 0.038, (0, -t * 0.60, 0.285), m_wht_ui, parent=root)
    elif variant == "phone_02_gaming":
        # Front ROG glowing screen + Back neon RGB wing emblem
        _box(name + "_UI_Gaming", (w * 0.86, 0.008, h * 0.89), (0, -t * 0.54, h * 0.5), mat_pbr("GamingDarkPurp", "#1a0a36", emission=1.8), parent=root, bevel=0.004)
        _box(name + "_SlashF", (0.14, 0.006, 0.014), (0, -t * 0.58, 0.18), m_purp_ui, parent=root, bevel=0.002, rot=(0, D2R(28), 0))
        _text_3d(name + "_ClockG", "10:24", 0.036, (0, -t * 0.60, 0.29), m_wht_ui, parent=root)
        # Back RGB Wing Emblem (angled facing camera on showcase!)
        _box(name + "_BackLogoL", (0.08, 0.008, 0.016), (-0.01, t * 0.55, 0.18), m_purp_ui, parent=root, bevel=0.003, rot=(0, D2R(32), 0))
        _box(name + "_BackLogoR", (0.08, 0.008, 0.016), ( 0.02, t * 0.55, 0.16), m_purp_ui, parent=root, bevel=0.003, rot=(0, D2R(-24), 0))
    elif variant == "smartphone_call":
        _box(name + "_UI_Call", (w * 0.86, 0.008, h * 0.89), (0, -t * 0.54, h * 0.5), mat_pbr("CallDark", "#161d2e", emission=1.2), parent=root, bevel=0.004)
        _cyl(name + "_Caller", 0.042, 0.042, 0.008, (0, -t * 0.58, 0.25), m_wht_ui, parent=root, segs=24, bevel=0.002, rot=(D2R(90), 0, 0))
        _cyl(name + "_Accept", 0.024, 0.024, 0.008, (0.040, -t * 0.58, 0.095), m_green, parent=root, segs=20, bevel=0.002, rot=(D2R(90), 0, 0))
        _cyl(name + "_Decline", 0.024, 0.024, 0.008, (-0.040, -t * 0.58, 0.095), m_red, parent=root, segs=20, bevel=0.002, rot=(D2R(90), 0, 0))
    else:  # smartphone_cracked
        _box(name + "_Glitch", (w * 0.86, 0.008, h * 0.89), (0, -t * 0.54, h * 0.5), mat_pbr("CrackWarn", "#441018", emission=1.6), parent=root, bevel=0.004)
        _box(name + "_Alert", (w * 0.72, 0.008, 0.06), (0, -t * 0.58, 0.21), m_red, parent=root, bevel=0.004)
        for ang, cz in [(32, 0.16), (-42, 0.22), (18, 0.27), (-68, 0.12)]:
            _box(name + "_Crack", (0.14, 0.006, 0.006), (0, -t * 0.62, cz), m_wht_ui, parent=root, bevel=0.001, rot=(0, D2R(ang), 0))
    return root


# ==================== 3. WEAPONS (`05_PROPS/Weapons`) ====================
def spawn_weapon_prop(name="WeaponProp", variant="void_sword", loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, glow_color=None):
    """Spawns stylized R15 weapons matching `ref_weapons.jpg` (`void_sword`, `flame_sword`, `hero_katana`, `reaper_scythe`, `war_hammer`, `battle_axe`, `magic_staff`, `assault_rifle`, `energy_blaster`, `golden_sword`)."""
    root = _new_root(name, loc, rot)
    root.scale = (scale, scale, scale)
    if variant == "energy_blaster": variant = "assault_rifle"

    m_steel = mat_pbr("WepSteel", "#dce2ec", roughness=0.14, metallic=0.96, coat=0.4)
    m_dark = mat_pbr("WepDarkSteel", "#222630", roughness=0.26, metallic=0.92)
    m_gold = mat_pbr("WepGold", "#f4c242", roughness=0.16, metallic=0.94, coat=0.5)
    m_wrap = mat_pbr("WepWrap", "#1b1c22", roughness=0.72)
    m_wood = mat_wood_prop("WepWood", "#623c20", "#9c6838")

    g_hex = glow_color or {
        "void_sword": "#a836ff", "reaper_scythe": "#a836ff",
        "flame_sword": "#ff6a18", "ice_sword": "#32d4ff",
        "holy_sword": "#ffcb38", "demon_katana": "#ff2230",
        "war_hammer": "#38a8ff", "magic_staff": "#ffb828",
        "assault_rifle": "#32d4ff",
    }.get(variant, "#a836ff")
    m_glow = mat_pbr(f"WepGlow_{variant}_{g_hex}", g_hex, roughness=0.12, emission=4.2)

    if variant in ("void_sword", "flame_sword", "ice_sword", "holy_sword", "golden_sword"):
        _cyl(name + "_Hilt", 0.034, 0.034, 0.34, (0, 0, 0.17), m_wrap, parent=root, segs=16, bevel=0.006)
        _sphere(name + "_Pommel", 0.056, (0, 0, 0.02), m_gold if variant in ("holy_sword", "golden_sword") else m_dark, parent=root)
        _box(name + "_Guard", (0.072, 0.42, 0.062), (0, 0, 0.36), m_gold if variant in ("holy_sword", "golden_sword") else m_dark, parent=root, bevel=0.018)
        _box(name + "_GuardCore", (0.082, 0.082, 0.082), (0, 0, 0.36), m_glow, parent=root, bevel=0.015, rot=(D2R(45), 0, 0))
        _box(name + "_Blade", (0.026, 0.14, 1.18), (0, 0, 0.98), m_steel, parent=root, bevel=0.010)
        _box(name + "_EnergyEdge", (0.032, 0.042, 1.12), (0, 0, 0.96), m_glow, parent=root, bevel=0.006)
    elif variant in ("hero_katana", "demon_katana"):
        _cyl(name + "_Hilt", 0.032, 0.032, 0.36, (0, 0, 0.18), m_wrap, parent=root, segs=16, bevel=0.006)
        _cyl(name + "_Tsuba", 0.092, 0.092, 0.026, (0, 0, 0.37), m_gold, parent=root, segs=24, bevel=0.008)
        _box(name + "_Blade", (0.018, 0.072, 1.18), (0, 0, 0.98), m_steel, parent=root, bevel=0.006)
        if variant == "demon_katana":
            _box(name + "_EdgeGlow", (0.022, 0.024, 1.16), (0, -0.028, 0.97), m_glow, parent=root, bevel=0.004)
        else:
            _box(name + "_Spine", (0.022, 0.022, 1.15), (0, 0.028, 0.97), m_dark, parent=root, bevel=0.004)
    elif variant == "reaper_scythe":
        _curve_tube(name + "_Pole", [(0, 0, 0, 0.035), (0, 0.03, 0.75, 0.038), (0, -0.02, 1.45, 0.040), (0, 0.04, 2.08, 0.046)], m_dark, parent=root)
        _cyl(name + "_Collar", 0.068, 0.056, 0.16, (0, 0.04, 2.04), m_dark, parent=root, segs=16, bevel=0.01)
        _curve_tube(name + "_Blade", [(0, 0.04, 2.08, 0.055), (0, 0.38, 2.24, 0.078), (0, 0.76, 2.08, 0.048), (0, 1.04, 1.72, 0.006)], m_steel, parent=root)
        _curve_tube(name + "_EdgeGlow", [(0, 0.12, 2.02, 0.015), (0, 0.42, 2.13, 0.017), (0, 0.78, 1.98, 0.013), (0, 0.99, 1.72, 0.004)], m_glow, parent=root)
    elif variant == "war_hammer":
        _cyl(name + "_Shaft", 0.036, 0.036, 1.45, (0, 0, 0.72), m_dark, parent=root, segs=16, bevel=0.008)
        _box(name + "_HeadMain", (0.28, 0.56, 0.30), (0, 0, 1.42), m_steel, parent=root, bevel=0.035)
        for ry in (-0.28, 0.28):
            _box(name + "_CapGlow", (0.24, 0.035, 0.24), (0, ry, 1.42), m_glow, parent=root, bevel=0.01)
    elif variant == "battle_axe":
        _cyl(name + "_Shaft", 0.036, 0.036, 1.48, (0, 0, 0.74), m_wood, parent=root, segs=16, bevel=0.008)
        _cyl(name + "_Collar", 0.068, 0.068, 0.24, (0, 0, 1.32), m_dark, parent=root, segs=16)
        for sy in (-0.24, 0.24):
            _box(name + "_AxeBlade", (0.028, 0.44, 0.48), (0, sy, 1.32), m_steel, parent=root, bevel=0.014)
    elif variant == "magic_staff":
        _cyl(name + "_Shaft", 0.030, 0.034, 1.62, (0, 0, 0.81), m_wood, parent=root, segs=18)
        _torus(name + "_CrownRing", 0.16, 0.024, (0, 0, 1.72), m_gold, parent=root, rot=(D2R(90), 0, 0))
        _sphere(name + "_CoreOrb", 0.10, (0, 0, 1.72), m_glow, parent=root)
    elif variant == "tactical_bat":
        _cyl(name + "_Handle", 0.030, 0.030, 0.34, (0, 0, 0.17), m_wrap, parent=root, segs=20, bevel=0.006)
        _cyl(name + "_Barrel", 0.032, 0.072, 0.86, (0, 0, 0.76), m_wood, parent=root, segs=24, bevel=0.015)
    else:  # assault_rifle
        _box(name + "_Grip", (0.06, 0.10, 0.22), (0, 0.05, 0.11), m_wrap, parent=root, bevel=0.012, rot=(D2R(-18), 0, 0))
        _box(name + "_Stock", (0.065, 0.32, 0.14), (0, 0.28, 0.24), m_dark, parent=root, bevel=0.015)
        _box(name + "_Receiver", (0.08, 0.56, 0.14), (0, -0.14, 0.26), m_dark, parent=root, bevel=0.014)
        _box(name + "_Mag", (0.055, 0.09, 0.24), (0, -0.12, 0.10), m_steel, parent=root, bevel=0.010, rot=(D2R(12), 0, 0))
        _cyl(name + "_Barrel", 0.022, 0.022, 0.42, (0, -0.58, 0.27), m_steel, parent=root, segs=16, rot=(D2R(90), 0, 0))
        _box(name + "_HoloScope", (0.055, 0.14, 0.08), (0, -0.12, 0.37), m_dark, parent=root, bevel=0.008)
        _box(name + "_RailGlow", (0.085, 0.32, 0.025), (0, -0.20, 0.28), m_glow, parent=root, bevel=0.004)
    return root


# ==================== 4. FURNITURE (`05_PROPS/Furniture`) ====================
def spawn_furniture_prop(name="FurnitureProp", variant="king_bed", loc=(0, 0, 0), rot=(0, 0, 0)):
    """Spawns interior furniture matching `ref_furniture.jpg` (`king_bed`, `l_sofa`, `dining_table_set`, `pc_gaming_setup`, `kitchen_unit`, `led_mirror_dresser`)."""
    root = _new_root(name, loc, rot)
    # Legacy aliases
    if variant == "modern_bed": variant = "king_bed"
    if variant == "living_sofa": variant = "l_sofa"
    if variant == "study_desk_chair": variant = "pc_gaming_setup"

    m_oak = mat_wood_prop("FurnOak", "#5d3b24", "#8e5f3d")
    m_walnut = mat_wood_prop("FurnWalnut", "#332016", "#583726")
    m_fabric = mat_pbr("FurnLinen", "#e2dbd0", roughness=0.84)
    m_slate = mat_pbr("FurnSlate", "#545e6e", roughness=0.82)
    m_navy = mat_pbr("FurnNavy", "#334766", roughness=0.82)
    m_metal = mat_pbr("FurnSteel", "#566070", roughness=0.28, metallic=0.82)
    m_dark = mat_pbr("FurnDark", "#1d2028", roughness=0.45)
    m_plate = mat_pbr("FurnCeramic", "#f4f4f6", roughness=0.14, coat=0.7)
    m_glow = mat_pbr("FurnWarmLamp", "#ffdf9e", roughness=0.25, emission=3.8)
    m_purp = mat_pbr("FurnRGBPurp", "#a838ff", roughness=0.15, emission=3.2)

    if variant == "king_bed":
        _box(name + "_Frame", (2.25, 2.75, 0.22), (0, 0, 0.44), m_walnut, parent=root, bevel=0.03)
        for lx, ly in [(-0.98, -1.24), (0.98, -1.24), (-0.98, 1.24), (0.98, 1.24)]:
            _box(name + "_Leg", (0.12, 0.12, 0.34), (lx, ly, 0.17), m_walnut, parent=root, bevel=0.02)
        _box(name + "_Headboard", (2.32, 0.16, 1.24), (0, 1.32, 0.86), m_oak, parent=root, bevel=0.03)
        _box(name + "_Mattress", (2.08, 2.58, 0.32), (0, -0.02, 0.68), m_plate, parent=root, bevel=0.06)
        _box(name + "_Duvet", (2.14, 1.88, 0.36), (0, -0.38, 0.70), m_navy, parent=root, bevel=0.08)
        for px in (-0.52, 0.52):
            _box(name + "_Pillow", (0.76, 0.46, 0.18), (px, 0.94, 0.92), m_fabric, parent=root, bevel=0.07)
        # Nightstand + Warm Bedside Lamp
        _box(name + "_Stand", (0.58, 0.54, 0.64), (1.52, 1.02, 0.32), m_oak, parent=root, bevel=0.025)
        _cyl(name + "_LampBase", 0.10, 0.10, 0.04, (1.52, 1.02, 0.66), m_metal, parent=root, segs=16)
        _cyl(name + "_LampShade", 0.16, 0.12, 0.24, (1.52, 1.02, 0.92), m_glow, parent=root, segs=20)
    elif variant == "l_sofa":
        _box(name + "_Base", (2.85, 1.12, 0.36), (0, 0.2, 0.28), m_walnut, parent=root, bevel=0.03)
        _box(name + "_ChaiseBase", (1.10, 1.25, 0.36), (-0.88, -0.82, 0.28), m_walnut, parent=root, bevel=0.03)
        _box(name + "_SeatMain", (2.52, 0.98, 0.24), (0, 0.16, 0.56), m_slate, parent=root, bevel=0.07)
        _box(name + "_ChaiseSeat", (1.02, 1.18, 0.24), (-0.86, -0.78, 0.56), m_slate, parent=root, bevel=0.07)
        _box(name + "_BackRest", (2.78, 0.26, 0.78), (0, 0.64, 0.82), m_slate, parent=root, bevel=0.07)
        for ax in (-1.34, 1.34):
            _box(name + "_Arm", (0.24, 1.12, 0.58), (ax, 0.20, 0.62), m_slate, parent=root, bevel=0.06)
        for px, cm in [(-0.88, m_fabric), (0.92, mat_pbr("SofaGold", "#d49a38", roughness=0.82))]:
            _box(name + "_Pillow", (0.42, 0.16, 0.38), (px, 0.42, 0.84), cm, parent=root, bevel=0.05, rot=(D2R(-16), 0, 0))
    elif variant == "dining_table_set":
        _box(name + "_Top", (2.15, 1.25, 0.09), (0, 0, 0.92), m_oak, parent=root, bevel=0.025)
        for lx, ly in [(-0.92, -0.48), (0.92, -0.48), (-0.92, 0.48), (0.92, 0.48)]:
            _box(name + "_TLeg", (0.10, 0.10, 0.88), (lx, ly, 0.44), m_walnut, parent=root, bevel=0.015)
        for side, cx in [("L", -0.58), ("R", 0.58)]:
            _box(name + "_CSeat_" + side, (0.52, 0.52, 0.08), (cx, 0.72, 0.56), m_fabric, parent=root, bevel=0.025)
            _box(name + "_CBack_" + side, (0.52, 0.08, 0.62), (cx, 0.94, 0.88), m_oak, parent=root, bevel=0.02)
            for dx, dy in [(-0.20, -0.20), (0.20, -0.20), (-0.20, 0.20), (0.20, 0.20)]:
                _box(name + "_CLeg", (0.06, 0.06, 0.54), (cx + dx, 0.72 + dy, 0.27), m_walnut, parent=root, bevel=0.01)
            _cyl(name + "_Plate_" + side, 0.17, 0.14, 0.03, (cx, 0.28, 0.98), m_plate, parent=root, segs=24, bevel=0.008)
        _cyl(name + "_Candle", 0.06, 0.06, 0.20, (0, 0, 1.06), m_plate, parent=root, segs=18)
        _sphere(name + "_Flame", 0.035, (0, 0, 1.20), m_glow, scale=(0.7, 0.7, 1.4), parent=root)
    elif variant == "pc_gaming_setup":
        _box(name + "_DeskTop", (2.10, 0.96, 0.08), (0, 0, 0.90), m_oak, parent=root, bevel=0.025)
        for sx in (-0.92, 0.92):
            _box(name + "_Leg", (0.08, 0.84, 0.86), (sx, 0, 0.43), m_metal, parent=root, bevel=0.015)
        # Ultrawide Monitor + PC Tower RGB + Gaming Chair
        _box(name + "_MonStand", (0.26, 0.18, 0.18), (-0.18, -0.28, 1.03), m_metal, parent=root, bevel=0.01)
        _box(name + "_Monitor", (1.16, 0.05, 0.56), (-0.18, -0.26, 1.34), m_dark, parent=root, bevel=0.015)
        _box(name + "_Screen", (1.10, 0.01, 0.50), (-0.18, -0.23, 1.34), m_purp, parent=root, bevel=0.004)
        _box(name + "_Keyboard", (0.48, 0.18, 0.025), (-0.22, 0.12, 0.955), m_purp, parent=root, bevel=0.005)
        _box(name + "_PCTower", (0.28, 0.52, 0.56), (0.72, -0.14, 1.22), m_dark, parent=root, bevel=0.02)
        _box(name + "_PCGlow", (0.02, 0.42, 0.44), (0.57, -0.14, 1.22), m_purp, parent=root, bevel=0.005)
        # Gaming Chair
        _box(name + "_ChairSeat", (0.62, 0.58, 0.11), (-0.15, 0.62, 0.56), m_dark, parent=root, bevel=0.03)
        _box(name + "_ChairBack", (0.56, 0.11, 0.84), (-0.15, 0.90, 1.02), m_dark, parent=root, bevel=0.04)
        _box(name + "_ChairTrim", (0.60, 0.04, 0.72), (-0.15, 0.84, 1.02), m_purp, parent=root, bevel=0.01)
        _cyl(name + "_Piston", 0.045, 0.045, 0.36, (-0.15, 0.62, 0.32), m_metal, parent=root, segs=14)
        _cyl(name + "_Base", 0.36, 0.36, 0.06, (-0.15, 0.62, 0.08), m_metal, parent=root, segs=5)
    else:  # kitchen_unit
        _box(name + "_Cabinet", (2.05, 0.85, 0.96), (-0.42, 0, 0.48), m_oak, parent=root, bevel=0.025)
        _box(name + "_Counter", (2.10, 0.90, 0.08), (-0.42, 0, 0.98), m_plate, parent=root, bevel=0.02)
        _box(name + "_SinkBasin", (0.62, 0.50, 0.04), (-0.82, 0.02, 1.02), m_metal, parent=root, bevel=0.01)
        _cyl(name + "_Faucet", 0.025, 0.020, 0.24, (-0.82, -0.26, 1.14), m_metal, parent=root, segs=14)
        _box(name + "_Stove", (0.72, 0.86, 0.98), (0.20, 0, 0.49), m_dark, parent=root, bevel=0.02)
        _box(name + "_Fridge", (0.92, 0.92, 2.08), (1.10, -0.02, 1.04), m_metal, parent=root, bevel=0.04)
    return root


# ==================== 5. ACCESSORIES (`05_PROPS/Accessories`) ====================
def spawn_accessory_prop(name="AccProp", variant="headphones_rgb", loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, glow_color="#38b6ff"):
    """Spawns lifestyle & fantasy accessories matching `ref_accessories.jpg` plus storytelling props (`flower_bouquet`, `blue_mug`, `red_mug`, `letter_envelope`)."""
    root = _new_root(name, loc, rot)
    root.scale = (scale, scale, scale)

    m_blk = mat_pbr("AccBlk", "#1b1e26", roughness=0.36, metallic=0.3)
    m_silver = mat_pbr("AccSilver", "#dce2ec", roughness=0.14, metallic=0.95)
    m_gold = mat_pbr("AccGold", "#f4c242", roughness=0.18, metallic=0.94)
    m_glow = mat_pbr(f"AccGlow_{glow_color}", glow_color, roughness=0.12, emission=4.0)
    m_glass = mat_pbr("AccShadeGlass", "#121822", roughness=0.06, coat=1.0, transmission=0.45)
    m_wht = mat_pbr("AccWhite", "#f2f4f8", roughness=0.42, coat=0.2)
    m_crimson = mat_pbr("AccCrimson", "#d41e32", roughness=0.35, coat=0.4)
    m_kraft = mat_pbr("AccKraft", "#c49a6c", roughness=0.78)
    m_leaf = mat_pbr("AccLeaf", "#2e6b36", roughness=0.55)
    m_blue_mug = mat_pbr("AccBlueCeramic", "#1864d8", roughness=0.14, coat=0.8)
    m_red_mug = mat_pbr("AccRedCeramic", "#d82028", roughness=0.14, coat=0.8)
    m_coffee = mat_pbr("AccCoffee", "#281408", roughness=0.06, coat=0.9)

    if variant == "headphones_rgb":
        _torus(name + "_Band", 0.34, 0.042, (0, 0, 0.42), m_blk, parent=root, rot=(D2R(90), 0, 0))
        for side, sx in [("L", -0.34), ("R", 0.34)]:
            _cyl(name + "_Cup_" + side, 0.16, 0.14, 0.12, (sx, 0, 0.24), m_blk, parent=root, segs=24, bevel=0.025, rot=(0, D2R(90), 0))
            _torus(name + "_RGBRing_" + side, 0.12, 0.015, (sx + (0.065 if side == "R" else -0.065), 0, 0.24), m_glow, parent=root, rot=(0, D2R(90), 0))
    elif variant == "sunglasses":
        _box(name + "_Bridge", (0.14, 0.03, 0.025), (0, -0.02, 0.12), m_blk, parent=root, bevel=0.008)
        for lx in (-0.16, 0.16):
            _box(name + "_Lens", (0.24, 0.025, 0.14), (lx, -0.03, 0.10), m_glass, parent=root, bevel=0.014)
            _box(name + "_Temple", (0.024, 0.44, 0.028), (lx * 1.68, 0.19, 0.12), m_blk, parent=root, bevel=0.006)
    elif variant == "tech_visor":
        _box(name + "_Band", (0.58, 0.46, 0.08), (0, 0.12, 0.12), m_blk, parent=root, bevel=0.02)
        _box(name + "_Visor", (0.62, 0.08, 0.16), (0, -0.14, 0.12), m_glow, parent=root, bevel=0.025)
    elif variant == "backpack_tech":
        _box(name + "_PackMain", (0.54, 0.30, 0.68), (0, 0, 0.36), m_blk, parent=root, bevel=0.06)
        _box(name + "_FrontPocket", (0.44, 0.12, 0.32), (0, -0.18, 0.26), m_blk, parent=root, bevel=0.04)
        _box(name + "_ZipperTrim", (0.40, 0.02, 0.025), (0, -0.245, 0.38), m_silver, parent=root, bevel=0.006)
        for sx in (-0.16, 0.16):
            _box(name + "_Strap", (0.08, 0.08, 0.56), (sx, 0.17, 0.36), m_blk, parent=root, bevel=0.02)
    elif variant == "crown":
        _cyl(name + "_Band", 0.26, 0.24, 0.14, (0, 0, 0.08), m_gold, parent=root, segs=24, bevel=0.015)
        for i in range(6):
            ang = D2R(i * 60)
            _cyl(name + f"_Point{i}", 0.045, 0.008, 0.16, (0.24 * math.cos(ang), 0.24 * math.sin(ang), 0.20), m_gold, parent=root, segs=8)
        _sphere(name + "_Gem", 0.036, (0, -0.25, 0.10), m_crimson, parent=root)
    elif variant == "angel_wings":
        for side, sx in [("L", -1), ("R", 1)]:
            for i in range(4):
                _box(f"{name}_Feather_{side}_{i}", (0.85 - i * 0.10, 0.05, 0.22 - i * 0.02),
                     (sx * (0.58 - i * 0.05), 0.10 + i * 0.02, 0.85 - i * 0.22), m_wht, parent=root,
                     bevel=0.022, rot=(D2R(8), D2R(sx * (-22 + i * 8)), D2R(sx * 14)))
        _torus(name + "_Halo", 0.28, 0.026, (0, 0, 1.38), mat_pbr("WingHalo", "#ffe688", emission=3.8), parent=root)
    elif variant == "demon_wings":
        for side, sx in [("L", -1), ("R", 1)]:
            # Sculpted bat-dragon wing top spar + horn claw + 3 fanned membrane fins
            _box(f"{name}_WingSpar_{side}", (0.92, 0.055, 0.075), (sx * 0.50, 0.12, 0.94), m_blk, parent=root, bevel=0.015, rot=(0, D2R(sx * -28), D2R(sx * 16)))
            _cyl(f"{name}_WingClaw_{side}", 0.032, 0.004, 0.22, (sx * 0.92, 0.08, 1.18), m_silver, parent=root, segs=10, rot=(0, D2R(sx * 15), 0))
            for i in range(3):
                _box(f"{name}_WebFin_{side}_{i}", (0.30, 0.022, 0.62 - i * 0.10),
                     (sx * (0.28 + i * 0.24), 0.14, 0.62 + i * 0.08), m_crimson, parent=root,
                     bevel=0.008, rot=(0, D2R(sx * (-8 - i * 10)), D2R(sx * (14 - i * 5))))
    elif variant == "smartwatch":
        _torus(name + "_Strap", 0.11, 0.025, (0, 0, 0.12), m_blk, parent=root, rot=(D2R(90), 0, 0))
        _box(name + "_Case", (0.12, 0.10, 0.14), (0, -0.11, 0.12), m_silver, parent=root, bevel=0.018)
        _box(name + "_Face", (0.09, 0.012, 0.11), (0, -0.165, 0.12), m_glow, parent=root, bevel=0.004)
    elif variant == "flower_bouquet":
        _cyl(name + "_WrapCone", 0.06, 0.22, 0.44, (0, 0, 0.28), m_kraft, parent=root, segs=24, bevel=0.01)
        _cyl(name + "_Ribbon", 0.085, 0.085, 0.05, (0, 0, 0.18), m_crimson, parent=root, segs=20, bevel=0.008)
        for rx, ry, rz in [(0, 0, 0.56), (-0.10, -0.06, 0.52), (0.10, -0.06, 0.52), (-0.07, 0.09, 0.53), (0.08, 0.09, 0.53), (0, -0.11, 0.50)]:
            _sphere(name + "_Rose", 0.072, (rx, ry, rz), m_crimson, scale=(1, 1, 0.85), parent=root)
        for lx, ly, lz in [(-0.16, 0, 0.48), (0.16, 0, 0.48), (0, 0.16, 0.48), (0, -0.16, 0.46)]:
            _sphere(name + "_Leaf", 0.065, (lx, ly, lz), m_leaf, scale=(1.2, 0.7, 0.35), parent=root)
    elif variant == "letter_envelope":
        _box(name + "_EnvBody", (0.34, 0.22, 0.028), (0, 0, 0.015), m_wht, parent=root, bevel=0.008)
        _box(name + "_EnvFlap", (0.24, 0.16, 0.012), (0, -0.03, 0.030), m_wht, parent=root, bevel=0.004, rot=(0, 0, D2R(45)))
        _cyl(name + "_WaxSeal", 0.032, 0.032, 0.014, (0, -0.02, 0.036), m_crimson, parent=root, segs=18, bevel=0.004)
    elif variant in ("blue_mug", "red_mug"):
        m_c = m_blue_mug if variant == "blue_mug" else m_red_mug
        _cyl(name + "_Body", 0.11, 0.12, 0.22, (0, 0, 0.11), m_c, parent=root, segs=24, bevel=0.012)
        _cyl(name + "_Coffee", 0.10, 0.10, 0.02, (0, 0, 0.205), m_coffee, parent=root, segs=24)
        _curve_tube(name + "_Handle", [(0.11, 0, 0.17, 0.018), (0.19, 0, 0.14, 0.018), (0.19, 0, 0.08, 0.018), (0.11, 0, 0.05, 0.018)], m_c, parent=root)
    return root


# ==================== HAND / BODY ATTACHMENT HELPER ====================
def attach_prop_to_character(prop_root, char_or_rig, slot="Hand_R", offset=(0.0, -0.08, -0.06), rot=(0, 0, 0), hand=None):
    """Parents any Stage 5 prop cleanly to a character's `Hand_R`, `Hand_L`, `HeadJ`, or `TorsoJ`."""
    if hand is not None:
        slot = f"Hand_{hand}"
    if isinstance(char_or_rig, dict):
        parent_obj = char_or_rig.get(slot) or char_or_rig.get("Hand_R") or char_or_rig.get("root")
    else:
        prefix = char_or_rig.name
        parent_obj = bpy.data.objects.get(f"{prefix}_{slot}") or bpy.data.objects.get(slot) or char_or_rig
    prop_root.parent = parent_obj
    prop_root.location = offset
    prop_root.rotation_euler = rot
    return prop_root
