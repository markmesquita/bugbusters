# Relatório Executivo — `BUGBUSTERS` (`R03-C2-STAGE01-LEVEL-DESIGN`)

**Status Técnico da Rodada:** `READY` (`BUILD_OK`, `PO_VALIDATION_PENDING`)  
**Escopo:** Reconstrução completa do level design, coerência arquitetônica/visual/física, correção institucional (`PRODEB` / `PLAC` / `CSOL-4`), recalibração do salto, rebalanceamento do Capitão Timeout e blindagem da conclusão da **Fase 1** (`Stage01Scene`), sem iniciar a Fase 2 e sem alterar menus ou abertura institucional.

---

## 1. Síntese das Correções Executadas

1. **Identidade Institucional Oficial (`PRODEB` / `PLAC` / `CSOL-4`):**
   - **PRODEB** passou a identificar exclusivamente a sede institucional na Zona 3 (`facade_prodeb_main` com o logotipo oficial `/home/markmesquita/Pictures/logo_prodeb.png`, armazenado em `public/assets/processed/r03_c2/stage01/logo_prodeb.png`).
   - Foram eliminados os prédios repetidos com placas `"PLAC"` e o caminhão `"BUGBUSTERS IT SOLUTIONS"`.
   - A marca **PLAC** foi preservada nos contextos sistêmicos autorizados pelo GDD (como o **Carro Blindado da PLAC** na chamada RDM de Luciano e os textos de sistema).
   - Documentação atualizada em `docs/GDD.md`, `docs/ASSET_CATALOG.md` e `docs/DECISIONS.md` (ADRs 010–012).

2. **Reconstrução Arquitetônica Contínua a partir de Planta Funcional (`6720 × 720 px`):**
   - Planta de referência gerada em `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/STAGE01_ARCHITECTURAL_PLAN.png`.
   - **Camadas reconstruídas (`public/assets/processed/r03_c2/stage01/`):**
     - Parallax sem cortes nem repetição de prédios (`stage01_parallax_sky.png` e `stage01_parallax_horizon.png`).
     - Pisos contextualizados por zona (`stage01_floor_z1.png`, `stage01_floor_z2.png`, `stage01_floor_z3.png`) em substituição ao `tileSprite` único de faixa dupla.
     - Atlas arquitetônico limpo (`stage01_c2_arch_atlas`, 57 frames) e atlas de cancelas/portões transversais (`stage01_c2_gates_atlas`, 8 frames).
   - **Correção dos props e módulos defeituosos do Playtest 01:** removidas portas isoladas na pista (`security_bollard_tall` era porta 401), pilhas de caixas no lugar de mesas (`cafe_table_umbrella`), cancelas coladas dentro de muros (`wall_fence_pillar_segment`), segunda guarita duplicada e fragmentos flutuantes (`planter_hedge_long`).

3. **Estacionamento, Contorno de Veículos, Cancelas e Portões Compostos:**
   - Os 3 veículos da Zona 2 (`car_sedan_grey`, `car_suv_white`, `car_pickup_red`) estão centralizados dentro de 3 baias pintadas no asfalto e alinhados às placas `VAGA 78/79/80` no muro.
   - `StagePropEntity` e `worldScaleConfig.ts` passaram a suportar `footprintOffset`, alinhando os colisores à base real dos pneus (`34–36 px` de profundidade), garantindo corredores livres nos 4 lados (`86–88 px` norte, `94 px` sul e `147–159 px` laterais).
   - `StageMapSystem` implementa portões/cancelas compostos (`BOOM_GATE` em `x=4480` junto à Guarita Única e `SLIDING_GATE` em `x=2120`, `4860`, `6420`) animando o mesmo elemento móvel sem troca de âncora e mantendo pilares/pedestais (`structureColliders`) sólidos mesmo em `OPEN`.

4. **Recalibração Centralizada do Salto (`src/game/config/jumpConfig.ts`):**
   - `gravity` reduzida de `1350` para `1220 px/s²`; `v0` ampliado para `590` (Róberio), `626` (Carlos) e `606` (Mark).
   - Altura medida em janela real: **Róberio `149 px` (`~1.0–1.2 s`)**, **Carlos `171 px` (`~1.01 s`)** e **Mark `161 px` (`~1.00 s`)**, preservando transposição de buracos e bloqueio em grades/portões fechados.

5. **Rebalanceamento do Capitão Timeout & Blindagem da Conclusão da Fase:**
   - `src/game/config/bossBalanceConfig.ts` e `CapitaoTimeoutBossEntity.ts`: telegráficos visuais desenhados no solo antes dos ataques, rajada dupla de pulsos à distância, proteção anti-stunlock (3 golpes) e onda temporal esquivável saindo do raio `230 px` ou saltando (`jumpHeightZ >= 78`).
   - `Stage01Scene.ts` + `EnemyEntity.ts` + `NpcSupportSystem.ts`: contabilização unificada (`countedAsDefeated`) para golpes, gêiseres, quedas em buraco e Blindado PLAC; remoção do número mágico `defeatedEnemiesCount >= 9` na Zona 2; proteção anti-softlock em `setArenaBounds` puxando inimigos fora da borda ativa.

---

## 2. Resultado da Validação Real e Build

- **`pnpm typecheck`:** `0` erros (`artifacts/R03-C2-STAGE01-LEVEL-DESIGN/typecheck_final.log`).
- **`pnpm build`:** `dist/assets/index-*.js` gerado com sucesso (`artifacts/R03-C2-STAGE01-LEVEL-DESIGN/build_final.log`).
- **Partidas integrais com entradas reais de teclado via CDP (`validate-r03-c2-full-gameplay.mjs`, sem `stepSceneMs`, sem teletransporte, sem manipulação de HP/estado):**
  - **Róberio:** `STAGE_COMPLETED` | Boss derrotado | HP final `88/140` | Pontos `10.899` | Tempo restante `178.8s` | `0` erros de console | Vídeo contínuo em `STAGE01_FULL_GAMEPLAY_ROBERIO.mp4` (`761 frames`).
  - **Carlos:** `STAGE_COMPLETED` | Boss derrotado | HP final `11/110` | Pontos `12.962` | Tempo restante `169.2s` | `0` erros de console.
  - **Mark:** `STAGE_COMPLETED` | Boss derrotado | HP final `58/120` | Pontos `11.975` | Tempo restante `176.7s` | `0` erros de console.
- **Testes instrumentados de regressão separados (`validate-r03-c2-regressions.mjs`):** queda em bueiro, salto sobre bueiro, bloqueio de salto em portão/cancela fechados, solidez de pilares em `OPEN` e contorno nos 4 lados do SUV aprovados (`100%`).
