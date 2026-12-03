# BRANCH_INTEGRATION_REPORT — onde cada rodada vive e como integrar

## 1. Mapa de rodadas → commits (histórico **linear**, sem divergência)

```
083f9d9  initial structure
a4b943f  R03-C1-STAGE01-SCALE-PHYSICS
f50ef2d  R03-C2-STAGE01-LEVEL-DESIGN (+ R04-ARCADE-EXPERIENCE / R04.03)   ← main = origin/main
1918ca7  checkpoint R03-C3 (destrutíveis + TextSafeFacing)                [tag checkpoint-r03-c3-pre-r04-04]
1359ca0  R03-C3 UI fix / index.html + artefatos R03-C3 e primeira parte R04.04
d111fd3  R04.04-CHARACTER-SELECT-AND-POLISH                               [tag checkpoint-r04-04-pre-r03-c4] ← origin/r04.04-character-select-and-polish
1769125  chore(git): higiene (.gitignore)
a9fd2cb  R03-C4: ArenaBoundsController + NPC lifecycle + dialogueTimingConfig
8ce4173  R03-C4: camada mobile (toque/joystick/D-pad, layout compacto)
2d7bbe6  R03-C4: hit-test de modais com câmera rolada, refresh de escala, validador de gameplay mobile
8d2d330  R03-C4: matriz câmera/NPC (3 heróis), Luciano, tempo de diálogo
c1141ea  R03-C4: diagnóstico de Carlos (telemetria de dano)
515f484  R03-C4: validação final mobile, sessões de toque, performance, áudio, regressões
(+ commit final de documentação/artefatos desta rodada — hash informado no relatório do chat)
```

| Rodada | Onde está | Em `main`? |
|---|---|---|
| R03-C2 (level design) | `f50ef2d` | **sim** |
| R04.03 / R04-ARCADE-EXPERIENCE | `f50ef2d` (57 arquivos em `artifacts/R04-ARCADE-EXPERIENCE`, `src/game/ui/arcade`) | **sim** |
| R03-C3 (destrutíveis, TextSafeFacing, UI fix) | `1918ca7`, `1359ca0` | **não** |
| R04.04 (identificação + Character Select) | `1359ca0`, `d111fd3` (também `origin/r04.04-...`) | **não** |
| R03-C4 (esta rodada) | `1769125 … 515f484` + commit final, branch `r03-c4-camera-npc-mobile-experience` (**somente local**) | **não** |

Branches locais/remotas existentes: `main`, `r04.04-character-select-and-polish`, `r03-c4-camera-npc-mobile-experience`; remotas `origin/main`, `origin/r04.04-character-select-and-polish`. Nenhuma branch foi apagada; não há branch com trabalho exclusivo fora desta cadeia (único conteúdo fora de Git: saídas de teste em `/tmp/bb_base`, preservadas por cópia).

## 2. Verificações de integração

- `main` (`f50ef2d`) **é ancestral** de `r03-c4-camera-npc-mobile-experience` (`git merge-base` = `f50ef2d`; 10 commits à frente antes dos commits de documentação).
- Portanto o merge é **fast-forward** (sem conflito, sem commit de merge). `git diff --stat main..HEAD`: 1049 arquivos (55.249 inserções) — dominado por `artifacts/` e `public/assets/`; código/docs/scripts: 57 arquivos, +8.185/−573.
- `pnpm typecheck` e `pnpm build` passam no HEAD (`typecheck.log`, `build.log`).
- Regressões R03-C2, R03-C3, R04.03 (arcade), R04.04 passaram no HEAD (`REGRESSION_REPORT.md`), com a ressalva documentada do teste L03 intermitente (passou na reexecução isolada).

## 3. Recomendação (SEM executar — depende de autorização expressa do PO)

1. **Validar no aparelho** (`MOBILE_PLAYTEST_GUIDE.md`) e aprovar/ajustar as decisões pendentes (saída antecipada dos NPCs; falas sugeridas do Luciano; balanceamento do chefe).
2. Após o "de acordo" do PO, integrar **em uma única operação fast-forward** da cadeia inteira:
   ```bash
   git switch main
   git merge --ff-only r03-c4-camera-npc-mobile-experience
   git push origin main   # somente com autorização; sem --force
   ```
   Isso leva R03-C3 + R04.04 + R03-C4 juntas (as três dependem uma da outra: a R03-C4 usa `TextSafeFacing`, a identificação DOM e o Character Select R04.04). **Não** cherry-pickar rodadas isoladas.
3. Antes do `push`, decidir sobre o peso dos artefatos (≈ 400 MB só da R03-C4; ver `GIT_HYGIENE_REPORT.md` §5).
4. Rollback sem reescrita de histórico: antes do merge nada muda em `main`; depois do merge usar `git revert` do intervalo `f50ef2d..<HEAD>` (nunca `reset --hard`/force push em `main`). As tags `checkpoint-*` documentam os pontos anteriores.
5. Opcional: tag `r03-c4-ready` no commit final após aprovação.
