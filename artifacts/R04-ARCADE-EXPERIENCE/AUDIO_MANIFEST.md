# AUDIO_MANIFEST — Áudio da experiência arcade (R04.03-V3)

**Nenhum arquivo de áudio foi adicionado ao repositório.** Todos os efeitos e a música provisória são **sintetizados em tempo de execução** pela Web Audio API (`src/game/systems/ArcadeAudio.ts`), reaproveitando o `AudioContext` do Phaser (`game.sound.context`). Portanto: sem músicas comerciais, sem samples de terceiros e sem questões de licença. Autoria: código original do projeto.

## Política de autoplay

- O `AudioContext` pode iniciar `suspended`. Efeitos solicitados com o contexto suspenso são **descartados** (não enfileirados) e o aviso "SOM: ATIVADO APÓS A PRIMEIRA INTERAÇÃO" aparece na abertura.
- Na primeira interação (tecla, clique, toque, gamepad) `arcadeAudio.tryResume()` retoma o contexto.
- Barramentos: `master` (volume geral/mudo) → `sfxBus` (efeitos) e `musicBus` (música × 0,55). Volumes vêm de `settingsStore` e são aplicados com rampa curta (`setTargetAtTime`).

## Efeitos (`SfxName`)

| Nome | Uso | Síntese |
|---|---|---|
| `introCsol` | slot CSOL-4 | varredura senoidal 320→1900 Hz + 2 bipes quadrados (1480/1976 Hz) — "tecnológico" |
| `introPlac` | slot PLAC | arpejo quadrado curto + glissando triangular 261→523 Hz |
| `introAuthor` | slot autor | acordes senoidais suaves + base triangular 220 Hz |
| `introProdeb` | slot PRODEB | pad de 3 notas (196/294/392 Hz) com ataque lento |
| `titleEnter` | entrada na Title | pancada grave 140→38 Hz + arpejo |
| `pressStart` | PRESS START | dois bipes quadrados 988/1319 Hz |
| `nav` | mover seleção | bipe quadrado 660→740 Hz (50 ms) |
| `confirm` | confirmar | 523→784 Hz |
| `back` | voltar | 440→330 Hz |
| `denied` | ação negada | dente de serra grave 150→110 Hz |
| `toggle` | alternar/ajustar | triângulo 880 Hz |
| `transition` | trocas de cena | varredura de ruído |
| `startGame` | iniciar partida | arpejo quadrado ascendente |

## Música

Loop **provisório** de 4 acordes (Am–F–C–G) agendado por um único `setInterval` (90 ms) com sintetizador de baixo/arpejo simples. Só uma instância (`startMusic` é idempotente; `stopMusic` ao iniciar a partida) — **sem trilhas sobrepostas**. Não declara identidade musical definitiva (a trilha final está prevista para a R05 do ROADMAP).

## Limitação da validação

O Chrome headless não tem dispositivo de saída de áudio: foi validado **estruturalmente** (nenhum erro, volumes/mudo persistidos, `musicPlaying` coerente, contexto retomado após gesto), mas **a audição real (timbre/volume) fica para a validação do PO**.
