# Rebalanceamento do Capitão Timeout (`BOSS_BALANCE.md`) — `BUGBUSTERS R03-C2`

**Módulo Central Configurável:** `src/game/config/bossBalanceConfig.ts` (`BOSS_TIMEOUT_BALANCE`, sujeito ao aceite final do PO)  
**Entidade:** `src/game/entities/CapitaoTimeoutBossEntity.ts`

---

## 1. Diagnóstico do Playtest 01

O combate contra o Capitão Timeout foi reprovado no Playtest 01 pelos seguintes motivos:
- Falta de **telegráficos claros** antes dos golpes e da onda temporal.
- **`ACTIVE_TIME_FREEZE` inevitável** para heróis em alcance corpo a corpo (não havia esquiva por salto nem aviso prévio suficientemente legível para sair do raio).
- **Ausência de janela explícita de vulnerabilidade (`VULNERABLE`)** e risco de repetição ou stunlock contínuo.
- Arena estreita anteriormente acoplada a obstáculos.

---

## 2. Parâmetros e Padrões Balanceados (`BOSS_TIMEOUT_BALANCE`)

| Parâmetro | Valor Configurado | Efeito de Gameplay |
|---|---:|---|
| `maxHp` | **`340`** | Combate cadenciado (evita derrota instantânea ou esponja excessiva de dano) |
| `moveSpeedX / moveSpeedY` | **`128 / 92 px/s`** | Aproximação firme sem alcançar instantaneamente um herói em fuga |
| `phase2HpRatio` | **`0.55`** (`<= 187 HP`) | Fase 2 ativa em 55% do HP |
| `punchRangeX / punchRangeY` | **`118 / 50 px`** | Telegráfico retangular vermelho exibido `480 ms` antes (`PREP_PUNCH`) |
| `slamRadius` / `slamPrepMs` | **`148 px` / `640 ms`** | Telegráfico circular laranja no solo (`PREP_SLAM`, dano `14`) |
| `chronoPrepMs` / `chronoBurstCount` | **`520 ms` / `2 pulsos`** | Rajada dupla quando o herói recua à distância (`180–520 px`) |
| `timeFreezeRadius` | **`230 px`** | Onda roxa expansiva sinalizada por anel concêntrico + banner |
| `timeFreezePrepMs` | **`920 ms` (Fase 1) / `780 ms` (Fase 2)** | Tempo claro para o jogador correr para fora de `230 px` ou saltar |
| `timeFreezeJumpAvoidZ` | **`78 px`** | **Saltar sobre a onda temporal (`Z >= 78 px`) evita o congelamento!** |
| `vulnerableDurationMs` | **`2700 ms`** | Janela explícita de punição após `ACTIVE_TIME_FREEZE` (`1.5x` de dano) |
| `stunlockHitThreshold` | **`3 golpes`** | Após 3 acertos seguidos, o chefão executa recuo/counter com `1350 ms` de proteção |

---

## 3. Fluxo Tático & Experiência com os 3 Heróis

1. **Telegráficos no Solo (`telegraphGraphics` em profundidade `-36`):** desenham exatamente a área de risco no chão (`PREP_PUNCH` em retângulo frontal, `PREP_SLAM` em círculo laranja, `PREP_CHRONO` em mira de trajetória e `PREP_TIME_FREEZE` em anel expansivo roxo `230 px`).
2. **Esquiva em Campo:** tanto sair lateralmente quanto usar o novo salto calibrado (`149–171 px >> 78 px`) protege o jogador do congelamento temporal, deixando o Capitão Timeout exposto em `VULNERABLE` logo em seguida.
3. **Arena Ampla e Limpa (`x: 4890 .. 6390`):** `1500 px` de largura livre em frente à **Sede PRODEB**, sem buracos ou carros no meio do combate.
4. **Validação em Gameplay Real:** derrotado com controles normais de teclado por **Róberio** (HP final `88/140`), **Carlos** (`11/110`) e **Mark** (`58/120`), com ativação de `TIME_FREEZE` registrada nas 3 partidas. Evidências visuais em `screenshots/gameplay_07_boss_telegraph.png` e `screenshots/gameplay_08_boss_time_freeze_dodge.png`.
