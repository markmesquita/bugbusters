# REGRESSION_REPORT — R04.04-CHARACTER-SELECT-AND-POLISH

Baseline: tag git `checkpoint-r03-c3-pre-r04-04` (commit `1918ca7`, estado R03-C3 + working tree preservado). Relatórios anteriores (R03-C3, R04.03-V3) **não foram sobrescritos**: as saídas foram redirecionadas por `R03C3_ART_DIR` / `R04_ART_DIR` para as subpastas `regression_r03c3/` e `regression_r04_arcade/` desta rodada. Nenhuma alteração em durabilidade de props, level design, colisões, saltos ou balanceamento.

## 1. R04.03-V3 (abertura, Title, Menu V3) — `scripts/validate-r04-arcade.mjs` (S0–S7, build via `vite preview`)
**34/34 PASS** (`regression_r04_arcade/test_results.json`): ordem e duração da abertura (4 × ≈3000 ms), Title, entrada do menu, IDLE dos 3 heróis, navegação por teclado/mouse/toque/gamepad, submenus, créditos, identificação, retorno ao menu **sem reiniciar a abertura**, início real da Fase 1 com confirmação dupla (uma só partida), opções persistentes, movimento reduzido, 10 ciclos de navegação sem vazamento, vídeo contínuo, console limpo. O harness foi adaptado ao novo fluxo da seleção (contagem, Robério central) e ganhou intervalos entre toques; ver `TEST_REPORT.md`.

## 2. R03-C3 — destrutíveis e orientação de texto (**instrumentado**: Stage01Scene iniciada diretamente)
| Herói | Destrutíveis (12 cenários) | Orientação de texto/VFX (15 verificações) |
|---|---|---|
| Róberio | PASS | PASS |
| Carlos | PASS | PASS |
| Mark | PASS (na 2ª execução; ver abaixo) | PASS |

Cobertura: os 6 destrutíveis mapeados (caixas, paletes, maleta tática, hidrante com gêiser), estados INTACT→CRACKED→DAMAGED→DESTROYED, golpe básico/especial, remoção de colisão, drops; `TextSafeFacing` (atlas `__left`, `flipX=false`), números de dano, labels e VFX textuais (JAVA, JS, `<JSON>`, `</>`, 400, `<REQ>`) sem espelhamento. Mark: `T3` PASS nas duas direções com o novo `attack_json_burst_03`.

**Ocorrência registrada:** a 1ª execução de `breakables mark` falhou **só** em `S7` (hidrante sem dano algum — 3 golpes não registraram) e `S10` dela dependente; arquivada em `regression_r03c3/breakables_results_mark_attempt1_FALHA.json`. Reexecutada **duas vezes**, passou 12/12 nas duas (carga do host variando; as alterações de rodada não tocam nesses sistemas). Classificada como flake de timing do harness sob carga, não como defeito comprovado.

## 3. Fase 1 completa pelo fluxo real (autoplay com teclado real; **não** é manipulação de estado)
| Herói | Resultado | Detalhes |
|---|---|---|
| Róberio | **VITÓRIA** (Capitão Timeout derrotado) | HP final 30, score 10289, 0 textos espelhados, 0 violações de orientação, 0 erros de console. Vídeo contínuo (menu → identificação com nome digitado → seleção → contagem → partida → vitória): `videos/VIDEO_IDENTIFICACAO_ATE_GAMEPLAY_ROBERIO.mp4` |
| Mark | **VITÓRIA** | HP final 80, score 12137, 0 espelhamentos, 0 violações, 0 erros |
| Carlos | **NÃO CONCLUÍDA PELO AUTOPLAY** | ver §4 |

(No fluxo de partida real, o autoplay quebra apenas os props que encontra no caminho — 3 a 4 de 6; os 6 são cobertos no item 2.)

## 4. Carlos — resultado incompleto e investigação
- **Código atual:** 11 tentativas com `validate-r03-c3-regression.mjs` + 3 com o harness `--only=S8 --hero=carlos` (14 no total): **0 vitórias**. O autoplay morre na maioria das vezes em `ZONE2_RENATA_SUPPORT` (x≈3640–4180); 3 tentativas chegaram ao chefão (x≈5900) e morreram nele. O fluxo real de seleção → Fase 1 funcionou em todas (`flow.stage01Started=true`, `heroId=carlos`, HP 110).
- **Controle:** o checkout do tag `checkpoint-r03-c3-pre-r04-04` (código **anterior** a esta rodada, fluxo de menu antigo) foi executado em worktree separado com o mesmo script: **4/4 falhas, morrendo exatamente no mesmo ponto** (`ZONE2_RENATA_SUPPORT`, x≈3645–3718) — `regression_r03c3/controle_baseline_carlos/`.
- **Contexto histórico:** na R03-C3 o Carlos já morrera na 1ª execução e só concluiu na 3ª, com 9 HP no final (margem mínima); na R04.03-V3 (anterior às mudanças de destrutíveis da R03-C3) concluiu na 1ª tentativa (HP final 42). Há, portanto, uma tendência de piora do autoplay com Carlos desde a R03-C3 (props destrutíveis/colisão), independente desta rodada. Hoje a máquina esteve com carga de 10–100 (load average), o que reduz o FPS do navegador e a eficácia do autoplay (Carlos é o herói de menor HP: 110).
- **Conclusão:** a falha é **idêntica no código anterior**, portanto não é atribuível à R04.04, mas **não há evidência de conclusão da Fase 1 com Carlos nesta rodada**. Registrada como limitação; recomenda-se uma partida manual do PO com Carlos (ou reexecução do autoplay em máquina sem carga).

## 5. Conclusão da regressão
Aprovados: abertura/Title/Menu V3, destrutíveis ×3, orientação de texto ×3, Fase 1 completa com Róberio e Mark pelo fluxo real. Pendente/limitação: Fase 1 completa com Carlos (idêntica ao baseline).
