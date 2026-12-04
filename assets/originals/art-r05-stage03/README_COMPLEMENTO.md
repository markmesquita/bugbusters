# BUGBUSTERS — complemento artístico Fase 03

Extrair na raiz do repositório. Este pacote é aditivo e não substitui os cinco PNGs originais nem seu manifesto.

- PNG parallax_far: fundo distante, scrollFactorX inicial 0.20–0.35 (calibrar); mascarar nas aberturas arquitetônicas, sem colisão. Não presumir repetição sem emenda.
- PNG foreground_sheet: folha de módulos; recortar individualmente e remover o quadriculado incorporado (RGB, não alfa real). Elementos físicos/oclusão vinculada ao mapa: scrollFactorX=1.0, Y-sort e colisões coerentes; somente ornamentos sem colisão podem usar 1.05–1.10. Evitar ocultar heróis, HUD e controles.
- Preservar originais; gerar atlas RGBA e JSON no pipeline existente. Escala Robério=172 px=1 U. Validar recortes, halos, pivôs e orientação.
- Não substituir mapas ou panoramas existentes.
