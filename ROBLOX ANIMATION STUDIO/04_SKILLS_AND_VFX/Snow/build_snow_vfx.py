"""Builds reusable layered Snow Particles VFX (`04_SKILLS_AND_VFX/Snow/`) matching `ref_snow_vfx.jpg`:
Far / Mid / Near snow depth layers (`crystal_flake`, `fluffy_chunk`, `wind_streak`, `snow_dust`) w/ translucent AgX glow.
"""
import math
import os
import random
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
SNOW_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/04_SKILLS_AND_VFX/Snow"
for p in (STUDIO_DIR, MC_DIR, SNOW_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, _box, _cyl, _sphere
from vfx_library import setup_vfx_compositor


def mat_snow_flake(name="SnowParticleMat", emission=1.15, alpha=0.82):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em  = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = _hex("#eef6ff"); em.inputs["Strength"].default_value = emission
    tr  = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader"); mix.inputs["Fac"].default_value = alpha
    nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


def _crystal_flake(name, radius, loc, mat, parent, rot=(0, 0, 0)):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.rotation_euler = rot; g.parent = parent
    for ai in range(3):
        _box(f"{name}_Arm_{ai}", (radius * 2.0, radius * 0.22, radius * 0.14), (0, 0, 0), mat, g, bevel=0.002, rot=(0, 0, math.radians(ai * 60)))
    return g


def spawn_snow_vfx(name="SnowVFX", center=(0, 0, 3.0), bounds=(16.0, 14.0, 6.5),
                   intensity="moderate", wind_x=0.4, seed=404, parent=None, animate=False, frame_start=1, frame_end=120):
    """Spawns Far / Mid / Near depth-layered snow particles + crystal flakes matching `ref_snow_vfx.jpg`."""
    counts = {"light": (45, 25, 10), "moderate": (95, 50, 20), "heavy": (160, 80, 32)}.get(intensity, (95, 50, 20))
    n_far, n_mid, n_near = counts
    rng = random.Random(seed)
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root)
    root.location = center
    if parent: root.parent = parent

    m_far  = mat_snow_flake("SnowFarMat",  emission=0.85, alpha=0.62)
    m_mid  = mat_snow_flake("SnowMidMat",  emission=1.25, alpha=0.80)
    m_near = mat_snow_flake("SnowNearMat", emission=1.55, alpha=0.88)

    bw, bd, bh = bounds
    flakes = []

    # Layer 1 (Far dust/flakes) & Layer 2 (Mid fluffy snow) & Layer 3 (Near hero crystal flakes)
    for layer_idx, (cnt, r_min, r_max, mat_l, is_crystal) in enumerate([
        (n_far,  0.015, 0.028, m_far,  False),
        (n_mid,  0.028, 0.052, m_mid,  False),
        (n_near, 0.055, 0.090, m_near, True),
    ]):
        for i in range(cnt):
            x0 = rng.uniform(-bw * 0.5, bw * 0.5)
            y0 = rng.uniform(-bd * 0.5, bd * 0.5)
            z0 = rng.uniform(-bh * 0.45, bh * 0.5)
            rad = rng.uniform(r_min, r_max)
            tilt = (rng.uniform(-0.4, 0.4), math.radians(wind_x * 24), rng.uniform(0, 3.14))
            if is_crystal and (i % 2 == 0):
                ob = _crystal_flake(f"{name}_L{layer_idx}_{i}", rad, (x0, y0, z0), mat_l, root, rot=tilt)
            else:
                ob = _sphere(f"{name}_L{layer_idx}_{i}", rad, (x0, y0, z0), mat_l,
                             scale=(1.0, 1.0, 1.6 if abs(wind_x) > 0.6 else 1.0), parent=root, rot=tilt, segs=8, subsurf=0)
            flakes.append((ob, x0, y0, z0, rng.uniform(0.7, 1.35) * (0.6 + 0.3 * layer_idx)))

    if animate and frame_end > frame_start:
        dur = (frame_end - frame_start) / 24.0
        for ob, x0, y0, z0, spd in flakes:
            ob.location = (x0, y0, z0)
            ob.keyframe_insert("location", frame=frame_start)
            dz = -spd * 1.45 * dur
            dx = wind_x * spd * 0.8 * dur
            ob.location = (x0 + dx, y0, max(-bh * 0.5, z0 + dz))
            ob.keyframe_insert("location", frame=frame_end)
            if ob.animation_data and ob.animation_data.action:
                for fc in ob.animation_data.action.fcurves:
                    for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    return root


def build_snow_vfx_pack():
    os.makedirs(SNOW_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = 40; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("SnowW"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = _hex("#121a28")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55
    setup_vfx_compositor(scene, threshold=1.1, size=6, strength=0.35)

    flr_m = mat_solid("SnowFlr", "#1a2434", roughness=0.35)
    _box("SnowFlr", (40, 20, 0.2), (0, 0, -0.1), flr_m, bevel=0)

    for idx, (x, mode, w_x, lbl) in enumerate([(-4.5, "light", 0.2, "01. LIGHT SNOW"), (0.0, "moderate", 0.4, "02. MODERATE SNOW"), (4.5, "heavy", 1.1, "03. WINDY HEAVY")]):
        spawn_snow_vfx(f"Snow_{mode}", center=(x, 0, 1.8), bounds=(3.6, 3.6, 3.4), intensity=mode, wind_x=w_x, seed=10 + idx)
        fd = bpy.data.curves.new("SLbl_" + mode, type="FONT"); fd.body = lbl; fd.size = 0.24; fd.extrude = 0.01; fd.align_x = "CENTER"
        lo = bpy.data.objects.new("SLbl_" + mode, fd); bpy.context.collection.objects.link(lo)
        lo.location = (x, -2.0, 0.08); lo.rotation_euler = (math.radians(40), 0, 0); lo.data.materials.append(mat_solid("SLW", "#f2f6ff"))

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SNOW_DIR, "snow_vfx.blend"))
    cd = bpy.data.cameras.new("SC"); cd.lens = 30
    co = bpy.data.objects.new("SC", cd); bpy.context.collection.objects.link(co)
    co.location = (0, -9.2, 2.1); co.rotation_euler = (Vector((0, 0, 1.5)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.filepath = os.path.join(SNOW_DIR, "snow_vfx_sheet.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_snow_vfx_pack()
    print("STAGE4_ADDON_SNOW_VFX_OK")
