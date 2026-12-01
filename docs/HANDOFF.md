# BUGBUSTERS — Handoff Técnico (`R01` ➔ `R02` ➔ `R02-CORRECTION`)

## 1. Status Atual do Projeto
- **Rodada 01 (`R01`):** Concluída (Fundação Phaser 3 + TypeScript + Vite + InputAdapter + GDD + Preservação de originais).
- **Rodada 02 (`R02`):** Concluída (Pipeline de extração RGBA e atlas JSON dos 3 heróis).
- **Rodada `R02-CORRECTION` (`R02-C1/C2`):** **CONCLUÍDA (`READY` | `BUILD_OK` | `PO_VALIDATION_PENDING`)**
  - Recuperação visual e funcional completa da Fase 1 e das cenas de menu/seleção.
  - Remoção de todos os placeholders geométricos, folhas conceituais em gameplay e textos técnicos do modo normal.
  - Decomposição real de `stage1_bg.png.jpeg` em panorama, piso modular e atlas RGBA de 11 props interativos/destrutíveis.
  - Sistema de mapas orientado a dados JSON (`public/assets/maps/stage01_map.json`) com área caminhável contextual, colisores arquitetônicos/grades e colisão baseada nos pés (`HERO_FOOT_BOX`).
  - Câmera horizontal estável (`scrollY = 0` fixo, sem oscilação vertical) e modo debug explícito desativado por padrão (`F3` / `TAB`).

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

### Atalhos de Depuração Explícita (Desativados por padrão no Gameplay Normal)
- **`F3` (em `Stage01Scene`):** Ativa/desativa o overlay de debug de mundo (polígono de área caminhável contextual em verde, colisores estáticos de paredes/grades/mesas em vermelho, footprints físicos dos objetos em laranja, `HERO_FOOT_BOX` nos pés do herói e barra inferior de telemetria).
- **`TAB` (em `Stage01Scene`):** Abre/fecha o Inspetor Técnico de Atlas RGBA, pivôs e frames `#00..#15`.
- **`1` / `2` / `3`:** Troca rápida entre Róberio, Carlos e Mark mantendo a posição `(X, Y)` na fase.

---

## 3. Arquitetura Atualizada na `R02-CORRECTION`

- `scripts/process-heroes-r02.py`: Pipeline determinístico que recorta os 16 frames de cada herói, remove o chroma-key verde com despill e monta células simétricas (`560 × 520 px`) alinhadas pelo centro do tronco (`anchorX`) e linha dos pés (`footY`).
- `scripts/process-stage01-r02c.py`: Pipeline não destrutivo que separa `assets/originals/stage1_bg.png.jpeg` em `stage01_panorama.png`, `stage01_floor_tile.png` e `stage01_props_atlas.{png,json}` (11 objetos reais em RGBA).
- `public/assets/maps/stage01_map.json`: Definição declarativa da Fase 1 compatível conceitualmente com Tiled (`background`, `floor`, `walkableBands`, `staticColliders`, `props`, `combatZones`).
- `src/game/systems/StageMapSystem.ts`: Instancia o mapa JSON, gerencia os `StagePropEntity` e resolve a colisão 2.5D por eixo (`resolveHeroMovement`) usando a área de contato dos pés do herói.
- `src/game/entities/StagePropEntity.ts`: Entidade de objeto de cenário com sombra própria, ordenação `depth = groundY`, colisor de base (`footprint`) e progressão de estados destrutíveis.
- `src/game/entities/HeroEntity.ts`: Renderiza exclusivamente o sprite animado do atlas RGBA, aplica colisão nos pés (`38 × 14 px`), preserva o eixo `Z` para saltos sem atravessar paredes/grades altas e mantém gizmos ocultos por padrão.

---

## 4. Evidências Geradas (`artifacts/R02-CORRECTION/`)

- `main_menu_splash.png`: Menu inicial utilizando `public/assets/ui/splash.png` como arte principal.
- `character_select_clean.png`: Seleção de personagens utilizando exclusivamente os sprites animados dos atlas RGBA.
- `gameplay_normal_roberio.png`: Gameplay normal limpo com Róberio na Zona 1.
- `gameplay_normal_carlos.png`: Gameplay normal limpo com Carlos na Zona 2.
- `gameplay_normal_mark.png`: Gameplay normal limpo com Mark na Zona 3.
- `gameplay_debug_collisions.png` e `gameplay_debug_collisions_zone3.png`: Área caminhável contextual, colisores de paredes/grades e footprints dos objetos com modo debug (`F3`) ativado.
- `walk_and_obstacle_contour.gif`: GIF animado demonstrando caminhada animada, bloqueio físico em obstáculo e contorno por trás e pela frente com profundidade 2.5D coerente.
- `RELATORIO_R02_CORRECTION.md`: Relatório técnico completo da rodada.
