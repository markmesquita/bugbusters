import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { MENU_ANIMATION, TITLE_CONFIG, UI_COLORS, UI_TEXTURE_KEYS } from '../config/uiConfig';
import { arcadeAudio } from '../systems/ArcadeAudio';
import { settingsStore } from '../systems/SettingsStore';
import { ArcadeUiScene } from '../ui/arcade/ArcadeUiScene';
import { ClippedShine } from '../ui/arcade/ClippedShine';
import { setSmoothFilter } from '../ui/arcade/UiTextures';

const W = GAME_RESOLUTION.WIDTH;
const H = GAME_RESOLUTION.HEIGHT;

/**
 * Title Screen: arte splash oficial (composição única, sem segundo logotipo) + camadas independentes:
 * PRESS START, brasas discretas, passagem de brilho localizada sobre o logotipo da arte,
 * leve movimento cinematográfico da câmera/imagem, scanlines opcionais e efeitos sonoros.
 */
export class TitleScene extends ArcadeUiScene {
  private splash!: Phaser.GameObjects.Image;
  private pressStartGroup!: Phaser.GameObjects.Container;
  private pressStartTween: Phaser.Tweens.Tween | null = null;
  private cinematicTweens: Phaser.Tweens.Tween[] = [];
  private embers: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private shine!: ClippedShine;
  private shineTimer: Phaser.Time.TimerEvent | null = null;
  private baseScale = 1;
  private started = false;

  constructor() {
    super({ key: SCENE_KEYS.TITLE });
  }

  public create(): void {
    this.initUi({ crt: true, inputLockMs: 520 });
    this.started = false;
    this.cinematicTweens = [];
    this.pressStartTween = null;
    this.shineTimer = null;
    this.embers = null;

    this.cameras.main.setBackgroundColor('#000000');
    setSmoothFilter(this, [UI_TEXTURE_KEYS.SPLASH]);

    // Camada 1: arte oficial (imagem única, proporção 16:9 mantida em 1280×720)
    this.splash = this.add.image(W / 2, H / 2, UI_TEXTURE_KEYS.SPLASH).setDepth(1);
    this.baseScale = Math.max(W / this.splash.width, H / this.splash.height);
    this.splash.setScale(this.baseScale);

    // Camada: sombreamento inferior mínimo apenas para legibilidade do PRESS START
    this.add
      .image(0, 0, UI_TEXTURE_KEYS.VIGNETTE_BOTTOM)
      .setOrigin(0, 0)
      .setDisplaySize(W, H)
      .setDepth(3);

    // Camada: passagem de brilho localizada na região do logotipo da própria arte
    this.shine = new ClippedShine(
      this,
      { x: 226, y: 52, width: 800, height: 190 },
      { bandWidth: 110, skew: 60, color: 0xfff1b8, alpha: 0.34, depth: 6 }
    );

    // Camada: PRESS START (painel + texto + dica contextual)
    const plate = this.add.graphics();
    plate.fillStyle(0x070b1d, 0.82);
    plate.fillRoundedRect(-190, -30, 380, 60, 10);
    plate.lineStyle(3, UI_COLORS.GOLD, 0.95);
    plate.strokeRoundedRect(-190, -30, 380, 60, 10);
    const startText = this.add
      .text(0, -1, 'PRESS START', this.textStyle(36, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#4a2111', strokeThickness: 5 }))
      .setOrigin(0.5);
    this.pressStartGroup = this.add.container(W / 2, 654, [plate, startText]).setDepth(10);

    this.add
      .text(W / 2, 698, 'ENTER · ESPAÇO · START · TOQUE', this.textStyle(13, '#cbd5e1', { stroke: '#000000', strokeThickness: 3 }))
      .setOrigin(0.5)
      .setDepth(10)
      .setAlpha(0.85);

    this.add
      .text(18, H - 14, 'Design by Mark Mesquita', this.textStyle(12, '#94a3b8', { stroke: '#000000', strokeThickness: 3 }))
      .setOrigin(0, 1)
      .setDepth(10)
      .setAlpha(0.8);

    // Entrada: fade da câmera + som de impacto
    this.cameras.main.fadeIn(this.reducedMotion ? 0 : TITLE_CONFIG.ENTER_FADE_MS, 0, 0, 0);
    this.time.delayedCall(this.reducedMotion ? 0 : 180, () => arcadeAudio.play('titleEnter'));
    arcadeAudio.startMusic();

    this.applyMotion();

    const unsub = settingsStore.subscribe(() => {
      const nowReduced = settingsStore.isReducedMotion();
      if (nowReduced !== this.reducedMotion) {
        this.reducedMotion = nowReduced;
        this.applyMotion();
      }
    });
    this.addCleanup(unsub);

    // Entradas por ponteiro/touch (qualquer toque inicia o menu)
    const onPointer = () => this.pressStart();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onPointer);
    this.addCleanup(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, onPointer));
  }

