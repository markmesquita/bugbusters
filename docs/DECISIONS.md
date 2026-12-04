# Registro de Decisões Técnicas (ADRs) — BUGBUSTERS (`R01` ➔ `R05-STAGE02-PLAYABLE`)

## ADR-001: Preservação Intacta de `assets/originals/` e Staging em `public/assets/processed/`
- **Decisão:** Manter todos os arquivos originais intocados em `assets/originals/` (incluindo os 43 novos PNGs em `assets/originals/art-r03/`) e publicar os artefatos processados em `public/assets/processed/` sem sobrescrever entregas anteriores (`r03/` separado de `heroes/` e `stage01/` da R02).

## ADR-002 a ADR-005: Fundações R01 e R02
- Mantidas conforme histórico (aprovação de `esbuild` no `pnpm-workspace.yaml`, separação de eixos `X/Y/Z` e colisão baseada nos pés).

## ADR-006: Limpeza Determinística de Matting e Remoção Seletiva de Halo Verde em `hero_roberio_base_sheet.png` (R03)
- **Contexto:** Os novos PNGs de `assets/originals/art-r03/` apresentavam ruído residual de canal alfa (`1 <= a <= 24`) no fundo e opacidade máxima em `252`. Além disso, `hero_roberio_base_sheet.png` continha `16.793` pixels de halo verde chroma-key na borda externa, mas possui o emblema amarelo Java e calças verde-oliva no interior do personagem.
- **Decisão:** Em `scripts/process-assets-r03.py`, zerar `a <= 26`, normalizar linearmente `[26..248] ➔ [0..255]` e restringir a remoção de halo verde exclusivamente aos pixels situados a `<= 3px` da borda transparente (`strip_green_edge_halo=True`).
- **Consequência:** Eliminação total do halo verde externo sem alterar um único pixel interno do emblema amarelo Java ou das roupas de Róberio.

## ADR-007: Atlas Híbrido de 52 Frames para os Heróis (48 Frames R03 + 4 Poses Complementares R02)
- **Contexto:** As folhas base R03 fornecem 48 poses (`6×8`: `IDLE`, `WALK`, `RUN`, `ATTACK_1`, `ATTACK_2`, `JUMP`, `HURT`, `VICTORY`). Os estados complementares (`SPECIAL`, finalizador `ATTACK_3`, `KNOCKDOWN` e `GETUP`) possuem poses específicas homologadas na R02.
- **Decisão:** Empacotar 52 células simétricas (`220 × 200 px`) por herói em `hero_{roberio,carlos,mark}_r03_atlas`, combinando os 48 frames R03 nas linhas 1–8 com os 4 frames complementares da R02 reescalados proporcionalmente na linha 9.
- **Consequência:** Fluidez completa nos 8 estados principais e preservação dos golpes especiais e finalizadores do GDD.

## ADR-008: Rejeição de Elementos Gráficos Não Respaldados pelo GDD (R03)
- **Contexto:** Algumas lâminas geradas em `art-r03` continham elementos estranhos ao GDD: marca `"MAGNI"` em `stage01_modular_assets.png` e `stage01_boss_arena_concept.png`, quadriculado incorporado em `stage01_urban_tileset_v02.png`, prédios/carros explodindo em `stage01_destruction_sheet_v02.png`, torreta lança-mísseis na linha 4 de `vehicle_plac_armored_sheet.png` e itens genéricos de RPG em `shared_collectibles_sheet.png`.
- **Decisão:** Filtrar e rejeitar esses elementos no pipeline `scripts/process-assets-r03.py`, preservando estritamente a identidade `PLAC` e os itens/mecânicas oficiais do GDD.

