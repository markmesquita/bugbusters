import Phaser from 'phaser';

export interface ShineRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Pt = { x: number; y: number };

/** Sutherland–Hodgman contra um retângulo alinhado aos eixos. */
function clipToRect(poly: Pt[], r: ShineRect): Pt[] {
  const edges: Array<{
    inside: (p: Pt) => boolean;
    intersect: (a: Pt, b: Pt) => Pt;
  }> = [
    {
      inside: (p) => p.x >= r.x,
      intersect: (a, b) => ({ x: r.x, y: a.y + ((b.y - a.y) * (r.x - a.x)) / (b.x - a.x) })
    },
    {
      inside: (p) => p.x <= r.x + r.width,
      intersect: (a, b) => ({
        x: r.x + r.width,
        y: a.y + ((b.y - a.y) * (r.x + r.width - a.x)) / (b.x - a.x)
      })
    },
    {
      inside: (p) => p.y >= r.y,
      intersect: (a, b) => ({ x: a.x + ((b.x - a.x) * (r.y - a.y)) / (b.y - a.y), y: r.y })
    },
    {
      inside: (p) => p.y <= r.y + r.height,
      intersect: (a, b) => ({
        x: a.x + ((b.x - a.x) * (r.y + r.height - a.y)) / (b.y - a.y),
        y: r.y + r.height
      })
    }
  ];
  let out = poly;
  for (const e of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const curIn = e.inside(cur);
      const prevIn = e.inside(prev);
      if (curIn) {
        if (!prevIn) out.push(e.intersect(prev, cur));
        out.push(cur);
      } else if (prevIn) {
        out.push(e.intersect(prev, cur));
      }
    }
    if (out.length === 0) return out;
  }
  return out;
}

/**
 * "Passagem de luz": faixa diagonal aditiva recortada matematicamente ao retângulo alvo
 * (sem máscaras do WebGL, portanto estável em qualquer dispositivo e sem custo de stencil).
 * Um único Graphics é redesenhado apenas enquanto a passagem está ativa.
 */
export class ClippedShine {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private tween: Phaser.Tweens.Tween | null = null;
  private rect: ShineRect;

  constructor(
    private readonly scene: Phaser.Scene,
    rect: ShineRect,
    private readonly opts: {
      bandWidth?: number;
      skew?: number;
      color?: number;
      alpha?: number;
      depth?: number;
    } = {}
  ) {
    this.rect = rect;
    this.gfx = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(opts.depth ?? 20);
  }

  public setRect(rect: ShineRect): void {
    this.rect = rect;
  }

  public setVisible(v: boolean): void {
    this.gfx.setVisible(v);
  }

  private draw(p: number): void {
    const { x, y, width, height } = this.rect;
    const bw = this.opts.bandWidth ?? 70;
    const skew = this.opts.skew ?? 40;
    const color = this.opts.color ?? 0xffffff;
    const baseAlpha = this.opts.alpha ?? 0.5;
    const travel = width + bw + skew * 2;
    const cx = x - bw / 2 - skew + p * travel;
    this.gfx.clear();
    const layers: Array<[number, number]> = [
      [1.0, 0.28],
      [0.62, 0.45],
      [0.26, 0.85]
    ];
    for (const [wMul, aMul] of layers) {
      const hw = (bw * wMul) / 2;
      const poly: Pt[] = [
        { x: cx - hw + skew / 2, y },
        { x: cx + hw + skew / 2, y },
        { x: cx + hw - skew / 2, y: y + height },
        { x: cx - hw - skew / 2, y: y + height }
      ];
      const clipped = clipToRect(poly, this.rect);
      if (clipped.length < 3) continue;
      this.gfx.fillStyle(color, baseAlpha * aMul);
      this.gfx.fillPoints(clipped, true);
    }
  }

  /** Executa uma passagem. Reinicia caso já esteja em andamento (nunca acumula tweens). */
  public sweep(duration: number): void {
    this.tween?.remove();
    const counter = { p: 0 };
    this.tween = this.scene.tweens.add({
      targets: counter,
      p: 1,
      duration,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.draw(counter.p),
      onComplete: () => {
        this.gfx.clear();
        this.tween = null;
      }
    });
  }

  public stop(): void {
    this.tween?.remove();
    this.tween = null;
    this.gfx.clear();
  }

  public destroy(): void {
    this.tween?.remove();
    this.tween = null;
    this.gfx.destroy();
  }
}
