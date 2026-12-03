# HERO_STATS_TRACEABILITY — Atributos exibidos na seleção (R04.04)

Nenhum valor é digitado na UI. `src/game/config/heroStats.ts` **lê** `HEROES_CONFIG` (`src/game/config/heroesConfig.ts`), os mesmos campos que `HeroEntity`/combate usam em gameplay. A auditoria E2E (`scripts/validate-r04-04.mjs`, testes `S08_*`) recalcula os valores de forma independente (importa `heroesConfig.ts` dentro do navegador) e compara com o texto e com o preenchimento de cada barra.

## Fórmula de normalização
```
ratio = min(1, max(STAT_BAR_MIN_FILL, valor / maiorValorDoElenco))     STAT_BAR_MIN_FILL = 0.06
```
O "maior valor do elenco" é calculado dinamicamente sobre `HEROES_CONFIG` (o melhor herói em cada atributo enche 100%). Alterar um valor no config altera a barra automaticamente. A legenda "BARRAS: VALOR REAL ÷ MAIOR VALOR DO ELENCO" é exibida sob as barras.

## Origem de cada barra
| Barra | Campo em `heroesConfig.ts` | Carlos | Róberio | Mark |
|---|---|---|---|---|
| HP / RESISTÊNCIA | `combat.maxHp` | 110 (0,786) | 140 (1,000) | **125** (0,893) |
| FORÇA (COMBO) | `combat.attack1Damage + attack2Damage + attack3Damage` | 61 (0,744) | 82 (1,000) | 70 (0,854) |
| VELOCIDADE | `moveSpeedX` (px/s) | 325 (1,000) | 235 (0,723) | 285 (0,877) |
| ALCANCE | `combat.attackReachX` (px) | 94 (0,771) | 112 (0,918) | 122 (1,000) |
| ESPECIAL | `combat.specialDamage` | 35 (0,795) | 44 (1,000) | 38 (0,864) |

(valores e razões medidos em tempo de execução: `character_select_observed.json`, `test_results_ALL.json`, testes `S08_carlos/roberio/mark`).

## Resistência
Não existe configuração de resistência/defesa no gameplay. Como previsto no escopo, **HP é o indicador explícito de resistência** (rótulo "HP / RESISTÊNCIA", sem barra de resistência independente — teste `S11`). **HP do Mark = 125** (valor real do código; docs da R03-C2 que citam "120" são errata já registrada na ADR-016). Nenhum balanceamento foi alterado.

## Habilidades especiais (GDD × código × UI)
| Herói | GDD (`docs/GDD.md`) | `specialMoveName` | UI |
|---|---|---|---|
| Róberio | *Stack Overflow* — gira a capa vermelha criando uma onda de choque | `Stack Overflow` | idem (nome e descrição vindos do config) |
| Carlos | *Hotfix Relâmpago* — avança em alta velocidade com rastro elétrico azul | `Hotfix Relâmpago` | idem |
| Mark | *Onda Sonora Bass* — onda sônica `C++` com o headphone | `Onda Sonora Bass` | idem |

Sem divergência entre GDD, código e UI.

## Textos exibidos
Nome, título, nome e descrição do especial vêm de `name`, `title`, `specialMoveName`, `specialMoveDescription` (testes `S09_*`).