## ADR-009: Equilíbrio da Mecânica Temporal do Chefão Capitão Timeout (R03)
- **Contexto:** A Seção 15 exige que o poder de congelamento do relógio da Sprint pelo Capitão Timeout produza efeito funcional real e tenha duração, cooldown e regras de equilíbrio documentadas para validação pelo PO.
- **Decisão:**
  - **HP do Capitão Timeout:** `320 HP`.
  - **Preparação Visual (`PREP_TIME_FREEZE`):** `850 ms` com aviso explícito na tela.
  - **Efeito Funcional (`ACTIVE_TIME_FREEZE`):** Congela o cronômetro da Sprint (`sprintFreezeRemainingMs = 4000 ms`, exibido como `❄️ [CONGELADO]` no HUD) e reduz a velocidade de locomoção/ataque do herói em `45%` durante `4.0 segundos` (exceto se protegido pela Chave de Consentimento).
  - **Janela de Contra-Ataque (`VULNERABLE`):** Imediatamente após o disparo temporal, o Capitão Timeout entra em estado `VULNERABLE` por `2.4 segundos`, recebendo **`1.5x` de dano**.
  - **Cooldown:** `12.0 segundos` após o término da janela de vulnerabilidade.

## ADR-010: Correção Institucional Obrigatória (`PRODEB` / `PLAC` / `CSOL-4`) e Reconstrução Arquitetônica da Fase 1 (`R03-C2`)
- **Contexto:** O Playtest 01 identificou mistura de sinalização institucional nas fachadas (`"PLAC"` e `"BUGBUSTERS IT SOLUTIONS"` colados sobre prédios repetidos), uso incorreto de frames (`security_bollard_tall` era uma porta 401 isolada na pista; `cafe_table_umbrella` era uma pilha de caixas; `wall_fence_pillar_segment` continha cancela colada no muro), portões/cancelas rotacionados 90° fora do eixo transversal da via, e veículos sobre faixas de rua.
- **Decisão:**
  - Formalizar na arquitetura, código e documentos: **PRODEB** é a instituição (sede única na Zona 3 com logotipo oficial `logo_prodeb.png`); **PLAC** é o sistema protegido (preservado no *Carro Blindado da PLAC*, *Notebook PLAC* e contexto sistêmico); **CSOL-4** é a coordenação.
  - Reconstruir o mapa `public/assets/maps/stage01_map.json` a partir da planta arquitetônica contínua `6720 × 720 px` (`STAGE01_ARCHITECTURAL_PLAN.png`), com piso contextualizado por zona (`stage01_floor_z1/z2/z3`), parallax contínuo sem prédios repetidos, 1 guarita única ligada à cancela `4480`, 1 sede única PRODEB (`5660`), baias pintadas largas com corredores livres nos 4 lados dos carros (`> 85 px` norte/sul e `147–159 px` laterais), e portões/cancelas compostos (estrutura fixa sempre sólida + parte móvel única animada sem troca de textura ou âncora).

## ADR-011: Recalibração Centralizada da Física de Salto (`JUMP_PHYSICS_CONFIG`, `R03-C2`)
- **Contexto:** No Playtest 01, o salto base (`gravity = 1350`, `v0 = 500`, altura ~93–97 px, duração ~0.74 s) foi reprovado pelo PO por ser curto e rápido demais, mantendo porém a exigência de continuar transpondo buracos e continuar bloqueado por grades/portões altos.
- **Decisão:** Criar `src/game/config/jumpConfig.ts` centralizando `gravity = 1220 px/s²`, `airHorizontalMultiplier = 1.06`, `landingLockMs = 90`, `hazardClearanceZ = 12` e perfis por herói:
  - **Róberio:** `v0 = 590` (`~142.7 px` teórico / `~149 px` medido em janela real, `~1.0–1.2 s`).
  - **Carlos:** `v0 = 626` (`~160.6 px` teórico / `~171 px` medido, `~1.01 s`).
  - **Mark:** `v0 = 606` (`~150.5 px` teórico / `~161 px` medido, `~1.00 s`).
- **Consequência:** Saltos mais expressivos e responsivos com 6 frames completos (`jump_01..06`), sombra dinâmica no solo e preservação total do bloqueio contra grades/portões fechados.

