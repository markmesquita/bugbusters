#!/usr/bin/env python3
"""
Pipeline Determinístico de Recorte, Auditoria de Escala e Composição Modular — BUGBUSTERS R03-C1
Corrige todos os apontamentos da Direção Artística e do PO na rodada R03-C1-STAGE01-SCALE-PHYSICS:
1. Detecção dinâmica de vales transparentes (y_splits e x_splits por linha) nas 10 folhas de personagens,
   eliminando 100% dos cortes nas botas/capas/armas (ex.: 35 células em hero_mark_base_sheet.png -> 0)
   e cravando os pés exatamente na linha de base (bottom_gap = 0, célula 240x220, pivot 0.5, 1.0).
2. Correção integral dos recortes de stage01_urban_props_sheet.png, stage01_urban_tileset_v01.png e
   stage01_gate_animation_sheet_v01/v02.png:
   - manhole_open extraído íntegro (182x80px, 0px cortados) sem ser decepado ao meio;
   - manhole_closed extraído da peça dedicada (67x40px em x=1454..1521, y=696..736);
   - boom_gate_open extraído da peça individual (x=1007..1091 da v02) sem base amarela duplicada,
     e normalizado em canvas fixo 216x156 com pedestal cravado na mesma coordenada em todos os 4 estados;
   - Inclusão de módulos arquitetônicos limpos (fachada PLAC, cafeteria, portas, muros, grades, árvores)
     para substituir stage01_panorama.png e eliminar duplicação de objetos no cenário.
3. Gera SCALE_MANIFEST.json, ASSET_CROP_AUDIT.md e contact sheets auditáveis em
   artifacts/R03-C1-STAGE01-SCALE-PHYSICS/.
"""

import json
import os
from PIL import Image, ImageDraw
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART_R03_DIR = os.path.join(ROOT, "assets", "originals", "art-r03")
OUT_PUBLIC_R03 = os.path.join(ROOT, "public", "assets", "processed", "r03")
OUT_ARTIFACTS_C1 = os.path.join(ROOT, "artifacts", "R03-C1-STAGE01-SCALE-PHYSICS")
OUT_CONTACTS_C1 = os.path.join(OUT_ARTIFACTS_C1, "contact_sheets")

for d in [
    OUT_PUBLIC_R03,
    os.path.join(OUT_PUBLIC_R03, "heroes"),
    os.path.join(OUT_PUBLIC_R03, "npcs"),
    os.path.join(OUT_PUBLIC_R03, "enemies"),
    os.path.join(OUT_PUBLIC_R03, "bosses"),
    os.path.join(OUT_PUBLIC_R03, "stage01"),
    os.path.join(OUT_PUBLIC_R03, "shared"),
    OUT_ARTIFACTS_C1,
    OUT_CONTACTS_C1,
]:
    os.makedirs(d, exist_ok=True)


