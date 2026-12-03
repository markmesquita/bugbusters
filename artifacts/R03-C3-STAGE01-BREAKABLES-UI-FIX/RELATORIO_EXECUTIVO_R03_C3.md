# RELATÓRIO EXECUTIVO — R03-C3-STAGE01-BREAKABLES-UI-FIX

**Status:** READY | BUILD_OK | PO_VALIDATION_PENDING

## Escopo

Rodada corretiva curta sobre a baseline R03-C2. Dois defeitos reprovados no playtest:

1. Props marcados como destrutíveis não quebravam.
2. Texto, números e efeitos textuais apareciam espelhados quando o herói virava à esquerda.

Não foram alterados: abertura, menu, título, R04, escala global, level design, progressão, balanceamento de heróis e do boss. Não foi iniciada a Fase 2 e o cenário não foi refeito.

## Resultado

| Correção | Causa raiz | Solução | Validação |
|---|---|---|---|
| Props destrutíveis | Os 6 props `destructible` não tinham `destructibleFrames` (e o hidrante usava frames inexistentes), então o golpe nunca avançava o estado. | Sistema de durabilidade: `maxHp = 3`, estados `INTACT → CRACKED → DAMAGED → DESTROYED`, golpe básico = 1, especial = 99, 1 hit por `swingId`, colisão removida ao destruir, escombros, VFX, SFX e drop. Imunidades documentadas. | S1–S10 PASS nos 3 heróis (`BREAKABLES_AUDIT.md`). |
| Texto espelhado | O texto está pintado nos frames dos atlases e `setFlipX` o espelhava. A label `DEV-01` (Phaser `Text`) nunca foi espelhada. | Atlases `__left` gerados offline: sprite espelhado, retângulos de texto restaurados sem espelhar. Flip do personagem preservado como comportamento. | T1–T6 PASS nos 3 heróis; 0 `Text` espelhado; label com offset constante (`UI_TEXT_ORIENTATION_AUDIT.md`). |
| Regressão | n/a | n/a | Fase 1 concluída (boss derrotado) com os 3 heróis; `typecheck` e `build` OK (`REGRESSION_REPORT.md`). |

## Evidências (`artifacts/R03-C3-STAGE01-BREAKABLES-UI-FIX/`)

- Antes/depois da caixa com os 3 heróis: `evidencias/01_caixa_antes_depois_3_herois.png`; demais props em `evidencias/02_*`.
- Destruição em vídeo: `videos/BREAKABLES_ROBERIO.gif/.mp4`.
- Herói à direita e à esquerda com label: `evidencias/03_*`, `evidencias/04_*`.
- Viradas sem texto espelhado: `videos/TEXT_ORIENTATION_{ROBERIO,CARLOS,MARK}_TURNS.gif`.
- VFX textual legível: `evidencias/05_*`, `evidencias/06_*`, `evidencias/07_*`.
- Gameplay real: `videos/GAMEPLAY_STAGE01_ROBERIO.mp4` (≈61 s).
- Logs: `typecheck.log`, `build.log`.

## Pontos de atenção para o PO

1. **Mark, `<JSON>` aparece como `<JSC`:** o frame original já está cortado na borda do atlas. Não é espelhamento; é defeito de arte anterior, fora do escopo desta rodada.
2. **Carlos, regressão com 1 morte do bot:** em 3 execuções do autoplay, 2 concluíram a fase e 1 morreu na Zona 2. A R03-C2 já registrava Carlos terminando com 11/110. Não houve comparação A/B com o baseline, então vale o PO observar Carlos em playtest humano.
3. **Áudio não verificado:** os SFX novos (`propHit`, `propBreak`) são procedurais e não são audíveis em headless.
4. **Props imunes por design:** jardineiras, banco, lixeira, cones e carros continuam sólidos e indestrutíveis.
5. **Novos assets:** `public/assets/processed/r03_c3/text_safe/*.png` (≈8 MB) carregados no preload.
6. **Errata:** HP do Mark = 125 no código.
7. **Sem commit:** as alterações estão no working tree, sem commit.
