#!/usr/bin/env python3
"""Extrai a arte oficial da Fase 3 e grava atlas + stage03_map.json.

Não altera os originais e não reconstrói o mapa da Fase 2.
O panorama e o parallax da colunata não entram no cenário: o primeiro é referência,
o segundo repetiria um pátio externo dentro do corredor.
"""

from __future__ import annotations

import importlib.util
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "originals", "art-r05-stage03")
ART = os.path.join(ROOT, "assets", "originals", "art-r03")
OUT = os.path.join(ROOT, "public", "assets", "processed", "r05", "stage03")
MAP_PATH = os.path.join(ROOT, "public", "assets", "maps", "stage03_map.json")

spec = importlib.util.spec_from_file_location(
    "stage02pipe", os.path.join(ROOT, "scripts", "process-assets-r05-stage02.py")
)
pipe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipe)

WORLD_W = 6400
WALL_H = 248
GROUND_Y = 500

ARCH_NAMES = {
    4: "wall_marble",
    5: "pier_a",
    6: "pier_b",
    7: "door_reception",
    12: "wall_board",
    13: "wall_beige",
    14: "pier_c",
    16: "pier_d",
    18: "wall_window",
    19: "wall_glass",
    20: "wall_glass_side",
    22: "counter",
    26: "turnstile_a",
    27: "turnstile_b",
    28: "turnstile_c",
    30: "turnstile_d",
    48: "wood_wide",
    50: "wood_door",
    51: "wood_panel",
    53: "wood_cabinet",
    54: "wood_crest",
    58: "wood_slim",
    60: "sign_bugbusters",
    63: "sign_portaria",
    64: "sign_recepcao",
    65: "sign_certificacao",
}

PROP_NAMES = {
    43: "file_intact",
    44: "file_cracked",
    45: "file_broken",
}

RECEPTION = ["wall_marble", "wall_beige", "pier_a", "wall_glass", "pier_c", "wall_beige"]
CERT = ["wall_glass", "pier_d", "wall_window", "wall_glass_side", "pier_b", "wall_beige"]
FISCAL = ["wood_wide", "wood_panel", "wood_cabinet", "wood_crest", "wood_slim", "wood_panel"]


