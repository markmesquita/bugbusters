#!/usr/bin/env python3
"""Extrai a arte oficial da Fase 4. Não altera originais nem a Fase 2/3.

Paredes e pisos saem como imagens contínuas. O panorama não vira mapa.
O parallax distante não é repetido. Zé da Infra reutiliza o atlas já publicado.
"""

from __future__ import annotations

import importlib.util
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "originals", "art-r05-stage04")
OUT = os.path.join(ROOT, "public", "assets", "processed", "r05", "stage04")
MAP_PATH = os.path.join(ROOT, "public", "assets", "maps", "stage04_map.json")
ART = os.path.join(ROOT, "artifacts", "R05-STAGE04-PLAYABLE", "contact")

spec = importlib.util.spec_from_file_location(
    "stage02pipe", os.path.join(ROOT, "scripts", "process-assets-r05-stage02.py")
)
pipe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipe)


def ensure(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def key_green(im: Image.Image) -> Image.Image:
    arr = np.array(im.convert("RGBA"))
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    green = (g > 145) & (g > r + 32) & (g > b + 32)
    arr[green, 3] = 0
    # Franja verde restante, sem comer o ciano nem o amarelo.
    fringe = (g > 120) & (g > r + 18) & (g > b + 18) & (arr[:, :, 3] > 0)
    arr[fringe, 3] = (arr[fringe, 3] * 0.25).astype(np.uint8)
    return Image.fromarray(arr)


def trim(im: Image.Image) -> Image.Image:
    arr = np.array(im)
    ys, xs = np.where(arr[:, :, 3] > 16)
    if len(xs) == 0:
        return Image.new("RGBA", (4, 4), (0, 0, 0, 0))
    return im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def split_pair(path: str) -> tuple[Image.Image, Image.Image]:
    im = key_green(Image.open(path))
    mid = im.width // 2
    return trim(im.crop((0, 0, mid, im.height))), trim(im.crop((mid, 0, im.width, im.height)))


def fade(im: Image.Image) -> Image.Image:
    arr = np.array(im)
    arr[:, :, 3] = (arr[:, :, 3].astype(np.float32) * 0.4).astype(np.uint8)
    return Image.fromarray(arr)


def flat_tile(path: str, name: str) -> None:
    im = Image.open(path).convert("RGB")
    sample = im.crop((im.width // 2 - 24, 8, im.width // 2 + 24, 40))
    sample.save(os.path.join(OUT, name))


def save_wall(src_name: str, out_name: str) -> None:
    Image.open(os.path.join(SRC, src_name)).convert("RGB").save(os.path.join(OUT, out_name))


def drone_atlas() -> None:
    im = key_green(Image.open(os.path.join(SRC, "character_sources", "enemy_http_500_drone_sheet.png")))
    w = im.width // 4
    poses = [trim(im.crop((i * w, 0, (i + 1) * w, im.height))) for i in range(4)]
    # Quatro poses oficiais. Quadros extras só repetem a pose, sem desenho novo.
    mapping = {
        "idle_01": poses[0],
        "walk_01": poses[1],
        "run_01": poses[1],
        "attack1_01": poses[2],
        "hurt_01": poses[0],
        "defeat_01": poses[3],
    }
    pipe.pack_atlas(
        mapping,
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_drone_500_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_drone_500_atlas.json"),
    )


def mecha_atlas() -> None:
    im = key_green(Image.open(os.path.join(SRC, "character_sources", "mecha_mainframe_sheet.png.jpeg")))
    cw, ch = im.width // 3, im.height // 3
    cells = []
    for r in range(3):
        for c in range(3):
            cells.append(trim(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))))
    # Grade oficial 3×3: idle, variação, passo, feixe, impacto, sobrecarga, orbe, fogo, derrota.
    frames = {
        "idle_01": cells[0],
        "idle_02": cells[1],
        "walk_01": cells[2],
        "run_01": cells[2],
        "punch_01": cells[1],
        "slam_01": cells[4],
        "throw_01": cells[3],
        "hurt_01": cells[5],
        "defeat_01": cells[8],
        "orb_01": cells[6],
    }
    pipe.pack_atlas(
        frames,
        os.path.join(ROOT, "public/assets/processed/r05/bosses/boss_mecha_mainframe_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/bosses/boss_mecha_mainframe_atlas.json"),
    )


def contact(frames: dict[str, Image.Image], path: str) -> None:
    items = list(frames.items())
    sheet = Image.new("RGBA", (160 * max(1, len(items)), 180), (16, 18, 28, 255))
    for i, (name, im) in enumerate(items):
        thumb = im.copy()
        thumb.thumbnail((140, 150))
        sheet.paste(thumb, (i * 160 + 8, 8), thumb)
    sheet.convert("RGB").save(path, quality=80)


def build_map() -> None:
    atlas = json.load(open(os.path.join(OUT, "stage04_props_atlas.json")))

    def prop(pid, frame, x, y, scale, footprint, destructible=False, frames=None, drop=None, category="DECORATION"):
        item = {
            "id": pid,
            "label": frame,
            "atlasKey": "stage04_props_atlas",
            "frame": frame,
            "x": x,
            "groundY": y,
            "scale": scale,
            "footprint": footprint,
            "physicalHeightZ": 48,
            "blocksJump": False,
            "destructible": destructible,
            "category": category,
        }
        if destructible:
            item["destructibleFrames"] = frames
            item["maxHp"] = 3
            item["debrisKind"] = "METAL"
            if drop:
                item["dropItemType"] = drop
        return item

    props = [
        prop("rack_a", "rack_intact", 640, 530, 0.72, {"w": 36, "h": 14}, True, ["rack_intact", "rack_broken", "rack_fade", "rack_fade"], "TECLADO", "DESTRUCTIBLE"),
        prop("rack_b", "rack_intact", 1280, 530, 0.72, {"w": 0, "h": 0}, True, ["rack_intact", "rack_broken", "rack_fade", "rack_fade"], None, "DESTRUCTIBLE"),
        prop("box_a", "homolog_intact", 980, 545, 0.7, {"w": 0, "h": 0}, True, ["homolog_intact", "homolog_broken", "homolog_fade", "homolog_fade"], "CAFE_EXPRESSO", "DESTRUCTIBLE"),
        prop("rdm_lock", "homolog_intact", 3000, 630, 0.74, {"w": 40, "h": 16}, True, ["homolog_intact", "homolog_broken", "homolog_fade", "homolog_fade"], "NOTEBOOK_PLAC", "DESTRUCTIBLE"),
        prop("rack_c", "rack_intact", 4700, 530, 0.72, {"w": 0, "h": 0}, True, ["rack_intact", "rack_broken", "rack_fade", "rack_fade"], None, "DESTRUCTIBLE"),
        prop("cabinet_a", "cabinet_closed", 2460, 528, 0.62, {"w": 0, "h": 0}),
        prop("cabinet_b", "cabinet_open", 5200, 528, 0.62, {"w": 0, "h": 0}),
    ]

    def wall(pid, key, x, tex_h, zone_w):
        height = round(zone_w / 2172 * tex_h)
        return {
            "id": pid,
            "textureKey": key,
            "x": x,
            "y": 500 - height,
            "width": zone_w,
            "height": height,
            "scrollFactorX": 1,
            "depth": -40,
            "repeat": False,
        }

    def far(pid, key, x):
        return {
            "id": pid,
            "textureKey": key,
            "x": x,
            "y": 18,
            "width": 900,
            "height": 96,
            "scrollFactorX": 0.28,
            "depth": -96,
            "repeat": False,
        }

    mapa = {
        "mapId": "stage04_prodeb_datacenter",
        "stageNumber": 4,
        "title": "Fase 4: Data Center & Infraestrutura da PRODEB",
        "version": "1.0.0-R05",
        "dimensions": {
            "viewportWidth": 1280,
            "viewportHeight": 720,
            "authoredWorldWidth": 6400,
            "worldHeight": 720,
            "targetScreensPerZone": 1.7,
            "targetScreensPerStage": 5.0,
            "recommendedExpandedWorldWidth": 6400,
            "expansionNote": "Paredes oficiais contínuas por zona. O panorama não é o mapa. O parallax distante não se repete.",
        },
        "playerSpawn": {"x": 180, "y": 600},
        "layers": {
            "parallax": [
                wall("wall_z1", "stage04_wall_z1", 0, 191, 2100),
                wall("wall_z2", "stage04_wall_z2", 2100, 179, 2100),
                wall("wall_z3", "stage04_wall_z3", 4200, 181, 2200),
            ],
            "background": [],
            "floor": {
                "textureKey": "stage04_floor_tile_z1",
                "x": 0,
                "y": 470,
                "width": 2100,
                "height": 250,
                "depth": -60,
            },
            "floorZones": [
                {"id": "floor_z1", "textureKey": "stage04_floor_tile_z1", "x": 0, "y": 470, "width": 2100, "height": 250, "depth": -60, "repeat": True},
                {"id": "floor_z2", "textureKey": "stage04_floor_tile_z2", "x": 2100, "y": 470, "width": 2100, "height": 250, "depth": -60, "repeat": True},
                {"id": "floor_z3", "textureKey": "stage04_floor_tile_z3", "x": 4200, "y": 470, "width": 2200, "height": 250, "depth": -60, "repeat": True},
            ],
            "architectureModules": [],
            "props": props,
            "walkableBands": [
                {"minX": 24, "maxX": 6376, "minY": 508, "maxY": 686, "description": "Corredor do data center, com faixa de serviço ao sul na zona 2"}
            ],
            "staticColliders": [
                {"id": "back_wall", "label": "Parede norte", "type": "wall", "rect": {"x": 0, "y": 492, "w": 6400, "h": 16}}
            ],
            "vehiclePaths": [
                {
                    "id": "service_lane_z2",
                    "label": "Faixa de serviço da sala dos geradores",
                    "laneY": 662,
                    "minX": 2300,
                    "maxX": 4050,
                    "halfHeight": 16,
                    "sidewalkY": 590,
                }
            ],
            "dynamicGates": [
                {
                    "id": "gate_zone1_door",
                    "label": "Porta do corredor frio",
                    "kind": "LEGACY_SPRITE",
                    "atlasKey": "stage04_props_atlas",
                    "closedFrame": "barrier",
                    "openFrame": "barrier",
                    "x": 2100,
                    "groundY": 620,
                    "scale": 0.9,
                    "closedRect": {"x": 2072, "y": 500, "w": 56, "h": 190},
                    "blocksJump": True,
                    "initialOpen": False,
                    "openAlpha": 0,
                },
                {
                    "id": "gate_rdm",
                    "label": "Barreira elétrica da RDM",
                    "kind": "LEGACY_SPRITE",
                    "atlasKey": "stage04_props_atlas",
                    "closedFrame": "bolt",
                    "openFrame": "bolt",
                    "x": 3300,
                    "groundY": 640,
                    "scale": 1.1,
                    "closedRect": {"x": 3272, "y": 500, "w": 56, "h": 190},
                    "blocksJump": True,
                    "initialOpen": False,
                    "openAlpha": 0,
                },
                {
                    "id": "gate_stage04_exit",
                    "label": "Saída da subestação",
                    "kind": "LEGACY_SPRITE",
                    "atlasKey": "stage04_props_atlas",
                    "closedFrame": "barrier",
                    "openFrame": "barrier",
                    "x": 6180,
                    "groundY": 620,
                    "scale": 0.9,
                    "closedRect": {"x": 6152, "y": 500, "w": 56, "h": 190},
                    "blocksJump": True,
                    "initialOpen": False,
                    "openAlpha": 0,
                },
            ],
            "groundHazards": [],
            "combatZones": [
                {"id": "z1", "name": "Zona 1: Corredor Frio", "minX": 0, "maxX": 2100, "triggerX": 420, "gddEvents": ["Drone Erro 500", "Trojan"]},
                {"id": "z2", "name": "Zona 2: Sala dos Geradores", "minX": 2101, "maxX": 4200, "triggerX": 2480, "gddEvents": ["Zé da Infra", "barreira da RDM", "Luciano"]},
                {"id": "z3", "name": "Zona 3: Subestação Principal", "minX": 4201, "maxX": 6400, "triggerX": 4600, "gddEvents": ["Mecha-Mainframe"]},
            ],
            "foreground": [],
        },
        "pendingArt": [
            {
                "slot": "stage04_parallax_far",
                "status": "withheld_opaque",
                "note": "Os recortes não são vista lateral nem contínuos. A parede oficial permanece opaca, sem furo, sem mosaico e sem esticar.",
            },
            {
                "slot": "npc_ze_infra",
                "status": "reused_stage03_atlas",
                "note": "O atlas publicado na Fase 3 permanece. O JPEG desta pasta não substitui o arquivo homologado.",
            },
        ],
    }
    # barrier frame must exist
    if "barrier" not in atlas["frames"]:
        raise SystemExit("frame barrier ausente")
    with open(MAP_PATH, "w", encoding="utf-8") as handle:
        json.dump(mapa, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


def main() -> None:
    ensure(OUT)
    ensure(os.path.join(ROOT, "public/assets/processed/r05/enemies"))
    ensure(os.path.join(ROOT, "public/assets/processed/r05/bosses"))
    ensure(ART)
    save_wall("stage04_background_architecture_z1.png", "stage04_wall_z1.png")
    save_wall("stage04_background_architecture_z2.png", "stage04_wall_z2.png")
    save_wall("stage04_background_architecture_z3.png", "stage04_wall_z3.png")
    for i, name in enumerate(("stage04_floor_z1.png", "stage04_floor_z2.png", "stage04_floor_z3.png"), 1):
        Image.open(os.path.join(SRC, name)).convert("RGB").save(os.path.join(OUT, f"stage04_floor_strip_z{i}.png"))
        flat_tile(os.path.join(SRC, name), f"stage04_floor_tile_z{i}.png")
    for i, name in enumerate(("stage04_parallax_far_z1.png", "stage04_parallax_far_z2.png", "stage04_parallax_far_z3.png"), 1):
        Image.open(os.path.join(SRC, name)).convert("RGB").save(os.path.join(OUT, f"stage04_parallax_z{i}.png"))

    homolog_a, homolog_b = split_pair(os.path.join(SRC, "stage04_breakable_homologacao_sheet.png"))
    rack_a, rack_b = split_pair(os.path.join(SRC, "stage04_breakable_rack_sheet.png"))
    cab_a, cab_b = split_pair(os.path.join(SRC, "stage04_electrical_cabinet_sheet.png"))
    bolt = trim(key_green(Image.open(os.path.join(SRC, "stage04_firewall_vfx_sheet.png"))))
    props_im = key_green(Image.open(os.path.join(SRC, "stage04_props_sheet.png")))
    boxes = pipe.components(props_im, 1500)
    # O componente mais largo e baixo da folha de props é a fita da barreira.
    barrier = None
    best = 0
    for box in boxes:
        w, h = box[2] - box[0], box[3] - box[1]
        score = w / max(1, h)
        if w > 80 and score > best:
            best = score
            barrier = pipe.crop_component(props_im, box)
    if barrier is None:
        barrier = bolt
    frames = {
        "homolog_intact": homolog_a,
        "homolog_broken": homolog_b,
        "homolog_fade": fade(homolog_b),
        "rack_intact": rack_a,
        "rack_broken": rack_b,
        "rack_fade": fade(rack_b),
        "cabinet_closed": cab_a,
        "cabinet_open": cab_b,
        "bolt": bolt,
        "barrier": barrier,
    }
    pipe.pack_atlas(frames, os.path.join(OUT, "stage04_props_atlas.png"), os.path.join(OUT, "stage04_props_atlas.json"))
    contact(frames, os.path.join(ART, "props_contact.jpg"))
    drone_atlas()
    mecha_atlas()
    pipe.process_character(
        os.path.join(ROOT, "assets/originals/art-r03/enemy_trojan_horse_sheet.png"),
        ["idle", "walk", "run", "attack1", "attack2", "hurt", "malfunction", "defeat"],
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_trojan_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_trojan_atlas.json"),
    )
    panorama = Image.new("RGB", (2172, 191 + 179 + 181 + 8), (8, 12, 28))
    y = 0
    for name, h in (("stage04_wall_z1.png", 191), ("stage04_wall_z2.png", 179), ("stage04_wall_z3.png", 181)):
        wall_im = Image.open(os.path.join(OUT, name))
        panorama.paste(wall_im, (0, y))
        y += h + 4
    ensure(os.path.join(ROOT, "artifacts/R05-STAGE04-PLAYABLE"))
    panorama.save(os.path.join(ROOT, "artifacts/R05-STAGE04-PLAYABLE/STAGE04_FULL_PANORAMA.png"))
    build_map()
    print("stage04 map ok", MAP_PATH)


if __name__ == "__main__":
    main()
