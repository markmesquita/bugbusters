import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import {
  HeroAnimationState,
  HERO_ANIMATION_REGISTRY
} from '../animations/HeroAnimationRegistry';
import { HERO_FOOT_BOX, HeroEntity } from '../entities/HeroEntity';
import { EnemyEntity, Stage01EnemyKind } from '../entities/EnemyEntity';
import { CapitaoTimeoutBossEntity } from '../entities/CapitaoTimeoutBossEntity';
import { ProjectileConfig, ProjectileEntity } from '../entities/ProjectileEntity';
import { CollectibleEntity } from '../entities/CollectibleEntity';
import { CollectibleItemType } from '../entities/StagePropEntity';
import { InputAdapter } from '../input/InputAdapter';
import { NpcSupportSystem } from '../systems/NpcSupportSystem';
import { sessionState } from '../systems/SessionStateSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { TopBarUI } from '../ui/TopBarUI';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';

const INSPECTABLE_STATES: readonly HeroAnimationState[] = [
  'IDLE',
  'WALK',
  'RUN',
  'ATTACK_1',
  'ATTACK_2',
  'ATTACK_3',
  'SPECIAL',
  'JUMP',
  'HURT',
  'KNOCKDOWN',
  'VICTORY'
];

/**
 * Máquina de estados de progressão da Fase 1 (Seção 18 — 15 estados).
 */
export type Stage01ProgressionState =
  | 'STAGE_START'
  | 'ZONE1_EXPLORE'
  | 'ZONE1_COMBAT'
  | 'ZONE1_CLEARED'
  | 'ZONE2_ENTRY'
  | 'ZONE2_JOAO_EVENT'
  | 'ZONE2_COMBAT'
  | 'ZONE2_RENATA_SUPPORT'
  | 'ZONE3_UNLOCKED'
  | 'ZONE3_ARENA_ENTRY'
  | 'BOSS_INTRO'
  | 'BOSS_FIGHT'
  | 'BOSS_DEFEATED'
  | 'STAGE_VICTORY'
  | 'STAGE_COMPLETED';

