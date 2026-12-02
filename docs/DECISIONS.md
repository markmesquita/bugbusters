# Registro de Decisões Técnicas (ADRs) — BUGBUSTERS (`R01` ➔ `R03-STAGE01-PLAYABLE`)

## ADR-001: Preservação Intacta de `assets/originals/` e Staging em `public/assets/processed/`
- **Decisão:** Manter todos os arquivos originais intocados em `assets/originals/` (incluindo os 43 novos PNGs em `assets/originals/art-r03/`) e publicar os artefatos processados em `public/assets/processed/` sem sobrescrever entregas anteriores (`r03/` separado de `heroes/` e `stage01/` da R02).

## ADR-002 a ADR-005: Fundações R01 e R02
- Mantidas conforme histórico (aprovação de `esbuild` no `pnpm-workspace.yaml`, separação de eixos `X/Y/Z` e colisão baseada nos pés).

## ADR-006: Limpeza Determinística de Matting e Remoção Seletiva de Halo Verde em `hero_roberio_base_sheet.png` (R03)
- **Contexto:** Os novos PNGs de `assets/originals/art-r03/` apresentavam ruído residual de canal alfa (`1 <= a <= 24`) no fundo e opacidade máxima em `252`. Além disso, `hero_roberio_base_sheet.png` continha `16.793` pixels de halo verde chroma-key na borda externa, mas possui o emblema amarelo Java e calças verde-oliva no interior do personagem.
- **Decisão:** Em `scripts/process-assets-r03.py`, zerar `a <= 26`, normalizar linearmente `[26..248] ➔ [0..255]` e restringir a remoção de halo verde exclusivamente aos pixels situados a `<= 3px` da borda transparente (`strip_green_edge_halo=True`).
- **Consequência:** Eliminação total do halo verde externo sem alterar um único pixel interno do emblema amarelo Java ou das roupas de Róberio.

## ADR-007: Atlas Híbrido de 52 Frames para os Heróis (48 Frames R03 + 4 Poses Complementares R02)
- **Contexto:** As folhas base R03 fornecem 48 poses (`6×8`: `IDLE`, `WALK`, `RUN`, `ATTACK_1`, `ATTACK_2`, `JUMP`, `HURT`, `VICTORY`). Os estados complementares (`SPECIAL`, finalizador `ATTACK_3`, `KNOCKDOWN` e `GETUP`) possuem poses específicas homologadas na R02.
- **Decisão:** Empacotar 52 células simétricas (`220 × 200 px`) por herói em `hero_{roberio,carlos,mark}_r03_atlas`, combinando os 48 frames R03 nas linhas 1–8 com os 4 frames complementares da R02 reescalados proporcionalmente na linha 9.
- **Consequência:** Fluidez completa nos 8 estados principais e preservação dos golpes especiais e finalizadores do GDD.

## ADR-008: Rejeição de Elementos Gráficos Não Respaldados pelo GDD (R03)
- **Contexto:** Algumas lâminas geradas em `art-r03` continham elementos estranhos ao GDD: marca `"MAGNI"` em `stage01_modular_assets.png` e `stage01_boss_arena_concept.png`, quadriculado incorporado em `stage01_urban_tileset_v02.png`, prédios/carros explodindo em `stage01_destruction_sheet_v02.png`, torreta lança-mísseis na linha 4 de `vehicle_plac_armored_sheet.png` e itens genéricos de RPG em `shared_collectibles_sheet.png`.
- **Decisão:** Filtrar e rejeitar esses elementos no pipeline `scripts/process-assets-r03.py`, preservando estritamente a identidade `PLAC` e os itens/mecânicas oficiais do GDD.

## ADR-009: Equilíbrio da Mecânica Temporal do Chefão Capitão Timeout (R03)
- **Contexto:** A Seção 15 exige que o poder de congelamento do relógio da Sprint pelo Capitão Timeout produza efeito funcional real e tenha duração, cooldown e regras de equilíbrio documentadas para validação pelo PO.
- **Decisão:**
  - **HP do Capitão Timeout:** `320 HP`.
  - **Preparação Visual (`PREP_TIME_FREEZE`):** `850 ms` com aviso explícito na tela.
  - **Efeito Funcional (`ACTIVE_TIME_FREEZE`):** Congela o cronômetro da Sprint (`sprintFreezeRemainingMs = 4000 ms`, exibido como `❄️ [CONGELADO]` no HUD) e reduz a velocidade de locomoção/ataque do herói em `45%` durante `4.0 segundos` (exceto se protegido pela Chave de Consentimento).
  - **Janela de Contra-Ataque (`VULNERABLE`):** Imediatamente após o disparo temporal, o Capitão Timeout entra em estado `VULNERABLE` por `2.4 segundos`, recebendo **`1.5x` de dano**.
  - **Cooldown:** `12.0 segundos` após o término da janela de vulnerabilidade.
