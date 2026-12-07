# Catálogo e Diagnóstico Técnico de Assets — BUGBUSTERS (`R01` ➔ `R03-STAGE01-PLAYABLE`)

> **Regra de Preservação:** Todos os arquivos originais recebidos permanecem intactos em `assets/originals/` (26 arquivos iniciais + 43 arquivos em `assets/originals/art-r03/`). Os recursos processados para consumo em runtime pelo Phaser 3 residem em `public/assets/processed/`, `public/assets/ui/` e `public/assets/maps/`.

---

## 1. Atlas RGBA + JSON da Rodada `R03-STAGE01-PLAYABLE` (`public/assets/processed/r03/`)

Gerados deterministicamente por `scripts/process-assets-r03.py` com limpeza de ruído de canal alfa (`a <= 26 ➔ 0`), normalização de opacidade (`255`) e pivôs nos pés `(0.5, 1.0)`:

| Categoria | Chave Phaser | Caminho em `public/assets/processed/r03/` | Frames | Descrição Técnica |
|---|---|---|---:|---|
| **Herói** | `hero_roberio_r03_atlas` | `heroes/hero_roberio_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`, halo verde externo removido preservando emblema Java amarelo) + 4 poses complementares R02 |
| **Herói** | `hero_carlos_r03_atlas` | `heroes/hero_carlos_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`) + 4 poses complementares R02 |
| **Herói** | `hero_mark_r03_atlas` | `heroes/hero_mark_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`) + 4 poses complementares R02. **R04.04:** `attack_json_burst_03` refeito (272×220, célula 960,1760; efeito `<JSON>` completo) por `scripts/fix-mark-json-vfx-r04-04.py`; atlas `__left` regenerado |
| **NPC** | `npc_renata_atlas` | `npcs/npc_renata_atlas.{png,json}` | 48 | Renata (Agile Master): idle, walk, run, clipboard, kanban, offer_coffee, offer_snack, wave |
| **NPC** | `npc_joao_atlas` | `npcs/npc_joao_atlas.{png,json}` | 48 | João (Client): idle, walk, run, phone, watch, scope_walk, shout, wave |
| **NPC** | `npc_luciano_atlas` | `npcs/npc_luciano_atlas.{png,json}` | 48 | Luciano (PO): idle, walk, run, clipboard, present_rdm, radio, command, wave |
| **Inimigo F1** | `enemy_green_beetle_atlas` | `enemies/enemy_green_beetle_atlas.{png,json}` | 48 | Bug de Sintaxe (besouro verde cibernético) |
| **Inimigo F1** | `enemy_http_400_atlas` | `enemies/enemy_http_400_atlas.{png,json}` | 48 | Erro 400 / Bad Request (robô bípede com monitor) |
| **Inimigo F1** | `enemy_purple_goblin_atlas` | `enemies/enemy_purple_goblin_atlas.{png,json}` | 48 | Spammer de Requisição `<REQ>` (goblin roxo com saco de requisições) |
| **Chefão F1** | `boss_capitao_timeout_atlas` | `bosses/boss_capitao_timeout_atlas.{png,json}` | 48 | Capitão Timeout: intro, idle, walk, slam, punch, time_freeze, hurt, defeat |
| **Cenário F1** | `stage01_hydrant_atlas` | `stage01/stage01_hydrant_atlas.{png,json}` | 26 | Hidrante intacto, vazamento, dano, colapso e gêiser vertical de água |
| **Cenário F1** | `stage01_gates_atlas` | `stage01/stage01_gates_atlas.{png,json}` | 17 | Portão deslizante, cancela automática, portão retrátil, guarita e catracas |
| **Cenário F1** | `stage01_r03_props_atlas` | `stage01/stage01_r03_props_atlas.{png,json}` | 64 | Veículos estacionados, bueiros de fibra óptica, crateras de cabos, placas `ESTACIONAMENTO`/`VAGA` e objetos destrutíveis em 4 estágios |
| **Parallax F1** | `stage01_parallax_sky` | `stage01/stage01_parallax_sky.png` | 1 | Horizonte urbano recortado (`1672 × 540 px`) sem faixa preta/texto inferior |
| **Itens GDD** | `shared_items_atlas` | `shared/shared_items_atlas.{png,json}` | 27 | Café Expresso, Lanche da Madrugada, Moeda Alada (6f), Chave de Consentimento, Rádio RDM e equipamentos de TI |
| **VFX** | `shared_vfx_atlas` | `shared/shared_vfx_atlas.{png,json}` | 32 | Hit sparks, slashes, anéis de choque, explosão, poeira, projétil de energia e aura azul |
| **Veículo RDM** | `vehicle_plac_armored_atlas` | `shared/vehicle_plac_armored_atlas.{png,json}` | 7 | Carro Blindado da PLAC intacto e em deslocamento (sem a torreta bélica não autorizada da linha 4) |

