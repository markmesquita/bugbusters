#!/usr/bin/env python3
"""
Pipeline reproduzível e não destrutivo de processamento dos spritesheets dos 3 heróis (R02-C1/C2).
- Preserva integralmente os arquivos em assets/originals/.
- Remove o fundo verde (chroma-key) por flood-fill + detecção de bolsões internos + despill de bordas JPEG.
- Detecta os limites reais de cada um dos 16 frames por vales de separação (sem presumir células fixas de 512x512).
- Reconstrói o Atlas RGBA alinhando cada frame em uma célula simétrica em relação ao eixo central do tronco (anchorX)
  e com a base do frame cravada exatamente na linha dos pés (footY), permitindo origin(0.5, 1.0) no Phaser 3
  sem qualquer deslocamento lateral ao inverter flipX (esquerda/direita).
"""

import json
import os
from collections import deque
from PIL import Image, ImageDraw
import numpy as np

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ORIGINALS_DIR = os.path.join(ROOT_DIR, "assets", "originals")
OUT_HEROES_DIR = os.path.join(ROOT_DIR, "public", "assets", "processed", "heroes")
ARTIFACTS_R02_DIR = os.path.join(ROOT_DIR, "artifacts", "R02")

CELL_W = 560
CELL_H = 520

HERO_SPECS = [
    {
        "id": "roberio",
        "name": "RÓBERIO",
        "original_file": "roberio_sheet.png.jpeg",
        "target_display_height": 146,
        "frames_meta": [
            ("idle_01", "IDLE", "Guarda base Fullstack (emblema JS)"),
            ("walk_01", "WALK", "Passada 1 (perna direita à frente)"),
            ("walk_02", "WALK", "Passada 2 (transição central)"),
            ("walk_03", "WALK", "Passada 3 (perna esquerda à frente)"),
            ("attack_jab_01", "ATTACK", "Soco Direto (Jab)"),
            ("attack_cross_02", "ATTACK", "Cruzado de Código (Heavy Punch)"),
            ("attack_slam_java_03", "ATTACK", "Impacto JAVA no chão"),
            ("attack_weapon_kb_04", "WEAPON", "Golpe com Teclado Mecânico Pesado"),
            ("special_stackoverflow_01", "SPECIAL", "Stack Overflow (giro de capa vermelha)"),
            ("jump_rise_01", "JUMP", "Impulso de salto"),
            ("jump_kick_02", "JUMP_ATTACK", "Voadora horizontal"),
            ("crouch_land_03", "LAND", "Aterrissagem / Agachamento"),
            ("hurt_01", "HURT", "Impacto de dano (Hit Stun)"),
            ("knockdown_02", "KNOCKDOWN", "Caído no chão"),
            ("getup_03", "GETUP", "Levantando-se"),
            ("victory_01", "VICTORY", "Pose de vitória (punho erguido)"),
        ],
    },
    {
        "id": "carlos",
        "name": "CARLOS",
        "original_file": "carlos_sheet.png.jpeg",
        "target_display_height": 142,
        "frames_meta": [
            ("idle_01", "IDLE", "Guarda ágil (boina branca / capa azul)"),
            ("walk_01", "WALK", "Corrida quadro 1"),
            ("walk_02", "WALK", "Corrida quadro 2"),
            ("walk_03", "WALK", "Corrida quadro 3"),
            ("attack_jab_01", "ATTACK", "Soco rápido direto"),
            ("attack_upper_02", "ATTACK", "Gancho ascendente"),
            ("attack_kick_python_03", "ATTACK", "Voadora Dupla Python"),
            ("attack_weapon_plac_04", "WEAPON", "Arremesso de Notebook PLAC"),
            ("special_hotfix_01", "SPECIAL", "Hotfix Relâmpago (dash elétrico azul)"),
            ("jump_rise_01", "JUMP", "Impulso de salto"),
            ("jump_kick_02", "JUMP_ATTACK", "Chute aéreo diagonal"),
            ("crouch_land_03", "LAND", "Pouso acrobático"),
            ("hurt_01", "HURT", "Impacto de dano (Hit Stun)"),
            ("knockdown_02", "KNOCKDOWN", "Caído no chão"),
            ("getup_03", "GETUP", "Recuperação acrobática"),
            ("victory_01", "VICTORY", "Pose de vitória (ajustando a boina)"),
        ],
    },
    {
        "id": "mark",
        "name": "MARK",
        "original_file": "mark_sheet.png.jpeg",
        "target_display_height": 144,
        "frames_meta": [
            ("idle_01", "IDLE", "Guarda tática (headphone / capa escura)"),
            ("walk_01", "WALK", "Caminhada tática quadro 1"),
            ("walk_02", "WALK", "Caminhada tática quadro 2"),
            ("walk_03", "WALK", "Caminhada tática quadro 3"),
            ("attack_palm_01", "ATTACK", "Golpe marcial de palma"),
            ("attack_kick_02", "ATTACK", "Chute lateral preciso"),
            ("attack_json_burst_03", "ATTACK", "Rajada <JSON> </> à queima-roupa"),
            ("attack_weapon_api_04", "WEAPON", "Disparo com Pistola API / REST"),
            ("special_bass_wave_01", "SPECIAL", "Onda Sonora Bass (pulsos sônicos)"),
            ("jump_rise_01", "JUMP", "Impulso de salto"),
            ("jump_air_02", "JUMP", "Flutuação / Pico aéreo"),
            ("crouch_land_03", "LAND", "Pouso tático em um joelho"),
            ("hurt_01", "HURT", "Recuo defensivo de dano"),
            ("knockdown_02", "KNOCKDOWN", "Caído no chão"),
            ("getup_03", "GETUP", "Levantando-se"),
            ("victory_01", "VICTORY", "Pose de vitória (sinal positivo)"),
        ],
    },
]


