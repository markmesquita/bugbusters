import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { HEROES_CONFIG, HeroId, HeroProfile } from '../config/heroesConfig';
import { buildHeroStatBars, HeroStatBar } from '../config/heroStats';
import { CHARACTER_SELECT_CONFIG as CFG, UI_COLORS, UI_TEXTURE_KEYS } from '../config/uiConfig';
import { HERO_ANIMATION_REGISTRY } from '../animations/HeroAnimationRegistry';
import { sessionState } from '../systems/SessionStateSystem';
import { arcadeAudio } from '../systems/ArcadeAudio';
import { applyTextSafeFacing } from '../systems/TextSafeFacing';
import { ArcadeUiScene } from '../ui/arcade/ArcadeUiScene';
import { MenuRow } from '../ui/arcade/MenuRow';
import { setSmoothFilter } from '../ui/arcade/UiTextures';
import { effectiveCanvasScale, isTouchPrimaryDevice } from '../mobile/MobileEnvironment';

const W = GAME_RESOLUTION.WIDTH;
const H = GAME_RESOLUTION.HEIGHT;

type Phase = 'SELECT' | 'CONFIRMING';

/**
 * R03-C4 — Layout do Character Select. `desktop` = layout R04.04 preservado. `touch` = layout de toque para
 * viewports compactos/dispositivos de toque: alvos >= 44-48 px CSS EFETIVOS (após a escala do Phaser).
 */
interface CsLayout {
  touch: boolean;
  baselineY: number;
  panel: { x: number; y: number; width: number; height: number };
  /** Altura da área de informações (colunas A/B) dentro do painel. */
  infoH: number;
  heroScale: number;
  arrowY: number;
  slotZone: { dy: number; h: number };
  rowH: number;
  backRect: { x: number; y: number; w: number; h: number };
  hintVisible: boolean;
}

function computeCsLayout(scale: number, touchPrimary: boolean): CsLayout {
  const touch = touchPrimary || scale < 0.9;
  if (!touch) {
    return {
      touch: false,
      baselineY: CFG.BASELINE_Y,
      panel: { ...CFG.PANEL },
      infoH: CFG.PANEL.height,
      heroScale: 1,
      arrowY: 292,
      slotZone: { dy: -130, h: 370 },
      rowH: 40,
      backRect: { x: W - 214, y: 14, w: 178, h: 36 },
      hintVisible: true
    };
  }
  const rowH = Math.min(92, Math.max(56, Math.ceil(46 / scale)));
  return {
    touch: true,
    baselineY: 340,
    panel: { x: 40, y: 396, width: 1200, height: 320 },
    infoH: 196,
    heroScale: 0.76,
    arrowY: 235,
    slotZone: { dy: -105, h: 300 },
    rowH,
    backRect: { x: W - 214, y: 10, w: 178, h: rowH },
    hintVisible: false
  };
}

const STAT_COLORS: Record<string, number> = {
  hp: 0x22c55e,
  strength: 0xef4444,
  speed: 0x38bdf8,
  reach: 0xf59e0b,
  special: 0xa78bfa
};

interface Slot {
  hero: HeroProfile;
  index: number;
  x: number;
  presentationScale: number;
  facing: 1 | -1;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  platform: Phaser.GameObjects.Graphics;
  beam: Phaser.GameObjects.Image;
  plate: Phaser.GameObjects.Graphics;
  plateText: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Zone;
}

interface BarState {
  stat: HeroStatBar;
  fill: number;
  shown: number;
  label: Phaser.GameObjects.Text;
  value: Phaser.GameObjects.Text;
}

/**
 * Seleção de personagem arcade (R04.04): três heróis oficiais visíveis ao mesmo tempo, plataformas, atributos
 * comparativos derivados de `heroesConfig.ts`, prévia visual de ataque/especial, confirmação com VICTORY,
 * contagem regressiva e entrada na Fase 1. Mantém a chave de cena e o SessionStateSystem existentes.
 */
export class CharacterSelectScene extends ArcadeUiScene {
  private phase: Phase = 'SELECT';
  private selectedIndex = 0;
  private slots: Slot[] = [];
  private arrowZones: Phaser.GameObjects.Zone[] = [];
  private bars: BarState[] = [];
  private barsGfx!: Phaser.GameObjects.Graphics;
  private barsCaption!: Phaser.GameObjects.Text;
  private barsDirty = true;
  private panelGroup: Phaser.GameObjects.GameObject[] = [];
  private infoTexts!: {
    name: Phaser.GameObjects.Text;
    title: Phaser.GameObjects.Text;
    specialLabel: Phaser.GameObjects.Text;
    specialName: Phaser.GameObjects.Text;
    specialDesc: Phaser.GameObjects.Text;
  };
  private countdownBig!: Phaser.GameObjects.Text;
  private countdownLabel!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private playerChipText!: Phaser.GameObjects.Text;
  private rowsContainer!: Phaser.GameObjects.Container;
  private attackRow!: MenuRow;
  private specialRow!: MenuRow;
  private confirmRow!: MenuRow;
  private cancelRow!: MenuRow;
  private backRow!: MenuRow;
  private previewToken = 0;
  private countdownToken = 0;
  private countdownValue: number | string | null = null;
  private lastHint = '';
  private previewState: 'idle' | 'attack' | 'special' = 'idle';
  private swapTweens: Phaser.Tweens.Tween[] = [];
  private entered = false;
  private L!: CsLayout;

  constructor() {
    super({ key: SCENE_KEYS.CHARACTER_SELECT });
  }

  // ====================================================================== ciclo de vida

