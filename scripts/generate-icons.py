#!/usr/bin/env python3
"""
Draws Streak's logo, the checked "cookie", into every icon the app needs.

The cookie is the same 9-lobed shape the app morphs into when a day is done
(src/lib/shape.ts), so the icon and the app always match. Pure Python, no
image libraries: run `python3 scripts/generate-icons.py` from the repo root.
"""
import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"

# Colours: ember is the app's seed colour (src/theme/m3.tsx), lifted a little so it glows on the
# dark icon background (charcoal, a warm near-black). Paper is the wall calendar, kept for the
# light-mode splash only.
EMBER = (0xE0, 0x5E, 0x26)
CHARCOAL = (0x1E, 0x18, 0x14)
PAPER = (0xF7, 0xED, 0xE2)
CREAM = (0xFF, 0xF8, 0xF1)
WHITE = (0xFF, 0xFF, 0xFF)

LOBES = 9
AMPLITUDE = 0.16  # COOKIE in src/lib/shape.ts
# The check, in a unit box centred on the cookie: start, corner, end.
CHECK = [(-0.40, 0.02), (-0.12, 0.30), (0.42, -0.26)]
CHECK_WIDTH = 0.15  # stroke width, as a fraction of the cookie's diameter
CHECK_SCALE = 0.50  # the check's box, as a fraction of the cookie's diameter


def cookie_radius(theta: float, r: float) -> float:
    """Same formula as blobPath: lobe peaks touch r, valleys dip by AMPLITUDE."""
    return r * (1 - AMPLITUDE / 2 + (AMPLITUDE / 2) * math.cos(LOBES * (theta + math.pi / 2)))


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def clamp01(v):
    return 0.0 if v < 0 else 1.0 if v > 1 else v


def render(size, cookie_frac, background=None, cookie=EMBER, check=CREAM, cutout=False):
    """
    RGBA pixels for a size×size image with the cookie centred, `cookie_frac` of the width.
    background None = transparent. cutout = the check is a hole (for monochrome icons).
    Edges are anti-aliased from the distance to the shape.
    """
    c = size / 2
    r = size * cookie_frac / 2
    d = 2 * r
    pts = [(c + x * d * CHECK_SCALE, c + y * d * CHECK_SCALE) for x, y in CHECK]
    half_w = CHECK_WIDTH * d / 2
    rows = []
    for y in range(size):
        row = bytearray()
        py = y + 0.5
        for x in range(size):
            px = x + 0.5
            dx, dy = px - c, py - c
            dist = math.hypot(dx, dy)
            in_cookie = clamp01(cookie_radius(math.atan2(dy, dx), r) - dist + 0.5) if dist < r + 1 else 0.0
            in_check = 0.0
            if in_cookie > 0:
                cd = min(seg_dist(px, py, *pts[0], *pts[1]), seg_dist(px, py, *pts[1], *pts[2]))
                in_check = clamp01(half_w - cd + 0.5)

            if cutout:
                alpha = in_cookie * (1 - in_check)
                row += bytes((*cookie, round(alpha * 255)))
                continue
            # Paint: background, then cookie, then check.
            if background is None:
                rgb, a = cookie, in_cookie
                if in_check:
                    rgb = tuple(round(cookie[i] + (check[i] - cookie[i]) * in_check) for i in range(3))
                row += bytes((*rgb, round(a * 255)))
            else:
                rgb = background
                rgb = tuple(rgb[i] + (cookie[i] - rgb[i]) * in_cookie for i in range(3))
                rgb = tuple(rgb[i] + (check[i] - rgb[i]) * in_check for i in range(3))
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


def write_svg(path, size=256, cookie_frac=0.72, points=180):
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
        f'  <rect width="{size}" height="{size}" rx="{size * 0.22:.0f}" fill="{hexc(CHARCOAL)}"/>\n'
        f'  <path d="{outline} Z" fill="{hexc(EMBER)}"/>\n'
        f'  <path d="{check}" fill="none" stroke="{hexc(CREAM)}" stroke-width="{CHECK_WIDTH * d:.2f}" '
        f'stroke-linecap="round" stroke-linejoin="round"/>\n'
        f"</svg>\n"
    )
    print(f"wrote {path.relative_to(OUT.parent.parent)}")


if __name__ == "__main__":
    # Full icon (older launchers, iOS, stores): charcoal square, Android masks it to its own shape.
    write_png(OUT / "icon.png", render(1024, 0.62, background=CHARCOAL))
    # Adaptive icon foreground, on the charcoal backgroundColor in app.json. Launchers show only the
    # middle ~61%, so keep the cookie inside it.
    write_png(OUT / "android-icon-foreground.png", render(1024, 0.48))
    # Themed (monochrome) icon on Android 13+: the launcher tints it; the check is a hole.
    write_png(OUT / "android-icon-monochrome.png", render(1024, 0.48, cookie=WHITE, cutout=True))
    # Splash screen mark, on the splash background colour set in app.json.
    write_png(OUT / "splash-icon.png", render(512, 0.96))
    write_png(OUT / "favicon.png", render(48, 0.82, background=CHARCOAL))
    # For the README and anywhere a scalable logo is needed.
    write_svg(OUT / "logo.svg")