def find_best_zero_split(profile: np.ndarray, target: int, radius: int = 120) -> int:
    lo = max(0, target - radius)
    hi = min(len(profile), target + radius)
    sub = profile[lo:hi]
    zeros = np.where(sub == 0)[0]
    if len(zeros) == 0:
        return lo + int(np.argmin(sub))

    runs = []
    start = int(zeros[0])
    prev = int(zeros[0])
    for z in zeros[1:]:
        z = int(z)
        if z == prev + 1:
            prev = z
        else:
            runs.append((start, prev))
            start = z
            prev = z
    runs.append((start, prev))

    best_run = max(
        runs,
        key=lambda r: (r[1] - r[0] + 1) - 0.15 * abs(((r[0] + r[1]) / 2 + lo) - target),
    )
    return lo + (best_run[0] + best_run[1]) // 2


def remove_green_background_and_despill(rgb_arr: np.ndarray):
    h, w, _ = rgb_arr.shape
    arr = rgb_arr.astype(np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    corners = np.concatenate(
        [
            arr[:20, :20].reshape(-1, 3),
            arr[:20, -20:].reshape(-1, 3),
            arr[-20:, :20].reshape(-1, 3),
            arr[-20:, -20:].reshape(-1, 3),
        ],
        axis=0,
    )
    bg_med = np.median(corners, axis=0)

    max_rb = np.maximum(r, b)
    green_excess = g - max_rb
    dist_bg = np.sqrt(
        (r - bg_med[0]) ** 2 + (g - bg_med[1]) ** 2 + (b - bg_med[2]) ** 2
    )

    is_green_bg = (dist_bg < 52) | ((green_excess > 38) & (g > 135))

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

    interior_chroma_holes = (dist_bg < 44) & (green_excess > 45) & (g > 150)
    bg_mask = visited_bg | interior_chroma_holes
    fg_mask = ~bg_mask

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
        | bg_pad[1 : h + 1, 1 : w + 1]
        | bg_pad[1 : h + 1, 3 : w + 3]
        | bg_pad[3 : h + 3, 1 : w + 1]
        | bg_pad[3 : h + 3, 3 : w + 3]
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


def compute_body_center_x(sub_fg: np.ndarray, frame_name: str) -> int:
    bh, bw = sub_fg.shape
    # Usa a faixa do tronco/quadril (30% a 75% da altura) para que capas ou braços esticados
    # não desloquem o eixo central do personagem durante a caminhada ou ataque.
    y_top = int(bh * 0.28)
    y_bot = max(y_top + 1, int(bh * 0.78))
    torso_fg = sub_fg[y_top:y_bot, :]
    ys, xs = np.where(torso_fg)
    if len(xs) == 0:
        ys, xs = np.where(sub_fg)
    if len(xs) == 0:
        return bw // 2

    if any(k in frame_name for k in ("attack_", "jump_kick", "special_hotfix")):
        return int(np.percentile(xs, 40))
    return int(np.percentile(xs, 50))


def process_all_heroes():
    os.makedirs(OUT_HEROES_DIR, exist_ok=True)
    os.makedirs(ARTIFACTS_R02_DIR, exist_ok=True)

    for spec in HERO_SPECS:
        src_path = os.path.join(ORIGINALS_DIR, spec["original_file"])
        im = Image.open(src_path).convert("RGB")
        rgb_arr = np.array(im, dtype=np.uint8)

        rgba_arr, fg_mask = remove_green_background_and_despill(rgb_arr)
        pil_src_rgba = Image.fromarray(rgba_arr, mode="RGBA")

        row_fg = fg_mask.sum(axis=1)
        y_splits = [0] + [find_best_zero_split(row_fg, t) for t in (512, 1024, 1536)] + [im.height]

        # Criamos um novo Atlas RGBA 4x4 com células normalizadas (4*CELL_W x 4*CELL_H)
        # onde cada frame já é posicionado com o eixo do tronco no centro da célula e os pés na base.
        out_atlas_w = 4 * CELL_W
        out_atlas_h = 4 * CELL_H
        out_atlas_im = Image.new("RGBA", (out_atlas_w, out_atlas_h), (0, 0, 0, 0))

        atlas_frames = {}

        for r_idx in range(4):
            y0, y1 = y_splits[r_idx], y_splits[r_idx + 1]
            col_fg = fg_mask[y0:y1, :].sum(axis=0)
            x_splits = [0] + [find_best_zero_split(col_fg, t) for t in (512, 1024, 1536)] + [im.width]

            for c_idx in range(4):
                frame_idx = r_idx * 4 + c_idx
                frame_name, category, desc = spec["frames_meta"][frame_idx]
                x0, x1 = x_splits[c_idx], x_splits[c_idx + 1]

                sub_fg = fg_mask[y0:y1, x0:x1]
                ys, xs = np.where(sub_fg)
                bx0 = x0 + int(xs.min())
                bx1 = x0 + int(xs.max())
                by0 = y0 + int(ys.min())
                by1 = y0 + int(ys.max())
                bw = bx1 - bx0 + 1
                bh = by1 - by0 + 1

                tight_fg = fg_mask[by0 : by1 + 1, bx0 : bx1 + 1]
                anchor_x_in_bbox = compute_body_center_x(tight_fg, frame_name)

                crop_im = pil_src_rgba.crop((bx0, by0, bx1 + 1, by1 + 1))

                # Metade horizontal simétrica em torno de anchor_x_in_bbox para que origin(0.5, 1.0)
                # mantenha o eixo X idêntico tanto para flipX=false quanto para flipX=true!
                left_extent = anchor_x_in_bbox
                right_extent = bw - anchor_x_in_bbox
                half_sym_w = max(left_extent, right_extent, 40)
                sym_w = min(CELL_W, half_sym_w * 2)
                sym_h = min(CELL_H, bh)

                cell_origin_x = c_idx * CELL_W
                cell_origin_y = r_idx * CELL_H

                paste_x = cell_origin_x + (sym_w // 2) - anchor_x_in_bbox
                paste_y = cell_origin_y + sym_h - bh

                out_atlas_im.alpha_composite(crop_im, (paste_x, paste_y))

                atlas_frames[frame_name] = {
                    "frame": {
                        "x": cell_origin_x,
                        "y": cell_origin_y,
                        "w": sym_w,
                        "h": sym_h,
                    },
                    "rotated": False,
                    "trimmed": False,
                    "spriteSourceSize": {
                        "x": 0,
                        "y": 0,
                        "w": sym_w,
                        "h": sym_h,
                    },
                    "sourceSize": {"w": sym_w, "h": sym_h},
                    "pivot": {"x": 0.5, "y": 1.0},
                    "realBBox": {"w": bw, "h": bh, "category": category, "description": desc},
                }

        png_filename = f"{spec['id']}_atlas.png"
        json_filename = f"{spec['id']}_atlas.json"
        out_atlas_im.save(os.path.join(OUT_HEROES_DIR, png_filename), "PNG", optimize=True)

        atlas_payload = {
            "frames": atlas_frames,
            "meta": {
                "app": "bugbusters-r02c-hero-pipeline",
                "version": "2.1.0",
                "image": png_filename,
                "format": "RGBA8888",
                "size": {"w": out_atlas_w, "h": out_atlas_h},
                "scale": "1",
            },
        }
        with open(os.path.join(OUT_HEROES_DIR, json_filename), "w", encoding="utf-8") as f:
            json.dump(atlas_payload, f, indent=2, ensure_ascii=False)

        print(f"[R02-C] {spec['name']}: Atlas simétrico RGBA ({out_atlas_w}x{out_atlas_h}) + JSON salvos com origin(0.5, 1.0).")


if __name__ == "__main__":
    process_all_heroes()
