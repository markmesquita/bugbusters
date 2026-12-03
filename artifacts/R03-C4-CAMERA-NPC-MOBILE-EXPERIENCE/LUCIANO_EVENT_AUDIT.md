# LUCIANO_EVENT_AUDIT — cadeia do evento do Product Owner

## 1. Cadeia implementada

`Luciano (PO) entra caminhando → contexto (apresentação) → autorização RDM → Rádio RDM → Blindado PLAC (carro armado) → suporte (limpeza de pista) → conclusão → despedida e saída`.

- Gatilho: **coleta do item `RADIO_RDM`** (solto por caixa destrutível real em x≈4140; `Stage01Scene` caso `'RADIO_RDM'`) ou hook de teste `triggerLucianoRdm`.
- Implementação: `NpcSupportSystem.triggerLucianoRdmArmoredStrike` sobre o mesmo `NpcEventController` de João/Renata (entrada com animação `run`, apresentação `present_rdm`, despedida `wave`).
- Proteções: `rdmStrikeActive`/`rdmStrikeStarted` impedem duplicidade; não é bloqueio de progressão (`onCompleted`, saída antecipada).
- Fala **existente** exibida: `🚓 LUCIANO (PO) — CHAMADA RDM AUTORIZADA! BLINDADO PLAC EM TRÂNSITO!` (1 vez, 6.583 ms incluindo revelação).

## 2. Resultado dos testes (`scripts/validate-r03-c4-luciano.mjs`, `data/luciano_event.json`) — **30/30**

| Cenário | Resultado |
|---|---|
| A — prop real: prelúdio (Zonas 1–2 com João/Renata) → caixa quebrada por ataques reais → Rádio RDM coletado (x=4140) | ciclo completo em 25,15 s; Rádio/Blindado acionado **1×**; herói sempre na tela (x de tela 541–556); herói continua controlável (4115 → 4435); sem erros de console |
| B — herói à esquerda, correndo | ciclo completo; 1×; permanência 19,5 s **com saída antecipada** (herói passou do NPC); herói visível (300–1094) |
| C — herói à direita, recuando, duplo acionamento | ciclo completo; 1× (segundo acionamento ignorado); 30,6 s; herói visível |

Instrumentação declarada: o prelúdio usa `damageAllEnemies` para limpar as Zonas 1–2 (sem HP do herói) e `teleportHero` para posicionar; o Rádio em A vem de **quebra real de prop** por ataques reais (vídeo `videos/evento_luciano_prop_real.mp4`).

## 3. Observações

1. Em A, Luciano ocorreu **enquanto Renata ainda estava ativa** (`renataActive: true` no fim). Os NPCs coexistem com `contextWithOthers` (posições não se sobrepõem), mas se o PO preferir sequência estrita (Luciano só após Renata `COMPLETED`), é uma condição de uma linha em `Stage01Scene`.
2. A saída antecipada também vale para o Luciano (ver `NPC_LIFECYCLE_SPEC.md` §2.3 — decisão do PO).
3. Em todas as execuções: sem duplicação de Blindado, sem flag presa, sem softlock.

## 4. Falas SUGERIDAS (aguardando aprovação do PO — **desativadas**)

O evento hoje tem **uma** fala. Para contexto narrativo e leitura mais confortável, sugerem-se (não exibidas; `ENABLE_PO_SUGGESTED_LINES = false` em `NpcSupportSystem.ts`):

1. `🚓 LUCIANO (PO): "Time, o cliente está alinhado. A RDM saiu — foco na entrega da sprint!"` (contexto/autorização)
2. `🚓 LUCIANO (PO): "Blindado da PLAC limpou a pista. Sigam para a Portaria!"` (pós-suporte/despedida)

Para ativar após aprovação: `ENABLE_PO_SUGGESTED_LINES = true` (tempos calculados automaticamente por `dialogueTimingConfig.ts`; nenhuma outra mudança).
