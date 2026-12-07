import Phaser from 'phaser';
import { BOSS_GENIO_BALANCE } from '../config/bossGenioBalance';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import { HeroEntity } from '../entities/HeroEntity';
import { EnemyEntity, Stage01EnemyKind } from '../entities/EnemyEntity';
import { GenioCorrompidoBossEntity } from '../entities/GenioCorrompidoBossEntity';
import { ProjectileConfig, ProjectileEntity } from '../entities/ProjectileEntity';
import { InputAdapter } from '../input/InputAdapter';
import { ArenaBoundsController } from '../systems/ArenaBoundsController';
import { NpcSupportSystem } from '../systems/NpcSupportSystem';
import type { NpcEventContext } from '../systems/npc/NpcEventController';
import { sessionState } from '../systems/SessionStateSystem';
import { settingsStore } from '../systems/SettingsStore';
import { StageMapSystem } from '../systems/StageMapSystem';
import { STAGE_05_CONFIG } from '../stages/campaignStageConfig';
import { presentArcadeModal } from '../ui/ArcadeOverlayPanel';
import { StageClearOverlay } from '../ui/StageClearOverlay';
import { TopBarUI } from '../ui/TopBarUI';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';
import {
  isTouchPrimaryDevice,
  resolveTouchControlsVisible,
  subscribeMobileLifecycle
} from '../mobile/MobileEnvironment';

export type Stage05ProgressionState =
  | 'STAGE_START' | 'ZONE1_EXPLORE' | 'ZONE1_COMBAT' | 'ZONE1_CLEARED'
  | 'ZONE2_ENTRY' | 'ZONE2_JOAO_EVENT' | 'ZONE2_RDM_BLOCKED' | 'ZONE2_CLEARED'
  | 'ZONE3_ARENA' | 'BOSS_INTRO' | 'BOSS_FIGHT' | 'BOSS_DEFEATED'
  | 'STAGE_VICTORY' | 'STAGE_COMPLETED';

/** Fase 5 — Portal das Registradoras. Reusa integralmente a engine das fases anteriores. */
export class Stage05Scene extends Phaser.Scene {
  private inputAdapter!: InputAdapter;
  private topBar!: TopBarUI;
  private virtualPad!: VirtualPadOverlay;
  private mapSystem!: StageMapSystem;
  private npcSupport!: NpcSupportSystem;
  private hero!: HeroEntity;
  private arena!: ArenaBoundsController;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private boss: GenioCorrompidoBossEntity | null = null;
  private enemySpawnCounter = 0;
  private clonedParasites = new Set<string>();
  private parasiteCloneSpawns = 0;
  private readonly parasiteCloneCap = 4;

  public progressionState: Stage05ProgressionState = 'STAGE_START';
  private triggeredEvents = new Set<string>();
  private rdmReleased = false;
  private consentGranted = false;
  private zapCooldownMs = 0;
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private gameplayMs = 0;
  private sprintRemainingSec = STAGE_05_CONFIG.sprintSeconds;
  private camMinX = 0;
  private camMaxX = 1980;
  private lastSwing = -1;

  private eventBannerContainer!: Phaser.GameObjects.Container;
  private eventBannerTitle!: Phaser.GameObjects.Text;
  private eventBannerSub!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private modalButtonRects: Array<{ label: string; x: number; y: number; w: number; h: number }> = [];
  private pauseOpen = false;
  private victoryOpen = false;
  private gameOverOpen = false;
  private clearHandedOff = false;
  private stageClear: StageClearOverlay | null = null;
  private debugOverlayEnabled = false;

  constructor() {
    super({ key: SCENE_KEYS.STAGE_05 });
  }

