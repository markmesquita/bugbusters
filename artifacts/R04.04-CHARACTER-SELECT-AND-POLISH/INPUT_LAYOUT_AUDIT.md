# INPUT_LAYOUT_AUDIT — Campo de identificação do jogador (R04.04)

## 1. Sintoma
O `<input>` "NOME / APELIDO" aparecia deslocado em relação ao painel e aos botões e, em viewports maiores/menores que 1280×720, estourava a borda direita da tela. Evidência "antes": `screenshots/input_before_*.png`, `input_probe_before.json`; comparação lado a lado em `visuals/input_antes_depois.png`.

## 2. Investigação (sondagem real em Chrome via CDP — `scripts/probe-r04-04-input.mjs`)

| Viewport | Input (esq → dir, px CSS) | Painel/botões (esq → dir) | Desvio | Dentro da viewport |
|---|---|---|---|---|
| 1280×720 (antes) | 734 → 1220 | 717 → 1203 | **+17 px** | sim |
| 1920×1080 (antes) | 1421 → 2150 | 1076 → 1804 | **+346 px** | **NÃO** (estoura a direita) |
| 1366×768 (antes) | 826 → 1344 | 765 → 1284 | +61 px | sim |
| 1000×800 (antes) | 433 → 813 | 560 → 940 | −127 px | sim |
| mobile 844×390 (antes) | 217 → 480 | 501 → 764 | −284 px | **NÃO** (fora do canvas) |

O desvio **não é constante**, logo não era erro de "padding": variava com a viewport.

### Causas encontradas (hipóteses verificadas)
| Hipótese | Resultado |
|---|---|
| Coordenadas lógicas × CSS | O Phaser converte lógico → CSS pela escala do `ScaleManager`; correto. |
| `ScaleManager` / `getBoundingClientRect` | `domContainer.style.transform = scale(k)` com `transform-origin: left top` e `margin-left/top` copiados do canvas — **o Phaser assume que a origem do container é o canto superior esquerdo do pai**. |
| `transform`/zoom/DPR | DPR 2 idêntico ao DPR 1 (mesmos números): não é causa. |
| **Contêiner DOM / CSS do pai** | **CAUSA-RAIZ:** `#app` era `display:flex` com centralização. O flex centralizava o `domContainer` (largura NÃO escalada de 1280 px) por conta própria, enquanto o `autoCenter: CENTER_BOTH` do Phaser centralizava o canvas via `margin`. As duas origens divergiam sempre que viewport ≠ 1280×720. |
| `DOMElement` com origin 0.5 | **Causa secundária (17 px em 1280×720):** o Phaser usa o tamanho CSS *não escalado* do elemento ao aplicar a origem, e a `<input>` tinha padding/borda fora do cálculo. |
| Fullscreen / resize | Não eram causa; apenas expunham a mesma divergência. |

## 3. Correção (sem offsets por resolução)
1. `index.html`: `#app { position:relative; display:block; width:100vw; height:100vh; height:100dvh; overflow:hidden; }` (sem flex). Só o `Scale.FIT + CENTER_BOTH` centraliza.
2. `MainMenuScene.createNameInput`: `<input>` com `width:100%; height:100%` dentro de um `div` de **largura exata `PANEL_W` × altura `NAME_INPUT_HEIGHT` (50)**, adicionado com `setOrigin(0, 0)` nas coordenadas lógicas do painel (`PANEL_X`).
3. Estados: foco com borda/anel dourado (`#facc15` + `box-shadow`), `caret-color: #facc15`, fonte `bold 24px "Courier New", monospace` (compatível com o estilo arcade/pixel), texto branco sobre `#0b122a` (contraste calculado > 15:1), `maxLength` 16 + sanitização (`[\p{L}\p{N} _.-]`), vazio → `DEV-01`. `keydown` interrompe a propagação (WASD/Espaço/Enter não chegam ao Phaser); `keyup` não.

## 4. Layout vertical final
`IDENTIFICAÇÃO DO JOGADOR` → linha divisória → `NOME / APELIDO (até 16 caracteres)` → campo → texto explicativo → `CONFIRMAR` → `VOLTAR` (`screenshots/input_after_1280x720.png`).

## 5. Verificação geométrica (depois) — `scripts/validate-r04-04.mjs --only=A`
Em **todos** os 9 viewports: desvio 0 px à esquerda, largura idêntica à dos botões, dentro da viewport, do canvas e do painel, sem rolagem do documento.

| Viewport | Input | Painel |
|---|---|---|
| 1280×720 | 717 → 1203 | 717 → 1203 |
| 1920×1080 | 1076 → 1805 | 1076 → 1805 |
| 1366×768 | 765 → 1283 | 765 → 1283 |
| 1000×800 | 560 → 940 | 560 → 940 |
| 1600×700 | 874 → 1347 | 874 → 1347 |
| 2560×1080 | 1396 → 2125 | 1396 → 2125 |
| 1280×720 @DPR2 | 717 → 1203 | 717 → 1203 |
| mobile paisagem 844×390 (toque) | 463 → 727 | 463 → 727 |
| mobile paisagem 932×430 (toque) | 511 → 801 | 511 → 801 |

Também verificados: redimensionamento da janela com a página aberta (6 passos, de 700×400 a 1920×1080), **tela cheia real** (Fullscreen API concedida no Chrome headless; entrada e saída realinhadas — `screenshots/input_after_fullscreen.png`), digitação (WASD/Z/X/J/K/L/Espaço não acionam atalhos), limite de 16, nome vazio, confirmação por teclado e por mouse, 8 ciclos de entrar/sair sem `<input>`/nó residual.

## 6. Efeito colateral positivo
O mesmo `#app` agora também centraliza o canvas de forma coerente com o container DOM; nenhuma outra cena foi afetada (regressão R04 em `REGRESSION_REPORT.md`).
