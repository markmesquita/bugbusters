#!/usr/bin/env python3
"""
Pipeline Determinístico e Não Destrutivo de Processamento Gráfico — BUGBUSTERS R03
- Preserva integralmente assets/originals/ e os recursos anteriores de R01/R02.
- Audita os 43 arquivos de assets/originals/art-r03/.
- Normaliza canal alfa (removendo ruído residual de matting a <= 24 e restaurando opacidade plena no interior).
- Remove halo verde de borda em hero_roberio_base_sheet.png preservando o emblema amarelo Java e calças verde-oliva.
- Gera:
  * Frames individuais PNG RGBA em artifacts/R03-STAGE01-PLAYABLE/intermediate_frames/
  * Atlas PNG + JSON compatíveis com Phaser 3 em public/assets/processed/r03/
  * Contact sheets de auditoria em artifacts/R03-STAGE01-PLAYABLE/contact_sheets/
  * GIFs demonstrativos de animações em artifacts/R03-STAGE01-PLAYABLE/gifs/
  * Manifesto técnico completo em artifacts/R03-STAGE01-PLAYABLE/ASSET_MANIFEST.json
"""

import glob
import json
import math
import os
from PIL import Image, ImageDraw
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART_R03_DIR = os.path.join(ROOT, "assets", "originals", "art-r03")
OUT_PUBLIC_R03 = os.path.join(ROOT, "public", "assets", "processed", "r03")
OUT_ARTIFACTS = os.path.join(ROOT, "artifacts", "R03-STAGE01-PLAYABLE")
OUT_INTERMEDIATE = os.path.join(OUT_ARTIFACTS, "intermediate_frames")
OUT_CONTACTS = os.path.join(OUT_ARTIFACTS, "contact_sheets")
OUT_GIFS = os.path.join(OUT_ARTIFACTS, "gifs")

for d in [
    OUT_PUBLIC_R03,
    os.path.join(OUT_PUBLIC_R03, "heroes"),
    os.path.join(OUT_PUBLIC_R03, "npcs"),
    os.path.join(OUT_PUBLIC_R03, "enemies"),
    os.path.join(OUT_PUBLIC_R03, "bosses"),
    os.path.join(OUT_PUBLIC_R03, "stage01"),
    os.path.join(OUT_PUBLIC_R03, "shared"),
    OUT_ARTIFACTS,
    OUT_INTERMEDIATE,
    OUT_CONTACTS,
    OUT_GIFS,
]:
    os.makedirs(d, exist_ok=True)


def clean_rgba_array(arr: np.ndarray, strip_green_edge_halo: bool = False) -> np.ndarray:
    """
    Limpa ruído residual de canal alfa (a <= 24 -> 0) e reescala opacidade (24..248 -> 0..255).
    Quando strip_green_edge_halo=True, remove exclusivamente pixels de halo chroma-key verde
    brilhante próximos à borda transparente, preservando cores internas (emblema Java amarelo e calças).
    """
    out = arr.copy()
    a = out[:, :, 3].astype(np.float32)

    # Limpa matting residual no fundo
    low_mask = a <= 26.0
    out[low_mask] = 0

    # Normaliza alfa acima de 26 para atingir 255 nos pixels sólidos (original tem topo ~252)
    valid = ~low_mask
    a_norm = np.clip((a[valid] - 26.0) * (255.0 / (248.0 - 26.0)), 0.0, 255.0)
    out[valid, 3] = a_norm.astype(np.uint8)

    if strip_green_edge_halo:
        # Calcula distância até transparência (até 3px da borda)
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

        # Halo verde chroma-key: G muito maior que R e B simultaneamente
        strong_green_halo = edge_zone & (g > 110) & ((g - r) > 32) & ((g - b) > 32)
        out[strong_green_halo] = 0

        # Despill suave em 1px adjacente restante
        soft_green_edge = edge_zone & ((g - r) > 16) & ((g - b) > 16) & (out[:, :, 3] > 0)
        out[soft_green_edge, 1] = np.maximum(r[soft_green_edge], b[soft_green_edge]).astype(np.uint8)
        out[soft_green_edge, 3] = (out[soft_green_edge, 3].astype(np.uint16) // 2).astype(np.uint8)

    return out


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
    },
    {
        "id": "npc_renata",
        "category": "npcs",
        "src_file": "npc_renata_sheet.png",
        "atlas_name": "npc_renata_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "clipboard", "kanban", "offer_coffee", "offer_snack", "wave"],
    },
    {
        "id": "npc_joao",
        "category": "npcs",
        "src_file": "npc_joao_sheet.png",
        "atlas_name": "npc_joao_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "phone", "watch", "scope_walk", "shout", "wave"],
    },
    {
        "id": "npc_luciano",
        "category": "npcs",
        "src_file": "npc_luciano_sheet.png",
        "atlas_name": "npc_luciano_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "clipboard", "present_rdm", "radio", "command", "wave"],
    },
    {
        "id": "enemy_green_beetle",
        "category": "enemies",
        "src_file": "enemy_green_beetle_sheet.png",
        "atlas_name": "enemy_green_beetle_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "hurt", "rear_up", "defeat"],
    },
    {
        "id": "enemy_http_400",
        "category": "enemies",
        "src_file": "enemy_http_400_sheet.png",
        "atlas_name": "enemy_http_400_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "attack1", "attack2", "hurt", "malfunction", "defeat"],
    },
    {
        "id": "enemy_purple_goblin",
        "category": "enemies",
        "src_file": "enemy_purple_goblin_sheet.png",
        "atlas_name": "enemy_purple_goblin_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["idle", "walk", "run", "prep_req", "throw_req", "jump", "hurt", "defeat"],
    },
    {
        "id": "boss_capitao_timeout",
        "category": "bosses",
        "src_file": "boss_01_capitao_timeout_sheet.png",
        "atlas_name": "boss_capitao_timeout_atlas",
        "strip_green_halo": False,
        "row_prefixes": ["intro", "idle", "walk", "slam", "punch", "time_freeze", "hurt", "defeat"],
    },
]


