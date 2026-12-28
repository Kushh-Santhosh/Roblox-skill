"""Validates upgraded European Rainy Town surroundings, reflections, atmospheric mist, physics, and zoom-in/zoom-out camera."""
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from studio.char_r15 import build_character, make_mat
from studio.sets_town import build_rainy_town_v2, _hex


def setup_cycles_and_mist(samples=36):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 720
    scene.render.resolution_y = 1280
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    # Cool overcast rainy sky
    world = bpy.data.worlds.new("RainSky")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(26)
    sky.sun_rotation = math.radians(40)
    sky.air_density = 1.6
    bg.inputs["Strength"].default_value = 0.28
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Soft directional sunlight matching soft rain illumination
    sun = bpy.data.lights.new("RainSun", "SUN")
    sun.energy = 2.0
    sun.color = (0.88, 0.93, 1.0)
    sun.angle = math.radians(8.0)  # very soft overcast shadows!
    so = bpy.data.objects.new("RainSun", sun)
    bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(58), 0, math.radians(48))

    # Enable Mist Pass + Compositor Mist Haze + Fog Glow (matching Image 1 misty depth + lamp halos!)
    bpy.context.view_layer.use_pass_mist = True
    world.mist_settings.use_mist = True
    world.mist_settings.start = 10.0
    world.mist_settings.depth = 38.0
    world.mist_settings.falloff = "QUADRATIC"

    ng = bpy.data.node_groups.new("TownComp", "CompositorNodeTree")
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers")
    out_n = ng.nodes.new("NodeGroupOutput")

    # Mix distant objects slightly toward cool misty blue `#b8c7dc`
    mist_mul = ng.nodes.new("ShaderNodeMath")
    mist_mul.operation = "MULTIPLY"
    mist_mul.inputs[1].default_value = 0.58  # gentle translucent rain haze

    mix_mist = ng.nodes.new("ShaderNodeMix")
    mix_mist.data_type = "RGBA"
    mix_mist.inputs["B"].default_value = _hex("#b8c8dc")

    glare = ng.nodes.new("CompositorNodeGlare")
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Threshold"].default_value = 0.95
    glare.inputs["Strength"].default_value = 0.35
    glare.inputs["Size"].default_value = 7

    ng.links.new(rl.outputs["Mist"], mist_mul.inputs[0])
    ng.links.new(mist_mul.outputs["Value"], mix_mist.inputs["Factor"])
    ng.links.new(rl.outputs["Image"], mix_mist.inputs["A"])
    ng.links.new(mix_mist.outputs["Result"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], out_n.inputs[0])
    scene.compositing_node_group = ng
    scene.use_nodes = True


def animate_zoom_camera(cam, keys):
    """Smooth camera zoom-in & zoom-out track (`[(frame, pos, target, lens), ...]`)."""
    tgt = bpy.data.objects.new("CamTarget", None)
    bpy.context.collection.objects.link(tgt)
    con = cam.constraints.new("TRACK_TO")
    con.target = tgt
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"
    for f, p, t, l in keys:
        cam.location = p
        cam.keyframe_insert(data_path="location", frame=f)
        cam.data.lens = l
        cam.data.keyframe_insert(data_path="lens", frame=f)
        tgt.location = t
        tgt.keyframe_insert(data_path="location", frame=f)


def build_town_test(render_mode="stills"):
    samples = 42 if render_mode == "stills" else 22
    setup_cycles_and_mist(samples=samples)
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 90

    build_rainy_town_v2(seed=77, frame_end=90, anim_physics=True)

    # Stand-in silhouettes (awaiting user's upcoming 2D character sketch!)
    build_character("HeroStandIn", preset="milo_orange", loc=(-1.25, 2.2, 0.0), yaw_deg=14, pose="idle", expression="open")
    build_character("JumperKid", preset="milo_green", loc=(1.95, 5.4, 0.62), yaw_deg=-18, pose="wave_reach", expression="open")
    build_character("GirlBack", preset="town_girl", loc=(-0.4, 7.8, 0.0), yaw_deg=12, pose="idle", expression="open")

    cam_data = bpy.data.cameras.new("TownZoomCam")
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 5.4
    cam_data.dof.aperture_fstop = 4.5
    cam = bpy.data.objects.new("TownZoomCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    # Smooth Zoom-IN -> Hold -> Dramatic Zoom-OUT revealing full misty European wet-puddle town!
    animate_zoom_camera(cam, [
        (1,  (-0.55, -0.35, 1.85), (-1.20, 2.2, 1.70), 54),   # tight hero close-up
        (25, (-0.50, -0.15, 1.88), (-1.18, 2.2, 1.68), 58),   # push in slightly
        (58, (0.35, -3.60, 2.35),  (0.0, 9.5, 2.25),   33),   # sweeping zoom-OUT wide town!
        (90, (0.20, -2.10, 2.15),  (0.0, 7.2, 2.05),   38),   # gentle zoom-IN over wet puddles
    ])

    if render_mode == "stills":
        # Render closeup (frame 15 -> baked physics!), mid-wide zoom-out (frame 58)
        scene.frame_set(18)
        scene.render.filepath = os.path.join(ROOT, "out", "town_v2_closeup.png")
        bpy.ops.render.render(write_still=True)

        scene.frame_set(58)
        scene.render.filepath = os.path.join(ROOT, "out", "town_v2_wide.png")
        bpy.ops.render.render(write_still=True)
    else:
        # Bake Rigid Body + Cloth physics before rendering sequence cleanly!
        bpy.ops.ptcache.bake_all(bake=True)
        fdir = os.path.join(ROOT, "out", "town_frames")
        os.makedirs(fdir, exist_ok=True)
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 95
        scene.render.filepath = os.path.join(fdir, "frame_")
        bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    mode = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "stills"
    build_town_test(mode)
    print("DONE town env render:", mode)
