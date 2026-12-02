#!/usr/bin/env python3
"""
Pipeline de Processamento de Assets R03-C2 (BUGBUSTERS — Stage 01 Level Design Reconstruction)
- Corrige todos os recortes defeituosos de R03-C1
- Aplica logotipo oficial PRODEB (/home/markmesquita/Pictures/logo_prodeb.png) na fachada única da Sede PRODEB
- Constrói camadas seamless de céu e horizonte sem cortes horizontais nem prédios duplicados
- Constrói pisos contextualizados por zona (Zona 1 Via Pública, Zona 2 Estacionamento com Baias/Vagas, Zona 3 Esplanada PRODEB)
- Separa estruturas fixas (pilares/pedestais) das partes móveis (braço da cancela / folha transversal)
"""
import os
import json
from PIL import Image, ImageDraw
import numpy as np

ROOT = os.getcwd()
ORIG_R03 = os.path.join(ROOT, "assets/originals/art-r03")
OUT_DIR = os.path.join(ROOT, "public/assets/processed/r03_c2/stage01")
PREVIEW_DIR = "/tmp/r03_c2_preview"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

LOGO_PRODEB_SRC = "/home/markmesquita/Pictures/logo_prodeb.png"

def trim_rgba(im: Image.Image, alpha_thresh: int = 18) -> Image.Image:
    arr = np.array(im.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > alpha_thresh)
    if len(ys) == 0:
        return im.convert("RGBA")
    return Image.fromarray(arr[ys.min():ys.max()+1, xs.min():xs.max()+1])

def clean_alpha_matte(im: Image.Image, alpha_cut: int = 28, alpha_max: int = 248) -> Image.Image:
    arr = np.array(im.convert("RGBA")).copy()
    a = arr[:, :, 3].astype(np.float32)
    bg = a <= alpha_cut
    arr[bg] = [0, 0, 0, 0]
    fg = ~bg
    arr[fg, 3] = np.clip((a[fg] - alpha_cut) / float(alpha_max - alpha_cut) * 255.0, 0, 255).astype(np.uint8)
    return trim_rgba(Image.fromarray(arr), 15)

def crop_v02(arr2: np.ndarray, x1: int, y1: int, x2: int, y2: int, alpha_cut: int = 132) -> Image.Image:
    sub = arr2[y1:y2, x1:x2].copy()
    a = sub[:, :, 3].astype(np.float32)
    bg = a < alpha_cut
    sub[bg] = [0, 0, 0, 0]
    fg = ~bg
    sub[fg, 3] = np.clip((a[fg] - alpha_cut) / (232.0 - alpha_cut) * 255.0, 0, 255).astype(np.uint8)
    return trim_rgba(Image.fromarray(sub), 20)

def make_seamless_mirror(im: Image.Image) -> Image.Image:
    w, h = im.size
    out = Image.new("RGBA", (w * 2, h), (0, 0, 0, 0))
    out.paste(im, (0, 0))
    out.paste(im.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (w, 0))
    return out

def pack_atlas(frames_dict: dict[str, Image.Image], png_path: str, json_path: str, pad: int = 4, max_w: int = 2048):
    items = sorted(frames_dict.items(), key=lambda kv: kv[1].height, reverse=True)
    x, y, row_h = pad, pad, 0
    placements = {}
    used_w = 0
    for name, im in items:
        w, h = im.size
        if x + w + pad > max_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placements[name] = (x, y, w, h)
        x += w + pad
        row_h = max(row_h, h)
        used_w = max(used_w, x)
    atlas_w = min(max_w, max(64, used_w))
    atlas_h = max(64, y + row_h + pad)
    sheet = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    meta_frames = {}
    for name, im in frames_dict.items():
        px, py, w, h = placements[name]
        sheet.alpha_composite(im, (px, py))
        meta_frames[name] = {
            "frame": {"x": px, "y": py, "w": w, "h": h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h},
            "sourceSize": {"w": w, "h": h}
        }
    sheet.save(png_path)
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({
            "frames": meta_frames,
            "meta": {
                "app": "BUGBUSTERS-R03-C2-Pipeline",
                "version": "1.0",
                "image": os.path.basename(png_path),
                "format": "RGBA8888",
                "size": {"w": atlas_w, "h": atlas_h},
                "scale": "1"
            }
        }, f, indent=2)
    print(f"Atlas salvo: {png_path} ({atlas_w}x{atlas_h}, {len(frames_dict)} frames)")

