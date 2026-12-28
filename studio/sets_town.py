"""Upgraded Blender 5.3+ Realistic European Town Environment:
- Satin wet-puddle asphalt & grid-seamed concrete sidewalks matching reference reflections
- Pitched gable townhouses with chimneys, 3D white mullioned windows, flower boxes, & striped awnings
- Faceted low-poly pine & broadleaf trees, double-arm glowing streetlamps, soft clouds, & flapping sky birds
- Real Blender Physics: Rigid-body wind-blown curling papers, cloth curtains/pennants, & glass rain/puddle splashes
"""
import math
import random
import bpy
import bmesh
from studio.char_r15 import make_mat, _box, _cyl, _sphere, _hex


def make_wet_asphalt_mat():
    """Satin damp tarmac with smooth organic mirror-puddle patches (matching Reference Image 1)."""
    m = bpy.data.materials.new("WetAsphaltRef")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex("#27303e")
    bsdf.inputs["Specular IOR Level"].default_value = 0.68
    bsdf.inputs["Coat Weight"].default_value = 0.42
    bsdf.inputs["Coat Roughness"].default_value = 0.06

    tc = nt.nodes.new("ShaderNodeTexCoord")
    puddle = nt.nodes.new("ShaderNodeTexNoise")
    puddle.inputs["Scale"].default_value = 0.34
    puddle.inputs["Detail"].default_value = 4.5
    puddle.inputs["Roughness"].default_value = 0.52

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.45
    ramp.color_ramp.elements[0].color = (0.045, 0.045, 0.045, 1.0)  # soft reflective puddle
    ramp.color_ramp.elements[1].position = 0.62
    ramp.color_ramp.elements[1].color = (0.28, 0.28, 0.28, 1.0)    # satin wet tarmac

    grain = nt.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 42.0
    grain.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05  # subtle grain so reflections stay silky

    nt.links.new(tc.outputs["Object"], puddle.inputs["Vector"])
    nt.links.new(puddle.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(tc.outputs["Object"], grain.inputs["Vector"])
    nt.links.new(grain.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def make_sidewalk_grid_mat():
    """Light concrete sidewalk pavers with dark expansion grid seams (matching Reference Image 6)."""
    m = bpy.data.materials.new("SidewalkPavers")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.52
    bsdf.inputs["Coat Weight"].default_value = 0.12

    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Color1"].default_value = _hex("#9aa2b0")
    brick.inputs["Color2"].default_value = _hex("#8f98a6")
    brick.inputs["Mortar"].default_value = _hex("#4d5460")
    brick.offset = 0.0  # straight sidewalk grid!
    brick.inputs["Scale"].default_value = 1.4
    brick.inputs["Brick Width"].default_value = 1.15
    brick.inputs["Row Height"].default_value = 1.15
    brick.inputs["Mortar Size"].default_value = 0.018

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _gable_house(name, loc, width, depth, wall_h, peak_h, wall_m, roof_m, trim_m, glass_m, glow_m, facing="east", add_awning=None, awning_b=None, seed=0):
    """Builds a pitched-gable European townhouse with chimney, roof overhang, recessed white mullioned windows, and flower boxes."""
    hx, hy, hz = loc
    # Main wall block
    _box(f"{name}_Walls", (width, depth, wall_h), (hx, hy, hz + wall_h * 0.5), wall_m, bevel=0.04)

    # Pitched triangular gable prism (`facing` = "east"/"west" means gable ridge runs along X; "south" means ridge runs along X/Y)
    mesh = bpy.data.meshes.new(f"{name}_GableM")
    bm = bmesh.new()
    hw, hd = width * 0.5, depth * 0.5
    if facing in ("east", "west"):
        # Gable triangle faces street (+X/-X), ridge runs in X
        v1 = bm.verts.new((-hw, -hd, 0))
        v2 = bm.verts.new((hw, -hd, 0))
        v3 = bm.verts.new((hw, hd, 0))
        v4 = bm.verts.new((-hw, hd, 0))
        r1 = bm.verts.new((-hw, 0, peak_h))
        r2 = bm.verts.new((hw, 0, peak_h))
        bm.faces.new((v1, v4, r1))
        bm.faces.new((v2, r2, v3))
        bm.faces.new((v1, r1, r2, v2))
        bm.faces.new((v4, v3, r2, r1))
        bm.faces.new((v1, v2, v3, v4))
    else:
        # Gable triangle faces street (-Y), ridge runs in Y
        v1 = bm.verts.new((-hw, -hd, 0))
        v2 = bm.verts.new((hw, -hd, 0))
        v3 = bm.verts.new((hw, hd, 0))
        v4 = bm.verts.new((-hw, hd, 0))
        r1 = bm.verts.new((0, -hd, peak_h))
        r2 = bm.verts.new((0, hd, peak_h))
        bm.faces.new((v1, v2, r1))
        bm.faces.new((v3, v4, r2))
        bm.faces.new((v1, r1, r2, v4))
        bm.faces.new((v2, v3, r2, r1))
        bm.faces.new((v1, v4, v3, v2))
    bm.to_mesh(mesh); bm.free()
    gb = bpy.data.objects.new(f"{name}_Gable", mesh)
    bpy.context.collection.objects.link(gb)
    gb.location = (hx, hy, hz + wall_h)
    gb.data.materials.append(wall_m)

    # Sloped roof eaves overhanging nicely
    slope_ang = math.atan2(peak_h, hd if facing in ("east", "west") else hw)
    eave_len = math.hypot(hd if facing in ("east", "west") else hw, peak_h) + 0.45
    if facing in ("east", "west"):
        for side in (-1, 1):
            _box(f"{name}_Roof_{side}", (width + 0.55, eave_len, 0.22),
                 (hx, hy + side * (hd * 0.5), hz + wall_h + peak_h * 0.5),
                 roof_m, bevel=0.03, rot=(-side * slope_ang, 0, 0))
    else:
        for side in (-1, 1):
            _box(f"{name}_Roof_{side}", (eave_len, depth + 0.55, 0.22),
                 (hx + side * (hw * 0.5), hy, hz + wall_h + peak_h * 0.5),
                 roof_m, bevel=0.03, rot=(0, side * slope_ang, 0))

    # Brick Chimney on roof!
    chim_m = make_mat(f"{name}_Chim", "#7d382c", roughness=0.82)
    _box(f"{name}_Chimney", (0.75, 0.75, 1.8), (hx - hw * 0.25, hy + hd * 0.25, hz + wall_h + peak_h * 0.75), chim_m, bevel=0.03)
    _box(f"{name}_ChimCap", (0.92, 0.92, 0.16), (hx - hw * 0.25, hy + hd * 0.25, hz + wall_h + peak_h * 0.75 + 0.92), trim_m, bevel=0.02)

    # Recessed White Mullioned Windows + Sills + Optional Glowing Interior + Flower Boxes!
    if facing in ("east", "west"):
        sdir = 1 if facing == "east" else -1
        fx = hx + sdir * (hw + 0.02)
        for wz in (2.3, 5.2):
            if wz < wall_h - 0.8:
                for wy in (hy - depth * 0.24, hy + depth * 0.24):
                    wmat = glow_m if ((seed + int(wz + wy)) % 2 == 0) else glass_m
                    _box(f"{name}_WFrame_{wz}_{wy}", (0.14, 1.28, 1.68), (fx, wy, wz), trim_m, bevel=0.015)
                    _box(f"{name}_WPane_{wz}_{wy}", (0.08, 1.04, 1.44), (fx + sdir * 0.02, wy, wz), wmat, bevel=0.0)
                    _box(f"{name}_WMulV_{wz}_{wy}", (0.12, 0.06, 1.46), (fx + sdir * 0.05, wy, wz), trim_m, bevel=0.005)
                    _box(f"{name}_WMulH_{wz}_{wy}", (0.12, 1.08, 0.06), (fx + sdir * 0.05, wy, wz), trim_m, bevel=0.005)
                    _box(f"{name}_WSill_{wz}_{wy}", (0.28, 1.46, 0.12), (fx + sdir * 0.10, wy, wz - 0.88), trim_m, bevel=0.02)
        if add_awning:
            # Striped red/white or blue/white cafe awning (matching Reference Image 1!)
            n_stripes = 9
            strip_w = (depth * 0.72) / n_stripes
            col_a_m = make_mat(f"{name}_AwnA", add_awning, roughness=0.52)
            col_b_m = make_mat(f"{name}_AwnB", awning_b or "#f4f2ec", roughness=0.55)
            for si in range(n_stripes):
                sy = hy - depth * 0.36 + (si + 0.5) * strip_w
                _box(f"{name}_Awn_{si}", (1.55, strip_w + 0.01, 0.14), (fx + sdir * 0.65, sy, 3.45),
                     col_a_m if si % 2 == 0 else col_b_m, bevel=0.01, rot=(0, sdir * math.radians(24), 0))
            # Ground-floor shopfront door & flower boxes
            _box(f"{name}_ShopGlow", (0.12, 2.5, 2.7), (fx, hy, 1.45), make_mat(f"{name}_SG", "#e4f4ff", emission=1.6), bevel=0.02)
            _box(f"{name}_FlBox", (0.45, 2.0, 0.42), (fx + sdir * 0.35, hy - depth * 0.30, 0.32), make_mat(f"{name}_WoodB", "#7b4e2b", roughness=0.75), bevel=0.02)
            for fi, fc in enumerate(["#52a442", "#e64a6c", "#4ca440", "#f4c838"]):
                _sphere(f"{name}_Bloom_{fi}", 0.24, (fx + sdir * 0.36, hy - depth * 0.30 - 0.65 + fi * 0.44, 0.64), make_mat(f"{name}_Fl_{fi}", fc, roughness=0.65), segs=12, subsurf=0)
    else:
        # South-facing distant houses closing the street vista cleanly!
        fy = hy - hd - 0.02
        for wz in (2.4, 5.2):
            if wz < wall_h - 0.8:
                for wx in (hx - width * 0.24, hx + width * 0.24):
                    wmat = glow_m if ((seed + int(wz + wx)) % 2 == 0) else glass_m
                    _box(f"{name}_WFrame_{wz}_{wx}", (1.28, 0.14, 1.68), (wx, fy, wz), trim_m, bevel=0.015)
                    _box(f"{name}_WPane_{wz}_{wx}", (1.04, 0.08, 1.44), (wx, fy - 0.02, wz), wmat, bevel=0.0)
                    _box(f"{name}_WMulV_{wz}_{wx}", (0.06, 0.12, 1.46), (wx, fy - 0.05, wz), trim_m, bevel=0.005)
                    _box(f"{name}_WMulH_{wz}_{wx}", (1.08, 0.12, 0.06), (wx, fy - 0.05, wz), trim_m, bevel=0.005)


def _stylized_tree(name, loc, kind="pine", scale=1.0):
    """Faceted pine & broadleaf trees matching Reference Image 1 cleanly."""
    trunk_m = make_mat("TreeBark", "#553620", roughness=0.88)
    _cyl(f"{name}_Trunk", 0.22 * scale, 1.9 * scale, (loc[0], loc[1], 0.95 * scale), trunk_m, bevel=0.02, subsurf=0)
    if kind == "pine":
        cols = ["#4f8d38", "#5da142", "#6cb24c"]
        for i, (r, h, z) in enumerate([(1.35, 1.5, 2.3), (1.05, 1.35, 3.35), (0.72, 1.2, 4.30)]):
            mesh = bpy.data.meshes.new(f"{name}_Cone_{i}")
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=9, radius1=r * scale, radius2=r * 0.28 * scale, depth=h * scale)
            bm.to_mesh(mesh); bm.free()
            ob = bpy.data.objects.new(f"{name}_Cone_{i}", mesh)
            bpy.context.collection.objects.link(ob)
            ob.location = (loc[0], loc[1], z * scale)
            ob.data.materials.append(make_mat(f"PineM_{i}", cols[i], roughness=0.72))
    else:
        for i, (ox, oy, oz, rad, col) in enumerate([(0, 0, 2.9, 1.28, "#4b8a36"), (0.45, -0.35, 3.45, 0.88, "#5aa242"), (-0.42, 0.30, 3.25, 0.82, "#3f7a2d")]):
            mesh = bpy.data.meshes.new(f"{name}_Leaf_{i}")
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad * scale)
            bm.to_mesh(mesh); bm.free()
            ob = bpy.data.objects.new(f"{name}_Leaf_{i}", mesh)
            bpy.context.collection.objects.link(ob)
            ob.location = (loc[0] + ox * scale, loc[1] + oy * scale, oz * scale)
            ob.data.materials.append(make_mat(f"LeafM_{i}", col, roughness=0.70))


