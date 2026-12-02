# MATRIZ DE ANIMAÇÕES HOMOLOGADAS — R03 (`ANIMATION_MATRIX.md`)

## 1. Heróis Jogáveis (`hero_{roberio,carlos,mark}_r03_atlas`)

Cada folha base R03 (`1086 × 1448 px`, grade `6 colunas × 8 linhas = 48 frames`) foi normalizada em células simétricas de **`220 × 200 px`** com pivô cravado nos pés (`origin(0.5, 1.0)`), acrescida de **4 frames complementares compatíveis da R02** na 9ª linha (`52 frames RGBA` por herói).

| Linha / Origem | Estado (`HeroAnimationState`) | Chave Phaser (`animKey`) | Frames no Atlas | Quantidade | FPS | Repetição | Observações Técnicas |
|---|---|---|---|:---:|---:|---|---|
| Linha 1 (R03) | `IDLE` | `{hero}:idle` | `idle_01..idle_06` | 6 | 6 | Loop (`-1`) | Repouso permanente com respiração contínua |
| Linha 2 (R03) | `WALK` | `{hero}:walk` | `walk_01..walk_06` | 6 | 10 | Loop (`-1`) | Caminhada horizontal e diagonal em profundidade |
| Linha 3 (R03) | `RUN` | `{hero}:run` | `run_01..run_06` | 6 | 14 | Loop (`-1`) | Corrida independente (`SHIFT`, `C` ou duplo toque `◀/▶`) |
| Linha 4 (R03) | `ATTACK_1` | `{hero}:attack_1` | `attack1_01..attack1_06` | 6 | 14 | Não (`0`) | Golpe 1 com preparação, janela ativa (`20%..82%`) e recuperação |
| Linha 5 (R03) | `ATTACK_2` | `{hero}:attack_2` | `attack2_01..attack2_06` | 6 | 14 | Não (`0`) | Golpe 2 com arma característica |
| Linha 5 + R02 | `ATTACK_3` | `{hero}:attack_3` | `attack2_01, attack2_02, {finisher_r02}×2, attack2_05, attack2_06` | 6 | 13 | Não (`0`) | Finalizador do combo básico com knockback ampliado |
| Linha 4/8 + R02 | `SPECIAL` | `{hero}:special` | `attack1_01, {special_r02}×3, victory_04, victory_06` | 6 | 11 | Não (`0`) | Golpe Especial do GDD (*Stack Overflow* / *Hotfix Relâmpago* / *Onda Sonora Bass*) |
| Linha 6 (R03) | `JUMP` | `{hero}:jump` | `jump_01..jump_06` | 6 | Físico Z | Não (`0`) | Sincronizado dinamicamente com `velocityZ` (subida `jump_02`, ápice `jump_03`, descida `jump_05`, pouso `jump_06`) |
| Linha 6 + 4 | `JUMP_ATTACK` | `{hero}:jump_attack` | `jump_03, attack1_03, attack1_04, jump_05` | 4 | 14 | Não (`0`) | Ataque aéreo durante o salto |
| Linha 7 (R03) | `HURT` | `{hero}:hurt` | `hurt_01..hurt_06` | 6 | 12 | Não (`0`) | Reação imediata a dano leve ou Balão de Escopo |
| Linha 7 + R02 | `KNOCKDOWN` | `{hero}:knockdown` | `hurt_02, hurt_04, knockdown_02×2, getup_03` | 5 | 7 | Não (`0`) | Queda pesada ao solo e recuperação |
| Linha 8 (R03) | `VICTORY` | `{hero}:victory` | `victory_01..victory_06` | 6 | 8 | Não (`0`) | Celebração e empunhadura de equipamento |

---

## 2. Diferenciação Real de Atributos entre os Três Heróis (GDD)