---

## 1B. Recursos Reconstruídos da Fase 1 — `R03-C2-STAGE01-LEVEL-DESIGN` (`public/assets/processed/r03_c2/stage01/`)

> **Correção Institucional Obrigatória (R03-C2):** **PRODEB** é a instituição (identificada com seu logotipo oficial na fachada única da sede na Zona 3); **PLAC** é o sistema protegido (preservado no *Carro Blindado da PLAC* e contexto sistêmico); **CSOL-4** é a coordenação. Nenhum edifício institucional usa `"PLAC"` como letreiro de fachada nem se repete como textura de fundo.

Gerados deterministicamente por `scripts/process-assets-r03-c2.py`:

| Categoria | Chave Phaser | Caminho em `public/assets/processed/r03_c2/stage01/` | Frames | Descrição Técnica |
|---|---|---|---:|---|
| **Logo Institucional** | — (composto na fachada) | `logo_prodeb.png` | 1 | Logotipo oficial encaminhado pelo PO (`/home/markmesquita/Pictures/logo_prodeb.png`, RGBA transparente `631×255`) aplicado à fachada da **Sede PRODEB** |
| **Parallax F1 (Céu)** | `stage01_c2_parallax_sky` | `stage01_parallax_sky.png` | 1 | Céu contínuo seamless sem corte horizontal nem prédios duplicados (`1360×390`) |
| **Parallax F1 (Horizonte)** | `stage01_c2_parallax_horizon` | `stage01_parallax_horizon.png` | 1 | Horizonte distante arborizado contínuo de `v02` (`2136×206`) sem faixa rosa/transparente |
| **Piso Zona 1** | `stage01_c2_floor_z1` | `stage01_floor_z1.png` | 1 | Rua pública (`2220×272`): calçada superior com meio-fio amarelo, rampa, faixa dupla contínua e faixa de pedestres |
| **Piso Zona 2** | `stage01_c2_floor_z2` | `stage01_floor_z2.png` | 1 | Estacionamento (`2320×272`): asfalto liso sem faixa dupla de avenida, 3 baias pintadas largas alinhadas a `VAGA 78/79/80`, faixa da doca e zebra da cancela |
| **Piso Zona 3** | `stage01_c2_floor_z3` | `stage01_floor_z3.png` | 1 | Complexo PRODEB (`2180×272`): trilhos embutidos dos portões (`4860` e `6420`) e faixa de pedestres da Sede PRODEB (`5560`) |
| **Arquitetura & Props F1** | `stage01_c2_arch_atlas` | `stage01_c2_arch_atlas.{png,json}` | 57 | Sede única **PRODEB**, Guarita única, Cafeteria limpa, Doca de carga, muros contínuos e gradis limpos (sem cancela colada no muro), carros (`car_sedan_grey`, `car_suv_white`, `car_pickup_red`), mobiliário e destrutíveis limpos |
| **Portões & Cancelas** | `stage01_c2_gates_atlas` | `stage01_c2_gates_atlas.{png,json}` | 8 | Peças separadas para orientação transversal 2.5D: `boom_pedestal_base`, `boom_arm_bar`, `boom_receiver_post`, `gate_pillar_post`, `gate_south_receiver`, `gate_sliding_leaf_transversal` |

---

## 2. Assets Rejeitados para Gameplay ou Reservados para Fases 2 a 6

