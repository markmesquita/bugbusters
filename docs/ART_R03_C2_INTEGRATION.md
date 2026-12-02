# BUGBUSTERS — ART-R03-C2 — Manifesto e integração

Status: produção complementar encerrada; homologação gráfica e integração pendentes.
Base: inventário de 19 PNGs informado pelo PO; classificação por nome e histórico visual, não por inspeção dos arquivos locais renomeados.

## Manifesto de uso

| Arquivo | Classe | Uso |
|---|---|---|
| stage01_cafeteria_facade.png | candidato | Zona 1, fachada única; verificar fundo e floreiras |
| stage01_parking_structure.png | candidato condicionado | Zona 2; separar cobertura/pilares dianteiros, fundo e piso para oclusão correta |
| stage01_parking_tileset_v01.png | complementar | selecionar módulos íntegros |
| stage01_parking_tileset_v02.png | complementar | selecionar módulos íntegros sem duplicação |
| stage01_ground_transitions_sheet.png | candidato | rampas, meios-fios, vagas e transições; verificar continuidade e projeção |
| stage01_prodeb_facade.png | candidato | Zona 3, única fachada institucional; usar marca oficial |
| stage01_security_booth.png | candidato | Zona 3, guarita independente |
| stage01_service_building.png | candidato | Zona 2, setor de serviços; portas fixas não são passagens |
| stage01_urban_props_variant_sheet.png | complementar | extrair objetos isolados conforme necessidade |
| stage01_parallax_sunset_skyline.png | candidato | fundo único, evitar repetição do sol |
| stage01_urban_props_c2_sheet.png | complementar | excluir marcas incorretas, revisar recortes |
| stage01_vegetation_parallax_sheet.png | candidato | recortes isolados, rejeitar copas cortadas |
| stage01_perimeter_modular_sheet.png | candidato | muros, grades, pilares; verificar continuidade e colisão |
| reference_prodeb_campus_entrance.png | referência somente | não carregar no gameplay |
| reference_stage01_boss_arena.png | referência somente | não carregar no gameplay |
| reference_stage01_cafeteria_street.png | referência somente | não carregar no gameplay |
| review_unknown_01.png | quarentena | identificar por inspeção visual |
| review_vehicle_sheet_v01.png | quarentena | identificar orientação dos veículos |
| review_vehicle_sheet_v02.png | quarentena | identificar orientação dos veículos |

Nenhum candidato é homologado automaticamente. Preservar originais e registrar hash, dimensões, alfa, bounding box, origem, escala uniforme, footprint, categoria física e uso por zona. Não incorporar imagens de referência ao runtime.

## Despacho ao Cursor — integração ART-R03-C2

Enviar somente quando a rodada R03-C2-STAGE01-LEVEL-DESIGN tiver terminado e seu resultado tiver sido conciliado. Não iniciar execução concorrente nem sobrescrever trabalho local. Se a rodada atual já resolveu algum requisito, preservar a solução e evitar retrabalho. Este despacho complementa, não substitui, os requisitos de física, salto, chefão e conclusão da R03-C2.

1. Localizar assets/originals/art-r03-c2/ e confrontar o manifesto com os 19 arquivos reais. Identificar visualmente os três review_*; nomear as folhas de veículos por orientação real; manter desconhecidos em quarentena. Registrar lacunas, inclusive referências conceituais das três zonas caso ausentes. Não inventar correspondências.
2. Preservar assets anteriores, escala de Robério de 172 px, caminhada, corrida, combate, hazards e demais critérios aprovados pelo PO. Preservar código e resultados válidos da R03-C2. Executar baseline Git, typecheck e build.
3. Auditar alfa e recortes, rejeitar sprites incompletos, corrigir halos sem apagar cores internas. Verificar perspectiva e dimensões relativas. Separar elementos dianteiros da cobertura do estacionamento e colisores dos pilares; se não for possível, manter área inacessível claramente indicada ou solicitar asset específico. Não usar panorama com objetos interativos incorporados.
4. Elaborar planta funcional conectada das três zonas. Referência inicial de largura 6400 px: zona 1 0–2048, zona 2 2048–4352, zona 3 4352–6400. Ajustar justificadamente ao gameplay. Zona 1: cafeteria, calçada, via e mobiliário contextualizado. Zona 2: estacionamento com vagas orientadas de acordo com os veículos, corredores, setor de serviços e acessos. Zona 3: sede única PRODEB, guarita conectada a grades e portões, pátio amplo e arena. PLAC é sistema; CSOL-4 é coordenação. Não repetir fachadas ou guaritas. Usar logos oficiais quando disponíveis.
5. Criar montagem estática navegável por câmera, sem combate, com escala real e herói de referência. Entregar panorama integral, screenshots de cada zona, planta com polígonos caminháveis e sobreposição F3. Parar neste gate visual para aceite explícito do PO antes de consolidar a nova geometria no gameplay. É permitido testar geometria preliminar em cena isolada; não declarar fase homologada.
6. Após aceite do layout, integrar geometria e oclusão no mapa real, validar veículos, pilares, grades, cancelas, buracos, rampas e limites. Separar barreira lógica de colisor físico. Testar por controles normais, incluindo corrida, diagonal, salto, knockback e especiais. Não esconder bloqueios com arte ou usar colisores invisíveis sem justificativa visual.
7. Reintegrar eventos, inimigos e Capitão Timeout; preservar correções válidas do salto, boss e progressão da C2. Executar partidas completas dos três heróis por controles reais, sem teletransporte, alterações diretas de estado ou scene.update manual para comprovar vitória. Validar os 13 PASS anteriores, 4 FAIL e 3 pendências, além das falhas novas do PO. Testar build e typecheck. Não iniciar fase 2 nem interface arcade nesta rodada.

## Evidências

Em artifacts/ART-R03-C2-INTEGRATION/: manifesto final, relatório de recortes, planta funcional, panorama integral, imagens F3 on/off, screenshots por zona, relatório de lacunas, comparação antes/depois e rastreabilidade do playtest. Após gate visual e integração, incluir gravações contínuas de gameplay e logs de testes. Atualizar GDD, catálogo, decisões, handoff e roadmap.

Status da primeira etapa: BUGBUSTERS|ART-R03-C2-INTEGRATION|LAYOUT_READY/PARTIAL/BLOCKED|PO_LAYOUT_VALIDATION_PENDING
Status após integração autorizada: BUGBUSTERS|ART-R03-C2-INTEGRATION|READY/PARTIAL/BLOCKED|BUILD_OK/BUILD_FAIL|PO_VALIDATION_PENDING
