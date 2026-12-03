# CHARACTER_SELECT_MOBILE_AUDIT

Escopo: `CharacterSelectScene` (R04.04) em celular/tablet **sem alterar o layout desktop** e sem regenerar atlas (correção `attack_json_burst_03` de Mark preservada).

## 1. Antes (R04.04 em 844×390, escala 0,54)

Alvos de ~19,5–28 px CSS (setas, slots, ATAQUE/ESPECIAL, CONFIRMAR, VOLTAR) — abaixo do mínimo de 44 px para toque.

## 2. Depois

`computeCsLayout(scale, touchPrimary)`; `this.L` substitui constantes de layout. Desktop (mouse) idêntico ao R04.04.

| Alvo | 667 | 812 | 844 | 932 | 1024 | Meta |
|---|---|---|---|---|---|---|
| Setas | 50 | 50 | 52 | 57,3 | 76,8 | ≥ 44 |
| Slots (3 heróis) | 151 | 151 | 157 | 173 | 232 | ≥ 44 |
| ATAQUE (prévia) | 44,8 | 44,8 | 46 | 46,6 | 46,4 | ≥ 44 |
| ESPECIAL (prévia) | 44,8 | 44,8 | 46 | 46,6 | 46,4 | ≥ 44 |
| CONFIRMAR / CANCELAR | 46,4 | 46,4 | 46 | 46,6 | 46,4 | ≥ 44 (principais 48–64 desejável: ver limitação) |
| VOLTAR | 46,4 | 46,4 | 46 | 46,6 | 46,4 | ≥ 44 |

Medição **após** a escala do Phaser (px CSS efetivos); `data/mobile_ui_final.json`.

## 3. Interação por toque validada (todas as viewports)

- Acesso aos 3 heróis (tocar no slot seleciona; tocar no herói **já selecionado** confirma — regra do R04.04 mantida).
- Prévia de ataque e de especial por botão; confirmar → contagem → CANCELAR visível → cancelar interrompe → confirmar novamente → Fase 1.
- VOLTAR retorna ao menu; sprites **não deformados** (`heroScale` uniforme 0,76 no layout de toque; sem ajuste de largura/altura independentes).
- Dica de teclado oculta no layout de toque (espaço para alvos).

## 4. Limitação

CONFIRMAR/CANCELAR medem 46 px CSS (acima do mínimo de 44, abaixo da faixa desejável 48–64 do PO para "comandos principais") nas viewports de celular: o painel precisa caber 3 heróis + informações + faixa de ação em 375–430 px de altura. A faixa é larga (1152 lógicos), então a **área** é grande; a altura é o limitador. Sugestão (R04.05): reduzir o painel de informações para ganhar 10–14 px de altura.

## 5. Mark

Nenhum arquivo em `public/assets/` ou `assets/` foi alterado desde `d111fd3` (`git diff --stat d111fd3 HEAD -- public/assets assets` vazio) ⇒ atlas/JSON do Mark, incluindo a correção `attack_json_burst_03` da R04.04, permanecem **idênticos**; nenhum atlas foi regenerado. O comparador de pixels (`compare-mark-json-vfx-r04-04.py`) não pôde ser reexecutado neste ambiente (falta o módulo Python `PIL`), então a garantia é por **identidade de arquivos**; o teste F01 do `validate-r04-04.mjs` (TextSafeFacing/atlas em Mark) passou.
