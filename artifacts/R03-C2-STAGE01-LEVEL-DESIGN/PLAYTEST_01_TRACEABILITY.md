# Matriz de Rastreabilidade do Playtest 01 (`R03-C1` ➔ `R03-C2`)

| # | Critério do Playtest 01 | Status `R03-C1` | Diagnóstico / Causa Raiz | Correção Aplicada (`R03-C2`) | Status Técnico `R03-C2` | Evidência Principal |
|---:|---|---|---|---|---|---|
| 1 | Escala dos personagens | **APROVADO** | `1.00 U = 172 px` (Róberio) | Preservada integralmente (`worldScaleConfig.ts`) | **PRESERVADO (PASS)** | `screenshots/inspect_scale_board_f4.png` |
| 2 | Caminhada e corrida | **APROVADO** | `HeroEntity` | Preservada com `SHIFT` e substeps | **PRESERVADO (PASS)** | `STAGE01_FULL_GAMEPLAY_ROBERIO.mp4` |
| 3 | Integridade visual das animações | **APROVADO** | Atlases R03 `52f`/`48f` | Preservada; salto ampliado para 6 frames | **PRESERVADO (PASS)** | `screenshots/gameplay_02_z1_combat.png` |
| 4 | Proporção geral dos objetos | **APROVADO** | `WORLD_OBJECT_SCALES` | Preservada; substituídos frames errados | **PRESERVADO (PASS)** | `screenshots/inspect_scale_board_f4.png` |
| 5 | Bloqueio de salto sobre grades | **APROVADO** | `blocksJump: true` | Preservado mesmo com `jump` mais alto | **PRESERVADO (PASS)** | `regression_results.json` (`closedGateJumpBlock`) |
| 6 | Queda em buracos | **APROVADO** | `GroundHazardSpec` | Preservada com `-20/-24 HP` e respawn | **PRESERVADO (PASS)** | `regression_results.json` (`manholeFall`) |
| 7 | Salto sobre buracos | **APROVADO** | `jumpHeightZ > 12` | Preservado e mais responsivo | **PRESERVADO (PASS)** | `screenshots/evidence_jump_apex.png`, `regression_results.json` |
| 8 | Feedback dos golpes | **APROVADO** | VFX + knockback + combo | Preservado com substeps | **PRESERVADO (PASS)** | `screenshots/gameplay_02_z1_combat.png` |
| 9 | Variedade de inimigos | **APROVADO** | Syntax Bug, HTTP 400, `<REQ>` | Preservada nas 3 zonas | **PRESERVADO (PASS)** | `STAGE01_FULL_GAMEPLAY_ROBERIO.mp4` |
| 10 | Ataques especiais | **APROVADO** | `SPECIAL` (`X`/`L`) | Preservado nos 3 heróis | **PRESERVADO (PASS)** | `full_gameplay_results.json` |
| 11 | Sensação arcade | **APROVADO** | HUD + banners + combo | Preservada e melhorada com ritmo fluido | **PRESERVADO (PASS)** | `STAGE01_FULL_GAMEPLAY_ROBERIO.mp4` |
| 12 | Sensação de profundidade | **APROVADO** | `DepthSystem` Y-sort | Melhorada com alinhamento de camadas/sombras | **PRESERVADO (PASS)** | `screenshots/gameplay_05_z2_renata_support.png` |
| 13 | Progressão espacial entre zonas | **APROVADO** | Zonas 1 ➔ 2 ➔ 3 | Reconstruída em `6720 px` contínuos | **PRESERVADO (PASS)** | `STAGE01_FULL_PANORAMA.png` |
| 14 | **Altura e duração dos saltos** | **REPROVADO** | `v0=500, g=1350` (`97 px`, `0.74s`) | `JUMP_PHYSICS_CONFIG` (`g=1220, v0=590..626`) ➔ `149–171 px`, `~1.0–1.2s` | **CORRIGIDO (PASS)** | `JUMP_CALIBRATION.md`, `screenshots/compare_jump_before_after.png` |
| 15 | **Naturalidade do contorno dos veículos** | **REPROVADO** | `footprint` atrasado (`h=52`) + carros na faixa da rua | `footprintOffset` nos pneus + baias pintadas largas com folga nos 4 lados | **CORRIGIDO (PASS)** | `screenshots/evidence_vehicle_contour_f3.png`, `screenshots/after_z2_estacionamento_carros_f3.png` |
| 16 | **Experiência de combate contra Capitão Timeout** | **REPROVADO** | Sem telegráficos no piso, onda inevitável em melee | `BOSS_TIMEOUT_BALANCE` + telegráficos no solo + salto/saída de raio + padrões variados | **CORRIGIDO (PASS)** | `BOSS_BALANCE.md`, `screenshots/gameplay_07_boss_telegraph.png`, `gameplay_08_boss_time_freeze_dodge.png` |
| 17 | **Conclusão da fase sem falhas** | **REPROVADO** | Mortes por buraco/RDM não contavam; `>=9` frágil; inimigos fora da arena | `countedAsDefeated` unificado + `mapSystem` na RDM + `setArenaBounds` seguro | **CORRIGIDO (PASS)** | `PROGRESSION_AUDIT.md`, `full_gameplay_results.json` (3 heróis = `STAGE_COMPLETED`) |
| 18 | **Bloqueio efetivo das cancelas fechadas** | **PENDENTE** | Cancela girada 90° e desalinhada do colisor | Peças separadas transversais (`BOOM_GATE`/`SLIDING_GATE`) + `structureColliders` | **VALIDADO (PASS)** | `screenshots/evidence_boom_gate_closed.png`, `evidence_boom_gate_open.png` |
| 19 | **Apoio dos objetos no chão** | **PENDENTE** | Árvore/objetos sem contexto e `planter_hedge_long` contaminado | Todos props apoiados na calçada/asfalto com sombra; removido `planter_hedge_long` e `tree_lush` flutuante | **VALIDADO (PASS)** | `screenshots/after_z1_rua_cafeteria.png`, `after_z3_portaria_sede_prodeb.png` |
| 20 | **Duração e dificuldade da fase** | **PENDENTE** | `sprint=180s`, arena curta | `sprint=220s`, partidas completas medidas em `~49–58s` reais (bot) / `~3–4 min` humano | **VALIDADO (PASS)** | `full_gameplay_results.json` (`finalHp` Róberio `88`, Mark `58`, Carlos `11`) |

## Falhas Adicionais Relatadas pelo PO (Todas Endereçadas)

- **Portas isoladas no meio da pista (`security_bollard_tall`):** frame removido e substituído por módulos integrados `wall_service_door_401` encaixados na fachada/doca.
- **Cancelas no muro (`wall_fence_pillar_segment`):** substituídas por `wall_fence_clean` sem cancela desenhada no gradil.
- **Caixas no lugar de mesas (`cafe_table_umbrella`):** removidas; cafeteria conta com balcão, bancos e lixeira reais apoiados na calçada (`compare_before_after_z1.png`).
- **Repetição institucional / marca errada `"PLAC"` nos prédios:** corrigida para **1 única Sede Oficial PRODEB** com logotipo oficial na Zona 3 (`after_z3_portaria_sede_prodeb.png`), e **1 única Guarita da Portaria** ligada à cancela `x=4480` (`after_z2_doca_guarita_cancela.png`).
- **Camadas sem relação espacial (`tileSprite` de faixa dupla e horizonte cortado):** substituídos por `stage01_parallax_sky`, `stage01_parallax_horizon` e `stage01_floor_z1/z2/z3` contínuos.
