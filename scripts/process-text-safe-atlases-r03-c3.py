#!/usr/bin/env python3
"""
R03-C3 — Atlas "text-safe" para sprites voltados à ESQUERDA.

Problema: parte do texto (emblema "JS" do Róberio, "JAVA", "<JSON>", "</>" do notebook do Carlos,
dígitos "400" do inimigo HTTP 400 e as etiquetas "REQ" do Goblin) está PINTADA dentro dos frames do atlas.
Quando a entidade vira para a esquerda, o runtime usava `sprite.setFlipX(true)` e o texto aparecia espelhado.

Solução (não destrutiva): para cada atlas com texto embutido é gerado um atlas irmão `<atlasKey>__left`
com o MESMO layout/JSON do original, onde cada frame é o espelho horizontal do original (idêntico ao que
`flipX` produz dentro do retângulo do frame), mas com as regiões de texto substituídas pelos pixels
ORIGINAIS (não espelhados) recolocados na posição espelhada. Assim o sprite continua virando para a
esquerda, e o texto continua legível.

- Originais em public/assets/processed/r03/** NÃO são modificados.
- Saídas: public/assets/processed/r03_c3/text_safe/<atlasKey>__left.png
          public/assets/processed/r03_c3/text_safe/text_regions.json (auditoria: frame -> retângulos)
          artifacts/R03-C3-STAGE01-BREAKABLES-UI-FIX/text_regions_debug/*.png (contact sheets com as caixas)

Uso: /tmp/r03c3/venv/bin/python scripts/process-text-safe-atlases-r03-c3.py
"""
import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public", "assets", "processed", "r03")
OUT = os.path.join(ROOT, "public", "assets", "processed", "r03_c3", "text_safe")
DBG = os.environ.get(
    "TEXT_SAFE_DEBUG_DIR",
    os.path.join(ROOT, "artifacts", "R03-C3-STAGE01-BREAKABLES-UI-FIX", "text_regions_debug"),
)
os.makedirs(OUT, exist_ok=True)
os.makedirs(DBG, exist_ok=True)

ATLASES = {
    "hero_roberio_r03_atlas": "heroes/hero_roberio_r03_atlas",
    "hero_carlos_r03_atlas": "heroes/hero_carlos_r03_atlas",
    "hero_mark_r03_atlas": "heroes/hero_mark_r03_atlas",
    "enemy_http_400_atlas": "enemies/enemy_http_400_atlas",
    "enemy_purple_goblin_atlas": "enemies/enemy_purple_goblin_atlas",
}


