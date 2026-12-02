import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { HEROES_CONFIG, HeroProfile } from '../config/heroesConfig';
import { InputAdapter } from '../input/InputAdapter';
import { sessionState } from '../systems/SessionStateSystem';
import { TopBarUI } from '../ui/TopBarUI';
import { arcadeAudio } from '../systems/ArcadeAudio';

export class CharacterSelectScene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private selectedIndex = 0;
  private inputUnlockAt = 0;
  private starting = false;

  private cardBackgrounds: Phaser.GameObjects.Rectangle[] = [];
  private cardAtlasSprites: Phaser.GameObjects.Sprite[] = [];
  private detailTitleText!: Phaser.GameObjects.Text;
  private detailSpecsText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: SCENE_KEYS.CHARACTER_SELECT });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    // Evita que o ENTER que confirmou o nome/menu confirme o herói imediatamente (key repeat)
    this.inputUnlockAt = this.time.now + 420;
    this.starting = false;
    this.cameras.main.fadeIn(260, 0, 0, 0);
    this.cardBackgrounds = [];
    this.cardAtlasSprites = [];

    const currentHeroId = sessionState.getState().selectedHeroId;
    const initialIdx = HEROES_CONFIG.findIndex((h) => h.id === currentHeroId);
    this.selectedIndex = initialIdx >= 0 ? initialIdx : 0;

    const W = GAME_RESOLUTION.WIDTH;
    this.cameras.main.setBackgroundColor('#090d16');

    this.topBar = new TopBarUI(this, {
      title: 'ESCOLHA SEU HERÓI',
      subtitle: 'Setas ◀ ▶ para escolher • ENTER para iniciar a Fase 1',
      onPauseOrExit: () => this.scene.start(SCENE_KEYS.MAIN_MENU)
    });

    const startX = 240;
    const gapX = 400;
    const cardY = 275;

    HEROES_CONFIG.forEach((hero, index) => {
      const x = startX + index * gapX;
      this.createHeroCard(hero, index, x, cardY);
    });

    this.add
      .rectangle(W / 2, 588, 1200, 188, 0x0f172a, 0.95)
      .setStrokeStyle(2, 0x38bdf8, 0.9);

    this.detailTitleText = this.add.text(64, 512, '', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#facc15',
      fontStyle: 'bold'
    });

    this.detailSpecsText = this.add.text(64, 548, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#e2e8f0',
      lineSpacing: 8,
      wordWrap: { width: 830 }
    });

    const startBtnBg = this.add
      .rectangle(1085, 588, 290, 64, 0x16a34a, 0.98)
      .setStrokeStyle(3, 0xfacc15, 1)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(1085, 588, 'INICIAR PARTIDA ➔\n(ENTER / ESPAÇO)', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#ffffff',
        align: 'center',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    startBtnBg.on('pointerdown', () => this.confirmHeroAndStart());

    this.refreshSelectionUI();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputAdapter.destroy();
      this.topBar.destroy();
    });
  }

  private createHeroCard(hero: HeroProfile, index: number, x: number, y: number): void {
    const bg = this.add
      .rectangle(x, y, 360, 390, 0x1e293b, 0.92)
      .setStrokeStyle(3, 0x475569, 1)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(x, y - 168, hero.name, {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#facc15',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.add
      .text(x, y - 142, `${hero.title} • ${hero.capeAndBadge}`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#38bdf8'
      })
      .setOrigin(0.5);

    this.add.ellipse(x, y + 78, 104, 26, 0x000000, 0.48);

    const atlasSprite = this.add
      .sprite(x, y + 78, hero.atlasKey, 'idle_01')
      .setOrigin(hero.virtualOrigin.x, hero.virtualOrigin.y)
      .setScale(hero.baseScale * 1.02);
    this.cardAtlasSprites.push(atlasSprite);

    const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
    const statsLabel = [
      `Força:      ${stars(hero.attributes.strength)}`,
      `Velocidade: ${stars(hero.attributes.speed)}`,
      `Alcance:    ${stars(hero.attributes.reach)}`
    ].join('\n');

    this.add
      .text(x, y + 135, statsLabel, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f8fafc',
        lineSpacing: 4
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      this.selectedIndex = index;
      this.refreshSelectionUI();
    });

    bg.on('pointerdown', () => {
      if (this.selectedIndex === index) {
        this.confirmHeroAndStart();
      } else {
        this.selectedIndex = index;
        this.refreshSelectionUI();
      }
    });

    this.cardBackgrounds.push(bg);
  }

  private refreshSelectionUI(): void {
    const selectedHero = HEROES_CONFIG[this.selectedIndex];
    sessionState.setSelectedHero(selectedHero.id);

    HEROES_CONFIG.forEach((hero, idx) => {
      const isSelected = idx === this.selectedIndex;
      const bg = this.cardBackgrounds[idx];
      bg.setFillStyle(isSelected ? 0x0f172a : 0x1e293b, 0.96);
      bg.setStrokeStyle(isSelected ? 4 : 2, isSelected ? 0xfacc15 : 0x475569, 1);

      const atlasSprite = this.cardAtlasSprites[idx];
      const animKey = isSelected ? `${hero.id}:walk` : `${hero.id}:idle`;
      if (atlasSprite.anims.currentAnim?.key !== animKey) {
        atlasSprite.play(animKey, true);
      }
    });

    this.detailTitleText.setText(`${selectedHero.name} — ${selectedHero.title}`);

    this.detailSpecsText.setText(
      [
        `• Combo Básico: ${selectedHero.basicCombo.join(' ➔ ')}`,
        `• Golpe Especial (${selectedHero.specialMoveName}): ${selectedHero.specialMoveDescription}`,
        `• Arma Favorita: ${selectedHero.favoriteWeapon}`
      ].join('\n')
    );
  }

  private confirmHeroAndStart(): void {
    const hero = HEROES_CONFIG[this.selectedIndex];
    if (this.starting) return;
    this.starting = true;
    sessionState.setSelectedHero(hero.id);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.scene.start(SCENE_KEYS.STAGE_01);
  }

  public update(): void {
    const snap = this.inputAdapter.update();
    if (this.time.now < this.inputUnlockAt || this.starting) return;

    if (snap.justPressed.has('MOVE_LEFT')) {
      this.selectedIndex = (this.selectedIndex - 1 + HEROES_CONFIG.length) % HEROES_CONFIG.length;
      this.refreshSelectionUI();
    } else if (snap.justPressed.has('MOVE_RIGHT')) {
      this.selectedIndex = (this.selectedIndex + 1) % HEROES_CONFIG.length;
      this.refreshSelectionUI();
    } else if (snap.justPressed.has('CANCEL') || snap.justPressed.has('PAUSE')) {
      this.scene.start(SCENE_KEYS.MAIN_MENU);
    } else if (snap.justPressed.has('CONFIRM')) {
      this.confirmHeroAndStart();
    }
  }
}