  public create(): void {
    this.initUi({ crt: true, inputLockMs: CFG.INPUT_LOCK_MS });
    this.L = computeCsLayout(effectiveCanvasScale(this), isTouchPrimaryDevice());
    this.phase = 'SELECT';
    this.slots = [];
    this.arrowZones = [];
    this.bars = [];
    this.panelGroup = [];
    this.swapTweens = [];
    this.previewToken = 0;
    this.countdownToken = 0;
    this.countdownValue = null;
    this.lastHint = '';
    this.previewState = 'idle';
    this.barsDirty = true;
    this.entered = false;

    setSmoothFilter(this, [UI_TEXTURE_KEYS.MENU_BG]);
    this.cameras.main.setBackgroundColor('#050a1c');
    this.cameras.main.fadeIn(this.reducedMotion ? 0 : 320, 0, 0, 0);

    const currentId = sessionState.getState().selectedHeroId;
    const slotIdx = CFG.SLOTS.findIndex((s) => s.heroId === currentId);
    this.selectedIndex = slotIdx >= 0 ? slotIdx : 1;

    this.buildBackground();
    this.buildChrome();
    this.buildHeroes();
    this.buildPanel();
    this.buildActions();

    this.applySelection(false);
    this.playEntrance();
    arcadeAudio.startMusic();
    sessionState.setSelectedHero(this.currentHero().id);

    this.addCleanup(() => {
      this.swapTweens.forEach((t) => t.stop());
      this.swapTweens = [];
      this.countdownToken++;
      this.previewToken++;
    });
  }

  private currentHero(): HeroProfile {
    return this.slots[this.selectedIndex].hero;
  }

  // ====================================================================== construção estática

