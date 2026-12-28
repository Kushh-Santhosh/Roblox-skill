"""Builds reusable `Snowy Lake Garden` (`ENV_01`) & `Summer Lake Garden` Sets (`02_ENVIRONMENTS/Parks/Beach/`)
matching `ref_snowy_lake_garden.jpg`: stone lakeside path, wooden iron bench, warm glowing vintage streetlamp,
reflective IOR 1.333 lake, arched bridge, warm glowing lakeside gazebo, pine/autumn trees, 360-degree mountain & forest border!
"""
import math
import os
import random
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
MC_DIR     = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/Main Character"
BIRD_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/01_CHARACTERS/NPCs/Birds"
SNOW_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/04_SKILLS_AND_VFX/Snow"
BEACH_DIR  = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/Parks/Beach"
for p in (STUDIO_DIR, MC_DIR, BIRD_DIR, SNOW_DIR, BEACH_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_main_char import _hex, mat_solid, mat_cyl_rib_knit, _box, _cyl, _sphere
from sky_system import apply_realistic_day_sky
from vfx_library import setup_vfx_compositor
from props_library import mat_wood_prop, mat_pbr
from build_birds import spawn_bird
from build_snow_vfx import spawn_snow_vfx


def mat_lake_water(name="LakeWaterMat", winter=True):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = _hex("#2e4866" if winter else "#1e7cb8")
    bsdf.inputs["Roughness"].default_value = 0.06 if winter else 0.04
    bsdf.inputs["IOR"].default_value = 1.333
    bsdf.inputs["Coat Weight"].default_value = 0.92
    tc = nt.nodes.new("ShaderNodeTexCoord")
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 14.0; ns.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.12
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _spawn_pine_tree(name, loc, scale=1.0, winter=True, leaf_hex=None, parent=None):
    g = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(g)
    g.location = loc; g.scale = (scale, scale, scale)
    if parent: g.parent = parent
    bark_m = mat_solid("ParkBark", "#4a3022", roughness=0.88)
    pine_h = leaf_hex or ("#324a42" if winter else "#2f6a34")
    pine_m = mat_solid(f"ParkLeaf_{pine_h}", pine_h, roughness=0.72)
    snow_m = mat_solid("ParkSnowCap", "#eef4fc", roughness=0.80)
    _cyl(f"{name}_Tr", 0.24, 0.14, 2.2, (0, 0, 1.1), bark_m, g, segs=10)
    for ti in range(4):
        tz = 1.8 + ti * 0.95
        tr = 1.45 - ti * 0.28
        _cyl(f"{name}_Cn{ti}", tr, 0.08, 1.35, (0, 0, tz), pine_m, g, segs=12)
        if winter and leaf_hex is None:
            _cyl(f"{name}_Sn{ti}", tr * 0.85, 0.08, 0.42, (0, 0, tz + 0.42), snow_m, g, segs=12)
    return g


def build_lake_garden_set(mode="winter", samples=48):
    """Builds `Snowy Lake Garden` (`winter`) & `Summer Lake Garden` (`summer`) with full 360° mountain/forest border."""
    os.makedirs(BEACH_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == "METAL")
    scene.cycles.device = "GPU"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440; scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"
    setup_vfx_compositor(scene, threshold=1.6, size=7, strength=0.35)

    is_w = (mode == "winter")
    if is_w:
        apply_realistic_day_sky(scene, sun_elev=12.0, sun_az=32.0, cloud_coverage=0.74, sky_strength=0.62, sun_energy=1.3)
    else:
        apply_realistic_day_sky(scene, sun_elev=38.0, sun_az=26.0, cloud_coverage=0.32, sky_strength=1.05, sun_energy=2.4)

    root = bpy.data.objects.new(f"LakeGarden_{mode}", None); bpy.context.collection.objects.link(root)

    stone_m  = mat_solid("LG_StoneTile", "#5c6674" if is_w else "#cbb898", roughness=0.35 if is_w else 0.72, coat=0.35 if is_w else 0.0)
    snow_m   = mat_solid("LG_Ground", "#e6eef8" if is_w else "#528c42", roughness=0.84)
    water_m  = mat_lake_water("LG_Water", winter=is_w)
    wood_m   = mat_wood_prop("LG_BenchWood", "#623c20", "#965e34")
    iron_m   = mat_pbr("LG_BlackIron", "#1e222a", roughness=0.32, metallic=0.82)
    m_bulb   = mat_pbr("LG_WarmBulb", "#ffcf74", emission=5.4)
    mtn_m    = mat_solid("LG_Mtn", "#3a485e" if is_w else "#486258", roughness=0.88)
    mtn_cap  = mat_solid("LG_MtnCap", "#edf3fc" if is_w else "#688864", roughness=0.82)

    # 1. Foreground Lakeside Promenade (`Y=-24..+5.2`) & 360-degree Far Shore (`radius 55..135m`) + Lake Basin
    _box("WaterBasin", (180, 140, 0.4), (0, 35.0, -0.36), water_m, root, bevel=0)
    _box("ForeShore",  (110, 34, 0.45), (0, -11.5, -0.22), snow_m, root, bevel=0)
    _box("StoneWalk",  (24, 9.0, 0.48), (0, 0.5, -0.20), stone_m, root, bevel=0.04)
    _box("FarBank",    (140, 52, 1.4),  (0, 62.0, 0.35), snow_m, root, bevel=0.1)

    # 2. HERO WOODEN BENCH (`centered at (0, 1.4, 0) facing -Y camera`) + Warm Streetlamp (`X=-2.4, Y=2.4`)
    bench = bpy.data.objects.new("LakeBench", None); bpy.context.collection.objects.link(bench)
    bench.location = (0, 1.4, 0); bench.parent = root
    for sx in (-1.08, 1.08):
        _box(f"BFrame_{sx}", (0.12, 0.72, 0.50), (sx, 0, 0.25), iron_m, bench, bevel=0.02)
        _box(f"BArm_{sx}",   (0.12, 0.62, 0.06), (sx, -0.02, 0.68), iron_m, bench, bevel=0.02)
        _box(f"BPost_{sx}",  (0.10, 0.10, 0.56), (sx, 0.30, 0.74), iron_m, bench, bevel=0.015)
    for sy in (-0.20, 0.0, 0.20):
        _box(f"BSeat_{sy}", (2.48, 0.17, 0.06), (0, sy, 0.52), wood_m, bench, bevel=0.015)
    for sz in (0.72, 0.90, 1.08):
        _box(f"BBack_{sz}", (2.48, 0.06, 0.14), (0, 0.30, sz), wood_m, bench, bevel=0.015)
    if is_w:
        _box("BenchSnowTop", (2.46, 0.08, 0.045), (0, 0.30, 1.17), snow_m, bench, bevel=0.015)

    # Draped Red Fringed Scarf on Bench (`continuity between Grandma & Grandpa winter scenes!`)
    scarf_m = mat_cyl_rib_knit("GrandmaRedScarf", "#e23828", "#b82418", rib_count=22.0, bump_str=0.20)
    _box("BenchScarfTop",   (0.36, 0.38, 0.045), (0.0, 0.18, 1.16), scarf_m, bench, bevel=0.015)
    _box("BenchScarfFront", (0.36, 0.05, 0.64),  (0.0, -0.02, 0.85), scarf_m, bench, bevel=0.015)
    _box("BenchScarfSeat",  (0.36, 0.24, 0.04),  (0.0, -0.10, 0.56), scarf_m, bench, bevel=0.012)
    for fi in range(-3, 4):
        _cyl(f"ScarfFringe_{fi}", 0.014, 0.010, 0.16, (fi * 0.048, -0.22, 0.49), scarf_m, bench, segs=8, rot=(math.radians(78), 0, 0))

    # Warm Vintage Glowing Lamp Post next to Bench (`ref_snowy_lake_garden.jpg`!)
    _cyl("LampBase",  0.18, 0.12, 0.55, (-2.35, 2.35, 0.28), iron_m, root, segs=12)
    _cyl("LampPole",  0.07, 0.05, 3.15, (-2.35, 2.35, 2.05), iron_m, root, segs=12)
    _box("LampHead",  (0.42, 0.42, 0.52), (-2.35, 2.35, 3.75), m_bulb, root, bevel=0.04)
    _cyl("LampCap",   0.36, 0.04, 0.22, (-2.35, 2.35, 4.10), iron_m, root, segs=8)
    l_pt = bpy.data.lights.new("ParkLampLight", "POINT"); l_pt.energy = 380 if is_w else 120; l_pt.color = (1.0, 0.78, 0.42)
    l_ob = bpy.data.objects.new("ParkLampLight", l_pt); bpy.context.collection.objects.link(l_ob)
    l_ob.location = (-2.35, 2.35, 3.65); l_ob.parent = root

    # Foreground Snow/Autumn Overhanging Branch + Boulders
    _spawn_pine_tree("HeroTree_L", (-4.2, 2.6, 0), scale=1.35, winter=is_w, leaf_hex="#c85c24" if is_w else None, parent=root)
    _spawn_pine_tree("HeroTree_R", ( 5.2, 3.0, 0), scale=1.20, winter=is_w, parent=root)
    for rx, ry, rr in [(-3.1, 3.8, 0.65), (2.9, 3.9, 0.55), (4.1, 1.2, 0.72)]:
        _sphere(f"Boulder_{rx}", rr, (rx, ry, rr * 0.35), mtn_cap if is_w else mtn_m, scale=(1.3, 1.0, 0.75), parent=root)

    # 3. Midground Continuous Arched Footbridge (`X=-8.5, Y=24`) + Glowing Gazebo (`X=11.5, Y=36`)
    for bi in range(11):
        t = (bi - 5) / 5.0
        bz = 0.6 + (1.0 - t * t) * 1.15
        bx = -11.0 + bi * 0.92
        _box(f"BridgeDeck_{bi}", (1.05, 2.2, 0.24), (bx, 24.0, bz), stone_m, root, bevel=0.04)
        _box(f"BridgeRailF_{bi}", (1.00, 0.10, 0.55), (bx, 22.95, bz + 0.35), wood_m, root, bevel=0.02)
    # Gazebo across the lake
    gz_x, gz_y = 11.5, 36.0
    _cyl("GazeboDeck", 3.6, 3.8, 0.5, (gz_x, gz_y, 0.65), wood_m, root, segs=8)
    for gi in range(6):
        ang = gi * (math.pi / 3.0)
        _cyl(f"GazCol_{gi}", 0.14, 0.14, 2.6, (gz_x + 2.8 * math.cos(ang), gz_y + 2.8 * math.sin(ang), 2.1), wood_m, root, segs=8)
    _cyl("GazeboRoof", 4.1, 0.2, 1.8, (gz_x, gz_y, 4.25), mtn_cap if is_w else wood_m, root, segs=8)
    _sphere("GazeboWarmCore", 0.45, (gz_x, gz_y, 2.8), m_bulb, parent=root)
    gl_pt = bpy.data.lights.new("GazL", "POINT"); gl_pt.energy = 600; gl_pt.color = (1.0, 0.78, 0.40)
    gl_ob = bpy.data.objects.new("GazL", gl_pt); bpy.context.collection.objects.link(gl_ob)
    gl_ob.location = (gz_x, gz_y, 2.5); gl_ob.parent = root

    if not is_w:
        for sx, sy, s_rot in [(-3.0, 18.0, 18), (9.0, 24.0, -24)]:
            _box(f"SailHull_{sx}", (1.1, 3.0, 0.55), (sx, sy, 0.08), mat_solid("SB_W", "#f4f4f6"), root, bevel=0.08, rot=(0, 0, math.radians(s_rot)))
            _cyl(f"SailMast_{sx}", 0.05, 0.03, 2.5, (sx, sy, 1.3), wood_m, root, segs=8)
            _cyl(f"SailCloth_{sx}", 1.15, 0.04, 2.1, (sx, sy + 0.25, 1.45), mat_solid(f"SB_C_{sx}", "#ff8c3a" if sx < 0 else "#f4cf38"), root, segs=4, rot=(0, math.radians(90), math.radians(s_rot)))

    # 4. Full 360-DEGREE FOREST + MOUNTAIN BORDER (`no empty camera void from ANY angle!`)
    rng = random.Random(77)
    for ti in range(44):
        ang = ti * (2.0 * math.pi / 44.0)
        rad = rng.uniform(34.0, 48.0)
        px, py = math.cos(ang) * rad, 14.0 + math.sin(ang) * rad
        if py > -18.0 and abs(px) < 22.0 and py < 30.0:
            continue  # keep lake center clear!
        _spawn_pine_tree(f"BorderPine_{ti}", (px, py, 0.0), scale=rng.uniform(1.1, 1.8), winter=is_w, parent=root)

    for mi in range(28):
        ang = mi * (2.0 * math.pi / 28.0)
        dist = rng.uniform(86.0, 108.0)
        mx, my = math.cos(ang) * dist, 15.0 + math.sin(ang) * dist
        mh = rng.uniform(18.0, 34.0)
        mr = rng.uniform(16.0, 26.0)
        _cyl(f"BorderMtn_{mi}", mr, 2.2, mh, (mx, my, mh * 0.45), mtn_m, root, segs=7)
        if is_w:
            _cyl(f"BorderMtnCap_{mi}", mr * 0.48, 2.1, mh * 0.48, (mx, my, mh * 0.72), mtn_cap, root, segs=7)

    # Hero White Sparrow (`ref_birds.jpg`, perched!) + Layered Snow VFX (`ref_snow_vfx.jpg`)
    spawn_bird("LakeSparrow", "white_sparrow", loc=(0.82, 1.48, 1.15), rot=(0, 0, math.radians(-26)), scale=0.85, perched=True, parent=root)
    if is_w:
        spawn_snow_vfx("LakeSnowVFX", center=(0, 1.0, 3.0), bounds=(16.0, 14.0, 6.2), intensity="moderate", wind_x=0.35, parent=root)

    blend_out = os.path.join(BEACH_DIR, f"beach_{mode}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)
    cd = bpy.data.cameras.new("LGC_D"); cd.lens = 28
    co = bpy.data.objects.new("LGC", cd); bpy.context.collection.objects.link(co)
    co.location = (1.6, -6.4, 2.1); co.rotation_euler = (Vector((-0.5, 4.0, 1.1)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.filepath = os.path.join(BEACH_DIR, f"beach_{mode}_preview.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_lake_garden_set("winter")
    build_lake_garden_set("summer")
    print("STAGE2_ADDON_LAKE_GARDEN_OK")
