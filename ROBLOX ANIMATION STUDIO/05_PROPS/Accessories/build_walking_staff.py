"""Builds reusable Village Elder Wooden Walking Staff prop in Blender 5.3+ Cycles (`05_PROPS/Accessories/walking_staff.blend`).
Features carved gnarled bark wood grain, scrolled spiral crook top, wrapped cream cloth grip band, and hanging cord bead charm.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

MC_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
PROP_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/05_PROPS/Accessories"
if MC_DIR not in sys.path:
    sys.path.insert(0, MC_DIR)

from build_main_char import _hex, mat_solid, mat_cotton_weave, _smooth, _box, _cyl, _sphere


def mat_carved_wood(name="StaffWood", col_dark="#482e1e", col_light="#704b32"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.76
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (4.0, 4.0, 0.8)
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "RINGS"; wave.rings_direction = "Z"
    wave.inputs["Scale"].default_value = 6.5; wave.inputs["Distortion"].default_value = 6.0; wave.inputs["Detail"].default_value = 4.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25; ramp.color_ramp.elements[0].color = _hex(col_dark)
    ramp.color_ramp.elements[1].position = 0.78; ramp.color_ramp.elements[1].color = _hex(col_light)
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def build_walking_staff(name="WalkingStaff", loc=(0, 0, 0)):
    wood_m = mat_carved_wood()
    wrap_m = mat_cotton_weave("StaffCloth", "#dfd3be", "#c4b49c", bump_str=0.14)
    cord_m = mat_solid("StaffCord", "#583f2e", roughness=0.7)
    bead_m = mat_solid("StaffBead", "#966e4e", roughness=0.45)

    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root); root.location = loc

    # Slightly gnarled main shaft + scrolled spiral crook curve (`total height ~1.95m fitting R15 grip!`)
    cd = bpy.data.curves.new(name + "_ShaftC", type="CURVE")
    cd.dimensions = "3D"; cd.bevel_resolution = 8; cd.resolution_u = 16; cd.use_fill_caps = True
    sp = cd.splines.new("NURBS")
    pts = [
        (0.0,  0.0, 0.00, 0.042),
        (0.02, 0.0, 0.45, 0.048),
        (-0.02, 0.0, 0.95, 0.052),
        (0.01, 0.0, 1.45, 0.056),
        (-0.08, 0.0, 1.72, 0.062),
        (-0.20, 0.0, 1.92, 0.058),
        (-0.06, 0.0, 2.08, 0.052),
        (0.14,  0.0, 2.06, 0.046),
        (0.22,  0.0, 1.90, 0.040),
        (0.14,  0.0, 1.77, 0.034),
        (0.04,  0.0, 1.82, 0.028),
        (0.06,  0.0, 1.90, 0.022),
    ]
    sp.points.add(len(pts) - 1)
    for i, (x, y, z, r) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0); sp.points[i].radius = r
    sp.use_endpoint_u = True
    cd.bevel_depth = 1.0  # driven cleanly per-point radius!
    staff = bpy.data.objects.new(name + "_Wood", cd)
    bpy.context.collection.objects.link(staff); staff.data.materials.append(wood_m); staff.parent = root

    # Wrapped Cream-Tan Cloth Grip Bands around upper shaft (`z = 1.25..1.48`)
    for wi in range(5):
        wz = 1.28 + wi * 0.046
        bpy.ops.mesh.primitive_torus_add(major_radius=0.062, minor_radius=0.024, major_segments=24, minor_segments=10, location=(0.005, 0, wz))
        wr = bpy.context.active_object; wr.name = f"{name}_GripWrap_{wi}"
        wr.rotation_euler = (math.radians(8 * (-1 if wi % 2 else 1)), 0, 0)
        wr.data.materials.append(wrap_m); _smooth(wr, subsurf=1); wr.parent = root

    # Hanging Leather Cord + Wooden Bead Charm under the Spiral Tip!
    _cyl(f"{name}_Cord", 0.004, 0.004, 0.22, (0.14, 0, 1.66), cord_m, root, subsurf=0)
    _sphere(f"{name}_CharmBead", 0.022, (0.14, 0, 1.54), bead_m, parent=root, subsurf=0)
    return root


def render_prop():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = 40; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1200; scene.render.resolution_y = 900
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("PropW"); scene.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = _hex("#23252e"); bg.inputs["Strength"].default_value = 0.65

    key = bpy.data.lights.new("Key", "AREA"); key.energy = 420; key.size = 4.0
    ko = bpy.data.objects.new("Key", key); bpy.context.collection.objects.link(ko)
    ko.location = (-2.8, -4.5, 3.2); ko.rotation_euler = (Vector((0, 0, 1.0)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    rim = bpy.data.lights.new("Rim", "AREA"); rim.energy = 280; rim.size = 3.5
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (2.2, 3.5, 2.8); ro.rotation_euler = (Vector((0, 0, 1.0)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    _box("Floor", (12, 8, 0.2), (0, 0, -0.1), mat_solid("BgF", "#23252e", roughness=0.75), bevel=0)
    build_walking_staff("WalkingStaff_Front", loc=(-0.55, 0, 0))
    st2 = build_walking_staff("WalkingStaff_Side", loc=(0.55, 0, 0))
    st2.rotation_euler = (0, 0, math.radians(-55))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PROP_DIR, "walking_staff_turnaround.blend"))

    cam_d = bpy.data.cameras.new("Cam"); cam_d.lens = 46
    cam = bpy.data.objects.new("Cam", cam_d); bpy.context.collection.objects.link(cam); scene.camera = cam
    cam.location = (0, -4.2, 1.15); cam.rotation_euler = (Vector((0, 0, 1.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(PROP_DIR, "walking_staff_turnaround.png")
    bpy.ops.render.render(write_still=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_walking_staff("WalkingStaff", loc=(0, 0, 0))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PROP_DIR, "walking_staff.blend"))
    print("FINISHED: walking_staff")


if __name__ == "__main__":
    render_prop()
