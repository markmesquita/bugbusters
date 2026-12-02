import Phaser from 'phaser';
import { UI_COLORS } from '../../config/uiConfig';

export type RowKind = 'button' | 'toggle' | 'slider';

export interface RowSpec {
  id: string;
  label: string;
  kind: RowKind;
  /** Texto do valor à direita (toggle/slider). */
  getValue?: () => string;
  /** Cor do valor (toggle). */
  getValueColor?: () => string;
  /** 0..1 para o preenchimento da barra de slider. */
  getRatio?: () => number;
  onActivate?: () => void;
  onAdjust?: (dir: -1 | 1) => void;
  /** Linhas de destaque (ex.: VOLTAR) usam tom secundário. */
  secondary?: boolean;
}

const CHAMFER = 13;
const FONT = '"Courier New", Courier, monospace';

/**
 * Linha de menu arcade: painel chanfrado azul-escuro com contorno técnico;
 * selecionada = fundo azul institucional + contorno dourado luminoso + seta.
 * O estado selecionado é distinguível SEM animação (cor, contorno e seta).
 * A zona interativa é fixa (não acompanha o deslocamento visual), preservando o layout estável.
 */
export class MenuRow {
  public readonly container: Phaser.GameObjects.Container;
  public readonly zone: Phaser.GameObjects.Zone;
  public readonly arrowZones: Phaser.GameObjects.Zone[] = [];
  public readonly glow: Phaser.GameObjects.Graphics;
  public readonly arrow: Phaser.GameObjects.Text;

  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly labelText: Phaser.GameObjects.Text;
  private readonly valueText: Phaser.GameObjects.Text | null = null;
  private readonly barGfx: Phaser.GameObjects.Graphics | null = null;
  private readonly arrowL: Phaser.GameObjects.Text | null = null;
  private readonly arrowR: Phaser.GameObjects.Text | null = null;
  public selected = false;

  constructor(
    scene: Phaser.Scene,
    public readonly spec: RowSpec,
    public readonly x: number,
    public readonly y: number,
    public readonly width: number,
    public readonly height: number,
    parent: Phaser.GameObjects.Container
  ) {
    this.container = scene.add.container(x, y);
    parent.add(this.container);

    this.bg = scene.add.graphics();
    this.glow = scene.add.graphics();
    this.glow.setAlpha(0);

    const fontSize = height >= 46 ? 22 : 17;
    this.labelText = scene.add
      .text(36, height / 2, spec.label, {
        fontFamily: FONT,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color: '#e9f1ff',
        resolution: 2
      })
      .setOrigin(0, 0.5);

    this.arrow = scene.add
      .text(14, height / 2, '▶', {
        fontFamily: FONT,
        fontSize: `${fontSize - 2}px`,
        fontStyle: 'bold',
        color: UI_COLORS.TEXT_GOLD,
        resolution: 2
      })
      .setOrigin(0, 0.5)
      .setVisible(false);

    this.container.add([this.bg, this.glow, this.labelText, this.arrow]);

    if (spec.kind === 'toggle') {
      this.valueText = scene.add
        .text(width - 22, height / 2, '', {
          fontFamily: FONT,
          fontSize: `${fontSize - 2}px`,
          fontStyle: 'bold',
          color: '#e9f1ff',
          resolution: 2
        })
        .setOrigin(1, 0.5);
      this.container.add(this.valueText);
    } else if (spec.kind === 'slider') {
      this.barGfx = scene.add.graphics();
      this.valueText = scene.add
        .text(width - 78, height / 2, '', {
          fontFamily: FONT,
          fontSize: `${fontSize - 3}px`,
          fontStyle: 'bold',
          color: '#e9f1ff',
          resolution: 2
        })
        .setOrigin(0, 0.5);
      this.arrowL = scene.add
        .text(width - 214, height / 2, '◀', {
          fontFamily: FONT,
          fontSize: `${fontSize}px`,
          fontStyle: 'bold',
          color: UI_COLORS.TEXT_GOLD_SOFT,
          resolution: 2
        })
        .setOrigin(0.5);
      this.arrowR = scene.add
        .text(width - 22, height / 2, '▶', {
          fontFamily: FONT,
          fontSize: `${fontSize}px`,
          fontStyle: 'bold',
          color: UI_COLORS.TEXT_GOLD_SOFT,
          resolution: 2
        })
        .setOrigin(0.5);
      this.container.add([this.barGfx, this.valueText, this.arrowL, this.arrowR]);

      // Zonas fixas das setas (alvos de toque ≥ 44 px)
      const zl = scene.add
        .zone(x + width - 214, y + height / 2, 48, height)
        .setInteractive({ useHandCursor: true });
      const zr = scene.add
        .zone(x + width - 22, y + height / 2, 48, height)
        .setInteractive({ useHandCursor: true });
      this.arrowZones.push(zl, zr);
    }

    // Zona principal fixa; para sliders é reduzida para não sobrepor as setas
    const mainW = spec.kind === 'slider' ? width - 250 : width;
    this.zone = scene.add
      .zone(x + mainW / 2, y + height / 2, mainW, height)
      .setInteractive({ useHandCursor: true });

    this.redraw();
    this.refresh();
  }