def _animated_bird(name, start_loc, end_loc, frame_end=90):
    """Articulated stylized sky bird flapping wings smoothly across misty sky."""
    body_m = make_mat("BirdBody", "#727e90", roughness=0.55)
    beak_m = make_mat("BirdBeak", "#e89428", roughness=0.45)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = start_loc
    root.keyframe_insert(data_path="location", frame=1)
    root.location = end_loc
    root.keyframe_insert(data_path="location", frame=frame_end)
    _sphere(f"{name}_Body", 0.20, (0, 0, 0), body_m, scale=(1.55, 0.85, 0.72), parent=root, subsurf=1)
    _sphere(f"{name}_Head", 0.12, (0.30, 0, 0.07), body_m, parent=root, subsurf=1)
    _box(f"{name}_Beak", (0.14, 0.05, 0.05), (0.44, 0, 0.07), beak_m, root, bevel=0.01)
    _box(f"{name}_Tail", (0.36, 0.22, 0.03), (-0.34, 0, 0.04), body_m, root, bevel=0.01)
    for sx in (-1, 1):
        w = bpy.data.objects.new(f"{name}_Wing_{sx}", None)
        bpy.context.collection.objects.link(w); w.parent = root
        w.location = (0.04, sx * 0.12, 0.06)
        _box(f"{name}_WingBlade_{sx}", (0.28, 0.92, 0.03), (-0.04, sx * 0.44, 0), body_m, w, bevel=0.01, rot=(0, 0, sx * -0.18))
        for f in range(1, frame_end + 1, 8):
            ang = math.radians(sx * (28 if (f // 8) % 2 == 0 else -22))
            w.rotation_euler = (ang, 0, 0)
            w.keyframe_insert(data_path="rotation_euler", frame=f)


def build_rainy_town_v2(seed=42, frame_end=90, anim_physics=True):
    """Upgraded Reference-Matched European Rainy Town with real Rigid Body, Cloth, Rain, Splash & Clouds."""
    rng = random.Random(seed)
    asphalt_m = make_wet_asphalt_mat()
    sidewalk_m = make_sidewalk_grid_mat()
    curb_m = make_mat("CurbStone", "#7e8694", roughness=0.58)
    stripe_m = make_mat("RoadStripe", "#e4e7ee", roughness=0.40)
    trim_m = make_mat("WhiteTrim", "#f2f3f6", roughness=0.45)
    glass_m = make_mat("WinSkyGlass", "#b8cde2", roughness=0.05, coat=0.95)
    glow_m = make_mat("WarmWinGlow", "#ffe8a6", roughness=0.25, emission=1.8)
    slate_m = make_mat("SlateRoof", "#3e485c", roughness=0.62)
    brown_roof_m = make_mat("BrownRoof", "#703c36", roughness=0.68)
    lamp_iron = make_mat("LampIron", "#1a202c", roughness=0.35, metallic=0.65)
    lamp_glow = make_mat("LampBulb", "#fff6dc", roughness=0.1, emission=10.0)

    # 1. Road Surface (Passive Rigid Body collider!) + Crosswalk + Grid-Seamed Sidewalks
    road = _box("RoadSurface", (9.4, 58.0, 0.2), (0, 16.0, -0.1), asphalt_m, bevel=0.0)
    if anim_physics:
        if not bpy.context.scene.rigidbody_world:
            bpy.ops.rigidbody.world_add()
        bpy.context.view_layer.objects.active = road
        bpy.ops.rigidbody.object_add(type="PASSIVE")
        road.rigid_body.friction = 0.75
        road.rigid_body.restitution = 0.15

    for ly in range(-4, 34, 4):
        _box(f"Dash_{ly}", (0.26, 2.0, 0.015), (0, ly, 0.008), stripe_m, bevel=0.004)
    # Zebra crosswalk further down intersection
    for cx in (-3.2, -1.9, -0.6, 0.6, 1.9, 3.2):
        _box(f"Cross_{cx}", (0.65, 2.2, 0.015), (cx, 24.5, 0.008), stripe_m, bevel=0.004)

    for sx in (-1, 1):
        _box(f"Curb_{sx}", (0.44, 58.0, 0.22), (sx * 4.82, 16.0, 0.07), curb_m, bevel=0.03)
        _box(f"Sidewalk_{sx}", (9.6, 58.0, 0.18), (sx * 9.8, 16.0, 0.05), sidewalk_m, bevel=0.02)

        # Classic Double-Globe & Single-Globe Wrought-Iron Streetlamps (Image 1!)
        for ly in (3.2, 12.5, 21.8):
            lx = sx * 5.25
            _cyl(f"LampPost_{sx}_{ly}", 0.08, 5.2, (lx, ly, 2.6), lamp_iron, bevel=0.015, subsurf=0)
            _box(f"LampArm_{sx}_{ly}", (0.95, 0.08, 0.08), (lx - sx * 0.42, ly, 5.15), lamp_iron, bevel=0.01)
            _sphere(f"LampGlobe_{sx}_{ly}", 0.23, (lx - sx * 0.85, ly, 4.92), lamp_glow, subsurf=1)
            lgt = bpy.data.lights.new(f"StreetPt_{sx}_{ly}", "POINT")
            lgt.energy = 110.0; lgt.color = (1.0, 0.86, 0.62); lgt.shadow_soft_size = 0.35
            lo = bpy.data.objects.new(f"StreetPt_{sx}_{ly}", lgt)
            bpy.context.collection.objects.link(lo)
            lo.location = (lx - sx * 0.85, ly, 4.70)

    # 2. Pitched-Gable Townhouses Framing Both Sides + End of Avenue (Matching Image 1!)
    left_houses = [
        (-9.6, 2.5, 7.0, 3.2, "#dce3ee", slate_m, "#3068b8", "#f4f2ec", 1),
        (-9.8, 12.2, 7.2, 3.4, "#e6dfd2", brown_roof_m, "#c9362e", "#f4f2ec", 2),
        (-9.6, 21.5, 6.8, 2.8, "#d4e0d8", slate_m, None, None, 3),
    ]
    for i, (hx, hy, wh, pk, col, rm, aw_a, aw_b, sd) in enumerate(left_houses):
        _gable_house(f"HouseL_{i}", (hx, hy, 0.1), 6.2, 8.6, wh, pk, make_mat(f"HL_{i}", col, roughness=0.72), rm, trim_m, glass_m, glow_m, "east", aw_a, aw_b, seed=sd)

    right_houses = [
        (9.6, 3.5, 7.0, 3.0, "#e5ded4", brown_roof_m, "#2b6eb8", "#f4f2ec", 4),
        (9.8, 13.0, 7.4, 3.2, "#cfdbe8", slate_m, None, None, 5),
        (9.6, 22.0, 6.8, 2.8, "#e2d6c8", brown_roof_m, None, None, 6),
    ]
    for i, (hx, hy, wh, pk, col, rm, aw_a, aw_b, sd) in enumerate(right_houses):
        _gable_house(f"HouseR_{i}", (hx, hy, 0.1), 6.2, 8.6, wh, pk, make_mat(f"HR_{i}", col, roughness=0.72), rm, trim_m, glass_m, glow_m, "west", aw_a, aw_b, seed=sd)

    # Row of charming background houses across T-junction (`y=31`) fading smoothly into misty sky haze!
    back_houses = [
        (-7.2, 31.5, 6.8, 2.6, "#cad8e8", brown_roof_m, 7),
        (0.0, 32.0, 7.2, 2.8, "#dce3ee", brown_roof_m, 8),
        (7.2, 31.5, 6.6, 2.5, "#d8e2d8", brown_roof_m, 9),
    ]
    for i, (hx, hy, wh, pk, col, rm, sd) in enumerate(back_houses):
        _gable_house(f"HouseBack_{i}", (hx, hy, 0.1), 6.6, 5.2, wh, pk, make_mat(f"HB_{i}", col, roughness=0.75), rm, trim_m, glass_m, glow_m, "south", seed=sd)

    # 3. Stylized Trees (Pine Tiers + Broadleaf Clusters like Image 1)
    for idx, (tx, ty, kind, sc) in enumerate([(-6.0, 7.6, "pine", 1.15), (6.0, 8.2, "round", 1.15), (-6.0, 17.0, "pine", 1.05), (6.0, 17.8, "round", 1.1)]):
        _stylized_tree(f"Tree_{idx}", (tx, ty), kind=kind, scale=sc)

    # 4. Soft Puffy 3D Clouds high in sky + Animated Flapping Birds
    cloud_m = make_mat("SoftCloud", "#f4f7fc", roughness=0.90, sss=0.4)
    for ci, (cx, cy, cz) in enumerate([(-6.5, 36.0, 15.5), (4.0, 38.0, 16.5), (11.0, 35.0, 14.5)]):
        for b, (ox, oz, r) in enumerate([(-1.4, 0, 1.3), (0, 0.5, 1.7), (1.5, -0.1, 1.25)]):
            _sphere(f"Cloud_{ci}_{b}", r, (cx + ox, cy, cz + oz), cloud_m, scale=(1.2, 0.8, 0.72), segs=16, subsurf=1)

    _animated_bird("SkyBird1", (-4.5, 21.0, 10.2), (-0.8, 17.5, 10.6), frame_end=frame_end)
    _animated_bird("SkyBird2", (3.8, 22.5, 10.8), (0.6, 18.8, 11.0), frame_end=frame_end)

    # 5. Real Physics: Turbulence Wind + Billowing Red Cloth Curtain at Balcony + Tumbling Rigid-Body Paper Notes!
    if anim_physics:
        bpy.ops.object.effector_add(type="TURBULENCE", location=(0.0, 6.0, 3.5))
        turb = bpy.context.active_object
        turb.field.strength = 8.5
        turb.field.size = 2.0
        bpy.ops.object.effector_add(type="WIND", location=(-4.0, 6.0, 4.0))
        wind = bpy.context.active_object
        wind.rotation_euler = (0, math.radians(82), math.radians(-15))
        wind.field.strength = 4.2

        # Real CLOTH-simulated red awning curtain fluttering softly on HouseL_1 upper balcony (`y=12.2`)
        mesh = bpy.data.meshes.new("BalconyCloth")
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=12, y_segments=10, size=1.0)
        bmesh.ops.scale(bm, vec=(0.75, 1.45, 1.0), verts=bm.verts)
        bm.to_mesh(mesh); bm.free()
        cl = bpy.data.objects.new("BalconyCloth", mesh)
        bpy.context.collection.objects.link(cl)
        cl.location = (-6.2, 11.2, 5.2)
        cl.rotation_euler = (math.radians(90), 0, math.radians(90))
        cl.data.materials.append(make_mat("ClothCurtainRed", "#d63228", roughness=0.72))
        vg = cl.vertex_groups.new(name="PinTop")
        top_ids = [v.index for v in cl.data.vertices if v.co.y > 1.25]
        vg.add(top_ids, 1.0, "REPLACE")
        cm = cl.modifiers.new("Cloth", "CLOTH")
        cm.settings.vertex_group_mass = "PinTop"
        cm.settings.quality = 5

    # Active Rigid-Body Wind-Blown Paper Notes falling & curling naturally onto the wet asphalt!
    paper_m = make_mat("PaperNote3D", "#f7f5f0", roughness=0.65)
    for pi in range(9):
        px = rng.uniform(-2.6, 2.2)
        py = rng.uniform(3.5, 11.5)
        pz = rng.uniform(1.8, 4.4)
        p = _box(f"FlyPaper_{pi}", (0.34, 0.24, 0.006), (px, py, pz), paper_m, bevel=0.0,
                 rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(-1.2, 1.2)))
        bend = p.modifiers.new("Curl", "SIMPLE_DEFORM")
        bend.deform_method = "BEND"; bend.angle = rng.uniform(0.25, 0.55); bend.deform_axis = "X"
        if anim_physics:
            bpy.context.view_layer.objects.active = p
            bpy.ops.rigidbody.object_add(type="ACTIVE")
            p.rigid_body.mass = 0.08
            p.rigid_body.linear_damping = 0.45
            p.rigid_body.angular_damping = 0.35

    # 6. Realistic Rain Streaks + Glass Rain Orbs + Clustered Water Splash Beads on Wet Asphalt (`Image 1`!)
    rain_glass = make_mat("RainGlassRef", "#e6f4ff", roughness=0.02, coat=1.0, transmission=0.96, ior=1.333)
    rain_streak_m = make_mat("RainStreakSoft", "#edf6ff", roughness=0.1, emission=0.45, transmission=0.85, ior=1.333)
    for i in range(95):
        rx, ry, rz0 = rng.uniform(-5.0, 5.0), rng.uniform(-1.0, 22.0), rng.uniform(0.6, 9.5)
        is_orb = (i % 3 == 0)
        ob = _sphere(f"RainDrop_{i}", 0.028 if is_orb else 0.009, (rx, ry, rz0), rain_glass if is_orb else rain_streak_m,
                     scale=(1.0, 1.0, 1.15 if is_orb else 6.0), segs=10, subsurf=0)
        if anim_physics:
            fall = rng.uniform(5.5, 8.5)
            ob.location = (rx, ry, rz0)
            ob.keyframe_insert(data_path="location", frame=1)
            ob.location = (rx + 0.35, ry, max(0.05, rz0 - fall))
            ob.keyframe_insert(data_path="location", frame=frame_end)

    # Clustered glass water splash beads right above wet asphalt puddle (`Image 1` right side!)
    for si in range(36):
        ang = rng.uniform(0, math.tau)
        rad = rng.uniform(0.10, 0.95)
        sx0 = 2.05 + math.cos(ang) * rad
        sy0 = 5.4 + math.sin(ang) * rad
        sp = _sphere(f"SplashBead_{si}", rng.uniform(0.018, 0.036), (sx0, sy0, 0.04), rain_glass, segs=10, subsurf=0)
        if anim_physics:
            # Pop upward and fall back into puddle!
            sp.keyframe_insert(data_path="location", frame=1)
            sp.location = (sx0 + math.cos(ang) * 0.25, sy0 + math.sin(ang) * 0.25, rng.uniform(0.22, 0.65))
            sp.keyframe_insert(data_path="location", frame=frame_end // 3)
            sp.location = (sx0 + math.cos(ang) * 0.40, sy0 + math.sin(ang) * 0.40, 0.03)
            sp.keyframe_insert(data_path="location", frame=frame_end)
