# LEVEL DESIGN E COMPOSIÇÃO MODULAR DA FASE 1 — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Justificativa Técnica do Novo Dimensionamento (`6400 × 720 px`)

- **Largura anterior (R03):** `5504 px` (com escala comprimida e uso de `stage01_panorama.png`).
- **Referência histórica inicial:** `~11520 px` (descartada conforme diretriz da Seção 12 para não esticar artificialmente a fase).
- **Novo dimensionamento adotado (`R03-C1`):** **`6400 × 720 px`** (`5,0` viewports horizontais de `1280 px`).
  - Com os heróis na escala `1,00 U = 172 px` (`walkSpeed = 205..235 px/s`, `runSpeed = 348..395 px/s`), percorrer `6400 px` em linha reta sem combate leva `~17 s` correndo ou `~29 s` caminhando.
  - Somando os **5 confrontos táticos obrigatórios** (Onda 1 Calçadão, Onda 2 Sede PLAC + Hidrante, Evento João + Onda Estacionamento, Suporte Renata + Suporte RDM Luciano + Onda Final do Pátio, e Boss Fight contra Capitão Timeout com Congelamento Temporal), a duração real de conclusão fica entre **1 min 45 s e 2 min 35 s**, dentro do relógio de Sprint de **3 minutos (`180 s`)** sem trechos vazios nem repetição artificial.

---

## 2. Separação Efetiva de Camadas (Eliminação de `stage01_panorama.png`)

Para eliminar integralmente a sobreposição de carros, mesas, hidrantes e cancelas que estavam pintados em `stage01_panorama.png`, a Fase 1 foi reconstruída em **11 camadas independentes** (`scripts/generate-stage01-map-r03-c1.py` ➔ `public/assets/maps/stage01_map.json`):

1. **Céu e Gradiente Crepuscular (`depth: -50`):** Gradiente atmosférico superior.
2. **Horizonte Urbano (`stage01_parallax_sky`, `scrollFactorX: 0.16`, `depth: -40`):** Skyline corporativo distante sem objetos de solo.
3. **Vegetação Distante (`stage01_parallax_trees`, `scrollFactorX: 0.35`, `depth: -30`):** Copa de árvores e palmeiras ao fundo.
4. **Arquitetura Modular (`architectureModules`, `depth: -24..-18`):** Módulos limpos posicionados acima da linha do meio-fio (`groundY = 468..474`):
   - Cafeteria (`facade_coffee_shop`), Sede Oficial PLAC (`facade_plac_official`, `facade_plac_building`, `facade_modern_office`), Muros de Alvenaria/Grades (`wall_brick_fence_segment`), Docas de Carga/Descarga (`loading_dock_bay`), Caminhão PLAC (`truck_delivery_plac`), Guarita da Portaria (`guardhouse_portaria`) e Pórtico Principal (`gate_arch_portaria`).
5. **Piso Urbano e Faixa Asfáltica (`stage01_floor_tile`, `depth: -20`):** Calçada superior + pista de asfalto (`y = 474..696`).
6. **Decorações de Solo (`groundDecals`, Categoria `DECORATION`, `depth: -11`):**
   - Faixas de vaga (`sign_vaga_78`, `sign_vaga_79`, `sign_vaga_80`), lombadas (`speed_bump_asphalt`), poças d'água/glitch (`blue_glitch_puddle`) e bueiros fechados (`manhole_closed`).
7. **Riscos Ambientais de Solo (`groundHazards`, Categoria `GROUND_HAZARD`, `depth: -9`):**
   - Bueiros abertos (`manhole_open`) e crateras de cabos abertas (`cable_crater_open`) com detecção real de queda por footprint, mais 1 cratera externa de referência (`OUT_OF_BOUNDS_HOLE` em `y = 456`, fora da faixa caminhável).
8. **Portões e Cancelas Dinâmicos (`dynamicGates`, Categoria `DYNAMIC_GATE`, profundidade Y-sorted):**
   - `gate_zone1_barrier` (`x = 1990`), `gate_zone2_boom` (`x = 4190`), `gate_zone3_arena` (`x = 4460`) e `gate_stage01_exit` (`x = 6180`).
9. **Objetos Físicos e Interativos (`props`, Categorias `LOW_OBSTACLE`, `HIGH_OBSTACLE`, `DESTRUCTIBLE`, `INTERACTIVE`, profundidade Y-sorted):**
   - Bancos, lixeiras, hidrantes destrutíveis com gêiser de água, caixas/pallets/barris com drops, Sedan corporativo, SUV corporativo e Picape de manutenção.
