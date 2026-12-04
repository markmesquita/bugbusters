#!/usr/bin/env python3
"""
R05-C2 — integra o complemento artístico da Fase 2.

Não altera os PNGs originais e não reconstrói o mapa.
Troca os atlas provisórios de Null Pointer e Vírus de Memória,
gera a camada distante e o atlas de foreground, e só acrescenta
camadas no JSON já existente.
"""

from __future__ import annotations

import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "assets", "originals", "art-r05-stage02")
OUT_STAGE = os.path.join(ROOT, "public", "assets", "processed", "r05", "stage02")
OUT_ENEMY = os.path.join(ROOT, "public", "assets", "processed", "r05", "enemies")
OUT_MAP = os.path.join(ROOT, "public", "assets", "maps", "stage02_map.json")
ART_OUT = os.path.join(ROOT, "artifacts", "R05-STAGE02-C2-ART-INTEGRATION")

# Altura visível desejada no atlas, em pixels nativos (o scale do runtime não muda).
NULL_BODY_H = 132
VIRUS_BODY_H = 118


def key_rgb(im: Image.Image) -> np.ndarray:
    rgb = np.array(im.convert("RGB"))
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    bg = (mn > 226) & ((mx - mn) < 26)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    rgba = np.dstack([rgb, alpha])
    # Halo claro grudado no fundo, sem comer o glitch magenta.
    trans = alpha == 0
    dil = trans.copy()
    dil[1:] |= trans[:-1]
    dil[:-1] |= trans[1:]
    dil[:, 1:] |= trans[:, :-1]
    dil[:, :-1] |= trans[:, 1:]
    edge = dil & (rgba[:, :, 3] > 0)
    chroma = mx.astype(np.int16) - mn.astype(np.int16)
    halo = edge & (mn > 200) & (chroma < 40)
    rgba[halo, 3] = 0
    return rgba


def row_frames(rgba: np.ndarray, expected: list[int]) -> list[list[tuple[int, int, int, int]]]:
    content = rgba[:, :, 3] > 16
    proj = content.sum(axis=1)
    on = proj > 12
    rows = []
    start = None
    for i, v in enumerate(on):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if i - start >= 36:
                rows.append((start, i - 1))
            start = None
    if start is not None and len(on) - start >= 36:
        rows.append((start, len(on) - 1))
    merged = []
    for s, e in rows:
        if merged and s - merged[-1][1] < 16:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))
    if len(merged) != len(expected):
        raise SystemExit(f"Linhas {len(merged)} diferentes do esperado {expected}")
    out = []
    for (s, e), count in zip(merged, expected):
        sub = content[s : e + 1]
        cproj = sub.sum(axis=0)
        con = cproj > 6
        cols = []
        cs = None
        for i, v in enumerate(con):
            if v and cs is None:
                cs = i
            elif not v and cs is not None:
                if i - cs >= 4:
                    cols.append((cs, i - 1))
                cs = None
        if cs is not None and len(con) - cs >= 4:
            cols.append((cs, len(con) - 1))
        groups = [[a, b] for a, b in cols]
        while len(groups) > count:
            gaps = [(groups[i + 1][0] - groups[i][1], i) for i in range(len(groups) - 1)]
            _, i = min(gaps)
            groups[i][1] = groups[i + 1][1]
            del groups[i + 1]
        if len(groups) != count:
            raise SystemExit(f"Quadros na linha y={s}: {len(groups)} != {count}")
        out.append([(a, s, b, e) for a, b in groups])
    return out


