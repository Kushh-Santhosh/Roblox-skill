"""
Blender 5.3+ Procedural Asset Builder & Preview Renderer for Storoblox Phase 6C.
Constructs detailed, beveled, UV-mapped, multi-material PBR GLBs with optional
Cycles preview thumbnails. Never uses raw un-beveled cubes as final hero assets.

Usage:
  Blender --background --python scripts/procedural_6c_builder.py -- \
    --recipe abandoned_school_desk \
    --out public/assets_6c/procedural/abandoned_school_desk.glb \
    --preview public/assets_6c/previews/abandoned_school_desk.png \
    --abandoned 1 --seed 7 --variant 0 --tex-dir public/v2/tex
"""
import argparse
import json
import math
import os
import random
import sys
import bpy
import bmesh
from mathutils import Euler, Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--recipe", default="custom_prop")
    p.add_argument("--convert-gltf", default="")
    p.add_argument("--out", required=True)
    p.add_argument("--preview", default="")
    p.add_argument("--preview-size", type=int, default=320)
    p.add_argument("--abandoned", type=int, default=1)
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--variant", type=int, default=0)
    p.add_argument("--tex-dir", default="")
    p.add_argument("--tex-max-px", type=int, default=512)
    p.add_argument("--scale-x", type=float, default=1.0)
    p.add_argument("--scale-y", type=float, default=1.0)
    p.add_argument("--scale-z", type=float, default=1.0)
    p.add_argument("--target-w", type=float, default=0.0)
    p.add_argument("--target-h", type=float, default=0.0)
    p.add_argument("--target-d", type=float, default=0.0)
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_hex(h: str):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(c):
        return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (lin(r), lin(g), lin(b), 1.0)


