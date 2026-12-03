# NPC_EVENT_MATRIX — câmera/NPC × herói × posição

Fonte: `scripts/validate-r03-c4-npc-matrix.mjs` (teclas reais; instrumentação declarada: `teleportHero` para posicionar e `damageAllEnemies` para limpar zonas/ondas — **sem alterar HP do herói, colisões ou timer**). Dados: `data/npc_matrix_<herói>.json`; vídeos: `videos/matrix_roberio_*.mp4`.

| Herói | Cenário | Verificações | João ENTERING→COMPLETED | Renata ENTERING→COMPLETED | Falas João (plano) | Falas Renata (plano) | Recompensa Renata única (check) | Resultado |
|---|---|---|---|---|---|---|---|---|
| roberio | Herói no extremo esquerdo, correndo (João em x=2440) | 13/13 | 23.9 s | 23.7 s | 2 | 2 | ✔ | OK |
| roberio | Herói no centro, recuando + pausa/retomada no meio da fala | 14/14 | 29.7 s | 24.3 s | 2 | 2 | ✔ | OK |
| roberio | Herói à direita, pulando | 13/13 | 27.3 s | 29.0 s | 2 | 2 | ✔ | OK |
| carlos | Herói no extremo esquerdo, correndo (João em x=2440) | 13/13 | 23.9 s | 23.7 s | 2 | 2 | ✔ | OK |
| carlos | Herói no centro, recuando + pausa/retomada no meio da fala | 14/14 | 29.6 s | 24.3 s | 2 | 2 | ✔ | OK |
| carlos | Herói à direita, pulando | 13/13 | 27.3 s | 29.0 s | 2 | 2 | ✔ | OK |
| mark | Herói no extremo esquerdo, correndo (João em x=2440) | 13/13 | 24.0 s | 23.7 s | 2 | 2 | ✔ | OK |
| mark | Herói no centro, recuando + pausa/retomada no meio da fala | 14/14 | 29.7 s | 24.3 s | 2 | 2 | ✔ | OK |
| mark | Herói à direita, pulando | 13/13 | 27.2 s | 29.0 s | 2 | 2 | ✔ | OK |

**Total: 120/120 verificações OK (3 heróis × 3 cenários).**

## Verificações por execução (comuns)

1. Herói nunca fora da área visível em nenhum quadro amostrado durante João e Renata.
2. Ciclo de estados completo do João e da Renata (`ENTERING > APPROACHING > PRESENTING > ACTIVE > FAREWELL > LEAVING > COMPLETED`).
3. Permanência: João ≥ 25 s e Renata ≥ 20 s **ou** saída antecipada registrada (ver `NPC_LIFECYCLE_SPEC.md` §2.3).
4. Herói sobreviveu ao evento (sem Game Over do harness).
5. Recompensa da Renata (Café Expresso) entregue **uma única vez**.
6. Onda extra do João disparada no máximo 1×; sem inimigos extras fora do planejado.
7. Herói movimenta-se normalmente depois dos eventos (ou a zona já progrediu).
8. Sem erros de console.
9. Cenário "centro/recuando": pausa congela o relógio de apresentação do NPC e a retomada continua dele (sem pular falas).

## Cobertura do pedido do PO

| Item | Coberto |
|---|---|
| Robério, Carlos, Mark | sim (matriz completa) |
| Herói à esquerda / centro / direita | sim |
| Correndo, recuando, pulando | sim |
| Leitura curta/média/longa | tempos unitários em `DIALOGUE_TIMING_SPEC.md` (curta 5 s, média 6 s, longa 9,3–12 s) |
| Recompensas sem duplicação; sem inimigos extras | sim |
| Progressão de zona; pausa/retomada | sim (pausa); reinício e conclusão da fase cobertos por G22 (restart) e pelas sessões de vitória por toque e regressões |
| Knockback | **parcial**: coberto por colisão/knockback do baseline (regressões R03-C2/C3 e dano real nas sessões completas); não há cenário dedicado de knockback na borda da arena. |
