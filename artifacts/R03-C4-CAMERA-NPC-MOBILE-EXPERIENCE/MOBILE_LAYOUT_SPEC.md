# MOBILE_LAYOUT_SPEC — layout por viewport (medido APÓS a escala do Phaser)

Canvas lógico 1280×720; `Scale.FIT` (letterbox). Alvos medidos em **px CSS efetivos** = tamanho lógico × `canvasScale` (`validate-r03-c4-mobile-ui.mjs`, `data/mobile_ui_final.json`).

## 1. Canvas por viewport

| Viewport | Canvas CSS | Escala | Layout |
|---|---|---|---|
| 667×375 | 667×375 | 0,521 | toque compacto |
| 812×375 | 667×375 (letterbox lateral) | 0,521 | toque compacto |
| 844×390 | 693×390 | 0,542 | toque compacto |
| 932×430 | 764×430 | 0,597 | toque compacto |
| 1024×768 | 1024×576 | 0,800 | toque |
| 1280×720 | 1280×720 | 1,000 | desktop (R04.04) / toque se `touch=1` |
| 1920×1080 | 1920×1080 | 1,500 | desktop (R04.04) / toque se `touch=1` |

## 2. Alvos mínimos medidos (px CSS)

| Elemento | 667 | 812 | 844 | 932 | 1024 | 1280 | 1920 | Meta |
|---|---|---|---|---|---|---|---|---|
| Menu principal (linha) | 37,5 | 37,5 | 39 | 43 | 46,4 | 50 | 75 | ≥ 36 em celular (teto físico de 7 linhas), ≥ 44 em ≥ 1024 |
| Opções (linha) | 22,9 | 22,9 | 23,8 | 26,3 | 35,2 | 40 | 60 | **limitação conhecida** (11 linhas) |
| Confirmar identificação (linha) | 43,7 | 43,7 | 45,5 | 46,6 | 46,4 | 50 | 75 | ≥ 44 (667/812 ficam 0,3 px abaixo: mesma restrição de linhas do menu) |
| CS: setas | 50 | 50 | 52 | 57,3 | 76,8 | 84 | 126 | ≥ 44 |
| CS: slots | 151 | 151 | 157 | 173 | 232 | 290 | 435 | ≥ 44 |
| CS: ATAQUE / ESPECIAL | 44,8 | 44,8 | 46 | 46,6 | 46,4 | 40 | 60 | ≥ 44 (touch) / 34+ (desktop R04.04) |
| CS: CONFIRMAR / VOLTAR | 46,4 | 46,4 | 46 | 46,6 | 46,4 | 52/36 | 78/54 | ≥ 44 (touch) |
| Pausa / Game Over (botões) | 48,4* | 48,4* | 45,5 → ≈ 48* | ≥ 45 | ≥ 45 | — | — | ≥ 44 |
| Botões de jogo (ATAQUE etc.) | validados na suíte de gameplay (G00–G23) | | | | | | | ≥ 48 |

\* Antes do ajuste final (teto de 84 lógicos) 667/812 mediam 43,7 px (falha G11/G21). Com teto 96 a altura é `ceil(48/escala)` ⇒ 48,4 px; a suíte `final2` em 667/812 passou 50/50. 844+ foram medidos com o teto antigo (45,5 px, já ≥ 44) e ficam ≈ 48 com o novo.

### Limitação registrada (alvo < 44 px)

- **Menu principal em celular (36–43 px)**: 7 linhas em 375–430 px de altura impõem teto físico; espaçamento mínimo entre linhas preservado (GAP 4 lógico). Meta de 44 px só é atingida a partir de 1024.
- **Opções em celular (22,9–26,3 px)**: 11 linhas. Toques funcionam (O01–O04 passam), mas o alvo fica abaixo da meta. Sugestão (decisão do PO, fora do escopo): paginar Opções em 2 colunas/abas na R04.05.

## 3. Character Select (resumo; detalhes em `CHARACTER_SELECT_MOBILE_AUDIT.md`)

Desktop idêntico ao R04.04. Toque: baseline 340, painel `{x:40,y:396,w:1200,h:320}`, `heroScale 0,76`, ATAQUE/ESPECIAL empilhados na coluna C, CONFIRMAR/CANCELAR em faixa larga, dica de teclado oculta, VOLTAR no canto superior direito (178×rowH). Sprites **não deformados** (escala uniforme).

## 4. HUD

Adaptado, **não redesenhado** (R04.05). Pontuação/combo/timer no topo central; PAUSA no canto superior direito com alvo grande; controles fora da área de diálogo (verificado em 844×390).

## 5. Áreas seguras / notch

`viewport-fit=cover`, `env(safe-area-inset-*)` em contêineres DOM; o canvas FIT centralizado deixa as laterais do notch fora do jogo (letterbox). Não verificável sem dispositivo físico (iPhone/Android com notch) → `MOBILE_DEVICE_VALIDATION_PENDING`.