def make_pbr_mat(name, base_hex, tex_dir="", tex_prefix="", rough=0.72, metal=0.0, uv_scale=2.0, emit_hex=None, emit_strength=0.0, tint_factor=0.65):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal

    base_rgba = srgb_hex(base_hex)
    diff_path = os.path.join(tex_dir, f"{tex_prefix}_diff.jpg") if tex_dir and tex_prefix else ""
    nor_path = os.path.join(tex_dir, f"{tex_prefix}_nor.png") if tex_dir and tex_prefix else ""
    rough_path = os.path.join(tex_dir, f"{tex_prefix}_rough.jpg") if tex_dir and tex_prefix else ""

    if diff_path and os.path.exists(diff_path):
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

        t_diff = nt.nodes.new("ShaderNodeTexImage")
        t_diff.image = bpy.data.images.load(diff_path, check_existing=True)
        nt.links.new(mp.outputs["Vector"], t_diff.inputs["Vector"])

        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = tint_factor
        mix.inputs[7].default_value = base_rgba
        nt.links.new(t_diff.outputs["Color"], mix.inputs[6])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

        if os.path.exists(nor_path):
            t_nor = nt.nodes.new("ShaderNodeTexImage")
            t_nor.image = bpy.data.images.load(nor_path, check_existing=True)
            t_nor.image.colorspace_settings.name = "Non-Color"
            nt.links.new(mp.outputs["Vector"], t_nor.inputs["Vector"])
            n_map = nt.nodes.new("ShaderNodeNormalMap")
            n_map.inputs["Strength"].default_value = 0.65
            nt.links.new(t_nor.outputs["Color"], n_map.inputs["Color"])
            nt.links.new(n_map.outputs["Normal"], bsdf.inputs["Normal"])

        if os.path.exists(rough_path):
            t_r = nt.nodes.new("ShaderNodeTexImage")
            t_r.image = bpy.data.images.load(rough_path, check_existing=True)
            t_r.image.colorspace_settings.name = "Non-Color"
            nt.links.new(mp.outputs["Vector"], t_r.inputs["Vector"])
            nt.links.new(t_r.outputs["Color"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Base Color"].default_value = base_rgba

    if emit_hex and emit_strength > 0:
        bsdf.inputs["Emission Color"].default_value = srgb_hex(emit_hex)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


def add_bevel_box(name, size, loc, mat, rot=(0.0, 0.0, 0.0), bevel_w=0.008, segs=2, parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel_w, min(size) * 0.25), segments=segs, affect="EDGES")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    unwrap_box_uv(obj)
    return obj


def add_cylinder_part(name, radius, depth, loc, mat, rot=(0.0, 0.0, 0.0), verts=16, parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=radius, radius2=radius, depth=depth)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    unwrap_box_uv(obj)
    return obj


def unwrap_box_uv(obj):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if ay >= ax and ay >= az:
                u, v = co.x, co.z
            elif ax >= ay and ax >= az:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.y
            loop[uv_layer].uv = (u + 0.5, v + 0.5)
    bm.to_mesh(mesh)
    bm.free()


def build_abandoned_school_desk(root, mats, abandoned, rng):
    w, d, h = 0.86, 0.58, 0.76
    top_tilt_z = rng.uniform(-0.04, 0.04) if abandoned else 0.0
    # Wooden desktop (main + recessed pencil groove trim + edge lip)
    add_bevel_box("DeskTopMain", (w, d, 0.032), (0, 0, h - 0.016), mats["wood_worn"], (0, top_tilt_z, 0), bevel_w=0.008, segs=2, parent=root)
    add_bevel_box("DeskPencilTray", (w * 0.65, 0.045, 0.012), (0, d * 0.34, h + 0.002), mats["wood_trim"], (0, top_tilt_z, 0), bevel_w=0.004, parent=root)
    # Book cubby box underneath
    cubby_h = 0.11
    cubby_z = h - 0.032 - cubby_h * 0.5
    add_bevel_box("DeskCubbyBottom", (w - 0.08, d - 0.08, 0.016), (0, 0, cubby_z - cubby_h * 0.5 + 0.008), mats["metal"], bevel_w=0.003, parent=root)
    add_bevel_box("DeskCubbyBack", (w - 0.08, 0.016, cubby_h), (0, d * 0.5 - 0.048, cubby_z), mats["metal"], bevel_w=0.003, parent=root)
    add_bevel_box("DeskCubbySideL", (0.016, d - 0.08, cubby_h), (-w * 0.5 + 0.048, 0, cubby_z), mats["metal"], bevel_w=0.003, parent=root)
    add_bevel_box("DeskCubbySideR", (0.016, d - 0.08, cubby_h), (w * 0.5 - 0.048, 0, cubby_z), mats["metal"], bevel_w=0.003, parent=root)
    # 4 Tubular steel legs + rubber feet + side crossbars
    leg_x, leg_y = w * 0.5 - 0.065, d * 0.5 - 0.065
    leg_h = h - 0.035
    for idx, (lx, ly) in enumerate([(-leg_x, -leg_y), (leg_x, -leg_y), (-leg_x, leg_y), (leg_x, leg_y)]):
        add_cylinder_part(f"DeskLeg_{idx}", 0.017, leg_h, (lx, ly, leg_h * 0.5 + 0.015), mats["metal"], parent=root)
        add_cylinder_part(f"DeskFootCap_{idx}", 0.022, 0.03, (lx, ly, 0.015), mats["rubber"], parent=root)
    for sx in (-leg_x, leg_x):
        add_cylinder_part(f"DeskBrace_{sx:.2f}", 0.011, d - 0.14, (sx, 0, 0.22), mats["metal"], rot=(math.pi * 0.5, 0, 0), parent=root)
    add_cylinder_part("DeskRearCrossbar", 0.011, w - 0.14, (0, leg_y, 0.22), mats["metal"], rot=(0, math.pi * 0.5, 0), parent=root)
    # Modest pencil prop on desktop
    add_cylinder_part("DeskPencil", 0.005, 0.17, (0.14, 0.08, h + 0.006), mats["accent"], rot=(0.2, math.pi * 0.5, 0.45), verts=8, parent=root)


def build_abandoned_school_chair(root, mats, abandoned, rng):
    seat_h = 0.44
    w, d = 0.46, 0.46
    # Contoured beveled seat
    add_bevel_box("ChairSeat", (w, d, 0.028), (0, 0, seat_h), mats["wood_worn"], bevel_w=0.009, segs=3, parent=root)
    # 4 legs + foot glides
    lx, ly = w * 0.5 - 0.045, d * 0.5 - 0.045
    for idx, (px, py) in enumerate([(-lx, -ly), (lx, -ly), (-lx, ly), (lx, ly)]):
        add_cylinder_part(f"ChairLeg_{idx}", 0.015, seat_h - 0.01, (px, py, (seat_h - 0.01) * 0.5 + 0.01), mats["metal"], parent=root)
        add_cylinder_part(f"ChairFoot_{idx}", 0.02, 0.024, (px, py, 0.012), mats["rubber"], parent=root)
    # Side braces + backrest uprights
    for sx in (-lx, lx):
        add_cylinder_part(f"ChairPost_{sx:.2f}", 0.015, 0.44, (sx, ly, seat_h + 0.22), mats["metal"], rot=(-0.08, 0, 0), parent=root)
    back_tilt = 0.06 if abandoned else 0.0
    add_bevel_box("ChairBackUpper", (w - 0.02, 0.024, 0.13), (0, ly + 0.02, seat_h + 0.36), mats["wood_worn"], rot=(-0.08, back_tilt, 0), bevel_w=0.008, segs=2, parent=root)
    add_bevel_box("ChairBackLower", (w - 0.02, 0.022, 0.09), (0, ly + 0.012, seat_h + 0.20), mats["wood_trim"], rot=(-0.08, 0, 0), bevel_w=0.006, segs=2, parent=root)


def build_damaged_school_locker(root, mats, abandoned, rng):
    bays = 3
    bay_w, depth, height = 0.46, 0.48, 1.98
    total_w = bays * bay_w
    add_bevel_box("LockerPlinth", (total_w, depth - 0.02, 0.09), (0, 0.01, 0.045), mats["rubber"], bevel_w=0.004, parent=root)
    add_bevel_box("LockerBody", (total_w, depth - 0.025, height - 0.09), (0, 0.02, 0.09 + (height - 0.09) * 0.5), mats["metal"], bevel_w=0.008, segs=2, parent=root)
    add_bevel_box("LockerTopTrim", (total_w + 0.02, depth, 0.03), (0, 0.01, height + 0.015), mats["metal"], bevel_w=0.006, parent=root)

    for b in range(bays):
        cx = (b - 1) * bay_w
        is_ajar = abandoned and b == 1
        door_rot_z = -0.38 if is_ajar else (-0.04 if abandoned and b == 2 else 0.0)
        door_hinge_x = cx - bay_w * 0.5 + 0.025
        pivot = bpy.data.objects.new(f"LockerDoorPivot_{b}", None)
        pivot.location = Vector((door_hinge_x, -depth * 0.5 + 0.015, 0.11 + (height - 0.14) * 0.5))
        pivot.rotation_euler = Euler((0, 0, door_rot_z), "XYZ")
        bpy.context.scene.collection.objects.link(pivot)
        pivot.parent = root

        dw = bay_w - 0.035
        dh = height - 0.14
        add_bevel_box(f"LockerDoor_{b}", (dw, 0.022, dh), (dw * 0.5, 0, 0), mats["locker_door"], bevel_w=0.005, segs=2, parent=pivot)
        for v in range(5):
            vz = dh * 0.36 - v * 0.028
            add_bevel_box(f"LockerVentTop_{b}_{v}", (dw * 0.58, 0.008, 0.01), (dw * 0.5, -0.013, vz), mats["rubber"], bevel_w=0.002, parent=pivot)
            add_bevel_box(f"LockerVentBot_{b}_{v}", (dw * 0.58, 0.008, 0.01), (dw * 0.5, -0.013, -dh * 0.30 - v * 0.028), mats["rubber"], bevel_w=0.002, parent=pivot)
        add_bevel_box(f"LockerHandlePlate_{b}", (0.042, 0.014, 0.12), (dw - 0.055, -0.014, 0.02), mats["accent"], bevel_w=0.004, parent=pivot)
        add_bevel_box(f"LockerNumberPlate_{b}", (0.07, 0.008, 0.035), (dw * 0.5, -0.013, dh * 0.43), mats["paper"], bevel_w=0.002, parent=pivot)


def build_mysterious_notebook(root, mats, abandoned, rng):
    w, d, h = 0.23, 0.31, 0.046
    # Bottom leather cover + ribbed spine + page stack + partially opened top cover + bookmark ribbon
    add_bevel_box("NotebookBackCover", (w, d, 0.008), (0, 0, 0.004), mats["leather"], bevel_w=0.003, segs=2, parent=root)
    add_bevel_box("NotebookPagesBlock", (w - 0.016, d - 0.018, h - 0.016), (0.006, 0, 0.008 + (h - 0.016) * 0.5), mats["paper"], bevel_w=0.002, segs=2, parent=root)
    # 5 fanned curled top pages
    for i in range(4):
        tilt_y = -0.06 - i * 0.04
        add_bevel_box(f"NotebookLeaf_{i}", (w - 0.022, d - 0.024, 0.0025), (0.005, 0, h - 0.008 + i * 0.003), mats["paper"], rot=(0, tilt_y, rng.uniform(-0.01, 0.01)), bevel_w=0.0008, parent=root)
    # Slightly raised front cover + leather strap clasp
    add_bevel_box("NotebookFrontCover", (w, d, 0.008), (-0.004, 0, h + 0.006), mats["leather"], rot=(0, -0.22, 0), bevel_w=0.003, segs=2, parent=root)
    add_cylinder_part("NotebookSpine", 0.022, d, (-w * 0.5 + 0.008, 0, h * 0.5), mats["leather"], rot=(math.pi * 0.5, 0, 0), verts=14, parent=root)
    for rib_y in (-0.11, -0.035, 0.04, 0.11):
        add_bevel_box(f"SpineRib_{rib_y:.2f}", (0.014, 0.012, 0.038), (-w * 0.5 + 0.004, rib_y, h * 0.5), mats["wood_trim"], bevel_w=0.003, parent=root)
    # Red ribbon bookmark peeking out bottom
    add_bevel_box("NotebookBookmark", (0.018, 0.095, 0.002), (0.03, -d * 0.5 - 0.025, 0.016), mats["accent"], rot=(-0.18, 0.04, 0.28), bevel_w=0.0005, parent=root)


def build_scattered_papers(root, mats, abandoned, rng):
    for i in range(6):
        ang = rng.uniform(-0.9, 0.9)
        px = rng.uniform(-0.14, 0.14)
        py = rng.uniform(-0.16, 0.16)
        pz = 0.003 + i * 0.0035
        curl_x = rng.uniform(-0.04, 0.04)
        curl_y = rng.uniform(-0.04, 0.04)
        add_bevel_box(f"PaperSheet_{i}", (0.21, 0.29, 0.0022), (px, py, pz), mats["paper"], rot=(curl_x, curl_y, ang), bevel_w=0.0006, parent=root)
        # Ink line strips so closeups read as written notes
        add_bevel_box(f"PaperTextHint_{i}", (0.14, 0.012, 0.0008), (px, py + 0.05, pz + 0.0014), mats["rubber"], rot=(curl_x, curl_y, ang), bevel_w=0.0002, parent=root)


def build_flickering_ceiling_light(root, mats, abandoned, rng):
    w, d, h = 1.42, 0.34, 0.14
    add_bevel_box("LightCanopy", (w, d, 0.055), (0, 0, h - 0.028), mats["metal"], bevel_w=0.008, segs=2, parent=root)
    for sx in (-w * 0.35, w * 0.35):
        add_cylinder_part(f"LightHangerRod_{sx:.2f}", 0.012, 0.22, (sx, 0, h + 0.11), mats["metal"], parent=root)
    for sx in (-w * 0.5 + 0.03, w * 0.5 - 0.03):
        add_bevel_box(f"LightEndCap_{sx:.2f}", (0.045, d * 0.86, 0.08), (sx, 0, h - 0.065), mats["rubber"], bevel_w=0.004, parent=root)
    add_cylinder_part("TubeActive", 0.02, w - 0.08, (0, -0.065, 0.035), mats["emit_cool"], rot=(0, math.pi * 0.5, 0), verts=16, parent=root)
    add_cylinder_part("TubeDim", 0.02, w - 0.08, (0, 0.065, 0.035), mats["emit_dim"] if abandoned else mats["emit_cool"], rot=(0, math.pi * 0.5, 0), verts=16, parent=root)


def build_broken_chalkboard_wall(root, mats, abandoned, rng):
    w, d, h = 3.6, 0.24, 2.5
    add_bevel_box("ClassroomWallMain", (w, d, h), (0, 0, h * 0.5), mats["plaster"], bevel_w=0.01, segs=2, parent=root)
    add_bevel_box("ClassroomBaseboard", (w + 0.02, 0.04, 0.16), (0, -d * 0.5 - 0.01, 0.08), mats["wood_trim"], bevel_w=0.006, parent=root)
    # Chalkboard slate + 4-piece beveled frame + chalk tray + chalk sticks
    bw, bh = 2.4, 1.15
    bz = 1.48
    add_bevel_box("ChalkboardSlate", (bw, 0.024, bh), (0, -d * 0.5 - 0.012, bz), mats["slate"], bevel_w=0.003, parent=root)
    frame_t = 0.055
    add_bevel_box("ChalkFrameTop", (bw + frame_t * 2, 0.045, frame_t), (0, -d * 0.5 - 0.018, bz + bh * 0.5 + frame_t * 0.5), mats["wood_worn"], bevel_w=0.005, parent=root)
    add_bevel_box("ChalkFrameBot", (bw + frame_t * 2, 0.09, frame_t), (0, -d * 0.5 - 0.04, bz - bh * 0.5 - frame_t * 0.5), mats["wood_worn"], bevel_w=0.005, parent=root)
    add_bevel_box("ChalkFrameL", (frame_t, 0.045, bh), (-bw * 0.5 - frame_t * 0.5, -d * 0.5 - 0.018, bz), mats["wood_worn"], bevel_w=0.005, parent=root)
    add_bevel_box("ChalkFrameR", (frame_t, 0.045, bh), (bw * 0.5 + frame_t * 0.5, -d * 0.5 - 0.018, bz), mats["wood_worn"], bevel_w=0.005, parent=root)
    add_cylinder_part("ChalkStick", 0.008, 0.075, (0.35, -d * 0.5 - 0.055, bz - bh * 0.5 - 0.02), mats["paper"], rot=(0, math.pi * 0.5, 0.2), verts=10, parent=root)


def build_custom_prop(root, mats, abandoned, rng):
    add_bevel_box("PropCrateBody", (0.52, 0.52, 0.44), (0, 0, 0.22), mats["wood_worn"], bevel_w=0.012, segs=3, parent=root)
    for z in (0.07, 0.37):
        add_bevel_box(f"PropStrap_{z:.2f}", (0.54, 0.54, 0.045), (0, 0, z), mats["metal"], bevel_w=0.004, parent=root)
    add_bevel_box("PropLid", (0.55, 0.55, 0.05), (0, 0, 0.455), mats["wood_trim"], rot=(0, 0.04 if abandoned else 0.0, 0), bevel_w=0.008, segs=2, parent=root)


def build_abandoned_classroom_shell(root, mats, abandoned, rng):
    # Enclosed 4-wall + ceiling beam + moonlight-window + floor classroom architecture.
    # Blender +X -> Three +X, Blender +Z -> Three +Y (up), Blender +Y -> Three -Z.
    room_w, room_d, room_h = 8.4, 7.6, 3.35
    wall_t = 0.24
    # Center shifted along Blender -Y (-0.55) so Three.js interior covers z in [-3.25, +4.35]
    cy = -0.55
    rear_y = cy + room_d * 0.5
    front_y = cy - room_d * 0.5

    # Floor planks + concrete edge apron (top surface at Z = 0.04 so GLB min_Y >= 0.0)
    add_bevel_box("ClassroomShellFloor", (room_w + 0.4, room_d + 0.4, 0.04), (0, cy, 0.02), mats["plaster"], bevel_w=0.006, parent=root)

    # Rear chalkboard wall (Blender +Y / Three.js -Z) with slate board, wood frame, chalk tray
    add_bevel_box("ShellRearWall", (room_w, wall_t, room_h), (0, rear_y, room_h * 0.5 + 0.04), mats["plaster"], bevel_w=0.01, segs=2, parent=root)
    add_bevel_box("ShellRearBaseboard", (room_w - 0.1, 0.04, 0.16), (0, rear_y - wall_t * 0.5 - 0.01, 0.12), mats["wood_trim"], bevel_w=0.005, parent=root)
    bw, bh, bz = 2.6, 1.2, 1.56
    add_bevel_box("ShellChalkSlate", (bw, 0.025, bh), (0, rear_y - wall_t * 0.5 - 0.012, bz), mats["slate"], bevel_w=0.003, parent=root)
    ft = 0.06
    add_bevel_box("ShellChalkTop", (bw + ft * 2, 0.048, ft), (0, rear_y - wall_t * 0.5 - 0.018, bz + bh * 0.5 + ft * 0.5), mats["wood_worn"], bevel_w=0.004, parent=root)
    add_bevel_box("ShellChalkTray", (bw + ft * 2, 0.095, ft), (0, rear_y - wall_t * 0.5 - 0.042, bz - bh * 0.5 - ft * 0.5), mats["wood_worn"], bevel_w=0.004, parent=root)
    add_bevel_box("ShellChalkL", (ft, 0.048, bh), (-bw * 0.5 - ft * 0.5, rear_y - wall_t * 0.5 - 0.018, bz), mats["wood_worn"], bevel_w=0.004, parent=root)
    add_bevel_box("ShellChalkR", (ft, 0.048, bh), (bw * 0.5 + ft * 0.5, rear_y - wall_t * 0.5 - 0.018, bz), mats["wood_worn"], bevel_w=0.004, parent=root)

    # Right corridor wall (X = +room_w/2) with structural pilasters & recessed frosted door transom
    right_x = room_w * 0.5
    add_bevel_box("ShellRightWall", (wall_t, room_d, room_h), (right_x, cy, room_h * 0.5 + 0.04), mats["plaster"], bevel_w=0.01, segs=2, parent=root)
    add_bevel_box("ShellRightBaseboard", (0.04, room_d - 0.1, 0.16), (right_x - wall_t * 0.5 - 0.01, cy, 0.12), mats["wood_trim"], bevel_w=0.005, parent=root)
    add_bevel_box("ShellDoorFrame", (0.06, 1.05, 2.2), (right_x - wall_t * 0.5 - 0.02, rear_y - 1.35, 1.14), mats["wood_trim"], bevel_w=0.006, parent=root)
    add_bevel_box("ShellDoorPanel", (0.04, 0.92, 2.1), (right_x - wall_t * 0.5 - 0.03, rear_y - 1.35, 1.09), mats["wood_worn"], bevel_w=0.005, parent=root)
    for py in (cy - 1.8, cy + 0.6):
        add_bevel_box(f"ShellRightPilaster_{py:.1f}", (0.14, 0.28, room_h), (right_x - wall_t * 0.5 - 0.06, py, room_h * 0.5 + 0.04), mats["plaster"], bevel_w=0.008, parent=root)

    # Left wall (X = -room_w/2) with recessed dual moonlight window bays + mullions + sills
    left_x = -room_w * 0.5
    add_bevel_box("ShellLeftApron", (wall_t, room_d, 0.98), (left_x, cy, 0.53), mats["plaster"], bevel_w=0.008, parent=root)
    add_bevel_box("ShellLeftHeader", (wall_t, room_d, 0.78), (left_x, cy, room_h - 0.35), mats["plaster"], bevel_w=0.008, parent=root)
    for idx, (seg_y, seg_len) in enumerate([(rear_y - 0.55, 1.1), (cy, 0.9), (front_y + 0.75, 1.5)]):
        add_bevel_box(f"ShellLeftPillar_{idx}", (wall_t + 0.04, seg_len, room_h - 1.7), (left_x, seg_y, 1.81), mats["plaster"], bevel_w=0.008, parent=root)
    for wy in (cy + 1.45, cy - 1.4):
        add_bevel_box(f"WindowSill_{wy:.1f}", (0.32, 1.9, 0.06), (left_x + 0.04, wy, 1.01), mats["wood_trim"], bevel_w=0.005, parent=root)
        add_bevel_box(f"WindowGlass_{wy:.1f}", (0.02, 1.82, 1.52), (left_x - 0.02, wy, 1.79), mats["glass_moon"], bevel_w=0.001, parent=root)
        for mx in (-0.42, 0.42):
            add_bevel_box(f"WindowMullionV_{wy:.1f}_{mx:.1f}", (0.05, 0.045, 1.55), (left_x + 0.01, wy + mx, 1.80), mats["wood_trim"], bevel_w=0.003, parent=root)
        add_bevel_box(f"WindowMullionH_{wy:.1f}", (0.05, 1.85, 0.045), (left_x + 0.01, wy, 1.84), mats["wood_trim"], bevel_w=0.003, parent=root)

    # Front enclosed wall behind camera (Y = front_y) with double corridor exit doors + noticeboard
    add_bevel_box("ShellFrontWall", (room_w, wall_t, room_h), (0, front_y, room_h * 0.5 + 0.04), mats["plaster"], bevel_w=0.01, segs=2, parent=root)
    add_bevel_box("ShellFrontBoard", (1.8, 0.04, 0.95), (-1.4, front_y + wall_t * 0.5 + 0.02, 1.55), mats["wood_worn"], bevel_w=0.005, parent=root)

    # Overhead ceiling deck + 4 timber/concrete structural ceiling beams
    add_bevel_box("ShellCeilingDeck", (room_w + 0.2, room_d + 0.2, 0.14), (0, cy, room_h + 0.04), mats["plaster"], bevel_w=0.008, parent=root)
    for b_idx, by in enumerate((-2.8, -0.9, 1.0, 2.5)):
        add_bevel_box(f"ShellCeilingBeam_{b_idx}", (room_w - 0.1, 0.22, 0.24), (0, by, room_h - 0.10), mats["wood_trim"], bevel_w=0.008, parent=root)


def render_preview(out_png: str, size: int):
    sc = bpy.context.scene
    # Measure world bounding box across all MESH objects (in Blender Z-up coordinates)
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mn.x, mn.y, mn.z = min(mn.x, wc.x), min(mn.y, wc.y), min(mn.z, wc.z)
            mx.x, mx.y, mx.z = max(mx.x, wc.x), max(mx.y, wc.y), max(mx.z, wc.z)
    center = (mn + mx) * 0.5
    extent = max((mx - mn).length, 0.25)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    sc.collection.objects.link(cam_obj)
    cam_obj.location = center + Vector((extent * 0.92, -extent * 1.15, extent * 0.65))
    direction = (center - cam_obj.location).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam_obj

    key_data = bpy.data.lights.new("PreviewKey", type="SUN")
    key_data.energy = 3.2
    key_obj = bpy.data.objects.new("PreviewKey", key_data)
    key_obj.rotation_euler = Euler((0.75, 0.25, -0.55), "XYZ")
    sc.collection.objects.link(key_obj)

    fill_data = bpy.data.lights.new("PreviewFill", type="AREA")
    fill_data.energy = 60.0
    fill_data.size = extent * 2.0
    fill_obj = bpy.data.objects.new("PreviewFill", fill_data)
    fill_obj.location = center + Vector((-extent * 1.4, -extent * 0.9, extent * 1.1))
    sc.collection.objects.link(fill_obj)

    world = bpy.data.worlds.new("PreviewWorld")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.09, 0.11, 0.15, 1.0)
        bg.inputs[1].default_value = 1.0

    # Use Cycles CPU for deterministic headless preview rendering without requiring GPU/Metal sandbox access.
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 12
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = False

    sc.render.resolution_x = size
    sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = out_png
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def main():
    args = parse_args()
    clear_scene()

    if args.convert_gltf:
        src_gltf = os.path.abspath(args.convert_gltf)
        out_glb = os.path.abspath(args.out)
        os.makedirs(os.path.dirname(out_glb), exist_ok=True)
        bpy.ops.import_scene.gltf(filepath=src_gltf)
        bpy.ops.object.select_all(action="DESELECT")
        for obj in bpy.data.objects:
            if obj.type in ("MESH", "EMPTY", "ARMATURE"):
                obj.select_set(True)
        bpy.ops.export_scene.gltf(
            filepath=out_glb,
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
        poly_count = sum(len(o.data.polygons) for o in mesh_objs)
        print(json.dumps({
            "ok": True,
            "convertedFrom": src_gltf,
            "out": out_glb,
            "blenderVersion": bpy.app.version_string,
            "meshCount": len(mesh_objs),
            "polyCount": poly_count,
        }))
        return

    abandoned = bool(args.abandoned)
    rng = random.Random(args.seed + args.variant * 97)
    tex_dir = os.path.abspath(args.tex_dir) if args.tex_dir and os.path.isdir(args.tex_dir) else ""

    mats = {
        "wood_worn": make_pbr_mat("WoodWorn", "#7c5838" if abandoned else "#a5794d", tex_dir, "wood_planks" if abandoned else "wood", rough=0.78, uv_scale=1.6),
        "wood_trim": make_pbr_mat("WoodTrim", "#4b3523", tex_dir, "wood", rough=0.68, uv_scale=2.0),
        "metal": make_pbr_mat("AgedMetal", "#6e7377" if abandoned else "#8c9298", tex_dir, "painted_metal", rough=0.52, metal=0.78, uv_scale=2.0),
        "locker_door": make_pbr_mat("LockerMetal", "#4c5c56" if abandoned else "#5a6d78", tex_dir, "painted_metal", rough=0.58, metal=0.65, uv_scale=1.8),
        "rubber": make_pbr_mat("DarkRubber", "#202226", rough=0.86, metal=0.05),
        "leather": make_pbr_mat("AgedLeather", "#4b2c1e", tex_dir, "brown_leather", rough=0.64, uv_scale=2.2),
        "paper": make_pbr_mat("AgedPaper", "#dfd3b2" if abandoned else "#f2ede1", tex_dir, "linen", rough=0.85, uv_scale=2.5),
        "plaster": make_pbr_mat("DirtyPlaster", "#928f84" if abandoned else "#c6c4bb", tex_dir, "dirty_concrete" if abandoned else "plaster", rough=0.88, uv_scale=1.2),
        "slate": make_pbr_mat("ChalkSlate", "#23362b", rough=0.82, uv_scale=1.5),
        "accent": make_pbr_mat("AccentCloth", "#9e2e2a", rough=0.62),
        "emit_cool": make_pbr_mat("FluorescentActive", "#dff3ff", rough=0.18, emit_hex="#cfeaff", emit_strength=3.6),
        "emit_dim": make_pbr_mat("FluorescentFlicker", "#a68b67", rough=0.45, emit_hex="#ffba70", emit_strength=0.45),
        "glass_moon": make_pbr_mat("MoonlightWindowPane", "#5b7fb3", rough=0.22, emit_hex="#6e9ee0", emit_strength=0.42),
    }

    root = bpy.data.objects.new(f"Procedural_{args.recipe}", None)
    bpy.context.scene.collection.objects.link(root)

    builders = {
        "abandoned_school_desk": build_abandoned_school_desk,
        "abandoned_school_chair": build_abandoned_school_chair,
        "damaged_school_locker": build_damaged_school_locker,
        "mysterious_notebook": build_mysterious_notebook,
        "scattered_papers": build_scattered_papers,
        "flickering_ceiling_light": build_flickering_ceiling_light,
        "broken_chalkboard_wall": build_broken_chalkboard_wall,
        "abandoned_classroom_shell": build_abandoned_classroom_shell,
        "custom_prop": build_custom_prop,
    }
    builder = builders.get(args.recipe, build_custom_prop)
    builder(root, mats, abandoned, rng)

    # Apply target dimension scaling if requested (Three.js W=X, H=Y, D=Z -> Blender X, Z, Y)
    bpy.context.view_layer.update()
    if args.target_w > 0 or args.target_h > 0 or args.target_d > 0:
        mn = Vector((1e9, 1e9, 1e9))
        mx = Vector((-1e9, -1e9, -1e9))
        for obj in bpy.data.objects:
            if obj.type != "MESH":
                continue
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                mn.x, mn.y, mn.z = min(mn.x, wc.x), min(mn.y, wc.y), min(mn.z, wc.z)
                mx.x, mx.y, mx.z = max(mx.x, wc.x), max(mx.y, wc.y), max(mx.z, wc.z)
        cur_w = max(mx.x - mn.x, 1e-4)
        cur_d = max(mx.y - mn.y, 1e-4)
        cur_h = max(mx.z - mn.z, 1e-4)
        sx = (args.target_w / cur_w) if args.target_w > 0 else 1.0
        sy = (args.target_d / cur_d) if args.target_d > 0 else 1.0
        sz = (args.target_h / cur_h) if args.target_h > 0 else 1.0
        root.scale = Vector((args.scale_x * sx, args.scale_y * sy, args.scale_z * sz))
    else:
        root.scale = Vector((args.scale_x, args.scale_y, args.scale_z))
    bpy.context.view_layer.update()

    # Keep embedded textures within sensible budget resolution
    max_tex = max(128, int(args.tex_max_px))
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w > max_tex or h > max_tex:
            scale = min(max_tex / max(w, 1), max_tex / max(h, 1))
            img.scale(max(64, int(round(w * scale))), max(64, int(round(h * scale))))

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type in ("MESH", "EMPTY"):
            obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(args.out),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
    )

    if args.preview:
        render_preview(args.preview, args.preview_size)

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
    poly_count = sum(len(o.data.polygons) for o in mesh_objs)
    print(json.dumps({
        "ok": True,
        "recipe": args.recipe,
        "out": os.path.abspath(args.out),
        "preview": os.path.abspath(args.preview) if args.preview else None,
        "blenderVersion": bpy.app.version_string,
        "meshCount": len(mesh_objs),
        "polyCount": poly_count,
    }))


if __name__ == "__main__":
    main()
