# Relatório Técnico — BUGBUSTERS | R02 — Hero Asset Pipeline

## 1. Resumo Executivo
- **Rodada:** `R02-HERO-ASSETS`
- **Status:** `READY`
- **Validação de Build e Tipos:** `BUILD_OK` (`pnpm typecheck` e `pnpm build` sem erros)
- **Escopo processado:** `roberio_sheet.png.jpeg`, `carlos_sheet.png.jpeg` e `mark_sheet.png.jpeg` (`48` frames validados no total, `16` por herói).

---

## 2. Pipeline Reproduzível e Não Destrutivo (`scripts/process-heroes-r02.py`)

O comando `pnpm assets:heroes` executa o pipeline determinístico em Python (`PIL` + `NumPy`) sem alterar nenhum arquivo em `assets/originals/`:

1. **Remoção de Fundo Verde e Despill Cromático**:
   - Amostragem da mediana de cor nos 4 cantos da imagem para calibrar o tom exato do verde de cada folha (`RGB(110,208,112)` em Róberio, `RGB(110,206,107)` em Carlos e `RGB(101,200,101)` em Mark).
   - *Flood-fill* a partir das bordas + remoção de bolsões internos de chroma-key (entre pernas, braços e cabos), preservando integralmente cores internas dos personagens (calças verde-escuras/azul-petróleo, logo amarelo `JS`, efeito ciano `<JSON> </>` e raios azuis).
   - Aplicação de *chroma despill* no anel de borda (`2px`) adjacente ao canal alfa transparente, neutralizando resíduos verdes causados pela subamostragem `4:2:0` e blocos `8×8` do JPEG.
2. **Detecção dos Limites Reais de Cada Frame (Sem Presumir `512 × 512`)**:
   - Localização automática dos vales reais de separação (`0 pixels` de foreground) entre as 4 linhas e as 4 colunas de cada folha:
     - **Róberio:** Cortes horizontais em `y = [0, 533, 1033, 1542, 2048]` (preservando os pés na linha 0 que chegam a `y=518` e o golpe giratório na linha 2 que chega a `y=1535`).
     - **Carlos:** Cortes horizontais em `y = [0, 525, 1031, 1544, 2048]` e corte vertical ajustado na linha 1 em `x = 938` (preservando os `534px` de largura da *Voadora Dupla Python*).
     - **Mark:** Cortes horizontais em `y = [0, 534, 1028, 1547, 2048]` e corte vertical ajustado na linha 1 em `x = 1580` (preservando integralmente a tag `<JSON> </>` que se estende até `x = 1569`).
3. **Normalização de Escala, Origem e Alinhamento dos Pés**:
   - Cada frame extraído com seu *bounding box* real (`frame: { x, y, w, h }`) foi mapeado em um canvas virtual normalizado de `560 × 540` (`sourceSize` / `spriteSourceSize` com `trimmed: true` no JSON do Phaser 3) de modo que a base dos pés e o eixo central do tronco coincidam sempre no ponto `(280, 500)` — origem normalizada `(0.5, 0.9259)`.
   - Escalas normalizadas no mundo 2.5D (`baseScale`): **Róberio** `0.315` (`~150px`), **Carlos** `0.326` (`~146px`) e **Mark** `0.315` (`~148px`).

---

## 3. Integração no Jogo (`HeroAnimationRegistry`, `HeroEntity`, `CharacterSelectScene`, `Stage01Scene`)

- **`HeroAnimationRegistry.ts`**: Registra no `AnimationManager` do Phaser 3 as animações disponíveis de cada herói (`idle`, `walk`, `attack_1`, `attack_2`, `attack_3`, `attack_combo`, `weapon`, `special`, `jump`, `jump_attack`, `land`, `hurt`, `knockdown`, `getup`, `victory`).
- **`HeroEntity.ts`**: Renderiza o `Phaser.GameObjects.Sprite` com o atlas RGBA, origem cravada nos pés sobre a sombra 2.5D, encadeamento de combo (`J`/`Z`), golpe com arma (`U`), golpe especial (`L`/`X`), salto com ataque aéreo (`K`/`Espaço` + `J`), reação de dano/queda (`H`), pose de vitória (`V`) e *gizmo* visual de bounding box e pivô (`B`).
- **`Stage01Scene.ts` (Inspetor Técnico `TAB`)**: Exibe qualquer um dos 3 heróis sobre fundo quadriculado (*checkerboard*), permitindo alternar entre reprodução das animações em loop (`◀` / `▶`) ou inspeção quadro a quadro dos 16 frames (`▲` / `▼`), exibindo coordenadas reais, tamanho do *bounding box*, cruz de origem nos pés e lista de animações ausentes.

---

## 4. Artefatos Gerados em `artifacts/R02/`

| Arquivo | Descrição |
|---|---|
| `roberio_contact_sheet.png` | Contact sheet 4×4 de Róberio com checkerboard alfa, BBox ciano e pivô nos pés |
| `carlos_contact_sheet.png` | Contact sheet 4×4 de Carlos com checkerboard alfa, BBox ciano e pivô nos pés |
| `mark_contact_sheet.png` | Contact sheet 4×4 de Mark com checkerboard alfa, BBox ciano e pivô nos pés |
| `roberio_animations.gif` | GIF animado demonstrando os 16 frames de Róberio alinhados pelo chão |
| `carlos_animations.gif` | GIF animado demonstrando os 16 frames de Carlos alinhados pelo chão |
| `mark_animations.gif` | GIF animado demonstrando os 16 frames de Mark alinhados pelo chão |
| `r02_character_select.png` | Screenshot da tela de seleção com os 3 heróis em RGBA |
| `stage01_roberio.png` | Screenshot de Róberio integrado à Fase 1 |
| `stage01_carlos.png` | Screenshot de Carlos integrado à Fase 1 |
| `stage01_mark.png` | Screenshot de Mark integrado à Fase 1 |
| `inspector_r02.png` | Screenshot do Inspetor Técnico R02 em execução |
| `hero_frames_metrics.json` | Métricas completas de coordenadas, recortes e dimensões dos 48 frames |
| `MISSING_ANIMATIONS.md` | Diagnóstico detalhado de animações ausentes/inadequadas para o ChatGPT |
