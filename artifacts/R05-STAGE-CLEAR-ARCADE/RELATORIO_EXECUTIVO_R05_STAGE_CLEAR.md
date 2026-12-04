# R05-STAGE-CLEAR-ARCADE

`StageClearOverlay` substitui o modal de vitória das Fases 1 e 2. O catálogo oficial das seis fases fica em `CAMPAIGN_CLEAR_SLOTS`. A Fase 6 encerra a campanha. As Fases 3 a 6 ainda não têm cena.

A Fase 1 segue para a Fase 2 com herói, nome e pontuação. A Fase 2 volta ao menu sem `beginNewRun` e sem abrir a Fase 3. A contagem de 10 s começa depois da apresentação, congela em retrato e com a aplicação oculta, e a transição ocorre uma vez.

## Validação

- `scripts/validate-r05-stage-clear.mjs`: 12/12. Toque, segundo toque, Enter, gamepad residual, sessão da Fase 1 para a Fase 2, pausa em retrato, pausa oculta, avanço automático e campanha preservada.
- `scripts/validate-r05-stage-clear-pad.mjs`: o botão A do gamepad conclui a Fase 2. Em 844×390 o alvo mede 48 px CSS.
- `pnpm typecheck` e `pnpm build` concluíram sem erro.

Combate, mapas, personagens e atributos não foram alterados.
