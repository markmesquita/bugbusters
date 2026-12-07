# Arquitetura Técnica — BUGBUSTERS (`R01` ➔ … ➔ `R04.04-CHARACTER-SELECT-AND-POLISH` ➔ `R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE`)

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
│       ├── ui/                     # splash.png (Title), intro/ (logos CSOL-4, PLAC, PRODEB), menu/ (logo BUGBUSTERS, fundo do menu)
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
        │   ├── heroesConfig.ts     # Perfis e atributos diferenciados de combate/movimento dos 3 heróis
        │   ├── uiConfig.ts         # Tempos, layout, cores e chaves de textura da experiência arcade (R04)
        │   ├── bossGolemBalance.ts # Números do Golem, sem alterar os heróis
        │   └── devAccess.ts        # ?devStage=2|3|4|5|6 sem item novo no menu
        ├── entities/
        │   ├── HeroEntity.ts       # Entidade jogável 2.5D com corrida, salto Z, footBox, hurtBox, activeAttack e buffs/debuffs
        │   ├── EnemyEntity.ts      # Inimigos das Fases 1–4 (incl. DRONE_500 e TROJAN)
        │   ├── CapitaoTimeoutBossEntity.ts # Chefão Capitão Timeout com IA tática e Poder Temporal de congelamento da Sprint
        │   ├── GolemEscopoBossEntity.ts # Chefão da Fase 2: soco, slam desviável e requisito não planejado
        │   ├── MechaMainframeBossEntity.ts # Chefão da Fase 4: ataques físicos e feixe elétrico desviável
        │   ├── ProjectileEntity.ts # Projéteis 2.5D, inclusive UNPLANNED_REQ e THROWN_GEAR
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
        │   ├── IntroScene.ts       # Abertura institucional (4 slots × 3000 ms, relógio de parede, skip multi-dispositivo)
        │   ├── TitleScene.ts       # Title Screen com splash oficial, PRESS START e partículas
        │   ├── MainMenuScene.ts    # Menu V3 + páginas internas (identificação, multi, ranking, opções, controles, créditos)
        │   ├── CharacterSelectScene.ts # Seleção dos 3 heróis com sprites RGBA R03
        │   ├── Stage01Scene.ts     # Fase 1 completa com máquina de 15 estados, combate 2.5D, eventos e modais
        │   ├── Stage02Scene.ts     # Fase 2 (Sala de Justiça) reusando os sistemas da Fase 1
        │   ├── Stage03Scene.ts     # Fase 3 (Corredor da SEFAZ-BA) reusando os mesmos sistemas
        │   ├── Stage04Scene.ts     # Fase 4 (Data Center PRODEB) reusando os mesmos sistemas
        │   ├── Stage05Scene.ts     # Fase 5 (Portal das Registradoras) com duplicação limitada e consentimento
        │   └── Stage06Scene.ts     # Fase 6 + finale persistente e pulável
        ├── stages/
        │   └── campaignStageConfig.ts # Contrato das seis fases; Fase 6 marcada como finale
        ├── systems/
        │   ├── DepthSystem.ts      # Ordenação Y-sort (depth = groundY)
        │   ├── StageMapSystem.ts   # Carregador de mapa JSON, portões dinâmicos, colisões 2.5D e objetos destrutíveis
        │   ├── NpcSupportSystem.ts # Eventos de João (Balões de Escopo), Renata (Kanban + Café) e Luciano (RDM Blindado PLAC)
        │   ├── ChromaPreviewSystem.ts
        │   ├── SessionStateSystem.ts
        │   ├── SettingsStore.ts    # Preferências locais (localStorage `bugbusters.ui.settings.v1`) e movimento reduzido
        │   └── ArcadeAudio.ts      # Efeitos e música provisória sintetizados via Web Audio (barramentos master/sfx/music)
        └── ui/
            ├── arcade/             # ArcadeUiScene (base: input/limpeza/transição), MenuRow, ClippedShine (brilho sem máscara WebGL), UiTextures
            ├── TopBarUI.ts         # HUD Arcade completo (Retrato, HP real, Score, Combo, Cronômetro c/ freeze, GO!, Barra de Boss, Pausa)
            └── VirtualPadOverlay.ts # Controles touch mobile (D-Pad + PULO, ATAQUE, ESPECIAL, CORRER)