## ADR-012: Rebalanceamento do Capitão Timeout e Blindagem da Máquina de Progressão (`R03-C2`)
- **Contexto:** O combate contra Capitão Timeout e a conclusão sem falhas da Fase 1 foram reprovados no Playtest 01. A investigação identificou falta de telegrafia visual clara no solo, onda temporal inevitável em corpo-a-corpo, mortes por buraco/Blindado PLAC não contabilizadas em `defeatedEnemiesCount`, e dependência frágil de `defeatedEnemiesCount >= 9` na Zona 2.
- **Decisão:**
  - Centralizar o balanceamento em `src/game/config/bossBalanceConfig.ts` (`maxHp = 340`, telegráficos visuais no piso antes de soco, impacto sísmico, rajada dupla e onda temporal, possibilidade real de esquivar da onda temporal saindo do raio `230 px` OU saltando `Z >= 78`, alternância inteligente de padrões, proteção anti-stunlock de 3 golpes e janela `VULNERABLE` de `2.7 s` com `1.5x` dano).
  - Unificar `syncDefeatedEnemiesMetrics()` em `Stage01Scene.ts` usando `EnemyEntity.countedAsDefeated` (cobrindo golpes, gêiser de hidrante, quedas em buraco e Blindado PLAC da RDM com `mapSystem`), remover o número mágico `>= 9` na Zona 2 e blindar `setArenaBounds` contra inimigos presos fora da arena ativa.

## ADR-013: Fluxo Arcade de Inicialização Implementado Diretamente no Phaser (`R04.03-V3`)
- **Contexto:** O PO forneceu protótipos HTML (`BUGBUSTERS_R04_*.html`) como referência visual da abertura/menu.
- **Decisão:** Implementar tudo nas cenas Phaser (`IntroScene`, `TitleScene`, `MainMenuScene`); os HTMLs **não** são carregados como interface (apenas arquivados em `assets/originals/art-r04/` e `docs/r04/`). Fluxo: Boot → Preload → Intro → Title → Menu → Identificação → CharacterSelect → Stage01. A abertura não reinicia ao voltar de menus/seleção/fase e só se repete por opção explícita.
- **Consequência:** Uma base única (`ArcadeUiScene`) trata entrada, limpeza e transição com guarda anti-duplo-confirm; `?skipIntro=1` existe apenas para dev/testes.

## ADR-014: Relógio de Slot por Parede, Sem Máscaras WebGL e Texturas Procedurais Compartilhadas (`R04.03-V3`)
- **Contexto:** No Chrome headless (software) os slots da abertura duravam 3,8–4,2 s porque o Phaser limita o delta em frames longos; o `getPixelAlpha` do Phaser retornou valores inconsistentes; máscaras WebGL arriscam stencil.
- **Decisão:** Avançar slots e fade-out por `performance.now()`; ler alfa via `getImageData`; implementar o "brilho que passa" por polígonos recortados (`ClippedShine`) em `Graphics` com blend `ADD`; gerar texturas de FX uma única vez (`ensureUiTextures`).
- **Consequência:** Slots medidos em 2997–3140 ms; nenhum vazamento em 10 ciclos de navegação.

## ADR-015: Identificação via `<input>` DOM, Preferências Locais e Sem Coleta Externa (`R04.03-V3`)
- **Decisão:** Usar `DOMElement` do Phaser para digitação real (`keydown` com `stopPropagation`, `keyup` livre), foco automático (repetido após 1 frame), nome sanitizado (≤ 16) enviado ao `SessionStateSystem` existente (sem duplicá-lo) e salvo em `localStorage` junto com volumes/mudo/CRT/movimento reduzido (`bugbusters.ui.settings.v1`). Nenhum dado é enviado a serviços externos. Movimento reduzido: override explícito > `prefers-reduced-motion`.

## ADR-016: Áudio Procedural Provisório e Escopo de Multiplayer/Ranking (`R04.03-V3`)
- **Decisão:** Efeitos e música provisória são sintetizados via Web Audio (nenhum arquivo, nenhuma música comercial, sem questões de licença); respeita autoplay (efeitos descartados com contexto suspenso; sem filas); uma única instância de música. **Multiplayer** e **Ranking** mostram "AINDA NÃO IMPLEMENTADO" sem dados simulados (planejados para a R06). Não adicionar **SAIR** ao menu web.
- **Errata registrada (sem alteração de balanceamento):** HP do Mark = **125** no código/R03; os documentos da R03-C2 citam "120" por erro de transcrição.

