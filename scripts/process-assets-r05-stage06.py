#!/usr/bin/env python3
"""Processa a arte da Fase 6 e monta o mapa final de 6400x720."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/originals/art-r05-stage06"
OUT = ROOT / "public/assets/processed/r05/stage06"
MAP = ROOT / "public/assets/maps/stage06_map.json"
ART = ROOT / "artifacts/R05-STAGE06-FINALE"

spec = importlib.util.spec_from_file_location("stage02pipe", ROOT / "scripts/process-assets-r05-stage02.py")
pipe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipe)


def green_key(image: Image.Image) -> Image.Image:
    arr = np.array(image.convert("RGBA"))
    r, g, b = [arr[:, :, i].astype(np.int16) for i in range(3)]
    bg = (g > 105) & (g > r + 30) & (g > b + 24)
    arr[bg, 3] = 0
    fringe = (g > 90) & (g > r + 18) & (g > b + 15) & ~bg
    arr[fringe, 3] = (arr[fringe, 3].astype(np.float32) * 0.25).astype(np.uint8)
    return Image.fromarray(arr)


def trim(image: Image.Image) -> Image.Image:
    arr = np.array(image.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 12)
    if not len(xs):
        return Image.new("RGBA", (4, 4))
    return image.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def boss_frames() -> dict[str, Image.Image]:
    sheet = green_key(Image.open(ROOT / "assets/originals/apocalipse_zeroday_sheet.png.jpeg"))
    names = ["idle_01", "float_01", "move_01", "attack_01", "storm_01",
             "shield_01", "projectile_01", "hurt_01", "defeat_01"]
    cw, ch = sheet.width // 3, sheet.height // 3
    return {
        name: trim(sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)))
        for row in range(3) for col in range(3)
        for name in [names[row * 3 + col]]
    }


def prop_frames() -> dict[str, Image.Image]:
    lever = trim(Image.open(SRC / "stage06_deploy_lever_candidate.png").convert("RGBA"))
    # A fonte só tem uma pose. O estado acionado é uma variação de brilho e compressão
    # vertical, mantendo a base no mesmo pivô. A limitação fica registrada no relatório.
    activated = ImageEnhance.Contrast(lever).enhance(1.14)
    activated = ImageEnhance.Brightness(activated).enhance(1.12)
    activated = activated.resize((lever.width, max(4, int(lever.height * 0.90))), Image.Resampling.LANCZOS)
    activated = ImageOps.pad(activated, lever.size, centering=(0.5, 1.0), color=(0, 0, 0, 0))
    barrier = Image.open(SRC / "reused_stage04/stage04_firewall_vfx_sheet.png")
    barrier = green_key(barrier)
    return {"lever_rest": lever, "lever_activated": activated, "rdm_barrier": trim(barrier)}


def build_map() -> None:
    def wall(zone: int, x: int, source_h: int, width: int) -> dict:
        height = round(width / 2172 * source_h)
        return {"id": f"wall_z{zone}", "textureKey": f"stage06_wall_z{zone}", "x": x,
                "y": 500 - height, "width": width, "height": height,
                "scrollFactorX": 1, "depth": -40, "repeat": False}

    def floor(zone: int, x: int, width: int) -> dict:
        return {"id": f"floor_z{zone}", "textureKey": f"stage06_floor_tile_z{zone}",
                "x": x, "y": 470, "width": width, "height": 250, "depth": -60, "repeat": True}

    def prop(pid: str, frame: str, x: int, y: int, scale: float, w=0, h=0) -> dict:
        return {"id": pid, "label": frame, "atlasKey": "stage06_props_atlas", "frame": frame,
                "x": x, "groundY": y, "scale": scale, "footprint": {"w": w, "h": h},
                "physicalHeightZ": 60, "blocksJump": False, "destructible": False,
                "category": "SOLID" if w else "DECORATION"}

    data = {
        "mapId": "stage06_deploy_finale", "stageNumber": 6,
        "title": "Fase 6: A Alavanca do Deploy & O Crédito na Conta",
        "version": "1.0.0-R05", "dimensions": {
            "viewportWidth": 1280, "viewportHeight": 720, "authoredWorldWidth": 6400,
            "worldHeight": 720, "targetScreensPerZone": 1.7, "targetScreensPerStage": 5,
            "recommendedExpandedWorldWidth": 6400,
            "expansionNote": "Três zonas modulares; panorama original usado apenas como referência."
        },
        "playerSpawn": {"x": 180, "y": 600},
        "layers": {
            "parallax": [
                {"id": "far_z1", "textureKey": "stage06_parallax_z1", "x": 0, "y": 20,
                 "width": 817, "height": 152, "scrollFactorX": .28, "depth": -96, "repeat": False},
                wall(1, 0, 170, 2100), wall(2, 2100, 159, 2100), wall(3, 4200, 159, 2200),
                {"id": "mid_z2", "textureKey": "stage06_parallax_z2", "x": 2320, "y": 72,
                 "width": 648, "height": 128, "scrollFactorX": .62, "depth": -95, "repeat": False},
                {"id": "far_z3", "textureKey": "stage06_parallax_z3", "x": 4420, "y": 48,
                 "width": 810, "height": 222, "scrollFactorX": .3, "depth": -96, "repeat": False}
            ],
            "background": [],
            "floor": {"textureKey": "stage06_floor_tile_z1", "x": 0, "y": 470,
                      "width": 2100, "height": 250, "depth": -60},
            "floorZones": [floor(1, 0, 2100), floor(2, 2100, 2100), floor(3, 4200, 2200)],
            "architectureModules": [],
            "props": [
                prop("lever_socket", "lever_rest", 5960, 650, .72, 90, 20)
            ],
            "walkableBands": [{"minX": 24, "maxX": 6376, "minY": 508, "maxY": 686,
                               "description": "Corredor final e arena do deploy"}],
            "staticColliders": [{"id": "back_wall", "label": "Parede norte", "type": "wall",
                                 "rect": {"x": 0, "y": 492, "w": 6400, "h": 16}, "blocksJump": True}],
            "dynamicGates": [
                {"id": "gate_zone1", "label": "Acesso de elite", "kind": "LEGACY_SPRITE",
                 "atlasKey": "stage06_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier",
                 "x": 2100, "groundY": 650, "scale": .85,
                 "closedRect": {"x": 2072, "y": 500, "w": 56, "h": 190},
                 "blocksJump": True, "initialOpen": False, "openAlpha": 0},
                {"id": "gate_rdm", "label": "Barreira da RDM", "kind": "LEGACY_SPRITE",
                 "atlasKey": "stage06_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier",
                 "x": 3500, "groundY": 650, "scale": .9,
                 "closedRect": {"x": 3472, "y": 500, "w": 56, "h": 190},
                 "blocksJump": True, "initialOpen": False, "openAlpha": 0},
                {"id": "gate_lever", "label": "Alavanca Vermelha", "kind": "LEGACY_SPRITE",
                 "atlasKey": "stage06_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier",
                 "x": 5780, "groundY": 650, "scale": .72,
                 "closedRect": {"x": 5754, "y": 500, "w": 52, "h": 190},
                 "blocksJump": True, "initialOpen": False, "openAlpha": 0}
            ],
            "groundHazards": [],
            "combatZones": [
                {"id": "z1", "name": "Zona 1: Acesso à Alavanca", "minX": 0, "maxX": 2100,
                 "triggerX": 420, "gddEvents": ["hordas de elite"]},
                {"id": "z2", "name": "Zona 2: Último Bloqueio da RDM", "minX": 2101, "maxX": 4200,
                 "triggerX": 2440, "gddEvents": ["Zé da Infra", "subchefes", "barreira da RDM"]},
                {"id": "z3", "name": "Zona 3: Batalha Final", "minX": 4201, "maxX": 6400,
                 "triggerX": 4620, "gddEvents": ["APOCALIPSE ZERO-DAY", "Alavanca Vermelha"]}
            ],
            "foreground": []
        },
        "pendingArt": [
            {"slot": "lever_states", "status": "synthesized",
             "note": "Repouso/acionada derivados de um único recorte candidato."},
            {"slot": "client_phone", "status": "missing",
             "note": "Finale usa painel de conta abstrato e Moeda Alada oficial."}
        ]
    }
    MAP.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    for path in (OUT, MAP.parent, ART):
        path.mkdir(parents=True, exist_ok=True)
    for zone, source_h in ((1, 170), (2, 159), (3, 159)):
        Image.open(SRC / f"stage06_background_architecture_z{zone}.png").convert("RGB").save(
            OUT / f"stage06_wall_z{zone}.png")
        floor = Image.open(SRC / f"stage06_floor_z{zone}.png").convert("RGB")
        floor.save(OUT / f"stage06_floor_strip_z{zone}.png")
        floor.crop((floor.width // 2 - 32, 4, floor.width // 2 + 32, min(floor.height, 68))).save(
            OUT / f"stage06_floor_tile_z{zone}.png")
    Image.open(SRC / "reused_stage05/stage05_parallax_far.png").convert("RGB").save(OUT / "stage06_parallax_z1.png")
    Image.open(SRC / "stage06_parallax_mid_z2.png").convert("RGB").resize((648, 128)).save(OUT / "stage06_parallax_z2.png")
    Image.open(SRC / "stage06_parallax_far_z3.png").convert("RGB").resize((810, 222)).save(OUT / "stage06_parallax_z3.png")
    pipe.pack_atlas(prop_frames(), str(OUT / "stage06_props_atlas.png"), str(OUT / "stage06_props_atlas.json"))
    pipe.pack_atlas(boss_frames(), str(OUT / "boss_apocalipse_zeroday_atlas.png"),
                    str(OUT / "boss_apocalipse_zeroday_atlas.json"))
    build_map()
    panorama = Image.new("RGB", (2172, 504), (8, 9, 20))
    y = 0
    for zone, height in ((1, 170), (2, 159), (3, 159)):
        panorama.paste(Image.open(OUT / f"stage06_wall_z{zone}.png"), (0, y))
        y += height + 8
    panorama.save(ART / "STAGE06_FULL_PANORAMA.png")
    (ART / "ASSET_MANIFEST.json").write_text(json.dumps({
        "stage": 6, "map": "public/assets/maps/stage06_map.json",
        "processedRoot": "public/assets/processed/r05/stage06",
        "boss": "boss_apocalipse_zeroday_atlas",
        "reused": ["npc_ze_infra_atlas", "enemy_drone_500_atlas", "enemy_trojan_atlas",
                   "shared_items_atlas", "shared_vfx_atlas"],
        "panoramaPlayable": False, "terminology": "RDM"
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ART / "MISSING_ASSETS.json").write_text(json.dumps({
        "stage": 6,
        "missing": [
            {"asset": "Celular do cliente", "runtimeSubstitute": "painel de conta abstrato",
             "status": "MISSING_DOCUMENTED"},
            {"asset": "Estados completos da Alavanca Vermelha",
             "runtimeSubstitute": "duas poses sintetizadas por brilho/compressão",
             "status": "SYNTHESIZED_FROM_SINGLE_STATE"},
            {"asset": "Animação narrativa dos demais heróis",
             "runtimeSubstitute": "menção narrativa no painel da finale",
             "status": "MISSING_DOCUMENTED"}
        ]
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("stage06 map/atlases ok", MAP)


if __name__ == "__main__":
    main()
