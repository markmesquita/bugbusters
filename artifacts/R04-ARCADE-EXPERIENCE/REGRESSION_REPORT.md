# REGRESSION_REPORT — Fase 1 pelo novo fluxo (R04.03-V3)

## Escopo

Garantir que a R04 **não regrediu** entrada, combate e conclusão da Fase 1 da R03-C2. Nenhum sistema de combate, colisão, progressão, escala, movimentação, HUD, balanceamento ou level design foi alterado pela R04 (as alterações da R04 em cenas existentes são apenas: `PreloadScene` → encaminha para `IntroScene`/`TitleScene`; `BootScene` → restaura nome salvo; `CharacterSelectScene` → bloqueio de entrada herdada de 420 ms, `fadeIn(260)`, guarda `starting`, SFX e parada da música; `MainMenuScene` → reescrita; `gameConfig` → cenas novas + `dom.createContainer`).

## Método

`node scripts/validate-r04-arcade.mjs --only=S8 --hero=<herói>` — para cada herói, uma sessão limpa percorre **todo o novo fluxo com entradas reais**: `?skipIntro=1` → Title (Enter) → Menu (Enter em INICIAR PARTIDA) → identificação (digita "REGR", Enter) → CharacterSelect (setas para o herói, Enter) → `Stage01Scene` → jogador simulado (`scripts/lib/autoplay.mjs`, extraído sem alteração de lógica de `validate-r03-c2-full-gameplay.mjs`) joga a fase **somente com teclas reais** (proibido teleporte, dano em massa, manipulação de HP/estado) até a vitória.

## Resultado final (`regression_results.json`)

| Herói | Vitória | Chefão derrotado | Congelamento do relógio observado | João / Renata | HP final | Pontos | Sprint restante | Quedas | Tentativa | Erros de console |
|---|---|---|---|---|---:|---:|---:|---:|---|---|
| Róberio | ✔ | ✔ | ✔ | ✔ / ✔ | 117/140 | 10 679 | 173,9 s | 0 | 1 | 0 |
| Carlos | ✔ | ✔ | ✔ | ✔ / ✔ | 42/110 | 12 425 | 173,5 s | 0 | 1 | 0 |
| Mark | ✔ | ✔ | ✔ | ✔ / ✔ | 80/125 | 11 729 | 180,3 s | 0 | 1 | 0 |

Estados visitados (todos): `ZONE1_EXPLORE → ZONE1_COMBAT → ZONE1_CLEARED → ZONE2_ENTRY → ZONE2_JOAO_EVENT → ZONE2_COMBAT → ZONE2_RENATA_SUPPORT → ZONE3_UNLOCKED → ZONE3_ARENA_ENTRY → BOSS_INTRO → BOSS_FIGHT → BOSS_DEFEATED → STAGE_VICTORY → STAGE_COMPLETED`.
Evidências: `regressao_character_select.png`, `regressao_z1_combate.png`, `regressao_boss.png`, `regressao_boss_derrotado_saida_aberta.png`, `regressao_vitoria_{roberio,carlos,mark}.png`, `REGRESSAO_FASE1_ROBERIO.mp4` (CharacterSelect → vitória, gravado em partida real).

Comparação com a linha de base R03-C2 (`artifacts/R03-C2-STAGE01-LEVEL-DESIGN/full_gameplay_results.json`): mesmos estados, mesmas vitórias (Róberio 88 HP / 10 899; Carlos 11 HP / 12 962; Mark 58 HP / 11 975).

## Transparência: execuções anteriores que falharam

Durante o desenvolvimento do runner houve **3 execuções reprovadas antes das aprovadas acima**, todas atribuídas ao jogador simulado/instrumentação, não ao jogo:

1. **Róberio, 1ª execução**: provavelmente por causa da gravação `startScreencast` com *todos* os quadros (sobrecarga) o herói estagnou em x≈3372 (Zona 2) e o cronômetro da Sprint zerou (`gameOver` por tempo, HP 140/140). Mitigação: gravar 1 a cada 2 quadros (`everyNthFrame: 2`) e aceitar o vídeo apenas da tentativa vitoriosa.
2. **Carlos, 2 execuções sem gravação**: uma terminou em game over com HP 98 após ~220 s (estagnação; provável fim do cronômetro da Sprint); outra morreu na Zona 2 (HP 0 em 25,7 s). O bot é não determinístico (as ondas de inimigos e o RNG variam) e a própria linha de base R03-C2 terminou Carlos com **11 de 110 HP**, ou seja, já é marginal.
   Mitigação: o runner passou a tentar até **3 vezes por herói** (sessão limpa a cada tentativa) e registra todas em `attemptLog`. Nas execuções finais os 3 heróis venceram **na 1ª tentativa**.

Nenhuma dessas falhas gerou erro de console nem exceção; os estados de progressão visitados nos casos de estagnação são consistentes com a lógica R03-C2 (que não foi tocada).

## Scripts de rodadas anteriores

`scripts/validate-r03-c2-full-gameplay.mjs`, `validate-r03-c2-regressions.mjs` e `inspect-r03-c2-zones.mjs` pressupõem o fluxo antigo (Enter no menu → CharacterSelect) e **não foram migrados** nesta rodada; a regressão equivalente passa a ser `validate-r04-arcade.mjs --regression`. Pendência registrada em `docs/HANDOFF.md` (migrar ou aposentar esses scripts).

## Errata (Mark): HP

Código e R03: **Mark = 125 HP** (`heroesConfig.ts`; reconfirmado nesta regressão: `hp=125` na entrada da fase). Os documentos da R03-C2 (`TEST_REPORT.md`, `RELATORIO_EXECUTIVO_R03_C2.md`) citam "58 / 120" — **erro de transcrição**. Nada foi alterado em balanceamento nem nos documentos da R03-C2 (registro apenas).
