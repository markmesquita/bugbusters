#!/usr/bin/env python3
"""
Pipeline não destrutivo de reconstrução dos assets da Fase 1 (stage1_bg.png.jpeg):
1. Extrai o background panorâmico limpo (2752 x 620) em public/assets/processed/stage01/stage01_panorama.png.
2. Extrai o módulo de piso/meio-fio (512 x 130) da própria calçada original para compor a faixa inferior sem esticar o background.
3. Extrai todos os 11 objetos gráficos reais (2 carros, 4 estados de hidrante, 3 lixeiras, 2 caixas de madeira)
   com remoção de fundo verde (chroma-key + despill) e exporta stage01_props_atlas.png + stage01_props_atlas.json.
4. Gera Contact Sheet de auditoria dos props da Fase 1 em artifacts/R02-CORRECTION/stage01_props_contact_sheet.png.
"""

import json
import os
from collections import deque
from PIL import Image, ImageDraw
import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ORIGINALS_DIR = os.path.join(ROOT_DIR, "assets", "originals")
OUT_STAGE01_DIR = os.path.join(ROOT_DIR, "public", "assets", "processed", "stage01")
ARTIFACTS_CORR_DIR = os.path.join(ROOT_DIR, "artifacts", "R02-CORRECTION")

PROP_DEFINITIONS = [
    ("hydrant_intact", "Hidrante Íntegro", (110, 972, 350, 1212)),
    ("hydrant_cracked", "Hidrante Trincado", (418, 968, 660, 1212)),
    ("hydrant_gushing", "Hidrante Jorrando", (110, 1222, 355, 1450)),
    ("hydrant_broken", "Hidrante Destruído", (412, 1260, 675, 1432)),
    ("car_sedan_dark", "Sedan Escuro Estacionado", (772, 1034, 1266, 1345)),
    ("car_sedan_silver", "Sedan Prata Estacionado", (1232, 1064, 1702, 1364)),
    ("trash_can_closed", "Lixeira Fechada", (1720, 1090, 1856, 1292)),
    ("trash_can_full", "Lixeira Cheia", (1868, 1080, 1996, 1292)),
    ("trash_can_small", "Lixeira Compacta", (1997, 1114, 2124, 1292)),
    ("crate_wood_01", "Caixa de Madeira A", (2150, 1080, 2412, 1328)),
    ("crate_wood_02", "Caixa de Madeira B", (2436, 1068, 2668, 1316)),
]


