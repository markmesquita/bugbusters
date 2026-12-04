# BUGBUSTERS — complemento artístico Fase 02

Extrair na raiz do repositório. Este pacote é aditivo e não substitui os cinco PNGs originais nem seu manifesto.

- PNG parallax_far: fundo distante, scrollFactorX inicial 0.20–0.35 (calibrar); mascarar nas aberturas arquitetônicas, sem colisão. Não presumir repetição sem emenda.
- PNG foreground_sheet: folha de módulos; recortar individualmente e remover o quadriculado incorporado (RGB, não alfa real). Elementos físicos/oclusão vinculada ao mapa: scrollFactorX=1.0, Y-sort e colisões coerentes; somente ornamentos sem colisão podem usar 1.05–1.10. Evitar ocultar heróis, HUD e controles.
- Preservar originais; gerar atlas RGBA e JSON no pipeline existente. Escala Robério=172 px=1 U. Validar recortes, halos, pivôs e orientação.
- Não substituir mapas ou panoramas existentes.

## Inimigos
Folhas inéditas, propostas visuais para validação do PO. Não são atlas Phaser prontos. Linhas de cima para baixo: IDLE, WALK (deslocamento flutuante no vírus), RUN, ATTACK, HURT, DEATH.
Null Pointer: 6/6/6/6/4/6 quadros visíveis. Vírus de Memória: 3/6/6/6/4/6 quadros visíveis. Não presumir grade regular; conferir limites visualmente, ignorar células vazias, normalizar pivô e escala sem esticar. Preservar partículas de glitch; remover apenas fundo e sombras artificiais conforme pipeline. Adaptar nomes de frames ao runtime existente, sem alterar atributos nem balanceamento. Substituir somente os atlas provisórios correspondentes após validação visual.
