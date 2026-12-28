#!/usr/bin/env python3
"""Generate 16 original anime-style expressive 2D faces + 3 overlay decals
(tears, sweat, bruise) + pupil decal for Profile B 'prestige-drama'.

100% original procedural Pillow artwork (no external assets copied).
Writes to: studio/public/v2/faces_anime/ (outside the skill folder).
"""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "public" / "v2" / "faces_anime"
SIZE = 512


def draw_anime_eye(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    w: int = 86,
    h: int = 98,
    iris_rgb=(54, 92, 152),
    pupil_dx=0,
    pupil_dy=0,
    closed=False,
    happy_arc=False,
    squint=0.0,
    wide=False,
):
    if closed:
        if happy_arc:
            # Curved happy closed eye ^
            pts = []
            for i in range(17):
                t = i / 16.0
                x = cx - w * 0.48 + t * w * 0.96
                y = cy + h * 0.08 - math.sin(t * math.pi) * (h * 0.28)
                pts.append((x, y))
            draw.line(pts, fill=(28, 22, 24, 255), width=14, joint="curve")
        else:
            # Soft downward closed lid
            pts = []
            for i in range(17):
                t = i / 16.0
                x = cx - w * 0.48 + t * w * 0.96
                y = cy + math.sin(t * math.pi) * (h * 0.16)
                pts.append((x, y))
            draw.line(pts, fill=(28, 22, 24, 255), width=12, joint="curve")
        return

    eh = int(h * (1.15 if wide else max(0.45, 1.0 - squint)))
    ew = int(w * (1.06 if wide else 1.0))

    # Sclera (white eye base)
    bbox = [cx - ew // 2, cy - eh // 2, cx + ew // 2, cy + eh // 2]
    draw.rounded_rectangle(bbox, radius=ew // 2, fill=(252, 252, 255, 255), outline=(36, 28, 30, 255), width=4)

    # Top shadow across sclera
    draw.rounded_rectangle(
        [cx - ew // 2 + 4, cy - eh // 2 + 4, cx + ew // 2 - 4, cy - eh // 6],
        radius=ew // 3,
        fill=(218, 224, 236, 175),
    )

    # Big layered iris
    iw = int(ew * (0.62 if wide else 0.72))
    ih = int(eh * (0.66 if wide else 0.78))
    icx = cx + pupil_dx
    icy = cy + pupil_dy + int(eh * 0.04)
    draw.ellipse([icx - iw // 2, icy - ih // 2, icx + iw // 2, icy + ih // 2], fill=(*iris_rgb, 255), outline=(22, 32, 54, 255), width=4)

    # Lower bright iris crescent
    lr, lg, lb = (min(255, iris_rgb[0] + 68), min(255, iris_rgb[1] + 76), min(255, iris_rgb[2] + 82))
    draw.ellipse([icx - int(iw * 0.36), icy + int(ih * 0.02), icx + int(iw * 0.36), icy + int(ih * 0.42)], fill=(lr, lg, lb, 220))

    # Deep pupil
    pw = int(iw * (0.42 if wide else 0.50))
    ph = int(ih * (0.46 if wide else 0.54))
    draw.ellipse([icx - pw // 2, icy - ph // 2, icx + pw // 2, icy + ph // 2], fill=(20, 22, 30, 255))

    # Dual crisp white specular highlights
    hr1 = max(7, int(iw * 0.19))
    hr2 = max(4, int(iw * 0.10))
    draw.ellipse([icx - int(iw * 0.30) - hr1, icy - int(ih * 0.28) - hr1, icx - int(iw * 0.30) + hr1, icy - int(ih * 0.28) + hr1], fill=(255, 255, 255, 255))
    draw.ellipse([icx + int(iw * 0.22) - hr2, icy + int(ih * 0.18) - hr2, icx + int(iw * 0.22) + hr2, icy + int(ih * 0.18) + hr2], fill=(255, 255, 255, 240))

    # Thick curved upper eyelid & lash sweep
    lid_pts = []
    for i in range(19):
        t = i / 18.0
        x = cx - ew * 0.56 + t * ew * 1.12
        y = cy - eh * 0.24 - math.sin(t * math.pi) * (eh * 0.29)
        lid_pts.append((x, y))
    draw.line(lid_pts, fill=(24, 18, 22, 255), width=16, joint="curve")
    # Small outer lash wing
    draw.line([lid_pts[-2], (cx + ew * 0.62, cy - eh * 0.36)], fill=(24, 18, 22, 255), width=9)


def draw_brow(draw: ImageDraw.ImageDraw, cx: int, cy: int, w: int, angle_deg: float, thickness: int = 12):
    ang = math.radians(angle_deg)
    dx = math.cos(ang) * w * 0.5
    dy = math.sin(ang) * w * 0.5
    draw.line([(cx - dx, cy - dy), (cx + dx, cy + dy)], fill=(48, 34, 28, 255), width=thickness, joint="curve")


def draw_blush(base: Image.Image, alpha: int = 75):
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.ellipse([78, 286, 178, 340], fill=(238, 108, 122, alpha))
    d.ellipse([334, 286, 434, 340], fill=(238, 108, 122, alpha))
    ov = ov.filter(ImageFilter.GaussianBlur(14))
    base.alpha_composite(ov)


def make_face(name: str, cfg: dict) -> None:
    im = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_blush(im, cfg.get("blush", 68))
    d = ImageDraw.Draw(im)

    ey = cfg.get("eye_y", 232)
    lx, rx = 158, 354
    iris = cfg.get("iris", (52, 92, 152))
    draw_anime_eye(d, lx, ey, iris_rgb=iris, closed=cfg.get("l_closed", False), happy_arc=cfg.get("happy_arc", False), squint=cfg.get("squint", 0.0), wide=cfg.get("wide", False))
    draw_anime_eye(d, rx, ey, iris_rgb=iris, closed=cfg.get("r_closed", False), happy_arc=cfg.get("happy_arc", False), squint=cfg.get("squint", 0.0), wide=cfg.get("wide", False))

    by = cfg.get("brow_y", 154)
    lb_ang, rb_ang = cfg.get("brow_ang", (0.0, 0.0))
    draw_brow(d, lx, by, 92, lb_ang)
    draw_brow(d, rx, by, 92, rb_ang)

    # Mouth presets
    m = cfg.get("mouth", "smile")
    my = 368
    mc = (54, 26, 28, 255)
    if m == "smile":
        d.arc([204, my - 30, 308, my + 24], 15, 165, fill=mc, width=10)
    elif m == "happy":
        d.chord([196, my - 22, 316, my + 56], 0, 180, fill=(196, 78, 86, 255), outline=mc, width=9)
        d.chord([222, my + 12, 290, my + 52], 0, 180, fill=(242, 146, 150, 255))
    elif m == "glee":
        d.chord([184, my - 28, 328, my + 66], 0, 180, fill=(196, 74, 82, 255), outline=mc, width=10)
        d.rectangle([200, my - 18, 312, my + 6], fill=(255, 255, 255, 255))
    elif m == "shocked":
        d.ellipse([226, my - 16, 286, my + 52], fill=(168, 58, 66, 255), outline=mc, width=9)
    elif m == "wobbly_worried":
        pts = [(194 + i * 16, my + (8 if i % 2 == 0 else -8)) for i in range(9)]
        d.line(pts, fill=mc, width=10, joint="curve")
    elif m == "crying":
        d.chord([200, my - 6, 312, my + 64], 180, 360, fill=(178, 68, 76, 255), outline=mc, width=10)
        # Built-in tear glints under eyes
        for tx in (lx - 14, rx + 14):
            d.ellipse([tx - 10, ey + 42, tx + 10, ey + 78], fill=(138, 210, 255, 225))
    elif m == "angry":
        d.chord([198, my - 2, 314, my + 52], 180, 360, fill=(245, 245, 248, 255), outline=mc, width=10)
    elif m == "determined":
        d.line([(206, my + 8), (306, my + 2)], fill=mc, width=11)
    elif m == "nervous":
        d.arc([204, my + 8, 308, my + 50], 195, 345, fill=mc, width=10)
    elif m == "sad":
        d.arc([208, my + 12, 304, my + 56], 200, 340, fill=mc, width=10)
    elif m == "flat":
        d.line([(216, my + 8), (296, my + 8)], fill=mc, width=10)
    elif m == "wink_smile":
        d.arc([208, my - 22, 304, my + 28], 10, 170, fill=mc, width=10)
    elif m == "exhausted":
        d.ellipse([232, my, 280, my + 34], fill=(154, 72, 74, 255), outline=mc, width=8)
    elif m == "huh":
        d.ellipse([240, my - 4, 272, my + 30], fill=(176, 76, 80, 255), outline=mc, width=8)

    im.save(OUT / f"{name}.png")


def make_overlays() -> None:
    # Tears streak overlay
    ov = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for tx in (132, 380):
        d.rounded_rectangle([tx - 12, 268, tx + 12, 412], radius=12, fill=(140, 212, 255, 200))
        d.ellipse([tx - 6, 280, tx + 2, 355], fill=(255, 255, 255, 220))
    ov.filter(ImageFilter.GaussianBlur(1)).save(OUT / "overlay_tears.png")

    # Sweat drops overlay
    ov = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for sx, sy, sr in ((436, 134, 18), (412, 182, 11), (86, 146, 12)):
        d.polygon([(sx, sy - sr * 1.4), (sx - sr, sy + sr * 0.4), (sx + sr, sy + sr * 0.4)], fill=(190, 232, 255, 235))
        d.ellipse([sx - sr, sy - sr * 0.2, sx + sr, sy + sr * 1.2], fill=(190, 232, 255, 235))
        d.ellipse([sx - sr * 0.4, sy + sr * 0.1, sx, sy + sr * 0.6], fill=(255, 255, 255, 240))
    ov.save(OUT / "overlay_sweat.png")

    # Bruise decal overlay (cheek & brow ridge — non-graphic stylised boxing drama)
    ov = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.ellipse([322, 274, 418, 336], fill=(116, 68, 126, 135))
    d.ellipse([342, 286, 396, 322], fill=(142, 74, 108, 120))
    d.rounded_rectangle([108, 126, 174, 148], radius=8, fill=(112, 66, 118, 120))
    ov.filter(ImageFilter.GaussianBlur(10)).save(OUT / "overlay_bruise.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    specs = {
        "happy": {"mouth": "happy", "brow_ang": (-6, 6), "blush": 90},
        "closed_smile": {"l_closed": True, "r_closed": True, "happy_arc": True, "mouth": "happy", "brow_ang": (-4, 4), "blush": 100},
        "smile": {"mouth": "smile", "brow_ang": (-2, 2), "blush": 68},
        "shocked": {"mouth": "shocked", "wide": True, "brow_y": 134, "brow_ang": (-8, 8), "blush": 40},
        "wobbly_worried": {"mouth": "wobbly_worried", "brow_ang": (-18, 18), "brow_y": 148, "blush": 50},
        "crying": {"mouth": "crying", "brow_ang": (-22, 22), "brow_y": 152, "squint": 0.14, "blush": 85},
        "angry": {"mouth": "angry", "brow_ang": (20, -20), "brow_y": 156, "squint": 0.22, "blush": 35},
        "determined": {"mouth": "determined", "brow_ang": (14, -14), "brow_y": 156, "squint": 0.18, "blush": 30},
        "nervous": {"mouth": "nervous", "brow_ang": (-14, 14), "blush": 60},
        "sad": {"mouth": "sad", "brow_ang": (-16, 16), "squint": 0.10, "blush": 50},
        "love": {"mouth": "happy", "iris": (198, 66, 118), "blush": 120},
        "wink": {"r_closed": True, "happy_arc": True, "mouth": "wink_smile", "blush": 92},
        "huh": {"mouth": "huh", "brow_ang": (-12, 6), "blush": 40},
        "glee": {"mouth": "glee", "brow_y": 142, "brow_ang": (-8, 8), "blush": 105},
        "disbelief": {"mouth": "flat", "brow_ang": (8, -2), "squint": 0.28, "blush": 28},
        "exhausted": {"mouth": "exhausted", "brow_ang": (-16, 16), "squint": 0.42, "blush": 45},
    }
    for name, cfg in specs.items():
        make_face(name, cfg)
    make_overlays()
    print(f"Generated {len(specs)} anime faces + 3 overlays in {OUT}")


if __name__ == "__main__":
    main()
