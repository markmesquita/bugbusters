# TEST_REPORT — R03-C4

Ambiente: macOS (darwin), Chrome headless via CDP, Vite dev server por sessão. **Emulação**; sem dispositivo físico. Resultados agregados em `test_results.json`; dados brutos em `data/`; logs em `logs/`.

## 1. Resumo

| Frente | Suíte | Resultado |
|---|---|---|
| A — Câmera/softlock | Reprodução baseline × corrigido (`softlock_*.json`) | baseline: herói fora da tela e imóvel; corrigido: visível e móvel |
| A/B — Câmera × NPC | Matriz 3 heróis × (esquerda/correndo, centro/recuando+pausa, direita/pulando) | **120/120** |
| B — Luciano | 3 cenários (prop real, esquerda correndo, direita + duplo acionamento) | **30/30** |
| B — Tempo de diálogo | Unitário (fórmula, segmentação, constantes, falas preservadas) | **18/18** |
| C — Mobile UI | 7 viewports (667×375 … 1920×1080) | **211/211** |
| C — Mobile gameplay | 844×390, 932×430, 1024×768 | **75/75**; 667×375 e 812×375: **50/50**; 1280×720 e 1920×1080 (touch emulado): **50/50** |
| C — Sessões completas por toque | 3 partidas (intro → vitória) | **3/3 vitórias**, sem comandos presos |
| Carlos | Diagnóstico controlado | baseline 0/3; corrigido 4/7 (ver `CARLOS_GAMEPLAY_DIAGNOSTIC.md`) |
| Desempenho | rAF/heap com toque | 60 FPS (1×); 56,8 (4×); 41,3 (6×) — proxy |
| Regressões | R03-C2, R03-C3, R04.03, R04.04 | ver `REGRESSION_REPORT.md` (77/78; falha única intermitente de medição, aprovada ao repetir) |
| Build | `pnpm typecheck`, `pnpm build` | exit 0 / exit 0 |

## 2. Evidências visuais e de vídeo

| Item | Arquivo |
|---|---|
| Entrada da Renata com herói no extremo esquerdo — baseline (softlock) | `videos/baseline_renata_entrada_heroi_extremo_esquerdo.mp4` |
| Idem — corrigido | `videos/fixed_renata_entrada_heroi_extremo_esquerdo.mp4` |
| Eventos completos João + Renata (Róberio; 3 posições) | `videos/matrix_roberio_{left_run,center_backoff,right_jump}.mp4` |
| Evento do Luciano com prop real | `videos/evento_luciano_prop_real.mp4` |
| Partida contínua por toque (844×390, joystick, Róberio) | `videos/touch_session_844x390_roberio.mp4` |
| Idem 932×430 (Carlos) / 812×375 D-pad (Mark) | `videos/touch_session_932x430_carlos.mp4`, `videos/touch_session_812x375_mark_dpad.mp4` |
| Diálogo × HUD × controles em 844×390 | `screenshots/touch_session_844x390_roberio_08_dialogo_{joao_PRESENTING,joao_ACTIVE,renata_PRESENTING}.png` |
| Menu, identificação, Character Select, Opções, jogo, chefe, vitória em celular | `screenshots/mobile_phone_*`, `mobile_gameplay_phone_*`, `touch_session_*_0[1-7]_*` |

Método dos vídeos por toque: **emulação CDP** (`Input.dispatchTouchEvent`) com o autoplay de estado traduzido em toques multitouch (joystick + CORRER + ação), declarado em `MOBILE_TEST_MATRIX.md` §3. A sessão 844×390 foi regravada sem vídeo para capturar os diálogos; o `.mp4` corresponde à execução anterior (vitória com HP 117; a regravada, HP 95).

## 3. O que não foi testado / limitações

- Safari iOS, Android físico, notch/safe area reais, teclado virtual real, áudio audível, desempenho em hardware real, gamepad físico.
- Cenário dedicado de knockback na borda da arena (cobertura indireta).
- Alvos < 44 px CSS: Opções em celular (22,9–26,3 px) e menu principal em celulares de ≤ 430 px de altura (37,5–43 px); CONFIRMAR/CANCELAR do Character Select 46 px (abaixo da faixa 48–64 desejável).
- Comparador de pixel do Mark (falta `PIL`); integridade comprovada por identidade de arquivos.

## 4. `MOBILE_DEVICE_VALIDATION_PENDING`

Registrado. Roteiro e instruções de LAN: `MOBILE_PLAYTEST_GUIDE.md`.
