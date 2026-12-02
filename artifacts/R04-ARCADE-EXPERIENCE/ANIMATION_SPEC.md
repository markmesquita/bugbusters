# ANIMATION_SPEC — Animações da Title e do Menu V3

Todos os tempos estão em `MENU_ANIMATION` / `TITLE_CONFIG` / `INTRO_CONFIG` (`src/game/config/uiConfig.ts`) e podem ser ajustados sem tocar nas cenas.

| Animação | Duração / parâmetros | Observações |
|---|---|---|
| Entrada do logo (menu) | `LOGO_ENTER_MS 560` (faixa pedida: 450–650) | alfa + deslocamento vertical |
| Entrada dos heróis | `HEROES_ENTER_MS 680` (faixa: 500–800), escalonamento `HEROES_STAGGER_MS 120` | Mark → Róberio → Carlos; cada um já em IDLE |
| Entrada dos itens | `ITEM_ENTER_MS 260` com escalonamento `ITEMS_STAGGER_MS 70` | anima `alpha` + `y`; o destaque do selecionado anima `x` (sem conflito de propriedades) |
| Item selecionado | pulso `SELECT_PULSE_MS 620`, deslocamento `SELECT_SHIFT_PX 10`, brilho periódico `SHINE_PERIOD_MS 2600`, seta animada | efeitos únicos (reiniciados sem acumular); contorno dourado + preenchimento mantêm o destaque sem animação |
| Confirmação | clarão `CONFIRM_FLASH_MS 140` + SFX `confirm` + transição `CONFIRM_TRANSITION_MS 320`; bloqueio de duplo confirm (`leaving`) | |
| Troca de submenu | saída 130 ms (alfa/deslocamento) + entrada 190 ms; preserva a posição do item ao voltar | `pageBusy` bloqueia comandos durante a troca |
| Fundo | deriva de câmera ±10 px / 9 s (`CAMERA_DRIFT_*`); brilho de pôr do sol e halo dos heróis com pulsos suaves | sem parallax falso (camada única) |
| Title | zoom 1,000→1,025 (14 s), brilho do logo (4,2 s), PRESS START pulsante (900 ms), brasas, scanlines opcionais | |
| IDLE dos heróis | animação `IDLE` do atlas de cada herói (`HERO_ANIMATION_REGISTRY`), `sprite.play({key})` com animações globais | 6 quadros em loop; sem redesenhar sprites |
| Bloqueio de entrada herdada | `INPUT_LOCK_AFTER_ENTER_MS 380` | evita que o Enter da cena anterior confirme o primeiro item |

## Movimento reduzido

`settingsStore.isReducedMotion()` = override explícito (opção "MOVIMENTO REDUZIDO") **ou**, se não houver override, `prefers-reduced-motion: reduce` do sistema. Quando ativo: sem deriva, sem pulso/deslocamento/brilho periódico, sem brasas, sem fatias/células da abertura, transições com `min(120 ms, …)`. O estado do selecionado permanece visível (contorno + seta + cor). Verificado: `embersAlive 0`, `activeTweens 0` na Title (T19a, T19b).

## Desempenho

- Sem máscaras WebGL: a "passagem de luz" é um polígono recortado (Sutherland–Hodgman, `ClippedShine`) desenhado em `Graphics` com blend `ADD`.
- Texturas procedurais compartilhadas criadas uma única vez (`ensureUiTextures`); filtro LINEAR apenas para logos/splash/fundo.
- Chrome headless em renderização por software manteve ~47 FPS na abertura.

## Evidências

`MENU_ANIMACOES.mp4` / `MENU_ANIMACOES.gif` (entrada, navegação, brilho periódico, submenu), `screenshots/menu_entrada_01.png`, `menu_entrada_02.png`, `menu_principal.png`, `menu_selecao_destaque.png`.
