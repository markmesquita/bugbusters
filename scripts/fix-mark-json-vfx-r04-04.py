#!/usr/bin/env python3
"""
R04.04 — Correção do efeito textual <JSON> do Mark (frame `attack_json_burst_03`).

DIAGNÓSTICO (reproduzível com --diagnose):
  * O PNG original (assets/originals/mark_sheet.png.jpeg) contém o efeito COMPLETO ("<JSON>", chevrons "</>"
    e partículas): o bbox do frame na folha é 480x460 px e o recorte NÃO toca a borda da célula (x_splits).
  * O truncamento foi introduzido na normalização da R02 (process-heroes-r02.py): o recorte é colado numa
    célula simétrica de 560 px com o eixo do tronco no centro; como o efeito está à frente do herói, a borda
    direita do recorte cai em u = 143 + 480 = 623 > 560 e é CORTADA pela célula. A R03-C1
    (process-assets-r03-c1.py) reaproveitou esse frame já truncado (extras R02) e o reduziu por 0,35.
  * Efeito colateral do mesmo problema: o frame recebia, na borda esquerda, um resíduo vertical escuro do pé
    do frame vizinho (attack_kick_02) que "vazava" da célula anterior. Ele some neste recorte limpo.

CORREÇÃO (cirúrgica, determinística, idempotente):
  * Reaplica EXATAMENTE a geometria da R02/R03 (âncora do tronco, base nos pés, escala 0,35 = 161/460,
    filtro LANCZOS) sobre uma tela mais larga (640x460), preservando bit a bit o corpo e o pivô.
  * O frame passa a ter 272x220 (eixo no centro, x=136) para o efeito não encostar nas bordas
    (margem direita = 13 px, esquerda = 86 px), e é movido para a célula livre x=960,y=1760 do atlas (colunas 4-5 da última linha).
  * Nenhum outro frame do atlas é alterado. Os PNGs originais de referência não são tocados.

Saídas:
  public/assets/processed/r03/heroes/hero_mark_r03_atlas.png / .json   (somente este frame)
  artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/mark_json_vfx_fix.json  (métricas e validações)

Uso: /tmp/r03c3/venv/bin/python scripts/fix-mark-json-vfx-r04-04.py [--diagnose]
Depois: /tmp/r03c3/venv/bin/python scripts/process-text-safe-atlases-r03-c3.py   (regenera o atlas __left)
"""
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGINAL = os.path.join(ROOT, "assets", "originals", "mark_sheet.png.jpeg")
ATLAS_DIR = os.path.join(ROOT, "public", "assets", "processed", "r03", "heroes")
ATLAS_PNG = os.path.join(ATLAS_DIR, "hero_mark_r03_atlas.png")
ATLAS_JSON = os.path.join(ATLAS_DIR, "hero_mark_r03_atlas.json")
REPORT = os.path.join(ROOT, "artifacts", "R04.04-CHARACTER-SELECT-AND-POLISH", "mark_json_vfx_fix.json")

FRAME = "attack_json_burst_03"
FRAME_INDEX_IN_SHEET = 6          # 4x4: linha 1, coluna 2 (ver frames_meta do Mark em process-heroes-r02.py)
R02_CELL_W = 560                  # largura da célula simétrica da R02
R02_H = 460
R03_SCALE_NUM, R03_SCALE_DEN = 161, 460   # escala efetiva R03 (idle01 visível 161 px / 460 px) = 0,35 exato
OLD_FRAME = {"x": 240, "y": 1760, "w": 240, "h": 220}       # célula antiga (truncada)
NEW_FRAME = {"x": 960, "y": 1760, "w": 272, "h": 220}       # célula nova, mais larga, eixo em x=136
OLD_DX, OLD_DY = 22, 59           # posição do recorte reduzido (196x161) no frame antigo 240x220
CANVAS_W = 640                    # múltiplo de 20 => 640*0,35 = 224 px inteiros (reamostragem idêntica à antiga)


