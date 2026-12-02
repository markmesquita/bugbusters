import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import {
  INTRO_CONFIG,
  IntroSlotId,
  UI_COLORS,
  UI_TEXTURE_KEYS
} from '../config/uiConfig';
import { arcadeAudio, SfxName } from '../systems/ArcadeAudio';
import { ArcadeUiScene } from '../ui/arcade/ArcadeUiScene';
import { ClippedShine } from '../ui/arcade/ClippedShine';
import { setSmoothFilter } from '../ui/arcade/UiTextures';

const CX = GAME_RESOLUTION.WIDTH / 2;
const CY = GAME_RESOLUTION.HEIGHT / 2 - 12;

const IGNORED_SKIP_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'F1',
  'F3',
  'F5',
  'F11',
  'F12'
]);

/**
 * Abertura institucional: CSOL-4 → PLAC → Design by Mark Mesquita → PRODEB (≈3000 ms cada) → TitleScene.
 * - Fundo predominantemente preto; logotipos sempre inteiros sobre placas claras (contraste para marcas criadas sobre fundo branco).
 * - Skip por teclado, mouse, toque ou gamepad leva à TitleScene (nunca inicia partida).
 * - Todo o trabalho temporizado é rastreado e cancelado no skip/shutdown (sem timers residuais).
 */
export class IntroScene extends ArcadeUiScene {
  private slotIndex = -1;
  private slotWallStart = 0;
  private slotFadeOutStarted = false;
  private slotObjects: Phaser.GameObjects.GameObject[] = [];
  private slotTweens: Phaser.Tweens.Tween[] = [];
  private slotTimers: Phaser.Time.TimerEvent[] = [];
  private slotShines: ClippedShine[] = [];
  private veil!: Phaser.GameObjects.Rectangle;
  private veilTween: Phaser.Tweens.Tween | null = null;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private audioHint!: Phaser.GameObjects.Text;
  private skipRequested = false;
  private slotStartedAt: number[] = [];

  constructor() {
    super({ key: SCENE_KEYS.INTRO });
  }

  public create(): void {
    this.initUi({ crt: false });
    this.cameras.main.setBackgroundColor('#000000');
    this.slotIndex = -1;
    this.slotObjects = [];
    this.slotTweens = [];
    this.slotTimers = [];
    this.slotShines = [];
    this.skipRequested = false;
    this.slotStartedAt = [];

    setSmoothFilter(this, [
      UI_TEXTURE_KEYS.LOGO_CSOL4,
      UI_TEXTURE_KEYS.LOGO_PLAC,
      UI_TEXTURE_KEYS.LOGO_PRODEB
    ]);

    // Véu preto controla fade in/out de cada apresentação (acima do conteúdo, abaixo da UI persistente).
    this.veil = this.add
      .rectangle(0, 0, GAME_RESOLUTION.WIDTH, GAME_RESOLUTION.HEIGHT, 0x000000, 1)
      .setOrigin(0, 0)
      .setDepth(50);

    // UI persistente: indicador de progresso e dica de skip
    const pipY = GAME_RESOLUTION.HEIGHT - 34;
    const total = INTRO_CONFIG.SLOTS.length;
    for (let i = 0; i < total; i++) {
      this.pips.push(
        this.add
          .rectangle(CX + (i - (total - 1) / 2) * 30, pipY, 18, 6, 0x334155, 1)
          .setDepth(100)
      );
    }
    this.add
      .text(
        GAME_RESOLUTION.WIDTH - 28,
        GAME_RESOLUTION.HEIGHT - 40,
        'ENTER / TOQUE: PULAR ▶',
        this.textStyle(15, '#94a3b8')
      )
      .setOrigin(1, 0.5)
      .setDepth(100)
      .setAlpha(0.75);

    this.audioHint = this.add
      .text(
        28,
        GAME_RESOLUTION.HEIGHT - 40,
        'SOM: ATIVADO APÓS A PRIMEIRA INTERAÇÃO',
        this.textStyle(13, '#64748b')
      )
      .setOrigin(0, 0.5)
      .setDepth(100)
      .setVisible(arcadeAudio.isLocked());

    this.bindSkipInputs();
    this.startSlot(0);
  }

