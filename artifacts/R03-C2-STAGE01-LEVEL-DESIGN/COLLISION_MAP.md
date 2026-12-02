# Mapa Físico de Colisão, Oclusão e Saltos (`COLLISION_MAP.md`) — `BUGBUSTERS R03-C2`

## 1. Regras Gerais de Física 2.5D

- **Separação Estrita de Planos:** A movimentação no solo ocorre em `(groundX, groundY)` dentro da faixa caminhável `y ∈ [474..690]`. A altura do salto `jumpHeightZ` é simulada em eixo `Z` independente.
- **Substeps Anti-Tunneling (`StageMapSystem.resolveHeroMovement`):** Qualquer deslocamento superior a `6 px` por frame (corrida, knockback, especiais ou atropelamento pelo Blindado PLAC) é subdividido em múltiplos substeps para impedir atravessamento de colisores ou saída de arena.
- **Separação entre Colisão e Oclusão (`DepthSystem`):**
  - Profundidade de entidades/objetos móveis segue `groundY`.
  - Um herói caminhando atrás de um veículo (`hero.groundY < car.groundY`) fica corretamente atrás da carroceria na tela sem que isso signifique colisão errada; e um herói em frente ao veículo (`hero.groundY > car.groundY`) aparece à frente do para-choque sem atravessar os pneus.

---

## 2. Catálogo Completo de Objetos Sólidos, Obstáculos e Riscos

| ID | Categoria Física | Dimensão Visual (px) | Pivô | Footprint Solo `(x, y, w × h)` | Altura Física Z | Pula por Cima? | Oclusão |
|---|---|---|---|---|---:|---|---|
| `prop_z1_planter_commercial` | `LOW_OBSTACLE` | `52 × 108` | `(0.5, 1.0)` | `(741, 494, 44 × 18)` | `96 px` | Sim (`Z >= 96` ou contorna) | Y-sort |
| `prop_z1_bench_cafe` | `LOW_OBSTACLE` | `122 × 78` | `(0.5, 1.0)` | `(910, 496, 96 × 24)` | `79 px` | Sim | Y-sort |
| `prop_z1_trash_cafe` | `LOW_OBSTACLE` | `46 × 78` | `(0.5, 1.0)` | `(1140, 494, 42 × 20)` | `79 px` | Sim | Y-sort |
| `prop_z1_crate_coffee` | `DESTRUCTIBLE` | `79 × 71` | `(0.5, 1.0)` | `(1350, 498, 64 × 24)` | `72 px` | Sim | Y-sort |
| `prop_z1_hydrant` | `DESTRUCTIBLE` | `35 × 72` | `(0.5, 1.0)` | `(1480, 494, 38 × 20)` | `72 px` | Sim | Y-sort |
| `prop_z1_cone_west / east` | `LOW_OBSTACLE` | `50 × 61` | `(0.5, 1.0)` | `(1575/1745, 622, 32 × 16)` | `58 px` | Sim | Y-sort |
| `prop_z2_car_sedan_78` | `HIGH_OBSTACLE` | `267 × 129` | `(0.5, 1.0)` | `(2744, 579, 236 × 34)` (`off: +4, -15`) | `185 px` | **NÃO** (`blocksJump: true`) | Y-sort |
| `prop_z2_car_suv_79` | `HIGH_OBSTACLE` | `327 × 161` | `(0.5, 1.0)` | `(3162, 578, 282 × 36)` (`off: +2, -16`) | `190 px` | **NÃO** (`blocksJump: true`) | Y-sort |
| `prop_z2_car_pickup_80` | `HIGH_OBSTACLE` | `330 × 146` | `(0.5, 1.0)` | `(3588, 578, 276 × 36)` (`off: +8, -16`) | `190 px` | **NÃO** (`blocksJump: true`) | Y-sort |
| `prop_z2_crate_dock_heal` | `DESTRUCTIBLE` | `88 × 73` | `(0.5, 1.0)` | `(3890, 496, 72 × 24)` | `70 px` | Sim | Y-sort |
| `prop_z2_case_rdm` | `DESTRUCTIBLE` | `86 × 76` | `(0.5, 1.0)` | `(4140, 496, 66 × 24)` | `70 px` | Sim | Y-sort |
| `col_guardhouse_base` | `HIGH_OBSTACLE` | `257 × 238` | `(0.5, 1.0)` | `(4385, 459, 234 × 38)` | `238 px` | **NÃO** (`blocksJump: true`) | Arquitetura |
| `prop_z3_planter_west / east` | `LOW_OBSTACLE` | `63 × 92` | `(0.5, 1.0)` | `(5060/6260, 496, 56 × 22)` | `78 px` | Sim | Y-sort |
| `prop_z3_crate_key` | `DESTRUCTIBLE` | `79 × 71` | `(0.5, 1.0)` | `(5190, 496, 64 × 24)` | `72 px` | Sim | Y-sort |
| `prop_z3_case_cafe_boss` | `DESTRUCTIBLE` | `75 × 67` | `(0.5, 1.0)` | `(6120, 496, 64 × 24)` | `70 px` | Sim | Y-sort |
| `hazard_z1_manhole_open` | `GROUND_HAZARD` | `141 × 61` | `(0.36, 0.55)` | `(760, 596, 58 × 30)` | `0 px` | **Sim (`Z > 12`)** | Solo `-42` |
| `hazard_z1_crater_open` | `GROUND_HAZARD` | `230 × 78` | `(0.5, 0.54)` | `(1660, 622, 116 × 36)` | `0 px` | **Sim (`Z > 12`)** | Solo `-42` |
| `hazard_z2_crater_open` | `GROUND_HAZARD` | `230 × 78` | `(0.5, 0.54)` | `(4020, 642, 116 × 36)` | `0 px` | **Sim (`Z > 12`)** | Solo `-42` |

