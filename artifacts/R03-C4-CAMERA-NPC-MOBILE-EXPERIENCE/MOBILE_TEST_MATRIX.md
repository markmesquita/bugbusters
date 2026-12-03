# MOBILE_TEST_MATRIX

**Método:** Chrome real (headless via CDP) com `Emulation.setDeviceMetricsOverride` (`mobile: true`, DPR 2) + `Input.dispatchTouchEvent` (eventos de toque reais; multitouch com vários `touchPoints`). **Não é Safari iOS nem hardware físico.** Estado: `MOBILE_DEVICE_VALIDATION_PENDING`.

## 1. UI/menus/Character Select — `scripts/validate-r03-c4-mobile-ui.mjs` (`data/mobile_ui_final.json`)

**211/211 OK** em 7 viewports. Cobertura por viewport: PRESS START por toque (M01), alvos do menu (M02), Opções/CONTROLES TOUCH (O01–O04), INICIAR PARTIDA → identificação (M03), campo dentro do canvas (M04), digitação/limite 16 (M05/M06), teclado virtual simulado (M07/M08, só emulação mobile), CONFIRMAR (M09), Character Select (alvos, 3 heróis, prévias ataque/especial, confirmar/cancelar), início da Fase 1 por toque (S01), controles ocultos em desktop (T01).

## 2. Gameplay por toque — `scripts/validate-r03-c4-mobile-gameplay.mjs`

| Viewport | Resultado | Observação |
|---|---|---|
| 667×375 | 50/50 (`final2`) | após correção do teto de botões de modal |
| 812×375 | 50/50 (`final2`) | idem |
| 844×390 | 25/25 (`final`) | |
| 932×430 | 25/25 (`final`) | |
| 1024×768 | 25/25 (`final`) | |
| 1280×720 | 25/25 (`final_touch_large`, emulação de tela touch grande) | em modo desktop (sem toque) os controles ficam ocultos por projeto |
| 1920×1080 | 25/25 (`final_touch_large`) | idem |

Casos: G00 controles visíveis; G01/G02 8 direções (joystick e D-pad) + retorno automático; G03 zona morta; G04 velocidade real; G05 9 combinações multitouch; G06 soltar só o movimento; G07 pulo; G08 ataque; G10 PAUSE (câmera rolada, regressão do hit-test); G11 alvos da pausa; G12 retomar; G13 blur; G14 `touchcancel`; G15 aba oculta; G16–G19 retrato/overlay/sessão preservada/retomada sem movimento involuntário; G20–G22 Game Over (soltar comandos, alvos, tentar novamente); G23 pausa → menu.

## 3. Sessões contínuas por toque (fluxo real, sem `skipIntro`) — `scripts/record-r03-c4-touch-session.mjs`

| Sessão | Viewport | Controle | Herói | Desfecho |
|---|---|---|---|---|
| `touch_session_844x390_roberio` | 844×390 | joystick | Róberio | **Vitória** (chefe derrotado) |
| `touch_session_932x430_carlos` | 932×430 | joystick | Carlos | **Vitória** |
| `touch_session_812x375_mark_dpad` | 812×375 | D-pad | Mark | **Vitória** |

Cada sessão: intro pulada **por toque** → PRESS START → menu → identificação (teclado virtual simulado) → Character Select → Fase 1 (props, buracos, cancelas, João, Renata, Zona 3, chefe) → vitória; "sem comandos presos ao final" ✔. Vídeos em `videos/touch_session_*.mp4`; screenshots em `screenshots/touch_session_*`.

Método declarado: o jogador é o autoplay de estado (`scripts/lib/autoplay.mjs`) cujas teclas são **traduzidas em toques emulados** (joystick id 1, CORRER id 2, ação id 3 — multitouch real). Não manipula HP, inimigos, colisões ou timer.

## 4. Viewports/estados não cobertos

- Safari iOS, Chrome Android, notch/safe area reais, teclado virtual real, áudio real, térmica/bateria.
- Retrato/redimensionamento foram cobertos por G16–G19 (todas as viewports de celular); rotação **física** não.
