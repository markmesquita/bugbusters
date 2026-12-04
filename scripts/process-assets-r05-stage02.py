#!/usr/bin/env python3
"""
Pipeline determinístico da Fase 2 (R05) — mesmo contrato da Fase 1.

- Não altera os PNGs originais.
- Recorta módulos por componente conexo, limpa alfa e halo de borda, normaliza pivô nos pés.
- Corrige textos ambientais incorretos (ENCORER, Desenvollimento, Infraestruura, PHASE).
- Gera atlas Phaser, pisos repetíveis, faixa de teto e atlas de Golem / Vírus de Memória / Null Pointer
  a partir das folhas oficiais já existentes (sem redesenhar personagens).
- Emite o mapa modular stage02_map.json (172 px = 1 U).
"""

from __future__ import annotations

import hashlib
import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART_DIR = os.path.join(ROOT, "assets", "originals", "art-r05-stage02")
ART_R03 = os.path.join(ROOT, "assets", "originals", "art-r03")
OUT = os.path.join(ROOT, "public", "assets", "processed", "r05", "stage02")
OUT_ENEMY = os.path.join(ROOT, "public", "assets", "processed", "r05", "enemies")
OUT_BOSS = os.path.join(ROOT, "public", "assets", "processed", "r05", "bosses")
OUT_MAP = os.path.join(ROOT, "public", "assets", "maps", "stage02_map.json")
ART_OUT = os.path.join(ROOT, "artifacts", "R05-STAGE02-PLAYABLE")

WORLD_W = 6400
WORLD_H = 720
U = 172  # Róberio = 1 U
Z1_END = 2100
Z2_END = 4200

# Índice estável: ordenação (y // 36, x) com área mínima 500, igual à auditoria desta rodada.
PROP_NAMES = {
    0: "cubicle_code",
    1: "cubicle_error",
    2: "cubicle_bug",
    3: "cubicle_bug_red",
    4: "cubicle_empty",
    5: "desk_executive",
    6: "chair_office",
    10: "chair_guest",
    11: "desk_rect",
    12: "table_round",
    14: "sofa",
    17: "monitor_error",
    18: "monitor_bug",
    19: "monitor_code",
    27: "keyboard_01",
    28: "keyboard_02",
    31: "laptop_closed",
    38: "notebook_blue",
    42: "mug_plac",
    47: "water_cooler",
    51: "coffee_station",
    52: "printer",
    57: "box_homolog",
    59: "crate_intact",
    60: "crate_cracked",
    61: "crate_broken",
    62: "plant_01",
}
ARCH_NAMES = {
    0: "wall_plain",
    1: "wall_arch",
    3: "wall_window",
    8: "wall_window_wide",
    10: "wall_cork",
    11: "door_closed",
    13: "door_open",
    14: "door_double",
    19: "bars_gate",
    34: "shelf_books",
    37: "shelf_corner",
    39: "board_kanban",
    40: "board_quadros",
    41: "board_war_room",
    42: "board_whiteboard",
    52: "server_rack",
    54: "server_wide",
    58: "sign_directory",
    61: "sign_bugbusters",
}

# 5×7 — apenas o necessário para as correções.
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "01010", "01010", "00100"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def clean_rgba(arr: np.ndarray) -> np.ndarray:
    out = arr.copy()
    a = out[:, :, 3].astype(np.float32)
    low = a <= 26.0
    out[low] = 0
    valid = ~low
    if np.any(valid):
        out[valid, 3] = np.clip((a[valid] - 26.0) * (255.0 / (248.0 - 26.0)), 0, 255).astype(np.uint8)
    # Halo cromático apenas na borda transparente (não come o vermelho interno dos monitores).
    trans = out[:, :, 3] == 0
    dil = trans.copy()
    for _ in range(2):
        nxt = dil.copy()
        nxt[1:, :] |= dil[:-1, :]
        nxt[:-1, :] |= dil[1:, :]
        nxt[:, 1:] |= dil[:, :-1]
        nxt[:, :-1] |= dil[:, 1:]
        dil = nxt
    edge = dil & (out[:, :, 3] > 0)
    r = out[:, :, 0].astype(np.int16)
    g = out[:, :, 1].astype(np.int16)
    b = out[:, :, 2].astype(np.int16)
    fringe = edge & (
        ((r > 200) & (g < 60) & (b < 60))
        | ((b > 200) & (g > 180) & (r < 80))
        | ((r > 200) & (b > 200) & (g < 80))
    )
    out[fringe] = 0
    return out