- **Rejeitados para uso direto em gameplay na Fase 1:**
  - `stage01_destruction_sheet_v02.png` (prédios, árvores e carros explodindo sem respaldo no GDD).
  - `stage01_urban_tileset_v02.png` (quadriculado cinza incorporado no asfalto).
  - `stage01_modular_assets.png` e `stage01_boss_arena_concept.png` (marca não canônica `"MAGNI"`).
  - Linha 4 de `vehicle_plac_armored_sheet.png` (torreta lança-mísseis sem respaldo no GDD).
  - Banners conceituais `stage01_*_concept.png` (usados exclusivamente como referência visual de composição).
- **Catalogados e reservados para as Fases 2 a 6 (R04+):**
  - `npc_ze_da_infra_sheet.png`
  - `enemy_ flaming_skull_sheet.png`, `enemy_flying_drone_sheet.png`, `enemy_masked_bandit_sheet.png`, `enemy_NullPointer_hound_sheet.png`, `enemy_spider_bot_sheet.png`, `enemy_trojan_horse_sheet.png`
  - `boss_02_golem_escopo_sheet.png`, `boss_03_dona_fisco_sheet.png`, `boss_04_banco_parceiro_sheet.png`, `boss_05_mecha_mainframe_sheet.png`, `boss_06_apocalipse_zeroday_sheet.png`

### Fase 2 em runtime (`R05-STAGE02-PLAYABLE`)

Processados por `scripts/process-assets-r05-stage02.py` a partir de `assets/originals/art-r05-stage02/` e das folhas oficiais já existentes. Publicados em `public/assets/processed/r05/` e `public/assets/maps/stage02_map.json`.

| Uso | Chave Phaser | Origem | Observação |
|---|---|---|---|
| Vírus de Memória | `enemy_memory_virus_atlas` | `art-r05-stage02/enemy_memory_virus_sheet.png` | Folha oficial. Idle 3, walk/run/attack 6, hurt 4, death 6. |
| Null Pointer | `enemy_null_pointer_atlas` | `art-r05-stage02/enemy_NullPointer_hound_sheet.png` | Folha oficial. 6/6/6/6/4/6. |
| Golem do Escopo | `boss_golem_escopo_atlas` | `art-r03/boss_02_golem_escopo_sheet.png` | Folha oficial do chefão. |
| Cenário modular | `stage02_arch_atlas`, `stage02_props_atlas`, pisos e teto | `art-r05-stage02/` | Panorama é só referência. Textos corrigidos na arte processada. |

Null Pointer e Vírus de Memória usam as folhas oficiais da C2. O horizonte `stage02_parallax_far.png` entra com scroll 0,28, sem repetir a imagem, e aparece nas janelas. Luminárias e vasos do `stage02_foreground_sheet.png` ficam no scroll do mapa, atrás do herói. O miolo do mapa não foi regerado. O complemento da Fase 3 em `assets/originals/art-r05-stage03/` alimenta `public/assets/processed/r05/stage03/` e `stage03_map.json`. A colunata externa e a folha de foreground opaca não entram no corredor. Não há folha de Auditor Corrompido.

A Fase 4 em `assets/originals/art-r05-stage04/` alimenta `public/assets/processed/r05/stage04/`, `stage04_map.json`, `enemy_drone_500_atlas`, `enemy_trojan_atlas` (folha `art-r03`), `boss_mecha_mainframe_atlas` e reutiliza `npc_ze_infra_atlas`. O panorama de referência não é o mapa. Parallax `stage04_parallax_z1..z3` entra atrás das aberturas com scroll 0,20–0,35, sem repetição.

A Fase 5 em `assets/originals/art-r05-stage05/` alimenta `public/assets/processed/r05/stage05/` e `stage05_map.json`. `genio_sheet.jpeg` gera `boss_genio_corrompido_atlas`; `banco_parceiro_sheet.jpeg` gera `npc_banco_parceiro_atlas` (suporte, não chefão). João e Zé reutilizam seus atlas publicados. O escudo vem de `stage05_consent_shield.png`. O panorama permanece apenas como referência. A arte do Parasita de Duplicidade está ausente: `enemy_memory_virus_atlas` é substituto provisório, não definitivo.