# ---------------------------------------------------------------------------
# 1. Fontes originais
# ---------------------------------------------------------------------------
im_par = Image.open(os.path.join(ORIG_R03, "stage01_parallax_background.png")).convert("RGBA")
im_v01 = Image.open(os.path.join(ORIG_R03, "stage01_urban_tileset_v01.png")).convert("RGBA")
im_v02 = Image.open(os.path.join(ORIG_R03, "stage01_urban_tileset_v02.png")).convert("RGBA")
im_props = Image.open(os.path.join(ORIG_R03, "stage01_urban_props_sheet.png")).convert("RGBA")
im_gates1 = Image.open(os.path.join(ORIG_R03, "stage01_gate_animation_sheet_v01.png")).convert("RGBA")
im_logo = Image.open(LOGO_PRODEB_SRC).convert("RGBA")

arr_v01 = np.array(im_v01)
arr_v02 = np.array(im_v02)

logo_trim = trim_rgba(im_logo, 15)
logo_trim.save(os.path.join(OUT_DIR, "logo_prodeb.png"))

# ---------------------------------------------------------------------------
# 2. Camadas Parallax Seamless (Céu Contínuo + Horizonte Urbano Arborizado)
# ---------------------------------------------------------------------------
sky_center = im_par.crop((340, 0, 1360, 340))
sky_clean_top = np.array(sky_center.crop((0, 0, sky_center.width, 232)))
sky_full = np.zeros((390, sky_clean_top.shape[1], 4), dtype=np.uint8)
sky_full[:232] = sky_clean_top
bottom_grad = sky_clean_top[226:231].mean(axis=0)
for yy in range(232, 390):
    t = (yy - 232) / 158.0
    sky_full[yy, :, 0] = np.clip(bottom_grad[:, 0] * (1 - 0.12 * t) + 250 * (0.12 * t), 0, 255).astype(np.uint8)
    sky_full[yy, :, 1] = np.clip(bottom_grad[:, 1] * (1 - 0.18 * t) + 148 * (0.18 * t), 0, 255).astype(np.uint8)
    sky_full[yy, :, 2] = np.clip(bottom_grad[:, 2] * (1 - 0.15 * t) + 92 * (0.15 * t), 0, 255).astype(np.uint8)
    sky_full[yy, :, 3] = 255

sky_seamless = make_seamless_mirror(Image.fromarray(sky_full))
sky_seamless.save(os.path.join(OUT_DIR, "stage01_parallax_sky.png"))

# Horizonte limpo de v02 (y=94..198), estendido com massa arbórea contínua até h=206 para fechar atrás dos gradis até y=460
hor_strip = arr_v02[94:198, 18:2154].copy()
a_h = hor_strip[:, :, 3].astype(np.float32)
r_h = hor_strip[:, :, 0].astype(np.float32)
g_h = hor_strip[:, :, 1].astype(np.float32)
b_h = hor_strip[:, :, 2].astype(np.float32)
# Remove pixels translúcidos ou neblina cinza-rosada clara acima das copas/prédios
is_bg_h = (a_h < 152) | ((r_h > 195) & (g_h > 155) & (a_h < 220))
hor_strip[is_bg_h] = [0, 0, 0, 0]
hor_strip[~is_bg_h, 3] = 255
bosque_row = np.array([26, 38, 18, 255], dtype=np.uint8)
for yy in range(62, hor_strip.shape[0]):
    empty_px = hor_strip[yy, :, 3] == 0
    if yy > 66:
        hor_strip[yy, empty_px] = bosque_row
hor_ext = np.zeros((206, hor_strip.shape[1], 4), dtype=np.uint8)
hor_ext[:104] = hor_strip
base_band = hor_strip[88:104].copy()
for k_row in range(104, 206):
    src_y = 88 + (k_row % 14)
    row_copy = hor_strip[src_y].copy()
    # Escurece suavemente para simular sombra de jardim/parque atrás dos muros
    t_dark = (k_row - 104) / 102.0
    row_copy[:, :3] = np.clip(row_copy[:, :3].astype(np.float32) * (1.0 - 0.35 * t_dark), 14, 255).astype(np.uint8)
    hor_ext[k_row] = row_copy
