# REGRESSION_REPORT — R03-C2, R03-C3, R04.03, R04.04 e demais invariantes

Todas as execuções no HEAD da branch `r03-c4-camera-npc-mobile-experience` (Chrome real via CDP, teclas/toques reais). Saídas redirecionadas para `regression/` (sem sobrescrever artefatos das rodadas anteriores); logs em `logs/regr_*.log`.

| Suíte | Comando | Resultado |
|---|---|---|
| **R04.04** (identificação + Character Select; A, B, B2, B3, B4) | `R0404_ART_DIR=… node scripts/validate-r04-04.mjs` | **77/78**. Única falha: `L03` (tweens do menu 16→17; amostragem com tolerância +2). Reexecução isolada do grupo `B2`: **4/4** (L03 `17→16`) no código atual **e** no baseline (`19→19`). Classificada como intermitência de medição (`TEST_RELIABILITY_REPORT.md` #10). Sem vazamento: children 34→34, listeners 163→163, nós 125→125, heap +0,4 MB |
| **R04.03 / R04-ARCADE-EXPERIENCE** | `R04_ART_DIR=… node scripts/validate-r04-arcade.mjs` | **34 passou, 0 falhou** |
| **R03-C2** (queda em bueiro, salto limpo, portão/pilares, PLAC/RDM) | `R03C2_ART_DIR=… node scripts/validate-r03-c2-regressions.mjs` | 4/4 `passed: true`; `placRdmSupport.triggered: true`; resultados idênticos ao artefato original da R03-C2 (a harness teve de ser atualizada para iniciar a fase direto) |
| **R03-C3 destrutíveis** (props, colisão pós-destruição, hidrante) | `validate-r03-c3-breakables.mjs <herói>` | Róberio, Carlos, Mark: **TODOS OS CENÁRIOS OK** |
| **R03-C3 orientação de texto / TextSafeFacing** | `validate-r03-c3-text-orientation.mjs <herói>` | Róberio, Carlos, Mark: **TODOS OS CHECKS OK** |
| **R03-C3 fluxo completo Fase 1** (menu → identificação → Character Select → fase → chefe → vitória) | `validate-r03-c3-regression.mjs <herói>` | Róberio: vitória, HP 73, 69,6 s; Mark: vitória, HP 58, 61,8 s; **Carlos: vitória, HP 19, 86,1 s** (tentativa 1 falhou por timeout de harness com `loadavg` 130; tentativa 2 OK) |
| Pulos, colisões, 172 px (escala), cancelas, buracos | cobertos pelas suítes acima + sessões completas por toque/teclado | OK |
| Balanceamento | nenhum atributo/dano/HP/velocidade alterado (`git diff d111fd3 HEAD` em entidades: só parâmetro `source` e telemetria) | inalterado |
| Eventos narrativos | matriz 120/120, Luciano 30/30, tempos 18/18 | OK |
| Capitão Timeout | derrotado em todas as sessões de vitória (teclado e toque) | OK |
| Mark JSON (`attack_json_burst_03`) | `public/assets`/`assets` sem diff desde `d111fd3` | idêntico (comparador de pixels indisponível sem `PIL`) |
| Fase 1 completa | 3 heróis por teclado + 3 sessões por toque | concluída |
| `pnpm typecheck` / `pnpm build` | | exit 0 / exit 0 (`typecheck.log`, `build.log`) |

## Mudanças de comportamento intencionais (não são regressões)

1. Renata/João/Luciano passam a ter entrada/saída caminhando, falas mais longas e permanência mínima (decisões do PO nesta rodada).
2. Renata só dispara após João concluir (antes: `hx ≥ 3380` empilhava ondas).
3. `setArenaBounds` restringe de forma gradual ("catraca"), nunca excluindo o jogador.

## Observação

A harness de regressão da R03-C2 estava desatualizada em relação ao fluxo R04.04 (Enter até iniciar); foi corrigida sem alterar as asserções.
