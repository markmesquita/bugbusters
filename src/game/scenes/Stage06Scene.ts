import Phaser from 'phaser';
import { BOSS_APOCALIPSE_BALANCE } from '../config/bossApocalipseBalance';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import { ApocalipseZeroDayBossEntity } from '../entities/ApocalipseZeroDayBossEntity';
import { EnemyEntity, Stage01EnemyKind } from '../entities/EnemyEntity';
import { HeroEntity } from '../entities/HeroEntity';
import { ProjectileConfig, ProjectileEntity } from '../entities/ProjectileEntity';
import { InputAdapter } from '../input/InputAdapter';
import {
  isTouchPrimaryDevice,
  resolveTouchControlsVisible,
  subscribeMobileLifecycle
} from '../mobile/MobileEnvironment';
import { ArenaBoundsController } from '../systems/ArenaBoundsController';
import { NpcSupportSystem } from '../systems/NpcSupportSystem';
import type { NpcEventContext } from '../systems/npc/NpcEventController';
import { sessionState } from '../systems/SessionStateSystem';
import { settingsStore } from '../systems/SettingsStore';
import { StageMapSystem } from '../systems/StageMapSystem';
import { STAGE_06_CONFIG } from '../stages/campaignStageConfig';
import { presentArcadeModal } from '../ui/ArcadeOverlayPanel';
import { TopBarUI } from '../ui/TopBarUI';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';

export type Stage06ProgressionState =
  | 'STAGE_START' | 'ZONE1_EXPLORE' | 'ZONE1_COMBAT' | 'ZONE1_CLEARED'
  | 'ZONE2_ENTRY' | 'ZONE2_SUBBOSSES' | 'ZONE2_RDM_SYNC' | 'ZONE2_CLEARED'
  | 'BOSS_INTRO' | 'BOSS_FIGHT' | 'BOSS_DEFEATED' | 'FINALE' | 'STAGE_COMPLETED';

export type Stage06FinaleStep =
  | 'NONE' | 'STABILIZE' | 'RDM_ATTENDED' | 'LEVER_UNLOCKED' | 'HERO_APPROACH'
  | 'LEVER_ACTIVATED' | 'DEPLOY' | 'PROCESSING' | 'COIN_FLIGHT' | 'CREDITED'
  | 'CELEBRATION' | 'CAMPAIGN_RESULT' | 'CREDITS' | 'COMPLETE';

