# BUGBUSTERS — Relatório Técnico `R02-CORRECTION` (`R02-C1/C2`)

## 1. Resumo Executivo e Diagnóstico de Preflight

- **Preflight verificado:** Os arquivos TypeScript locais (`HeroEntity.ts`, `HeroAnimationRegistry.ts`, `PreloadScene.ts`, `Stage01Scene.ts`) já continham a integração dos atlas RGBA da R02, porém mantinham elementos visuais de desenvolvimento da R01 ativos por padrão (retângulos coloridos `createDepthReferenceProp`, textos de zona no chão, HUD inferior de telemetria, gizmos de BBox ligados por padrão, câmera oscilando verticalmente ao acompanhar `bodyContainer` no eixo `Y`, e `splash.png` ainda não integrado ao `MainMenuScene`).
- **Ação executada:** Todo o trabalho válido da R02 foi preservado. As correções visuais e funcionais solicitadas na `R02-C1/C2` foram implementadas sem regenerar imagens e sem alterar os originais em `assets/originals/`.

---

## 2. Entregas Realizadas (`R02-C1/C2`)

1. **Renderização dos Personagens (`HeroEntity.ts`, `HeroAnimationRegistry.ts`, `scripts/process-heroes-r02.py`):**
   - Carregamento via `this.load.atlas(...)` dos 3 heróis (`roberio`, `carlos`, `mark`) em RGBA8888 sem fundo verde.
   - Padronização de células simétricas (`560 × 520 px`) em torno do centro do tronco (`anchorX`) e base cravada nos pés (`footY`), garantindo `origin(0.5, 1.0)` e inversão horizontal (`flipX`) sem deslocamento lateral.
   - Animação de caminhada (`WALK`) em loop ping-pong (`walk_01 -> walk_02 -> walk_03 -> walk_02`) a `10 FPS`, sem reiniciar a animação a cada `update`.
   - Remoção integral de retângulos provisórios, capas geométricas, emblemas de texto (`[JS]`, `[PY]`, `[C++]`) e folhas conceituais em gameplay.

2. **Reconstrução do Cenário e Sistema de Mapas JSON (`scripts/process-stage01-r02c.py`, `public/assets/maps/stage01_map.json`, `StageMapSystem.ts`, `StagePropEntity.ts`):**
   - Decomposição não destrutiva da folha `assets/originals/stage1_bg.png.jpeg` em:
     - `public/assets/processed/stage01/stage01_panorama.png` (`2752 × 620 px`) — faixa panorâmica limpa da rua.
     - `public/assets/processed/stage01/stage01_floor_tile.png` (`512 × 120 px`) — módulo de piso/meio-fio repetível (sem esticar a textura original).
     - `public/assets/processed/stage01/stage01_props_atlas.png` + `.json` — **11 objetos gráficos reais em RGBA** sem fundo verde (`hydrant_intact`, `hydrant_cracked`, `hydrant_gushing`, `hydrant_broken`, `car_sedan_dark`, `car_sedan_silver`, `trash_can_closed`, `trash_can_full`, `trash_can_small`, `crate_wood_01`, `crate_wood_02`).
   - Criação do sistema de mapas orientado a dados JSON (`public/assets/maps/stage01_map.json`), compatível conceitualmente com mapas Tiled e preparado para as 6 fases e para expansão modular (~9 telas por fase / ~3 por zona).

3. **Colisões Contextuais, Profundidade 2.5D e Câmera (`StageMapSystem.ts`, `HeroEntity.ts`, `Stage01Scene.ts`):**
   - Substituição de `WALKABLE_MIN_Y / MAX_Y` fixos por faixas caminháveis contextuais (`walkableBands`) + colisores estáticos (`staticColliders`: muros, quiosque Digital Worker, mesas da cafeteria, fachada PLAC, grade metálica/catracas da Portaria Principal e guarita) + colisores de base (`footprint`) dos objetos reais (`props`).
   - Colisão física calculada exclusivamente sobre a caixa de contato dos pés (`HERO_FOOT_BOX: 38 × 14 px`) com resolução separada por eixo (`X` e `Y`), permitindo deslizar e contornar obstáculos pela frente (`hero.groundY > prop.groundY`) ou por trás (`hero.groundY < prop.groundY`).
   - Salto no eixo `Z` preservado e impedido de atravessar paredes, fachadas ou grades altas (`blocksJump: true`).
   - Movimento diagonal normalizado no `InputAdapter` (`Math.hypot(vx, vy) === 1.0`).
   - Câmera com acompanhamento exclusivamente horizontal (`scrollX` interpolado e `scrollY = 0` fixo), eliminando oscilações verticais ao caminhar em profundidade ou saltar.

4. **Limpeza Visual e Modo Debug Explícito (`MainMenuScene.ts`, `CharacterSelectScene.ts`, `Stage01Scene.ts`, `TopBarUI.ts`):**
   - Integração de `public/assets/ui/splash.png` como arte principal de abertura no `MainMenuScene`.
   - Interface de desenvolvimento totalmente desativada por padrão no gameplay normal (apenas HUD mínimo superior esquerdo e botão discreto `⏸ Menu / Sair`).
   - Centralização da depuração no modo debug explícito (`F3` para área caminhável, colisores, footprints e telemetria; `TAB` para o Inspetor Técnico de Atlas/Frames), ambos iniciados desativados (`false`).

---

## 3. Relatório Conciso de Assets Complementares Necessários

