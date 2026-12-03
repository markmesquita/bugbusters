# BASELINE_INTEGRITY — o ponto de partida da R03-C4 é confiável?

## 1. Identificação

| Item | Valor |
|---|---|
| Baseline desta rodada | `d111fd3` (R04.04) = tag `checkpoint-r04-04-pre-r03-c4` |
| Branch de origem | `r04.04-character-select-and-polish` (local e `origin`) |
| `main` | `f50ef2d` (R03-C2) — **não contém** R03-C3, R04.03/R04, R04.04 |
| Branch desta rodada | `r03-c4-camera-npc-mobile-experience` |

## 2. Verificações do baseline (antes de qualquer mudança da R03-C4)

- `pnpm typecheck` → exit 0 (`logs/typecheck_baseline.log`).
- `pnpm build` → exit 0, 47 módulos, bundle 1.699,98 kB / 401 kB gzip (`logs/build_baseline.log`).
- Regressões do baseline: relatório da R04.04 (`artifacts/R04.04-.../REGRESSION_REPORT.md`) e Carlos 0/14 sem concluir (diagnosticado nesta rodada; reproduzido no baseline 0/3 com o mesmo script — ver `CARLOS_GAMEPLAY_DIAGNOSTIC.md`).

## 3. Problemas de integridade encontrados

| # | Achado | Tratamento |
|---|---|---|
| 1 | `main` (`083f9d9 → a4b943f → f50ef2d`) não recebeu as rodadas posteriores; R03-C3, R04.03/R04 e R04.04 vivem só na cadeia linear `1918ca7 → 1359ca0 → d111fd3` (branch `r04.04-...`) | Documentado em `BRANCH_INTEGRATION_REPORT.md`; sem merge em `main` |
| 2 | Entre as rodadas o histórico depende de checkpoints; o ponto de partida precisava ser recuperável | Checkpoints recuperáveis: tags `checkpoint-r03-c3-pre-r04-04` (`1918ca7`) e `checkpoint-r04-04-pre-r03-c4` (`d111fd3`) |
| 3 | `.gitignore` ignorava a pasta `logs` em qualquer nível (inclusive `artifacts/**/logs`) e não ignorava caches Python | Corrigido (`/logs/` somente na raiz; `__pycache__/`, `*.py[cod]`; `!artifacts/**/*.log`) |
| 4 | `scripts/__pycache__/process-heroes-r02.cpython-314.pyc` rastreado | Removido do índice (`git rm --cached`; arquivo local mantido); histórico não reescrito |
| 5 | Worktree `/tmp/bb_base` (`1918ca7`) com saídas de teste não commitadas (`regression_results_carlos.json` modificado + 4 screenshots + `node_modules`) | **Não alterado/removido**; resultados preservados por cópia em `data/bb_base_preservado/` |
| 6 | A falha de Carlos (0/14) já existia no checkpoint R03-C3 (reexecução em `/tmp/bb_base` → Game Over em Zona 2) | Causa raiz em `CARLOS_GAMEPLAY_DIAGNOSTIC.md` (gatilho da Renata empilhando ondas) |
| 7 | Harness antigo `validate-r03-c2-regressions.mjs` não iniciava mais a fase (esperava "Enter até iniciar"; o fluxo R04.04 passou a ter menu/identificação) | Corrigido para iniciar `Stage01Scene` diretamente (atalho de teste declarado) |
| 8 | `loadavg` do host chegou a 130 durante a rodada (timeout de `TitleScene` numa tentativa) | Registrado; tentativa repetida passou (`TEST_RELIABILITY_REPORT.md`) |

## 4. Conclusão

O baseline compila e passa typecheck, mas **não era o "estado final aprovado" do jogo**: carregava o defeito de softlock/empilhamento de ondas. A rodada partiu de checkpoints rastreáveis e recuperáveis; nenhum trabalho foi perdido nem reescrito.
