# REFERÊNCIA CENTRALIZADA DE ESCALA ARTÍSTICA E FÍSICA — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Unidade Fundamental de Escala Global (`1,00 U`)

- **Resolução lógica do mundo:** `1280 × 720 px` (`src/game/config/gameConfig.ts`)
- **Referência arcade comparativa:** *Cadillacs and Dinosaurs* (CPS-1), em que o herói ocupa `~23,9%` da altura vertical da tela (`172 / 720 = 23,89%`), garantindo leitura imediata de golpes, silhuetas, projéteis e profundidade na faixa caminhável (`y = 474..696`).
- **Unidade de Referência (`1,00 U`):** Altura visível real (bounding box não-transparente, sem contar margens transparentes da célula de `240 × 220 px`) de **Róberio em `IDLE` (`idle_01`) = `172 px` lógicos**.
  - Altura visível nativa do frame `idle_01` de Róberio no atlas reprocessado: `158 px` (`y = 62..220`, `bottom_gap = 0 px`).
  - `renderScale` aplicado a Róberio: `172 / 158 = 1.0886` (uniforme nos eixos X e Y: `scaleX === scaleY`).
- **Fonte única da verdade no código:** `src/game/config/worldScaleConfig.ts` (`HERO_REFERENCE_VISIBLE_HEIGHT_PX`, `CHARACTER_WORLD_SCALES`, `WORLD_OBJECT_SCALES`).

---

## 2. Tabela Antropométrica e de Objetos do Mundo (Proporção Relativa a Róberio `1,00 U = 172 px`)

| # | Entidade / Objeto | Faixa Solicitada (Seção 4) | Proporção Adotada (`U`) | Altura Visível Alvo (`px`) | Altura Visível Nativa (`px`) | `renderScale` Uniforme (`X=Y`) | Pivô (`originX, originY`) | Footprint Físico (`w × h px`) | Categoria Física (`AssetPhysicsCategory`) |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | **Róberio** (Herói) | `1,00` | **`1,00 U`** | `172 px` | `158 px` | `1.0886` | `(0.5, 1.0)` | `62 × 22` | Entidade Jogável |
| 2 | **Carlos** (Herói) | `0,95–1,00` | **`0,97 U`** | `167 px` | `162 px` | `1.0309` | `(0.5, 1.0)` | `62 × 22` | Entidade Jogável |
| 3 | **Mark** (Herói) | `0,95–1,00` | **`0,98 U`** | `169 px` | `161 px` | `1.0497` | `(0.5, 1.0)` | `62 × 22` | Entidade Jogável |
| 4 | **Renata** (NPC Suporte AM) | `0,90–1,05` | **`0,94 U`** | `162 px` | `162 px` | `1.0000` | `(0.5, 1.0)` | `54 × 20` | NPC Suporte |
| 5 | **João** (NPC Evento Escopo) | `0,90–1,05` | **`0,96 U`** | `165 px` | `164 px` | `1.0061` | `(0.5, 1.0)` | `56 × 20` | NPC Evento |
| 6 | **Capitão Timeout** (Boss) | `1,20–1,45` | **`1,30 U`** | `224 px` | `171 px` | `1.3099` | `(0.5, 1.0)` | `86 × 30` | Boss da Fase 1 |
| 7 | **Bug de Sintaxe** (Besouro) | Inimigo rasteiro | **`0,50 U`** | `86 px` | `150 px` | `0.5733` | `(0.5, 1.0)` | `48 × 20` | Inimigo (`GROUND`) |
| 8 | **Erro 400** (Bruto HTTP) | Bruto blindado | **`1,02 U`** | `175 px` | `160 px` | `1.0938` | `(0.5, 1.0)` | `68 × 24` | Inimigo (`GROUND`) |
| 9 | **Spammer de Requisição** | Inimigo aéreo/ágil | **`0,90 U`** | `155 px` | `170 px` | `0.9118` | `(0.5, 1.0)` | `54 × 20` | Inimigo (`FLYING`) |
| 10 | **Hidrante** (`hydrant_intact_01`) | `0,35–0,50` | **`0,42 U`** | `72 px` | `140 px` | `0.5143` | `(0.5, 1.0)` | `44 × 20` | `DESTRUCTIBLE` + `INTERACTIVE` |
| 11 | **Caixa Média** (`destruct_crate_01`) | `0,35–0,50` | **`0,42 U`** | `72 px` | `102 px` | `0.7059` | `(0.5, 1.0)` | `68 × 24` | `DESTRUCTIBLE` |
| 12 | **Lixeira** (`trash_bin_tall`) | `0,40–0,52` | **`0,46 U`** | `79 px` | `122 px` | `0.6475` | `(0.5, 1.0)` | `46 × 22` | `LOW_OBSTACLE` |
| 13 | **Banco de Madeira** (`bench_wood`) | `0,40–0,52` | **`0,46 U`** | `79 px` | `110 px` | `0.7182` | `(0.5, 1.0)` | `118 × 26` | `LOW_OBSTACLE` |
| 14 | **Porta Corporativa** (`door_office_glass`) | `1,15–1,30` | **`1,22 U`** | `210 px` | `171 px` | `1.2281` | `(0.5, 1.0)` | `88 × 18` | `SOLID` |
| 15 | **Cancela (Altura do Braço)** (`boom_gate_closed`) | `0,55–0,70` | **`0,62 U`** | `107 px` | `112 px` | `0.9554` | `(0.5, 1.0)` | `72 × 132` | `DYNAMIC_GATE` |
| 16 | **Automóvel Sedan** (`car_sedan_grey`) | `0,75–0,95` | **`0,85 U`** | `146 px` | `95 px` | `1.5368` | `(0.5, 1.0)` | `224 × 52` | `HIGH_OBSTACLE` |
| 17 | **SUV Corporativo** (`car_suv_white`) | `0,90–1,10` | **`0,98 U`** | `168 px` | `112 px` | `1.5000` | `(0.5, 1.0)` | `248 × 56` | `HIGH_OBSTACLE` |
| 18 | **Carro Blindado PLAC** (`armored_01`) | `1,05–1,20` | **`1,12 U`** | `192 px` | `142 px` | `1.3521` | `(0.5, 0.88)` | `268 × 64` | Suporte RDM |
| 19 | **Guarita da Portaria** (`guardhouse_portaria`) | `1,30–1,50` | **`1,38 U`** | `237 px` | `204 px` | `1.1618` | `(0.5, 1.0)` | `196 × 64` | `SOLID` |

