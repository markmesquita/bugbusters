# GIT_HYGIENE_REPORT

## 1. Regras seguidas

- Sem reescrita de histórico, sem `reset --hard`, sem `push --force`, sem exclusão de branches, **sem merge em `main`** (depende de autorização expressa do PO).
- Commits com caminhos explícitos (`git add <paths>`), nunca `git add -A` na raiz sem revisão do `git status`.
- Checkpoints recuperáveis por tag antes de cada fase.

## 2. Estado do repositório

| Ref | Hash | Observação |
|---|---|---|
| `main` / `origin/main` | `f50ef2d` | R03-C2 (sem alterações) |
| `r04.04-character-select-and-polish` / `origin/...` | `d111fd3` | base da R03-C4 |
| tag `checkpoint-r03-c3-pre-r04-04` | `1918ca7` | |
| tag `checkpoint-r04-04-pre-r03-c4` | `d111fd3` | |
| `r03-c4-camera-npc-mobile-experience` | ver `BRANCH_INTEGRATION_REPORT.md` | **somente local (não enviada ao `origin`)** |

## 3. Higiene aplicada

| Item | Antes | Depois |
|---|---|---|
| `.gitignore` — `logs` | ignorava qualquer pasta `logs` (inclusive `artifacts/**/logs`) | `/logs/` apenas na raiz; `!artifacts/**/*.log` mantém logs de evidência versionáveis |
| `.gitignore` — Python | sem regra | `__pycache__/`, `*.py[cod]` |
| `.pyc` rastreado | `scripts/__pycache__/process-heroes-r02.cpython-314.pyc` | removido do índice (`git rm --cached`), arquivo local permanece |
| `dist/`, `node_modules/` | já ignorados | inalterado |

## 4. Worktrees

| Caminho | Commit | Estado |
|---|---|---|
| `/Users/markmesquita/Sites/bugbusters` | `r03-c4-...` | integração |
| `/tmp/bb_base` | `1918ca7` (detached) | **não tocado** (contém `regression_results_carlos.json` modificado + 4 screenshots + `node_modules` não versionados); cópia de segurança em `artifacts/.../data/bb_base_preservado/` |
| `/tmp/bb_c4_base` | `d111fd3` (detached) | criado nesta rodada para baseline do diagnóstico de Carlos; é descartável (`git worktree remove /tmp/bb_c4_base`) — não removido automaticamente |

Tentativas de remoção recursiva em `/tmp` foram bloqueadas pela política de segurança do ambiente nas rodadas anteriores; por isso os worktrees em `/tmp` ficam para limpeza manual do PO (`git worktree remove`).

## 5. Tamanho dos artefatos

`artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE` ≈ 400 MB (screenshots PNG em DPR 2 ≈ 195 MB, regressões ≈ 127 MB, vídeos ≈ 76 MB). Rodadas anteriores seguem o mesmo padrão (100–200 MB). **Recomendação ao PO**: antes de enviar ao `origin`, decidir se vídeos/screenshots devem ir para Git LFS ou armazenamento externo; esta rodada não alterou essa política.

## 6. Pendências de governança

- Branch `r03-c4-...` e tags **não foram enviadas** ao `origin`.
- Merge em `main`: aguardando autorização (ver recomendação com hashes em `BRANCH_INTEGRATION_REPORT.md`).