def remove_green_background_and_despill(rgb_arr: np.ndarray, bg_med: np.ndarray):
    h, w, _ = rgb_arr.shape
    arr = rgb_arr.astype(np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    max_rb = np.maximum(r, b)
    green_excess = g - max_rb
    dist_bg = np.sqrt(
        (r - bg_med[0]) ** 2 + (g - bg_med[1]) ** 2 + (b - bg_med[2]) ** 2
    )

    is_green_bg = (dist_bg < 64) | ((green_excess > 18) & (g > 90))

    visited_bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_green_bg[0, x]:
            visited_bg[0, x] = True
            q.append((0, x))
        if is_green_bg[h - 1, x]:
            visited_bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_green_bg[y, 0]:
            visited_bg[y, 0] = True
            q.append((y, 0))
        if is_green_bg[y, w - 1]:
            visited_bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited_bg[ny, nx] and is_green_bg[ny, nx]:
                visited_bg[ny, nx] = True
                q.append((ny, nx))

    interior_holes = (dist_bg < 68) | ((green_excess > 20) & (g > 95))
    bg_mask = visited_bg | interior_holes
    fg_mask = ~bg_mask

    # Remove ruídos isolados (<= 2 vizinhos)
    fg_neighbors = (
        np.pad(fg_mask, 1, mode="constant")[0:h, 1 : w + 1].astype(np.int8)
        + np.pad(fg_mask, 1, mode="constant")[2 : h + 2, 1 : w + 1].astype(np.int8)
        + np.pad(fg_mask, 1, mode="constant")[1 : h + 1, 0:w].astype(np.int8)
        + np.pad(fg_mask, 1, mode="constant")[1 : h + 1, 2 : w + 2].astype(np.int8)
    )
    fg_mask = fg_mask & (fg_neighbors >= 2)
    bg_mask = ~fg_mask

    bg_pad = np.pad(bg_mask, 2, mode="edge")
    near_bg_1px = (
        bg_pad[1 : h + 1, 2 : w + 2]
        | bg_pad[3 : h + 3, 2 : w + 2]
        | bg_pad[2 : h + 2, 1 : w + 1]
        | bg_pad[2 : h + 2, 3 : w + 3]
    ) & fg_mask

    near_bg_2px = (
        bg_pad[0:h, 2 : w + 2]
        | bg_pad[4 : h + 4, 2 : w + 2]
        | bg_pad[2 : h + 2, 0:w]
        | bg_pad[2 : h + 2, 4 : w + 4]
    ) & fg_mask

    edge_ring = near_bg_1px | near_bg_2px

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb_arr
    rgba[:, :, 3] = np.where(fg_mask, 255, 0)

    spill_mask = edge_ring & (green_excess > 6)
    if np.any(spill_mask):
        new_g = np.minimum(g, (r + b) // 2 + 4)
        rgba[:, :, 1] = np.where(spill_mask, np.clip(new_g, 0, 255), rgba[:, :, 1]).astype(
            np.uint8
        )
        edge_alpha = np.clip(255 - (green_excess - 10) * 5, 70, 255)
        rgba[:, :, 3] = np.where(
            near_bg_1px & (green_excess > 14), edge_alpha, rgba[:, :, 3]
        ).astype(np.uint8)

    return rgba, fg_mask


def process_stage01():
    os.makedirs(OUT_STAGE01_DIR, exist_ok=True)
    os.makedirs(ARTIFACTS_CORR_DIR, exist_ok=True)

    src_path = os.path.join(ORIGINALS_DIR, "stage1_bg.png.jpeg")
    im = Image.open(src_path).convert("RGB")
    full_arr = np.array(im, dtype=np.uint8)

    # 1. Background panorâmico limpo (y=200..820 -> 2752x620)
    panorama = im.crop((0, 200, 2752, 820))
    panorama.save(os.path.join(OUT_STAGE01_DIR, "stage01_panorama.png"), "PNG", optimize=True)

    # 2. Módulo de piso/calçada repetível sem esticar (x=1120..1632, y=700..820 -> 512x120)
    # Permite preencher a faixa y=600..720 mantendo a mesma textura de calçada e meio-fio
    floor_patch = im.crop((1120, 700, 1632, 820))
    floor_patch.save(os.path.join(OUT_STAGE01_DIR, "stage01_floor_tile.png"), "PNG", optimize=True)

    # 3. Extração dos 11 props reais da faixa inferior (y=960..1460)
    bg_samples = full_arr[20:80, 20:80].reshape(-1, 3).astype(np.int16)
    bg_med = np.median(bg_samples, axis=0)

    extracted_props = []
    for prop_id, label, (rx0, ry0, rx1, ry1) in PROP_DEFINITIONS:
        sub_rgb = full_arr[ry0:ry1, rx0:rx1]
        sub_rgba, sub_fg = remove_green_background_and_despill(sub_rgb, bg_med)

        # Se for car_sedan_dark, limpa eventual ponta do carro vizinho no canto inferior direito
        if prop_id == "car_sedan_dark":
            # Mantém apenas a maior componente conexa no recorte
            H, W = sub_fg.shape
            vis = np.zeros_like(sub_fg, dtype=bool)
            best_comp = None
            best_cnt = 0
            for y in range(H):
                for x in range(W):
                    if sub_fg[y, x] and not vis[y, x]:
                        q = deque([(y, x)])
                        vis[y, x] = True
                        coords = [(y, x)]
                        while q:
                            cy, cx = q.popleft()
                            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                                if 0 <= ny < H and 0 <= nx < W and sub_fg[ny, nx] and not vis[ny, nx]:
                                    vis[ny, nx] = True
                                    q.append((ny, nx))
                                    coords.append((ny, nx))
                        if len(coords) > best_cnt:
                            best_cnt = len(coords)
                            best_comp = coords
            clean_fg = np.zeros_like(sub_fg, dtype=bool)
            for cy, cx in best_comp:
                clean_fg[cy, cx] = True
            sub_fg = clean_fg
            sub_rgba[:, :, 3] = np.where(sub_fg, sub_rgba[:, :, 3], 0)

        elif prop_id == "car_sedan_silver":
            H, W = sub_fg.shape
            vis = np.zeros_like(sub_fg, dtype=bool)
            best_comp = None
            best_cnt = 0
            for y in range(H):
                for x in range(W):
                    if sub_fg[y, x] and not vis[y, x]:
                        q = deque([(y, x)])
                        vis[y, x] = True
                        coords = [(y, x)]
                        while q:
                            cy, cx = q.popleft()
                            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                                if 0 <= ny < H and 0 <= nx < W and sub_fg[ny, nx] and not vis[ny, nx]:
                                    vis[ny, nx] = True
                                    q.append((ny, nx))
                                    coords.append((ny, nx))
                        if len(coords) > best_cnt:
                            best_cnt = len(coords)
                            best_comp = coords
            clean_fg = np.zeros_like(sub_fg, dtype=bool)
            for cy, cx in best_comp:
                clean_fg[cy, cx] = True
            sub_fg = clean_fg
            sub_rgba[:, :, 3] = np.where(sub_fg, sub_rgba[:, :, 3], 0)

        ys, xs = np.where(sub_fg)
        bx0, bx1 = int(xs.min()), int(xs.max())
        by0, by1 = int(ys.min()), int(ys.max())
        tight_rgba = sub_rgba[by0 : by1 + 1, bx0 : bx1 + 1]
        bw = bx1 - bx0 + 1
        bh = by1 - by0 + 1

        extracted_props.append(
            {
                "id": prop_id,
                "label": label,
                "image": Image.fromarray(tight_rgba, mode="RGBA"),
                "w": bw,
                "h": bh,
            }
        )

    # Empacota os 11 props em um atlas RGBA limpo (stage01_props_atlas.png)
    atlas_w = 1600
    atlas_h = 900
    atlas_im = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    atlas_frames = {}

    cursor_x = 16
    cursor_y = 16
    row_max_h = 0
    pad = 16

    for prop in extracted_props:
        pw, ph = prop["w"], prop["h"]
        if cursor_x + pw + pad > atlas_w:
            cursor_x = 16
            cursor_y += row_max_h + pad
            row_max_h = 0

        atlas_im.alpha_composite(prop["image"], (cursor_x, cursor_y))
        atlas_frames[prop["id"]] = {
            "frame": {"x": cursor_x, "y": cursor_y, "w": pw, "h": ph},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": pw, "h": ph},
            "sourceSize": {"w": pw, "h": ph},
            "pivot": {"x": 0.5, "y": 1.0},
        }
        prop["atlasFrame"] = {"x": cursor_x, "y": cursor_y, "w": pw, "h": ph}
        cursor_x += pw + pad
        row_max_h = max(row_max_h, ph)

    atlas_png_path = os.path.join(OUT_STAGE01_DIR, "stage01_props_atlas.png")
    atlas_json_path = os.path.join(OUT_STAGE01_DIR, "stage01_props_atlas.json")
    atlas_im.save(atlas_png_path, "PNG", optimize=True)

    with open(atlas_json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": atlas_frames,
                "meta": {
                    "app": "bugbusters-stage01-props-pipeline",
                    "version": "1.0.0",
                    "image": "stage01_props_atlas.png",
                    "format": "RGBA8888",
                    "size": {"w": atlas_w, "h": atlas_h},
                    "scale": "1",
                },
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    # Contact sheet dos 11 props extraídos
    cs_w, cs_h = 1480, 760
    cs_im = Image.new("RGBA", (cs_w, cs_h), (11, 17, 30, 255))
    draw = ImageDraw.Draw(cs_im)
    draw.text(
        (20, 14),
        "BUGBUSTERS R02-C1/C2 • STAGE 01 EXTRACTED PROPS ATLAS (11 OBJETOS REAIS EM RGBA)",
        fill=(250, 204, 21, 255),
    )

    for idx, prop in enumerate(extracted_props):
        col = idx % 4
        row = idx // 4
        cx0 = 20 + col * 360
        cy0 = 54 + row * 225
        cw, ch = 344, 210

        tile = 16
        for ty in range(cy0, cy0 + ch, tile):
            for tx in range(cx0, cx0 + cw, tile):
                is_alt = ((tx // tile) + (ty // tile)) % 2 == 0
                c = (26, 36, 54, 255) if is_alt else (17, 24, 39, 255)
                draw.rectangle([tx, ty, min(tx + tile, cx0 + cw), min(ty + tile, cy0 + ch)], fill=c)

        draw.rectangle([cx0, cy0, cx0 + cw, cy0 + ch], outline=(56, 189, 248, 200), width=1)

        scale = min((cw - 40) / prop["w"], (ch - 55) / prop["h"], 1.0)
        dw = max(1, int(round(prop["w"] * scale)))
        dh = max(1, int(round(prop["h"] * scale)))
        resized = prop["image"].resize((dw, dh), Image.Resampling.NEAREST)

        px = cx0 + (cw - dw) // 2
        py = cy0 + ch - 28 - dh
        cs_im.alpha_composite(resized, (px, py))

        draw.text((cx0 + 8, cy0 + 6), f"{prop['id']} ({prop['w']}x{prop['h']}px)", fill=(250, 204, 21, 255))
        draw.text((cx0 + 8, cy0 + ch - 20), prop["label"], fill=(226, 232, 240, 255))

    cs_out = os.path.join(ARTIFACTS_CORR_DIR, "stage01_props_contact_sheet.png")
    cs_im.save(cs_out, "PNG")
    print(f"[Stage01 Pipeline] Panorama (2752x620), Floor Tile e {len(extracted_props)} Props RGBA extraídos com sucesso.")


if __name__ == "__main__":
    process_stage01()
