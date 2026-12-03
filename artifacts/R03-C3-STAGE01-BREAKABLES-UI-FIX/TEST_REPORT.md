# TEST_REPORT — R03-C3-STAGE01-BREAKABLES-UI-FIX

Ambiente: Chrome real (CDP) com a Vite local; teclas reais via `Input.dispatchKeyEvent`. Teleporte e `setInspectFreeRoam` foram usados **apenas** para posicionar cenários unitários (S1–S9, T1–T6). Os testes de regressão e S10 usam o fluxo de jogo normal.
Heróis testados: Róberio, Carlos e Mark, em todos os blocos.

## A. Props destrutíveis (`scripts/validate-r03-c3-breakables.mjs`)

| ID | Cenário (ataque de frente, lado oposto, combo, especial, colisão, não destrutíveis) | Róberio | Carlos | Mark |
|---|---|---|---|---|
| S1 | Golpe frontal reduz durabilidade e racha a caixa | PASS | PASS | PASS |
| S2 | Combo completo (3 golpes) destrói a caixa, escombros e drop | PASS | PASS | PASS |
| S3 | Caixa destruída deixa de bloquear o movimento | PASS | PASS | PASS |
| S4a | Caixa intacta bloqueia o herói | PASS | PASS | PASS |
| S4b | Golpes pelo lado oposto destroem a caixa | PASS | PASS | PASS |
| S4c | Herói atravessa a posição da caixa destruída | PASS | PASS | PASS |
| S5 | Especial destrói o palete (um golpe) | PASS | PASS | PASS |
| S6 | Especial destrói a maleta tática (metal) | PASS | PASS | PASS |
| S7 | Hidrante quebra com combo (frame destruído + gêiser) | PASS | PASS | PASS |
| S8 | Jardineira, banco, lixeira e carro seguem íntegros e sólidos | PASS | PASS | PASS |
| S9 | Especial destrói a maleta da arena | PASS | PASS | PASS |
| S10 | Os 6 destrutíveis quebram em gameplay real, `solid: false` ao final | PASS | PASS | PASS |

Erros de console: 0 nos 3 heróis. Evidências: `breakables_results_*.json`, `evidencias/01_*`, `evidencias/02_*`, `videos/BREAKABLES_ROBERIO.gif/.mp4`.

## B. Texto, números e VFX textuais nunca espelhados (`scripts/validate-r03-c3-text-orientation.mjs`)

| ID | Cenário | Róberio | Carlos | Mark |
|---|---|---|---|---|
| T1 | Label `DEV-01` idêntica pixel a pixel (MD5) à direita e à esquerda | PASS | PASS | PASS |
| T1b | Offset X da label em relação ao herói não muda ao virar | PASS | PASS | PASS |
| T1c | Nenhum `Text` espelhado em idle (direita e esquerda) | PASS | PASS | PASS |
| T1d | Esquerda: atlas `__left` sem flipX; direita: atlas original sem flip | PASS | PASS | PASS |
| T2 | Nenhum `Text` espelhado em caminhada, corrida, ataque, especial e viradas | PASS | PASS | PASS |
| T2b | Label não oscila lateralmente (offsets distintos: 0) | PASS | PASS | PASS |
| T2c | Facing coerente em todas as amostras (`leftBad: 0`, `rightBad: 0`) | PASS | PASS | PASS |
| T3 | VFX textual do golpe finalizador (JAVA / glifo / `<JSON>`) nas duas direções | PASS | PASS | PASS |
| T4 | Especial nas duas direções | PASS | PASS | PASS |
| T5 | Pose de vitória nas duas direções | PASS | PASS | PASS |
| T6 | HTTP_400 e REQ_SPAMMER à esquerda usam `__left` | PASS | PASS | PASS |

Erros de console: 0. Números de dano: **não existem no jogo** (nada a testar). Evidências: `text_orientation_results_*.json`, `evidencias/03..07`, `videos/TEXT_ORIENTATION_*_TURNS.gif`.

Ressalva visual: `<JSON>` do Mark aparece como `<JSC` por corte do frame original (defeito de arte pré-existente, ver `UI_TEXT_ORIENTATION_AUDIT.md`). Não é espelhamento.

## C. Regressão (`scripts/validate-r03-c3-regression.mjs`)

Detalhes em `REGRESSION_REPORT.md`.

| Item | Róberio | Carlos | Mark |
|---|---|---|---|
| Fase 1 pelo fluxo normal até `STAGE_COMPLETED` | PASS | PASS (2 de 3 execuções; 1 morte do bot na Zona 2) | PASS |
| Progressão, colisão e boss sem regressão | PASS | PASS | PASS |
| Texto espelhado / violações de facing | 0 / 0 | 0 / 0 | 0 / 0 |
| Erros de console | 0 | 0 | 0 |

## D. Build

| Comando | Resultado | Log |
|---|---|---|
| `pnpm typecheck` | OK (exit 0) | `typecheck.log` |
| `pnpm build` | OK (exit 0) | `build.log` |

## Não testado

- Áudio audível dos novos SFX (`propHit`, `propBreak`): headless não reproduz áudio; o PO precisa ouvir.
- Gamepad físico e dispositivo móvel físico.
- Comparação A/B da taxa de morte do bot de autoplay contra o baseline R03-C2.
