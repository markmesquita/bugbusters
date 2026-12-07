import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { HEROES_CONFIG, HeroId } from '../config/heroesConfig';
import { HERO_ANIMATION_REGISTRY } from '../animations/HeroAnimationRegistry';
import {
  DEFAULT_PLAYER_NAME,
  MENU_ANIMATION,
  MENU_LAYOUT,
  NAME_INPUT_MAX_LENGTH,
  UI_COLORS,
  UI_TEXTURE_KEYS
} from '../config/uiConfig';
import { arcadeAudio } from '../systems/ArcadeAudio';
import { sessionState } from '../systems/SessionStateSystem';
import { devHeroFromQuery, isDevAutostart, isDevStageRequested } from '../config/devAccess';
import { settingsStore } from '../systems/SettingsStore';
import { ArcadeUiScene } from '../ui/arcade/ArcadeUiScene';
import { ClippedShine } from '../ui/arcade/ClippedShine';
import { MenuRow, RowSpec } from '../ui/arcade/MenuRow';
import { setSmoothFilter } from '../ui/arcade/UiTextures';
import { effectiveCanvasScale, isTouchPrimaryDevice } from '../mobile/MobileEnvironment';

const W = GAME_RESOLUTION.WIDTH;
const H = GAME_RESOLUTION.HEIGHT;

type PageId = 'main' | 'start' | 'multi' | 'ranking' | 'options' | 'controls' | 'credits' | 'touch';

type Selectable =
  | { type: 'row'; row: MenuRow }
  | { type: 'input' };

const PANEL_X = Math.round(W * MENU_LAYOUT.PANEL.x);
const PANEL_W = Math.round(W * MENU_LAYOUT.PANEL.width);
const NAME_INPUT_HEIGHT = 50;

const HINTS = {
  keyboard: '↑ ↓ / W S  NAVEGAR   ·   ENTER / ESPAÇO  CONFIRMAR   ·   ESC  VOLTAR',
  keyboardOptions: '↑ ↓  NAVEGAR   ·   ← →  AJUSTAR   ·   ENTER  ALTERNAR   ·   ESC  VOLTAR',
  keyboardName: 'DIGITE O NOME   ·   ENTER  CONFIRMAR   ·   ↓  BOTÕES   ·   ESC  VOLTAR',
  gamepad: 'D-PAD / ANALÓGICO  NAVEGAR   ·   A  CONFIRMAR   ·   B  VOLTAR',
  touch: 'TOQUE NA OPÇÃO PARA CONFIRMAR   ·   TOQUE EM ◀ ▶ PARA AJUSTAR'
} as const;

/**
 * Menu Principal V3: região esquerda (identidade: logotipo, subtítulo, três heróis com IDLE real)
 * e região direita (navegação vertical). Submenus (identificação, multiplayer, ranking, opções,
 * controles, créditos) são painéis da própria cena: preservam a posição selecionada e não recriam texturas.
 */
export class MainMenuScene extends ArcadeUiScene {
  private page: PageId = 'main';
  private pageContainer!: Phaser.GameObjects.Container;
  private pageExtras: Phaser.GameObjects.GameObject[] = [];
  private rows: MenuRow[] = [];
  private selectables: Selectable[] = [];
  private selectedIndex = 0;
  private mainIndex = 0;
  private pageBusy = false;
  private activationLockUntil = 0;

  private headingText!: Phaser.GameObjects.Text;
  private noticeText!: Phaser.GameObjects.Text;
  private footerText!: Phaser.GameObjects.Text;
  private muteLabel!: Phaser.GameObjects.Text;
  private lastHint = '';

  // Ambiente / animações
  private bg!: Phaser.GameObjects.Image;
  private sunGlow!: Phaser.GameObjects.Image;
  private heroGlow!: Phaser.GameObjects.Image;
  private ambientTweens: Phaser.Tweens.Tween[] = [];
  private fireflies: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private heroSprites: Phaser.GameObjects.Sprite[] = [];
  private logo!: Phaser.GameObjects.Image;

  // Efeitos do item selecionado (instâncias únicas reaproveitadas)
  private selPulseTween: Phaser.Tweens.Tween | null = null;
  private selArrowTween: Phaser.Tweens.Tween | null = null;
  private selShiftTweens: Phaser.Tweens.Tween[] = [];
  private rowShine!: ClippedShine;
  private rowShineTimer: Phaser.Time.TimerEvent | null = null;

  // Identificação do jogador
  private nameDom: Phaser.GameObjects.DOMElement | null = null;
  private nameInput: HTMLInputElement | null = null;
  private nameInputCleanup: (() => void) | null = null;

  constructor() {
    super({ key: SCENE_KEYS.MAIN_MENU });
  }

  // ====================================================================== ciclo de vida