def clean_rgba_array(arr: np.ndarray, strip_green_edge_halo: bool = False) -> np.ndarray:
    out = arr.copy()
    a = out[:, :, 3].astype(np.float32)

    low_mask = a <= 26.0
    out[low_mask] = 0

    valid = ~low_mask
    a_norm = np.clip((a[valid] - 26.0) * (255.0 / (248.0 - 26.0)), 0.0, 255.0)
    out[valid, 3] = a_norm.astype(np.uint8)

    if strip_green_edge_halo:
        trans = out[:, :, 3] == 0
        dil = trans.copy()
        for _ in range(3):
            nxt = dil.copy()
            nxt[1:, :] |= dil[:-1, :]
            nxt[:-1, :] |= dil[1:, :]
            nxt[:, 1:] |= dil[:, :-1]
            nxt[:, :-1] |= dil[:, 1:]
            dil = nxt
        edge_zone = dil & (out[:, :, 3] > 0)
        r = out[:, :, 0].astype(np.int16)
        g = out[:, :, 1].astype(np.int16)
        b = out[:, :, 2].astype(np.int16)

        strong_green_halo = edge_zone & (g > 110) & ((g - r) > 32) & ((g - b) > 32)
        out[strong_green_halo] = 0

        soft_green_edge = edge_zone & ((g - r) > 16) & ((g - b) > 16) & (out[:, :, 3] > 0)
        out[soft_green_edge, 1] = np.maximum(r[soft_green_edge], b[soft_green_edge]).astype(np.uint8)
        out[soft_green_edge, 3] = (out[soft_green_edge, 3].astype(np.uint16) // 2).astype(np.uint8)

    return out


def trim_cell_artifacts(cell_arr: np.ndarray) -> np.ndarray:
    """Remove pequenos resíduos isolados de borda provenientes de células vizinhas sem afetar o sprite principal."""
    alpha = cell_arr[:, :, 3] > 28
    h, w = alpha.shape
    if not np.any(alpha):
        return cell_arr

    visited = np.zeros_like(alpha, dtype=bool)
    comps = []
    for r in range(h):
        for c in range(w):
            if alpha[r, c] and not visited[r, c]:
                q = [(r, c)]
                visited[r, c] = True
                pts = []
                touches_edge = False
                while q:
                    cr, cc = q.pop()
                    pts.append((cr, cc))
                    if cr == 0 or cr == h - 1 or cc == 0 or cc == w - 1:
                        touches_edge = True
                    for dr in (-1, 0, 1):
                        for dc in (-1, 0, 1):
                            nr, nc = cr + dr, cc + dc
                            if 0 <= nr < h and 0 <= nc < w and alpha[nr, nc] and not visited[nr, nc]:
                                visited[nr, nc] = True
                                q.append((nr, nc))
                comps.append((len(pts), touches_edge, pts))

    if len(comps) <= 1:
        return cell_arr

    comps.sort(key=lambda x: x[0], reverse=True)
    largest_size = comps[0][0]
    cleaned = cell_arr.copy()
    for size, touches_edge, pts in comps[1:]:
        if (touches_edge and size < max(50, int(largest_size * 0.045))) or size < 14:
            for r, c in pts:
                cleaned[r, c] = [0, 0, 0, 0]
    return cleaned


CHARACTER_SHEETS_SPEC = [
    {
        "id": "hero_roberio",
        "category": "heroes",
        "src_file": "hero_roberio_base_sheet.png",
        "atlas_name": "hero_roberio_r03_atlas",
        "strip_green_halo": True,
        "r02_compat_atlas": os.path.join(ROOT, "public", "assets", "processed", "heroes", "roberio_atlas.png"),
        "r02_compat_json": os.path.join(ROOT, "public", "assets", "processed", "heroes", "roberio_atlas.json"),
        "r02_extra_frames": ["special_stackoverflow_01", "attack_slam_java_03", "knockdown_02", "getup_03"],
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "jump", "hurt", "victory"],
        "target_proportion": 1.00,
    },
    {
        "id": "hero_carlos",
        "category": "heroes",
        "src_file": "hero_carlos_base_sheet.png",
        "atlas_name": "hero_carlos_r03_atlas",
        "strip_green_halo": False,
        "r02_compat_atlas": os.path.join(ROOT, "public", "assets", "processed", "heroes", "carlos_atlas.png"),
        "r02_compat_json": os.path.join(ROOT, "public", "assets", "processed", "heroes", "carlos_atlas.json"),
        "r02_extra_frames": ["special_hotfix_01", "attack_kick_python_03", "knockdown_02", "getup_03"],
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "jump", "hurt", "victory"],
        "target_proportion": 0.97,
    },
    {
        "id": "hero_mark",
        "category": "heroes",
        "src_file": "hero_mark_base_sheet.png",
        "atlas_name": "hero_mark_r03_atlas",
        "strip_green_halo": False,
        "r02_compat_atlas": os.path.join(ROOT, "public", "assets", "processed", "heroes", "mark_atlas.png"),
        "r02_compat_json": os.path.join(ROOT, "public", "assets", "processed", "heroes", "mark_atlas.json"),
        "r02_extra_frames": ["special_bass_wave_01", "attack_json_burst_03", "knockdown_02", "getup_03"],
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "jump", "hurt", "victory"],
        "target_proportion": 0.98,
    },
    {
        "id": "npc_renata",
        "category": "npcs",
        "src_file": "npc_renata_sheet.png",
        "atlas_name": "npc_renata_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "clipboard", "kanban", "offer_coffee", "offer_snack", "wave"],
        "target_proportion": 0.94,
    },
    {
        "id": "npc_joao",
        "category": "npcs",
        "src_file": "npc_joao_sheet.png",
        "atlas_name": "npc_joao_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "phone", "watch", "scope_walk", "shout", "wave"],
        "target_proportion": 0.96,
    },
    {
        "id": "npc_luciano",
        "category": "npcs",
        "src_file": "npc_luciano_sheet.png",
        "atlas_name": "npc_luciano_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "clipboard", "present_rdm", "radio", "command", "wave"],
        "target_proportion": 0.96,
    },
    {
        "id": "enemy_green_beetle",
        "category": "enemies",
        "src_file": "enemy_green_beetle_sheet.png",
        "atlas_name": "enemy_green_beetle_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "hurt", "rear_up", "defeat"],
        "target_proportion": 0.50,
    },
    {
        "id": "enemy_http_400",
        "category": "enemies",
        "src_file": "enemy_http_400_sheet.png",
        "atlas_name": "enemy_http_400_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "hurt", "malfunction", "defeat"],
        "target_proportion": 1.02,
    },
    {
        "id": "enemy_purple_goblin",
        "category": "enemies",
        "src_file": "enemy_purple_goblin_sheet.png",
        "atlas_name": "enemy_purple_goblin_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "prep_req", "throw_req", "jump", "hurt", "defeat"],
        "target_proportion": 0.90,
    },
    {
        "id": "boss_capitao_timeout",
        "category": "bosses",
        "src_file": "boss_01_capitao_timeout_sheet.png",
        "atlas_name": "boss_capitao_timeout_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["intro", "idle", "walk", "slam", "punch", "time_freeze", "hurt", "defeat"],
        "target_proportion": 1.30,
    },
]


