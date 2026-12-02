# UI_LAYOUT_SPEC — Title, Menu V3 e submenus (1280×720 lógico)

Fonte de verdade: `src/game/config/uiConfig.ts` (`MENU_LAYOUT`, `TITLE_CONFIG`, `UI_COLORS`). Resolução lógica 1280×720, `Scale.FIT` + `CENTER_BOTH`; tudo escala proporcionalmente (testado em 1280×720, 1920×1080 e mobile paisagem 844×390).

## Title Screen (`TitleScene`)

| Camada | Detalhe |
|---|---|
| Arte | `splash.png` oficial (1672×941) como **imagem única** (cover 16:9, `ui_splash`), sem segundo logotipo. Zoom cinematográfico 1,000→1,025 em ciclo de 14 s. |
| Brilho | `ClippedShine` sobre a região do logo (x 226, y 52, 800×190), período 4,2 s. |
| Partículas | Emissor de brasas discretas (≤ 26), alfa controlado por `onEmit/onUpdate`. |
| PRESS START | Container pulsante (900 ms, alfa ≥ 0,55) + legenda "ENTER · ESPAÇO · START · TOQUE". |
| Scanlines | Overlay CRT opcional (`settingsStore.crt`). Vinheta inferior leve. |
| Rodapé | "Design by Mark Mesquita" (texto Phaser). |
| Entrada | Enter, Espaço, Start do gamepad, clique ou toque → `MainMenuScene`. |

## Menu principal (`MainMenuScene`, página `main`)

| Região | Posição / tamanho |
|---|---|
| Esquerda (~52%, x 0–666) | Fundo `menu_background.png` (arte do PO, 1280×720) com leve deriva de câmera (±10 px / 9 s); logo oficial `logo_bugbusters.png` centrado em x≈339, y≈118 (largura 540); subtítulo "A BATALHA PELA ANTECIPAÇÃO" em y=186 com filete dourado; 3 heróis em IDLE real sobre a base y=636. |
| Heróis | Mark (x≈147, altura de apresentação 300), **Róberio centro (x≈339, 352 — maior)**, Carlos (x≈531, 300). Escala de apresentação = `presentationHeight / 158` (caixa útil do frame 240×220), independente da escala de mundo da Fase 1. Sombra elíptica e rótulo de nome sob cada herói. |
| Direita (~38%, x 717–1203) | Painel com título "MENU PRINCIPAL", filete azul e 7 linhas de 50 px com intervalo de 9 px, começando em y≈118. |
| Inferior | Dica contextual em y=692 (teclado / gamepad / toque), centralizada, sem sobreposição com heróis, nomes ou painel (últimas linhas terminam em y≈560 no mobile e ≤ 640 em 1280×720). |
| Canto superior direito | Botão "SOM: LIGADO/DESLIGADO" (mudo rápido). |

Linhas (ordem): **INICIAR PARTIDA · JOGAR FASE 1 (RÁPIDO) · MULTIPLAYER · RANKING · OPÇÕES · CRÉDITOS · VOLTAR AO TÍTULO**. `JOGAR FASE 1 (RÁPIDO)` (R03, atalho direto com herói padrão) é preservado; **não há SAIR**. Os itens ficam em posições fixas (zonas de clique fixas, nenhuma linha muda de tamanho ao selecionar).

### Paleta

Azul escuro `#070b1d/#0c1430`, azul institucional `#1d4ed8`/contorno `#38bdf8`, dourado `#facc15`/`#ffe28a`, branco `#f8fafc`, texto secundário `#b6c4dd`. Linhas com recorte chanfrado (polígono), não retângulos.

### Item selecionado (distinguível sem animação)

Preenchimento azul saturado + contorno dourado de 3 px + seta "▶" + texto dourado. Efeitos adicionais (desativados com movimento reduzido): pulso do contorno (620 ms), seta animada, deslocamento horizontal de 10 px **somente no item selecionado**, passagem de luz periódica (2,6 s) recortada ao retângulo da linha. Não altera o layout dos demais.

## Páginas

| Página | Conteúdo |
|---|---|
| `start` (identificação) | Título "IDENTIFICAÇÃO DO JOGADOR", rótulo "NOME / APELIDO (até 16 caracteres)", `<input>` DOM de 50 px (borda azul → dourada com foco), nota "Em branco usa DEV-01…", linhas CONFIRMAR / VOLTAR. Foco automático ao abrir. Filtra caracteres para letras/números/espaço/`_.-`. |
| `multi` / `ranking` | Texto explicativo + selo **"STATUS: AINDA NÃO IMPLEMENTADO"** e VOLTAR. Nenhum dado, sala ou resultado simulado. |
| `options` | Sliders VOLUME GERAL / MÚSICA / EFEITOS (passos de 5%, setas ◀ ▶ com alvos ≥ 48 px), MUDO, TELA CHEIA, CRT / SCANLINES, MOVIMENTO REDUZIDO, VER CONTROLES, REPETIR ABERTURA, VOLTAR. |
| `controls` | Lista de controles de teclado, gamepad e toque. |
| `credits` | 5 linhas exatas (ver `TEST_REPORT.md` T18) + faixa branca com os logotipos oficiais CSOL-4 e PRODEB + VOLTAR. Sem "BUGBUSTERS STUDIOS". |

## Responsividade

- Mobile paisagem (844×390, toque): linhas dentro do quadro, menor intervalo entre linhas 9 px, última linha termina em y=560 (T21a).
- 1920×1080: canvas 1920×1080 (escala 1,5) (T21b).
- Alvos de toque: linhas 486×50 px lógicos (≥ 33 px físicos em 844×390; ≥ 48 px em tela cheia 1280×720).
