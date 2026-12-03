# BREAKABLES_AUDIT — R03-C3-STAGE01-BREAKABLES-UI-FIX

## 1. Causa raiz

Os 6 props marcados `destructible: true` em `public/assets/maps/stage01_map.json` **não tinham `destructibleFrames`**. `StagePropEntity.onHitByAttack` só avançava o estado quando havia frames, então nenhum golpe tinha efeito. Além disso:

- O hidrante apontava para frames inexistentes no atlas.
- Dois props da Zona 3 (`prop_z3_crate_key`, `prop_z3_case_cafe_boss`) usavam um frame que não era o intacto.
- A área de colisão do golpe era testada contra o footprint exato do prop, sem folga.

## 2. Correção

| Item | Antes | Depois |
|---|---|---|
| Durabilidade | inexistente | `maxHp = 3`, `hp`, `hitCount` |
| Estados | só `INTACT` | `INTACT → CRACKED → DAMAGED → DESTROYED` |
| Golpe básico | sem efeito | 1 unidade de dano |
| Golpe especial | sem efeito | 99 unidades (`propBreakPower`), destrói em 1 golpe |
| Multi-hit | n/a | no máximo 1 hit por `swingId` por prop |
| Hit-test | footprint exato | footprint inflado em 8 px (x) e 10 px (y), via `getHitTestRect()` |
| Colisão | sempre sólida | `isSolidForHero` retorna `false` quando `isBroken` |
| Estado destruído | n/a | frame `*_04`/`destroyed`, escombros, drop |
| VFX | n/a | shake do prop, lascas, poeira, faíscas, tremor curto de câmera (90 ms / 0,0025) |
| SFX | n/a | `propHit` e `propBreak` (Web Audio, `ArcadeAudio`) |
| Validação | n/a | `validateDestructibleConfig` emite `console.error` se faltarem frames ou se não existirem no atlas |
| Fonte de dano | só `HeroEntity` básico | `notifyAttackAt(rect, swingId, {units, sourceX, isSpecial})` para golpes básicos e especiais |

Frame exibido: `hp <= 0 ? n-1 : min(n-2, max(1, ceil(perdido * (n-1))))`.

## 3. Os 6 props destrutíveis (`category: DESTRUCTIBLE`)

| id | Tipo | Zona | x / groundY | Frames (intacto → destruído) | maxHp | debrisKind | Drop / pós-destruição |
|---|---|---|---|---|---|---|---|
| `prop_z1_crate_coffee` | Caixa | 1 | 1350 / 498 | `destruct_crate_01..04` | 3 | WOOD | `CAFE_EXPRESSO` |
| `prop_z1_hydrant` | Hidrante | 1 | 1480 / 494 | `hydrant_intact_01`, `hydrant_dmg_02`, `hydrant_dmg_03`, `hydrant_destroyed_01` | 3 | HYDRANT | gêiser de água que atinge inimigos próximos (comportamento da R03-C2 mantido, agora disparado ao destruir); sem item |
| `prop_z2_crate_dock_heal` | Palete | 2 | 3890 / 496 | `destruct_pallet_01..04` | 3 | WOOD | `LANCHE_MADRUGADA` |
| `prop_z2_case_rdm` | Maleta tática | 2 | 4140 / 496 | `destruct_case_01..04` | 3 | METAL | `RADIO_RDM` |
| `prop_z3_crate_key` | Caixa | 3 | 5190 / 496 | `destruct_crate_01..04` | 3 | WOOD | `CHAVE_CONSENTIMENTO` |
| `prop_z3_case_cafe_boss` | Maleta | 3 | 6120 / 496 | `destruct_case_01..04` | 3 | METAL | `CAFE_EXPRESSO` |

Regra aplicada: 3 golpes básicos (ou 1 especial) destroem; o combo completo de 3 golpes destrói a caixa.

## 4. Imunidades (documentadas, por design)

Não são destrutíveis, mantêm colisão e permanecem íntegros após golpes (validado no cenário S8):

| Props | Categoria | Justificativa |
|---|---|---|
| Jardineiras | `LOW_OBSTACLE` | Barreira baixa estrutural, o herói pode saltar. Parte do level design aprovado. |
| Banco | `LOW_OBSTACLE` | Idem. |
| Lixeira | `LOW_OBSTACLE` | Idem. |
| Cones | `LOW_OBSTACLE` | Sinalização, delimita a rota de combate. |
| Carros e base (`prop_*_car_*`, `base`) | `HIGH_OBSTACLE` | Obstáculo alto estrutural; destruí-los abriria atalhos no level design (fora do escopo). |
| Crateras e bueiro | `GROUND_HAZARD` | Perigo de solo (buraco), não é prop quebrável. |

Grades e portões de progressão não são props `DESTRUCTIBLE` e permanecem intactos.

Nenhuma colisão de prop sólido foi removida. Nenhum fade visual substitui a quebra.

## 5. Validação (3 heróis)

Script: `scripts/validate-r03-c3-breakables.mjs <hero>`, em Chrome real, com teclas reais (`Input.dispatchKeyEvent`). Teleporte e free roam são usados apenas para posicionar cenários unitários.

| Cenário | Róberio | Carlos | Mark |
|---|---|---|---|
| S1 golpe frontal reduz durabilidade e racha | PASS | PASS | PASS |
| S2 combo completo destrói a caixa, escombros e drop | PASS | PASS | PASS |
| S3 caixa destruída deixa de bloquear | PASS | PASS | PASS |
| S4a caixa intacta bloqueia | PASS | PASS | PASS |
| S4b golpes pelo lado oposto (direita → esquerda) | PASS | PASS | PASS |
| S4c herói atravessa depois da quebra | PASS | PASS | PASS |
| S5 especial destrói o palete | PASS | PASS | PASS |
| S6 especial destrói a maleta | PASS | PASS | PASS |
| S7 hidrante quebra com combo e dispara o gêiser | PASS | PASS | PASS |
| S8 não destrutíveis seguem íntegros e sólidos | PASS | PASS | PASS |
| S9 especial destrói a maleta da arena | PASS | PASS | PASS |
| S10 os 6 destrutíveis quebram em gameplay real | PASS | PASS | PASS |

Resultados brutos: `breakables_results_<hero>.json`. Evidências: `evidencias/01_caixa_antes_depois_3_herois.png`, `evidencias/02_demais_props_antes_depois.png`, `videos/BREAKABLES_ROBERIO.gif/.mp4`, `screenshots/crate_*`, `pallet_*`, `case_*`, `hydrant_*`.