def ensure(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def named_frames(sheet: Image.Image, boxes, names: dict[int, str]) -> dict[str, Image.Image]:
    frames = {}
    for index, name in names.items():
        if index >= len(boxes):
            raise SystemExit(f"componente {index} ({name}) ausente em {sheet.size}, total {len(boxes)}")
        frames[name] = pipe.crop_component(sheet, boxes[index])
    return frames


def save_crop(im: Image.Image, box, path: str) -> None:
    cell = pipe.crop_component(im, (*box, 1))
    cell.save(path)


def floor_tiles(path: str) -> None:
    im = Image.open(path).convert("RGBA")
    boxes = [b for b in pipe.components(im, 2500) if (b[2] - b[0]) >= 70 and (b[3] - b[1]) >= 70]
    boxes.sort(key=lambda b: (b[1], b[0]))
    if len(boxes) < 3:
        raise SystemExit(f"piso com poucos módulos: {len(boxes)}")
    picks = {
        "stage03_floor_reception": boxes[0],
        "stage03_floor_cert": boxes[len(boxes) // 2],
        "stage03_floor_fiscal": boxes[(len(boxes) * 3) // 4],
    }
    for name, box in picks.items():
        save_crop(im, box[:4], os.path.join(OUT, f"{name}.png"))
        print(name, box[2] - box[0], box[3] - box[1])


def ceiling_and_wash(bg_path: str, arch: Image.Image, frames: dict[str, Image.Image]) -> None:
    bg = Image.open(bg_path).convert("RGBA")
    # Faixa das luminárias, sem a parede institucional inteira.
    lights = bg.crop((40, 8, bg.width - 40, 168))
    lights.save(os.path.join(OUT, "stage03_ceiling.png"))
    sample = frames["wall_beige"].resize((48, 48))
    sample.save(os.path.join(OUT, "stage03_wall_wash.png"))


def place_run(frames, names, x0, x1, sizes) -> list[dict]:
    modules = []
    cursor = x0
    i = 0
    guard = 0
    while cursor < x1 - 12 and guard < 80:
        guard += 1
        name = names[i % len(names)]
        i += 1
        w, h = sizes[name]
        scale = WALL_H / h
        vis = w * scale
        right = cursor + vis
        if right > x1:
            remain = x1 - cursor
            if remain < 36:
                break
            # Fecha o vão com o módulo, aceitando sobreposição pequena.
            cx = x1 - vis / 2
            modules.append((name, round(cx, 1), round(scale, 4)))
            break
        modules.append((name, round(cursor + vis / 2, 1), round(scale, 4)))
        cursor += vis - 2
    return [
        {
            "id": f"wall_{len(modules)}_{idx}",
            "label": name,
            "atlasKey": "stage03_arch_atlas",
            "frame": name,
            "x": x,
            "groundY": GROUND_Y,
            "scale": scale,
            "flipX": False,
        }
        for idx, (name, x, scale) in enumerate(modules)
    ]


def gate(gid, label, frame, x, sizes) -> dict:
    w, h = sizes[frame]
    scale = WALL_H / h
    return {
        "id": gid,
        "label": label,
        "kind": "LEGACY_SPRITE",
        "atlasKey": "stage03_arch_atlas",
        "closedFrame": frame,
        "openFrame": frame,
        "x": x,
        "groundY": GROUND_Y,
        "scale": round(scale, 4),
        "closedRect": {"x": x - 28, "y": 500, "w": 56, "h": 190},
        "blocksJump": True,
        "initialOpen": False,
        "openAlpha": 0,
    }


def build_map(sizes) -> dict:
    door_w = sizes["door_reception"][0] * (WALL_H / sizes["door_reception"][1])
    wood_w = sizes["wood_door"][0] * (WALL_H / sizes["wood_door"][1])
    bays = [
        (2100, door_w / 2),
        (4200, wood_w / 2),
        (6180, wood_w / 2),
    ]
    runs = []
    segments = [
        (48, bays[0][0] - bays[0][1], RECEPTION),
        (bays[0][0] + bays[0][1], bays[1][0] - bays[1][1], CERT),
        (bays[1][0] + bays[1][1], bays[2][0] - bays[2][1], FISCAL),
        (bays[2][0] + bays[2][1], 6360, FISCAL),
    ]
    modules = []
    for x0, x1, names in segments:
        modules.extend(place_run(None, names, x0, x1, sizes))
    for i, mod in enumerate(modules):
        mod["id"] = f"wall_{i:02d}"

    props = []
    for i, (frame, x) in enumerate(
        [("turnstile_a", 620), ("turnstile_b", 980), ("turnstile_c", 1360), ("turnstile_d", 1680)]
    ):
        props.append(
            {
                "id": f"turnstile_{i}",
                "label": frame,
                "atlasKey": "stage03_arch_atlas",
                "frame": frame,
                "x": x,
                "groundY": 528,
                "scale": round(150 / sizes[frame][1], 4),
                "footprint": {"w": 0, "h": 0},
                "physicalHeightZ": 40,
                "blocksJump": False,
                "destructible": False,
                "category": "DECORATION",
            }
        )
    props.append(
        {
            "id": "counter_reception",
            "label": "counter",
            "atlasKey": "stage03_arch_atlas",
            "frame": "counter",
            "x": 420,
            "groundY": 536,
            "scale": round(140 / sizes["counter"][1], 4),
            "footprint": {"w": 70, "h": 16},
            "physicalHeightZ": 48,
            "blocksJump": False,
            "destructible": False,
            "category": "SOLID",
        }
    )

    def file_prop(pid, x, y, drop, solid):
        return {
            "id": pid,
            "label": "arquivo fiscal",
            "atlasKey": "stage03_props_atlas",
            "frame": "file_intact",
            "x": x,
            "groundY": y,
            "scale": 0.9,
            "footprint": {"w": 36, "h": 16} if solid else {"w": 0, "h": 0},
            "physicalHeightZ": 42,
            "blocksJump": False,
            "destructible": True,
            "destructibleFrames": ["file_intact", "file_cracked", "file_broken", "file_broken"],
            "maxHp": 3,
            "debrisKind": "CARDBOARD",
            "category": "DESTRUCTIBLE",
            "dropItemType": drop,
        }

    props.extend(
        [
            file_prop("file_reception", 1180, 620, "TECLADO", False),
            file_prop("file_cert", 2860, 610, "CAFE_EXPRESSO", False),
            file_prop("rtm_lock", 3920, 630, "NOTEBOOK_PLAC", True),
        ]
    )

    return {
        "mapId": "stage03_sefaz_corridor",
        "stageNumber": 3,
        "title": "Fase 3: O Corredor da SEFAZ-BA — Autorização Fiscal",
        "version": "1.0.0-R05",
        "dimensions": {
            "viewportWidth": 1280,
            "viewportHeight": 720,
            "authoredWorldWidth": WORLD_W,
            "worldHeight": 720,
            "targetScreensPerZone": 1.7,
            "targetScreensPerStage": 5.0,
            "recommendedExpandedWorldWidth": WORLD_W,
            "expansionNote": "Corredor contínuo. Panorama é referência. A colunata externa não é o fundo do interior.",
        },
        "playerSpawn": {"x": 180, "y": 560},
        "layers": {
            "parallax": [
                {
                    "id": "ceiling",
                    "textureKey": "stage03_ceiling",
                    "x": 0,
                    "y": 0,
                    "width": WORLD_W,
                    "height": 168,
                    "scrollFactorX": 0.12,
                    "depth": -90,
                },
                {
                    "id": "wall_wash",
                    "textureKey": "stage03_wall_wash",
                    "x": 0,
                    "y": 150,
                    "width": WORLD_W,
                    "height": 330,
                    "scrollFactorX": 0.28,
                    "depth": -70,
                }
            ],
            "background": [],
            "floor": {
                "textureKey": "stage03_floor_reception",
                "x": 0,
                "y": 470,
                "width": 2100,
                "height": 250,
                "depth": -60,
            },
            "floorZones": [
                {
                    "id": "floor_z1",
                    "textureKey": "stage03_floor_reception",
                    "x": 0,
                    "y": 470,
                    "width": 2100,
                    "height": 250,
                    "depth": -60,
                    "repeat": True,
                },
                {
                    "id": "floor_z2",
                    "textureKey": "stage03_floor_cert",
                    "x": 2100,
                    "y": 470,
                    "width": 2100,
                    "height": 250,
                    "depth": -60,
                    "repeat": True,
                },
                {
                    "id": "floor_z3",
                    "textureKey": "stage03_floor_fiscal",
                    "x": 4200,
                    "y": 470,
                    "width": 2200,
                    "height": 250,
                    "depth": -60,
                    "repeat": True,
                },
            ],
            "architectureModules": modules,
            "props": props,
            "walkableBands": [
                {
                    "minX": 24,
                    "maxX": 6376,
                    "minY": 508,
                    "maxY": 686,
                    "description": "Faixa contínua do corredor da SEFAZ-BA",
                }
            ],
            "staticColliders": [
                {
                    "id": "back_wall",
                    "label": "Parede norte",
                    "type": "wall",
                    "rect": {"x": 0, "y": 492, "w": WORLD_W, "h": 16},
                }
            ],
            "dynamicGates": [
                gate("gate_zone1_door", "Porta da Recepção", "door_reception", 2100, sizes),
                gate("gate_zone2_door", "Bloqueio de rede RTM", "wood_door", 4200, sizes),
                gate("gate_stage03_exit", "Saída do Gabinete Fiscal", "wood_door", 6180, sizes),
            ],
            "groundHazards": [],
            "combatZones": [
                {
                    "id": "z1",
                    "name": "Zona 1: Recepção e Catracas",
                    "minX": 0,
                    "maxX": 2100,
                    "triggerX": 420,
                    "gddEvents": ["Auditores Corrompidos", "Luciano negocia a RDM"],
                },
                {
                    "id": "z2",
                    "name": "Zona 2: Sala de Certificação",
                    "minX": 2101,
                    "maxX": 4200,
                    "triggerX": 2400,
                    "gddEvents": ["Zé da Infra", "bloqueio de RTM", "Glosas 401"],
                },
                {
                    "id": "z3",
                    "name": "Zona 3: Gabinete Fiscal",
                    "minX": 4201,
                    "maxX": 6400,
                    "triggerX": 4600,
                    "gddEvents": ["Dona Fisco", "Modo Auditoria Suprema"],
                },
            ],
            "foreground": [],
        },
        "pendingArt": [
            {
                "slot": "enemy_auditor_corrompido",
                "status": "missing_official_sheet",
                "provisional": "enemy_http_400_atlas",
                "note": "Não há sheet de auditor em assets/originals. O HTTP 400 oficial entra como provisório, sem ser apresentado como arte definitiva do auditor.",
            },
            {
                "slot": "stage03_parallax_far",
                "status": "withheld_from_map",
                "source": "assets/originals/art-r05-stage03/stage03_parallax_far.png",
                "note": "Colunata externa repetitiva. Não foi usada como fundo do interior.",
            },
            {
                "slot": "stage03_foreground_sheet",
                "status": "withheld_from_map",
                "note": "A folha chegou como uma placa opaca, sem módulos recortáveis.",
            },
            {
                "slot": "stage03_reference_panorama",
                "status": "reference_only",
            },
        ],
    }


def main() -> None:
    ensure(OUT)
    ensure(os.path.dirname(MAP_PATH))
    for folder in ("bosses", "npcs", "enemies"):
        ensure(os.path.join(ROOT, "public", "assets", "processed", "r05", folder))

    pipe.process_character(
        os.path.join(ART, "boss_03_dona_fisco_sheet.png"),
        ["idle", "walk", "run", "punch", "slam", "throw", "hurt", "defeat"],
        os.path.join(ROOT, "public/assets/processed/r05/bosses/boss_dona_fisco_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/bosses/boss_dona_fisco_atlas.json"),
    )
    pipe.process_character(
        os.path.join(ART, "npc_ze_infra_sheet.png"),
        ["idle", "walk", "run", "clipboard", "present", "radio", "command", "wave"],
        os.path.join(ROOT, "public/assets/processed/r05/npcs/npc_ze_infra_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/npcs/npc_ze_infra_atlas.json"),
    )
    pipe.process_character(
        os.path.join(ART, "enemy_http_401_sheet.png"),
        ["idle", "walk", "run", "attack1", "attack2", "hurt", "malfunction", "defeat"],
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_glosa_401_atlas.png"),
        os.path.join(ROOT, "public/assets/processed/r05/enemies/enemy_glosa_401_atlas.json"),
    )

    arch = Image.open(os.path.join(SRC, "stage03_modular_architecture.png")).convert("RGBA")
    props_im = Image.open(os.path.join(SRC, "stage03_props_sheet.png")).convert("RGBA")
    arch_boxes = pipe.components(arch, 800)
    prop_boxes = pipe.components(props_im, 800)
    arch_frames = named_frames(arch, arch_boxes, ARCH_NAMES)
    prop_frames = named_frames(props_im, prop_boxes, PROP_NAMES)
    pipe.pack_atlas(
        arch_frames,
        os.path.join(OUT, "stage03_arch_atlas.png"),
        os.path.join(OUT, "stage03_arch_atlas.json"),
    )
    pipe.pack_atlas(
        prop_frames,
        os.path.join(OUT, "stage03_props_atlas.png"),
        os.path.join(OUT, "stage03_props_atlas.json"),
    )
    sizes = {name: im.size for name, im in arch_frames.items()}
    floor_tiles(os.path.join(SRC, "stage03_floor_tiles.png"))
    ceiling_and_wash(os.path.join(SRC, "stage03_background_architecture.png"), arch, arch_frames)
    # A colunata externa não é gravada no mapa: repetiria um pátio do lado de fora do corredor.

    mapa = build_map(sizes)
    with open(MAP_PATH, "w", encoding="utf-8") as handle:
        json.dump(mapa, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    print("map", MAP_PATH, "walls", len(mapa["layers"]["architectureModules"]))


if __name__ == "__main__":
    main()
