# BUGBUSTERS — Handoff Técnico (`R01` ➔ … ➔ `R05-STAGE06-FINALE`)

## 1. Status Atual do Projeto
- **Rodada 01 (`R01`):** Concluída (Fundação Phaser 3 + TypeScript + Vite + InputAdapter + GDD + Preservação de originais).
- **Rodada 02 (`R02`):** Concluída (Pipeline de extração RGBA e atlas JSON dos 3 heróis).
- **Rodada `R02-CORRECTION`:** Concluída (Decomposição modular inicial da Fase 1, remoção de placeholders geométricos e colisão nos pés).
- **Rodada `R03-STAGE01-PLAYABLE`:** **CONCLUÍDA (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING`)**
  - Auditoria e processamento não destrutivo dos **43 novos arquivos PNG** de `assets/originals/art-r03/` via `scripts/process-assets-r03.py`.
  - Novos atlas RGBA de **52 frames** para cada um dos 3 heróis (`hero_{roberio,carlos,mark}_r03_atlas`), com remoção seletiva do halo verde de borda em Róberio preservando o emblema amarelo Java.
  - Novos atlas RGBA de **48 frames** para os NPCs (`npc_{renata,joao,luciano}_atlas`), inimigos da Fase 1 (`enemy_{green_beetle,http_400,purple_goblin}_atlas`) e chefão **Capitão Timeout** (`boss_capitao_timeout_atlas`), além dos atlas de hidrante animado (`26f`), portões/cancelas (`17f`), props urbanos R03 (`64f`), itens coletáveis (`27f`), VFX (`32f`) e blindado PLAC (`7f`).
  - Implementação completa da Fase 1 jogável do início ao fim: 3 zonas (*Calçadão*, *Estacionamento*, *Portaria Principal*), máquina de progressão de 15 estados, sistema de combate 2.5D com janelas ativas e `swingId`, eventos obrigatórios de **João**, **Renata** e **Luciano (RDM)**, confronto e derrota do **Capitão Timeout** (com congelamento funcional do relógio da Sprint), HUD arcade completo e modais de Pausa, Vitória e Game Over com reinício limpo.

- **Rodada `R03-C2-STAGE01-LEVEL-DESIGN`:** ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING`) — evidências em `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/`.
- **Rodada `R03-C3-STAGE01-BREAKABLES-UI-FIX`:** props destrutíveis (ADR-017) e texto/numerais nunca espelhados via atlases `__left` (ADR-018) — evidências em `artifacts/R03-C3-STAGE01-BREAKABLES-UI-FIX/`.
- **Rodada `R04.03-V3-ARCADE-EXPERIENCE`:** **ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING`)** — abertura institucional (CSOL-4 → PLAC → Design by Mark Mesquita → PRODEB), Title Screen com `splash`, Menu V3 com IDLE real dos 3 heróis, identificação do jogador, opções persistentes, créditos oficiais, Multiplayer/Ranking como "ainda não implementado", áudio arcade procedural. Evidências em `artifacts/R04-ARCADE-EXPERIENCE/` (35/35 verificações E2E em Chrome real, regressão da Fase 1 com 3 heróis).
  - Pendências conhecidas: música é **provisória**; áudio não foi audível em headless (PO deve ouvir); gamepad físico/dispositivo móvel físico não testados (emulados); `scripts/validate-r03-c2-*.mjs` e `inspect-r03-c2-zones.mjs` assumem o fluxo antigo de menu (usar `scripts/validate-r04-arcade.mjs --regression` ou migrar); errata: **HP do Mark = 125** (docs R03-C2 dizem "120").

- **Rodada `R04.04-CHARACTER-SELECT-AND-POLISH`:** **ENTREGUE (validação do PO pendente)** — causa-raiz do input desalinhado corrigida (ADR-019), `CharacterSelectScene` evoluída com os 3 heróis, atributos reais, prévias de ataque/especial e contagem até a Fase 1 (ADR-020), `<JSON>` do Mark restaurado (ADR-021). Evidências e relatórios em `artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/`. Limitações: áudio não audível em headless; gamepad/touch físicos não testados (emulados); alvos de toque dos botões da seleção < 24 px CSS em 844×390; **Fase 1 completa com Carlos não comprovada pelo autoplay** (morre na Zona 2, também no código anterior — ver `REGRESSION_REPORT.md`; requer partida manual do PO) — **causa raiz encontrada e corrigida na R03-C4**.

- **Rodada `R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE`:** **ENTREGUE (`PARTIAL` até validação em aparelho real; `MOBILE_DEVICE_VALIDATION_PENDING`)** — evidências, relatórios e vídeos em `artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE/` (comece por `RELATORIO_EXECUTIVO_R03_C4.md`).
  - **Softlock da câmera** (herói some após evento da Renata): causa raiz e correção em `ArenaBoundsController` (ADR-023).
  - **NPCs** com ciclo de vida, entrada/saída caminhando, permanência mínima e tempos de leitura centralizados (`dialogueTimingConfig.ts`, ADR-024). Falas novas do Luciano **sugeridas e desativadas** aguardando o PO.
  - **Mobile** (toque na mesma engine): joystick/D-pad, multitouch, orientação, Character Select e menus com alvos de toque, Opções › CONTROLES TOUCH (ADR-025/026). Guia de teste em celular: `MOBILE_PLAYTEST_GUIDE.md` (`pnpm dev:lan`).
  - **Carlos** não concluía a fase por empilhamento de ondas (João + Renata ⇒ 8 inimigos); corrigido. No diagnóstico: 4 vitórias em 7 execuções; derrotas restantes no chefe (balanceamento **não** provado/alterado).
  - **Git:** branch `r03-c4-camera-npc-mobile-experience` (local), merge em `main` **não feito** — ver `BRANCH_INTEGRATION_REPORT.md`.
  - Limitações: emulação Chrome ≠ Safari iOS/hardware; áudio não audível em headless; alvos de Opções em celular < 44 px; menu principal 36–43 px em celulares de 375–430 px de altura.

- **Rodada `R05-STAGE02-PLAYABLE`:** **ENTREGUE (`PARTIAL` pelos dois inimigos sem folha nomeada; `BUILD_OK`; `PO_VALIDATION_PENDING`)** — evidências em `artifacts/R05-STAGE02-PLAYABLE/` (comece por `RELATORIO_EXECUTIVO_R05.md`).
  - Fase 2 jogável do início ao fim em `Stage02Scene`, reusando mapa, arena, NPCs, combate, HUD, pausa e Game Over. A Fase 1 não foi clonada.
  - Stage Clear (Enter) abre a Fase 2 com herói, nome e pontuação. `?devStage=2` não altera os rótulos do menu.
  - Textos ambientais corrigidos no pipeline (`ERRO`, `DESENVOLVIMENTO`, `INFRAESTRUTURA`, `FASE 2`). Placas não são espelhadas.
  - **Folhas ausentes:** cão Null Pointer catalogado e folha nomeada de Vírus de Memória. Substitutos oficiais: serpente digital e espectro digital, sem redesenho (`MISSING_ASSETS.json`).
  - Fase 3 não existe nesta rodada. Balanceamento dos heróis não foi alterado.

- **Rodada `R05-STAGE02-C1-NPC-GAMEPLAY`:** João não segura a progressão pela despedida; Luciano tem emergência provisória; o blindado usa a faixa da rua. Evidências em `artifacts/R05-STAGE02-C1-NPC-GAMEPLAY/`. Sem Fase 3 e sem mudança de atributo de herói.
- **Rodada `R05-STAGE02-C2-ART-INTEGRATION`:** atlas oficiais de Null Pointer e Vírus de Memória, horizonte e foreground sem reconstruir o mapa. Evidências em `artifacts/R05-STAGE02-C2-ART-INTEGRATION/`. A Fase 3 continua só em `assets/originals/art-r05-stage03/`.
- **Rodada `R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE`:** parede contínua da Fase 2 e saída dos NPCs antes da arena. Sem merge e sem Fase 3. Evidências em `artifacts/R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE/`.
- **Rodada `R05-STAGE02-C4-VISUAL-POLISH`:** portas, janelas, props quebráveis e modais da Fase 2. Sem merge e sem Fase 3. Evidências em `artifacts/R05-STAGE02-C4-VISUAL-POLISH/`.
- **Rodada `R05-STAGE02-C3-STAGE-CLEAR`:** `StageClearOverlay` no lugar do modal de vitória, com a tipografia do menu. A Fase 1 segue para a Fase 2. Na época, a Fase 2 voltava ao menu. A partir de `R05-STAGE03-PLAYABLE`, o Stage Clear da Fase 2 abre a Fase 3.
- **Rodada `R05-STAGE03-PLAYABLE`:** **ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING` | sem merge)** — `Stage03Scene`, Dona Fisco, Zé da Infra e Glosas 401. Luciano negocia a RDM sem blindado. A RTM só abre quando o arquivo fiscal quebra. O fim da Fase 3 abre a Fase 4 a partir de `R05-STAGE04-PLAYABLE`. Evidências em `artifacts/R05-STAGE03-PLAYABLE/`. A dívida visual do fundo da Fase 2 permanece. Folha de auditor ausente: provisório é o HTTP 400 oficial.
- **Rodada `R05-STAGE04-PLAYABLE`:** **ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING` | merge na `main` + tag `v0.4.0-stage04-baseline`)** — `Stage04Scene`, Mecha-Mainframe, Drone Erro 500, Trojan, barreira da RDM e blindado PLAC. Evidências em `artifacts/R05-STAGE04-PLAYABLE/`.
- **Rodada `R05-STAGE05-PLAYABLE`:** **ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING` | 30/30 | merge na `main` + tag `v0.5.0-stage05-baseline`)** — `Stage05Scene`, Portal das Registradoras, Parasitas, João, Zé, Banco Parceiro e Gênio Corrompido. Evidências em `artifacts/R05-STAGE05-PLAYABLE/`.
- **Rodada `R05-STAGE06-FINALE`:** **ENTREGUE (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING` | 22/22)** — `Stage06Scene`, elite, RDM, Apocalipse Zero-Day e finale com Moeda Alada/crédito/créditos. Vitória persistida e pulável. Evidências em `artifacts/R05-STAGE06-FINALE/`.

---

## 2. Como Executar e Validar

```bash
# Instalar dependências
pnpm install

# Checagem estática de tipos TypeScript
pnpm typecheck

# Build de produção
pnpm build

# Servidor de desenvolvimento (http://127.0.0.1:5173/)
pnpm dev
```

### R03-C4 — comandos úteis (Chrome headless + CDP; `PATH` com o shim `google-chrome` quando necessário)

```bash
pnpm dev:lan                                                   # jogo na rede local (celular): http://<IP>:5173/
node scripts/validate-r03-c4-npc-matrix.mjs --hero=carlos      # câmera/NPC: 3 posições × heróis (--video grava)
node scripts/validate-r03-c4-luciano.mjs                       # cadeia do Luciano
node scripts/validate-r03-c4-dialogue-timing.mjs               # tempos de diálogo (unitário)
node scripts/validate-r03-c4-mobile-ui.mjs                     # UI/menus/Character Select em 7 viewports (toque)
node scripts/validate-r03-c4-mobile-gameplay.mjs --only=phone_844x390   # joystick/D-pad/multitouch/pausa/orientação (--touch-large p/ desktop)
node scripts/record-r03-c4-touch-session.mjs --hero=roberio    # partida completa por toque (vídeo)
node scripts/diagnose-r03-c4-gameplay.mjs --hero=carlos --label=fixed --runs=3   # diagnóstico por herói (HP por zona/dano por fonte)
node scripts/measure-r03-c4-performance.mjs                    # frame time/heap (proxy de CPU)
```
Saídas redirecionáveis: `R03C3_ART_DIR`, `R0404_ART_DIR`, `R03C2_ART_DIR`, `R04_ART_DIR`.

### Experiência de inicialização (R04) — comandos úteis

```bash
pnpm build && node scripts/validate-r04-arcade.mjs              # suíte E2E (Chrome headless + CDP)
node scripts/validate-r04-arcade.mjs --only=S8 --hero=roberio   # regressão integral da Fase 1 por herói (também --regression)
node scripts/validate-r04-04.mjs [--only=A,B,B2,B3,B4]               # R04.04: identificação + CharacterSelect (78 verificações)
python3 scripts/compare-mark-json-vfx-r04-04.py               # comparação antes/depois do <JSON> (precisa do venv com Pillow)
python3 scripts/process-assets-r04.py                           # regenera assets/ui/{intro,menu} a partir de assets/originals/art-r04
```

### Fase 2 (R05)

```bash
/tmp/bb-pil/bin/python scripts/process-assets-r05-stage02.py   # recorte, texto, atlas e stage02_map.json
node scripts/validate-r05-stage02.mjs                          # 3 heróis, multitouch e progressão Fase 1 → 2
```

- Playtest direto: `?skipIntro=1&devStage=2&autostart=1&hero=roberio` (também `carlos` ou `mark`). Com só `?devStage=2`, a tecla `2` no menu principal abre a Fase 2. O menu homologado não ganha linha.
- Após o Stage Clear da Fase 1, Enter avança para a Fase 2. `R` reinicia a Fase 1.

### Fase 4 (R05)

```bash
python3 scripts/process-assets-r05-stage04.py                  # atlas, paredes, parallax e stage04_map.json
node scripts/validate-r05-stage04.mjs                          # 3 heróis, RDM, blindado, Mecha, F3→F4
```

- Playtest direto: `?skipIntro=1&devStage=4&autostart=1&hero=roberio` (também `carlos` ou `mark`). Com só `?devStage=4`, a tecla `4` no menu principal abre a Fase 4. O menu homologado não ganha linha.
- Após o Stage Clear da Fase 3, Enter avança para a Fase 4. Sem Fase 5, o clear da Fase 4 volta ao menu.
- `?skipIntro=1` (somente dev/testes) pula direto para a Title. Navegação: setas/WASD, Enter/Espaço, ESC, mouse, toque e gamepad.
- Configurações do jogador: `localStorage` chave `bugbusters.ui.settings.v1` (volumes, mudo, CRT, movimento reduzido, nome).

### Fase 5 (R05)

```bash
/tmp/bb-pil/bin/python scripts/process-assets-r05-stage05.py
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/validate-r05-stage05.mjs
```

- Playtest direto: `?skipIntro=1&devStage=5&autostart=1&hero=roberio` (também `carlos` ou `mark`).
- Após o Stage Clear da Fase 4, Enter abre a Fase 5. O clear da Fase 5 abre a Fase 6.

### Fase 6 e finale (R05)

```bash
PYTHONPATH=/tmp/bugbusters-pydeps python3 scripts/process-assets-r05-stage06.py
CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node scripts/validate-r05-stage06.mjs
```

- Playtest direto: `?skipIntro=1&devStage=6&autostart=1&hero=roberio` (também `carlos` ou `mark`).
- O fluxo obrigatório é: chefe derrotado → estabilização → RDM atendida → alavanca liberada/acionada → deploy/processamento → Moeda Alada → crédito → celebração → resultado real → créditos → menu.
- `Enter` pula a finale sem perder a persistência em `localStorage` (`bugbusters.campaignCompletion.v1`).

### Controles e Atalhos em `Stage01Scene`
- **Movimentação 2.5D:** `WASD` ou `Setas`
- **Corrida Independente:** Segurar `SHIFT` / `C`, duplo toque rápido `◀/▶` (`<=260ms`) ou botão `CORRER` no touch
- **Salto (`Z`):** `ESPAÇO` ou `K`
- **Combo de Ataque:** `J` ou `Z` (`ATTACK_1 ➔ ATTACK_2 ➔ ATTACK_3` / `JUMP_ATTACK`)
- **Golpe Especial:** `L` ou `X` (*Stack Overflow*, *Hotfix Relâmpago* ou *Onda Sonora Bass*)
- **Troca Rápida de Herói:** `1` (Róberio), `2` (Carlos), `3` (Mark)
- **Pausa / Menu:** `ESC`
- **Modos de Depuração (Desativados por padrão):**
  - `F3`: Overlay de colisões 2.5D (faixas caminháveis em verde, colisores arquitetônicos em vermelho, portões dinâmicos em magenta/ciano, footprints em laranja, hurtboxes em amarelo e hitboxes ativas em vermelho vivo).
  - `TAB`: Inspetor Técnico dos 52 frames RGBA dos heróis.

---

## 3. Evidências e Documentação da Rodada (`artifacts/R03-STAGE01-PLAYABLE/`)

- `RELATORIO_EXECUTIVO_R03.md`: Resumo executivo e instruções ao PO.
- `ASSET_AUDIT.md` e `ASSET_MANIFEST.json`: Auditoria completa dos 43 PNGs, tratamento de canal alfa/halo e registro de assets rejeitados/filtrados.
- `ANIMATION_MATRIX.md`: Matriz de animações homologadas (heróis, NPCs, inimigos, Capitão Timeout, hidrantes, itens e blindado PLAC).
- `STAGE01_LEVEL_DESIGN.md` e `COLLISION_MAP.md`: Arquitetura das 10 camadas modulares, 3 zonas, portões dinâmicos e footprints.
- `TEST_REPORT.md`, `typecheck.log` e `build.log`: Relatório de testes E2E em navegador real.
- `screenshots/` e `gifs/`: Screenshots reais das 3 zonas, dos 3 heróis, combate, eventos de João/Renata/Luciano, Capitão Timeout com relógio congelado, Vitória, Game Over e GIF de contorno 2.5D de veículos (`vehicle_obstacle_contour.gif`).
- `artifacts/R04-ARCADE-EXPERIENCE/`: `RELATORIO_EXECUTIVO_R04.md`, `UI_LAYOUT_SPEC.md`, `INTRO_TIMELINE.md`, `ANIMATION_SPEC.md`, `SCENE_FLOW.md`, `AUDIO_MANIFEST.md`, `ASSET_MANIFEST.json`, `TEST_REPORT.md`, `REGRESSION_REPORT.md`, `ARQUIVOS_ALTERADOS.txt`, logs de typecheck/build, `screenshots/`, `VIDEO_INICIALIZACAO_ATE_GAMEPLAY.mp4`, `MENU_ANIMACOES.{mp4,gif}`, `REGRESSAO_FASE1_ROBERIO.mp4`.