  public create(): void {
    this.inputAdapter = new InputAdapter(this);
    this.enemies = [];
    this.projectiles = [];
    this.boss = null;
    this.enemySpawnCounter = 0;
    this.parasiteCloneSpawns = 0;
    this.clonedParasites.clear();
    this.triggeredEvents.clear();
    this.rdmReleased = false;
    this.consentGranted = false;
    this.pauseOpen = this.victoryOpen = this.gameOverOpen = this.clearHandedOff = false;
    this.stageClear = null;
    this.progressionState = 'STAGE_START';
    this.score = sessionState.getState().campaignScore;
    this.comboCount = this.maxCombo = this.defeatedEnemiesCount = this.gameplayMs = 0;
    this.sprintRemainingSec = STAGE_05_CONFIG.sprintSeconds;

    this.mapSystem = new StageMapSystem(this, STAGE_05_CONFIG.mapKey, STAGE_05_CONFIG.defaultAtlasKey);
    this.npcSupport = new NpcSupportSystem(this, () => this.buildNpcContext());
    this.arena = new ArenaBoundsController(40, 1980);
    this.setArenaBounds(40, 1980);
    this.mapSystem.setGateOpen('gate_zone1', false, true);
    this.mapSystem.setGateOpen('gate_rdm', false, true);
    this.mapSystem.setGateOpen('gate_stage05_exit', false, true);

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.cameras.main.setBackgroundColor('#071128');
    this.cameras.main.setBounds(0, 0, worldW, GAME_RESOLUTION.HEIGHT);
    const state = sessionState.getState();
    const spawn = this.mapSystem.mapData.playerSpawn;
    this.hero = new HeroEntity(this, getHeroProfile(state.selectedHeroId), spawn.x, spawn.y, state.playerName);
    this.hero.onFallIntoHazard = (haz, damage) =>
      this.showEventBanner(`⚠️ QUEDA: ${haz.label.toUpperCase()}`, `-${damage} HP. Salte sobre as aberturas da Ponte de Dados.`, 2600);

    this.rebuildTopHud();
    this.createEventBanner();
    this.overlayContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(2200).setVisible(false);
    this.virtualPad = new VirtualPadOverlay(this, this.inputAdapter.touchSource, resolveTouchControlsVisible(), {
      onPause: () => this.togglePause(!this.pauseOpen),
      isInputAllowed: () => !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen
    });
    this.setupMobileLifecycle();
    this.setupKeys();

    this.progressionState = 'ZONE1_EXPLORE';
    this.showEventBanner('FASE 5: PORTAL DAS REGISTRADORAS', 'Atravesse a Ponte de Dados rumo à Núclea, CERC e B3.', 3400);
    this.exposeHook();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stageClear?.destroy();
      this.inputAdapter.destroy();
      this.topBar?.destroy();
      this.virtualPad?.destroy();
      this.mapSystem.destroy();
      this.npcSupport.destroy();
      this.hero?.destroy();
      this.enemies.forEach((e) => e.destroy());
      this.projectiles.forEach((p) => p.destroy());
      this.boss?.destroy();
    });
    this.updateCamera(true);
  }

  private setupKeys(): void {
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
    this.input.keyboard?.on('keydown-M', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) this.scene.start(SCENE_KEYS.MAIN_MENU);
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.victoryOpen) this.stageClear?.requestContinue('keyboard');
      else if (this.gameOverOpen) this.scene.restart();
      else if (this.pauseOpen) this.togglePause(false);
      else if (this.progressionState === 'STAGE_VICTORY') this.completeStage();
    });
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
    const unsub = subscribeMobileLifecycle((reason) => {
      if (!this.virtualPad || !this.scene.isActive(SCENE_KEYS.STAGE_05)) return;
      this.virtualPad.releaseAll();
      const auto = reason === 'portrait' || reason === 'hidden' || (reason === 'blur' && isTouchPrimaryDevice());
      if (auto && !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen) this.togglePause(true);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsub);
  }

  private rebuildTopHud(): void {
    this.topBar?.destroy();
    this.topBar = new TopBarUI(this, {
      title: STAGE_05_CONFIG.title,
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
    this.eventBannerContainer = this.add.container(GAME_RESOLUTION.WIDTH / 2, 86).setScrollFactor(0).setDepth(1800).setVisible(false);
    const bg = this.add.rectangle(0, 0, 980, 64, 0x0f172a, .94).setStrokeStyle(2, 0x22d3ee, .9);
    this.eventBannerTitle = this.add.text(0, -12, '', { fontFamily: 'monospace', fontSize: '16px', color: '#67e8f9', fontStyle: 'bold' }).setOrigin(.5);
    this.eventBannerSub = this.add.text(0, 12, '', { fontFamily: 'monospace', fontSize: '12px', color: '#f8fafc' }).setOrigin(.5);
    this.eventBannerContainer.add([bg, this.eventBannerTitle, this.eventBannerSub]);
  }

  private showEventBanner(title: string, subtitle: string, durationMs = 3000): void {
    this.eventBannerTitle.setText(title);
    this.eventBannerSub.setText(subtitle);
    this.eventBannerContainer.setVisible(true);
    this.time.delayedCall(durationMs, () => this.eventBannerContainer?.active && this.eventBannerContainer.setVisible(false));
  }

  private togglePause(open: boolean): void {
    if (this.victoryOpen || this.gameOverOpen) return;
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
      { label: '↻ REINICIAR FASE 5 (R)', color: 0x0284c7, action: () => this.scene.restart() },
      { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
    ]);
  }

  private triggerGameOver(reason: string): void {
    if (this.gameOverOpen || this.victoryOpen) return;
    this.gameOverOpen = true;
    this.virtualPad.releaseAll();
    presentArcadeModal(this, this.overlayContainer, this.modalButtonRects, '💥 GAME OVER — PORTAL CORROMPIDO', '#ef4444',
      [`Motivo: ${reason}`, `Herói: ${this.hero.profile.name}`, `Pontuação: ${this.score}`], [
        { label: '↻ TENTAR DE NOVO (ENTER / R)', color: 0x16a34a, action: () => this.scene.restart() },
        { label: '⌂ MENU (M)', color: 0x991b1b, action: () => this.scene.start(SCENE_KEYS.MAIN_MENU) }
      ]);
  }

  private completeStage(): void {
    if (this.victoryOpen) return;
    this.progressionState = 'STAGE_COMPLETED';
    this.victoryOpen = true;
    this.virtualPad.releaseAll();
    this.score += Math.round(this.sprintRemainingSec) * 10;
    sessionState.noteStageClear(this.score, 5);
    this.stageClear = new StageClearOverlay(this, {
      stageNumber: 5, score: this.score, defeatedEnemies: this.defeatedEnemiesCount,
      gameplayMs: this.gameplayMs, heroId: this.hero.profile.id
    }, () => this.continueAfterClear());
  }

  private continueAfterClear(): void {
    if (this.clearHandedOff) return;
    this.clearHandedOff = true;
    this.stageClear?.destroy();
    this.stageClear = null;
    this.scene.start(STAGE_05_CONFIG.nextSceneKey ?? SCENE_KEYS.MAIN_MENU);
  }

  private spawnEnemy(kind: Stage01EnemyKind, x: number, y: number, clone = false): void {
    const id = `s5-${clone ? 'clone-' : ''}${this.enemySpawnCounter++}`;
    const enemy = new EnemyEntity(this, id, kind, x, y, this.enemies.length, true);
    enemy.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
    enemy.setDebugEnabled(this.debugOverlayEnabled);
    this.enemies.push(enemy);
  }

  private spawnProjectile(cfg: ProjectileConfig): void {
    this.projectiles.push(new ProjectileEntity(this, cfg));
  }

  private alive(): number {
    return this.enemies.filter((e) => !e.isDead).length;
  }

  private syncDefeated(): void {
    for (const enemy of this.enemies) {
      if (enemy.isDead && !enemy.countedAsDefeated) {
        enemy.countedAsDefeated = true;
        this.defeatedEnemiesCount++;
        this.addComboAndScore(enemy.profile.scoreValue);
      }
    }
  }

  /** Parasita provisório: cada original duplica uma vez com teto global de quatro clones. */
  private tickParasiteDuplication(): void {
    if (this.parasiteCloneSpawns >= this.parasiteCloneCap) return;
    for (const enemy of [...this.enemies]) {
      if (enemy.isDead || enemy.profile.kind !== 'DUPLICITY_PARASITE' || enemy.id.includes('clone')) continue;
      if (enemy.hp > enemy.maxHp * .55 || this.clonedParasites.has(enemy.id)) continue;
      this.clonedParasites.add(enemy.id);
      // Um clone por original — evita empilhar com a onda do João.
      const count = Math.min(1, this.parasiteCloneCap - this.parasiteCloneSpawns);
      for (let i = 0; i < count; i++) {
        this.parasiteCloneSpawns++;
        this.spawnEnemy('DUPLICITY_PARASITE', enemy.groundX + 56, enemy.groundY + 12, true);
      }
      this.showEventBanner('♊ DUPLICAÇÃO DETECTADA', `Parasitas clonados: ${this.parasiteCloneSpawns}/${this.parasiteCloneCap}.`, 1900);
      if (this.parasiteCloneSpawns >= this.parasiteCloneCap) break;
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
    this.showEventBanner('🔓 RDM LIBERADA', 'Colisor, risco e arco visual foram desativados juntos.', 2800);
  }

  private updateProgression(): void {
    this.syncDefeated();
    const hx = this.hero.groundX;
    const alive = this.alive();

    if (this.progressionState === 'ZONE1_EXPLORE' && hx >= 420) {
      this.progressionState = 'ZONE1_COMBAT';
      this.spawnEnemy('DUPLICITY_PARASITE', 780, 600);
      this.spawnEnemy('DUPLICITY_PARASITE', 1240, 640);
      this.showEventBanner('⚠️ PARASITAS DE DUPLICIDADE', 'A aparência é provisória; contenha os clones e evite as aberturas.', 3000);
      return;
    }
    if (this.progressionState === 'ZONE1_COMBAT' && alive === 0) {
      this.progressionState = 'ZONE1_CLEARED';
      this.mapSystem.setGateOpen('gate_zone1', true);
      this.setArenaBounds(40, 4150);
      this.showEventBanner('✅ PONTE DE DADOS LIBERADA', 'Entre na Câmara dos Cofres.', 2500);
      return;
    }
    if (this.progressionState === 'ZONE1_CLEARED' && hx >= 2300) {
      this.progressionState = 'ZONE2_ENTRY';
      this.showEventBanner('ZONA 2: CÂMARA DOS COFRES', 'João amplia o escopo; Zé protege a RDM.', 2700);
      return;
    }
    if (this.progressionState === 'ZONE2_ENTRY' && hx >= 2440) {
      this.progressionState = 'ZONE2_JOAO_EVENT';
      this.setArenaBounds(2140, 3420);
      this.npcSupport.triggerJoaoScopeStorm({
        designStandX: 2700, groundY: 590,
        onSpawnBalloon: (cfg) => this.spawnProjectile(cfg),
        onMechanicsComplete: () => {
          this.spawnEnemy('DUPLICITY_PARASITE', 2850, 620);
          this.spawnEnemy('DUPLICITY_PARASITE', 3180, 640);
        },
        onCompleted: () => undefined
      });
      this.showEventBanner('📱 JOÃO: ESCOPO EM MOVIMENTO', 'Desvie dos balões e estabilize o cofre.', 2800);
      return;
    }
    if (this.progressionState === 'ZONE2_JOAO_EVENT' && this.npcSupport.joaoMechanicsDone && alive === 0) {
      this.npcSupport.markGameplayClear('joao');
      this.progressionState = 'ZONE2_RDM_BLOCKED';
      this.setArenaBounds(2140, 3460);
      this.npcSupport.triggerZeNetworkBlock({
        designStandX: 3260, groundY: 590,
        lines: [{
          id: 'ze_stage05_rdm',
          text: '🔌 ZÉ DA INFRA: "RDM bloqueada até o consentimento do Banco Parceiro. O arco e o colisor ficam ativos juntos."',
          origin: 'suggested', anim: 'clipboard'
        }]
      });
      this.npcSupport.triggerBancoConsentSupport({
        designStandX: 3040, groundY: 610,
        onGrantShield: () => {
          this.consentGranted = true;
          this.hero.activateConsentKeyBuff(10000);
          this.releaseRdm();
        }
      });
      this.showEventBanner('🛡️ CONSENTIMENTO NECESSÁRIO', 'Banco Parceiro entra como suporte — não como chefão.', 3200);
      return;
    }
    if (this.progressionState === 'ZONE2_RDM_BLOCKED' && this.rdmReleased && !this.npcSupport.isAnyNpcActive()) {
      this.progressionState = 'ZONE2_CLEARED';
      this.setArenaBounds(40, 6400);
      this.showEventBanner('✅ COFRES LIBERADOS', 'Os NPCs saíram. Avance ao Núcleo do Portal.', 2800);
      return;
    }
    if (this.progressionState === 'ZONE2_CLEARED' && hx >= 4620 && !this.npcSupport.isAnyNpcActive()) {
      this.progressionState = 'BOSS_INTRO';
      this.setArenaBounds(4300, 6120);
      this.boss = new GenioCorrompidoBossEntity(this, 5480, 610);
      this.boss.onSpawnProjectile = (cfg) => this.spawnProjectile(cfg);
      this.showEventBanner('📖 CHEFÃO: O GÊNIO CORROMPIDO', 'Salte sobre o portal marcado e desvie dos pergaminhos.', 3900);
      this.time.delayedCall(1200, () => {
        if (this.progressionState === 'BOSS_INTRO') this.progressionState = 'BOSS_FIGHT';
      });
      return;
    }
    if ((this.progressionState === 'BOSS_FIGHT' || this.progressionState === 'BOSS_INTRO') &&
        this.boss?.isDefeated && !this.triggeredEvents.has('boss_down')) {
      this.triggeredEvents.add('boss_down');
      this.progressionState = 'BOSS_DEFEATED';
      this.score += 3000;
      this.defeatedEnemiesCount++;
      this.projectiles.forEach((p) => p.isExpired = true);
      this.mapSystem.setGateOpen('gate_stage05_exit', true);
      this.setArenaBounds(4300, 6400);
      this.hero.triggerManualState('VICTORY', 850);
      this.showEventBanner('🎉 GÊNIO CORROMPIDO DERROTADO (+3000)', 'O Portal foi restaurado. Avance até a saída.', 3500);
      this.time.delayedCall(800, () => {
        if (this.progressionState === 'BOSS_DEFEATED') this.progressionState = 'STAGE_VICTORY';
      });
    }
    if ((this.progressionState === 'BOSS_DEFEATED' || this.progressionState === 'STAGE_VICTORY') && hx >= 6280) {
      this.completeStage();
    }
  }

  private processCombat(dt: number): void {
    const attack = this.hero.getActiveAttack();
    if (attack && attack.swingId !== this.lastSwing) {
      this.lastSwing = attack.swingId;
      for (const enemy of this.enemies) {
        if (!enemy.isDead && enemy.tryReceiveHeroAttack(attack, this.mapSystem)) this.addComboAndScore(25);
      }
      if (this.boss && !this.boss.isDefeated && this.boss.tryReceiveHeroAttack(attack, this.mapSystem)) this.addComboAndScore(50);
    }
    const heroRect = this.hero.getHurtBoxRect();
    for (const projectile of this.projectiles) {
      if (projectile.isExpired) continue;
      projectile.update(dt);
      if (Math.abs(projectile.groundY - this.hero.groundY) <= 30 &&
          Phaser.Geom.Intersects.RectangleToRectangle(projectile.getHitRect(), heroRect)) {
        if (projectile.config.stunsHero) this.hero.applyScopeBalloonStun(1200);
        this.hero.receiveDamage(projectile.config.damage, projectile.x, false, this.mapSystem,
          projectile.config.stunsHero ? 'BALAO_DE_ESCOPO' : 'PROJETIL');
        projectile.isExpired = true;
      }
    }
    this.projectiles = this.projectiles.filter((p) => {
      if (!p.isExpired) return true;
      p.destroy();
      return false;
    });
    this.enemies = this.enemies.filter((e) => {
      if (!e.readyToRemove) return true;
      e.destroy();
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
    if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) return;
    sessionState.setSelectedHero(id);
    const { groundX: x, groundY: y } = this.hero;
    this.hero.destroy();
    this.hero = new HeroEntity(this, getHeroProfile(id), x, y, sessionState.getState().playerName);
    this.rebuildTopHud();
  }

  private exposeHook(): void {
    (window as unknown as Record<string, unknown>).__BUGBUSTERS_STAGE05__ = {
      getState: () => ({
        stage: 5, progressionState: this.progressionState, heroId: this.hero.profile.id,
        heroX: Math.round(this.hero.groundX), heroY: Math.round(this.hero.groundY),
        heroZ: Math.round(this.hero.jumpHeightZ), hp: this.hero.hp, maxHp: this.hero.maxHp,
        score: this.score, sprintRemainingSec: Number(this.sprintRemainingSec.toFixed(1)),
        activeEnemies: this.alive(), defeatedEnemiesCount: this.defeatedEnemiesCount,
        enemies: this.enemies.filter((e) => !e.isDead).map((e) => ({
          id: e.id, kind: e.profile.kind, x: Math.round(e.groundX), y: Math.round(e.groundY), hp: e.hp, state: e.state
        })),
        parasiteCloneSpawns: this.parasiteCloneSpawns, parasiteCloneCap: this.parasiteCloneCap,
        bossHp: this.boss?.hp ?? null, bossMaxHp: this.boss?.maxHp ?? BOSS_GENIO_BALANCE.maxHp,
        bossX: this.boss ? Math.round(this.boss.groundX) : null,
        bossY: this.boss ? Math.round(this.boss.groundY) : null,
        bossState: this.boss?.state ?? null, bossDefeated: this.boss?.isDefeated ?? false,
        rdmReleased: this.rdmReleased, consentGranted: this.consentGranted,
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1'),
          rdm: this.mapSystem.isGateOpen('gate_rdm'),
          exit: this.mapSystem.isGateOpen('gate_stage05_exit')
        },
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        victoryOpen: this.victoryOpen, gameOverOpen: this.gameOverOpen,
        gameplayMs: this.gameplayMs, stageClear: this.stageClear?.snapshot() ?? null,
        pauseOpen: this.pauseOpen, joao: this.npcSupport.getState('joao'),
        ze: this.npcSupport.getState('ze'), banco: this.npcSupport.getState('banco'),
        npcEvents: this.npcSupport.getTelemetry(this.cameras.main.scrollX, GAME_RESOLUTION.WIDTH)
      }),
      getTouchPad: () => ({
        ...this.virtualPad.getGeometry(),
        held: this.inputAdapter.touchSource.getHeldCommands(),
        canvasScale: this.scale.displaySize.width / GAME_RESOLUTION.WIDTH
      }),
      setSettingForTest: (key: string, value: unknown) =>
        (settingsStore.set as (k: string, v: unknown) => void)(key, value)
    };
  }

  public update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, .05);
    const input = this.inputAdapter.update();
    if (input.justPressed.has('PAUSE')) {
      if (!this.victoryOpen && !this.gameOverOpen) this.togglePause(!this.pauseOpen);
      return;
    }
    if (!this.pauseOpen && !this.victoryOpen && !this.gameOverOpen) this.gameplayMs += Math.min(deltaMs, 100);
    if (this.victoryOpen) this.stageClear?.update(deltaMs, input.justPressed.has('CONFIRM'));
    if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) return;

    if (this.progressionState !== 'STAGE_VICTORY' && this.progressionState !== 'STAGE_COMPLETED') {
      this.sprintRemainingSec = Math.max(0, this.sprintRemainingSec - dt);
      if (this.sprintRemainingSec <= 0) return this.triggerGameOver('O cronômetro da Sprint zerou no Portal.');
    }
    if (this.comboResetTimerMs > 0 && (this.comboResetTimerMs -= deltaMs) <= 0) this.comboCount = 0;

    this.applyArena();
    this.hero.update(dt, input, this.mapSystem);
    if (this.hero.isDefeated || this.hero.hp <= 0) return this.triggerGameOver('O herói ficou sem energia no Portal.');
    for (const enemy of this.enemies) if (!enemy.isDead) enemy.update(dt, this.hero, this.enemies, this.mapSystem);
    if (this.boss && !this.boss.isDefeated) this.boss.update(dt, this.hero, this.mapSystem);
    this.tickParasiteDuplication();
    this.tickRdmBarrier(dt);
    this.processCombat(dt);
    this.updateProgression();
    this.updateCamera();
    this.mapSystem.syncDistantOpenings(this.cameras.main.scrollX);
    this.npcSupport.update(Math.min(deltaMs, 100));

    const showGo = ['ZONE1_EXPLORE', 'ZONE1_CLEARED', 'ZONE2_ENTRY', 'ZONE2_CLEARED', 'STAGE_VICTORY'].includes(this.progressionState);
    this.topBar.updateGameplayMetrics({
      hp: this.hero.hp, maxHp: this.hero.maxHp, score: this.score, comboCount: this.comboCount,
      sprintRemainingSec: this.sprintRemainingSec, sprintClockFrozen: false, showGoArrow: showGo,
      goPromptText: this.progressionState === 'STAGE_VICTORY' ? 'Saída liberada' : 'Avance pelo Portal ➔',
      bossVisible: Boolean(this.boss && !this.boss.isDefeated), bossName: 'O GÊNIO CORROMPIDO',
      bossHp: this.boss?.hp ?? 0, bossMaxHp: this.boss?.maxHp ?? BOSS_GENIO_BALANCE.maxHp
    });
  }
}
