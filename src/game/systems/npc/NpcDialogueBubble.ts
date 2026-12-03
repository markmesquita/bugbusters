import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../../config/constants';

/**
 * R03-C4 — Balão de fala em espaço de mundo, ancorado ao NPC.
 * - Texto sempre em orientação correta (o balão NÃO herda flipX do sprite).
 * - Posição limitada à janela visível (margens) e abaixo da faixa do banner de eventos (HUD superior).
 * - Contraste alto (fundo escuro opaco, borda na cor do NPC, texto claro) e quebra de linha automática.
 * - Nunca é substituído por outra fala antes de expirar: o enfileiramento é feito pelo NpcEventController.
 */
export const BUBBLE_STYLE = {
  fontSizePx: 20,
  maxTextWidthPx: 520,
  padX: 18,
  padY: 14,
  tailH: 14,
  screenMargin: 20,
  /** Abaixo do banner de eventos (centro y=118, altura 56 => base ~146). */
  minTopY: 164,
  depth: 1600
} as const;

export class NpcDialogueBubble {
  private readonly container: Phaser.GameObjects.Container;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly textObj: Phaser.GameObjects.Text;
  private readonly accent: number;
  private boxW = 0;
  private boxH = 0;
  private lastTailX = Number.NaN;
  private lastCenterX = Number.NaN;
  private alphaTarget = 0;
  public currentText = '';

  constructor(scene: Phaser.Scene, accentColor: number) {
    this.accent = accentColor;
    this.container = scene.add.container(0, 0).setDepth(BUBBLE_STYLE.depth).setVisible(false).setAlpha(0);
    this.gfx = scene.add.graphics();
    this.textObj = scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: `${BUBBLE_STYLE.fontSizePx}px`,
        color: '#f8fafc',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: BUBBLE_STYLE.maxTextWidthPx, useAdvancedWrap: true },
        lineSpacing: 6
      })
      .setOrigin(0.5);
    this.container.add([this.gfx, this.textObj]);
  }

  public show(text: string): void {
    this.currentText = text;
    this.textObj.setText(text);
    this.boxW = Math.ceil(this.textObj.width) + BUBBLE_STYLE.padX * 2;
    this.boxH = Math.ceil(this.textObj.height) + BUBBLE_STYLE.padY * 2;
    this.lastTailX = Number.NaN;
    this.lastCenterX = Number.NaN;
    this.container.setVisible(true);
    this.alphaTarget = 1;
  }

  public hide(): void {
    this.alphaTarget = 0;
    this.currentText = '';
  }

  public get isShowing(): boolean {
    return this.alphaTarget > 0;
  }

  /** Retângulo do balão em coordenadas de mundo (telemetria/testes). */
  public getWorldRect(): { x: number; y: number; w: number; h: number } | null {
    if (!this.container.visible) return null;
    return {
      x: this.container.x - this.boxW / 2,
      y: this.container.y - this.boxH,
      w: this.boxW,
      h: this.boxH + BUBBLE_STYLE.tailH
    };
  }

  /** `headX/headY` = topo da cabeça do NPC no mundo; `scrollX` = câmera atual. */
  public update(dtMs: number, headX: number, headY: number, scrollX: number): void {
    const a = this.container.alpha;
    const step = dtMs / 180;
    const next = a < this.alphaTarget ? Math.min(this.alphaTarget, a + step) : Math.max(this.alphaTarget, a - step);
    this.container.setAlpha(next);
    if (next <= 0 && this.alphaTarget === 0) {
      this.container.setVisible(false);
      return;
    }
    if (!this.container.visible) return;

    const W = GAME_RESOLUTION.WIDTH;
    const m = BUBBLE_STYLE.screenMargin;
    const half = this.boxW / 2;
    const minC = scrollX + m + half;
    const maxC = scrollX + W - m - half;
    const centerX = Phaser.Math.Clamp(headX, minC, Math.max(minC, maxC));
    const bottomY = Math.max(BUBBLE_STYLE.minTopY + this.boxH, headY - 8);
    this.container.setPosition(Math.round(centerX), Math.round(bottomY));

    const tailX = Phaser.Math.Clamp(headX - centerX, -half + 26, half - 26);
    if (tailX !== this.lastTailX || centerX !== this.lastCenterX) {
      this.lastTailX = tailX;
      this.lastCenterX = centerX;
      this.redraw(tailX);
    }
  }

  private redraw(tailX: number): void {
    const w = this.boxW;
    const h = this.boxH;
    const g = this.gfx;
    g.clear();
    g.fillStyle(0x0b1220, 0.96);
    g.lineStyle(3, this.accent, 1);
    g.fillRoundedRect(-w / 2, -h, w, h, 12);
    g.strokeRoundedRect(-w / 2, -h, w, h, 12);
    g.fillTriangle(tailX - 10, -1, tailX + 10, -1, tailX, BUBBLE_STYLE.tailH);
    g.lineStyle(3, this.accent, 1);
    g.lineBetween(tailX - 10, 0, tailX, BUBBLE_STYLE.tailH);
    g.lineBetween(tailX + 10, 0, tailX, BUBBLE_STYLE.tailH);
    this.textObj.setPosition(0, -h / 2);
  }

  public destroy(): void {
    this.container.destroy(true);
  }
}
