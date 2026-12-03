# TEST_RELIABILITY_REPORT — defeito do jogo × defeito da harness

## 1. Regras aplicadas

- Esperas **condicionais** por estado (`waitForScene`, `waitFor(predicado)`), nunca "dormir e torcer"; timeouts adequados ao ambiente.
- Confirmação de estado após cada ação relevante (`getState`, `getTouchPad().held`, `getNpcEventLog`).
- Isolamento: cada sessão com `userDataDir` próprio, porta própria e servidor Vite dedicado.
- Logs de execuções falhas **mantidos** (`logs/regr_r03_c3_full_carlos_attempt1_harness_timeout.log`).
- Instrumentação (`teleportHero`, `damageAllEnemies`, `setSettingForTest`, `triggerLucianoRdm`, `triggerGameOverTest`) declarada em cada relatório; **nunca** usada para alterar HP do herói, colisões ou timer. No diagnóstico de Carlos e nas sessões de toque **nenhuma** instrumentação de posição/dano foi usada.

## 2. Falhas observadas e classificação

| # | Sintoma | Classificação | Causa | Ação |
|---|---|---|---|---|
| 1 | Canvas ficou com tamanho de retrato após girar (G18) | **Defeito do jogo** | ScaleManager do Phaser consome a mudança de orientação sem recalcular | `scheduleScaleRefresh` |
| 2 | G10/G12 intermitentes e pulo repentino para o menu | **Defeito do jogo** (+ artefato de harness) | Hit-test de filhos de container ignora `scrollFactor` com câmera rolada; toque logo após `touchCancel` | `setScrollFactor(0)` nos filhos interativos; espera de 200 ms em `resumeByTouch` (artefato do CDP: `touchEnd` libera só os ids listados, e o Chrome ignora toques imediatamente após `touchCancel`) |
| 3 | G04 Δx = 0 | **Harness** | `teleportHero` para y = 360 (não caminhável) | y = 588 |
| 4 | João preso em ACTIVE e herói com HP 0 na matriz | **Harness** | 4 bugs da onda matavam o herói **ocioso** (o harness não ataca) → Game Over congela o relógio do NPC | Limpar ondas (`damageAllEnemies`, declarado) em momentos definidos |
| 5 | Luciano: gatilho do prop real não disparava | **Harness** | Zonas 1–2 não limpas → failsafe da arena recuava o herói; verificação comparava com `'IDLE'` (default não é IDLE) | Prelúdio limpa zonas; comparação contra o estado anterior |
| 6 | Rodadas em background (`nohup`) morriam | **Ambiente** | Sandbox encerra processos filhos | Rodar em primeiro plano com `block_until_ms` alto |
| 7 | `mobile_gameplay_final.json` mostra 15–16 falhas nos viewports desktop | **Harness** (configuração) | `mobile:false` ⇒ sem emulação de toque (controles ocultos por projeto) | Opção `--touch-large` (emulação de tela touch grande); resultado `final_touch_large`: 50/50 |
| 8 | Timeout em `TitleScene` no teste oficial de Carlos | **Ambiente** | `loadavg` ≈ 130 no host | Repetição passou; tentativa 1 mantida em `logs/` |
| 9 | `validate-r03-c2-regressions.mjs` falhava em `setInspectFreeRoam` | **Harness obsoleta** | Fluxo do R04.04 (menu/identificação) substituiu "Enter até iniciar" | Iniciar `Stage01Scene` diretamente (atalho declarado) |
| 10 | R04.04 `L03` falhou em 1 de 2 execuções (`tweens 16→17`, tolerância +2 por amostra) | **Intermitência de medição** (tweens do menu oscilam com a fase da animação) | Passou isolado (`B2`: 4/4) em código corrigido **e** no baseline; sem vazamento (children/listeners/nós/heap estáveis) | Documentado; sem mudança de produto |
| 11 | Mortes de Carlos 0/14 | **Defeito do jogo** (não harness) | Gatilho da Renata empilhando ondas | `CARLOS_GAMEPLAY_DIAGNOSTIC.md` |

## 3. Variabilidade que permanece

- Autoplay de estado é determinístico no input mas o jogo tem aleatoriedade (inimigos/IA): Carlos 4/7, chefe é a variação.
- Tempo real do host afeta duração (não resultados) dos testes.
- Emulação Chrome ≠ dispositivo real.