```

---

## 3. Fluxo de cenas e arquitetura de UI (R04)

```text
Boot → Preload → Intro → Title → MainMenu (páginas) → CharacterSelect → Stage01 → Stage02 → Stage03 → Stage04 → Stage05 → Stage06 → Finale → MainMenu
```

A seleção de herói abre a fase indicada por `sessionState.pendingStage`: 2–6 conforme a progressão implementada. Uma partida nova zera a pontuação corrente e volta à Fase 1. `?devStage=2|3|4|5|6` arma a fase sem linha nova no menu. As Fases 1–5 usam `StageClearOverlay`; a Fase 6 usa uma sequência narrativa própria. `SessionStateSystem.markCampaignCompleted` grava a vitória em `localStorage` antes da sequência pulável.

- `ArcadeUiScene` (base abstrata) centraliza: `InputAdapter` (único ponto de entrada), `pollInput()`, `addCleanup()` (listeners/timers removidos no `SHUTDOWN`), bloqueio de entrada herdada (`inputLockMs`), `transitionTo()` com guarda `leaving` (sem confirmação dupla) e overlay CRT.
- `MainMenuScene` é uma única cena com páginas (`main`, `start`, `multi`, `ranking`, `options`, `controls`, `credits`); a identificação usa `<input>` DOM (`dom.createContainer: true`) — `keydown` interrompe a propagação, `keyup` não.
- `SettingsStore` (singleton) → persistência local; `SessionStateSystem` continua sendo a fonte do nome do jogador na sessão.
- `ArcadeAudio` (singleton) reaproveita o `AudioContext` do Phaser; efeitos são descartados enquanto o contexto está suspenso; apenas uma instância de música.
- Telemetria de testes: `getDebugState()` somente leitura em `IntroScene`, `TitleScene` e `MainMenuScene`; `window.__BUGBUSTERS_GAME__` já existente.
- Resolução lógica 1280×720 inalterada; nenhuma escala de mundo da Fase 1 foi alterada (os heróis do menu usam escala de apresentação própria).

### 3.1 Identificação e DOM (R04.04)
- `index.html`: `#app` é `position:relative; display:block; 100vw × 100vh/100dvh; overflow:hidden`. **Não** usar `display:flex` no pai do canvas: o `domContainer` do Phaser assume o canto superior esquerdo do pai como origem (ADR-019).
- Todo elemento DOM em `add.dom` deve ter tamanho CSS explícito e `setOrigin(0, 0)` nas coordenadas lógicas (o Phaser usa o tamanho não escalado do elemento).

### 3.2 `CharacterSelectScene` (R04.04)
- Estende `ArcadeUiScene`; usa `MenuRow` para botões, `HERO_ANIMATION_REGISTRY` para as animações (`idle`, `attack_1..3`, `special`, `victory`) e `applyTextSafeFacing` para o texto embutido.
- Configuração: `CHARACTER_SELECT_CONFIG` (`uiConfig.ts`). Atributos: `config/heroStats.ts` (`buildHeroStatBars`), derivados de `heroesConfig.ts`; fórmula `ratio = max(0.06, valor / máximo do elenco)`.
- Fases internas: `SELECT` ⇄ `CONFIRMING` (VICTORY + contagem) → `transitionTo(Stage01Scene)`; `countdownToken` invalida contagens canceladas; `getDebugState()` expõe telemetria somente leitura.

### 3.3 Câmera, limites de arena e NPCs de evento (R03-C4)
- `ArenaBoundsController` (`src/game/systems/`) é a **única** fonte dos limites de arena para câmera e colisão do herói; `Stage01Scene.setArenaBounds(min,max)` só define o **alvo** (ADR-023). Invariante: o jogador nunca fica fora da área visível nem preso por um limite de evento.
- `NpcEventController` + `NpcDialogueBubble` (`src/game/systems/npc/`) implementam o ciclo de vida de NPCs de evento (ENTERING → … → COMPLETED) com relógio próprio e cues de mecânica; `NpcSupportSystem` configura João, Renata e Luciano. **Política geral de NPC:** qualquer NPC novo (outras fases) entra caminhando por fora da janela, só inicia permanência mínima em `PRESENTING`, usa `computeDialogueDurationMs`/`segmentDialogueText` de `config/dialogueTimingConfig.ts`, protege recompensas/ondas por flag (sem duplicação), nunca bloqueia progressão e só exibe falas novas com aprovação do PO (`ENABLE_PO_SUGGESTED_LINES`). A cena informa `eventHorizonX`. O NPC não é arrastado pela câmera além dessa linha: ao aproximar-se da arena, acena e volta pelo corredor. O sprite só é removido depois de sair da tela.
- Telemetria de teste: `getState().npcLifecycle`, `getNpcEventLog()`, `damageLog`.

