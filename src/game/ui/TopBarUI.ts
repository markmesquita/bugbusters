import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { isTouchPrimaryDevice } from '../mobile/MobileEnvironment';

export interface TopBarOptions {
  title: string;
  subtitle?: string;
  minimalHud?: boolean;
  heroAtlasKey?: string;
  heroName?: string;
  playerName?: string;
  specialName?: string;
  accentColorHex?: number;
  onPauseOrExit: () => void;
  onToggleInspect?: () => void;
  onToggleTouch?: () => void;
  /** R03-C4: HUD compacto para celulares em paisagem (agrupa/escala painéis; mesmas informações). */
  compact?: boolean;
  /** R03-C4: com controles de toque visíveis, o botão de pausa grande do overlay substitui os botões pequenos. */
  touchControlsVisible?: boolean;
}

/** Fatores do HUD compacto (lógico 1280x720; mantém todas as informações do HUD). */
export const COMPACT_HUD = {
  leftScale: 1.32,
  centerScale: 1.2,
  centerLeft: 520,
  bossCenterX: 1010,
  bossY: 46,
  goCenterX: 1120,
  goY: 126
} as const;

export interface GameplayHudSnapshot {
  hp: number;
  maxHp: number;
  score: number;
  comboCount: number;
  sprintRemainingSec: number;
  sprintClockFrozen: boolean;
  showGoArrow: boolean;
  goPromptText?: string;
  bossName?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossVisible?: boolean;
}

/**
 * Barra superior de interface:
 * - No modo menu/seleção (minimalHud: false), exibe cabeçalho institucional.
 * - No modo gameplay arcade (minimalHud: true), exibe:
 *   * Retrato do herói + Nome do jogador + Barra de HP real + Especial
 *   * Pontuação + Contador de Combo + Cronômetro funcional da Sprint
 *   * Indicador dinâmico "GO! ➔"
 *   * Barra de vida do Chefão (Capitão Timeout) na Zona 3
 *   * Botão sempre visível "⏸ Pausa / Menu"
 */
export class TopBarUI {
  private readonly container: Phaser.GameObjects.Container;

  // Referências dinâmicas do HUD de Gameplay
  private hpBarFill?: Phaser.GameObjects.Rectangle;
  private hpValueText?: Phaser.GameObjects.Text;
  private scoreText?: Phaser.GameObjects.Text;
  private comboText?: Phaser.GameObjects.Text;
  private timerText?: Phaser.GameObjects.Text;
  private goBannerContainer?: Phaser.GameObjects.Container;
  private goSubText?: Phaser.GameObjects.Text;
  private bossBarContainer?: Phaser.GameObjects.Container;
  private bossNameText?: Phaser.GameObjects.Text;
  private bossHpFill?: Phaser.GameObjects.Rectangle;
  private compact = false;
  private goBaseX = 1150;

  constructor(scene: Phaser.Scene, options: TopBarOptions) {
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(2000);

    if (options.minimalHud) {
      this.buildArcadeGameplayHud(scene, options);
      return;
    }

    const bg = scene.add.rectangle(
      GAME_RESOLUTION.WIDTH / 2,
      24,
      GAME_RESOLUTION.WIDTH,
      48,
      0x090d16,
      0.88
    );
    const border = scene.add.rectangle(
      GAME_RESOLUTION.WIDTH / 2,
      48,
      GAME_RESOLUTION.WIDTH,
      2,
      0x38bdf8,
      0.6
    );

    const titleText = scene.add.text(18, 14, options.title, {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#f8fafc',
      fontStyle: 'bold'
    });

    this.container.add([bg, border, titleText]);

    if (options.subtitle) {
      const subText = scene.add.text(titleText.width + 32, 16, options.subtitle, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#94a3b8'
      });
      this.container.add(subText);
    }

    let rightCursor = GAME_RESOLUTION.WIDTH - 14;

    const exitBtn = this.createActionButton(
      scene,
      rightCursor,
      24,
      '⏸ Menu / Sair (ESC)',
      0xdc2626,
      () => {
        if (scene.scale.isFullscreen) {
          scene.scale.stopFullscreen();
        }
        options.onPauseOrExit();
      }
    );
    rightCursor -= exitBtn.width + 10;

    const fsBtn = this.createActionButton(
      scene,
      rightCursor,
      24,
      '⛶ Tela Cheia',
      0x1e293b,
      () => {
        if (scene.scale.isFullscreen) {
          scene.scale.stopFullscreen();
        } else {
          scene.scale.startFullscreen();
        }
      }
    );
    rightCursor -= fsBtn.width + 10;

