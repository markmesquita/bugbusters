# RELATÓRIO EXECUTIVO — R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE

**Status:** `PARTIAL` · `BUILD_OK` · `PO_VALIDATION_PENDING` · `MOBILE_DEVICE_VALIDATION_PENDING`
**Branch:** `r03-c4-camera-npc-mobile-experience` (somente local; **sem merge em `main`**, sem push, sem force). Base: `d111fd3` (R04.04).

## 1. O que o PO pediu e o que foi entregue

| Frente | Resultado |
|---|---|
| **A — Softlock da câmera** | **Reproduzido e corrigido na raiz.** `setArenaBounds` aplicava limites novos de uma vez; com o herói atrás do limite esquerdo ele ficava fora da tela (screenX −277/−317) e a colisão impedia até o passo de volta. Agora `ArenaBoundsController` aplica a invariante "jogador primeiro" (catraca, sem teletransporte). Matriz 3 heróis × 3 posições: 120/120. → `CAMERA_SOFTLOCK_ROOT_CAUSE.md` |
| **B — Diálogos e NPCs** | Ciclo de vida reutilizável (ENTERING → … → COMPLETED), tempos de leitura centralizados (5 s mín., 12 car/s, +1 s, 12 s máx.), permanências mínimas (Renata 20 s, João 25 s, Luciano 20 s, ≥ 5 s após a última fala), animações oficiais, recompensa única da Renata, mecânicas desacopladas da narrativa, cadeia do Luciano completa (30/30). Todas as falas existentes preservadas; falas novas **sugeridas e desativadas**. → `NPC_LIFECYCLE_SPEC.md`, `DIALOGUE_TIMING_SPEC.md`, `LUCIANO_EVENT_AUDIT.md`, `NPC_EVENT_MATRIX.md` |
| **C — Mobile** | Mesma engine, controles por toque (joystick 8 direções ou D-pad, ATAQUE/PULO/ESPECIAL/CORRER/PAUSA, multitouch por ponteiro), retrato pausa com "gire o dispositivo", todas as telas jogáveis sem teclado, Opções › CONTROLES TOUCH persistentes, Character Select com alvos de toque (desktop intacto). UI 211/211; gameplay por toque 100% nos 7 viewports; 3 partidas completas por toque até a vitória. → `MOBILE_*.md`, `TOUCH_CONTROL_SPEC.md` |
| **Carlos (0/14)** | **Causa raiz achada:** o gatilho da Renata (`hx ≥ 3380`) empilhava a onda dela sobre a do João (8 inimigos) — defeito real de gameplay/evento, já presente no checkpoint R03-C3. Baseline 0/3 → corrigido **4/7** (3 vitórias no diagnóstico + 1 na regressão oficial). Mortes restantes ocorrem no chefe; **balanceamento não provado e nenhum atributo foi alterado**. → `CARLOS_GAMEPLAY_DIAGNOSTIC.md` |
| **Git** | Auditoria, `.gitignore` corrigido (pasta `logs` de evidência), `.pyc` fora do índice, checkpoints por tag, nada reescrito. Recomendação de merge fast-forward com hashes. → `GIT_HYGIENE_REPORT.md`, `BRANCH_INTEGRATION_REPORT.md`, `BASELINE_INTEGRITY.md` |

## 2. Defeitos reais encontrados além do relato

1. Após girar o aparelho o canvas ficava com o tamanho da orientação anterior (ScaleManager do Phaser) → `scheduleScaleRefresh`.
2. Botões de pausa/Game Over/HUD não respondiam ou deslocavam com a câmera rolada (hit-test de filhos de container) → `setScrollFactor(0)`.
3. Botões dos modais em celular tinham ≈ 19 px CSS → ≥ 48 px.
4. Empilhamento de ondas João + Renata (causa do 0/14 de Carlos).
5. Harness R03-C2 obsoleta (corrigida sem alterar asserções).

## 3. Números-chave

120/120 matriz câmera/NPC · 30/30 Luciano · 18/18 tempos · 211/211 UI mobile · 75+50+50 gameplay mobile · 3/3 partidas por toque · 60 FPS (Chrome) / 56,8 (CPU 4×) / 41,3 (CPU 6×) · `pnpm typecheck` e `pnpm build` OK · regressões R03-C2/C3/R04.03: 100%; R04.04: 77/78 (falha única intermitente de medição, aprovada ao repetir).

## 4. Decisões que dependem do PO

1. **Saída antecipada dos NPCs** (dispensa a permanência mínima se a área foi limpa/herói passou do NPC): manter ou exigir permanência estrita? (`NPC_LIFECYCLE_SPEC.md` §2.3)
2. **Falas sugeridas do Luciano** (2): aprovar para ativar? (`LUCIANO_EVENT_AUDIT.md` §4)
3. **Luciano pode ocorrer com Renata ainda ativa**; exigir sequência estrita?
4. **Chefe vs. Carlos** (3 das 7 derrotas): abrir tarefa de balanceamento só se o teste manual confirmar.
5. **Alvos < 44 px em celular**: Opções (23–26 px) e menu principal (37–43 px) — paginar/redesenhar na R04.05?
6. **Merge em `main`** (fast-forward da cadeia R03-C3 + R04.04 + R03-C4) e **peso dos artefatos** (≈ 400 MB; LFS?).

## 5. Limitações declaradas

- Tudo em **emulação de Chrome**; Safari iOS e hardware real não testados. Áudio não é audível em headless; apenas revisão de código + instruções ao PO.
- Desempenho: proxy de CPU, não aparelho.
- `/tmp/bb_base` e `/tmp/bb_c4_base` (worktrees) ficam para limpeza manual do PO.
- Fase 1 **não** declarada homologada (depende da validação do PO).

## 6. Como validar (PO)

1. `pnpm dev:lan` e abrir `http://<IP>:5173/` no celular (`MOBILE_PLAYTEST_GUIDE.md`).
2. Assistir `videos/baseline_renata_entrada_heroi_extremo_esquerdo.mp4` × `videos/fixed_…mp4`.
3. Jogar Fase 1 com Carlos, João/Renata com o herói na borda esquerda, Luciano (quebrar a caixa do Rádio RDM).

## 7. Estado Git

Ver `BRANCH_INTEGRATION_REPORT.md` (hashes). Árvore de trabalho limpa após o commit final desta rodada.

`BUGBUSTERS|R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE|PARTIAL|BUILD_OK|PO_VALIDATION_PENDING|MOBILE_DEVICE_VALIDATION_PENDING`
