#!/usr/bin/env python3
"""Processa a arte da Fase 5 sem usar o panorama como mapa jogável."""

from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/originals/art-r05-stage05"
OUT = ROOT / "public/assets/processed/r05/stage05"
MAP = ROOT / "public/assets/maps/stage05_map.json"
ART = ROOT / "artifacts/R05-STAGE05-PLAYABLE"
CONTACT = ART / "contact"

spec = importlib.util.spec_from_file_location("stage02pipe", ROOT / "scripts/process-assets-r05-stage02.py")
pipe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipe)


def checker_key(im: Image.Image) -> Image.Image:
    arr = np.array(im.convert("RGBA"))
    rgb = arr[:, :, :3].astype(np.int16)
    hi = rgb.max(axis=2)
    lo = rgb.min(axis=2)
    checker = (lo > 184) & ((hi - lo) < 22)
    arr[checker, 3] = 0
    return Image.fromarray(arr)


def green_key(im: Image.Image) -> Image.Image:
    arr = np.array(im.convert("RGBA"))
    r, g, b = [arr[:, :, i].astype(np.int16) for i in range(3)]
    bg = (g > 125) & (g > r + 28) & (g > b + 22)
    arr[bg, 3] = 0
    fringe = (g > 105) & (g > r + 16) & (g > b + 14) & ~bg
    arr[fringe, 3] = (arr[fringe, 3].astype(np.float32) * 0.3).astype(np.uint8)
    return Image.fromarray(arr)


def trim(im: Image.Image) -> Image.Image:
    arr = np.array(im)
    ys, xs = np.where(arr[:, :, 3] > 12)
    if not len(xs):
        return Image.new("RGBA", (4, 4))
    return im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def grid_frames(path: Path, names: list[str], cols=3, rows=3) -> dict[str, Image.Image]:
    im = green_key(Image.open(path))
    cw, ch = im.width // cols, im.height // rows
    cells = [trim(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))) for r in range(rows) for c in range(cols)]
    return {name: cells[min(i, len(cells) - 1)] for i, name in enumerate(names)}


