# BUGBUSTERS — ART-R05-STAGE04

**Status:** pacote de originais e recortes para integração, não atlas runtime homologados.

Extrair na raiz do repositório. GDD oficial: Data Center & Infraestrutura da PRODEB: Corredor Frio (Drone Erro 500 e Trojan), Sala dos Geradores (Zé da Infra, RTM, Luciano/Rádio RDM/Blindado se existir corredor de serviço compatível), Subestação Principal (Mecha-Mainframe Sobrecarregado).

## Cenário
- `stage04_reference_panorama.png`: três faixas horizontais de referência; NÃO esticar como fundo único nem empilhar como mapa.
- `stage04_background_architecture_z1..z3.png`: paredes contínuas de cada zona; preservar junções, abertura e escala. `modules/` contém recortes auxiliares; conferir junções antes de usar.
- `stage04_floor_z1..z3.png`: amostras de piso, não tiles seamless certificados; montar faixa caminhável em escala de Robério 172 px = 1 U; evitar esticar a perspectiva.
- `stage04_parallax_far_z1..z3.png`: recortes independentes de infraestrutura distante; não seamless, não repetir em mosaico. Usar somente atrás de aberturas reais com máscara no mundo, scrollFactor sugerido 0.20–0.35. As camadas z2/z3 são recortes de baixa resolução de arte ambiental conceitual; se ficarem inadequadas, deixar fundo opaco em vez de repetir ou esticar. Não criar céu ou skyline interior.
- Paredes, piso, portas, colisores, trilhos, oclusores físicos: scrollFactor 1.0. Foreground decorativo opcional não pode ocultar gameplay.
- `stage04_props_sheet.png` e folhas específicas: originais com fundo verde incorporado; aplicar chroma key preservando brilhos azuis e amarelos, recortar por componente, verificar halo e pivô.
- Rack e caixa Homologação: dois estados visuais originais (intacto e danificado/colapsado), não três estados exclusivos. Gerar terceiro estado somente com fragmentos/poeira e fade, sem usar caixa de madeira F1. Armário fechado/aberto não significa necessariamente destruição.
- Barreira RTM: postes e fita, mais arco elétrico separado; colisão e estado de liberação devem coincidir com VFX.
- Definir faixa veicular de serviço contínua e livre de obstáculos somente na zona 2 se compatível com planta; nunca circular em racks ou calçada; se impossível, registrar divergência e manter apoio RDM sem veículo até decisão PO.
- Não usar logos gerados ou nomes inventados; usar logotipo oficial já existente.

## Personagens
- Reutilizar os três heróis, Luciano e Blindado PLAC dos atlas oficiais R03 (ASSET_CATALOG).
- Zé da Infra e Mecha-Mainframe: JPEG oficiais localizados no Git em assets/originals/ze_infra_sheet.png.jpeg e mecha_mainframe_sheet.png.jpeg, incluídos também nesta pasta para garantir disponibilidade; processar sem redesign.
- Trojan: assets/originals/art-r03/enemy_trojan_horse_sheet.png confirmado via leitura do Git; reutilizar, não duplicar.
- Drone 500: recorte PNG da segunda linha do enemies_group2_sheet.png.jpeg oficial (quatro poses: repouso, deslocamento, disparo, explosão). O PNG individual catalogado enemy_flying_drone_sheet.png retornou 404. Não fingir seis frames inéditos; construir loops/efeitos com as poses oficiais; se a engine exigir mais quadros, mapear/reutilizar explicitamente e documentar. Preservar visor 500 na orientação esquerda.
- Originais JPEG não possuem alfa real. Conferir recortes e animações reais antes de montar atlas.

## Aceite
Validar visualmente composição das três zonas, parallax mascarado, escala, estados destrutíveis, barreira RTM, saída NPCs antes do boss, suporte RDM, derrotabilidade do Mecha, transição F3→F4, build/typecheck, desktop e touch. Não declarar homologação visual sem playtest.
