# AUDITORIA DE ATLAS, RECORTES E INTEGRIDADE DE SPRITES — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Diagnóstico da Entrega Anterior (`R03`)

A auditoria automatizada e visual sobre os atlas gerados na `R03` identificou **55 células com recorte truncado** nas 10 folhas de personagens (`1086 × 1448 px`), além de objetos de cenário decepados ou mapeados para regiões incorretas das folhas originais:

### 1.1. Problemas Detectados em Personagens (R03)
- O script anterior (`process-assets-r03.py`) dividia folhas de `1086 × 1448 px` em uma grade cega de `6 × 8` células fixas de `181 × 181 px`.
- Como diversos quadros de ataque, salto, capa esvoaçante, guitarra/baixo e vitória ultrapassam `181 px` de largura ou cruzam as divisórias fixas, o recorte rígido decepava extremidades e deixava fragmentos do quadro vizinho nas bordas:
  - `hero_mark_base_sheet.png`: **32 células cortadas** (braço/mão e ondas sonoras decepados em `attack_01..06`, `special_01..06`, `victory_01..06` e resíduos no topo das linhas `jump` e `knockdown`).
  - `hero_carlos_base_sheet.png`: **6 células cortadas** (arcos voltaicos do *Hotfix Relâmpago* e pés na linha `jump`).
  - `hero_roberio_base_sheet.png`: **5 células cortadas** (capa vermelha e onda do *Stack Overflow* na coluna 5).
  - `boss_capitao_timeout_sheet.png`: **5 células cortadas** (ampulheta gigante e sobretudo azul nas animações de golpe e poder temporal).
  - `enemy_http_400_sheet.png` e `enemy_purple_goblin_sheet.png`: **10 células cortadas** (escudo 400 e envelopes de requisição).

### 1.2. Problemas Detectados em Objetos e Cenário (R03)
1. **`manhole_open` decepado ao meio:** O recorte anterior (`x=1140..1320, y=545..635` em `stage01_urban_props_sheet.png`) cortava a metade inferior do bueiro aberto porque o objeto real ocupa `y=585..667`.
2. **`manhole_closed` com arte incorreta:** Apontava para `x=675..855, y=545..635` (um círculo rústico que nem correspondia à tampa metálica de bueiro). Corrigido para a tampa circular de ferro fundido `x=1458..1525, y=792..834` de `stage01_urban_tileset_v01.png`.
3. **`cable_crater_open` truncado:** Expandido para `x=890..1122, y=581..672` (`232 × 91 px`), preservando integralmente a borda de asfalto rompido e os cabos de fibra óptica.
4. **`bench_wood` e `trash_bin_tall` trocados por vasos de planta:** Na `R03`, `bench_wood` apontava para `x=610..795, y=55..175` (arbusto em vaso) e `trash_bin_tall` apontava para `x=800..885, y=55..175` (vaso alto). Corrigidos para o banco de madeira real (`x=892..1068, y=79..191`) e a lixeira alta real (`x=1077..1153, y=64..189`).
5. **`boom_gate_open` com base duplicada e desalinhada:** Na `R03`, `boom_gate_open` recortava `x=653..920` de `stage01_gates_barriers_sheet_v02.png` (que continha duas cancelas juntas) enquanto `boom_gate_closed` tinha `216 px`. Corrigido extraindo a cancela individual aberta a 90° (`x=1006..1092, y=50..202`) e normalizando todos os 4 estados (`boom_gate_closed`, `boom_gate_rising_01`, `boom_gate_rising_02`, `boom_gate_open`) em um canvas de `216 × 156 px` com o pedestal amarelo cravado na mesma coordenada X/Y.
6. **Identidade Corporativa PLAC:** Removido qualquer letreiro não autorizado nas fachadas modulares (`facade_plac_building`, `facade_modern_office`) e no caminhão (`truck_delivery_plac`), aplicando a placa corporativa oficial **PLAC** (`facade_plac_official`) e excluindo completamente `stage01_panorama.png`.