  private buildBackground(): void {
    this.add
      .image(W / 2, H / 2, UI_TEXTURE_KEYS.MENU_BG)
      .setDepth(0)
      .setScale(1.04)
      .setTint(0x8aa0d8);
    this.add.rectangle(0, 0, W, H, 0x050a1c, 0.5).setOrigin(0, 0).setDepth(1);
    this.add.image(0, 0, UI_TEXTURE_KEYS.VIGNETTE_SIDE).setOrigin(0, 0).setDisplaySize(W, H).setDepth(3);
    this.add.image(0, 0, UI_TEXTURE_KEYS.VIGNETTE_BOTTOM).setOrigin(0, 0).setDisplaySize(W, H).setDepth(3);

    // Linhas técnicas ciano (horizonte do palco + grade em perspectiva sob as plataformas)
    const g = this.add.graphics().setDepth(2);
    const horizon = this.L.baselineY - 34;
    g.lineStyle(2, UI_COLORS.BLUE_EDGE, 0.35);
    g.lineBetween(0, horizon, W, horizon);
    g.lineStyle(1, UI_COLORS.BLUE_EDGE, 0.16);
    for (let i = -10; i <= 10; i++) {
      g.lineBetween(W / 2 + i * 64, horizon, W / 2 + i * 190, this.L.panel.y);
    }
    for (let i = 1; i <= 4; i++) {
      const yy = horizon + Math.pow(i / 4, 1.7) * (this.L.panel.y - horizon);
      g.lineBetween(0, yy, W, yy);
    }

    // Faíscas flutuantes discretas (desligadas em movimento reduzido)
    if (!this.reducedMotion) {
      for (let i = 0; i < 14; i++) {
        const sp = this.add
          .image(80 + ((i * 97) % (W - 160)), 120 + ((i * 53) % 300), UI_TEXTURE_KEYS.SPARK)
          .setTint(0x7dd3fc)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0)
          .setScale(0.8 + (i % 3) * 0.35)
          .setDepth(5);
        this.tweens.add({
          targets: sp,
          alpha: { from: 0, to: 0.7 },
          y: sp.y - 46,
          duration: 2600 + (i % 5) * 380,
          delay: i * 210,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
    }
  }

  private buildChrome(): void {
    const title = this.add
      .text(W / 2, 34, 'SELECIONE SEU HERÓI', this.textStyle(34, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#000000', strokeThickness: 6, letterSpacing: 2 }))
      .setOrigin(0.5)
      .setDepth(40);
    const rule = this.add.rectangle(W / 2, 64, 520, 3, UI_COLORS.GOLD, 0.9).setDepth(40);
    this.add.rectangle(W / 2 - 270, 64, 22, 3, UI_COLORS.BLUE_EDGE, 0.9).setDepth(40);
    this.add.rectangle(W / 2 + 270, 64, 22, 3, UI_COLORS.BLUE_EDGE, 0.9).setDepth(40);

    // Chip do jogador (nome sempre visível)
    const chip = this.add.graphics().setDepth(40);
    chip.fillStyle(0x070b1d, 0.88);
    chip.fillRoundedRect(36, 16, 310, 36, 6);
    chip.lineStyle(2, 0x3f6aa8, 1);
    chip.strokeRoundedRect(36, 16, 310, 36, 6);
    this.add.text(50, 34, 'JOGADOR', this.textStyle(13, UI_COLORS.TEXT_BLUE)).setOrigin(0, 0.5).setDepth(41);
    this.playerChipText = this.add
      .text(132, 34, sessionState.getState().playerName, this.textStyle(18, UI_COLORS.TEXT_GOLD, { stroke: '#000000', strokeThickness: 3 }))
      .setOrigin(0, 0.5)
      .setDepth(41);

    this.hintText = this.add
      .text(W / 2, 712, '', this.textStyle(13, '#cfd9ee', { stroke: '#000000', strokeThickness: 3 }))
      .setOrigin(0.5)
      .setDepth(41)
      .setVisible(this.L.hintVisible);

    if (!this.reducedMotion) {
      title.setAlpha(0);
      rule.setScale(0, 1);
      this.tweens.add({ targets: title, alpha: 1, duration: 360, delay: 60 });
      this.tweens.add({ targets: rule, scaleX: 1, duration: 460, delay: 140, ease: 'Cubic.easeOut' });
    }

    // Setas laterais (alvos de toque grandes)
    const makeArrow = (x: number, glyph: string, dir: -1 | 1): void => {
      const t = this.add.text(x, this.L.arrowY, glyph, this.textStyle(54, UI_COLORS.TEXT_GOLD, { stroke: '#000000', strokeThickness: 6 })).setOrigin(0.5).setDepth(40).setAlpha(0.7);
      const z = this.add.zone(x, this.L.arrowY, this.L.touch ? 96 : 84, 170).setInteractive({ useHandCursor: true });
      this.arrowZones.push(z);
      z.on('pointerover', () => t.setAlpha(1));
      z.on('pointerout', () => t.setAlpha(0.7));
      z.on('pointerdown', () => this.moveSelection(dir));
    };
    makeArrow(40, '◀', -1);
    makeArrow(W - 40, '▶', 1);
  }

  private buildHeroes(): void {
    CFG.SLOTS.forEach((slotCfg, index) => {
      const hero = HEROES_CONFIG.find((h) => h.id === slotCfg.heroId);
      if (!hero) return;
      const x = slotCfg.centerX;
      const baseline = this.L.baselineY;
      const presentationScale = (slotCfg.presentationHeight * this.L.heroScale) / CFG.ATLAS_CONTENT_HEIGHT;

      const beam = this.add
        .image(x, baseline - 170 * this.L.heroScale, UI_TEXTURE_KEYS.GLOW)
        .setTint(hero.accentColorHex)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(300 * this.L.heroScale, 520 * this.L.heroScale)
        .setAlpha(0.12)
        .setDepth(4);

      const platform = this.add.graphics().setDepth(6);
      const shadow = this.add.ellipse(x, baseline - 2, 150 * ((slotCfg.presentationHeight * this.L.heroScale) / 300), 26, 0x000000, 0.5).setDepth(8);

      const idleKey = HERO_ANIMATION_REGISTRY[hero.id].animations.IDLE.animKey;
      const sprite = this.add
        .sprite(x, baseline, hero.atlasKey, 'idle_01')
        .setOrigin(0.5, 1)
        .setScale(presentationScale)
        .setDepth(10);
      sprite.play({ key: idleKey, startFrame: (index * 2) % 6 });

      const plate = this.add.graphics().setDepth(25);
      const plateText = this.add
        .text(x, baseline + 46, hero.name, this.textStyle(18, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#000000', strokeThickness: 4 }))
        .setOrigin(0.5)
        .setDepth(26);

      const zone = this.add.zone(x, baseline + this.L.slotZone.dy, 290, this.L.slotZone.h).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.hoverSlot(index));
      zone.on('pointerdown', () => this.clickSlot(index));

      this.slots.push({ hero, index, x, presentationScale, facing: 1, sprite, shadow, platform, beam, plate, plateText, zone });
    });
  }

  private panelPolygon(x: number, y: number, w: number, h: number, c = 18): Phaser.Types.Math.Vector2Like[] {
    return [
      { x: x + c, y },
      { x: x + w - c, y },
      { x: x + w, y: y + c },
      { x: x + w, y: y + h },
      { x: x + c, y: y + h },
      { x, y: y + h - c }
    ];
  }

  private buildPanel(): void {
    const P = this.L.panel;
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x08122e, 0.95);
    g.fillPoints(this.panelPolygon(P.x, P.y, P.width, P.height), true);
    g.fillStyle(0x1d4ed8, 0.16);
    g.fillRect(P.x + 4, P.y + 3, P.width - 8, 34);
    g.lineStyle(3, UI_COLORS.GOLD, 1);
    g.strokePoints(this.panelPolygon(P.x, P.y, P.width, P.height), true, true);
    g.lineStyle(1, UI_COLORS.BLUE_EDGE, 0.7);
    g.strokePoints(this.panelPolygon(P.x + 7, P.y + 7, P.width - 14, P.height - 14, 14), true, true);
    // divisórias entre colunas
    g.lineStyle(1, 0x3f6aa8, 0.7);
    g.lineBetween(418, P.y + 18, 418, P.y + this.L.infoH - 18);
    g.lineBetween(892, P.y + 18, 892, P.y + this.L.infoH - 18);
    if (this.L.touch) {
      g.lineStyle(1, 0x3f6aa8, 0.7);
      g.lineBetween(P.x + 24, P.y + this.L.infoH + 6, P.x + P.width - 24, P.y + this.L.infoH + 6);
    }
    this.panelGroup.push(g);

    // Coluna A: nome, título, habilidade especial
    const a = 66;
    const name = this.add.text(a, P.y + 16, '', this.textStyle(30, UI_COLORS.TEXT_GOLD_SOFT, { stroke: '#000000', strokeThickness: 5 })).setDepth(32);
    const title = this.add.text(a, P.y + 54, '', this.textStyle(16, UI_COLORS.TEXT_BLUE)).setDepth(32);
    this.add.rectangle(a, P.y + 82, 330, 2, UI_COLORS.GOLD, 0.8).setOrigin(0, 0.5).setDepth(32);
    const specialLabel = this.add.text(a, P.y + 90, 'HABILIDADE ESPECIAL', this.textStyle(12, UI_COLORS.TEXT_GOLD)).setDepth(32);
    const specialName = this.add.text(a, P.y + 108, '', this.textStyle(20, '#ffffff', { stroke: '#000000', strokeThickness: 3 })).setDepth(32);
    const specialDesc = this.add
      .text(a, P.y + 136, '', this.textStyle(13, '#d3deef', { fontStyle: 'normal', wordWrap: { width: 336 }, lineSpacing: 3 }))
      .setDepth(32);
    this.infoTexts = { name, title, specialLabel, specialName, specialDesc };

    // Coluna B: barras comparativas (valores reais) + contagem regressiva
    this.barsGfx = this.add.graphics().setDepth(32);
    const stats = buildHeroStatBars(this.slots[this.selectedIndex].hero);
    stats.forEach((stat, i) => {
      const y = P.y + 22 + i * 33;
      const label = this.add.text(440, y, stat.label, this.textStyle(13, '#cfe0ff')).setOrigin(0, 0.5).setDepth(32);
      const value = this.add.text(872, y, '', this.textStyle(13, UI_COLORS.TEXT_GOLD)).setOrigin(1, 0.5).setDepth(32);
      this.bars.push({ stat, fill: 0, shown: 0, label, value });
    });

    this.barsCaption = this.add
      .text(655, P.y + this.L.infoH - 20, 'BARRAS: VALOR REAL ÷ MAIOR VALOR DO ELENCO', this.textStyle(10, '#8da2c8', { fontStyle: 'normal' }))
      .setOrigin(0.5)
      .setDepth(32);

    this.countdownBig = this.add
      .text(655, P.y + 88, '', this.textStyle(88, UI_COLORS.TEXT_GOLD, { stroke: '#000000', strokeThickness: 9 }))
      .setOrigin(0.5)
      .setDepth(34)
      .setVisible(false);
    this.countdownLabel = this.add
      .text(655, P.y + 24, '', this.textStyle(18, UI_COLORS.TEXT_BLUE, { stroke: '#000000', strokeThickness: 4 }))
      .setOrigin(0.5)
      .setDepth(34)
      .setVisible(false);
  }

  private buildActions(): void {
    const P = this.L.panel;
    this.rowsContainer = this.add.container(0, 0).setDepth(34);
    const x = 912;
    const w = 296;
    const h = 40;
    const y0 = P.y + 18;
    const mk = (id: string, label: string, y: number, secondary: boolean, onActivate: () => void, rx = x, rw = w, rh = h): MenuRow => {
      const row = new MenuRow(this, { id, label, kind: 'button', secondary, onActivate }, rx, y, rw, rh, this.rowsContainer);
      row.zone.on('pointerdown', () => {
        arcadeAudio.tryResume();
        onActivate();
      });
      row.zone.on('pointerover', () => {
        if (!row.selected) row.setSelected(true);
      });
      row.zone.on('pointerout', () => {
        if (row.selected && id !== 'confirm' && id !== 'cancel') row.setSelected(false);
      });
      return row;
    };
    if (this.L.touch) {
      // Layout de toque: prévias empilhadas na coluna C; CONFIRMAR/CANCELAR em faixa larga inferior (alvos >= 44 px CSS efetivos).
      const rh = Math.min(this.L.rowH, 86);
      const yA = P.y + 10;
      const yS = yA + rh + 10;
      const yC = P.y + this.L.infoH + 16;
      const cx = P.x + 24;
      const cw = P.width - 48;
      this.attackRow = mk('previewAttack', 'PRÉVIA: ATAQUE', yA, true, () => this.previewAttack(), x, w, rh);
      this.specialRow = mk('previewSpecial', 'PRÉVIA: ESPECIAL', yS, true, () => this.previewSpecial(), x, w, rh);
      this.confirmRow = mk('confirm', 'CONFIRMAR HERÓI', yC, false, () => this.confirmHero(), cx, cw, this.L.rowH);
      this.confirmRow.setSelected(true);
      this.cancelRow = mk('cancel', 'CANCELAR', yC, true, () => this.cancelConfirm(), cx, cw, this.L.rowH);
    } else {
      this.attackRow = mk('previewAttack', 'PRÉVIA: ATAQUE', y0, true, () => this.previewAttack());
      this.specialRow = mk('previewSpecial', 'PRÉVIA: ESPECIAL', y0 + 48, true, () => this.previewSpecial());
      this.confirmRow = mk('confirm', 'CONFIRMAR HERÓI', y0 + 106, false, () => this.confirmHero(), x, w, 52);
      this.confirmRow.setSelected(true);
      this.cancelRow = mk('cancel', 'CANCELAR (ESC)', y0 + 106, true, () => this.cancelConfirm(), x, w, 52);
    }
    this.cancelRow.setSelected(true);
    this.cancelRow.container.setVisible(false);
    this.cancelRow.setInteractiveEnabled(false);
    const b = this.L.backRect;
    this.backRow = mk('back', 'VOLTAR', b.y, true, () => this.backToMenu(), b.x, b.w, b.h);
  }

  // ====================================================================== entrada e seleção

  private playEntrance(): void {
    if (this.reducedMotion) {
      this.entered = true;
      this.animateBars(true);
      return;
    }
    this.slots.forEach((s, i) => {
      const delay = 140 + i * CFG.ENTER_STAGGER_MS;
      s.sprite.setAlpha(0).y = this.L.baselineY + 64;
      s.shadow.setAlpha(0);
      s.platform.setAlpha(0);
      s.plate.setAlpha(0);
      s.plateText.setAlpha(0);
      this.tweens.add({ targets: s.sprite, y: this.L.baselineY, alpha: 1, duration: CFG.ENTER_MS, delay, ease: 'Back.easeOut' });
      this.tweens.add({ targets: [s.platform, s.plate, s.plateText], alpha: 1, duration: 340, delay });
      this.tweens.add({ targets: s.shadow, alpha: 0.5, duration: CFG.ENTER_MS, delay });
    });
    const t = this.infoTexts;
    const panelFade = [...this.panelGroup, t.name, t.title, t.specialLabel, t.specialName, t.specialDesc] as unknown as Phaser.GameObjects.Components.Alpha[];
    panelFade.forEach((o) => o.setAlpha(0));
    this.tweens.add({ targets: panelFade, alpha: 1, duration: 360, delay: 120 });
    const lastDelay = 140 + (this.slots.length - 1) * CFG.ENTER_STAGGER_MS + CFG.ENTER_MS;
    this.time.delayedCall(lastDelay * 0.7, () => {
      this.entered = true;
      this.animateBars(true);
    });
  }

  private hoverSlot(index: number): void {
    if (this.phase !== 'SELECT' || this.leaving || this.isInputLocked()) return;
    if (index !== this.selectedIndex) this.selectIndex(index);
  }

  private clickSlot(index: number): void {
    if (this.phase !== 'SELECT' || this.leaving) return;
    arcadeAudio.tryResume();
    if (index !== this.selectedIndex) {
      this.selectIndex(index);
    } else if (!this.isInputLocked()) {
      this.confirmHero();
    }
  }

  private moveSelection(dir: -1 | 1): void {
    if (this.phase !== 'SELECT' || this.leaving) return;
    const n = this.slots.length;
    this.selectIndex((this.selectedIndex + dir + n) % n);
  }

  private selectIndex(index: number): void {
    if (index === this.selectedIndex) return;
    this.selectedIndex = index;
    arcadeAudio.tryResume();
    arcadeAudio.play('nav');
    sessionState.setSelectedHero(this.currentHero().id);
    this.resetPreview();
    this.applySelection(true);
  }

  private drawPlatform(slot: Slot, selected: boolean, dimFactor = 1): void {
    const g = slot.platform;
    const accent = slot.hero.accentColorHex;
    const x = slot.x;
    const y = this.L.baselineY;
    const w = 252 * (slot.presentationScale / 1.95);
    g.clear();
    g.fillStyle(0x050a1c, 1);
    g.fillEllipse(x, y + 17, w, 56);
    g.fillStyle(selected ? 0x16306e : 0x0f1c42, 1);
    g.fillEllipse(x, y + 5, w, 56);
    g.lineStyle(selected ? 4 : 2, selected ? UI_COLORS.GOLD : 0x3f6aa8, selected ? 1 : 0.9 * dimFactor);
    g.strokeEllipse(x, y + 5, w, 56);
    g.lineStyle(2, selected ? accent : 0x2a4478, selected ? 0.95 : 0.6);
    g.strokeEllipse(x, y + 5, w * 0.72, 38);
    g.lineStyle(1, UI_COLORS.BLUE_EDGE, selected ? 0.55 : 0.2);
    g.strokeEllipse(x, y + 5, w * 0.46, 22);
  }

  private drawPlate(slot: Slot, selected: boolean): void {
    const g = slot.plate;
    const cx = slot.x;
    const cy = this.L.baselineY + 46;
    const w = 190;
    const h = 30;
    g.clear();
    g.fillStyle(selected ? 0x16348f : 0x0a1230, 0.94);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 6);
    g.lineStyle(selected ? 3 : 2, selected ? UI_COLORS.GOLD : 0x3f6aa8, 1);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 6);
    slot.plateText.setColor(selected ? UI_COLORS.TEXT_GOLD : '#b6c4dd');
    slot.plateText.setText(selected ? `▶ ${slot.hero.name} ◀` : slot.hero.name);
  }

  /** Aplica destaque/dimming, textos e barras para o herói selecionado. */
  private applySelection(animate: boolean): void {
    const dur = this.reducedMotion || !animate ? 0 : CFG.SELECT_TWEEN_MS;
    this.slots.forEach((s, i) => {
      const selected = i === this.selectedIndex;
      this.drawPlatform(s, selected);
      this.drawPlate(s, selected);
      s.sprite.setDepth(selected ? 20 : 10);
      s.sprite.setTint(selected ? 0xffffff : CFG.DIMMED_TINT);
      s.shadow.setAlpha(selected ? 0.55 : 0.35);
      const targetScale = s.presentationScale * (selected ? CFG.SELECTED_SCALE_BOOST : 1);
      this.tweens.killTweensOf(s.beam);
      if (dur === 0) {
        s.sprite.setScale(targetScale);
        s.beam.setAlpha(selected ? 0.42 : 0.1);
      } else {
        this.tweens.add({ targets: s.sprite, scaleX: targetScale, scaleY: targetScale, duration: dur, ease: 'Quad.easeOut' });
        this.tweens.add({ targets: s.beam, alpha: selected ? 0.42 : 0.1, duration: dur * 1.4 });
      }
      if (selected && !this.reducedMotion) {
        this.tweens.add({ targets: s.beam, alpha: { from: 0.34, to: 0.5 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: dur * 1.4 + 20 });
      }
    });

    this.swapInfoTexts(animate);
    if (animate) this.animateBars(false);
    this.updateHint(true);
  }

  private swapInfoTexts(animate: boolean): void {
    const hero = this.currentHero();
    const t = this.infoTexts;
    const targets = [t.name, t.title, t.specialName, t.specialDesc];
    this.swapTweens.forEach((tw) => tw.stop());
    this.swapTweens = [];
    const apply = (): void => {
      t.name.setText(hero.name);
      t.title.setText(`${hero.title}  ·  ${hero.capeAndBadge.split('/')[0].trim()}`);
      t.specialName.setText(hero.specialMoveName);
      t.specialDesc.setText(hero.specialMoveDescription);
      t.name.setColor(UI_COLORS.TEXT_GOLD_SOFT);
    };
    if (!animate || this.reducedMotion) {
      apply();
      targets.forEach((o) => o.setAlpha(1));
      return;
    }
    targets.forEach((o) => o.setAlpha(0.0));
    apply();
    const baseX = 66;
    targets.forEach((o, i) => {
      o.setX(baseX + 14);
      this.swapTweens.push(
        this.tweens.add({ targets: o, alpha: 1, x: baseX, duration: CFG.TEXT_SWAP_MS + 60, delay: i * 25, ease: 'Quad.easeOut' })
      );
    });
  }

  private animateBars(fromZero: boolean): void {
    const hero = this.currentHero();
    const stats = buildHeroStatBars(hero);
    this.bars.forEach((b, i) => {
      const stat = stats[i];
      b.stat = stat;
      this.tweens.killTweensOf(b);
      if (fromZero) {
        b.fill = 0;
        b.shown = 0;
      }
      if (this.reducedMotion) {
        b.fill = stat.ratio;
        b.shown = stat.value;
        b.value.setText(`${Math.round(b.shown)} ${stat.unit}`);
        this.barsDirty = true;
        return;
      }
      this.tweens.add({
        targets: b,
        fill: stat.ratio,
        shown: stat.value,
        duration: CFG.BAR_FILL_MS,
        delay: i * CFG.BAR_STAGGER_MS,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          b.value.setText(`${Math.round(b.shown)} ${b.stat.unit}`);
          this.barsDirty = true;
        },
        onComplete: () => {
          b.fill = b.stat.ratio;
          b.shown = b.stat.value;
          b.value.setText(`${Math.round(b.shown)} ${b.stat.unit}`);
          this.barsDirty = true;
        }
      });
    });
  }

  private drawBars(): void {
    const g = this.barsGfx;
    g.clear();
    const P = this.L.panel;
    const bx = 628;
    const bw = 170;
    const bh = 14;
    this.bars.forEach((b, i) => {
      const y = P.y + 22 + i * 33 - bh / 2;
      g.fillStyle(0x050914, 1);
      g.fillRect(bx, y, bw, bh);
      const color = STAT_COLORS[b.stat.id] ?? UI_COLORS.BLUE_EDGE;
      const fw = Math.round((bw - 2) * Phaser.Math.Clamp(b.fill, 0, 1));
      g.fillStyle(color, 1);
      g.fillRect(bx + 1, y + 1, fw, bh - 2);
      g.fillStyle(0xffffff, 0.22);
      g.fillRect(bx + 1, y + 1, fw, Math.floor((bh - 2) / 2));
      g.lineStyle(1, 0x7c93c0, 1);
      g.strokeRect(bx, y, bw, bh);
      g.lineStyle(1, 0x050914, 0.7);
      for (let k = 1; k < 10; k++) g.lineBetween(bx + (bw * k) / 10, y + 1, bx + (bw * k) / 10, y + bh - 1);
    });
    this.barsDirty = false;
  }

  // ====================================================================== prévias (somente visuais)

  private heroAnim(slot: Slot, state: 'IDLE' | 'ATTACK_1' | 'ATTACK_2' | 'ATTACK_3' | 'SPECIAL' | 'VICTORY'): string {
    return HERO_ANIMATION_REGISTRY[slot.hero.id].animations[state].animKey;
  }

  private resetPreview(): void {
    this.previewToken++;
    this.previewState = 'idle';
    this.slots.forEach((s) => {
      s.sprite.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
      const idle = this.heroAnim(s, 'IDLE');
      if (s.sprite.anims.currentAnim?.key !== idle) s.sprite.play(idle);
    });
  }

  /** Encadeia as animações; ao final volta ao IDLE. Nenhum dano, recurso, pontuação ou cooldown de gameplay. */
  private playSequence(slot: Slot, keys: string[], token: number, onDone?: () => void): void {
    const run = (i: number): void => {
      if (token !== this.previewToken) return;
      if (i >= keys.length) {
        slot.sprite.play(this.heroAnim(slot, 'IDLE'));
        this.previewState = 'idle';
        onDone?.();
        return;
      }
      slot.sprite.play(keys[i]);
      slot.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => run(i + 1));
    };
    run(0);
  }

  private previewAttack(): void {
    if (this.phase !== 'SELECT' || this.leaving) return;
    const slot = this.slots[this.selectedIndex];
    arcadeAudio.tryResume();
    arcadeAudio.play('previewAttack');
    this.resetPreview();
    const token = this.previewToken;
    this.previewState = 'attack';
    this.playSequence(slot, [this.heroAnim(slot, 'ATTACK_1'), this.heroAnim(slot, 'ATTACK_2'), this.heroAnim(slot, 'ATTACK_3')], token);
    this.time.delayedCall(560, () => {
      if (token === this.previewToken && this.previewState === 'attack') arcadeAudio.play('previewAttack');
    });
  }

  private previewSpecial(): void {
    if (this.phase !== 'SELECT' || this.leaving) return;
    const slot = this.slots[this.selectedIndex];
    arcadeAudio.tryResume();
    arcadeAudio.play('previewSpecial');
    this.resetPreview();
    const token = this.previewToken;
    this.previewState = 'special';
    this.playSequence(slot, [this.heroAnim(slot, 'SPECIAL')], token);
    this.spawnSpecialRing(slot);
  }

  /** Anel de energia puramente decorativo (cor do herói) durante a prévia do especial. */
  private spawnSpecialRing(slot: Slot): void {
    if (this.reducedMotion) return;
    const ring = this.add.graphics().setDepth(19);
    const state = { r: 0.35, a: 0.9 };
    const draw = (): void => {
      ring.clear();
      ring.lineStyle(5, slot.hero.accentColorHex, state.a);
      ring.strokeEllipse(slot.x, this.L.baselineY + 4, 260 * state.r * 1.9, 52 * state.r * 1.9);
      ring.lineStyle(2, 0xffffff, state.a * 0.7);
      ring.strokeEllipse(slot.x, this.L.baselineY + 4, 220 * state.r * 1.9, 44 * state.r * 1.9);
    };
    draw();
    this.tweens.add({
      targets: state,
      r: 1.15,
      a: 0,
      duration: 640,
      delay: 260,
      ease: 'Cubic.easeOut',
      onUpdate: draw,
      onComplete: () => ring.destroy()
    });
  }

  // ====================================================================== confirmação, contagem e entrada na fase

  private confirmHero(): void {
    if (this.phase !== 'SELECT' || this.leaving) return;
    this.phase = 'CONFIRMING';
    const slot = this.slots[this.selectedIndex];
    sessionState.setSelectedHero(slot.hero.id);
    arcadeAudio.tryResume();
    arcadeAudio.play('confirm');
    this.flashScreen(0xffe28a, 0.26, 150);
    this.resetPreview();

    // VICTORY do herói escolhido; demais heróis escurecem mais
    slot.sprite.play(this.heroAnim(slot, 'VICTORY'));
    this.slots.forEach((s) => {
      if (s !== slot) {
        s.sprite.setTint(0x5c6786);
        s.beam.setAlpha(0.05);
      }
    });

    this.attackRow.container.setVisible(false);
    this.specialRow.container.setVisible(false);
    this.attackRow.setInteractiveEnabled(false);
    this.specialRow.setInteractiveEnabled(false);
    this.confirmRow.container.setVisible(false);
    this.confirmRow.setInteractiveEnabled(false);
    this.cancelRow.container.setVisible(true);
    this.cancelRow.setInteractiveEnabled(true);

    this.bars.forEach((b) => {
      b.label.setVisible(false);
      b.value.setVisible(false);
    });
    this.barsGfx.setVisible(false);
    this.barsCaption.setVisible(false);
    this.countdownLabel.setText(`${slot.hero.name} PRONTO!  FASE 1 COMEÇA EM`).setVisible(true);
    this.updateHint(true);

    const token = ++this.countdownToken;
    this.runCountdown(token, CFG.COUNTDOWN_FROM);
  }

  private runCountdown(token: number, value: number): void {
    if (token !== this.countdownToken || this.phase !== 'CONFIRMING' || this.leaving) return;
    const step = this.reducedMotion ? CFG.COUNTDOWN_STEP_REDUCED_MS : CFG.COUNTDOWN_STEP_MS;
    if (value >= 1) {
      this.showCountdown(String(value));
      arcadeAudio.play('countTick');
      this.time.delayedCall(step, () => this.runCountdown(token, value - 1));
      return;
    }
    // GO!
    this.showCountdown('GO!');
    arcadeAudio.play('startGame');
    this.time.delayedCall(CFG.GO_HOLD_MS, () => {
      if (token !== this.countdownToken || this.phase !== 'CONFIRMING' || this.leaving) return;
      arcadeAudio.stopMusic();
      const pending = sessionState.getState().pendingStage;
      const next =
        pending === 6 ? SCENE_KEYS.STAGE_06 : pending === 5 ? SCENE_KEYS.STAGE_05 : pending === 4 ? SCENE_KEYS.STAGE_04 : pending === 3 ? SCENE_KEYS.STAGE_03 : pending === 2 ? SCENE_KEYS.STAGE_02 : SCENE_KEYS.STAGE_01;
      this.transitionTo(next, CFG.TRANSITION_FADE_MS);
    });
  }

  private showCountdown(text: string): void {
    this.countdownValue = text;
    this.countdownBig.setText(text).setVisible(true).setAlpha(1).setScale(1);
    this.countdownBig.setColor(text === 'GO!' ? '#86efac' : UI_COLORS.TEXT_GOLD);
    if (!this.reducedMotion) {
      this.tweens.killTweensOf(this.countdownBig);
      this.countdownBig.setScale(1.5).setAlpha(0.2);
      this.tweens.add({ targets: this.countdownBig, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
    }
  }

  private cancelConfirm(): void {
    if (this.phase !== 'CONFIRMING' || this.leaving) return;
    this.countdownToken++;
    this.phase = 'SELECT';
    this.countdownValue = null;
    arcadeAudio.play('back');
    this.tweens.killTweensOf(this.countdownBig);
    this.countdownBig.setVisible(false);
    this.countdownLabel.setVisible(false);
    this.bars.forEach((b) => {
      b.label.setVisible(true);
      b.value.setVisible(true);
    });
    this.barsGfx.setVisible(true);
    this.barsCaption.setVisible(true);
    this.attackRow.container.setVisible(true);
    this.specialRow.container.setVisible(true);
    this.attackRow.setInteractiveEnabled(true);
    this.specialRow.setInteractiveEnabled(true);
    this.confirmRow.container.setVisible(true);
    this.confirmRow.setInteractiveEnabled(true);
    this.cancelRow.container.setVisible(false);
    this.cancelRow.setInteractiveEnabled(false);
    this.resetPreview();
    this.applySelection(false);
    this.animateBars(true);
  }

  private backToMenu(): void {
    if (this.leaving) return;
    if (this.phase === 'CONFIRMING') {
      this.cancelConfirm();
      return;
    }
    arcadeAudio.play('back');
    this.transitionTo(SCENE_KEYS.MAIN_MENU, 240);
  }

  // ====================================================================== dicas contextuais

  private updateHint(force = false): void {
    let text: string;
    if (this.phase === 'CONFIRMING') {
      text = this.hintDevice === 'touch' ? 'TOQUE EM CANCELAR PARA ESCOLHER OUTRO HERÓI' : this.hintDevice === 'gamepad' ? 'B CANCELAR' : 'ESC CANCELAR';
    } else if (this.hintDevice === 'touch') {
      text = 'TOQUE NO HERÓI PARA ESCOLHER  ·  ◀ ▶ TROCAR  ·  PRÉVIAS E CONFIRMAR NO PAINEL';
    } else if (this.hintDevice === 'gamepad') {
      text = '◀ ▶ ESCOLHER  ·  X ATAQUE  ·  Y ESPECIAL  ·  A CONFIRMAR  ·  B VOLTAR';
    } else {
      text = '◀ ▶ ESCOLHER  ·  Z ATAQUE  ·  X ESPECIAL  ·  ENTER / ESPAÇO CONFIRMAR  ·  ESC VOLTAR';
    }
    if (force || text !== this.lastHint) {
      this.lastHint = text;
      this.hintText.setText(text);
    }
  }

  // ====================================================================== loop

  public update(): void {
    const snap = this.pollInput();

    // Direção: o texto embutido dos sprites nunca é espelhado (atlas __left quando virado à esquerda)
    for (const s of this.slots) applyTextSafeFacing(s.sprite, s.hero.atlasKey, s.facing);

    if (this.barsDirty) this.drawBars();
    this.updateHint();

    if (this.isInputLocked()) return;

    const cancel = snap.justPressed.has('CANCEL') || snap.justPressed.has('PAUSE');
    if (this.phase === 'CONFIRMING') {
      if (cancel) this.cancelConfirm();
      return;
    }

    if (cancel) {
      this.backToMenu();
    } else if (snap.justPressed.has('MOVE_LEFT')) {
      this.moveSelection(-1);
    } else if (snap.justPressed.has('MOVE_RIGHT')) {
      this.moveSelection(1);
    } else if (snap.justPressed.has('CONFIRM')) {
      this.confirmHero();
    } else if (snap.justPressed.has('ATTACK')) {
      this.previewAttack();
    } else if (snap.justPressed.has('SPECIAL')) {
      this.previewSpecial();
    }
  }

  // ====================================================================== diagnóstico (testes)

  public getDebugState(): Record<string, unknown> {
    const toRect = (o: { getBounds: () => Phaser.Geom.Rectangle }): { x: number; y: number; width: number; height: number } => {
      const b = o.getBounds();
      return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };
    };
    const hero = this.currentHero();
    return {
      scene: SCENE_KEYS.CHARACTER_SELECT,
      phase: this.phase,
      selectedIndex: this.selectedIndex,
      selectedHeroId: hero.id as HeroId,
      sessionHeroId: sessionState.getState().selectedHeroId,
      playerName: sessionState.getState().playerName,
      chipName: this.playerChipText.text,
      slotOrder: this.slots.map((s) => s.hero.id),
      slotX: this.slots.map((s) => s.x),
      heroAnims: this.slots.map((s) => s.sprite.anims.currentAnim?.key ?? null),
      heroFrames: this.slots.map((s) => s.sprite.frame.name),
      heroTextures: this.slots.map((s) => s.sprite.texture.key),
      heroFlipX: this.slots.map((s) => s.sprite.flipX),
      heroScales: this.slots.map((s) => Number(s.sprite.scaleX.toFixed(3))),
      heroTints: this.slots.map((s) => s.sprite.tintTopLeft),
      heroRects: this.slots.map((s) => toRect(s.sprite)),
      heroFeetY: this.slots.map((s) => s.sprite.y),
      heroAlpha: this.slots.map((s) => s.sprite.alpha),
      previewState: this.previewState,
      info: {
        name: this.infoTexts.name.text,
        title: this.infoTexts.title.text,
        specialName: this.infoTexts.specialName.text,
        specialDesc: this.infoTexts.specialDesc.text
      },
      bars: this.bars.map((b) => ({
        id: b.stat.id,
        label: b.label.text,
        valueText: b.value.text,
        value: b.stat.value,
        rosterMax: b.stat.rosterMax,
        ratio: Number(b.stat.ratio.toFixed(4)),
        fill: Number(b.fill.toFixed(4)),
        shown: Math.round(b.shown),
        source: b.stat.source
      })),
      countdown: this.countdownValue,
      countdownToken: this.countdownToken,
      buttons: {
        confirm: this.confirmRow.rect,
        cancel: this.cancelRow.rect,
        back: this.backRow.rect,
        attackRect: this.attackRow.rect,
        specialRect: this.specialRow.rect,
        confirmVisible: this.confirmRow.container.visible,
        cancelVisible: this.cancelRow.container.visible
      },
      arrowZones: this.arrowZones.map((z) => ({ x: z.x, y: z.y, w: z.width, h: z.height })),
      slotZones: this.slots.map((s) => ({ x: s.zone.x, y: s.zone.y, w: s.zone.width, h: s.zone.height })),
      panelRect: this.L.panel,
      hint: this.lastHint,
      entered: this.entered,
      leaving: this.leaving,
      reducedMotion: this.reducedMotion,
      hintDevice: this.hintDevice,
      activeTweens: this.tweens.getTweens().length,
      timerEvents: (this.time as unknown as { _active: unknown[]; _pendingInsertion: unknown[] })._active.length + (this.time as unknown as { _pendingInsertion: unknown[] })._pendingInsertion.length,
      sceneChildren: this.children.length,
      musicPlaying: arcadeAudio.isMusicPlaying()
    };
  }
}