## ADR-017: Durabilidade de Props Destrutíveis e Hit-Test Dedicado (`R03-C3`)
- **Contexto:** No playtest, caixas/paletes/caixotes/hidrante marcados como `destructible` não quebravam: os props não tinham `destructibleFrames` (e o hidrante apontava para frames inexistentes), então `onHitByAttack` nunca avançava o estado.
- **Decisão:** `StagePropEntity` passa a ter `maxHp`/`hp` e estados `INTACT → CRACKED → DAMAGED → DESTROYED`. Golpe básico = 1 unidade, especial = 99 (`propBreakPower`); no máximo 1 hit por `swingId` por prop. Hit-test usa o footprint do prop inflado (8 px em x, 10 px em y). Ao destruir: `isBroken` ⇒ colisão removida, detritos (`debrisKind`), poeira/faíscas, tremor curto de câmera, SFX `propHit`/`propBreak` e drop. Props sólidos (floreiras, banco, lixeira, cones, carros) continuam **imunes por design**. `validateDestructibleConfig` registra `console.error` se frames estiverem ausentes.
- **Consequência:** Golpes básicos e especiais quebram props de qualquer lado; nenhum fade falso.

## ADR-018: Atlas "Text-Safe" (`__left`) para Texto Embutido nos Sprites (`R03-C3`)
- **Contexto:** Textos (JAVA, JS, `</>`, "400", `<REQ>`) estão pintados nos frames dos atlas; `setFlipX(true)` os espelhava. Labels dinâmicos (Phaser `Text`) nunca foram espelhados.
- **Decisão:** Gerar offline (`scripts/process-text-safe-atlases-r03-c3.py`) variantes `__left` dos 5 atlases afetados (3 heróis, HTTP400, REQ Spammer): frame espelhado, com cada retângulo de texto substituído pelos pixels originais não espelhados na posição espelhada. `applyTextSafeFacing` troca a textura para a variante `__left` ao virar à esquerda (sem `flipX`); atlases sem texto continuam usando `flipX`.
- **Consequência:** Sprite gira, texto nunca é espelhado, alinhamento do label preservado. Limitação herdada: o "<JSON>" do Mark aparece cortado ("<JSC") no frame original do atlas (defeito de arte pré-existente, fora do escopo) — **resolvida na ADR-021 (R04.04)**.

## ADR-019: Causa-Raiz do Input Desalinhado — `#app` com `display:flex` e Container DOM do Phaser (`R04.04`)
- **Contexto:** O `<input>` de identificação aparecia deslocado e estourava a borda direita fora de 1280×720. O Phaser posiciona o `DOMElement` dentro de `game.domContainer`, cujo `ScaleManager.refresh()` aplica `transform: scale(k)` com `transform-origin: left top` e copia `marginLeft/Top` do canvas; ele **assume que a origem do container é o canto superior esquerdo do pai**. O `#app` era `display:flex` com centralização: o container (largura não escalada, 1280 px) era centralizado pelo flex, enquanto o canvas era centralizado pelo `autoCenter` — as duas origens divergiam sempre que a viewport ≠ 1280×720. Além disso, `DOMElement` com `origin 0.5` usa o tamanho CSS do elemento (não o escalado), gerando mais 17 px de erro mesmo em 1280×720.
- **Decisão:** (1) `#app` passa a `position:relative; display:block; width:100vw; height:100vh/100dvh; overflow:hidden` (sem flex), deixando só o `Scale.FIT + CENTER_BOTH` do Phaser centralizar; (2) o campo é envolvido em um `<div>` de largura exata `PANEL_W` × altura fixa e adicionado com `setOrigin(0, 0)` nas coordenadas lógicas do painel; (3) **nenhum offset fixo por resolução**.
- **Consequência:** Largura e alinhamento idênticos aos botões em 9 viewports (1280×720, 1920×1080, 1366×768, 1000×800, 1600×700, 2560×1080, DPR 2, mobile paisagem 844×390/932×430), no redimensionamento ao vivo e em tela cheia real; sem `<input>`/nós residuais após sair.