  private polygon(inset = 0): Phaser.Types.Math.Vector2Like[] {
    const w = this.width - inset * 2;
    const h = this.height - inset * 2;
    const c = CHAMFER;
    const o = inset;
    return [
      { x: o, y: o },
      { x: o + w - c, y: o },
      { x: o + w, y: o + c },
      { x: o + w, y: o + h },
      { x: o + c, y: o + h },
      { x: o, y: o + h - c }
    ];
  }

  private redraw(): void {
    const g = this.bg;
    g.clear();
    const sec = this.spec.secondary === true;
    if (this.selected) {
      g.fillStyle(0x16348f, 0.96);
      g.fillPoints(this.polygon(1), true);
      g.fillStyle(0x2b56d6, 0.45);
      g.fillRect(1, 1, this.width - 2, this.height / 2 - 1);
      g.lineStyle(3, UI_COLORS.GOLD, 1);
      g.strokePoints(this.polygon(1.5), true, true);
    } else {
      g.fillStyle(sec ? 0x0a1024 : 0x0c1a3c, 0.9);
      g.fillPoints(this.polygon(1), true);
      g.lineStyle(2, sec ? 0x3a4a6b : 0x3f6aa8, 1);
      g.strokePoints(this.polygon(1), true, true);
      // detalhe técnico: tick no canto
      g.fillStyle(0x38bdf8, 0.7);
      g.fillRect(this.width - 34, 5, 20, 2);
    }

    const glow = this.glow;
    glow.clear();
    glow.lineStyle(7, UI_COLORS.GOLD, 0.38);
    glow.strokePoints(this.polygon(-2), true, true);

    this.labelText.setColor(this.selected ? UI_COLORS.TEXT_GOLD : sec ? '#b6c4dd' : '#e9f1ff');
    this.arrow.setVisible(this.selected);
  }

  public setSelected(selected: boolean): void {
    if (this.selected === selected) return;
    this.selected = selected;
    this.redraw();
    if (!selected) this.glow.setAlpha(0);
    else this.glow.setAlpha(1);
  }

  /** Atualiza texto/cor/barra de valor. */
  public refresh(): void {
    const { spec } = this;
    if (this.valueText && spec.getValue) {
      this.valueText.setText(spec.getValue());
      if (spec.getValueColor) this.valueText.setColor(spec.getValueColor());
    }
    if (this.barGfx && spec.getRatio) {
      const g = this.barGfx;
      g.clear();
      const bx = this.width - 190;
      const by = this.height / 2 - 5;
      const bw = 104;
      g.fillStyle(0x050914, 1);
      g.fillRect(bx, by, bw, 10);
      g.fillStyle(this.selected ? UI_COLORS.GOLD : 0x38bdf8, 1);
      g.fillRect(bx + 1, by + 1, Math.round((bw - 2) * spec.getRatio()), 8);
      g.lineStyle(1, 0x7c93c0, 1);
      g.strokeRect(bx, by, bw, 10);
    }
  }

  public setInteractiveEnabled(enabled: boolean): void {
    if (enabled) {
      this.zone.setInteractive({ useHandCursor: true });
      this.arrowZones.forEach((z) => z.setInteractive({ useHandCursor: true }));
    } else {
      this.zone.disableInteractive();
      this.arrowZones.forEach((z) => z.disableInteractive());
    }
  }

  public destroy(): void {
    this.zone.destroy();
    this.arrowZones.forEach((z) => z.destroy());
    this.container.destroy(true);
  }

  /** Retângulo (coordenadas de tela) usado pelo brilho periódico. */
  public get rect(): { x: number; y: number; width: number; height: number } {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }
}