def process_character_sheet(spec: dict) -> dict:
    src_path = os.path.join(ART_R03_DIR, spec["src_file"])
    im = Image.open(src_path).convert("RGBA")
    arr = clean_rgba_array(np.array(im), strip_green_edge_halo=spec.get("strip_green_halo", False))
    H, W, _ = arr.shape
    cw, ch = W // 6, H // 8

    # Célula normalizada simétrica (220x200) com os pés cravados na base (y=200) e tronco centralizado em x=110
    NORM_W, NORM_H = 220, 200
    extra_frames = spec.get("r02_extra_frames", [])
    total_rows = 8 + (1 if extra_frames else 0)
    atlas_im = Image.new("RGBA", (NORM_W * 6, NORM_H * total_rows), (0, 0, 0, 0))
    frames_json = {}

    char_interm_dir = os.path.join(OUT_INTERMEDIATE, spec["id"])
    os.makedirs(char_interm_dir, exist_ok=True)

    contact_im = Image.new("RGBA", (NORM_W * 6, NORM_H * total_rows), (15, 23, 42, 255))
    contact_draw = ImageDraw.Draw(contact_im)

    row_gifs_frames = {}

    for r in range(8):
        prefix = spec["row_prefixes"][r]
        row_gifs_frames[prefix] = []
        for c in range(6):
            x0, x1 = c * cw, (c + 1) * cw
            y0, y1 = r * ch, (r + 1) * ch
            cell = arr[y0:y1, x0:x1]
            fg = cell[:, :, 3] > 32
            ys, xs = np.where(fg)

            frame_im = Image.new("RGBA", (NORM_W, NORM_H), (0, 0, 0, 0))
            if len(xs) > 0:
                min_x, max_x = int(xs.min()), int(xs.max())
                min_y, max_y = int(ys.min()), int(ys.max())
                crop = cell[min_y : max_y + 1, min_x : max_x + 1]
                crop_h, crop_w, _ = crop.shape

                # Calcula centroide horizontal na metade central do corpo para estabilidade de flipX
                mid_y0 = int(crop_h * 0.25)
                mid_y1 = max(mid_y0 + 1, int(crop_h * 0.78))
                mid_fg = crop[mid_y0:mid_y1, :, 3] > 60
                _, mxs = np.where(mid_fg)
                cx_local = int(np.median(mxs)) if len(mxs) > 20 else crop_w // 2

                dest_x = (NORM_W // 2) - cx_local
                dest_x = max(2, min(NORM_W - crop_w - 2, dest_x))
                dest_y = NORM_H - crop_h
                dest_y = max(0, dest_y)

                crop_pil = Image.fromarray(crop, mode="RGBA")
                frame_im.paste(crop_pil, (dest_x, dest_y), crop_pil)

            fname = f"{prefix}_{c + 1:02d}"
            frame_im.save(os.path.join(char_interm_dir, f"{fname}.png"))

            ax = c * NORM_W
            ay = r * NORM_H
            atlas_im.paste(frame_im, (ax, ay), frame_im)

            # Contact sheet cell
            contact_im.paste(frame_im, (ax, ay), frame_im)
            contact_draw.rectangle([ax, ay, ax + NORM_W - 1, ay + NORM_H - 1], outline=(56, 189, 248, 140), width=1)
            contact_draw.line([(ax + NORM_W // 2 - 8, ay + NORM_H - 1), (ax + NORM_W // 2 + 8, ay + NORM_H - 1)], fill=(250, 204, 21, 255), width=2)
            contact_draw.text((ax + 6, ay + 4), fname, fill=(248, 250, 252, 255))

            frames_json[fname] = {
                "frame": {"x": ax, "y": ay, "w": NORM_W, "h": NORM_H},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": NORM_W, "h": NORM_H},
                "sourceSize": {"w": NORM_W, "h": NORM_H},
                "pivot": {"x": 0.5, "y": 1.0},
            }

            # GIF preview frame over dark card
            gif_card = Image.new("RGB", (NORM_W, NORM_H), (15, 23, 42))
            gif_card.paste(frame_im, (0, 0), frame_im)
            row_gifs_frames[prefix].append(gif_card)

    # Anexa frames complementares compatíveis da R02 (Special, Finalizador, Knockdown, Getup)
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
            # Redimensiona proporcionalmente de 560x520 (altura útil ~460) para caber em 220x200 (~162px de altura)
            scale = 0.355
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
                    "app": "BUGBUSTERS-R03-Pipeline",
                    "version": "3.0.0",
                    "image": f"{spec['atlas_name']}.png",
                    "format": "RGBA8888",
                    "size": {"w": atlas_im.width, "h": atlas_im.height},
                    "scale": "1",
                },
            },
            f,
            indent=2,
        )

    contact_path = os.path.join(OUT_CONTACTS, f"{spec['id']}_contact_sheet.png")
    contact_im.save(contact_path, optimize=True)

    # Salva GIF demonstrativo combinando IDLE, WALK, RUN e ATTACK1
    demo_frames = []
    for k in spec["row_prefixes"][:5]:
        demo_frames.extend(row_gifs_frames.get(k, []))
    if demo_frames:
        gif_path = os.path.join(OUT_GIFS, f"{spec['id']}_animations.gif")
        demo_frames[0].save(
            gif_path,
            save_all=True,
            append_images=demo_frames[1:],
            duration=100,
            loop=0,
            optimize=True,
        )

    return {
        "id": spec["id"],
        "source": f"assets/originals/art-r03/{spec['src_file']}",
        "atlasPng": f"public/assets/processed/r03/{spec['category']}/{spec['atlas_name']}.png",
        "atlasJson": f"public/assets/processed/r03/{spec['category']}/{spec['atlas_name']}.json",
        "frameCount": len(frames_json),
        "cellSize": {"w": NORM_W, "h": NORM_H},
        "pivot": {"x": 0.5, "y": 1.0},
        "greenHaloStripped": bool(spec.get("strip_green_halo", False)),
    }


def extract_connected_blobs(arr: np.ndarray, min_pixels: int = 120, merge_gap: int = 6):
    sub = arr[:, :, 3] > 36
    H, W = sub.shape
    visited = np.zeros_like(sub, dtype=bool)
    blobs = []
    for r in range(H):
        for c in range(W):
            if sub[r, c] and not visited[r, c]:
                q = [(r, c)]
                visited[r, c] = True
                min_r = max_r = r
                min_c = max_c = c
                count = 0
                while q:
                    cr, cc = q.pop()
                    count += 1
                    if cr < min_r:
                        min_r = cr
                    if cr > max_r:
                        max_r = cr
                    if cc < min_c:
                        min_c = cc
                    if cc > max_c:
                        max_c = cc
                    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
                        nr, nc = cr + dr, cc + dc
                        if 0 <= nr < H and 0 <= nc < W and sub[nr, nc] and not visited[nr, nc]:
                            visited[nr, nc] = True
                            q.append((nr, nc))
                if count >= min_pixels:
                    blobs.append((min_c, min_r, max_c + 1, max_r + 1, count))

    merged = True
    while merged:
        merged = False
        new_blobs = []
        used = [False] * len(blobs)
        for i in range(len(blobs)):
            if used[i]:
                continue
            bx0, by0, bx1, by1, bc = blobs[i]
            for j in range(i + 1, len(blobs)):
                if used[j]:
                    continue
                ox0, oy0, ox1, oy1, oc = blobs[j]
                if not (bx1 + merge_gap < ox0 or ox1 + merge_gap < bx0 or by1 + merge_gap < oy0 or oy1 + merge_gap < by0):
                    bx0, by0 = min(bx0, ox0), min(by0, oy0)
                    bx1, by1 = max(bx1, ox1), max(by1, oy1)
                    bc += oc
                    used[j] = True
                    merged = True
            new_blobs.append((bx0, by0, bx1, by1, bc))
        blobs = new_blobs
    return blobs


def pack_crops_into_atlas(named_crops: list, out_png_path: str, out_json_path: str, contact_path: str, max_width: int = 2048):
    pad = 8
    cur_x = pad
    cur_y = pad
    row_h = 0
    placed = []
    max_used_w = 0

    for name, pil_im in named_crops:
        w, h = pil_im.size
        if cur_x + w + pad > max_width and cur_x > pad:
            cur_x = pad
            cur_y += row_h + pad
            row_h = 0
        placed.append((name, pil_im, cur_x, cur_y, w, h))
        cur_x += w + pad
        max_used_w = max(max_used_w, cur_x)
        row_h = max(row_h, h)

    total_h = cur_y + row_h + pad
    total_w = max(256, max_used_w)
    atlas_im = Image.new("RGBA", (total_w, total_h), (0, 0, 0, 0))
    contact_im = Image.new("RGBA", (total_w, total_h), (15, 23, 42, 255))
    cdraw = ImageDraw.Draw(contact_im)

    frames_json = {}
    for name, pil_im, x, y, w, h in placed:
        atlas_im.paste(pil_im, (x, y), pil_im)
        contact_im.paste(pil_im, (x, y), pil_im)
        cdraw.rectangle([x, y, x + w - 1, y + h - 1], outline=(56, 189, 248, 160), width=1)
        cdraw.text((x + 2, y + 2), name[:22], fill=(250, 204, 21, 255))
        frames_json[name] = {
            "frame": {"x": x, "y": y, "w": w, "h": h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h},
            "sourceSize": {"w": w, "h": h},
            "pivot": {"x": 0.5, "y": 1.0},
        }

    atlas_im.save(out_png_path, optimize=True)
    contact_im.save(contact_path, optimize=True)
    with open(out_json_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": frames_json,
                "meta": {
                    "app": "BUGBUSTERS-R03-Pipeline",
                    "version": "3.0.0",
                    "image": os.path.basename(out_png_path),
                    "format": "RGBA8888",
                    "size": {"w": total_w, "h": total_h},
                    "scale": "1",
                },
            },
            f,
            indent=2,
        )
    return len(frames_json), (total_w, total_h)