## ADR-020: `CharacterSelectScene` Evoluída — Atributos Derivados do Config, Prévias Apenas Visuais (`R04.04`)
- **Decisão:** Evoluir a cena existente (sem cena paralela) em 1280×720: Carlos | Robério (centro) | Mark, atlases oficiais R03 com `applyTextSafeFacing`, plataformas individuais, destaque/dimming (`DIMMED_TINT`), entrada escalonada, IDLE real. A seleção inicial usa o herói da sessão (não imposto). Atributos vêm de `src/game/config/heroStats.ts`, que **lê** `heroesConfig.ts` (HP `combat.maxHp`; Força = `attack1+2+3Damage`; Velocidade `moveSpeedX`; Alcance `combat.attackReachX`; Especial `combat.specialDamage`). Barra: `ratio = max(0.06, valor / maiorValorDoElenco)`. Não existe resistência/defesa no gameplay ⇒ HP é exibido como **"HP / RESISTÊNCIA"** (sem barra independente). Mark = 125 HP (sem mudar balanceamento). Especiais oficiais conferidos entre GDD, `heroesConfig.ts` e a UI: Stack Overflow, Hotfix Relâmpago, Onda Sonora Bass.
- **Prévias:** botões/teclas (Z/X, gamepad X/Y, toque) tocam ATTACK_1→2→3 / SPECIAL **somente no sprite da seleção** e voltam ao IDLE; sem dano, recurso, pontuação, cooldown ou combate. Trocar de herói cancela a prévia.
- **Fluxo:** Confirmar → `sessionState.setSelectedHero` → VICTORY + contagem 3-2-1-GO! (`CHARACTER_SELECT_CONFIG`, 620 ms/passo, 420 ms em movimento reduzido) → `Stage01Scene`. ESC/B/CANCELAR cancela a contagem; `phase` + `leaving` + `countdownToken` impedem confirmação duplicada; ESC/VOLTAR retorna ao menu sem reiniciar a abertura.
- **Consequência:** Nenhum constante de balanceamento duplicado; limpeza total ao sair (0 tweens, 0 timers, 0 filhos).

## ADR-021: Correção do Texto `<JSON>` do Mark por Restauração a partir do Original (`R04.04`)
- **Contexto:** Em `attack_json_burst_03` o efeito era cortado em "<JSO" porque a normalização R02 (célula 560 px, âncora 137, borda direita u=623) foi reaproveitada pela R03-C1 com escala 0,35. O original `assets/originals/mark_sheet.png.jpeg` contém o efeito completo (não toca a borda da célula).
- **Decisão:** `scripts/fix-mark-json-vfx-r04-04.py` (determinístico/idempotente) reconstrói **somente** esse frame a partir dos pixels originais com a mesma escala (161/460) e pivot `(0.5, 1.0)`; novo frame 272×220 em célula livre (960,1760); stray de 1 px à esquerda removido; o `__left` é regenerado com a máscara de texto (pixels não espelhados). Nenhum outro frame/entrada JSON foi alterado (comprovado por `scripts/compare-mark-json-vfx-r04-04.py`).
- **Consequência:** `<JSON>` completo e legível nas duas direções.

## ADR-022: Artefatos de Teste por Variável de Ambiente (`R04.04`)
- **Decisão:** `R03C3_ART_DIR` (scripts R03-C3) e `R04_ART_DIR` (`validate-r04-arcade.mjs`) redirecionam as saídas, preservando relatórios anteriores; scripts de regressão migrados para o novo fluxo de seleção (Robério central/inicial; Carlos ←, Mark →; contagem).

