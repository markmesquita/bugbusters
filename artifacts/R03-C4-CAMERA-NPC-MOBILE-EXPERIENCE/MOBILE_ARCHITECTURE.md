# MOBILE_ARCHITECTURE — uma engine, entrada adaptável

## 1. Princípios

- **Uma única engine Phaser 3** (1280×720 lógico, `Scale.FIT` + `CENTER_BOTH`, ADR-019), mesmas fases/regras/balanceamento. Mobile = novas fontes de entrada + layout adaptativo; **nenhuma segunda base de código**.
- Hierarquia preservada: `InputAdapter` (teclado + gamepad + **toque**) → `SessionStateSystem` → `HeroEntity` → `StageMapSystem`. Cenas consomem apenas `InputSnapshot`.
- Paisagem obrigatória; retrato mostra "gire o dispositivo" e pausa **sem perder a sessão**.

## 2. Módulos

| Módulo | Responsabilidade |
|---|---|
| `src/game/mobile/MobileEnvironment.ts` | Detecção de toque primário (`pointer: coarse`, override `?touch=1\|0`), guarda de orientação (overlay HTML), escala efetiva do canvas, eventos de ciclo de vida (`blur`, `hidden`, `cancel`, `orientation`), **`scheduleScaleRefresh`** (correção do ScaleManager após rotação/resize) e **retomada de áudio por gesto** |
| `src/game/ui/VirtualPadOverlay.ts` | Overlay de controles: joystick (8 direções, zona morta, normalização diagonal, retorno automático, cancelamento seguro) **ou** D-pad clássico; botões ATAQUE/PULO/ESPECIAL/CORRER/PAUSE; multitouch por `pointer.id`; `setScrollFactor(0)` em todos os filhos interativos |
| `src/game/input/TouchInputSource.ts` | Estado de comandos por origem (`getHeldCommands`), liberação total (`releaseAll`) em pausa, perda de foco, `pointercancel`/`touchcancel`, rotação, Game Over, retorno ao menu |
| `src/game/systems/SettingsStore.ts` | Persistência local (`localStorage`): `touchControlsMode` (auto/on/off), `touchMoveType`, `touchOpacity` 0,2–1, `touchSize` 0,8–1,4, `touchDeadzone` 0,10–0,45, `touchSensitivity` 0,7–1,4 |
| `src/game/scenes/MainMenuScene.ts` | Página "CONTROLES TOUCH" (7 linhas) e alvos de linha adaptativos (`rowMetrics`, `optionsMetrics`) |
| `src/game/scenes/CharacterSelectScene.ts` | `computeCsLayout(scale, touchPrimary)`: layout desktop idêntico ao R04.04; layout touch com alvos ≥ 44 px CSS |
| `src/game/scenes/Stage01Scene.ts` | `renderModalOverlay` com layout de toque (cartão 1160×700, botões ≥ 48 px CSS); `getState().modalButtons`/`getTouchPad()` para teste |
| `index.html` | `viewport-fit=cover`, `touch-action: none`, `overscroll-behavior: none`, `100dvh`, `env(safe-area-inset-*)`, `user-select: none` (campo de identificação mantém `text`) |
| `src/game/config/gameConfig.ts` | `input.activePointers: 6` (multitouch) |

## 3. Regra de layout

Layout de toque quando `isTouchPrimaryDevice() || effectiveCanvasScale < 0.9`; compacto (`isCompactViewport`) abaixo de 0,75 (HUD condensado, sem redesenho — o redesenho completo é R04.05). Em desktop com mouse nada muda (layout R04.04 preservado).

## 4. Três defeitos de plataforma encontrados e corrigidos

1. **ScaleManager do Phaser após rotação**: o handler de `orientationchange` chama `refresh()` com `parentSize` antigo e `updateScale()` consome a mudança em `getParentBounds()`, então `step()` nunca refaz o cálculo → canvas fica com o tamanho da orientação anterior. Correção: `scheduleScaleRefresh` força `getParentBounds()+refresh()` em rAF e em 120/400/900 ms após `resize`/`orientationchange`/`screen.orientation change`.
2. **Hit-test de filhos de container com câmera rolada**: filhos de um container **não** herdam o `scrollFactor` do container para o teste de toque; com `scrollX > 0` as áreas interativas ficavam deslocadas (botões da pausa/Game Over/HUD não respondiam ou acionavam o botão errado). Correção: `setScrollFactor(0)` em cada filho interativo (modais e botão pequeno do HUD). Regressão G10 teleporta o herói a x=1900 (scrollX ≈ 810) para cobrir.
3. **Botões de modal pequenos**: `renderModalOverlay` tinha botões 440×36 lógicos (≈ 19 px CSS em 844×390). Novo layout de toque (altura calculada por `ceil(48 / escala)`, teto 96 lógicos).

## 5. Áudio mobile (revisão de código; sem afirmação auditiva)

- Contexto Web Audio único (`ArcadeAudio.attach`), reaproveitado do SoundManager do Phaser.
- Trilha procedural protegida por `musicActive` (sem duplicidade ao reentrar em cenas).
- SFX são descartados (não enfileirados) enquanto o contexto está bloqueado.
- R03-C4: `tryResume()` agora também cobre o estado `'interrupted'` (iOS) e é chamado por gestos globais (`pointerdown`, `touchend`, `keydown`) e ao voltar a aba (`visibilitychange`) — instruções de teste ao PO em `MOBILE_PLAYTEST_GUIDE.md`.

## 6. Limitações

- Validação apenas em emulação do Chrome (touch + mobile). **Não é Safari iOS nem hardware físico** → `MOBILE_DEVICE_VALIDATION_PENDING`.
- Sem PWA/APK/loja. Sem `orientation.lock()`: a paisagem é incentivada pelo overlay de retrato; tela cheia continua sendo a opção "TELA CHEIA" já existente em Opções (suporte depende do navegador; iOS Safari em iPhone não oferece Fullscreen API para páginas).