hor_im = Image.fromarray(hor_ext)
hor_seamless = make_seamless_mirror(hor_im)
hor_seamless.save(os.path.join(OUT_DIR, "stage01_parallax_horizon.png"))

# ---------------------------------------------------------------------------
# 3. Pisos Modulares Contextualizados por Zona (448..720 -> height = 272 px)
# ---------------------------------------------------------------------------
def clean_tile_v01(x1, y1, x2, y2):
    sub = arr_v01[y1:y2, x1:x2].copy()
    ys, xs = np.where(sub[:, :, 3] > 200)
    if len(ys) > 0:
        sub = sub[ys.min():ys.max()+1, xs.min():xs.max()+1]
    sub[:, :, 3] = 255
    return Image.fromarray(sub)

def make_solid(im):
    arr = np.array(im.convert("RGBA"))
    arr[:, :, 3] = 255
    return Image.fromarray(arr)

sw_straight_a = clean_tile_v01(10, 190, 145, 279)
sw_straight_b = clean_tile_v01(156, 190, 307, 279)
sw_curb_yellow = clean_tile_v01(453, 190, 604, 279)
sw_ramp_right = clean_tile_v01(615, 190, 735, 279)

asphalt_plain_a = make_solid(crop_v02(arr_v02, 7, 641, 206, 715, 130))
asphalt_plain_b = make_solid(crop_v02(arr_v02, 213, 641, 411, 715, 130))
asphalt_double_yel = make_solid(crop_v02(arr_v02, 1256, 641, 1421, 715, 130))
asphalt_crosswalk = make_solid(crop_v02(arr_v02, 1066, 641, 1250, 715, 130))

def tile_horizontal(tiles, target_w, target_h):
    strip = Image.new("RGBA", (target_w, target_h), (58, 56, 72, 255))
    cx, idx = 0, 0
    while cx < target_w:
        t = tiles[idx % len(tiles)]
        t_res = t.resize((t.width, target_h), Image.Resampling.BILINEAR) if t.height != target_h else t
        strip.paste(t_res, (cx, 0))
        cx += t_res.width
        idx += 1
    return strip

def build_sidewalk_strip(w, use_yellow_curb=False):
    base_t = sw_curb_yellow if use_yellow_curb else sw_straight_b
    scaled = base_t.resize((120, 68), Image.Resampling.BILINEAR)
    return tile_horizontal([scaled], w, 68)

def build_bottom_curb_strip(w):
    crop_top = sw_straight_a.crop((0, 0, sw_straight_a.width, 42)).resize((120, 32), Image.Resampling.BILINEAR)
    strip = tile_horizontal([crop_top], w, 32)
    dr = ImageDraw.Draw(strip)
    dr.rectangle([0, 0, w, 3], fill=(160, 152, 168, 255))
    dr.rectangle([0, 4, w, 5], fill=(42, 38, 52, 255))
    return strip

FLOOR_H = 272  # Coordenada mundo y=448..720

# --- ZONA 1: Via Pública & Calçadão (2220 px, x=0..2220) ---
f_z1 = Image.new("RGBA", (2220, FLOOR_H), (56, 52, 68, 255))
road_z1 = tile_horizontal([asphalt_plain_a, asphalt_plain_b], 2220, 174)
dr1 = ImageDraw.Draw(road_z1)
yel_band = asphalt_double_yel.crop((0, 26, asphalt_double_yel.width, 44)).resize((160, 14), Image.Resampling.BILINEAR)
for xx in range(0, 2020, 160):
    road_z1.paste(yel_band, (xx, 82))
cw_res = asphalt_crosswalk.resize((130, 174), Image.Resampling.BILINEAR)
road_z1.paste(cw_res, (910, 0))
dr1.rectangle([2035, 16, 2046, 158], fill=(234, 179, 8, 255))

f_z1.paste(road_z1, (0, 68))
f_z1.paste(build_sidewalk_strip(2220, use_yellow_curb=True), (0, 0))
f_z1.paste(sw_ramp_right.resize((120, 68), Image.Resampling.BILINEAR), (2050, 0))
f_z1.paste(build_bottom_curb_strip(2220), (0, 240))
f_z1.save(os.path.join(OUT_DIR, "stage01_floor_z1.png"))

