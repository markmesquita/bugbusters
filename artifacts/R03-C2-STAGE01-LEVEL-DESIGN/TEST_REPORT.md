# Relatório de Testes e Validação (`TEST_REPORT.md`) — `BUGBUSTERS R03-C2`

## 1. Verificações de Build & Tipagem

| Comando | Antes (Baseline) | Final (`R03-C2`) | Log Gerado |
|---|---|---|---|
| `pnpm typecheck` | Exit `0` | **Exit `0`** | `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/typecheck_final.log` |
| `pnpm build` | Exit `0` | **Exit `0`** | `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/build_final.log` |

---

## 2. Validação Integral por Controles Reais de Navegador (Sem Manipulação Direta)

Executada via `scripts/validate-r03-c2-full-gameplay.mjs` no servidor Vite local com Chrome Headless + protocolo CDP (`Input.dispatchKeyEvent` real, fluxo normal Menu ➔ Seleção de Herói ➔ Fase 1 completa até `STAGE_COMPLETED`), **sem chamadas a `stepSceneMs`, teletransporte, alteração de HP ou remoção artificial de inimigos**.

| Herói | Chegou a `STAGE_COMPLETED` | Boss Derrotado | `TIME_FREEZE` Observado | João & Renata | HP Final | Pontuação | Tempo Restante (`220s`) | Quedas em Buraco | Erros Console |
|---|---|---|---|---|---|---|---|---:|---:|
| **Róberio** | **SIM** | **SIM** | **SIM** | **SIM** | `88 / 140` | `10.899` | `178.8s` | `0` | **`0`** |
| **Carlos** | **SIM** | **SIM** | **SIM** | **SIM** | `11 / 110` | `12.962` | `169.2s` | `0` | **`0`** |
| **Mark** | **SIM** | **SIM** | **SIM** | **SIM** | `58 / 120` | `11.975` | `176.7s` | `0` | **`0`** |

- **Gravação Contínua Completa (Seleção de Herói até Vitória):** `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/STAGE01_FULL_GAMEPLAY_ROBERIO.mp4` (`761` frames contínuos em MP4, `17 MB`).
- **Dados Brutos:** `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/full_gameplay_results.json`.

---

## 3. Testes Instrumentados de Regressão Física (Separados da Partida Real)

Executados via `scripts/inspect-r03-c2-zones.mjs` e `scripts/validate-r03-c2-regressions.mjs` (identificados explicitamente como testes instrumentados isolados com `setInspectFreeRoam`):

| Cenário Testado | Métrica Medida | Resultado | Evidência |
|---|---|---|---|
| **Salto — Róberio / Carlos / Mark** | `maxZ`: `149 px` (`~1.24s`) / `171 px` (`~1.01s`) / `161 px` (`~1.00s`) | **PASS** | `jump_trace_roberio.json`, `screenshots/compare_jump_before_after.png` |
| **Contorno dos 4 lados do SUV (Vaga 79)** | Esq. bloqueado `x=3000`; Norte `x=3387, y=482`; Entre Vaga 79/80 `x=3387, y=626`; Sul `x=2997, y=626` | **PASS** | `screenshots/evidence_vehicle_contour_f3.png` |
| **Cancela Fechada vs Aberta (`gate_zone2_boom`)** | Fechada andando `x=4441`; Fechada pulando `x=4441`; Aberta `x=4605` (`OPEN`) | **PASS** | `screenshots/evidence_boom_gate_closed.png`, `evidence_boom_gate_open.png` |
| **Queda em Bueiro (`manholeFall`)** | `HP 140 -> 120`, `fallCountDelta: 1`, `respawnX: 640` | **PASS** | `regression_results.json` |
| **Salto sobre Bueiro (`manholeJumpOver`)** | Atravessou para `x=936` com `fallCountDelta: 0` | **PASS** | `regression_results.json`, `screenshots/evidence_jump_apex.png` |
| **Bloqueio de Salto sobre Portão Fechado (`closedGateJumpBlock`)** | `endX: 2081 < 2102`, `gateState: CLOSED` | **PASS** | `regression_results.json` |
| **Pilares Sólidos com Portão Aberto (`openGatePillarSolid`)** | Pilar bloqueia em `x=2077`; vão central passa em `x=2222` | **PASS** | `regression_results.json` |
| **Suporte Blindado PLAC / RDM (`placRdmSupport`)** | Evento Luciano disparado (`triggered: true`), veículo blindado PLAC atravessa o pátio | **PASS** | `regression_results.json`, `screenshots/evidence_luciano_plac_armored_rdm.png` |

---

## 4. Índice Completo de Evidências em `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/`

- **Planta & Panoramas:** `STAGE01_ARCHITECTURAL_PLAN.png`, `STAGE01_FULL_PANORAMA.png`, `STAGE01_FULL_PANORAMA_F3.png`
- **Vídeo Contínuo:** `STAGE01_FULL_GAMEPLAY_ROBERIO.mp4`
- **Comparativos Antes/Depois:** `screenshots/compare_before_after_z1.png`, `screenshots/compare_before_after_parking_f3.png`, `screenshots/compare_jump_before_after.png`
- **Inspeções de Zonas (Sem Debug e com F3):** `screenshots/after_z1_rua_cafeteria{,_f3}.png`, `after_z1_portao_transicao{,_f3}.png`, `after_z2_estacionamento_carros{,_f3}.png`, `after_z2_doca_guarita_cancela{,_f3}.png`, `after_z3_portaria_sede_prodeb{,_f3}.png`, `after_z3_saida_leste{,_f3}.png`, `inspect_scale_board_f4.png`
- **Sequência Real de Gameplay:** `screenshots/gameplay_01_character_select.png`, `gameplay_01_select_carlos.png`, `gameplay_01_select_mark.png`, `gameplay_02..10*.png`
- **Documentação & Logs:** `RELATORIO_EXECUTIVO_R03_C2.md`, `PLAYTEST_01_TRACEABILITY.md`, `STAGE01_LEVEL_DESIGN.md`, `COLLISION_MAP.md`, `JUMP_CALIBRATION.md`, `BOSS_BALANCE.md`, `PROGRESSION_AUDIT.md`, `ASSET_GAPS.md`, `TEST_REPORT.md`, `ARQUIVOS_ALTERADOS.txt`, `typecheck_final.log`, `build_final.log`.
