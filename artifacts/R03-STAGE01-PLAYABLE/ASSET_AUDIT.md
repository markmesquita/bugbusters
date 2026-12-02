# AUDITORIA TÉCNICA DE ASSETS — R03 (`ASSET_AUDIT.md`)

## 1. Resumo da Auditoria dos 43 Arquivos (`assets/originals/art-r03/`)

Todos os **43 arquivos PNG** entregues pelo Art Studio em `assets/originals/art-r03/` foram inspecionados individualmente quanto a formato real, dimensões, canal alfa, ruído residual de matting, halos de chroma-key, quadriculado incorporado (*baked checkerboard*), regularidade de grade e aderência ao GDD oficial.

### 1.1 Diagnóstico Técnico Geral

1. **Ruído Residual de Matting no Canal Alfa (`a <= 24`) e Topo de Opacidade (`max(a) = 252`):**
   - Todas as 10 folhas de personagens da Fase 1 (`1086 × 1448 px`) e as folhas modulares (`stage01_urban_props_sheet.png`, `stage01_hydrant_animation_sheet.png`, `stage01_gate_animation_sheet_v01..v03.png`, `shared_*`) apresentavam pequenos resíduos de alfa (`1 <= a <= 24`) no fundo transparente e opacidade máxima em `252` (levemente translúcida).
   - **Tratamento no Pipeline (`scripts/process-assets-r03.py`):** Limpeza determinística de pixels com `a <= 26` (`RGBA = 0,0,0,0`) e reescalonamento linear de opacidade `[26..248] ➔ [0..255]`, garantindo transparência limpa no fundo e solidez total (`alpha = 255`) no interior dos personagens e objetos.

2. **Halo Verde de Borda em `hero_roberio_base_sheet.png`:**
   - Foram detectados **16.793 pixels** de halo verde brilhante (`G - max(R,B) > 32`) na borda externa de `hero_roberio_base_sheet.png` oriundos de extração anterior de chroma-key.
   - **Tratamento no Pipeline:** Aplicação de filtro seletivo restrito exclusivamente à faixa de `<= 3px` da borda transparente (`strip_green_edge_halo=True`), eliminando 100% do halo verde periférico **sem alterar um único pixel interno** do emblema amarelo Java no peito de Róberio nem das calças verde-oliva.

---

## 2. Tabela Completa dos 43 Arquivos Auditados

