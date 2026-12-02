# Catálogo e Diagnóstico Técnico de Assets — BUGBUSTERS (`R01` ➔ `R03-STAGE01-PLAYABLE`)

> **Regra de Preservação:** Todos os arquivos originais recebidos permanecem intactos em `assets/originals/` (26 arquivos iniciais + 43 arquivos em `assets/originals/art-r03/`). Os recursos processados para consumo em runtime pelo Phaser 3 residem em `public/assets/processed/`, `public/assets/ui/` e `public/assets/maps/`.

---

## 1. Atlas RGBA + JSON da Rodada `R03-STAGE01-PLAYABLE` (`public/assets/processed/r03/`)

Gerados deterministicamente por `scripts/process-assets-r03.py` com limpeza de ruído de canal alfa (`a <= 26 ➔ 0`), normalização de opacidade (`255`) e pivôs nos pés `(0.5, 1.0)`:

| Categoria | Chave Phaser | Caminho em `public/assets/processed/r03/` | Frames | Descrição Técnica |
|---|---|---|---:|---|
| **Herói** | `hero_roberio_r03_atlas` | `heroes/hero_roberio_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`, halo verde externo removido preservando emblema Java amarelo) + 4 poses complementares R02 |
| **Herói** | `hero_carlos_r03_atlas` | `heroes/hero_carlos_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`) + 4 poses complementares R02 |
| **Herói** | `hero_mark_r03_atlas` | `heroes/hero_mark_r03_atlas.{png,json}` | 52 | 48 poses R03 (`6×8`) + 4 poses complementares R02 |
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