export class Stage01Scene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private virtualPad!: VirtualPadOverlay;
  private mapSystem!: StageMapSystem;
  private npcSupport!: NpcSupportSystem;
  private hero!: HeroEntity;

  // Entidades ativas da Fase 1
  private enemies: EnemyEntity[] = [];
  private boss: CapitaoTimeoutBossEntity | null = null;
  private projectiles: ProjectileEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private enemySpawnCounter = 0;

  // Estado de progressão e métricas arcade
  public progressionState: Stage01ProgressionState = 'STAGE_START';
  private triggeredEvents = new Set<string>();
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private sprintRemainingSec = 180; // 3 minutos previstos no GDD
  private sprintFreezeRemainingMs = 0;

  // Limites dinâmicos de câmera horizontal
  private camMinX = 0;
  private camMaxX = 1800;

  // Banners de eventos e overlays de Pausa / Vitória / Game Over
  private eventBannerContainer!: Phaser.GameObjects.Container;
  private eventBannerTitle!: Phaser.GameObjects.Text;
  private eventBannerSub!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private pauseOpen = false;
  private victoryOpen = false;
  private gameOverOpen = false;

  // Modo Debug explícito (desativado por padrão)
  private debugOverlayEnabled = false;
  private debugHudContainer!: Phaser.GameObjects.Container;
  private debugTelemetryText!: Phaser.GameObjects.Text;

  // Inspetor Técnico de Atlas/Frames (desativado por padrão)
  private inspectorContainer!: Phaser.GameObjects.Container;
  private inspectorOpen = false;
  private inspectorHeroId: HeroId = 'roberio';
  private inspectorStateIdx = 0;
  private inspectorFrameStepMode = false;
  private inspectorFrameIdx = 0;

  private inspectorSprite!: Phaser.GameObjects.Sprite;
  private inspectorGizmoGraphics!: Phaser.GameObjects.Graphics;
  private inspectorInfoText!: Phaser.GameObjects.Text;
  private inspectorMissingText!: Phaser.GameObjects.Text;
  private inspectorFrameStripTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super({ key: SCENE_KEYS.STAGE_01 });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    this.debugOverlayEnabled = false;
    this.inspectorOpen = false;
    this.pauseOpen = false;
    this.victoryOpen = false;
    this.gameOverOpen = false;

    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.collectibles = [];
    this.enemySpawnCounter = 0;
    this.triggeredEvents.clear();

    this.progressionState = 'STAGE_START';
    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboResetTimerMs = 0;
    this.defeatedEnemiesCount = 0;
    this.sprintRemainingSec = 180;
    this.sprintFreezeRemainingMs = 0;

    const H = GAME_RESOLUTION.HEIGHT;

    // 1. Constrói o cenário modular a partir do sistema de mapas JSON + Atlas RGBA
    this.mapSystem = new StageMapSystem(this, 'stage01_map', 'stage01_props_atlas');
    this.mapSystem.onPropDroppedItem = (itemType, x, groundY) => {
      this.spawnCollectible(itemType, x, groundY);
      this.addComboAndScore(40);
    };

    this.npcSupport = new NpcSupportSystem(this);

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.setArenaBounds(0, 1820); // Bloqueado na Zona 1 até concluir os confrontos obrigatórios

    // Configura estado inicial dos portões dinâmicos
    this.mapSystem.setGateOpen('gate_zone1_barrier', false);
    this.mapSystem.setGateOpen('gate_zone2_boom', false);
    this.mapSystem.setGateOpen('gate_zone3_arena', true); // Aberto para permitir entrada na arena
    this.mapSystem.setGateOpen('gate_stage01_exit', false);

    this.cameras.main.setBackgroundColor('#090d16');
    this.cameras.main.setBounds(0, 0, worldW, H);

    // 2. Instancia o Herói selecionado com colisão baseada nos pés e debug desativado
    const state = sessionState.getState();
    this.inspectorHeroId = state.selectedHeroId;
    const heroProfile = getHeroProfile(state.selectedHeroId);
    const spawn = this.mapSystem.mapData.playerSpawn;

    this.hero = new HeroEntity(
      this,
      heroProfile,
      spawn.x,
      spawn.y,
      state.playerName
    );
    this.hero.setDebugEnabled(false);

    // Itens iniciais estrategicamente posicionados no cenário
    this.spawnCollectible('MOEDA_ALADA', 520, 560);
    this.spawnCollectible('MOEDA_ALADA', 1240, 615);
    this.spawnCollectible('MOEDA_ALADA', 2240, 535);
    this.spawnCollectible('CAFE_EXPRESSO', 3880, 585);

    this.updateHorizontalCamera(true);

    // 3. HUD Arcade completo
    this.rebuildTopHud();
    this.createEventBanner();
    this.createModalOverlayContainer();

    this.virtualPad = new VirtualPadOverlay(
      this,
      this.inputAdapter.touchSource,
      state.touchControlsVisible
    );

    // 4. Camadas de Depuração (F3 = Colisões/Área Caminhável | TAB = Inspetor de Frames) — ocultas por padrão
    this.createExplicitDebugHud();
    this.createHeroTechnicalInspector();

    this.input.keyboard?.on('keydown-F3', () => {
      this.toggleWorldDebugMode();
    });

    // Atalhos de troca de herói (1/2/3) e reinício rápido (R)
    this.input.keyboard?.on('keydown-ONE', () => this.switchHeroInPlace('roberio'));
    this.input.keyboard?.on('keydown-TWO', () => this.switchHeroInPlace('carlos'));
    this.input.keyboard?.on('keydown-THREE', () => this.switchHeroInPlace('mark'));
    this.input.keyboard?.on('keydown-R', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) {
        this.restartStageCleanly();
      }
    });
    this.input.keyboard?.on('keydown-C', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) {
        this.scene.start(SCENE_KEYS.CHARACTER_SELECT);
      }
    });
    this.input.keyboard?.on('keydown-M', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) {
        this.scene.start(SCENE_KEYS.MAIN_MENU);
      }
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.victoryOpen || this.gameOverOpen) {
        this.restartStageCleanly();
      } else if (this.pauseOpen) {
        this.togglePauseModal(false);
      } else if (this.progressionState === 'STAGE_VICTORY') {
        this.completeStage01();
      }
    });

    // Inicia máquina de progressão
    this.advanceProgressionTo('ZONE1_EXPLORE');
    this.showEventBanner(
      'FASE 1: A RUA DO ESCRITÓRIO',
      'Avance pelo calçadão da PLAC e contenha os bugs que escapam dos bueiros de fibra óptica!',
      3400
    );

    // Expõe API de telemetria para inspeção automatizada e auditoria
    this.exposeStageHook();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputAdapter.destroy();
      this.topBar.destroy();
      this.virtualPad.destroy();
      this.mapSystem.destroy();
      this.npcSupport.destroy();
      this.hero.destroy();
      this.enemies.forEach((e) => e.destroy());
      this.boss?.destroy();
      this.projectiles.forEach((p) => p.destroy());
      this.collectibles.forEach((c) => c.destroy());
    });
  }

  private setArenaBounds(minX: number, maxX: number): void {
    this.camMinX = minX;
    this.camMaxX = maxX;
    this.mapSystem.setActiveHorizontalBounds(minX, maxX);
  }

  private exposeStageHook(): void {
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_STAGE01__ = {
      getState: () => ({
        progressionState: this.progressionState,
        heroId: this.hero.profile.id,
        heroName: this.hero.profile.name,
        heroState: this.hero.currentState,
        heroFrame: this.hero.getCurrentFrameName(),
        heroX: Math.round(this.hero.groundX),
        heroY: Math.round(this.hero.groundY),
        heroZ: Math.round(this.hero.jumpHeightZ),
        hp: this.hero.hp,
        maxHp: this.hero.maxHp,
        score: this.score,
        comboCount: this.comboCount,
        maxCombo: this.maxCombo,
        sprintRemainingSec: Number(this.sprintRemainingSec.toFixed(1)),
        sprintClockFrozen: this.sprintFreezeRemainingMs > 0,
        activeEnemies: this.enemies.filter((e) => !e.isDead).length,
        defeatedEnemiesCount: this.defeatedEnemiesCount,
        bossHp: this.boss?.hp ?? null,
        bossState: this.boss?.state ?? null,
        bossDefeated: this.boss?.isDefeated ?? false,
        camScrollX: this.cameras.main.scrollX,
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1_barrier'),
          zone2: this.mapSystem.isGateOpen('gate_zone2_boom'),
          zone3Arena: this.mapSystem.isGateOpen('gate_zone3_arena'),
          exit: this.mapSystem.isGateOpen('gate_stage01_exit')
        },
        pauseOpen: this.pauseOpen,
        victoryOpen: this.victoryOpen,
        gameOverOpen: this.gameOverOpen
      }),
      switchHero: (id: HeroId) => this.switchHeroInPlace(id),
      teleportHero: (x: number, y: number) => {
        const clamped = this.mapSystem.resolveHeroMovement(
          this.hero.groundX,
          this.hero.groundY,
          x,
          y,
          HERO_FOOT_BOX.WIDTH,
          HERO_FOOT_BOX.HEIGHT,
          0
        );
        this.hero.groundX = clamped.x;
        this.hero.groundY = clamped.y;
        this.hero.syncTransforms();
        this.updateHorizontalCamera(true);
      },
      setHeroPositionRaw: (x: number, y: number) => {
        this.hero.groundX = x;
        this.hero.groundY = y;
        this.hero.syncTransforms();
        this.updateHorizontalCamera(true);
      },
      damageAllEnemies: (dmg: number) => {
        for (const enemy of this.enemies) {
          if (!enemy.isDead) {
            enemy.applyDamage(dmg, 40, false);
            if (enemy.isDead) {
              this.defeatedEnemiesCount += 1;
              this.addComboAndScore(enemy.profile.scoreValue);
            }
          }
        }
      },
      damageBoss: (dmg: number) => {
        if (this.boss && !this.boss.isDefeated) {
          this.boss.applyDamage(dmg, 30);
          this.addComboAndScore(60);
        }
      },
      forceBossTimeFreeze: () => {
        this.handleBossTimeFreeze();
      },
      triggerLucianoRdm: () => {
        this.triggerLucianoRdmSupport();
      },
      triggerGameOverTest: (reason = 'Simulação de auditoria PO') => {
        this.triggerGameOver(reason);
      },
      restartStage: () => this.restartStageCleanly()
    };
  }

  private rebuildTopHud(): void {
    if (this.topBar) {
      this.topBar.destroy();
    }
    const state = sessionState.getState();
    this.topBar = new TopBarUI(this, {
      title: this.mapSystem.mapData.title,
      minimalHud: true,
      heroAtlasKey: this.hero.profile.atlasKey,
      heroName: this.hero.profile.name,
      playerName: state.playerName,
      specialName: this.hero.profile.specialMoveName,
      accentColorHex: this.hero.profile.accentColorHex,
      onPauseOrExit: () => this.togglePauseModal(!this.pauseOpen),
      onToggleTouch: () => {
        const next = sessionState.toggleTouchControls();
        this.virtualPad.setVisible(next);
      }
    });
  }

  private createEventBanner(): void {
    const W = GAME_RESOLUTION.WIDTH;
    this.eventBannerContainer = this.add
      .container(W / 2, 118)
      .setScrollFactor(0)
      .setDepth(1950)
      .setVisible(false);

    const bg = this.add
      .rectangle(0, 0, 740, 56, 0x090d16, 0.92)
      .setStrokeStyle(2, 0xfacc15, 0.95);

    this.eventBannerTitle = this.add
      .text(0, -10, '', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#facc15',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.eventBannerSub = this.add
      .text(0, 11, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#f8fafc'
      })
      .setOrigin(0.5);

    this.eventBannerContainer.add([bg, this.eventBannerTitle, this.eventBannerSub]);
  }

  private showEventBanner(title: string, subtitle: string, durationMs = 3000): void {
    this.eventBannerTitle.setText(title);
    this.eventBannerSub.setText(subtitle);
    this.eventBannerContainer.setVisible(true);
    this.eventBannerContainer.setAlpha(1);

    this.time.delayedCall(durationMs, () => {
      if (this.eventBannerContainer && this.eventBannerContainer.active) {
        this.eventBannerContainer.setVisible(false);
      }
    });
  }

  private createModalOverlayContainer(): void {
    this.overlayContainer = this.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(2200)
      .setVisible(false);
  }

  private togglePauseModal(open: boolean): void {
    if (this.victoryOpen || this.gameOverOpen) return;
    this.pauseOpen = open;
    if (!open) {
      this.overlayContainer.removeAll(true);
      this.overlayContainer.setVisible(false);
      return;
    }

    this.renderModalOverlay(
      '⏸ JOGO PAUSADO',
      '#38bdf8',
      [
        `Herói em Campo: ${this.hero.profile.name} (${this.hero.profile.title})`,
        `Zona Atual: ${this.mapSystem.getZoneAtX(this.hero.groundX).name}`,
        `Pontuação: ${this.score} pts | Combo Máx: ${this.maxCombo}x | Inimigos Contidos: ${this.defeatedEnemiesCount}`
      ],
      [
        { label: '▶ CONTINUAR MISSÃO (ESC / ENTER)', color: 0x16a34a, action: () => this.togglePauseModal(false) },
        { label: '↻ REINICIAR FASE 1 (R)', color: 0x0284c7, action: () => this.restartStageCleanly() },
        { label: '⇄ TROCAR DE HERÓI (C)', color: 0xca8a04, action: () => this.scene.start(SCENE_KEYS.CHARACTER_SELECT) },
        { label: '⌂ MENU PRINCIPAL (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]
    );
  }

  private completeStage01(): void {
    if (this.victoryOpen) return;
    this.progressionState = 'STAGE_COMPLETED';
    this.victoryOpen = true;
    const timeBonus = Math.round(this.sprintRemainingSec) * 10;
    this.score += timeBonus;

    this.renderModalOverlay(
      '🏆 FASE 1 CONCLUÍDA — SPRINT SALVA!',
      '#facc15',
      [
        `O Capitão Timeout foi derrotado na Portaria Principal da PLAC!`,
        `Herói: ${this.hero.profile.name} | HP Final: ${this.hero.hp}/${this.hero.maxHp}`,
        `Inimigos Contidos: ${this.defeatedEnemiesCount} | Combo Máximo: ${this.maxCombo}x`,
        `Tempo Restante da Sprint: ${Math.ceil(this.sprintRemainingSec)}s (+${timeBonus} pts de bônus)`,
        `PONTUAÇÃO FINAL DA FASE 1: ${this.score} PONTOS`
      ],
      [
        { label: '↻ JOGAR FASE 1 NOVAMENTE (ENTER / R)', color: 0x16a34a, action: () => this.restartStageCleanly() },
        { label: '⇄ SELECIONAR OUTRO HERÓI (C)', color: 0x0284c7, action: () => this.scene.start(SCENE_KEYS.CHARACTER_SELECT) },
        { label: '⌂ VOLTAR AO MENU PRINCIPAL (M)', color: 0x475569, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]
    );
  }

  private triggerGameOver(reason: string): void {
    if (this.gameOverOpen || this.victoryOpen) return;
    this.gameOverOpen = true;

    this.renderModalOverlay(
      '💥 GAME OVER — A SPRINT CAIU EM PRODUÇÃO!',
      '#ef4444',
      [
        `Motivo: ${reason}`,
        `Herói: ${this.hero.profile.name} | Zona: ${this.mapSystem.getZoneAtX(this.hero.groundX).name}`,
        `Pontuação Acumulada: ${this.score} pts | Inimigos Contidos: ${this.defeatedEnemiesCount}`
      ],
      [
        { label: '↻ TENTAR NOVAMENTE — FASE 1 (ENTER / R)', color: 0x16a34a, action: () => this.restartStageCleanly() },
        { label: '⇄ TROCAR DE HERÓI (C)', color: 0x0284c7, action: () => this.scene.start(SCENE_KEYS.CHARACTER_SELECT) },
        { label: '⌂ MENU PRINCIPAL (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]
    );
  }

  private renderModalOverlay(
    header: string,
    headerColor: string,
    lines: string[],
    buttons: Array<{ label: string; color: number; action: () => void }>
  ): void {
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;

    this.overlayContainer.removeAll(true);
    this.overlayContainer.setVisible(true);

    const backdrop = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.85).setInteractive();
    const card = this.add
      .rectangle(W / 2, H / 2, 740, 440, 0x0f172a, 0.97)
      .setStrokeStyle(3, 0xfacc15, 1);

    const titleTxt = this.add
      .text(W / 2, H / 2 - 165, header, {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: headerColor,
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const bodyTxt = this.add
      .text(W / 2, H / 2 - 75, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#f8fafc',
        align: 'center',
        lineSpacing: 8
      })
      .setOrigin(0.5);

    this.overlayContainer.add([backdrop, card, titleTxt, bodyTxt]);

    buttons.forEach((btn, idx) => {
      const by = H / 2 + 40 + idx * 46;
      const bRect = this.add
        .rectangle(W / 2, by, 440, 36, btn.color, 0.94)
        .setStrokeStyle(1.5, 0xf8fafc, 0.85)
        .setInteractive({ useHandCursor: true });
      const bTxt = this.add
        .text(W / 2, by, btn.label, {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#ffffff',
          fontStyle: 'bold'
        })
        .setOrigin(0.5);

      bRect.on('pointerover', () => bRect.setStrokeStyle(2.5, 0xfacc15, 1));
      bRect.on('pointerout', () => bRect.setStrokeStyle(1.5, 0xf8fafc, 0.85));
      bRect.on('pointerdown', btn.action);

      this.overlayContainer.add([bRect, bTxt]);
    });
  }

  private restartStageCleanly(): void {
    this.scene.restart();
  }

  // ---------------------------------------------------------------------------
  // Spawners de Inimigos, Projéteis, Itens e Eventos
  // ---------------------------------------------------------------------------

  private spawnEnemyFromManhole(kind: Stage01EnemyKind, x: number, y: number): EnemyEntity {
    this.enemySpawnCounter += 1;
    const id = `enemy_${kind.toLowerCase()}_${this.enemySpawnCounter}`;
    const enemy = new EnemyEntity(
      this,
      id,
      kind,
      x,
      y,
      this.enemySpawnCounter,
      true
    );
    enemy.setDebugEnabled(this.debugOverlayEnabled);
    enemy.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnProjectile(cfg: ProjectileConfig): void {
    const proj = new ProjectileEntity(this, cfg);
    this.projectiles.push(proj);
  }

  private spawnCollectible(itemType: CollectibleItemType, x: number, y: number): void {
    const item = new CollectibleEntity(this, itemType, x, y);
    this.collectibles.push(item);
  }

  private handleBossTimeFreeze(): void {
    this.sprintFreezeRemainingMs = 4000;
    this.hero.applyTimeFreezeSlow(4000);
    this.cameras.main.flash(260, 34, 211, 238, true);
    this.showEventBanner(
      '❄️ PODER TEMPORAL: AMPULHETA DO TIMEOUT!',
      'O relógio da Sprint foi CONGELADO e sua velocidade caiu por 4s! Contra-ataque quando ele cansar!',
      3400
    );
  }

  private triggerLucianoRdmSupport(): void {
    this.showEventBanner(
      '🚓 RDM AUTORIZADA! LUCIANO (PO) EM CAMPO!',
      'O Carro Blindado da PLAC está varrendo a pista e atropelando os bugs!',
      3400
    );
    this.npcSupport.triggerLucianoRdmArmoredStrike(
      this.cameras.main.scrollX,
      this.hero.groundY,
      this.enemies
    );
  }

  // ---------------------------------------------------------------------------
  // Máquina de Estados de Progressão da Fase 1 (Seção 18)
  // ---------------------------------------------------------------------------

  private advanceProgressionTo(next: Stage01ProgressionState): void {
    this.progressionState = next;
  }

  private updateProgressionStateMachine(): void {
    const hx = this.hero.groundX;
    const aliveEnemies = this.enemies.filter((e) => !e.isDead).length;

    // 1. Exploração da Zona 1 -> Confronto 1 (Bueiros de fibra óptica da Cafeteria)
    if (
      this.progressionState === 'ZONE1_EXPLORE' &&
      hx >= 420 &&
      !this.triggeredEvents.has('z1_wave1')
    ) {
      this.triggeredEvents.add('z1_wave1');
      this.advanceProgressionTo('ZONE1_COMBAT');
      this.setArenaBounds(80, 1480);

      this.spawnEnemyFromManhole('SYNTAX_BUG', 720, 560);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 860, 625);
      this.spawnEnemyFromManhole('HTTP_400', 960, 580);

      this.showEventBanner(
        '⚠️ SURTO NO BUEIRO DE FIBRA ÓPTICA!',
        'Bugs de Sintaxe e Erros 400 emergiram no calçadão! Derrote todos para avançar!',
        3000
      );
    }

    // 2. Segunda onda da Zona 1 (Calçadão leste + Hidrante)
    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1_wave1') &&
      !this.triggeredEvents.has('z1_wave2') &&
      (aliveEnemies === 0 || hx >= 1060)
    ) {
      this.triggeredEvents.add('z1_wave2');
      this.setArenaBounds(420, 1820);

      this.spawnEnemyFromManhole('SYNTAX_BUG', 1320, 550);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 1460, 635);
      this.spawnEnemyFromManhole('HTTP_400', 1580, 565);
      this.spawnEnemyFromManhole('HTTP_400', 1660, 620);

      this.showEventBanner(
        '⚠️ REFORÇOS NO CALÇADÃO LESTE!',
        'Dica: Quebre o hidrante vermelho para lançar um gêiser de água contra os inimigos!',
        3000
      );
    }

    // 3. Liberação da Zona 1 -> Abre Barreira para o Estacionamento (Zona 2)
    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1_wave2') &&
      aliveEnemies === 0
    ) {
      this.advanceProgressionTo('ZONE1_CLEARED');
      this.mapSystem.setGateOpen('gate_zone1_barrier', true);
      this.setArenaBounds(0, 3680);
      this.showEventBanner(
        '✅ ZONA 1 LIBERADA!',
        'A barreira do Estacionamento foi aberta! Siga a seta GO! ➔',
        2800
      );
    }

    // 4. Entrada na Zona 2 (Estacionamento)
    if (this.progressionState === 'ZONE1_CLEARED' && hx >= 1850) {
      this.advanceProgressionTo('ZONE2_ENTRY');
      this.showEventBanner(
        'ZONA 2: ESTACIONAMENTO & SERVIÇOS',
        'Contorne os veículos estacionados pelas faixas superior e inferior da pista!',
        2800
      );
    }

    // 5. Evento Obrigatório de João (Client) + Mudança de Escopo
    if (
      (this.progressionState === 'ZONE2_ENTRY' || this.progressionState === 'ZONE1_CLEARED') &&
      hx >= 2080 &&
      !this.triggeredEvents.has('z2_joao_event')
    ) {
      this.triggeredEvents.add('z2_joao_event');
      this.advanceProgressionTo('ZONE2_JOAO_EVENT');
      this.setArenaBounds(1800, 3380);

      this.npcSupport.triggerJoaoScopeStorm(
        2420,
        560,
        (projCfg) => this.spawnProjectile(projCfg),
        () => {
          if (this.progressionState === 'ZONE2_JOAO_EVENT') {
            this.advanceProgressionTo('ZONE2_COMBAT');
          }
          this.spawnEnemyFromManhole('SYNTAX_BUG', 2260, 540);
          this.spawnEnemyFromManhole('SYNTAX_BUG', 2480, 645);
          this.spawnEnemyFromManhole('REQ_SPAMMER', 2620, 560);
          this.spawnEnemyFromManhole('HTTP_400', 2740, 625);
        }
      );

      this.showEventBanner(
        '📢 JOÃO APARECEU: MUDANÇA DE ESCOPO!',
        'Desvie dos Balões de Escopo atordoantes! Novos bugs e Spammers surgiram no pátio!',
        3500
      );
    }

    // 6. Suporte Obrigatório de Renata (AM) + Onda Final do Estacionamento
    if (
      (this.progressionState === 'ZONE2_COMBAT' || this.progressionState === 'ZONE2_JOAO_EVENT') &&
      this.triggeredEvents.has('z2_joao_event') &&
      !this.triggeredEvents.has('z2_renata_support') &&
      !this.npcSupport.joaoActive &&
      ((aliveEnemies === 0 && this.defeatedEnemiesCount >= 9) || hx >= 2850)
    ) {
      this.triggeredEvents.add('z2_renata_support');
      this.advanceProgressionTo('ZONE2_RENATA_SUPPORT');
      this.setArenaBounds(2150, 3680);

      this.npcSupport.triggerRenataKanbanSupport(
        2960,
        560,
        (itemType, cx, cy) => this.spawnCollectible(itemType, cx, cy),
        () => {
          // Callback após encerramento da animação da Renata
        }
      );

      // Segunda onda do estacionamento (Spammers de Requisição + HTTP 400)
      this.spawnEnemyFromManhole('REQ_SPAMMER', 3220, 545);
      this.spawnEnemyFromManhole('REQ_SPAMMER', 3420, 635);
      this.spawnEnemyFromManhole('HTTP_400', 3320, 590);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 3140, 640);

      this.showEventBanner(
        '☕ SUPORTE DA RENATA (AM): CAFÉ EXPRESSO!',
        'Renata apresentou o Kanban e entregou Cafés Expressos (+35% HP)! Limpe o pátio!',
        3500
      );
    }

    // 7. Liberação da Cancela da Zona 3 (Portaria Principal)
    if (
      this.progressionState === 'ZONE2_RENATA_SUPPORT' &&
      this.triggeredEvents.has('z2_renata_support') &&
      aliveEnemies === 0
    ) {
      this.advanceProgressionTo('ZONE3_UNLOCKED');
      this.mapSystem.setGateOpen('gate_zone2_boom', true);
      this.setArenaBounds(0, this.mapSystem.mapData.dimensions.authoredWorldWidth);

      this.showEventBanner(
        '✅ CANCELA DO ESTACIONAMENTO ABERTA!',
        'Avance para a Zona 3: Portaria Principal da PLAC! GO! ➔',
        3000
      );
    }

    // 8. Entrada na Arena da Portaria Principal -> Fechamento do Portão e Apresentação do Capitão Timeout
    if (
      this.progressionState === 'ZONE3_UNLOCKED' &&
      hx >= 3840 &&
      !this.triggeredEvents.has('z3_entry')
    ) {
      this.triggeredEvents.add('z3_entry');
      this.advanceProgressionTo('ZONE3_ARENA_ENTRY');
    }

    if (
      (this.progressionState === 'ZONE3_ARENA_ENTRY' ||
        this.progressionState === 'ZONE3_UNLOCKED') &&
      hx >= 4040 &&
      !this.triggeredEvents.has('z3_boss_spawn')
    ) {
      this.triggeredEvents.add('z3_boss_spawn');
      this.advanceProgressionTo('BOSS_INTRO');

      // Bloqueia o portão principal atrás do herói e trava a câmera na Arena
      this.mapSystem.setGateOpen('gate_zone3_arena', false);
      this.setArenaBounds(3820, this.mapSystem.mapData.dimensions.authoredWorldWidth);

      this.boss = new CapitaoTimeoutBossEntity(this, 4860, 585);
      this.boss.setDebugEnabled(this.debugOverlayEnabled);
      this.boss.onTimeFreezeTriggered = () => this.handleBossTimeFreeze();
      this.boss.onSpawnProjectile = (projCfg) => this.spawnProjectile(projCfg);

      // Dois guardas iniciais na arena
      this.spawnEnemyFromManhole('SYNTAX_BUG', 4520, 540);
      this.spawnEnemyFromManhole('HTTP_400', 4640, 640);

      this.showEventBanner(
        '⏳ CHEFÃO DA FASE 1: CAPITÃO TIMEOUT!',
        'Portão trancado! Derrote o Capitão Timeout antes que ele estoure o relógio da Sprint!',
        4000
      );

      this.time.delayedCall(1200, () => {
        if (this.progressionState === 'BOSS_INTRO') {
          this.advanceProgressionTo('BOSS_FIGHT');
        }
      });
    }

    // 9. Derrota do Capitão Timeout -> Abre Portão Final de Saída da Fase 1
    if (
      (this.progressionState === 'BOSS_FIGHT' || this.progressionState === 'BOSS_INTRO') &&
      this.boss &&
      this.boss.isDefeated &&
      !this.triggeredEvents.has('z3_boss_defeated')
    ) {
      this.triggeredEvents.add('z3_boss_defeated');
      this.advanceProgressionTo('BOSS_DEFEATED');
      this.sprintFreezeRemainingMs = 0;
      this.score += 2500;
      this.defeatedEnemiesCount += 1;

      // Elimina eventuais minions remanescentes na arena
      for (const enemy of this.enemies) {
        if (!enemy.isDead) {
          enemy.applyDamage(999, 80, false);
        }
      }

      // Abre o portão final da Fase 1
      this.mapSystem.setGateOpen('gate_stage01_exit', true);
      this.hero.triggerManualState('VICTORY', 1600);

      this.showEventBanner(
        '🎉 CAPITÃO TIMEOUT DERROTADO! (+2500 PTS)',
        'O portão de saída da Fase 1 foi aberto! Avance até a saída ou pressione ENTER!',
        4200
      );

      this.time.delayedCall(1650, () => {
        if (this.progressionState === 'BOSS_DEFEATED') {
          this.advanceProgressionTo('STAGE_VICTORY');
        }
      });
    }

    // 10. Saída física da Fase 1 concluída
    if (
      (this.progressionState === 'STAGE_VICTORY' || this.progressionState === 'BOSS_DEFEATED') &&
      hx >= 5210 &&
      !this.victoryOpen
    ) {
      this.completeStage01();
    }
  }

  // ---------------------------------------------------------------------------
  // Colisões de Combate 2.5D (Hitboxes, Hurtboxes, Objetos Quebráveis, Gêiser e Itens)
  // ---------------------------------------------------------------------------

  private processCombatAndInteractions(dtSeconds: number): void {
    const activeAtk = this.hero.getActiveAttack();

    // 1. Golpes do Herói vs Inimigos (respeitando distância em profundidade Y e swingId único)
    if (activeAtk) {
      for (const enemy of this.enemies) {
        if (enemy.isDead) continue;
        const hit = enemy.tryReceiveHeroAttack(activeAtk);
        if (hit) {
          this.addComboAndScore(enemy.isDead ? enemy.profile.scoreValue : 25);
          if (enemy.isDead) {
            this.defeatedEnemiesCount += 1;
          }
        }
      }

      // 2. Golpes do Herói vs Capitão Timeout
      if (this.boss && !this.boss.isDefeated) {
        const hitBoss = this.boss.tryReceiveHeroAttack(activeAtk);
        if (hitBoss) {
          this.addComboAndScore(50);
        }
      }
    }

    // 3. Gêiseres de Água de Hidrantes Quebrados afetam Inimigos próximos
    for (const prop of this.mapSystem.props) {
      if (!prop.geyserActive) continue;
      for (const enemy of this.enemies) {
        if (enemy.isDead) continue;
        const dist = Phaser.Math.Distance.Between(prop.x, prop.groundY, enemy.groundX, enemy.groundY);
        if (dist <= 95 && enemy.state !== 'HURT' && enemy.state !== 'STUNNED') {
          enemy.applyDamage(18, enemy.groundX >= prop.x ? 48 : -48, true);
          if (enemy.isDead) {
            this.defeatedEnemiesCount += 1;
            this.addComboAndScore(enemy.profile.scoreValue);
          }
        }
      }
    }

    // 4. Projéteis Independentes (Envelopes HTTP <REQ>, Balões de Escopo do João, Pulsos Temporais)
    const heroHurtRect = this.hero.getHurtBoxRect();

    for (const proj of this.projectiles) {
      if (proj.isExpired) continue;
      proj.update(dtSeconds);

      if (Math.abs(proj.groundY - this.hero.groundY) <= 28) {
        const pRect = proj.getHitRect();
        if (Phaser.Geom.Intersects.RectangleToRectangle(pRect, heroHurtRect)) {
          if (proj.config.stunsHero) {
            this.hero.applyScopeBalloonStun(1200);
            this.hero.receiveDamage(proj.config.damage, proj.x, false);
            this.showEventBanner(
              '💬 ATORDOADO PELO BALÃO DE ESCOPO!',
              'João mudou os requisitos no meio da Sprint! Recupere o foco!',
              2200
            );
          } else {
            this.hero.receiveDamage(proj.config.damage, proj.x, false);
          }
          proj.isExpired = true;
          proj.destroy();
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => {
      if (p.isExpired) {
        p.destroy();
        return false;
      }
      return true;
    });

    // 5. Coleta de Itens do GDD (Café Expresso, Lanche da Madrugada, Moeda Alada, Chave de Consentimento, Rádio RDM)
    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.update(dtSeconds);
      if (
        item.canBePickedUpBy(this.hero.groundX, this.hero.groundY) &&
        this.hero.jumpHeightZ <= 30
      ) {
        item.collected = true;
        this.applyCollectibleEffect(item.itemType);
        item.destroy();
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected);

    // 6. Remove inimigos cuja animação de derrota concluiu
    this.enemies = this.enemies.filter((e) => {
      if (e.readyToRemove) {
        e.destroy();
        return false;
      }
      return true;
    });
  }

  private applyCollectibleEffect(kind: CollectibleItemType): void {
    switch (kind) {
      case 'CAFE_EXPRESSO': {
        const healed = this.hero.healPercent(35);
        this.score += 100;
        this.showEventBanner(
          '☕ CAFÉ EXPRESSO COLETADO!',
          `Recuperou +${healed} HP (35% do HP máximo)!`,
          2200
        );
        break;
      }
      case 'LANCHE_MADRUGADA': {
        const healed = this.hero.healPercent(80);
        this.score += 250;
        this.showEventBanner(
          '🍔 LANCHE DA MADRUGADA COLETADO!',
          `Recuperou +${healed} HP (80% do HP máximo)!`,
          2400
        );
        break;
      }
      case 'MOEDA_ALADA': {
        this.score += 500;
        this.showEventBanner(
          '🪙 MOEDA ALADA DO OPEN FINANCE!',
          '+500 pontos adicionados ao placar da Sprint!',
          1800
        );
        break;
      }
      case 'CHAVE_CONSENTIMENTO': {
        this.hero.activateConsentKeyBuff(8000);
        this.score += 300;
        this.showEventBanner(
          '🛡️ CHAVE DE CONSENTIMENTO ATIVADA!',
          'Invencibilidade e DANO DOBRADO (2x) por 8 segundos!',
          2800
        );
        break;
      }
      case 'RADIO_RDM': {
        this.score += 400;
        this.triggerLucianoRdmSupport();
        break;
      }
    }
  }

  private addComboAndScore(points: number): void {
    this.comboCount += 1;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboResetTimerMs = 2600;
    const multiplier = Math.min(3, 1 + Math.floor(this.comboCount / 4) * 0.25);
    this.score += Math.round(points * multiplier);
  }

  /**
   * Atualiza exclusivamente o scrollX da câmera acompanhando o deslocamento horizontal do herói,
   * respeitando o bloqueio dinâmico de arena (camMinX..camMaxX) e mantendo scrollY = 0 cravado.
   */
  private updateHorizontalCamera(immediate = false): void {
    const viewportW = GAME_RESOLUTION.WIDTH;
    const maxScroll = Math.max(this.camMinX, this.camMaxX - viewportW);
    const targetScrollX = Phaser.Math.Clamp(
      this.hero.groundX - viewportW * 0.42,
      this.camMinX,
      maxScroll
    );

    if (immediate) {
      this.cameras.main.scrollX = Math.round(targetScrollX);
    } else {
      this.cameras.main.scrollX = Math.round(
        Phaser.Math.Linear(this.cameras.main.scrollX, targetScrollX, 0.14)
      );
    }
    this.cameras.main.scrollY = 0;
  }

  private createExplicitDebugHud(): void {
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;

    this.debugHudContainer = this.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(1850)
      .setVisible(false);

    const bg = this.add
      .rectangle(W / 2, H - 22, W, 44, 0x090d16, 0.88)
      .setStrokeStyle(1, 0x22c55e, 0.8);

    this.debugTelemetryText = this.add.text(14, H - 36, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#4ade80'
    });

    this.debugHudContainer.add([bg, this.debugTelemetryText]);
  }

  private toggleWorldDebugMode(): void {
    this.debugOverlayEnabled = !this.debugOverlayEnabled;
    this.mapSystem.setDebugVisible(this.debugOverlayEnabled);
    this.hero.setDebugEnabled(this.debugOverlayEnabled);
    this.enemies.forEach((e) => e.setDebugEnabled(this.debugOverlayEnabled));
    this.boss?.setDebugEnabled(this.debugOverlayEnabled);
    this.debugHudContainer.setVisible(this.debugOverlayEnabled);
  }

  private createHeroTechnicalInspector(): void {
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;

    this.inspectorContainer = this.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(2100)
      .setVisible(false);

    const overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.95);
    const frame = this.add
      .rectangle(W / 2, H / 2 + 12, 1210, 610, 0x0f172a, 0.98)
      .setStrokeStyle(2, 0xfacc15, 1);

    const title = this.add
      .text(
        W / 2,
        74,
        'INSPETOR TÉCNICO R03 (DEBUG) — ATLAS RGBA 52 FRAMES, PIVÔ NOS PÉS E ANIMAÇÕES',
        {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: '#facc15',
          fontStyle: 'bold'
        }
      )
      .setOrigin(0.5);

    this.inspectorContainer.add([overlay, frame, title]);

    const stageX = 290;
    const stageY = 335;
    const stageW = 430;
    const stageH = 420;

    const checkerGfx = this.add.graphics();
    const tile = 20;
    for (let y = stageY - stageH / 2; y < stageY + stageH / 2; y += tile) {
      for (let x = stageX - stageW / 2; x < stageX + stageW / 2; x += tile) {
        const isEven = (Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0;
        checkerGfx.fillStyle(isEven ? 0x1e293b : 0x0f172a, 1);
        checkerGfx.fillRect(x, y, tile, tile);
      }
    }
    checkerGfx.lineStyle(2, 0x38bdf8, 0.9);
    checkerGfx.strokeRect(stageX - stageW / 2, stageY - stageH / 2, stageW, stageH);

    const floorY = stageY + 145;
    checkerGfx.lineStyle(1, 0x38bdf8, 0.6);
    checkerGfx.lineBetween(stageX - 180, floorY, stageX + 180, floorY);

    const stageShadow = this.add.ellipse(stageX, floorY, 130, 32, 0x000000, 0.55);

    const initialProfile = getHeroProfile(this.inspectorHeroId);
    this.inspectorSprite = this.add
      .sprite(stageX, floorY, initialProfile.atlasKey, 'idle_01')
      .setOrigin(initialProfile.virtualOrigin.x, initialProfile.virtualOrigin.y)
      .setScale(1.1);

    this.inspectorGizmoGraphics = this.add.graphics();

    this.inspectorContainer.add([
      checkerGfx,
      stageShadow,
      this.inspectorSprite,
      this.inspectorGizmoGraphics
    ]);

    this.inspectorInfoText = this.add.text(535, 112, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#f8fafc',
      lineSpacing: 5
    });

    this.inspectorFrameStripTexts = [];
    for (let i = 0; i < 16; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const fx = 535 + col * 170;
      const fy = 280 + row * 38;

      const btnBg = this.add
        .rectangle(fx + 80, fy + 14, 162, 32, 0x1e293b, 0.95)
        .setStrokeStyle(1, 0x475569, 1)
        .setInteractive({ useHandCursor: true });

      const btnTxt = this.add.text(fx + 8, fy + 7, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#e2e8f0'
      });

      btnBg.on('pointerdown', () => {
        this.inspectorFrameStepMode = true;
        this.inspectorFrameIdx = i;
        this.refreshInspectorView();
      });

      this.inspectorFrameStripTexts.push(btnTxt);
      this.inspectorContainer.add([btnBg, btnTxt]);
    }

    INSPECTABLE_STATES.forEach((st, idx) => {
      const col = idx % 6;
      const row = Math.floor(idx / 6);
      const bx = 580 + col * 112;
      const by = 460 + row * 36;

      const abg = this.add
        .rectangle(bx, by, 106, 30, 0x0f766e, 0.95)
        .setStrokeStyle(1, 0xfacc15, 0.8)
        .setInteractive({ useHandCursor: true });

      const atxt = this.add
        .text(bx, by, `▶ ${st}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#ffffff',
          fontStyle: 'bold'
        })
        .setOrigin(0.5);

      abg.on('pointerdown', () => {
        this.inspectorFrameStepMode = false;
        this.inspectorStateIdx = idx;
        this.refreshInspectorView();
      });

      this.inspectorContainer.add([abg, atxt]);
    });

    this.inspectorMissingText = this.add.text(535, 525, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#86efac',
      lineSpacing: 4,
      wordWrap: { width: 670 }
    });

    const footerNote = this.add
      .text(
        W / 2,
        668,
        'Teclas no Inspetor: [1/2/3] Trocar Herói • [◀/▶] Navegar Animações • [▲/▼] Navegar Frames • [TAB] Fechar',
        {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#38bdf8'
        }
      )
      .setOrigin(0.5);

    this.inspectorContainer.add([this.inspectorInfoText, this.inspectorMissingText, footerNote]);
  }

  private refreshInspectorView(): void {
    const profile = getHeroProfile(this.inspectorHeroId);
    const spec = HERO_ANIMATION_REGISTRY[this.inspectorHeroId];

    this.inspectorSprite.setTexture(profile.atlasKey, 'idle_01');
    this.inspectorSprite.setOrigin(profile.virtualOrigin.x, profile.virtualOrigin.y);

    if (this.inspectorFrameStepMode) {
      this.inspectorSprite.stop();
      const frameName = spec.allFrameNames[this.inspectorFrameIdx] ?? 'idle_01';
      this.inspectorSprite.setFrame(frameName);
    } else {
      const state = INSPECTABLE_STATES[this.inspectorStateIdx] ?? 'IDLE';
      const animDef = spec.animations[state];
      this.inspectorSprite.play(animDef.animKey, true);
    }

    this.inspectorFrameStripTexts.forEach((txt, idx) => {
      const fname = spec.allFrameNames[idx] ?? '';
      const isCurrent = this.inspectorSprite.frame?.name === fname;
      txt.setText(`#${idx.toString().padStart(2, '0')} ${fname.slice(0, 15)}`);
      txt.setColor(isCurrent ? '#facc15' : '#cbd5e1');
    });

    this.inspectorMissingText.setText(
      [
        `DIAGNÓSTICO DE ANIMAÇÕES R03 (${profile.name}):`,
        ...spec.missingAnimationsNote.map((line) => `• ${line}`)
      ].join('\n')
    );

    this.updateInspectorRealtimeMetrics();
  }

  private updateInspectorRealtimeMetrics(): void {
    if (!this.inspectorOpen) return;

    const profile = getHeroProfile(this.inspectorHeroId);
    const spec = HERO_ANIMATION_REGISTRY[this.inspectorHeroId];
    const frame = this.inspectorSprite.frame;
    const scale = this.inspectorSprite.scaleX;

    const stageX = 290;
    const floorY = 480;
    const rw = frame.cutWidth * scale;
    const rh = frame.cutHeight * scale;

    this.inspectorGizmoGraphics.clear();
    this.inspectorGizmoGraphics.lineStyle(2, 0x22d3ee, 0.9);
    this.inspectorGizmoGraphics.strokeRect(stageX - rw / 2, floorY - rh, rw, rh);

    this.inspectorGizmoGraphics.lineStyle(2, 0xfacc15, 1);
    this.inspectorGizmoGraphics.lineBetween(stageX - 14, floorY, stageX + 14, floorY);
    this.inspectorGizmoGraphics.lineStyle(2, 0xef4444, 1);
    this.inspectorGizmoGraphics.lineBetween(stageX, floorY - 14, stageX, floorY + 14);

    const activeState = this.inspectorFrameStepMode
      ? `FRAME INDIVIDUAL (#${this.inspectorFrameIdx.toString().padStart(2, '0')})`
      : `ANIMAÇÃO (${INSPECTABLE_STATES[this.inspectorStateIdx]})`;

    this.inspectorInfoText.setText(
      [
        `Herói: ${profile.name} (${profile.title}) | Atlas: ${spec.atlasKey} (52 Frames RGBA)`,
        `Modo: ${activeState} | Frame Atual: ${frame.name}`,
        `Célula Simétrica no Atlas: x=${frame.cutX}, y=${frame.cutY}, w=${frame.cutWidth}px, h=${frame.cutHeight}px`,
        `Origem Cravada nos Pés: (${profile.virtualOrigin.x}, ${profile.virtualOrigin.y})`,
        `Escala 2.5D no Jogo: ${profile.baseScale} (Altura em cena: ~${Math.round(frame.cutHeight * profile.baseScale)}px)`
      ].join('\n')
    );
  }

  private toggleInspector(): void {
    this.inspectorOpen = !this.inspectorOpen;
    this.inspectorContainer.setVisible(this.inspectorOpen);
    if (this.inspectorOpen) {
      this.inspectorHeroId = this.hero.profile.id;
      this.refreshInspectorView();
    }
  }

  private switchHeroInPlace(heroId: HeroId): void {
    sessionState.setSelectedHero(heroId);
    this.inspectorHeroId = heroId;
    const prevX = this.hero.groundX;
    const prevY = this.hero.groundY;
    const debugState = this.hero.isDebugEnabled();
    this.hero.destroy();

    const profile = getHeroProfile(heroId);
    this.hero = new HeroEntity(
      this,
      profile,
      prevX,
      prevY,
      sessionState.getState().playerName
    );
    this.hero.setDebugEnabled(debugState);
    this.rebuildTopHud();

    if (this.inspectorOpen) {
      this.refreshInspectorView();
    }
  }

  public update(_time: number, deltaMs: number): void {
    const dtSeconds = Math.min(deltaMs / 1000, 0.05);
    const snap = this.inputAdapter.update();

    if (snap.justPressed.has('PAUSE')) {
      if (this.inspectorOpen) {
        this.toggleInspector();
      } else if (!this.victoryOpen && !this.gameOverOpen) {
        this.togglePauseModal(!this.pauseOpen);
      }
      return;
    }

    if (snap.justPressed.has('INSPECT_ASSETS')) {
      this.toggleInspector();
    }

    if (this.inspectorOpen) {
      if (snap.justPressed.has('MOVE_LEFT')) {
        this.inspectorFrameStepMode = false;
        this.inspectorStateIdx =
          (this.inspectorStateIdx - 1 + INSPECTABLE_STATES.length) % INSPECTABLE_STATES.length;
        this.refreshInspectorView();
      } else if (snap.justPressed.has('MOVE_RIGHT')) {
        this.inspectorFrameStepMode = false;
        this.inspectorStateIdx = (this.inspectorStateIdx + 1) % INSPECTABLE_STATES.length;
        this.refreshInspectorView();
      } else if (snap.justPressed.has('MOVE_UP')) {
        this.inspectorFrameStepMode = true;
        this.inspectorFrameIdx = (this.inspectorFrameIdx - 1 + 52) % 52;
        this.refreshInspectorView();
      } else if (snap.justPressed.has('MOVE_DOWN')) {
        this.inspectorFrameStepMode = true;
        this.inspectorFrameIdx = (this.inspectorFrameIdx + 1) % 52;
        this.refreshInspectorView();
      }
      this.updateInspectorRealtimeMetrics();
      return;
    }

    if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) {
      return;
    }

    // 1. Atualiza cronômetro da Sprint (respeitando congelamento do Capitão Timeout!)
    if (this.sprintFreezeRemainingMs > 0) {
      this.sprintFreezeRemainingMs = Math.max(0, this.sprintFreezeRemainingMs - deltaMs);
    } else if (
      this.progressionState !== 'STAGE_VICTORY' &&
      this.progressionState !== 'STAGE_COMPLETED'
    ) {
      this.sprintRemainingSec = Math.max(0, this.sprintRemainingSec - dtSeconds);
      if (this.sprintRemainingSec <= 0) {
        this.triggerGameOver('O cronômetro da Sprint zerou antes da entrega!');
        return;
      }
    }

    // 2. Atualiza timer de combo
    if (this.comboResetTimerMs > 0) {
      this.comboResetTimerMs -= deltaMs;
      if (this.comboResetTimerMs <= 0) {
        this.comboCount = 0;
      }
    }

    // 3. Atualiza Herói, Inimigos e Capitão Timeout
    this.hero.update(dtSeconds, snap, this.mapSystem);

    if (this.hero.isDefeated || this.hero.hp <= 0) {
      this.triggerGameOver('O herói ficou sem energia durante o expediente!');
      return;
    }

    for (const enemy of this.enemies) {
      if (!enemy.isDead) {
        enemy.update(dtSeconds, this.hero, this.enemies, this.mapSystem);
      }
    }

    if (this.boss && !this.boss.isDefeated) {
      this.boss.update(dtSeconds, this.hero, this.mapSystem);
    }

    // 4. Processa colisões de combate, projéteis, gêiser e itens
    this.processCombatAndInteractions(dtSeconds);

    // 5. Atualiza máquina de progressão da Fase 1
    this.updateProgressionStateMachine();

    // 6. Atualiza câmera horizontal e HUD
    this.updateHorizontalCamera(false);

    const showGo =
      this.progressionState === 'ZONE1_EXPLORE' ||
      this.progressionState === 'ZONE1_CLEARED' ||
      this.progressionState === 'ZONE2_ENTRY' ||
      this.progressionState === 'ZONE3_UNLOCKED' ||
      this.progressionState === 'STAGE_VICTORY';

    this.topBar.updateGameplayMetrics({
      hp: this.hero.hp,
      maxHp: this.hero.maxHp,
      score: this.score,
      comboCount: this.comboCount,
      sprintRemainingSec: this.sprintRemainingSec,
      sprintClockFrozen: this.sprintFreezeRemainingMs > 0,
      showGoArrow: showGo,
      goPromptText:
        this.progressionState === 'STAGE_VICTORY'
          ? 'Saída Liberada!'
          : 'Avance pela pista ➔',
      bossVisible: Boolean(this.boss && !this.boss.isDefeated),
      bossName: 'CAPITÃO TIMEOUT',
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 320
    });

    if (this.debugOverlayEnabled) {
      const currentZone = this.mapSystem.getZoneAtX(this.hero.groundX);
      const fps = Math.round(this.game.loop.actualFps);
      const band = this.mapSystem.getWalkableYRangeAtX(this.hero.groundX);
      const aliveEnemies = this.enemies.filter((e) => !e.isDead).length;
      this.debugTelemetryText.setText(
        `[DEBUG F3] ${currentZone.name} | Prog:${this.progressionState} | Herói:${this.hero.profile.name} (${this.hero.currentState}/${this.hero.getCurrentFrameName()}) | Pos:(${Math.round(
          this.hero.groundX
        )},${Math.round(this.hero.groundY)},Z:${Math.round(this.hero.jumpHeightZ)}) | Y:[${
          band.minY
        }..${band.maxY}] | Inimigos:${aliveEnemies} | FPS:${fps}`
      );
    }
  }
}
