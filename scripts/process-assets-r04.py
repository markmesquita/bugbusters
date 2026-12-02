#!/usr/bin/env python3
"""
Pipeline não destrutivo da R04.03-V3-ARCADE-EXPERIENCE.

Origem (INTOCADA): assets/originals/art-r04/
Destino (runtime):  public/assets/ui/{intro,menu}/  (+ splash.png já versionado em public/assets/ui/)

Regras:
- Não redesenha nem recolore logotipos (apenas reamostragem LANCZOS para o tamanho de uso).
- logo_csol4.jpg (2200x640) -> PNG 1100x320 (metade da resolução; suficiente para a placa de 1280x720).
- logo_plac.png (200x130, RGBA) -> copia o canal alfa original, sem ampliar (a amostra oficial é de baixa resolução).
- logo_prodeb_hires.png (631x255, RGBA) -> logo_prodeb.png (versão de maior resolução da marca oficial).
- logo_bugbusters.png (342x101, RGBA) -> cópia.
- title_background.png (1672x941) -> menu_background.png 1280x720 (cover, LANCZOS) usado apenas como fundo do menu.
- splash.png é a arte oficial da Title Screen e é carregada sem alterações.

Uso: python3 scripts/process-assets-r04.py [--out DIR]
"""
import argparse
import os

from PIL import Image

SRC = os.path.join("assets", "originals", "art-r04")


def cover(im: Image.Image, w: int, h: int) -> Image.Image:
    scale = max(w / im.width, h / im.height)
    nw, nh = round(im.width * scale), round(im.height * scale)
    im = im.resize((nw, nh), Image.LANCZOS)
    left, top = (nw - w) // 2, (nh - h) // 2
    return im.crop((left, top, left + w, top + h))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join("public", "assets", "ui"))
    out = ap.parse_args().out
    os.makedirs(os.path.join(out, "intro"), exist_ok=True)
    os.makedirs(os.path.join(out, "menu"), exist_ok=True)

    csol = Image.open(os.path.join(SRC, "logo_csol4.jpg")).convert("RGB")
    csol.resize((1100, 320), Image.LANCZOS).save(os.path.join(out, "intro", "logo_csol4.png"), optimize=True)

    Image.open(os.path.join(SRC, "logo_plac.png")).convert("RGBA").save(os.path.join(out, "intro", "logo_plac.png"), optimize=True)
    Image.open(os.path.join(SRC, "logo_prodeb_hires.png")).convert("RGBA").save(os.path.join(out, "intro", "logo_prodeb.png"), optimize=True)
    Image.open(os.path.join(SRC, "logo_bugbusters.png")).convert("RGBA").save(os.path.join(out, "menu", "logo_bugbusters.png"), optimize=True)
    cover(Image.open(os.path.join(SRC, "title_background.png")).convert("RGB"), 1280, 720).save(
        os.path.join(out, "menu", "menu_background.png"), optimize=True
    )
    print(f"Assets R04 gerados em {out}")


if __name__ == "__main__":
    main()
