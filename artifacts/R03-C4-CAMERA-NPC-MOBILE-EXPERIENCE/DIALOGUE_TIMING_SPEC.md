# DIALOGUE_TIMING_SPEC — tempo de leitura e legibilidade de diálogos

Fonte única: `src/game/config/dialogueTimingConfig.ts` (`DIALOGUE_TIMING`, `NPC_DWELL`, `computeDialogueDurationMs`, `segmentDialogueText`). Não há tempos "mágicos" espalhados.

## 1. Fórmula

```
duração = clamp( max(5000, caracteres / 12 * 1000 + 1000), 5000, 12000 ) + revealMs
```

| Parâmetro | Valor |
|---|---|
| Mínimo por mensagem | 5000 ms |
| Velocidade de leitura | 12 caracteres/s |
| Margem | +1000 ms |
| Teto por mensagem | 12000 ms (mensagens maiores são **segmentadas**) |
| Intervalo entre mensagens | 800 ms |
| `revealMs` | tempo do efeito de digitação; a leitura só é contada **depois** da revelação |

Valores validados (`data/dialogue_timing_unit.json`, 18/18): 20 car = 5000 ms; 60 car = 6000 ms; 100 car = 9333 ms; 160 e 400 car → 12000 ms; com `revealMs` a duração soma a revelação (6500 ms no caso testado).

## 2. Segmentação

`segmentDialogueText` divide em fronteiras de frase (`. ! ?`), depois vírgula/ponto-e-vírgula, depois espaço; **não descarta caracteres** (teste: 400+ caracteres em 30 segmentos com conteúdo idêntico; cada segmento ≤ 132 car e ≤ 12 s). Mensagem curta não é segmentada.

## 3. Permanência dos NPCs

| NPC | Permanência mínima (a partir de `PRESENTING`) | Após a última fala |
|---|---|---|
| Renata | 20 s | ≥ 5 s |
| João | 25 s | ≥ 5 s |
| Luciano | 20 s | ≥ 5 s |

Permanências medidas na matriz (3 heróis × 3 cenários): João 23,9–29,7 s, Renata 23,7–29,0 s medidas de `ENTERING` a `COMPLETED` (inclui entrada, que não conta; o relógio de apresentação é ≥ mínimo ou há saída antecipada documentada).

## 4. Legibilidade (balão `NpcDialogueBubble`)

- Contraste alto (fundo escuro, borda na cor do NPC, texto claro) e quebra de linha por largura máxima; margens internas; sem recorte do texto.
- Balão ancorado à cabeça do NPC (cauda aponta para o falante), limitado à janela visível (não sai da tela).
- Texto sempre na orientação correta: o balão é um objeto de UI (container separado do sprite), nunca espelhado com o NPC.
- Mobile: validado por captura em 844×390 (`screenshots/touch_session_844x390_roberio_08_dialogo_*.png`): balão não sobrepõe HUD (topo) nem controles virtuais (inferior), fonte legível.
- Nova mensagem não apaga a anterior antes da duração calculada (fila).

## 5. Falas preservadas

Todas as falas existentes (João ×2, Renata ×2, Luciano ×1) estão literalmente presentes (teste "Falas do checkpoint pré-R03-C4 (4 literais) continuam presentes"). Falas sugeridas para o Luciano estão **desativadas** aguardando aprovação do PO — ver `LUCIANO_EVENT_AUDIT.md`.
