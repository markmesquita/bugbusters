import Phaser from 'phaser';
import { BOSS_GOLEM_BALANCE } from '../config/bossGolemBalance';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import { HERO_FOOT_BOX, HeroEntity } from '../entities/HeroEntity';
import { EnemyEntity, Stage01EnemyKind } from '../entities/EnemyEntity';
import { GolemEscopoBossEntity } from '../entities/GolemEscopoBossEntity';
import { ProjectileConfig, ProjectileEntity } from '../entities/ProjectileEntity';
import { CollectibleEntity } from '../entities/CollectibleEntity';
import { CollectibleItemType } from '../entities/StagePropEntity';
import { InputAdapter } from '../input/InputAdapter';
import { NpcSupportSystem } from '../systems/NpcSupportSystem';
import type { NpcEventContext } from '../systems/npc/NpcEventController';
import { ArenaBoundsController } from '../systems/ArenaBoundsController';
import { sessionState } from '../systems/SessionStateSystem';
import { settingsStore } from '../systems/SettingsStore';
import { StageMapSystem } from '../systems/StageMapSystem';
import { TopBarUI } from '../ui/TopBarUI';
import { StageClearOverlay } from '../ui/StageClearOverlay';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';
import {
  isTouchPrimaryDevice,
  resolveTouchControlsVisible,
  subscribeMobileLifecycle
} from '../mobile/MobileEnvironment';
import { nextImplementedSceneKey, STAGE_02_CONFIG } from '../stages/campaignStageConfig';

export type Stage02ProgressionState =
  | 'STAGE_START'
  | 'ZONE1_EXPLORE'
  | 'ZONE1_COMBAT'
  | 'ZONE1_CLEARED'
  | 'ZONE2_ENTRY'
  | 'ZONE2_JOAO_EVENT'
  | 'ZONE2_COMBAT'
  | 'ZONE2_CLEARED'
  | 'ZONE3_ARENA'
  | 'BOSS_INTRO'
  | 'BOSS_FIGHT'
  | 'BOSS_DEFEATED'
  | 'STAGE_VICTORY'
  | 'STAGE_COMPLETED';

const TEXT_FRAMES = new Set([
  'cubicle_error',
  'monitor_error',
  'mug_plac',
  'box_homolog',
  'sign_directory',
  'sign_bugbusters',
  'board_kanban',
  'board_quadros',
  'board_war_room'
]);

/**
 * Fase 2 — Sala de Justiça / Time PLAC.
 * Reusa mapa, arena, NPC, combate, HUD, pausa e input da Fase 1.
 * A máquina de progressão e o chefão são específicos desta fase.
 */