/** Fase 6 — batalha final e encerramento narrativo completo da campanha. */
export class Stage06Scene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private virtualPad!: VirtualPadOverlay;
  private mapSystem!: StageMapSystem;
  private npcSupport!: NpcSupportSystem;
  private hero!: HeroEntity;
  private arena!: ArenaBoundsController;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private boss: ApocalipseZeroDayBossEntity | null = null;
  private enemySpawnCounter = 0;
  private triggeredEvents = new Set<string>();
  private rdmReleased = false;
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private gameplayMs = 0;
  private sprintRemainingSec = STAGE_06_CONFIG.sprintSeconds;
  private camMinX = 0;
  private camMaxX = 1980;
  private lastSwing = -1;
  private zapCooldownMs = 0;

  public progressionState: Stage06ProgressionState = 'STAGE_START';
  public finaleStep: Stage06FinaleStep = 'NONE';
  private finaleStepsVisited: Stage06FinaleStep[] = [];
  private finaleStarted = false;
  private victoryPersisted = false;
  private finaleToken = 0;
  private finaleSkipReadyAt = 0;
  private lever!: Phaser.GameObjects.Sprite;
  private finaleContainer!: Phaser.GameObjects.Container;
  private finaleTitle!: Phaser.GameObjects.Text;
  private finaleBody!: Phaser.GameObjects.Text;
  private coin: Phaser.GameObjects.Sprite | null = null;

  private eventBannerContainer!: Phaser.GameObjects.Container;
  private eventBannerTitle!: Phaser.GameObjects.Text;
  private eventBannerSub!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private modalButtonRects: Array<{ label: string; x: number; y: number; w: number; h: number }> = [];
  private pauseOpen = false;
  private gameOverOpen = false;
  private debugOverlayEnabled = false;

  constructor() {
    super({ key: SCENE_KEYS.STAGE_06 });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    this.enemies = [];
    this.projectiles = [];
    this.boss = null;
    this.enemySpawnCounter = 0;
    this.triggeredEvents.clear();
    this.rdmReleased = false;
    this.finaleStarted = this.victoryPersisted = false;
    this.finaleStep = 'NONE';
    this.finaleStepsVisited = [];
    this.finaleToken++;
    this.pauseOpen = this.gameOverOpen = false;
    this.progressionState = 'STAGE_START';
    this.score = sessionState.getState().campaignScore;
    this.comboCount = this.maxCombo = this.defeatedEnemiesCount = this.gameplayMs = 0;
    this.sprintRemainingSec = STAGE_06_CONFIG.sprintSeconds;

    this.mapSystem = new StageMapSystem(this, STAGE_06_CONFIG.mapKey, STAGE_06_CONFIG.defaultAtlasKey);
    this.npcSupport = new NpcSupportSystem(this, () => this.buildNpcContext());
    this.arena = new ArenaBoundsController(40, 1980);
    this.setArenaBounds(40, 1980);
    this.mapSystem.setGateOpen('gate_zone1', false, true);
    this.mapSystem.setGateOpen('gate_rdm', false, true);
    this.mapSystem.setGateOpen('gate_lever', false, true);

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.cameras.main.setBackgroundColor('#080914');
    this.cameras.main.setBounds(0, 0, worldW, GAME_RESOLUTION.HEIGHT);
    const state = sessionState.getState();
    const spawn = this.mapSystem.mapData.playerSpawn;
    this.hero = new HeroEntity(this, getHeroProfile(state.selectedHeroId), spawn.x, spawn.y, state.playerName);

    this.rebuildTopHud();
    this.createEventBanner();
    this.createFinaleOverlay();
    this.overlayContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(2200).setVisible(false);
    this.lever = this.add.sprite(5960, 650, 'stage06_props_atlas', 'lever_rest')
      .setOrigin(.5, 1).setScale(.72).setDepth(670);
    this.virtualPad = new VirtualPadOverlay(this, this.inputAdapter.touchSource, resolveTouchControlsVisible(), {
      onPause: () => this.togglePause(!this.pauseOpen),
      isInputAllowed: () => !this.pauseOpen && !this.gameOverOpen && !this.finaleStarted
    });
    this.setupMobileLifecycle();
    this.setupKeys();
    this.progressionState = 'ZONE1_EXPLORE';
    this.showEventBanner('FASE 6: A ALAVANCA DO DEPLOY', 'Rompa a defesa final e conclua a entrega.', 3400);
    this.exposeHook();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroyScene());
    this.updateCamera(true);
  }

  private destroyScene(): void {
    this.finaleToken++;
    this.inputAdapter.destroy();
    this.topBar?.destroy();
    this.virtualPad?.destroy();
    this.mapSystem.destroy();
    this.npcSupport.destroy();
    this.hero?.destroy();
    this.enemies.forEach((enemy) => enemy.destroy());
    this.projectiles.forEach((projectile) => projectile.destroy());
    this.boss?.destroy();
    this.coin?.destroy();
  }

  private setupKeys(): void {
    this.input.keyboard?.on('keydown-F3', () => {
      this.debugOverlayEnabled = !this.debugOverlayEnabled;
      this.mapSystem.setDebugVisible(this.debugOverlayEnabled);
      this.hero.setDebugEnabled(this.debugOverlayEnabled);
      this.enemies.forEach((enemy) => enemy.setDebugEnabled(this.debugOverlayEnabled));
    });
    this.input.keyboard?.on('keydown-ONE', () => this.switchHero('roberio'));
    this.input.keyboard?.on('keydown-TWO', () => this.switchHero('carlos'));
    this.input.keyboard?.on('keydown-THREE', () => this.switchHero('mark'));
    this.input.keyboard?.on('keydown-R', () => {
      if (this.pauseOpen || this.gameOverOpen) this.scene.restart();
    });
    this.input.keyboard?.on('keydown-M', () => {
      if (this.pauseOpen || this.gameOverOpen) this.scene.start(SCENE_KEYS.MAIN_MENU);
    });
    const skip = () => {
      if (this.finaleStarted && this.time.now >= this.finaleSkipReadyAt) this.skipFinale();
      else if (this.gameOverOpen) this.scene.restart();
      else if (this.pauseOpen) this.togglePause(false);
    };
    this.input.keyboard?.on('keydown-ENTER', skip);
    this.input.keyboard?.on('keydown-SPACE', skip);
  }

  private buildNpcContext(): NpcEventContext {
    return {
      scrollX: this.cameras.main.scrollX,
      heroX: this.hero?.groundX ?? 0,
      viewportW: GAME_RESOLUTION.WIDTH,
      arenaMinX: this.camMinX,
      arenaMaxX: this.camMaxX,
      walkRange: (x) => this.mapSystem.getWalkableYRangeAtX(x),
      otherNpcXs: [],
      eventHorizonX: 4250
    };
  }

  private setArenaBounds(minX: number, maxX: number): void {
    this.arena.setTarget(minX, maxX, this.hero?.groundX ?? null);
    this.camMinX = this.arena.minX;
    this.camMaxX = this.arena.maxX;
    this.mapSystem.setActiveHorizontalBounds(this.camMinX, this.camMaxX);
  }

  private applyArena(): void {
    this.arena.update(this.hero.groundX);
    this.camMinX = this.arena.minX;
    this.camMaxX = this.arena.maxX;
    this.mapSystem.setActiveHorizontalBounds(this.camMinX, this.camMaxX);
  }

  private setupMobileLifecycle(): void {
    const unsubscribe = subscribeMobileLifecycle((reason) => {
      if (!this.virtualPad || !this.scene.isActive(SCENE_KEYS.STAGE_06)) return;
      this.virtualPad.releaseAll();
      const auto = reason === 'portrait' || reason === 'hidden' || (reason === 'blur' && isTouchPrimaryDevice());
      if (auto && !this.pauseOpen && !this.gameOverOpen && !this.finaleStarted) this.togglePause(true);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
  }

  private rebuildTopHud(): void {
    this.topBar?.destroy();
    this.topBar = new TopBarUI(this, {
      title: STAGE_06_CONFIG.title,
      minimalHud: true,
      heroAtlasKey: this.hero.profile.atlasKey,
      heroName: this.hero.profile.name,
      playerName: sessionState.getState().playerName,
      specialName: this.hero.profile.specialMoveName,
      accentColorHex: this.hero.profile.accentColorHex,
      onPauseOrExit: () => this.togglePause(!this.pauseOpen),
      onToggleTouch: () => {
        sessionState.toggleTouchControls();
        this.virtualPad.setVisible(!resolveTouchControlsVisible());
      }
    });
  }

  private createEventBanner(): void {
    this.eventBannerContainer = this.add.container(GAME_RESOLUTION.WIDTH / 2, 86)
      .setScrollFactor(0).setDepth(1800).setVisible(false);
    const background = this.add.rectangle(0, 0, 980, 64, 0x0f172a, .94).setStrokeStyle(2, 0xfb7185, .9);
    this.eventBannerTitle = this.add.text(0, -12, '', {
      fontFamily: 'monospace', fontSize: '16px', color: '#fda4af', fontStyle: 'bold'
    }).setOrigin(.5);
    this.eventBannerSub = this.add.text(0, 12, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#f8fafc'
    }).setOrigin(.5);
    this.eventBannerContainer.add([background, this.eventBannerTitle, this.eventBannerSub]);
  }

  private showEventBanner(title: string, subtitle: string, durationMs = 3000): void {
    this.eventBannerTitle.setText(title);
    this.eventBannerSub.setText(subtitle);
    this.eventBannerContainer.setVisible(true);
    this.time.delayedCall(durationMs, () =>
      this.eventBannerContainer?.active && this.eventBannerContainer.setVisible(false));
  }

  private createFinaleOverlay(): void {
    this.finaleContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(2400).setVisible(false);
    const shade = this.add.rectangle(640, 360, 1280, 720, 0x020617, .78);
    const panel = this.add.rectangle(640, 360, 900, 430, 0x0f172a, .97)
      .setStrokeStyle(3, 0xf43f5e, .95);
    this.finaleTitle = this.add.text(640, 235, '', {
      fontFamily: 'monospace', fontSize: '30px', color: '#fda4af',
      fontStyle: 'bold', align: 'center'
    }).setOrigin(.5);
    this.finaleBody = this.add.text(640, 365, '', {
      fontFamily: 'monospace', fontSize: '18px', color: '#f8fafc',
      align: 'center', lineSpacing: 10, wordWrap: { width: 800 }
    }).setOrigin(.5);
    const skip = this.add.text(640, 548, 'ENTER — PULAR ENCERRAMENTO (vitória já salva)', {
      fontFamily: 'monospace', fontSize: '13px', color: '#94a3b8'
    }).setOrigin(.5);
    this.finaleContainer.add([shade, panel, this.finaleTitle, this.finaleBody, skip]);
  }

  private togglePause(open: boolean): void {
    if (this.gameOverOpen || this.finaleStarted) return;
    this.pauseOpen = open;
    this.virtualPad?.releaseAll();
    if (!open) {
      this.overlayContainer.removeAll(true).setVisible(false);
      return;
    }
    presentArcadeModal(this, this.overlayContainer, this.modalButtonRects, '⏸ JOGO PAUSADO', '#38bdf8', [
      `Herói: ${this.hero.profile.name}`,
      `Zona: ${this.mapSystem.getZoneAtX(this.hero.groundX).name}`,
      `Pontuação: ${this.score}`
    ], [
      { label: '▶ CONTINUAR (ESC)', color: 0x16a34a, action: () => this.togglePause(false) },
      { label: '↻ REINICIAR FASE 6 (R)', color: 0x0284c7, action: () => this.scene.restart() },
      { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
    ]);
  }

  private triggerGameOver(reason: string): void {
    if (this.gameOverOpen || this.finaleStarted) return;
    this.gameOverOpen = true;
    this.virtualPad.releaseAll();
    presentArcadeModal(this, this.overlayContainer, this.modalButtonRects,
      '💥 GAME OVER — DEPLOY INTERROMPIDO', '#ef4444',
      [`Motivo: ${reason}`, `Herói: ${this.hero.profile.name}`, `Pontuação: ${this.score}`], [
        { label: '↻ TENTAR DE NOVO (ENTER / R)', color: 0x16a34a, action: () => this.scene.restart() },
        { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]);
  }

  private spawnEnemy(kind: Stage01EnemyKind, x: number, y: number): void {
    const enemy = new EnemyEntity(this, `s6-${this.enemySpawnCounter++}`, kind, x, y, this.enemies.length, true);
    enemy.onSpawnProjectile = (config) => this.spawnProjectile(config);
    enemy.setDebugEnabled(this.debugOverlayEnabled);
    this.enemies.push(enemy);
  }

  private spawnProjectile(config: ProjectileConfig): void {
    this.projectiles.push(new ProjectileEntity(this, config));
  }

  private alive(): number {
    return this.enemies.filter((enemy) => !enemy.isDead).length;
  }

  private syncDefeated(): void {
    for (const enemy of this.enemies) {
      if (!enemy.isDead || enemy.countedAsDefeated) continue;
      enemy.countedAsDefeated = true;
      this.defeatedEnemiesCount++;
      this.addComboAndScore(enemy.profile.scoreValue);
    }
  }

  private tickRdmBarrier(dt: number): void {
    if (this.rdmReleased || this.mapSystem.isGateOpen('gate_rdm')) return;
    this.zapCooldownMs = Math.max(0, this.zapCooldownMs - dt * 1000);
    if (Math.abs(this.hero.groundX - 3500) < 70 && this.hero.jumpHeightZ < 48 && this.zapCooldownMs <= 0) {
      this.zapCooldownMs = 850;
      this.hero.receiveDamage(6, 3500, false, this.mapSystem, 'BARREIRA_RDM');
    }
  }

  private releaseRdm(): void {
    if (this.rdmReleased) return;
    this.rdmReleased = true;
    this.mapSystem.setGateOpen('gate_rdm', true);
    this.showEventBanner('🔓 RDM ATENDIDA E LIBERADA', 'Subchefes contidos e sincronização concluída.', 3000);
  }

  private updateProgression(): void {
    this.syncDefeated();
    const heroX = this.hero.groundX;
    const alive = this.alive();
    if (this.progressionState === 'ZONE1_EXPLORE' && heroX >= 420) {
      this.progressionState = 'ZONE1_COMBAT';
      this.setArenaBounds(40, 2100);
      // Duas levas curtas: pressão de elite sem empilhar cinco inimigos ao mesmo tempo.
      this.spawnEnemy('DRONE_500', 760, 585);
      this.spawnEnemy('TROJAN', 1080, 640);
      this.showEventBanner('⚠️ HORDA DE ELITE', 'Drones 500 e Trojans guardam o acesso à alavanca.', 3000);
      return;
    }
    if (this.progressionState === 'ZONE1_COMBAT' && alive === 0 && !this.triggeredEvents.has('z1w2')) {
      this.triggeredEvents.add('z1w2');
      this.spawnEnemy('TROJAN', 1420, 610);
      this.spawnEnemy('TROJAN', 1680, 640);
      this.showEventBanner('⚠️ ÚLTIMA LEVA DE ELITE', 'Mantenha mobilidade: Carlos também consegue abrir espaço.', 2700);
      return;
    }
    if (this.progressionState === 'ZONE1_COMBAT' && alive === 0 && this.triggeredEvents.has('z1w2')) {
      this.progressionState = 'ZONE1_CLEARED';
      this.mapSystem.setGateOpen('gate_zone1', true);
      this.setArenaBounds(40, 4100);
      this.hero.healPercent(40);
      this.showEventBanner('✅ ACESSO LIBERADO', 'Checkpoint restaurado. Zé aguarda no último bloqueio da RDM.', 2700);
      return;
    }
    if (this.progressionState === 'ZONE1_CLEARED' && heroX >= 2300) {
      this.progressionState = 'ZONE2_ENTRY';
      this.showEventBanner('ZONA 2: ÚLTIMO BLOQUEIO DA RDM', 'Contenha os subchefes e aguarde a sincronização com Zé.', 3000);
      return;
    }
    if (this.progressionState === 'ZONE2_ENTRY' && heroX >= 2460) {
      this.progressionState = 'ZONE2_SUBBOSSES';
      this.setArenaBounds(2140, 3440);
      this.npcSupport.triggerZeNetworkBlock({
        designStandX: 3100, groundY: 590,
        lines: [{
          id: 'ze_stage06_rdm',
          text: '🔌 ZÉ DA INFRA: "Último bloqueio da RDM. Contenham os subchefes; sincronizo a liberação."',
          origin: 'suggested', anim: 'clipboard'
        }]
      });
      this.spawnEnemy('TROJAN', 2720, 620);
      this.spawnEnemy('TROJAN', 3180, 640);
      this.showEventBanner('⚠️ SUBCHEFES COMPATÍVEIS', 'Trojan e Drone 500 reutilizam o contrato de combate validado.', 3000);
      return;
    }
    if (this.progressionState === 'ZONE2_SUBBOSSES' && alive === 0) {
      this.progressionState = 'ZONE2_RDM_SYNC';
      this.showEventBanner('⏳ SINCRONIZANDO RDM', 'Zé finaliza o atendimento antes de liberar o corredor.', 2400);
      return;
    }
    if (this.progressionState === 'ZONE2_RDM_SYNC' && !this.npcSupport.isAnyNpcActive()) {
      this.releaseRdm();
      this.progressionState = 'ZONE2_CLEARED';
      this.setArenaBounds(40, 6400);
      this.hero.healPercent(40);
      this.showEventBanner('✅ RDM LIBERADA', 'Energia restaurada. A Alavanca Vermelha permanece bloqueada.', 3000);
      return;
    }
    if (this.progressionState === 'ZONE2_CLEARED' && heroX >= 4620) {
      this.progressionState = 'BOSS_INTRO';
      this.setArenaBounds(4300, 5750);
      this.boss = new ApocalipseZeroDayBossEntity(this, 5360, 610);
      this.boss.onSpawnProjectile = (config) => this.spawnProjectile(config);
      this.showEventBanner('☣ CHEFÃO: APOCALIPSE ZERO-DAY', 'Salte sobre a tempestade marcada e evite os projéteis.', 4000);
      this.time.delayedCall(1200, () => {
        if (this.progressionState === 'BOSS_INTRO') this.progressionState = 'BOSS_FIGHT';
      });
      return;
    }
    if ((this.progressionState === 'BOSS_FIGHT' || this.progressionState === 'BOSS_INTRO') &&
        this.boss?.isDefeated && !this.triggeredEvents.has('boss_down')) {
      this.triggeredEvents.add('boss_down');
      this.progressionState = 'BOSS_DEFEATED';
      this.score += 5000 + Math.round(this.sprintRemainingSec) * 10;
      this.defeatedEnemiesCount++;
      this.projectiles.forEach((projectile) => projectile.isExpired = true);
      this.hero.triggerManualState('VICTORY', 900);
      this.beginFinale();
    }
  }

  private processCombat(dt: number): void {
    const attack = this.hero.getActiveAttack();
    if (attack && attack.swingId !== this.lastSwing) {
      this.lastSwing = attack.swingId;
      for (const enemy of this.enemies) {
        if (!enemy.isDead && enemy.tryReceiveHeroAttack(attack, this.mapSystem)) this.addComboAndScore(25);
      }
      if (this.boss && !this.boss.isDefeated && this.boss.tryReceiveHeroAttack(attack, this.mapSystem)) {
        this.addComboAndScore(50);
      }
    }
    const heroRect = this.hero.getHurtBoxRect();
    for (const projectile of this.projectiles) {
      if (projectile.isExpired) continue;
      projectile.update(dt);
      if (Math.abs(projectile.groundY - this.hero.groundY) <= 30 &&
          Phaser.Geom.Intersects.RectangleToRectangle(projectile.getHitRect(), heroRect)) {
        this.hero.receiveDamage(projectile.config.damage, projectile.x, false, this.mapSystem, 'PROJETIL_ZERO_DAY');
        projectile.isExpired = true;
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => {
      if (!projectile.isExpired) return true;
      projectile.destroy();
      return false;
    });
    this.enemies = this.enemies.filter((enemy) => {
      if (!enemy.readyToRemove) return true;
      enemy.destroy();
      return false;
    });
    this.syncDefeated();
  }

  private addComboAndScore(points: number): void {
    this.comboCount++;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboResetTimerMs = 2600;
    this.score += Math.round(points * Math.min(3, 1 + Math.floor(this.comboCount / 4) * .25));
  }

  private updateCamera(immediate = false): void {
    const focus = Phaser.Math.Clamp(this.hero.groundX - GAME_RESOLUTION.WIDTH * .38,
      this.camMinX, Math.max(this.camMinX, this.camMaxX - GAME_RESOLUTION.WIDTH));
    this.cameras.main.scrollX = immediate ? focus : Phaser.Math.Linear(this.cameras.main.scrollX, focus, .12);
    this.cameras.main.scrollY = 0;
  }

  private switchHero(id: HeroId): void {
    if (this.pauseOpen || this.gameOverOpen || this.finaleStarted) return;
    sessionState.setSelectedHero(id);
    const { groundX: x, groundY: y } = this.hero;
    this.hero.destroy();
    this.hero = new HeroEntity(this, getHeroProfile(id), x, y, sessionState.getState().playerName);
    this.rebuildTopHud();
  }

  private beginFinale(): void {
    if (this.finaleStarted) return;
    this.finaleStarted = true;
    this.finaleSkipReadyAt = this.time.now + 1200;
    this.progressionState = 'FINALE';
    this.sprintRemainingSec = Math.max(0, this.sprintRemainingSec);
    sessionState.markCampaignCompleted(this.score);
    this.victoryPersisted = true;
    this.virtualPad.releaseAll();
    this.setArenaBounds(4300, 6400);
    this.finaleContainer.setVisible(true);
    this.runFinale(this.finaleToken, 0);
  }

  private runFinale(token: number, index: number): void {
    if (token !== this.finaleToken || !this.finaleStarted) return;
    const sequence: Array<{ step: Stage06FinaleStep; title: string; body: string; duration: number }> = [
      { step: 'STABILIZE', title: 'AMEAÇA CONTIDA', body: 'Ondas interrompidas.\nEstabilizando o ambiente de produção…', duration: 900 },
      { step: 'RDM_ATTENDED', title: 'RDM ATENDIDA', body: 'Último bloqueio encerrado.\nZé confirma a liberação segura.', duration: 900 },
      { step: 'LEVER_UNLOCKED', title: 'ALAVANCA VERMELHA LIBERADA', body: 'A arena está estável.\nAproximação autorizada.', duration: 850 },
      { step: 'HERO_APPROACH', title: 'EQUIPE BUGBUSTERS', body: `${this.hero.profile.name} representa o time no acionamento final.`, duration: 1100 },
      { step: 'LEVER_ACTIVATED', title: 'ALAVANCA ACIONADA', body: 'Deploy confirmado.', duration: 800 },
      { step: 'DEPLOY', title: 'DEPLOY', body: 'Publicando a entrega final…', duration: 850 },
      { step: 'PROCESSING', title: 'PROCESSANDO', body: 'Validando integridade, crédito e rastreabilidade…', duration: 1000 },
      { step: 'COIN_FLIGHT', title: 'MOEDA ALADA', body: 'Transferindo o valor para a conta do cliente…', duration: 1250 },
      { step: 'CREDITED', title: 'CRÉDITO NA CONTA', body: '✓ Transação confirmada\n✓ Valor disponível para o cliente', duration: 1050 },
      { step: 'CELEBRATION', title: 'ENTREGA CONCLUÍDA', body: 'Robério • Carlos • Mark\nUma equipe, uma campanha, uma vitória.', duration: 1100 },
      { step: 'CAMPAIGN_RESULT', title: 'RESULTADO DA CAMPANHA',
        body: `Herói: ${this.hero.profile.name}\nPontuação real: ${this.score}\nInimigos derrotados: ${this.defeatedEnemiesCount}\nTempo real: ${this.formatTime(this.gameplayMs)}\nCombo máximo: ${this.maxCombo}`,
        duration: 1800 },
      { step: 'CREDITS', title: 'BUGBUSTERS', body: 'A Batalha pela Antecipação\n\nObrigado por jogar.\nPLAC • PRODEB • Time BUGBUSTERS', duration: 1700 }
    ];
    if (index >= sequence.length) return this.finishFinale();
    const item = sequence[index];
    this.setFinaleStep(item.step);
    this.finaleTitle.setText(item.title);
    this.finaleBody.setText(item.body);
    if (item.step === 'LEVER_UNLOCKED') this.mapSystem.setGateOpen('gate_lever', true);
    if (item.step === 'HERO_APPROACH') {
      this.tweens.add({ targets: this.hero, groundX: 5860, groundY: 620, duration: 850, ease: 'Sine.easeInOut' });
    }
    if (item.step === 'LEVER_ACTIVATED') {
      this.lever.setFrame('lever_activated');
      this.cameras.main.flash(220, 244, 63, 94);
    }
    if (item.step === 'COIN_FLIGHT') this.playCoinFlight();
    if (item.step === 'CREDITED') this.cameras.main.flash(300, 34, 197, 94);
    this.time.delayedCall(item.duration, () => this.runFinale(token, index + 1));
  }

  private playCoinFlight(): void {
    this.coin?.destroy();
    this.coin = this.add.sprite(420, 400, 'shared_items_atlas', 'winged_coin_01')
      .setScrollFactor(0).setDepth(2500).setScale(1.05);
    if (this.anims.exists('items:winged_coin')) this.coin.play('items:winged_coin');
    const accountPanel = this.add.rectangle(940, 400, 180, 260, 0x082f49, .96)
      .setScrollFactor(0).setDepth(2499).setStrokeStyle(3, 0x22d3ee);
    const accountText = this.add.text(940, 400, 'CONTA\nDO CLIENTE', {
      fontFamily: 'monospace', fontSize: '18px', color: '#67e8f9', align: 'center', fontStyle: 'bold'
    }).setOrigin(.5).setScrollFactor(0).setDepth(2500);
    this.tweens.add({
      targets: this.coin, x: 940, y: 400, scale: .58, duration: 1050, ease: 'Sine.easeInOut',
      onComplete: () => {
        this.coin?.setVisible(false);
        this.time.delayedCall(1100, () => {
          accountPanel.destroy();
          accountText.destroy();
        });
      }
    });
  }

  private setFinaleStep(step: Stage06FinaleStep): void {
    this.finaleStep = step;
    if (!this.finaleStepsVisited.includes(step)) this.finaleStepsVisited.push(step);
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_FINALE_EVIDENCE__ = {
      step,
      steps: [...this.finaleStepsVisited],
      victoryPersisted: this.victoryPersisted,
      score: this.score,
      defeatedEnemies: this.defeatedEnemiesCount,
      gameplayMs: this.gameplayMs,
      heroId: this.hero.profile.id
    };
  }

  private skipFinale(): void {
    if (!this.finaleStarted) return;
    this.setFinaleStep('COMPLETE');
    this.finishFinale();
  }

  private finishFinale(): void {
    if (this.progressionState === 'STAGE_COMPLETED') return;
    if (!this.victoryPersisted) {
      sessionState.markCampaignCompleted(this.score);
      this.victoryPersisted = true;
    }
    this.finaleToken++;
    this.setFinaleStep('COMPLETE');
    this.progressionState = 'STAGE_COMPLETED';
    // Adia a troca de cena para o loop do Phaser (chamadas via CDP/eval não disparam start síncrono).
    this.time.delayedCall(0, () => {
      if (this.scene.isActive()) this.scene.start(SCENE_KEYS.MAIN_MENU);
    });
  }

  private formatTime(ms: number): string {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  private exposeHook(): void {
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_STAGE06__ = {
      getState: () => ({
        stage: 6, progressionState: this.progressionState, finaleStep: this.finaleStep,
        finaleStepsVisited: [...this.finaleStepsVisited], finaleStarted: this.finaleStarted,
        victoryPersisted: this.victoryPersisted,
        heroId: this.hero.profile.id, heroX: Math.round(this.hero.groundX), heroY: Math.round(this.hero.groundY),
        heroZ: Math.round(this.hero.jumpHeightZ), hp: this.hero.hp, maxHp: this.hero.maxHp,
        score: this.score, sprintRemainingSec: Number(this.sprintRemainingSec.toFixed(1)),
        activeEnemies: this.alive(), defeatedEnemiesCount: this.defeatedEnemiesCount,
        enemies: this.enemies.filter((enemy) => !enemy.isDead).map((enemy) => ({
          id: enemy.id, kind: enemy.profile.kind, x: Math.round(enemy.groundX),
          y: Math.round(enemy.groundY), hp: enemy.hp, state: enemy.state
        })),
        bossHp: this.boss?.hp ?? null, bossMaxHp: this.boss?.maxHp ?? BOSS_APOCALIPSE_BALANCE.maxHp,
        bossX: this.boss ? Math.round(this.boss.groundX) : null,
        bossY: this.boss ? Math.round(this.boss.groundY) : null,
        bossState: this.boss?.state ?? null, bossDefeated: this.boss?.isDefeated ?? false,
        rdmReleased: this.rdmReleased,
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1'),
          rdm: this.mapSystem.isGateOpen('gate_rdm'),
          lever: this.mapSystem.isGateOpen('gate_lever')
        },
        leverFrame: this.lever.frame.name,
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        gameOverOpen: this.gameOverOpen, gameplayMs: this.gameplayMs, pauseOpen: this.pauseOpen,
        ze: this.npcSupport.getState('ze'),
        npcEvents: this.npcSupport.getTelemetry(this.cameras.main.scrollX, GAME_RESOLUTION.WIDTH),
        session: { ...sessionState.getState() }
      }),
      skipFinale: () => this.skipFinale(),
      startFinaleForTest: () => {
        if (this.finaleStarted) return;
        this.progressionState = 'BOSS_DEFEATED';
        this.score += 5000;
        this.beginFinale();
      },
      defeatBossForTest: () => this.boss?.tryReceiveHeroAttack({
        swingId: 999999, state: 'SPECIAL', damage: 9999, knockbackX: 0,
        isKnockdown: true, isStun: false, propBreakPower: 999,
        centerGroundY: this.boss.groundY, depthToleranceY: 999,
        hitRect: this.boss.getHurtBoxRect()
      }, this.mapSystem),
      getTouchPad: () => ({
        ...this.virtualPad.getGeometry(),
        held: this.inputAdapter.touchSource.getHeldCommands(),
        canvasScale: this.scale.displaySize.width / GAME_RESOLUTION.WIDTH
      }),
      setSettingForTest: (key: string, value: unknown) =>
        (settingsStore.set as (setting: string, settingValue: unknown) => void)(key, value)
    };
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, .05);
    const input = this.inputAdapter.update();
    if (input.justPressed.has('PAUSE')) {
      if (!this.gameOverOpen && !this.finaleStarted) this.togglePause(!this.pauseOpen);
      return;
    }
    if (!this.pauseOpen && !this.gameOverOpen && !this.finaleStarted) this.gameplayMs += Math.min(deltaMs, 100);
    if (this.pauseOpen || this.gameOverOpen) return;
    if (this.finaleStarted) {
      this.hero.update(dt, input, this.mapSystem);
      this.updateCamera();
      return;
    }
    this.sprintRemainingSec = Math.max(0, this.sprintRemainingSec - dt);
    if (this.sprintRemainingSec <= 0) return this.triggerGameOver('O cronômetro da Sprint zerou antes do deploy.');
    if (this.comboResetTimerMs > 0 && (this.comboResetTimerMs -= deltaMs) <= 0) this.comboCount = 0;
    this.applyArena();
    this.hero.update(dt, input, this.mapSystem);
    if (this.hero.isDefeated || this.hero.hp <= 0) return this.triggerGameOver('O herói ficou sem energia na batalha final.');
    for (const enemy of this.enemies) if (!enemy.isDead) enemy.update(dt, this.hero, this.enemies, this.mapSystem);
    if (this.boss && !this.boss.isDefeated) this.boss.update(dt, this.hero, this.mapSystem);
    this.tickRdmBarrier(dt);
    this.processCombat(dt);
    this.updateProgression();
    this.updateCamera();
    this.mapSystem.syncDistantOpenings(this.cameras.main.scrollX);
    this.npcSupport.update(Math.min(deltaMs, 100));
    const showGo = ['ZONE1_EXPLORE', 'ZONE1_CLEARED', 'ZONE2_ENTRY', 'ZONE2_CLEARED'].includes(this.progressionState);
    this.topBar.updateGameplayMetrics({
      hp: this.hero.hp, maxHp: this.hero.maxHp, score: this.score, comboCount: this.comboCount,
      sprintRemainingSec: this.sprintRemainingSec, sprintClockFrozen: false,
      showGoArrow: showGo, goPromptText: 'Avance para o deploy ➔',
      bossVisible: Boolean(this.boss && !this.boss.isDefeated),
      bossName: STAGE_06_CONFIG.bossDisplayName,
      bossHp: this.boss?.hp ?? 0, bossMaxHp: this.boss?.maxHp ?? BOSS_APOCALIPSE_BALANCE.maxHp
    });
  }
}
