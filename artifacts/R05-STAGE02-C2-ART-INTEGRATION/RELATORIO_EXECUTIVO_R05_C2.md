# Relatório executivo — R05-STAGE02-C2-ART-INTEGRATION

Status: **READY** · build **OK** · validação do PO pendente. As folhas oficiais entram no lugar dos substitutos. O mapa, os atributos e as correções de João, Luciano e blindado ficam como estavam.

## Inimigos

Null Pointer sai de `enemy_NullPointer_hound_sheet.png`: 6 idle, 6 walk, 6 run, 6 attack, 4 hurt, 6 death. Vírus de Memória sai de `enemy_memory_virus_sheet.png`: 3 idle e o restante 6/6/6/4/6. O fundo quadriculado virou alfa. O glitch permanece. O pivô fica nos pés, sem esticar. Os nomes seguem o que o jogo já toca (`attack1`, `defeat`). HP, dano e velocidade não mudaram.

## Camadas

O horizonte usa scroll 0,28 e não se repete, porque a arte não tem emenda. Ele aparece nas janelas; o caixilho, as luminárias e os vasos acompanham o mapa em scroll 1 e ficam atrás do herói. Colunas, grades, sofá e os oclusores baixos estão no atlas e fora do caminho, para não tapar o personagem nem criar colisão nova. Piso, paredes e colisões do mapa não foram reconstruídos.

## Validação

`pnpm typecheck` e `pnpm build` ok. A suíte de João, Luciano e blindado passou 10/10, com o blindado na faixa 656. A Fase 1 com o Robério chegou à vitória. A Fase 2 com o Robério fechou em 44,6 s, Golem incluso. Uma tentativa anterior estourou a sprint porque três navegadores rodavam juntos; sozinha, a fase fecha no tempo de antes.

A Fase 3 não foi iniciada. O pacote dela continua em `assets/originals/art-r05-stage03/`.