  public create(): void {
    this.initUi({ crt: true, inputLockMs: MENU_ANIMATION.INPUT_LOCK_AFTER_ENTER_MS });
    this.page = 'main';
    this.rows = [];
    this.selectables = [];
    this.pageExtras = [];
    this.pageBusy = false;
    this.activationLockUntil = 0;
    this.ambientTweens = [];
    this.fireflies = null;
    this.heroSprites = [];
    this.selPulseTween = null;
    this.selArrowTween = null;
    this.selShiftTweens = [];
    this.rowShineTimer = null;
    this.nameDom = null;
    this.nameInput = null;
    this.nameInputCleanup = null;
    this.lastHint = '';

    const storedIndex = this.registry.get('menuMainIndex');
    this.mainIndex = typeof storedIndex === 'number' ? storedIndex : 0;

    setSmoothFilter(this, [UI_TEXTURE_KEYS.LOGO_BUGBUSTERS, UI_TEXTURE_KEYS.MENU_BG, UI_TEXTURE_KEYS.LOGO_CSOL4, UI_TEXTURE_KEYS.LOGO_PLAC, UI_TEXTURE_KEYS.LOGO_PRODEB]);
    this.cameras.main.setBackgroundColor('#070b1d');
    this.cameras.main.fadeIn(this.reducedMotion ? 0 : 320, 0, 0, 0);

    this.buildBackground();
    this.buildIdentity();
    this.buildHeroes();
    this.buildChrome();

    this.rowShine = new ClippedShine(
      this,
      { x: 0, y: 0, width: 10, height: 10 },
      { bandWidth: 64, skew: 30, color: 0xffe8a3, alpha: 0.5, depth: 40 }
    );
    this.pageContainer = this.add.container(0, 0).setDepth(30);

    this.showPageContent('main', true);
    this.applyAmbient();
    arcadeAudio.startMusic();

    const unsub = settingsStore.subscribe(() => {
      this.refreshMuteLabel();
      this.rows.forEach((r) => r.refresh());
      const reduced = settingsStore.isReducedMotion();
      if (reduced !== this.reducedMotion) {
        this.reducedMotion = reduced;
        this.applyAmbient();
        this.applySelectionFx();
      }
    });
    this.addCleanup(unsub);

    const onFs = () => this.rows.forEach((r) => r.refresh());
    this.scale.on('enterfullscreen', onFs);
    this.scale.on('leavefullscreen', onFs);
    this.addCleanup(() => {
      this.scale.off('enterfullscreen', onFs);
      this.scale.off('leavefullscreen', onFs);
    });

    this.addCleanup(() => this.destroyNameInput());

    // Acesso de desenvolvimento à Fase 2: não adiciona linha ao menu homologado.
    // `?devStage=2` + tecla 2, ou `?devStage=2&autostart=1`.
    this.input.keyboard?.on('keydown-TWO', () => {
      if (this.page !== 'main' || this.leaving || !isDevStageRequested(2)) return;
      this.startStage02Dev();
    });
    this.input.keyboard?.on('keydown-THREE', () => {
      if (this.page !== 'main' || this.leaving || !isDevStageRequested(3)) return;
      this.startStage03Dev();
    });
    if (isDevStageRequested(2) && isDevAutostart()) {
      this.time.delayedCall(350, () => {
        if (!this.leaving && this.page === 'main') this.startStage02Dev();
      });
    }
    this.input.keyboard?.on('keydown-FOUR', () => {
      if (this.page !== 'main' || this.leaving || !isDevStageRequested(4)) return;
      this.startStage04Dev();
    });
    if (isDevStageRequested(3) && isDevAutostart()) {
      this.time.delayedCall(350, () => {
        if (!this.leaving && this.page === 'main') this.startStage03Dev();
      });
    }
    if (isDevStageRequested(4) && isDevAutostart()) {
      this.time.delayedCall(350, () => {
        if (!this.leaving && this.page === 'main') this.startStage04Dev();
      });
    }
    this.input.keyboard?.on('keydown-FIVE', () => {
      if (this.page !== 'main' || this.leaving || !isDevStageRequested(5)) return;
      this.startStage05Dev();
    });
    if (isDevStageRequested(5) && isDevAutostart()) {
      this.time.delayedCall(350, () => {
        if (!this.leaving && this.page === 'main') this.startStage05Dev();
      });
    }
    this.input.keyboard?.on('keydown-SIX', () => {
      if (this.page !== 'main' || this.leaving || !isDevStageRequested(6)) return;
      this.startStage06Dev();
    });
    if (isDevStageRequested(6) && isDevAutostart()) {
      this.time.delayedCall(350, () => {
        if (!this.leaving && this.page === 'main') this.startStage06Dev();
      });
    }
  }

  // ====================================================================== construção estática

