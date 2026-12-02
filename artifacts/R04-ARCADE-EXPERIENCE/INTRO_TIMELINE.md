# INTRO_TIMELINE — Abertura institucional (R04.03-V3)

Ordem fixa e obrigatória: **CSOL-4 → PLAC → "Design by Mark Mesquita" → PRODEB**. Cada slot dura **3000 ms** (`INTRO_CONFIG.SLOT_DURATION_MS`), incluindo as transições de entrada (`FADE_IN_MS 520`) e de saída (`FADE_OUT_MS 520`). Total ≈ **12 s** + ~60 ms de saída para a Title. Fundo predominantemente preto (`0x000000`) com vinheta sutil; logotipos oficiais sobre **placa branca/clara** (contraste, sem alterar proporção nem cores).

## Relógio de slot (decisão da validação)

O avanço de slot e o início do fade-out usam **relógio de parede** (`performance.now()` em `IntroScene.tickSlotClock()`), não `time.delayedCall`. Motivo: o relógio do Phaser limita o delta em frames longos (carregamento de textura/GPU), o que inflava cada slot para 3,8–4,2 s no Chrome headless. Após a correção, a medição (sessão S0, sem gravação) foi **2997–3140 ms por slot, total 12 149 ms** (T01b). Efeitos internos (tweens/timers do slot) continuam no relógio do jogo.

## Linha do tempo por slot (ms desde o início do slot)

| Slot | 0–520 | Efeito principal | Fim |
|---|---|---|---|
| **1. CSOL-4** (`logo_csol4.png` 1100×320) | fade-in do véu preto; placa com borda ciano e brilho azul (`ADD`, alpha 0→.34) | **Materialização digital**: 22 fatias horizontais da própria imagem surgem com atraso aleatório (260–1040 ms), com deslocamento lateral ±34 px (glitch) → troca atômica para a imagem inteira em 1340 ms; linha de varredura ciano atravessa a placa; passagem de luz (`ClippedShine`); SFX `introCsol` (varredura tecnológica 320→1900 Hz + bipes) em 180 ms | fade-out 2480–3000 |
| **2. PLAC** (`logo_plac.png` 200×130, escala 2,5) | idem, borda verde/azul | **Formação por partículas/pixels**: células de 8×8 px recortadas da imagem oficial (somente as que têm alfa > 12, lidas por canvas 2D) voam de posições aleatórias até a posição final (650–1050 ms, atraso 250–770 ms); em 1900 ms as células são substituídas pela imagem inteira (logo íntegro); passagem de luz em 1750 ms; SFX `introPlac` | idem |
| **3. Autor** (texto Phaser, sem imagem) | fundo estrelado discreto (26 pontos cintilantes); "D E S I G N   B Y" em branco (fade 420 ms) | **Revelação progressiva** de `MARK MESQUITA` letra a letra (85 ms/letra, cursor de bloco `█`, a partir de 520 ms), sublinhado dourado expandindo, **brilho dourado** (`setShadow` + glow `ADD` laranja/dourado) e pulso final de escala 1→1,025; SFX `introAuthor` (acordes suaves) | idem |
| **4. PRODEB** (`logo_prodeb.png` 631×255) | idem, borda azul | **Fade + escala** 0,94→1,0 (800 ms, atraso 220 ms) e **passagem de luz** (`ClippedShine`); SFX `introProdeb` (pad de 3 notas) | fade-out → `finishToTitle(false)` → `TitleScene` |

Elementos fixos: pontos de progresso (4 pips; atual em dourado), dica "ENTER / TOQUE: PULAR ▶" (canto inferior direito) e dica de áudio "SOM: ATIVADO APÓS A PRIMEIRA INTERAÇÃO" (canto inferior esquerdo, visível somente enquanto o `AudioContext` está suspenso pela política de autoplay).

## Skip

Teclado (qualquer tecla, ignorando repeat/modificadores/F-keys), mouse, toque e gamepad levam à **TitleScene**; nunca iniciam partida. `finishToTitle(true)` cancela timers/tweens/shines (`clearSlot()`), faz fade curto (220 ms) e chama `scene.start(TITLE)` uma única vez. Testado em cada slot (T02): CSOL4/teclado, PLAC/mouse, AUTHOR/toque, PRODEB/gamepad; após 5,5 s a cena permanece `TitleScene`, `ops` contém `TitleScene` 1× e nenhuma `Stage01Scene`/`CharacterSelectScene`.

## Movimento reduzido

Com `prefers-reduced-motion` (ou opção explícita), cada slot mostra o logo direto (alfa 1), sem fatias/células/varreduras/estrelas; o fade do véu torna-se instantâneo. A duração do slot permanece 3000 ms.

## Evidências

`screenshots/abertura_1_csol4.png`, `abertura_2_plac.png`, `abertura_3_design_by_mark_mesquita.png`, `abertura_4_prodeb.png`, `skip_*.png`, `VIDEO_INICIALIZACAO_ATE_GAMEPLAY.mp4`.
