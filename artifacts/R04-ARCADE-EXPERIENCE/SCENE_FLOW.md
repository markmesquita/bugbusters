# SCENE_FLOW — R04.03-V3-ARCADE-EXPERIENCE

## Fluxo obrigatório (implementado)

```text
BootScene → PreloadScene → IntroScene → TitleScene → MainMenuScene ─┬→ (INICIAR PARTIDA) página "start" (identificação)
                                                                      │        └→ CharacterSelectScene (existente) → Stage01Scene
                                                                      ├→ JOGAR FASE 1 (RÁPIDO) → Stage01Scene (atalho preservado)
                                                                      ├→ MULTIPLAYER  → página "multi"   (status: AINDA NÃO IMPLEMENTADO)
                                                                      ├→ RANKING      → página "ranking" (status: AINDA NÃO IMPLEMENTADO)
                                                                      ├→ OPÇÕES       → página "options" → (VER CONTROLES → "controls") / REPETIR ABERTURA → IntroScene
                                                                      ├→ CRÉDITOS     → página "credits"
                                                                      └→ VOLTAR AO TÍTULO → TitleScene
```

Ordem de cenas em `src/game/config/gameConfig.ts`: `[Boot, Preload, Intro, Title, MainMenu, CharacterSelect, Stage01]`.
`MainMenuScene` hospeda as páginas internas (`main`, `start`, `multi`, `ranking`, `options`, `controls`, `credits`) com troca animada curta (`SUBMENU_OUT_MS 130` + `SUBMENU_IN_MS 190`), sem recriar a cena.

## Regras de transição

| Regra | Implementação |
|---|---|
| A abertura ocorre somente na inicialização | `PreloadScene` inicia `IntroScene` (ou `TitleScene` com `?skipIntro=1`, apenas dev/testes). Nenhuma outra cena inicia `IntroScene`, exceto a opção explícita **OPÇÕES → REPETIR ABERTURA**. |
| Não reinicia ao voltar de CharacterSelect / fase / submenu | `CharacterSelectScene` (ESC) e `Stage01Scene` retornam a `MainMenuScene`; `MainMenuScene` volta a `TitleScene` somente por **VOLTAR AO TÍTULO**. Verificado por `window.__ops` (log de `scene.start`) — `IntroScene` aparece 0 vezes após a inicialização (T15/T15b). |
| Skip da abertura | Qualquer tecla (exceto auto-repeat, modificadores e F-keys), clique/toque ou botão de gamepad → `finishToTitle(true)` (nunca inicia partida). Timers/tweens/shines do slot são cancelados em `clearSlot()` antes da troca. Guarda `leaving`/`skipRequested` impede transição dupla. |
| Confirmação única | `ArcadeUiScene.transitionTo()` usa a guarda `leaving` e `inputLockMs` (380 ms) após entrar em cena; Enter duplo em 45 ms gera 1 única transição (T11a/T11b). |
| Identificação | Página `start` com `<input>` DOM real (`DOMElement`, `dom.createContainer = true`). `keydown` do campo faz `stopPropagation` (WASD/Espaço/Enter não chegam ao Phaser); `keyup` propaga para não deixar teclas presas. Nome vai ao `SessionStateSystem.setPlayerName()` (sem duplicar estado) e a `settingsStore.playerName` (restaurado pelo `BootScene`). |
| Retorno ao menu preserva posição | `registry.menuMainIndex` guarda o item selecionado da página principal; voltar de submenus/CharacterSelect restaura. Ao sair para a Title o índice é zerado. |
| Limpeza | `ArcadeUiScene.addCleanup()` registra listeners/timers; `SHUTDOWN` executa todos, destrói `InputAdapter`, `<input>` e overlay CRT. Navegação repetida (10 ciclos) manteve filhos=34, tweens=5, listeners=134, nós DOM=93, heap ≈16 MB (T23, `leak_samples.json`). |

## Fluxo observado em navegador real

`scene_flow_observado.json` (sessão S1): `Intro → Title → MainMenu → CharacterSelect → MainMenu → CharacterSelect → Stage01`, com `IntroScene` iniciada 0 vezes após o boot.
