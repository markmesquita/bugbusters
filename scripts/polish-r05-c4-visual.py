#!/usr/bin/env python3
"""Polish visual da Fase 2: janelas quietas, caixas de arquivo e portas na parede.

Não regenera o mapa nem mexe nos originais. Só ajusta atlas já processados e o JSON da fase.
"""
from __future__ import annotations

import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGE = os.path.join(ROOT, "public/assets/processed/r05/stage02")
MAP = os.path.join(ROOT, "public/assets/maps/stage02_map.json")


def dusk(x: int, y: int, w: int, h: int) -> tuple[int, int, int, int]:
    t = y / max(1, h - 1)
    r = int(28 + (92 - 28) * t)
    g = int(42 + (58 - 42) * t)
    b = int(78 + (46 - 78) * t)
    # variação mínima para não parecer um degradê chapado de um pixel só
    r = min(255, r + (x % 5) - 2)
    return (r, g, b, 255)


def quiet_foreground_windows() -> None:
    path = os.path.join(STAGE, "stage02_foreground_atlas.png")
    meta_path = os.path.join(STAGE, "stage02_foreground_atlas.json")
    image = Image.open(path).convert("RGBA")
    meta = json.load(open(meta_path))
    for name in ("window_08", "window_09", "window_10"):
        fr = meta["frames"][name]["frame"]
        crop = image.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"]))
        px = crop.load()
        w, h = crop.size
        inset = 18
        for y in range(inset, h - inset):
            for x in range(inset, w - inset):
                px[x, y] = dusk(x, y, w, h)
        # montantes do caixilho, sem prédios
        draw = ImageDraw.Draw(crop)
        bar = (18, 24, 36, 255)
        for i in (1, 2):
            cx = int(w * i / 3)
            draw.rectangle((cx - 2, inset, cx + 2, h - inset), fill=bar)
        draw.rectangle((inset, int(h * 0.55), w - inset, int(h * 0.55) + 3), fill=bar)
        image.paste(crop, (fr["x"], fr["y"]))
    image.save(path, optimize=True)


def quiet_wall_windows() -> None:
    path = os.path.join(STAGE, "stage02_arch_atlas.png")
    meta_path = os.path.join(STAGE, "stage02_arch_atlas.json")
    image = Image.open(path).convert("RGBA")
    meta = json.load(open(meta_path))
    for name in ("wall_window", "wall_window_wide"):
        fr = meta["frames"][name]["frame"]
        crop = image.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"]))
        px = crop.load()
        w, h = crop.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a < 16:
                    continue
                night = b > r + 18 and b > 55
                lamp = r > 140 and g > 70 and b < 90
                if night or lamp:
                    px[x, y] = dusk(x, y, w, h)
        image.paste(crop, (fr["x"], fr["y"]))
    image.save(path, optimize=True)


def cardboard_frames() -> None:
    path = os.path.join(STAGE, "stage02_props_atlas.png")
    meta_path = os.path.join(STAGE, "stage02_props_atlas.json")
    image = Image.open(path).convert("RGBA")
    meta = json.load(open(meta_path))
    if "archive_intact" in meta["frames"]:
        return
    src = meta["frames"]["box_homolog"]["frame"]
    box = image.crop((src["x"], src["y"], src["x"] + src["w"], src["y"] + src["h"]))
    intact = box.copy()
    cracked = box.copy()
    draw = ImageDraw.Draw(cracked)
    draw.line((18, 16, 70, 62), fill=(92, 58, 32, 255), width=3)
    draw.line((22, 14, 48, 40), fill=(210, 176, 120, 255), width=2)

    flat = Image.new("RGBA", (box.width + 24, 48), (0, 0, 0, 0))
    slab = box.resize((box.width, 28), Image.Resampling.BILINEAR)
    flat.paste(slab, (12, 16), slab)
    fd = ImageDraw.Draw(flat)
    fd.polygon([(8, 20), (28, 8), (46, 18), (20, 30)], fill=(196, 154, 96, 255))
    fd.line((30, 22, 78, 34), fill=(110, 72, 40, 255), width=2)

    hatch = Image.new("RGBA", (88, 36), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hatch)
    hd.rounded_rectangle((2, 4, 85, 32), radius=4, fill=(48, 52, 60, 255), outline=(150, 156, 166, 255), width=2)
    hd.rectangle((36, 14, 52, 22), fill=(16, 18, 22, 255))

    frames = {
        "archive_intact": intact,
        "archive_cracked": cracked,
        "archive_broken": flat,
        "floor_hatch": hatch,
    }
    x = 4
    y = image.height + 8
    gap = 6
    width = image.width
    needed = sum(im.width + gap for im in frames.values()) + 8
    if needed > width:
        width = needed
    canvas = Image.new("RGBA", (width, y + max(im.height for im in frames.values()) + 8), (0, 0, 0, 0))
    canvas.paste(image, (0, 0))
    for name, im in frames.items():
        canvas.paste(im, (x, y), im)
        frames_meta = meta["frames"]
        frames_meta[name] = {
            "frame": {"x": x, "y": y, "w": im.width, "h": im.height},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": im.width, "h": im.height},
            "sourceSize": {"w": im.width, "h": im.height},
            "pivot": {"x": 0.5, "y": 1.0},
        }
        x += im.width + gap
    meta["meta"]["size"] = {"w": canvas.width, "h": canvas.height}
    canvas.save(path, optimize=True)
    json.dump(meta, open(meta_path, "w"), indent=2)
    open(meta_path, "a").write("\n")


def patch_map() -> None:
    data = json.load(open(MAP))
    for layer in data["layers"]["parallax"]:
        if layer["id"] == "skyline_far":
            layer["scrollFactorX"] = 0.08
            layer["alpha"] = 0.4
    for gate in data["layers"]["dynamicGates"]:
        if gate["closedFrame"] == "door_double":
            gate["groundY"] = 500
            gate["scale"] = 1.9084
    for fg in data["layers"].get("foreground", []):
        fg.pop("glass", None)
    office = ["archive_intact", "archive_cracked", "archive_broken", "archive_broken"]
    for prop in data["layers"]["props"]:
        if prop.get("destructible") and prop["id"].startswith("crate_"):
            prop["frame"] = "archive_intact"
            prop["label"] = "archive_intact"
            prop["destructibleFrames"] = office
            prop["debrisKind"] = "CARDBOARD"
    for haz in data["layers"].get("groundHazards", []):
        if haz.get("frame") == "crate_broken":
            haz["atlasKey"] = "stage02_props_atlas"
            haz["frame"] = "floor_hatch"
            haz["scale"] = 0.9
    json.dump(data, open(MAP, "w"), indent=2)
    open(MAP, "a").write("\n")


if __name__ == "__main__":
    quiet_foreground_windows()
    quiet_wall_windows()
    cardboard_frames()
    patch_map()
    print("polish visual aplicado")
