"""Universal R15 Animation, Expression, 3D Tear & Story Pose Engine (`studio/anim_library.py`).
Works identically across ALL `01_CHARACTERS/` rigs (`Main Character`, `Girlfriend`, `Family`, `Friends`, `Villains`, `NPCs`).
24 FPS standard matching all 7 Animation Reference Sheets (`F0..F24`).
"""
import math
import bpy
import bmesh
from mathutils import Vector

D2R = math.radians


# ==================== 1. UNIVERSAL RIG RESOLVER ====================
def resolve_rig(prefix=None):
    """Auto-discovers R15 Empty pivots & facial objects for any character in the scene."""
    if prefix is None:
        # Pick the first object ending in _Pelvis
        for ob in bpy.data.objects:
            if ob.name.endswith("_Pelvis") and ob.type == "EMPTY":
                prefix = ob.name[:-len("_Pelvis")]
                break
    if not prefix:
        raise RuntimeError("No R15 character rig found in current Blender scene!")

    rig = {"prefix": prefix}
    rig["root"] = bpy.data.objects.get(prefix)
    for part in ("Pelvis", "TorsoJ", "HeadJ", "Shoulder_L", "Shoulder_R",
                 "Elbow_L", "Elbow_R", "Hand_L", "Hand_R", "Hip_L", "Hip_R", "Knee_L", "Knee_R"):
        rig[part] = bpy.data.objects.get(f"{prefix}_{part}")

    rig["brow_r"] = bpy.data.objects.get(f"{prefix}_Brow_-1")
    rig["brow_l"] = bpy.data.objects.get(f"{prefix}_Brow_1")
    rig["mouth"]  = bpy.data.objects.get(f"{prefix}_Mouth") or bpy.data.objects.get(f"{prefix}_MouthCav")

    # Locate eye centers from Sclera/EyeDot meshes (or fallback to standard HeadJ offsets)
    eye_r = bpy.data.objects.get(f"{prefix}_Sclera_-1") or bpy.data.objects.get(f"{prefix}_EyeDot_-1")
    eye_l = bpy.data.objects.get(f"{prefix}_Sclera_1") or bpy.data.objects.get(f"{prefix}_EyeDot_1")
    rig["eye_r_pos"] = tuple(eye_r.location) if eye_r else (-0.132, -0.322, 0.335)
    rig["eye_l_pos"] = tuple(eye_l.location) if eye_l else ( 0.132, -0.322, 0.335)

    # Record rest positions for additive animation offsets
    rig["rest_loc"] = {k: tuple(ob.location) for k, ob in rig.items()
                       if isinstance(ob, bpy.types.Object)}
    return rig


def _ensure_mat_glass_tear():
    if "Anim_TearGlass" in bpy.data.materials:
        return bpy.data.materials["Anim_TearGlass"]
    m = bpy.data.materials.new("Anim_TearGlass")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.85, 0.95, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.03
    bsdf.inputs["Transmission Weight"].default_value = 0.92
    bsdf.inputs["IOR"].default_value = 1.333
    bsdf.inputs["Coat Weight"].default_value = 0.85
    return m


def _ensure_mat_eyelid(rig):
    name = f"{rig['prefix']}_LidMat"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    # Sample skin material from Head mesh if possible
    p = rig["prefix"]
    skin_mat = None
    for ob in bpy.data.objects:
        if ob.name.startswith(p) and ("HeadMesh" in ob.name or "HandBox" in ob.name) and ob.data.materials:
            skin_mat = ob.data.materials[0]
            break
    if skin_mat:
        return skin_mat
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.85, 0.62, 0.48, 1.0)
    return m


def ensure_face_controls(rig):
    """Adds non-destructive animated Eyelid caps and 3D Refractive Tear Drops onto HeadJ."""
    p = rig["prefix"]
    head = rig.get("HeadJ")
    if not head:
        return
    lid_mat = _ensure_mat_eyelid(rig)
    tear_mat = _ensure_mat_glass_tear()

    for side, epos in (("R", rig["eye_r_pos"]), ("L", rig["eye_l_pos"])):
        lid_name = f"{p}_LidCap_{side}"
        if lid_name not in bpy.data.objects:
            mesh = bpy.data.meshes.new(lid_name + "_M")
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(0.145, 0.045, 0.145), verts=bm.verts)
            bm.to_mesh(mesh); bm.free()
            ob = bpy.data.objects.new(lid_name, mesh)
            bpy.context.collection.objects.link(ob)
            ob.parent = head
            ob.data.materials.append(lid_mat)
            be = ob.modifiers.new("Bevel", "BEVEL"); be.width = 0.015; be.segments = 2
            ob.location = (epos[0], epos[1] - 0.025, epos[2] + 0.09)
            ob.scale = (1.0, 1.0, 0.05)  # Open rest state!
        rig[f"lid_{side.lower()}"] = bpy.data.objects[lid_name]

        tear_name = f"{p}_Tear_{side}"
        if tear_name not in bpy.data.objects:
            mesh = bpy.data.meshes.new(tear_name + "_M")
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.024)
            bmesh.ops.scale(bm, vec=(0.75, 0.65, 1.85), verts=bm.verts)
            for f in bm.faces: f.smooth = True
            bm.to_mesh(mesh); bm.free()
            tob = bpy.data.objects.new(tear_name, mesh)
            bpy.context.collection.objects.link(tob)
            tob.parent = head
            tob.data.materials.append(tear_mat)
            tob.location = (epos[0], epos[1] - 0.042, epos[2] - 0.075)
            tob.scale = (0.001, 0.001, 0.001)  # Hidden until crying!
        rig[f"tear_{side.lower()}"] = bpy.data.objects[tear_name]

    # Open-mouth dark oval for Shocked / Yelling / Laughing / Crying (`visible when mouth scale_z > 1.7`)
    om_name = f"{p}_OpenMouth"
    if om_name not in bpy.data.objects:
        m_mat = bpy.data.materials.new(f"{p}_OpenMouthM"); m_mat.use_nodes = True
        m_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.015, 0.015, 1.0)
        m_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.75
        mesh = bpy.data.meshes.new(om_name + "_M")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.055)
        bmesh.ops.scale(bm, vec=(1.0, 0.45, 0.85), verts=bm.verts)
        for f in bm.faces: f.smooth = True
        bm.to_mesh(mesh); bm.free()
        om = bpy.data.objects.new(om_name, mesh)
        bpy.context.collection.objects.link(om); om.parent = head; om.data.materials.append(m_mat)
        ey = rig["eye_r_pos"][1]
        ez = rig["eye_r_pos"][2] - 0.135
        om.location = (0.0, ey - 0.028, ez)
        om.scale = (0.001, 0.001, 0.001)
    rig["open_mouth"] = bpy.data.objects[om_name]


# ==================== 2. FACIAL EXPRESSION PRESETS (19 EXPRESSIONS) ====================
EXPRESSIONS = {
    # (brow_r_roll, brow_l_roll, brow_dz, lid_close_scale, mouth_scale_z, tears)
    # Note: +brow_r / -brow_l tilts inner ends DOWN (\ / = Angry/Determined); -brow_r / +brow_l lifts inner ends UP (/ \ = Sad/Crying/Shocked)!
    "neutral":    (  6.0,  -6.0,  0.000, 0.04, 1.0, False),
    "happy":      ( -8.0,   8.0,  0.015, 0.25, 1.5, False),
    "laughing":   (-10.0,  10.0,  0.020, 0.50, 2.6, False),
    "sad":        (-18.0,  18.0, -0.008, 0.22, 1.1, False),
    "crying":     (-22.0,  22.0, -0.010, 0.62, 2.0, True),
    "angry":      ( 22.0, -22.0, -0.020, 0.28, 1.4, False),
    "rage":       ( 28.0, -28.0, -0.026, 0.34, 2.8, False),
    "shocked":    (-14.0,  14.0,  0.036, 0.02, 2.9, False),
    "surprised":  (-12.0,  12.0,  0.030, 0.02, 2.1, False),
    "confused":   (-16.0, -10.0,  0.010, 0.14, 0.8, False),
    "suspicious": ( 14.0, -14.0, -0.014, 0.48, 0.7, False),
    "disgusted":  ( 18.0, -10.0, -0.016, 0.42, 1.3, False),
    "tired":      (-10.0,  10.0, -0.010, 0.58, 0.9, False),
    "hurt":       (-20.0,  20.0, -0.010, 0.82, 1.6, False),
    "determined": ( 14.0, -14.0, -0.010, 0.16, 0.9, False),
    "thinking":   ( 10.0,  12.0,  0.005, 0.22, 0.7, False),
    "smirk":      (  8.0, -14.0,  0.008, 0.12, 1.2, False),
    "awkward":    (-12.0,  12.0,  0.012, 0.12, 1.1, False),
    "closed":     ( -4.0,   4.0, -0.006, 0.96, 0.8, False),
}


