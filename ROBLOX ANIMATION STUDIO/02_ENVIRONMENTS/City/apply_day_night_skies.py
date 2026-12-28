"""Upgrades all 5 City environments with realistic Sky System (Day/Sunset Sun+Clouds & Night Moon+Stars+Clouds).
Saves both Day & Night `.blend` files and renders preview PNGs for visual QA.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

STUDIO_DIR = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/studio"
CITY_DIR   = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/02_ENVIRONMENTS/City"
for p in (STUDIO_DIR, CITY_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from sky_system import apply_realistic_day_sky, apply_realistic_night_sky


def _render_view(scene, loc, target, lens, out_path):
    scene.cycles.samples = 42
    cd = bpy.data.cameras.new("SkyCamD"); cd.lens = lens
    cam = bpy.data.objects.new("SkyCam", cd); bpy.context.collection.objects.link(cam)
    scene.camera = cam; cam.location = loc
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)


def _boost_night_practical_lights(boost_pts=1.6, enable_house_wins=True):
    """Enhances streetlights, car headlights & shop/house windows for rich Night renders."""
    for ob in bpy.data.objects:
        if ob.type == "LIGHT" and ob.data.type == "POINT":
            ob.data.energy *= boost_pts
    if enable_house_wins:
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            if "_IntD_" in mat.name or "ShopDark" in mat.name or "Store_IntWall" in mat.name:
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf:
                    bsdf.inputs["Emission Color"].default_value = (1.0, 0.78, 0.44, 1.0)
                    bsdf.inputs["Emission Strength"].default_value = 1.8 if "_IntD_" in mat.name else 0.45


SETS = [
    {
        "folder": "MainStreet",
        "blend": "city_main_street.blend",
        "day_args": dict(sun_elev=14.0, sun_az=95.0, sky_strength=1.05, sun_energy=2.5, cloud_coverage=0.46, warm_sunset=False),
        "night_args": dict(moon_elev=14.0, moon_az=95.0, sky_strength=1.18, moon_energy=1.35, cloud_coverage=0.34, moon_size_deg=2.2),
        "hero_cam": ((-31.8, 4.6, 2.35), (14.0, 2.2, 3.1), 27),
        "day_out": "main_street_angle01.png",
        "night_out": "main_street_night.png",
        "night_blend": "city_main_street_night.blend",
    },
    {
        "folder": "ResidentialStreet",
        "blend": "city_residential_street.blend",
        "day_args": dict(sun_elev=15.0, sun_az=102.0, sky_strength=1.05, sun_energy=2.5, cloud_coverage=0.48, warm_sunset=True),
        "night_args": dict(moon_elev=15.0, moon_az=102.0, sky_strength=1.18, moon_energy=1.35, cloud_coverage=0.36, moon_size_deg=2.2),
        "hero_cam": ((-34.0, 8.2, 2.25), (14.0, -1.5, 2.8), 28),
        "day_out": "residential_angle01.png",
        "night_out": "residential_night.png",
        "night_blend": "city_residential_street_night.blend",
    },
    {
        "folder": "CityPark",
        "blend": "city_city_park.blend",
        "day_args": dict(sun_elev=16.0, sun_az=138.0, sky_strength=1.08, sun_energy=2.6, cloud_coverage=0.48, warm_sunset=True),
        "night_args": dict(moon_elev=17.5, moon_az=138.0, sky_strength=1.22, moon_energy=1.45, cloud_coverage=0.34, moon_size_deg=2.3),
        "hero_cam": ((-21.5, -18.2, 2.55), (5.5, 5.5, 2.8), 28),
        "day_out": "city_park_angle01.png",
        "night_out": "city_park_night.png",
        "night_blend": "city_city_park_night.blend",
    },
    {
        "folder": "ParkingLot",
        "blend": "city_parking_lot.blend",
        "day_args": dict(sun_elev=14.0, sun_az=125.0, sky_strength=0.95, sun_energy=2.2, cloud_coverage=0.48, warm_sunset=True),
        "night_args": dict(moon_elev=15.5, moon_az=125.0, sky_strength=1.12, moon_energy=1.30, cloud_coverage=0.36, moon_size_deg=2.2),
        "hero_cam": ((-24.5, -13.5, 2.85), (9.5, 8.5, 2.6), 28),
        "day_out": "parking_lot_angle01.png",
        "night_out": "parking_lot_night.png",
        "night_blend": "city_parking_lot_night.blend",
    },
]


def main():
    for s in SETS:
        fdir = os.path.join(CITY_DIR, s["folder"])
        bpath = os.path.join(fdir, s["blend"])
        bpy.ops.wm.open_mainfile(filepath=bpath)
        scene = bpy.context.scene
        loc, tgt, lens = s["hero_cam"]

        # 1. Day / Golden-Hour with visible Sun + 3D-perspective Clouds
        apply_realistic_day_sky(scene, **s["day_args"])
        bpy.ops.wm.save_as_mainfile(filepath=bpath)
        _render_view(scene, loc, tgt, lens, os.path.join(fdir, s["day_out"]))

        # 2. Night with Cratered Moon, Stars & Moonlit Clouds + boosted streetlamps/windows
        apply_realistic_night_sky(scene, **s["night_args"])
        _boost_night_practical_lights(boost_pts=1.65, enable_house_wins=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(fdir, s["night_blend"]))
        _render_view(scene, loc, tgt, lens, os.path.join(fdir, s["night_out"]))

    # 3. Dark Alley: upgrade with Moon, Stars & Moonlit Clouds visible between brick buildings!
    da_dir = os.path.join(CITY_DIR, "DarkAlley")
    da_blend = os.path.join(da_dir, "city_dark_alley.blend")
    bpy.ops.wm.open_mainfile(filepath=da_blend)
    scene = bpy.context.scene
    apply_realistic_night_sky(scene, moon_elev=22.5, moon_az=183.5, sky_strength=1.35, moon_energy=1.55,
                              cloud_coverage=0.30, moon_size_deg=2.2)
    bpy.ops.wm.save_as_mainfile(filepath=da_blend)
    _render_view(scene, (0.45, -16.8, 2.15), (-0.35, 14.0, 2.6), 26, os.path.join(da_dir, "dark_alley_angle01.png"))
    _render_view(scene, (-1.15, 9.5, 2.25), (1.40, -9.0, 2.2), 26, os.path.join(da_dir, "dark_alley_angle02.png"))

    # 4. Day Alley variant: sunlit red-brick canyon (`sun aligned down alley`), blue sky & clouds overhead, wall lights off!
    build_day_alley()


def build_day_alley():
    da_dir = os.path.join(CITY_DIR, "DarkAlley")
    bpy.ops.wm.open_mainfile(filepath=os.path.join(da_dir, "city_dark_alley.blend"))
    scene = bpy.context.scene
    apply_realistic_day_sky(scene, sun_elev=42.0, sun_az=175.0, sky_strength=1.95, sun_energy=5.5,
                            cloud_coverage=0.42, warm_sunset=False)
    for ob in bpy.data.objects:
        if ob.type == "LIGHT" and ob.name.startswith("AlleyPt_"):
            ob.data.energy = 0.0
        # Open alley horizon slightly so bright daytime sky & clouds fill the exit cleanly
        if ob.name.startswith("NightSkyline") and abs(ob.location.x) < 12.0:
            ob.scale.z = 0.55
    for mname in ("DA_AmberBulb", "Skyline_WinE", "CityLamp_Glow"):
        m = bpy.data.materials.get(mname)
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                for inp in ("Strength", "Emission Strength"):
                    if inp in n.inputs:
                        n.inputs[inp].default_value = 0.0
                if "Base Color" in n.inputs and mname == "DA_AmberBulb":
                    n.inputs["Base Color"].default_value = (0.78, 0.80, 0.82, 1.0)
    if "Skyline_Sil" in bpy.data.materials:
        bsdf = bpy.data.materials["Skyline_Sil"].node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (0.58, 0.65, 0.74, 1.0)
    da_day_blend = os.path.join(da_dir, "city_dark_alley_day.blend")
    bpy.ops.wm.save_as_mainfile(filepath=da_day_blend)
    _render_view(scene, (0.45, -16.8, 2.15), (-0.35, 14.0, 2.6), 26, os.path.join(da_dir, "dark_alley_day_angle01.png"))
    _render_view(scene, (-1.15, 9.5, 2.25), (1.40, -9.0, 2.2), 26, os.path.join(da_dir, "dark_alley_day_angle02.png"))
    print("DAY ALLEY BUILT & RENDERED SUCCESSFULLY")


if __name__ == "__main__":
    main()
