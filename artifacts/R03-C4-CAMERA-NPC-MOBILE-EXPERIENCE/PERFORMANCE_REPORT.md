# PERFORMANCE_REPORT

**Método:** `scripts/measure-r03-c4-performance.mjs` — Chrome headless (macOS), Fase 1 em andamento por **toque** (joystick + CORRER + ataques a cada 500 ms, inversão de direção a cada 3,5 s) durante 25 s; deltas de `requestAnimationFrame` (frame time), `loop.actualFps` do Phaser e `performance.memory.usedJSHeapSize`. Dados: `data/performance.json`.

**LIMITAÇÃO:** não é hardware de celular. `Emulation.setCPUThrottlingRate` (4× e 6×) é apenas um **proxy** de aparelho mais fraco; **nenhuma afirmação sobre aparelhos reais é feita** (`MOBILE_DEVICE_VALIDATION_PENDING`). O `loadavg` do host durante a rodada variou (até 130 em outro momento), então valores absolutos têm ruído.

| Cenário | Frames | Média (ms) | p95 | p99 | Máx. | > 33 ms | > 50 ms | FPS médio (rAF) | FPS Phaser |
|---|---|---|---|---|---|---|---|---|---|
| Celular 844×390 DPR2, CPU 1× | 1508 | 16,67 | 16,7 | 16,8 | 16,8 | 0% | 0% | 60,0 | 59 |
| Celular 844×390 DPR2, CPU 4× (proxy) | 1423 | 17,59 | 16,8 | 33,4 | 150 | 0,84% | 0,28% | 56,8 | 51 |
| Celular 844×390 DPR2, CPU 6× (proxy) | 1038 | 24,21 | 33,4 | 50 | 250,1 | 8,48% | 0,77% | 41,3 | 30 |
| Desktop 1280×720, CPU 1× | 1498 | 16,67 | 16,8 | 16,8 | 16,8 | 0% | 0% | 60,0 | 60 |

## Memória (heap JS)

| Cenário | Início (MB) | Fim (MB) |
|---|---|---|
| Celular 1× | 37,2 | 33,6 |
| Celular 4× | 35,9 | 33,4 |
| Celular 6× | 35,5 | 35,7 |
| Desktop | 35,6 | 32,3 |

Sem crescimento: nenhum vazamento perceptível em 25 s. Navegação repetida de menus (10 ciclos): listeners 163→163, nós DOM 125→125, heap +0,4 MB (teste L03/L02 da regressão R04.04).

## Fase completa

Nas 11 execuções completas de autoplay (diagnóstico de Carlos + sessões de toque), FPS médio 59–60 e mínimo 58 em Chrome headless sem throttle.

## Conclusões

1. Sem regressão de desempenho atribuível à R03-C4: overlay de toque e telemetria (`damageLog`, limitado a 400 entradas) têm custo desprezível em 1×.
2. Com CPU 6× mais lenta (proxy), ocorrem quedas pontuais (8,5% dos quadros > 33 ms). Se o PO observar engasgos em aparelhos reais, as primeiras alavancas são: reduzir DPR efetivo do canvas em celulares fracos, simplificar sombras/partículas no chefe e desligar efeitos de câmera. Não implementado sem medição em hardware real.
3. Bundle: 1.733,59 kB (412 kB gzip) — +33,6 kB vs. baseline (1.699,98 kB; +11 kB gzip).