def set_expression(rig, expr="neutral", frame=None):
    """Applies any of the 19 facial expressions cleanly and optionally inserts keyframes."""
    ensure_face_controls(rig)
    br_r_deg, br_l_deg, br_dz, lid_sc, m_sz, has_tears = EXPRESSIONS.get(expr, EXPRESSIONS["neutral"])

    for key, deg in (("brow_r", br_r_deg), ("brow_l", br_l_deg)):
        ob = rig.get(key)
        if ob:
            base = rig["rest_loc"][key]
            ob.location = (base[0], base[1], base[2] + br_dz)
            ob.rotation_euler = (ob.rotation_euler[0], D2R(deg), ob.rotation_euler[2])
            if frame is not None:
                ob.keyframe_insert("location", frame=frame)
                ob.keyframe_insert("rotation_euler", frame=frame)

    for side in ("r", "l"):
        lid = rig.get(f"lid_{side}")
        if lid:
            epos = rig[f"eye_{side}_pos"]
            # Expand lid downward from upper eye rim as `lid_sc` approaches 1.0
            lid.location = (epos[0], epos[1] - 0.025, epos[2] + 0.088 - lid_sc * 0.052)
            lid.scale = (1.0, 1.0, max(0.03, lid_sc))
            if frame is not None:
                lid.keyframe_insert("location", frame=frame)
                lid.keyframe_insert("scale", frame=frame)

        tear = rig.get(f"tear_{side}")
        if tear:
            epos = rig[f"eye_{side}_pos"]
            if has_tears:
                # Animate droplet trickle position down cheek over cycle!
                drop_off = ((frame % 24) / 24.0) * 0.075 if frame is not None else 0.02
                tear.location = (epos[0], epos[1] - 0.045, epos[2] - 0.068 - drop_off)
                tear.scale = (1.0, 1.0, 1.0)
            else:
                tear.scale = (0.001, 0.001, 0.001)
            if frame is not None:
                tear.keyframe_insert("location", frame=frame)
                tear.keyframe_insert("scale", frame=frame)

    mouth = rig.get("mouth")
    if mouth:
        mouth.scale = (1.0, 1.0, m_sz)
        if frame is not None:
            mouth.keyframe_insert("scale", frame=frame)

    om = rig.get("open_mouth")
    if om:
        if m_sz >= 1.8:
            om.scale = (1.15 if m_sz < 2.4 else 1.35, 1.0, 0.75 + (m_sz - 1.8) * 0.65)
        else:
            om.scale = (0.001, 0.001, 0.001)
        if frame is not None:
            om.keyframe_insert("scale", frame=frame)


# ==================== 3. CORE JOINT POSE HELPER ====================
def reset_rig(rig):
    """Resets all joint rotations and root/pelvis offsets to clean T/A rest pose."""
    for part in ("Pelvis", "TorsoJ", "HeadJ", "Shoulder_L", "Shoulder_R",
                 "Elbow_L", "Elbow_R", "Hand_L", "Hand_R", "Hip_L", "Hip_R", "Knee_L", "Knee_R"):
        ob = rig.get(part)
        if ob:
            ob.rotation_euler = (0.0, 0.0, 0.0)
            ob.location = rig["rest_loc"][part]


def pose_joints(rig, joints_deg, frame=None, pelvis_dloc=(0.0, 0.0, 0.0)):
    """Applies Euler rotations `(rx, ry, rz)` in degrees to joint pivots and optionally inserts keyframes.
    Limbs (`Shoulder/Elbow/Hand/Hip/Knee`): `-rx` forward (`-Y`), `+rx` backward (`+Y`).
    Spine/Head (`Pelvis/TorsoJ/HeadJ`): `+rx` forward/down (`-Y`), `-rx` back/up (`+Y`).
    """
    pel = rig.get("Pelvis")
    if pel:
        base = rig["rest_loc"]["Pelvis"]
        pel.location = (base[0] + pelvis_dloc[0], base[1] + pelvis_dloc[1], base[2] + pelvis_dloc[2])
        if frame is not None:
            pel.keyframe_insert("location", frame=frame)

    for jname in ("Pelvis", "TorsoJ", "HeadJ", "Shoulder_L", "Shoulder_R",
                  "Elbow_L", "Elbow_R", "Hand_L", "Hand_R", "Hip_L", "Hip_R", "Knee_L", "Knee_R"):
        ob = rig.get(jname)
        if not ob:
            continue
        ang = joints_deg.get(jname, (0.0, 0.0, 0.0))
        ob.rotation_euler = (D2R(ang[0]), D2R(ang[1]), D2R(ang[2]))
        if frame is not None:
            ob.keyframe_insert("rotation_euler", frame=frame)


# ==================== 4. COMPLETE ANIMATION DATA LIBRARY (24 FPS / 24 FRAMES) ====================
# Format: category -> anim_name -> {"expr": default_expr, "frames": {f: (pelvis_dloc, {joint: (rx,ry,rz)})}}

def _walk_cycle(stride=32, arm=28, knee_bend=38, elb_bend=-20, lean=4, bob=0.045, hunch=0, arm_out=6, stomp=0.0, crouch=0.0):
    """Generates exact 8-keyframe (F0..F24) loopable walk cycle matching Reference Sheet 01."""
    k = {}
    frames = [
        (0,   stride, -stride * 0.85,  2,  knee_bend * 0.35, -arm,        arm * 0.8,   0.0),
        (3,   stride * 0.55, -stride * 0.45, knee_bend * 0.45, knee_bend * 0.65, -arm * 0.6, arm * 0.4, -bob),
        (6,  -8,       stride * 0.45,  8,  knee_bend * 1.15,  0,         -arm * 0.1,   bob * 0.5),
        (9,  -stride * 0.6, stride * 0.9, 10, knee_bend * 0.5, arm * 0.7, -arm * 0.7,   bob),
        (12, -stride * 0.85, stride, knee_bend * 0.35, 2,     arm * 0.8, -arm,         0.0),
        (15, -stride * 0.45, stride * 0.55, knee_bend * 0.65, knee_bend * 0.45, arm * 0.4, -arm * 0.6, -bob),
        (18,  stride * 0.45, -8,      knee_bend * 1.15, 8,   -arm * 0.1,  0,           bob * 0.5),
        (21,  stride * 0.9, -stride * 0.6, knee_bend * 0.5, 10, -arm * 0.7, arm * 0.7, bob),
        (24,  stride, -stride * 0.85,  2,  knee_bend * 0.35, -arm,        arm * 0.8,   0.0),
    ]
    for f, hr, hl, kr, kl, sr, sl, dz in frames:
        pel_z = dz - crouch + (stomp if f in (3, 15) else 0.0)
        sway = (3.5 if f in (6, 9) else (-3.5 if f in (18, 21) else 0.0))
        k[f] = ((0.0, 0.0, pel_z), {
            "Pelvis":     (lean, 0, sway),
            "TorsoJ":     (hunch, 0, -sway * 1.4),
            "HeadJ":      (hunch * 0.55, 0, sway * 0.4),
            "Hip_R":      (-hr, 0, 0),
            "Knee_R":     (kr, 0, 0),
            "Hip_L":      (-hl, 0, 0),
            "Knee_L":     (kl, 0, 0),
            "Shoulder_R": (sr, arm_out, 0),
            "Elbow_R":    (elb_bend, 0, 0),
            "Shoulder_L": (sl, -arm_out, 0),
            "Elbow_L":    (elb_bend, 0, 0),
        })
    return k


