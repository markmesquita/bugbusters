# REGRESSION_REPORT — R03-C3-STAGE01-BREAKABLES-UI-FIX

Script: `scripts/validate-r03-c3-regression.mjs <hero>`. Fluxo real: Title → Enter → Menu → Enter → Enter → CharacterSelect → seta → Enter → Fase 1, seguido de `autoplayStage01` (bot com teclas reais) até a conclusão. Durante a partida o script audita `Text` espelhado, coerência do atlas `__left` e estado dos destrutíveis.

## Resultado final

| Item | Róberio | Carlos | Mark |
|---|---|---|---|
| Fase 1 inicia pelo fluxo normal | OK | OK | OK |
| Estados visitados | até `STAGE_COMPLETED` | até `STAGE_COMPLETED` | até `STAGE_COMPLETED` |
| Boss derrotado / vitória | Sim | Sim | Sim |
| Zonas 1 → 2 → 3 | OK | OK | OK |
| Quedas em buraco (`fallCount`) | 0 | 0 | 0 |
| HP final | 95 / 140 | 9 / 110 | 102 / 125 |
| Pontos | 11.054 | 12.577 | 12.210 |
| Texto espelhado detectado | 0 | 0 | 0 |
| Violações de facing | 0 | 0 | 0 |
| Erros de console / requests falhos | 0 / 0 | 0 / 0 | 0 / 0 |
| Props quebrados durante o jogo real (bot, incidental) | 4 | 3 | 3 |

HP máximo do Mark é 125 no código (errata ADR-016: os docs da R03-C2 dizem 120).

## Ocorrência registrada: 1 morte do bot com Carlos

Na primeira execução com Carlos (`regression_results_carlos_run1_bot_morreu.json`), o autoplay **morreu na Zona 2** (`gameOver`, HP 0, `ZONE2_RENATA_SUPPORT`). Foram feitas mais duas execuções:

| Execução | Resultado |
|---|---|
| 1 | Falha: bot morreu na Zona 2 |
| 2 | OK, `STAGE_COMPLETED`, HP final 43 |
| 3 | OK, `STAGE_COMPLETED`, HP final 9 (resultado salvo em `regression_results_carlos.json`) |

Avaliação: o autoplay é um bot de teclado sem esquiva inteligente, e a própria R03-C2 registrou Carlos terminando com 11/110 (margem mínima) com o mesmo bot. A morte não envolve colisão, progressão ou boss (zero violações, zero erros de console), e a R03-C3 não alterou balanceamento, level design ou IA. Não foi feita comparação A/B com o baseline sem as alterações, então **não é possível afirmar por medição** que a taxa de morte do bot é idêntica à da R03-C2. Fica como ponto para o PO observar em playtest humano com Carlos.

## O que foi verificado como não regredido

- Progressão: máquina de estados completa até `STAGE_COMPLETED` nos 3 heróis.
- Colisão: props sólidos intactos (S8); props quebrados deixam de bloquear; nenhuma queda inesperada.
- Boss: `BOSS_INTRO → BOSS_FIGHT → BOSS_DEFEATED`, com `TIME_FREEZE` observado nos 3 heróis.
- Abertura, menu, título e R04: não modificados (apenas `PreloadScene` ganhou o preload dos atlases `__left`).
- `pnpm typecheck` e `pnpm build`: OK (`typecheck.log`, `build.log`).

Vídeo de gameplay real: `videos/GAMEPLAY_STAGE01_ROBERIO.mp4` (≈61 s, 730 frames). Screenshots: `screenshots/regression_*`.
