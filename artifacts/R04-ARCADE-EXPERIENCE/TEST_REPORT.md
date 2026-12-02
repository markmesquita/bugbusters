# TEST_REPORT — R04.03-V3-ARCADE-EXPERIENCE

**Resultado: 35 verificações automatizadas aprovadas, 0 reprovadas** (`test_results.json`, log em `test_run.log`).
`pnpm typecheck` e `pnpm build` aprovados (`typecheck_final.log`, `build_final.log`).

## Ambiente e método

- Navegador real: **Google Chrome headless** (`--headless=new`, renderização por software, WebGL ativo, ~47 FPS) controlado por **Chrome DevTools Protocol** (`scripts/lib/cdp.mjs`).
- Servidor: `vite preview` do **build de produção** (`pnpm build` → `dist/`), porta 5197.
- Entradas **reais** do navegador: `Input.dispatchKeyEvent` (teclado, inclusive digitação com `text`), `Input.dispatchMouseEvent`, `Input.dispatchTouchEvent` (+ `Emulation.setTouchEmulationEnabled`), `Emulation.setEmulatedMedia` (`prefers-reduced-motion`). **Gamepad:** `navigator.getGamepads()` é substituído por um gamepad virtual (`Page.addScriptToEvaluateOnNewDocument`) — a única forma de simular hardware em headless; o código real de `GamepadInputSource` e do plugin de gamepad do Phaser lê esse dispositivo.
- Telemetria somente leitura via `getDebugState()` das cenas (não altera comportamento) e `window.__ops` (contagem de `scene.start`).
- Executável: `node scripts/validate-r04-arcade.mjs [--regression] [--only=S0,S1…] [--hero=…]`.

## Mapeamento com os testes obrigatórios da especificação

| # | Teste exigido | ID(s) | Resultado | Evidência / detalhe |
|---|---|---|---|---|
| 1 | Abertura na ordem correta | T01, T01b | ✔ | ordem `CSOL4>PLAC>AUTHOR>PRODEB`; slots 3008/3004/2997/3140 ms, total 12 149 ms; `abertura_1..4_*.png` |
| 2 | Skip em cada slot | T02 | ✔ | CSOL4/teclado, PLAC/mouse, AUTHOR/toque, PRODEB/gamepad → Title; sem partida, 1 transição, sem timer residual (5,5 s depois); `skip_*.png` |
| 3 | Title com `splash` | T03 | ✔ | textura `ui_splash`, 1281×721 (cover 16:9), imagem única; `title_01_press_start.png` |
| 4 | PRESS START | T04 | ✔ | quadros distintos (pulso) + brasas ativas; `title_02_press_start_pulso.png` |
| 5 | Entrada animada | T05, T05b | ✔ | 24 tweens ativos no início; `menu_entrada_01/02.png`; 7 itens exatos, sem SAIR |
| 6 | IDLE dos 3 heróis | T06 | ✔ | `mark:idle, roberio:idle, carlos:idle`, `isPlaying` true e quadros mudando (idle_01…06) |
| 7 | Teclado | T07 | ✔ | ↓, S, ↑, W → 1,2,1,0 |
| 8 | Mouse | T08 | ✔ | hover seleciona (índice 5), clique abre RANKING, VOLTAR retorna |
| 9 | Toque | T09, T21a | ✔ | mobile paisagem 844×390: Title → Menu → Opções → Voltar → Identificação; `mobile_landscape_*.png` |
| 10 | Gamepad | T10 | ✔ | A confirma, D-pad navega (idx 2), B volta, dica de gamepad; `menu_gamepad.png` |
| 11 | Sem duplicação de eventos | T11a, T11b, T02 | ✔ | Enter ×2 em 45 ms → 1× `CharacterSelectScene`; Enter ×2 → 1× `Stage01Scene` |
| 12 | Identificação | T12a, T12b, T12c | ✔ | foco automático; "Ana W S 1" digitado sem acionar WASD/Espaço do menu; nome persistido; `identificacao_01/02_*.png` |
| 13 | CharacterSelect | T13 | ✔ | cena existente ativa; `character_select.png` |
| 14 | Início real da Fase 1 | T14 | ✔ | `Stage01Scene` ativa, herói `roberio`, HP 140; `fase1_entrada.png` |
| 15 | Retorno ao menu sem reiniciar a intro | T15, T15b, T15c | ✔ | ESC do CharacterSelect → menu; `IntroScene` nunca iniciada após o boot; repetir abertura só por opção explícita |
| 16 | Opções | T16 | ✔ | volumes, mudo, CRT, movimento reduzido, tela cheia respondem; `opcoes_alteradas.png`, `submenu_opcoes.png`, `submenu_controles.png` |
| 17 | Persistência | T17 | ✔ | `localStorage` idêntico após recarregar e aplicado (movimento reduzido na Title) |
| 18 | Créditos | T18 | ✔ | 5 linhas exatas, sem "STUDIOS"; `submenu_creditos.png` |
| 19 | Movimento reduzido | T19a, T19b | ✔ | opção e `prefers-reduced-motion` do sistema: `embersAlive 0`, `tweens 0`; `movimento_reduzido_*.png` |
| 20 | Console sem erros | T20 | ✔ | nenhuma exceção/`console.error`/requisição ≥ 400 em todas as sessões (favicon resolvido com `<link rel="icon" href="data:,">`) |
| 21 | Desktop e mobile paisagem | T21a, T21b | ✔ | 1280×720 (todas as sessões), 1920×1080 (`desktop_1920x1080_menu.png`), 844×390 |
| 22 | Regressão entrada/combate/conclusão da Fase 1 | T22 | ✔ | 3 heróis concluem a Fase 1 pelo novo fluxo; ver `REGRESSION_REPORT.md` |
| 23 | Navegação repetida sem vazamento | T23 | ✔ | 10 ciclos: filhos 34→34, tweens 5→5, listeners 134→134, nós 93→93, heap 16,3→16,9 MB |
| — | Vídeos | T24, T25 | ✔ | `VIDEO_INICIALIZACAO_ATE_GAMEPLAY.mp4` (66 s, 1797 quadros), `MENU_ANIMACOES.mp4/.gif` |

