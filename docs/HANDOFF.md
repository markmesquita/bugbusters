# BUGBUSTERS — Handoff Técnico (`R01` ➔ … ➔ `R04.03-V3-ARCADE-EXPERIENCE` ➔ `R04.04-CHARACTER-SELECT-AND-POLISH`)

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

- **Rodada `R04.04-CHARACTER-SELECT-AND-POLISH`:** **ENTREGUE (validação do PO pendente)** — causa-raiz do input desalinhado corrigida (ADR-019), `CharacterSelectScene` evoluída com os 3 heróis, atributos reais, prévias de ataque/especial e contagem até a Fase 1 (ADR-020), `<JSON>` do Mark restaurado (ADR-021). Evidências e relatórios em `artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/`. Limitações: áudio não audível em headless; gamepad/touch físicos não testados (emulados); alvos de toque dos botões da seleção < 24 px CSS em 844×390; **Fase 1 completa com Carlos não comprovada pelo autoplay** (morre na Zona 2, também no código anterior — ver `REGRESSION_REPORT.md`; requer partida manual do PO).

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

### Experiência de inicialização (R04) — comandos úteis

```bash
pnpm build && node scripts/validate-r04-arcade.mjs              # suíte E2E (Chrome headless + CDP)
node scripts/validate-r04-arcade.mjs --only=S8 --hero=roberio   # regressão integral da Fase 1 por herói (também --regression)
node scripts/validate-r04-04.mjs [--only=A,B,B2,B3,B4]               # R04.04: identificação + CharacterSelect (78 verificações)
python3 scripts/compare-mark-json-vfx-r04-04.py               # comparação antes/depois do <JSON> (precisa do venv com Pillow)
python3 scripts/process-assets-r04.py                           # regenera assets/ui/{intro,menu} a partir de assets/originals/art-r04
```
- `?skipIntro=1` (somente dev/testes) pula direto para a Title. Navegação: setas/WASD, Enter/Espaço, ESC, mouse, toque e gamepad.
- Configurações do jogador: `localStorage` chave `bugbusters.ui.settings.v1` (volumes, mudo, CRT, movimento reduzido, nome).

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