def contact(frames: dict[str, Image.Image], target: Path) -> None:
    items = list(frames.items())
    sheet = Image.new("RGB", (200 * min(5, len(items)), 210 * ((len(items) + 4) // 5)), (12, 16, 30))
    draw = ImageDraw.Draw(sheet)
    for i, (name, image) in enumerate(items):
        x, y = (i % 5) * 200, (i // 5) * 210
        thumb = image.copy()
        thumb.thumbnail((180, 170))
        sheet.paste(thumb, (x + (190 - thumb.width) // 2, y + 5), thumb)
        draw.text((x + 8, y + 182), name, fill=(230, 238, 255))
    sheet.save(target, quality=86)


def atlas_from_sheet() -> dict[str, Image.Image]:
    keyed = checker_key(Image.open(SRC / "stage05_props_sheet.png"))
    boxes = sorted(pipe.components(keyed, 180), key=lambda b: (b[1], b[0]))
    crops = [pipe.crop_component(keyed, box) for box in boxes]
    names = [
        "console", "server", "terminal", "rack", "desk", "crate_grey", "crate_gold",
        "crate_blue", "crate_small", "barrel", "vault_rack", "vault_door",
        "shield_pedestal", "beacon", "lever", "low_console", "railing",
        "portal_pad", "data_spikes", "data_slash", "data_crack",
    ]
    frames = {name: crops[i] for i, name in enumerate(names) if i < len(crops)}
    frames["consent_shield"] = trim(checker_key(Image.open(SRC / "stage05_consent_shield.png")))
    frames["rdm_barrier"] = trim(checker_key(Image.open(SRC / "stage05_firewall_vfx_sheet.png")))
    return frames


def build_map() -> None:
    def wall(zone: int, x: int, h: int, width: int):
        return {
            "id": f"wall_z{zone}", "textureKey": f"stage05_wall_z{zone}", "x": x,
            "y": 500 - round(width / 2172 * h), "width": width,
            "height": round(width / 2172 * h), "scrollFactorX": 1, "depth": -40, "repeat": False,
        }

    def floor(zone: int, x: int, width: int):
        return {
            "id": f"floor_z{zone}", "textureKey": f"stage05_floor_tile_z{zone}",
            "x": x, "y": 470, "width": width, "height": 250, "depth": -60, "repeat": True,
        }

    def prop(pid: str, frame: str, x: int, y: int, scale: float, w=0, h=0):
        return {
            "id": pid, "label": frame, "atlasKey": "stage05_props_atlas", "frame": frame,
            "x": x, "groundY": y, "scale": scale, "footprint": {"w": w, "h": h},
            "physicalHeightZ": 56, "blocksJump": False, "destructible": False,
            "category": "SOLID" if w else "DECORATION",
        }

    mapa = {
        "mapId": "stage05_portal_registradoras", "stageNumber": 5,
        "title": "Fase 5: O Portal das Registradoras — Núclea, CERC e B3",
        "version": "1.0.0-R05", "dimensions": {
            "viewportWidth": 1280, "viewportHeight": 720, "authoredWorldWidth": 6400,
            "worldHeight": 720, "targetScreensPerZone": 1.7, "targetScreensPerStage": 5,
            "recommendedExpandedWorldWidth": 6400,
            "expansionNote": "Paredes e pisos por zona; panorama apenas como referência. Z2 fechada sem parallax distante.",
        },
        "playerSpawn": {"x": 180, "y": 600},
        "layers": {
            "parallax": [
                {"id": "far_z1", "textureKey": "stage05_parallax_z1", "x": 0, "y": 18, "width": 817, "height": 152, "scrollFactorX": 0.28, "depth": -96, "repeat": False},
                wall(1, 0, 167, 2100), wall(2, 2100, 163, 2100), wall(3, 4200, 169, 2200),
                {"id": "far_z3", "textureKey": "stage05_parallax_z3", "x": 4200, "y": 18, "width": 817, "height": 152, "scrollFactorX": 0.28, "depth": -96, "repeat": False},
            ],
            "background": [],
            "floor": {"textureKey": "stage05_floor_tile_z1", "x": 0, "y": 470, "width": 2100, "height": 250, "depth": -60},
            "floorZones": [floor(1, 0, 2100), floor(2, 2100, 2100), floor(3, 4200, 2200)],
            "architectureModules": [],
            "props": [
                prop("console_z1", "console", 720, 535, .72, 48, 16),
                prop("server_z1", "server", 1540, 530, .72, 42, 16),
                prop("vault_a", "vault_door", 2460, 525, .78, 64, 18),
                prop("shield_a", "consent_shield", 2900, 635, .9),
                prop("vault_b", "vault_door", 3700, 525, .78, 64, 18),
                prop("portal_pad", "portal_pad", 5320, 650, .9),
            ],
            "walkableBands": [{"minX": 24, "maxX": 6376, "minY": 508, "maxY": 686, "description": "Passarela digital e câmaras do portal"}],
            "staticColliders": [{"id": "back_wall", "label": "Parede norte", "type": "wall", "rect": {"x": 0, "y": 492, "w": 6400, "h": 16}, "blocksJump": True}],
            "dynamicGates": [
                {"id": "gate_zone1", "label": "Porta da Ponte de Dados", "kind": "LEGACY_SPRITE", "atlasKey": "stage05_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier", "x": 2100, "groundY": 650, "scale": .85, "closedRect": {"x": 2072, "y": 500, "w": 56, "h": 190}, "blocksJump": True, "initialOpen": False, "openAlpha": 0},
                {"id": "gate_rdm", "label": "Barreira da RDM", "kind": "LEGACY_SPRITE", "atlasKey": "stage05_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier", "x": 3500, "groundY": 650, "scale": .9, "closedRect": {"x": 3472, "y": 500, "w": 56, "h": 190}, "blocksJump": True, "initialOpen": False, "openAlpha": 0},
                {"id": "gate_stage05_exit", "label": "Saída do Portal", "kind": "LEGACY_SPRITE", "atlasKey": "stage05_props_atlas", "closedFrame": "rdm_barrier", "openFrame": "rdm_barrier", "x": 6180, "groundY": 650, "scale": .85, "closedRect": {"x": 6152, "y": 500, "w": 56, "h": 190}, "blocksJump": True, "initialOpen": False, "openAlpha": 0},
            ],
            "groundHazards": [
                # Faixa sul apenas — o corredor norte (≈545) permanece caminhável e saltável.
                {"id": "void_z1_a", "label": "Abertura no abismo digital", "kind": "OUT_OF_BOUNDS_HOLE", "category": "GROUND_HAZARD", "atlasKey": "stage05_props_atlas", "frame": "portal_pad", "x": 1160, "groundY": 670, "scale": .72, "openingRect": {"x": 1100, "y": 648, "w": 120, "h": 40}, "causesFall": True, "damageHp": 10, "safeRespawn": {"x": 1010, "y": 560}},
                {"id": "void_z1_b", "label": "Fenda de dados", "kind": "OUT_OF_BOUNDS_HOLE", "category": "GROUND_HAZARD", "atlasKey": "stage05_props_atlas", "frame": "data_crack", "x": 1770, "groundY": 670, "scale": .75, "openingRect": {"x": 1720, "y": 648, "w": 110, "h": 40}, "causesFall": True, "damageHp": 10, "safeRespawn": {"x": 1640, "y": 560}},
            ],
            "combatZones": [
                {"id": "z1", "name": "Zona 1: Ponte de Dados", "minX": 0, "maxX": 2100, "triggerX": 420, "gddEvents": ["Parasitas de Duplicidade", "abismo digital"]},
                {"id": "z2", "name": "Zona 2: Câmara dos Cofres", "minX": 2101, "maxX": 4200, "triggerX": 2440, "gddEvents": ["João", "Zé da Infra", "Banco Parceiro", "barreira da RDM"]},
                {"id": "z3", "name": "Zona 3: Núcleo do Portal", "minX": 4201, "maxX": 6400, "triggerX": 4620, "gddEvents": ["O Gênio Corrompido"]},
            ],
            "foreground": [],
        },
        "pendingArt": [{"slot": "parasitas_duplicidade", "status": "provisional", "note": "Reutiliza Vírus de Memória; folha oficial não existe."}],
    }
    MAP.write_text(json.dumps(mapa, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    for p in (OUT, MAP.parent, CONTACT, ROOT / "public/assets/processed/r05/bosses", ROOT / "public/assets/processed/r05/npcs"):
        p.mkdir(parents=True, exist_ok=True)
    for i, (wall_h, floor_name) in enumerate(((167, "stage05_floor_z1.png"), (163, "stage05_floor_z2.png"), (169, "stage05_floor_z3.png")), 1):
        Image.open(SRC / f"stage05_background_architecture_z{i}.png").convert("RGB").save(OUT / f"stage05_wall_z{i}.png")
        floor = Image.open(SRC / floor_name).convert("RGB")
        floor.save(OUT / f"stage05_floor_strip_z{i}.png")
        floor.crop((floor.width // 2 - 32, 4, floor.width // 2 + 32, min(floor.height, 68))).save(OUT / f"stage05_floor_tile_z{i}.png")
    Image.open(SRC / "stage05_parallax_far_z1.png").convert("RGB").save(OUT / "stage05_parallax_z1.png")
    Image.open(SRC / "stage05_parallax_far_z3.png").convert("RGB").save(OUT / "stage05_parallax_z3.png")

    props = atlas_from_sheet()
    pipe.pack_atlas(props, str(OUT / "stage05_props_atlas.png"), str(OUT / "stage05_props_atlas.json"))
    contact(props, CONTACT / "stage05_props_contact.jpg")

    genio = grid_frames(ROOT / "assets/originals/genio_sheet.jpeg", [
        "intro_01", "idle_01", "float_01", "move_01", "attack_01", "scrolls_01",
        "special_01", "hurt_01", "defeat_01",
    ])
    pipe.pack_atlas(genio, str(ROOT / "public/assets/processed/r05/bosses/boss_genio_corrompido_atlas.png"), str(ROOT / "public/assets/processed/r05/bosses/boss_genio_corrompido_atlas.json"))
    contact(genio, CONTACT / "genio_contact.jpg")

    banco = grid_frames(ROOT / "assets/originals/banco_parceiro_sheet.jpeg", [
        "idle_01", "walk_01", "run_01", "consent_01", "shield_01", "wave_01",
        "coin_01", "protect_01", "hurt_01",
    ])
    pipe.pack_atlas(banco, str(ROOT / "public/assets/processed/r05/npcs/npc_banco_parceiro_atlas.png"), str(ROOT / "public/assets/processed/r05/npcs/npc_banco_parceiro_atlas.json"))
    contact(banco, CONTACT / "banco_parceiro_contact.jpg")

    panorama = Image.new("RGB", (2172, 507), (8, 12, 28))
    y = 0
    for i, h in enumerate((167, 163, 169), 1):
        panorama.paste(Image.open(OUT / f"stage05_wall_z{i}.png"), (0, y))
        y += h + 4
    panorama.save(ART / "STAGE05_FULL_PANORAMA.png")
    build_map()
    (ART / "MISSING_ASSETS.json").write_text(json.dumps({
        "stage": 5,
        "missing": [{
            "asset": "Parasitas de Duplicidade",
            "status": "PROVISIONAL_NOT_DEFINITIVE",
            "runtimeSubstitute": "enemy_memory_virus_atlas",
            "behavior": "duplicação com clones limitados pela cena",
            "note": "Não existe folha oficial. O substituto não deve ser tratado como arte definitiva.",
        }],
        "limitations": ["Animações do Gênio e Banco usam as nove poses disponíveis, sem inventar quadros intermediários."],
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ART / "ASSET_MANIFEST.json").write_text(json.dumps({
        "stage": 5, "map": "public/assets/maps/stage05_map.json",
        "processedRoot": "public/assets/processed/r05/stage05",
        "boss": "boss_genio_corrompido_atlas", "supportNpc": "npc_banco_parceiro_atlas",
        "reused": ["npc_joao_atlas", "npc_ze_infra_atlas", "enemy_memory_virus_atlas"],
        "panoramaPlayable": False, "terminology": "RDM",
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("stage05 map ok", MAP)


if __name__ == "__main__":
    main()
