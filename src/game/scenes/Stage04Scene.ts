import Phaser from 'phaser';
import { BOSS_MECHA_BALANCE } from '../config/bossMechaBalance';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import { HERO_FOOT_BOX, HeroEntity } from '../entities/HeroEntity';
import { EnemyEntity, Stage01EnemyKind } from '../entities/EnemyEntity';
import { MechaMainframeBossEntity } from '../entities/MechaMainframeBossEntity';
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
import { presentArcadeModal } from '../ui/ArcadeOverlayPanel';
import { TopBarUI } from '../ui/TopBarUI';
import { StageClearOverlay } from '../ui/StageClearOverlay';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';
import {
  isTouchPrimaryDevice,
  resolveTouchControlsVisible,
  subscribeMobileLifecycle
} from '../mobile/MobileEnvironment';
import { nextImplementedSceneKey, STAGE_04_CONFIG } from '../stages/campaignStageConfig';

export type Stage04ProgressionState =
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
 * Fase 4 — Data Center e infraestrutura da PRODEB.
 * Reusa mapa, arena, NPC, combate, HUD, pausa e input das fases anteriores.
 * A barreira elétrica é da RDM. O blindado usa a faixa de serviço da zona 2.
 */
export class Stage04Scene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private virtualPad!: VirtualPadOverlay;
  private mapSystem!: StageMapSystem;
  private npcSupport!: NpcSupportSystem;
  private hero!: HeroEntity;
  private enemies: EnemyEntity[] = [];
  private boss: MechaMainframeBossEntity | null = null;
  private projectiles: ProjectileEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private enemySpawnCounter = 0;

  public progressionState: Stage04ProgressionState = 'STAGE_START';
  private triggeredEvents = new Set<string>();
  private rdmReleased = false;
  private zapCooldownMs = 0;
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private gameplayMs = 0;
  private sprintRemainingSec: number = STAGE_04_CONFIG.sprintSeconds;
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
    super({ key: SCENE_KEYS.STAGE_04 });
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
    this.rdmReleased = false;
    this.progressionState = 'STAGE_START';
    this.score = sessionState.getState().campaignScore;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboResetTimerMs = 0;
    this.defeatedEnemiesCount = 0;
    this.sprintRemainingSec = STAGE_04_CONFIG.sprintSeconds;
    this.weaponStock = 0;
    this.lastWeaponSwing = -1;

    this.mapSystem = new StageMapSystem(this, STAGE_04_CONFIG.mapKey, STAGE_04_CONFIG.defaultAtlasKey);
    this.mapSystem.onPropDroppedItem = (itemType, x, groundY) => {
      this.spawnCollectible(itemType, x, groundY);
      this.addComboAndScore(40);
    };
    this.npcSupport = new NpcSupportSystem(this, () => this.buildNpcContext());

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.arena = new ArenaBoundsController(40, 1980);
    this.setArenaBounds(40, 1980);
    this.mapSystem.setGateOpen('gate_zone1_door', false, true);
    this.mapSystem.setGateOpen('gate_rdm', false, true);
    this.mapSystem.setGateOpen('gate_stage04_exit', false, true);

    this.cameras.main.setBackgroundColor('#071018');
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
      'FASE 4: DATA CENTER DA PRODEB',
      'Corredor frio à frente. A faixa de serviço dos geradores cabe o blindado.',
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
      otherNpcXs: [],
      eventHorizonX: 4050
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
      if (!this.virtualPad || !this.scene.isActive(SCENE_KEYS.STAGE_04)) return;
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
      title: STAGE_04_CONFIG.title,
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
    presentArcadeModal(this, this.overlayContainer, this.modalButtonRects, header, headerColor, lines, buttons);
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
        { label: '↻ REINICIAR FASE 4 (R)', color: 0x0284c7, action: () => this.scene.restart() },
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
    sessionState.noteStageClear(this.score, 4);
    this.stageClear?.destroy();
    this.stageClear = new StageClearOverlay(
      this,
      {
        stageNumber: 4,
        score: this.score,
        defeatedEnemies: this.defeatedEnemiesCount,
        gameplayMs: this.gameplayMs,
        heroId: this.hero.profile.id
      },
      () => this.continueAfterClear()
    );
  }

  /** A Fase 5 ainda não existe: o Stage Clear volta ao menu com a campanha gravada. */
  private continueAfterClear(): void {
    if (this.clearHandedOff) return;
    this.clearHandedOff = true;
    this.stageClear?.destroy();
    this.stageClear = null;
    const nextKey = nextImplementedSceneKey(4);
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
        { label: '↻ TENTAR DE NOVO — FASE 4 (ENTER / R)', color: 0x16a34a, action: () => this.scene.restart() },
        { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.backToMenu() }
      ]
    );
  }

  private spawnEnemy(kind: Stage01EnemyKind, x: number, y: number): void {
    const enemy = new EnemyEntity(this, `s4-${this.enemySpawnCounter++}`, kind, x, y, this.enemies.length, true);
    enemy.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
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

  /** O arco só fere quem permanece nele. O salto sai da janela de dano. */
  private tickRdmBarrier(dtSeconds: number): void {
    if (this.rdmReleased || this.mapSystem.isGateOpen('gate_rdm')) return;
    this.zapCooldownMs = Math.max(0, this.zapCooldownMs - dtSeconds * 1000);
    const inside = Math.abs(this.hero.groundX - 3300) < 34 && this.hero.jumpHeightZ < 48;
    if (!inside || this.zapCooldownMs > 0) return;
    this.zapCooldownMs = 850;
    this.hero.receiveDamage(6, 3300, false, this.mapSystem, 'BARREIRA_RDM');
  }

  /** A barreira da RDM só abre quando a caixa de homologação que a trava é destruída. */
  private releaseRdmIfBroken(): void {
    if (this.rdmReleased) return;
    const lock = this.mapSystem.getDestructibleStates().find((item) => item.id === 'rdm_lock');
    if (!lock?.broken) return;
    this.rdmReleased = true;
    this.mapSystem.setGateOpen('gate_rdm', true);
    this.npcSupport.triggerLucianoRdmArmoredStrike({
      designStandX: 2860,
      activeEnemies: this.enemies,
      mapSystem: this.mapSystem
    });
    this.showEventBanner('🔓 BARREIRA DA RDM ABERTA', 'O arco apaga. Luciano libera o blindado na faixa de serviço.', 2600);
  }

  private updateProgression(): void {
    this.syncDefeated();
    this.releaseRdmIfBroken();
    const hx = this.hero.groundX;
    const alive = this.alive();

    if (this.progressionState === 'ZONE1_EXPLORE' && hx >= 420 && !this.triggeredEvents.has('z1w1')) {
      this.triggeredEvents.add('z1w1');
      this.progressionState = 'ZONE1_COMBAT';
      this.setArenaBounds(40, 1980);
      this.spawnEnemy('DRONE_500', 780, 600);
      this.spawnEnemy('TROJAN', 1100, 640);
      this.showEventBanner('⚠️ CORREDOR FRIO', 'Drones de Erro 500 e um Trojan avançam entre os racks.', 2800);
      return;
    }

    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1w1') &&
      !this.triggeredEvents.has('z1w2') &&
      alive === 0
    ) {
      this.triggeredEvents.add('z1w2');
      this.setArenaBounds(400, 2060);
      this.spawnEnemy('DRONE_500', 1560, 640);
      this.spawnEnemy('TROJAN', 1840, 600);
      this.showEventBanner('⚠️ SEGUNDA LEVA NO FRIO', 'Mais um drone e outro Trojan antes da sala dos geradores.', 2600);
      return;
    }

    if (this.progressionState === 'ZONE1_COMBAT' && this.triggeredEvents.has('z1w2') && alive === 0) {
      this.progressionState = 'ZONE1_CLEARED';
      this.mapSystem.setGateOpen('gate_zone1_door', true);
      this.setArenaBounds(40, 4100);
      this.showEventBanner('✅ CORREDOR FRIO LIBERADO', 'A Sala dos Geradores está à frente. A RDM pode estar barrada.', 2800);
      return;
    }

    if (this.progressionState === 'ZONE1_CLEARED' && hx >= 2300) {
      this.progressionState = 'ZONE2_ENTRY';
      this.showEventBanner('ZONA 2: SALA DOS GERADORES', 'Zé da Infra travou a RDM com uma barreira elétrica. Quebre a caixa de homologação.', 2800);
      return;
    }

    if (
      (this.progressionState === 'ZONE2_ENTRY' || this.progressionState === 'ZONE1_CLEARED') &&
      hx >= 2480 &&
      !this.triggeredEvents.has('ze')
    ) {
      this.triggeredEvents.add('ze');
      this.progressionState = 'ZONE2_COMBAT';
      this.setArenaBounds(2140, 3240);
      this.npcSupport.triggerZeNetworkBlock({
        designStandX: 2680,
        groundY: 590,
        lines: [
          {
            id: 'ze_stage04_rdm',
            text: '🔌 ZÉ DA INFRA: "RDM travada. A barreira elétrica só cai se a caixa de homologação quebrar."',
            origin: 'suggested',
            anim: 'clipboard'
          }
        ]
      });
      this.spawnEnemy('DRONE_500', 2500, 620);
      this.spawnEnemy('TROJAN', 2860, 640);
      this.showEventBanner('⚡ ZÉ DA INFRA TRAVOU A RDM', 'A faixa de serviço existe. O arco só apaga com a caixa de homologação.', 3200);
      return;
    }

    if (this.progressionState === 'ZONE2_COMBAT' && alive === 0 && !this.rdmReleased && !this.triggeredEvents.has('need_rtm')) {
      this.triggeredEvents.add('need_rtm');
      this.showEventBanner('🔒 RDM AINDA BARRADA', 'Destrua a caixa de homologação diante do arco elétrico.', 2800);
    }

    if (this.progressionState === 'ZONE2_COMBAT' && alive === 0 && this.rdmReleased) {
      this.progressionState = 'ZONE2_CLEARED';
      this.setArenaBounds(40, this.mapSystem.mapData.dimensions.authoredWorldWidth);
      this.showEventBanner('✅ GERADORES LIBERADOS', 'A Subestação Principal está aberta. O Mecha-Mainframe espera no fim.', 3000);
      return;
    }

    if (this.progressionState === 'ZONE2_CLEARED' && hx >= 4600 && !this.triggeredEvents.has('boss')) {
      this.triggeredEvents.add('boss');
      this.progressionState = 'BOSS_INTRO';
      this.mapSystem.setGateOpen('gate_rdm', false);
      const safe = this.mapSystem.ejectFromClosingGateIfOverlapping(
        'gate_rdm',
        this.hero.groundX,
        this.hero.groundY,
        HERO_FOOT_BOX.WIDTH,
        1
      );
      this.hero.groundX = safe.x;
      this.hero.groundY = safe.y;
      this.setArenaBounds(4300, 6120);
      this.boss = new MechaMainframeBossEntity(this, 5480, 600);
      this.boss.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
      this.showEventBanner(
        '⚡ CHEFÃO: MECHA-MAINFRAME SOBRECARREGADO',
        'O impacto elétrico avisa no chão. Salte. O feixe vem em linha reta.',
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
      this.syncDefeated();
      this.mapSystem.setGateOpen('gate_stage04_exit', true);
      this.setArenaBounds(4300, this.mapSystem.mapData.dimensions.authoredWorldWidth);
      this.hero.triggerManualState('VICTORY', 850);
      this.showEventBanner('🎉 MECHA-MAINFRAME DERROTADO (+2500)', 'A saída da subestação abriu. Avance até o fim.', 3600);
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
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_STAGE04__ = {
      getState: () => ({
        stage: 4,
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
        bossMaxHp: this.boss?.maxHp ?? BOSS_MECHA_BALANCE.maxHp,
        bossX: this.boss ? Math.round(this.boss.groundX) : null,
        bossY: this.boss ? Math.round(this.boss.groundY) : null,
        bossState: this.boss?.state ?? null,
        bossDefeated: this.boss?.isDefeated ?? false,
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        camBounds: { minX: this.camMinX, maxX: this.camMaxX },
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1_door'),
          rdm: this.mapSystem.isGateOpen('gate_rdm'),
          exit: this.mapSystem.isGateOpen('gate_stage04_exit')
        },
        rdmReleased: this.rdmReleased,
        textOrientationOk: this.textOrientationOk(),
        destructibles: this.mapSystem.getDestructibleStates(),
        victoryOpen: this.victoryOpen,
        gameOverOpen: this.gameOverOpen,
        gameplayMs: this.gameplayMs,
        stageClear: this.stageClear?.snapshot() ?? null,
        pauseOpen: this.pauseOpen,
        luciano: this.npcSupport.getState('luciano'),
        ze: this.npcSupport.getState('ze'),
        npcEvents: this.npcSupport.getTelemetry(this.cameras.main.scrollX, GAME_RESOLUTION.WIDTH),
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
        this.triggerGameOver('O cronômetro da Sprint zerou no Data Center da PRODEB.');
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
      this.triggerGameOver('O herói ficou sem energia no Data Center da PRODEB.');
      return;
    }
    for (const enemy of this.enemies) {
      if (!enemy.isDead) enemy.update(dt, this.hero, this.enemies, this.mapSystem);
    }
    if (this.boss && !this.boss.isDefeated) this.boss.update(dt, this.hero, this.mapSystem);
    this.tickRdmBarrier(dt);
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
      goPromptText: this.progressionState === 'STAGE_VICTORY' ? 'Saída liberada' : 'Avance pelo corredor ➔',
      bossVisible: Boolean(this.boss && !this.boss.isDefeated),
      bossName: 'MECHA-MAINFRAME',
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? BOSS_MECHA_BALANCE.maxHp
    });
  }
}