### 3.1. Sprites dos Heróis (`roberio`, `carlos`, `mark`)
- **Respiração em Repouso (`idle_02`, `idle_03`):** Atualmente cada folha possui apenas 1 pose estática de repouso (`idle_01`). Recomenda-se fornecer 2 frames adicionais por herói para ciclo de respiração em `IDLE`.
- **Ciclo Completo de Caminhada (6 a 8 frames):** Atualmente cada folha possui 3 frames (`walk_01..03`), executados em loop ping-pong de 4 passos. Para fluidez arcade definitiva, recomenda-se fornecer 3 a 5 frames intermediários adicionais de passada.

### 3.2. Módulos Gráficos de Cenário (Fase 1 e Fases 2 a 6)
- **Extensão da Fase 1 para ~9 telas (3 telas por zona / ~11.520 px):** A faixa panorâmica original em `stage1_bg.png.jpeg` possui `2752 px` (~2,15 telas de `1280 px`). Para ampliar cada uma das 3 zonas para 3 telas completas sem repetição excessiva e sem esticar texturas, são necessários módulos gráficos adicionais seamlessly tileables:
  1. Módulo extra de fachada comercial/estacionamento para ampliar a **Zona 1 (Calçadão)**.
  2. Módulo extra de fachada corporativa/jardim externo para ampliar a **Zona 2 (Edifício PLAC)**.
  3. Módulo extra de muro perimetral/estacionamento interno para ampliar a **Zona 3 (Portaria Principal)**.
- **Objetos Separados das Fases 2 a 6:** Nas folhas `stage2_bg.png.jpeg`, `stage3_bg.png.jpeg` e `stage4_bg.png`, os objetos destrutíveis ainda estão fundidos ao cenário; além disso, faltam os backgrounds das **Fases 5 e 6**.

---

## 4. Lista de Arquivos Modificados e Adicionados

### Adicionados
- `scripts/process-stage01-r02c.py`
- `public/assets/processed/stage01/stage01_panorama.png`
- `public/assets/processed/stage01/stage01_floor_tile.png`
- `public/assets/processed/stage01/stage01_props_atlas.png`
- `public/assets/processed/stage01/stage01_props_atlas.json`
- `public/assets/maps/stage01_map.json`
- `src/game/entities/StagePropEntity.ts`
- `src/game/systems/StageMapSystem.ts`
- `artifacts/R02-CORRECTION/*`

### Modificados
- `scripts/process-heroes-r02.py`
- `public/assets/processed/heroes/{roberio,carlos,mark}_atlas.png` e `.json`
- `src/game/config/heroesConfig.ts`
- `src/game/animations/HeroAnimationRegistry.ts`
- `src/game/entities/HeroEntity.ts`
- `src/game/ui/TopBarUI.ts`
- `src/game/scenes/PreloadScene.ts`
- `src/game/scenes/MainMenuScene.ts`
- `src/game/scenes/CharacterSelectScene.ts`
- `src/game/scenes/Stage01Scene.ts`
- `docs/HANDOFF.md`
- `docs/ASSET_CATALOG.md`

---

## 5. Resultados dos Testes e Critérios de Aceitação (1 a 10)

| # | Critério de Aceitação | Status | Evidência / Métrica Verificada em Navegador |
|---|---|---|---|
| 1 | Cada herói utiliza seu atlas real | **PASS** | `hero_roberio_atlas`, `hero_carlos_atlas`, `hero_mark_atlas` carregados via `load.atlas` (`textureExists: true`). |
| 2 | Caminhada efetivamente animada | **PASS** | Ciclo `walk_01 -> walk_02 -> walk_03 -> walk_02` a 10 FPS validado nos 3 heróis (`walkFramesPlayed: ["walk_01", "walk_02", "walk_03"]`). |
| 3 | Alternância correta entre repouso e caminhada | **PASS** | Transição imediata `WALK <-> IDLE` sem reiniciar animação a cada tick (`returnedToIdle: true`). |
| 4 | Personagem não atravessa grade ou obstáculo sólido | **PASS** | Bloqueio físico exato em `prop_crate_plac_01` (`x = 1256.7`) e na grade da Portaria Principal (`y = 531`, limite `524`, inclusive durante salto `Z = 99`). |
| 5 | Personagem consegue contornar um objeto | **PASS** | Contorno completo ao redor de `prop_crate_plac_01` validado por trás (`y = 499`) e pela frente (`y = 611`). |
| 6 | Profundidade visual coerente | **PASS** | `depth = groundY` dinâmico: herói atrás da caixa quando `groundY < 575` e na frente quando `groundY > 575`. |
| 7 | Câmera sem oscilações indesejadas | **PASS** | `cameras.main.scrollY === 0` constante durante caminhada vertical e saltos (`cameraScrollYAlwaysZero: true`). |
| 8 | Interface limpa com debug desativado | **PASS** | Gameplay normal sem coordenadas, textos técnicos, retângulos ou botões de dev (`gameplay_normal_*.png`). |
| 9 | Cenário e objetos originais corretamente utilizados | **PASS** | Panorama, piso modular e 11 props RGBA reais extraídos de `stage1_bg.png.jpeg` + `splash.png` no menu inicial. |
| 10 | Typecheck e build OK | **PASS** | `pnpm typecheck` (`tsc --noEmit` exit 0) e `pnpm build` (`vite build` exit 0 em 2.89s). |
