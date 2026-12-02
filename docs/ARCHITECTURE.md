# Arquitetura Técnica — BUGBUSTERS (`R01` ➔ `R02` ➔ `R02-CORRECTION` ➔ `R03-STAGE01-PLAYABLE`)

## 1. Visão Geral da Stack
- **Motor Gráfico:** Phaser `3.90.0` (HTML5 Canvas / WebGL, `pixelArt: true`, `roundPixels: true`).
- **Linguagem:** TypeScript `5.8.2` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).
- **Bundler / Dev Server:** Vite `6.2.0` + `pnpm`.
- **Resolução Lógica:** `1280 × 720` (16:9 HD, `Phaser.Scale.FIT` + `CENTER_BOTH`).

---

## 2. Estrutura de Diretórios

```text
bugbusters_game/
├── assets/
│   └── originals/                  # Assets brutos originais (R01/R02 + 43 PNGs em art-r03/ INTOCADOS)
├── public/
│   └── assets/
│       ├── ui/                     # Arte de abertura (splash.png)
│       ├── maps/                   # stage01_map.json (Definição declarativa de camadas, colisões, portões e zonas)
│       └── processed/              # Atlas RGBA + JSON (R02 preservados + novos atlas em r03/)
│           ├── heroes/             # Atlas R02 preservados (16f)
│           ├── stage01/            # Panorama, piso e props R02 preservados
│           └── r03/                # Novos Atlas RGBA + JSON da R03 (heróis 52f, NPCs 48f, inimigos 48f, boss 48f, hidrante, portões, props, itens, vfx, blindado PLAC)
├── scripts/
│   ├── stage-assets.mjs            # Staging não destrutivo R01
│   ├── process-heroes-r02.py       # Pipeline RGBA dos heróis R02
│   ├── process-stage01-r02c.py     # Pipeline de decomposição de cenário R02-CORRECTION
│   └── process-assets-r03.py       # Pipeline determinístico e não destrutivo da R03 (43 PNGs -> Atlas RGBA + JSON + Contact Sheets + GIFs)
├── artifacts/
│   ├── R02/                        # Evidências R02
│   ├── R02-CORRECTION/             # Evidências R02-CORRECTION
│   └── R03-STAGE01-PLAYABLE/       # Evidências, relatórios, contact sheets, GIFs e screenshots reais da R03
├── docs/                           # GDD, Architecture, Asset Catalog, Decisions, Handoff, Roadmap
└── src/
    ├── main.ts                     # Bootstrap Phaser 3
    └── game/
        ├── animations/
        │   └── HeroAnimationRegistry.ts # Registro de animações dos 3 heróis (52 frames) e helper para NPCs/Inimigos/Chefão (48 frames)
        ├── config/
        │   ├── constants.ts        # Resolução, limites 2.5D e chaves de cena
        │   ├── gameConfig.ts       # Configuração Phaser 3
        │   ├── assetManifest.ts    # Manifesto tipado de assets
        │   └── heroesConfig.ts     # Perfis e atributos diferenciados de combate/movimento dos 3 heróis
        ├── entities/
        │   ├── HeroEntity.ts       # Entidade jogável 2.5D com corrida, salto Z, footBox, hurtBox, activeAttack e buffs/debuffs
        │   ├── EnemyEntity.ts      # Entidade reutilizável dos 3 inimigos da Fase 1 (SYNTAX_BUG, HTTP_400, REQ_SPAMMER)
        │   ├── CapitaoTimeoutBossEntity.ts # Chefão Capitão Timeout com IA tática e Poder Temporal de congelamento da Sprint
        │   ├── ProjectileEntity.ts # Projéteis independentes 2.5D (REQ_ENVELOPE, SCOPE_BALLOON, TIME_PULSE)
        │   ├── CollectibleEntity.ts # Itens coletáveis do GDD (Café Expresso, Lanche, Moeda Alada, Chave de Consentimento, Rádio RDM)
        │   └── StagePropEntity.ts  # Objetos reais de cenário com footprint nos pés, 4 estágios de dano e gêiser de hidrante
        ├── input/
        │   ├── CommandTypes.ts     # Comandos semânticos (incluindo RUN)
        │   ├── InputAdapter.ts     # Agregador unificado de entrada + normalização diagonal
        │   ├── KeyboardInputSource.ts # WASD/Setas + SHIFT/C ou duplo toque para correr + J/K/L
        │   ├── GamepadInputSource.ts
        │   └── TouchInputSource.ts
        ├── scenes/
        │   ├── BootScene.ts
        │   ├── PreloadScene.ts     # Carregamento de todos os atlas R02/R03 e registro global de animações
        │   ├── MainMenuScene.ts    # Tela inicial com splash.png
        │   ├── CharacterSelectScene.ts # Seleção dos 3 heróis com sprites RGBA R03
        │   └── Stage01Scene.ts     # Fase 1 completa com máquina de 15 estados, combate 2.5D, eventos e modais
        ├── systems/
        │   ├── DepthSystem.ts      # Ordenação Y-sort (depth = groundY)
        │   ├── StageMapSystem.ts   # Carregador de mapa JSON, portões dinâmicos, colisões 2.5D e objetos destrutíveis
        │   ├── NpcSupportSystem.ts # Eventos de João (Balões de Escopo), Renata (Kanban + Café) e Luciano (RDM Blindado PLAC)
        │   ├── ChromaPreviewSystem.ts
        │   └── SessionStateSystem.ts
        └── ui/
            ├── TopBarUI.ts         # HUD Arcade completo (Retrato, HP real, Score, Combo, Cronômetro c/ freeze, GO!, Barra de Boss, Pausa)
            └── VirtualPadOverlay.ts # Controles touch mobile (D-Pad + PULO, ATAQUE, ESPECIAL, CORRER)
```
