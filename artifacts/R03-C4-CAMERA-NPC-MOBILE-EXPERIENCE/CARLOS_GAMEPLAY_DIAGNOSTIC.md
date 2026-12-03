# CARLOS_GAMEPLAY_DIAGNOSTIC — por que Carlos não concluía a Fase 1 (0/14)

## 1. Método

- Script `scripts/diagnose-r03-c4-gameplay.mjs` (fluxo real: Title → menu → identificação → Character Select → Stage 01; autoplay por **teclas reais** via CDP; sem `teleportHero`, sem `damageAllEnemies`, sem alterar HP, colisões, timer ou atributos).
- Telemetria adicionada (somente leitura; não altera gameplay): `HeroEntity.damageLog` (instante, fonte, quantidade, HP após, x do herói, x da fonte), exposta em `getState().damageLog`. Fontes: `INIMIGO_<kind>`, `PROJETIL`, `BALAO_DE_ESCOPO`, `CHEFE_SOCO`, `CHEFE_SLAM`, `CHEFE_CONGELAMENTO`, `QUEDA_BURACO`, `CURA`.
- Amostragem a cada ~700 ms: HP, zona, estado de progressão, x do herói, `camScrollX`, inimigos ativos, estado do herói, ciclo de vida de João/Renata/Luciano, FPS (`loop.actualFps`) e `loadavg` do host.
- **Baseline** = checkpoint `checkpoint-r04-04-pre-r03-c4` (commit `d111fd3`) em worktree isolado (`/tmp/bb_c4_base`), mesmo script, mesma máquina.
- **Corrigido** = branch `r03-c4-camera-npc-mobile-experience`.
- Dados: `data/diag_baseline_carlos_run{1..3}.json`, `data/diag_fixed_carlos_run{1,2}.json`, `data/diag_fixedB_carlos_run{1..4}.json`, `data/carlos_diagnostic_summary.json`.

## 2. Resultado comparativo (Carlos, mesmo autoplay)

| Código | Execuções | Conclusões | Onde terminou |
|---|---|---|---|
| Baseline (`d111fd3`) | 3 | **0/3** (soma com R04.04: 0/17) | 3× Game Over em `ZONE2_RENATA_SUPPORT` (x 3348–3755), HP 0 |
| Corrigido (R03-C4), diagnóstico | 6 | **3/6** | 3× vitória (`STAGE_COMPLETED`); 3× Game Over em `BOSS_FIGHT` |

Nenhuma execução corrigida morreu na Zona 2. Todas chegaram ao chefe.

Execução oficial adicional (`validate-r03-c3-regression.mjs carlos`, fluxo completo de menus + autoplay) no código corrigido: **vitória**, HP final 19, 86,1 s (`regression/r03_c3/regression_results_carlos.json`). Total corrigido: **4 vitórias em 7 execuções**.

Dado histórico: no checkpoint R03-C3 (`1918ca7`) o commit registra uma vitória de Carlos com HP final 9 (57,5 s); a reexecução não commitada em `/tmp/bb_base` (preservada em `data/bb_base_preservado/`) terminou em Game Over em `ZONE2_RENATA_SUPPORT` (maxHeroX 3645, 25,4 s). Ou seja, o empilhamento de ondas já existia antes da R04.04 e a vitória isolada do R03-C3 foi sorte de margem estreita.

## 3. Causa raiz (classe A + E, comprovada)

Linha do tempo do baseline (run 1): `ZONE2_JOAO_EVENT` em 41,9 s com 0 inimigos e herói correndo → **44,9 s `ZONE2_RENATA_SUPPORT` com 8 inimigos** → HP 94 → 4 em ~9 s → Game Over.

Código do baseline (`Stage01Scene`, bloco "Suporte Obrigatório de Renata"):

```
(progressionState === 'ZONE2_COMBAT' || 'ZONE2_JOAO_EVENT')
 && triggeredEvents.has('z2_joao_event') && !npcSupport.joaoActive
 && (aliveEnemies === 0 || hx >= 3380)
```