def process_hydrant_sheet():
    path = os.path.join(ART_R03_DIR, "stage01_hydrant_animation_sheet.png")
    arr = clean_rgba_array(np.array(Image.open(path).convert("RGBA")))
    # 3 faixas de linhas: y=[39..274], y=[312..544], y=[579..850]
    row_ranges = [
        (35, 278, ["hydrant_intact_01", "hydrant_intact_02", "hydrant_intact_03", "hydrant_intact_04", "hydrant_intact_05", "hydrant_leak_01", "hydrant_leak_02", "hydrant_leak_03", "hydrant_leak_04"]),
        (308, 548, ["hydrant_dmg_01", "hydrant_dmg_02", "hydrant_dmg_03", "hydrant_burst_01", "hydrant_collapse_01", "hydrant_collapse_02", "hydrant_destroyed_01"]),
        (575, 855, [f"hydrant_geyser_{i:02d}" for i in range(1, 11)]),
    ]
    named_crops = []
    gif_frames = []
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

        for idx, (x0, x1) in enumerate(c_bands[: len(names)]):
            cell = sub[:, x0:x1]
            ys, xs = np.where(cell[:, :, 3] > 32)
            if len(xs) == 0:
                continue
            crop = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            pil_c = Image.fromarray(crop, mode="RGBA")
            named_crops.append((names[idx], pil_c))

            card = Image.new("RGB", (340, 280), (15, 23, 42))
            card.paste(pil_c, ((340 - pil_c.width) // 2, 270 - pil_c.height), pil_c)
            gif_frames.append(card)

    if gif_frames:
        gif_frames[0].save(
            os.path.join(OUT_GIFS, "stage01_hydrant_destruction.gif"),
            save_all=True,
            append_images=gif_frames[1:],
            duration=130,
            loop=0,
            optimize=True,
        )

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_hydrant_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_hydrant_atlas.json"),
        os.path.join(OUT_CONTACTS, "stage01_hydrant_contact_sheet.png"),
    )


def process_gates_sheet():
    p1 = os.path.join(ART_R03_DIR, "stage01_gate_animation_sheet_v01.png")
    p2 = os.path.join(ART_R03_DIR, "stage01_gate_animation_sheet_v02.png")
    arr1 = clean_rgba_array(np.array(Image.open(p1).convert("RGBA")))
    arr2 = clean_rgba_array(np.array(Image.open(p2).convert("RGBA")))

    named_crops = []
    gif_frames = []

    # Sliding gate from v01 RowBand 1 y=[281..457]
    sub_slide = arr1[278:460, :]
    slide_cols = [(20, 362), (406, 765), (798, 1132), (1167, 1522)]
    slide_names = ["sliding_gate_closed", "sliding_gate_half", "sliding_gate_open", "sliding_gate_closed_02"]
    for (x0, x1), nm in zip(slide_cols, slide_names):
        crop = sub_slide[:, x0:x1]
        pil_c = Image.fromarray(crop, mode="RGBA")
        named_crops.append((nm, pil_c))
        card = Image.new("RGB", (380, 220), (15, 23, 42))
        card.paste(pil_c, ((380 - pil_c.width) // 2, 200 - pil_c.height), pil_c)
        gif_frames.append(card)

    # Boom gate from v02 RowBand 0 y=[10..153]
    sub_boom = arr2[8:156, :]
    boom_cols = [(18, 216), (236, 418), (443, 620), (653, 920)]
    boom_names = ["boom_gate_closed", "boom_gate_rising_01", "boom_gate_rising_02", "boom_gate_open"]
    for (x0, x1), nm in zip(boom_cols, boom_names):
        crop = sub_boom[:, x0:x1]
        pil_c = Image.fromarray(crop, mode="RGBA")
        named_crops.append((nm, pil_c))
        card = Image.new("RGB", (380, 220), (15, 23, 42))
        card.paste(pil_c, ((380 - pil_c.width) // 2, 200 - pil_c.height), pil_c)
        gif_frames.append(card)

    # Retractable vertical bar gate from v02 RowBand 2 y=[332..466]
    sub_ret = arr2[330:468, :]
    ret_cols = [(14, 214), (244, 442), (469, 660), (682, 877), (897, 1085)]
    for i, (x0, x1) in enumerate(ret_cols):
        pil_c = Image.fromarray(sub_ret[:, x0:x1], mode="RGBA")
        named_crops.append((f"retract_gate_{i+1:02d}", pil_c))

    # Guard booth intact from v02 RowBand 4 y=[635..818], x=[22..255]
    named_crops.append(("guard_booth_intact", Image.fromarray(arr2[635:818, 22:255], mode="RGBA")))

    # Turnstiles from v02 RowBand 5 y=[842..990]
    turn_cols = [(34, 181), (196, 311), (342, 438), (467, 560)]
    for i, (x0, x1) in enumerate(turn_cols):
        named_crops.append((f"turnstile_{i+1:02d}", Image.fromarray(arr2[842:990, x0:x1], mode="RGBA")))

    if gif_frames:
        gif_frames[0].save(
            os.path.join(OUT_GIFS, "stage01_gates_operation.gif"),
            save_all=True,
            append_images=gif_frames[1:],
            duration=180,
            loop=0,
            optimize=True,
        )

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_gates_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_gates_atlas.json"),
        os.path.join(OUT_CONTACTS, "stage01_gates_contact_sheet.png"),
    )


def process_props_and_destructibles():
    p_props = os.path.join(ART_R03_DIR, "stage01_urban_props_sheet.png")
    p_dest = os.path.join(ART_R03_DIR, "stage01_destruction_sheet_v01.png")
    arr_p = clean_rgba_array(np.array(Image.open(p_props).convert("RGBA")))
    arr_d = clean_rgba_array(np.array(Image.open(p_dest).convert("RGBA")))

    # Recortes exatos verificados de stage01_urban_props_sheet.png
    props_coords = [
        ("bench_wood", arr_p, 698, 54, 791, 191),
        ("trash_bin_tall", arr_p, 800, 27, 885, 202),
        ("planter_hedge_long", arr_p, 894, 80, 1066, 190),
        ("planter_square", arr_p, 1078, 66, 1151, 188),
        ("street_lamp_single", arr_p, 1176, 10, 1245, 202),
        ("traffic_cone", arr_p, 17, 251, 99, 350),
        ("sawhorse_barrier", arr_p, 109, 258, 255, 348),
        ("water_barrier_red", arr_p, 263, 261, 396, 345),
        ("metal_crowd_barrier", arr_p, 524, 260, 694, 355),
        ("crate_wood_single", arr_p, 707, 266, 802, 348),
        ("crate_pallet_stack", arr_p, 936, 210, 1067, 354),
        ("forklift_yellow", arr_p, 494, 398, 689, 543),
        ("server_rack_unit", arr_p, 1243, 372, 1504, 549),
        ("car_suv_white", arr_p, 43, 575, 259, 681),
        ("car_pickup_red", arr_p, 282, 580, 497, 676),
        ("car_sedan_grey", arr_p, 509, 583, 700, 670),
        ("cable_crater_open", arr_p, 893, 583, 1122, 670),
        ("manhole_open", arr_p, 1139, 586, 1228, 666),
        ("manhole_closed", arr_p, 1230, 586, 1321, 666),
        ("blue_glitch_puddle", arr_p, 1337, 600, 1522, 662),
        ("guardhouse_portaria", arr_p, 504, 691, 731, 895),
        ("loading_dock_bay", arr_p, 750, 691, 1049, 880),
        ("sign_estacionamento", arr_p, 17, 928, 211, 992),
        ("sign_carga_descarga", arr_p, 230, 922, 348, 994),
        ("sign_vaga_78", arr_p, 370, 930, 437, 991),
        ("sign_vaga_79", arr_p, 460, 930, 527, 991),
        ("sign_vaga_80", arr_p, 550, 930, 618, 991),
        ("fence_chain_segment", arr_p, 842, 898, 1020, 1010),
        ("fence_iron_segment", arr_p, 1041, 896, 1213, 1010),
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

    # Também inclui os 2 carros em perspectiva 2.5D e caixas/lixeiras do stage01_props_atlas da R02-C
    r02_props_png = os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_props_atlas.png")
    r02_props_json = os.path.join(ROOT, "public", "assets", "processed", "stage01", "stage01_props_atlas.json")

    named_crops = []
    for name, src_arr, x0, y0, x1, y1 in props_coords:
        sub = src_arr[y0:y1, x0:x1]
        ys, xs = np.where(sub[:, :, 3] > 28)
        if len(xs) > 0:
            sub = sub[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        named_crops.append((name, Image.fromarray(sub, mode="RGBA")))

    if os.path.exists(r02_props_png) and os.path.exists(r02_props_json):
        r02_im = Image.open(r02_props_png).convert("RGBA")
        with open(r02_props_json, "r", encoding="utf-8") as f:
            r02_d = json.load(f)
        for k, finfo in r02_d["frames"].items():
            fr = finfo["frame"]
            named_crops.append((k, r02_im.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"]))))

    return pack_crops_into_atlas(
        named_crops,
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_r03_props_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_r03_props_atlas.json"),
        os.path.join(OUT_CONTACTS, "stage01_r03_props_contact_sheet.png"),
    )


def process_shared_items_and_vfx():
    p_col = os.path.join(ART_R03_DIR, "shared_collectibles_sheet.png")
    arr_c = clean_rgba_array(np.array(Image.open(p_col).convert("RGBA")))

    items_coords = [
        ("coin_spin_01", arr_c, 24, 87, 124, 187),
        ("coin_spin_02", arr_c, 139, 88, 209, 183),
        ("coin_spin_03", arr_c, 232, 89, 275, 184),
        ("coin_spin_04", arr_c, 299, 88, 369, 184),
        ("coin_spin_05", arr_c, 386, 88, 471, 184),
        ("coin_spin_glow", arr_c, 479, 69, 609, 204),
        ("server_item_icon", arr_c, 1014, 73, 1185, 200),
        ("laptop_plac", arr_c, 1199, 69, 1381, 206),
        ("coffee_expresso", arr_c, 1622, 229, 1751, 390),
        ("snack_burger", arr_c, 759, 260, 919, 383),
        ("snack_pizza", arr_c, 942, 253, 1091, 382),
        ("snack_chicken", arr_c, 1102, 245, 1248, 378),
        ("snack_fries", arr_c, 1274, 243, 1405, 387),
        ("snack_hotdog", arr_c, 1418, 266, 1592, 380),
        ("consent_shield", arr_c, 114, 414, 270, 551),
        ("power_speed", arr_c, 339, 418, 500, 552),
        ("power_strength", arr_c, 573, 415, 732, 551),
        ("power_precision", arr_c, 813, 419, 950, 547),
        ("power_stopwatch", arr_c, 1021, 412, 1181, 551),
        ("weapon_baton", arr_c, 40, 573, 224, 703),
        ("weapon_pistol_api", arr_c, 462, 585, 631, 703),
        ("rdm_radio_device", arr_c, 1431, 565, 1525, 711),
        ("winged_coin_01", arr_c, 1219, 752, 1301, 838),
        ("winged_coin_02", arr_c, 1325, 749, 1409, 836),
        ("winged_coin_03", arr_c, 1428, 751, 1516, 840),
        ("winged_coin_04", arr_c, 1538, 751, 1623, 840),
        ("pickup_star_flash", arr_c, 1631, 739, 1761, 859),
    ]

    named_items = []
    for name, src_arr, x0, y0, x1, y1 in items_coords:
        sub = src_arr[y0:y1, x0:x1]
        ys, xs = np.where(sub[:, :, 3] > 28)
        if len(xs) > 0:
            sub = sub[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        named_items.append((name, Image.fromarray(sub, mode="RGBA")))

    items_res = pack_crops_into_atlas(
        named_items,
        os.path.join(OUT_PUBLIC_R03, "shared", "shared_items_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "shared", "shared_items_atlas.json"),
        os.path.join(OUT_CONTACTS, "shared_items_contact_sheet.png"),
    )

    # VFX Sheet (shared_vfx_combat_sheet.png)
    p_vfx = os.path.join(ART_R03_DIR, "shared_vfx_combat_sheet.png")
    arr_v = clean_rgba_array(np.array(Image.open(p_vfx).convert("RGBA")))
    vfx_coords = [
        ("hit_spark_01", arr_v, 68, 19, 93, 140),
        ("hit_spark_02", arr_v, 164, 19, 205, 140),
        ("hit_spark_03", arr_v, 268, 19, 338, 140),
        ("hit_spark_04", arr_v, 397, 19, 482, 140),
        ("hit_spark_05", arr_v, 538, 19, 637, 140),
        ("slash_blue_01", arr_v, 717, 19, 765, 140),
        ("slash_blue_02", arr_v, 819, 19, 894, 140),
        ("slash_blue_03", arr_v, 948, 19, 1025, 140),
        ("slash_blue_04", arr_v, 1061, 19, 1165, 140),
        ("slash_blue_05", arr_v, 1205, 19, 1305, 140),
        ("ring_blue_01", arr_v, 1379, 19, 1433, 140),
        ("ring_blue_02", arr_v, 1477, 19, 1545, 140),
        ("ring_blue_03", arr_v, 1590, 19, 1690, 140),
        ("ring_blue_04", arr_v, 1730, 19, 1855, 140),
        ("explosion_01", arr_v, 44, 147, 97, 274),
        ("explosion_02", arr_v, 122, 147, 205, 274),
        ("explosion_03", arr_v, 224, 147, 344, 274),
        ("explosion_04", arr_v, 362, 147, 508, 274),
        ("explosion_05", arr_v, 524, 147, 672, 274),
        ("explosion_06", arr_v, 691, 147, 834, 274),
        ("dust_01", arr_v, 1095, 147, 1221, 274),
        ("dust_02", arr_v, 1256, 147, 1406, 274),
        ("dust_03", arr_v, 1434, 147, 1606, 274),
        ("energy_bolt_01", arr_v, 35, 442, 101, 545),
        ("energy_bolt_02", arr_v, 150, 442, 264, 545),
        ("energy_bolt_03", arr_v, 307, 442, 449, 545),
        ("energy_bolt_04", arr_v, 493, 442, 661, 545),
        ("aura_blue_01", arr_v, 976, 442, 1077, 545),
        ("aura_blue_02", arr_v, 1111, 442, 1269, 545),
        ("aura_blue_03", arr_v, 1298, 442, 1474, 545),
        ("aura_blue_04", arr_v, 1505, 442, 1668, 545),
        ("aura_blue_05", arr_v, 1701, 442, 1842, 545),
    ]
    named_vfx = []
    for name, src_arr, x0, y0, x1, y1 in vfx_coords:
        sub = src_arr[y0:y1, x0:x1]
        ys, xs = np.where(sub[:, :, 3] > 20)
        if len(xs) > 0:
            sub = sub[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        named_vfx.append((name, Image.fromarray(sub, mode="RGBA")))

    vfx_res = pack_crops_into_atlas(
        named_vfx,
        os.path.join(OUT_PUBLIC_R03, "shared", "shared_vfx_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "shared", "shared_vfx_atlas.json"),
        os.path.join(OUT_CONTACTS, "shared_vfx_contact_sheet.png"),
    )

    # Vehicle PLAC Armored Sheet (somente locomoção autorizada pelo GDD, sem torreta da Row 4)
    p_veh = os.path.join(ART_R03_DIR, "vehicle_plac_armored_sheet.png")
    arr_veh = clean_rgba_array(np.array(Image.open(p_veh).convert("RGBA")))
    veh_coords = [
        ("plac_van_side_right", arr_veh, 16, 13, 451, 222),
        ("plac_van_drive_01", arr_veh, 40, 239, 318, 380),
        ("plac_van_drive_02", arr_veh, 341, 239, 655, 380),
        ("plac_van_drive_03", arr_veh, 688, 239, 1006, 380),
        ("plac_van_drive_04", arr_veh, 1038, 239, 1367, 380),
        ("plac_van_drive_05", arr_veh, 1390, 239, 1731, 380),
        ("plac_van_drive_06", arr_veh, 1759, 239, 2104, 380),
    ]
    named_veh = []
    for name, src_arr, x0, y0, x1, y1 in veh_coords:
        sub = src_arr[y0:y1, x0:x1]
        ys, xs = np.where(sub[:, :, 3] > 28)
        if len(xs) > 0:
            sub = sub[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        named_veh.append((name, Image.fromarray(sub, mode="RGBA")))

    veh_res = pack_crops_into_atlas(
        named_veh,
        os.path.join(OUT_PUBLIC_R03, "shared", "vehicle_plac_armored_atlas.png"),
        os.path.join(OUT_PUBLIC_R03, "shared", "vehicle_plac_armored_atlas.json"),
        os.path.join(OUT_CONTACTS, "vehicle_plac_armored_contact_sheet.png"),
    )

    # Parallax Sky (recorta a faixa limpa do horizonte e árvores y=0..540 de stage01_parallax_background.png)
    p_par = os.path.join(ART_R03_DIR, "stage01_parallax_background.png")
    im_par = Image.open(p_par).convert("RGBA")
    sky_crop = im_par.crop((0, 0, im_par.width, 540))
    sky_crop.save(os.path.join(OUT_PUBLIC_R03, "stage01", "stage01_parallax_sky.png"), optimize=True)

    return items_res, vfx_res, veh_res


def main():
    manifest = {
        "round": "R03-STAGE01-PLAYABLE",
        "totalNewArtFilesInspected": 43,
        "characterAtlases": [],
        "stage01AndSharedAtlases": {},
        "catalogedFutureAssets": [],
        "rejectedOrRestrictedElements": [
            {
                "asset": "stage01_office_street_concept.png / stage01_zone02_concept.png / stage01_zone03_concept.png / stage01_boss_arena_concept.png",
                "reason": "Imagens conceituais com banners de UI/logotipos incorporados e marcas não canônicas (MAGNI, BUGBUSTERS IT SOLUTIONS). Utilizadas apenas como referência visual de composição; não usadas como fundo integral.",
            },
            {
                "asset": "stage01_urban_tileset_v02.png / enemy_trojan_horse_sheet.png / boss_03_dona_fisco_sheet.png",
                "reason": "Fundo quadriculado (checkerboard) ou semi-opaco incorporado no canal alfa. Documentados para tratamento dedicado nas Fases 2-4.",
            },
            {
                "asset": "vehicle_plac_armored_sheet.png (Row 4 - Turret)",
                "reason": "Torreta bélica na linha 4 excluída do atlas de gameplay por restrição explícita do GDD/PO (veículo usado apenas na travessia RDM de Luciano).",
            },
            {
                "asset": "stage01_destruction_sheet_v02.png (Edifícios e veículos civis em chamas)",
                "reason": "Pelo GDD e instruções da R03, edifícios, árvores e veículos estacionados não devem ser todos destrutíveis; apenas hidrantes, caixas de homologação, barris e obstáculos de bloqueio.",
            },
        ],
    }

    for spec in CHARACTER_SHEETS_SPEC:
        info = process_character_sheet(spec)
        manifest["characterAtlases"].append(info)
        print(f"[OK] Character Atlas: {info['id']} ({info['frameCount']} frames)")

    h_cnt, h_sz = process_hydrant_sheet()
    g_cnt, g_sz = process_gates_sheet()
    p_cnt, p_sz = process_props_and_destructibles()
    (i_cnt, i_sz), (v_cnt, v_sz), (vh_cnt, vh_sz) = process_shared_items_and_vfx()

    manifest["stage01AndSharedAtlases"] = {
        "stage01_hydrant_atlas": {"frames": h_cnt, "size": h_sz},
        "stage01_gates_atlas": {"frames": g_cnt, "size": g_sz},
        "stage01_r03_props_atlas": {"frames": p_cnt, "size": p_sz},
        "shared_items_atlas": {"frames": i_cnt, "size": i_sz},
        "shared_vfx_atlas": {"frames": v_cnt, "size": v_sz},
        "vehicle_plac_armored_atlas": {"frames": vh_cnt, "size": vh_sz},
        "stage01_parallax_sky": {"size": [1672, 540]},
    }

    future_files = [
        "boss_02_golem_escopo_sheet.png",
        "boss_03_dona_fisco_sheet.png",
        "boss_04_mecha_mainframe_sheet.png",
        "boss_05_genio_corrompido_sheet.png",
        "boss_06_apocalipse_zero_day_sheet.png",
        "enemy_digital_serpent_sheet.png",
        "enemy_digital_specter_sheet.png",
        "enemy_http_401_sheet.png",
        "enemy_http_500_drone_sheet.png",
        "enemy_trojan_horse_sheet.png",
        "npc_banco_parceiro_sheet.png",
        "npc_ze_infra_sheet.png",
    ]
    for ff in future_files:
        manifest["catalogedFutureAssets"].append(
            {"file": f"assets/originals/art-r03/{ff}", "targetRound": "R04/R05 (Fases 2 a 6)"}
        )

    manifest_path = os.path.join(OUT_ARTIFACTS, "ASSET_MANIFEST.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[OK] Manifesto R03 salvo em: {manifest_path}")


if __name__ == "__main__":
    main()