A Fase 6 em `assets/originals/art-r05-stage06/` alimenta `public/assets/processed/r05/stage06/` e `stage06_map.json`. `assets/originals/apocalipse_zeroday_sheet.png.jpeg` gera `boss_apocalipse_zeroday_atlas` com nove poses. A alavanca candidata gera `lever_rest` e `lever_activated`; o segundo estado é sintetizado por brilho/compressão porque só existe uma pose-fonte. A Moeda Alada reutiliza `shared_items_atlas`. O celular não existe: a finale usa painel abstrato de conta. Nenhum recurso processado da Fase 6 usa a sigla RTM; os originais permanecem intactos.

---

## 3. Assets de UI da Rodada `R04.03-V3-ARCADE-EXPERIENCE` (`public/assets/ui/`)

Originais fornecidos pelo PO em `assets/originals/art-r04/` (intocados). Processamento determinístico por `scripts/process-assets-r04.py` (manifesto com SHA-256 em `artifacts/R04-ARCADE-EXPERIENCE/ASSET_MANIFEST.json`).

| Uso | Chave Phaser | Caminho runtime | Dimensões | Observação |
|---|---|---|---|---|
| Logo CSOL-4 (abertura, créditos) | `ui_logo_csol4` | `ui/intro/logo_csol4.png` | 1100×320 | reamostrado de 2200×640 |
| Logo PLAC (abertura) | `ui_logo_plac` | `ui/intro/logo_plac.png` | 200×130 RGBA | resolução oficial preservada (baixa) |
| Logo PRODEB (abertura, créditos) | `ui_logo_prodeb` | `ui/intro/logo_prodeb.png` | 631×255 RGBA | versão hires |
| Logo BUGBUSTERS (menu) | `ui_logo_bugbusters` | `ui/menu/logo_bugbusters.png` | 342×101 RGBA | oficial |
| Fundo do menu | `ui_menu_bg` | `ui/menu/menu_background.png` | 1280×720 | recorte *cover* de `title_background.png` |
| Title Screen | `ui_splash` | `ui/splash.png` | 1672×941 | arte oficial inalterada, composição única |
| FX procedurais | `ui_fx_*` | — (gerados em runtime) | — | spark, glow, shine, scanlines, vinhetas |

- Heróis do menu reutilizam os atlas R03 (`hero_*_r03_atlas`, animação `IDLE`); nenhum sprite novo.
- **Sem arquivos de áudio** (síntese em runtime). Os 3 HTMLs de referência ficam arquivados em `assets/originals/art-r04/` e `docs/r04/` e **não** são carregados em runtime.

---

## 4. Correção de Arte da Rodada `R04.04`
- **`hero_mark_r03_atlas` / `hero_mark_r03_atlas__left` — frame `attack_json_burst_03`:** o original `assets/originals/mark_sheet.png.jpeg` (intocado) contém o `<JSON>` completo; o frame é reconstruído com a mesma escala (161/460) e pivot `(0.5, 1.0)`. Demais 51 frames e entradas JSON permanecem idênticos (verificação pixel a pixel contra o checkpoint git `checkpoint-r03-c3-pre-r04-04`). Manifesto/relatório: `artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/MARK_JSON_VFX_FIX.md`, `mark_json_vfx_fix.json`, `mark_json_compare.json`; `text_regions.json` do `__left` atualizado.
- A `CharacterSelectScene` não adiciona assets: reutiliza os atlases oficiais R03 dos heróis e o fundo/estilo do menu V3; SFX novos (`previewAttack`, `previewSpecial`, `countTick`) são procedurais.

## 5. Rodada `R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE`
- **Nenhum asset novo, regenerado ou alterado** (`git diff d111fd3 HEAD -- public/assets assets` vazio): atlas dos heróis (incluindo a correção `attack_json_burst_03` do Mark), NPCs (`npc_{renata,joao,luciano}_atlas`), cenário e VFX permanecem como na R04.04.
- Animações oficiais de NPC reutilizadas por estado: `walk`/`run` (entrada), `kanban`/`phone`/`present_rdm` (apresentação), `offer_coffee`/`shout`/`radio` (mecânica), `wave` (despedida). Controles virtuais são desenhados proceduralmente (sem sprites). Falas sugeridas não exigem assets.

