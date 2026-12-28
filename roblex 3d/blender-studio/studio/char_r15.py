"""Articulated R15 Beveled LEGO-Hybrid Character & Real 3D Crying Rig for Blender 5.3+."""
import math
import bpy
import bmesh
from mathutils import Vector


def _hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c): return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def make_mat(name: str, color: str, roughness=0.38, metallic=0.0, coat=0.12, sss=0.0, emission=0.0, transmission=0.0, ior=1.45):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    col = _hex(color)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = 0.08
    bsdf.inputs["Subsurface Weight"].default_value = sss
    if sss > 0:
        bsdf.inputs["Subsurface Scale"].default_value = 0.03
    bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission > 0:
        bsdf.inputs["Emission Color"].default_value = col
        bsdf.inputs["Emission Strength"].default_value = emission
    return m


def _smooth_obj(obj, subsurf=0):
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", "SUBSURF")
        sub.levels = subsurf
        sub.render_levels = subsurf


def _box(name, size, loc, mat, parent=None, bevel=0.03, rot=(0, 0, 0), subsurf=0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
    _smooth_obj(obj, subsurf=subsurf)
    if parent:
        obj.parent = parent
    return obj


def _sphere(name, radius, loc, mat, scale=(1, 1, 1), parent=None, segs=32, subsurf=1, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(16, segs // 2), radius=radius)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    obj.data.materials.append(mat)
    _smooth_obj(obj, subsurf=subsurf)
    if parent:
        obj.parent = parent
    return obj


def _cyl(name, r, h, loc, mat, parent=None, segs=48, bevel=0.06, subsurf=1):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = "ANGLE"
    _smooth_obj(obj, subsurf=subsurf)
    if parent:
        obj.parent = parent
    return obj


CAST_PRESETS = {
    "milo": {
        "skin": "#f4c222", "jacket": "#3b7ec2", "accent": "#f5f4ef", "trim": "#1d385c",
        "pants": "#1e3252", "shoe": "#f0f2f6", "hair": "#171920", "hair_style": "handsomeFlow",
        "iris": "#2f6e49", "scale": 1.0,
    },
    "milo_orange": {
        "skin": "#f4c222", "jacket": "#e87420", "accent": "#f5f1e6", "trim": "#9c440a",
        "pants": "#1e386c", "shoe": "#f0f2f6", "hair": "#171920", "hair_style": "handsomeFlow",
        "iris": "#2f6e49", "scale": 0.84,
    },
    "milo_green": {
        "skin": "#f4c222", "jacket": "#2c8a4f", "accent": "#f2f4ee", "trim": "#18542f",
        "pants": "#1d2432", "shoe": "#f0f2f6", "hair": "#171920", "hair_style": "handsomeFlow",
        "iris": "#2f6e49", "scale": 0.88,
    },
    "lucy": {
        "skin": "#f4cdb4", "jacket": "#e67c5c", "accent": "#76b4e8", "trim": "#76b4e8",
        "pants": "#9a94c4", "shoe": "#e892a8", "hair": "#3b2316", "hair_style": "beanie",
        "iris": "#3d6b9c", "scale": 0.86,
    },
    "grandpa": {
        "skin": "#ecc0a4", "jacket": "#8b5d3a", "accent": "#2d6f7a", "trim": "#5e3b22",
        "pants": "#4c3e32", "shoe": "#3a2e24", "hair": "#dedede", "hair_style": "strawHat",
        "iris": "#3f5d75", "scale": 1.0,
    },
    "grandma": {
        "skin": "#f2ccb4", "jacket": "#e4a288", "accent": "#f4f2ec", "trim": "#b8745c",
        "pants": "#d8cfc4", "shoe": "#c4746a", "hair": "#eae8ea", "hair_style": "bun",
        "iris": "#4f6d85", "scale": 0.96,
    },
    "town_kid": {
        "skin": "#ecc0a4", "jacket": "#2e8b52", "accent": "#f4f2ec", "trim": "#1b5832",
        "pants": "#222b38", "shoe": "#f0f2f6", "hair": "#4d2f1e", "hair_style": "handsomeFlow",
        "iris": "#3e5878", "scale": 0.85,
    },
    "town_girl": {
        "skin": "#f2cab2", "jacket": "#df4844", "accent": "#ffffff", "trim": "#a82420",
        "pants": "#2d4c7a", "shoe": "#e83838", "hair": "#6b3822", "hair_style": "beanie",
        "iris": "#486b4a", "scale": 0.85,
    },
}


def _add_handsome_hair(name, neck_j, hair_m):
    """Sculpted smooth LEGO-style tousled bangs matching persistent hero reference photo."""
    # Main dome wrapping crown, sides, and back cleanly with zero scalp gap
    _sphere(f"{name}_HairCrown", 0.378, (0, 0.02, 0.54), hair_m, scale=(1.01, 1.04, 0.76), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairTopCap", 0.335, (0, 0.00, 0.62), hair_m, scale=(1.02, 1.04, 0.55), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBack", 0.34, (0, 0.14, 0.42), hair_m, scale=(1.04, 0.82, 0.82), parent=neck_j, subsurf=2)
    for sx in (-1, 1):
        _sphere(f"{name}_HairSide_{sx}", 0.16, (sx * 0.29, 0.01, 0.45), hair_m, scale=(0.45, 1.15, 1.15), parent=neck_j, subsurf=2)
    bangs = [
        (-0.24, -0.25, 0.55, (0.55, 0.42, 1.25), (0.30, 0.15, -0.35)),
        (-0.14, -0.31, 0.57, (0.58, 0.40, 1.35), (0.28, 0.05, -0.18)),
        (-0.03, -0.33, 0.58, (0.62, 0.40, 1.40), (0.25, -0.05, 0.04)),
        (0.09, -0.32, 0.57, (0.58, 0.40, 1.32), (0.26, -0.12, 0.20)),
        (0.21, -0.27, 0.55, (0.55, 0.42, 1.22), (0.30, -0.18, 0.36)),
    ]
    for i, (bx, by, bz, bsc, brot) in enumerate(bangs):
        _sphere(f"{name}_Bang_{i}", 0.088, (bx, by, bz), hair_m, scale=bsc, parent=neck_j, subsurf=2, rot=brot)
    for i, (tx, ty, tz, tro) in enumerate([(-0.12, -0.04, 0.74, (0.2, 0.3, 0.2)), (0.04, -0.06, 0.76, (-0.1, -0.2, 0)), (0.14, 0.02, 0.73, (0.15, -0.3, -0.2))]):
        _sphere(f"{name}_Tuft_{i}", 0.13, (tx, ty, tz), hair_m, scale=(1.15, 1.25, 0.62), parent=neck_j, subsurf=2, rot=tro)


def build_character(name: str, preset: str = "milo", loc=(0, 0, 0), yaw_deg=0.0, pose="idle", expression="crying", crying=False):
    """Creates an articulated R15-style Blender character with bends, hands, 3D face, and real glass tears."""
    cfg = CAST_PRESETS[preset]
    root = bpy.data.objects.new(f"Char_{name}", None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))
    s = cfg["scale"]
    root.scale = (s, s, s)

    skin_m = make_mat(f"{preset}_skin", cfg["skin"], roughness=0.26, coat=0.22, sss=0.15)
    jack_m = make_mat(f"{preset}_jack", cfg["jacket"], roughness=0.50, coat=0.05)
    acc_m = make_mat(f"{preset}_acc", cfg["accent"], roughness=0.58)
    trim_m = make_mat(f"{preset}_trim", cfg["trim"], roughness=0.46)
    pant_m = make_mat(f"{preset}_pant", cfg["pants"], roughness=0.52)
    shoe_m = make_mat(f"{preset}_shoe", cfg["shoe"], roughness=0.35, coat=0.15)
    hair_m = make_mat(f"{preset}_hair", cfg["hair"], roughness=0.26, coat=0.28)

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis); pelvis.parent = root
    pelvis.location = (0, 0, 0.96)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j); torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.05)

    # Puffy Beveled Jacket Torso + Zip Strip + Collar + Pockets
    _box(f"{name}_Torso", (0.94, 0.50, 0.96), (0, 0, 0.48), jack_m, torso_j, bevel=0.07)
    _box(f"{name}_Strip", (0.22, 0.52, 0.95), (0, -0.01, 0.48), acc_m, torso_j, bevel=0.025)
    _box(f"{name}_Collar", (0.58, 0.54, 0.14), (0, 0.02, 0.97), trim_m, torso_j, bevel=0.045)
    for sx in (-1, 1):
        _box(f"{name}_Pocket_{sx}", (0.20, 0.06, 0.22), (sx * 0.28, -0.25, 0.26), trim_m, torso_j, bevel=0.02)

    # Head Pivot & Silky Smooth Beveled LEGO-Hybrid Head
    neck_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(neck_j); neck_j.parent = torso_j
    neck_j.location = (0, 0, 1.00)
    _cyl(f"{name}_Neck", 0.16, 0.14, (0, 0, 0.04), skin_m, neck_j, bevel=0.02, subsurf=1)
    _cyl(f"{name}_Head", 0.34, 0.64, (0, 0, 0.40), skin_m, neck_j, segs=48, bevel=0.11, subsurf=1)

    if cfg["hair_style"] == "handsomeFlow":
        _add_handsome_hair(name, neck_j, hair_m)
    elif cfg["hair_style"] == "strawHat":
        hat_m = make_mat(f"{preset}_hat", "#e8c882", roughness=0.65)
        band_m = make_mat(f"{preset}_hatb", "#203452", roughness=0.55)
        _cyl(f"{name}_HatBrim", 0.54, 0.05, (0, 0, 0.64), hat_m, neck_j, bevel=0.015, subsurf=1)
        _cyl(f"{name}_HatCrown", 0.34, 0.22, (0, 0, 0.75), hat_m, neck_j, bevel=0.04, subsurf=1)
        _cyl(f"{name}_HatBand", 0.345, 0.06, (0, 0, 0.67), band_m, neck_j, bevel=0.01, subsurf=1)
        _sphere(f"{name}_HairBack", 0.33, (0, 0.08, 0.44), hair_m, scale=(1.02, 0.95, 0.8), parent=neck_j, subsurf=1)
    elif cfg["hair_style"] == "beanie":
        hat_m = make_mat(f"{preset}_beanie", "#f5ce3c", roughness=0.72)
        _sphere(f"{name}_HairBack", 0.34, (0, 0.06, 0.42), hair_m, scale=(1.03, 0.95, 0.85), parent=neck_j, subsurf=1)
        _sphere(f"{name}_Beanie", 0.368, (0, 0, 0.58), hat_m, scale=(1.02, 1.02, 0.72), parent=neck_j, subsurf=1)
        _sphere(f"{name}_Pom", 0.09, (0, 0, 0.84), make_mat(f"{preset}_pom", "#f6f5f0", roughness=0.8), parent=neck_j, subsurf=1)

    # ---- True 3D Expressive Eyes + Blinking Eyelids + Real 3D Crying System ----
    white_m = make_mat("EyeWhite", "#f7f8fa", roughness=0.04, coat=1.0)
    pupil_m = make_mat("EyePupil", "#0b0c10", roughness=0.03, coat=1.0)
    iris_m = make_mat(f"{preset}_iris", cfg["iris"], roughness=0.08, coat=0.9)
    brow_m = make_mat("BrowInk", "#16171c", roughness=0.45)
    tear_m = make_mat("WaterTear3D", "#e4f6ff", roughness=0.015, coat=1.0, transmission=0.98, ior=1.333)
    blush_m = make_mat("CryingBlush", "#e86868", roughness=0.48, sss=0.25)

    for sx in (-1, 1):
        ex, ey, ez = sx * 0.125, -0.315, 0.40
        _sphere(f"{name}_Sclera_{sx}", 0.070, (ex, ey, ez), white_m, scale=(0.95, 0.55, 1.08), parent=neck_j, subsurf=1)
        _sphere(f"{name}_Iris_{sx}", 0.045, (ex, ey - 0.025, ez), iris_m, scale=(0.95, 0.48, 1.05), parent=neck_j, subsurf=1)
        _sphere(f"{name}_Pupil_{sx}", 0.027, (ex, ey - 0.037, ez), pupil_m, scale=(0.95, 0.42, 1.05), parent=neck_j, subsurf=1)
        _sphere(f"{name}_GlintA_{sx}", 0.011, (ex - 0.017, ey - 0.047, ez + 0.019), make_mat("GlintW", "#ffffff", emission=2.0), parent=neck_j, subsurf=0)
        _sphere(f"{name}_GlintB_{sx}", 0.005, (ex + 0.014, ey - 0.045, ez - 0.014), make_mat("GlintW", "#ffffff", emission=2.0), parent=neck_j, subsurf=0)

        brow_tilt = sx * (0.28 if expression in ("crying", "worried", "scared") else (-0.24 if expression == "angry" else 0.05))
        _box(f"{name}_Brow_{sx}", (0.115, 0.03, 0.024), (ex, ey - 0.038, ez + 0.095), brow_m, neck_j, bevel=0.008, rot=(0, brow_tilt, 0))

        if expression in ("eyesClosed", "happy"):
            _sphere(f"{name}_Lid_{sx}", 0.072, (ex, ey - 0.006, ez + 0.01), skin_m, scale=(0.98, 0.58, 1.05), parent=neck_j, subsurf=1)

        if crying or expression == "crying":
            _sphere(f"{name}_CheekFlush_{sx}", 0.045, (ex + sx * 0.02, ey + 0.018, ez - 0.11), blush_m, scale=(1.1, 0.32, 0.65), parent=neck_j, subsurf=1)
            _sphere(f"{name}_TearRim_{sx}", 0.024, (ex - sx * 0.008, ey - 0.034, ez - 0.056), tear_m, scale=(1.7, 0.62, 0.62), parent=neck_j, subsurf=1)
            _sphere(f"{name}_TearDrop1_{sx}", 0.020, (ex + sx * 0.008, ey - 0.035, ez - 0.105), tear_m, scale=(0.82, 0.68, 1.45), parent=neck_j, subsurf=1)
            _sphere(f"{name}_TearDrop2_{sx}", 0.015, (ex + sx * 0.015, ey - 0.031, ez - 0.165), tear_m, scale=(0.80, 0.65, 1.35), parent=neck_j, subsurf=1)

    mouth_m = make_mat("MouthDark", "#2b1214", roughness=0.45)
    if expression == "scream":
        _sphere(f"{name}_MouthOpen", 0.068, (0, -0.335, 0.235), mouth_m, scale=(1.1, 0.45, 0.85), parent=neck_j, subsurf=1)
    else:
        curve_data = bpy.data.curves.new(f"{name}_MouthC", type="CURVE")
        curve_data.dimensions = "3D"
        curve_data.bevel_depth = 0.011
        curve_data.bevel_resolution = 4
        sp = curve_data.splines.new("NURBS")
        is_sad = expression in ("crying", "worried")
        pts = [(-0.068, -0.338, 0.220 if is_sad else 0.252), (0, -0.346, 0.244 if is_sad else 0.220), (0.068, -0.338, 0.220 if is_sad else 0.252)]
        sp.points.add(len(pts) - 1)
        for i, pt in enumerate(pts):
            sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        sp.use_endpoint_u = True
        m_obj = bpy.data.objects.new(f"{name}_Mouth", curve_data)
        bpy.context.collection.objects.link(m_obj)
        m_obj.data.materials.append(brow_m)
        m_obj.parent = neck_j

    # ---- Articulated Arms & Legs with Smooth Joint Caps ----
    joints = {"pelvis": pelvis, "torso": torso_j, "head": neck_j}
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.52, 0, 0.86)

        _sphere(f"{name}_ShoulderCap_{side}", 0.16, (sx * 0.12, 0, -0.02), jack_m, scale=(1.0, 1.0, 0.95), parent=sh, subsurf=1)
        _box(f"{name}_UpperArm_{side}", (0.33, 0.35, 0.44), (sx * 0.13, 0, -0.20), jack_m, sh, bevel=0.05)

        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (sx * 0.13, 0, -0.43)
        _sphere(f"{name}_ElbowCap_{side}", 0.15, (0, 0, 0), jack_m, parent=elb, subsurf=1)

        _box(f"{name}_LowerArm_{side}", (0.31, 0.33, 0.40), (0, 0, -0.19), jack_m, elb, bevel=0.045)
        _box(f"{name}_Cuff_{side}", (0.33, 0.35, 0.08), (0, 0, -0.37), trim_m, elb, bevel=0.02)

        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.44)
        _box(f"{name}_Palm_{side}", (0.24, 0.24, 0.22), (0, 0, -0.06), skin_m, hand_j, bevel=0.055)
        _box(f"{name}_Thumb_{side}", (0.09, 0.14, 0.11), (-sx * 0.11, -0.08, -0.04), skin_m, hand_j, bevel=0.025)

        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.24, 0, -0.02)
        _box(f"{name}_Thigh_{side}", (0.42, 0.44, 0.46), (0, 0, -0.22), pant_m, hip, bevel=0.045)

        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.46)
        _box(f"{name}_Shin_{side}", (0.41, 0.43, 0.36), (0, 0, -0.17), pant_m, knee, bevel=0.04)
        _box(f"{name}_ShoeTop_{side}", (0.42, 0.50, 0.14), (0, -0.04, -0.39), jack_m, knee, bevel=0.04)
        _box(f"{name}_ShoeSole_{side}", (0.44, 0.53, 0.08), (0, -0.05, -0.47), shoe_m, knee, bevel=0.025)

        joints[f"sh_{side}"] = sh
        joints[f"elb_{side}"] = elb
        joints[f"hand_{side}"] = hand_j
        joints[f"hip_{side}"] = hip
        joints[f"knee_{side}"] = knee

    def rot(k, x=0, y=0, z=0):
        joints[k].rotation_euler = (math.radians(x), math.radians(y), math.radians(z))

    # NOTE: Right-hand rule around +X rotates downward (-Z) limb FORWARD (-Y) with NEGATIVE X!
    if pose == "crying_clench":
        # Chest-high bent elbows & raised trembling clenched fists cleanly in front of chest!
        rot("torso", -4, 0, 0)
        rot("head", -8, 0, -4)
        rot("sh_L", -38, 0, -14); rot("elb_L", -86, 0, 22); rot("hand_L", -12, 0, 0)
        rot("sh_R", -42, 0, 14); rot("elb_R", -84, 0, -22); rot("hand_R", -12, 0, 0)
    elif pose == "crying_up":
        rot("torso", -3, 0, 0)
        rot("head", -10, 0, 0)
        rot("sh_L", -56, 0, -18); rot("elb_L", -68, 0, 22)
        rot("sh_R", -56, 0, 18); rot("elb_R", -68, 0, -22)
    elif pose == "sprint":
        rot("torso", 16, 0, 4)
        rot("head", -10, 0, -4)
        rot("sh_L", 46, 0, -6); rot("elb_L", -68, 0, 0)
        rot("sh_R", -54, 0, 6); rot("elb_R", -74, 0, 0)
        rot("hip_L", -44, 0, 0); rot("knee_L", 52, 0, 0)
        rot("hip_R", 38, 0, 0); rot("knee_R", 26, 0, 0)
    elif pose == "wave_reach":
        rot("torso", -4, 0, 0)
        rot("head", -6, 0, 8)
        rot("sh_L", -128, 0, -18); rot("elb_L", -28, 0, 14)
        rot("sh_R", -48, 0, 12); rot("elb_R", -64, 0, -12)
    elif pose == "hold_umbrella":
        rot("torso", 4, 0, 0)
        rot("sh_R", -74, 0, 8); rot("elb_R", -40, 0, -14)
        rot("hip_L", -14, 0, 0); rot("knee_L", 12, 0, 0)
        rot("hip_R", 16, 0, 0); rot("knee_R", 18, 0, 0)

    return root, joints