def components(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    out = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not seen[y, x]:
                q = deque([(y, x)])
                seen[y, x] = True
                n = 0
                x0 = x1 = x
                y0 = y1 = y
                while q:
                    cy, cx = q.popleft()
                    n += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                                seen[ny, nx] = True
                                q.append((ny, nx))
                out.append([n, x0, y0, x1, y1])
    return out


def merge_boxes(boxes, gap):
    """Une caixas [x0,y0,x1,y1] que se tocam/estão a <= gap px."""
    boxes = [list(b) for b in boxes]
    changed = True
    while changed:
        changed = False
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b = boxes[i], boxes[j]
                if a[0] - gap <= b[2] and b[0] - gap <= a[2] and a[1] - gap <= b[3] and b[1] - gap <= a[3]:
                    boxes[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]
                    boxes.pop(j)
                    changed = True
                    break
            if changed:
                break
    return boxes


def to_rects(boxes, margin, fw, fh):
    """[x0,y0,x1,y1] inclusivo -> [x,y,w,h] com margem, recortado ao frame."""
    rects = []
    for x0, y0, x1, y1 in boxes:
        x0 = max(0, x0 - margin)
        y0 = max(0, y0 - margin)
        x1 = min(fw - 1, x1 + margin)
        y1 = min(fh - 1, y1 + margin)
        rects.append([x0, y0, x1 - x0 + 1, y1 - y0 + 1])
    return rects


# --------------------------------------------------------------------------------------
# Regras de detecção por atlas
# --------------------------------------------------------------------------------------

def rule_roberio(name, px):
    r, g, b, a = [px[..., i].astype(int) for i in range(4)]
    fh, fw = a.shape
    yellow = (a > 200) & (r > 215) & (g > 170) & (b < 90)
    boxes = [[c[1], c[2], c[3], c[4]] for c in components(yellow) if c[0] >= 25]
    rects = []
    if name == "attack_slam_java_03":
        # Emblema do peito (somente caixas acima da explosão) + palavra JAVA (manual)
        badge = [bx for bx in boxes if bx[2] < 150 and bx[3] < 150]
        rects += to_rects(merge_boxes(badge, 4), 3, fw, fh)
        rects.append([118, 186, 80, 30])  # "JAVA"
        return rects
    boxes = [bx for bx in boxes if (bx[2] - bx[0]) < 40 and (bx[3] - bx[1]) < 40]
    return to_rects(merge_boxes(boxes, 4), 3, fw, fh)


def rule_carlos(name, px):
    # Glifo "</>" (ciano) do notebook nos frames de vitória.
    rois = {
        "victory_04": [140, 112, 36, 30],
        "victory_05": [146, 50, 30, 26],
        "victory_06": [142, 48, 30, 26],
    }
    if name not in rois:
        return []
    x, y, w, h = rois[name]
    r, g, b, a = [px[y:y + h, x:x + w, i].astype(int) for i in range(4)]
    cyan = (a > 200) & (g > 150) & (b > 210) & (r < 120)
    ys, xs = np.nonzero(cyan)
    if len(xs) < 6:
        return []
    fh, fw = px.shape[:2]
    return to_rects([[int(x + xs.min()), int(y + ys.min()), int(x + xs.max()), int(y + ys.max())]], 3, fw, fh)


def is_cyan(px):
    """Pixels de efeito ciano/azul-claro (texto <JSON>, chevrons </> e partículas)."""
    r, g, b, a = [px[..., i].astype(int) for i in range(4)]
    return (a > 0) & ((b - r) > 40) & ((g - r) > 30)


# Frames cujo texto é restaurado por MÁSCARA (só os pixels do efeito), não pelo retângulo inteiro:
# o efeito <JSON> do Mark sobrepõe os dedos da mão, que não podem ser copiados sem espelhar.
MASKED_FRAMES = {("hero_mark_r03_atlas", "attack_json_burst_03")}
MARK_TEXT_MIN_X = 196  # à esquerda disso ficam a mão e o pulso (não são texto)


def rule_mark(name, px):
    if name == "attack_json_burst_03":
        # R04.04: efeito completo "</>" + "<JSON>" + "</>" (+ partículas), restaurado a partir da folha original.
        cy = is_cyan(px)
        cy[:, :MARK_TEXT_MIN_X] = False
        ys, xs = np.nonzero(cy)
        if len(xs) < 20:
            return []
        fh, fw = px.shape[:2]
        return to_rects([[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]], 3, fw, fh)
    return []


def rule_http400(name, px):
    r, g, b, a = [px[..., i].astype(int) for i in range(4)]
    fh, fw = a.shape
    red = (a > 200) & (r > 170) & (g < 110) & (b < 110)
    boxes = [[c[1], c[2], c[3], c[4]] for c in components(red) if c[0] >= 6]
    # ignora a esfera vermelha da antena (topo do frame) e ruídos fora da tela
    boxes = [bx for bx in boxes if bx[1] >= 48]
    boxes = merge_boxes(boxes, 5)
    boxes = [bx for bx in boxes if (bx[2] - bx[0]) >= 8 and (bx[3] - bx[1]) >= 5 and (bx[2] - bx[0]) < 60]
    if not boxes:
        return []
    # Somente o maior conjunto = dígitos do display (descarta peças vermelhas/ferrugem do corpo).
    boxes = [max(boxes, key=lambda b: (b[2] - b[0] + 1) * (b[3] - b[1] + 1))]
    return to_rects(boxes, 4, fw, fh)


def rule_goblin(name, px):
    # Etiquetas "REQ" (azul/magenta) desenhadas à direita da mão nos frames de arremesso (retângulos validados em zoom 3x).
    manual = {
        "throw_req_03": [[174, 135, 48, 36]],
        "throw_req_04": [[181, 140, 48, 29], [180, 168, 44, 32]],
        "throw_req_05": [[174, 138, 48, 33], [175, 168, 45, 34]],
        "throw_req_06": [[187, 137, 43, 34]],
    }
    return manual.get(name, [])


RULES = {
    "hero_roberio_r03_atlas": rule_roberio,
    "hero_carlos_r03_atlas": rule_carlos,
    "hero_mark_r03_atlas": rule_mark,
    "enemy_http_400_atlas": rule_http400,
    "enemy_purple_goblin_atlas": rule_goblin,
}


def build_left_frame(orig_rgba, rects, masked=False):
    """Espelho horizontal do frame + texto original (não espelhado) recolocado na posição espelhada.

    masked=True: apaga os pixels de efeito (ciano) espelhados dentro do retângulo de destino e copia
    somente os pixels de efeito originais (preserva a mão/corpo espelhados por baixo)."""
    fh, fw = orig_rgba.shape[:2]
    left = orig_rgba[:, ::-1].copy()
    for x, y, w, h in rects:
        mx = fw - x - w
        if masked:
            dst = left[y:y + h, mx:mx + w]
            dst[is_cyan(dst)] = 0
            src = orig_rgba[y:y + h, x:x + w]
            m = is_cyan(src)
            dst[m] = src[m]
        else:
            left[y:y + h, mx:mx + w] = orig_rgba[y:y + h, x:x + w]
    return left


def main():
    report = {}
    for key, rel in ATLASES.items():
        meta = json.load(open(os.path.join(SRC, rel + ".json")))
        atlas = np.array(Image.open(os.path.join(SRC, rel + ".png")).convert("RGBA"))
        out = np.zeros_like(atlas)
        regions = {}
        debug_tiles = []
        for name, info in meta["frames"].items():
            f = info["frame"]
            assert not info.get("rotated"), "atlas rotacionado não suportado"
            px = atlas[f["y"]:f["y"] + f["h"], f["x"]:f["x"] + f["w"]]
            rects = RULES[key](name, px)
            out[f["y"]:f["y"] + f["h"], f["x"]:f["x"] + f["w"]] = build_left_frame(
                px, rects, masked=(key, name) in MASKED_FRAMES
            )
            if rects:
                regions[name] = rects
                tile = Image.fromarray(px).convert("RGBA")
                bg = Image.new("RGBA", tile.size, (70, 70, 80, 255))
                bg.alpha_composite(tile)
                dr = ImageDraw.Draw(bg)
                for x, y, w, h in rects:
                    dr.rectangle([x, y, x + w - 1, y + h - 1], outline=(0, 255, 0, 255))
                lt = Image.fromarray(out[f["y"]:f["y"] + f["h"], f["x"]:f["x"] + f["w"]]).convert("RGBA")
                bg2 = Image.new("RGBA", lt.size, (70, 70, 80, 255))
                bg2.alpha_composite(lt)
                pair = Image.new("RGBA", (bg.width * 2, bg.height))
                pair.paste(bg, (0, 0))
                pair.paste(bg2, (bg.width, 0))
                debug_tiles.append((name, pair))
        Image.fromarray(out).save(os.path.join(OUT, f"{key}__left.png"), optimize=True)
        report[key] = {"framesWithText": len(regions), "totalFrames": len(meta["frames"]), "regions": regions}
        print(f"{key}: {len(regions)}/{len(meta['frames'])} frames com texto embutido")

        # contact sheet de auditoria: [original+caixas | left-safe]
        if debug_tiles:
            cols = 3
            tw, th = debug_tiles[0][1].size
            rows = (len(debug_tiles) + cols - 1) // cols
            sheet = Image.new("RGBA", (tw * cols, th * rows), (30, 30, 36, 255))
            for i, (n, t) in enumerate(debug_tiles):
                sheet.paste(t, ((i % cols) * tw, (i // cols) * th))
                ImageDraw.Draw(sheet).text(((i % cols) * tw + 4, (i // cols) * th + 4), n, fill=(255, 255, 0, 255))
            if sheet.height > 4400:
                half = rows // 2 * th
                sheet.crop((0, 0, sheet.width, half)).save(os.path.join(DBG, f"{key}_a.png"))
                sheet.crop((0, half, sheet.width, sheet.height)).save(os.path.join(DBG, f"{key}_b.png"))
            else:
                sheet.save(os.path.join(DBG, f"{key}.png"))

    with open(os.path.join(OUT, "text_regions.json"), "w", encoding="utf-8") as fp:
        json.dump(report, fp, indent=2, ensure_ascii=False)
    print("OK ->", OUT)


if __name__ == "__main__":
    main()
