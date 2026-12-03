#!/usr/bin/env python3
"""R04.04 — Comparação ampliada antes/depois do efeito <JSON> do Mark e prova de que nada além dele mudou.

"Antes" = atlas do checkpoint git `checkpoint-r03-c3-pre-r04-04`; "depois" = atlas atual do working tree.
Saídas em artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/visuals/ e mark_json_compare.json.
"""
import io
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

TAG = 'checkpoint-r03-c3-pre-r04-04'
FRAME = 'attack_json_burst_03'
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'artifacts/R04.04-CHARACTER-SELECT-AND-POLISH'
VIS = OUT / 'visuals'
VIS.mkdir(parents=True, exist_ok=True)

RIGHT_PNG = 'public/assets/processed/r03/heroes/hero_mark_r03_atlas.png'
RIGHT_JSON = 'public/assets/processed/r03/heroes/hero_mark_r03_atlas.json'
LEFT_PNG = 'public/assets/processed/r03_c3/text_safe/hero_mark_r03_atlas__left.png'


def git_blob(path):
    return subprocess.check_output(['git', 'show', f'{TAG}:{path}'], cwd=ROOT)


def old_img(path):
    return Image.open(io.BytesIO(git_blob(path))).convert('RGBA')


def new_img(path):
    return Image.open(ROOT / path).convert('RGBA')


old_json = json.loads(git_blob(RIGHT_JSON))
new_json = json.loads((ROOT / RIGHT_JSON).read_text())


def rect(j, name):
    f = j['frames'][name]['frame']
    return (f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h'])


def crop(img, j, name):
    return img.crop(rect(j, name))


def font(size):
    for p in ('/System/Library/Fonts/Menlo.ttc', '/System/Library/Fonts/Helvetica.ttc'):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default()


def checker(w, h, c1=(26, 32, 52, 255), c2=(36, 44, 70, 255), s=16):
    im = Image.new('RGBA', (w, h), c1)
    d = ImageDraw.Draw(im)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if (x // s + y // s) % 2:
                d.rectangle([x, y, x + s - 1, y + s - 1], fill=c2)
    return im


def panel(frame_img, title, scale, cell_w, cell_h, pivot_x, show_bounds=True):
    """Frame ampliado sobre xadrez, com a borda da célula e o pivot desenhados."""
    big = frame_img.resize((frame_img.width * scale, frame_img.height * scale), Image.NEAREST)
    bg = checker(cell_w * scale, cell_h * scale + 40)
    bg.alpha_composite(big, (0, 40))
    d = ImageDraw.Draw(bg)
    d.text((8, 8), title, fill=(250, 204, 21, 255), font=font(18))
    if show_bounds:
        d.rectangle([0, 40, frame_img.width * scale - 1, 40 + frame_img.height * scale - 1], outline=(125, 211, 252, 255), width=2)
        px = int(pivot_x * frame_img.width * scale)
        d.line([px, 40, px, 40 + frame_img.height * scale], fill=(248, 113, 113, 200), width=1)
    bb = frame_img.getbbox()
    return bg, bb


def compare(direction, old_png, new_png, label):
    o = old_img(old_png)
    n = new_img(new_png)
    fo = crop(o, old_json, FRAME)
    fn = crop(n, new_json, FRAME)
    cell_w = max(fo.width, fn.width)
    cell_h = max(fo.height, fn.height)
    scale = 4
    po, bo = panel(fo, f'ANTES ({label}) {fo.width}x{fo.height} — texto cortado', scale, cell_w, cell_h, old_json['frames'][FRAME]['pivot']['x'])
    pn, bn = panel(fn, f'DEPOIS ({label}) {fn.width}x{fn.height} — <JSON> completo', scale, cell_w, cell_h, new_json['frames'][FRAME]['pivot']['x'])
    sheet = Image.new('RGBA', (po.width + pn.width + 24, max(po.height, pn.height)), (10, 14, 28, 255))
    sheet.alpha_composite(po, (0, 0))
    sheet.alpha_composite(pn, (po.width + 24, 0))
    path = VIS / f'mark_json_antes_depois_{direction}.png'
    sheet.convert('RGB').save(path)
    return {'file': str(path.relative_to(ROOT)), 'oldBBox': bo, 'newBBox': bn, 'oldFrame': list(rect(old_json, FRAME)), 'newFrame': list(rect(new_json, FRAME))}


report = {'tag': TAG, 'frame': FRAME}
report['right'] = compare('direita', RIGHT_PNG, RIGHT_PNG, 'sprite virado à DIREITA')
report['left'] = compare('esquerda', LEFT_PNG, LEFT_PNG, 'sprite virado à ESQUERDA (atlas __left)')

# --- nada além do efeito mudou ------------------------------------------------
old_names = set(old_json['frames'])
new_names = set(new_json['frames'])
changed_json = [k for k in sorted(old_names & new_names) if old_json['frames'][k] != new_json['frames'][k]]
check = {
    'framesOld': len(old_names),
    'framesNew': len(new_names),
    'jsonEntriesChanged': changed_json,
    'jsonMetaEqualExceptPatches': {k: v for k, v in old_json.get('meta', {}).items()} == {k: v for k, v in new_json.get('meta', {}).items() if k != 'patches'},
    'pivotOld': old_json['frames'][FRAME]['pivot'],
    'pivotNew': new_json['frames'][FRAME]['pivot'],
}

for key, (op, np_) in {'right': (RIGHT_PNG, RIGHT_PNG), 'left': (LEFT_PNG, LEFT_PNG)}.items():
    o = old_img(op)
    n = new_img(np_)
    same_size = o.size == n.size
    diffs = []
    for name in sorted(old_names & new_names):
        if name == FRAME:
            continue
        a = crop(o, old_json, name)
        b = crop(n, new_json, name)
        if a.size != b.size or ImageChops.difference(a, b).getbbox() is not None:
            diffs.append(name)
    # pixels do atlas fora das duas células do efeito (antiga e nova) devem ser idênticos
    mask_old = rect(old_json, FRAME)
    mask_new = rect(new_json, FRAME)
    a = o.copy()
    b = n.copy()
    for im in (a, b):
        d = ImageDraw.Draw(im)
        d.rectangle([mask_old[0], mask_old[1], mask_old[2] - 1, mask_old[3] - 1], fill=(0, 0, 0, 0))
        d.rectangle([mask_new[0], mask_new[1], mask_new[2] - 1, mask_new[3] - 1], fill=(0, 0, 0, 0))
    outside = ImageChops.difference(a, b).getbbox() if same_size else 'tamanhos diferentes'
    check[key] = {
        'atlasSizeEqual': same_size,
        'otherFramesPixelDifferent': diffs,
        'otherFramesCompared': len(old_names & new_names) - 1,
        'diffBBoxOutsideEffectCells': outside,
    }

report['unchangedCheck'] = check
report['passed'] = (
    not check['jsonEntriesChanged'] or check['jsonEntriesChanged'] == [FRAME]
) and all(check[k]['otherFramesPixelDifferent'] == [] and check[k]['diffBBoxOutsideEffectCells'] in (None,) for k in ('right', 'left')) and check['pivotOld'] == check['pivotNew']
(OUT / 'mark_json_compare.json').write_text(json.dumps(report, indent=2, ensure_ascii=False))
print(json.dumps(report, indent=2, ensure_ascii=False))