def _run_cycle(stride=52, arm=58, knee_bend=78, elb_bend=-78, lean=18, bob=0.09, arm_out=12, hero=False):
    """Generates exact 8-keyframe (F0..F24) high-energy Run cycle matching Reference Sheet 02."""
    k = {}
    frames = [
        (0,   stride, -stride * 0.9, knee_bend * 0.25, knee_bend * 0.8, -arm,       arm,         0.02),
        (3,   stride * 0.5, -stride * 0.4, knee_bend * 0.55, knee_bend * 0.9, -arm * 0.5, arm * 0.5, -bob),
        (6,  -15,      stride * 0.55, 18,             knee_bend * 1.1,  12,        -18,          bob * 0.4),
        (9,  -stride * 0.8, stride * 1.05, knee_bend * 0.75, knee_bend * 0.25, arm * 0.9, -arm * 0.9, bob * 1.1),
        (12, -stride * 0.9, stride, knee_bend * 0.8, knee_bend * 0.25, arm,       -arm,          0.02),
        (15, -stride * 0.4, stride * 0.5, knee_bend * 0.9, knee_bend * 0.55, arm * 0.5, -arm * 0.5, -bob),
        (18,  stride * 0.55, -15,    knee_bend * 1.1, 18,             -18,         12,           bob * 0.4),
        (21,  stride * 1.05, -stride * 0.8, knee_bend * 0.25, knee_bend * 0.75, -arm * 0.9, arm * 0.9, bob * 1.1),
        (24,  stride, -stride * 0.9, knee_bend * 0.25, knee_bend * 0.8, -arm,       arm,         0.02),
    ]
    for f, hr, hl, kr, kl, sr, sl, dz in frames:
        twist = math.sin(f / 24.0 * math.tau) * 14.0
        sh_r_x = 42.0 if hero else sr
        el_r_x = -12.0 if hero else elb_bend
        k[f] = ((0.0, 0.0, dz - 0.08), {
            "Pelvis":     (lean, 0, -twist * 0.35),
            "TorsoJ":     (lean * 0.4, 0, twist),
            "HeadJ":      (-lean * 0.8, 0, -twist * 0.6),
            "Hip_R":      (-hr, 0, 0),
            "Knee_R":     (kr, 0, 0),
            "Hip_L":      (-hl, 0, 0),
            "Knee_L":     (kl, 0, 0),
            "Shoulder_R": (sh_r_x, arm_out, 0),
            "Elbow_R":    (el_r_x, 0, 0),
            "Shoulder_L": (sl, -arm_out, 0),
            "Elbow_L":    (elb_bend, 0, 0),
        })
    return k