export class Stage02Scene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private virtualPad!: VirtualPadOverlay;
  private mapSystem!: StageMapSystem;
  private npcSupport!: NpcSupportSystem;
  private hero!: HeroEntity;
  private enemies: EnemyEntity[] = [];
  private boss: GolemEscopoBossEntity | null = null;
  private projectiles: ProjectileEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private enemySpawnCounter = 0;

  public progressionState: Stage02ProgressionState = 'STAGE_START';
  private triggeredEvents = new Set<string>();
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private gameplayMs = 0;
  private sprintRemainingSec: number = STAGE_02_CONFIG.sprintSeconds;
  private camMinX = 0;
  private camMaxX = 1900;
  private arena!: ArenaBoundsController;
  private weaponStock = 0;
  private weaponLabel: 'TECLADO' | 'NOTEBOOK' = 'TECLADO';
  private lastWeaponSwing = -1;

  private eventBannerContainer!: Phaser.GameObjects.Container;
  private eventBannerTitle!: Phaser.GameObjects.Text;
  private eventBannerSub!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private pauseOpen = false;
  private victoryOpen = false;
  private stageClear: StageClearOverlay | null = null;
  private clearHandedOff = false;
  private gameOverOpen = false;
  private debugOverlayEnabled = false;
  private modalButtonRects: Array<{ label: string; x: number; y: number; w: number; h: number }> = [];

  constructor() {
    super({ key: SCENE_KEYS.STAGE_02 });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    this.pauseOpen = false;
    this.victoryOpen = false;
    this.gameOverOpen = false;
    this.stageClear = null;
    this.clearHandedOff = false;
    this.gameplayMs = 0;
    this.enemies = [];
    this.boss = null;
    this.projectiles = [];
    this.collectibles = [];
    this.enemySpawnCounter = 0;
    this.triggeredEvents.clear();
    this.progressionState = 'STAGE_START';
    this.score = sessionState.getState().campaignScore;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboResetTimerMs = 0;
    this.defeatedEnemiesCount = 0;
    this.sprintRemainingSec = STAGE_02_CONFIG.sprintSeconds;
    this.weaponStock = 0;
    this.lastWeaponSwing = -1;

    this.mapSystem = new StageMapSystem(this, STAGE_02_CONFIG.mapKey, STAGE_02_CONFIG.defaultAtlasKey);
    this.mapSystem.onPropDroppedItem = (itemType, x, groundY) => {
      this.spawnCollectible(itemType, x, groundY);
      this.addComboAndScore(40);
    };
    this.npcSupport = new NpcSupportSystem(this, () => this.buildNpcContext());

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.arena = new ArenaBoundsController(40, 1980);
    this.setArenaBounds(40, 1980);
    this.mapSystem.setGateOpen('gate_zone1_door', false, true);
    this.mapSystem.setGateOpen('gate_zone2_door', false, true);
    this.mapSystem.setGateOpen('gate_stage02_exit', false, true);

    this.cameras.main.setBackgroundColor('#1a1428');
    this.cameras.main.setBounds(0, 0, worldW, GAME_RESOLUTION.HEIGHT);

    const state = sessionState.getState();
    const heroProfile = getHeroProfile(state.selectedHeroId);
    const spawn = this.mapSystem.mapData.playerSpawn;
    this.hero = new HeroEntity(this, heroProfile, spawn.x, spawn.y, state.playerName);
    this.hero.onFallIntoHazard = (haz, dmg) => {
      this.showEventBanner(
        `⚠️ QUEDA: ${haz.label.toUpperCase()}`,
        `-${dmg} HP. Salte (ESPAÇO) para transpor o poço de cabos.`,
        2800
      );
    };

    this.spawnCollectible('MOEDA_ALADA', 640, 545);
    this.spawnCollectible('TECLADO', 2740, 548);
    this.spawnCollectible('NOTEBOOK_PLAC', 3180, 640);
    this.spawnCollectible('TECLADO', 3720, 548);

    this.rebuildTopHud();
    this.createEventBanner();
    this.createModalOverlay();
    this.virtualPad = new VirtualPadOverlay(this, this.inputAdapter.touchSource, resolveTouchControlsVisible(), {
      onPause: () => this.togglePause(!this.pauseOpen),
      isInputAllowed: () => !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen
    });
    this.setupMobileLifecycle();

    this.input.keyboard?.on('keydown-F3', () => {
      this.debugOverlayEnabled = !this.debugOverlayEnabled;
      this.mapSystem.setDebugVisible(this.debugOverlayEnabled);
      this.hero.setDebugEnabled(this.debugOverlayEnabled);
      this.enemies.forEach((e) => e.setDebugEnabled(this.debugOverlayEnabled));
    });
    this.input.keyboard?.on('keydown-ONE', () => this.switchHero('roberio'));
    this.input.keyboard?.on('keydown-TWO', () => this.switchHero('carlos'));
    this.input.keyboard?.on('keydown-THREE', () => this.switchHero('mark'));
    this.input.keyboard?.on('keydown-R', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) this.scene.restart();
    });
    this.input.keyboard?.on('keydown-C', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) this.scene.start(SCENE_KEYS.CHARACTER_SELECT);
    });
    this.input.keyboard?.on('keydown-M', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) this.scene.start(SCENE_KEYS.MAIN_MENU);
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.victoryOpen) this.stageClear?.requestContinue('keyboard');
      else if (this.gameOverOpen) this.scene.restart();
      else if (this.pauseOpen) this.togglePause(false);
      else if (this.progressionState === 'STAGE_VICTORY') this.completeStage();
    });

    this.progressionState = 'ZONE1_EXPLORE';
    this.showEventBanner(
      'FASE 2: SALA DE JUSTIÇA — TIME PLAC',
      'Estações de trabalho à frente. Vírus de Memória e Null Pointers no escritório.',
      3400
    );
    this.exposeHook();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stageClear?.destroy();
      this.stageClear = null;
      this.inputAdapter.destroy();
      this.topBar?.destroy();
      this.virtualPad?.destroy();
      this.mapSystem.destroy();
      this.npcSupport.destroy();
      this.hero?.destroy();
      this.enemies.forEach((e) => e.destroy());
      this.boss?.destroy();
      this.projectiles.forEach((p) => p.destroy());
      this.collectibles.forEach((c) => c.destroy());
    });
    this.updateCamera(true);
  }

  private buildNpcContext(): NpcEventContext {
    return {
      scrollX: this.cameras.main.scrollX,
      heroX: this.hero ? this.hero.groundX : 0,
      viewportW: GAME_RESOLUTION.WIDTH,
      arenaMinX: this.camMinX,
      arenaMaxX: this.camMaxX,
      walkRange: (x: number) => this.mapSystem.getWalkableYRangeAtX(x),
      otherNpcXs: []
    };
  }

  private setArenaBounds(minX: number, maxX: number): void {
    this.arena.setTarget(minX, maxX, this.hero ? this.hero.groundX : null);
    this.camMinX = this.arena.minX;
    this.camMaxX = this.arena.maxX;
    this.mapSystem.setActiveHorizontalBounds(this.arena.minX, this.arena.maxX);
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      if (enemy.groundX < minX + 32 || enemy.groundX > maxX - 32) {
        enemy.groundX = Phaser.Math.Clamp(enemy.groundX, minX + 48, maxX - 48);
      }
    }
  }

  private applyArena(): void {
    this.arena.update(this.hero.groundX);
    this.camMinX = this.arena.minX;
    this.camMaxX = this.arena.maxX;
    this.mapSystem.setActiveHorizontalBounds(this.arena.minX, this.arena.maxX);
  }

  private setupMobileLifecycle(): void {
    const unsub = subscribeMobileLifecycle((reason) => {
      if (!this.virtualPad || !this.scene.isActive(SCENE_KEYS.STAGE_02)) return;
      this.virtualPad.releaseAll();
      const autoPause = reason === 'portrait' || reason === 'hidden' || (reason === 'blur' && isTouchPrimaryDevice());
      if (autoPause && !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen && this.hero) {
        this.togglePause(true);
      }
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => unsub());
  }

  private rebuildTopHud(): void {
    this.topBar?.destroy();
    const state = sessionState.getState();
    this.topBar = new TopBarUI(this, {
      title: STAGE_02_CONFIG.title,
      minimalHud: true,
      heroAtlasKey: this.hero.profile.atlasKey,
      heroName: this.hero.profile.name,
      playerName: state.playerName,
      specialName: this.hero.profile.specialMoveName,
      accentColorHex: this.hero.profile.accentColorHex,
      onPauseOrExit: () => this.togglePause(!this.pauseOpen),
      onToggleTouch: () => {
        const next = !resolveTouchControlsVisible();
        sessionState.toggleTouchControls();
        this.virtualPad.setVisible(next);
      }
    });
  }

  private createEventBanner(): void {
    this.eventBannerContainer = this.add.container(GAME_RESOLUTION.WIDTH / 2, 86).setScrollFactor(0).setDepth(1800).setVisible(false);
    const bg = this.add.rectangle(0, 0, 920, 64, 0x0f172a, 0.92).setStrokeStyle(2, 0xfacc15, 0.9);
    this.eventBannerTitle = this.add.text(0, -12, '', { fontFamily: 'monospace', fontSize: '16px', color: '#facc15', fontStyle: 'bold' }).setOrigin(0.5);
    this.eventBannerSub = this.add.text(0, 12, '', { fontFamily: 'monospace', fontSize: '12px', color: '#f8fafc' }).setOrigin(0.5);
    this.eventBannerContainer.add([bg, this.eventBannerTitle, this.eventBannerSub]);
  }

  private showEventBanner(title: string, subtitle: string, durationMs = 3000): void {
    this.eventBannerTitle.setText(title);
    this.eventBannerSub.setText(subtitle);
    this.eventBannerContainer.setVisible(true);
    this.time.delayedCall(durationMs, () => {
      if (this.eventBannerContainer?.active) this.eventBannerContainer.setVisible(false);
    });
  }

  private createModalOverlay(): void {
    this.overlayContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(2200).setVisible(false);
  }

  private renderModal(
    header: string,
    headerColor: string,
    lines: string[],
    buttons: Array<{ label: string; color: number; action: () => void }>
  ): void {
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;
    this.overlayContainer.removeAll(true);
    this.overlayContainer.setVisible(true);
    this.modalButtonRects = [];
    const scale = this.scale.displaySize.width / W;
    const touchLayout = isTouchPrimaryDevice() || scale < 0.9;
    const cardW = touchLayout ? 1160 : 780;
    const cardH = touchLayout ? 700 : 460;
    const cardTop = H / 2 - cardH / 2;
    const bh = touchLayout ? Math.min(96, Math.max(52, Math.ceil(48 / Math.max(scale, 0.01)))) : 36;
    const pitch = touchLayout ? bh + 10 : 46;
    const bw = touchLayout ? 800 : 520;
    const backdrop = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.85).setInteractive();
    const card = this.add.rectangle(W / 2, H / 2, cardW, cardH, 0x0f172a, 0.97).setStrokeStyle(3, 0xfacc15, 1);
    const titleTxt = this.add
      .text(W / 2, touchLayout ? cardTop + 44 : H / 2 - 175, header, {
        fontFamily: 'monospace',
        fontSize: `${touchLayout ? 32 : 22}px`,
        color: headerColor,
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    const bodyTxt = this.add
      .text(W / 2, touchLayout ? cardTop + 150 : H / 2 - 80, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: `${touchLayout ? 20 : 14}px`,
        color: '#f8fafc',
        align: 'center',
        lineSpacing: 8
      })
      .setOrigin(0.5);
    [backdrop, card, titleTxt, bodyTxt].forEach((o) => o.setScrollFactor(0));
    this.overlayContainer.add([backdrop, card, titleTxt, bodyTxt]);
    const btnY0 = touchLayout ? cardTop + 250 + bh / 2 : H / 2 + 30;
    buttons.forEach((btn, idx) => {
      const by = btnY0 + idx * pitch;
      const bRect = this.add.rectangle(W / 2, by, bw, bh, btn.color, 0.94).setStrokeStyle(1.5, 0xf8fafc, 0.85).setInteractive({ useHandCursor: true });
      const bTxt = this.add.text(W / 2, by, btn.label, { fontFamily: 'monospace', fontSize: `${touchLayout ? 22 : 14}px`, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      bRect.on('pointerdown', btn.action);
      bRect.setScrollFactor(0);
      bTxt.setScrollFactor(0);
      this.modalButtonRects.push({ label: btn.label, x: W / 2, y: by, w: bw, h: bh });
      this.overlayContainer.add([bRect, bTxt]);
    });
  }

  private togglePause(open: boolean): void {
    if (this.victoryOpen || this.gameOverOpen) return;
    this.pauseOpen = open;
    this.virtualPad?.releaseAll();
    if (!open) {
      this.overlayContainer.removeAll(true);
      this.overlayContainer.setVisible(false);
      return;
    }
    this.renderModal(
      '⏸ JOGO PAUSADO',
      '#38bdf8',
      [
        `Herói: ${this.hero.profile.name}`,
        `Zona: ${this.mapSystem.getZoneAtX(this.hero.groundX).name}`,
        `Pontuação: ${this.score} | Armas: ${this.weaponStock}`
      ],
      [
        { label: '▶ CONTINUAR (ESC)', color: 0x16a34a, action: () => this.togglePause(false) },
        { label: '↻ REINICIAR FASE 2 (R)', color: 0x0284c7, action: () => this.scene.restart() },
        { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]
    );
  }

  private completeStage(): void {
    if (this.victoryOpen) return;
    this.progressionState = 'STAGE_COMPLETED';
    this.victoryOpen = true;
    this.virtualPad?.releaseAll();
    const bonus = Math.round(this.sprintRemainingSec) * 10;
    this.score += bonus;
    sessionState.noteStageClear(this.score, 2);
    this.stageClear?.destroy();
    this.stageClear = new StageClearOverlay(
      this,
      {
        stageNumber: 2,
        score: this.score,
        defeatedEnemies: this.defeatedEnemiesCount,
        gameplayMs: this.gameplayMs,
        heroId: this.hero.profile.id
      },
      () => this.continueAfterClear()
    );
  }

  /** Mantém a campanha. Não abre a Fase 3 enquanto ela não existir. */
  private continueAfterClear(): void {
    if (this.clearHandedOff) return;
    this.clearHandedOff = true;
    this.stageClear?.destroy();
    this.stageClear = null;
    const nextKey = nextImplementedSceneKey(2);
    this.scene.start(nextKey ?? SCENE_KEYS.MAIN_MENU);
  }

  private backToMenu(): void {
    sessionState.beginNewRun();
    this.scene.start(SCENE_KEYS.MAIN_MENU);
  }

  private triggerGameOver(reason: string): void {
    if (this.gameOverOpen || this.victoryOpen) return;
    this.gameOverOpen = true;
    this.virtualPad?.releaseAll();
    this.renderModal(
      '💥 GAME OVER — A SPRINT CAIU',
      '#ef4444',
      [`Motivo: ${reason}`, `Herói: ${this.hero.profile.name}`, `Pontuação: ${this.score}`],
      [
        { label: '↻ TENTAR DE NOVO — FASE 2 (ENTER / R)', color: 0x16a34a, action: () => this.scene.restart() },
        { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.backToMenu() }
      ]
    );
  }

  private spawnEnemy(kind: Stage01EnemyKind, x: number, y: number): void {
    const enemy = new EnemyEntity(this, `s2-${this.enemySpawnCounter++}`, kind, x, y, this.enemies.length, true);
    enemy.setDebugEnabled(this.debugOverlayEnabled);
    this.enemies.push(enemy);
  }

  private spawnProjectile(cfg: ProjectileConfig): void {
    this.projectiles.push(new ProjectileEntity(this, cfg));
  }

  private spawnCollectible(itemType: CollectibleItemType, x: number, y: number): void {
    this.collectibles.push(new CollectibleEntity(this, itemType, x, y));
  }

  private alive(): number {
    return this.enemies.filter((e) => !e.isDead).length;
  }

  private syncDefeated(): void {
    for (const enemy of this.enemies) {
      if (enemy.isDead && !enemy.countedAsDefeated) {
        enemy.countedAsDefeated = true;
        this.defeatedEnemiesCount += 1;
        this.addComboAndScore(enemy.profile.scoreValue);
      }
    }
  }

  private updateProgression(): void {
    this.syncDefeated();
    const hx = this.hero.groundX;
    const alive = this.alive();

    if (this.progressionState === 'ZONE1_EXPLORE' && hx >= 420 && !this.triggeredEvents.has('z1w1')) {
      this.triggeredEvents.add('z1w1');
      this.progressionState = 'ZONE1_COMBAT';
      this.setArenaBounds(40, 1980);
      this.spawnEnemy('MEMORY_VIRUS', 780, 545);
      this.spawnEnemy('MEMORY_VIRUS', 980, 640);
      this.spawnEnemy('NULL_POINTER', 1180, 560);
      this.showEventBanner('⚠️ ESTAÇÕES COMPROMETIDAS', 'Vírus de Memória e um Null Pointer surgiram entre as baias.', 3000);
      return;
    }

    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1w1') &&
      !this.triggeredEvents.has('z1w2') &&
      (alive === 0 || hx >= 1400)
    ) {
      this.triggeredEvents.add('z1w2');
      this.setArenaBounds(400, 2060);
      this.spawnEnemy('NULL_POINTER', 1500, 640);
      this.spawnEnemy('MEMORY_VIRUS', 1680, 545);
      this.spawnEnemy('NULL_POINTER', 1860, 560);
      this.showEventBanner('⚠️ SEGUNDA ONDA NAS BAIAS', 'Contorne as mesas pelo corredor norte ou sul.', 2800);
      return;
    }

    if (this.progressionState === 'ZONE1_COMBAT' && this.triggeredEvents.has('z1w2') && alive === 0) {
      this.progressionState = 'ZONE1_CLEARED';
      this.mapSystem.setGateOpen('gate_zone1_door', true);
      this.setArenaBounds(40, 4100);
      this.showEventBanner('✅ ESTAÇÕES LIBERADAS', 'A porta do Corredor dos Quadros Ágeis está abrindo.', 2800);
      return;
    }

    if (this.progressionState === 'ZONE1_CLEARED' && hx >= 2300) {
      this.progressionState = 'ZONE2_ENTRY';
      this.showEventBanner('ZONA 2: CORREDOR DOS QUADROS ÁGEIS', 'Pegue teclados e notebooks. João está a caminho com demandas novas.', 2800);
      return;
    }

    if (
      (this.progressionState === 'ZONE2_ENTRY' || this.progressionState === 'ZONE1_CLEARED') &&
      hx >= 2500 &&
      !this.triggeredEvents.has('joao')
    ) {
      this.triggeredEvents.add('joao');
      this.progressionState = 'ZONE2_JOAO_EVENT';
      this.setArenaBounds(2140, 4080);
      this.npcSupport.triggerJoaoScopeStorm({
        designStandX: 3100,
        groundY: 600,
        onSpawnBalloon: (cfg) => this.spawnProjectile(cfg),
        onMechanicsComplete: () => {
          if (this.progressionState === 'ZONE2_JOAO_EVENT') this.progressionState = 'ZONE2_COMBAT';
          this.spawnEnemy('MEMORY_VIRUS', 2680, 545);
          this.spawnEnemy('NULL_POINTER', 3000, 640);
          this.spawnEnemy('MEMORY_VIRUS', 3400, 560);
          this.spawnEnemy('NULL_POINTER', 3760, 640);
        },
        shouldExitEarly: () => this.alive() === 0
      });
      this.showEventBanner('📢 JOÃO VOLTOU COM DEMANDAS NOVAS', 'Desvie dos Balões de Escopo. Teclados e notebooks são armas.', 3400);
      return;
    }

    if (this.progressionState === 'ZONE2_COMBAT' && this.triggeredEvents.has('joao') && alive === 0 && this.npcSupport.joaoMechanicsDone) {
      this.npcSupport.markGameplayClear('joao');
      this.progressionState = 'ZONE2_CLEARED';
      this.mapSystem.setGateOpen('gate_zone2_door', true);
      this.setArenaBounds(40, this.mapSystem.mapData.dimensions.authoredWorldWidth);
      this.showEventBanner('✅ CORREDOR LIBERADO', 'A Sala de Guerra está aberta. O Golem bloqueia a saída.', 3000);
      return;
    }

    if (
      (this.progressionState === 'ZONE2_CLEARED' || this.progressionState === 'ZONE1_CLEARED') &&
      hx >= 4600 &&
      !this.triggeredEvents.has('boss')
    ) {
      this.triggeredEvents.add('boss');
      this.progressionState = 'BOSS_INTRO';
      this.mapSystem.setGateOpen('gate_zone2_door', false);
      const safe = this.mapSystem.ejectFromClosingGateIfOverlapping('gate_zone2_door', this.hero.groundX, this.hero.groundY, HERO_FOOT_BOX.WIDTH, 1);
      this.hero.groundX = safe.x;
      this.hero.groundY = safe.y;
      this.setArenaBounds(4300, 6120);
      this.boss = new GolemEscopoBossEntity(this, 5480, 600);
      this.boss.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
      this.spawnEnemy('MEMORY_VIRUS', 4900, 545);
      this.spawnEnemy('NULL_POINTER', 5100, 640);
      this.showEventBanner(
        '🪨 CHEFÃO: GOLEM DO ESCOPO INCHADO',
        'Ele arremessa requisitos não planejados. Saia do círculo amarelo ou salte.',
        4000
      );
      this.time.delayedCall(1100, () => {
        if (this.progressionState === 'BOSS_INTRO') this.progressionState = 'BOSS_FIGHT';
      });
    }

    if (
      (this.progressionState === 'BOSS_FIGHT' || this.progressionState === 'BOSS_INTRO') &&
      this.boss?.isDefeated &&
      !this.triggeredEvents.has('boss_down')
    ) {
      this.triggeredEvents.add('boss_down');
      this.progressionState = 'BOSS_DEFEATED';
      this.score += 2500;
      this.defeatedEnemiesCount += 1;
      for (const proj of this.projectiles) proj.isExpired = true;
      for (const enemy of this.enemies) {
        if (!enemy.isDead) enemy.applyDamage(999, 40, false, this.mapSystem);
      }
      this.syncDefeated();
      this.mapSystem.setGateOpen('gate_stage02_exit', true);
      this.setArenaBounds(4300, this.mapSystem.mapData.dimensions.authoredWorldWidth);
      this.hero.triggerManualState('VICTORY', 850);
      this.showEventBanner('🎉 GOLEM DERROTADO (+2500)', 'A saída da Sala de Guerra abriu. Avance até o fim.', 3600);
      this.time.delayedCall(800, () => {
        if (this.progressionState === 'BOSS_DEFEATED') this.progressionState = 'STAGE_VICTORY';
      });
    }

    if ((this.progressionState === 'STAGE_VICTORY' || this.progressionState === 'BOSS_DEFEATED') && hx >= 6280 && !this.victoryOpen) {
      this.completeStage();
    }
  }

  private processCombat(dtSeconds: number): void {
    const atk = this.hero.getActiveAttack();
    if (atk) {
      if (atk.swingId !== this.lastWeaponSwing && this.weaponStock > 0) {
        this.lastWeaponSwing = atk.swingId;
        this.weaponStock -= 1;
        this.spawnProjectile({
          kind: 'THROWN_GEAR',
          x: this.hero.groundX + this.hero.facing * 28,
          groundY: this.hero.groundY,
          heightZ: 54,
          velocityX: this.hero.facing * 420,
          velocityY: 0,
          damage: this.weaponLabel === 'NOTEBOOK' ? 18 : 14,
          stunsHero: false,
          labelText: this.weaponLabel
        });
      }
      for (const enemy of this.enemies) {
        if (enemy.isDead) continue;
        if (enemy.tryReceiveHeroAttack(atk, this.mapSystem)) this.addComboAndScore(25);
      }
      if (this.boss && !this.boss.isDefeated && this.boss.tryReceiveHeroAttack(atk, this.mapSystem)) {
        this.addComboAndScore(50);
      }
    }
    this.syncDefeated();

    const heroHurt = this.hero.getHurtBoxRect();
    for (const proj of this.projectiles) {
      if (proj.isExpired) continue;
      proj.update(dtSeconds);
      if (proj.config.kind === 'THROWN_GEAR') {
        const rect = proj.getHitRect();
        for (const enemy of this.enemies) {
          if (enemy.isDead) continue;
          if (Math.abs(enemy.groundY - proj.groundY) > 36) continue;
          if (Phaser.Geom.Intersects.RectangleToRectangle(rect, enemy.getHurtBoxRect())) {
            enemy.applyDamage(proj.config.damage, proj.config.velocityX > 0 ? 36 : -36, false, this.mapSystem);
            proj.isExpired = true;
            break;
          }
        }
        if (!proj.isExpired && this.boss && !this.boss.isDefeated) {
          if (Phaser.Geom.Intersects.RectangleToRectangle(rect, this.boss.getHurtBoxRect())) {
            this.boss.applyDamage(proj.config.damage, proj.config.velocityX, this.mapSystem);
            proj.isExpired = true;
          }
        }
        continue;
      }
      if (Math.abs(proj.groundY - this.hero.groundY) <= 28 && Phaser.Geom.Intersects.RectangleToRectangle(proj.getHitRect(), heroHurt)) {
        if (proj.config.stunsHero) {
          this.hero.applyScopeBalloonStun(1200);
          this.hero.receiveDamage(proj.config.damage, proj.x, false, this.mapSystem, 'BALAO_DE_ESCOPO');
        } else {
          this.hero.receiveDamage(proj.config.damage, proj.x, false, this.mapSystem, 'PROJETIL');
        }
        proj.isExpired = true;
      }
    }
    this.projectiles = this.projectiles.filter((p) => {
      if (p.isExpired) {
        p.destroy();
        return false;
      }
      return true;
    });

    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.update(dtSeconds);
      if (item.canBePickedUpBy(this.hero.groundX, this.hero.groundY) && this.hero.jumpHeightZ <= 30) {
        item.collected = true;
        this.applyItem(item.itemType);
        item.destroy();
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected);
    this.enemies = this.enemies.filter((e) => {
      if (e.readyToRemove) {
        e.destroy();
        return false;
      }
      return true;
    });
  }

  private applyItem(kind: CollectibleItemType): void {
    if (kind === 'TECLADO' || kind === 'NOTEBOOK_PLAC') {
      this.weaponStock = Math.min(4, this.weaponStock + 1);
      this.weaponLabel = kind === 'NOTEBOOK_PLAC' ? 'NOTEBOOK' : 'TECLADO';
      this.score += 80;
      this.showEventBanner(
        kind === 'TECLADO' ? '⌨ TECLADO EQUIPADO' : '💻 NOTEBOOK PLAC EQUIPADO',
        'O próximo golpe também arremessa a arma. Isso não altera os atributos do herói.',
        2200
      );
      return;
    }
    if (kind === 'CAFE_EXPRESSO') {
      const healed = this.hero.healPercent(35);
      this.score += 100;
      this.showEventBanner('☕ CAFÉ EXPRESSO', `+${healed} HP (35%).`, 2000);
      return;
    }
    if (kind === 'MOEDA_ALADA') {
      this.score += 500;
      this.showEventBanner('🪙 MOEDA ALADA', '+500 pontos.', 1600);
      return;
    }
    if (kind === 'LANCHE_MADRUGADA') {
      this.hero.healPercent(80);
      this.score += 250;
    }
  }

  private addComboAndScore(points: number): void {
    this.comboCount += 1;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboResetTimerMs = 2600;
    const multiplier = Math.min(3, 1 + Math.floor(this.comboCount / 4) * 0.25);
    this.score += Math.round(points * multiplier);
  }

  private updateCamera(immediate = false): void {
    const viewW = GAME_RESOLUTION.WIDTH;
    const focus = Phaser.Math.Clamp(this.hero.groundX - viewW * 0.38, this.camMinX, Math.max(this.camMinX, this.camMaxX - viewW));
    if (immediate) this.cameras.main.scrollX = focus;
    else this.cameras.main.scrollX = Phaser.Math.Linear(this.cameras.main.scrollX, focus, 0.12);
    this.cameras.main.scrollY = 0;
  }

  private switchHero(id: HeroId): void {
    if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) return;
    sessionState.setSelectedHero(id);
    const x = this.hero.groundX;
    const y = this.hero.groundY;
    this.hero.destroy();
    this.hero = new HeroEntity(this, getHeroProfile(id), x, y, sessionState.getState().playerName);
    this.rebuildTopHud();
  }

  private textOrientationOk(): boolean {
    return this.mapSystem.props
      .filter((p) => TEXT_FRAMES.has(p.config.frame))
      .every((p) => !p.sprite.flipX && p.sprite.scaleX > 0);
  }

  private exposeHook(): void {
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_STAGE02__ = {
      getState: () => ({
        stage: 2,
        progressionState: this.progressionState,
        heroId: this.hero.profile.id,
        heroX: Math.round(this.hero.groundX),
        heroY: Math.round(this.hero.groundY),
        heroZ: Math.round(this.hero.jumpHeightZ),
        hp: this.hero.hp,
        maxHp: this.hero.maxHp,
        score: this.score,
        campaignScore: sessionState.getState().campaignScore,
        playerName: sessionState.getState().playerName,
        sprintRemainingSec: Number(this.sprintRemainingSec.toFixed(1)),
        activeEnemies: this.alive(),
        defeatedEnemiesCount: this.defeatedEnemiesCount,
        weaponStock: this.weaponStock,
        enemies: this.enemies.filter((e) => !e.isDead).map((e) => ({
          id: e.id,
          kind: e.profile.kind,
          x: Math.round(e.groundX),
          y: Math.round(e.groundY),
          hp: e.hp,
          state: e.state
        })),
        bossHp: this.boss?.hp ?? null,
        bossMaxHp: this.boss?.maxHp ?? BOSS_GOLEM_BALANCE.maxHp,
        bossX: this.boss ? Math.round(this.boss.groundX) : null,
        bossY: this.boss ? Math.round(this.boss.groundY) : null,
        bossState: this.boss?.state ?? null,
        bossDefeated: this.boss?.isDefeated ?? false,
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        camBounds: { minX: this.camMinX, maxX: this.camMaxX },
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1_door'),
          zone2: this.mapSystem.isGateOpen('gate_zone2_door'),
          exit: this.mapSystem.isGateOpen('gate_stage02_exit')
        },
        textOrientationOk: this.textOrientationOk(),
        destructibles: this.mapSystem.getDestructibleStates(),
        victoryOpen: this.victoryOpen,
        gameOverOpen: this.gameOverOpen,
        gameplayMs: this.gameplayMs,
        stageClear: this.stageClear?.snapshot() ?? null,
        pauseOpen: this.pauseOpen,
        joao: this.npcSupport.getState('joao'),
        joaoMechanicsDone: this.npcSupport.joaoMechanicsDone,
        joaoGameplayClear: this.npcSupport.joaoGameplayClear,
        joaoStateAtGameplayRelease: this.npcSupport.joaoStateAtGameplayRelease,
        placSupportUsed: this.npcSupport.placSupportUsed,
        van: this.npcSupport.getVanTelemetry()
      }),
      getTouchPad: () => ({
        ...this.virtualPad.getGeometry(),
        held: this.inputAdapter.touchSource.getHeldCommands(),
        canvasScale: this.scale.displaySize.width / GAME_RESOLUTION.WIDTH
      }),
      setSettingForTest: (key: string, value: unknown) => {
        (settingsStore.set as (k: string, v: unknown) => void)(key, value);
      },
      previewEmergency: (
        input: Parameters<NpcSupportSystem['previewEmergency']>[0],
        persistMs = 0
      ) => this.npcSupport.previewEmergency(input, persistMs)
    };
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    const snap = this.inputAdapter.update();
    if (snap.justPressed.has('PAUSE')) {
      if (!this.victoryOpen && !this.gameOverOpen) this.togglePause(!this.pauseOpen);
      return;
    }
    if (!this.pauseOpen && !this.victoryOpen && !this.gameOverOpen) {
      this.gameplayMs += Math.min(deltaMs, 100);
    }
    if (this.victoryOpen) {
      this.stageClear?.update(deltaMs, snap.justPressed.has('CONFIRM'));
    }
    if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) return;

    if (this.progressionState !== 'STAGE_VICTORY' && this.progressionState !== 'STAGE_COMPLETED') {
      this.sprintRemainingSec = Math.max(0, this.sprintRemainingSec - dt);
      if (this.sprintRemainingSec <= 0) {
        this.triggerGameOver('O cronômetro da Sprint zerou na Sala de Justiça.');
        return;
      }
    }
    if (this.comboResetTimerMs > 0) {
      this.comboResetTimerMs -= deltaMs;
      if (this.comboResetTimerMs <= 0) this.comboCount = 0;
    }

    this.applyArena();
    this.hero.update(dt, snap, this.mapSystem);
    if (this.hero.isDefeated || this.hero.hp <= 0) {
      this.triggerGameOver('O herói ficou sem energia na Sala de Justiça.');
      return;
    }
    for (const enemy of this.enemies) {
      if (!enemy.isDead) enemy.update(dt, this.hero, this.enemies, this.mapSystem);
    }
    if (this.boss && !this.boss.isDefeated) this.boss.update(dt, this.hero, this.mapSystem);
    this.processCombat(dt);
    this.updateProgression();
    this.updateCamera(false);
    this.mapSystem.syncDistantOpenings(this.cameras.main.scrollX);
    const emergency = this.npcSupport.updateEmergency(Math.min(deltaMs, 100), {
      hp: this.hero.hp,
      maxHp: this.hero.maxHp,
      heroX: this.hero.groundX,
      heroY: this.hero.groundY,
      enemies: this.enemies,
      bossActive: Boolean(this.boss && !this.boss.isDefeated),
      mapSystem: this.mapSystem,
      scrollX: this.cameras.main.scrollX,
      viewportW: GAME_RESOLUTION.WIDTH
    });
    if (emergency) {
      this.showEventBanner(
        '🚓 LUCIANO — SUPORTE EMERGENCIAL',
        'HP crítico e vários bugs em volta. Uma intervenção provisória nesta fase, fora de chefão.',
        2400
      );
    }
    this.npcSupport.update(Math.min(deltaMs, 100));

    const showGo =
      this.progressionState === 'ZONE1_EXPLORE' ||
      this.progressionState === 'ZONE1_CLEARED' ||
      this.progressionState === 'ZONE2_ENTRY' ||
      this.progressionState === 'ZONE2_CLEARED' ||
      this.progressionState === 'STAGE_VICTORY';
    this.topBar.updateGameplayMetrics({
      hp: this.hero.hp,
      maxHp: this.hero.maxHp,
      score: this.score,
      comboCount: this.comboCount,
      sprintRemainingSec: this.sprintRemainingSec,
      sprintClockFrozen: false,
      showGoArrow: showGo,
      goPromptText: this.progressionState === 'STAGE_VICTORY' ? 'Saída liberada' : 'Avance pela sala ➔',
      bossVisible: Boolean(this.boss && !this.boss.isDefeated),
      bossName: 'GOLEM DO ESCOPO',
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? BOSS_GOLEM_BALANCE.maxHp
    });
  }
}
