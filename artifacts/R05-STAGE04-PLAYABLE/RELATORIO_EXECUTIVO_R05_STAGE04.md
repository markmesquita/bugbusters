# R05-STAGE04-PLAYABLE

A Fase 4, Data Center & Infraestrutura da PRODEB, está jogável na branch `r05-stage04-playable`. Não houve merge na `main` e as Fases 5 e 6 não foram iniciadas.

## O que entrou

- Corredor Frio, Sala dos Geradores e Subestação Principal em um mapa contínuo de 6400×720.
- Drones Erro 500 e Trojan na Zona 1; racks e caixas de homologação destrutíveis.
- Zé da Infra trava a **RDM** com barreira elétrica. A caixa de homologação destrói o bloqueio, sincronizando collider, hazard e VFX.
- Luciano entra a pé, libera o **blindado PLAC** na faixa de serviço da Zona 2 e sai antes da arena.
- Mecha-Mainframe Sobrecarregado usa a folha oficial, com antecipação e janela de dano nos feixes elétricos.
- Stage Clear da Fase 3 abre a Fase 4 com herói, nome e pontuação. O fim da Fase 4 volta ao menu porque a Fase 5 não tem cena.
- `?devStage=4` entra direto e não cria linha no menu.

## O que ficou de fora de propósito

- `stage04_reference_panorama.png` permanece só como referência.
- A folha `enemies_group2` não substitui Drone/Trojan oficiais.
- Atributos dos heróis, engine de combate/HUD/input e fases anteriores não foram reabertos.
- Áudio definitivo, multiplayer e ranking continuam fora de escopo.

## Validação

- Robério, Carlos e Mark concluíram a Fase 4 no autoplay (`TEST_RESULTS.json`, `pass: true`).
- Barreira RDM liberada, NPCs observados até x≈3523 (antes da arena), blindado acionado.
- Transição Fase 3 → Fase 4 preserva o herói. Stage Clear da Fase 4 não declara final de campanha e devolve ao menu.
- Smoke das Fases 2 e 3, multitouch emulado e liberação de comandos: ok.
- `pnpm typecheck` e `pnpm build`: ok (`logs/`).

## Pendências preservadas

Validação humana do PO, áudio definitivo, validação em aparelho móvel físico e a dívida visual da Fase 2. A homologação humana desta rodada permanece pendente.