ANIMATIONS = {
    "Walking": {
        "casual_walk":    {"expr": "neutral",    "frames": _walk_cycle(stride=28, arm=24, knee_bend=34, elb_bend=-18, lean=3,  bob=0.04)},
        "confident_walk": {"expr": "determined", "frames": _walk_cycle(stride=36, arm=34, knee_bend=40, elb_bend=-22, lean=-3, bob=0.055, arm_out=10)},
        "angry_stomp":    {"expr": "angry",      "frames": _walk_cycle(stride=38, arm=42, knee_bend=54, elb_bend=-42, lean=12, bob=0.075, arm_out=14, stomp=-0.05)},
        "sad_walk":       {"expr": "sad",        "frames": _walk_cycle(stride=20, arm=12, knee_bend=22, elb_bend=-12, lean=6,  bob=0.025, hunch=16, crouch=0.04)},
        "sneak_tiptoe":   {"expr": "suspicious", "frames": _walk_cycle(stride=28, arm=18, knee_bend=64, elb_bend=-65, lean=20, bob=0.035, arm_out=26, crouch=0.22)},
    },
    "Running": {
        "normal_run":   {"expr": "determined", "frames": _run_cycle(stride=50, arm=55, knee_bend=76, elb_bend=-78, lean=16, bob=0.085, arm_out=12)},
        "panic_sprint": {"expr": "shocked",    "frames": _run_cycle(stride=62, arm=74, knee_bend=92, elb_bend=-92, lean=24, bob=0.11,  arm_out=18)},
        "hero_dash":    {"expr": "determined", "frames": _run_cycle(stride=58, arm=62, knee_bend=84, elb_bend=-85, lean=30, bob=0.095, arm_out=14, hero=True)},
        "tired_jog":    {"expr": "tired",      "frames": _run_cycle(stride=36, arm=34, knee_bend=52, elb_bend=-45, lean=18, bob=0.05,  arm_out=8)},
    },
    "Fighting": {
        "punch_right_hook": {
            "expr": "angry",
            "frames": {
                0:  ((0, 0, -0.05), {"Pelvis": (8, 0, 20), "TorsoJ": (4, 0, 12), "Shoulder_R": (-55, 16, 0), "Elbow_R": (-85, 0, 0), "Shoulder_L": (-65, -10, 0), "Elbow_L": (-90, 0, 0), "Hip_R": (16, 0, 0), "Hip_L": (-22, 0, 0), "Knee_L": (24, 0, 0), "Knee_R": (18, 0, 0)}),
                6:  ((0, 0.06, -0.08), {"Pelvis": (10, 0, 38), "TorsoJ": (6, 0, 25), "HeadJ": (0, 0, -45), "Shoulder_R": (18, 35, 0), "Elbow_R": (-65, 0, 0), "Shoulder_L": (-75, -14, 0), "Elbow_L": (-88, 0, 0), "Hip_R": (22, 0, 0), "Hip_L": (-28, 0, 0), "Knee_L": (32, 0, 0)}),
                12: ((0, -0.18, -0.06), {"Pelvis": (14, 0, -44), "TorsoJ": (10, 0, -34), "HeadJ": (4, 0, 56), "Shoulder_R": (-92, -12, 28), "Elbow_R": (-16, 0, 0), "Shoulder_L": (-22, -16, 0), "Elbow_L": (-98, 0, 0), "Hip_R": (-28, 0, 0), "Knee_R": (32, 0, 0), "Hip_L": (24, 0, 0)}),
                18: ((0, -0.12, -0.05), {"Pelvis": (10, 0, -32), "TorsoJ": (8, 0, -24), "HeadJ": (2, 0, 42), "Shoulder_R": (-84, -8, 42), "Elbow_R": (-32, 0, 0), "Shoulder_L": (-55, -14, 0), "Elbow_L": (-92, 0, 0), "Hip_R": (-20, 0, 0), "Knee_R": (24, 0, 0), "Hip_L": (18, 0, 0)}),
                24: ((0, 0, -0.05), {"Pelvis": (8, 0, 20), "TorsoJ": (4, 0, 12), "Shoulder_R": (-55, 16, 0), "Elbow_R": (-85, 0, 0), "Shoulder_L": (-65, -10, 0), "Elbow_L": (-90, 0, 0), "Hip_R": (16, 0, 0), "Hip_L": (-22, 0, 0), "Knee_L": (24, 0, 0), "Knee_R": (18, 0, 0)}),
            },
        },
        "punch_combo_123": {
            "expr": "rage",
            "frames": {
                0:  ((0, 0, -0.05), {"Pelvis": (8, 0, 18), "Shoulder_L": (-68, -10, 0), "Elbow_L": (-92, 0, 0), "Shoulder_R": (-58, 12, 0), "Elbow_R": (-92, 0, 0), "Hip_L": (-20, 0, 0), "Hip_R": (18, 0, 0), "Knee_L": (20, 0, 0)}),
                4:  ((0, -0.10, -0.06), {"Pelvis": (10, 0, 40), "TorsoJ": (6, 0, 24), "HeadJ": (0, 0, -48), "Shoulder_L": (-88, -6, 10), "Elbow_L": (-8, 0, 0), "Shoulder_R": (-58, 14, 0), "Elbow_R": (-98, 0, 0), "Hip_L": (-26, 0, 0), "Knee_L": (26, 0, 0)}),
                11: ((0, -0.18, -0.07), {"Pelvis": (12, 0, -42), "TorsoJ": (8, 0, -28), "HeadJ": (0, 0, 52), "Shoulder_R": (-90, 8, -10), "Elbow_R": (-8, 0, 0), "Shoulder_L": (-45, -14, 0), "Elbow_L": (-102, 0, 0), "Hip_R": (-24, 0, 0), "Knee_R": (26, 0, 0)}),
                18: ((0, -0.22, -0.08), {"Pelvis": (14, 0, 48), "TorsoJ": (10, 0, 32), "HeadJ": (0, 0, -56), "Shoulder_L": (-92, -32, 34), "Elbow_L": (-48, 0, 0), "Shoulder_R": (-52, 16, 0), "Elbow_R": (-94, 0, 0), "Hip_L": (-30, 0, 0), "Knee_L": (34, 0, 0)}),
                24: ((0, 0, -0.05), {"Pelvis": (8, 0, 18), "Shoulder_L": (-68, -10, 0), "Elbow_L": (-92, 0, 0), "Shoulder_R": (-58, 12, 0), "Elbow_R": (-92, 0, 0), "Hip_L": (-20, 0, 0), "Hip_R": (18, 0, 0), "Knee_L": (20, 0, 0)}),
            },
        },
        "block_guard": {
            "expr": "determined",
            "frames": {
                0:  ((0, 0, -0.08), {"Pelvis": (10, 0, 22), "TorsoJ": (8, 0, 8), "HeadJ": (6, 0, -22), "Shoulder_R": (-64, -14, 24), "Elbow_R": (-98, 0, 0), "Shoulder_L": (-70, 14, -24), "Elbow_L": (-98, 0, 0), "Hip_L": (-26, 0, 0), "Knee_L": (30, 0, 0), "Hip_R": (20, 0, 0), "Knee_R": (22, 0, 0)}),
                12: ((0, 0.04, -0.11), {"Pelvis": (12, 0, 26), "TorsoJ": (10, 0, 10), "HeadJ": (8, 0, -26), "Shoulder_R": (-68, -14, 26), "Elbow_R": (-104, 0, 0), "Shoulder_L": (-74, 14, -26), "Elbow_L": (-104, 0, 0), "Hip_L": (-30, 0, 0), "Knee_L": (38, 0, 0), "Hip_R": (22, 0, 0), "Knee_R": (26, 0, 0)}),
                24: ((0, 0, -0.08), {"Pelvis": (10, 0, 22), "TorsoJ": (8, 0, 8), "HeadJ": (6, 0, -22), "Shoulder_R": (-64, -14, 24), "Elbow_R": (-98, 0, 0), "Shoulder_L": (-70, 14, -24), "Elbow_L": (-98, 0, 0), "Hip_L": (-26, 0, 0), "Knee_L": (30, 0, 0), "Hip_R": (20, 0, 0), "Knee_R": (22, 0, 0)}),
            },
        },
        "kick_roundhouse": {
            "expr": "angry",
            "frames": {
                0:  ((0, 0, -0.05), {"Pelvis": (6, 0, 16), "Shoulder_R": (-62, 16, 0), "Elbow_R": (-90, 0, 0), "Shoulder_L": (-68, -16, 0), "Elbow_L": (-90, 0, 0), "Hip_L": (-18, 0, 0), "Knee_L": (20, 0, 0)}),
                6:  ((0, -0.04, 0.04), {"Pelvis": (-8, -10, 34), "HeadJ": (6, 0, -34), "Hip_R": (-82, 14, 0), "Knee_R": (96, 0, 0), "Hip_L": (8, 0, 0), "Knee_L": (10, 0, 0), "Shoulder_R": (-54, 28, 0), "Elbow_R": (-88, 0, 0), "Shoulder_L": (-60, -28, 0), "Elbow_L": (-88, 0, 0)}),
                12: ((0, -0.08, 0.08), {"Pelvis": (-18, -18, 52), "TorsoJ": (-8, 0, 12), "HeadJ": (14, 10, -56), "Hip_R": (-104, 26, 0), "Knee_R": (8, 0, 0), "Hip_L": (12, 0, 0), "Knee_L": (12, 0, 0), "Shoulder_R": (-38, 42, 0), "Elbow_R": (-84, 0, 0), "Shoulder_L": (-48, -36, 0), "Elbow_L": (-84, 0, 0)}),
                18: ((0, -0.04, 0.02), {"Pelvis": (-6, -8, 28), "HeadJ": (6, 0, -28), "Hip_R": (-68, 10, 0), "Knee_R": (74, 0, 0), "Shoulder_R": (-58, 20, 0), "Elbow_R": (-90, 0, 0), "Shoulder_L": (-64, -20, 0), "Elbow_L": (-90, 0, 0)}),
                24: ((0, 0, -0.05), {"Pelvis": (6, 0, 16), "Shoulder_R": (-62, 16, 0), "Elbow_R": (-90, 0, 0), "Shoulder_L": (-68, -16, 0), "Elbow_L": (-90, 0, 0), "Hip_L": (-18, 0, 0), "Knee_L": (20, 0, 0)}),
            },
        },
        "hit_recoil": {
            "expr": "hurt",
            "frames": {
                0:  ((0, 0, 0.0), {"Shoulder_R": (-55, 16, 0), "Elbow_R": (-80, 0, 0), "Shoulder_L": (-55, -16, 0), "Elbow_L": (-80, 0, 0)}),
                5:  ((0, 0.16, -0.05), {"Pelvis": (-14, 0, -14), "TorsoJ": (-22, 0, -16), "HeadJ": (-26, 8, -12), "Shoulder_R": (-28, 44, 0), "Elbow_R": (-24, 0, 0), "Shoulder_L": (-36, -48, 0), "Elbow_L": (-32, 0, 0), "Hip_R": (-24, 0, 0), "Knee_R": (32, 0, 0), "Hip_L": (16, 0, 0), "Knee_L": (18, 0, 0)}),
                14: ((0, 0.34, -0.10), {"Pelvis": (-10, 0, -10), "TorsoJ": (-16, 0, -10), "HeadJ": (12, 0, 10), "Shoulder_R": (-42, 32, 0), "Elbow_R": (-45, 0, 0), "Shoulder_L": (-48, -32, 0), "Elbow_L": (-45, 0, 0), "Hip_R": (22, 0, 0), "Knee_R": (34, 0, 0), "Hip_L": (-28, 0, 0), "Knee_L": (36, 0, 0)}),
                24: ((0, 0.24, -0.03), {"Pelvis": (6, 0, 8), "TorsoJ": (4, 0, 0), "Shoulder_R": (-58, 16, 0), "Elbow_R": (-84, 0, 0), "Shoulder_L": (-64, -16, 0), "Elbow_L": (-84, 0, 0), "Hip_L": (-14, 0, 0), "Knee_L": (18, 0, 0)}),
            },
        },
        "weapon_swing": {
            "expr": "angry",
            "frames": {
                0:  ((0, 0, -0.05), {"Pelvis": (8, 0, 32), "Shoulder_R": (-62, 18, 0), "Elbow_R": (-72, 0, 0), "Shoulder_L": (-54, -12, 0), "Elbow_L": (-68, 0, 0), "Hip_L": (-20, 0, 0), "Knee_L": (22, 0, 0)}),
                6:  ((0, 0.06, -0.06), {"Pelvis": (6, 0, 48), "TorsoJ": (-10, 0, 24), "HeadJ": (4, 0, -52), "Shoulder_R": (-142, 22, 18), "Elbow_R": (-38, 0, 0), "Shoulder_L": (-110, -18, -18), "Elbow_L": (-48, 0, 0)}),
                13: ((0, -0.22, -0.08), {"Pelvis": (18, 0, -48), "TorsoJ": (14, 0, -32), "HeadJ": (-10, 0, 56), "Shoulder_R": (-78, 16, -54), "Elbow_R": (-14, 0, 0), "Hand_R": (-32, 0, 0), "Shoulder_L": (-64, -22, 32), "Elbow_L": (-34, 0, 0), "Hip_R": (-32, 0, 0), "Knee_R": (36, 0, 0), "Hip_L": (22, 0, 0)}),
                20: ((0, -0.18, -0.06), {"Pelvis": (12, 0, -38), "TorsoJ": (10, 0, -24), "Shoulder_R": (-42, 24, -64), "Elbow_R": (-22, 0, 0), "Shoulder_L": (-48, -16, 20), "Elbow_L": (-54, 0, 0)}),
                24: ((0, 0, -0.05), {"Pelvis": (8, 0, 32), "Shoulder_R": (-62, 18, 0), "Elbow_R": (-72, 0, 0), "Shoulder_L": (-54, -12, 0), "Elbow_L": (-68, 0, 0), "Hip_L": (-20, 0, 0), "Knee_L": (22, 0, 0)}),
            },
        },
    },
    "Emotions": {
        "crying_breakdown": {
            "expr": "crying",
            "frames": {
                0:  ((0, 0, -0.04), {"TorsoJ": (14, 0, 0), "HeadJ": (18, 0, 0), "Shoulder_R": (-78, -10, 24), "Elbow_R": (-102, 0, 0), "Shoulder_L": (-78, 10, -24), "Elbow_L": (-102, 0, 0)}),
                6:  ((0, 0, -0.07), {"TorsoJ": (22, 0, 0), "HeadJ": (24, -4, 0), "Shoulder_R": (-84, -8, 28), "Elbow_R": (-108, 0, 0), "Shoulder_L": (-84, 8, -28), "Elbow_L": (-108, 0, 0)}),
                12: ((0, 0, -0.04), {"TorsoJ": (16, 0, 0), "HeadJ": (20, 4, 0), "Shoulder_R": (-80, -10, 24), "Elbow_R": (-104, 0, 0), "Shoulder_L": (-80, 10, -24), "Elbow_L": (-104, 0, 0)}),
                18: ((0, 0, -0.08), {"TorsoJ": (24, 0, 0), "HeadJ": (26, 0, 0), "Shoulder_R": (-86, -8, 28), "Elbow_R": (-110, 0, 0), "Shoulder_L": (-86, 8, -28), "Elbow_L": (-110, 0, 0)}),
                24: ((0, 0, -0.04), {"TorsoJ": (14, 0, 0), "HeadJ": (18, 0, 0), "Shoulder_R": (-78, -10, 24), "Elbow_R": (-102, 0, 0), "Shoulder_L": (-78, 10, -24), "Elbow_L": (-102, 0, 0)}),
            },
        },
        "angry_yell": {
            "expr": "rage",
            "frames": {
                0:  ((0, 0, 0.0), {"TorsoJ": (4, 0, 0), "HeadJ": (-4, 0, 0), "Shoulder_R": (-24, 24, 0), "Elbow_R": (-42, 0, 0), "Shoulder_L": (-24, -24, 0), "Elbow_L": (-42, 0, 0)}),
                8:  ((0, -0.06, -0.03), {"Pelvis": (8, 0, 0), "TorsoJ": (-10, 0, 0), "HeadJ": (-18, 0, 0), "Shoulder_R": (-45, 36, 0), "Elbow_R": (-68, 0, 0), "Shoulder_L": (-45, -36, 0), "Elbow_L": (-68, 0, 0), "Hip_L": (-14, 0, 0), "Knee_L": (16, 0, 0)}),
                16: ((0, -0.06, -0.02), {"Pelvis": (8, 0, 0), "TorsoJ": (-8, 0, 0), "HeadJ": (-14, 4, 0), "Shoulder_R": (-48, 34, 0), "Elbow_R": (-74, 0, 0), "Shoulder_L": (-48, -34, 0), "Elbow_L": (-74, 0, 0), "Hip_L": (-14, 0, 0), "Knee_L": (16, 0, 0)}),
                24: ((0, 0, 0.0), {"TorsoJ": (4, 0, 0), "HeadJ": (-4, 0, 0), "Shoulder_R": (-24, 24, 0), "Elbow_R": (-42, 0, 0), "Shoulder_L": (-24, -24, 0), "Elbow_L": (-42, 0, 0)}),
            },
        },
        "happy_laugh": {
            "expr": "laughing",
            "frames": {
                0:  ((0, 0, 0.0), {"TorsoJ": (-4, 0, 0), "HeadJ": (-12, 0, 0), "Shoulder_R": (-48, 18, -24), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-24, -18, 0), "Elbow_L": (-42, 0, 0)}),
                6:  ((0, 0, 0.06), {"TorsoJ": (-8, 0, 0), "HeadJ": (-18, -6, 0), "Shoulder_R": (-56, 22, -26), "Elbow_R": (-98, 0, 0), "Shoulder_L": (-36, -24, 0), "Elbow_L": (-56, 0, 0)}),
                12: ((0, 0, 0.01), {"TorsoJ": (-4, 0, 0), "HeadJ": (-12, 6, 0), "Shoulder_R": (-48, 18, -24), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-24, -18, 0), "Elbow_L": (-42, 0, 0)}),
                18: ((0, 0, 0.06), {"TorsoJ": (-8, 0, 0), "HeadJ": (-18, 0, 0), "Shoulder_R": (-56, 22, -26), "Elbow_R": (-98, 0, 0), "Shoulder_L": (-36, -24, 0), "Elbow_L": (-56, 0, 0)}),
                24: ((0, 0, 0.0), {"TorsoJ": (-4, 0, 0), "HeadJ": (-12, 0, 0), "Shoulder_R": (-48, 18, -24), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-24, -18, 0), "Elbow_L": (-42, 0, 0)}),
            },
        },
        "sad_head_hang": {
            "expr": "sad",
            "frames": {
                0:  ((0, 0, -0.04), {"TorsoJ": (18, 0, 0), "HeadJ": (32, 0, 0), "Shoulder_R": (8, 6, 0), "Elbow_R": (-16, 0, 0), "Shoulder_L": (8, -6, 0), "Elbow_L": (-16, 0, 0)}),
                12: ((0, 0, -0.06), {"TorsoJ": (21, 0, 0), "HeadJ": (36, 0, 0), "Shoulder_R": (10, 6, 0), "Elbow_R": (-18, 0, 0), "Shoulder_L": (10, -6, 0), "Elbow_L": (-18, 0, 0)}),
                24: ((0, 0, -0.04), {"TorsoJ": (18, 0, 0), "HeadJ": (32, 0, 0), "Shoulder_R": (8, 6, 0), "Elbow_R": (-16, 0, 0), "Shoulder_L": (8, -6, 0), "Elbow_L": (-16, 0, 0)}),
            },
        },
        "fear_trembling": {
            "expr": "shocked",
            "frames": {
                0:  ((0, 0.08, -0.08), {"Pelvis": (-8, 0, 0), "TorsoJ": (-4, 0, 0), "HeadJ": (10, -4, 4), "Shoulder_R": (-68, -12, 24), "Elbow_R": (-96, 0, 0), "Shoulder_L": (-68, 12, -24), "Elbow_L": (-96, 0, 0), "Hip_R": (-20, 0, 0), "Knee_R": (26, 0, 0), "Hip_L": (-20, 0, 0), "Knee_L": (26, 0, 0)}),
                6:  ((0.02, 0.09, -0.09), {"Pelvis": (-9, 0, 2), "TorsoJ": (-3, 0, -3), "HeadJ": (12, 4, -4), "Shoulder_R": (-70, -10, 26), "Elbow_R": (-100, 0, 0), "Shoulder_L": (-70, 10, -26), "Elbow_L": (-100, 0, 0), "Hip_R": (-22, 0, 0), "Knee_R": (28, 0, 0), "Hip_L": (-22, 0, 0), "Knee_L": (28, 0, 0)}),
                12: ((-0.02, 0.08, -0.08), {"Pelvis": (-8, 0, -2), "TorsoJ": (-5, 0, 3), "HeadJ": (10, -4, 4), "Shoulder_R": (-68, -12, 24), "Elbow_R": (-96, 0, 0), "Shoulder_L": (-68, 12, -24), "Elbow_L": (-96, 0, 0), "Hip_R": (-20, 0, 0), "Knee_R": (26, 0, 0), "Hip_L": (-20, 0, 0), "Knee_L": (26, 0, 0)}),
                18: ((0.02, 0.09, -0.09), {"Pelvis": (-9, 0, 2), "TorsoJ": (-3, 0, -3), "HeadJ": (12, 4, -4), "Shoulder_R": (-70, -10, 26), "Elbow_R": (-100, 0, 0), "Shoulder_L": (-70, 10, -26), "Elbow_L": (-100, 0, 0), "Hip_R": (-22, 0, 0), "Knee_R": (28, 0, 0), "Hip_L": (-22, 0, 0), "Knee_L": (28, 0, 0)}),
                24: ((0, 0.08, -0.08), {"Pelvis": (-8, 0, 0), "TorsoJ": (-4, 0, 0), "HeadJ": (10, -4, 4), "Shoulder_R": (-68, -12, 24), "Elbow_R": (-96, 0, 0), "Shoulder_L": (-68, 12, -24), "Elbow_L": (-96, 0, 0), "Hip_R": (-20, 0, 0), "Knee_R": (26, 0, 0), "Hip_L": (-20, 0, 0), "Knee_L": (26, 0, 0)}),
            },
        },
        "hug_emotional": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0, 0.0), {"TorsoJ": (8, 0, 0), "HeadJ": (8, 12, 8), "Shoulder_R": (-74, -14, 34), "Elbow_R": (-76, 0, 0), "Shoulder_L": (-74, 14, -34), "Elbow_L": (-76, 0, 0)}),
                12: ((0, -0.03, -0.02), {"TorsoJ": (12, 0, 0), "HeadJ": (10, 14, 10), "Shoulder_R": (-82, -12, 42), "Elbow_R": (-86, 0, 0), "Shoulder_L": (-82, 12, -42), "Elbow_L": (-86, 0, 0)}),
                24: ((0, 0, 0.0), {"TorsoJ": (8, 0, 0), "HeadJ": (8, 12, 8), "Shoulder_R": (-74, -14, 34), "Elbow_R": (-76, 0, 0), "Shoulder_L": (-74, 14, -34), "Elbow_L": (-76, 0, 0)}),
            },
        },
    },
    "Death": {
        "backward_collapse": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0, 0.0), {"TorsoJ": (0, 0, 0)}),
                5:  ((0, 0.14, -0.05), {"Pelvis": (-18, 0, 0), "TorsoJ": (-16, 0, 0), "HeadJ": (-18, 0, 0), "Shoulder_R": (-28, 38, 0), "Elbow_R": (-25, 0, 0), "Shoulder_L": (-28, -38, 0), "Elbow_L": (-25, 0, 0), "Hip_R": (-20, 0, 0), "Knee_R": (30, 0, 0)}),
                12: ((0, 0.48, -0.34), {"Pelvis": (-52, 0, 0), "TorsoJ": (-12, 0, 0), "HeadJ": (-12, 0, 0), "Shoulder_R": (-10, 48, 0), "Shoulder_L": (-10, -48, 0), "Hip_R": (10, 0, 0), "Knee_R": (25, 0, 0)}),
                19: ((0, 0.92, -0.68), {"Pelvis": (-88, 0, 4), "TorsoJ": (0, 0, 0), "HeadJ": (8, 12, 0), "Shoulder_R": (14, 42, 0), "Elbow_R": (-18, 0, 0), "Shoulder_L": (12, -46, 0), "Elbow_L": (-16, 0, 0), "Hip_R": (6, 12, 0), "Knee_R": (10, 0, 0), "Hip_L": (4, -10, 0), "Knee_L": (8, 0, 0)}),
                24: ((0, 0.92, -0.68), {"Pelvis": (-88, 0, 4), "TorsoJ": (0, 0, 0), "HeadJ": (8, 12, 0), "Shoulder_R": (14, 42, 0), "Elbow_R": (-18, 0, 0), "Shoulder_L": (12, -46, 0), "Elbow_L": (-16, 0, 0), "Hip_R": (6, 12, 0), "Knee_R": (10, 0, 0), "Hip_L": (4, -10, 0), "Knee_L": (8, 0, 0)}),
            },
        },
        "slow_fall_knees": {
            "expr": "hurt",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                8:  ((0, -0.05, -0.22), {"TorsoJ": (16, 0, 0), "HeadJ": (18, 0, 0), "Shoulder_R": (-56, 12, -32), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-12, -16, 0), "Hip_R": (-42, 0, 0), "Knee_R": (84, 0, 0), "Hip_L": (-42, 0, 0), "Knee_L": (84, 0, 0)}),
                16: ((0, -0.10, -0.42), {"TorsoJ": (28, 0, 0), "HeadJ": (32, 0, 0), "Shoulder_R": (-42, 16, -24), "Elbow_R": (-78, 0, 0), "Shoulder_L": (-24, -12, 0), "Elbow_L": (-36, 0, 0), "Hip_R": (-82, 0, 0), "Knee_R": (118, 0, 0), "Hip_L": (-82, 0, 0), "Knee_L": (118, 0, 0)}),
                24: ((0, -0.12, -0.44), {"TorsoJ": (42, 0, 0), "HeadJ": (36, 6, 0), "Shoulder_R": (-28, 12, 0), "Elbow_R": (-38, 0, 0), "Shoulder_L": (-24, -14, 0), "Elbow_L": (-28, 0, 0), "Hip_R": (-84, 0, 0), "Knee_R": (122, 0, 0), "Hip_L": (-84, 0, 0), "Knee_L": (122, 0, 0)}),
            },
        },
        "forward_collapse": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                7:  ((0, -0.18, -0.12), {"Pelvis": (24, 0, 0), "TorsoJ": (18, 0, 0), "HeadJ": (20, 0, 0), "Shoulder_R": (-42, 22, 0), "Shoulder_L": (-42, -22, 0), "Hip_R": (-28, 0, 0), "Knee_R": (46, 0, 0)}),
                16: ((0, -0.78, -0.66), {"Pelvis": (86, 0, 0), "TorsoJ": (6, 0, 0), "HeadJ": (-20, 22, 0), "Shoulder_R": (-68, 28, 0), "Elbow_R": (-24, 0, 0), "Shoulder_L": (-54, -36, 0), "Elbow_L": (-20, 0, 0), "Hip_R": (6, 8, 0), "Hip_L": (4, -8, 0)}),
                24: ((0, -0.78, -0.66), {"Pelvis": (86, 0, 0), "TorsoJ": (6, 0, 0), "HeadJ": (-20, 22, 0), "Shoulder_R": (-68, 28, 0), "Elbow_R": (-24, 0, 0), "Shoulder_L": (-54, -36, 0), "Elbow_L": (-20, 0, 0), "Hip_R": (6, 8, 0), "Hip_L": (4, -8, 0)}),
            },
        },
        "side_fall": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                7:  ((-0.18, 0, -0.12), {"Pelvis": (10, -28, 0), "TorsoJ": (12, -16, 0), "HeadJ": (8, 12, 0), "Shoulder_R": (-32, 34, 0), "Shoulder_L": (-22, -24, 0), "Hip_R": (-22, 12, 0), "Knee_R": (36, 0, 0)}),
                16: ((-0.74, 0, -0.66), {"Pelvis": (10, -86, 0), "TorsoJ": (8, -6, 0), "HeadJ": (14, 10, 0), "Shoulder_R": (-28, 18, 0), "Elbow_R": (-42, 0, 0), "Shoulder_L": (-36, -16, 0), "Elbow_L": (-48, 0, 0), "Hip_R": (-16, 0, 0), "Knee_R": (26, 0, 0), "Hip_L": (-8, 0, 0), "Knee_L": (12, 0, 0)}),
                24: ((-0.74, 0, -0.66), {"Pelvis": (10, -86, 0), "TorsoJ": (8, -6, 0), "HeadJ": (14, 10, 0), "Shoulder_R": (-28, 18, 0), "Elbow_R": (-42, 0, 0), "Shoulder_L": (-36, -16, 0), "Elbow_L": (-48, 0, 0), "Hip_R": (-16, 0, 0), "Knee_R": (26, 0, 0), "Hip_L": (-8, 0, 0), "Knee_L": (12, 0, 0)}),
            },
        },
        "unconscious_still": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0.90, -0.68), {"Pelvis": (-88, 0, 2), "HeadJ": (6, 14, 0), "Shoulder_R": (12, 36, 0), "Elbow_R": (-16, 0, 0), "Shoulder_L": (10, -38, 0), "Elbow_L": (-14, 0, 0), "Hip_R": (4, 10, 0), "Hip_L": (4, -10, 0)}),
                24: ((0, 0.90, -0.68), {"Pelvis": (-88, 0, 2), "HeadJ": (6, 14, 0), "Shoulder_R": (12, 36, 0), "Elbow_R": (-16, 0, 0), "Shoulder_L": (10, -38, 0), "Elbow_L": (-14, 0, 0), "Hip_R": (4, 10, 0), "Hip_L": (4, -10, 0)}),
            },
        },
        "hospital_bed_injured": {
            "expr": "closed",
            "frames": {
                0:  ((0, 0, -0.62), {"Pelvis": (-64, 0, 0), "TorsoJ": (4, 0, 0), "HeadJ": (16, 0, 0), "Shoulder_R": (6, 14, 0), "Elbow_R": (-14, 0, 0), "Shoulder_L": (6, -14, 0), "Elbow_L": (-14, 0, 0)}),
                12: ((0, 0, -0.60), {"Pelvis": (-62, 0, 0), "TorsoJ": (2, 0, 0), "HeadJ": (14, 0, 0), "Shoulder_R": (4, 16, 0), "Elbow_R": (-16, 0, 0), "Shoulder_L": (4, -16, 0), "Elbow_L": (-16, 0, 0)}),
                24: ((0, 0, -0.62), {"Pelvis": (-64, 0, 0), "TorsoJ": (4, 0, 0), "HeadJ": (16, 0, 0), "Shoulder_R": (6, 14, 0), "Elbow_R": (-14, 0, 0), "Shoulder_L": (6, -14, 0), "Elbow_L": (-14, 0, 0)}),
            },
        },
    },
    "Reactions": {
        "shocked_gasp": {
            "expr": "shocked",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                7:  ((0, 0.14, -0.05), {"Pelvis": (-10, 0, 0), "TorsoJ": (-12, 0, 0), "HeadJ": (-10, 0, 0), "Shoulder_R": (-68, 28, -14), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-68, -28, 14), "Elbow_L": (-92, 0, 0), "Hip_R": (-18, 0, 0), "Knee_R": (22, 0, 0), "Hip_L": (12, 0, 0), "Knee_L": (16, 0, 0)}),
                18: ((0, 0.16, -0.04), {"Pelvis": (-8, 0, 0), "TorsoJ": (-10, 0, 0), "HeadJ": (-8, 0, 0), "Shoulder_R": (-62, 24, -12), "Elbow_R": (-88, 0, 0), "Shoulder_L": (-62, -24, 12), "Elbow_L": (-88, 0, 0), "Hip_R": (-16, 0, 0), "Knee_R": (20, 0, 0)}),
                24: ((0, 0.14, -0.04), {"Pelvis": (-6, 0, 0), "TorsoJ": (-8, 0, 0), "HeadJ": (-6, 0, 0), "Shoulder_R": (-54, 20, -10), "Elbow_R": (-82, 0, 0), "Shoulder_L": (-54, -20, 10), "Elbow_L": (-82, 0, 0)}),
            },
        },
        "double_take": {
            "expr": "surprised",
            "frames": {
                0:  ((0, 0, 0.0), {"HeadJ": (0, 0, 28), "TorsoJ": (0, 0, 10)}),
                6:  ((0, 0, 0.0), {"HeadJ": (0, 0, -8), "TorsoJ": (0, 0, 0)}),
                12: ((0, 0, -0.03), {"HeadJ": (-6, -6, 48), "TorsoJ": (6, 0, 24), "Shoulder_R": (-38, 16, 0), "Elbow_R": (-62, 0, 0), "Shoulder_L": (-32, -16, 0), "Elbow_L": (-56, 0, 0)}),
                24: ((0, 0, -0.03), {"HeadJ": (-6, -6, 44), "TorsoJ": (6, 0, 22), "Shoulder_R": (-38, 16, 0), "Elbow_R": (-62, 0, 0), "Shoulder_L": (-32, -16, 0), "Elbow_L": (-56, 0, 0)}),
            },
        },
        "confused_tilt": {
            "expr": "confused",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                10: ((0, 0, 0.0), {"TorsoJ": (4, 4, 0), "HeadJ": (4, 22, 6), "Shoulder_R": (-32, 22, 0), "Elbow_R": (-88, 0, 0), "Shoulder_L": (-14, -18, 0), "Elbow_L": (-32, 0, 0)}),
                24: ((0, 0, 0.0), {"TorsoJ": (4, 4, 0), "HeadJ": (4, 20, 6), "Shoulder_R": (-32, 22, 0), "Elbow_R": (-88, 0, 0), "Shoulder_L": (-14, -18, 0), "Elbow_L": (-32, 0, 0)}),
            },
        },
        "suspicious_squint": {
            "expr": "suspicious",
            "frames": {
                0:  ((0, 0, 0.0), {"TorsoJ": (8, 0, 12), "HeadJ": (6, 0, -14), "Shoulder_R": (-54, -10, 44), "Elbow_R": (-78, 0, 0), "Shoulder_L": (-58, 10, -44), "Elbow_L": (-78, 0, 0)}),
                12: ((0, -0.04, 0.0), {"TorsoJ": (12, 0, 12), "HeadJ": (8, 4, -16), "Shoulder_R": (-56, -10, 44), "Elbow_R": (-80, 0, 0), "Shoulder_L": (-60, 10, -44), "Elbow_L": (-80, 0, 0)}),
                24: ((0, 0, 0.0), {"TorsoJ": (8, 0, 12), "HeadJ": (6, 0, -14), "Shoulder_R": (-54, -10, 44), "Elbow_R": (-78, 0, 0), "Shoulder_L": (-58, 10, -44), "Elbow_L": (-78, 0, 0)}),
            },
        },
        "pointing_accusing": {
            "expr": "angry",
            "frames": {
                0:  ((0, 0, 0.0), {"Shoulder_R": (-24, 12, 0), "Elbow_R": (-42, 0, 0)}),
                10: ((0, -0.10, -0.04), {"Pelvis": (8, 0, -10), "TorsoJ": (8, 0, -8), "HeadJ": (-4, 0, 18), "Shoulder_R": (-92, 0, 10), "Elbow_R": (-6, 0, 0), "Shoulder_L": (-16, -12, 0), "Elbow_L": (-34, 0, 0), "Hip_R": (-22, 0, 0), "Knee_R": (24, 0, 0), "Hip_L": (16, 0, 0)}),
                24: ((0, -0.10, -0.04), {"Pelvis": (8, 0, -10), "TorsoJ": (8, 0, -8), "HeadJ": (-4, 0, 18), "Shoulder_R": (-92, 0, 10), "Elbow_R": (-6, 0, 0), "Shoulder_L": (-16, -12, 0), "Elbow_L": (-34, 0, 0), "Hip_R": (-22, 0, 0), "Knee_R": (24, 0, 0), "Hip_L": (16, 0, 0)}),
            },
        },
        "step_back_startled": {
            "expr": "shocked",
            "frames": {
                0:  ((0, 0, 0.0), {}),
                8:  ((0, 0.34, -0.06), {"Pelvis": (-10, 0, 12), "TorsoJ": (-8, 0, 8), "HeadJ": (6, 0, -16), "Shoulder_R": (-78, -12, 16), "Elbow_R": (-98, 0, 0), "Shoulder_L": (-78, 12, -16), "Elbow_L": (-98, 0, 0), "Hip_R": (24, 0, 0), "Knee_R": (32, 0, 0), "Hip_L": (-26, 0, 0), "Knee_L": (28, 0, 0)}),
                20: ((0, 0.42, -0.04), {"Pelvis": (-6, 0, 8), "TorsoJ": (-4, 0, 6), "HeadJ": (4, 0, -12), "Shoulder_R": (-72, -10, 14), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-72, 10, -14), "Elbow_L": (-92, 0, 0), "Hip_R": (18, 0, 0), "Knee_R": (24, 0, 0), "Hip_L": (-18, 0, 0), "Knee_L": (20, 0, 0)}),
                24: ((0, 0.42, -0.04), {"Pelvis": (-6, 0, 8), "TorsoJ": (-4, 0, 6), "HeadJ": (4, 0, -12), "Shoulder_R": (-72, -10, 14), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-72, 10, -14), "Elbow_L": (-92, 0, 0), "Hip_R": (18, 0, 0), "Knee_R": (24, 0, 0), "Hip_L": (-18, 0, 0), "Knee_L": (20, 0, 0)}),
            },
        },
    },
}