def pack_character(src: str, rows: list[tuple[str, int]], body_h: int, out_png: str, out_json: str) -> dict:
    rgba = key_rgb(Image.open(src))
    bands = row_frames(rgba, [n for _, n in rows])
    crops = []
    max_w = 0
    max_h = 0
    ref_h = None
    for (name, _), frames in zip(rows, bands):
        for i, (x0, y0, x1, y1) in enumerate(frames):
            cell = rgba[y0 : y1 + 1, x0 : x1 + 1]
            ys, xs = np.where(cell[:, :, 3] > 16)
            if len(xs) == 0:
                continue
            crop = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
            if name == "idle" and ref_h is None:
                ref_h = crop.shape[0]
            gap_below = (y1 - y0) - ys.max()
            crops.append((name, i, crop, gap_below))
            max_w = max(max_w, crop.shape[1])
            max_h = max(max_h, crop.shape[0] + gap_below)
    if not ref_h:
        raise SystemExit(f"Sem quadro idle em {src}")
    scale = body_h / ref_h
    canvas_w = int(max_w * scale) + 24
    canvas_h = int(max_h * scale) + 16
    names = []
    placed = []
    for name, i, crop, gap_below in crops:
        ch, cw, _ = crop.shape
        sw, sh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
        sprite = Image.fromarray(crop, "RGBA").resize((sw, sh), Image.Resampling.NEAREST)
        frame = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        arr = np.array(sprite)
        mid0, mid1 = int(sh * 0.3), max(int(sh * 0.3) + 1, int(sh * 0.7))
        _my, mx = np.where(arr[mid0:mid1, :, 3] > 40)
        cx = int(np.median(mx)) if len(mx) > 8 else sw // 2
        dx = int(np.clip(canvas_w // 2 - cx, 0, canvas_w - sw))
        dy = int(np.clip(canvas_h - sh - gap_below * scale - 2, 0, canvas_h - sh))
        frame.paste(sprite, (dx, dy), sprite)
        fname = f"{name}_{i + 1:02d}"
        names.append(fname)
        placed.append(frame)
    cols = 6
    grid_rows = int(np.ceil(len(placed) / cols))
    atlas = Image.new("RGBA", (cols * canvas_w, grid_rows * canvas_h), (0, 0, 0, 0))
    meta = {}
    for idx, (fname, frame) in enumerate(zip(names, placed)):
        c, r = idx % cols, idx // cols
        px, py = c * canvas_w, r * canvas_h
        atlas.paste(frame, (px, py), frame)
        meta[fname] = {
            "frame": {"x": px, "y": py, "w": canvas_w, "h": canvas_h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": canvas_w, "h": canvas_h},
            "sourceSize": {"w": canvas_w, "h": canvas_h},
            "pivot": {"x": 0.5, "y": 1.0},
        }
    atlas.save(out_png, optimize=True)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frames": meta,
                "meta": {
                    "app": "bugbusters-r05-c2",
                    "image": os.path.basename(out_png),
                    "size": {"w": atlas.width, "h": atlas.height},
                    "scale": "1",
                    "pivot": "feet",
                    "uniformScale": round(scale, 4),
                },
            },
            f,
            indent=2,
        )
    opaque = np.array(atlas)[:, :, 3]
    return {
        "file": os.path.basename(out_png),
        "frames": {name: sum(1 for n in names if n.startswith(name + "_")) for name, _ in rows},
        "canvas": [canvas_w, canvas_h],
        "uniformScale": round(scale, 4),
        "opaqueFraction": round(float((opaque > 16).mean()), 4),
        "fullyTransparent": bool((opaque == 0).all()),
    }


def components(rgba: np.ndarray, min_area: int = 400):
    mask = rgba[:, :, 3] > 24
    h, w = mask.shape
    seen = np.zeros(mask.shape, dtype=bool)
    found = []
    ys, xs = np.where(mask)
    from collections import deque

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
            minx = min(minx, cx)
            maxx = max(maxx, cx)
            miny = min(miny, cy)
            maxy = max(maxy, cy)
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if area >= min_area:
            found.append((minx, miny, maxx, maxy, area))
    found.sort(key=lambda c: (c[1] // 40, c[0]))
    return found


def punch_glass(crop: np.ndarray):
    """Abre o vidro só no pôr do sol pintado. Colunas, divisórias claras e vasos ficam opacos."""
    h, w = crop.shape[:2]
    if w < 190 or h < 170:
        return crop, None
    r, g, b, a = [crop[:, :, i] for i in range(4)]
    sunset = (
        (a > 0)
        & (g < 145)
        & (r > 70)
        & (b > 55)
        & ((r.astype(np.int16) > g.astype(np.int16) + 8) | (b.astype(np.int16) > g.astype(np.int16) + 12))
    )
    if sunset.mean() < 0.2 or sunset.mean() > 0.75:
        return crop, None
    out = crop.copy()
    out[sunset, 3] = 0
    ys, xs = np.where(sunset)
    return out, {
        "x": int(xs.min()),
        "y": int(ys.min()),
        "w": int(xs.max() - xs.min() + 1),
        "h": int(ys.max() - ys.min() + 1),
    }


def classify_module(crop: np.ndarray, hole) -> str:
    h, w = crop.shape[:2]
    a = crop[:, :, 3] > 16
    if not np.any(a):
        return "skip"
    r, g, b = crop[:, :, 0], crop[:, :, 1], crop[:, :, 2]
    green = a & (g.astype(np.int16) > r.astype(np.int16) + 12) & (g > 70)
    green_frac = float(green.sum() / max(1, a.sum()))
    if hole and w >= 190 and h >= 170 and green_frac < 0.12:
        return "window"
    if h > 250 and w < 180:
        return "skip"
    if green_frac > 0.22 and h < 190 and w < 200:
        return "plant"
    warm = a & (r > 170) & (g > 110) & (g.astype(np.int16) > b.astype(np.int16) + 15)
    warm_frac = float(warm.sum() / max(1, a.sum()))
    if warm_frac > 0.06 and h < 140 and w < 280 and green_frac < 0.08:
        return "lamp"
    return "skip"


def process_foreground(rgba: np.ndarray) -> tuple[dict, dict, dict]:
    boxes = components(rgba, 350)
    frames = {}
    glass = {}
    kinds = {}
    for i, (x0, y0, x1, y1, _area) in enumerate(boxes):
        crop = rgba[y0 : y1 + 1, x0 : x1 + 1].copy()
        # Índices conferidos na folha: 4–7 luminárias, 8–10 janelas do horizonte, 18/19/23 vasos.
        forced = {4: "lamp", 5: "lamp", 6: "lamp", 7: "lamp", 8: "window", 9: "window", 10: "window", 18: "plant", 19: "plant", 23: "plant"}
        kind = forced.get(i, "skip")
        punched, hole = punch_glass(crop) if kind == "window" else (crop, None)
        name = f"{kind}_{i:02d}" if kind != "skip" else f"fg_{i:02d}"
        if kind == "window" and hole:
            glass[name] = hole
            crop = punched
        frames[name] = Image.fromarray(crop, "RGBA")
        kinds[name] = kind
    return frames, glass, kinds


def pack_named(frames: dict, atlas_path: str, json_path: str):
    items = list(frames.items())
    pad = 2
    x = pad
    y = pad
    row_h = 0
    max_w = 2048
    placed = []
    for name, im in items:
        if x + im.width + pad > max_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placed.append((name, im, x, y))
        row_h = max(row_h, im.height)
        x += im.width + pad
    atlas_w = max_w
    atlas_h = y + row_h + pad
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    meta = {}
    for name, im, px, py in placed:
        atlas.paste(im, (px, py), im)
        meta[name] = {
            "frame": {"x": px, "y": py, "w": im.width, "h": im.height},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": im.width, "h": im.height},
            "sourceSize": {"w": im.width, "h": im.height},
            "pivot": {"x": 0.5, "y": 1.0},
        }
    atlas.save(atlas_path, optimize=True)
    payload = {
        "frames": meta,
        "meta": {
            "app": "bugbusters-r05-c2",
            "image": os.path.basename(atlas_path),
            "size": {"w": atlas_w, "h": atlas_h},
            "scale": "1",
        },
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    return meta


def process_parallax():
    im = Image.open(os.path.join(ART, "stage02_parallax_far.png")).convert("RGB")
    arr = np.array(im)
    lum = arr.mean(axis=(1, 2))
    # Corta o bloco roxo liso de baixo. O sol e o skyline ficam no recorte.
    cut = int(np.argmax(lum < 96))
    if cut < 400:
        cut = 620
    crop = im.crop((0, 0, im.width, cut))
    os.makedirs(OUT_STAGE, exist_ok=True)
    dest = os.path.join(OUT_STAGE, "stage02_parallax_far.png")
    crop.save(dest, optimize=True)
    # Espelho horizontal para o vidro não encontrar o sol colado nos prédios da esquerda.
    flip = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    loop = Image.new("RGB", (crop.width * 2, crop.height))
    loop.paste(crop, (0, 0))
    loop.paste(flip, (crop.width, 0))
    loop_path = os.path.join(OUT_STAGE, "stage02_parallax_far_loop.png")
    loop.save(loop_path, optimize=True)
    return {"cropHeight": cut, "width": crop.width, "loopWidth": loop.width}


def patch_map(fg_meta: dict, glass: dict, kinds: dict):
    with open(OUT_MAP, encoding="utf-8") as f:
        data = json.load(f)
    layers = data["layers"]
    parallax = layers.setdefault("parallax", [])
    parallax = [p for p in parallax if p.get("id") != "skyline_far"]
    parallax.append(
        {
            "id": "skyline_far",
            "textureKey": "stage02_parallax_far",
            "x": 0,
            "y": 8,
            "width": 3000,
            "height": 250,
            "scrollFactorX": 0.28,
            "depth": -96,
            "repeat": False,
        }
    )
    layers["parallax"] = parallax

    windows = sorted(name for name, kind in kinds.items() if kind == "window")
    lamps = sorted(name for name, kind in kinds.items() if kind == "lamp")
    plants = sorted(name for name, kind in kinds.items() if kind == "plant")

    foreground = []
    if windows:
        xs = [420, 1100, 1750, 2600, 3300, 4550, 5300, 5900]
        for i, x in enumerate(xs):
            frame = windows[i % len(windows)]
            fr = fg_meta[frame]["frame"]
            scale = round(150 / fr["h"], 3)
            hole = glass.get(frame)
            entry = {
                "id": f"opening_{i:02d}",
                "atlasKey": "stage02_foreground_atlas",
                "frame": frame,
                "x": x,
                "y": 468,
                "scale": scale,
                "depth": 502,
                "scrollFactorX": 1,
                "alpha": 1,
            }
            if hole:
                entry["glass"] = {
                    "textureKey": "stage02_parallax_far_loop",
                    "x": hole["x"],
                    "y": hole["y"],
                    "w": hole["w"],
                    "h": hole["h"],
                    "scrollFactorX": 0.28,
                }
            foreground.append(entry)
    if lamps:
        for i, x in enumerate(range(280, 6200, 720)):
            frame = lamps[i % len(lamps)]
            fr = fg_meta[frame]["frame"]
            foreground.append(
                {
                    "id": f"lamp_{i:02d}",
                    "atlasKey": "stage02_foreground_atlas",
                    "frame": frame,
                    "x": x,
                    "y": 118,
                    "scale": round(52 / fr["h"], 3),
                    "depth": 80,
                    "scrollFactorX": 1,
                    "alpha": 1,
                }
            )
    if plants:
        for i, x in enumerate([360, 980, 1680, 2480, 3080, 3920, 5050, 5750]):
            frame = plants[i % len(plants)]
            fr = fg_meta[frame]["frame"]
            foreground.append(
                {
                    "id": f"plant_{i:02d}",
                    "atlasKey": "stage02_foreground_atlas",
                    "frame": frame,
                    "x": x,
                    "y": 498,
                    "scale": round(92 / max(fr["h"], 1), 3),
                    "depth": 498,
                    "scrollFactorX": 1,
                    "alpha": 1,
                }
            )
    layers["foreground"] = foreground
    data["pendingArt"] = [
        {
            "slot": "enemy_null_pointer_atlas",
            "status": "integrated_r05_c2",
            "source": "assets/originals/art-r05-stage02/enemy_NullPointer_hound_sheet.png",
        },
        {
            "slot": "enemy_memory_virus_atlas",
            "status": "integrated_r05_c2",
            "source": "assets/originals/art-r05-stage02/enemy_memory_virus_sheet.png",
        },
        {
            "slot": "parallax",
            "status": "integrated_r05_c2",
            "source": "assets/originals/art-r05-stage02/stage02_parallax_far.png",
            "scrollFactorX": 0.28,
        },
    ]
    with open(OUT_MAP, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    return {"windows": windows, "lamps": lamps, "plants": plants, "placed": len(foreground)}


def main():
    os.makedirs(OUT_STAGE, exist_ok=True)
    os.makedirs(OUT_ENEMY, exist_ok=True)
    os.makedirs(ART_OUT, exist_ok=True)
    report = {}
    report["nullPointer"] = pack_character(
        os.path.join(ART, "enemy_NullPointer_hound_sheet.png"),
        [("idle", 6), ("walk", 6), ("run", 6), ("attack1", 6), ("hurt", 4), ("defeat", 6)],
        NULL_BODY_H,
        os.path.join(OUT_ENEMY, "enemy_null_pointer_atlas.png"),
        os.path.join(OUT_ENEMY, "enemy_null_pointer_atlas.json"),
    )
    report["memoryVirus"] = pack_character(
        os.path.join(ART, "enemy_memory_virus_sheet.png"),
        [("idle", 3), ("walk", 6), ("run", 6), ("attack1", 6), ("hurt", 4), ("defeat", 6)],
        VIRUS_BODY_H,
        os.path.join(OUT_ENEMY, "enemy_memory_virus_atlas.png"),
        os.path.join(OUT_ENEMY, "enemy_memory_virus_atlas.json"),
    )
    report["parallax"] = process_parallax()
    fg_rgba = key_rgb(Image.open(os.path.join(ART, "stage02_foreground_sheet.png")))
    frames, glass, kinds = process_foreground(fg_rgba)
    meta = pack_named(
        frames,
        os.path.join(OUT_STAGE, "stage02_foreground_atlas.png"),
        os.path.join(OUT_STAGE, "stage02_foreground_atlas.json"),
    )
    report["foregroundFrames"] = {
        name: {"w": m["frame"]["w"], "h": m["frame"]["h"], "glass": name in glass} for name, m in meta.items()
    }
    report["kinds"] = kinds
    report["placement"] = patch_map(meta, glass, kinds)
    with open(os.path.join(ART_OUT, "pipeline_report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    print(json.dumps(report["nullPointer"]["frames"]))
    print(json.dumps(report["memoryVirus"]["frames"]))
    print("fg", len(meta), "glass", list(glass))
    print("placed", report["placement"])


if __name__ == "__main__":
    main()
