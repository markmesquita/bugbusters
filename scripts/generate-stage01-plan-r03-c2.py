#!/usr/bin/env python3
"""
Gera a Planta Funcional Arquitetônica de Referência da Fase 1 (R03-C2-STAGE01-LEVEL-DESIGN)
em artifacts/R03-C2-STAGE01-LEVEL-DESIGN/STAGE01_ARCHITECTURAL_PLAN.png
"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = "artifacts/R03-C2-STAGE01-LEVEL-DESIGN"
os.makedirs(OUT_DIR, exist_ok=True)

WORLD_W = 6720
WORLD_H = 720
SCALE_X = 0.45  # 6720 * 0.45 = 3024 px largura
SCALE_Y = 1.0   # 720 px altura da banda + margem legenda

PLAN_W = int(WORLD_W * SCALE_X)
TOP_MARGIN = 110
BOT_MARGIN = 190
PLAN_H = TOP_MARGIN + WORLD_H + BOT_MARGIN

img = Image.new("RGBA", (PLAN_W, PLAN_H), (12, 18, 32, 255))
draw = ImageDraw.Draw(img)

def sx(x):
    return int(round(x * SCALE_X))

def sy(y):
    return int(round(TOP_MARGIN + y * SCALE_Y))

def box(x1, y1, x2, y2, fill, outline=None, width=2):
    draw.rectangle([sx(x1), sy(y1), sx(x2), sy(y2)], fill=fill, outline=outline, width=width)

def rect(x, y, w, h, fill, outline=None, width=2):
    box(x, y, x + w, y + h, fill, outline, width)

def label(x, y, txt, color=(248, 250, 252), bg=None):
    px, py = sx(x), sy(y)
    if bg:
        tw = len(txt) * 6 + 8
        draw.rectangle([px - 3, py - 2, px + tw, py + 13], fill=bg)
    draw.text((px, py), txt, fill=color)

# Título da Planta
draw.rectangle([0, 0, PLAN_W, TOP_MARGIN], fill=(15, 23, 42, 255))
draw.text((24, 16), "BUGBUSTERS — PLANTA FUNCIONAL ARQUITETÔNICA DA FASE 1 (R03-C2-STAGE01-LEVEL-DESIGN)", fill=(250, 204, 21))
draw.text((24, 40), "Escala Horizontal: 6720 px lógicos (5.25 telas 1280x720) | Altura Lógica: 720 px | 1.00 U = 172 px (Róberio IDLE)", fill=(148, 163, 184))
draw.text((24, 62), "ZONA 1: Rua Pública & Área Comercial (0..2220)  |  ZONA 2: Estacionamento & Serviços (2220..4540)  |  ZONA 3: Portaria Principal, Sede PRODEB & Arena (4540..6720)", fill=(56, 189, 248))

# Divisórias de Zona
for zx, ztitle in [(0, "ZONA 1: RUA PÚBLICA & CAFETERIA (0..2220)"),
                   (2220, "ZONA 2: ESTACIONAMENTO & DOCA (2220..4540)"),
                   (4540, "ZONA 3: PORTARIA, SEDE PRODEB & ARENA (4540..6720)")]:
    draw.line([sx(zx), 88, sx(zx), TOP_MARGIN + WORLD_H + 30], fill=(250, 204, 21), width=2)
    draw.text((sx(zx) + 12, 86), ztitle, fill=(250, 204, 21))

# Camadas de Fundo & Horizonte (0..456)
box(0, 0, WORLD_W, 255, (28, 37, 65, 255))
label(40, 24, "CAMADA 1-2: CÉU CONTÍNUO & HORIZONTE ARBORIZADO (SEM PRÉDIOS REPETIDOS / SEM CORTES HORIZONTAIS)", (203, 213, 225))

box(0, 255, WORLD_W, 456, (38, 48, 68, 255), (71, 85, 105), 1)

# Arquitetura da Zona 1
rect(20, 255, 420, 205, (71, 85, 105, 255), (148, 163, 184), 2)
label(40, 310, "EDIFÍCIO COMERCIAL ANEXO\n(Muro + Janelas + Porta 401 integrada)", (226, 232, 240))
rect(340, 330, 68, 130, (51, 65, 85, 255), (226, 232, 240), 2)
label(346, 370, "401", (250, 204, 21))

rect(440, 315, 320, 145, (64, 74, 92, 255), (148, 163, 184), 2)
label(475, 360, "MURO COMERCIAL + ÁRVORE", (203, 213, 225))

rect(760, 255, 340, 205, (120, 53, 15, 255), (251, 146, 60), 2)
label(800, 310, "CAFETERIA 'CAFÉ & CÓDIGO'\n(Integrada à calçada)", (254, 215, 170))

rect(1100, 310, 960, 150, (64, 74, 92, 255), (148, 163, 184), 2)
label(1160, 355, "MURO PERIMETRAL LESTE + GRADIL LIMPO (SEM CANCELAS NO MURO)\nPlaca: [P ESTACIONAMENTO ->] em x=1860", (203, 213, 225))

# Arquitetura da Zona 2
rect(2200, 310, 1580, 150, (64, 74, 92, 255), (148, 163, 184), 2)
label(2260, 340, "MURO DO ESTACIONAMENTO + PLACAS FIXAS: VAGA 78 (x=2740) | VAGA 79 (x=3160) | VAGA 80 (x=3580)", (203, 213, 225))

rect(3780, 260, 380, 200, (92, 64, 51, 255), (234, 179, 8), 2)
label(3810, 310, "DOCA CARGA & DESCARGA\n+ Porta Serviço 401 integrada", (254, 240, 138))

rect(4160, 310, 160, 150, (64, 74, 92, 255), (148, 163, 184), 2)
rect(4280, 275, 220, 185, (30, 58, 138, 255), (56, 189, 248), 2)
label(4300, 325, "GUARITA ÚNICA\n(PORTARIA)\nLigada à Cancela", (186, 230, 253))

# Arquitetura da Zona 3
rect(4560, 310, 620, 150, (64, 74, 92, 255), (148, 163, 184), 2)
label(4600, 350, "MURO & GRADIL CONTÍNUO DA ESPLANADA", (203, 213, 225))

rect(5180, 195, 760, 265, (30, 64, 175, 255), (96, 165, 250), 3)
label(5260, 250, "SEDE OFICIAL PRODEB (MARCO ARQUITETÔNICO ÚNICO)\nLogotipo Oficial PRODEB (logo_prodeb.png) na fachada principal\n(Sem identificação 'PLAC' no prédio!)", (255, 255, 255))

rect(5940, 310, 760, 150, (64, 74, 92, 255), (148, 163, 184), 2)
label(5980, 350, "MURO & GRADIL CONTÍNUO ATÉ A SAÍDA LESTE", (203, 213, 225))

# Calçada Superior (456..512)
box(0, 456, WORLD_W, 512, (100, 116, 139, 255), (203, 213, 225), 1)
label(30, 474, "CALÇADA SUPERIOR / PASSEIO DE PEDESTRES (y=466..512) — Mobiliário urbano apoiado na calçada", (248, 250, 252))

# Pista Principal / Pátio / Esplanada (512..692)
box(0, 512, 2220, 692, (55, 65, 81, 255), (148, 163, 184), 1)
draw.line([sx(30), sy(602), sx(2020), sy(602)], fill=(234, 179, 8), width=2)
label(60, 654, "VIA PÚBLICA (FAIXA DUPLA AMARELA + FAIXA DE PEDESTRES)", (203, 213, 225))

box(2220, 512, 4540, 692, (48, 56, 70, 255), (148, 163, 184), 1)
label(2260, 656, "PÁTIO DE ESTACIONAMENTO (ASFALTO LISO, CORREDOR DE CIRCULAÇÃO SUL y=602..690, CORREDOR NORTE y=476..544)", (134, 239, 172))

box(4540, 512, WORLD_W, 692, (52, 64, 82, 255), (148, 163, 184), 1)
label(4860, 656, "ESPLANADA & ARENA DO CAPITÃO TIMEOUT (AMPLA: 1640 x 214 px LIVRES)", (186, 230, 253))

# Calçada Inferior (692..720)
box(0, 692, WORLD_W, 720, (100, 116, 139, 255), (226, 232, 240), 1)
label(40, 700, "CALÇADA INFERIOR CONTÍNUA + GRADIL PERIMETRAL NA ZONA 2/3 (y=692..720)", (241, 245, 249))

# Mobiliário & Props Zona 1
for px, py, w, h, name in [
    (520, 496, 96, 24, "Banco"),
    (1020, 496, 42, 20, "Lixeira"),
    (1180, 502, 64, 24, "Caixa"),
    (1340, 504, 38, 20, "Hidrante"),
]:
    rect(px - w//2, py - h//2, w, h, (249, 115, 22, 220), (254, 215, 170), 1)
    label(px - w//2, py - 24, name, (254, 215, 170))

# Riscos Ambientais Zona 1 & 2
for hx, hy, w, h, name, is_open in [
    (420, 602, 56, 30, "Bueiro Fechado", False),
    (740, 602, 60, 32, "BUEIRO ABERTO", True),
    (1660, 622, 112, 34, "CRATERA + CONES", True),
    (2460, 628, 112, 34, "CRATERA SINALIZADA", True),
]:
    col = (244, 63, 94, 220) if is_open else (56, 189, 248, 180)
    rect(hx - w//2, hy - h//2, w, h, col, (255, 255, 255), 2)
    label(hx - 40, hy + 20, name, (254, 202, 202) if is_open else (186, 230, 253))

# Veículos em Vagas Pintadas da Zona 2 (Corredores livres nos 4 lados!)
for vx, vy, w, h, vname in [
    (2740, 576, 218, 40, "VAGA 78: SEDAN"),
    (3160, 576, 238, 42, "VAGA 79: SUV"),
    (3580, 576, 232, 42, "VAGA 80: PICAPE"),
]:
    # Pintura da baia no piso
    rect(vx - 135, vy - 34, 270, 64, None, (250, 204, 21), 2)
    # Footprint real do carro
    rect(vx - w//2, vy - h//2, w, h, (234, 88, 12, 220), (255, 255, 255), 2)
    label(vx - 60, vy - 50, vname, (250, 204, 21))

# Portões e Cancelas Transversais (Estrutura fixa + Parte móvel)
for gx, gname, gstate in [
    (2120, "PORTÃO Z1->Z2\n(Fechado até limpar Z1)", "CLOSED"),
    (4480, "CANCELA PORTARIA\n(Controla acesso Z3)", "CLOSED"),
    (4860, "PORTÃO ARENA Z3\n(Fecha no Boss)", "OPEN->CLOSED"),
    (6420, "PORTÃO SAÍDA PRODEB\n(Abre após Boss)", "CLOSED->OPEN"),
]:
    # Pilar Norte e Sul sólidos
    rect(gx - 22, 474, 44, 34, (168, 85, 247, 255), (255, 255, 255), 2)
    rect(gx - 22, 682, 44, 32, (168, 85, 247, 255), (255, 255, 255), 2)
    # Parte móvel transversal
    rect(gx - 18, 508, 36, 174, (217, 70, 239, 170), (250, 204, 21), 2)
    label(gx - 70, 428, f"{gname}\n[{gstate}]", (240, 171, 252), (15, 23, 42, 230))

# Marcadores de Eventos e Spawn
events = [
    (220, 595, "SPAWN HERÓI"),
    (920, 580, "Z1 ONDA 1"),
    (1760, 580, "Z1 ONDA 2"),
    (2840, 636, "EVENTO JOÃO"),
    (3720, 628, "EVENTO RENATA + RDM"),
    (5620, 590, "BOSS: CAPITÃO TIMEOUT"),
    (6520, 590, "SAÍDA FASE 1"),
]
for ex, ey, ename in events:
    draw.ellipse([sx(ex)-7, sy(ey)-7, sx(ex)+7, sy(ey)+7], fill=(34, 197, 94, 255), outline=(255, 255, 255), width=2)
    label(ex - 45, ey - 22, ename, (134, 239, 172), (9, 13, 22, 220))

# Legenda Inferior
ly = TOP_MARGIN + WORLD_H + 22
draw.rectangle([0, ly - 10, PLAN_W, PLAN_H], fill=(15, 23, 42, 255))
legend_items = [
    ((100, 116, 139), "Calçadas Contínuas (Norte y=466..512 e Sul y=692..720)"),
    ((55, 65, 81), "Via Pública / Pátio / Esplanada Caminhável (y=476..690)"),
    ((234, 88, 12), "Veículos em Vagas Pintadas (Vagas 78/79/80 com corredor de contorno nos 4 lados: >66px norte, >90px sul, 190px lateral)"),
    ((168, 85, 247), "Pilares Fixos de Portões/Cancelas (SEMPRE SÓLIDOS, mesmo em estado OPEN)"),
    ((217, 70, 239), "Parte Móvel Transversal 2.5D (Braço de Cancela / Folha de Portão — alinhamento 1:1 com colisor físico)"),
    ((244, 63, 94), "Riscos Ambientais (Bueiro Aberto / Crateras — saltáveis com Z>12 e contornáveis)"),
    ((30, 64, 175), "Marco Único: Sede Oficial PRODEB (Logotipo Oficial PRODEB) | PLAC preservado no Blindado RDM e contexto de sistema"),
]
for idx, (col, txt) in enumerate(legend_items):
    row_y = ly + idx * 22
    draw.rectangle([24, row_y, 44, row_y + 14], fill=col, outline=(255, 255, 255))
    draw.text((54, row_y), txt, fill=(226, 232, 240))

out_path = os.path.join(OUT_DIR, "STAGE01_ARCHITECTURAL_PLAN.png")
img.save(out_path)
print(f"Planta gerada com sucesso: {out_path} ({img.size})")
