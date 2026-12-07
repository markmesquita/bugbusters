# R05-STAGE06-FINALE

A Fase 6, A Alavanca do Deploy & O Crédito na Conta, encerra a campanha principal na branch `r05-stage06-finale`.

## O que entrou

- Três zonas em mapa modular `6400×720`: Acesso à Alavanca, Último Bloqueio da RDM e Batalha Final.
- Hordas de elite (Drone 500 / Trojan), Zé da Infra, liberação sincronizada da RDM e Apocalipse Zero-Day.
- Sequência de encerramento: estabilização → RDM atendida → Alavanca Vermelha → deploy → Moeda Alada → crédito → resultado → créditos → menu.
- Finale pulável sem perder a persistência local (`bugbusters.campaignCompletion.v1`).
- Stage Clear da Fase 5 abre a Fase 6. A Fase 6 é `finale: true`.

## Validação

- `pnpm typecheck` / `pnpm build`: OK.
- Autoplay dos três heróis, F5→F6, campanha 1→6, finale completa, skip e reinício com vitória preservada: **23/23** em `TEST_RESULTS.json`.

## Limitações (R08)

- Celular do cliente ausente: painel abstrato + Moeda Alada oficial.
- Estados da alavanca derivados de um recorte candidato.
- Parallax e props reutilizam arte parcial do pacote stage06 / fases anteriores.