10. **Entidades Vivas e Efeitos (`depth: groundY`):** Heróis, NPCs (João, Renata, Luciano + Carro Blindado PLAC), Inimigos, Capitão Timeout e projéteis.
11. **Foreground (`foreground`, Categoria `OCCLUDER`, `depth: 910`):** Postes de iluminação e vegetação no extremo inferior (`groundY = 716`).

---

## 3. Desenho Espacial das Três Zonas (`x = 0 .. 6400`)

### Zona 1 — Calçadão da Cafeteria & Sede PLAC (`x = 0 .. 2050`, `walkableY = 478 .. 692`)
- **Percurso e Variação Espacial:** Calçadão amplo (`214 px` de profundidade Y) em frente à Cafeteria e à Sede Oficial PLAC.
- **Obstáculos e Riscos:**
  - Mobiliário urbano (`bench_wood`, `trash_bin_tall`) posicionado junto ao meio-fio superior (`y = 492..495`), deixando corredor livre inferior de `190 px`.
  - **Bueiro Aberto 1 (`haz_z1_manhole_open_01`, `x = 1040, y = 590`):** Na faixa central, permitindo desvio por cima (`y = 495..565`), por baixo (`y = 615..688`) ou salto (`Z > 12`).
  - **Hidrante Interativo 1 (`prop_z1_hydrant_01`, `x = 1310, y = 516`):** Em frente à Sede PLAC; ao ser quebrado, dispara gêiser de água que causa dano e knockback nos inimigos da Onda 2.
  - **Cratera Aberta 1 (`haz_z1_crater_open_01`, `x = 1660, y = 626`):** Próxima ao fim da Zona 1, exigindo atenção antes do portão `gate_zone1_barrier` (`x = 1990`).

### Zona 2 — Estacionamento & Pátio de Serviços (`x = 2050 .. 4250`, `walkableY = 476 .. 696`)
- **Corredores Fisicamente Utilizáveis ao Redor dos Veículos:**
  1. **Automóvel Sedan Corporativo (`prop_z2_car_red`, `x = 2480, y = 584`, footprint `224 × 52` ➔ `y = 558..610`):**
     - **Corredor Superior (Traseira/Calçada):** `y = 476 .. 558` (**`82 px` livres** para `HERO_FOOT_BOX.HEIGHT = 22 px`).
     - **Corredor Inferior (Frente/Pista):** `y = 610 .. 696` (**`86 px` livres**).
  2. **SUV Corporativo (`prop_z2_suv_blue`, `x = 3260, y = 592`, footprint `248 × 56` ➔ `y = 564..620`):**
     - **Corredor Superior:** `y = 476 .. 564` (**`88 px` livres**).
     - **Corredor Inferior:** `y = 620 .. 696` (**`76 px` livres**).
  3. **Picape de Manutenção (`prop_z2_pickup_red`, `x = 3780, y = 542`, footprint `228 × 48` ➔ `y = 518..566`):**
     - **Corredor Superior:** `y = 476 .. 518` (**`42 px` livres**).
     - **Corredor Inferior Amplo:** `y = 566 .. 696` (**`130 px` livres**).
- **Eventos e Riscos da Zona 2:**
  - Bueiro Aberto (`haz_z2_manhole_open_01`, `x = 2820, y = 640`) e Cratera de Cabos (`haz_z2_crater_open_01`, `x = 3540, y = 568`).
  - Evento obrigatório de **João (`x >= 2260`)** com tempestade de Balões de Escopo.
  - Suporte obrigatório de **Renata (`x >= 3180`)** entregando Cafés Expressos (`+35% HP`).
  - Drop de **Rádio RDM (`prop_z2_crate_rdm`, `x = 3420, y = 654`)** acionando **Luciano** e o **Carro Blindado PLAC**.
  - Saída controlada pela cancela automática `gate_zone2_boom` (`x = 4190`).

### Zona 3 — Portaria Principal & Arena do Capitão Timeout (`x = 4250 .. 6400`, `walkableY = 480 .. 694`)
- **Passagens e Arena de Boss:**
  - Portão de contenção `gate_zone3_arena` (`x = 4460`): inicia `OPEN` para permitir a entrada na portaria e fecha (`CLOSING ➔ CLOSED`) quando o herói cruza `x >= 4620`, travando a arena `x = 4500 .. 6140` (`1640 px` de largura × `214 px` de profundidade Y).
  - Obstáculos periféricos posicionados nas bordas (`prop_z3_crate_coffee_01` em `y = 508`, `prop_z3_hydrant_01` em `y = 506`, `prop_z3_crate_snack_01` em `y = 668`), deixando o centro da arena amplo para manobras e esquiva dos ataques e do **Congelamento Temporal** do Capitão Timeout.
  - Portão de saída `gate_stage01_exit` (`x = 6180`): abre após a derrota do Capitão Timeout, liberando o avanço final até `x >= 6240` (`STAGE_COMPLETED`).
