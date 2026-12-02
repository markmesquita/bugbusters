import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../../config/constants';
import { UI_TEXTURE_KEYS } from '../../config/uiConfig';
import { InputAdapter } from '../../input/InputAdapter';
import { CommandSnapshot, InputDeviceType } from '../../input/CommandTypes';
import { arcadeAudio } from '../../systems/ArcadeAudio';
import { settingsStore } from '../../systems/SettingsStore';
import { ensureUiTextures } from './UiTextures';

/**
 * Base das cenas de interface arcade (Intro, Title, MainMenu).
 * Centraliza: ciclo de vida de listeners, bloqueio de entrada, confirmação única,
 * movimento reduzido, CRT/scanlines, desbloqueio de áudio e transições.
 */
export abstract class ArcadeUiScene extends Phaser.Scene {
  protected inputAdapter!: InputAdapter;
  protected leaving = false;
  protected reducedMotion = false;
  protected hintDevice: InputDeviceType = 'keyboard';

  private inputUnlockAt = 0;
  private cleanups: Array<() => void> = [];
  private crtOverlay: Phaser.GameObjects.TileSprite | null = null;

  /** Deve ser chamado no início de `create()` de cada cena filha. */
  protected initUi(options: { crt: boolean; inputLockMs?: number }): void {
    this.leaving = false;
    this.cleanups = [];
    this.crtOverlay = null;
    this.reducedMotion = settingsStore.isReducedMotion();
    this.hintDevice = 'keyboard';

    ensureUiTextures(this);
    arcadeAudio.attach(this.game);
    this.inputAdapter = new InputAdapter(this);
    this.inputUnlockAt = this.time.now + (options.inputLockMs ?? 0);

    // Gestos válidos destravam o áudio (além do desbloqueio nativo do Phaser).
    const resume = () => arcadeAudio.tryResume();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, resume);
    this.input.keyboard?.on('keydown', resume);
    this.addCleanup(() => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, resume);
      this.input.keyboard?.off('keydown', resume);
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) this.hintDevice = 'touch';
    });

    if (options.crt) {
      this.crtOverlay = this.add
        .tileSprite(0, 0, GAME_RESOLUTION.WIDTH, GAME_RESOLUTION.HEIGHT, UI_TEXTURE_KEYS.SCANLINES)
        .setOrigin(0, 0)
        .setDepth(9000)
        .setAlpha(0.2)
        .setVisible(settingsStore.get().crt);
      const unsub = settingsStore.subscribe((s) => {
        this.crtOverlay?.setVisible(s.crt);
      });
      this.addCleanup(unsub);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardownUi());
  }

  protected addCleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  private teardownUi(): void {
    for (const fn of this.cleanups) {
      try {
        fn();
      } catch {
        /* noop */
      }
    }
    this.cleanups = [];
    this.inputAdapter?.destroy();
    this.crtOverlay = null;
  }

  protected isInputLocked(): boolean {
    return this.leaving || this.time.now < this.inputUnlockAt;
  }

  protected lockInputFor(ms: number): void {
    this.inputUnlockAt = Math.max(this.inputUnlockAt, this.time.now + ms);
  }

  /** Lê o adaptador (sempre consome o estado para evitar "justPressed" acumulado) e atualiza o dispositivo ativo. */
  protected pollInput(): CommandSnapshot {
    const snap = this.inputAdapter.update();
    const anyCommand = snap.held.size > 0 || snap.moveX !== 0 || snap.moveY !== 0;
    if (anyCommand && snap.activeDevice !== 'touch') {
      this.hintDevice = snap.activeDevice;
    }
    return snap;
  }

  /** Transição única (bloqueia confirmações duplicadas) para outra cena. */
  protected transitionTo(sceneKey: string, fadeMs: number, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    const duration = this.reducedMotion ? Math.min(120, fadeMs) : fadeMs;
    arcadeAudio.play('transition');
    const cam = this.cameras.main;
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(sceneKey, data);
    });
    cam.fadeOut(duration, 0, 0, 0);
  }

  /** Clarão curto de confirmação sobre toda a tela. */
  protected flashScreen(color: number, alpha: number, ms: number): void {
    if (this.reducedMotion) return;
    const flash = this.add
      .rectangle(0, 0, GAME_RESOLUTION.WIDTH, GAME_RESOLUTION.HEIGHT, color, alpha)
      .setOrigin(0, 0)
      .setDepth(8000);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: ms,
      onComplete: () => flash.destroy()
    });
  }

  protected textStyle(
    size: number,
    color: string,
    extra: Phaser.Types.GameObjects.Text.TextStyle = {}
  ): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: '"Courier New", Courier, monospace',
      fontSize: `${size}px`,
      color,
      fontStyle: 'bold',
      resolution: 2,
      ...extra
    };
  }
}