# Static & Story Poses from Reference Sheet 07 (`Complete Pose & Expression Reference Pack`)
STATIC_POSES = {
    "idle_neutral":     ((0, 0, 0.0),   {}, "neutral"),
    "confident_idle":   ((0, 0, 0.0),   {"TorsoJ": (-4, 0, 0), "Shoulder_R": (-8, 12, 0), "Elbow_R": (-20, 0, 0), "Shoulder_L": (-8, -12, 0), "Elbow_L": (-20, 0, 0)}, "determined"),
    "arms_crossed":     ((0, 0, 0.0),   {"TorsoJ": (2, 0, 0), "Shoulder_R": (-54, -10, 44), "Elbow_R": (-82, 0, 0), "Shoulder_L": (-58, 10, -44), "Elbow_L": (-82, 0, 0)}, "suspicious"),
    "hand_on_chin":     ((0, 0, 0.0),   {"HeadJ": (10, -8, 0), "Shoulder_R": (-82, -12, 24), "Elbow_R": (-118, 0, 0), "Shoulder_L": (-36, 12, -34), "Elbow_L": (-78, 0, 0)}, "thinking"),
    "looking_back":     ((0, 0, 0.0),   {"Pelvis": (0, 0, 18), "TorsoJ": (4, 0, 28), "HeadJ": (0, 0, 56), "Shoulder_R": (-14, 10, 0), "Shoulder_L": (12, -10, 0)}, "surprised"),
    "sit_normal":       ((0, 0.08, -0.44), {"TorsoJ": (4, 0, 0), "Hip_R": (-86, 6, 0), "Knee_R": (88, 0, 0), "Hip_L": (-86, -6, 0), "Knee_L": (88, 0, 0), "Shoulder_R": (-28, 8, -12), "Elbow_R": (-42, 0, 0), "Shoulder_L": (-28, -8, 12), "Elbow_L": (-42, 0, 0)}, "neutral"),
    "sit_lean_back":    ((0, 0.12, -0.46), {"Pelvis": (-14, 0, 0), "TorsoJ": (-10, 0, 0), "HeadJ": (8, 0, 0), "Hip_R": (-78, 12, 0), "Knee_R": (66, 0, 0), "Hip_L": (-78, -12, 0), "Knee_L": (66, 0, 0), "Shoulder_R": (10, 26, 0), "Elbow_R": (-48, 0, 0), "Shoulder_L": (10, -26, 0), "Elbow_L": (-48, 0, 0)}, "smirk"),
    "sit_slumped":      ((0, 0.08, -0.46), {"TorsoJ": (26, 0, 0), "HeadJ": (24, 0, 0), "Hip_R": (-84, 8, 0), "Knee_R": (92, 0, 0), "Hip_L": (-84, -8, 0), "Knee_L": (92, 0, 0), "Shoulder_R": (-42, 12, -24), "Elbow_R": (-84, 0, 0), "Shoulder_L": (-42, -12, 24), "Elbow_L": (-84, 0, 0)}, "tired"),
    "kneel_hurt":       ((0, 0, -0.42), {"TorsoJ": (22, 0, 0), "HeadJ": (24, 0, 0), "Hip_R": (-46, 0, 0), "Knee_R": (92, 0, 0), "Hip_L": (18, 0, 0), "Knee_L": (92, 0, 0), "Shoulder_R": (-48, 14, -32), "Elbow_R": (-92, 0, 0), "Shoulder_L": (-24, -18, 0), "Elbow_L": (-28, 0, 0)}, "hurt"),
    "holding_phone":    ((0, 0, 0.0),   {"TorsoJ": (6, 0, 0), "HeadJ": (24, 0, 0), "Shoulder_R": (-66, 8, -28), "Elbow_R": (-82, 0, 0), "Shoulder_L": (-54, -8, 28), "Elbow_L": (-76, 0, 0)}, "neutral"),
    "look_up_sky":      ((0, 0, 0.0),   {"TorsoJ": (-8, 0, 0), "HeadJ": (-34, 0, 0), "Shoulder_R": (8, 8, 0), "Shoulder_L": (8, -8, 0)}, "sad"),
    "heroic_stand":     ((0, 0, 0.0),   {"Pelvis": (-4, 0, 18), "TorsoJ": (-6, 0, -10), "HeadJ": (-4, 0, -10), "Shoulder_R": (10, 20, 0), "Elbow_R": (-28, 0, 0), "Shoulder_L": (-16, -24, 0), "Elbow_L": (-48, 0, 0), "Hip_R": (-16, 10, 0), "Knee_R": (16, 0, 0), "Hip_L": (14, -8, 0)}, "determined"),
}


