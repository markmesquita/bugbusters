# BUGBUSTERS — Handoff Técnico (`R01` ➔ `R02` ➔ `R02-CORRECTION` ➔ `R03-STAGE01-PLAYABLE`)

## 1. Status Atual do Projeto
- **Rodada 01 (`R01`):** Concluída (Fundação Phaser 3 + TypeScript + Vite + InputAdapter + GDD + Preservação de originais).
- **Rodada 02 (`R02`):** Concluída (Pipeline de extração RGBA e atlas JSON dos 3 heróis).
- **Rodada `R02-CORRECTION`:** Concluída (Decomposição modular inicial da Fase 1, remoção de placeholders geométricos e colisão nos pés).
- **Rodada `R03-STAGE01-PLAYABLE`:** **CONCLUÍDA (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING`)**
  - Auditoria e processamento não destrutivo dos **43 novos arquivos PNG** de `assets/originals/art-r03/` via `scripts/process-assets-r03.py`.
  - Novos atlas RGBA de **52 frames** para cada um dos 3 heróis (`hero_{roberio,carlos,mark}_r03_atlas`), com remoção seletiva do halo verde de borda em Róberio preservando o emblema amarelo Java.
  - Novos atlas RGBA de **48 frames** para os NPCs (`npc_{renata,joao,luciano}_atlas`), inimigos da Fase 1 (`enemy_{green_beetle,http_400,purple_goblin}_atlas`) e chefão **Capitão Timeout** (`boss_capitao_timeout_atlas`), além dos atlas de hidrante animado (`26f`), portões/cancelas (`17f`), props urbanos R03 (`64f`), itens coletáveis (`27f`), VFX (`32f`) e blindado PLAC (`7f`).
  - Implementação completa da Fase 1 jogável do início ao fim: 3 zonas (*Calçadão*, *Estacionamento*, *Portaria Principal*), máquina de progressão de 15 estados, sistema de combate 2.5D com janelas ativas e `swingId`, eventos obrigatórios de **João**, **Renata** e **Luciano (RDM)**, confronto e derrota do **Capitão Timeout** (com congelamento funcional do relógio da Sprint), HUD arcade completo e modais de Pausa, Vitória e Game Over com reinício limpo.

---

## 2. Como Executar e Validar

```bash
# Instalar dependências
pnpm install

# Checagem estática de tipos TypeScript
pnpm typecheck

# Build de produção
pnpm build

# Servidor de desenvolvimento (http://127.0.0.1:5173/)
pnpm dev
```

### Controles e Atalhos em `Stage01Scene`
- **Movimentação 2.5D:** `WASD` ou `Setas`
- **Corrida Independente:** Segurar `SHIFT` / `C`, duplo toque rápido `◀/▶` (`<=260ms`) ou botão `CORRER` no touch
- **Salto (`Z`):** `ESPAÇO` ou `K`
- **Combo de Ataque:** `J` ou `Z` (`ATTACK_1 ➔ ATTACK_2 ➔ ATTACK_3` / `JUMP_ATTACK`)
- **Golpe Especial:** `L` ou `X` (*Stack Overflow*, *Hotfix Relâmpago* ou *Onda Sonora Bass*)
- **Troca Rápida de Herói:** `1` (Róberio), `2` (Carlos), `3` (Mark)
- **Pausa / Menu:** `ESC`
- **Modos de Depuração (Desativados por padrão):**
  - `F3`: Overlay de colisões 2.5D (faixas caminháveis em verde, colisores arquitetônicos em vermelho, portões dinâmicos em magenta/ciano, footprints em laranja, hurtboxes em amarelo e hitboxes ativas em vermelho vivo).
  - `TAB`: Inspetor Técnico dos 52 frames RGBA dos heróis.

---

## 3. Evidências e Documentação da Rodada (`artifacts/R03-STAGE01-PLAYABLE/`)

- `RELATORIO_EXECUTIVO_R03.md`: Resumo executivo e instruções ao PO.
- `ASSET_AUDIT.md` e `ASSET_MANIFEST.json`: Auditoria completa dos 43 PNGs, tratamento de canal alfa/halo e registro de assets rejeitados/filtrados.
- `ANIMATION_MATRIX.md`: Matriz de animações homologadas (heróis, NPCs, inimigos, Capitão Timeout, hidrantes, itens e blindado PLAC).
- `STAGE01_LEVEL_DESIGN.md` e `COLLISION_MAP.md`: Arquitetura das 10 camadas modulares, 3 zonas, portões dinâmicos e footprints.
- `TEST_REPORT.md`, `typecheck.log` e `build.log`: Relatório de testes E2E em navegador real.
- `screenshots/` e `gifs/`: Screenshots reais das 3 zonas, dos 3 heróis, combate, eventos de João/Renata/Luciano, Capitão Timeout com relógio congelado, Vitória, Game Over e GIF de contorno 2.5D de veículos (`vehicle_obstacle_contour.gif`).
