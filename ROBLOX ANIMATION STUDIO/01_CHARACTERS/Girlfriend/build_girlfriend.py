"""Builds Girlfriend character in Blender 5.3+ matching sketch_girlfriend.jpg exactly:
- Boxy beveled Roblox proportions with fair peach matte skin (#f1c4a6) & exposed shoulders/knees
- Long cascading wavy espresso hair (#4c3222) with parted bangs + large cream back silk bow (#f3ebd9)
- Glossy violet-purple gradient anime eyes (#9652e8) with outer lashes + sweet smile
- Purple ribbed knit top (#6e5284) + silver chain with 5-petal white & yellow daisy pendant
- Cream off-shoulder chunky knit cardigan sleeves (#f1e8d8) + crossbody cream flap satchel bag
- Cream pleated tennis skirt (#f0e8d9) + cream ribbed leg warmers + chunky white platform sneakers
- Saves `girlfriend.blend` & renders Front / Left / Back turnaround + portrait close-up!
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
GF_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Girlfriend"
if MC_DIR not in sys.path:
    sys.path.insert(0, MC_DIR)

from build_main_char import (
    _hex, mat_solid, mat_cyl_rib_knit, mat_cotton_weave,
    _smooth, _box, _cyl, _sphere, _curved_spike
)


def mat_iris_violet(name="GF_IrisViolet"):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.85

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = _hex("#431a7a")
    mid = ramp.color_ramp.elements.new(0.55)
    mid.color = _hex("#8238cc")
    ramp.color_ramp.elements[-1].position = 0.85
    ramp.color_ramp.elements[-1].color = _hex("#c084fc")

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def build_girlfriend(name="Girlfriend", loc=(0, 0, 0), yaw_deg=0.0):
    skin_m = mat_solid("GF_Skin", "#f0c2a4", roughness=0.46, coat=0.04, sss=0.15, spec=0.28)
    hair_m = mat_solid("GF_Hair", "#4b3122", roughness=0.58, coat=0.04, sss=0.05, spec=0.30)
    bow_m = mat_cotton_weave("GF_Bow", "#f5ede0", "#e6dcc8", bump_str=0.04)
    purple_m = mat_cyl_rib_knit("GF_PurpleTop", "#6d5082", "#553d68", rib_count=32.0, bump_str=0.20)
    card_m = mat_cyl_rib_knit("GF_Cardigan", "#f3ebd9", "#ded3be", rib_count=24.0, bump_str=0.24)
    skirt_m = mat_cotton_weave("GF_Skirt", "#f2eadb", "#e3d9c6", bump_str=0.05)
    bag_m = mat_solid("GF_Bag", "#efe6d6", roughness=0.55, spec=0.30)
    warm_m = mat_cyl_rib_knit("GF_LegWarmers", "#f2e9d8", "#dcd0bc", rib_count=22.0, bump_str=0.26)
    shoe_m = mat_solid("GF_Shoes", "#f4f4f6", roughness=0.40, coat=0.12, spec=0.38)
    sole_m = mat_solid("GF_Sole", "#e5e6ea", roughness=0.56)
    silver_m = mat_solid("GF_Silver", "#d8dce4", roughness=0.22, coat=0.6, spec=0.8)
    silver_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.85

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, math.radians(yaw_deg))

    pelvis = bpy.data.objects.new(f"{name}_Pelvis", None)
    bpy.context.collection.objects.link(pelvis); pelvis.parent = root
    pelvis.location = (0, 0, 0.94)

    torso_j = bpy.data.objects.new(f"{name}_TorsoJ", None)
    bpy.context.collection.objects.link(torso_j); torso_j.parent = pelvis
    torso_j.location = (0, 0, 0.04)

    # Exposed Bare Peach Upper Neck/Collarbone + Purple Ribbed Tank Top + Cozy Cardigan Back/Side Wrap!
    _box(f"{name}_BareChestTop", (0.86, 0.46, 0.22), (0, 0, 0.84), skin_m, torso_j, bevel=0.05)
    _box(f"{name}_PurpleTop", (0.90, 0.49, 0.72), (0, 0, 0.39), purple_m, torso_j, bevel=0.055)
    # Cardigan torso sides & back wrapping below shoulders (matching Back/Left views!)
    _box(f"{name}_CardiganBack", (0.96, 0.22, 0.62), (0, 0.17, 0.35), card_m, torso_j, bevel=0.055)
    for sx in (-1, 1):
        _box(f"{name}_CardSide_{sx}", (0.20, 0.52, 0.62), (sx * 0.40, 0.01, 0.35), card_m, torso_j, bevel=0.05)

    # Silver Chain Necklace & 5-Petal White Daisy Charm (Center Chest)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.20, minor_radius=0.010, major_segments=32, minor_segments=10, location=(0, -0.06, 0.82))
    chain = bpy.context.active_object; chain.name = f"{name}_NeckChain"
    chain.rotation_euler = (math.radians(38), 0, 0)
    chain.data.materials.append(silver_m); chain.parent = torso_j
    # 5-petal white daisy + yellow dot
    daisy_y, daisy_z = -0.255, 0.67
    _sphere(f"{name}_DaisyCore", 0.018, (0, daisy_y - 0.008, daisy_z), mat_solid("GF_DaisyY", "#f5c838"), parent=torso_j, subsurf=0)
    for pi in range(5):
        ang = pi * (math.tau / 5.0)
        _sphere(f"{name}_DaisyPet_{pi}", 0.018, (math.sin(ang) * 0.028, daisy_y, daisy_z + math.cos(ang) * 0.028), shoe_m, scale=(1, 0.55, 1), parent=torso_j, subsurf=0)

    # Crossbody Cream Strap connecting cleanly from viewer-right shoulder (+X) down to satchel on viewer-left hip (-X)!
    _box(f"{name}_BagStrapFront", (0.065, 0.04, 1.08), (-0.01, -0.258, 0.44), bag_m, torso_j, bevel=0.015, rot=(0, math.radians(42), 0))
    _box(f"{name}_BagStrapBack", (0.065, 0.04, 1.08), (-0.01, 0.275, 0.44), bag_m, torso_j, bevel=0.015, rot=(0, math.radians(42), 0))
    _box(f"{name}_BagStrapTop", (0.075, 0.56, 0.04), (0.31, 0.01, 0.85), bag_m, torso_j, bevel=0.015)
    _box(f"{name}_SatchelBody", (0.34, 0.16, 0.34), (-0.42, -0.25, 0.02), bag_m, torso_j, bevel=0.045, rot=(0, 0, math.radians(10)))
    _box(f"{name}_SatchelFlap", (0.35, 0.08, 0.18), (-0.42, -0.31, 0.08), bag_m, torso_j, bevel=0.03, rot=(0, 0, math.radians(10)))
    _box(f"{name}_SatchelTab", (0.07, 0.05, 0.10), (-0.42, -0.34, -0.02), bag_m, torso_j, bevel=0.015, rot=(0, 0, math.radians(10)))

    # Neck + Head (Beveled Toy-Block Silhouette)
    neck_j = bpy.data.objects.new(f"{name}_HeadJ", None)
    bpy.context.collection.objects.link(neck_j); neck_j.parent = torso_j
    neck_j.location = (0, 0, 0.96)
    _cyl(f"{name}_Neck", 0.15, 0.15, 0.14, (0, 0, 0.04), skin_m, neck_j, bevel=0.02)
    _cyl(f"{name}_Head", 0.345, 0.345, 0.61, (0, 0, 0.39), skin_m, neck_j, segs=56, bevel=0.11, subsurf=1)

    # ---- Long Cascading Wavy Espresso Hair + Curtain Bangs + Large Back Cream Bow! ----
    _sphere(f"{name}_HairDome", 0.375, (0, 0.02, 0.54), hair_m, scale=(1.04, 1.06, 0.72), parent=neck_j, subsurf=2)
    _sphere(f"{name}_HairBackBase", 0.36, (0, 0.12, 0.43), hair_m, scale=(1.04, 0.88, 0.85), parent=neck_j, subsurf=2)
    # Continuous solid cascading wavy hair cape behind shoulders/back (zero gaps!)
    _box(f"{name}_BackHairWall", (0.76, 0.18, 0.92), (0, 0.29, -0.06), hair_m, neck_j, bevel=0.08, subsurf=1, rot=(0.12, 0, 0))

    wavy_locks = [
        # Soft lush center-parted curtain bangs
        [(-0.02, -0.31, 0.62, 0.105), (-0.17, -0.35, 0.54, 0.098), (-0.30, -0.27, 0.41, 0.085), (-0.35, -0.17, 0.27, 0.045)],
        [(0.02, -0.31, 0.62, 0.105), (0.17, -0.35, 0.54, 0.098), (0.30, -0.27, 0.41, 0.085), (0.35, -0.17, 0.27, 0.045)],
        [(-0.04, -0.33, 0.59, 0.055), (-0.08, -0.37, 0.47, 0.045), (-0.11, -0.37, 0.37, 0.018)],
        [(0.04, -0.33, 0.59, 0.055), (0.08, -0.37, 0.47, 0.045), (0.11, -0.37, 0.37, 0.018)],
        # Long wavy S-curve tresses draping forward over shoulders (`FRONT` & `LEFT`)
        [(-0.31, -0.14, 0.48, 0.102), (-0.38, -0.14, 0.25, 0.108), (-0.36, -0.22, 0.00, 0.098), (-0.42, -0.16, -0.28, 0.075), (-0.38, -0.20, -0.45, 0.025)],
        [(0.31, -0.14, 0.48, 0.102), (0.38, -0.14, 0.25, 0.108), (0.36, -0.22, 0.00, 0.098), (0.42, -0.16, -0.28, 0.075), (0.38, -0.20, -0.45, 0.025)],
        # Broad overlapping sculpted wave ridges across back cape (`BACK` & `LEFT`)
        [(-0.30, 0.22, 0.44, 0.125), (-0.36, 0.34, 0.16, 0.130), (-0.34, 0.28, -0.16, 0.125), (-0.38, 0.35, -0.48, 0.095), (-0.34, 0.30, -0.66, 0.030)],
        [(-0.14, 0.28, 0.46, 0.135), (-0.18, 0.38, 0.18, 0.140), (-0.14, 0.32, -0.16, 0.130), (-0.18, 0.39, -0.50, 0.100), (-0.15, 0.34, -0.70, 0.030)],
        [(0.02, 0.29, 0.46, 0.138), (0.04, 0.39, 0.18, 0.142), (-0.01, 0.33, -0.16, 0.132), (0.03, 0.40, -0.52, 0.105), (0.00, 0.35, -0.72, 0.030)],
        [(0.16, 0.28, 0.46, 0.135), (0.20, 0.38, 0.18, 0.140), (0.16, 0.32, -0.16, 0.130), (0.20, 0.39, -0.50, 0.100), (0.17, 0.34, -0.70, 0.030)],
        [(0.30, 0.22, 0.44, 0.125), (0.36, 0.34, 0.16, 0.130), (0.34, 0.28, -0.16, 0.125), (0.38, 0.35, -0.48, 0.095), (0.34, 0.30, -0.66, 0.030)],
    ]
    for wi, pts in enumerate(wavy_locks):
        _curved_spike(f"{name}_WaveLock_{wi}", pts, hair_m, neck_j)

    # Cream Silk Hair Bow clearly sitting OUTSIDE the back crown (`y = 0.44, z = 0.46`)!
    bow_g = bpy.data.objects.new(f"{name}_Bow", None)
    bpy.context.collection.objects.link(bow_g); bow_g.parent = neck_j
    bow_g.location = (0.0, 0.44, 0.46)
    _sphere(f"{name}_BowKnot", 0.065, (0, 0.02, 0), bow_m, scale=(1.1, 0.75, 1.0), parent=bow_g, subsurf=1)
    for sx in (-1, 1):
        _box(f"{name}_BowLoop_{sx}", (0.21, 0.075, 0.14), (sx * 0.13, 0.01, 0.03), bow_m, bow_g, bevel=0.03, rot=(0, sx * -0.16, sx * 0.16))
        _box(f"{name}_BowTail_{sx}", (0.085, 0.03, 0.38), (sx * 0.11, 0.02, -0.19), bow_m, bow_g, bevel=0.012, rot=(0.12, sx * 0.34, sx * -0.10))

    # ---- Glossy Violet-Purple Anime Eyes + Cute Outer Eyelashes + Sweet U-Smile ----
    white_m = mat_solid("GF_EyeW", "#f6f8fb", roughness=0.05, coat=1.0, spec=0.8)
    pupil_m = mat_solid("GF_Pupil", "#140b1e", roughness=0.03, coat=1.0, spec=0.9)
    iris_m = mat_iris_violet()
    lash_m = mat_solid("GF_Lash", "#24161a", roughness=0.35)
    glint_m = mat_solid("GF_Glint", "#ffffff", roughness=0.05, coat=1.0)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.4

    for sx in (-1, 1):
        ex, ey, ez = sx * 0.128, -0.312, 0.335
        _sphere(f"{name}_Sclera_{sx}", 0.075, (ex, ey, ez), white_m, scale=(0.95, 0.50, 1.08), parent=neck_j)
        _sphere(f"{name}_Iris_{sx}", 0.053, (ex, ey - 0.022, ez), iris_m, scale=(0.94, 0.46, 1.08), parent=neck_j)
        _sphere(f"{name}_Pupil_{sx}", 0.026, (ex, ey - 0.034, ez), pupil_m, scale=(0.92, 0.42, 1.04), parent=neck_j)
        _sphere(f"{name}_GlintBig_{sx}", 0.015, (ex - 0.022, ey - 0.044, ez + 0.022), glint_m, parent=neck_j, subsurf=0)
        _sphere(f"{name}_GlintSm_{sx}", 0.006, (ex + 0.016, ey - 0.042, ez - 0.016), glint_m, parent=neck_j, subsurf=0)
        _box(f"{name}_UpperLash_{sx}", (0.115, 0.028, 0.016), (ex, ey - 0.028, ez + 0.068), lash_m, neck_j, bevel=0.005, rot=(0, sx * 0.10, 0))
        # Cute outer eyelash flick
        _box(f"{name}_LashWing_{sx}", (0.040, 0.024, 0.012), (ex + sx * 0.068, ey - 0.022, ez + 0.056), lash_m, neck_j, bevel=0.004, rot=(0, sx * -0.45, 0))
        # Thin gentle brown arched eyebrow
        _box(f"{name}_Brow_{sx}", (0.115, 0.028, 0.020), (ex, ey - 0.032, ez + 0.108), hair_m, neck_j, bevel=0.007, rot=(0, sx * 0.12, 0))

    mc = bpy.data.curves.new(f"{name}_Mouth", type="CURVE")
    mc.dimensions = "3D"; mc.bevel_depth = 0.008; mc.bevel_resolution = 4
    sp = mc.splines.new("NURBS")
    mpts = [(-0.045, -0.335, 0.215), (0, -0.345, 0.195), (0.045, -0.335, 0.215)]
    sp.points.add(len(mpts) - 1)
    for i, pt in enumerate(mpts):
        sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    sp.use_endpoint_u = True
    mo = bpy.data.objects.new(f"{name}_Mouth", mc)
    bpy.context.collection.objects.link(mo); mo.data.materials.append(lash_m); mo.parent = neck_j

    # ---- Off-Shoulder Exposed Peach Shoulders (beveled boxy R15 silhouette) + Puffy Cardigan Sleeves ----
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        sh = bpy.data.objects.new(f"{name}_Shoulder_{side}", None)
        bpy.context.collection.objects.link(sh); sh.parent = torso_j
        sh.location = (sx * 0.65, 0, 0.80)
        # Boxy beveled bare peach top shoulder cap (`off-shoulder` matching Front/Left/Back sheet!)
        _box(f"{name}_BareShoulder_{side}", (0.35, 0.37, 0.20), (0, 0, -0.02), skin_m, sh, bevel=0.065)
        _box(f"{name}_CardUpperArm_{side}", (0.40, 0.42, 0.34), (sx * 0.03, 0, -0.22), card_m, sh, bevel=0.065)

        elb = bpy.data.objects.new(f"{name}_Elbow_{side}", None)
        bpy.context.collection.objects.link(elb); elb.parent = sh
        elb.location = (sx * 0.03, 0, -0.38)
        _box(f"{name}_CardLowerArm_{side}", (0.41, 0.43, 0.26), (0, 0, -0.12), card_m, elb, bevel=0.065)
        _box(f"{name}_CardCuff_{side}", (0.36, 0.38, 0.11), (0, 0, -0.25), card_m, elb, bevel=0.035)

        hand_j = bpy.data.objects.new(f"{name}_Hand_{side}", None)
        bpy.context.collection.objects.link(hand_j); hand_j.parent = elb
        hand_j.location = (0, 0, -0.33)
        _box(f"{name}_HandBox_{side}", (0.28, 0.30, 0.16), (0, 0, -0.05), skin_m, hand_j, bevel=0.05)

    # ---- Cream Pleated Tennis Skirt Ring (16 Crisp Angled Knife Pleats!) ----
    n_pleats = 16
    for pi in range(n_pleats):
        ang = pi * (math.tau / n_pleats)
        px = math.sin(ang) * 0.42
        py = -math.cos(ang) * 0.26
        _box(f"{name}_Pleat_{pi}", (0.22, 0.12, 0.38), (px, py, 0.84), skirt_m, root, bevel=0.015,
             rot=(math.cos(ang) * -0.26, math.sin(ang) * -0.26, ang))
    # Inner waist core hiding any skirt seam
    _box(f"{name}_SkirtCore", (0.94, 0.52, 0.26), (0, 0, 0.90), skirt_m, root, bevel=0.04)

    # ---- Bare Peach Knees -> Ribbed Cream Knit Leg Warmers -> Chunky White Platform Sneakers ----
    for side in ("L", "R"):
        sx = -1 if side == "R" else 1
        hip = bpy.data.objects.new(f"{name}_Hip_{side}", None)
        bpy.context.collection.objects.link(hip); hip.parent = pelvis
        hip.location = (sx * 0.23, 0, -0.04)
        _box(f"{name}_BareThigh_{side}", (0.37, 0.39, 0.34), (0, 0, -0.18), skin_m, hip, bevel=0.05)

        knee = bpy.data.objects.new(f"{name}_Knee_{side}", None)
        bpy.context.collection.objects.link(knee); knee.parent = hip
        knee.location = (0, 0, -0.35)
        # Flared chunky ribbed knit leg warmers over white platform sneakers
        _box(f"{name}_LegWarmer_{side}", (0.47, 0.49, 0.40), (0, 0, -0.18), warm_m, knee, bevel=0.06)
        _box(f"{name}_ShoeBody_{side}", (0.45, 0.56, 0.14), (0, -0.04, -0.44), shoe_m, knee, bevel=0.055)
        _box(f"{name}_ShoeSole_{side}", (0.48, 0.59, 0.11), (0, -0.04, -0.53), sole_m, knee, bevel=0.035)
        for li in range(2):
            _box(f"{name}_Lace_{side}_{li}", (0.24, 0.05, 0.025), (0, -0.14 - li * 0.08, -0.365), shoe_m, knee, bevel=0.008)

    return root


def render_turnaround():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("StudioW")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = _hex("#8c90ad")
    bg.inputs["Strength"].default_value = 0.65

    sun = bpy.data.lights.new("Key", "AREA")
    sun.energy = 600.0; sun.size = 5.0; sun.color = (1.0, 0.98, 0.95)
    so = bpy.data.objects.new("Key", sun); bpy.context.collection.objects.link(so)
    so.location = (-3.5, -5.5, 4.5)
    so.rotation_euler = (Vector((0, 0, 1.1)) - so.location).to_track_quat("-Z", "Y").to_euler()

    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 320.0; rim.size = 4.0; rim.color = (0.92, 0.90, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (2.5, 4.5, 3.5)
    ro.rotation_euler = (Vector((0, 0, 1.2)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("Floor", (20, 12, 0.2), (0, 0, -0.1), mat_solid("BgFloor", "#9396b2", roughness=0.75), bevel=0)
    _box("BackWall", (20, 0.2, 12), (0, 4.5, 5.5), mat_solid("BgWall", "#989bb8", roughness=0.85), bevel=0)

    build_girlfriend("GF_Front", loc=(-1.85, 0, 0), yaw_deg=0)
    build_girlfriend("GF_Left",  loc=(0.0,   0, 0), yaw_deg=-90)
    build_girlfriend("GF_Back",  loc=(1.85,  0, 0), yaw_deg=180)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GF_DIR, "girlfriend_turnaround.blend"))

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 42
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam)
    cam.location = (0, -7.8, 1.30)
    cam.rotation_euler = (Vector((0, 0, 1.25)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.filepath = os.path.join(GF_DIR, "girlfriend_turnaround.png")
    bpy.ops.render.render(write_still=True)

    scene.render.resolution_x = 900; scene.render.resolution_y = 900
    cam_d.lens = 58
    cam.location = (-1.85, -2.55, 2.12)
    cam.rotation_euler = (Vector((-1.85, 0, 1.98)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(GF_DIR, "girlfriend_closeup.png")
    bpy.ops.render.render(write_still=True)

    # Save standalone `girlfriend.blend` centered at origin
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_girlfriend("Girlfriend", loc=(0, 0, 0), yaw_deg=0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GF_DIR, "girlfriend.blend"))


if __name__ == "__main__":
    render_turnaround()
    print("SAVED girlfriend.blend & girlfriend_turnaround.png!")
