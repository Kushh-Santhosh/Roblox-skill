"""Reusable Blender 5.3+ Cycles procedural Day, Sunset & Night Sky System (`studio/sky_system.py`).
Supports realistic Sun Disc + 3D-perspective Clouds (Day/Sunset) and
Textured Glowing Moon + Twinkling Multi-Scale Stars + Moonlit Clouds (Night).
"""
import math
import bpy
from mathutils import Vector


def _hex(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0, 1.0)


def _dir_from_elev_az(elev_deg, az_deg):
    """Normalized direction vector pointing FROM origin TOWARD sun/moon sky position."""
    el = math.radians(elev_deg)
    az = math.radians(az_deg)
    # Synced with Blender TexSky azimuth convention: az=0 puts sun toward -Y; az=+90 puts sun toward +X
    x = math.cos(el) * math.sin(az)
    y = -math.cos(el) * math.cos(az)
    z = math.sin(el)
    return Vector((x, y, z)).normalized()


def _sync_directional_light(scene, name, sky_dir, energy, color, angle_deg=4.0):
    """Creates or updates a directional SUN lamp aligned strictly with `sky_dir`."""
    if name in bpy.data.objects:
        lo = bpy.data.objects[name]
        lt = lo.data
    else:
        lt = bpy.data.lights.new(name, "SUN")
        lo = bpy.data.objects.new(name, lt)
        bpy.context.collection.objects.link(lo)
    lt.energy = energy
    lt.angle = math.radians(angle_deg)
    lt.color = color
    lo.rotation_euler = (-sky_dir).to_track_quat("-Z", "Y").to_euler()
    return lo


def _add_cloud_plane_nodes(nt, ray_out, light_dir, cloud_cov=0.45, scale_base=0.28):
    """Builds perspective-foreshortened multi-octave clouds + sunlit/moonlit rim factor in World shader.
    Returns `(cloud_alpha_socket, light_dot_socket, horizon_mask_socket)`.
    """
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(ray_out, sep.inputs["Vector"])

    # Perspective sky-dome projection: (dx / max(dz, 0.05), dy / max(dz, 0.05))
    clamp_z = nt.nodes.new("ShaderNodeMath"); clamp_z.operation = "MAXIMUM"; clamp_z.inputs[1].default_value = 0.05
    nt.links.new(sep.outputs["Z"], clamp_z.inputs[0])

    div_x = nt.nodes.new("ShaderNodeMath"); div_x.operation = "DIVIDE"
    nt.links.new(sep.outputs["X"], div_x.inputs[0]); nt.links.new(clamp_z.outputs["Value"], div_x.inputs[1])

    div_y = nt.nodes.new("ShaderNodeMath"); div_y.operation = "DIVIDE"
    nt.links.new(sep.outputs["Y"], div_y.inputs[0]); nt.links.new(clamp_z.outputs["Value"], div_y.inputs[1])

    comb_uv = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(div_x.outputs["Value"], comb_uv.inputs["X"])
    nt.links.new(div_y.outputs["Value"], comb_uv.inputs["Y"])

    # Two-scale billowing cumulus + wisp detail (`scale 0.10..0.14` forms big realistic sky clouds)
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = scale_base
    n1.inputs["Detail"].default_value = 8.0
    n1.inputs["Roughness"].default_value = 0.60
    n1.inputs["Distortion"].default_value = 0.30
    nt.links.new(comb_uv.outputs["Vector"], n1.inputs["Vector"])

    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = scale_base * 3.2
    n2.inputs["Detail"].default_value = 5.0
    n2.inputs["Roughness"].default_value = 0.55
    nt.links.new(comb_uv.outputs["Vector"], n2.inputs["Vector"])

    mix_n = nt.nodes.new("ShaderNodeMath"); mix_n.operation = "MULTIPLY_ADD"
    nt.links.new(n2.outputs["Fac"], mix_n.inputs[0])
    mix_n.inputs[1].default_value = 0.22
    nt.links.new(n1.outputs["Fac"], mix_n.inputs[2])

    # Blender Noise Fac clusters cleanly in [0.35..0.72] -> map around 0.45..0.64 for fluffy cumulus!
    thresh_lo = max(0.38, 0.66 - cloud_cov * 0.28)
    thresh_hi = min(0.84, thresh_lo + 0.14)
    mr_cloud = nt.nodes.new("ShaderNodeMapRange"); mr_cloud.clamp = True
    mr_cloud.inputs["From Min"].default_value = thresh_lo
    mr_cloud.inputs["From Max"].default_value = thresh_hi
    nt.links.new(mix_n.outputs["Value"], mr_cloud.inputs["Value"])

    # Smooth fade right above horizon so clouds never appear below ground
    mr_hor = nt.nodes.new("ShaderNodeMapRange"); mr_hor.clamp = True
    mr_hor.inputs["From Min"].default_value = 0.025
    mr_hor.inputs["From Max"].default_value = 0.16
    nt.links.new(sep.outputs["Z"], mr_hor.inputs["Value"])

    cloud_alpha = nt.nodes.new("ShaderNodeMath"); cloud_alpha.operation = "MULTIPLY"
    nt.links.new(mr_cloud.outputs["Result"], cloud_alpha.inputs[0])
    nt.links.new(mr_hor.outputs["Result"], cloud_alpha.inputs[1])

    # Normalized ray dot light_dir -> bright sunlit/moonlit rims near light source
    norm_ray = nt.nodes.new("ShaderNodeVectorMath"); norm_ray.operation = "NORMALIZE"
    nt.links.new(ray_out, norm_ray.inputs[0])
    dot_l = nt.nodes.new("ShaderNodeVectorMath"); dot_l.operation = "DOT_PRODUCT"
    nt.links.new(norm_ray.outputs["Vector"], dot_l.inputs[0])
    dot_l.inputs[1].default_value = tuple(light_dir)

    return cloud_alpha.outputs["Value"], dot_l.outputs["Value"], mr_hor.outputs["Result"]