    if (options.onToggleInspect) {
      this.createActionButton(
        scene,
        rightCursor,
        24,
        '🔍 Inspetor (TAB)',
        0x0f766e,
        options.onToggleInspect
      );
    }
  }

  private buildArcadeGameplayHud(scene: Phaser.Scene, options: TopBarOptions): void {
    const accent = options.accentColorHex ?? 0xfacc15;
    this.compact = Boolean(options.compact);
    const leftGroup = scene.add.container(0, 0);
    const centerGroup = scene.add.container(0, 0);
    this.container.add([leftGroup, centerGroup]);

    // 1. Painel esquerdo do Herói (Retrato + Nome + HP Real + Especial)
    const hudPanel = scene.add
      .rectangle(206, 38, 384, 58, 0x090d16, 0.86)
      .setStrokeStyle(2, accent, 0.92);

    const portraitFrame = scene.add
      .rectangle(44, 38, 46, 46, 0x1e293b, 1)
      .setStrokeStyle(1.5, accent, 1);

    leftGroup.add([hudPanel, portraitFrame]);

    if (options.heroAtlasKey && scene.textures.exists(options.heroAtlasKey)) {
      const portraitSprite = scene.add
        .sprite(44, 62, options.heroAtlasKey, 'idle_01')
        .setOrigin(0.5, 1.0)
        .setScale(0.28);
      leftGroup.add(portraitSprite);
    }

    const nameText = scene.add.text(
      76,
      14,
      `${options.heroName ?? 'HERÓI'} • ${options.playerName ?? 'DEV-01'}`,
      {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#facc15',
        fontStyle: 'bold'
      }
    );

    const hpBarBg = scene.add
      .rectangle(178, 37, 204, 14, 0x1e293b, 1)
      .setStrokeStyle(1, 0x94a3b8, 0.85);

    this.hpBarFill = scene.add
      .rectangle(77, 37, 202, 12, 0x22c55e, 1)
      .setOrigin(0, 0.5);

    this.hpValueText = scene.add
      .text(178, 37, '100/100', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f8fafc',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const specialTag = scene.add.text(76, 48, `★ ${options.specialName ?? 'ESPECIAL'} [L/X]`, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#38bdf8',
      fontStyle: 'bold'
    });

    leftGroup.add([nameText, hpBarBg, this.hpBarFill, this.hpValueText, specialTag]);

    // 2. Painel central de Pontuação, Combo e Cronômetro da Sprint
    const centerPanel = scene.add
      .rectangle(575, 34, 315, 50, 0x090d16, 0.84)
      .setStrokeStyle(1.5, 0x38bdf8, 0.85);

    this.scoreText = scene.add.text(432, 15, 'PONTOS: 000000', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#f8fafc',
      fontStyle: 'bold'
    });

    this.comboText = scene.add.text(432, 34, 'COMBO: 0x', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#facc15',
      fontStyle: 'bold'
    });

    this.timerText = scene.add.text(598, 22, '⏱ 03:00', {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#38bdf8',
      fontStyle: 'bold'
    });

    centerGroup.add([centerPanel, this.scoreText, this.comboText, this.timerText]);

    if (this.compact) {
      leftGroup.setScale(COMPACT_HUD.leftScale);
      // painel central: borda esquerda em x=417 (576-315/2 ~ 417), topo em y=9
      centerGroup.setScale(COMPACT_HUD.centerScale);
      centerGroup.setPosition(
        COMPACT_HUD.centerLeft - 417 * COMPACT_HUD.centerScale,
        6 - 9 * COMPACT_HUD.centerScale
      );
    }

    // 3. Indicador dinâmico GO! ➔ (exibido quando a zona está liberada para avançar)
    this.goBaseX = this.compact ? COMPACT_HUD.goCenterX : 1150;
    this.goBannerContainer = scene.add
      .container(this.goBaseX, this.compact ? COMPACT_HUD.goY : 92)
      .setVisible(false);
    const goBg = scene.add
      .rectangle(0, 0, 196, 48, 0x15803d, 0.94)
      .setStrokeStyle(2.5, 0xfacc15, 1);
    const goMainTxt = scene.add
      .text(0, -7, 'GO! AVANCE ➔', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#fef08a',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    this.goSubText = scene.add
      .text(0, 12, 'Zona liberada', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    this.goBannerContainer.add([goBg, goMainTxt, this.goSubText]);
    this.container.add(this.goBannerContainer);

    scene.tweens.add({
      targets: this.goBannerContainer,
      x: this.goBaseX + 12,
      yoyo: true,
      repeat: -1,
      duration: 380
    });

    // 4. Barra de Vida do Chefão (Capitão Timeout)
    this.bossBarContainer = scene.add
      .container(this.compact ? COMPACT_HUD.bossCenterX : 895, this.compact ? COMPACT_HUD.bossY : 36)
      .setVisible(false);
    const bossBg = scene.add
      .rectangle(0, 0, 290, 52, 0x1e1b4b, 0.92)
      .setStrokeStyle(2, 0x22d3ee, 1);
    this.bossNameText = scene.add
      .text(0, -13, '⏳ CAPITÃO TIMEOUT', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#22d3ee',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    const bossHpBg = scene.add
      .rectangle(0, 9, 256, 13, 0x090d16, 1)
      .setStrokeStyle(1, 0x38bdf8, 0.9);
    this.bossHpFill = scene.add
      .rectangle(-127, 9, 254, 11, 0xf43f5e, 1)
      .setOrigin(0, 0.5);
    this.bossBarContainer.add([bossBg, this.bossNameText, bossHpBg, this.bossHpFill]);
    this.container.add(this.bossBarContainer);

    // 5. Botões discretos de Pausa / Sair e Touch / Tela Cheia no canto superior direito
    // (com controles de toque, o botão II grande do overlay assume a pausa; Tela Cheia fica em Opções)
    if (options.touchControlsVisible) {
      // Desktop com controles virtuais ligados manualmente: mantém o atalho 📱 para desligá-los.
      if (options.onToggleTouch && !isTouchPrimaryDevice()) {
        this.createActionButton(scene, GAME_RESOLUTION.WIDTH - 108, 26, '📱', 0x1e293b, options.onToggleTouch);
      }
      return;
    }
    let rightCursor = GAME_RESOLUTION.WIDTH - 14;
    const exitBtn = this.createActionButton(
      scene,
      rightCursor,
      26,
      '⏸ Pausa / Menu',
      0x991b1b,
      options.onPauseOrExit
    );
    rightCursor -= exitBtn.width + 8;

    if (options.onToggleTouch) {
      const touchBtn = this.createActionButton(
        scene,
        rightCursor,
        26,
        '📱',
        0x1e293b,
        options.onToggleTouch
      );
      rightCursor -= touchBtn.width + 8;
    }

    this.createActionButton(
      scene,
      rightCursor,
      26,
      '⛶',
      0x1e293b,
      () => {
        if (scene.scale.isFullscreen) {
          scene.scale.stopFullscreen();
        } else {
          scene.scale.startFullscreen();
        }
      }
    );
  }

  public updateGameplayMetrics(snap: GameplayHudSnapshot): void {
    if (this.hpBarFill && this.hpValueText) {
      const ratio = Phaser.Math.Clamp(snap.hp / Math.max(1, snap.maxHp), 0, 1);
      this.hpBarFill.width = Math.round(202 * ratio);
      const hpColor = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xfacc15 : 0xef4444;
      this.hpBarFill.setFillStyle(hpColor, 1);
      this.hpValueText.setText(`${snap.hp}/${snap.maxHp}`);
    }

    if (this.scoreText) {
      this.scoreText.setText(`PONTOS: ${snap.score.toString().padStart(6, '0')}`);
    }

    if (this.comboText) {
      this.comboText.setText(
        snap.comboCount > 1 ? `🔥 COMBO: ${snap.comboCount}x!` : `COMBO: ${snap.comboCount}x`
      );
      this.comboText.setColor(snap.comboCount > 1 ? '#facc15' : '#94a3b8');
    }

    if (this.timerText) {
      const totalSec = Math.max(0, Math.ceil(snap.sprintRemainingSec));
      const mm = Math.floor(totalSec / 60)
        .toString()
        .padStart(2, '0');
      const ss = (totalSec % 60).toString().padStart(2, '0');
      if (snap.sprintClockFrozen) {
        this.timerText.setText(`❄️ ${mm}:${ss} [CONGELADO]`).setColor('#22d3ee');
      } else {
        this.timerText.setText(`⏱ ${mm}:${ss}`).setColor(totalSec <= 30 ? '#ef4444' : '#38bdf8');
      }
    }

    if (this.goBannerContainer) {
      this.goBannerContainer.setVisible(snap.showGoArrow);
      if (snap.goPromptText && this.goSubText) {
        this.goSubText.setText(snap.goPromptText);
      }
    }

    if (this.bossBarContainer && this.bossHpFill && this.bossNameText) {
      const showBoss = Boolean(snap.bossVisible && snap.bossMaxHp && snap.bossMaxHp > 0);
      this.bossBarContainer.setVisible(showBoss);
      if (showBoss && snap.bossMaxHp) {
        const bRatio = Phaser.Math.Clamp((snap.bossHp ?? 0) / snap.bossMaxHp, 0, 1);
        this.bossHpFill.width = Math.round(254 * bRatio);
        this.bossNameText.setText(
          `⏳ ${snap.bossName ?? 'CAPITÃO TIMEOUT'} (${snap.bossHp ?? 0}/${snap.bossMaxHp})`
        );
      }
    }
  }

  private createActionButton(
    scene: Phaser.Scene,
    rightX: number,
    centerY: number,
    label: string,
    fillHex: number,
    onClick: () => void
  ): { width: number } {
    const txt = scene.add
      .text(0, 0, label, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#f8fafc',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const width = txt.width + 16;
    const height = 28;
    const centerX = rightX - width / 2;

    const rect = scene.add
      .rectangle(centerX, centerY, width, height, fillHex, 0.88)
      .setStrokeStyle(1, 0x94a3b8, 0.75)
      .setScrollFactor(0) // hit-test de filhos de container ignora o scrollFactor do container (R03-C4)
      .setInteractive({ useHandCursor: true });

    txt.setPosition(centerX, centerY);

    rect.on('pointerover', () => rect.setStrokeStyle(2, 0xfacc15, 1));
    rect.on('pointerout', () => rect.setStrokeStyle(1, 0x94a3b8, 0.75));
    rect.on('pointerdown', onClick);

    this.container.add([rect, txt]);
    return { width };
  }

  public destroy(): void {
    this.container.destroy(true);
  }
}
