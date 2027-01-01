"""Draws the background of the macOS .dmg and the pictures of the Windows setup.

Usage: python tools/make_installer_art.py <folder with the unpacked Orbis logo pack>
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

NIGHT, DEEP, GOLD, BONE = (7, 15, 36), (16, 33, 63), (217, 164, 65), (247, 244, 236)
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src-tauri" / "installer"
LOGOS = Path(sys.argv[1]) / "logo-met-naam"
SS = 4  # drawn this much larger, then scaled down for smooth edges


def logo(name, width):
    image = Image.open(LOGOS / f"{name}.png").convert("RGBA")
    image = image.crop(image.getbbox())
    return image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)


def horizon(draw, width, top, radius, fill, glow, line):
    """The limb of a planet: a very large circle whose highest point is at `top`."""
    box = (width / 2 - radius, top, width / 2 + radius, top + 2 * radius)
    draw.ellipse(box, fill=fill, outline=glow, width=line)


def dmg():
    # 660 x 400 points at twice the pixels; Finder reads the size from the 144 dpi.
    w, h, k = 660, 400, 2 * SS
    image = Image.new("RGB", (w * k, h * k), NIGHT)
    draw = ImageDraw.Draw(image)
    # Finder writes the names in black, so the icons stand on the light planet below the night sky.
    horizon(draw, w * k, 112 * k, 900 * k, BONE, GOLD, 3 * k)
    # Meridians, faint, towards a pole far below.
    for i in range(-6, 7):
        draw.line((w * k / 2 + i * 62 * k, 330 * k, w * k / 2 + i * 96 * k, h * k), fill=(226, 219, 201), width=k)
    draw.arc((w * k / 2 - 900 * k, 330 * k, w * k / 2 + 900 * k, 2130 * k), 180, 360, fill=(226, 219, 201), width=k)
    # The way from the app to Applications: a flight over the globe.
    draw.arc((250 * k, 196 * k, 410 * k, 296 * k), 215, 318, fill=GOLD, width=3 * k)
    draw.polygon([(398 * k, 214 * k), (381 * k, 210 * k), (391 * k, 197 * k)], fill=GOLD)
    mark = logo("orbis-horizontaal-voor-donkere-achtergrond", 210 * k)
    image.paste(mark, ((w * k - mark.width) // 2, (104 * k - mark.height) // 2), mark)
    image.resize((w * 2, h * 2), Image.LANCZOS).save(OUT / "dmg-background.png", dpi=(144, 144))


def sidebar():
    w, h = 164, 314
    image = Image.new("RGB", (w * SS, h * SS), NIGHT)
    draw = ImageDraw.Draw(image)
    horizon(draw, w * SS, 232 * SS, 170 * SS, DEEP, GOLD, 2 * SS)
    for rx in (28, 72, 122):
        draw.ellipse((w * SS / 2 - rx * SS, 232 * SS, w * SS / 2 + rx * SS, 572 * SS), outline=(44, 66, 104), width=SS)
    for y in (262, 296):
        draw.arc((-60 * SS, y * SS, 224 * SS, (y + 90) * SS), 180, 360, fill=(44, 66, 104), width=SS)
    mark = logo("orbis-gestapeld-voor-donkere-achtergrond", 132 * SS)
    image.paste(mark, ((w * SS - mark.width) // 2, 40 * SS), mark)
    image.resize((w, h), Image.LANCZOS).save(OUT / "setup-sidebar.bmp")


def header():
    # The header of the setup is white.
    w, h = 150, 57
    image = Image.new("RGB", (w * SS, h * SS), (255, 255, 255))
    mark = logo("orbis-horizontaal-voor-lichte-achtergrond", 128 * SS)
    image.paste(mark, ((w * SS - mark.width) // 2, (h * SS - mark.height) // 2), mark)
    image.resize((w, h), Image.LANCZOS).save(OUT / "setup-header.bmp")


OUT.mkdir(exist_ok=True)
dmg()
sidebar()
header()