## ADR-023: Invariante "Jogador Primeiro" — `ArenaBoundsController` (`R03-C4`)
- **Contexto:** `setArenaBounds` aplicava o novo intervalo à câmera e à colisão imediatamente; com o herói atrás do novo limite esquerdo (eventos de Renata/João/onda 2) ele ficava fora da tela (screenX negativo) e a colisão rejeitava até o passo de volta (softlock permanente). Causa e evidências: `artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE/CAMERA_SOFTLOCK_ROOT_CAUSE.md`.
- **Decisão:** `ArenaBoundsController`: expansão de limites é imediata; restrição avança como **catraca monotônica** conforme o herói entra (folga `ARENA_LEAD_PX = 110`); a câmera e a colisão usam o limite **efetivo**; guarda de viewport mantém o herói visível; sem teletransporte, sem desligar colisão, sem atravessar cancelas.
- **Consequência:** Matriz 3 heróis × 3 posições (120/120) sem quadro com herói fora da tela.

## ADR-024: Ciclo de Vida Reutilizável de NPCs de Evento e Tempo de Diálogo Centralizado (`R03-C4`)
- **Decisão:** `NpcEventController` (ENTERING → APPROACHING → PRESENTING → ACTIVE → FAREWELL → LEAVING → COMPLETED) com relógio próprio (congela na pausa), fila de falas, cues de mecânica desacoplados da narrativa e permanência mínima (Renata 20 s, João 25 s, Luciano 20 s, ≥ 5 s após a última fala; entrada não conta). Tempos em `dialogueTimingConfig.ts` (mín. 5 s, 12 car/s, +1 s, máx. 12 s, intervalo 0,8 s; segmentação preservando conteúdo). Renata só dispara após João concluir. Falas existentes preservadas; falas novas só com aprovação do PO (`ENABLE_PO_SUGGESTED_LINES = false`).
- **Decisão pendente do PO:** `earlyExit` dispensa a permanência mínima quando a área foi limpa/herói passou do NPC (ver `NPC_LIFECYCLE_SPEC.md` §2.3).
- **Consequência:** Política única para NPCs de qualquer fase; conserta o empilhamento de ondas que impedia Carlos de concluir a Fase 1 (`CARLOS_GAMEPLAY_DIAGNOSTIC.md`).

## ADR-025: Camada Mobile na Mesma Engine — Entrada por Toque, Layout Adaptativo (`R03-C4`)
- **Decisão:** `VirtualPadOverlay` (joystick de 8 direções ou D-pad, ATAQUE/PULO/ESPECIAL/CORRER/PAUSA) alimenta o `InputAdapter` via `TouchInputSource` com multitouch por `pointer.id` (`activePointers: 6`); `MobileEnvironment` detecta toque primário, mostra "gire o dispositivo" em retrato (pausa sem perder a sessão) e libera todos os comandos em blur/hidden/cancel/rotação/pausa/Game Over. Layout de toque quando `isTouchPrimaryDevice() || escala < 0,9` (alvos ≥ 44 px CSS), desktop inalterado. Opções persistentes em `localStorage` (tipo de movimento, opacidade, tamanho, zona morta, sensibilidade, exibição).
- **Consequência:** Mesmo código/regras/balanceamento em desktop e celular. Validado só em emulação Chrome (`MOBILE_DEVICE_VALIDATION_PENDING`).

## ADR-026: Correções de Plataforma Descobertas na Validação Mobile (`R03-C4`)
- (1) **ScaleManager do Phaser** não recalcula após rotação (o handler usa `parentSize` antigo e `getParentBounds()` consome a mudança): `scheduleScaleRefresh` força `getParentBounds()+refresh()` (rAF e 120/400/900 ms). (2) **Hit-test de filhos de container**: não herdam `scrollFactor` do container; com câmera rolada as áreas ficavam deslocadas ⇒ `setScrollFactor(0)` em cada filho interativo (modais, botão do HUD). (3) Botões de modal em layout de toque ≥ 48 px CSS (teto 96 lógicos). (4) `ArcadeAudio.tryResume()` cobre `'interrupted'` (iOS) e é acionado por gestos globais/`visibilitychange`.