def apply_realistic_day_sky(scene, sun_elev=24.0, sun_az=96.0, sky_strength=1.15,
                            sun_energy=2.5, cloud_coverage=0.48, warm_sunset=False):
    """Configures a vivid realistic Day or Golden Sunset sky with Sun Disc, halo & sculpted fluffy Clouds."""
    world = scene.world or bpy.data.worlds.new("StudioDaySky")
    scene.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg  = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = sky_strength

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    sun_dir = _dir_from_elev_az(sun_elev, sun_az)
    c_alpha, sun_dot, hor_mask = _add_cloud_plane_nodes(nt, tc.outputs["Generated"], sun_dir, cloud_cov=cloud_coverage, scale_base=0.11)

    # 1. Vivid daytime cerulean-blue sky (`horizon #8cc2f0 -> sky #2166c2` in camera frame!)
    mr_zen = nt.nodes.new("ShaderNodeMapRange"); mr_zen.clamp = True
    mr_zen.inputs["From Min"].default_value = 0.0; mr_zen.inputs["From Max"].default_value = 0.28
    nt.links.new(sep.outputs["Z"], mr_zen.inputs["Value"])

    mix_base = nt.nodes.new("ShaderNodeMix"); mix_base.data_type = "RGBA"
    mix_base.inputs["A"].default_value = _hex("#f0bc8e" if warm_sunset else "#8ec2f0")
    mix_base.inputs["B"].default_value = _hex("#275ea8" if warm_sunset else "#1d60bd")
    nt.links.new(mr_zen.outputs["Result"], mix_base.inputs["Factor"])

    # Tight warm golden glow ONLY right around sun direction
    mr_sgrad = nt.nodes.new("ShaderNodeMapRange"); mr_sgrad.clamp = True
    mr_sgrad.inputs["From Min"].default_value = 0.78; mr_sgrad.inputs["From Max"].default_value = 1.0
    nt.links.new(sun_dot, mr_sgrad.inputs["Value"])
    pw_sg = nt.nodes.new("ShaderNodeMath"); pw_sg.operation = "POWER"; pw_sg.inputs[1].default_value = 3.0
    nt.links.new(mr_sgrad.outputs["Result"], pw_sg.inputs[0])

    # Soft golden halo + crisp bright Sun Disc
    cos_s = math.cos(math.radians(1.65))
    mr_sdisc = nt.nodes.new("ShaderNodeMapRange"); mr_sdisc.clamp = True
    mr_sdisc.inputs["From Min"].default_value = cos_s - 0.0006; mr_sdisc.inputs["From Max"].default_value = cos_s + 0.0002
    nt.links.new(sun_dot, mr_sdisc.inputs["Value"])

    mr_shalo = nt.nodes.new("ShaderNodeMapRange"); mr_shalo.clamp = True
    mr_shalo.inputs["From Min"].default_value = 0.90; mr_shalo.inputs["From Max"].default_value = 1.0
    nt.links.new(sun_dot, mr_shalo.inputs["Value"])
    pw_sh = nt.nodes.new("ShaderNodeMath"); pw_sh.operation = "POWER"; pw_sh.inputs[1].default_value = 7.0
    nt.links.new(mr_shalo.outputs["Result"], pw_sh.inputs[0])

    add_sun = nt.nodes.new("ShaderNodeMath"); add_sun.operation = "MULTIPLY_ADD"
    nt.links.new(mr_sdisc.outputs["Result"], add_sun.inputs[0]); add_sun.inputs[1].default_value = 6.5
    nt.links.new(pw_sh.outputs["Value"], add_sun.inputs[2])

    sun_glow_col = nt.nodes.new("ShaderNodeMix"); sun_glow_col.data_type = "RGBA"; sun_glow_col.clamp_factor = False
    sun_glow_col.inputs["A"].default_value = (0, 0, 0, 1)
    sun_glow_col.inputs["B"].default_value = _hex("#ffd498" if warm_sunset else "#fff5df")
    nt.links.new(add_sun.outputs["Value"], sun_glow_col.inputs["Factor"])

    # Tint horizon scatter slightly peach-gold near sun
    mix_hscatter = nt.nodes.new("ShaderNodeMix"); mix_hscatter.data_type = "RGBA"
    mix_hscatter.inputs["B"].default_value = _hex("#f2a66b" if warm_sunset else "#d6e9f8")
    nt.links.new(pw_sg.outputs["Value"], mix_hscatter.inputs["Factor"])
    nt.links.new(mix_base.outputs["Result"], mix_hscatter.inputs["A"])

    sky_with_sun = nt.nodes.new("ShaderNodeMix"); sky_with_sun.data_type = "RGBA"; sky_with_sun.blend_type = "ADD"
    sky_with_sun.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_hscatter.outputs["Result"], sky_with_sun.inputs["A"])
    nt.links.new(sun_glow_col.outputs["Result"], sky_with_sun.inputs["B"])

    # 2. High-contrast volumetric-feel Cloud Shading (`shadow underside vs bright fluffy tops`)
    mr_rim = nt.nodes.new("ShaderNodeMapRange"); mr_rim.clamp = True
    mr_rim.inputs["From Min"].default_value = 0.25; mr_rim.inputs["From Max"].default_value = 0.92
    nt.links.new(sun_dot, mr_rim.inputs["Value"])

    mix_cc = nt.nodes.new("ShaderNodeMix"); mix_cc.data_type = "RGBA"
    mix_cc.inputs["A"].default_value = _hex("#7688a8" if warm_sunset else "#8aa4c7")
    mix_cc.inputs["B"].default_value = _hex("#ffe8ca" if warm_sunset else "#ffffff")
    nt.links.new(mr_rim.outputs["Result"], mix_cc.inputs["Factor"])

    # Crisp bright white/gold sunlit clouds over deep blue sky
    bright_c = nt.nodes.new("ShaderNodeVectorMath"); bright_c.operation = "SCALE"; bright_c.inputs["Scale"].default_value = 1.65
    nt.links.new(mix_cc.outputs["Result"], bright_c.inputs[0])

    mix_sky = nt.nodes.new("ShaderNodeMix"); mix_sky.data_type = "RGBA"
    nt.links.new(c_alpha, mix_sky.inputs["Factor"])
    nt.links.new(sky_with_sun.outputs["Result"], mix_sky.inputs["A"])
    nt.links.new(bright_c.outputs["Vector"], mix_sky.inputs["B"])

    nt.links.new(mix_sky.outputs["Result"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    if "MoonKey" in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects["MoonKey"], do_unlink=True)
    sun_col = (1.0, 0.80, 0.56) if (warm_sunset or sun_elev < 14) else (1.0, 0.95, 0.88)
    _sync_directional_light(scene, "SunKey", sun_dir, energy=sun_energy, color=sun_col, angle_deg=4.0)
    return scene


def apply_realistic_night_sky(scene, moon_elev=26.0, moon_az=102.0, sky_strength=1.15,
                              moon_energy=1.35, cloud_coverage=0.36, moon_size_deg=2.2):
    """Configures a cinematic starry Night sky with glowing cratered Moon, halo & moonlit clouds."""
    world = scene.world or bpy.data.worlds.new("StudioNightSky")
    scene.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg  = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = sky_strength

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    moon_dir = _dir_from_elev_az(moon_elev, moon_az)
    c_alpha, moon_dot, hor_mask = _add_cloud_plane_nodes(nt, tc.outputs["Generated"], moon_dir, cloud_cov=cloud_coverage, scale_base=0.32)

    # 1. Deep night sky vertical gradient (`horizon #13233e -> zenith #030710`)
    mr_sky = nt.nodes.new("ShaderNodeMapRange"); mr_sky.clamp = True
    mr_sky.inputs["From Min"].default_value = 0.0
    mr_sky.inputs["From Max"].default_value = 0.65
    nt.links.new(sep.outputs["Z"], mr_sky.inputs["Value"])

    mix_grad = nt.nodes.new("ShaderNodeMix"); mix_grad.data_type = "RGBA"
    mix_grad.inputs["A"].default_value = _hex("#142542")
    mix_grad.inputs["B"].default_value = _hex("#03060f")
    nt.links.new(mr_sky.outputs["Result"], mix_grad.inputs["Factor"])

    # 2. Multi-scale sharp Starfield (`Voronoi F1`) hidden behind clouds & below horizon
    v_fine = nt.nodes.new("ShaderNodeTexVoronoi"); v_fine.inputs["Scale"].default_value = 260.0
    nt.links.new(tc.outputs["Generated"], v_fine.inputs["Vector"])
    mr_sf = nt.nodes.new("ShaderNodeMapRange"); mr_sf.clamp = True
    mr_sf.inputs["From Min"].default_value = 0.0; mr_sf.inputs["From Max"].default_value = 0.042
    mr_sf.inputs["To Min"].default_value = 1.6; mr_sf.inputs["To Max"].default_value = 0.0
    nt.links.new(v_fine.outputs["Distance"], mr_sf.inputs["Value"])

    v_brt = nt.nodes.new("ShaderNodeTexVoronoi"); v_brt.inputs["Scale"].default_value = 88.0
    nt.links.new(tc.outputs["Generated"], v_brt.inputs["Vector"])
    mr_sb = nt.nodes.new("ShaderNodeMapRange"); mr_sb.clamp = True
    mr_sb.inputs["From Min"].default_value = 0.0; mr_sb.inputs["From Max"].default_value = 0.026
    mr_sb.inputs["To Min"].default_value = 2.8; mr_sb.inputs["To Max"].default_value = 0.0
    nt.links.new(v_brt.outputs["Distance"], mr_sb.inputs["Value"])

    add_st = nt.nodes.new("ShaderNodeMath"); add_st.operation = "ADD"
    nt.links.new(mr_sf.outputs["Result"], add_st.inputs[0]); nt.links.new(mr_sb.outputs["Result"], add_st.inputs[1])

    inv_c = nt.nodes.new("ShaderNodeMath"); inv_c.operation = "SUBTRACT"; inv_c.inputs[0].default_value = 1.0
    nt.links.new(c_alpha, inv_c.inputs[1])
    st_mask = nt.nodes.new("ShaderNodeMath"); st_mask.operation = "MULTIPLY"
    nt.links.new(hor_mask, st_mask.inputs[0]); nt.links.new(inv_c.outputs["Value"], st_mask.inputs[1])

    st_vis = nt.nodes.new("ShaderNodeMath"); st_vis.operation = "MULTIPLY"
    nt.links.new(add_st.outputs["Value"], st_vis.inputs[0]); nt.links.new(st_mask.outputs["Value"], st_vis.inputs[1])

    # Tint stars soft warm-white
    star_col = nt.nodes.new("ShaderNodeMix"); star_col.data_type = "RGBA"
    star_col.inputs["A"].default_value = (0, 0, 0, 1); star_col.inputs["B"].default_value = _hex("#eef4ff")
    nt.links.new(st_vis.outputs["Value"], star_col.inputs["Factor"]); star_col.clamp_factor = False

    add_sky_st = nt.nodes.new("ShaderNodeMix"); add_sky_st.data_type = "RGBA"; add_sky_st.blend_type = "ADD"
    add_sky_st.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_grad.outputs["Result"], add_sky_st.inputs["A"])
    nt.links.new(star_col.outputs["Result"], add_sky_st.inputs["B"])

    # 3. Realistic Textured Moon Disc + Atmospheric Moonlight Halo
    cos_r = math.cos(math.radians(moon_size_deg))
    mr_disc = nt.nodes.new("ShaderNodeMapRange"); mr_disc.clamp = True
    mr_disc.inputs["From Min"].default_value = cos_r - 0.0005
    mr_disc.inputs["From Max"].default_value = cos_r + 0.0002
    nt.links.new(moon_dot, mr_disc.inputs["Value"])

    # Lunar mares noise texture on Moon disc
    m_noise = nt.nodes.new("ShaderNodeTexNoise"); m_noise.inputs["Scale"].default_value = 34.0; m_noise.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Generated"], m_noise.inputs["Vector"])
    mr_mare = nt.nodes.new("ShaderNodeMapRange"); mr_mare.clamp = True
    mr_mare.inputs["From Min"].default_value = 0.35; mr_mare.inputs["From Max"].default_value = 0.72
    mr_mare.inputs["To Min"].default_value = 1.25; mr_mare.inputs["To Max"].default_value = 2.60
    nt.links.new(m_noise.outputs["Fac"], mr_mare.inputs["Value"])

    disc_lit = nt.nodes.new("ShaderNodeMath"); disc_lit.operation = "MULTIPLY"
    nt.links.new(mr_disc.outputs["Result"], disc_lit.inputs[0]); nt.links.new(mr_mare.outputs["Result"], disc_lit.inputs[1])

    # Atmospheric soft halo around Moon (`tighter falloff`)
    mr_halo = nt.nodes.new("ShaderNodeMapRange"); mr_halo.clamp = True
    mr_halo.inputs["From Min"].default_value = 0.90; mr_halo.inputs["From Max"].default_value = 1.0
    nt.links.new(moon_dot, mr_halo.inputs["Value"])
    pw_halo = nt.nodes.new("ShaderNodeMath"); pw_halo.operation = "POWER"; pw_halo.inputs[1].default_value = 7.5
    nt.links.new(mr_halo.outputs["Result"], pw_halo.inputs[0])

    # Composite Moon disc + halo (`behind heavy clouds!`)
    moon_mix = nt.nodes.new("ShaderNodeMix"); moon_mix.data_type = "RGBA"; moon_mix.blend_type = "ADD"
    moon_mix.inputs["Factor"].default_value = 1.0
    nt.links.new(add_sky_st.outputs["Result"], moon_mix.inputs["A"])
    halo_col = nt.nodes.new("ShaderNodeMix"); halo_col.data_type = "RGBA"
    halo_col.inputs["A"].default_value = (0, 0, 0, 1); halo_col.inputs["B"].default_value = _hex("#4e76b8")
    nt.links.new(pw_halo.outputs["Value"], halo_col.inputs["Factor"])
    nt.links.new(halo_col.outputs["Result"], moon_mix.inputs["B"])

    disc_col = nt.nodes.new("ShaderNodeMix"); disc_col.data_type = "RGBA"; disc_col.clamp_factor = False
    disc_col.inputs["A"].default_value = (0, 0, 0, 1); disc_col.inputs["B"].default_value = _hex("#f4f6fc")
    nt.links.new(disc_lit.outputs["Value"], disc_col.inputs["Factor"])
    moon_add = nt.nodes.new("ShaderNodeMix"); moon_add.data_type = "RGBA"; moon_add.blend_type = "ADD"
    moon_add.inputs["Factor"].default_value = 1.0
    nt.links.new(moon_mix.outputs["Result"], moon_add.inputs["A"])
    nt.links.new(disc_col.outputs["Result"], moon_add.inputs["B"])

    # 4. Moonlit Night Clouds (`dark navy shadows + silver-blue rim facing Moon`)
    mr_mrim = nt.nodes.new("ShaderNodeMapRange"); mr_mrim.clamp = True
    mr_mrim.inputs["From Min"].default_value = -0.1; mr_mrim.inputs["From Max"].default_value = 0.94
    nt.links.new(moon_dot, mr_mrim.inputs["Value"])
    mix_nc = nt.nodes.new("ShaderNodeMix"); mix_nc.data_type = "RGBA"
    mix_nc.inputs["A"].default_value = _hex("#0a1222")
    mix_nc.inputs["B"].default_value = _hex("#4d6e9e")
    nt.links.new(mr_mrim.outputs["Result"], mix_nc.inputs["Factor"])

    final_sky = nt.nodes.new("ShaderNodeMix"); final_sky.data_type = "RGBA"
    nt.links.new(c_alpha, final_sky.inputs["Factor"])
    nt.links.new(moon_add.outputs["Result"], final_sky.inputs["A"])
    nt.links.new(mix_nc.outputs["Result"], final_sky.inputs["B"])

    nt.links.new(final_sky.outputs["Result"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Synced directional silver-blue MoonKey
    if "SunKey" in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects["SunKey"], do_unlink=True)
    _sync_directional_light(scene, "MoonKey", moon_dir, energy=moon_energy, color=(0.64, 0.80, 1.0), angle_deg=3.5)
    return scene


def set_world_mode(scene, mode="day", elev=None, az=None, cloud_coverage=None):
    """Convenience switcher: `day`, `sunset`, or `night`."""
    if mode == "night":
        return apply_realistic_night_sky(
            scene,
            moon_elev=26.0 if elev is None else elev,
            moon_az=102.0 if az is None else az,
            cloud_coverage=0.36 if cloud_coverage is None else cloud_coverage,
        )
    if mode == "sunset":
        return apply_realistic_day_sky(
            scene,
            sun_elev=8.5 if elev is None else elev,
            sun_az=96.0 if az is None else az,
            sky_strength=0.68,
            sun_energy=2.4,
            cloud_coverage=0.45 if cloud_coverage is None else cloud_coverage,
            warm_sunset=True,
        )
    return apply_realistic_day_sky(
        scene,
        sun_elev=28.0 if elev is None else elev,
        sun_az=96.0 if az is None else az,
        sky_strength=0.78,
        sun_energy=3.0,
        cloud_coverage=0.42 if cloud_coverage is None else cloud_coverage,
        warm_sunset=False,
    )
