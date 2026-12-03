# Relatório executivo — R05-STAGE02-C1-NPC-GAMEPLAY

Status: **READY** · build **OK** · validação do PO pendente. A progressão não espera a despedida do João. O Luciano só entra com função. O blindado anda na rua.

## João

`markGameplayClear` separa o fim do combate da despedida. `getState('joao') === 'COMPLETED'` deixou de ser condição de progressão. A Renata só nasce depois da onda do João, sem o atalho de coordenada. Andar para além do sprite no meio da luta não encerra o evento.

Na prova, as duas fases liberaram com o João ainda em `ACTIVE`: Fase 2 em `ZONE2_CLEARED`, Fase 1 em `ZONE2_RENATA_SUPPORT`.

## Luciano

O Rádio RDM continua manual. A emergência é provisória, em `lucianoSupportConfig.ts`: HP ≤ 25%, pelo menos 3 inimigos a até 320 px, condição estável por 3 s, uma vez por fase, nunca em chefão e nunca sem faixa de veículos. Rádio e emergência compartilham o mesmo uso. Não duplicam suporte, blindado nem recompensa. Os números aguardam o PO e não mudam atributos de herói.

A política passou no gancho ao vivo (7/7). A Fase 2 não declara percurso, então o Luciano não aparece lá.

## Blindado

A faixa é `layers.vehiclePaths` do mapa, rodas em `laneY` 656 e o Luciano a pé em `sidewalkY` 498. Portões fechados e sólidos altos cortam o trecho. Na partida, o sprite nasceu nessa faixa com o herói em y=511.

## Assets

Null Pointer, Vírus de Memória e parallax complementar continuam fora do mapa jogável. O mapa da Fase 2 lista os slots em `pendingArt`. Um pacote complementar apareceu em `assets/originals/` durante a rodada. O próprio texto pede validação visual antes de trocar os atlas provisórios e manda não reconstruir o mapa. Não foi processado nem publicado. A Fase 3 não foi iniciada.

## Validação

Chrome headless, entrada real. `pnpm typecheck` e `pnpm build` ok (`dist/assets/index-lt1xlThy.js`).

| Prova | Resultado |
|---|---|
| Suíte C1 (política, João nas duas fases, faixa do blindado) | 10/10 |
| Fase 1, três heróis (S8, até 3 tentativas) | Robério 1, Carlos 3, Mark 1 |
| Fase 2, três heróis | Robério 1, Mark 1, Carlos 3 (duas mortes no Golem, vitória com 20 HP) |

O autoplay da Fase 2 fecha em cerca de 45–49 s. A sprint humana continua 3:30.
