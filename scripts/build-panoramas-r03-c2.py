#!/usr/bin/env python3
"""
Monta o Panorama Completo Conectado das 3 Zonas (sem debug e com F3 ON)
e os Comparativos Antes/Depois em artifacts/R03-C2-STAGE01-LEVEL-DESIGN/.
"""
import os
from PIL import Image, ImageDraw, ImageFont

ART_DIR = "artifacts/R03-C2-STAGE01-LEVEL-DESIGN"
SCR_DIR = os.path.join(ART_DIR, "screenshots")
BEFORE_DIR = os.path.join(ART_DIR, "baseline_before")

F_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
F_REG = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
FONT_TITLE = ImageFont.truetype(F_BOLD, 22) if os.path.exists(F_BOLD) else ImageFont.load_default()
FONT_SUB = ImageFont.truetype(F_REG, 15) if os.path.exists(F_REG) else ImageFont.load_default()
FONT_TAG = ImageFont.truetype(F_BOLD, 14) if os.path.exists(F_BOLD) else ImageFont.load_default()

def stitch_panorama(prefix: str, out_name: str, title: str):
    # camStops em inspect-r03-c2-zones.mjs: [0, 950, 1950, 2650, 3550, 4420, 5200, 5650]
    # Note: hero teleport (cx + 380) faz scrollX acompanhar ~ cx (limitado a 0..5440)
    # Cortamos a banda central (ou montamos os trechos únicos sem HUD duplicada, mantendo a HUD no topo do quadro 0 e limpa nos demais ou usando strip de mundo y=105..720!)
    # Melhor: para inspeção fiel do cenário completo conectado, mantemos os quadros completos 1280x720 lado a lado com recorte horizontal preciso de mundo e rótulos de X!
    tiles = []
    for i in range(8):
        p = os.path.join(SCR_DIR, f"{prefix}_{i}.png")
        if os.path.exists(p):
            tiles.append(Image.open(p).convert("RGBA"))

    # Largura final escalada em 50% para inspeção rápida sem perder nitidez (5120 x 430 -> 5120 x 400)
    cols = 4
    rows = 2
    tw, th = 1280, 720
    sw, sh = 960, 540
    canvas = Image.new("RGBA", (cols * sw, rows * sh + 70), (9, 13, 22, 255))
    dr = ImageDraw.Draw(canvas)
    dr.text((24, 14), title, fill=(250, 204, 21), font=FONT_TITLE)
    dr.text((24, 42), "Leitura contínua em 8 quadros sequenciais da Fase 1 (Zona 1 -> Zona 2 -> Zona 3 | 6720x720 px lógicos)", fill=(148, 163, 184), font=FONT_SUB)

    cam_labels = [
        "Q1: Zona 1 Oeste (Rua Comercial & Cafeteria)",
        "Q2: Zona 1 Leste (Hidrante, Cratera & Portão Z1->Z2)",
        "Q3: Zona 2 Entrada & Vagas 78/79 (Estacionamento)",
        "Q4: Zona 2 Vagas 79/80 & Doca de Carga",
        "Q5: Zona 2->3 Guarita Única, Cancela & Portaria",
        "Q6: Zona 3 Esplanada & Sede Oficial PRODEB",
        "Q7: Zona 3 Sede PRODEB & Arena Capitão Timeout",
        "Q8: Zona 3 Ala Leste & Portão de Saída PRODEB",
    ]
    for idx, im in enumerate(tiles):
        r = idx // cols
        c = idx % cols
        resized = im.resize((sw, sh), Image.Resampling.LANCZOS)
        ox, oy = c * sw, 70 + r * sh
        canvas.paste(resized, (ox, oy))
        dr.rectangle([ox, oy, ox + sw - 1, oy + sh - 1], outline=(56, 189, 248, 200), width=2)
        dr.rectangle([ox + 8, oy + sh - 32, ox + 510, oy + sh - 4], fill=(9, 13, 22, 230))
        dr.text((ox + 14, oy + sh - 26), cam_labels[idx], fill=(134, 239, 172), font=FONT_TAG)

    out_path = os.path.join(ART_DIR, out_name)
    canvas.save(out_path)
    print(f"Salvo {out_path} ({canvas.size})")


def make_comparison(before_path: str, after_path: str, out_name: str, title: str, sub_before: str, sub_after: str):
    if not (os.path.exists(before_path) and os.path.exists(after_path)):
        print(f"Pulando comparativo ausente: {before_path} / {after_path}")
        return
    b = Image.open(before_path).convert("RGBA")
    a = Image.open(after_path).convert("RGBA")
    w, h = 960, 540
    br = b.resize((w, h), Image.Resampling.LANCZOS)
    ar = a.resize((w, h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (w * 2 + 36, h + 100), (12, 18, 32, 255))
    dr = ImageDraw.Draw(canvas)
    dr.text((20, 12), title, fill=(250, 204, 21), font=FONT_TITLE)
    dr.text((20, 44), f"ANTES (R03-C1): {sub_before}", fill=(248, 113, 113), font=FONT_SUB)
    dr.text((w + 24, 44), f"DEPOIS (R03-C2): {sub_after}", fill=(74, 222, 128), font=FONT_SUB)
    canvas.paste(br, (12, 72))
    canvas.paste(ar, (w + 24, 72))
    dr.rectangle([12, 72, 12 + w - 1, 72 + h - 1], outline=(248, 113, 113, 255), width=3)
    dr.rectangle([w + 24, 72, w + 24 + w - 1, 72 + h - 1], outline=(74, 222, 128, 255), width=3)
    out_path = os.path.join(SCR_DIR, out_name)
    canvas.save(out_path)
    print(f"Salvo {out_path} ({canvas.size})")


if __name__ == "__main__":
    stitch_panorama(
        "pano_nodebug",
        "STAGE01_FULL_PANORAMA.png",
        "BUGBUSTERS R03-C2 — PANORAMA COMPLETO CONECTADO DA FASE 1 (SEM DEBUG)",
    )
    stitch_panorama(
        "pano_f3",
        "STAGE01_FULL_PANORAMA_F3.png",
        "BUGBUSTERS R03-C2 — PANORAMA COMPLETO CONECTADO DA FASE 1 (COLISORES F3 ON)",
    )
    make_comparison(
        os.path.join(BEFORE_DIR, "before_z1_start.png"),
        os.path.join(SCR_DIR, "after_z1_rua_cafeteria.png"),
        "compare_before_after_z1.png",
        "COMPARATIVO ANTES / DEPOIS — ZONA 1 (RUA COMERCIAL & CAFETERIA)",
        "Céu cortado, prédio repetido 'PLAC', caixas no lugar de mesas, pista genérica",
        "Céu e horizonte contínuos, Cafeteria c/ banco e lixeira na calçada, zero repetições",
    )
    make_comparison(
        os.path.join(BEFORE_DIR, "before_z1_start_f3.png"),
        os.path.join(SCR_DIR, "after_z2_estacionamento_carros_f3.png"),
        "compare_before_after_parking_f3.png",
        "COMPARATIVO ANTES / DEPOIS — PISO, COLISORES E COERÊNCIA ESPACIAL (F3)",
        "Prédio institucional repetido na Rua 1 e faixa dupla de rodovia única",
        "Vagas pintadas, placas no muro, footprints nos pneus com corredores nos 4 lados",
    )
