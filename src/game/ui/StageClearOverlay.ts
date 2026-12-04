import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { UI_COLORS } from '../config/uiConfig';
import { paintArcadePlate } from './ArcadeOverlayPanel';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import { arcadeAudio } from '../systems/ArcadeAudio';
import { effectiveCanvasScale, isPortraitViewport } from '../mobile/MobileEnvironment';
import {
  CampaignStageNumber,
  describeStageClear,
  StageClearPlan
} from '../stages/campaignStageConfig';

const ARCADE_FONT = '"Courier New", Courier, monospace';
const PRESENT_MS = 1200;
const COUNTDOWN_MS = 10000;
const RESIDUAL_GUARD_MS = 400;
const DEPTH = 2600;

export interface StageClearPayload {
  stageNumber: CampaignStageNumber;
  score: number;
  defeatedEnemies: number;
  gameplayMs: number;
  heroId: HeroId;
}

export interface StageClearButtonCss {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageClearSnapshot {
  phase: 'present' | 'countdown';
  runMs: number;
  remainingMs: number;
  paused: boolean;
  consumed: boolean;
  stageNumber: CampaignStageNumber;
  stageTitle: string;
  bossName: string;
  score: number;
  defeatedEnemies: number;
  gameplayMs: number;
  nextStageNumber: number | null;
  nextStageTitle: string | null;
  finale: boolean;
  nextSceneKey: string | null;
  buttonCss: StageClearButtonCss;
  guardedConfirms: number;
}

interface ClearTransitionBag {
  count: number;
  sources: string[];
}

/**
 * Stage Clear compartilhado pelas seis fases.
 * A cena decide o destino. Este componente não abre cena inexistente.
 */
export class StageClearOverlay {
  private readonly plan: StageClearPlan;
  private readonly root: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly countText: Phaser.GameObjects.Text;
  private readonly holdText: Phaser.GameObjects.Text;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly button: Phaser.GameObjects.Rectangle;
  private readonly onResize: () => void;
  private readonly onShutdown: () => void;

  private runMs = 0;
  private remainingMs = COUNTDOWN_MS;
  private consumed = false;
  private destroyed = false;
  private paused = false;
  private phase: 'present' | 'countdown' = 'present';
  private guardedConfirms = 0;
  private buttonCss: StageClearButtonCss = { x: 0, y: 0, w: 0, h: 0 };
  private barX = 0;
  private barY = 0;
  private barW = 0;
  private laidScale = -1;
  private panel!: Phaser.GameObjects.Rectangle;
  private plate!: Phaser.GameObjects.Graphics;
  private rule!: Phaser.GameObjects.Rectangle;
  private hero!: Phaser.GameObjects.Sprite;
  private body!: Phaser.GameObjects.Text;
  private buttonLabel!: Phaser.GameObjects.Text;