| # | Arquivo Original (`assets/originals/art-r03/`) | Dimensões | Alfa Original | Diagnóstico / Problemas Detectados | Status R03 | Destino / Atlas Homologado |
|---:|---|---|---|---|---|---|
| 1 | `hero_roberio_base_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses); 16.793 px de halo verde na borda externa; emblema Java amarelo íntegro | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/heroes/hero_roberio_r03_atlas.{png,json}` (52 frames) |
| 2 | `hero_carlos_base_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses); ruído residual `a <= 24` no fundo | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/heroes/hero_carlos_r03_atlas.{png,json}` (52 frames) |
| 3 | `hero_mark_base_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses); ruído residual `a <= 24` no fundo | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/heroes/hero_mark_r03_atlas.{png,json}` (52 frames) |
| 4 | `npc_renata_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses: idle, walk, run, clipboard, kanban, offer_coffee, offer_snack, wave) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/npcs/npc_renata_atlas.{png,json}` (48 frames) |
| 5 | `npc_joao_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses: idle, walk, run, phone, watch, scope_walk, shout, wave) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/npcs/npc_joao_atlas.{png,json}` (48 frames) |
| 6 | `npc_luciano_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses: idle, walk, run, clipboard, present_rdm, radio, command, wave) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/npcs/npc_luciano_atlas.{png,json}` (48 frames) |
| 7 | `enemy_green_beetle_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses do Bug de Sintaxe) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/enemies/enemy_green_beetle_atlas.{png,json}` (48 frames) |
| 8 | `enemy_http_400_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses do Erro 400 / Bad Request) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/enemies/enemy_http_400_atlas.{png,json}` (48 frames) |
| 9 | `enemy_purple_goblin_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses do Spammer de Requisição `<REQ>`) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/enemies/enemy_purple_goblin_atlas.{png,json}` (48 frames) |
| 10 | `boss_01_capitao_timeout_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (48 poses do Capitão Timeout com ampulhetas nos braços) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/bosses/boss_capitao_timeout_atlas.{png,json}` (48 frames) |
| 11 | `stage01_hydrant_animation_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | 26 poses reais (intacto, vazamento, dano, colapso e gêiser de água vertical) | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/stage01/stage01_hydrant_atlas.{png,json}` (26 frames) |
| 12 | `stage01_gate_animation_sheet_v01.png` | `1340 × 1144` | RGBA (`0..252`) | Portões deslizantes, cancelas, guarita e catracas | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/stage01/stage01_gates_atlas.{png,json}` (17 frames) |
| 13 | `stage01_gate_animation_sheet_v02.png` | `1340 × 1144` | RGBA (`0..252`) | Variante complementar de portões e cancelas | **CATALOGADO / RESERVA** | Mesclado seletivamente em `stage01_gates_atlas` |
| 14 | `stage01_gate_animation_sheet_v03.png` | `1340 × 1144` | RGBA (`0..252`) | Variante complementar de portões e cancelas | **CATALOGADO / RESERVA** | Mesclado seletivamente em `stage01_gates_atlas` |
| 15 | `stage01_urban_props_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Veículos estacionados, bueiros de fibra óptica, placas `ESTACIONAMENTO`/`VAGA`, mobiliário | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/stage01/stage01_r03_props_atlas.{png,json}` |
| 16 | `stage01_destruction_sheet_v01.png` | `1340 × 1144` | RGBA (`0..252`) | 6 objetos destrutíveis em 4 estágios (caixas, barris, cases, pallets) | **HOMOLOGADO (FASE 1)** | Integrado em `stage01_r03_props_atlas.{png,json}` (24 frames) |
| 17 | `stage01_destruction_sheet_v02.png` | `1340 × 1144` | RGBA (`0..252`) | Contém prédios, árvores e carros explodindo sem respaldo no GDD (Seção 16 proíbe tornar carros/árvores/edifícios destrutíveis) | **REJEITADO PARA GAMEPLAY** | Preservado apenas em `assets/originals/art-r03/` |
| 18 | `stage01_parallax_background.png` | `1672 × 932` | RGBA (`252`) | Contém faixa preta inferior e letreiro no rodapé (`y > 540`) | **RECORTADO E HOMOLOGADO** | Recortado para `1672 × 540` em `stage01_parallax_sky.png` |
| 19 | `stage01_urban_tileset_v01.png` | `1340 × 1144` | RGBA (`0..252`) | Peças modulares de calçada e fachada | **CATALOGADO / SUPORTE** | Complementar ao piso/panorama modular da Fase 1 |
| 20 | `stage01_urban_tileset_v02.png` | `1340 × 1144` | RGBA (`0..252`) | Possui quadriculado cinza (*checkerboard*) incorporado dentro dos blocos de rua | **REJEITADO PARA GAMEPLAY** | Substituído por `stage01_floor_tile.png` limpo |
| 21 | `stage01_modular_assets.png` | `1340 × 1144` | RGBA (`0..252`) | Contém letreiro não canônico `"MAGNI"` na fachada e quadriculado no asfalto | **REJEITADO PARA GAMEPLAY** | Não utilizado para preservar a identidade oficial `PLAC` |
| 22 | `stage01_office_street_concept.png` | `1672 × 932` | Opaco | Arte conceitual com título `"STAGE 1: THE OFFICE STREET"` incorporado | **REFERÊNCIA VISUAL** | Não usado como fundo direto (Seção 8) |
| 23 | `stage01_office_complex_concept.png` | `1672 × 932` | Opaco | Arte conceitual com banner `"STAGE 1"` e marca `"BUGBUSTERS IT SOLUTIONS"` | **REFERÊNCIA VISUAL** | Não usado como fundo direto (Seção 8) |
| 24 | `stage01_zone02_concept.png` | `1672 × 932` | Opaco | Arte conceitual com banner `"ZONA 2 - ESTACIONAMENTO E SERVIÇOS"` incorporado | **REFERÊNCIA VISUAL** | Usado apenas como referência de composição da Zona 2 |
| 25 | `stage01_zone03_concept.png` | `1672 × 932` | Opaco | Arte conceitual com banner `"STAGE 1 - ZONE 3"` incorporado | **REFERÊNCIA VISUAL** | Usado apenas como referência de composição da Zona 3 |
| 26 | `stage01_boss_arena_concept.png` | `1672 × 932` | Opaco | Arte conceitual com marca não canônica `"MAGNI"` | **REFERÊNCIA VISUAL** | Rejeitado como fundo; arena construída com identidade `PLAC` |
| 27 | `shared_collectibles_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Café Expresso, Lanche da Madrugada, Moeda Alada, Chave de Consentimento, Rádio RDM (itens não previstos como Poção/ Coração/ Bomba foram filtrados) | **HOMOLOGADO (FILTRADO GDD)** | `public/assets/processed/r03/shared/shared_items_atlas.{png,json}` |
| 28 | `shared_arsenal_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Teclado Mecânico, Cabo de Rede, Notebook, Mouse Laser, Monitor CRT (metralhadora/granada/espada laser filtradas por não pertencerem ao GDD) | **HOMOLOGADO (FILTRADO GDD)** | Integrado em `shared_items_atlas.{png,json}` |
| 29 | `shared_vfx_combat_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Hit sparks, slashes, anéis de choque, explosão e poeira | **HOMOLOGADO (FASE 1)** | `public/assets/processed/r03/shared/shared_vfx_atlas.{png,json}` |
| 30 | `shared_vfx_neon_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Projéteis de energia e auras | **HOMOLOGADO (FASE 1)** | Integrado em `shared_vfx_atlas.{png,json}` |
| 31 | `vehicle_plac_armored_sheet.png` | `1340 × 1144` | RGBA (`0..252`) | Linhas 1–2: Blindado PLAC intacto e em movimento. Linha 4 possui torreta bélica disparando mísseis sem respaldo no GDD (Seção 16) | **HOMOLOGADO PARCIALMENTE** | Somente linhas 1–2 extraídas em `vehicle_plac_armored_atlas.{png,json}` (7 frames; linha 4 descartada) |
| 32 | `npc_ze_da_infra_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Grade `6×8` (NPC Zé da Infra — Fases 2 a 6) | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 33 | `enemy_ flaming_skull_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Inimigo de fases posteriores (Memory Leak / Fogo) | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 34 | `enemy_flying_drone_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Inimigo de fases posteriores | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 35 | `enemy_masked_bandit_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Inimigo de fases posteriores (Phishing / Credenciais) | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 36 | `enemy_NullPointer_hound_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Inimigo de fases posteriores (`NullPointerException`) | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 37 | `enemy_spider_bot_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Inimigo de fases posteriores (Crawler / Bot) | **CATALOGADO (FASES 2–6)** | Reservado para rodadas futuras |
| 38 | `enemy_trojan_horse_sheet.png` | `1086 × 1448` | Opaco (`252`) | Fundo xadrez (*checkerboard*) opaco incorporado; inimigo de fases futuras | **CATALOGADO (REQUER LIMPEZA)** | Reservado para rodadas futuras |
| 39 | `boss_02_golem_escopo_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Chefão da Fase 2 (Golem de Escopo Inchado) | **CATALOGADO (FASE 2)** | Reservado para R04+ |
| 40 | `boss_03_dona_fisco_sheet.png` | `1086 × 1448` | Opaco (`252`) | Chefão da Fase 3 (Dona Fisco); fundo xadrez opaco incorporado | **CATALOGADO (FASE 3)** | Reservado para R04+ |
| 41 | `boss_04_banco_parceiro_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Chefão da Fase 4 (Banco Parceiro Fora do Ar) | **CATALOGADO (FASE 4)** | Reservado para R04+ |
| 42 | `boss_05_mecha_mainframe_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Chefão da Fase 5 (Mecha-Mainframe) | **CATALOGADO (FASE 5)** | Reservado para R04+ |
| 43 | `boss_06_apocalipse_zeroday_sheet.png` | `1086 × 1448` | RGBA (`0..252`) | Chefão Final da Fase 6 (Apocalipse Zero-Day) | **CATALOGADO (FASE 6)** | Reservado para R04+ |
