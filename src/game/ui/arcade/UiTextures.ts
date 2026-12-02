import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../../config/constants';
import { UI_TEXTURE_KEYS } from '../../config/uiConfig';

/**
 * Texturas procedurais compartilhadas (geradas UMA vez por jogo e reaproveitadas por todas as cenas de UI).
 * Evita recriar canvases a cada navegação (requisito de performance e ciclo de vida).
 */
export function ensureUiTextures(scene: Phaser.Scene): void {
  const tm = scene.textures;
  const W = GAME_RESOLUTION.WIDTH;
  const H = GAME_RESOLUTION.HEIGHT;

  const make = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (tm.exists(key)) return;
    const tex = tm.createCanvas(key, w, h);
    if (!tex) return;
    const ctx = tex.getContext();
    draw(ctx);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  };

  make(UI_TEXTURE_KEYS.SPARK, 8, 8, (ctx) => {
    const g = ctx.createRadialGradient(4, 4, 0, 4, 4, 4);
    g.addColorStop(0, 'rgba(255,240,190,1)');
    g.addColorStop(0.45, 'rgba(255,190,70,0.9)');
    g.addColorStop(1, 'rgba(255,140,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 8);
  });

  make(UI_TEXTURE_KEYS.GLOW, 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  // Barra de brilho diagonal (passagem de luz): gradiente horizontal inclinado com clip
  make(UI_TEXTURE_KEYS.SHINE, 160, 64, (ctx) => {
    ctx.save();
    ctx.transform(1, 0, -0.55, 1, 17, 0);
    const g = ctx.createLinearGradient(0, 0, 160, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 160, 64);
    ctx.restore();
  });

  make(UI_TEXTURE_KEYS.SCANLINES, 4, 4, (ctx) => {
    ctx.clearRect(0, 0, 4, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, 4, 1);
  });

  make(UI_TEXTURE_KEYS.VIGNETTE_SIDE, W, 4, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(6,9,26,0.58)');
    g.addColorStop(0.42, 'rgba(6,9,26,0.14)');
    g.addColorStop(0.58, 'rgba(6,9,26,0.62)');
    g.addColorStop(1, 'rgba(6,9,26,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 4);
  });

  make(UI_TEXTURE_KEYS.VIGNETTE_BOTTOM, 4, H, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(6,9,26,0)');
    g.addColorStop(0.86, 'rgba(6,9,26,0)');
    g.addColorStop(1, 'rgba(6,9,26,0.8)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, H);
  });
}

/** Texturas de imagens oficiais devem ser suavizadas (logotipos/splash são downscale/upscale, não pixel art). */
export function setSmoothFilter(scene: Phaser.Scene, keys: readonly string[]): void {
  for (const key of keys) {
    if (scene.textures.exists(key)) {
      scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
}
