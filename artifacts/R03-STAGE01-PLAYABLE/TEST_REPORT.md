# RELATÓRIO DE TESTES E VALIDAÇÃO EM NAVEGADOR — R03 (`TEST_REPORT.md`)

## 1. Validação de Compilação e Build

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (Exit code `0`, 0 erros de tipagem). Log salvo em `artifacts/R03-STAGE01-PLAYABLE/typecheck.log`.
- **`pnpm build` (`tsc --noEmit && vite build`):** **PASS** (Exit code `0`, `33 modules transformed`, bundle gerado em `dist/`). Log salvo em `artifacts/R03-STAGE01-PLAYABLE/build.log`.

---

## 2. Matriz de Validação Obrigatória em Navegador Real (Seção 19)

Todos os testes abaixo foram executados na aplicação real rodando em `http://127.0.0.1:5173/` via Phaser 3 + Chrome DevTools Protocol (`cursor-ide-browser`), com captura de telemetria em tempo real (`window.__BUGBUSTERS_STAGE01__`) e evidências visuais diretas.

| # | Requisito Validado (Seção 19) | Resultado | Telemetria / Evidência Real Verificada |
|---:|---|:---:|---|
| 1 | **Seleção dos três heróis** | **PASS** | `CharacterSelectScene` e troca em tempo real (`roberio` 140 HP, `carlos` 110 HP, `mark` 125 HP). Evidências: `character_select_r03.png`, `hero_roberio_stage01.png`, `hero_carlos_stage01.png`, `hero_mark_stage01.png`. |
| 2 | **Idle, caminhada e corrida independente** | **PASS** | `IDLE` (6 FPS loop permanente), `WALK` (10 FPS loop) e `RUN` (14 FPS loop via `SHIFT`, `C`, duplo toque horizontal `<=260ms` ou botão `CORRER`). GIFs: `gifs/hero_*_{idle,walk,run}.gif`. |
| 3 | **Movimentação diagonal e normalização** | **PASS** | Vetor diagonal normalizado (`moveX = 0.7071, moveY = 0.7071`), impedindo ganho indevido de velocidade nas diagonais. |
| 4 | **Salto 2.5D (Eixo Z isolado de Y)** | **PASS** | Salto altera exclusivamente `jumpHeightZ` (`z: 0 ➔ 50+ px`) mantendo `groundY` no plano de colisão e `cameras.main.scrollY = 0` fixo. |
| 5 | **Combate (Preparação, Janela Ativa, Recuperação)** | **PASS** | Hitbox ativa restrita a `20%..82%` do golpe com `swingId` único por ataque (zero múltiplos hits indevidos no mesmo swing) e verificação de profundidade `|hero.groundY - enemy.groundY| <= depthToleranceY`. |
| 6 | **Recebimento de dano e Knockdown** | **PASS** | Herói sofre dano real de inimigos, projéteis e do Capitão Timeout, acionando estados `HURT` / `KNOCKDOWN` e janela de invulnerabilidade pós-hit. |
| 7 | **Colisão contra paredes e grades altas** | **PASS** | `isFootFootprintBlocked(600, 480, 38, 14, 95) === true` (muros e grades altas com `blocksJump: true` bloqueiam passagem mesmo durante o salto). |
| 8 | **Contorno de veículos em profundidade** | **PASS** | Passagem confirmada por trás (`groundY = 520`, `heroDepth = 530 < carDepth = 570`) e pela frente (`groundY = 615`, `heroDepth = 625 > carDepth = 570`). Evidência: `vehicle_obstacle_contour.gif`. |
| 9 | **Portão aberto e fechado** | **PASS** | `blockedWhenClosed === true` e `allowedWhenOpen === true` para `gate_zone1_barrier`, `gate_zone2_boom`, `gate_zone3_arena` e `gate_stage01_exit`. |
| 10 | **Destruição de hidrante e gêiser de água** | **PASS** | Hidrantes transitam por 4 estágios de dano e disparam o gêiser vertical animado (`stage01:hydrant_geyser`), causando dano e knockback nos inimigos próximos. Evidência: `zone1_calcadao_combat.png`. |
| 11 | **Coleta de itens e recuperação de HP** | **PASS** | Café Expresso (`+35% HP`, ex.: `92 ➔ 140/140` limitado a `maxHp`), Lanche da Madrugada (`+80% HP`), Moeda Alada (`+500 pts`), Chave de Consentimento (`8s` invencível + `2x` dano) e Rádio RDM. |
| 12 | **Surgimento contextual e derrota de inimigos** | **PASS** | **Bugs de Sintaxe**, **Erros 400** e **Spammers de Requisição `<REQ>`** emergem dos bueiros de fibra óptica, flanqueiam sem empilhamento permanente e são derrotados com pontuação e combo. |
| 13 | **Evento obrigatório de João (Client)** | **PASS** | João surge na Zona 2 (`x: 2420`) disparando **Balões de Escopo** atordoantes (`1.2s` stun) e invocando onda extra de bugs. Evidência: `event_joao_scope.png`. |
| 14 | **Suporte obrigatório de Renata (AM)** | **PASS** | Renata surge na Zona 2 (`x: 2960`) apresentando o Kanban e entregando **2 Cafés Expressos (+35% HP)**. Evidência: `event_renata_coffee.png`. |
| 15 | **Acionamento RDM de Luciano (PO)** | **PASS** | Coletar o Rádio RDM aciona Luciano pelo rádio e faz o **Carro Blindado da PLAC** cruzar a pista atropelando os inimigos (`95 dmg`). Evidência: `event_luciano_rdm.png`. |
| 16 | **Progressão entre zonas e bloqueio de câmera** | **PASS** | Máquina de 15 estados validada de `STAGE_START` até `STAGE_COMPLETED`, com travamento de câmera nas arenas e liberação progressiva com seta `GO! AVANCE ➔`. |
| 17 | **Confronto contra Capitão Timeout e Poder Temporal** | **PASS** | Capitão Timeout (`320 HP`) congela funcionalmente o relógio da Sprint (`❄️ [CONGELADO]`) e reduz a velocidade do herói por `4.0s`, entrando em estado `VULNERABLE` (`2.4s`, `1.5x` dano). Evidência: `zone3_boss_capitao_timeout.png`. |
| 18 | **Derrota do chefão e Vitória (Conclusão da Fase 1)** | **PASS** | Derrotar o Capitão Timeout soma `+2500 pts`, abre `gate_stage01_exit` e exibe o modal de **Fase 1 Concluída** (`score: 6725+ pts`), sem carregar automaticamente uma Fase 2 incompleta. Evidência: `stage01_victory_complete.png`. |
| 19 | **Game Over e Reinício Limpo** | **PASS** | Quando `hp === 0` ou `sprintRemainingSec === 0`, exibe o modal de **Game Over** (`stage01_gameover_overlay.png`). O comando `restartStage()` restaura 100% do estado inicial (`ZONE1_EXPLORE`, `score: 0`, `hp: maxHp`, `activeEnemies: 0`) sem resíduos. |
| 20 | **Ausência de erros no console e suporte Desktop/Mobile** | **PASS** | Zero erros no console navegador; resolução `1280 × 720` com `VirtualPadOverlay` funcional para touch/mobile (incluindo botão `CORRER`). |