def apply_static_pose(rig, pose_name, expr=None, frame=None):
    pel_dloc, jmap, def_expr = STATIC_POSES[pose_name]
    reset_rig(rig)
    pose_joints(rig, jmap, frame=frame, pelvis_dloc=pel_dloc)
    set_expression(rig, expr or def_expr, frame=frame)


def apply_animation(rig, category, anim_name, start_frame=1, speed=1.0, loops=1, expr_override=None):
    """Keyframes a 24-frame studio animation cycle or one-shot cleanly onto ANY cast rig!
    Returns `end_frame`.
    """
    spec = ANIMATIONS[category][anim_name]
    expr = expr_override or spec["expr"]
    kf_map = spec["frames"]
    step_scale = 1.0 / max(0.25, speed)

    cur_end = start_frame
    for li in range(max(1, loops)):
        loop_base = start_frame + li * 24.0 * step_scale
        for f, (pel_dloc, jmap) in sorted(kf_map.items()):
            # Avoid duplicating exact seam frame between loops
            if li > 0 and f == 0:
                continue
            tf = int(round(loop_base + f * step_scale))
            pose_joints(rig, jmap, frame=tf, pelvis_dloc=pel_dloc)
            set_expression(rig, expr, frame=tf)
            cur_end = max(cur_end, tf)
    return cur_end
