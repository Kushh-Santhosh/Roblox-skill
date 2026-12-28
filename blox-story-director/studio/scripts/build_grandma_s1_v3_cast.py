"""Exports V3 Starter_Blocky_Rig Scene 1 cast for Grandma Video Demo (`noah_v3`, `grandma_rose_v3`, `ben_v3`)
using baked 2K UV clothes, matte multi-ribbon messy fringe / silver bun hair, and Starter Head meshes!
"""
import json
import math
import os
import sys
import numpy as np
import bpy

STUDIO = __import__("os").environ.get("STUDIO_ROOT", str(__import__("pathlib").Path(__file__).resolve().parents[1]))
THREE_SCRIPTS = os.path.join(STUDIO, "three_studio/scripts")
NPC_DIR = os.path.join(STUDIO, "01_CHARACTERS/NPCs")
OUT_CHARS = os.path.join(STUDIO, "three_studio/public/v2/chars")

for p in (THREE_SCRIPTS, NPC_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from build_roblox_cinema_v3 import (
    _make_strand_hair_textures,
    _make_uv_garment_textures,
    mat_uv_baked,
    _build_base_r15_body,
    _build_box_uv_part,
    _create_flat_hair_ribbon,
    mat_solid,
    _box,
    _cyl,
)
from build_main_char import _sphere


def _noah_hoodie_detail(rgb, n_arr, S):
    mid = S // 2
    rgb[:, mid - 2:mid + 2] *= 0.65
    rgb[int(S * 0.05):int(S * 0.14), :] *= 0.80
    rgb[int(S * 0.38):int(S * 0.40), int(S * 0.20):int(S * 0.80)] *= 0.58
    rgb[int(S * 0.14):int(S * 0.38), int(S * 0.20):int(S * 0.80)] *= 0.90
    return rgb, n_arr


def _grandma_cardigan_detail(rgb, n_arr, S):
    c0, c1 = int(S * 0.34), int(S * 0.66)
    rgb[:, c0:c1] = np.clip(rgb[:, c0:c1] * 0.30 + np.array([0.92, 0.88, 0.82]) * 0.72, 0, 1)
    rgb[:, c0 - 4:c0] *= 0.68
    rgb[:, c1:c1 + 4] *= 0.68
    for by in (int(S * 0.25), int(S * 0.48), int(S * 0.70)):
        rgb[by - 6:by + 6, c0 - 16:c0 - 4] = [0.75, 0.62, 0.82]
    return rgb, n_arr


def build_noah_v3(name="noah_v3"):
    skin_m = mat_solid(f"{name}_Skin", "#e6ab86", roughness=0.52, sss=0.14, spec=0.22)
    h_a, h_n = _make_strand_hair_textures(name, (0.28, 0.14, 0.07), (0.46, 0.25, 0.13), (0.14, 0.06, 0.03))
    hair_m = mat_uv_baked(f"{name}_Hair", h_a, h_n, roughness=0.76, sheen=0.45, spec=0.18)

    hood_a, hood_n = _make_uv_garment_textures(f"{name}_Hood", "knit_fleece", (0.18, 0.36, 0.66), _noah_hoodie_detail)
    slv_a, slv_n = _make_uv_garment_textures(f"{name}_Slv", "knit_fleece", (0.18, 0.36, 0.66))
    jns_a, jns_n = _make_uv_garment_textures(f"{name}_Jeans", "denim", (0.21, 0.33, 0.49))
    sho_a, sho_n = _make_uv_garment_textures(f"{name}_Shoe", "brown_leather", (0.90, 0.91, 0.94))

    torso_m = mat_uv_baked(f"{name}_TorsoMat", hood_a, hood_n, roughness=0.82, sheen=0.42)
    sleeve_m = mat_uv_baked(f"{name}_SlvMat", slv_a, slv_n, roughness=0.82, sheen=0.42)
    pant_m = mat_uv_baked(f"{name}_PantMat", jns_a, jns_n, roughness=0.78, sheen=0.28)
    shoe_m = mat_uv_baked(f"{name}_ShoeMat", sho_a, sho_n, roughness=0.46, sheen=0.10)
    sole_m = mat_solid(f"{name}_Sole", "#244472", roughness=0.52)

    root, pelvis, torso_j, neck_j = _build_base_r15_body(
        name, skin_m, torso_m, sleeve_m, pant_m, shoe_m, sole_m, scale=0.88
    )
    cuff_m = mat_solid(f"{name}_Cuff", "#1d3b69", roughness=0.78, spec=0.18)
    cord_m = mat_solid(f"{name}_Cord", "#f2ede3", roughness=0.6)
    _box(f"{name}_HoodCollar", (0.68, 0.24, 0.26), (0, 0.24, 0.90), torso_m, bevel=0.04, parent=torso_j)
    _cyl(f"{name}_CordL", 0.014, 0.014, 0.24, (-0.11, -0.25, 0.80), cord_m, parent=torso_j)
    _cyl(f"{name}_CordR", 0.014, 0.014, 0.24, (0.11, -0.25, 0.80), cord_m, parent=torso_j)
    for side in ("L", "R"):
        elb = bpy.data.objects.get(f"{name}_Elbow_{side}")
        if elb:
            _build_box_uv_part(f"{name}_Cuff_{side}", (0.46, 0.47, 0.10), (0, 0, -0.28), cuff_m, elb, bevel=0.025)

    _sphere(f"{name}_HairSkull", 0.366, (0, 0.052, 0.50), hair_m, scale=(1.01, 1.02, 0.74), parent=neck_j)
    _sphere(f"{name}_HairBack", 0.368, (0, 0.12, 0.40), hair_m, scale=(1.01, 0.88, 0.82), parent=neck_j)
    idx = 0
    for i in range(16):
        ang = -1.32 + (i / 15.0) * 2.64
        sweep = 0.14 * math.sin(i * 1.1) + (0.06 if i < 8 else -0.06)
        edge_drop = 0.28 if abs(ang) > 0.95 else 0.19 + 0.035 * math.sin(i * 2.2)
        r0 = 0.348 + (i % 3) * 0.012
        pts = [(math.sin(ang + sweep * (s/4.0)) * (r0 + 0.046 * math.sin((s/4.0)*math.pi*0.72)),
                -math.cos(ang + sweep * (s/4.0)) * (r0 + 0.046 * math.sin((s/4.0)*math.pi*0.72)),
                0.70 - edge_drop * ((s/4.0) ** 1.12)) for s in range(5)]
        _create_flat_hair_ribbon(f"{name}_Bang_{idx:02d}", pts, 0.072, 0.007, hair_m, neck_j)
        idx += 1
    for i in range(20):
        ang = -3.1 + (i / 19.0) * 6.2
        r0 = 0.35 + (i % 2) * 0.025
        pts = [(math.sin(ang + 0.15*math.sin(i*0.9)*(s/4.0)) * r0 * (0.08 + 1.05*(s/4.0)),
                -math.cos(ang + 0.15*math.sin(i*0.9)*(s/4.0)) * r0 * (0.08 + 1.05*(s/4.0)) + 0.02,
                0.79 - 0.29 * ((s/4.0) ** 1.40)) for s in range(5)]
        _create_flat_hair_ribbon(f"{name}_HairLayer_{idx:02d}", pts, 0.098, 0.018, hair_m, neck_j)
        idx += 1
    return root


def build_ben_v3(name="ben_v3"):
    skin_m = mat_solid(f"{name}_Skin", "#ecc0a2", roughness=0.52, sss=0.14, spec=0.22)
    h_a, h_n = _make_strand_hair_textures(name, (0.68, 0.50, 0.28), (0.86, 0.68, 0.42), (0.42, 0.30, 0.14))
    hair_m = mat_uv_baked(f"{name}_Hair", h_a, h_n, roughness=0.76, sheen=0.45, spec=0.18)

    hood_a, hood_n = _make_uv_garment_textures(f"{name}_Hood", "knit_fleece", (0.34, 0.22, 0.15), _noah_hoodie_detail)
    slv_a, slv_n = _make_uv_garment_textures(f"{name}_Slv", "knit_fleece", (0.88, 0.84, 0.76))
    jns_a, jns_n = _make_uv_garment_textures(f"{name}_Jeans", "denim", (0.20, 0.22, 0.26))
    sho_a, sho_n = _make_uv_garment_textures(f"{name}_Shoe", "brown_leather", (0.32, 0.18, 0.10))

    torso_m = mat_uv_baked(f"{name}_TorsoMat", hood_a, hood_n, roughness=0.80, sheen=0.38)
    sleeve_m = mat_uv_baked(f"{name}_SlvMat", slv_a, slv_n, roughness=0.80, sheen=0.38)
    pant_m = mat_uv_baked(f"{name}_PantMat", jns_a, jns_n, roughness=0.78, sheen=0.26)
    shoe_m = mat_uv_baked(f"{name}_ShoeMat", sho_a, sho_n, roughness=0.55, sheen=0.10)
    sole_m = mat_solid(f"{name}_Sole", "#eef0f2", roughness=0.45)

    root, pelvis, torso_j, neck_j = _build_base_r15_body(
        name, skin_m, torso_m, sleeve_m, pant_m, shoe_m, sole_m, scale=0.88
    )
    _sphere(f"{name}_HairSkull", 0.366, (0, 0.052, 0.50), hair_m, scale=(1.01, 1.02, 0.74), parent=neck_j)
    _sphere(f"{name}_HairBack", 0.368, (0, 0.12, 0.40), hair_m, scale=(1.01, 0.88, 0.82), parent=neck_j)
    idx = 0
    for i in range(16):
        ang = -1.32 + (i / 15.0) * 2.64
        sweep = 0.14 * math.sin(i * 1.1) + (0.06 if i < 8 else -0.06)
        edge_drop = 0.28 if abs(ang) > 0.95 else 0.19 + 0.035 * math.sin(i * 2.2)
        r0 = 0.348 + (i % 3) * 0.012
        pts = [(math.sin(ang + sweep * (s/4.0)) * (r0 + 0.046 * math.sin((s/4.0)*math.pi*0.72)),
                -math.cos(ang + sweep * (s/4.0)) * (r0 + 0.046 * math.sin((s/4.0)*math.pi*0.72)),
                0.70 - edge_drop * ((s/4.0) ** 1.12)) for s in range(5)]
        _create_flat_hair_ribbon(f"{name}_Bang_{idx:02d}", pts, 0.072, 0.007, hair_m, neck_j)
        idx += 1
    for i in range(20):
        ang = -3.1 + (i / 19.0) * 6.2
        r0 = 0.35 + (i % 2) * 0.025
        pts = [(math.sin(ang + 0.15*math.sin(i*0.9)*(s/4.0)) * r0 * (0.08 + 1.05*(s/4.0)),
                -math.cos(ang + 0.15*math.sin(i*0.9)*(s/4.0)) * r0 * (0.08 + 1.05*(s/4.0)) + 0.02,
                0.79 - 0.29 * ((s/4.0) ** 1.40)) for s in range(5)]
        _create_flat_hair_ribbon(f"{name}_HairLayer_{idx:02d}", pts, 0.098, 0.018, hair_m, neck_j)
        idx += 1
    return root


def build_grandma_rose_v3(name="grandma_rose_v3"):
    skin_m = mat_solid(f"{name}_Skin", "#edd0be", roughness=0.55, sss=0.12, spec=0.20)
    h_a, h_n = _make_strand_hair_textures(name, (0.78, 0.78, 0.81), (0.92, 0.92, 0.94), (0.56, 0.56, 0.60))
    hair_m = mat_uv_baked(f"{name}_Hair", h_a, h_n, roughness=0.72, sheen=0.45, spec=0.16)

    card_a, card_n = _make_uv_garment_textures(f"{name}_Card", "knit_fleece", (0.58, 0.44, 0.72), _grandma_cardigan_detail)
    slv_a, slv_n = _make_uv_garment_textures(f"{name}_Slv", "knit_fleece", (0.58, 0.44, 0.72))
    pnt_a, pnt_n = _make_uv_garment_textures(f"{name}_Pants", "linen", (0.20, 0.21, 0.26))
    sho_a, sho_n = _make_uv_garment_textures(f"{name}_Shoe", "brown_leather", (0.24, 0.16, 0.14))

    torso_m = mat_uv_baked(f"{name}_TorsoMat", card_a, card_n, roughness=0.84, sheen=0.46)
    sleeve_m = mat_uv_baked(f"{name}_SlvMat", slv_a, slv_n, roughness=0.84, sheen=0.46)
    pant_m = mat_uv_baked(f"{name}_PantMat", pnt_a, pnt_n, roughness=0.80, sheen=0.22)
    shoe_m = mat_uv_baked(f"{name}_ShoeMat", sho_a, sho_n, roughness=0.58, sheen=0.10)
    sole_m = mat_solid(f"{name}_Sole", "#1b1c20", roughness=0.55)

    root, pelvis, torso_j, neck_j = _build_base_r15_body(
        name, skin_m, torso_m, sleeve_m, pant_m, shoe_m, sole_m, scale=0.92
    )
    pearl_m = mat_solid(f"{name}_Pearl", "#f6f2eb", roughness=0.22, spec=0.65)
    cuff_m = mat_solid(f"{name}_Cuff", "#efe9df", roughness=0.80)
    for side in ("L", "R"):
        elb = bpy.data.objects.get(f"{name}_Elbow_{side}")
        if elb:
            _build_box_uv_part(f"{name}_Cuff_{side}", (0.455, 0.465, 0.08), (0, 0, -0.28), cuff_m, elb, bevel=0.022)
    for p_idx in range(-2, 3):
        _sphere(f"{name}_Pearl_{p_idx+2}", 0.028, (p_idx * 0.055, -0.245, 0.90 - abs(p_idx) * 0.015), pearl_m, parent=torso_j)

    # Silver-grey matte wavy cap + back bun + temple-swept silver curtains (`100% clear of eyes & glasses!`)
    _sphere(f"{name}_HairSkull", 0.376, (0, 0.035, 0.51), hair_m, scale=(1.01, 1.03, 0.73), parent=neck_j)
    _sphere(f"{name}_HairBun", 0.165, (0, 0.42, 0.44), hair_m, scale=(1.05, 0.85, 1.05), parent=neck_j)
    idx = 0
    for side in (-1, 1):
        for k in range(5):
            pts = []
            for s in range(6):
                u = s / 5.0
                ang = side * (0.42 + k * 0.26 + 0.72 * (u ** 0.75))
                r = 0.16 + 0.245 * math.sin(min(1.0, u * 1.6) * math.pi * 0.5)
                pts.append((math.sin(ang) * r, -math.cos(ang) * r + 0.04, 0.76 - 0.66 * (u ** 1.25)))
            _create_flat_hair_ribbon(f"{name}_WaveLock_{idx:02d}", pts, 0.082, 0.018, hair_m, neck_j)
            idx += 1

    # Crisp dark wireframe reading glasses sized cleanly around airbrushed eyes (`no iris overlap!`)
    gl_m = mat_solid(f"{name}_Glasses", "#262830", roughness=0.30, spec=0.6)
    for sx in (-1, 1):
        ex = sx * 0.145
        _box(f"{name}_GlTop_{sx}", (0.20, 0.018, 0.018), (ex, -0.352, 0.425), gl_m, bevel=0.004, parent=neck_j)
        _box(f"{name}_GlBot_{sx}", (0.20, 0.018, 0.016), (ex, -0.352, 0.265), gl_m, bevel=0.004, parent=neck_j)
        _box(f"{name}_GlOut_{sx}", (0.018, 0.018, 0.175), (ex + sx * 0.092, -0.352, 0.345), gl_m, bevel=0.004, parent=neck_j)
        _box(f"{name}_GlIn_{sx}", (0.018, 0.018, 0.175), (ex - sx * 0.092, -0.352, 0.345), gl_m, bevel=0.004, parent=neck_j)
    _box(f"{name}_GlBridge", (0.10, 0.016, 0.016), (0, -0.352, 0.375), gl_m, bevel=0.003, parent=neck_j)
    return root


meta_p = os.path.join(OUT_CHARS, "cast_meta.json")
cast_meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}

for slug, fn, skin in [
    ("noah_v3", build_noah_v3, "#e6ab86"),
    ("grandma_rose_v3", build_grandma_rose_v3, "#edd0be"),
    ("ben_v3", build_ben_v3, "#ecc0a2"),
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fn(slug)
    try: bpy.ops.file.pack_all()
    except Exception: pass
    glb_p = os.path.join(OUT_CHARS, f"{slug}_blender.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_p,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_image_format="JPEG",
        export_jpeg_quality=90,
    )
    cast_meta[slug] = skin
    print(f"V3 SCENE1 GLB OK: {glb_p} ({os.path.getsize(glb_p)//1024} KB)")

with open(meta_p, "w") as f:
    json.dump(cast_meta, f, indent=2)
