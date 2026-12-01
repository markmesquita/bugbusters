import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { InputAdapter } from '../input/InputAdapter';

export class MainMenuScene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private selectedIndex = 0;
  private menuButtons: {
    bg: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
    action: () => void;
  }[] = [];

  constructor() {
    super({ key: SCENE_KEYS.MAIN_MENU });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    this.menuButtons = [];
    this.selectedIndex = 0;

    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;

    this.cameras.main.setBackgroundColor('#090d16');

    // Utiliza splash.png efetivamente como arte principal de abertura
    if (this.textures.exists('ui_splash')) {
      const splash = this.add.image(W / 2, H / 2, 'ui_splash');
      const scale = Math.min(W / splash.width, H / splash.height);
      splash.setScale(scale);
    }

    // Barra inferior translúcida para os botões de ação do menu principal
    this.add
      .rectangle(W / 2, H - 58, 980, 76, 0x090d16, 0.86)
      .setStrokeStyle(2, 0xfacc15, 0.9);

    this.createMenuButton(W / 2 - 310, H - 58, 290, '▶ INICIAR PARTIDA', () => {
      this.scene.start(SCENE_KEYS.CHARACTER_SELECT);
    });

    this.createMenuButton(W / 2, H - 58, 290, '⚡ JOGAR FASE 1', () => {
      this.scene.start(SCENE_KEYS.STAGE_01);
    });

    this.createMenuButton(W / 2 + 310, H - 58, 290, '⛶ TELA CHEIA', () => {
      if (this.scale.isFullscreen) {
        this.scale.stopFullscreen();
      } else {
        this.scale.startFullscreen();
      }
    });

    this.refreshMenuHighlight();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputAdapter.destroy();
    });
  }

  private createMenuButton(
    x: number,
    y: number,
    width: number,
    text: string,
    action: () => void
  ): void {
    const idx = this.menuButtons.length;
    const bg = this.add
      .rectangle(x, y, width, 46, 0x1e293b, 0.95)
      .setStrokeStyle(2, 0x475569, 1)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#f8fafc',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      this.selectedIndex = idx;
      this.refreshMenuHighlight();
    });
    bg.on('pointerdown', action);

    this.menuButtons.push({ bg, label, action });
  }

  private refreshMenuHighlight(): void {
    this.menuButtons.forEach((btn, idx) => {
      const isSelected = idx === this.selectedIndex;
      btn.bg.setFillStyle(isSelected ? 0x1d4ed8 : 0x1e293b, 0.98);
      btn.bg.setStrokeStyle(isSelected ? 3 : 2, isSelected ? 0xfacc15 : 0x475569, 1);
      btn.label.setColor(isSelected ? '#facc15' : '#f8fafc');
    });
  }

  public update(): void {
    const snap = this.inputAdapter.update();
    if (snap.justPressed.has('MOVE_LEFT') || snap.justPressed.has('MOVE_UP')) {
      this.selectedIndex =
        (this.selectedIndex - 1 + this.menuButtons.length) % this.menuButtons.length;
      this.refreshMenuHighlight();
    } else if (snap.justPressed.has('MOVE_RIGHT') || snap.justPressed.has('MOVE_DOWN')) {
      this.selectedIndex = (this.selectedIndex + 1) % this.menuButtons.length;
      this.refreshMenuHighlight();
    } else if (snap.justPressed.has('CONFIRM')) {
      this.menuButtons[this.selectedIndex]?.action();
    }
  }
}
