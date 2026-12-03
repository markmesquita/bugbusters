# Relatório executivo — R05-STAGE02-PLAYABLE

Status: **PARTIAL** · build **OK** · validação do PO pendente. A Fase 2 está jogável do início ao fim. Duas folhas nomeadas de inimigo não existem no repositório; o jogo usa folhas oficiais já existentes, sem redesenho.

## O que entrou

A Sala de Justiça é um mapa contínuo de 6400×720, em três zonas: estações de trabalho, corredor dos quadros ágeis e sala de guerra. O panorama não é o cenário. A escala de referência continua Robério = 172 px = 1 U. O balanceamento dos heróis não mudou.

A cena reusa combate, movimento, colisão, Y-sort, limites de arena, câmera, João, destrutíveis, HUD, pausa, Game Over e os controles de teclado, toque e gamepad. As fases 3 a 6 têm um slot de configuração e nenhuma cena.

No Stage Clear da Fase 1, Enter abre a Fase 2 e leva o herói, o nome e a pontuação. Uma partida nova volta à Fase 1 com pontuação zerada. Para playtest, `?devStage=2` (tecla `2` no menu, ou `autostart=1`) entra na Fase 2 sem linha nova no menu.

O Golem do Escopo Inchado soca, bate no chão (o salto sai do círculo) e arremessa requisitos não planejados. Teclados e notebooks coletados viram um arremesso no golpe seguinte. Não alteram os atributos do herói.

## Assets

O pipeline `scripts/process-assets-r05-stage02.py` recorta, limpa o alfa e corrige, só na arte processada: `ENCORER` → `ERRO`, `Desenvollimento` → `DESENVOLVIMENTO`, `Infraestruura` → `INFRAESTRUTURA`, `PHASE 2` → `FASE 2`. Os originais ficam intactos. Placas com texto não são espelhadas.

Faltam, e o jogo segue sem elas:

- `enemy_NullPointer_hound_sheet.png` (catálogo). No lugar, `enemy_digital_serpent_sheet.png`.
- Folha nomeada de Vírus de Memória. No lugar, `enemy_digital_specter_sheet.png`.

O Golem usa `boss_02_golem_escopo_sheet.png`. Detalhe em `MISSING_ASSETS.json`.

## Validação

Chrome headless, entrada real, sem teleporte e sem dano forçado.

| Prova | Resultado |
|---|---|
| `pnpm typecheck` e `pnpm build` | OK |
| Fase 2 com Robério, Carlos e Mark | Vitória, Golem derrotado, João, texto, destrutível, arma e câmera |
| Fase 1 → Fase 2 | Robério, nome PLAC, 10590 pontos nos dois lados |
| Multitouch 844×390 | Andar e atacar juntos; nada preso ao soltar |
| Regressão da Fase 1 (S8) | Três heróis com vitória. Robério na 2ª tentativa |

As partidas automáticas da Fase 2 fecharam em cerca de 45–47 s. A sprint da fase é 3:30, que é a duração-alvo humana do GDD. O robô corre e acerta sem ler os avisos.

## Fora desta rodada

A Fase 3 não foi implementada. Não houve merge na `main`. Screenshots e previews não entram no Git; o hash está em `EVIDENCE_MANIFEST.json`.
