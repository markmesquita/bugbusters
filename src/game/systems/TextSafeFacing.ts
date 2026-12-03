import Phaser from 'phaser';

/**
 * R03-C3 — Orientação segura de texto embutido em sprites.
 *
 * Alguns frames dos atlas trazem texto PINTADO na arte (emblema "JS" e "JAVA" do Róberio, "<JSON>" do Mark,
 * "</>" do notebook do Carlos, "400" do inimigo HTTP 400, etiquetas "REQ" do Goblin). Espelhar o sprite com
 * `setFlipX(true)` inverteria esse texto.
 *
 * Para cada atlas com texto existe um atlas irmão `<atlasKey>__left` (mesmo layout/JSON) gerado por
 * `scripts/process-text-safe-atlases-r03-c3.py`: cada frame já está espelhado, mas com as regiões de texto
 * mantidas na orientação original. Quando a entidade olha para a esquerda o sprite passa a usar esse atlas
 * (sem flipX); para a direita volta ao atlas original. A direção do sprite continua mudando normalmente —
 * apenas o texto deixa de inverter.
 *
 * Labels dinâmicos (Phaser.Text: nome do jogador, status, nome do inimigo, <REQ>, balões) NUNCA herdam flip:
 * eles não são filhos de objetos com scaleX negativo nem de sprites com flipX.
 */

export const LEFT_ATLAS_SUFFIX = '__left';
const LEFT_ATLAS_DIR = 'assets/processed/r03_c3/text_safe';

/** Atlases que possuem texto embutido e, portanto, atlas `__left` (chave -> caminho do JSON original). */
export const TEXT_SAFE_ATLASES: Record<string, string> = {
  hero_roberio_r03_atlas: 'assets/processed/r03/heroes/hero_roberio_r03_atlas.json',
  hero_carlos_r03_atlas: 'assets/processed/r03/heroes/hero_carlos_r03_atlas.json',
  hero_mark_r03_atlas: 'assets/processed/r03/heroes/hero_mark_r03_atlas.json',
  enemy_http_400_atlas: 'assets/processed/r03/enemies/enemy_http_400_atlas.json',
  enemy_purple_goblin_atlas: 'assets/processed/r03/enemies/enemy_purple_goblin_atlas.json'
};

export function leftAtlasKey(atlasKey: string): string {
  return `${atlasKey}${LEFT_ATLAS_SUFFIX}`;
}

/** Enfileira o carregamento dos atlases `__left` (usa o MESMO JSON do atlas original). */
export function preloadTextSafeAtlases(scene: Phaser.Scene): void {
  for (const [key, jsonPath] of Object.entries(TEXT_SAFE_ATLASES)) {
    scene.load.atlas(leftAtlasKey(key), `${LEFT_ATLAS_DIR}/${leftAtlasKey(key)}.png`, jsonPath);
  }
}

/**
 * Aplica a direção ao sprite mantendo o texto embutido legível.
 * Chamar a cada atualização (após o tick de animação do Phaser).
 */
export function applyTextSafeFacing(sprite: Phaser.GameObjects.Sprite, baseAtlasKey: string, facing: 1 | -1): void {
  const left = leftAtlasKey(baseAtlasKey);
  const hasLeft = baseAtlasKey in TEXT_SAFE_ATLASES && sprite.scene.textures.exists(left);
  const currentKey = sprite.texture.key;

  if (hasLeft && facing === -1) {
    if (currentKey !== left) {
      sprite.setTexture(left, sprite.frame.name);
    }
    sprite.setFlipX(false);
    return;
  }

  if (currentKey === left) {
    sprite.setTexture(baseAtlasKey, sprite.frame.name);
  }
  sprite.setFlipX(facing === -1);
}
