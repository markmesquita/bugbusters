# MAPA TÉCNICO DE COLISÕES 2.5D — R03 (`COLLISION_MAP.md`)

## 1. Arquitetura de Colisores Separados (Seções 7, 12 e 13)

O sistema físico e de combate 2.5D separa rigorosamente três tipos de retângulos por entidade, nunca utilizando o tamanho integral do sprite (`220 × 200 px`) como colisor físico:

1. **Colisor Físico de Pés no Solo (`Footprint / FootBox`):**
   - **Heróis:** `38 × 14 px` centrado em `(groundX, groundY)`.
   - **Inimigos:** `32 × 12 px` centrado em `(groundX, groundY)`.
   - **Capitão Timeout:** `46 × 16 px` centrado em `(groundX, groundY)`.
   - Usado exclusivamente no plano `(groundX, groundY)` para testar limites caminháveis, paredes, portões fechados e bases de objetos.

2. **Hurtbox de Recebimento de Dano (`HurtBox`):**
   - **Heróis:** `48 × 115 px` posicionado acima dos pés (`groundY - jumpHeightZ - 115`).
   - **Bug de Sintaxe:** `48 × 68 px`.
   - **Erro 400 / Spammer de Requisição:** `48 × 112 px`.
   - **Capitão Timeout:** `68 × 148 px`.

3. **Hitbox Ativa de Ataque (`ActiveHeroAttack.hitRect`):**
   - Ativa exclusivamente durante a janela ativa do golpe (`20% <= elapsedRatio <= 82%` da duração do ataque).
   - Possui `swingId` incremental único por golpe para impedir múltiplas aplicações indevidas de dano no mesmo ataque.
   - Exige alinhamento de profundidade `|attacker.groundY - target.groundY| <= depthToleranceY` (`28..36 px` nos ataques básicos).

---

## 2. Faixas Caminháveis por Segmento (`walkableBands`)

A movimentação em profundidade (`groundY`) não é um retângulo uniforme; ela respeita os recuos reais das fachadas, quiosques, cafeteria e portaria em `public/assets/maps/stage01_map.json`:

| Segmento X (`minX .. maxX`) | Limite `minY` (Topo da Calçada) | Limite `maxY` (Meio-fio / Rua) | Descrição Contextual |
|---|---:|---:|---|
| `0 .. 285` | `495` | `694` | Calçada inicial (Zona 1 Oeste) |
| `285 .. 405` | `518` | `694` | Recuo frontal do Quiosque Digital Worker |
| `405 .. 575` | `492` | `694` | Calçada entre Quiosque e Cafeteria |
| `575 .. 925` | `534` | `694` | Calçada em frente às mesas e toldo da Cafeteria |
| `925 .. 1820` | `494` | `694` | Calçadão amplo em frente ao prédio da PLAC |
| `1820 .. 3680` | `498` | `694` | Pátio do Estacionamento e Corredores entre Veículos (Zona 2) |
| `3680 .. 4120` | `524` | `694` | Acesso à Portaria Principal e Catracas (Zona 3) |
| `4120 .. 5504` | `506` | `694` | Arena Principal do Capitão Timeout (Portaria PLAC) |

---

## 3. Colisores Arquitetônicos Estáticos (`staticColliders`)

Todos os muros, fachadas e grades altas possuem `blocksJump: true`, impedindo que o jogador atravesse paredes ou grades mesmo saltando (`jumpHeightZ > 0`):

| ID | Tipo | Retângulo `(x, y, w, h)` | `blocksJump` |
|---|---|---|:---:|
| `wall_z1_start` | `wall` | `(0, 200, 285, 292)` | `true` |
| `arch_digital_worker_kiosk` | `architecture` | `(285, 220, 120, 295)` | `true` |
| `wall_z1_between_kiosk_cafe` | `wall` | `(405, 200, 170, 290)` | `true` |
| `arch_cafeteria_patio` | `architecture` | `(575, 200, 350, 330)` | `true` |
| `arch_plac_office_facade` | `architecture` | `(925, 180, 895, 310)` | `true` |
| `wall_z2_parking_back` | `fence` | `(1820, 200, 1860, 295)` | `true` |
| `arch_z3_gatehouse_wall` | `architecture` | `(3680, 180, 440, 340)` | `true` |
| `arch_z3_arena_backwall` | `wall` | `(4120, 180, 1384, 322)` | `true` |

