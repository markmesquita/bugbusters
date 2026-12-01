# Arquitetura Técnica — BUGBUSTERS (R01 Foundation)

## 1. Visão Geral

**BUGBUSTERS – A Batalha pela Antecipação** é um jogo *arcade beat 'em up 2.5D* (inspirado em *Cadillacs and Dinosaurs* e *Streets of Rage*) ambientado no universo do time **PLAC / FATe / PRODEB / SEFAZ-BA / Registradoras**.

Esta fundação técnica (R01) foi implementada com:
- **Engine:** Phaser 3 (`v3.90.0`)
- **Linguagem:** TypeScript (`strict: true`)
- **Bundler / Dev Server:** Vite (`v6.x`)
- **Gerenciador de Pacotes:** `pnpm`
- **Resolução Lógica:** `1280 × 720` (Landscape, 16:9) com `Phaser.Scale.FIT` e `CENTER_BOTH`
- **Taxa de Quadros Alvo:** `60 FPS`

---

## 2. Estrutura de Diretórios

```text
docs/
  GDD.md                # Cópia integral e inalterada do GDD oficial
  ARCHITECTURE.md       # Arquitetura técnica da engine, cenas e sistemas
  ASSET_CATALOG.md      # Catálogo técnico completo dos 26 assets originais
  ROADMAP.md            # Planejamento evolutivo (R01 -> R06)
  DECISIONS.md          # Registro de decisões técnicas (ADRs)
  HANDOFF.md            # Relatório de entrega, status e próximos passos
assets/
  originals/            # 26 recursos gráficos originais preservados byte a byte
public/
  assets/
    processed/          # Cópias normalizadas em nomes ASCII para distribuição via Vite
src/
  game/
    scenes/             # Ciclo de cenas do Phaser 3
      BootScene.ts
      PreloadScene.ts
      MainMenuScene.ts
      CharacterSelectScene.ts
      Stage01Scene.ts
    entities/           # Entidades de jogo 2.5D
      HeroEntity.ts
    systems/            # Sistemas transversais
      DepthSystem.ts
      SessionStateSystem.ts
      ChromaPreviewSystem.ts
    config/             # Configurações estáticas e catálogos tipados
      constants.ts
      heroesConfig.ts
      assetManifest.ts
      gameConfig.ts
    input/              # Abstração de comandos agnóstica de plataforma
      CommandTypes.ts
      InputAdapter.ts
      KeyboardInputSource.ts
      GamepadInputSource.ts
      TouchInputSource.ts
    animations/         # Contratos e registro de animações dos heróis
      HeroAnimationRegistry.ts
    ui/                 # Componentes de interface e HUD
      TopBarUI.ts
      VirtualPadOverlay.ts
  main.ts               # Ponto de entrada da aplicação
scripts/
  stage-assets.mjs      # Script não destrutivo de preparação em public/assets/processed/
```

---

## 3. Fluxo de Cenas (`src/game/scenes/`)

1. **`BootScene`**:
   - Inicializa parâmetros base da engine (`1280×720`, `60 FPS`), desativa menu de contexto do mouse e encaminha imediatamente para `PreloadScene`.
2. **`PreloadScene`**:
   - Exibe barra de progresso em tempo real e carrega os assets catalogados em `R01_PRELOAD_ASSETS` a partir de `public/assets/processed/`.
   - Pré-processa em memória (`CanvasTexture`) a remoção não destrutiva de fundo verde (*chroma-key*) das artes conceituais dos 3 heróis (`roberio.jpeg`, `carlos.jpeg`, `Mark.jpeg`) para exibição limpa na UI.
3. **`MainMenuScene`**:
   - Apresenta a identidade visual do GDD, vitrine dos 3 Super-Devs (**Róberio**, **Carlos**, **Mark**), informações da sessão local e navegação para `CharacterSelectScene`, `Stage01Scene` e alternância de **Tela Cheia (`Fullscreen API`)**.
4. **`CharacterSelectScene`**:
   - Permite selecionar entre os 3 heróis do GDD com exibição de atributos (Força, Velocidade, Alcance), Combo Básico, Golpe Especial (*Stack Overflow*, *Hotfix Relâmpago*, *Onda Sonora Bass*) e Arma Favorita.
   - Inclui modo de inspeção (`TAB` / botão `🔍 Sheet`) para alternar entre a arte conceitual e a visualização integral do spritesheet `2048×2048`.
5. **`Stage01Scene`**:
   - Cena de desenvolvimento utilizando o cenário real da Fase 1 (`stage1_bg.png.jpeg` — *A Rua do Escritório & A Paz do Lado de Fora*, `2752px` de extensão horizontal dividida nas 3 zonas do GDD: *Calçadão*, *Estacionamento* e *Portaria Principal*).
   - Implementa movimentação 2.5D real com separação entre plano de chão (`groundX`, `groundY`) e eixo vertical de salto (`jumpHeightZ`), ordenação de profundidade dinâmica (`depth = groundY`), câmera com *follow* horizontal, troca rápida entre os 3 heróis (`1`, `2`, `3`), **Botão de Pausa / Sair Sempre Visível (`⏸ Menu / Sair`)**, HUD Touch opcional e **Inspetor Técnico de Assets (`TAB`)**.

---

## 4. Sistema de Entrada Agnóstico de Plataforma (`src/game/input/`)

As cenas e entidades não consultam teclas físicas diretamente; elas consomem um `CommandSnapshot` emitido a cada quadro por `InputAdapter`:

- **Comandos Lógicos (`GameCommand`)**:
  `MOVE_LEFT`, `MOVE_RIGHT`, `MOVE_UP`, `MOVE_DOWN`, `JUMP`, `ATTACK`, `SPECIAL`, `PAUSE`, `CONFIRM`, `CANCEL`, `INSPECT_ASSETS`.
- **Provedores (`InputSourceProvider`)**:
  - `KeyboardInputSource`: Setas / `WASD`, `J`/`Z` (Ataque), `K`/`Espaço` (Pulo), `L`/`X` (Especial), `ESC`/`P` (Pausa), `TAB`/`I` (Inspetor).
  - `GamepadInputSource`: Leitura via HTML5 Gamepad API com *deadzone* (`0.25`), D-Pad/Analógico esquerdo e botões frontais.
  - `TouchInputSource`: Alimentado pelo `VirtualPadOverlay` para dispositivos móveis / PWA.

---

## 5. Espaço 2.5D e Ordenação de Profundidade (`DepthSystem` + `HeroEntity`)

Em um *beat 'em up 2.5D*:
- O deslocamento em `X` (`0..2752`) percorre a rua horizontalmente.
- O deslocamento em `Y` (`430..675`) representa a profundidade sobre a calçada.
- O salto ocorre no eixo `Z` (`jumpHeightZ >= 0`): a sombra permanece projetada em `(groundX, groundY)`, enquanto o corpo visual do personagem é renderizado em `(groundX, groundY - jumpHeightZ)`.
- O `depth` de renderização é calculado exclusivamente a partir de `groundY`, garantindo que um personagem no ar não mude indevidamente de camada em relação a objetos do cenário.
