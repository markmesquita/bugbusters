# CAMERA_SOFTLOCK_ROOT_CAUSE — herói some e não volta (relato do PO)

## 1. Relato reproduzido

Herói perto do limite esquerdo → evento da Renata dispara → NPC entra pela direita → a câmera "salta" → herói some da tela e não consegue voltar.

Reprodução controlada (`scripts/repro-r03-c4-softlock.mjs`, dados `softlock_baseline.json` / `softlock_fixed.json`, vídeos `videos/baseline_renata_entrada_heroi_extremo_esquerdo.mp4` e `videos/fixed_renata_entrada_heroi_extremo_esquerdo.mp4`). Instrumentação declarada: `teleportHero` e `damageAllEnemies` apenas para posicionar o herói / limpar ondas antes do gatilho; nenhum HP, colisão ou timer foi alterado.

| Cenário (baseline `d111fd3`) | heroX | `camScrollX` | posição do herói na tela | Herói visível | Mover → direita |
|---|---|---|---|---|---|
| Renata disparada com herói em x=2300 (arena nova 2580–4450) | 2300 | 2577 | **−277 px** | **não** | **0 px (preso)** |
| Zona 1, onda 2 com herói em x=120 (arena nova 440–2090) | 120 | 437 | **−317 px** | **não** | **0 px (preso)** |

Após a correção:

| Cenário (R03-C4) | heroX | `camScrollX` | posição na tela | Visível | Mover → direita |
|---|---|---|---|---|---|
| Renata/João com herói em x=2300 | 2300 | 2180 | 120 px | sim | 2300 → 2605 (+305) |
| Zona 1, onda 2 com herói em x=120 | 120 | 40 | 80 px | sim | 120 → 451 (+331) |

## 2. Causa raiz (comprovada)

`Stage01Scene.setArenaBounds(min, max)` aplicava o novo intervalo **imediatamente** à câmera (`camBounds`) e à colisão do herói (`isFootFootprintBlocked`). Os eventos de trava de arena (João, Renata, onda 2 da Zona 1) chamam `setArenaBounds` com `min` à frente da posição atual do herói quando ele está atrás:

1. A câmera era limitada a `scrollX >= min` → o herói (x < min) ficava fora da janela (screenX negativo).
2. A colisão rejeitava toda posição à esquerda de `min + 12`, **inclusive o passo de volta para dentro** → o herói não saía do lugar mesmo com input válido.
3. Nada reavaliava o estado: softlock permanente (herói invisível e imóvel).

Fatores agravantes encontrados:

- Gatilho da Renata com `(aliveEnemies === 0 || hx >= 3380)` empilhava a onda de João com a da Renata (8 inimigos) — ver `CARLOS_GAMEPLAY_DIAGNOSTIC.md`.
- NPCs sem ciclo de vida: entrada, fala e saída acopladas a timers de cena (não congelavam na pausa) e sem posição de entrada compatível com a janela.

## 3. Correção (invariantes reutilizáveis)

`src/game/systems/ArenaBoundsController.ts` (novo) + integração em `Stage01Scene`/`StageMapSystem`:

| Invariante | Mecanismo |
|---|---|
| Jogador nunca fica permanentemente fora da área visível | A câmera considera o herói primeiro; guarda de viewport (`camera viewport guard`) reposiciona o scroll para conter o herói quando o limite efetivo o excluiria |
| Eventos narrativos não excluem o jogador | **Catraca "jogador primeiro"**: expansão de limites é imediata; restrição só avança conforme o herói entra (folga `ARENA_LEAD_PX = 110`); sem teletransporte |
| Limites de arena não aprisionam | Colisão usa o limite **efetivo**, com tolerância para passos que retornam ao interior |
| NPCs entram em posição compatível | `entrySide` calculado pela janela/herói; entrada caminhando, fora da tela → posição de apresentação, sempre dentro de `[arenaMin+70, arenaMax−70]` |
| Herói mantém controle nos eventos de suporte | Cues de mecânica desacoplados da narrativa; nada trava input |
| Knockback/corrida/pulo/especial não excluem | Colisão no knockback já resolvida por `StageMapSystem`; limite efetivo cobre a trajetória |
| Sem teleporte abrupto, sem colisões desativadas, sem passar gate indevido | Nenhuma dessas técnicas foi usada; gates seguem pelas regras anteriores |

Failsafe de recuperação do herói (`hero recovery`) existe apenas como rede de segurança; nos testes, `offscreenFrames = 0`.

## 4. Evidências

- Matriz 3 heróis × 3 posições (esquerda correndo / centro recuando / direita pulando), 120/120 verificações (`NPC_EVENT_MATRIX.md`, `data/npc_matrix_*.json`): nenhum quadro com herói fora da tela; ciclo completo; recompensa única; ≤1 onda extra; pausa congela o relógio do NPC; herói controlável depois.
- Luciano (`LUCIANO_EVENT_AUDIT.md`): 30/30.
- Regressão R03-C2/C3/R04.04: `REGRESSION_REPORT.md`.