  /** (Re)aplica ou remove animações ambientes conforme a preferência de movimento reduzido. */
  private applyMotion(): void {
    for (const t of this.cinematicTweens) t.remove();
    this.cinematicTweens = [];
    this.pressStartTween?.remove();
    this.pressStartTween = null;
    this.shineTimer?.remove(false);
    this.shineTimer = null;
    this.shine.stop();
    this.embers?.destroy();
    this.embers = null;

    this.splash.setScale(this.baseScale).setPosition(W / 2, H / 2);
    this.pressStartGroup.setAlpha(1).setScale(1);

    if (this.reducedMotion) return;

    // Pulsação arcade (legível: alpha mínimo 0.55)
    this.pressStartTween = this.tweens.add({
      targets: this.pressStartGroup,
      alpha: { from: 1, to: 0.55 },
      scale: { from: 1, to: 1.035 },
      duration: TITLE_CONFIG.PRESS_START_PULSE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Movimento cinematográfico discreto da imagem inteira (composição única, sem simular camadas)
    this.cinematicTweens.push(
      this.tweens.add({
        targets: this.splash,
        scale: { from: this.baseScale * TITLE_CONFIG.CINEMATIC_ZOOM_FROM, to: this.baseScale * TITLE_CONFIG.CINEMATIC_ZOOM_TO },
        duration: TITLE_CONFIG.CINEMATIC_PERIOD_MS,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      }),
      this.tweens.add({
        targets: this.splash,
        x: { from: W / 2 - 6, to: W / 2 + 6 },
        duration: TITLE_CONFIG.CINEMATIC_PERIOD_MS * 0.8,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      })
    );

    // Brasas discretas (emissor único; população limitada pelo tempo de vida)
    this.embers = this.add
      .particles(0, 0, UI_TEXTURE_KEYS.SPARK, {
        x: { min: 0, max: W },
        y: { min: H * 0.62, max: H },
        lifespan: { min: 3200, max: 5200 },
        speedY: { min: -34, max: -14 },
        speedX: { min: -8, max: 8 },
        scale: { start: 0.9, end: 0.15 },
        alpha: {
          onEmit: () => 0,
          onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) =>
            Math.sin(Math.PI * t) * 0.85
        },
        frequency: Math.floor(4200 / TITLE_CONFIG.EMBER_COUNT),
        blendMode: Phaser.BlendModes.ADD
      })
      .setDepth(5);

    // Passagem de brilho periódica no logotipo da arte
    this.shineTimer = this.time.addEvent({
      delay: TITLE_CONFIG.SHINE_PERIOD_MS,
      loop: true,
      startAt: TITLE_CONFIG.SHINE_PERIOD_MS - 900,
      callback: () => this.shine.sweep(1100)
    });
  }

  public update(): void {
    const snap = this.pollInput();
    if (this.isInputLocked()) return;
    if (
      snap.justPressed.has('CONFIRM') ||
      snap.justPressed.has('PAUSE') ||
      (snap.activeDevice === 'gamepad' && snap.justPressed.size > 0)
    ) {
      // ESC (PAUSE) também aciona CANCEL; na Title Screen não há para onde voltar, então apenas avança.
      this.pressStart();
    }
  }

  private pressStart(): void {
    if (this.started || this.isInputLocked()) return;
    this.started = true;
    arcadeAudio.tryResume();
    arcadeAudio.play('pressStart');
    this.flashScreen(0xffffff, 0.45, MENU_ANIMATION.CONFIRM_FLASH_MS + 40);
    this.pressStartTween?.remove();
    this.pressStartTween = null;
    this.pressStartGroup.setAlpha(1);
    if (!this.reducedMotion) {
      this.tweens.add({ targets: this.pressStartGroup, scale: 1.12, duration: 120, yoyo: true });
    }
    this.transitionTo(SCENE_KEYS.MAIN_MENU, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  public getDebugState(): Record<string, unknown> {
    return {
      scene: SCENE_KEYS.TITLE,
      started: this.started,
      leaving: this.leaving,
      splashTexture: this.splash?.texture.key,
      splashDisplay: [Math.round(this.splash.displayWidth), Math.round(this.splash.displayHeight)],
      reducedMotion: this.reducedMotion,
      activeTweens: this.tweens.getTweens().length,
      embersAlive: this.embers ? this.embers.getAliveParticleCount() : 0,
      musicPlaying: arcadeAudio.isMusicPlaying()
    };
  }
}
