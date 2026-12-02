# RELATORIO_EXECUTIVO_R04 — `R04.03-V3-ARCADE-EXPERIENCE`

**Retorno:** `BUGBUSTERS|R04.03-V3-ARCADE-EXPERIENCE|READY|BUILD_OK|PO_VALIDATION_PENDING`

## 1. O que foi entregue (direto no jogo Phaser, sem protótipo HTML)

1. **Abertura institucional** CSOL-4 → PLAC → "Design by Mark Mesquita" → PRODEB, 4 × ~3000 ms (medido 2997–3140 ms por slot, 12,1 s no total), fundo preto, logotipos oficiais íntegros sobre placa de contraste, efeitos distintos por slot (materialização digital, formação por pixels, revelação dourada, fade + luz) e SFX originais. **Skip** por teclado, mouse, toque e gamepad leva à Title sem iniciar partida, sem timers residuais e sem transição dupla.
2. **Title Screen** com a arte oficial `splash` (composição única), PRESS START pulsante, brasas, brilho localizado, zoom cinematográfico leve, scanlines opcionais e SFX.
3. **Menu V3** com logotipo BUGBUSTERS e subtítulo, **3 heróis em IDLE real do atlas** (Róberio central e maior), fundo do PO e menu vertical: Iniciar Partida, Jogar Fase 1 (rápido — preservado), Multiplayer, Ranking, Opções, Créditos, Voltar ao Título. Sem "Sair". Entradas escalonadas, selecionado com contorno dourado, pulso, seta, deslocamento e brilho periódico (distinguível mesmo sem animação).
4. **Identificação do jogador** com `<input>` real (não captura WASD/Espaço/Enter durante a digitação), integrada ao `SessionStateSystem` existente, encaminhando ao **CharacterSelect existente**.
5. **Opções persistentes** (volume geral/música/efeitos, mudo, tela cheia, CRT, movimento reduzido — respeita `prefers-reduced-motion` —, ver controles, repetir abertura), **Créditos** com o texto oficial e marcas oficiais, **Multiplayer/Ranking** com "AINDA NÃO IMPLEMENTADO" (sem dados falsos).
6. **Áudio**: efeitos e música provisória sintetizados via Web Audio (nenhum arquivo, nenhuma música comercial), respeitando autoplay.

## 2. Resultados de verificação

| Item | Resultado |
|---|---|
| `pnpm typecheck` | OK (`typecheck_final.log`) |
| `pnpm build` | OK (`build_final.log`) |
| Suíte E2E em Chrome real (CDP, build de produção) | **35/35** (`test_results.json`, `TEST_REPORT.md`) |
| Regressão da Fase 1 com Róberio, Carlos e Mark pelo novo fluxo | 3/3 vitórias na 1ª tentativa (`REGRESSION_REPORT.md`) |
| Vazamento (10 ciclos Title→Menu→Identificação→CharacterSelect→Menu→Title) | filhos 34→34, tweens 5→5, listeners 134→134, nós DOM 93→93 |
| Console | sem erros, exceções ou requisições falhas |

Evidências: `screenshots/` (4 aberturas, Title, menu, submenus, identificação, CharacterSelect, Fase 1, mobile, 1920×1080, movimento reduzido), `VIDEO_INICIALIZACAO_ATE_GAMEPLAY.mp4` (66 s contínuos: boot → gameplay), `MENU_ANIMACOES.mp4/.gif`, `REGRESSAO_FASE1_ROBERIO.mp4`. Sem mockups: todas as imagens são capturas do jogo em execução.

## 3. Defeitos encontrados na validação e corrigidos

Placa PLAC vazia (leitura de alfa), duração de slot inflada sob carga (agora relógio de parede), campo de nome sem foco ao abrir, menu reabrindo no último item após voltar da Title, 404 de favicon. Detalhes em `TEST_REPORT.md`.

## 4. Pontos de atenção para a validação do PO

- **Áudio não foi ouvido** (headless sem saída de áudio): avaliar timbres/volumes; a música é **provisória** e não define identidade musical.
- **Gamepad e dispositivo móvel foram simulados** (gamepad virtual via `navigator.getGamepads`, emulação de viewport/toque 844×390). Recomenda-se um teste manual em hardware real.
- **Tela cheia**: acionamento sem erro, efeito visual não observável em headless.
- **Logo PLAC**: o arquivo oficial entregue tem 200×130 px e já vem cortado na borda direita ("FATe"); foi usado sem retoque (não redesenhar logos). Uma versão de maior resolução melhoraria a nitidez da abertura.
- O regressor da Fase 1 é um bot não determinístico: 3 execuções anteriores falharam (estagnação/morte do bot; a linha de base R03-C2 já terminava Carlos com 11 HP). O runner agora faz até 3 tentativas por herói e registra todas.
- Scripts E2E da R03-C2 (`validate-r03-c2-*`, `inspect-r03-c2-zones`) assumem o menu antigo e **não foram migrados** (substituídos por `validate-r04-arcade.mjs --regression`).

## 5. Limites respeitados

Fase 2, level design, balanceamento, HUD, CharacterSelect (apenas guardas mínimas de entrada/transição) e Attract Mode **não** foram tocados. Marcas conforme o GDD (PRODEB = instituição, CSOL-4 = Coordenação de Soluções 4, PLAC = sistema, BUGBUSTERS = jogo); sem "BUGBUSTERS STUDIOS"; autor inalterado.

- **Errata (sem alterar nada):** HP do Mark é **125** no código e na R03; os documentos da R03-C2 citam "120" (erro de transcrição). Registrada em `REGRESSION_REPORT.md`, `docs/DECISIONS.md` (ADR-016) e `docs/HANDOFF.md`.
- **Zip da R03-C1:** `artifacts/R03-C1-STAGE01-SCALE-PHYSICS_100mb.zip` aparece como exclusão **preparada (staged), não commitada**; o arquivo (80,9 MB) está **preservado no commit `a4b943f`, já em `origin/main`** (verificado com `git cat-file`). A exclusão definitiva não foi efetivada nem commitada por esta rodada.
- `splash.webp` não existe no repositório; a Title usa `splash.png` oficial.

## 6. Como reproduzir

```bash
pnpm install && pnpm build
node scripts/validate-r04-arcade.mjs                  # S0–S7 (≈5 min)
node scripts/validate-r04-arcade.mjs --only=S8 --hero=roberio   # regressão por herói (≈1 min cada)
```
Documentação canônica atualizada: `docs/GDD.md`, `HANDOFF.md`, `ARCHITECTURE.md`, `DECISIONS.md` (ADR-013..016), `ROADMAP.md`, `ASSET_CATALOG.md`.