  private buildBackground(): void {
    this.bg = this.add
      .image(W / 2, H / 2, UI_TEXTURE_KEYS.MENU_BG)
      .setDepth(0)
      .setScale(1.04);

    this.sunGlow = this.add
      .image(650, 512, UI_TEXTURE_KEYS.GLOW)
      .setTint(0xff9a3c)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(460, 300)
      .setAlpha(0.25)
      .setDepth(1);

    this.add
      .image(0, 0, UI_TEXTURE_KEYS.VIGNETTE_SIDE)
      .setOrigin(0, 0)
      .setDisplaySize(W, H)
      .setDepth(3);
    this.add
      .image(0, 0, UI_TEXTURE_KEYS.VIGNETTE_BOTTOM)
      .setOrigin(0, 0)
      .setDisplaySize(W, H)
      .setDepth(3);

    const rcx = MENU_LAYOUT.HEROES.slots[1].centerX * W;
    this.heroGlow = this.add
      .image(rcx, MENU_LAYOUT.HEROES.baselineY - 190, UI_TEXTURE_KEYS.GLOW)
      .setTint(0x3b82f6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(560, 520)
      .setAlpha(0.24)
      .setDepth(4);
  }

  private buildIdentity(): void {
    const cx = MENU_LAYOUT.LOGO.centerX * W;
    this.logo = this.add
      .image(cx, MENU_LAYOUT.LOGO.centerY, UI_TEXTURE_KEYS.LOGO_BUGBUSTERS)
      .setDepth(10);
    this.logo.setDisplaySize(
      MENU_LAYOUT.LOGO.displayWidth,
      (MENU_LAYOUT.LOGO.displayWidth * this.logo.height) / this.logo.width
    );
    const finalScaleX = this.logo.scaleX;
    const finalScaleY = this.logo.scaleY;

    const subtitle = this.add
      .text(
        MENU_LAYOUT.SUBTITLE.centerX * W,
        MENU_LAYOUT.SUBTITLE.y,
        'A BATALHA PELA ANTECIPAÇÃO',
        this.textStyle(22, '#ffffff', { stroke: '#0b1030', strokeThickness: 5, letterSpacing: 2 })
      )
      .setOrigin(0.5)
      .setDepth(10);
    const rule = this.add
      .rectangle(cx, MENU_LAYOUT.SUBTITLE.y + 22, 430, 3, UI_COLORS.GOLD, 0.9)
      .setDepth(10);

    if (this.reducedMotion) return;
    this.logo.setAlpha(0).setScale(finalScaleX * 1.3, finalScaleY * 1.3);
    this.tweens.add({
      targets: this.logo,
      alpha: 1,
      scaleX: finalScaleX,
      scaleY: finalScaleY,
      duration: MENU_ANIMATION.LOGO_ENTER_MS,
      ease: 'Back.easeOut'
    });
    subtitle.setAlpha(0);
    rule.setScale(0, 1);
    this.tweens.add({
      targets: subtitle,
      alpha: 1,
      duration: 360,
      delay: MENU_ANIMATION.LOGO_ENTER_MS * 0.6
    });
    this.tweens.add({
      targets: rule,
      scaleX: 1,
      duration: 460,
      delay: MENU_ANIMATION.LOGO_ENTER_MS * 0.7,
      ease: 'Cubic.easeOut'
    });
  }

  private buildHeroes(): void {
    const { slots, baselineY, atlasContentHeight } = MENU_LAYOUT.HEROES;
    // Ordem de entrada: Robério primeiro (destaque), depois laterais
    const enterOrder: HeroId[] = ['roberio', 'mark', 'carlos'];

    for (const slot of slots) {
      const hero = HEROES_CONFIG.find((h) => h.id === slot.heroId);
      if (!hero) continue;
      const x = slot.centerX * W;
      const scale = slot.presentationHeight / atlasContentHeight;

      const shadow = this.add
        .ellipse(x, baselineY - 3, 150 * (slot.presentationHeight / 300), 26, 0x000000, 0.5)
        .setDepth(8);

      // Animação IDLE oficial do HeroAnimationRegistry (loop global já registrado: nenhuma animação duplicada)
      const idleKey = HERO_ANIMATION_REGISTRY[hero.id].animations.IDLE.animKey;
      const sprite = this.add
        .sprite(x, baselineY, hero.atlasKey, 'idle_01')
        .setOrigin(0.5, 1)
        .setScale(scale)
        .setDepth(9);
      sprite.play({ key: idleKey, startFrame: enterOrder.indexOf(hero.id) * 2 });
      this.heroSprites.push(sprite);

      const tag = this.add
        .text(x, baselineY + 17, hero.name, this.textStyle(15, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#000000', strokeThickness: 4 }))
        .setOrigin(0.5)
        .setDepth(9);

      if (!this.reducedMotion) {
        const order = enterOrder.indexOf(hero.id);
        const delay = 200 + order * MENU_ANIMATION.HEROES_STAGGER_MS;
        sprite.setAlpha(0).y = baselineY + 70;
        shadow.setAlpha(0);
        tag.setAlpha(0);
        this.tweens.add({
          targets: sprite,
          y: baselineY,
          alpha: 1,
          duration: MENU_ANIMATION.HEROES_ENTER_MS,
          delay,
          ease: 'Back.easeOut'
        });
        this.tweens.add({ targets: shadow, alpha: 0.5, duration: MENU_ANIMATION.HEROES_ENTER_MS, delay });
        this.tweens.add({ targets: tag, alpha: 1, duration: 300, delay: delay + MENU_ANIMATION.HEROES_ENTER_MS * 0.7 });
      }
    }
  }

  private buildChrome(): void {
    this.headingText = this.add
      .text(PANEL_X, MENU_LAYOUT.PANEL.topY - 8, '', this.textStyle(26, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#000000', strokeThickness: 5 }))
      .setOrigin(0, 0.5)
      .setDepth(30);
    this.add
      .rectangle(PANEL_X, MENU_LAYOUT.PANEL.topY + 14, PANEL_W, 3, UI_COLORS.BLUE_EDGE, 0.85)
      .setOrigin(0, 0.5)
      .setDepth(30);

    this.noticeText = this.add
      .text(PANEL_X, 652, '', this.textStyle(14, UI_COLORS.TEXT_GOLD, { stroke: '#000000', strokeThickness: 4, wordWrap: { width: PANEL_W } }))
      .setOrigin(0, 0.5)
      .setDepth(30);

    this.footerText = this.add
      .text(W / 2, MENU_LAYOUT.FOOTER_Y, '', this.textStyle(14, '#f3e8d1', { stroke: '#000000', strokeThickness: 4 }))
      .setOrigin(0.5)
      .setDepth(30);

    // Atalho de som no canto superior direito (alvo de toque ≥ 44 px)
    const mx = W - 118;
    const my = 28;
    const btnBg = this.add
      .rectangle(mx, my, 178, 36, 0x070b1d, 0.85)
      .setStrokeStyle(2, 0x3f6aa8, 1)
      .setDepth(30)
      .setInteractive({ useHandCursor: true });
    this.muteLabel = this.add
      .text(mx, my, '', this.textStyle(14, '#e9f1ff'))
      .setOrigin(0.5)
      .setDepth(31);
    btnBg.on('pointerdown', () => {
      if (this.leaving) return;
      this.toggleMute();
    });
    this.refreshMuteLabel();
  }

  private refreshMuteLabel(): void {
    this.muteLabel.setText(settingsStore.get().muted ? 'SOM: DESLIGADO' : 'SOM: LIGADO');
  }

  private toggleMute(): void {
    settingsStore.set('muted', !settingsStore.get().muted);
    arcadeAudio.tryResume();
    arcadeAudio.play('toggle');
  }

  // ====================================================================== ambiente

  /** (Re)inicia ou remove os efeitos ambientes conforme movimento reduzido. */
  private applyAmbient(): void {
    for (const t of this.ambientTweens) t.remove();
    this.ambientTweens = [];
    this.fireflies?.destroy();
    this.fireflies = null;

    this.bg.setPosition(W / 2, H / 2);
    this.sunGlow.setAlpha(0.25);
    this.heroGlow.setAlpha(0.24);
    if (this.reducedMotion) return;

    this.ambientTweens.push(
      // Movimento de câmera discreto da imagem de fundo (imagem única; não declarado como parallax)
      this.tweens.add({
        targets: this.bg,
        x: { from: W / 2 - MENU_ANIMATION.CAMERA_DRIFT_PX, to: W / 2 + MENU_ANIMATION.CAMERA_DRIFT_PX },
        duration: MENU_ANIMATION.CAMERA_DRIFT_PERIOD_MS,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      }),
      this.tweens.add({
        targets: this.sunGlow,
        alpha: { from: 0.2, to: 0.42 },
        duration: 3200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      }),
      this.tweens.add({
        targets: this.heroGlow,
        alpha: { from: 0.16, to: 0.32 },
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      })
    );

    this.fireflies = this.add
      .particles(0, 0, UI_TEXTURE_KEYS.SPARK, {
        x: { min: 20, max: W - 20 },
        y: { min: 330, max: 640 },
        lifespan: { min: 3600, max: 5600 },
        speedY: { min: -22, max: -8 },
        speedX: { min: -10, max: 10 },
        scale: { start: 0.8, end: 0.2 },
        alpha: {
          onEmit: () => 0,
          onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) =>
            Math.sin(Math.PI * t) * 0.8
        },
        frequency: 340,
        blendMode: Phaser.BlendModes.ADD
      })
      .setDepth(5);
  }

  // ====================================================================== páginas

  private headingFor(page: PageId): string {
    switch (page) {
      case 'main':
        return 'MENU PRINCIPAL';
      case 'start':
        return 'IDENTIFICAÇÃO DO JOGADOR';
      case 'multi':
        return 'MULTIPLAYER';
      case 'ranking':
        return 'RANKING';
      case 'options':
        return 'OPÇÕES';
      case 'controls':
        return 'CONTROLES';
      case 'credits':
        return 'CRÉDITOS';
      case 'touch':
        return 'CONTROLES TOUCH';
    }
  }

  /**
   * R03-C4 — Métricas de linha. Desktop = valores V3 preservados. Em toque/viewport compacto a altura cresce até o limite
   * que cabe na página (alvo: 44-48 px CSS EFETIVOS, após a escala do Phaser; cap pelo espaço disponível).
   */
  private rowMetrics(rowCount: number, top: number, bottom = 684): { IH: number; GAP: number; touch: boolean } {
    const scale = effectiveCanvasScale(this);
    const touch = isTouchPrimaryDevice() || scale < 0.9;
    if (!touch) return { IH: MENU_LAYOUT.ITEM_HEIGHT, GAP: MENU_LAYOUT.ITEM_GAP, touch: false };
    const GAP = 4;
    const want = Math.ceil(46 / scale);
    const fit = Math.floor((bottom - top + GAP) / rowCount) - GAP;
    return { IH: Math.max(36, Math.min(want, fit, 84)), GAP, touch: true };
  }

  /** Troca de página com animações curtas de saída/entrada. */
  private changePage(next: PageId, sfx: 'confirm' | 'back' = 'confirm'): void {
    if (this.pageBusy || this.leaving) return;
    this.pageBusy = true;
    arcadeAudio.play(sfx);
    this.stopSelectionFx();
    this.noticeText.setText('');

    const outDur = this.reducedMotion ? 0 : MENU_ANIMATION.SUBMENU_OUT_MS;
    const finishOut = () => {
      this.showPageContent(next, false);
    };
    if (outDur === 0) {
      finishOut();
      return;
    }
    this.tweens.add({
      targets: this.pageContainer,
      alpha: 0,
      x: -18,
      duration: outDur,
      ease: 'Quad.easeIn',
      onComplete: finishOut
    });
    this.nameDom?.setVisible(false);
  }

  private clearPage(): void {
    this.destroyNameInput();
    this.rows.forEach((r) => r.destroy());
    this.rows = [];
    this.selectables = [];
    this.pageExtras.forEach((o) => o.destroy());
    this.pageExtras = [];
  }

  private addRow(spec: RowSpec, y: number, h: number): MenuRow {
    const row = new MenuRow(this, spec, PANEL_X, y, PANEL_W, h, this.pageContainer);
    this.rows.push(row);
    this.selectables.push({ type: 'row', row });
    this.wireRow(row);
    return row;
  }

  private wireRow(row: MenuRow): void {
    const idx = () => this.selectables.findIndex((s) => s.type === 'row' && s.row === row);
    row.zone.on('pointerover', () => {
      if (this.pageBusy || this.leaving) return;
      this.setSelectedIndex(idx(), true);
    });
    row.zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) this.hintDevice = 'touch';
      if (this.pageBusy || this.leaving) return;
      this.setSelectedIndex(idx(), false);
      this.activateCurrent();
    });
    row.arrowZones.forEach((z, i) => {
      z.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (p.wasTouch) this.hintDevice = 'touch';
        if (this.pageBusy || this.leaving) return;
        this.setSelectedIndex(idx(), false);
        this.adjustCurrent(i === 0 ? -1 : 1);
      });
    });
  }

  private addText(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    wrapWidth = PANEL_W
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, text, this.textStyle(size, color, {
        fontStyle: 'normal',
        wordWrap: { width: wrapWidth },
        lineSpacing: 6,
        stroke: '#000000',
        strokeThickness: 3
      }))
      .setOrigin(0, 0);
    this.pageContainer.add(t);
    this.pageExtras.push(t);
    return t;
  }

  private showPageContent(next: PageId, entrance: boolean): void {
    this.clearPage();
    this.page = next;
    this.headingText.setText(this.headingFor(next));
    const top = MENU_LAYOUT.PANEL.topY + 38;
    const rowCount = next === 'main' ? 7 : next === 'touch' ? 7 : 3;
    const metrics = this.rowMetrics(rowCount, top);
    const IH = metrics.IH;
    const GAP = metrics.GAP;

    switch (next) {
      case 'main': {
        const specs: RowSpec[] = [
          { id: 'start', label: 'INICIAR PARTIDA', kind: 'button', onActivate: () => this.changePage('start') },
          { id: 'quick', label: 'JOGAR FASE 1 (RÁPIDO)', kind: 'button', onActivate: () => this.startStageDirect() },
          { id: 'multi', label: 'MULTIPLAYER', kind: 'button', onActivate: () => this.changePage('multi') },
          { id: 'ranking', label: 'RANKING', kind: 'button', onActivate: () => this.changePage('ranking') },
          { id: 'options', label: 'OPÇÕES', kind: 'button', onActivate: () => this.changePage('options') },
          { id: 'credits', label: 'CRÉDITOS', kind: 'button', onActivate: () => this.changePage('credits') },
          { id: 'title', label: 'VOLTAR AO TÍTULO', kind: 'button', secondary: true, onActivate: () => this.backToTitle() }
        ];
        specs.forEach((s, i) => this.addRow(s, top + i * (IH + GAP), IH));
        this.selectedIndex = Math.min(this.mainIndex, this.rows.length - 1);
        break;
      }
      case 'start':
        this.buildStartPage(top, IH, GAP);
        break;
      case 'multi':
        this.buildInfoPage(
          top,
          [
            'Salas cooperativas de até 3 jogadores, com senha opcional e Parceiros Bot IA, estão previstas no GDD (seção 1) e no ROADMAP (R06).',
            'Nenhuma sala, jogador ou conexão é simulada nesta versão.'
          ],
          'STATUS: AINDA NÃO IMPLEMENTADO',
          IH
        );
        break;
      case 'ranking':
        this.buildInfoPage(
          top,
          [
            'O Ranking Top 10 persistente (jogador, sala, herói, pontuação, combo máximo e fase) está previsto no GDD e no ROADMAP (R06).',
            'Nenhum resultado é exibido, simulado ou gravado nesta versão.'
          ],
          'STATUS: AINDA NÃO IMPLEMENTADO',
          IH
        );
        break;
      case 'options':
        this.buildOptionsPage(top);
        break;
      case 'touch':
        this.buildTouchPage(top);
        break;
      case 'controls':
        this.buildControlsPage(top, IH);
        break;
      case 'credits':
        this.buildCreditsPage(top, IH);
        break;
    }

    if (next !== 'main') this.selectedIndex = 0;
    this.applyPageEntrance(entrance);
  }

  private applyPageEntrance(entrance: boolean): void {
    const finish = () => {
      this.pageBusy = false;
      this.pageContainer.setAlpha(1).setX(0);
      this.nameDom?.setVisible(true);
      // O DOMElement do Phaser só aplica display:block no próximo frame de render; focar antes não surte efeito.
      // Foca logo e repete após o primeiro frame para garantir o foco automático do campo.
      this.focusSelected();
      this.time.delayedCall(90, () => {
        if (!this.leaving) this.focusSelected();
      });
      this.applySelectionFx();
    };
    this.rows.forEach((r) => r.setSelected(false));
    const sel = this.selectables[this.selectedIndex];
    if (sel?.type === 'row') sel.row.setSelected(true);
    this.updateHint();

    if (this.reducedMotion) {
      finish();
      return;
    }

    if (entrance && this.page === 'main') {
      // Entrada escalonada das opções (≈70 ms entre itens): anima alpha + deslocamento vertical,
      // sem tocar no eixo X (reservado ao destaque do item selecionado) e sem bloquear a interação.
      this.pageContainer.setAlpha(1).setX(0);
      this.rows.forEach((r, i) => {
        r.container.setAlpha(0);
        r.container.y = r.y + 26;
        this.tweens.add({
          targets: r.container,
          alpha: 1,
          y: r.y,
          duration: MENU_ANIMATION.ITEM_ENTER_MS,
          delay: 420 + i * MENU_ANIMATION.ITEMS_STAGGER_MS,
          ease: 'Cubic.easeOut'
        });
      });
      finish();
      return;
    }

    this.pageContainer.setAlpha(0).setX(26);
    this.tweens.add({
      targets: this.pageContainer,
      alpha: 1,
      x: 0,
      duration: MENU_ANIMATION.SUBMENU_IN_MS,
      ease: 'Quad.easeOut',
      onComplete: finish
    });
  }

  // ---------------------------------------------------------------- páginas específicas

  private buildStartPage(top: number, IH: number, GAP: number): void {
    const label = this.addText('NOME / APELIDO (até 16 caracteres)', PANEL_X, top, 15, UI_COLORS.TEXT_BLUE);
    label.setOrigin(0, 0);

    this.createNameInput(top + 28);

    this.addText('Em branco usa ' + DEFAULT_PLAYER_NAME + '. O nome aparece no HUD durante a partida.', PANEL_X, top + 28 + 62, 14, UI_COLORS.TEXT_DIM);

    this.selectables.push({ type: 'input' });
    const rowsTop = top + 28 + 62 + 52;
    this.addRow(
      { id: 'confirmName', label: 'CONFIRMAR', kind: 'button', onActivate: () => this.submitName() },
      rowsTop,
      IH
    );
    this.addRow(
      { id: 'backStart', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('main', 'back') },
      rowsTop + IH + GAP,
      IH
    );
  }

  private buildInfoPage(top: number, paragraphs: string[], status: string, IH: number): void {
    let y = top + 4;
    for (const p of paragraphs) {
      const t = this.addText(p, PANEL_X, y, 17, '#e3e9f5');
      y += t.height + 12;
    }
    const badge = this.add.graphics();
    badge.fillStyle(0x3b2a07, 0.92);
    badge.fillRoundedRect(PANEL_X, y + 6, PANEL_W, 44, 8);
    badge.lineStyle(2, UI_COLORS.GOLD, 1);
    badge.strokeRoundedRect(PANEL_X, y + 6, PANEL_W, 44, 8);
    const badgeText = this.add
      .text(PANEL_X + PANEL_W / 2, y + 28, status, this.textStyle(17, UI_COLORS.TEXT_GOLD))
      .setOrigin(0.5);
    this.pageContainer.add([badge, badgeText]);
    this.pageExtras.push(badge, badgeText);

    this.addRow(
      { id: 'backInfo', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('main', 'back') },
      y + 76,
      IH
    );
  }

  private sliderSpec(id: string, label: string, key: 'masterVolume' | 'musicVolume' | 'sfxVolume'): RowSpec {
    return {
      id,
      label,
      kind: 'slider',
      getValue: () => `${Math.round(settingsStore.get()[key] * 100)}%`,
      getRatio: () => settingsStore.get()[key],
      onAdjust: (dir) => {
        settingsStore.adjustVolume(key, dir * 0.05);
        arcadeAudio.tryResume();
        arcadeAudio.play('nav');
      }
    };
  }

  private toggleSpec(
    id: string,
    label: string,
    get: () => boolean,
    toggle: () => void,
    valueText?: () => string
  ): RowSpec {
    return {
      id,
      label,
      kind: 'toggle',
      getValue: valueText ?? (() => (get() ? 'ON' : 'OFF')),
      getValueColor: () => (get() ? '#86efac' : '#fca5a5'),
      onActivate: toggle,
      onAdjust: toggle
    };
  }

  private buildOptionsPage(top: number): void {
    const { IH, GAP } = this.optionsMetrics(top);
    const specs: RowSpec[] = [
      this.sliderSpec('master', 'VOLUME GERAL', 'masterVolume'),
      this.sliderSpec('music', 'MÚSICA', 'musicVolume'),
      this.sliderSpec('sfx', 'EFEITOS', 'sfxVolume'),
      this.toggleSpec('mute', 'MUDO', () => settingsStore.get().muted, () => {
        settingsStore.set('muted', !settingsStore.get().muted);
        arcadeAudio.tryResume();
        arcadeAudio.play('toggle');
      }),
      this.toggleSpec('fullscreen', 'TELA CHEIA', () => this.scale.isFullscreen, () => this.toggleFullscreen()),
      this.toggleSpec('crt', 'CRT / SCANLINES', () => settingsStore.get().crt, () => {
        settingsStore.set('crt', !settingsStore.get().crt);
        arcadeAudio.play('toggle');
      }),
      this.toggleSpec(
        'motion',
        'MOVIMENTO REDUZIDO',
        () => settingsStore.isReducedMotion(),
        () => {
          settingsStore.toggleReducedMotion();
          arcadeAudio.play('toggle');
        },
        () => {
          const on = settingsStore.isReducedMotion();
          const sys = settingsStore.get().reducedMotionOverride === null && settingsStore.systemPrefersReducedMotion();
          return on ? (sys ? 'ON (SISTEMA)' : 'ON') : 'OFF';
        }
      ),
      { id: 'controls', label: 'VER CONTROLES', kind: 'button', onActivate: () => this.changePage('controls') },
      { id: 'touchSettings', label: 'CONTROLES TOUCH', kind: 'button', onActivate: () => this.changePage('touch') },
      { id: 'replayIntro', label: 'REPETIR ABERTURA', kind: 'button', onActivate: () => this.replayIntro() },
      { id: 'backOptions', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('main', 'back') }
    ];
    specs.forEach((s, i) => this.addRow(s, top - 4 + i * (IH + GAP), IH));
  }

  /** Opções: 11 linhas. Desktop mantém 40/6; em toque usa o máximo que cabe (documentado em MOBILE_LAYOUT_SPEC). */
  private optionsMetrics(top: number): { IH: number; GAP: number } {
    const scale = effectiveCanvasScale(this);
    const touch = isTouchPrimaryDevice() || scale < 0.9;
    if (!touch) return { IH: 40, GAP: 6 };
    const GAP = 4;
    const n = 11;
    const bottom = 682;
    const fit = Math.floor((bottom - (top - 4) + GAP) / n) - GAP;
    return { IH: Math.max(34, Math.min(fit, Math.ceil(46 / scale))), GAP };
  }

  private touchSliderSpec(
    id: string,
    label: string,
    key: 'touchOpacity' | 'touchSize' | 'touchDeadzone' | 'touchSensitivity',
    range: [number, number],
    step: number
  ): RowSpec {
    return {
      id,
      label,
      kind: 'slider',
      getValue: () => `${Math.round(settingsStore.get()[key] * 100)}%`,
      getRatio: () => (settingsStore.get()[key] - range[0]) / (range[1] - range[0]),
      onAdjust: (dir) => {
        settingsStore.adjustTouch(key, dir * step);
        arcadeAudio.tryResume();
        arcadeAudio.play('nav');
      }
    };
  }

  private buildTouchPage(top: number): void {
    const { IH, GAP } = this.rowMetrics(7, top);
    const modeLabel = (): string => {
      const m = settingsStore.get().touchControlsMode;
      return m === 'on' ? 'LIGADO' : m === 'off' ? 'DESLIGADO' : 'AUTO';
    };
    const cycleMode = (dir: 1 | -1 = 1): void => {
      const order: Array<'auto' | 'on' | 'off'> = ['auto', 'on', 'off'];
      const i = order.indexOf(settingsStore.get().touchControlsMode);
      settingsStore.set('touchControlsMode', order[(i + dir + order.length) % order.length]);
      arcadeAudio.tryResume();
      arcadeAudio.play('toggle');
    };
    const toggleMove = (): void => {
      settingsStore.set('touchMoveType', settingsStore.get().touchMoveType === 'joystick' ? 'dpad' : 'joystick');
      arcadeAudio.tryResume();
      arcadeAudio.play('toggle');
    };
    const specs: RowSpec[] = [
      {
        id: 'touchMode',
        label: 'CONTROLES NA TELA',
        kind: 'toggle',
        getValue: modeLabel,
        getValueColor: () => (settingsStore.get().touchControlsMode === 'off' ? '#fca5a5' : '#86efac'),
        onActivate: () => cycleMode(1),
        onAdjust: (d) => cycleMode(d)
      },
      {
        id: 'touchMove',
        label: 'MOVIMENTO',
        kind: 'toggle',
        getValue: () => (settingsStore.get().touchMoveType === 'dpad' ? 'D-PAD' : 'JOYSTICK'),
        getValueColor: () => '#7dd3fc',
        onActivate: toggleMove,
        onAdjust: toggleMove
      },
      this.touchSliderSpec('touchOpacity', 'OPACIDADE', 'touchOpacity', [0.2, 1], 0.1),
      this.touchSliderSpec('touchSize', 'TAMANHO', 'touchSize', [0.8, 1.4], 0.1),
      this.touchSliderSpec('touchDeadzone', 'ZONA MORTA', 'touchDeadzone', [0.1, 0.45], 0.05),
      this.touchSliderSpec('touchSens', 'SENSIBILIDADE', 'touchSensitivity', [0.7, 1.4], 0.1),
      { id: 'backTouch', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('options', 'back') }
    ];
    specs.forEach((sp, i) => this.addRow(sp, top - 4 + i * (IH + GAP), IH));
  }

  private buildControlsPage(top: number, IH: number): void {
    const lines = [
      'TECLADO',
      '  Mover ........ WASD / Setas',
      '  Correr ....... Shift / C (ou duplo toque)',
      '  Pular ........ Espaço / K',
      '  Atacar ....... J / Z',
      '  Especial ..... L / X',
      '  Pausa/Voltar . ESC',
      '',
      'GAMEPAD',
      '  Direcional/Analógico mover · A pular/confirmar',
      '  X atacar · Y/B especial · Start pausa',
      '',
      'TOQUE',
      '  Joystick ou D-Pad + CORRER/ATACAR/PULAR/ESPECIAL na tela',
      '  (Opções > CONTROLES TOUCH para tipo, tamanho e opacidade)'
    ];
    const t = this.addText(lines.join('\n'), PANEL_X, top - 2, 15, '#e3e9f5');
    t.setLineSpacing(3);
    this.addRow(
      { id: 'backControls', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('options', 'back') },
      Math.min(top + t.height + 14, 590),
      IH
    );
  }

  private buildCreditsPage(top: number, IH: number): void {
    const lines: Array<[string, string]> = [
      ['BUGBUSTERS — A Batalha pela Antecipação', UI_COLORS.TEXT_GOLD_SOFT],
      ['Design by Mark Mesquita', '#ffffff'],
      ['CSOL-4 — Coordenação de Soluções 4', '#e3e9f5'],
      ['PLAC — Sistema', '#e3e9f5'],
      ['PRODEB — Tecnologia, Informação e Segurança', '#e3e9f5']
    ];
    let y = top + 2;
    for (const [text, color] of lines) {
      const t = this.addText(text, PANEL_X, y, 16, color);
      t.setFontStyle('bold');
      y += 30;
    }

    // Faixa branca com as marcas oficiais (proporção e cores preservadas)
    const stripY = y + 8;
    const stripH = 76;
    const strip = this.add.graphics();
    strip.fillStyle(0xffffff, 1);
    strip.fillRoundedRect(PANEL_X, stripY, PANEL_W, stripH, 10);
    this.pageContainer.add(strip);
    this.pageExtras.push(strip);

    const targets: Array<{ key: string; h: number }> = [
      { key: UI_TEXTURE_KEYS.LOGO_CSOL4, h: 54 },
      { key: UI_TEXTURE_KEYS.LOGO_PLAC, h: 56 },
      { key: UI_TEXTURE_KEYS.LOGO_PRODEB, h: 50 }
    ];
    const widths = targets.map((t) => {
      const tex = this.textures.get(t.key).getSourceImage() as HTMLImageElement;
      return (tex.width / tex.height) * t.h;
    });
    const totalW = widths.reduce((a, b) => a + b, 0);
    const gap = (PANEL_W - 24 - totalW) / (targets.length - 1);
    let x = PANEL_X + 12;
    targets.forEach((t, i) => {
      const img = this.add
        .image(x + widths[i] / 2, stripY + stripH / 2, t.key)
        .setDisplaySize(widths[i], t.h);
      this.pageContainer.add(img);
      this.pageExtras.push(img);
      x += widths[i] + gap;
    });

    this.addRow(
      { id: 'backCredits', label: 'VOLTAR', kind: 'button', secondary: true, onActivate: () => this.changePage('main', 'back') },
      stripY + stripH + 24,
      IH
    );
  }

  // ====================================================================== identificação (DOM)

  private createNameInput(y: number): void {
    const el = document.createElement('input');
    el.type = 'text';
    el.maxLength = NAME_INPUT_MAX_LENGTH;
    el.placeholder = DEFAULT_PLAYER_NAME;
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.setAttribute('aria-label', 'Nome ou apelido do jogador');
    el.setAttribute('autocapitalize', 'off');
    const current = sessionState.getState().playerName;
    el.value = current === DEFAULT_PLAYER_NAME ? '' : current;
    // R04.04: o <input> preenche 100% de um wrapper com a MESMA largura dos botões (PANEL_W) e é ancorado
    // no canto superior esquerdo do painel (origin 0,0). Nenhum offset fixo por resolução: o container DOM
    // do Phaser já aplica a escala/margem do canvas (ver index.html).
    el.style.cssText = [
      'display:block',
      'width:100%',
      'height:100%',
      'box-sizing:border-box',
      'background:#0b122a',
      'color:#ffffff',
      'caret-color:#facc15',
      'border:3px solid #38bdf8',
      'border-radius:4px',
      'padding:0 14px',
      'margin:0',
      'font:bold 24px "Courier New",Courier,monospace',
      'letter-spacing:2px',
      'outline:none',
      'text-transform:none',
      'user-select:text',
      '-webkit-user-select:text',
      'transition:border-color 90ms linear, box-shadow 90ms linear',
      'box-shadow:inset 0 0 0 1px rgba(56,189,248,0.18)'
    ].join(';');
    const wrap = document.createElement('div');
    wrap.style.cssText = `width:${PANEL_W}px;height:${NAME_INPUT_HEIGHT}px;margin:0;padding:0;box-sizing:border-box;overflow:visible`;
    wrap.appendChild(el);
    const onFocus = () => {
      el.style.borderColor = '#facc15';
      el.style.boxShadow = '0 0 0 2px rgba(250,204,21,0.35), 0 0 14px rgba(250,204,21,0.45)';
    };
    const onBlur = () => {
      el.style.borderColor = '#38bdf8';
      el.style.boxShadow = 'inset 0 0 0 1px rgba(56,189,248,0.18)';
    };
    const onInput = () => {
      const clean = el.value.replace(/[^\p{L}\p{N} _.\-]/gu, '').slice(0, NAME_INPUT_MAX_LENGTH);
      if (clean !== el.value) el.value = clean;
    };
    // stopPropagation SOMENTE no keydown: impede que o Phaser capture WASD/Espaço/Enter durante a digitação,
    // mas deixa o keyup chegar ao Phaser (evita teclas "presas" no InputAdapter ao sair do campo).
    const onKeyDown = (ev: KeyboardEvent) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        ev.preventDefault();
        this.submitName();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        this.changePage('main', 'back');
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        this.setSelectedIndex(1, false);
        el.blur();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
      }
    };
    el.addEventListener('focus', onFocus);
    el.addEventListener('blur', onBlur);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKeyDown);
    this.nameInputCleanup = () => {
      el.removeEventListener('focus', onFocus);
      el.removeEventListener('blur', onBlur);
      el.removeEventListener('input', onInput);
      el.removeEventListener('keydown', onKeyDown);
    };

    this.nameInput = el;
    this.nameDom = this.add.dom(PANEL_X, y, wrap).setOrigin(0, 0).setDepth(35).setVisible(false);
    this.nameInput.setAttribute('data-testid', 'player-name');
  }

  private destroyNameInput(): void {
    this.nameInputCleanup?.();
    this.nameInputCleanup = null;
    this.nameDom?.destroy();
    this.nameDom = null;
    this.nameInput = null;
  }

  private isTyping(): boolean {
    return this.nameInput !== null && document.activeElement === this.nameInput;
  }

  private focusSelected(): void {
    if (this.page !== 'start' || !this.nameInput) return;
    if (this.selectables[this.selectedIndex]?.type === 'input') {
      this.nameInput.focus({ preventScroll: true });
    }
  }

  private submitName(): void {
    if (this.leaving || this.pageBusy) return;
    const raw = (this.nameInput?.value ?? '').trim();
    const name = raw.length > 0 ? raw : DEFAULT_PLAYER_NAME;
    sessionState.beginNewRun();
    sessionState.setPlayerName(name);
    settingsStore.set('playerName', raw.length > 0 ? sessionState.getState().playerName : '');
    this.mainIndex = 0;
    this.registry.set('menuMainIndex', this.mainIndex);
    arcadeAudio.play('confirm');
    this.flashScreen(0xffe28a, 0.28, MENU_ANIMATION.CONFIRM_FLASH_MS);
    this.nameInput?.blur();
    this.transitionTo(SCENE_KEYS.CHARACTER_SELECT, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  // ====================================================================== seleção e ações

  private setSelectedIndex(index: number, fromHover: boolean): void {
    if (index < 0 || index >= this.selectables.length) return;
    if (index === this.selectedIndex && !fromHover) {
      this.focusSelected();
      return;
    }
    if (index === this.selectedIndex) return;
    this.selectedIndex = index;
    this.selectables.forEach((s, i) => {
      if (s.type === 'row') s.row.setSelected(i === index);
    });
    if (this.page === 'main') {
      this.mainIndex = index;
      this.registry.set('menuMainIndex', index);
    }
    arcadeAudio.tryResume();
    arcadeAudio.play('nav');

    if (this.page === 'start') {
      if (this.selectables[index].type === 'input') this.nameInput?.focus({ preventScroll: true });
      else this.nameInput?.blur();
    }
    this.applySelectionFx();
  }

  private moveSelection(delta: number): void {
    const n = this.selectables.length;
    if (n === 0) return;
    this.setSelectedIndex((this.selectedIndex + delta + n) % n, false);
  }

  private currentRow(): MenuRow | null {
    const sel = this.selectables[this.selectedIndex];
    return sel && sel.type === 'row' ? sel.row : null;
  }

  private activateCurrent(): void {
    if (this.leaving || this.pageBusy) return;
    if (this.time.now < this.activationLockUntil) return;
    const sel = this.selectables[this.selectedIndex];
    if (!sel) return;
    this.activationLockUntil = this.time.now + 220;
    arcadeAudio.tryResume();

    if (sel.type === 'input') {
      // Gamepad/teclado sem foco no campo: avança para CONFIRMAR
      this.setSelectedIndex(1, false);
      return;
    }
    const row = sel.row;
    this.flashRow(row);
    if (row.spec.kind === 'slider') return;
    row.spec.onActivate?.();
    this.rows.forEach((r) => r.refresh());
  }

  private adjustCurrent(dir: -1 | 1): void {
    if (this.leaving || this.pageBusy) return;
    const row = this.currentRow();
    if (!row || !row.spec.onAdjust) return;
    row.spec.onAdjust(dir);
    this.rows.forEach((r) => r.refresh());
  }

  private flashRow(row: MenuRow): void {
    if (this.reducedMotion || row.spec.kind !== 'button') return;
    const f = this.add
      .rectangle(row.x, row.y, row.width, row.height, 0xffffff, 0.55)
      .setOrigin(0, 0)
      .setDepth(45);
    this.tweens.add({ targets: f, alpha: 0, duration: MENU_ANIMATION.CONFIRM_FLASH_MS, onComplete: () => f.destroy() });
  }

  private goBack(): void {
    if (this.leaving || this.pageBusy) return;
    switch (this.page) {
      case 'main':
        this.backToTitle();
        break;
      case 'controls':
      case 'touch':
        this.changePage('options', 'back');
        break;
      default:
        this.changePage('main', 'back');
    }
  }

  private backToTitle(): void {
    if (this.leaving) return;
    arcadeAudio.play('back');
    // Ao sair para a Title, o próximo acesso ao menu começa de INICIAR PARTIDA.
    this.mainIndex = 0;
    this.registry.set('menuMainIndex', 0);
    this.transitionTo(SCENE_KEYS.TITLE, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private replayIntro(): void {
    if (this.leaving) return;
    this.registry.set('introPlayed', false);
    arcadeAudio.stopMusic();
    arcadeAudio.play('confirm');
    this.transitionTo(SCENE_KEYS.INTRO, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStage02Dev(): void {
    if (this.leaving) return;
    const hero = devHeroFromQuery();
    if (hero) sessionState.setSelectedHero(hero);
    sessionState.armDevStage(2);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.transitionTo(SCENE_KEYS.STAGE_02, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStage03Dev(): void {
    if (this.leaving) return;
    const hero = devHeroFromQuery();
    if (hero) sessionState.setSelectedHero(hero);
    sessionState.armDevStage(3);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.transitionTo(SCENE_KEYS.STAGE_03, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStage04Dev(): void {
    if (this.leaving) return;
    const hero = devHeroFromQuery();
    if (hero) sessionState.setSelectedHero(hero);
    sessionState.armDevStage(4);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.transitionTo(SCENE_KEYS.STAGE_04, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStage05Dev(): void {
    if (this.leaving) return;
    const hero = devHeroFromQuery();
    if (hero) sessionState.setSelectedHero(hero);
    sessionState.armDevStage(5);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.transitionTo(SCENE_KEYS.STAGE_05, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStage06Dev(): void {
    if (this.leaving) return;
    const hero = devHeroFromQuery();
    if (hero) sessionState.setSelectedHero(hero);
    sessionState.armDevStage(6);
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.transitionTo(SCENE_KEYS.STAGE_06, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private startStageDirect(): void {
    if (this.leaving) return;
    sessionState.beginNewRun();
    arcadeAudio.play('startGame');
    arcadeAudio.stopMusic();
    this.flashScreen(0xffffff, 0.5, MENU_ANIMATION.CONFIRM_FLASH_MS + 40);
    this.transitionTo(SCENE_KEYS.STAGE_01, MENU_ANIMATION.CONFIRM_TRANSITION_MS);
  }

  private toggleFullscreen(): void {
    if (this.scale.isFullscreen) {
      this.scale.stopFullscreen();
      return;
    }
    if (!this.scale.fullscreen.available) {
      this.showNotice('Tela cheia indisponível neste navegador.');
      return;
    }
    try {
      this.scale.startFullscreen();
    } catch {
      this.showNotice('Tela cheia indisponível neste navegador.');
    }
  }

  private showNotice(text: string): void {
    this.noticeText.setText(text);
    this.time.delayedCall(2600, () => {
      if (this.noticeText.text === text) this.noticeText.setText('');
    });
  }

  // ====================================================================== efeitos do item selecionado

  private stopSelectionFx(): void {
    this.selPulseTween?.remove();
    this.selPulseTween = null;
    this.selArrowTween?.remove();
    this.selArrowTween = null;
    this.selShiftTweens.forEach((t) => t.remove());
    this.selShiftTweens = [];
    this.rowShineTimer?.remove(false);
    this.rowShineTimer = null;
    this.rowShine.stop();
  }

  /** Reinicia (sem acumular) pulso, seta, deslocamento e brilho do item selecionado. */
  private applySelectionFx(): void {
    this.stopSelectionFx();
    const row = this.currentRow();
    // Posição lógica estável: todas as linhas voltam à base; só a selecionada recebe o deslocamento visual.
    for (const r of this.rows) {
      const target = r === row && !this.reducedMotion ? r.x + MENU_ANIMATION.SELECT_SHIFT_PX : r.x;
      if (this.reducedMotion || Math.abs(r.container.x - target) < 0.5) {
        r.container.x = target;
      } else {
        this.selShiftTweens.push(
          this.tweens.add({ targets: r.container, x: target, duration: 90, ease: 'Quad.easeOut' })
        );
      }
      r.arrow.x = 14;
      if (r !== row) r.glow.setAlpha(0);
    }
    if (!row) return;
    row.glow.setAlpha(1);
    if (this.reducedMotion) return;

    this.selPulseTween = this.tweens.add({
      targets: row.glow,
      alpha: { from: 0.35, to: 1 },
      duration: MENU_ANIMATION.SELECT_PULSE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.selArrowTween = this.tweens.add({
      targets: row.arrow,
      x: { from: 12, to: 20 },
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.rowShine.setRect({
      x: row.x + MENU_ANIMATION.SELECT_SHIFT_PX,
      y: row.y,
      width: row.width,
      height: row.height
    });
    this.rowShineTimer = this.time.addEvent({
      delay: MENU_ANIMATION.SHINE_PERIOD_MS,
      loop: true,
      startAt: MENU_ANIMATION.SHINE_PERIOD_MS - 500,
      callback: () => this.rowShine.sweep(560)
    });
  }

  // ====================================================================== entrada e dicas

  private updateHint(): void {
    let text: string;
    if (this.hintDevice === 'gamepad') text = HINTS.gamepad;
    else if (this.hintDevice === 'touch') text = HINTS.touch;
    else if (this.page === 'options' || this.page === 'touch') text = HINTS.keyboardOptions;
    else if (this.page === 'start') text = HINTS.keyboardName;
    else text = HINTS.keyboard;
    if (text !== this.lastHint) {
      this.lastHint = text;
      this.footerText.setText(text);
    }
  }

  public update(): void {
    const snap = this.pollInput();
    this.updateHint();
    if (this.isInputLocked() || this.pageBusy) return;
    if (this.isTyping()) return;

    const j = snap.justPressed;
    if (j.has('MOVE_UP')) {
      this.moveSelection(-1);
    } else if (j.has('MOVE_DOWN')) {
      this.moveSelection(1);
    } else if (j.has('MOVE_LEFT')) {
      this.adjustCurrent(-1);
    } else if (j.has('MOVE_RIGHT')) {
      this.adjustCurrent(1);
    } else if (j.has('CANCEL') || j.has('PAUSE')) {
      this.goBack();
    } else if (j.has('CONFIRM')) {
      this.activateCurrent();
    }
  }

  private collectPageTexts(): string[] {
    const out: string[] = [];
    const visit = (obj: Phaser.GameObjects.GameObject): void => {
      if (obj.type === 'Text') out.push((obj as Phaser.GameObjects.Text).text);
      if (obj.type === 'Container') (obj as Phaser.GameObjects.Container).list.forEach(visit);
    };
    visit(this.pageContainer);
    return out;
  }

  /** Telemetria somente leitura para testes automatizados. */
  public getDebugState(): Record<string, unknown> {
    return {
      scene: SCENE_KEYS.MAIN_MENU,
      page: this.page,
      selectedIndex: this.selectedIndex,
      mainIndex: this.mainIndex,
      rowLabels: this.rows.map((r) => r.spec.label),
      rowRects: this.rows.map((r) => r.rect),
      pageTexts: this.collectPageTexts(),
      selectedLabel: this.currentRow()?.spec.label ?? (this.selectables[this.selectedIndex]?.type === 'input' ? '[INPUT]' : null),
      pageBusy: this.pageBusy,
      leaving: this.leaving,
      typing: this.isTyping(),
      heroAnims: this.heroSprites.map((s) => s.anims.currentAnim?.key ?? null),
      heroPlaying: this.heroSprites.map((s) => s.anims.isPlaying),
      heroFrames: this.heroSprites.map((s) => s.frame.name),
      activeTweens: this.tweens.getTweens().length,
      sceneChildren: this.children.length,
      reducedMotion: this.reducedMotion,
      hintDevice: this.hintDevice,
      musicPlaying: arcadeAudio.isMusicPlaying(),
      playerName: sessionState.getState().playerName,
      logoDisplay: [Math.round(this.logo.displayWidth), Math.round(this.logo.displayHeight)],
      panel: { x: PANEL_X, width: PANEL_W }
    };
  }
}