| Herói | HP Máx | Caminhada (`X / Y`) | Corrida (`X / Y`) | Dano Combo (`1 / 2 / 3`) | Dano Especial | Alcance Horizontal (`attackReachX`) | Tolerância Profundidade (`attackDepthY`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Róberio** (*O Tanque Fullstack*) | `140` | `205 / 150 px/s` | `325 / 225 px/s` | `18 / 24 / 34` | `42` (*Stack Overflow*) | `92 px` | `34 px` |
| **Carlos** (*O Ágil*) | `110` | `268 / 196 px/s` | `420 / 290 px/s` | `12 / 15 / 22` | `30` (*Hotfix Relâmpago* + Dash) | `74 px` | `28 px` |
| **Mark** (*O Técnico Preciso*) | `125` | `235 / 172 px/s` | `368 / 255 px/s` | `15 / 19 / 27` | `32` (*Onda Sonora Bass* + Stun) | `112 px` | `36 px` |

---

## 3. NPCs da Fase 1 (`48 frames` cada)

| NPC | Atlas | Linhas Registradas (`6 frames` por linha) | Uso na Fase 1 |
|---|---|---|---|
| **Renata (Agile Master)** | `npc_renata_atlas` | `idle` (6 FPS), `walk` (10 FPS), `run` (12 FPS), `clipboard` (8 FPS), `kanban` (8 FPS), `offer_coffee` (8 FPS), `offer_snack` (8 FPS), `wave` (8 FPS) | Suporte na Zona 2: apresenta o quadro Kanban e entrega 2 **Cafés Expressos (+35% HP)** |
| **João (Client)** | `npc_joao_atlas` | `idle` (6 FPS), `walk` (10 FPS), `run` (12 FPS), `phone` (8 FPS), `watch` (8 FPS), `scope_walk` (10 FPS), `shout` (10 FPS), `wave` (8 FPS) | Evento na Zona 2: exige mudanças de escopo de última hora e dispara **Balões de Escopo** atordoantes |
| **Luciano (PO)** | `npc_luciano_atlas` | `idle` (6 FPS), `walk` (10 FPS), `run` (12 FPS), `clipboard` (8 FPS), `present_rdm` (8 FPS), `radio` (8 FPS), `command` (10 FPS), `wave` (8 FPS) | Acionado via **Rádio RDM**: autoriza a chamada emergencial e comanda a passagem do **Carro Blindado da PLAC** (`vehicle:plac_drive`, 14 FPS) |

---

## 4. Inimigos da Fase 1 (`48 frames` cada)

| Inimigo | Atlas | Prefixo Phaser | Linhas Registradas (`6 frames` por linha) | HP / Pontos | Comportamento |
|---|---|---|---|---:|---|
| **Bug de Sintaxe** | `enemy_green_beetle_atlas` | `enemy_beetle` | `idle`, `walk`, `run`, `attack1`, `attack2`, `hurt`, `rear_up`, `defeat` | `38 HP` / `150 pts` | Locomoção rastejante rápida (`148 px/s`), emerge dos bueiros de fibra óptica, mordida curta (`66 px`) |
| **Erro 400 (Bad Request)** | `enemy_http_400_atlas` | `enemy_http400` | `idle`, `walk`, `run`, `attack1`, `attack2`, `hurt`, `malfunction`, `defeat` | `64 HP` / `250 pts` | Movimentação mecânica pesada (`112 px/s`), golpe físico de maior impacto (`13 dmg`, alcance `78 px`) |
| **Spammer de Requisição `<REQ>`** | `enemy_purple_goblin_atlas` | `enemy_goblin` | `idle`, `walk`, `run`, `prep_req`, `throw_req`, `jump`, `hurt`, `defeat` | `52 HP` / `300 pts` | Mantém distância (`235 px`), prepara visualmente (`prep_req`, `440ms`) e arremessa projéteis independentes `<REQ>` (`throw_req`) |

---

## 5. Chefão da Fase 1 — Capitão Timeout (`boss_capitao_timeout_atlas`, `48 frames`)

| Linha | Chave Phaser | Frames | FPS | Repetição | Função no Combate Final |
|---|---|---|---:|---|---|
| Linha 1 | `boss_timeout:intro` | `intro_01..intro_06` | 8 | Não (`0`) | Apresentação dramática na Arena da Portaria Principal |
| Linha 2 | `boss_timeout:idle` | `idle_01..idle_06` | 6 | Loop (`-1`) | Postura de guarda e janela de vulnerabilidade (`VULNERABLE`) |
| Linha 3 | `boss_timeout:walk` | `walk_01..walk_06` | 10 | Loop (`-1`) | Perseguição tática na arena (`132 px/s`) |
| Linha 4 | `boss_timeout:slam` | `slam_01..slam_06` | 12 | Não (`0`) | Impacto pesado de ampulheta no solo (`24 dmg` + knockdown) |
| Linha 5 | `boss_timeout:punch` | `punch_01..punch_06` | 13 | Não (`0`) | Golpe direto com manopla ou disparo de pulso temporal (`TIME_PULSE`) |
| Linha 6 | `boss_timeout:time_freeze` | `time_freeze_01..time_freeze_06` | 10 | Não (`0`) | **Poder Temporal da Ampulheta**: congela o relógio da Sprint e desacelera o herói por `4.0s` (cooldown `12.0s`), abrindo janela `VULNERABLE` (`2.4s`, dano `1.5x`) |
| Linha 7 | `boss_timeout:hurt` | `hurt_01..hurt_06` | 12 | Não (`0`) | Reação a golpes fora de super-armadura |
| Linha 8 | `boss_timeout:defeat` | `defeat_01..defeat_06` | 8 | Não (`0`) | Colapso final (`+2500 pts`) e desbloqueio do portão de saída da Fase 1 |
