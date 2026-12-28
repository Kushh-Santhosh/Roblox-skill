"""Renders two Blender Cycles Metal GPU validation stills: articulated hero crying closeup + realistic wet rainy town."""
import math
import os
import sys
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from studio.char_r15 import build_character, make_mat, _box
from studio.sets_town import build_rainy_town


def reset_scene():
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
    scene.render.resolution_x = 720
    scene.render.resolution_y = 1280
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"


def setup_world_sky(mood="rain"):
    world = bpy.data.worlds.new("SkyWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(22 if mood == "rain" else 34)
    sky.sun_rotation = math.radians(38)
    sky.air_density = 1.4
    bg.inputs["Strength"].default_value = 0.22 if mood == "rain" else 0.34
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_key_sun(energy=3.2, elev=32, azim=42, warm=(1.0, 0.94, 0.86)):
    sun = bpy.data.lights.new("KeySun", "SUN")
    sun.energy = energy
    sun.color = warm
    sun.angle = math.radians(4.5)  # soft movie shadows
    so = bpy.data.objects.new("KeySun", sun)
    bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - elev), 0, math.radians(azim))


def aim_camera(name, pos, target, lens=42, dof_dist=None, fstop=2.8):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    if dof_dist:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = dof_dist
        cam_data.dof.aperture_fstop = fstop
    cam = bpy.data.objects.new(name, cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = pos
    direction = Vector(target) - Vector(pos)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    return cam


def render_hero_crying(out_path):
    reset_scene()
    setup_world_sky("studio")
    add_key_sun(energy=3.8, elev=36, azim=-38, warm=(1.0, 0.95, 0.90))
    # Soft cool rim area light behind shoulders + warm bounce fill
    rim = bpy.data.lights.new("Rim", "AREA")
    rim.energy = 140.0; rim.size = 2.2; rim.color = (0.72, 0.86, 1.0)
    ro = bpy.data.objects.new("Rim", rim); bpy.context.collection.objects.link(ro)
    ro.location = (1.6, 2.2, 2.6)
    ro.rotation_euler = (Vector((0, 0, 1.9)) - ro.location).to_track_quat("-Z", "Y").to_euler()

    # Moody soft background backdrop
    _box("BgWall", (14, 1, 12), (0, 5.5, 3.0), make_mat("BgStudio", "#3d546e", roughness=0.85), bevel=0)
    _box("Floor", (14, 14, 0.2), (0, 0, -0.1), make_mat("FloorM", "#2e3c4d", roughness=0.6), bevel=0)

    build_character("Milo", preset="milo", loc=(0, 0, 0), yaw_deg=10, pose="crying_clench", expression="crying", crying=True)
    aim_camera("HeroCam", pos=(0.42, -2.85, 2.15), target=(0.0, -0.15, 1.98), lens=44, dof_dist=2.70, fstop=3.2)
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def render_town_physics(out_path):
    reset_scene()
    setup_world_sky("rain")
    add_key_sun(energy=2.2, elev=28, azim=52, warm=(0.86, 0.92, 1.0))
    build_rainy_town(seed=42, add_wind_cloth=True)

    # Bake 14 frames of physics cloth/wind so banner visibly ripples in test still!
    for f in range(1, 15):
        bpy.context.scene.frame_set(f)

    # Persistent Hero Milo + Extra Town Characters
    build_character("Milo", preset="milo", loc=(-0.75, 1.4, 0.0), yaw_deg=18, pose="crying_up", expression="crying", crying=True)
    build_character("KidGreen", preset="town_kid", loc=(2.1, 4.8, 0.0), yaw_deg=-22, pose="hold_umbrella", expression="happy")
    build_character("GirlRed", preset="town_girl", loc=(-2.2, 6.2, 0.0), yaw_deg=24, pose="wave_reach", expression="happy")
    build_character("Grandpa", preset="grandpa", loc=(1.4, 9.5, 0.0), yaw_deg=-10, pose="sprint", expression="worried")

    aim_camera("TownCam", pos=(0.55, -3.4, 2.25), target=(-0.2, 4.5, 2.15), lens=34, dof_dist=5.0, fstop=4.0)
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    render_hero_crying(os.path.join(ROOT, "out", "test_hero_crying.png"))
    render_town_physics(os.path.join(ROOT, "out", "test_town_physics.png"))
    print("DONE Blender test renders!")