---

## 3. Portões e Cancelas Compostas (`dynamicGates`)

Todos os 4 dispositivos transversais utilizam **estrutura fixa permanente** (`structureColliders` ativos inclusive em estado `OPEN`) e **um único sprite móvel animado** sem troca de textura nem mudança de âncora:

1. **`gate_zone1_barrier` (`x=2120`, `SLIDING_GATE`):**
   - `structureColliders`: pilar norte `(2098, 470, 44 × 26)` + batente sul `(2098, 682, 44 × 26)` — sempre sólidos.
   - `closedRect`: `(2102, 486, 36 × 204)` — bloqueia 100% do vão quando `CLOSED`, `OPENING` ou `CLOSING`; abre suavemente recolhendo a folha `scaleY: 1.15 -> 0.02`.
2. **`gate_zone2_boom` (`x=4480`, `BOOM_GATE`):**
   - `structureColliders`: pedestal norte `(4456, 468, 48 × 28)` + receptor sul `(4462, 678, 36 × 24)`.
   - `movingPart`: `boom_arm_bar` com pino em `(4480, 444)` girando de `90°` (`CLOSED`) para `-78°` (`OPEN`).
   - `closedRect`: `(4462, 480, 36 × 208)` — bloqueia tanto caminhada quanto tentativa de salto (`closedWalkX=4441`, `closedJumpX=4441`).
3. **`gate_zone3_arena` (`x=4860`, `SLIDING_GATE`, `initialOpen: true`):**
   - Permite entrada livre na esplanada PRODEB; fecha imediatamente ao disparar `BOSS_INTRO` (`hx >= 4960`) aplicando `ejectFromClosingGateIfOverlapping`.
4. **`gate_stage01_exit` (`x=6420`, `SLIDING_GATE`, `initialOpen: false`):**
   - Abre ao derrotar Capitão Timeout (`BOSS_DEFEATED`), liberando a conclusão física da Fase 1 em `hx >= 6460`.
