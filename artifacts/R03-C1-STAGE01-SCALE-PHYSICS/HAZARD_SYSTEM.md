# SISTEMA DE GROUND HAZARDS (BURACOS, BUEIROS E CRATERAS) — `R03-C1-STAGE01-SCALE-PHYSICS`

## 1. Correção da Classificação Anterior (`R03` ➔ `R03-C1`)

Na entrega `R03`, aberturas reais no asfalto (`manhole_open` e `cable_crater_open`) haviam sido listadas apenas como `groundDecals` sem efeito físico. Na `R03-C1`, foi implementado um sistema completo e reutilizável de **Ground Hazards** em `StageMapSystem.ts`, `HeroEntity.ts` e `EnemyEntity.ts` com os 5 comportamentos exigidos pela Seção 9:

| Tipo (`GroundHazardType`) | Categoria Física | `causesFall` | Comportamento Físico no Gameplay |
| :--- | :---: | :---: | :--- |
| **1. `CLOSED_MANHOLE`** (`manhole_closed`) | `DECORATION` | `false` | Superfície metálica totalmente caminhável sem risco de queda. |
| **2. `OPEN_MANHOLE`** (`manhole_open`) | `GROUND_HAZARD` | `true` | Abertura real na faixa caminhável; provoca queda quando o centro do footprint dos pés (`coreFootRect`) entra em `openingRect` com `jumpHeightZ <= 12`. |
| **3. `OPEN_CRATER`** (`cable_crater_open`) | `GROUND_HAZARD` | `true` | Cratera aberta com cabos expostos na faixa caminhável; provoca queda ao caminhar sobre ela ou aterrissar dentro dela (`jumpHeightZ <= 12`). |
| **4. `PUDDLE_DECORATION`** (`blue_glitch_puddle`) | `DECORATION` | `false` | Poça d'água/glitch puramente estética (`causesFall: false`). |
| **5. `OUT_OF_BOUNDS_HOLE`** (`cable_crater_open` em `y=456`) | `DECORATION` | `false` | Abertura ambiental situada fora da área caminhável (`y < minWalkY`), inacessível aos pés dos personagens. |

---

## 2. Catálogo de Ground Hazards na Fase 1 (`public/assets/maps/stage01_map.json`)

| ID | Tipo | Zona | Posição (`x, y`) | Geometria de Queda (`openingRect`) | Ponto de Retorno Seguro (`safeRespawn`) | Dano de Queda (`damage`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `haz_z1_manhole_closed_01` | `CLOSED_MANHOLE` | Zona 1 | `(640, 560)` | `w: 0, h: 0` (caminhável) | — | `0 HP` |
| **`haz_z1_manhole_open_01`** | **`OPEN_MANHOLE`** | Zona 1 | `(1040, 590)` | `x: 1006, y: 575, w: 68, h: 30` | `(935, 590)` | **`15 HP`** |
| **`haz_z1_crater_open_01`** | **`OPEN_CRATER`** | Zona 1 | `(1660, 626)` | `x: 1606, y: 608, w: 108, h: 36` | `(1535, 626)` | **`18 HP`** |
| `haz_z2_puddle_01` | `PUDDLE_DECORATION` | Zona 2 | `(2210, 635)` | `w: 0, h: 0` (caminhável) | — | `0 HP` |
| **`haz_z2_manhole_open_01`** | **`OPEN_MANHOLE`** | Zona 2 | `(2820, 640)` | `x: 2786, y: 625, w: 68, h: 30` | `(2710, 640)` | **`15 HP`** |
| **`haz_z2_crater_open_01`** | **`OPEN_CRATER`** | Zona 2 | `(3540, 568)` | `x: 3486, y: 550, w: 108, h: 36` | `(3410, 568)` | **`18 HP`** |
| `haz_z2_out_of_bounds_crater` | `OUT_OF_BOUNDS_HOLE` | Zona 2 | `(3910, 456)` | Fora da área caminhável (`y=456 < 476`) | — | `0 HP` |
| `haz_z3_manhole_closed_02` | `CLOSED_MANHOLE` | Zona 3 | `(5180, 630)` | `w: 0, h: 0` (caminhável) | — | `0 HP` |

---

## 3. Mecânica de Detecção, Estado de Queda Ambiental, Oclusão e Recuperação

1. **Detecção por Footprint e Permissão de Salto (`StageMapSystem.checkGroundHazardFall`):**
   - Enquanto `jumpHeightZ > 12 px`, o herói sobrevoa `openingRect` livremente sem cair.
   - Se o herói caminhar sobre o buraco (`jumpHeightZ === 0`) ou aterrissar de um salto dentro da geometria de `openingRect` (`jumpHeightZ <= 12 px`), `checkGroundHazardFall` retorna a instância do `GroundHazardInstance`.
2. **Composição Visual Provisória Coerente (`HeroEntity.triggerEnvironmentalFall`):**
   - **Nota transparente (Seção 9):** Como as folhas de sprite originais dos heróis não possuem uma linha de animação exclusiva para queda em buraco, o estado `FALLING_PIT` utiliza uma composição temporária coerente (`760 ms`) com:
     - Centralização gradual da coordenada `(groundX, groundY)` no centro da abertura;
     - Sequência de frames `hurt_02` ➔ `knockdown_01..03` com deslocamento vertical para baixo (`sinkOffset` de `0 px` até `68 px`) e redução de escala (`1.00 ➔ 0.72`);
     - **Máscara Geométrica de Oclusão (`pitMaskGraphics`):** Recorta dinamicamente os pixels do personagem abaixo da borda interna do buraco (`groundY + 6`), criando a ilusão real de que o corpo está entrando na abertura do asfalto;
     - Efeito visual de impacto e poeira + banner explicativo.
3. **Penalidade de HP, Retorno Seguro e Prevenção de Loop de Queda:**
   - Aplica a penalidade configurável (`15 HP` para bueiro aberto, `18 HP` para cratera aberta).
   - Ao final dos `760 ms` (se `hp > 0`), reposiciona o herói em `safeRespawn` (validado contra `resolveHeroMovement`), concede **`1400 ms` de invulnerabilidade piscante (`invulnerableRemainingMs`)** e **`1200 ms` de imunidade a queda (`hazardRecoveryImmunityMs`)**, tornando impossível cair em loop ou ficar preso.
4. **Comportamento de Inimigos Terrestres vs. Voadores (`EnemyEntity.ts`):**
   - **`locomotionType = 'GROUND'` (`SYNTAX_BUG`, `HTTP_400`):** Quando empurrados por golpes ou knockback para dentro de `openingRect` com `jumpHeightZ <= 12`, sofrem queda ambiental com afundamento vertical e oclusão no buraco.
   - **`locomotionType = 'FLYING'` (`REQ_SPAMMER`):** Ignoram `checkGroundHazardFall`, sobrevoando bueiros e crateras sem cair.