---

## 2. Solução Implementada em `scripts/process-assets-r03-c1.py`

1. **Detecção Dinâmica de Vales de Transparência (`find_row_y_splits` e `find_col_x_splits`):**
   - Cada folha `1086 × 1448 px` tem suas 8 faixas horizontais separadas pelos vales reais de transparência entre linhas.
   - Dentro de cada linha, os 6 quadros são separados pelos vales verticais reais daquela linha específica (permitindo que quadros largos de ataque/especial usem até `232 px` sem invadir nem ser cortados pela grade teórica de `181 px`).
2. **Limpeza de Resíduos Adjacentes (`trim_cell_artifacts`):**
   - Remove componentes conexos espúrios de quadros vizinhos nas bordas da célula sem jamais tocar no componente principal do personagem/efeito.
3. **Alinhamento de Pivô no Contato Real com o Solo:**
   - Todas as células de personagens foram normalizadas em `240 × 220 px` com a sola dos pés encostada em `y = 220` (`bottom_gap = 0 px`) e `pivot = { x: 0.5, y: 1.0 }`.

---

## 3. Resultado da Auditoria Pós-Processamento (`R03-C1`)

| Atlas / Folha Processada | Células Totais | Células Cortadas (R03) | Células Cortadas (R03-C1) | Resíduos de Fundo / Halos | Pivô Normalizado | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `hero_roberio_r03_atlas` | 48 | 5 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `hero_carlos_r03_atlas` | 48 | 6 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `hero_mark_r03_atlas` | 48 | 32 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `npc_renata_atlas` | 48 | 0 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `npc_joao_atlas` | 48 | 0 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `npc_luciano_atlas` | 48 | 0 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `enemy_green_beetle_atlas` | 48 | 0 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `enemy_http_400_atlas` | 48 | 5 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `enemy_purple_goblin_atlas` | 48 | 5 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `boss_capitao_timeout_atlas` | 48 | 5 | **0** | 0 | `(0.5, 1.0)` (`bottom_gap=0`) | **ÍNTEGRO** |
| `stage01_r03_props_atlas` | 83 | 4 (`manhole`, `crater`, `bench`, `trash`) | **0** | 0 | `(0.5, 1.0)` | **ÍNTEGRO** |
| `stage01_gates_atlas` | 18 | 1 (`boom_gate_open`) | **0** | 0 | `(0.5, 1.0)` | **ÍNTEGRO** |
| `stage01_hydrant_atlas` | 26 | 0 | **0** | 0 | `(0.5, 1.0)` | **ÍNTEGRO** |

---

## 4. Registro de Limitações dos Assets Originais para a Direção Artística

1. **`assets/originals/stage01_panorama.png`:** Contém carros, mesas de cafeteria, hidrantes, cancelas e texto de placa pintados diretamente no background em escala incompatível com os sprites jogáveis. **Decisão técnica implementada:** Desativado na Fase 1 e substituído por composição modular em camadas (`stage01_parallax_sky`, `stage01_parallax_trees`, `architectureModules`, `stage01_floor_tile`).
2. **Animação dedicada de queda em buraco (`FALL_IN_HOLE`):** As folhas originais `hero_*_base_sheet.png` possuem 8 linhas (`IDLE`, `WALK`, `RUN`, `ATTACK`, `JUMP`, `HURT`, `KNOCKDOWN`, `VICTORY/SPECIAL`), não existindo linha exclusiva de afundamento em bueiro/cratera. **Solução provisória coerente implementada (Seção 9):** Composição com os frames `hurt_02` ➔ `knockdown_01..03`, deslocamento vertical progressivo (`sinkOffset = 0 ➔ 68 px`), máscara geométrica de oclusão (`Graphics.createGeometryMask`) alinhada à borda superior do buraco para ocultar as pernas/tronco à medida que o personagem afunda, anel de impacto e partículas de poeira.
