# R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE

A Fase 2 não foi para a `main` e a Fase 3 não começou.

## Parede e janelas

Os módulos agora encostam uns nos outros, por zona: estação, corredor envidraçado e sala de guerra. Cada porta fica num vão e some ao abrir, em vez de trocar por uma folha mais estreita. As janelas soltas da frente da cena saíram. O vidro da parede é um entardecer liso, com persiana e reflexo curto, sem skyline.

## Saída dos NPCs

`eventHorizonX` vale 4760 na Fase 1 e 4140 na Fase 2. João, Renata e Luciano não são arrastados pela câmera além dessa linha. A saída volta pelo corredor. O sprite só é removido depois de deixar a tela. Balões, café e blindado continuam os mesmos.

Robério chegou aos dois chefões.

- Fase 2: João foi até x 3368, passou por entrada, apresentação e saída, e não entrou na arena.
- Fase 1: João foi até x 3240, com despedida visível. Renata foi até x 3542 e saiu. Os dois ficaram fora da arena do Capitão Timeout.
- Luciano, disparado na Fase 1 com o herói já à frente, parou em x 2274. O blindado percorreu a faixa. Ele não foi até x 5050.

`pnpm typecheck` e `pnpm build` passaram.