## ADR-027: Telemetria de Dano Somente-Leitura (`R03-C4`)
- `HeroEntity.damageLog` (limite 400) registra fonte, quantidade, HP após e posições; `receiveDamage` ganhou parâmetro opcional `source`. **Não altera** gameplay/balanceamento; exposta em `getState().damageLog` para diagnósticos (`scripts/diagnose-r03-c4-gameplay.mjs`).

## ADR-028: Variáveis de Ambiente de Artefatos e Scripts LAN (`R03-C4`)
- `R0404_ART_DIR`, `R03C2_ART_DIR` (somando-se a `R03C3_ART_DIR`/`R04_ART_DIR`) preservam relatórios de rodadas anteriores. `pnpm dev:lan` / `pnpm preview:lan` expõem o jogo na rede local para teste no celular (`MOBILE_PLAYTEST_GUIDE.md`).

## ADR-029: Fase seguinte por configuração, sem clonar `Stage01Scene` (`R05`)
- **Decisão:** `Stage02Scene` é uma cena própria que reusa os sistemas da Fase 1. `campaignStageConfig.ts` guarda o contrato (mapa, sprint, próxima cena) para as fases 3–6, sem registrar essas cenas.
- **Consequência:** A Fase 3 entra preenchendo um slot e uma cena, sem copiar a máquina de progressão da Rua do Escritório.

## ADR-030: Substitutos oficiais para folhas ausentes e correção de texto no pipeline (`R05`)
- **Decisão:** Não redesenhar personagens. Sem `enemy_NullPointer_hound_sheet.png` e sem folha nomeada de Vírus de Memória, a Fase 2 usa `enemy_digital_serpent_sheet.png` (Null Pointer) e `enemy_digital_specter_sheet.png` (Vírus de Memória). O Golem usa `boss_02_golem_escopo_sheet.png`.
- **Decisão:** O pipeline `process-assets-r05-stage02.py` corrige, na arte processada, `ENCORER` → `ERRO`, `Desenvollimento` → `DESENVOLVIMENTO`, `Infraestruura` → `INFRAESTRUTURA` e `PHASE 2` → `FASE 2`. Os originais permanecem intactos. Placas com texto legível não recebem `flipX`.
- **Consequência:** A rodada fica `PARTIAL` até existirem as folhas nomeadas. O panorama não é carregado como cenário.

## ADR-031: Stage Clear preserva a campanha; acesso de desenvolvimento não altera o menu (`R05`)
- **Decisão:** `noteStageClear` grava pontuação e `pendingStage = 2`. `beginNewRun` zera a campanha. Enter no Stage Clear da Fase 1 abre a Fase 2. `?devStage=2` (tecla `2` ou `autostart=1`) chama `armDevStage(2)` e não adiciona rótulo ao menu homologado.
- **Consequência:** Herói, identificação e pontuação seguem o GDD. A suíte do menu (`MAIN_LABELS`) continua válida.

## ADR-032: Armas coletáveis não alteram o balanceamento dos heróis (`R05`)
- **Decisão:** Teclado e notebook PLAC entram como estoque de `THROWN_GEAR` no próximo golpe. Não mudam HP, dano base nem velocidade dos heróis. O Golem permanece na ordem de grandeza do Capitão Timeout (`340 HP`).
- **Consequência:** Playtests da Fase 2 não ficam mais fáceis por buff de personagem.

## ADR-033: Progressão não espera a despedida do NPC (`R05-C1`)
- **Decisão:** Conclusão narrativa, conclusão das mecânicas, conclusão do combate e liberação de câmera são sinais separados. `markGameplayClear` libera a fase quando a mecânica do João e a onda dele acabaram. `getState('joao') === 'COMPLETED'` não é mais condição de progressão. A Renata só nasce com essa onda já limpa (sem o atalho `hx >= 3380`).
- **Consequência:** O NPC ainda fala, solta balões e pode se despedir. Quando a mecânica e a onda dele terminam, a despedida começa sem os 25 s de permanência e sem os 5 s finais, mesmo que o jogador ainda esteja por perto. Andar para além do sprite durante o combate não encerra o evento. Cues ainda não disparados não são cancelados.