A condição `hx >= 3380` dispara a Renata mesmo com a onda de João ainda viva (aliveEnemies > 0). O herói em corrida passa de x=3380 e o jogo empilha a **segunda onda de 4 inimigos sobre a primeira de 4 = 8 inimigos simultâneos** na Doca, enquanto o café da Renata (cura) ainda está sendo entregue (evento sem ciclo de vida/tempo mínimo, câmera deslocando para a direita, herói empurrado para a borda). Era a mesma janela do softlock da câmera relatado pelo PO (Front A): a câmera/arena avançava para o evento e o herói ficava no limite esquerdo da nova arena.

Correção (R03-C4): ciclo de vida serializado (João → COMPLETED → Renata), `ArenaBoundsController` com *ratchet* "jogador primeiro", cue de mecânica desacoplado da narrativa, Renata só entrega suporte após João concluir. Nas execuções corrigidas Renata aparece com ~4 inimigos (a onda planejada), cura +35% (HP 49 → 110 em `fixed_run1`) e a zona termina.

Classificação das hipóteses do PO:

| Classe | Veredito | Evidência |
|---|---|---|
| A) Defeito real de gameplay (empilhamento de ondas por gatilho `hx >= 3380`) | **Confirmado — causa principal** | 8 inimigos no baseline vs 4 no corrigido; mesmas mortes em x≈3350–3750 |
| B) Limitação do autoplay | Parcial/não causal | O mesmo autoplay conclui 3/6 após a correção |
| C) Timing do teste | Descartado | Esperas condicionais por estado; mortes por HP 0 com `damageLog`/amostras |
| D) Performance do ambiente | **Descartado** | FPS médio 59–60 (mín. 58) em todas as execuções; `loadavg` variou 9–47 sem relação com o resultado (3 vitórias com load 9,9/17,1/34,5) |
| E) Softlock/câmera | **Confirmado — fator contribuinte** (mesma janela de eventos) | corrigido pelo Front A |
| F) Balanceamento | **Não provado como causa do 0/14.** Ver §4 | |

## 4. O que resta: morte no chefe (3/6)

Dano por fonte nas execuções corrigidas (HP total 110):

| Execução | Resultado | Dano recebido por fonte |
|---|---|---|
| fixed 1 | Game Over no chefe | Syntax 40, HTTP400 52, projétil 35, slam 57, congelamento 10, soco 16 |
| fixed 2 | Vitória (HP 42) | Syntax 24, HTTP400 26, buraco 24, projétil 24, slam 22, congel. 10, soco 16 |
| fixedB 1 | Vitória (HP 22) | Syntax 32, HTTP400 26, buraco 24, projétil 35, congel. 10 |
| fixedB 2 | Game Over no chefe | Syntax 16, HTTP400 26, buraco 24, projétil 24, slam 49, congel. 10 |
| fixedB 3 | Vitória (HP 5) | Syntax 8, **HTTP400 104**, buraco 24, projétil 22, congel. 20, slam 44 |
| fixedB 4 | Game Over no chefe | Syntax 16, HTTP400 39, buraco 24, projétil 26, congel. 10, soco 16, slam 37 |

Leitura: o maior dano individual vem de `CHEFE_SLAM` (13–22 por golpe) e o autoplay não esquiva de forma ativa. Uma vitória terminou com HP 5. **Não há evidência suficiente para afirmar defeito de balanceamento**: o autoplay é um jogador simplificado, o número de execuções é pequeno (6) e não foi feita a mesma bateria para Robério/Mark nesta rodada. Nenhum atributo de Carlos foi alterado. Registro para decisão do PO: se o PO sentir o chefe punitivo no teste manual, abrir tarefa de balanceamento própria (fora de escopo desta rodada).

## 5. Limitações

- Amostra pequena (3 baseline, 6 corrigido); sem teste estatístico.
- Autoplay ≠ jogador humano.
- Baseline não possui `damageLog` (telemetria nova); no baseline o diagnóstico usa HP amostrado + estado de progressão + contagem de inimigos.
- Nenhum teste em dispositivo físico.