  private bindSkipInputs(): void {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || IGNORED_SKIP_KEYS.has(e.key)) return;
      this.requestSkip();
    };
    const onPointer = () => this.requestSkip();
    const onPad = () => this.requestSkip();

    this.input.keyboard?.on('keydown', onKey);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onPointer);
    this.input.gamepad?.on('down', onPad);
    this.addCleanup(() => {
      this.input.keyboard?.off('keydown', onKey);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, onPointer);
      this.input.gamepad?.off('down', onPad);
    });
  }

  public update(): void {
    // Consome o InputAdapter para suportar botões de gamepad mapeados (e manter "justPressed" coerente).
    const snap = this.pollInput();
    if (snap.justPressed.size > 0 && snap.activeDevice === 'gamepad') {
      this.requestSkip();
    }
    this.audioHint.setVisible(arcadeAudio.isLocked() && !this.leaving);
    this.tickSlotClock();
  }

  // ------------------------------------------------------------------ timeline

  private startSlot(index: number): void {
    if (this.leaving) return;
    this.clearSlot();
    this.slotIndex = index;
    this.slotStartedAt[index] = this.time.now;
    this.pips.forEach((p, i) => p.setFillStyle(i === index ? UI_COLORS.GOLD : i < index ? 0x64748b : 0x334155));

    const id: IntroSlotId = INTRO_CONFIG.SLOTS[index];
    switch (id) {
      case 'CSOL4':
        this.buildCsol4();
        break;
      case 'PLAC':
        this.buildPlac();
        break;
      case 'AUTHOR':
        this.buildAuthor();
        break;
      case 'PRODEB':
        this.buildProdeb();
        break;
    }

    // Fade in do véu. O avanço do slot e o fade out usam relógio de parede (performance.now) no update():
    // garante ~3000 ms por slot mesmo com travadas de carregamento de textura (o relógio do Phaser limita o delta).
    this.fadeVeil(0, INTRO_CONFIG.FADE_IN_MS);
    this.slotWallStart = performance.now();
    this.slotFadeOutStarted = false;
  }

  private tickSlotClock(): void {
    if (this.leaving || this.slotIndex < 0) return;
    const elapsed = performance.now() - this.slotWallStart;
    const fadeOutAt = INTRO_CONFIG.SLOT_DURATION_MS - INTRO_CONFIG.FADE_OUT_MS;
    if (!this.slotFadeOutStarted && elapsed >= fadeOutAt) {
      this.slotFadeOutStarted = true;
      this.fadeVeil(1, INTRO_CONFIG.FADE_OUT_MS);
    }
    if (elapsed >= INTRO_CONFIG.SLOT_DURATION_MS) this.nextSlot();
  }

  private nextSlot(): void {
    if (this.leaving) return;
    const next = this.slotIndex + 1;
    if (next >= INTRO_CONFIG.SLOTS.length) {
      this.finishToTitle(false);
    } else {
      this.startSlot(next);
    }
  }

  private fadeVeil(toAlpha: number, ms: number): void {
    this.veilTween?.remove();
    if (this.reducedMotion) {
      this.veil.setAlpha(toAlpha);
      this.veilTween = null;
      return;
    }
    this.veilTween = this.tweens.add({
      targets: this.veil,
      alpha: toAlpha,
      duration: ms,
      ease: 'Sine.easeInOut'
    });
  }

  private requestSkip(): void {
    if (this.leaving || this.skipRequested) return;
    this.skipRequested = true;
    this.finishToTitle(true);
  }

  private finishToTitle(skipped: boolean): void {
    if (this.leaving) return;
    this.leaving = true;
    this.registry.set('introPlayed', true);
    this.registry.set('introSkipped', skipped);
    this.clearSlot(); // cancela timers/tweens do slot corrente (nenhum timer residual)
    this.veilTween?.remove();
    arcadeAudio.play('transition');
    const ms = skipped ? 220 : 60;
    this.veilTween = this.tweens.add({
      targets: this.veil,
      alpha: 1,
      duration: this.reducedMotion ? 0 : ms,
      onComplete: () => this.scene.start(SCENE_KEYS.TITLE)
    });
  }

  private clearSlot(): void {
    for (const t of this.slotTimers) t.remove(false);
    for (const t of this.slotTweens) t.remove();
    for (const s of this.slotShines) s.destroy();
    for (const o of this.slotObjects) o.destroy();
    this.slotTimers = [];
    this.slotTweens = [];
    this.slotShines = [];
    this.slotObjects = [];
  }

  private track<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.slotObjects.push(obj);
    return obj;
  }

  private tweenSlot(config: Phaser.Types.Tweens.TweenBuilderConfig): Phaser.Tweens.Tween {
    const tw = this.tweens.add(config);
    this.slotTweens.push(tw);
    return tw;
  }

  private delaySlot(ms: number, fn: () => void): void {
    this.slotTimers.push(this.time.delayedCall(ms, fn));
  }

  private playSfx(name: SfxName, delay = 0): void {
    if (delay <= 0) {
      arcadeAudio.play(name);
      return;
    }
    this.delaySlot(delay, () => arcadeAudio.play(name));
  }

  // ------------------------------------------------------------------ helpers visuais

  private makePlate(w: number, h: number, borderColor: number, glowColor: number): void {
    const glow = this.track(
      this.add
        .image(CX, CY, UI_TEXTURE_KEYS.GLOW)
        .setTint(glowColor)
        .setAlpha(0)
        .setDisplaySize(w * 1.9, h * 2.6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(5)
    );
    this.tweenSlot({
      targets: glow,
      alpha: this.reducedMotion ? 0.28 : { from: 0, to: 0.34 },
      duration: 1100,
      yoyo: !this.reducedMotion,
      ease: 'Sine.easeInOut'
    });

    const plate = this.track(this.add.graphics().setDepth(10));
    plate.fillStyle(0xffffff, 1);
    plate.fillRoundedRect(CX - w / 2, CY - h / 2, w, h, 14);
    plate.lineStyle(3, borderColor, 0.65);
    plate.strokeRoundedRect(CX - w / 2, CY - h / 2, w, h, 14);
  }

  private addSweep(w: number, h: number, delay: number, color = 0x93c5fd): void {
    if (this.reducedMotion) return;
    const shine = new ClippedShine(
      this,
      { x: CX - w / 2, y: CY - h / 2, width: w, height: h },
      { bandWidth: 120, skew: 70, color, alpha: 0.55, depth: 30 }
    );
    this.slotShines.push(shine);
    this.delaySlot(delay, () => shine.sweep(900));
  }

  // ------------------------------------------------------------------ 1. CSOL-4

  private buildCsol4(): void {
    const key = UI_TEXTURE_KEYS.LOGO_CSOL4;
    const logoW = 660;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const logoH = (logoW * src.height) / src.width;
    const plateW = logoW + 70;
    const plateH = logoH + 60;
    this.makePlate(plateW, plateH, UI_COLORS.BLUE_EDGE, 0x2563eb);

    const full = this.track(
      this.add.image(CX, CY, key).setDisplaySize(logoW, logoH).setDepth(12).setAlpha(this.reducedMotion ? 1 : 0)
    );

    this.playSfx('introCsol', 180);

    if (this.reducedMotion) {
      full.setAlpha(1);
      return;
    }

    // Materialização digital: fatias horizontais surgem com atraso aleatório e pequeno glitch lateral.
    const rows = 22;
    const texW = src.width;
    const sliceH = Math.ceil(src.height / rows);
    const scaleX = logoW / texW;
    const scaleY = logoH / src.height;
    const slices: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < rows; i++) {
      const y0 = i * sliceH;
      const h = Math.min(sliceH, src.height - y0);
      const slice = this.track(
        this.add
          .image(CX, CY, key)
          .setCrop(0, y0, texW, h)
          .setScale(scaleX, scaleY)
          .setAlpha(0)
          .setDepth(13)
      );
      slice.x = CX + Phaser.Math.Between(-34, 34);
      slices.push(slice);
      this.tweenSlot({
        targets: slice,
        alpha: 1,
        x: CX,
        duration: 260,
        delay: 260 + Phaser.Math.Between(0, 780),
        ease: 'Cubic.easeOut'
      });
    }
    // Troca atômica para a imagem inteira (sem emendas) quando todas as fatias já revelaram.
    this.delaySlot(260 + 780 + 300, () => {
      full.setAlpha(1);
      for (const s of slices) s.destroy();
    });

    // Linha de varredura ciano atravessando a placa
    const scan = this.track(
      this.add.rectangle(CX, CY - plateH / 2, plateW - 8, 3, 0x38bdf8, 0.9).setDepth(14).setBlendMode(Phaser.BlendModes.ADD)
    );
    this.tweenSlot({
      targets: scan,
      y: CY + plateH / 2,
      alpha: { from: 0.9, to: 0 },
      duration: 1100,
      delay: 240,
      ease: 'Sine.easeInOut'
    });

    this.addSweep(plateW, plateH, 1500, 0x60a5fa);
  }

  // ------------------------------------------------------------------ 2. PLAC

  private buildPlac(): void {
    const key = UI_TEXTURE_KEYS.LOGO_PLAC;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const scale = 2.5;
    const logoW = src.width * scale;
    const logoH = src.height * scale;
    const plateW = logoW + 110;
    const plateH = logoH + 70;
    this.makePlate(plateW, plateH, 0x34d399, 0x38bdf8);

    const full = this.track(
      this.add.image(CX, CY, key).setScale(scale).setDepth(12).setAlpha(0)
    );
    this.playSfx('introPlac', 150);

    if (this.reducedMotion) {
      full.setAlpha(1);
      return;
    }

    // Formação por pixels: células da própria imagem oficial voam até a posição final.
    const tex = this.textures.get(key);
    const cell = 8;
    const cols = Math.ceil(src.width / cell);
    const rowsN = Math.ceil(src.height / cell);
    const cells: Phaser.GameObjects.Image[] = [];
    const left = CX - logoW / 2;
    const top = CY - logoH / 2;
    // Mapa de alfa lido uma vez via canvas 2D (leitura confiável, sem getPixelAlpha).
    const probe = document.createElement('canvas');
    probe.width = src.width;
    probe.height = src.height;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) {
      full.setAlpha(1);
      return;
    }
    pctx.drawImage(src, 0, 0);
    const alphaData = pctx.getImageData(0, 0, src.width, src.height).data;
    for (let cy = 0; cy < rowsN; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const x0 = cx * cell;
        const y0 = cy * cell;
        const w = Math.min(cell, src.width - x0);
        const h = Math.min(cell, src.height - y0);
        let visible = false;
        for (let py = y0; py < y0 + h && !visible; py++) {
          for (let px = x0; px < x0 + w; px++) {
            if (alphaData[(py * src.width + px) * 4 + 3] > 12) {
              visible = true;
              break;
            }
          }
        }
        if (!visible) continue;
        const frameName = `cell_${x0}_${y0}`;
        if (!tex.has(frameName)) tex.add(frameName, 0, x0, y0, w, h);
        const targetX = left + (x0 + w / 2) * scale;
        const targetY = top + (y0 + h / 2) * scale;
        const img = this.track(
          this.add
            .image(
              targetX + Phaser.Math.Between(-520, 520),
              targetY + Phaser.Math.Between(-340, 340),
              key,
              frameName
            )
            .setScale(scale)
            .setAlpha(0)
            .setDepth(13)
        );
        cells.push(img);
        this.tweenSlot({
          targets: img,
          x: targetX,
          y: targetY,
          alpha: 1,
          duration: Phaser.Math.Between(650, 1050),
          delay: 250 + Phaser.Math.Between(0, 520),
          ease: 'Cubic.easeOut'
        });
      }
    }
    // Fim da formação: imagem oficial íntegra substitui as células (logotipo preservado integralmente).
    this.delaySlot(250 + 520 + 1050 + 80, () => {
      full.setAlpha(1);
      for (const c of cells) c.destroy();
    });

    this.addSweep(plateW, plateH, 1750, 0x7dd3fc);
  }

  // ------------------------------------------------------------------ 3. Design by Mark Mesquita

  private buildAuthor(): void {
    // Fundo estrelado discreto
    for (let i = 0; i < 26; i++) {
      const star = this.track(
        this.add
          .rectangle(
            Phaser.Math.Between(40, GAME_RESOLUTION.WIDTH - 40),
            Phaser.Math.Between(40, GAME_RESOLUTION.HEIGHT - 80),
            2,
            2,
            0xfde68a,
            0.5
          )
          .setDepth(4)
      );
      if (!this.reducedMotion) {
        this.tweenSlot({
          targets: star,
          alpha: { from: 0.1, to: 0.7 },
          duration: Phaser.Math.Between(700, 1500),
          yoyo: true,
          repeat: 1,
          delay: Phaser.Math.Between(0, 900)
        });
      }
    }

    const label = this.track(
      this.add
        .text(CX, CY - 70, 'D E S I G N   B Y', this.textStyle(26, '#e2e8f0', { stroke: '#000000', strokeThickness: 4 }))
        .setOrigin(0.5)
        .setDepth(12)
        .setAlpha(this.reducedMotion ? 1 : 0)
    );
    const nameText = 'MARK MESQUITA';
    const name = this.track(
      this.add
        .text(CX, CY + 4, this.reducedMotion ? nameText : '', this.textStyle(76, '#facc15', {
          stroke: '#3b2208',
          strokeThickness: 8
        }))
        .setOrigin(0.5)
        .setDepth(12)
    );
    name.setShadow(0, 0, '#f59e0b', 22, true, true);

    const underline = this.track(
      this.add.rectangle(CX, CY + 66, 620, 4, 0xfacc15, 0.95).setDepth(12).setScale(this.reducedMotion ? 1 : 0, 1)
    );

    this.playSfx('introAuthor', 260);

    if (this.reducedMotion) return;

    this.tweenSlot({ targets: label, alpha: 1, duration: 420, delay: 160 });

    // Revelação progressiva letra a letra com cursor de bloco (identidade arcade).
    const startAt = 520;
    for (let i = 1; i <= nameText.length; i++) {
      this.delaySlot(startAt + i * 85, () => {
        const cursor = i < nameText.length ? '█' : '';
        name.setText(nameText.slice(0, i) + cursor);
      });
    }
    this.tweenSlot({
      targets: underline,
      scaleX: 1,
      duration: 700,
      delay: startAt + 300,
      ease: 'Cubic.easeOut'
    });

    // Brilho dourado discreto pulsando no texto
    this.delaySlot(startAt + nameText.length * 85 + 80, () => {
      this.tweenSlot({
        targets: name,
        scale: { from: 1, to: 1.025 },
        duration: 420,
        yoyo: true,
        ease: 'Sine.easeInOut'
      });
      const glow = this.track(
        this.add
          .image(CX, CY + 4, UI_TEXTURE_KEYS.GLOW)
          .setTint(0xf59e0b)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDisplaySize(860, 260)
          .setAlpha(0)
          .setDepth(11)
      );
      this.tweenSlot({ targets: glow, alpha: 0.28, duration: 600, yoyo: true, ease: 'Sine.easeInOut' });
    });
  }

  // ------------------------------------------------------------------ 4. PRODEB

  private buildProdeb(): void {
    const key = UI_TEXTURE_KEYS.LOGO_PRODEB;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const logoW = 600;
    const logoH = (logoW * src.height) / src.width;
    const plateW = logoW + 90;
    const plateH = logoH + 80;
    this.makePlate(plateW, plateH, 0x3b82f6, 0x2563eb);

    const logo = this.track(
      this.add.image(CX, CY, key).setDisplaySize(logoW, logoH).setDepth(12).setAlpha(0)
    );
    this.playSfx('introProdeb', 120);

    if (this.reducedMotion) {
      logo.setAlpha(1);
      return;
    }
    const baseScaleX = logo.scaleX;
    const baseScaleY = logo.scaleY;
    logo.setScale(baseScaleX * 0.94, baseScaleY * 0.94);
    this.tweenSlot({
      targets: logo,
      alpha: 1,
      scaleX: baseScaleX,
      scaleY: baseScaleY,
      duration: 800,
      delay: 220,
      ease: 'Cubic.easeOut'
    });
    this.addSweep(plateW, plateH, 1150, 0x93c5fd);
  }

  /** Telemetria somente leitura para testes automatizados. */
  public getDebugState(): Record<string, unknown> {
    return {
      scene: SCENE_KEYS.INTRO,
      slotIndex: this.slotIndex,
      slotId: this.slotIndex >= 0 ? INTRO_CONFIG.SLOTS[this.slotIndex] : null,
      leaving: this.leaving,
      slotStartedAt: this.slotStartedAt,
      activeTweens: this.tweens.getTweens().length,
      activeTimers: this.slotTimers.filter((t) => !t.hasDispatched).length,
      objectCount: this.children.length
    };
  }
}