# --- ZONA 2: Estacionamento & Serviços (2320 px, x=2220..4540) ---
f_z2 = Image.new("RGBA", (2320, FLOOR_H), (52, 50, 64, 255))
road_z2 = tile_horizontal([asphalt_plain_b, asphalt_plain_a], 2320, 174)
dr2 = ImageDraw.Draw(road_z2)

# 3 Baias pintadas no asfalto (VAGA 78 = 2740->520, VAGA 79 = 3160->940, VAGA 80 = 3580->1360)
# Largura 340px (local_vx +- 170) para comportar 100% da carroceria e para-choques dentro da vaga
for local_vx in [520, 940, 1360]:
    bx1, bx2 = local_vx - 170, local_vx + 170
    by1, by2 = 22, 90
    dr2.rectangle([bx1 + 3, by1 + 3, bx2 - 3, by2 - 3], fill=(42, 42, 56, 255))
    dr2.line([bx1, by1, bx2, by1], fill=(234, 179, 8, 255), width=4)
    dr2.line([bx1, by1, bx1, by2], fill=(234, 179, 8, 255), width=4)
    dr2.line([bx2, by1, bx2, by2], fill=(234, 179, 8, 255), width=4)
    dr2.line([bx1, by2, bx1 + 42, by2], fill=(234, 179, 8, 255), width=4)
    dr2.line([bx2 - 42, by2, bx2, by2], fill=(234, 179, 8, 255), width=4)
    for sx_off in range(-110, 110, 26):
        col_st = (250, 204, 21, 255) if (sx_off // 26) % 2 == 0 else (30, 30, 38, 255)
        dr2.rectangle([local_vx + sx_off, by1 + 8, local_vx + sx_off + 20, by1 + 15], fill=col_st)

# Faixa de Doca Carga/Descarga (world 3820..4120 -> local 1600..1900)
dr2.rectangle([1605, 6, 1895, 22], outline=(234, 179, 8, 255), width=3)
for zx in range(1612, 1885, 28):
    dr2.line([zx, 8, zx + 14, 20], fill=(234, 179, 8, 255), width=4)

# Faixa zebrada de controle da Cancela da Portaria (world 4430..4530 -> local 2210..2310)
dr2.rectangle([2215, 0, 2305, 174], fill=(44, 42, 54, 255), outline=(234, 179, 8, 255), width=3)
for zy in range(6, 168, 22):
    dr2.line([2222, zy, 2298, zy + 10], fill=(234, 179, 8, 255), width=6)

f_z2.paste(road_z2, (0, 68))
f_z2.paste(build_sidewalk_strip(2320, use_yellow_curb=False), (0, 0))
f_z2.paste(build_bottom_curb_strip(2320), (0, 240))
f_z2.save(os.path.join(OUT_DIR, "stage01_floor_z2.png"))

# --- ZONA 3: Portaria Principal, Esplanada & Sede PRODEB (2180 px, x=4540..6720) ---
f_z3 = Image.new("RGBA", (2180, FLOOR_H), (54, 54, 68, 255))
road_z3 = tile_horizontal([asphalt_plain_a, asphalt_plain_b], 2180, 174)
dr3 = ImageDraw.Draw(road_z3)

# Trilho embutido rente ao asfalto do Portão da Arena (world 4860 -> local 320)
dr3.rectangle([312, 0, 328, 174], fill=(42, 42, 54, 255))
for ty in range(4, 172, 16):
    dr3.rectangle([315, ty, 318, ty + 10], fill=(78, 84, 98, 255))
    dr3.rectangle([322, ty, 325, ty + 10], fill=(78, 84, 98, 255))

# Faixa de pedestres em frente à entrada da Sede PRODEB (world 5560 -> local 1020)
cw_prodeb = asphalt_crosswalk.resize((160, 174), Image.Resampling.BILINEAR)
road_z3.paste(cw_prodeb, (940, 0))

# Trilho embutido do Portão de Saída da Fase 1 (world 6420 -> local 1880)
dr3.rectangle([1872, 0, 1888, 174], fill=(42, 42, 54, 255))
for ty in range(4, 172, 16):
    dr3.rectangle([1875, ty, 1878, ty + 10], fill=(120, 102, 52, 255))
    dr3.rectangle([1882, ty, 1885, ty + 10], fill=(120, 102, 52, 255))

f_z3.paste(road_z3, (0, 68))
f_z3.paste(build_sidewalk_strip(2180, use_yellow_curb=False), (0, 0))
f_z3.paste(build_bottom_curb_strip(2180), (0, 240))
f_z3.save(os.path.join(OUT_DIR, "stage01_floor_z3.png"))

# ---------------------------------------------------------------------------
# 4. Atlas Arquitetônico e Props Corrigidos (stage01_c2_arch_atlas)
# ---------------------------------------------------------------------------
arch_frames: dict[str, Image.Image] = {}

# 4a. Sede Oficial PRODEB (único prédio institucional, com logo oficial PRODEB)
bldg_clean = crop_v02(arr_v02, 16, 206, 676, 386, 130)
bw, bh = bldg_clean.size
sign_w, sign_h = 244, 40
sign_x, sign_y = (bw - sign_w) // 2, 2
sign = Image.new("RGBA", (sign_w, sign_h), (0, 0, 0, 0))
sd = ImageDraw.Draw(sign)
sd.rectangle([0, 0, sign_w - 1, sign_h - 1], fill=(242, 246, 252, 255), outline=(42, 48, 68, 255), width=3)
sd.rectangle([3, 3, sign_w - 4, sign_h - 4], outline=(176, 190, 212, 255), width=1)
ratio = min((sign_w - 22) / logo_trim.width, (sign_h - 8) / logo_trim.height)
lw, lh = int(round(logo_trim.width * ratio)), int(round(logo_trim.height * ratio))
logo_res = logo_trim.resize((lw, lh), Image.Resampling.LANCZOS)
sign.alpha_composite(logo_res, ((sign_w - lw) // 2, (sign_h - lh) // 2))
bldg_prodeb = bldg_clean.copy()
bldg_prodeb.alpha_composite(sign, (sign_x, sign_y))
arch_frames["facade_prodeb_main"] = bldg_prodeb

# 4b. Módulos limpos da v02
arch_frames["guardhouse_portaria"] = crop_v02(arr_v02, 686, 206, 895, 386, 130)
arch_frames["loading_dock_bay"] = crop_v02(arr_v02, 915, 206, 1248, 386, 130)
arch_frames["garage_closed"] = crop_v02(arr_v02, 1265, 206, 1455, 386, 130)
arch_frames["wall_service_door_401"] = crop_v02(arr_v02, 1478, 206, 1575, 386, 130)
arch_frames["wall_blank"] = crop_v02(arr_v02, 1596, 206, 1724, 386, 130)
arch_frames["wall_windows"] = crop_v02(arr_v02, 1744, 206, 2048, 386, 130)
arch_frames["wall_pillar_lamp"] = crop_v02(arr_v02, 2070, 206, 2156, 386, 130)

# Grades limpas de v02 (zero cancela invadindo!)
arch_frames["fence_iron_v02_a"] = crop_v02(arr_v02, 384, 388, 550, 470, 130)
arch_frames["fence_iron_v02_b"] = crop_v02(arr_v02, 554, 388, 720, 470, 130)
arch_frames["fence_wall_panel"] = crop_v02(arr_v02, 725, 388, 888, 470, 130)
arch_frames["fence_iron_v02_c"] = crop_v02(arr_v02, 892, 388, 1080, 470, 130)

# Módulos limpos de v01 e props_sheet
arch_frames["facade_coffee_shop"] = clean_alpha_matte(im_v01.crop((425, 294, 620, 470)))
arch_frames["wall_fence_clean"] = clean_alpha_matte(im_v01.crop((1436, 305, 1764, 426)))
arch_frames["door_service_401"] = clean_alpha_matte(im_props.crop((1071, 695, 1161, 878)))
arch_frames["fence_mesh_clean"] = clean_alpha_matte(im_props.crop((840, 895, 1022, 1012)))
arch_frames["fence_iron_clean"] = clean_alpha_matte(im_props.crop((1038, 895, 1216, 1012)))

# Árvores e plantas exatas de props_sheet (linha 1: y=8..355)
arch_frames["tree_lush"] = clean_alpha_matte(im_props.crop((10, 8, 255, 355)))
arch_frames["tree_small"] = clean_alpha_matte(im_props.crop((260, 8, 396, 355)))
arch_frames["palm_tree"] = clean_alpha_matte(im_props.crop((397, 8, 535, 355)))
arch_frames["planter_hedge_long"] = clean_alpha_matte(im_props.crop((536, 175, 702, 345)))

# Caminhão limpo direto do original props_sheet (remove texto genérico BUGBUSTERS IT SOLUTIONS da lateral)
tr_orig = clean_alpha_matte(im_props.crop((15, 368, 463, 560))).convert("RGBA")
tr_arr = np.array(tr_orig)
bg_panel = tuple(int(c) for c in tr_arr[38, 198, :3]) + (255,)
td = ImageDraw.Draw(tr_orig)
td.rectangle([196, 42, 355, 118], fill=bg_panel)
td.rectangle([208, 66, 344, 94], fill=(24, 34, 52, 255), outline=(234, 179, 8, 255), width=2)
td.text((222, 74), "LOGISTICA PRODEB", fill=(248, 250, 252, 255))
arch_frames["truck_delivery_clean"] = tr_orig

# Reutiliza exclusivamente os frames comprovadamente limpos de stage01_r03_props_atlas
old_props_json = json.load(open(os.path.join(ROOT, "public/assets/processed/r03/stage01/stage01_r03_props_atlas.json")))
old_props_im = Image.open(os.path.join(ROOT, "public/assets/processed/r03/stage01/stage01_r03_props_atlas.png")).convert("RGBA")
reuse_verified_keys = [
    "planter_square", "planter_tall",
    "bench_wood", "trash_bin_tall", "street_lamp_single",
    "traffic_cone", "barrier_concrete_striped", "water_barrier_red",
    "metal_crowd_barrier", "sawhorse_barrier",
    "barrel_red", "barrel_blue",
    "car_suv_white", "car_pickup_red", "car_sedan_grey",
    "cable_crater_open", "manhole_open", "manhole_closed", "blue_glitch_puddle",
    "sign_estacionamento", "sign_carga_descarga", "sign_vaga_78", "sign_vaga_79", "sign_vaga_80",
    "crate_pallet_stack",
    "destruct_crate_01", "destruct_crate_02", "destruct_crate_03", "destruct_crate_04",
    "destruct_case_01", "destruct_case_02", "destruct_case_03", "destruct_case_04",
    "destruct_pallet_01", "destruct_pallet_02", "destruct_pallet_03", "destruct_pallet_04",
    "destruct_cone_01", "destruct_cone_02", "destruct_cone_03",
    "destruct_barrier_01", "destruct_barrier_02", "destruct_barrier_03",
    "ac_unit", "fire_cabinet", "electrical_box", "forklift_yellow"
]
for k in reuse_verified_keys:
    if k in old_props_json["frames"]:
        fr = old_props_json["frames"][k]["frame"]
        arch_frames[k] = trim_rgba(old_props_im.crop((fr["x"], fr["y"], fr["x"] + fr["w"], fr["y"] + fr["h"])), 15)

# ---------------------------------------------------------------------------
# 5. Atlas de Portões e Cancelas Transversais Separados (stage01_c2_gates_atlas)
# ---------------------------------------------------------------------------
gate_frames: dict[str, Image.Image] = {}

boom_closed_full = clean_alpha_matte(im_gates1.crop((15, 25, 355, 235)))
bc_arr = np.array(boom_closed_full)

# Pedestal amarelo limpo até a borda direita do poste (x=78), limpando apenas restos vermelho/branco da haste que sobressaiam
pedestal = bc_arr[:, :84].copy()
for yy in range(60, 115):
    for xx in range(74, 84):
        r, g, b, a = pedestal[yy, xx]
        if a > 0 and ((r > 180 and g < 80) or (r > 200 and g > 200 and b > 200)):
            pedestal[yy, xx] = [0, 0, 0, 0]
pedestal[:, 81:] = [0, 0, 0, 0]
gate_frames["boom_pedestal_base"] = trim_rgba(Image.fromarray(pedestal), 15)

# Braço listrado vermelho/branco limpo começando após o poste (x=92..) com tampa redonda cinza de dobradiça à esquerda
arm_arr = bc_arr[70:103, 90:].copy()
# Limpa quaisquer pixels residuais amarelos na esquerda do braço e desenha pino de dobradiça limpo
for yy in range(arm_arr.shape[0]):
    for xx in range(min(12, arm_arr.shape[1])):
        r, g, b, a = arm_arr[yy, xx]
        if a > 0 and r > 200 and g > 120 and b < 65:
            arm_arr[yy, xx] = [0, 0, 0, 0]
arm_im = Image.fromarray(arm_arr)
ad = ImageDraw.Draw(arm_im)
ad.ellipse([0, 3, 24, 29], fill=(98, 106, 124, 255), outline=(24, 28, 36, 255), width=2)
ad.ellipse([6, 9, 18, 23], fill=(42, 46, 58, 255))
gate_frames["boom_arm_bar"] = trim_rgba(arm_im, 15)

# Batente/receptor sul para a ponta da cancela
rec_w, rec_h = 38, 42
rec = Image.new("RGBA", (rec_w, rec_h), (0, 0, 0, 0))
rd = ImageDraw.Draw(rec)
rd.rectangle([4, 30, 34, 41], fill=(54, 58, 72, 255), outline=(18, 20, 28, 255), width=2)
rd.rectangle([8, 6, 30, 32], fill=(234, 179, 8, 255), outline=(28, 25, 23, 255), width=2)
rd.rectangle([10, 14, 28, 22], fill=(30, 32, 42, 255))
rd.rectangle([12, 2, 26, 8], fill=(249, 115, 22, 255), outline=(28, 25, 23, 255), width=1)
gate_frames["boom_receiver_post"] = rec

# Pilar único com listras amarelo/preto + giroflex de row2_sliding (para calçada norte)
sliding_full = clean_alpha_matte(im_gates1.crop((15, 265, 368, 475)))
sl_arr = np.array(sliding_full)
gate_frames["gate_pillar_post"] = trim_rgba(Image.fromarray(sl_arr[:, -44:]), 15)

# Batente/receptor sul compacto para portões deslizantes (não obstrui visualmente a pista quando OPEN)
sr_w, sr_h = 44, 48
sr = Image.new("RGBA", (sr_w, sr_h), (0, 0, 0, 0))
srd = ImageDraw.Draw(sr)
srd.rectangle([3, 34, 40, 47], fill=(48, 54, 68, 255), outline=(18, 20, 28, 255), width=2)
srd.rectangle([8, 10, 35, 36], fill=(74, 84, 104, 255), outline=(22, 26, 36, 255), width=2)
srd.polygon([(9, 26), (17, 12), (24, 12), (16, 26)], fill=(234, 179, 8, 255))
srd.polygon([(22, 26), (30, 12), (34, 12), (29, 26)], fill=(234, 179, 8, 255))
srd.rectangle([14, 3, 29, 11], fill=(245, 158, 11, 255), outline=(24, 24, 28, 255), width=2)
gate_frames["gate_south_receiver"] = sr

# Folha metálica transversal 2.5D alinhada ao vão vertical Norte<->Sul (height = 178 px)
leaf_w, leaf_h = 28, 178
leaf = Image.new("RGBA", (leaf_w, leaf_h), (0, 0, 0, 0))
ld = ImageDraw.Draw(leaf)
ld.rectangle([4, 0, 23, leaf_h - 1], fill=(56, 66, 84, 238), outline=(24, 28, 38, 255), width=2)
for yy in range(8, leaf_h - 8, 14):
    ld.rectangle([6, yy, 21, yy + 4], fill=(116, 128, 152, 255), outline=(30, 35, 48, 255), width=1)
ld.line([10, 4, 10, leaf_h - 5], fill=(168, 178, 198, 255), width=2)
ld.line([17, 4, 17, leaf_h - 5], fill=(92, 102, 122, 255), width=2)
ld.rectangle([7, leaf_h // 2 - 10, 20, leaf_h // 2 + 10], fill=(234, 179, 8, 255), outline=(30, 30, 38, 255), width=1)
gate_frames["gate_sliding_leaf_transversal"] = leaf

gate_frames["boom_gate_closed"] = boom_closed_full
gate_frames["sliding_gate_closed"] = sliding_full

pack_atlas(
    arch_frames,
    os.path.join(OUT_DIR, "stage01_c2_arch_atlas.png"),
    os.path.join(OUT_DIR, "stage01_c2_arch_atlas.json"),
    pad=4,
    max_w=2048
)
pack_atlas(
    gate_frames,
    os.path.join(OUT_DIR, "stage01_c2_gates_atlas.png"),
    os.path.join(OUT_DIR, "stage01_c2_gates_atlas.json"),
    pad=4,
    max_w=1024
)
hor_seamless.save(os.path.join(PREVIEW_DIR, "final_horizon.png"))
print("Pipeline R03-C2 v2 concluído!")
