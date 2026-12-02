# RELATÓRIO DE TESTES FUNCIONAIS REAIS NO NAVEGADOR — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Metodologia de Execução (Seção 14)

Todos os 18 cenários funcionais obrigatórios da Seção 14 foram executados no navegador real (`http://127.0.0.1:5173/`, resolução lógica `1280 × 720`) dirigindo os controles reais do jogo (`inputAdapter.setVirtualState` + avanço de física `scene.update` frame a frame) e repetindo os testes críticos de cancelas, combate, especial e knockback com os **3 heróis (`Róberio`, `Carlos` e `Mark`)**.

---

## 2. Matriz dos 18 Cenários Obrigatórios Validados

| # | Cenário de Teste (Seção 14) | Heróis Testados | Resultado Medido no Motor (`Stage01Scene`) | Evidência Visual Gerada | Status |
| :-: | :--- | :---: | :--- | :--- | :---: |
| **1** | Caminhar contra uma cancela fechada (`gate_zone2_boom`, `x=4190`) | Róberio, Carlos, Mark | Bloqueado exatamente na face do braço (`heroX = 4123`, colisor `closedRect.x = 4154 - halfW 31 = 4123`). | `gate_closed_collision.gif` | **PASS** |
| **2** | Correr contra uma cancela fechada (`run: true`, substeps `6 px`) | Róberio, Carlos, Mark | Zero tunneling; herói estanca em `heroX = 4123` mesmo em velocidade máxima (`348..395 px/s`). | `gate_closed_collision.gif` | **PASS** |
| **3** | Aproximar-se diagonalmente (`right + up` / `right + down`) da cancela fechada | Róberio, Carlos, Mark | Desliza verticalmente ao longo de `closedRect` e para nos pilares `structureColliders` (`heroX <= 4133`), sem contornar pelas extremidades. | `gate_closed_collision.gif` | **PASS** |
| **4** | Tentar passagem durante a abertura (`state = OPENING`, `t < 320 ms`) | Róberio, Carlos, Mark | Durante `OPENING` (`boom_gate_rising_01..02`), `closedRect` permanece sólido (`heroX = 4133`, `xWhileOpeningBlocked = true`). | `gate_open_passage.gif` | **PASS** |
| **5** | Atravessar após abertura completa (`state = OPEN`, `t >= 320 ms`) | Róberio, Carlos, Mark | Em `OPEN` (`boom_gate_open`), os 3 heróis atravessam livremente (`heroX = 4329, 4403, 4369 > 4300`). | `gate_open_passage.gif` | **PASS** |
| **6** | Tentar atravessar grades altas saltando (`gate_zone1_barrier`, `jump + right`) | Róberio, Carlos, Mark | Com `blocksJump: true` (`physicalHeightZ = 190 > jumpHeightZ`), o salto é barrado em `heroX = 1923` sem transpor a grade. | `high_fence_jump_blocked.gif` | **PASS** |
| **7** | Contornar veículos pelos corredores superior e inferior (`prop_z2_car_red`) | Róberio | Bloqueado no para-choque (`x = 2347, y = 584`), contorna pelo corredor superior (`y = 515`, `x = 2347 ➔ 2860`) e retorna pelo corredor inferior (`y = 652`, `x = 2640 ➔ 2252`). | `vehicle_contour_corridors.gif` | **PASS** |
| **8** | Caminhar sobre bueiro fechado (`haz_z1_manhole_closed_01`) vs. bueiro aberto (`haz_z1_manhole_open_01`) | Róberio | Bueiro fechado em `x = 640` é 100% caminhável (`fallCount = 0`). Bueiro aberto em `x = 1040, y = 590` aciona `FALLING_PIT` (`openManholeFallDetected = true`, `-15 HP`). | `hole_fall_and_recovery.gif` | **PASS** |
| **9** | Cair dentro de uma cratera aberta (`haz_z1_crater_open_01`, `x=1660, y=626`) | Róberio | Caminhar sobre a cratera aciona `FALLING_PIT` com afundamento vertical, máscara de oclusão e penalidade de **`-18 HP`** (`140 ➔ 122 HP`). | `hole_fall_and_recovery.gif` | **PASS** |
| **10** | Saltar sobre um buraco (`haz_z1_manhole_open_01`, `jump + right`) | Róberio | Com `jumpHeightZ > 12 px` sobre `x = 1006..1074`, o herói transpõe o bueiro aberto de `x = 920` até `x = 1168` com `fallCount = 0`. | `hole_jump_over.gif` | **PASS** |
| **11** | Aterrissar dentro de um buraco (`jump` curto aterrissando em `x=1040, Z <= 12`) | Róberio | Quando `jumpHeightZ` desce para `<= 12 px` sobre `openingRect`, `checkGroundHazardFall` detecta a aterrissagem dentro do buraco e aciona `FALLING_PIT`. | `hole_fall_and_recovery.gif` | **PASS** |
| **12** | Retornar à posição segura sem loop de queda | Róberio | Após `760 ms` de queda, o herói retorna a `safeRespawn` (`x = 1535, y = 626`) com `1400 ms` de invulnerabilidade e `1200 ms` de imunidade a queda (`heroFallingInHazard = false`). | `hole_fall_and_recovery.gif` | **PASS** |
| **13** | Atacar próximo de obstáculos (`ATTACK_1 ➔ ATTACK_2 ➔ ATTACK_3` e quebrar hidrante) | Róberio, Carlos, Mark | Combo completo encostado em `gate_zone2_boom` não atravessa o colisor (`xAfterComboAtGate = 4128 <= 4135`); hidrante `prop_z1_hydrant_01` quebra e ativa gêiser. | `stage01_full_gameplay_sequence.gif` | **PASS** |
| **14** | Receber knockback próximo de obstáculos (`receiveDamage` contra `prop_z2_car_red`) | Róberio, Carlos, Mark | O deslocamento de knockback usa `resolveHeroMovement` com substeps e para na lateral do veículo (`xAfterKnockbackIntoCar = 2340 <= 2348`). | Validado via CDP | **PASS** |
| **15** | Utilizar especiais próximos de obstáculos (*Stack Overflow*, *Hotfix Relâmpago*, *Onda Sonora Bass*) | Róberio, Carlos, Mark | Mesmo o avanço elétrico de `165 px` de Carlos encostado na cancela fechada para exatamente no colisor (`xAfterSpecialAtGate = 4110..4123 <= 4135`). | Validado via CDP | **PASS** |
| **16** | Percorrer as três zonas (`Zona 1 ➔ Zona 2 ➔ Zona 3`) | Róberio, Carlos, Mark | Progressão completa pelas 3 zonas acionando Onda 1, Onda 2, João, Renata, Luciano RDM + Blindado PLAC e Arena da Portaria. | `stage01_full_gameplay_sequence.gif` | **PASS** |
| **17** | Enfrentar e derrotar Capitão Timeout (incluindo Congelamento Temporal) | Róberio, Carlos, Mark | Boss entra na arena (`gate_zone3_arena` fecha), aciona Poder Temporal (`sprintClockFrozen = true`) e ao ser derrotado abre `gate_stage01_exit`. | `screenshots/zone3_portaria_boss_f3_off.png` | **PASS** |
| **18** | Concluir a Fase 1 sem atalhos indevidos (`STAGE_COMPLETED`) | Róberio | Travessia de `gate_stage01_exit` (`x >= 6240`) exibe o modal de Vitória da Fase 1 (`stageCompleted = true`, `finalScore = 6718`). | `stage01_full_gameplay_sequence.gif` | **PASS** |

---

## 3. Verificação de Typecheck e Build de Produção

- **`pnpm typecheck` (`tsc --noEmit`):** `Exit code 0` (0 erros de compilação TypeScript).
- **`pnpm build` (`tsc --noEmit && vite build`):** `Exit code 0` (`dist/` gerado com sucesso em `3.58s`).
