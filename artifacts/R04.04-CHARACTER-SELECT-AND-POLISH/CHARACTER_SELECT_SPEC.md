# CHARACTER_SELECT_SPEC — `CharacterSelectScene` evoluída (R04.04)

Escopo: evolução da cena existente (`src/game/scenes/CharacterSelectScene.ts`, chave `CharacterSelectScene` inalterada). Nenhuma segunda cena. Resolução lógica 1280×720 (Scale.FIT). Base: `ArcadeUiScene` (entrada via `InputAdapter`, limpeza em `SHUTDOWN`, `transitionTo` com guarda anti-duplo-confirm), `MenuRow`, texturas FX do menu V3.

## 1. Layout (coordenadas lógicas)
| Elemento | Posição / regra |
|---|---|
| Título "SELECIONE SEU HERÓI" | centro, y=34, dourado, régua dourada com extremos ciano (y=64) |
| Chip "JOGADOR + nome" | (36,16) 310×36 — nome vem do `SessionStateSystem` (DEV-01 se vazio) |
| Heróis | Carlos x=300, **Robério x=640 (centro)**, Mark x=980; linha de base y=432; altura de apresentação 276/308/276 (escala **só de UI**; pivot `(0.5,1)` e pés estáveis, `heroFeetY` idêntico nos 3) |
| Plataformas | elipses individuais; selecionada: contorno dourado + anel interno na cor do herói; as demais: azul escuro |
| Placas de nome | abaixo das plataformas; selecionada `▶ NOME ◀` |
| Painel inferior | (40,506) 1200×196: nome/título/especial à esquerda; 5 barras ao centro; botões à direita (PRÉVIA: ATAQUE, PRÉVIA: ESPECIAL, CONFIRMAR HERÓI) |
| Setas laterais | x=40 e x=1240, zonas de toque 84×150 |
| Dica de rodapé | y=712; contextual por dispositivo (teclado / gamepad / toque) e por fase (SELECT / CONFIRMING) |

Nada se sobrepõe a rostos ou corpos: o painel começa em y=506, abaixo das placas (y≈478) e dos pés (y=432). Fundo: arte do menu V3 escurecida + horizonte e grade em perspectiva ciano + faíscas discretas.

## 2. Animações
| Efeito | Detalhe |
|---|---|
| Entrada escalonada | `ENTER_STAGGER_MS=140`, `ENTER_MS=520` (alpha 0 → 1; verificado: início alpha 0, fim 1) |
| IDLE real | animação `${id}:idle` do `HERO_ANIMATION_REGISTRY` nos 3 heróis simultaneamente (quadros mudam ao longo do tempo) |
| Destaque do selecionado | sem tint, escala +6% (`SELECTED_SCALE_BOOST`), luz de plataforma/beam; demais com `DIMMED_TINT=0x93a1bf` (dimming moderado, não apaga) |
| Barras | preenchimento animado (`BAR_FILL_MS=420`, `BAR_STAGGER_MS=55`), valor numérico contado |
| Troca de nome/descrição | fade curto (`TEXT_SWAP_MS=160`) |
| Prévia de ataque | ATTACK_1 → ATTACK_2 → ATTACK_3 → IDLE, apenas no sprite da seleção |
| Prévia de especial | SPECIAL → IDLE + anel de energia decorativo na cor do herói |
| Confirmação | flash dourado curto, VICTORY do escolhido, demais escurecem (`0x5c6786`), contagem 3-2-1-**GO!** com pulso |
| Sem deformação | apenas escala uniforme; nenhuma oscilação do sprite |
| Movimento reduzido | `settingsStore`/`prefers-reduced-motion`: sem entrada animada, sem faíscas/anel, barras instantâneas, contagem de 420 ms/passo |

## 3. Prévias (somente visuais)
Não há dano, recurso, pontuação, cooldown nem combate: as prévias só tocam animações do sprite exibido. O estado `previewState` (`idle|attack|special`) é cancelado ao trocar de herói, confirmar ou sair; o token `previewToken` invalida encadeamentos antigos. Retorno automático ao IDLE verificado para os 3 heróis.

## 4. Fluxo
```
Menu → Identificação → SELECT ⇄ (prévias) → CONFIRMING (VICTORY + 3-2-1-GO!) → Stage01Scene
                          └─ ESC / B / VOLTAR → MainMenuScene (sem reiniciar a abertura)
CONFIRMING: ESC / B / CANCELAR → volta a SELECT (contagem invalidada por countdownToken)
```
- `phase` (`SELECT|CONFIRMING`) + `leaving` + `countdownToken` ⇒ confirmação dupla inicia a fase **uma única vez**.
- `sessionState.setSelectedHero` na confirmação; nome, configurações e herói preservados; acesso rápido à Fase 1 existente mantido.
- Durações configuráveis em `CHARACTER_SELECT_CONFIG` (`uiConfig.ts`): `COUNTDOWN_FROM=3`, `COUNTDOWN_STEP_MS=620`, `COUNTDOWN_STEP_REDUCED_MS=420`, `GO_HOLD_MS=380`, `TRANSITION_FADE_MS=300`, `INPUT_LOCK_MS=420`. Total confirmação → Fase 1 ≈ 2,6 s (medido: 3 em t≈0, 2 em ≈570 ms, 1 em ≈1200 ms, GO! em ≈1830 ms, fade e carga).

## 5. Navegação e dispositivos
| Dispositivo | Mapeamento |
|---|---|
| Teclado | ←/→ ou A/D trocam; Z/J prévia de ataque; X/L prévia de especial; Enter/Espaço confirmam; ESC volta/cancela |
| Mouse | hover seleciona; clique no herói seleciona; botões do painel; setas laterais |
| Toque | tocar no herói/setas; botões do painel |
| Gamepad | D-pad ←/→; X ataque; Y especial; A confirma; B cancela/volta (dica de rodapé muda para o gamepad) |

## 6. TextSafeFacing
Todos os sprites passam por `applyTextSafeFacing(sprite, atlasKey, facing)` a cada frame. A seleção mostra os heróis voltados à direita (como o menu V3), então usam o atlas base sem `flipX`; virados à esquerda trocariam para `__left` sem `flipX` (verificado de forma **instrumentada** no Mark, teste `F01`).

## 7. Áudio
Procedural (`ArcadeAudio`): `previewAttack`, `previewSpecial`, `countTick` (novos), reutilizando `move`, `confirm`, `back`, `startGame`. Respeita mute/volumes e autoplay. **Não audível em headless** — validação auditiva pendente do PO.

## 8. Telemetria de teste
`getDebugState()` (somente leitura): fase, seleção, anims/frames/texturas/tints/escalas por herói, barras (valor, razão, preenchimento), botões, zonas, contagem, tweens/timers/filhos.
