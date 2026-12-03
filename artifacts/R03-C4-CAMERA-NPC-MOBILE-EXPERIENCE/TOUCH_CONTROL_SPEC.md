# TOUCH_CONTROL_SPEC — controles virtuais

## 1. Disposição (paisagem)

| Região | Controles |
|---|---|
| Inferior esquerdo | Joystick virtual flutuante **ou** D-pad clássico (alternável em Opções) + botão CORRER ao lado |
| Inferior direito | ATAQUE (maior), PULO, ESPECIAL (triângulo ergonômico) |
| Superior direito | PAUSA (raio 46 lógicos ⇒ ≥ 44 px CSS em 667×375 e 812×375) |

Semitransparentes (`touchOpacity`), tamanho ajustável (`touchSize`), nunca sobre o herói nem sobre diálogos (confirmado em captura 844×390). Ocultos em desktop por padrão (`touchControlsMode = auto`; "ligado/desligado" forçam).

## 2. Joystick

- 8 direções (setores de 45°), **zona morta** configurável (padrão 0,22 do raio; 0,10–0,45), histerese de saída, **normalização diagonal** feita pelo `InputAdapter` (mesma velocidade do teclado).
- Base flutuante criada onde o dedo toca na região esquerda; retorno automático ao soltar; **cancelamento seguro** (`pointercancel`/`touchcancel`/perda de foco/rotação).
- Velocidade real do herói preservada: G04 mede Δx em 50% e 100% do curso do joystick (equivalentes, sem aceleração proporcional).
- `touchSensitivity` (0,7–1,4) ajusta o raio efetivo de acionamento.

## 3. D-pad clássico

Quatro setores + diagonais (combinação de duas setas), mesma zona de toque; sem deslocamento da base.

## 4. Multitouch

Cada ponteiro (`pointer.id`) fica vinculado a **um** controle até soltar/cancelar; `activePointers = 6`. Validado (G05/G06): mover+ATAQUE, mover+PULO, mover+ESPECIAL, CORRER+ATAQUE, CORRER+PULO, PULO+ATAQUE, mover+CORRER+ATAQUE, mover+CORRER+PULO, mover(diagonal)+PULO+ATAQUE — sem perda de comando e sem comando preso ao soltar em ordem inversa; soltar só o movimento mantém CORRER+ATAQUE.

## 5. Sem comandos presos

`TouchInputSource.releaseAll()` em: pausa, perda de foco (`blur`), aba oculta (`visibilitychange`), `touchcancel`/`pointercancel`, rotação/retrato, Game Over, retorno ao menu, troca de cena (testes G10–G23).

## 6. Persistência e opções

Tudo salvo em `localStorage` (`bugbusters.ui.settings.v1`). Opções › CONTROLES TOUCH: CONTROLES NA TELA (auto/ligado/desligado), MOVIMENTO (joystick/D-pad), OPACIDADE, TAMANHO, ZONA MORTA, SENSIBILIDADE, VOLTAR. Alternar JOYSTICK/D-PAD persiste (teste O03).

## 7. Compatibilidade

Teclado e gamepad intactos (mesmo `InputAdapter`); `activeDevice` alterna conforme o último dispositivo usado.

## 8. Caracteres digitados × gameplay

O campo de identificação é um `<input>` DOM (R04.04): teclado virtual do SO; `user-select: text` só nele; teclas digitadas não chegam ao gameplay (a cena de identificação não consome `InputAdapter` de jogo). Simulação do teclado virtual (viewport reduzida a 55%): campo permanece visível (M07/M08).