def load_r02():
    spec = importlib.util.spec_from_file_location("r02", os.path.join(ROOT, "scripts", "process-heroes-r02.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def source_geometry(r02):
    im = Image.open(ORIGINAL).convert("RGB")
    rgb = np.array(im, dtype=np.uint8)
    rgba, fg = r02.remove_green_background_and_despill(rgb)
    row_fg = fg.sum(axis=1)
    y_splits = [0] + [r02.find_best_zero_split(row_fg, t) for t in (512, 1024, 1536)] + [im.height]
    r_idx, c_idx = divmod(FRAME_INDEX_IN_SHEET, 4)
    y0, y1 = y_splits[r_idx], y_splits[r_idx + 1]
    col_fg = fg[y0:y1, :].sum(axis=0)
    x_splits = [0] + [r02.find_best_zero_split(col_fg, t) for t in (512, 1024, 1536)] + [im.width]
    x0, x1 = x_splits[c_idx], x_splits[c_idx + 1]
    sub = fg[y0:y1, x0:x1]
    ys, xs = np.where(sub)
    bx0, bx1 = x0 + int(xs.min()), x0 + int(xs.max())
    by0, by1 = y0 + int(ys.min()), y0 + int(ys.max())
    tight = fg[by0:by1 + 1, bx0:bx1 + 1]
    anchor = r02.compute_body_center_x(tight, FRAME)
    bw, bh = bx1 - bx0 + 1, by1 - by0 + 1
    half = max(anchor, bw - anchor, 40)
    sym_w = min(R02_CELL_W, half * 2)
    return {
        "image": im, "rgba": rgba, "cell": [x0, x1, y0, y1], "bbox": [bx0, bx1, by0, by1],
        "bw": bw, "bh": bh, "anchor": anchor, "sym_w": sym_w, "paste_x": sym_w // 2 - anchor,
        "touchesCellRight": bool(bx1 >= x1 - 1), "touchesCellLeft": bool(bx0 <= x0)
    }


def build_canvas(g, width):
    """Tela R02 (u=0 na esquerda do recorte da célula) com o recorte colado como a R02 fazia."""
    bx0, bx1, by0, by1 = g["bbox"]
    crop = Image.fromarray(g["rgba"], "RGBA").crop((bx0, by0, bx1 + 1, by1 + 1))
    canvas = Image.new("RGBA", (width, R02_H), (0, 0, 0, 0))
    canvas.alpha_composite(crop, (g["paste_x"], R02_H - g["bh"]))
    return canvas


def resize_r03(canvas):
    w = canvas.width * R03_SCALE_NUM // R03_SCALE_DEN
    assert canvas.width * R03_SCALE_NUM % R03_SCALE_DEN == 0, "largura da tela deve resultar em px inteiros"
    return canvas.resize((w, R03_SCALE_NUM), Image.Resampling.LANCZOS)


def alpha_bbox(arr, thr=0):
    ys, xs = np.where(arr[..., 3] > thr)
    if len(xs) == 0:
        return None
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]


def main():
    diagnose = "--diagnose" in sys.argv
    r02 = load_r02()
    g = source_geometry(r02)
    print(f"[geom] célula={g['cell']} bbox={g['bbox']} anchor={g['anchor']} bw={g['bw']} bh={g['bh']} sym_w={g['sym_w']} paste_x={g['paste_x']}")
    right_u = g["paste_x"] + g["bw"]
    print(f"[diag] borda direita do efeito em u={right_u} (célula R02={R02_CELL_W}) -> corte de {max(0, right_u - R02_CELL_W)} px na R02")
    print(f"[diag] recorte original toca a borda da célula? direita={g['touchesCellRight']} esquerda={g['touchesCellLeft']}")

    atlas = Image.open(ATLAS_PNG).convert("RGBA")
    atlas_arr = np.array(atlas)
    meta = json.load(open(ATLAS_JSON, encoding="utf-8"))

    # --- validação do modelo: reproduzir o frame antigo (tela clipada em 560) e comparar com o atlas ORIGINAL (HEAD)
    old_canvas = build_canvas(g, R02_CELL_W)
    old_small = np.array(old_canvas.resize((196, 161), Image.Resampling.LANCZOS))
    # frame antigo vindo do checkpoint git pré-R04.04 (o atlas atual pode já estar corrigido)
    import subprocess
    try:
        blob = subprocess.check_output(["git", "show", "checkpoint-r03-c3-pre-r04-04:public/assets/processed/r03/heroes/hero_mark_r03_atlas.png"], cwd=ROOT)
        import io
        head_atlas = np.array(Image.open(io.BytesIO(blob)).convert("RGBA"))
    except Exception:
        head_atlas = atlas_arr
    of = OLD_FRAME
    old_frame_px = head_atlas[of["y"]:of["y"] + of["h"], of["x"]:of["x"] + of["w"]]
    region = old_frame_px[OLD_DY:OLD_DY + 161, OLD_DX:OLD_DX + 196]
    # compara só pixels opacos nos dois, excluindo uma faixa de 6 px da esquerda (resíduo do frame vizinho)
    both = (region[..., 3] > 200) & (old_small[..., 3] > 200)
    both[:, :6] = False
    diff = np.abs(region[..., :3].astype(int) - old_small[..., :3].astype(int)).max(axis=2)
    model_ok = float((diff[both] <= 2).mean()) if both.any() else 0.0
    print(f"[modelo] pixels opacos comparados={int(both.sum())}  % idênticos (≤2/255)={model_ok * 100:.2f}")
    assert model_ok > 0.97, "o modelo geométrico não reproduz o frame antigo: abortando"

    if diagnose:
        return

    # --- novo frame
    new_canvas = build_canvas(g, CANVAS_W)
    new_small = np.array(resize_r03(new_canvas))               # 224x161
    nf = NEW_FRAME
    axis_u = R02_CELL_W // 2                                   # u do eixo do tronco = 280
    dx = nf["w"] // 2 - int(round(axis_u * R03_SCALE_NUM / R03_SCALE_DEN))   # 136 - 98 = 38
    dy = nf["h"] - 161                                         # pés na base (=59)
    assert dx == nf["w"] // 2 - 98 and dy == OLD_DY
    new_frame = np.zeros((nf["h"], nf["w"], 4), dtype=np.uint8)
    new_frame[dy:dy + 161, dx:dx + new_small.shape[1]] = new_small
    bb = alpha_bbox(new_frame)
    margin_left = bb[0]
    margin_right = nf["w"] - 1 - bb[2]
    print(f"[novo] bbox visível={bb} margens L/R={margin_left}/{margin_right}")
    assert margin_left >= 8 and margin_right >= 8, "o efeito ficaria encostado na borda do frame"

    # --- grava no atlas: só as duas células do frame (antiga e nova) são tocadas
    for cell in (OLD_FRAME, NEW_FRAME):
        atlas_arr[cell["y"]:cell["y"] + cell["h"], cell["x"]:cell["x"] + cell["w"]] = 0
    # (as duas células são independentes: a nova está nas colunas 4-5 da última linha, livres)
    for cell in (NEW_FRAME,):
        assert not np.array(atlas_arr[cell["y"]:cell["y"] + cell["h"], cell["x"]:cell["x"] + cell["w"]]).any()
    atlas_arr[nf["y"]:nf["y"] + nf["h"], nf["x"]:nf["x"] + nf["w"]] = new_frame
    Image.fromarray(atlas_arr).save(ATLAS_PNG, optimize=True)

    entry = meta["frames"][FRAME]
    entry["frame"] = {"x": nf["x"], "y": nf["y"], "w": nf["w"], "h": nf["h"]}
    entry["spriteSourceSize"] = {"x": 0, "y": 0, "w": nf["w"], "h": nf["h"]}
    entry["sourceSize"] = {"w": nf["w"], "h": nf["h"]}
    entry["pivot"] = {"x": 0.5, "y": 1.0}
    entry["visibleSize"] = {"w": bb[2] - bb[0] + 1, "h": bb[3] - bb[1] + 1}
    meta.setdefault("meta", {}).setdefault("patches", [])
    patch = {
        "round": "R04.04",
        "frame": FRAME,
        "note": "Efeito <JSON> restaurado a partir de assets/originals/mark_sheet.png.jpeg; frame 272x220 (eixo x=136), célula x=960,y=1760.",
        "script": "scripts/fix-mark-json-vfx-r04-04.py"
    }
    meta["meta"]["patches"] = [p for p in meta["meta"]["patches"] if p.get("frame") != FRAME] + [patch]
    with open(ATLAS_JSON, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    with open(REPORT, "w", encoding="utf-8") as f:
        json.dump(
            {
                "frame": FRAME,
                "sourceBBoxInOriginalSheet": g["bbox"],
                "sourceCell": g["cell"],
                "originalTouchesCellEdge": {"right": g["touchesCellRight"], "left": g["touchesCellLeft"]},
                "r02": {"anchor": g["anchor"], "symW": g["sym_w"], "pasteX": g["paste_x"], "rightEdgeU": right_u, "cellW": R02_CELL_W, "clippedPx": max(0, right_u - R02_CELL_W)},
                "modelReproducesOldFramePct": round(model_ok * 100, 2),
                "oldFrame": OLD_FRAME,
                "newFrame": NEW_FRAME,
                "newVisibleBBox": bb,
                "margins": {"left": margin_left, "right": margin_right},
                "scale": f"{R03_SCALE_NUM}/{R03_SCALE_DEN}"
            },
            f,
            indent=2
        )
    print("OK: atlas e JSON do Mark atualizados (apenas", FRAME + ")")


if __name__ == "__main__":
    main()
