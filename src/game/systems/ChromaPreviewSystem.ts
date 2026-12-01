import Phaser from 'phaser';

/**
 * Gera em memória (CanvasTexture) uma visualização com remoção não destrutiva
 * do fundo verde chroma-key presente nos JPEGs originais, mantendo 100% das dimensões
 * originais e sem modificar ou recortar nenhum arquivo em disco.
 */
export class ChromaPreviewSystem {
  public static getOrCreateKeyedTexture(scene: Phaser.Scene, sourceKey: string): string {
    const targetKey = `${sourceKey}__chroma`;
    if (scene.textures.exists(targetKey)) {
      return targetKey;
    }

    if (!scene.textures.exists(sourceKey)) {
      return sourceKey;
    }

    const sourceTexture = scene.textures.get(sourceKey);
    const sourceImage = sourceTexture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    if (!sourceImage || !sourceImage.width || !sourceImage.height) {
      return sourceKey;
    }

    const width = sourceImage.width;
    const height = sourceImage.height;
    const canvasTexture = scene.textures.createCanvas(targetKey, width, height);
    if (!canvasTexture) {
      return sourceKey;
    }

    const ctx = canvasTexture.getContext();
    ctx.drawImage(sourceImage, 0, 0);

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Amostra o pixel do canto superior esquerdo como referência do chroma-key verde
    const refR = data[0];
    const refG = data[1];
    const refB = data[2];

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const dr = r - refR;
      const dg = g - refG;
      const db = b - refB;
      const distSq = dr * dr + dg * dg + db * db;

      const isStrongGreen = g > 145 && g - r > 38 && g - b > 34;
      if (distSq < 1850 || isStrongGreen) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    canvasTexture.refresh();

    return targetKey;
  }
}
