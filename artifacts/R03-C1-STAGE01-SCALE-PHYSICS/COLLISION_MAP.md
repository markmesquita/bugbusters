# MAPA DE COLISÃO E CLASSIFICAÇÃO FÍSICA DOS ASSETS — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Sistema de Classificação Física (`AssetPhysicsCategory`)

Implementado em `src/game/config/worldScaleConfig.ts`, `src/game/entities/StagePropEntity.ts` e `src/game/systems/StageMapSystem.ts`:

| Categoria (`AssetPhysicsCategory`) | Bloqueia Caminhada? | Bloqueia Salto (`blocksJump`)? | Destrutível? | Provoca Queda/Dano? | Cor no Debug Overlay (`F3`) | Exemplos na Fase 1 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`DECORATION`** | Não | Não | Não | Não | Ciano tracejado | `manhole_closed`, `blue_glitch_puddle`, `speed_bump_asphalt`, `sign_vaga_78..80`, `haz_z2_out_of_bounds_crater` |
| **`SOLID`** | Sim | Sim (`Z=220..240`) | Não | Não | Vermelho sólido | Fachadas PLAC, muros superiores (`wall_z1_upper`, `wall_z2_upper`, `wall_z3_upper`), `guardhouse_portaria`, `door_office_glass` |
| **`LOW_OBSTACLE`** | Sim (`Z < 62`) | **Não** (saltável) | Não | Não | Amarelo / Laranja | `bench_wood`, `trash_bin_tall`, `traffic_cone`, `sawhorse_barrier` |
| **`HIGH_OBSTACLE`** | Sim | **Sim** (`Z=146..180`) | Não | Não | Azul-claro + Base Laranja | `car_sedan_grey` (`prop_z2_car_red`), `car_suv_white` (`prop_z2_suv_blue`), `car_pickup_red`, grades altas |
| **`DESTRUCTIBLE`** | Sim (enquanto íntegro) | Não (`Z < 68`) | **Sim** (4 estágios) | Não | Laranja vivo | `destruct_crate_01`, `destruct_boxes_01`, `destruct_pallet_01`, `destruct_case_01`, `destruct_barrel_blue_01` |
| **`INTERACTIVE`** | Sim (enquanto íntegro) | Não (`Z < 72`) | **Sim** | **Gêiser causa dano em inimigos** | Magenta / Laranja | `prop_z1_hydrant_01`, `prop_z2_hydrant_01`, `prop_z3_hydrant_01` |
| **`DYNAMIC_GATE`** | Sim (`CLOSED`/`OPENING`/`CLOSING`) | **Sim** (Grades/Pilares `blocksJump: true`) | Não | Ejeta no fechamento | Roxo (`CLOSED`) / Verde (`OPEN`) | `gate_zone1_barrier`, `gate_zone2_boom`, `gate_zone3_arena`, `gate_stage01_exit` |
| **`GROUND_HAZARD`** | Não (caminhar aciona queda) | Saltável (`Z > 12`) | Não | **Queda + `-15..18 HP`** | Vermelho vivo + Respawn Verde | `haz_z1_manhole_open_01`, `haz_z1_crater_open_01`, `haz_z2_manhole_open_01`, `haz_z2_crater_open_01` |
| **`COLLECTIBLE`** | Não (coleta por contato) | Não | Não | Recupera HP / Score / RDM | Verde-esmeralda | `CAFE_EXPRESSO`, `LANCHE_MADRUGADA`, `MOEDA_ALADA`, `CHAVE_CONSENTIMENTO`, `RADIO_RDM` |
| **`OCCLUDER`** | Não | Não | Não | Oclui plano frontal (`depth: 910`) | Azul escuro | Postes e arbustos de primeiro plano (`fg_lamp_*`, `fg_bush_*`) |

---

## 2. Geometria dos 4 Portões e Cancelas Dinâmicos (`dynamicGates`)

Cada portão em `StageMapSystem.ts` separa explicitamente:
1. **`structureColliders`:** Pilares e grades laterais fixas (`blocksJump: true`), cobrindo desde o limite superior (`y = 465`) até a borda inferior (`y = 710`) fora da abertura da pista, impedindo contorno pelas extremidades ou por salto.
2. **`closedRect`:** Colisor físico da parte móvel (folha metálica do portão ou braço articulado da cancela), ativo nos estados `CLOSED`, `OPENING` e `CLOSING`, e liberado exclusivamente quando o estado atinge `OPEN`.
3. **`progressionBarrierRect`:** Barreira lógica transversal de progressão de zona.
4. **`interactionZoneRect`:** Área de detecção de proximidade.
5. **Ejeção Segura no Fechamento (`ejectFromClosingGateIfOverlapping`):** Quando `gate_zone3_arena` entra em `CLOSING`, qualquer entidade sobreposta a `closedRect` é deslocada suavemente para dentro da arena (`x = closedRect.right + halfW + 8`).

| ID do Portão | Tipo / Atlas Frame | Posição (`x, groundY`) | Colisor Móvel (`closedRect`) | Pilares/Grades Laterais (`structureColliders`) | `blocksJump` | Estado Inicial |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **`gate_zone1_barrier`** | Portão Deslizante (`sliding_gate_*`) | `(1990, 646)` | `x: 1954, y: 512, w: 72, h: 136` | Superior: `x:1948, y:465, w:84, h:48`<br>Inferior: `x:1948, y:648, w:84, h:62` | `true` | `CLOSED` |
| **`gate_zone2_boom`** | Cancela Automática (`boom_gate_*`) | `(4190, 644)` | `x: 4154, y: 514, w: 72, h: 132` | Superior: `x:4148, y:465, w:84, h:50`<br>Inferior: `x:4148, y:646, w:84, h:64` | `true` | `CLOSED` |
| **`gate_zone3_arena`** | Portão de Contenção (`sliding_gate_*`) | `(4460, 646)` | `x: 4424, y: 512, w: 72, h: 136` | Superior: `x:4418, y:465, w:84, h:48`<br>Inferior: `x:4418, y:648, w:84, h:62` | `true` | `OPEN` (fecha no Boss) |
| **`gate_stage01_exit`** | Portão Retrátil Final (`retract_gate_*`) | `(6180, 646)` | `x: 6144, y: 510, w: 72, h: 138` | Superior: `x:6138, y:465, w:84, h:46`<br>Inferior: `x:6138, y:648, w:84, h:62` | `true` | `CLOSED` |

---

## 3. Prevenção de Tunneling (`Substeps` em `StageMapSystem.resolveHeroMovement`)

- Todo deslocamento horizontal/vertical do herói (caminhada, corrida, movimento diagonal, salto, avanço de ataque, *Hotfix Relâmpago* de Carlos e knockback recebido) passa obrigatoriamente por `StageMapSystem.resolveHeroMovement`.
- Deslocamentos maiores que `6 px` por frame são subdivididos em `steps = Math.ceil(maxDelta / 6)` subpassos independentes nos eixos X e Y, impedindo que velocidades altas ou knockbacks atravessem colisores finos ou cancelas fechadas.