---

## 3. Aplicação Global da Escala na Física, Combate e Câmera

1. **Movimentação e Alcance:**
   - Velocidades reais em `src/game/config/heroesConfig.ts` recalibradas para a escala `1,00 U = 172 px`:
     - Róberio: `walkSpeed = 205 px/s`, `runSpeed = 348 px/s`, `jumpVelocity = 610 px/s`.
     - Carlos: `walkSpeed = 235 px/s`, `runSpeed = 395 px/s`, `jumpVelocity = 635 px/s`.
     - Mark: `walkSpeed = 218 px/s`, `runSpeed = 368 px/s`, `jumpVelocity = 620 px/s`.
2. **Footprint, Hurtbox e Hitboxes:**
   - `HERO_FOOT_BOX`: `62 × 22 px` centrado na sola dos pés (`groundX, groundY`).
   - `HERO_HURT_BOX`: `68 × 154 px` acompanhando a silhueta visível de `167..172 px`.
   - Alcance dos ataques (`ATTACK_1 = 96 px`, `ATTACK_2 = 104 px`, `ATTACK_3 = 122 px`, `JUMP_ATTACK = 102 px`) proporcional ao comprimento dos braços/pernas e ondas de energia na escala `1,00 U`.
3. **Prancha Comparativa Integrada no Jogo Real:**
   - Acessível a qualquer momento na `Stage01Scene` via tecla **`F4`** ou API `window.__BUGBUSTERS_STAGE01__.toggleScaleBoard()`, exibindo os 19 elementos lado a lado sobre o mesmo plano de solo (`groundY = 568`) com linhas horizontais graduadas em `0,35 U`, `0,50 U`, `0,70 U`, `1,00 U` e `1,30 U`.
   - Screenshot oficial capturado em `artifacts/R03-C1-STAGE01-SCALE-PHYSICS/scale_calibration_board_1280x720.png`.
