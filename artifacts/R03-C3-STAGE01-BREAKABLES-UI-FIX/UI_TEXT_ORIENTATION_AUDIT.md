# UI_TEXT_ORIENTATION_AUDIT — R03-C3-STAGE01-BREAKABLES-UI-FIX

## 1. Inventário de textos no jogo

| Origem | Tipo | Espelhava? | Observação |
|---|---|---|---|
| Label do jogador `DEV-01` | Phaser `Text` | **Não** | Nunca foi espelhada, nem é filha do sprite. Offset X em relação ao herói é constante (`distinctOffsets: [0]`). |
| Moeda/itens, HUD, avisos (`+35% HP`, `Moeda Alada`) | Phaser `Text` | Não | Independentes do flip. |
| Números de dano | n/a | n/a | **O jogo não tem damage numbers.** |
| `<REQ>` dos projéteis | Phaser `Text` filho de container | Não | Container sem flip (`ProjectileEntity.ts`, não alterado). |
| **Texto pintado nos frames dos atlases** (JAVA, JS, `</>`, `400`, `REQ`, símbolos) | **Pixels no PNG** | **SIM (causa do bug)** | `setFlipX(true)` espelhava as letras ao virar à esquerda. |

## 2. Causa raiz

`HeroEntity.syncTransforms` e `EnemyEntity.syncTransforms` aplicavam `sprite.setFlipX(facing === -1)`. Como o texto está pintado nos frames (ex.: "JAVA" no golpe finalizador do Róberio, "JS" no crachá, glifos ciano do Carlos, `<JSON>` do Mark, "400" do HTTP_400, "REQ" do spammer), o flip espelhava o texto junto com o personagem.

## 3. Estratégia: atlases "text-safe" (`__left`)

Não foi desativado o flip da lógica de personagem e a arte original não foi alterada. Foram gerados offline **atlases espelhados com o texto preservado**:

1. Para cada frame, a imagem é espelhada horizontalmente.
2. Cada retângulo de texto (`x, y, w, h`) é substituído pelos pixels **originais não espelhados**, colados em `mx = frameW - x - w` (posição espelhada).
3. O JSON do atlas é o mesmo (mesmos frames, mesmos pivots); só o PNG muda.

Runtime (`src/game/systems/TextSafeFacing.ts`):

- `preloadTextSafeAtlases(scene)` carrega `<key>__left` (chamado em `PreloadScene`).
- `applyTextSafeFacing(sprite, baseAtlasKey, facing)`: virado à esquerda, usa `setTexture(<key>__left, frame)` com `setFlipX(false)`; virado à direita, usa o atlas original com `setFlipX(false)`. Atlases sem texto continuam usando `setFlipX`.
- A troca é reaplicada a cada `syncTransforms`, porque a animação do Phaser reseta a textura a cada troca de frame.
- `HeroEntity.getFacingDebug()` / `EnemyEntity.getFacingDebug()` expõem facing, frame, textura e `flipX` para teste.

Script gerador: `scripts/process-text-safe-atlases-r03-c3.py`. Saída: `public/assets/processed/r03_c3/text_safe/<key>__left.png` e `text_regions.json`. Folhas de debug com as regiões: `text_regions_debug/*.png`.

## 4. Frames com texto por atlas

| Atlas | Frames com texto / total | O que foi detectado |
|---|---|---|
| `hero_roberio_r03_atlas` | 45 / 52 | Crachá amarelo "JS" e JAVA do golpe finalizador/slam |
| `hero_carlos_r03_atlas` | 3 / 52 | Glifos ciano em `victory_04..06` |
| `hero_mark_r03_atlas` | 1 / 52 | `<JSON>` em `attack_json_burst_03` |
| `enemy_http_400_atlas` | 47 / 48 | Dígitos "400" vermelhos |
| `enemy_purple_goblin_atlas` | 4 / 48 | `<REQ>` em `throw_req_03..06` |

## 5. Limitação conhecida de arte (fora do escopo)

O texto `<JSON>` do Mark aparece como `<JSC` porque o frame original `attack_json_burst_03` já está **cortado na borda do atlas** (defeito de arte anterior à R03-C3). A correção garante que ele **não seja espelhado**; recompor a arte fica para uma rodada de arte. O texto é idêntico nas duas direções.

## 6. Validação (3 heróis + inimigos)

`scripts/validate-r03-c3-text-orientation.mjs <hero>`. Teclas reais; congelamento de frames exatos via `scene.pause()`.

| Check | Róberio | Carlos | Mark |
|---|---|---|---|
| T1 label `DEV-01` idêntica em pixels nas duas direções (MD5) | PASS | PASS | PASS |
| T1b offset X da label em relação ao herói não muda ao virar | PASS | PASS | PASS |
| T1c nenhum `Text` espelhado (idle direita e esquerda) | PASS | PASS | PASS |
| T1d esquerda usa `__left` sem flipX, direita usa o original sem flip | PASS | PASS | PASS |
| T2 nenhum `Text` espelhado em caminhada, corrida, ataque, especial e viradas (123/123/131 amostras) | PASS | PASS | PASS |
| T2b label não oscila lateralmente | PASS | PASS | PASS |
| T2c esquerda sempre `__left`, direita sempre sem flip | PASS | PASS | PASS |
| T3 VFX textual do golpe finalizador (direita e esquerda) | PASS | PASS | PASS |
| T4 especial (direita e esquerda) | PASS | PASS | PASS |
| T5 pose de vitória (direita e esquerda) | PASS | PASS | PASS |
| T6 inimigos HTTP_400 e REQ_SPAMMER à esquerda usam `__left` | PASS | PASS | PASS |

Erros de console: 0 nos 3 heróis.

Evidências:

- `evidencias/03_heroi_direita_esquerda_label.png`: herói voltado à direita e à esquerda com a label.
- `evidencias/04_label_zoom.png`: label ampliada, idêntica nas duas direções.
- `evidencias/05_vfx_textual_3_herois.png`: JAVA, glifo ciano e `<JSC` legíveis nas duas direções.
- `evidencias/06_especiais_3_herois.png` e `evidencias/07_inimigos_texto.png`.
- GIFs de viradas: `videos/TEXT_ORIENTATION_{ROBERIO,CARLOS,MARK}_TURNS.gif`.
