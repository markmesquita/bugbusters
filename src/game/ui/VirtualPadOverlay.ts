import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { GameCommand } from '../input/CommandTypes';
import { TouchInputSource } from '../input/TouchInputSource';

/**
 * Overlay de controles virtuais touchscreen conectado diretamente ao TouchInputSource,
 * suportando D-Pad 2.5D, Corrida, Ataque, Pulo e Especial em dispositivos móveis e desktops.
 */
export class VirtualPadOverlay {
  private readonly container: Phaser.GameObjects.Container;
  private readonly touchSource: TouchInputSource;

  constructor(scene: Phaser.Scene, touchSource: TouchInputSource, initialVisible = false) {
    this.touchSource = touchSource;
    this.container = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(1900)
      .setVisible(initialVisible);

    // D-Pad direcional à esquerda
    const baseX = 135;
    const baseY = GAME_RESOLUTION.HEIGHT - 120;
    this.createPadButton(scene, baseX, baseY - 54, 52, 46, '▲', 'MOVE_UP', 0x1e293b);
    this.createPadButton(scene, baseX, baseY + 54, 52, 46, '▼', 'MOVE_DOWN', 0x1e293b);
    this.createPadButton(scene, baseX - 58, baseY, 52, 46, '◀', 'MOVE_LEFT', 0x1e293b);
    this.createPadButton(scene, baseX + 58, baseY, 52, 46, '▶', 'MOVE_RIGHT', 0x1e293b);

    // Botões de ação à direita
    const actX = GAME_RESOLUTION.WIDTH - 175;
    const actY = GAME_RESOLUTION.HEIGHT - 120;
    this.createPadButton(scene, actX - 74, actY + 22, 76, 48, 'ATAQUE', 'ATTACK', 0xdc2626);
    this.createPadButton(scene, actX + 8, actY - 34, 76, 48, 'PULO', 'JUMP', 0x2563eb);
    this.createPadButton(scene, actX + 90, actY + 22, 82, 48, 'ESPECIAL', 'SPECIAL', 0x7c3aed);
    this.createPadButton(scene, actX - 74, actY - 34, 76, 48, 'CORRER', 'RUN', 0x0d9488);
  }

  private createPadButton(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    command: GameCommand,
    colorHex: number
  ): void {
    const bg = scene.add
      .rectangle(x, y, w, h, colorHex, 0.68)
      .setStrokeStyle(2, 0xe2e8f0, 0.75)
      .setInteractive();

    const txt = scene.add
      .text(x, y, label, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const press = () => {
      bg.setAlpha(0.95);
      this.touchSource.setCommandState(command, true);
    };
    const release = () => {
      bg.setAlpha(0.68);
      this.touchSource.setCommandState(command, false);
    };

    bg.on('pointerdown', press);
    bg.on('pointerup', release);
    bg.on('pointerout', release);
    bg.on('pointerupoutside', release);

    this.container.add([bg, txt]);
  }

  public setVisible(visible: boolean): void {
    this.container.setVisible(visible);
    if (!visible) {
      this.touchSource.clearAll();
    }
  }

  public isVisible(): boolean {
    return this.container.visible;
  }

  public destroy(): void {
    this.touchSource.clearAll();
    this.container.destroy(true);
  }
}
