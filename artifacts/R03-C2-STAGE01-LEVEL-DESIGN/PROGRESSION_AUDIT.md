# Auditoria da Máquina de Estados e Conclusão da Fase (`PROGRESSION_AUDIT.md`) — `BUGBUSTERS R03-C2`

## 1. Diagnóstico das Falhas de Conclusão em `R03-C1`

Na inspeção do código anterior (`Stage01Scene.ts`, `EnemyEntity.ts` e `NpcSupportSystem.ts`), foram encontradas **4 causas reais de bloqueio/falha na conclusão**:
1. **Contabilização inconsistente de inimigos derrotados:** inimigos que caíam em buracos (`killByFall`) ou morriam fora do bloco padrão de ataque corpo a corpo nem sempre incrementavam `defeatedEnemiesCount` de forma idempotente.
2. **Atropelamento pelo Carro Blindado da PLAC (RDM) sem colisor de mapa nem contagem unificada:** `NpcSupportSystem` não recebia `mapSystem`, podendo deixar o herói ou inimigo em situação dessincronizada; além disso, a pontuação/contagem precisava convergir para uma única fonte (`syncDefeatedEnemiesMetrics`).
3. **Condição frágil baseada em número mágico (`defeatedEnemiesCount >= 9`):** a abertura da transição Zona 2 ➔ Zona 3 dependia de contagem absoluta fixa em vez da conclusão real dos encontros da Zona 2.
4. **Possibilidade de inimigo fora dos limites da arena (`setArenaBounds`):** ao travar a câmera em uma arena (`ZONE1_WAVE1`, `ZONE1_WAVE2`, `ZONE2_PARKING`, `BOSS_FIGHT`), um inimigo empurrado por knockback ou spawnado além da borda poderia ficar inalcançável, causando softlock.

---

## 2. Correções Estruturais Implementadas

- **Idempotência de Contagem (`EnemyEntity.countedAsDefeated` + `Stage01Scene.syncDefeatedEnemiesMetrics`):** garante contagem única exata para mortes por golpe, especial, gêiser de hidrante, queda em bueiro/cratera ou impacto do Blindado PLAC.
- **Passagem de `mapSystem` para `NpcSupportSystem`:** o Carro Blindado da PLAC (`PLAC`) respeita as bandas caminháveis e contabiliza os inimigos neutralizados no trajeto.
- **Blindagem de Arena (`setArenaBounds`):** ao bloquear os limites da arena ativa, qualquer inimigo vivo fora da faixa `[minX + 48 .. maxX - 48]` é suavemente trazido para dentro da área jogável, impedindo inimigos inacessíveis.
- **Saída Segura de Portões Fechantes (`ejectFromClosingGateIfOverlapping`):** ao fechar `gate_zone3_arena` para o combate do chefão, garante que o herói e o chefão estejam sempre dentro da arena (`x >= 4908`).
- **Limpeza de Números Mágicos:** remoção de `defeatedEnemiesCount >= 9`; o estágio `ZONE2_GATE_OPEN` dispara apenas quando `z2Completed && aliveEnemies === 0 && !activeNpcEvent`.

---

## 3. Auditoria Completa dos 15 Estados de Progressão (`Stage01Scene.ts`)

| # | Estado (`StageProgressionState`) | Condição de Entrada | Ação Principal / Portões | Próximo Estado |
|---:|---|---|---|---|
| 1 | `ZONE1_EXPLORE` | Início da fase (`x=220`) | Portões `2120` e `6420` `CLOSED`; `4860` `OPEN` | `ZONE1_WAVE1` |
| 2 | `ZONE1_WAVE1` | `hx >= 440` | Spawn Onda 1 (Rua Comercial) | `ZONE1_WAVE1_CLEAR` |
| 3 | `ZONE1_WAVE1_CLEAR` | `aliveEnemies === 0` | Destrava câmera para avançar à Cafeteria | `ZONE1_WAVE2` |
| 4 | `ZONE1_WAVE2` | `hx >= 1220` | Spawn Onda 2 perto da cratera Z1 | `ZONE1_WAVE2_CLEAR` |
| 5 | `ZONE1_WAVE2_CLEAR` | `aliveEnemies === 0` | Abre `gate_zone1_barrier` (`2120`) | `ZONE2_PARKING` |
| 6 | `ZONE2_PARKING` | `hx >= 2240` | Libera acesso às Vagas 78/79/80 | `ZONE2_JOAO_EVENT` |
| 7 | `ZONE2_JOAO_EVENT` | `hx >= 2420` | Evento João + spawn de bugs no estacionamento | `ZONE2_RENATA_EVENT` |
| 8 | `ZONE2_RENATA_EVENT` | `!joaoActive && (aliveEnemies === 0 || hx >= 3380)` | Evento Renata + spawn de bugs na doca/pátio | `ZONE2_GATE_OPEN` |
| 9 | `ZONE2_GATE_OPEN` | `renataDone && aliveEnemies === 0` | Abre cancela `gate_zone2_boom` (`4480`) | `ZONE3_APPROACH` |
| 10 | `ZONE3_APPROACH` | `hx >= 4520` | Entrada na Portaria / Esplanada **PRODEB** | `BOSS_INTRO` |
| 11 | `BOSS_INTRO` | `hx >= 4960` | Fecha `gate_zone3_arena` (`4860`), spawna Capitão Timeout (`340 HP`) | `BOSS_FIGHT` |
| 12 | `BOSS_FIGHT` | Banner do boss concluído (`~1.2s`) | Combate completo até `boss.isDead` | `BOSS_DEFEATED` |
| 13 | `BOSS_DEFEATED` | `boss.isDead` | Abre `gate_zone3_arena` e `gate_stage01_exit` (`6420`), libera saída | `EXIT_STAGE` |
| 14 | `EXIT_STAGE` | `bossDefeated && hx >= 6460` | Congela sprint, calcula bônus de tempo e exibe vitória | `STAGE_COMPLETED` |
| 15 | `STAGE_COMPLETED` | Tela de conclusão da Fase 1 | **Não carrega Fase 2 automaticamente** (aguarda ação ou encerra ciclo) | — |

---

## 4. Comprovação Sem Softlocks (3 Heróis em Gameplay Real)

Em `full_gameplay_results.json`, todos os **3 heróis** percorreram integralmente os estados de `ZONE1_EXPLORE` até `STAGE_COMPLETED` usando apenas eventos reais de teclado (`Arrow*`, `Space`, `Z`, `X`, `Shift`), com `bossDefeated: true`, `victoryReached: true` e **`0` erros de console**.