---

## 4. Portões e Cancelas Dinâmicos (`dynamicGates`)

| ID | Zona | Posição `(x, groundY)` | Colisor Fechado `(x, y, w, h)` | Estado Inicial | Regra de Abertura / Fechamento |
|---|---|---|---|---|---|
| `gate_zone1_barrier` | Divisa Z1 ➔ Z2 | `(1790, 560)` | `(1755, 490, 70, 205)` | **Fechado** | Abre automaticamente ao derrotar as 2 ondas da Zona 1 (`ZONE1_CLEARED`) |
| `gate_zone2_boom` | Divisa Z2 ➔ Z3 | `(3670, 560)` | `(3635, 490, 70, 205)` | **Fechado** | Abre após os eventos de João/Renata e derrota dos inimigos do Estacionamento (`ZONE3_UNLOCKED`) |
| `gate_zone3_arena` | Entrada Arena Z3 | `(3980, 565)` | `(3945, 490, 70, 205)` | **Aberto** | Fecha atrás do herói ao entrar na Arena (`hx >= 4040`, `BOSS_INTRO`) |
| `gate_stage01_exit` | Saída Fase 1 | `(5280, 565)` | `(5245, 490, 75, 205)` | **Fechado** | Abre imediatamente após derrotar o **Capitão Timeout** (`BOSS_DEFEATED`) |

---

## 5. Footprints de Objetos Sólidos e Destrutíveis (`props`)

Cada veículo e objeto de cenário utiliza apenas o footprint da sua base no solo (`footprint.w × footprint.h`), permitindo ordenação visual `depth = groundY` e contorno completo por trás (`hero.groundY < prop.groundY`) e pela frente (`hero.groundY > prop.groundY`):

| ID | Objeto | Posição `(x, groundY)` | Footprint `(w × h)` | Destrutível | Item / Efeito ao Quebrar |
|---|---|---|---|:---:|---|
| `prop_z1_hydrant_01` | Hidrante Calçadão Oeste | `(500, 582)` | `36 × 18` | Sim (4 estágios) | **Gêiser de Água** (dano e knockback em inimigos próximos) |
| `prop_z1_bench_01` | Banco de Madeira | `(740, 648)` | `96 × 22` | Não | Obstáculo contornável |
| `prop_z1_crate_coffee` | Caixa de Suprimentos | `(1120, 562)` | `48 × 22` | Sim (4 estágios) | Drop: **Café Expresso (+35% HP)** |
| `prop_z1_hydrant_02` | Hidrante Calçadão Leste | `(1380, 618)` | `36 × 18` | Sim (4 estágios) | **Gêiser de Água** |
| `prop_z1_tech_case` | Case Técnico PLAC | `(1640, 558)` | `54 × 24` | Sim (4 estágios) | Drop: **Chave de Consentimento (8s Invencível + 2x Dano)** |
| `prop_z2_sedan_white` | Sedan Estacionado (Vaga 78) | `(2160, 558)` | `168 × 38` | Não | Veículo sólido contornável por cima (`y < 539`) e por baixo (`y > 577`) |
| `prop_z2_pickup_red` | Picape Estacionada | `(2480, 642)` | `176 × 40` | Não | Veículo sólido contornável por cima (`y < 622`) e por baixo (`y > 662`) |
| `prop_z2_crate_rdm` | Caixa RDM de Emergência | `(2660, 638)` | `48 × 22` | Sim (4 estágios) | Drop: **Rádio RDM** (Aciona Luciano PO + Blindado PLAC) |
| `prop_z2_suv_silver` | SUV Prata (Vaga 80) | `(2920, 562)` | `174 × 40` | Não | Veículo sólido contornável |
| `prop_z2_forklift` | Empilhadeira de Serviço | `(3380, 548)` | `110 × 34` | Não | Obstáculo sólido contornável |
| `prop_z3_hydrant_arena` | Hidrante da Arena | `(4380, 560)` | `36 × 18` | Sim (4 estágios) | **Gêiser de Água** na Arena do Chefão |
| `prop_z3_pallet_snack` | Pallet da Madrugada | `(4680, 642)` | `64 × 24` | Sim (4 estágios) | Drop: **Lanche da Madrugada (+80% HP)** |
