# NPC_LIFECYCLE_SPEC — política geral de NPCs de evento (reutilizável em todas as fases)

Implementação: `src/game/systems/npc/NpcEventController.ts` (máquina de estados), `NpcDialogueBubble.ts` (balão), `NpcSupportSystem.ts` (João / Renata / Luciano), `src/game/config/dialogueTimingConfig.ts` (tempos).

## 1. Estados

| Estado | O que acontece | Conta para permanência? |
|---|---|---|
| `ENTERING` | NPC entra **caminhando** de fora da janela até a posição de apresentação (`entrySide` escolhido pela janela/herói) | **Não** |
| `APPROACHING` | Chegou; vira-se para o herói (pausa curta) | Não |
| `PRESENTING` | 1ª fala; **início da contagem** da permanência mínima e da linha do tempo de mecânicas (cues) | Sim |
| `ACTIVE` | Demais falas, ação de suporte/interferência, espera pela permanência mínima | Sim |
| `FAREWELL` | Aceno/despedida (`farewellMs = 1400`), sem sumiço abrupto | — |
| `LEAVING` | Sai caminhando para fora da janela | — |
| `COMPLETED` | Removido; `onCompleted` disparado **uma única vez** | — |

Ordem validada nos testes: `ENTERING > APPROACHING > PRESENTING > ACTIVE > FAREWELL > LEAVING > COMPLETED`.

## 2. Regras

1. **Relógio próprio** (`update(dtMs)` chamado pela cena apenas quando o jogo não está pausado): pausa/retomada/reinício não consomem a permanência (testado: pausa congela o relógio do NPC).
2. **Permanência mínima** (a partir de `PRESENTING`; a entrada não conta): Renata 20 s, João 25 s, Luciano 20 s e **≥ 5 s após a última fala**. Constantes em `NPC_DWELL`.
3. **Saída antecipada (`earlyExit`) — DECISÃO PENDENTE DO PO**: a permanência mínima (`minStayMs`) é **dispensada** quando (a) a cena informa `aliveEnemyCount() === 0` (João/Renata: o jogador já limpou a onda) ou (b) o herói já passou do NPC por > 260 px (`heroX > npc.x + 260`). Mesmo com saída antecipada continuam obrigatórios: todas as falas exibidas, **≥ 5 s após a última fala** (`postLastLineMs`) e todos os cues de mecânica disparados. Motivo: não obrigar o jogador a ficar parado esperando 20–25 s depois de limpar a área. Efeito medido: ENTERING→COMPLETED de 23,7 a 29,7 s na matriz. Se o PO preferir a permanência **estrita**, basta remover `shouldExitEarly` em `Stage01Scene` (2 linhas) e a regra (b) em `NpcEventController.updateStayCondition`; os testes já registram `earlyExit` por execução.
4. **Narrativa × mecânica desacopladas**: `cues` (ex.: Balões de Escopo aos 700/1650 ms, onda extra aos 3200 ms; café da Renata aos 650 ms; Rádio RDM do Luciano) têm linha do tempo própria; ampliar a duração das falas **não** altera balanceamento.
5. **Fila de falas**: uma mensagem nunca remove a anterior antes da duração calculada; intervalo de 800 ms entre falas.
6. **Posição segura**: apresentação em `[arenaMin+70, arenaMax−70]`; NPC nunca bloqueia o herói (sem colisão sólida com o jogador).
7. **Animações oficiais** por estado (`entryAnim`, `presentAnim`, `activeAnim`, `farewellAnim`); nenhuma animação nova foi criada.
8. **Sem duplicação**: recompensa da Renata (`renataRewardDelivered`), onda extra de João (`joaoMechanicsDone`) e Rádio RDM/Blindado PLAC (`rdmStrikeStarted`) protegidos por flag; evento "duplo acionamento" testado.
9. **Não é bloqueio de progressão**: eventos com `onCompleted` e saída antecipada; sem flags presas ao final (testado).
10. **Falas novas só com aprovação do PO** (`origin: 'suggested'` + `ENABLE_PO_SUGGESTED_LINES = false`). Todas as falas existentes foram preservadas literalmente.

## 3. Como adicionar um NPC em outra fase

```ts
const spec: NpcEventSpec = {
  id, displayName, atlasKey, animPrefix, idleFrame, renderScale, headHeightPx, accentColor,
  designStandX, groundY, entrySide: 'auto', entryAnim, walkSpeedPxPerSec,
  presentAnim, activeAnim, farewellAnim,
  minStayMs: NPC_DWELL.xxxMinStayMs, postLastLineMs: NPC_DWELL.postLastLineMs, farewellMs: NPC_DWELL.farewellMs,
  lines: [...], cues: [...], exitEarlyWhen, onCompleted
};
this.controllers.set(id, new NpcEventController(scene, spec, this.contextWithOthers(id), this.logSink));
```

Todo texto passa por `computeDialogueDurationMs` / `segmentDialogueText` (ver `DIALOGUE_TIMING_SPEC.md`). Telemetria: `getState().npcLifecycle` e `getNpcEventLog()`.

## 4. Eventos atuais

| NPC | Estado inicial/gatilho | Mecânica (cue) | Falas existentes |
|---|---|---|---|
| João | Zona 2, x ≥ 2420 | 2 Balões de Escopo (atordoam), 1 onda extra | `📱 JOÃO (CLIENT): "Só mais um botãozinho hoje!"`; `📢 JOÃO: "Muda a regra de negócio agora!"` |
| Renata | João `COMPLETED` (ou mecânica concluída) | Café Expresso (2 coletáveis, +35% HP) 1×; onda de suporte | `📋 RENATA (AM): "Sprint protegida! Café Expresso pro time!"`; `☕ RENATA (AM): "Recuperem o fôlego e avancem para a Portaria!"` |
| Luciano | Coleta do Rádio RDM | Autorização RDM → Rádio RDM → Blindado PLAC (1×) | `🚓 LUCIANO (PO) — CHAMADA RDM AUTORIZADA! BLINDADO PLAC EM TRÂNSITO!` |