### 3.4 Camada mobile (R03-C4)
- Mesma engine (1280×720, `Scale.FIT`). `MobileEnvironment` (toque primário, orientação, ciclo de vida, `scheduleScaleRefresh`, retomada de áudio por gesto) + `VirtualPadOverlay` (joystick/D-pad, ATAQUE/PULO/ESPECIAL/CORRER/PAUSA) + `TouchInputSource` → `InputAdapter` (mesmos comandos do teclado/gamepad). Multitouch por `pointer.id`, `activePointers: 6`. Opções persistidas em `SettingsStore` (`touch*`).
- **Diretrizes mobile (regras para novas telas/fases):** (1) paisagem obrigatória, retrato pausa e mostra "gire o dispositivo"; (2) alvos de toque ≥ 44 px CSS **medidos após a escala** (principais 48–64); (3) todo filho interativo de container precisa de `setScrollFactor(0)` em UI fixa; (4) nunca depender de teclado para navegar (toda tela jogável por toque); (5) libere todos os comandos em blur/hidden/cancel/rotação/pausa/Game Over; (6) layout de toque quando `isTouchPrimaryDevice() || escala < 0,9`, mantendo o layout desktop; (7) não redesenhar HUD fora da R04.05; (8) áudio só após gesto — use `arcadeAudio.tryResume()`.

### 3.5 Fase 2 e configuração das próximas fases (R05)
- `CampaignStageConfig` (`src/game/stages/campaignStageConfig.ts`) descreve número, mapa, sprint e a próxima cena. A Fase 2 está preenchida. Os slots 3–6 existem só como reserva e não registram cena.
- `Stage02Scene` reutiliza `StageMapSystem`, `ArenaBoundsController`, `NpcSupportSystem` (João), `HeroEntity`, `EnemyEntity`, `CollectibleEntity`, `ProjectileEntity`, `TopBarUI` e `VirtualPadOverlay`. Não duplica a máquina da Fase 1.
- O piso repetido usa `FloorZoneTileSpec.repeat` (`tileSprite`). A Fase 1 continua esticando o piso como antes.
- Escala de referência inalterada: Robério = 172 px = 1 U. Heróis, inimigos e o Golem usam as folhas oficiais já existentes.
- Telemetria: `window.__BUGBUSTERS_STAGE02__.getState()` (progressão, portões, texto, destrutíveis, João, Golem).
- NPCs: `markGameplayClear` separa o fim do combate da despedida. O mapa pode declarar `layers.vehiclePaths`. Sem essa faixa, `triggerLucianoRdmArmoredStrike` não cria Luciano nem blindado. A emergência provisória está em `config/lucianoSupportConfig.ts`.
- Fase 2: Null Pointer e Vírus de Memória leem os atlas oficiais. `layers.parallax` com `repeat: false` não repete o horizonte. `layers.foreground` pode trazer vidro com parallax próprio e profundidade atrás do herói.

### 3.6 Fase 5
- `Stage05Scene` reutiliza mapa, arena, NPC, combate, HUD, pausa, mobile e Stage Clear. Não existe engine paralela.
- `DUPLICITY_PARASITE` reutiliza provisoriamente o atlas do Vírus de Memória; a cena controla a clonagem por original e o teto global.
- A barreira da RDM tem um único estado de verdade em `StageMapSystem`: abertura visual e colisão mudam juntas; o dano ambiental consulta o mesmo estado.
- Banco Parceiro entra pelo `NpcEventController`, ativa `HeroEntity.activateConsentKeyBuff()` e sai antes da arena.
- `GenioCorrompidoBossEntity` consome as nove poses disponíveis e expõe preparação visual em todos os ataques fortes.