  public constructor(
    private readonly scene: Phaser.Scene,
    private readonly payload: StageClearPayload,
    private readonly onContinue: () => void
  ) {
    this.plan = describeStageClear(payload.stageNumber);
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setScrollFactor(0);

    const dim = scene.add.rectangle(W / 2, H / 2, W, H, UI_COLORS.NAVY_DEEP, 0.78);
    this.panel = scene.add.rectangle(0, 0, 10, 10, UI_COLORS.NAVY, 0).setVisible(false);
    this.plate = scene.add.graphics();
    this.rule = scene.add.rectangle(0, 0, 10, 2, UI_COLORS.GOLD, 1);

    this.title = scene.add
      .text(0, 0, 'STAGE CLEAR', {
        fontFamily: ARCADE_FONT,
        fontStyle: 'bold',
        color: UI_COLORS.TEXT_GOLD,
        resolution: 2
      })
      .setOrigin(0.5);

    this.body = scene.add
      .text(0, 0, this.bodyCopy(), {
        fontFamily: ARCADE_FONT,
        color: UI_COLORS.TEXT_WHITE,
        align: 'left',
        resolution: 2
      })
      .setOrigin(0, 0);

    this.bar = scene.add.graphics();
    this.countText = scene.add
      .text(0, 0, '10', {
        fontFamily: ARCADE_FONT,
        fontStyle: 'bold',
        color: UI_COLORS.TEXT_GOLD,
        resolution: 2
      })
      .setOrigin(0.5);
    this.holdText = scene.add
      .text(0, 0, '', {
        fontFamily: ARCADE_FONT,
        fontStyle: 'bold',
        color: UI_COLORS.TEXT_BLUE,
        resolution: 2
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.button = scene.add
      .rectangle(0, 0, 10, 10, UI_COLORS.GOLD, 1)
      .setStrokeStyle(2, UI_COLORS.GOLD_SOFT, 1)
      .setInteractive({ useHandCursor: true });
    this.buttonLabel = scene.add
      .text(0, 0, 'CONTINUAR AGORA', {
        fontFamily: ARCADE_FONT,
        fontStyle: 'bold',
        color: '#0c1430',
        resolution: 2
      })
      .setOrigin(0.5);

    this.button.on('pointerdown', () => this.requestContinue('touch'));

    const profile = getHeroProfile(payload.heroId);
    this.hero = scene.add
      .sprite(0, 0, profile.atlasKey, 'victory_01')
      .setOrigin(0.5, 1);
    const victoryKey = `${payload.heroId}:victory`;
    const replay = () => {
      if (!this.destroyed && this.hero.active) this.hero.play(victoryKey);
    };
    this.hero.on(Phaser.Animations.Events.ANIMATION_COMPLETE, replay);
    if (scene.anims.exists(victoryKey)) this.hero.play(victoryKey);

    this.root.add([
      dim,
      this.panel,
      this.plate,
      this.rule,
      this.hero,
      this.title,
      this.body,
      this.bar,
      this.countText,
      this.holdText,
      this.button,
      this.buttonLabel
    ]);
    this.root.each((child: Phaser.GameObjects.GameObject) => {
      const node = child as unknown as { setScrollFactor?: (x: number, y?: number) => void };
      node.setScrollFactor?.(0);
    });

    this.onResize = () => this.layout();
    this.onShutdown = () => this.destroy();
    this.layout();
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown);
    arcadeAudio.play('victory');

    this.title.setScale(0.42);
    scene.tweens.add({
      targets: this.title,
      scaleX: 1,
      scaleY: 1,
      duration: 680,
      ease: 'Back.Out'
    });
  }

  public update(deltaMs: number, confirmJustPressed: boolean): void {
    if (this.consumed || this.destroyed) return;
    const scale = effectiveCanvasScale(this.scene);
    if (Math.abs(scale - this.laidScale) > 0.02) this.layout();
    this.paused = document.hidden || document.visibilityState === 'hidden' || isPortraitViewport();
    if (!this.paused) {
      this.runMs += Math.min(Math.max(deltaMs, 0), 100);
    }
    if (this.runMs < PRESENT_MS) {
      this.phase = 'present';
      this.remainingMs = COUNTDOWN_MS;
    } else {
      this.phase = 'countdown';
      this.remainingMs = Math.max(0, COUNTDOWN_MS - (this.runMs - PRESENT_MS));
      if (this.remainingMs <= 0 && !this.paused) {
        this.finish('auto');
        return;
      }
    }
    if (confirmJustPressed) {
      if (this.runMs < RESIDUAL_GUARD_MS) this.guardedConfirms += 1;
      else this.requestContinue('gamepad');
    }
    if (this.consumed || this.destroyed) return;
    this.publishButtonCss();
    this.paintBar();
    this.countText.setText(String(Math.ceil(this.remainingMs / 1000)));
    this.holdText.setVisible(this.paused);
  }

  /** Enter, toque ou confirmação. Ignora o comando que ainda vinha da fase. */
  public requestContinue(source = 'input'): void {
    if (this.consumed || this.destroyed) return;
    if (this.runMs < RESIDUAL_GUARD_MS) return;
    this.finish(source);
  }

  public snapshot(): StageClearSnapshot {
    return {
      phase: this.phase,
      runMs: this.runMs,
      remainingMs: this.remainingMs,
      paused: this.paused,
      consumed: this.consumed,
      stageNumber: this.plan.stageNumber,
      stageTitle: this.plan.stageTitle,
      bossName: this.plan.bossName,
      score: this.payload.score,
      defeatedEnemies: this.payload.defeatedEnemies,
      gameplayMs: this.payload.gameplayMs,
      nextStageNumber: this.plan.next?.stageNumber ?? null,
      nextStageTitle: this.plan.next?.title ?? null,
      finale: this.plan.finale,
      nextSceneKey: this.plan.next?.sceneKey ?? null,
      buttonCss: { ...this.buttonCss },
      guardedConfirms: this.guardedConfirms
    };
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown);
    this.scene.tweens.killTweensOf(this.title);
    this.root.destroy(true);
  }

  private finish(source: string): void {
    if (this.consumed || this.destroyed) return;
    this.consumed = true;
    const bag = globalThis as { __BUGBUSTERS_CLEAR__?: ClearTransitionBag };
    const current = bag.__BUGBUSTERS_CLEAR__ ?? { count: 0, sources: [] };
    current.count += 1;
    current.sources.push(`${this.plan.stageNumber}:${source}`);
    bag.__BUGBUSTERS_CLEAR__ = current;
    this.button.disableInteractive();
    this.onContinue();
  }

