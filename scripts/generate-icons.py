#!/usr/bin/env python3
"""
Draws Streak's logo into every icon the app needs: the outline of the "cookie"
(the 9-lobed shape a completed day turns into, src/lib/shape.ts) with a check
inside, thin lines on dark grey. Pure Python, no image libraries:
run `python3 scripts/generate-icons.py` from the repo root.
"""
import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"

# Colours: a neutral dark grey, the app's ember (lifted a little to read on grey) for the
# outline, and a soft cream for the check. Keep GRAPHITE in step with app.json and
# src/components/splash-overlay.tsx.
GRAPHITE = (0x23, 0x23, 0x25)
EMBER = (0xD9, 0x7A, 0x4A)
CREAM = (0xF2, 0xEC, 0xE4)
WHITE = (0xFF, 0xFF, 0xFF)

LOBES = 9
AMPLITUDE = 0.16  # COOKIE in src/lib/shape.ts
# The check, in a unit box centred on the cookie: start, corner, end.
CHECK = [(-0.40, 0.02), (-0.12, 0.30), (0.42, -0.26)]
# Sizes as fractions of the cookie's diameter.
OUTLINE_WIDTH = 0.045
CHECK_WIDTH = 0.07
CHECK_SCALE = 0.42


def cookie_radius(theta: float, r: float) -> float:
    """Same formula as blobPath: lobe peaks touch r, valleys dip by AMPLITUDE."""
    return r * (1 - AMPLITUDE / 2 + (AMPLITUDE / 2) * math.cos(LOBES * (theta + math.pi / 2)))


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def clamp01(v):
    return 0.0 if v < 0 else 1.0 if v > 1 else v


def render(size, cookie_frac, background=None, outline=EMBER, check=CREAM):
    """
    RGBA pixels for a size×size image, the cookie centred and `cookie_frac` of the width.
    background None = transparent. Edges are anti-aliased from the distance to each line.
    """
    c = size / 2
    r = size * cookie_frac / 2
    d = 2 * r
    pts = [(c + x * d * CHECK_SCALE, c + y * d * CHECK_SCALE) for x, y in CHECK]
    ring_half, check_half = OUTLINE_WIDTH * d / 2, CHECK_WIDTH * d / 2
    rows = []
    for y in range(size):
        row = bytearray()
        py = y + 0.5
        for x in range(size):
            px = x + 0.5
            dx, dy = px - c, py - c
            dist = math.hypot(dx, dy)
            ring = clamp01(ring_half - abs(cookie_radius(math.atan2(dy, dx), r) - dist) + 0.5) if dist < r + ring_half + 1 else 0.0
            tick = 0.0
            if dist < r:
                cd = min(seg_dist(px, py, *pts[0], *pts[1]), seg_dist(px, py, *pts[1], *pts[2]))
                tick = clamp01(check_half - cd + 0.5)

            if background is None:
                # Lines on transparent: colour of whichever line is there, alpha = its coverage.
                a = max(ring, tick)
                rgb = check if tick >= ring else outline
                row += bytes((*rgb, round(a * 255)))
            else:
                rgb = [background[i] + (outline[i] - background[i]) * ring for i in range(3)]
                rgb = [rgb[i] + (check[i] - rgb[i]) * tick for i in range(3)]
                row += bytes((*(round(v) for v in rgb), 255))
        rows.append(bytes(row))
    return rows


def write_png(path, rows):
    size = len(rows)
    raw = b"".join(b"\x00" + r for r in rows)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)
    print(f"wrote {path.relative_to(OUT.parent.parent)} ({size}×{size})")


def write_svg(path, size=256, cookie_frac=0.58, points=180):
    c, r = size / 2, size * cookie_frac / 2
    d = 2 * r
    outline = " ".join(
        f"{'M' if i == 0 else 'L'}{c + cookie_radius(t, r) * math.cos(t):.2f} {c + cookie_radius(t, r) * math.sin(t):.2f}"
        for i, t in ((i, 2 * math.pi * i / points - math.pi / 2) for i in range(points))
    )
    check = " ".join(
        f"{'M' if i == 0 else 'L'}{c + x * d * CHECK_SCALE:.2f} {c + y * d * CHECK_SCALE:.2f}" for i, (x, y) in enumerate(CHECK)
    )
    hexc = lambda rgb: "#%02X%02X%02X" % rgb  # noqa: E731
    path.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">\n'
        f'  <rect width="{size}" height="{size}" rx="{size * 0.22:.0f}" fill="{hexc(GRAPHITE)}"/>\n'
        f'  <path d="{outline} Z" fill="none" stroke="{hexc(EMBER)}" stroke-width="{OUTLINE_WIDTH * d:.2f}" stroke-linejoin="round"/>\n'
        f'  <path d="{check}" fill="none" stroke="{hexc(CREAM)}" stroke-width="{CHECK_WIDTH * d:.2f}" '
        f'stroke-linecap="round" stroke-linejoin="round"/>\n'
        f"</svg>\n"
    )
    print(f"wrote {path.relative_to(OUT.parent.parent)}")


if __name__ == "__main__":
    # Full icon (older launchers, iOS, stores): a grey square that Android masks to its own shape.
    write_png(OUT / "icon.png", render(1024, 0.56, background=GRAPHITE))
    # Adaptive icon foreground, on the grey backgroundColor in app.json. Launchers show only the
    # middle ~61%, so the cookie stays well inside it.
    write_png(OUT / "android-icon-foreground.png", render(1024, 0.46))
    # Themed (monochrome) icon on Android 13+: the launcher tints the lines.
    write_png(OUT / "android-icon-monochrome.png", render(1024, 0.46, outline=WHITE, check=WHITE))
    # Status bar icon for reminders: Android draws it as a white silhouette, so lines only.
    write_png(OUT / "notification-icon.png", render(96, 0.86, outline=WHITE, check=WHITE))
    # Splash screen mark, on the grey splash background in app.json.
    write_png(OUT / "splash-icon.png", render(512, 0.92))
    write_png(OUT / "favicon.png", render(48, 0.8, background=GRAPHITE))
    # For the README and anywhere a scalable logo is needed.
    write_svg(OUT / "logo.svg")