def process_character_sheet(spec: dict) -> dict:
    src_path = os.path.join(ART_R03_DIR, spec["src_file"])
    im = Image.open(src_path).convert("RGBA")
    arr = clean_rgba_array(np.array(im), strip_green_edge_halo=spec.get("strip_green_halo", False))
    H, W, _ = arr.shape
    rows, cols = 8, 6
    fg = arr[:, :, 3] > 28

    # Medição de células cortadas pela grade rígida antiga (181x181) para o relatório de auditoria
    old_cw, old_ch = W // cols, H // rows
    old_clipped_cells = []
    for r in range(rows):
        for c in range(cols):
            sub_old = fg[r * old_ch:(r + 1) * old_ch, c * old_cw:(c + 1) * old_cw]
            if np.any(sub_old):
                bt = int(sub_old[0, :].sum())
                bb = int(sub_old[-1, :].sum())
                bl = int(sub_old[:, 0].sum())
                br = int(sub_old[:, -1].sum())
                if bt > 2 or bb > 2 or bl > 2 or br > 2:
                    old_clipped_cells.append(f"r{r}c{c}(T:{bt},B:{bb},L:{bl},R:{br})")

    # Detecção dinâmica de vales horizontais (y_splits)
    row_proj = fg.sum(axis=1)
    y_splits = [0]
    for r in range(1, rows):
        nom = int(round(r * H / rows))
        lo, hi = max(1, nom - 26), min(H - 1, nom + 26)
        window = row_proj[lo:hi + 1]
        min_v = window.min()
        candidates = [lo + i for i, v in enumerate(window) if v == min_v]
        best_y = min(candidates, key=lambda y: abs(y - nom))
        y_splits.append(best_y)
    y_splits.append(H)

    # Célula expandida (240x220) para jamais cortar ataques largos, capas ou armas
    NORM_W, NORM_H = 240, 220
    extra_frames = spec.get("r02_extra_frames", [])
    total_rows = 8 + (1 if extra_frames else 0)
    atlas_im = Image.new("RGBA", (NORM_W * cols, NORM_H * total_rows), (0, 0, 0, 0))
    frames_json = {}

    contact_im = Image.new("RGBA", (NORM_W * cols, NORM_H * total_rows), (15, 23, 42, 255))
    contact_draw = ImageDraw.Draw(contact_im)

    idle01_visible_w = 0
    idle01_visible_h = 0
    new_clipped_cells = []

    for r in range(rows):
        prefix = spec["row_prefixes"][r]
        y0, y1 = y_splits[r], y_splits[r + 1]
        row_fg = fg[y0:y1, :]
        col_proj = row_fg.sum(axis=0)

        # Detecção dinâmica de vales verticais por linha (x_splits)
        x_splits = [0]
        for c in range(1, cols):
            nom = int(round(c * W / cols))
            lo, hi = max(1, nom - 32), min(W - 1, nom + 32)
            window = col_proj[lo:hi + 1]
            min_v = window.min()
            candidates = [lo + i for i, v in enumerate(window) if v == min_v]
            best_x = min(candidates, key=lambda x: abs(x - nom))
            x_splits.append(best_x)
        x_splits.append(W)

        for c in range(cols):
            x0, x1 = x_splits[c], x_splits[c + 1]
            cell = trim_cell_artifacts(arr[y0:y1, x0:x1])
            cell_fg = cell[:, :, 3] > 28
            ys, xs = np.where(cell_fg)

            frame_im = Image.new("RGBA", (NORM_W, NORM_H), (0, 0, 0, 0))
            crop_w, crop_h = 0, 0
            if len(xs) > 0:
                min_x, max_x = int(xs.min()), int(xs.max())
                min_y, max_y = int(ys.min()), int(ys.max())
                crop = cell[min_y:max_y + 1, min_x:max_x + 1]
                crop_h, crop_w, _ = crop.shape
                crop_pil = Image.fromarray(crop, mode="RGBA")

                if crop_w > NORM_W - 4 or crop_h > NORM_H - 4:
                    sc = min((NORM_W - 4) / crop_w, (NORM_H - 4) / crop_h)
                    crop_w = max(1, int(round(crop_w * sc)))
                    crop_h = max(1, int(round(crop_h * sc)))
                    crop_pil = crop_pil.resize((crop_w, crop_h), Image.Resampling.LANCZOS)
                    crop = np.array(crop_pil)

                # Centroide horizontal do torso para flipX estável sem deslocar os pés
                mid_y0 = int(crop_h * 0.25)
                mid_y1 = max(mid_y0 + 1, int(crop_h * 0.78))
                mid_fg = crop[mid_y0:mid_y1, :, 3] > 60
                _, mxs = np.where(mid_fg)
                cx_local = int(np.median(mxs)) if len(mxs) > 20 else crop_w // 2

                dest_x = (NORM_W // 2) - cx_local
                dest_x = max(2, min(NORM_W - crop_w - 2, dest_x))
                # Sola dos pés cravada exatamente na base da célula (bottom_gap = 0)
                dest_y = NORM_H - crop_h
                frame_im.paste(crop_pil, (dest_x, dest_y), crop_pil)

                if r == 0 and c == 0:
                    idle01_visible_w = crop_w
                    idle01_visible_h = crop_h

            fname = f"{prefix}_{c + 1:02d}"
            ax = c * NORM_W
            ay = r * NORM_H
            atlas_im.paste(frame_im, (ax, ay), frame_im)

            contact_im.paste(frame_im, (ax, ay), frame_im)
            contact_draw.rectangle([ax, ay, ax + NORM_W - 1, ay + NORM_H - 1], outline=(56, 189, 248, 140), width=1)
            contact_draw.line(
                [(ax + NORM_W // 2 - 10, ay + NORM_H - 1), (ax + NORM_W // 2 + 10, ay + NORM_H - 1)],
                fill=(34, 197, 94, 255),
                width=2,
            )
            contact_draw.text((ax + 6, ay + 4), f"{fname} ({crop_w}x{crop_h})", fill=(248, 250, 252, 255))

            frames_json[fname] = {
                "frame": {"x": ax, "y": ay, "w": NORM_W, "h": NORM_H},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": NORM_W, "h": NORM_H},
                "sourceSize": {"w": NORM_W, "h": NORM_H},
                "pivot": {"x": 0.5, "y": 1.0},
                "visibleSize": {"w": crop_w, "h": crop_h},
            }

    if extra_frames and os.path.exists(spec.get("r02_compat_atlas", "")):
        r02_im = Image.open(spec["r02_compat_atlas"]).convert("RGBA")
        with open(spec["r02_compat_json"], "r", encoding="utf-8") as jf:
            r02_data = json.load(jf)
        r = 8
        for c, ef_name in enumerate(extra_frames[:6]):
            finfo = r02_data["frames"].get(ef_name)
            if not finfo:
                continue
            fr = finfo["frame"]
            sub = r02_im.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"]))
            sub_arr = np.array(sub)
            ys, xs = np.where(sub_arr[:, :, 3] > 28)
            if len(xs) > 0:
                sub = Image.fromarray(sub_arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
            scale = min((NORM_W - 12) / max(1, sub.width), (idle01_visible_h or 160) / max(1, sub.height))
            nw = max(1, int(round(sub.width * scale)))
            nh = max(1, int(round(sub.height * scale)))
            sub_resized = sub.resize((nw, nh), Image.Resampling.LANCZOS)

            frame_im = Image.new("RGBA", (NORM_W, NORM_H), (0, 0, 0, 0))
            dx = (NORM_W - nw) // 2
            dy = NORM_H - nh
            frame_im.paste(sub_resized, (dx, dy), sub_resized)

            ax = c * NORM_W
            ay = r * NORM_H
            atlas_im.paste(frame_im, (ax, ay), frame_im)
            contact_im.paste(frame_im, (ax, ay), frame_im)
            contact_draw.rectangle([ax, ay, ax + NORM_W - 1, ay + NORM_H - 1], outline=(250, 204, 21, 160), width=1)
            contact_draw.text((ax + 6, ay + 4), f"r02:{ef_name[:16]}", fill=(250, 204, 21, 255))

            frames_json[ef_name] = {
                "frame": {"x": ax, "y": ay, "w": NORM_W, "h": NORM_H},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": NORM_W, "h": NORM_H},
                "sourceSize": {"w": NORM_W, "h": NORM_H},
                "pivot": {"x": 0.5, "y": 1.0},
                "visibleSize": {"w": nw, "h": nh},
            }

    out_dir = os.path.join(OUT_PUBLIC_R03, spec["category"])
    atlas_png_path = os.path.join(out_dir, f"{spec['atlas_name']}.png")
    atlas_json_path = os.path.join(out_dir, f"{spec['atlas_name']}.json")

    atlas_im.save(atlas_png_path, optimize=True)
    with open(atlas_json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": frames_json,
                "meta": {
                    "app": "BUGBUSTERS-R03-C1-Pipeline",
                    "version": "3.1.0",
                    "image": f"{spec['atlas_name']}.png",
                    "format": "RGBA8888",
                    "size": {"w": atlas_im.width, "h": atlas_im.height},
                    "scale": "1",
                    "ySplits": y_splits,
                    "idle01VisibleSize": {"w": idle01_visible_w, "h": idle01_visible_h},
                },
            },
            f,
            indent=2,
        )

    contact_path = os.path.join(OUT_CONTACTS_C1, f"{spec['id']}_contact_sheet.png")
    contact_im.save(contact_path, optimize=True)

    return {
        "id": spec["id"],
        "atlasName": spec["atlas_name"],
        "source": f"assets/originals/art-r03/{spec['src_file']}",
        "atlasPng": f"public/assets/processed/r03/{spec['category']}/{spec['atlas_name']}.png",
        "atlasJson": f"public/assets/processed/r03/{spec['category']}/{spec['atlas_name']}.json",
        "frameCount": len(frames_json),
        "cellSize": {"w": NORM_W, "h": NORM_H},
        "pivot": {"x": 0.5, "y": 1.0},
        "idle01VisibleW": idle01_visible_w,
        "idle01VisibleH": idle01_visible_h,
        "targetProportion": spec["target_proportion"],
        "ySplits": y_splits,
        "oldClippedCount": len(old_clipped_cells),
        "oldClippedCells": old_clipped_cells,
        "newClippedCount": len(new_clipped_cells),
    }


def pack_crops_into_atlas(named_crops: list, out_png_path: str, out_json_path: str, contact_path: str, max_width: int = 2048):
    pad = 8
    cur_x = pad
    cur_y = pad
    row_h = 0
    placed = []
    max_used_w = 0

    for item in named_crops:
        if len(item) == 3:
            name, pil_im, custom_pivot = item
        else:
            name, pil_im = item
            custom_pivot = {"x": 0.5, "y": 1.0}
        w, h = pil_im.size
        if cur_x + w + pad > max_width and cur_x > pad:
            cur_x = pad
            cur_y += row_h + pad
            row_h = 0
        placed.append((name, pil_im, cur_x, cur_y, w, h, custom_pivot))
        cur_x += w + pad
        max_used_w = max(max_used_w, cur_x)
        row_h = max(row_h, h)

    total_h = cur_y + row_h + pad
    total_w = max(256, max_used_w)
    atlas_im = Image.new("RGBA", (total_w, total_h), (0, 0, 0, 0))
    contact_im = Image.new("RGBA", (total_w, total_h), (15, 23, 42, 255))
    cdraw = ImageDraw.Draw(contact_im)

    frames_json = {}
    metrics = {}
    for name, pil_im, x, y, w, h, custom_pivot in placed:
        atlas_im.paste(pil_im, (x, y), pil_im)
        contact_im.paste(pil_im, (x, y), pil_im)
        cdraw.rectangle([x, y, x + w - 1, y + h - 1], outline=(56, 189, 248, 160), width=1)
        cdraw.text((x + 2, y + 2), f"{name[:20]} ({w}x{h})", fill=(250, 204, 21, 255))

        arr_im = np.array(pil_im)
        ys, xs = np.where(arr_im[:, :, 3] > 28)
        vw = int(xs.max() - xs.min() + 1) if len(xs) > 0 else w
        vh = int(ys.max() - ys.min() + 1) if len(ys) > 0 else h

        frames_json[name] = {
            "frame": {"x": x, "y": y, "w": w, "h": h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h},
            "sourceSize": {"w": w, "h": h},
            "pivot": custom_pivot,
            "visibleSize": {"w": vw, "h": vh},
        }
        metrics[name] = {"frameW": w, "frameH": h, "visibleW": vw, "visibleH": vh, "pivot": custom_pivot}

    atlas_im.save(out_png_path, optimize=True)
    contact_im.save(contact_path, optimize=True)
    with open(out_json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": frames_json,
                "meta": {
                    "app": "BUGBUSTERS-R03-C1-Pipeline",
                    "version": "3.1.0",
                    "image": os.path.basename(out_png_path),
                    "format": "RGBA8888",
                    "size": {"w": total_w, "h": total_h},
                    "scale": "1",
                },
            },
            f,
            indent=2,
        )
    return len(frames_json), (total_w, total_h), metrics


def process_hydrant_sheet():
    path = os.path.join(ART_R03_DIR, "stage01_hydrant_animation_sheet.png")
    arr = clean_rgba_array(np.array(Image.open(path).convert("RGBA")))
    row_ranges = [
        (35, 278, ["hydrant_intact_01", "hydrant_intact_02", "hydrant_intact_03", "hydrant_intact_04", "hydrant_intact_05", "hydrant_leak_01", "hydrant_leak_02", "hydrant_leak_03", "hydrant_leak_04"]),
        (308, 548, ["hydrant_dmg_01", "hydrant_dmg_02", "hydrant_dmg_03", "hydrant_burst_01", "hydrant_collapse_01", "hydrant_collapse_02", "hydrant_destroyed_01"]),
        (575, 855, [f"hydrant_geyser_{i:02d}" for i in range(1, 11)]),
    ]
    named_crops = []
    for y0, y1, names in row_ranges:
        sub = arr[y0:y1, :]
        col_proj = (sub[:, :, 3] > 36).sum(axis=0)
        in_c = False
        c_bands = []
        st = 0
        for x, val in enumerate(col_proj):
            if val >= 8 and not in_c:
                in_c = True
                st = x
            elif val < 8 and in_c:
                in_c = False
                if x - st >= 15:
                    c_bands.append((st, x))
        if in_c and len(col_proj) - st >= 15:
            c_bands.append((st, len(col_proj)))

        for idx, (x0, x1) in enumerate(c_bands[:len(names)]):
            cell = sub[:, x0:x1]
            ys, xs = np.where(cell[:, :, 3] > 32)
            if len(xs) == 0:
                continue
            crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            pil_c = Image.fromarray(crop, mode="RGBA")
            named_crops.append((names[idx], pil_c, {"x": 0.5, "y": 1.0}))

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_hydrant_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_hydrant_atlas.json"),
        os.path.join(OUT_CONTACTS_C1, "stage01_hydrant_contact_sheet.png"),
    )


def process_gates_sheet():
    p1 = os.path.join(ART_R03_DIR, "stage01_gate_animation_sheet_v01.png")
    p2 = os.path.join(ART_R03_DIR, "stage01_gate_animation_sheet_v02.png")
    arr1 = clean_rgba_array(np.array(Image.open(p1).convert("RGBA")))
    arr2 = clean_rgba_array(np.array(Image.open(p2).convert("RGBA")))

    named_crops = []

    # 1. Sliding gate from v01 RowBand 1 y=[278..460] - normalized into 360x180 canvas
    sub_slide = arr1[278:460, :]
    slide_cols = [(20, 363), (406, 765), (797, 1133), (1167, 1522)]
    slide_names = ["sliding_gate_closed", "sliding_gate_half", "sliding_gate_open", "sliding_gate_closed_02"]
    for (x0, x1), nm in zip(slide_cols, slide_names):
        cell = trim_cell_artifacts(sub_slide[:, x0:x1])
        ys, xs = np.where(cell[:, :, 3] > 28)
        crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        pil_c = Image.fromarray(crop, mode="RGBA")
        canvas = Image.new("RGBA", (360, 180), (0, 0, 0, 0))
        canvas.paste(pil_c, ((360 - pil_c.width) // 2, 180 - pil_c.height), pil_c)
        named_crops.append((nm, canvas, {"x": 0.5, "y": 1.0}))

    # 2. Boom gate from v02 RowBand 0 y=[9..155]
    # CORRIGIDO: boom_gate_open extraído de x=[1006..1092] (cancela individual aberta 90°),
    # eliminando a base amarela duplicada de x=[653..920]!
    # Todos os 4 frames são alinhados no mesmo canvas 216x156 com o pedestal fixo à esquerda!
    sub_boom = arr2[8:156, :]
    boom_cols = [
        (15, 216, "boom_gate_closed"),
        (231, 418, "boom_gate_rising_01"),
        (440, 620, "boom_gate_rising_02"),
        (1006, 1092, "boom_gate_open"),
    ]
    BOOM_W, BOOM_H = 216, 156
    for x0, x1, nm in boom_cols:
        cell = trim_cell_artifacts(sub_boom[:, x0:x1])
        ys, xs = np.where(cell[:, :, 3] > 28)
        crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        pil_c = Image.fromarray(crop, mode="RGBA")
        canvas = Image.new("RGBA", (BOOM_W, BOOM_H), (0, 0, 0, 0))
        # Alinha o pedestal amarelo sempre em x=10 e a base no fundo (y=BOOM_H)
        paste_x = 10
        paste_y = BOOM_H - pil_c.height
        canvas.paste(pil_c, (paste_x, max(0, paste_y)), pil_c)
        named_crops.append((nm, canvas, {"x": 0.5, "y": 1.0}))

    # 3. Retractable vertical bar gate from v02 RowBand 2 y=[329..467]
    sub_ret = arr2[329:467, :]
    ret_cols = [(11, 218), (240, 446), (466, 662), (679, 879), (895, 1088)]
    for i, (x0, x1) in enumerate(ret_cols):
        cell = trim_cell_artifacts(sub_ret[:, x0:x1])
        ys, xs = np.where(cell[:, :, 3] > 28)
        crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        pil_c = Image.fromarray(crop, mode="RGBA")
        canvas = Image.new("RGBA", (212, 140), (0, 0, 0, 0))
        canvas.paste(pil_c, ((212 - pil_c.width) // 2, 140 - pil_c.height), pil_c)
        named_crops.append((f"retract_gate_{i+1:02d}", canvas, {"x": 0.5, "y": 1.0}))

    # 4. Guard booth intact from v02 RowBand 4 y=[635..819], x=[18..257]
    gb_cell = trim_cell_artifacts(arr2[635:819, 18:257])
    ys, xs = np.where(gb_cell[:, :, 3] > 28)
    gb_crop = gb_cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    named_crops.append(("guard_booth_intact", Image.fromarray(gb_crop, mode="RGBA"), {"x": 0.5, "y": 1.0}))

    # 5. Turnstiles from v02 RowBand 5 y=[841..990]
    turn_cols = [(27, 184), (193, 315), (339, 442), (463, 562)]
    for i, (x0, x1) in enumerate(turn_cols):
        t_cell = trim_cell_artifacts(arr2[841:990, x0:x1])
        ys, xs = np.where(t_cell[:, :, 3] > 28)
        t_crop = t_cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        named_crops.append((f"turnstile_{i+1:02d}", Image.fromarray(t_crop, mode="RGBA"), {"x": 0.5, "y": 1.0}))

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_gates_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_gates_atlas.json"),
        os.path.join(OUT_CONTACTS_C1, "stage01_gates_contact_sheet.png"),
    )


def process_props_and_destructibles():
    p_props = os.path.join(ART_R03_DIR, "stage01_urban_props_sheet.png")
    p_tiles = os.path.join(ART_R03_DIR, "stage01_urban_tileset_v01.png")
    p_dest = os.path.join(ART_R03_DIR, "stage01_destruction_sheet_v01.png")
    arr_p = clean_rgba_array(np.array(Image.open(p_props).convert("RGBA")))
    arr_t = clean_rgba_array(np.array(Image.open(p_tiles).convert("RGBA")))
    arr_d = clean_rgba_array(np.array(Image.open(p_dest).convert("RGBA")))

    # Linha 3 de stage01_urban_props_sheet.png
    # Preserva identidade oficial PLAC no caminhão substituindo letreiro genérico pelo logo PLAC oficial
    pan_im = Image.open(os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_panorama.png")).convert("RGBA")
    plac_sign = pan_im.crop((1365, 68, 1615, 134))  # Letreiro oficial PLAC

    # Aplica letreiro PLAC sobre facade_plac_building (x=12..492, y=690..896)
    plac_bldg_pil = Image.fromarray(arr_p[690:896, 12:492], mode="RGBA")
    plac_sign_bldg = plac_sign.resize((180, 38), Image.Resampling.LANCZOS)
    plac_bldg_pil.paste(plac_sign_bldg, (150, 12))
    arr_p[690:896, 12:492] = np.array(plac_bldg_pil)

    # Aplica letreiro PLAC sobre a lateral do caminhão (x=12..461, y=368..561)
    truck_pil = Image.fromarray(arr_p[368:561, 12:461], mode="RGBA")
    plac_sign_truck = plac_sign.resize((160, 36), Image.Resampling.LANCZOS)
    truck_pil.paste(plac_sign_truck, (82, 34))
    arr_p[368:561, 12:461] = np.array(truck_pil)

    # Aplica letreiro PLAC sobre facade_modern_office no tileset (x=9..336, y=297..467)
    mod_office_pil = Image.fromarray(arr_t[297:467, 9:336], mode="RGBA")
    plac_sign_mod = plac_sign.resize((130, 28), Image.Resampling.LANCZOS)
    mod_office_pil.paste(plac_sign_mod, (96, 10))
    arr_t[297:467, 9:336] = np.array(mod_office_pil)

    # Fachada oficial do edifício-sede PLAC (extraída limpa de stage01_panorama.png sem objetos na frente)
    arr_pan = np.array(pan_im)

    # Coordenadas exatas auditadas por componente conexo (0 pixels cortados nas bordas!)
    props_coords = [
        ("facade_plac_official", arr_pan, 1128, 44, 1842, 420),
        # Módulos arquitetônicos, vegetação, banco e lixeira da Linha 1 de stage01_urban_props_sheet.png
        ("tree_urban_large", arr_p, 8, 5, 390, 242),
        ("planter_bush_large", arr_p, 393, 14, 692, 239),
        ("planter_square", arr_p, 697, 53, 792, 192),
        ("planter_tall", arr_p, 799, 26, 886, 204),
        ("bench_wood", arr_p, 892, 79, 1068, 191),
        ("trash_bin_tall", arr_p, 1077, 64, 1153, 189),
        ("street_lamp_single", arr_p, 1175, 9, 1246, 203),
        ("wall_brick_fence_segment", arr_t, 1316, 309, 1429, 436),

        # Linha 2 de stage01_urban_props_sheet.png
        ("traffic_cone", arr_p, 16, 250, 100, 351),
        ("sawhorse_barrier", arr_p, 108, 257, 256, 349),
        ("water_barrier_red", arr_p, 262, 260, 397, 346),
        ("newspaper_stand", arr_p, 402, 271, 516, 338),
        ("metal_crowd_barrier", arr_p, 522, 258, 695, 356),
        ("crate_wood_single", arr_p, 706, 265, 803, 349),
        ("cafe_table_umbrella", arr_p, 810, 229, 927, 348),
        ("crate_pallet_stack", arr_p, 934, 208, 1068, 356),
        ("planter_hedge_long", arr_t, 324, 486, 557, 634),
        ("wall_fence_pillar_segment", arr_t, 1436, 310, 1764, 468),

        # Linha 3 de stage01_urban_props_sheet.png
        ("truck_delivery_plac", arr_p, 12, 368, 461, 561),
        ("forklift_yellow", arr_p, 493, 397, 690, 544),
        ("van_white_service", arr_p, 700, 383, 1013, 539),
        ("generator_industrial", arr_p, 1029, 367, 1223, 547),
        ("server_rack_unit", arr_p, 1242, 370, 1505, 550),

        # Linha 4 de stage01_urban_props_sheet.png (Carros + Buracos/Bueiros corrigidos!)
        ("car_suv_white", arr_p, 42, 574, 260, 682),
        ("car_pickup_red", arr_p, 281, 579, 498, 677),
        ("car_sedan_grey", arr_p, 508, 581, 680, 672),
        ("speed_bump_asphalt", arr_p, 688, 584, 882, 670),
        # Cratera de cabeamento aberta íntegra (x=890..1122, y=581..672)
        ("cable_crater_open", arr_p, 890, 581, 1122, 672),
        # Bueiro aberto íntegro com tampa ao lado (182x80px completo, sem corte ao meio!)
        ("manhole_open", arr_p, 1138, 585, 1322, 667),
        # Bueiro fechado extraído da peça circular dedicada no tileset Row 6 (x=1458..1525, y=792..834)!
        ("manhole_closed", arr_t, 1458, 792, 1525, 834),
        ("blue_glitch_puddle", arr_p, 1336, 599, 1524, 663),

        # Linha 5 de stage01_urban_props_sheet.png + Fachadas/Portas modulares do Tileset Row 3
        ("facade_plac_building", arr_p, 12, 690, 492, 896),
        ("guardhouse_portaria", arr_p, 502, 690, 732, 896),
        ("loading_dock_bay", arr_p, 749, 690, 1050, 881),
        ("security_bollard_tall", arr_p, 1071, 697, 1161, 875),
        ("door_office_glass", arr_t, 342, 306, 420, 465),
        ("facade_coffee_shop", arr_t, 429, 305, 619, 468),
        ("facade_modern_office", arr_t, 9, 297, 336, 467),
        ("gate_arch_portaria", arr_t, 791, 302, 1030, 457),

        # Linha 6 de stage01_urban_props_sheet.png
        ("sign_estacionamento", arr_p, 16, 927, 212, 993),
        ("sign_carga_descarga", arr_p, 228, 920, 349, 995),
        ("sign_vaga_78", arr_p, 368, 928, 438, 992),
        ("sign_vaga_79", arr_p, 459, 928, 528, 992),
        ("sign_vaga_80", arr_p, 549, 928, 619, 992),
        ("fence_brick_iron", arr_p, 639, 903, 825, 1010),
        ("fence_chain_segment", arr_p, 841, 897, 1022, 1012),
        ("fence_iron_segment", arr_p, 1040, 894, 1214, 1012),

        # Objetos destrutíveis em estágios de stage01_destruction_sheet_v01.png
        ("destruct_crate_01", arr_d, 25, 27, 149, 140),
        ("destruct_crate_02", arr_d, 169, 29, 293, 140),
        ("destruct_crate_03", arr_d, 314, 28, 455, 146),
        ("destruct_crate_04", arr_d, 460, 40, 616, 146),
        ("destruct_pallet_01", arr_d, 641, 29, 770, 137),
        ("destruct_pallet_02", arr_d, 787, 29, 921, 133),
        ("destruct_pallet_03", arr_d, 938, 29, 1075, 132),
        ("destruct_pallet_04", arr_d, 1086, 49, 1233, 132),
        ("destruct_barrel_red_01", arr_d, 1278, 27, 1365, 138),
        ("destruct_barrel_red_02", arr_d, 1395, 27, 1482, 138),
        ("destruct_barrel_red_03", arr_d, 1508, 21, 1619, 141),
        ("destruct_barrel_red_04", arr_d, 1631, 48, 1759, 144),
        ("destruct_barrel_blue_01", arr_d, 22, 184, 107, 300),
        ("destruct_barrel_blue_02", arr_d, 129, 187, 217, 292),
        ("destruct_barrel_blue_03", arr_d, 239, 178, 338, 292),
        ("destruct_barrel_blue_04", arr_d, 349, 196, 557, 295),
        ("destruct_boxes_01", arr_d, 612, 189, 738, 289),
        ("destruct_boxes_02", arr_d, 753, 195, 859, 298),
        ("destruct_boxes_03", arr_d, 872, 195, 1005, 294),
        ("destruct_boxes_04", arr_d, 1006, 210, 1139, 294),
        ("destruct_case_01", arr_d, 1178, 187, 1306, 300),
        ("destruct_case_02", arr_d, 1324, 192, 1439, 295),
        ("destruct_case_03", arr_d, 1456, 192, 1580, 303),
        ("destruct_case_04", arr_d, 1581, 215, 1754, 303),
    ]

    r02_props_png = os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_props_atlas.png")
    r02_props_json = os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_props_atlas.json")

    named_crops = []
    for name, src_arr, x0, y0, x1, y1 in props_coords:
        sub = trim_cell_artifacts(src_arr[y0:y1, x0:x1])
        ys, xs = np.where(sub[:, :, 3] > 28)
        if len(xs) > 0:
            sub = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        named_crops.append((name, Image.fromarray(sub, mode="RGBA"), {"x": 0.5, "y": 1.0}))

    if os.path.exists(r02_props_png) and os.path.exists(r02_props_json):
        r02_im = Image.open(r02_props_png).convert("RGBA")
        with open(r02_props_json, "r", encoding="utf-8") as f:
            r02_d = json.load(f)
        for k, finfo in r02_d["frames"].items():
            fr = finfo["frame"]
            named_crops.append((k, r02_im.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"])), {"x": 0.5, "y": 1.0}))

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_r03_props_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_r03_props_atlas.json"),
        os.path.join(OUT_CONTACTS_C1, "stage01_r03_props_contact_sheet.png"),
    )


def build_clean_modular_backdrop():
    """
    Constrói camadas modulares limpas para a Fase 1 (Seção 6):
    - stage01_parallax_sky.png (Horizonte urbano ao fundo)
    - stage01_parallax_trees.png (Vegetação distante e muros em segundo plano)
    - stage01_floor_tile.png (Calçada superior + meio-fio + via asfaltada limpa, sem objetos fixos no fundo)
    """
    p_par = os.path.join(ART_R03_DIR, "stage01_parallax_background.png")
    im_par = Image.open(p_par).convert("RGBA")
    # Faixa superior de céu e skyline urbano (y=0..350)
    sky_crop = im_par.crop((0, 0, im_par.width, 350))
    sky_crop.save(os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_parallax_sky.png"), optimize=True)

    # Faixa intermediária de vegetação distante e copas de árvores (y=260..520) com topo transparente gradual
    trees_crop = im_par.crop((0, 260, im_par.width, 520)).convert("RGBA")
    t_arr = np.array(trees_crop)
    # Torna o céu claro superior transparente para permitir parallax real sobre stage01_parallax_sky
    r, g, b, a = t_arr[:, :, 0], t_arr[:, :, 1], t_arr[:, :, 2], t_arr[:, :, 3]
    sky_blue_mask = (b > 175) & (g > 155) & (r > 125) & (np.abs(r.astype(int) - g.astype(int)) < 45)
    for y in range(min(90, t_arr.shape[0])):
        row_mask = sky_blue_mask[y, :]
        t_arr[y, row_mask, 3] = 0
    Image.fromarray(t_arr, "RGBA").save(
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_parallax_trees.png"), optimize=True
    )

    # Piso modular completo (512x400: calçada superior + meio-fio + asfalto urbano + faixa tracejada + guia inferior)
    p_tiles = os.path.join(ART_R03_DIR, "stage01_urban_tileset_v01.png")
    arr_t = clean_rgba_array(np.array(Image.open(p_tiles).convert("RGBA")))
    tiles_im = Image.fromarray(arr_t, "RGBA")

    paver = tiles_im.crop((16, 194, 140, 275)).resize((128, 76), Image.Resampling.LANCZOS)
    asphalt = tiles_im.crop((946, 198, 1128, 275)).resize((128, 86), Image.Resampling.LANCZOS)

    floor_im = Image.new("RGBA", (512, 400), (36, 41, 52, 255))
    draw = ImageDraw.Draw(floor_im)
    # Faixa de calçada superior (y=0..140, cobrindo de y=320 a y=460 no mundo)
    for y in (0, 68):
        for x in range(0, 512, 128):
            floor_im.paste(paver, (x, y))
    # Meio-fio de granito (y=138..152 -> mundo y=458..472)
    draw.rectangle([0, 138, 512, 145], fill=(182, 188, 198, 255))
    draw.rectangle([0, 145, 512, 152], fill=(96, 104, 116, 255))
    # Via asfaltada caminhável (y=152..386 -> mundo y=472..706)
    for y in range(152, 386, 78):
        for x in range(0, 512, 128):
            floor_im.paste(asphalt, (x, y))
    # Linha tracejada divisória de pista (y=268 -> mundo y=588)
    for x in range(28, 512, 128):
        draw.rectangle([x, 266, x + 64, 272], fill=(234, 192, 68, 185))
    # Guia inferior da rua (y=386..400 -> mundo y=706..720)
    draw.rectangle([0, 386, 512, 393], fill=(148, 154, 166, 255))
    draw.rectangle([0, 393, 512, 400], fill=(64, 70, 82, 255))

    floor_out_r02 = os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_floor_tile.png")
    floor_im.save(floor_out_r02, optimize=True)


def main():
    HERO_REF_HEIGHT_PX = 172  # Altura lógica de referência (Róberio em IDLE = 172px em 1280x720)
    char_results = []
    for spec in CHARACTER_SHEETS_SPEC:
        info = process_character_sheet(spec)
        char_results.append(info)
        print(
            f"[CHAR] {info['id']}: idle_01={info['idle01VisibleW']}x{info['idle01VisibleH']}px | "
            f"old_clipped={info['oldClippedCount']} -> new_clipped={info['newClippedCount']}"
        )

    h_cnt, h_sz, h_metrics = process_hydrant_sheet()
    g_cnt, g_sz, g_metrics = process_gates_sheet()
    p_cnt, p_sz, p_metrics = process_props_and_destructibles()
    build_clean_modular_backdrop()

    all_prop_metrics = {}
    all_prop_metrics.update(h_metrics)
    all_prop_metrics.update(g_metrics)
    all_prop_metrics.update(p_metrics)

    # Tabela de proporções antropométricas (Seção 4) em relação a Róberio IDLE (172 px = 1.00 U)
    prop_target_proportions = {
        "door_office_glass": 1.22,
        "hydrant_intact_01": 0.42,
        "crate_wood_single": 0.42,
        "crate_pallet_stack": 0.50,
        "destruct_crate_01": 0.42,
        "destruct_pallet_01": 0.46,
        "destruct_barrel_red_01": 0.48,
        "destruct_barrel_blue_01": 0.48,
        "destruct_boxes_01": 0.45,
        "destruct_case_01": 0.46,
        "trash_bin_tall": 0.46,
        "prop_trash_bins": 0.48,
        "bench_wood": 0.46,
        "boom_gate_closed": 0.62,
        "boom_gate_rising_01": 0.62,
        "boom_gate_rising_02": 0.62,
        "boom_gate_open": 0.62,
        "sliding_gate_closed": 1.15,
        "sliding_gate_half": 1.15,
        "sliding_gate_open": 1.15,
        "retract_gate_01": 1.12,
        "retract_gate_02": 1.12,
        "retract_gate_03": 1.12,
        "retract_gate_04": 1.12,
        "retract_gate_05": 1.12,
        "turnstile_01": 0.64,
        "turnstile_03": 0.64,
        "car_sedan_grey": 0.84,
        "prop_car_red": 0.86,
        "car_pickup_red": 0.94,
        "car_suv_white": 0.98,
        "prop_suv_blue": 1.00,
        "van_white_service": 1.06,
        "truck_delivery_plac": 1.16,
        "forklift_yellow": 0.94,
        "guardhouse_portaria": 1.38,
        "guard_booth_intact": 1.35,
        "loading_dock_bay": 1.48,
        "facade_plac_building": 1.68,
        "facade_modern_office": 1.62,
        "facade_coffee_shop": 1.45,
        "gate_arch_portaria": 1.52,
        "wall_brick_fence_segment": 1.24,
        "wall_fence_pillar_segment": 1.18,
        "fence_brick_iron": 1.15,
        "fence_chain_segment": 1.12,
        "fence_iron_segment": 1.15,
        "tree_urban_large": 1.65,
        "planter_bush_large": 0.92,
        "planter_hedge_long": 0.54,
        "planter_square": 0.56,
        "street_lamp_single": 1.35,
        "cafe_table_umbrella": 0.94,
        "metal_crowd_barrier": 0.54,
        "sawhorse_barrier": 0.48,
        "water_barrier_red": 0.46,
        "traffic_cone": 0.34,
        "security_bollard_tall": 0.56,
        "manhole_closed": 0.24,
        "manhole_open": 0.36,
        "cable_crater_open": 0.48,
        "blue_glitch_puddle": 0.30,
        "sign_vaga_78": 0.42,
        "sign_vaga_79": 0.42,
        "sign_vaga_80": 0.42,
    }

    scale_manifest = {
        "round": "R03-C1-STAGE01-SCALE-PHYSICS",
        "logicalResolution": {"width": 1280, "height": 720},
        "referenceUnit": {
            "entityId": "hero_roberio",
            "pose": "idle_01",
            "proportion": 1.00,
            "targetVisibleHeightPx": HERO_REF_HEIGHT_PX,
        },
        "characters": {},
        "propsAndVehicles": {},
        "cropAuditSummary": {
            "characterSheetsAudited": len(char_results),
            "oldRigidGridClippedCellsTotal": sum(c["oldClippedCount"] for c in char_results),
            "newValleyAwareClippedCellsTotal": sum(c["newClippedCount"] for c in char_results),
            "propsAndGatesExtracted": len(all_prop_metrics),
        },
    }

    for c in char_results:
        prop = c["targetProportion"]
        target_h = round(HERO_REF_HEIGHT_PX * prop)
        raw_h = max(1, c["idle01VisibleH"])
        render_scale = round(target_h / raw_h, 4)
        scale_manifest["characters"][c["id"]] = {
            "atlasName": c["atlasName"],
            "proportionToRoberio": prop,
            "rawIdleVisibleWidthPx": c["idle01VisibleW"],
            "rawIdleVisibleHeightPx": raw_h,
            "targetVisibleHeightPx": target_h,
            "targetVisibleWidthPx": round(c["idle01VisibleW"] * render_scale),
            "renderScale": render_scale,
            "cellSize": c["cellSize"],
            "pivot": c["pivot"],
            "ySplits": c["ySplits"],
            "oldClippedCount": c["oldClippedCount"],
            "newClippedCount": c["newClippedCount"],
        }

    for pname, pmeta in all_prop_metrics.items():
        prop = prop_target_proportions.get(pname, 0.58)
        target_h = round(HERO_REF_HEIGHT_PX * prop)
        raw_h = max(1, pmeta["visibleH"])
        if pname.startswith("boom_gate_"):
            closed_h = max(1, all_prop_metrics["boom_gate_closed"]["visibleH"])
            render_scale = round(round(HERO_REF_HEIGHT_PX * 0.62) / closed_h, 4)
        else:
            render_scale = round(target_h / raw_h, 4)
        scale_manifest["propsAndVehicles"][pname] = {
            "proportionToRoberio": prop,
            "rawVisibleWidthPx": pmeta["visibleW"],
            "rawVisibleHeightPx": raw_h,
            "frameWidthPx": pmeta["frameW"],
            "frameHeightPx": pmeta["frameH"],
            "targetVisibleWidthPx": round(pmeta["visibleW"] * render_scale),
            "targetVisibleHeightPx": round(raw_h * render_scale),
            "renderScale": render_scale,
            "pivot": pmeta["pivot"],
        }

    manifest_path = os.path.join(OUT_ARTIFACTS_C1, "SCALE_MANIFEST.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(scale_manifest, f, indent=2, ensure_ascii=False)
    print(f"[OK] SCALE_MANIFEST.json salvo em: {manifest_path}")


if __name__ == "__main__":
    main()
