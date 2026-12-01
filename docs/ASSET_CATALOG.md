# Catálogo e Diagnóstico Técnico de Assets — BUGBUSTERS (`R01` + `R02` + `R02-CORRECTION`)

> **Regra de Preservação:** Todos os arquivos originais recebidos permanecem intactos em `assets/originals/`. Os recursos processados para consumo em runtime pelo Phaser 3 residem em `public/assets/processed/`, `public/assets/ui/` e `public/assets/maps/`.

---

## 1. Arte de Interface e Abertura (`public/assets/ui/`)

| Arquivo | Chave Phaser | Resolução | Formato | Uso no Jogo |
|---|---|---|---|---|
| `public/assets/ui/splash.png` | `ui_splash` | `1376 × 768` | PNG RGBA | Arte principal de abertura no `MainMenuScene` (ajustada proporcionalmente para `1280 × 720`). |

---

## 2. Atlas RGBA + JSON dos Heróis Jogáveis (`public/assets/processed/heroes/`)

Gerados por `scripts/process-heroes-r02.py` com células simétricas (`560 × 520 px`), origem nos pés `(0.5, 1.0)` e remoção completa de fundo verde:

| Herói | Atlas PNG | Atlas JSON | Chave Phaser | Frames | Ciclos Disponíveis |
|---|---|---|---|---|---|
| **Róberio** | `roberio_atlas.png` (`2240×2080`) | `roberio_atlas.json` | `hero_roberio_atlas` | 16 (`#00..#15`) | `IDLE` (1f estático temporário), `WALK` (3f ping-pong 10fps), `ATTACK_1..3`, `WEAPON`, `SPECIAL`, `JUMP`, `JUMP_ATTACK`, `KNOCKDOWN`, `VICTORY` |
| **Carlos** | `carlos_atlas.png` (`2240×2080`) | `carlos_atlas.json` | `hero_carlos_atlas` | 16 (`#00..#15`) | `IDLE` (1f estático temporário), `WALK` (3f ping-pong 10fps), `ATTACK_1..3`, `WEAPON`, `SPECIAL`, `JUMP`, `JUMP_ATTACK`, `KNOCKDOWN`, `VICTORY` |
| **Mark** | `mark_atlas.png` (`2240×2080`) | `mark_atlas.json` | `hero_mark_atlas` | 16 (`#00..#15`) | `IDLE` (1f estático temporário), `WALK` (3f ping-pong 10fps), `ATTACK_1..3`, `WEAPON`, `SPECIAL`, `JUMP`, `JUMP_ATTACK`, `KNOCKDOWN`, `VICTORY` |

---

## 3. Cenário Reconstruído e Objetos Reais da Fase 1 (`public/assets/processed/stage01/` e `public/assets/maps/`)

Extraídos de `assets/originals/stage1_bg.png.jpeg` por `scripts/process-stage01-r02c.py`:

| Recurso | Arquivo | Chave Phaser | Dimensões | Descrição Técnica |
|---|---|---|---|---|
| **Background Panorâmico** | `stage01_panorama.png` | `stage01_panorama` | `2752 × 620` | Faixa superior limpa do cenário da Fase 1 (Estacionamento, Quiosque Digital Worker, Cafeteria, Edifício PLAC, Portaria Principal e Guarita). |
| **Módulo de Piso** | `stage01_floor_tile.png` | `stage01_floor_tile` | `512 × 120` | Tile horizontalmente repetível de calçada/meio-fio/asfalto para compor a extensão do piso sem esticar texturas. |
| **Atlas de Objetos Reais (Props)** | `stage01_props_atlas.png` + `.json` | `stage01_props_atlas` | `692 × 776` (11 frames RGBA) | Objetos recortados sem fundo verde: `hydrant_intact`, `hydrant_cracked`, `hydrant_gushing`, `hydrant_broken`, `car_sedan_dark`, `car_sedan_silver`, `trash_can_closed`, `trash_can_full`, `trash_can_small`, `crate_wood_01`, `crate_wood_02`. |
| **Mapa Orientado a Dados JSON** | `public/assets/maps/stage01_map.json` | `stage01_map` | JSON Tiled-compatible | Define camadas de background, piso, `walkableBands`, `staticColliders` (paredes, quiosque, mesas, vasos, grade metálica e guarita), `props` com `footprint` físico nos pés e `combatZones`. |

---

## 4. Assets Complementares Solicitados à Equipe de Arte

1. **Frames Complementares dos Heróis:**
   - `idle_02` e `idle_03` (2 frames extras por herói para respiração em repouso, substituindo o `IDLE` estático temporário).
   - 3 a 5 frames intermediários adicionais de caminhada (`WALK`) para ciclo completo de 6 a 8 frames.
2. **Módulos Horizontais Extras para Ampliar a Fase 1 até ~9 Telas (~11.520 px):**
   - A arte original `stage1_bg.png.jpeg` cobre `2752 px` (~2,15 telas de `1280 px`). Para atingir 3 telas por zona (~9 telas na fase) sem esticar a imagem e sem repetição excessiva, solicitar 3 módulos panorâmicos seamlessly conectáveis (Calçadão, Fachada PLAC e Pátio da Portaria).
3. **Cenários e Props Separados das Fases 2 a 6:**
   - Props destrutíveis isolados em fundo transparente/chroma para as Fases 2, 3 e 4, e backgrounds completos das Fases 5 e 6.