def components(im: Image.Image, min_area: int = 500):
    arr = np.array(im.convert("RGBA"))
    mask = arr[:, :, 3] > 48
    h, w = mask.shape
    seen = np.zeros(mask.shape, dtype=bool)
    found = []
    ys, xs = np.where(mask)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if seen[y, x]:
            continue
        q = deque([(y, x)])
        seen[y, x] = True
        minx = maxx = x
        miny = maxy = y
        area = 0
        while q:
            cy, cx = q.popleft()
            area += 1
            if cx < minx:
                minx = cx
            if cx > maxx:
                maxx = cx
            if cy < miny:
                miny = cy
            if cy > maxy:
                maxy = cy
            if cy > 0 and mask[cy - 1, cx] and not seen[cy - 1, cx]:
                seen[cy - 1, cx] = True
                q.append((cy - 1, cx))
            if cy + 1 < h and mask[cy + 1, cx] and not seen[cy + 1, cx]:
                seen[cy + 1, cx] = True
                q.append((cy + 1, cx))
            if cx > 0 and mask[cy, cx - 1] and not seen[cy, cx - 1]:
                seen[cy, cx - 1] = True
                q.append((cy, cx - 1))
            if cx + 1 < w and mask[cy, cx + 1] and not seen[cy, cx + 1]:
                seen[cy, cx + 1] = True
                q.append((cy, cx + 1))
        if area >= min_area:
            found.append((minx, miny, maxx, maxy, area))
    found.sort(key=lambda c: (c[1] // 36, c[0]))
    return found


def draw_text(im: Image.Image, text: str, x: int, y: int, color, scale: int = 1):
    px = im.load()
    cx = x
    for ch in text.upper():
        glyph = FONT.get(ch, FONT[" "])
        for row, bits in enumerate(glyph):
            for col, bit in enumerate(bits):
                if bit != "1":
                    continue
                for sy in range(scale):
                    for sx in range(scale):
                        xx = cx + col * scale + sx
                        yy = y + row * scale + sy
                        if 0 <= xx < im.width and 0 <= yy < im.height:
                            px[xx, yy] = color
        cx += 6 * scale
    return cx - x


def text_bands(arr: np.ndarray):
    light = (arr[:, :, 3] > 160) & (arr[:, :, 0] > 150) & (arr[:, :, 1] > 150) & (arr[:, :, 2] > 150)
    rows = light.any(axis=1)
    bands = []
    y = 0
    h = rows.shape[0]
    while y < h:
        if not rows[y]:
            y += 1
            continue
        y0 = y
        while y < h and rows[y]:
            y += 1
        if 3 <= (y - y0) <= 18:
            bands.append((y0, y - 1))
    return bands, light


def sample_dark(arr, y0, y1, x0, x1):
    patch = arr[y0:y1, x0:x1]
    dark = patch[:, :, 3] > 200
    dark &= patch[:, :, 0] < 90
    if not np.any(dark):
        return (32, 36, 48, 255)
    cols = patch[dark]
    med = np.median(cols, axis=0).astype(np.uint8)
    return (int(med[0]), int(med[1]), int(med[2]), 255)


def fix_directory(im: Image.Image) -> Image.Image:
    """Corrige Desenvollimento e Infraestruura na placa de diretório."""
    arr = np.array(im)
    bands, _light = text_bands(arr)
    if len(bands) < 5:
        return im
    targets = {1: "DESENVOLVIMENTO", 3: "INFRAESTRUTURA"}
    out = im.copy()
    px = out.load()
    for idx, word in targets.items():
        if idx >= len(bands):
            continue
        y0, y1 = bands[idx]
        x_arrow = int(im.width * 0.20)
        color_bg = sample_dark(arr, max(0, y0 - 3), max(1, y0), x_arrow, im.width - 6)
        for yy in range(max(0, y0 - 1), min(im.height, y1 + 2)):
            for xx in range(x_arrow, im.width - 3):
                px[xx, yy] = color_bg
        scale = 1 if (y1 - y0) < 12 else 2
        draw_text(out, word, x_arrow + 2, y0, (236, 242, 248, 255), scale)
    return out


def fix_phase_sign(im: Image.Image) -> Image.Image:
    """Troca PHASE por FASE na placa BUGBUSTERS."""
    arr = np.array(im)
    # Letras cinza-claras da faixa inferior (PHASE), sem o vermelho do emblema.
    gray = (
        (arr[:, :, 3] > 180)
        & (arr[:, :, 0] > 140)
        & (arr[:, :, 1] > 140)
        & (arr[:, :, 2] > 140)
        & (np.abs(arr[:, :, 0].astype(int) - arr[:, :, 2].astype(int)) < 40)
    )
    h = im.height
    region = gray.copy()
    region[: int(h * 0.55), :] = False
    ys, xs = np.where(region)
    if len(xs) < 12:
        return im
    x0, x1 = int(xs.min()), int(xs.max())
    y0, y1 = int(ys.min()), int(ys.max())
    # Restringe ao miolo (entre os traços vermelhos), ignorando o logo à esquerda.
    x0 = max(x0, int(im.width * 0.38))
    out = im.copy()
    bg = sample_dark(arr, y0, y1 + 1, x0, x1 + 1)
    px = out.load()
    for yy in range(y0, y1 + 1):
        for xx in range(x0, x1 + 1):
            px[xx, yy] = bg
    word_w = len("FASE 2") * 6
    draw_text(out, "FASE 2", x0 + max(0, (x1 - x0 - word_w) // 2), y0, (226, 232, 240, 255), 1)
    return out


def _red_word_box(arr: np.ndarray):
    """Faixa inteira da palavra vermelha abaixo do triângulo de alerta."""
    red = (arr[:, :, 3] > 140) & (arr[:, :, 0] > 140) & (arr[:, :, 1] < 120) & (arr[:, :, 2] < 120)
    if int(red.sum()) < 12:
        return None
    h, w = red.shape
    seen = np.zeros_like(red, dtype=bool)
    blobs = []
    ys, xs = np.where(red)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if seen[y, x]:
            continue
        q = deque([(y, x)])
        seen[y, x] = True
        miny = maxy = y
        minx = maxx = x
        area = 0
        while q:
            cy, cx = q.popleft()
            area += 1
            miny, maxy = min(miny, cy), max(maxy, cy)
            minx, maxx = min(minx, cx), max(maxx, cx)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and red[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if area >= 20:
            blobs.append((miny, maxy, minx, maxx, area))
    if not blobs:
        return None
    blobs.sort(key=lambda b: b[4], reverse=True)
    tri = blobs[0]
    band = red.copy()
    band[: tri[1] + 2, :] = False
    by, bx = np.where(band)
    if len(bx) < 8:
        return None
    return int(by.min()), int(by.max()), int(bx.min()), int(bx.max())


def fix_encorer(im: Image.Image) -> Image.Image:
    """Substitui ENCORER por ERRO, só na faixa estreita sob o triângulo de alerta."""
    arr = np.array(im)
    red = (arr[:, :, 3] > 160) & (arr[:, :, 0] > 170) & (arr[:, :, 1] < 90) & (arr[:, :, 2] < 90)
    h, w = red.shape
    seen = np.zeros_like(red, dtype=bool)
    blobs = []
    ys, xs = np.where(red)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if seen[y, x]:
            continue
        q = deque([(y, x)])
        seen[y, x] = True
        miny = maxy = y
        minx = maxx = x
        area = 0
        while q:
            cy, cx = q.popleft()
            area += 1
            miny, maxy = min(miny, cy), max(maxy, cy)
            minx, maxx = min(minx, cx), max(maxx, cx)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and red[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        bh, bw = maxy - miny + 1, maxx - minx + 1
        if area >= 24 and 8 <= bh <= 48 and 8 <= bw <= 70:
            blobs.append((miny, maxy, minx, maxx, area))
    if not blobs:
        return im
    tri = max(blobs, key=lambda b: b[4])
    cx = (tri[2] + tri[3]) // 2
    y0 = min(h - 8, tri[1] + 2)
    y1 = min(h - 1, tri[1] + 18)
    x0 = max(0, min(tri[2] - 4, cx - 40))
    x1 = min(w - 1, max(tri[3] + 4, cx + 40))
    sample = arr[max(0, tri[0] - 4) : tri[0], max(0, tri[2] - 6) : tri[3] + 6]
    if sample.size == 0:
        bg = (24, 28, 42, 255)
    else:
        cols = sample.reshape(-1, 4)
        dark = cols[:, 0] < 80
        use = cols[dark] if np.any(dark) else cols
        bg = tuple(int(v) for v in np.median(use, axis=0))
    out = im.copy()
    px = out.load()
    for yy in range(y0, y1 + 1):
        for xx in range(x0, x1 + 1):
            px[xx, yy] = bg
    word_w = len("ERRO") * 6
    draw_text(out, "ERRO", x0 + max(0, ((x1 - x0) - word_w) // 2), y0 + 1, (255, 72, 72, 255), 1)
    return out


def crop_component(im: Image.Image, box, pad: int = 1) -> Image.Image:
    x0, y0, x1, y1, _ = box
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width - 1, x1 + pad)
    y1 = min(im.height - 1, y1 + pad)
    cell = np.array(im.crop((x0, y0, x1 + 1, y1 + 1)))
    cell = clean_rgba(cell)
    # Trim
    a = cell[:, :, 3] > 8
    ys, xs = np.where(a)
    if len(xs) == 0:
        return Image.new("RGBA", (4, 4), (0, 0, 0, 0))
    cell = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    return Image.fromarray(cell, mode="RGBA")


def pack_atlas(frames: dict[str, Image.Image], atlas_path: str, json_path: str):
    items = sorted(frames.items(), key=lambda kv: (-kv[1].height, kv[0]))
    max_w = 2048
    x = y = row_h = 0
    placed = []
    for name, im in items:
        if x + im.width + 2 > max_w:
            y += row_h + 2
            x = 0
            row_h = 0
        placed.append((name, im, x, y))
        x += im.width + 2
        row_h = max(row_h, im.height)
    atlas_h = y + row_h + 2
    atlas_w = max_w if atlas_h > 0 else 2
    # Largura real
    atlas_w = 2
    for _, im, px, _py in placed:
        atlas_w = max(atlas_w, px + im.width + 2)
    atlas = Image.new("RGBA", (atlas_w, max(2, atlas_h)), (0, 0, 0, 0))
    meta_frames = {}
    for name, im, px, py in placed:
        atlas.paste(im, (px, py), im)
        meta_frames[name] = {
            "frame": {"x": px, "y": py, "w": im.width, "h": im.height},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": im.width, "h": im.height},
            "sourceSize": {"w": im.width, "h": im.height},
            "pivot": {"x": 0.5, "y": 1.0},
        }
    atlas.save(atlas_path, optimize=True)
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": meta_frames,
                "meta": {
                    "app": "bugbusters-r05-stage02",
                    "image": os.path.basename(atlas_path),
                    "size": {"w": atlas_w, "h": atlas_h},
                    "scale": "1",
                },
            },
            f,
            indent=2,
        )
    return meta_frames


def process_character(src: str, prefixes: list[str], out_png: str, out_json: str):
    im = Image.open(src).convert("RGBA")
    arr = clean_rgba(np.array(im))
    h, w, _ = arr.shape
    cw, ch = w // 6, h // 8
    norm_w, norm_h = 220, 200
    atlas = Image.new("RGBA", (norm_w * 6, norm_h * 8), (0, 0, 0, 0))
    frames = {}
    for r, prefix in enumerate(prefixes):
        for c in range(6):
            cell = arr[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
            fg = cell[:, :, 3] > 32
            ys, xs = np.where(fg)
            frame = Image.new("RGBA", (norm_w, norm_h), (0, 0, 0, 0))
            if len(xs):
                crop = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
                chh, cww, _ = crop.shape
                mid0, mid1 = int(chh * 0.25), max(int(chh * 0.25) + 1, int(chh * 0.78))
                _my, mx = np.where(crop[mid0:mid1, :, 3] > 60)
                cx = int(np.median(mx)) if len(mx) > 20 else cww // 2
                dest_x = max(2, min(norm_w - cww - 2, (norm_w // 2) - cx))
                dest_y = max(0, norm_h - chh)
                frame.paste(Image.fromarray(crop, "RGBA"), (dest_x, dest_y))
            name = f"{prefix}_{c + 1:02d}"
            ax, ay = c * norm_w, r * norm_h
            atlas.paste(frame, (ax, ay), frame)
            frames[name] = {
                "frame": {"x": ax, "y": ay, "w": norm_w, "h": norm_h},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": norm_w, "h": norm_h},
                "sourceSize": {"w": norm_w, "h": norm_h},
                "pivot": {"x": 0.5, "y": 1.0},
            }
    atlas.save(out_png, optimize=True)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": frames,
                "meta": {
                    "app": "bugbusters-r05-stage02",
                    "image": os.path.basename(out_png),
                    "size": {"w": atlas.width, "h": atlas.height},
                },
            },
            f,
            indent=2,
        )


def extract_environment():
    props_im = Image.open(os.path.join(ART_DIR, "stage02_props_sheet.png"))
    arch_im = Image.open(os.path.join(ART_DIR, "stage02_modular_architecture.png"))
    prop_boxes = components(props_im)
    arch_boxes = components(arch_im)
    if len(prop_boxes) != 69 or len(arch_boxes) != 64:
        raise SystemExit(f"Contagem inesperada de módulos: props={len(prop_boxes)} arch={len(arch_boxes)}")

    text_fixes = []
    prop_frames = {}
    for i, box in enumerate(prop_boxes):
        sprite = crop_component(props_im, box)
        if i in (1, 17):
            sprite = fix_encorer(sprite)
            text_fixes.append({"component": f"prop_{i:02d}", "from": "ENCORER", "to": "ERRO"})
        name = PROP_NAMES.get(i, f"prop_{i:02d}")
        prop_frames[name] = sprite

    arch_frames = {}
    for i, box in enumerate(arch_boxes):
        sprite = crop_component(arch_im, box)
        if i == 58:
            sprite = fix_directory(sprite)
            text_fixes.append({"component": "sign_directory", "from": "Desenvollimento / Infraestruura", "to": "Desenvolvimento / Infraestrutura"})
        if i == 61:
            sprite = fix_phase_sign(sprite)
            text_fixes.append({"component": "sign_bugbusters", "from": "PHASE 2", "to": "FASE 2"})
        name = ARCH_NAMES.get(i, f"arch_{i:02d}")
        arch_frames[name] = sprite

    os.makedirs(OUT, exist_ok=True)
    prop_meta = pack_atlas(prop_frames, os.path.join(OUT, "stage02_props_atlas.png"), os.path.join(OUT, "stage02_props_atlas.json"))
    arch_meta = pack_atlas(arch_frames, os.path.join(OUT, "stage02_arch_atlas.png"), os.path.join(OUT, "stage02_arch_atlas.json"))
    return prop_meta, arch_meta, text_fixes


def extract_floors_and_ceiling():
    floor = Image.open(os.path.join(ART_DIR, "stage02_floor_tiles.png")).convert("RGBA")
    # Grade interna estável da prancha (margem do mármore + 6 colunas nas faixas superiores).
    # Coordenadas conferidas pela prancha 1448×1086: três materiais oficiais, sem esticar o panorama.
    tiles = {
        "stage02_floor_carpet": floor.crop((52, 72, 248, 186)),
        "stage02_floor_tile": floor.crop((52, 248, 248, 368)),
        "stage02_floor_war": floor.crop((52, 404, 248, 522)),
    }
    for name, im in tiles.items():
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)

    bg = Image.open(os.path.join(ART_DIR, "stage02_background_architecture.png")).convert("RGB")
    # Faixa do forro (não é o panorama inteiro). Recorte de um vão de luminárias para repetir.
    ceiling = bg.crop((180, 150, 720, 310))
    ceiling.save(os.path.join(OUT, "stage02_ceiling.png"), optimize=True)
    # Lavagem de parede bege amostrada do fundo, repetível, atrás dos módulos.
    wash = bg.crop((40, 430, 120, 560)).resize((64, 64), Image.Resampling.BILINEAR)
    wash.save(os.path.join(OUT, "stage02_wall_wash.png"), optimize=True)


def build_map(prop_meta, arch_meta):
    def fh(meta, name):
        return meta[name]["frame"]["h"]

    def fw(meta, name):
        return meta[name]["frame"]["w"]

    def sc(meta, name, target_h):
        return round(target_h / fh(meta, name), 4)

    arch = []
    # Parede contínua de módulos, base no limite traseiro da faixa caminhável.
    wall_cycle = ["wall_plain", "wall_window", "wall_window_wide", "wall_arch", "wall_cork", "wall_plain"]
    x = 70
    i = 0
    while x < WORLD_W - 40:
        frame = wall_cycle[i % len(wall_cycle)]
        # Varia o módulo nas três zonas.
        if Z1_END < x < Z2_END and i % 3 == 0:
            frame = "wall_window"
        if x > Z2_END and i % 4 == 0:
            frame = "wall_window_wide"
        scale = sc(arch_meta, frame, 250)
        arch.append({
            "id": f"wall_{i:02d}",
            "label": "Módulo de parede da Sala de Justiça",
            "atlasKey": "stage02_arch_atlas",
            "frame": frame,
            "x": int(x),
            "groundY": 500,
            "scale": scale,
            "flipX": False,
        })
        x += fw(arch_meta, frame) * scale * 0.92
        i += 1

    # Sinalização e quadros — nunca espelhados.
    def arch_at(fid, frame, px, gy, target_h):
        arch.append({
            "id": fid,
            "label": frame,
            "atlasKey": "stage02_arch_atlas",
            "frame": frame,
            "x": px,
            "groundY": gy,
            "scale": sc(arch_meta, frame, target_h),
            "flipX": False,
        })

    arch_at("sign_z1", "sign_bugbusters", 360, 470, 78)
    arch_at("board_z2_a", "board_kanban", 2500, 490, 130)
    arch_at("board_z2_b", "board_quadros", 2920, 490, 120)
    arch_at("dir_z2", "sign_directory", 3340, 470, 110)
    arch_at("board_z3", "board_war_room", 4700, 490, 130)
    arch_at("board_z3_w", "board_whiteboard", 5200, 490, 120)
    arch_at("shelf_z2", "shelf_books", 3680, 500, 200)
    arch_at("server_z3", "server_rack", 4500, 500, 210)
    arch_at("server_z3b", "server_wide", 6020, 500, 210)

    def prop(pid, frame, px, gy, target_h, footprint, blocks, destructible=False, frames=None, drop=None, category=None):
        scale = sc(prop_meta, frame, target_h)
        spec = {
            "id": pid,
            "label": frame,
            "atlasKey": "stage02_props_atlas",
            "frame": frame,
            "x": px,
            "groundY": gy,
            "scale": scale,
            "footprint": footprint,
            "physicalHeightZ": 150 if blocks else 48,
            "blocksJump": blocks,
            "destructible": destructible,
        }
        if category:
            spec["category"] = category
        if destructible:
            spec["destructibleFrames"] = frames
            spec["maxHp"] = 3
            spec["debrisKind"] = "WOOD"
            spec["category"] = "DESTRUCTIBLE"
            if drop:
                spec["dropItemType"] = drop
        return spec

    props = [
        # Zona 1 — baias contornáveis (norte e sul) e uma baia no eixo, com corredor.
        prop("cub_n1", "cubicle_code", 520, 528, 168, {"w": 78, "h": 16}, True),
        prop("cub_s1", "cubicle_bug", 860, 662, 168, {"w": 78, "h": 16}, True),
        prop("cub_mid", "cubicle_error", 1240, 590, 176, {"w": 92, "h": 28}, True),
        prop("desk_z1", "desk_rect", 1680, 640, 96, {"w": 88, "h": 20}, True),
        prop("chair_z1", "chair_office", 700, 560, 86, {"w": 36, "h": 14}, False),
        prop("crate_z1", "crate_intact", 980, 650, 72, {"w": 40, "h": 18}, False, True, ["crate_intact", "crate_cracked", "crate_broken", "crate_broken"], "TECLADO"),
        prop("plant_z1", "plant_01", 1500, 530, 78, {"w": 22, "h": 12}, False),
        # Zona 2 — corredor dos quadros, teclados e caixas.
        prop("sofa_z2", "sofa", 2460, 648, 100, {"w": 90, "h": 22}, True),
        prop("table_z2", "table_round", 2860, 560, 90, {"w": 54, "h": 18}, False),
        prop("printer_z2", "printer", 3300, 650, 110, {"w": 48, "h": 18}, True),
        prop("crate_z2", "box_homolog", 3560, 560, 70, {"w": 40, "h": 16}, False, True, ["box_homolog", "crate_cracked", "crate_broken", "crate_broken"], "NOTEBOOK_PLAC"),
        prop("cooler_z2", "water_cooler", 3900, 640, 130, {"w": 36, "h": 16}, True),
        prop("mug_z2", "mug_plac", 2700, 545, 36, {"w": 0, "h": 0}, False, category="DECORATION"),
        # Zona 3 — sala de guerra.
        prop("desk_z3", "desk_executive", 5000, 640, 110, {"w": 100, "h": 22}, True),
        prop("chair_z3", "chair_guest", 4680, 560, 84, {"w": 34, "h": 14}, False),
        prop("crate_z3", "crate_intact", 5400, 545, 72, {"w": 40, "h": 16}, False, True, ["crate_intact", "crate_cracked", "crate_broken", "crate_broken"], "CAFE_EXPRESSO"),
        prop("plant_z3", "plant_01", 5800, 650, 78, {"w": 22, "h": 12}, False),
        prop("monitor_z3", "monitor_bug", 4900, 520, 70, {"w": 0, "h": 0}, False, category="DECORATION"),
    ]

    def gate(gid, label, gx):
        return {
            "id": gid,
            "label": label,
            "kind": "LEGACY_SPRITE",
            "atlasKey": "stage02_arch_atlas",
            "closedFrame": "door_double",
            "openFrame": "door_open",
            "x": gx,
            "groundY": 670,
            "scale": sc(arch_meta, "door_double", 220),
            "closedRect": {"x": gx - 28, "y": 500, "w": 56, "h": 190},
            "blocksJump": True,
            "initialOpen": False,
        }

    data = {
        "mapId": "stage02_justice_office",
        "stageNumber": 2,
        "title": "Fase 2: Invasão na Sala de Justiça — Time PLAC",
        "version": "1.0.0-R05",
        "dimensions": {
            "viewportWidth": 1280,
            "viewportHeight": 720,
            "authoredWorldWidth": WORLD_W,
            "worldHeight": WORLD_H,
            "targetScreensPerZone": 1.7,
            "targetScreensPerStage": 5.0,
            "recommendedExpandedWorldWidth": WORLD_W,
            "expansionNote": "Mapa modular contínuo 6400 px. Zona 1 0–2100, Zona 2 2100–4200, Zona 3 4200–6400. Panorama é referência e não é o cenário.",
        },
        "playerSpawn": {"x": 180, "y": 560},
        "layers": {
            "parallax": [
                {
                    "id": "ceiling",
                    "textureKey": "stage02_ceiling",
                    "x": 0,
                    "y": 0,
                    "width": WORLD_W,
                    "height": 210,
                    "scrollFactorX": 0.18,
                    "depth": -90,
                },
                {
                    "id": "wall_wash",
                    "textureKey": "stage02_wall_wash",
                    "x": 0,
                    "y": 188,
                    "width": WORLD_W,
                    "height": 280,
                    "scrollFactorX": 0.42,
                    "depth": -70,
                }
            ],
            "background": [],
            "floor": {
                "textureKey": "stage02_floor_carpet",
                "x": 0,
                "y": 470,
                "width": Z1_END,
                "height": 250,
                "depth": -60,
            },
            "floorZones": [
                {"id": "floor_z1", "textureKey": "stage02_floor_carpet", "x": 0, "y": 470, "width": Z1_END, "height": 250, "depth": -60, "repeat": True},
                {"id": "floor_z2", "textureKey": "stage02_floor_tile", "x": Z1_END, "y": 470, "width": Z2_END - Z1_END, "height": 250, "depth": -60, "repeat": True},
                {"id": "floor_z3", "textureKey": "stage02_floor_war", "x": Z2_END, "y": 470, "width": WORLD_W - Z2_END, "height": 250, "depth": -60, "repeat": True},
            ],
            "architectureModules": arch,
            "props": props,
            "walkableBands": [
                {"minX": 24, "maxX": WORLD_W - 24, "minY": 508, "maxY": 686, "description": "Faixa contínua da Sala de Justiça"}
            ],
            "staticColliders": [
                {"id": "back_wall", "label": "Parede norte", "type": "wall", "rect": {"x": 0, "y": 492, "w": WORLD_W, "h": 16}, "physicalHeightZ": 200, "blocksJump": True}
            ],
            "dynamicGates": [
                gate("gate_zone1_door", "Porta das Estações", Z1_END),
                gate("gate_zone2_door", "Porta do Corredor Ágil", Z2_END),
                gate("gate_stage02_exit", "Saída da Sala de Guerra", 6180),
            ],
            "groundHazards": [
                {
                    "id": "cable_pit_z1",
                    "label": "Poço de cabos",
                    "kind": "OPEN_MANHOLE",
                    "category": "GROUND_HAZARD",
                    "atlasKey": "stage02_props_atlas",
                    "frame": "crate_broken",
                    "x": 1100,
                    "groundY": 660,
                    "scale": 0.35,
                    "openingRect": {"x": 1072, "y": 646, "w": 56, "h": 28},
                    "causesFall": True,
                    "damageHp": 8,
                    "safeRespawn": {"x": 1020, "y": 560},
                }
            ],
            "combatZones": [
                {"id": "z1", "name": "Zona 1: Estações de Trabalho", "minX": 0, "maxX": Z1_END, "triggerX": 420, "gddEvents": ["Vírus de Memória", "Null Pointers"]},
                {"id": "z2", "name": "Zona 2: Corredor dos Quadros Ágeis", "minX": Z1_END + 1, "maxX": Z2_END, "triggerX": 2500, "gddEvents": ["João", "teclados", "notebooks"]},
                {"id": "z3", "name": "Zona 3: Sala de Guerra", "minX": Z2_END + 1, "maxX": WORLD_W, "triggerX": 4700, "gddEvents": ["Golem do Escopo Inchado"]},
            ],
        },
    }
    with open(OUT_MAP, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return data


def main():
    for d in (OUT, OUT_ENEMY, OUT_BOSS, ART_OUT):
        os.makedirs(d, exist_ok=True)
    prop_meta, arch_meta, text_fixes = extract_environment()
    extract_floors_and_ceiling()
    # Null Pointer, Vírus e camadas novas pertencem a scripts/process-assets-r05-c2.py.
    c2_virus = os.path.join(OUT_ENEMY, "enemy_memory_virus_atlas.json")
    c2_owns_enemies = os.path.exists(c2_virus) and "bugbusters-r05-c2" in open(c2_virus, encoding="utf-8").read()
    if c2_owns_enemies:
        print("[OK] Atlas oficiais da C2 preservados")
    else:
        process_character(
            os.path.join(ART_R03, "enemy_digital_specter_sheet.png"),
            ["idle", "walk", "run", "attack2", "attack1", "hurt", "glitch", "defeat"],
            os.path.join(OUT_ENEMY, "enemy_memory_virus_atlas.png"),
            os.path.join(OUT_ENEMY, "enemy_memory_virus_atlas.json"),
        )
        process_character(
            os.path.join(ART_R03, "enemy_digital_serpent_sheet.png"),
            ["idle", "walk", "run", "attack1", "rear", "attack2", "hurt", "defeat"],
            os.path.join(OUT_ENEMY, "enemy_null_pointer_atlas.png"),
            os.path.join(OUT_ENEMY, "enemy_null_pointer_atlas.json"),
        )
    process_character(
        os.path.join(ART_R03, "boss_02_golem_escopo_sheet.png"),
        ["idle", "walk", "run", "punch", "slam", "throw", "hurt", "defeat"],
        os.path.join(OUT_BOSS, "boss_golem_escopo_atlas.png"),
        os.path.join(OUT_BOSS, "boss_golem_escopo_atlas.json"),
    )
    map_text = open(OUT_MAP, encoding="utf-8").read() if os.path.exists(OUT_MAP) else ""
    if "skyline_far" in map_text:
        print("[OK] Mapa da Fase 2 preservado (camadas da C2)")
    else:
        build_map(prop_meta, arch_meta)

    missing = {
        "missingOfficialFiles": [
            {
                "file": "enemy_NullPointer_hound_sheet.png",
                "expectedBy": "docs/ASSET_CATALOG.md",
                "impact": "A folha catalogada do cão Null Pointer não está no repositório.",
                "usedInstead": "assets/originals/art-r03/enemy_digital_serpent_sheet.png",
                "reason": "Folha oficial já existente, sem redesenho. Identidade de gameplay: Null Pointer.",
            },
            {
                "file": "enemy_memory_virus_sheet.png",
                "expectedBy": "GDD — Vírus de Memória",
                "impact": "Não há folha com esse nome.",
                "usedInstead": "assets/originals/art-r03/enemy_digital_specter_sheet.png",
                "reason": "Espectro digital oficial (corrupção/glitch). Identidade de gameplay: Vírus de Memória.",
            },
        ],
        "presentOfficialFiles": [
            "assets/originals/art-r03/boss_02_golem_escopo_sheet.png",
            "assets/originals/art-r05-stage02/",
        ],
    }
    with open(os.path.join(ART_OUT, "MISSING_ASSETS.json"), "w", encoding="utf-8") as f:
        json.dump(missing, f, indent=2, ensure_ascii=False)

    manifest = {
        "round": "R05-STAGE02-PLAYABLE",
        "textFixes": text_fixes,
        "referencePanorama": "não usado como cenário esticado",
        "scale": "172 px = 1 U (Róberio)",
        "outputs": [],
    }
    for dirpath, _, files in os.walk(os.path.join(ROOT, "public", "assets", "processed", "r05")):
        for fn in files:
            p = os.path.join(dirpath, fn)
            manifest["outputs"].append({"path": os.path.relpath(p, ROOT), "bytes": os.path.getsize(p), "sha256": sha256_file(p)})
    manifest["outputs"].append({"path": "public/assets/maps/stage02_map.json", "bytes": os.path.getsize(OUT_MAP), "sha256": sha256_file(OUT_MAP)})
    with open(os.path.join(ART_OUT, "ASSET_MANIFEST.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[OK] Fase 2 processada. Módulos props={len(prop_meta)} arch={len(arch_meta)} correções={len(text_fixes)}")


if __name__ == "__main__":
    main()
