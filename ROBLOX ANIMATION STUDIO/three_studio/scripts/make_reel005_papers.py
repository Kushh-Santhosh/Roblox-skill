"""Generates 2K aged cream handwritten Notebook spreads & Photo Album spreads via FFmpeg drawbox+drawtext."""
import os
import subprocess

FF = "/Users/saitejas/Downloads/roblex reels/roblex 3d/blocky-studio/.venv/lib/python3.14/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0"
FONT = "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf"
OUT_PROPS = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio/public/v2/props"
os.makedirs(OUT_PROPS, exist_ok=True)


def _esc(s: str) -> str:
    return s.replace("'", "\u2019").replace("\\", "\\\\").replace(":", "\\:").replace(",", "\\,")


def render_notebook_page(out_name: str, lines: list[tuple[int, str, str, int]], row_h: int = 92, top_y: int = 180):
    W, H = 1400, 1800
    vf = [f"drawbox=x=160:y=0:w=4:h={H}:color=0xcd7878@0.55:t=fill"]
    for y in range(top_y + row_h - 14, H - 80, row_h):
        vf.append(f"drawbox=x=70:y={y}:w={W-140}:h=3:color=0x8aa8ce@0.65:t=fill")
    for idx, (x, txt, col, sz) in enumerate(lines):
        if txt:
            y = top_y + idx * row_h
            vf.append(
                f"drawtext=fontfile='{FONT}':text='{_esc(txt)}':x={x}:y={y}:fontsize={sz}:fontcolor={col}"
            )
    vf.append("vignette=angle=PI/7:mode=forward:eval=init")
    out_path = os.path.join(OUT_PROPS, out_name)
    subprocess.run([
        FF, "-y", "-f", "lavfi", "-i", f"color=c=0xf3e7ce:s={W}x{H}:d=1",
        "-vf", ",".join(vf), "-frames:v", "1", out_path,
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"SAVED {out_path} ({os.path.getsize(out_path)//1024} KB)")


def render_album_side(out_name: str):
    W, H = 1024, 1024
    vf = [
        # Top polaroid frame ("Noah's 6th Birthday")
        "drawbox=x=100:y=60:w=824:h=415:color=0xfcfaf5:t=fill",
        "drawbox=x=100:y=60:w=824:h=415:color=0xbfa98e:t=5",
        "drawbox=x=135:y=95:w=754:h=295:color=0xf9d8b2:t=fill",
        "drawbox=x=445:y=190:w=130:h=120:color=0xef8fa2:t=fill",
        "drawbox=x=504:y=140:w=14:h=52:color=0xffaa44:t=fill",
        "drawbox=x=295:y=145:w=76:h=92:color=0x68b8f0:t=fill",
        "drawbox=x=645:y=155:w=76:h=92:color=0xff88a0:t=fill",
        f"drawtext=fontfile='{FONT}':text='{_esc('Noah\'s 6th Birthday!')}':x=290:y=408:fontsize=44:fontcolor=0x523a2a",
        # Bottom polaroid frame ("Summer Beach Day")
        "drawbox=x=100:y=535:w=824:h=415:color=0xfcfaf5:t=fill",
        "drawbox=x=100:y=535:w=824:h=415:color=0xbfa98e:t=5",
        "drawbox=x=135:y=570:w=754:h=205:color=0x82c6f2:t=fill",
        "drawbox=x=135:y=775:w=754:h=90:color=0xe8cf9b:t=fill",
        "drawbox=x=725:y=598:w=85:h=85:color=0xffdb58:t=fill",
        f"drawtext=fontfile='{FONT}':text='Summer Beach Day':x=315:y=882:fontsize=44:fontcolor=0x523a2a",
    ]
    out_path = os.path.join(OUT_PROPS, out_name)
    subprocess.run([
        FF, "-y", "-f", "lavfi", "-i", f"color=c=0xf3e7ce:s={W}x{H}:d=1",
        "-vf", ",".join(vf), "-frames:v", "1", out_path,
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"SAVED {out_path} ({os.path.getsize(out_path)//1024} KB)")


def render_clock_dial(out_name: str):
    import math
    W, H = 800, 800
    FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
    if not os.path.exists(FONT_SERIF):
        FONT_SERIF = FONT
    vf = [
        "drawbox=x=388:y=388:w=24:h=24:color=0x2c221c:t=fill",
    ]
    for h in range(1, 13):
        ang = (h / 12.0) * 2.0 * math.pi - math.pi / 2.0
        tx = int(400 + math.cos(ang) * 265 - (24 if h >= 10 else 14))
        ty = int(400 + math.sin(ang) * 265 - 24)
        vf.append(f"drawtext=fontfile='{FONT_SERIF}':text='{h}':x={tx}:y={ty}:fontsize=56:fontcolor=0x2c221c")
        mx = int(400 + math.cos(ang) * 335 - 5)
        my = int(400 + math.sin(ang) * 335 - 5)
        vf.append(f"drawbox=x={mx}:y={my}:w=12:h=12:color=0x6f4a2e:t=fill")
    out_path = os.path.join(OUT_PROPS, out_name)
    subprocess.run([
        FF, "-y", "-f", "lavfi", "-i", f"color=c=0xfaf4e6:s={W}x{H}:d=1",
        "-vf", ",".join(vf), "-frames:v", "1", out_path,
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"SAVED {out_path} ({os.path.getsize(out_path)//1024} KB)")


def main():
    render_notebook_page("nb_entries_page.png", [
        (195, "Oct 12 -", "0x364a78", 52),
        (195, "Today, I forgot my Noah again.", "0x1b2b54", 54),
        (195, "But I hope he never forgets", "0x1b2b54", 54),
        (195, "how much his grandma loves him.", "0x1b2b54", 54),
        (195, "", "0x1b2b54", 54),
        (195, "Oct 14 -", "0x364a78", 52),
        (195, "I hope my little Noah visited me today.", "0x1b2b54", 52),
        (195, "I don't want him to think", "0x1b2b54", 54),
        (195, "Grandma doesn't love him.", "0x1b2b54", 54),
        (195, "", "0x1b2b54", 54),
        (195, "Oct 16 -", "0x364a78", 52),
        (195, "Today, I forgot my Noah again.", "0x1b2b54", 54),
        (195, "I wish I could remember every", "0x1b2b54", 54),
        (195, "moment with him.", "0x1b2b54", 54),
    ], row_h=94, top_y=170)

    render_notebook_page("nb_final_page.png", [
        (195, "If you're reading this,", "0x17254a", 66),
        (195, "my little boy,", "0x17254a", 66),
        (195, "", "0x17254a", 66),
        (195, "I'm sorry I couldn't", "0x17254a", 66),
        (195, "remember your face.", "0x17254a", 66),
        (195, "", "0x17254a", 66),
        (195, "But loving you was", "0x17254a", 68),
        (195, "the one thing I never forgot.", "0x101c3b", 66),
        (195, "", "0x17254a", 66),
        (520, "- Love, Grandma Rose", "0x4d2d3b", 60),
    ], row_h=118, top_y=235)

    render_album_side("album_memories_side.png")
    render_clock_dial("clock_dial_v5.png")


if __name__ == "__main__":
    main()
