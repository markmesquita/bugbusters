# RELATÓRIO EXECUTIVO — BUGBUSTERS R04.04-CHARACTER-SELECT-AND-POLISH

**Status:** `PARTIAL` · **Build:** `BUILD_OK` (`pnpm typecheck` e `pnpm build` sem erros) · **Validação do PO:** pendente.
O único item que impede `READY` é a evidência de **Fase 1 completa com Carlos** (ver §5); todo o escopo novo da rodada está entregue e verificado em navegador real.

## 1. O que foi entregue
| # | Demanda | Resultado |
|---|---|---|
| 1 | Input de identificação desalinhado/estourando | **Causa-raiz** encontrada e corrigida: `#app` era `display:flex`, centralizando o `domContainer` do Phaser por conta própria, enquanto o Phaser assume o canto superior esquerdo do pai (ADR-019); + `DOMElement` com origin 0,5 gerava 17 px de erro. Sem offsets por resolução. Input com a mesma largura/alinhamento dos botões em **9 viewports**, resize ao vivo e **tela cheia real**; 16 caracteres, vazio→DEV-01, foco visível, sem captura por atalhos, sem DOM residual. `INPUT_LAYOUT_AUDIT.md`, `visuals/input_antes_depois.png` |
| 2 | `CharacterSelectScene` evoluída | Mesma cena, 1280×720, no padrão do menu V3: Carlos \| Robério (centro) \| Mark, atlas oficiais, plataformas, destaque/dimming, IDLE real, entrada escalonada, atributos reais animados, prévias de ataque e especial (somente visuais, voltam ao IDLE), confirmação → VICTORY → contagem 3-2-1-GO! → Fase 1 real, cancelável, sem confirmação duplicada, ESC volta ao menu sem reiniciar a abertura; teclado/mouse/toque/gamepad; movimento reduzido. `CHARACTER_SELECT_SPEC.md`, `HERO_STATS_TRACEABILITY.md` |
| 3 | `<JSON>` do Mark truncado | Pixels originais existiam; falha era de recorte/normalização da R02 (célula de 560 px cortava 63 px). Frame refeito de forma determinística (272×220, pivot e escala preservados), `__left` regenerado **sem espelhar** o texto; os outros 51 frames/JSON **idênticos** (0 diferenças de pixel). `MARK_JSON_VFX_FIX.md`, `visuals/mark_json_antes_depois_{direita,esquerda}.png`, `visuals/mark_json_em_jogo_direita_esquerda.png` |

Atributos exibidos vêm de `heroesConfig.ts` (HP/Força/Velocidade/Alcance/Especial), normalizados por `max(0,06, valor/maior do elenco)`; resistência = HP (rótulo "HP / RESISTÊNCIA"); **Mark = 125 HP**; nenhum balanceamento alterado. Especiais oficiais conferidos com o GDD: Stack Overflow, Hotfix Relâmpago, Onda Sonora Bass.

## 2. Evidências
- Suíte nova `scripts/validate-r04-04.mjs`: **78/78** (`test_results.json`, `TEST_REPORT.md`).
- Regressão R04.03-V3: **34/34**; destrutíveis ×3 e orientação de texto ×3: aprovados; Fase 1 completa pelo fluxo real: **Róberio e Mark vitoriosos** (`REGRESSION_REPORT.md`).
- Vídeos: `videos/VIDEO_IDENTIFICACAO_ATE_GAMEPLAY_ROBERIO.mp4` (menu → identificação com nome digitado → seleção → contagem → partida → vitória), `videos/CONFIRMACAO_ATE_FASE1_MARK.mp4`, `videos/PREVIA_ATAQUES_{CARLOS,ROBERIO,MARK}.{mp4,gif}`.
- Screenshots: `screenshots/` (input em 9 viewports e tela cheia; `select_*`, `preview_*`, `confirm_*`, `fase1_apos_selecao.png`, `select_mobile_844x390.png`).

## 3. Documentação canônica atualizada
`docs/DECISIONS.md` (ADR-019 a ADR-022), `HANDOFF.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `ASSET_CATALOG.md`, `GDD.md`. Relatórios anteriores preservados (saídas redirecionadas por `R03C3_ART_DIR` / `R04_ART_DIR`).

## 4. Preservação
Checkpoint recuperável: tag `checkpoint-r03-c3-pre-r04-04` (commit `1918ca7`). Nenhum reset/clean/checkout destrutivo; originais em `assets/originals/` intactos (SHA-256 em `ASSET_MANIFEST.json`); a exclusão de `artifacts/R03-C2-STAGE01-LEVEL-DESIGN.zip` (PO) não foi tocada. Atenção: um commit automático (`1359ca0`) surgiu durante a rodada e incorporou arquivos em andamento (inclusive `scripts/__pycache__/*.pyc`).

## 5. Limitações e pendências (não declaro aceite do PO)
1. **Carlos — Fase 1 completa não comprovada.** O autoplay morreu em 14 tentativas no código atual (3 chegaram ao chefão); o checkout do baseline (antes desta rodada) falha **4/4 no mesmo ponto** (`ZONE2_RENATA_SUPPORT`), logo não é regressão desta rodada. Na R03-C3 o Carlos já concluíra só na 3ª tentativa e com 9 HP. A máquina de testes estava sob carga alta. **Recomendado:** partida manual com Carlos pelo PO e/ou reexecução em máquina sem carga; vale avaliar a dificuldade da Zona 2 para Carlos (HP 110) em rodada própria de balanceamento (não alterado aqui).
2. **Áudio** (SFX novos e música provisória) não é audível em headless — validação auditiva pendente.
3. **Gamepad físico e dispositivos móveis físicos** não testados (virtual/emulado). No menor viewport (844×390) os botões da seleção medem ≈ 21,7 px CSS (< 24 px recomendados); todos funcionaram por toque.
4. Na seleção os heróis ficam voltados à direita; o ramo `__left` do TextSafeFacing foi verificado de forma instrumentada (teste `F01`).
5. Falhas espúrias iniciais em harness antigo por carga do host (corrigidas no harness; detalhes em `TEST_REPORT.md`).
6. Worktree git temporário `/tmp/bb_base` (controle do baseline) ficou registrado; remover com `git worktree remove --force /tmp/bb_base`.

## 6. Como reproduzir
```bash
pnpm typecheck && pnpm build
PATH=/tmp/r03c3/bin:$PATH node scripts/validate-r04-04.mjs                 # 78 verificações (identificação + seleção)
R04_ART_DIR=<dir> node scripts/validate-r04-arcade.mjs                      # regressão da abertura/menu (build via preview)
R03C3_ART_DIR=<dir> node scripts/validate-r03-c3-{breakables,text-orientation,regression}.mjs <herói>
/tmp/r03c3/venv/bin/python scripts/compare-mark-json-vfx-r04-04.py          # comparação do <JSON>
```

`BUGBUSTERS|R04.04-CHARACTER-SELECT-AND-POLISH|PARTIAL|BUILD_OK|PO_VALIDATION_PENDING`