  private bodyCopy(): string {
    const nextLine = this.plan.finale || !this.plan.next
      ? 'CAMPANHA CONCLUÍDA'
      : `PRÓXIMA  ${this.plan.next.stageNumber}  ${this.plan.next.title}`;
    return [
      `FASE ${this.plan.stageNumber}`,
      this.plan.stageTitle,
      '',
      `CHEFÃO     ${this.plan.bossName}`,
      `PONTOS     ${this.payload.score}`,
      `INIMIGOS   ${this.payload.defeatedEnemies}`,
      `TEMPO      ${formatPlayTime(this.payload.gameplayMs)}`,
      '',
      nextLine
    ].join('\n');
  }

  private layout(): void {
    const H = GAME_RESOLUTION.HEIGHT;
    const scale = Math.max(0.01, effectiveCanvasScale(this.scene));
    this.laidScale = scale;
    const compact = scale < 0.85;
    const profile = getHeroProfile(this.payload.heroId);
    const titlePx = Math.min(68, compact ? Math.ceil(30 / scale) : 58);
    const bodyPx = Math.min(28, compact ? Math.ceil(15 / scale) : 20);
    const countPx = Math.min(64, compact ? Math.ceil(26 / scale) : 42);
    const buttonPx = Math.min(28, compact ? Math.ceil(16 / scale) : 20);
    const bh = Math.max(56, Math.ceil(48 / scale));
    const panelW = compact ? 860 : 760;
    const panelH = compact ? 620 : 560;
    const panelX = compact ? 760 : 820;
    const panelY = H / 2 + (compact ? 8 : 0);

    this.panel.setPosition(panelX, panelY).setSize(panelW, panelH);
    paintArcadePlate(this.plate, panelX - panelW / 2, panelY - panelH / 2, panelW, panelH);
    this.rule.setPosition(panelX, panelY - panelH / 2 + (compact ? 92 : 108)).setSize(panelW - 64, 2);

    this.hero.setPosition(compact ? 150 : 230, compact ? 500 : 560);
    this.hero.setScale(profile.baseScale * (compact ? 0.7 : 1.12));

    this.title.setPosition(panelX, panelY - panelH / 2 + (compact ? 52 : 62));
    this.title.setFontSize(titlePx);
    this.title.setScale(1);

    this.body.setPosition(panelX - panelW / 2 + 36, panelY - panelH / 2 + (compact ? 112 : 128));
    this.body.setFontSize(bodyPx);
    this.body.setWordWrapWidth(panelW - 150);
    this.body.setLineSpacing(compact ? 4 : 6);

    const buttonY = panelY + panelH / 2 - bh / 2 - 28;
    const buttonW = Math.min(panelW - 80, compact ? 520 : 420);
    this.button.setPosition(panelX, buttonY).setSize(buttonW, bh);
    this.buttonLabel.setPosition(panelX, buttonY).setFontSize(buttonPx);

    this.barX = panelX - buttonW / 2;
    this.barY = buttonY - bh / 2 - 22;
    this.barW = buttonW;
    this.countText.setPosition(panelX + buttonW / 2 + (compact ? 48 : 58), buttonY).setFontSize(countPx);
    this.holdText.setPosition(panelX, this.barY - 18).setFontSize(Math.max(14, bodyPx - 2)).setText('PAUSADO');
    this.paintBar();
    this.publishButtonCss();
  }

  private paintBar(): void {
    const fraction = this.phase === 'present' ? 1 : this.remainingMs / COUNTDOWN_MS;
    this.bar.clear();
    this.bar.fillStyle(UI_COLORS.BLUE_INSTITUTIONAL, 0.45);
    this.bar.fillRect(this.barX, this.barY, this.barW, 8);
    this.bar.fillStyle(UI_COLORS.GOLD, 1);
    this.bar.fillRect(this.barX, this.barY, Math.max(0, this.barW * fraction), 8);
  }

  private publishButtonCss(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const sx = this.scene.scale.displaySize.width / GAME_RESOLUTION.WIDTH;
    const sy = this.scene.scale.displaySize.height / GAME_RESOLUTION.HEIGHT;
    const w = this.button.width * sx;
    const h = this.button.height * sy;
    this.buttonCss = {
      x: canvas.left + this.button.x * sx - w / 2,
      y: canvas.top + this.button.y * sy - h / 2,
      w,
      h
    };
  }
}

function formatPlayTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