Também executados: `pnpm typecheck` (sem erros) e `pnpm build` (OK, bundle 1,67 MB / 394 kB gzip). O projeto **não possui suíte de testes unitários pré-existente** (os testes existentes são os scripts E2E das rodadas R03-C2; ver `REGRESSION_REPORT.md`).

## Defeitos encontrados e corrigidos durante a validação

| Defeito | Causa | Correção |
|---|---|---|
| Slot PLAC mostrava placa vazia | `textures.getPixelAlpha()` retornava alfa ~0 para quase todos os pixels, resultando em 1 célula | mapa de alfa lido uma vez via canvas 2D (`getImageData`) |
| Slots com 3,8–4,2 s (headless) | `delayedCall` no relógio do Phaser, que limita o delta em travadas de carregamento | avanço/fade-out por relógio de parede (`performance.now()`); medido 2997–3140 ms |
| Campo de nome sem foco ao abrir (primeiras letras perdidas) | `DOMElement` só aplica `display:block` no próximo frame; `focus()` imediato era ignorado | foco imediato + repetição após 90 ms |
| Enter na Title → menu reabria "VOLTAR AO TÍTULO" | índice preservado entre visitas | `backToTitle()` zera `mainIndex`/`registry.menuMainIndex` |
| 404 de `/favicon.ico` no console | sem ícone | `<link rel="icon" href="data:,">` |

## Limitações da validação (honestidade)

1. **Áudio** não é audível em headless; validado estrutural e funcionalmente (sem erros, mudo/volumes persistidos). Audição real = validação do PO.
2. **Gamepad físico e dispositivo móvel físico não foram usados**: gamepad virtual injetado e emulação de viewport/toque do Chrome.
3. **Tela cheia**: rotina exercida sem erro; o headless não concede fullscreen sem gesto/janela real, então o efeito visual não foi observado.
4. Desempenho foi medido apenas em renderização por software (~47 FPS na abertura); hardware real deve ser igual ou melhor.
5. Os frames do vídeo foram capturados por `Page.startScreencast` (JPEG) e remontados com os timestamps reais; a gravação introduz carga, por isso as durações de slot (3008–3140 ms) foram medidas **separadamente, sem gravação** (S0).
