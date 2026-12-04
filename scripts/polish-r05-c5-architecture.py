#!/usr/bin/env python3
"""R05-C5 — parede contínua da Fase 2 e vidro institucional.

Não mexe em colisão, footprints nem nos originais. Reassenta os módulos
para encostarem uns nos outros e deixa um vão nas três portas. O vidro
das janelas de parede vira um entardecer liso, sem skyline.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / "public/assets/processed/r05/stage02/stage02_arch_atlas.png"
ATLAS_JSON = ROOT / "public/assets/processed/r05/stage02/stage02_arch_atlas.json"
MAP = ROOT / "public/assets/maps/stage02_map.json"

SCALE = 1.5152
SEAM = 8
DOOR_HALF = 110
DOOR_VISUAL_HALF = 143 * 1.9084 / 2
JAMB = 28
WIDTHS = {
    "wall_plain": 116,
    "wall_window": 145,
    "wall_window_wide": 242,
    "wall_cork": 117,
    "wall_arch": 132,
}


def span(frame: str) -> float:
    return WIDTHS[frame] * SCALE


def paint_glass(image: Image.Image, frame: dict) -> None:
    crop = image.crop((frame["x"], frame["y"], frame["x"] + frame["w"], frame["y"] + frame["h"]))
    px = crop.load()
    w, h = crop.size
    left = 14 if w > 180 else 24
    right = w - 12
    top = int(h * 0.46)
    bottom = int(h * 0.76)
    for y in range(top, bottom):
        t = (y - top) / max(1, bottom - top - 1)
        base = (
            int(38 + 16 * t),
            int(48 + 4 * t),
            int(64 - 6 * t),
        )
        for x in range(left, right):
            r, g, b, a = px[x, y]
            lum = (r + g + b) // 3
            # Mantém batente e montante claros. Substitui o vão e os pontos de skyline.
            if lum > 150 or a < 16:
                continue
            sheen = 22 if abs(x - (left + (right - left) // 3)) < 2 and t < 0.45 else 0
            px[x, y] = (
                min(255, base[0] + sheen),
                min(255, base[1] + sheen),
                min(255, base[2] + sheen + 6),
                255,
            )
    image.paste(crop, (frame["x"], frame["y"]))


def pack(start: float, end: float, pattern: list[str], role: str) -> list[dict]:
    modules: list[dict] = []
    x = start
    i = 0
    while i < 80 and x < end - 30:
        frame = pattern[i % len(pattern)]
        w = span(frame)
        if x + w > end + 4:
            if frame != "wall_plain" and x + span("wall_plain") <= end + 4:
                frame = "wall_plain"
                w = span(frame)
            else:
                break
        center = round(x + w / 2, 1)
        modules.append(
            {
                "id": f"wall_{role}_{len(modules):02d}",
                "label": role,
                "atlasKey": "stage02_arch_atlas",
                "frame": frame,
                "x": center,
                "groundY": 500,
                "scale": SCALE,
                "flipX": False,
            }
        )
        x = center + w / 2 - SEAM
        i += 1
    return modules


def module_right(module: dict) -> float:
    return module["x"] + span(module["frame"]) / 2


def extend_to(modules: list[dict], target_right: float, role: str) -> None:
    """Encosta a parede no batente. O último painel pode sobrepor o anterior."""
    if not modules:
        return
    current = module_right(modules[-1])
    w = span("wall_plain")
    guard = 0
    while target_right - current > 16 and guard < 6:
        guard += 1
        if target_right - current < w - 20:
            center = round(target_right - w / 2, 1)
        else:
            center = round(current - SEAM + w / 2, 1)
        modules.append(
            {
                "id": "wall_ext",
                "label": role,
                "atlasKey": "stage02_arch_atlas",
                "frame": "wall_plain",
                "x": center,
                "groundY": 500,
                "scale": SCALE,
                "flipX": False,
            }
        )
        current = module_right(modules[-1])
        if target_right - current <= 16:
            break


def rebuild_walls(data: dict) -> None:
    doors = [2100, 4200, 6180]
    segments = [
        (36, doors[0] - DOOR_HALF, ["wall_plain", "wall_window", "wall_plain", "wall_cork"], "Estação de trabalho"),
        (doors[0] + DOOR_HALF, doors[1] - DOOR_HALF, ["wall_plain", "wall_window", "wall_plain", "wall_window"], "Corredor envidraçado"),
        (doors[1] + DOOR_HALF, doors[2] - DOOR_HALF, ["wall_plain", "wall_cork", "wall_plain", "wall_arch", "wall_plain", "wall_window"], "Sala de guerra"),
    ]
    modules: list[dict] = []
    for start, end, pattern, role in segments:
        run = pack(start, end, pattern, role)
        extend_to(run, end + DOOR_HALF - DOOR_VISUAL_HALF + JAMB, role)
        modules.extend(run)
    # Fecha o trecho depois da saída, mesmo que passe um pouco do fim do mapa.
    tail_left = doors[2] + DOOR_VISUAL_HALF - JAMB
    tail = {
        "id": "wall_tail",
        "label": "Sala de guerra",
        "atlasKey": "stage02_arch_atlas",
        "frame": "wall_plain",
        "x": round(tail_left + span("wall_plain") / 2, 1),
        "groundY": 500,
        "scale": SCALE,
        "flipX": False,
    }
    modules.append(tail)
    for index, module in enumerate(modules):
        module["id"] = f"wall_{index:02d}"
    data["layers"]["architectureModules"] = modules
    data["layers"]["foreground"] = [
        item for item in data["layers"].get("foreground", []) if not str(item.get("id", "")).startswith("opening_")
    ]
    for gate in data["layers"]["dynamicGates"]:
        if gate.get("kind") == "LEGACY_SPRITE":
            gate["openFrame"] = "door_double"
            gate["openAlpha"] = 0


def main() -> None:
    meta = json.loads(ATLAS_JSON.read_text())
    image = Image.open(ATLAS).convert("RGBA")
    for name in ("wall_window", "wall_window_wide"):
        paint_glass(image, meta["frames"][name]["frame"])
    image.save(ATLAS)

    data = json.loads(MAP.read_text())
    rebuild_walls(data)
    MAP.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    frames = {}
    for module in data["layers"]["architectureModules"]:
        frames[module["frame"]] = frames.get(module["frame"], 0) + 1
    print(f"modules={len(data['layers']['architectureModules'])} frames={frames}")
    print(f"foreground={len(data['layers']['foreground'])}")


if __name__ == "__main__":
    main()
