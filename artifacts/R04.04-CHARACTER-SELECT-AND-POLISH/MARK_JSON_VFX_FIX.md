# MARK_JSON_VFX_FIX — Correção do efeito `<JSON>` (frame `attack_json_burst_03`)

## 1. Investigação (antes de qualquer alteração)
| Etapa | Achado |
|---|---|
| Original (`assets/originals/mark_sheet.png.jpeg`, **não modificado**) | O efeito está **completo**: bbox do efeito na folha = 480×460 px, e o recorte **não toca** a borda da célula (`originalTouchesCellEdge: left=false, right=false`). |
| Pipeline R02 (`process-heroes-r02.py`) | Normaliza cada pose numa célula simétrica de **560 px** com o eixo do tronco na âncora (137). Como o efeito está à frente do herói, a borda direita do recorte cai em `u = 143 + 480 = 623 > 560` ⇒ **63 px cortados** pela célula (`clippedPx: 63`). |
| Pipeline R03-C1 (`process-assets-r03-c1.py`) | Reaproveitou o frame R02 já truncado (extras `r02_extra_frames`) e o reduziu por **0,35 (161/460)**; o atlas herdou o corte. |
| Efeito colateral | O frame antigo tinha um traço vertical escuro de 1 px na borda esquerda (resíduo do pé do frame vizinho). |
| Modelo | A recomposição determinística reproduz 97,73% do frame antigo (diferença só na região cortada) ⇒ o modelo geométrico está correto. |

Conclusão: **os pixels originais existem**; a correção é de recorte/normalização, não de redesenho. Nenhum efeito foi recomposto em pixel art, nenhum sprite sheet novo foi gerado.

## 2. Correção
Script determinístico e idempotente: `scripts/fix-mark-json-vfx-r04-04.py` (usa o tag git `checkpoint-r03-c3-pre-r04-04` para validar o modelo contra o frame antigo).
- Reaplica exatamente a geometria R02/R03 (âncora, base nos pés, escala 161/460, LANCZOS) sobre tela de 640 px (múltiplo de 20 ⇒ reamostragem idêntica).
- Novo frame **272×220** (eixo no centro, `x=136`; margens: esquerda 86 px, direita 13 px), célula livre **x=960, y=1760** do atlas (1440×1980, sem mudar o tamanho).
- **Pivot preservado** `(0.5, 1.0)`; **escala de jogo inalterada** (mesma escala 161/460; o corpo segue o mesmo modelo geométrico que reproduz 97,73% do frame antigo — a diferença é justamente a área antes cortada e o resíduo removido — apenas com o eixo deslocado para o centro da nova célula).
- Resíduo à esquerda removido.
- `public/assets/processed/r03/heroes/hero_mark_r03_atlas.{png,json}` atualizados (somente esse frame; `meta.patches` registra a rodada).
- Atlas `__left`: regenerado por `scripts/process-text-safe-atlases-r03-c3.py` — o texto `<JSON>` é restaurado com **máscara ciano** (somente os pixels do texto, não os dedos), na posição espelhada, **sem espelhar o texto**; `text_regions.json` atualizado; depuração em `text_regions_debug/hero_mark_r03_atlas.png`.

## 3. Verificação
Script: `scripts/compare-mark-json-vfx-r04-04.py` → `mark_json_compare.json` (`passed: true`).
| Verificação | Resultado |
|---|---|
| Frames do atlas (antes/depois) | 52 / 52 |
| Entradas JSON alteradas | somente `attack_json_burst_03` |
| `meta` do JSON | igual (exceto o novo campo `patches`) |
| Pivot antes/depois | `(0.5, 1.0)` / `(0.5, 1.0)` |
| Outros 51 frames — atlas direito | **0 diferenças de pixel** |
| Outros 51 frames — atlas `__left` | **0 diferenças de pixel** |
| Pixels do atlas fora das células antiga/nova | **idênticos** (bbox de diferença: nenhuma) |
| Demais atlas `__left` | inalterados (verificado na rodada: bit-idênticos) |
| Texto espelhado | não: o `__left` usa pixels originais não espelhados; em jogo `flipX=false` |

## 4. Evidência visual
- Antes/depois ampliado (4×), **direita**: `visuals/mark_json_antes_depois_direita.png`.
- Antes/depois ampliado (4×), **esquerda** (atlas `__left`): `visuals/mark_json_antes_depois_esquerda.png`.
- Em jogo (Chrome real, quadro congelado em `attack_json_burst_03`, direita e esquerda): `visuals/mark_json_em_jogo_direita_esquerda.png` (origem: `regression_r03c3/screenshots/vfx_text_mark_{right,left}.png`).
- Teste automatizado de orientação (`validate-r03-c3-text-orientation.mjs mark`): `T3` PASS nas duas direções (`textureKey` `hero_mark_r03_atlas` à direita; `hero_mark_r03_atlas__left` com `flipX=false` à esquerda); nenhum `Phaser.Text` espelhado.
- Efeito não é cortado por atlas ou render: o `<JSON>` completo aparece em jogo com margem de 13 px à direita da célula.

## 5. Limitações
- Os PNGs originais de referência não foram editados (conforme exigido).
- Não foi gerado nenhum Mark sprite sheet novo; o conteúdo corrigido vem 100% do original.
