# 🎮 BUGBUSTERS – A Batalha pela Antecipação

Beat 'em up 2.5D estilo fliperama (*Cadillacs and Dinosaurs* / *Streets of Rage*) protagonizado pelo esquadrão de Super-Devs da **PLAC / FATe**: **Róberio**, **Carlos** e **Mark**.

---

## Stack Técnica (R01 Foundation)

- **Engine:** Phaser 3 (`v3.90.0`)
- **Linguagem:** TypeScript (`v5.x`)
- **Build & Dev Server:** Vite (`v6.x`)
- **Gerenciador de Pacotes:** `pnpm`
- **Resolução Lógica:** `1280 × 720` (Landscape, 60 FPS)

---

## Estrutura do Projeto

```text
docs/                     # GDD oficial e documentação de arquitetura, catálogo, decisões e handoff
assets/originals/         # 26 recursos gráficos originais preservados sem modificações
public/assets/processed/  # Recursos preparados de forma não destrutiva para o Vite/Phaser
src/
  game/
    scenes/               # BootScene, PreloadScene, MainMenuScene, CharacterSelectScene, Stage01Scene
    entities/             # HeroEntity (movimentação e física 2.5D)
    systems/              # DepthSystem, SessionStateSystem, ChromaPreviewSystem
    config/               # Configurações da engine, heróis e manifesto de assets
    input/                # Abstração de comandos para Teclado, Gamepad e Touchscreen
    animations/           # Registro formal de animações dos heróis
    ui/                   # TopBarUI (com botão ⏸ Menu / Sair sempre visível) e VirtualPadOverlay
  main.ts
scripts/
  stage-assets.mjs        # Script não destrutivo de preparação de assets
```

---

## Como Executar

```bash
# 1. Instalar dependências
pnpm install

# 2. Preparar os assets em public/assets/processed/
pnpm assets:stage

# 3. Iniciar servidor de desenvolvimento
pnpm dev

# 4. Executar checagem de tipos e build de produção
pnpm typecheck
pnpm build
```

---

## Controles

| Ação | Teclado | Gamepad | Touchscreen |
|---|---|---|---|
| Movimentação 2.5D | `WASD` ou `Setas` | Analógico Esq. / D-Pad | D-Pad Virtual (`📱 Touch HUD`) |
| Ataque Básico | `J` ou `Z` | Botão `X` | Botão `ATAQUE` |
| Pulo (Eixo Z) | `K` ou `Espaço` | Botão `A` | Botão `PULO` |
| Golpe Especial | `L` ou `X` | Botão `Y` / `B` | Botão `ESPECIAL` |
| Inspetor de Assets | `TAB` ou `I` | `Select` / `Back` | Botão `🔍 Sheet (TAB)` |
| Pausa / Menu / Sair | `ESC` ou `P` | `Start` | Botão `⏸ Menu / Sair (ESC)` |
| Troca Rápida de Herói (Fase 1) | `1` (Róberio), `2` (Carlos), `3` (Mark) | — | Botões `[1]`, `[2]`, `[3]` no HUD |

---

## Documentação Completa

- [`docs/GDD.md`](docs/GDD.md) — Game Design Document oficial integral
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Arquitetura da engine, cenas e sistemas
- [`docs/ASSET_CATALOG.md`](docs/ASSET_CATALOG.md) — Catálogo detalhado dos 26 assets originais
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — Decisões técnicas da rodada R01
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Planejamento das rodadas R01 a R06
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Status da entrega e instruções de continuidade