## ADR-034: Luciano emergencial provisório (`R05-C1`)
- **Decisão:** O Rádio RDM continua manual. Além dele, uma intervenção por fase pode ocorrer se o HP ficar em 25% ou menos, com pelo menos 3 inimigos a até 320 px, por 3 segundos seguidos. Não ocorre em chefão, nem duas vezes, nem sem faixa de veículos no mapa. Números em `lucianoSupportConfig.ts`, marcados como provisórios para o PO. Não mudam atributos de herói.
- **Consequência:** Sem percurso compatível, o Luciano não aparece. A Fase 2 não tem faixa e portanto não tem blindado.

## ADR-035: Percurso veicular explícito (`R05-C1`)
- **Decisão:** O blindado não usa `hero.groundY`. A Fase 1 declara `vehiclePaths` com rodas em `laneY` 656 (rua) e o Luciano a pé em `sidewalkY` 498. Obstáculos altos e portões fechados cortam o trecho. O alcance do atropelamento acompanha essa faixa.
- **Consequência:** Fases sem `vehiclePaths` não recebem suporte veicular.

## ADR-036: Complemento artístico da Fase 2 entra sem reconstruir o mapa (`R05-C2`)
- **Decisão:** Null Pointer e Vírus de Memória passam a sair das folhas oficiais, no mesmo atlas e com os mesmos atributos. O horizonte distante usa scroll 0,28 e não é repetido. Janelas, luminárias e vasos entram como camada própria, no scroll do mapa, com profundidade atrás do herói. Colunas, grades e oclusores baixos ficam no atlas e fora do caminho.
- **Consequência:** Digital Serpent e Digital Specter deixam de representar esses inimigos. A Fase 3 não começa. O pacote dela permanece só como original.

## ADR-039: Parede contínua e saída de NPC antes da arena (`R05-STAGE02-C5`)
- **Decisão:** A parede da Fase 2 é uma sequência encostada por zona (estação, corredor envidraçado, sala de guerra). As portas ocupam um vão e somem ao abrir, sem trocar por uma folha mais estreita. O vidro é entardecer liso, sem skyline e sem janela flutuante na frente da cena. `eventHorizonX` (Fase 1: 4760, Fase 2: 4140) impede João, Renata e Luciano de entrar na arena. A saída é caminhando para trás e o sprite só sai quando deixa a tela.
- **Consequência:** Colisão, atributos, Golem, Stage Clear e a progressão não mudam. A Fase 3 não começa.

## ADR-038: Polish visual da Fase 2 (`R05-STAGE02-C4`)
- **Decisão:** As portas de zona ficam na linha da parede, com a mesma colisão de antes. As janelas deixam o skyline repetido e passam a mostrar um entardecer liso. A quebra de props do escritório usa caixa de arquivo, não a caixa de madeira. Pausa, game over e Stage Clear compartilham o painel chanfrado do menu.
- **Consequência:** Progressão, atributos, João, Luciano, blindado e a Fase 1 não mudam. A Fase 3 não começa.

## ADR-037: Stage Clear único para as seis fases (`R05-STAGE02-C3`)
- **Decisão:** `StageClearOverlay` substitui o modal de vitória das Fases 1 e 2. A tipografia e a paleta são as do menu oficial. O catálogo traz título e chefão oficiais das seis fases. A contagem de 10 s começa depois da apresentação, congela em retrato ou aba oculta, e a transição ocorre uma vez. Enter, toque e gamepad avançam na hora, depois de ignorar o comando que ainda vinha da fase. A Fase 1 abre a Fase 2 com herói, nome e pontuação. Sem cena implementada, o destino é o menu e a campanha permanece. A Fase 6 encerra a campanha em vez de apontar uma fase seguinte.
- **Consequência:** Combate, mapas, NPCs e atributos não mudam. As Fases 3 a 6 ainda não têm cena. O desenho de pausa e game over foi unificado ao menu na C4.

