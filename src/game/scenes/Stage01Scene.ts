import Phaser from 'phaser';
import { BOSS_TIMEOUT_BALANCE } from '../config/bossBalanceConfig';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { getHeroProfile, HeroId } from '../config/heroesConfig';
import {
  HERO_REFERENCE_VISIBLE_HEIGHT_PX,
  WORLD_CHARACTER_SCALES,
  WORLD_OBJECT_SCALES
} from '../config/worldScaleConfig';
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
import type { NpcEventContext } from '../systems/npc/NpcEventController';
import { ArenaBoundsController, ensureHeroInViewport } from '../systems/ArenaBoundsController';
import { sessionState } from '../systems/SessionStateSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { TopBarUI } from '../ui/TopBarUI';
import { StageClearOverlay } from '../ui/StageClearOverlay';
import { VirtualPadOverlay } from '../ui/VirtualPadOverlay';
import {
  isCompactViewport,
  isTouchPrimaryDevice,
  resolveTouchControlsVisible,
  subscribeMobileLifecycle
} from '../mobile/MobileEnvironment';
import { settingsStore } from '../systems/SettingsStore';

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
  private inspectFreeRoam = false;
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimerMs = 0;
  private defeatedEnemiesCount = 0;
  private gameplayMs = 0;
  private sprintRemainingSec = 220; // Faixa arcade ~3m40s (GDD 3-5 min por fase)
  private sprintFreezeRemainingMs = 0;

  // Limites dinâmicos de câmera horizontal (R03-C4: efetivos, derivados do ArenaBoundsController)
  private camMinX = 0;
  private camMaxX = 1800;
  private arena!: ArenaBoundsController;
  /** Telemetria da invariante "jogador sempre acessível" (R03-C4). */
  private viewportGuardActivations = 0;
  private arenaRecoveryFrames = 0;
  private maxHeroOffscreenFrames = 0;
  private heroOffscreenFrames = 0;
  private pickupLog: Array<{ type: string; atMs: number }> = [];

  // Banners de eventos e overlays de Pausa / Vitória / Game Over
  private eventBannerContainer!: Phaser.GameObjects.Container;
  private eventBannerTitle!: Phaser.GameObjects.Text;
  private eventBannerSub!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private pauseOpen = false;
  private victoryOpen = false;
  private stageClear: StageClearOverlay | null = null;
  private clearHandedOff = false;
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

  // Prancha Comparativa de Escala (Seção 5 — 19 elementos sobre o mesmo plano de referência)
  private scaleBoardContainer!: Phaser.GameObjects.Container;
  private scaleBoardOpen = false;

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
    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboResetTimerMs = 0;
    this.defeatedEnemiesCount = 0;
    this.sprintRemainingSec = 220;
    this.sprintFreezeRemainingMs = 0;

    const H = GAME_RESOLUTION.HEIGHT;

    // 1. Constrói o cenário modular a partir do sistema de mapas JSON + Atlas RGBA R03-C2
    this.mapSystem = new StageMapSystem(this, 'stage01_map', 'stage01_c2_arch_atlas');
    this.mapSystem.onPropDroppedItem = (itemType, x, groundY) => {
      this.spawnCollectible(itemType, x, groundY);
      this.addComboAndScore(40);
    };

    this.npcSupport = new NpcSupportSystem(this, () => this.buildNpcContext());

    const worldW = this.mapSystem.mapData.dimensions.authoredWorldWidth;
    this.viewportGuardActivations = 0;
    this.arenaRecoveryFrames = 0;
    this.maxHeroOffscreenFrames = 0;
    this.heroOffscreenFrames = 0;
    this.pickupLog = [];
    this.arena = new ArenaBoundsController(0, 2100);
    this.setArenaBounds(0, 2100); // Bloqueado na Zona 1 até concluir os confrontos obrigatórios

    // Configura estado inicial imediato dos portões dinâmicos (CLOSED / OPEN)
    this.mapSystem.setGateOpen('gate_zone1_barrier', false, true);
    this.mapSystem.setGateOpen('gate_zone2_boom', false, true);
    this.mapSystem.setGateOpen('gate_zone3_arena', true, true); // Aberto para permitir entrada na esplanada PRODEB
    this.mapSystem.setGateOpen('gate_stage01_exit', false, true);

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
    this.hero.onFallIntoHazard = (haz, dmg) => {
      this.showEventBanner(
        `⚠️ QUEDA AMBIENTAL: ${haz.label.toUpperCase()}!`,
        `Você sofreu -${dmg} HP e retornou à posição segura (${haz.safeRespawn.x}, ${haz.safeRespawn.y})! Salte (ESPAÇO) para transpor buracos!`,
        3200
      );
    };

    // Itens iniciais estrategicamente posicionados no cenário (alinhados aos corredores livres)
    this.spawnCollectible('MOEDA_ALADA', 510, 560);
    this.spawnCollectible('MOEDA_ALADA', 1420, 636);
    this.spawnCollectible('MOEDA_ALADA', 2460, 535);
    this.spawnCollectible('CAFE_EXPRESSO', 4620, 595);

    this.updateHorizontalCamera(true);

    // 3. HUD Arcade completo (compacto em celulares)
    this.hudCompact = isCompactViewport(this);
    this.rebuildTopHud();
    this.createEventBanner();
    this.createModalOverlayContainer();

    this.virtualPad = new VirtualPadOverlay(
      this,
      this.inputAdapter.touchSource,
      resolveTouchControlsVisible(),
      {
        onPause: () => this.togglePauseModal(!this.pauseOpen),
        isInputAllowed: () => !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen
      }
    );
    this.setupMobileLifecycle();

    // 4. Camadas de Depuração (F3 = Colisões | F4 = Prancha Comparativa de Escala | TAB = Inspetor)
    this.createExplicitDebugHud();
    this.createHeroTechnicalInspector();
    this.createScaleCalibrationBoard();

    this.input.keyboard?.on('keydown-F3', () => {
      this.toggleWorldDebugMode();
    });
    this.input.keyboard?.on('keydown-F4', () => {
      this.toggleScaleCalibrationBoard();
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
      if (this.victoryOpen) {
        this.advanceHeroSelect();
      } else if (this.pauseOpen || this.gameOverOpen) {
        this.scene.start(SCENE_KEYS.CHARACTER_SELECT);
      }
    });
    this.input.keyboard?.on('keydown-M', () => {
      if (this.pauseOpen || this.victoryOpen || this.gameOverOpen) {
        this.scene.start(SCENE_KEYS.MAIN_MENU);
      }
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.victoryOpen) {
        this.stageClear?.requestContinue('keyboard');
      } else if (this.gameOverOpen) {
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
      'Avance pela via comercial rumo à Sede PRODEB e contenha os bugs dos bueiros de fibra óptica!',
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
      this.stageClear?.destroy();
      this.stageClear = null;
      this.hero.destroy();
      this.enemies.forEach((e) => e.destroy());
      this.boss?.destroy();
      this.projectiles.forEach((p) => p.destroy());
      this.collectibles.forEach((c) => c.destroy());
    });
  }

  /**
   * R03-C4: o NOVO alvo de arena nunca exclui o herói. Expansões são imediatas; restrições são aplicadas
   * como "catraca" (ver ArenaBoundsController). Enemies usam o limite-alvo (sempre alcançável).
   */
  private setArenaBounds(minX: number, maxX: number): void {
    this.arena.setTarget(minX, maxX, this.hero ? this.hero.groundX : null);
    this.applyEffectiveArenaBounds();

    // Blindagem anti-softlock: garante que nenhum inimigo vivo permaneça inacessível fora da arena ativa
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      if (enemy.groundX < minX + 32 || enemy.groundX > maxX - 32) {
        const clampedX = Phaser.Math.Clamp(enemy.groundX, minX + 48, maxX - 48);
        const band = this.mapSystem.getWalkableYRangeAtX(clampedX);
        const safeY = Phaser.Math.Clamp(enemy.groundY, band.minY + 18, band.maxY - 18);
        enemy.groundX = clampedX;
        enemy.groundY = safeY;
      }
    }
  }

  private applyEffectiveArenaBounds(): void {
    this.camMinX = this.arena.minX;
    this.camMaxX = this.arena.maxX;
    this.mapSystem.setActiveHorizontalBounds(this.arena.minX, this.arena.maxX);
  }

  /** Contexto de viewport/arena fornecido aos NPCs de evento (posições sempre compatíveis com a janela visível). */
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

  private aliveEnemyCount(): number {
    return this.enemies.filter((e) => !e.isDead).length;
  }

  /**
   * Última defesa da invariante: se, por QUALQUER causa (knockback, arena, hazard), o herói estiver fora do
   * intervalo caminhável efetivo, ele é conduzido de volta para dentro de forma suave (sem teleporte, sem
   * desligar colisão) e a ocorrência é contabilizada para telemetria.
   */
  private recoverHeroIfOutsideArena(dtSeconds: number): void {
    const halfW = HERO_FOOT_BOX.WIDTH / 2;
    const side = this.mapSystem.arenaOutsideSide(this.hero.groundX, halfW);
    if (side === 0) return;
    this.arenaRecoveryFrames += 1;
    const pull = Math.max(2, 420 * dtSeconds);
    this.hero.groundX += -side * pull;
    this.hero.syncTransforms();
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
        heroFallingInHazard: this.hero.isFallingInHazard,
        heroFallCount: this.hero.fallCount,
        hp: this.hero.hp,
        maxHp: this.hero.maxHp,
        score: this.score,
        comboCount: this.comboCount,
        maxCombo: this.maxCombo,
        sprintRemainingSec: Number(this.sprintRemainingSec.toFixed(1)),
        sprintClockFrozen: this.sprintFreezeRemainingMs > 0,
        activeEnemies: this.enemies.filter((e) => !e.isDead).length,
        defeatedEnemiesCount: this.defeatedEnemiesCount,
        enemies: this.enemies
          .filter((e) => !e.isDead)
          .map((e) => ({
            id: e.id,
            kind: e.profile.kind,
            x: Math.round(e.groundX),
            y: Math.round(e.groundY),
            hp: e.hp,
            state: e.state
          })),
        bossHp: this.boss?.hp ?? null,
        bossMaxHp: this.boss?.maxHp ?? BOSS_TIMEOUT_BALANCE.maxHp,
        bossX: this.boss ? Math.round(this.boss.groundX) : null,
        bossY: this.boss ? Math.round(this.boss.groundY) : null,
        bossState: this.boss?.state ?? null,
        bossDefeated: this.boss?.isDefeated ?? false,
        camScrollX: this.cameras.main.scrollX,
        camBounds: { minX: this.camMinX, maxX: this.camMaxX },
        arena: this.arena.snapshot(),
        invariants: {
          heroScreenX: Math.round(this.hero.groundX - this.cameras.main.scrollX),
          heroOnScreen:
            this.hero.groundX >= this.cameras.main.scrollX &&
            this.hero.groundX <= this.cameras.main.scrollX + GAME_RESOLUTION.WIDTH,
          viewportGuardActivations: this.viewportGuardActivations,
          arenaRecoveryFrames: this.arenaRecoveryFrames,
          maxHeroOffscreenFrames: this.maxHeroOffscreenFrames
        },
        damageLog: this.hero.damageLog,
        npcEvents: this.npcSupport.getTelemetry(this.cameras.main.scrollX, GAME_RESOLUTION.WIDTH),
        npcFlags: {
          joaoActive: this.npcSupport.joaoActive,
          joaoMechanicsDone: this.npcSupport.joaoMechanicsDone,
          renataActive: this.npcSupport.renataActive,
          renataRewardDelivered: this.npcSupport.renataRewardDelivered,
          rdmStrikeActive: this.npcSupport.rdmStrikeActive,
          rdmStrikeStarted: this.npcSupport.rdmStrikeStarted,
          placSupportUsed: this.npcSupport.placSupportUsed,
          joaoGameplayClear: this.npcSupport.joaoGameplayClear,
          joaoStateAtGameplayRelease: this.npcSupport.joaoStateAtGameplayRelease
        },
        van: this.npcSupport.getVanTelemetry(),
        lastVan: this.npcSupport.lastVan,
        npcLifecycle: {
          joao: this.npcSupport.getState('joao'),
          renata: this.npcSupport.getState('renata'),
          luciano: this.npcSupport.getState('luciano')
        },
        zone: this.mapSystem.getZoneAtX(this.hero.groundX).name,
        gates: {
          zone1: this.mapSystem.isGateOpen('gate_zone1_barrier'),
          zone1State: this.mapSystem.getGateState('gate_zone1_barrier'),
          zone2: this.mapSystem.isGateOpen('gate_zone2_boom'),
          zone2State: this.mapSystem.getGateState('gate_zone2_boom'),
          zone3Arena: this.mapSystem.isGateOpen('gate_zone3_arena'),
          zone3ArenaState: this.mapSystem.getGateState('gate_zone3_arena'),
          exit: this.mapSystem.isGateOpen('gate_stage01_exit'),
          exitState: this.mapSystem.getGateState('gate_stage01_exit')
        },
        collectibles: this.collectibles
          .filter((c) => !c.collected)
          .map((c) => ({ type: c.itemType, x: Math.round(c.x) })),
        pickedUp: this.pickupLog,
        destructibles: this.mapSystem.getDestructibleStates(),
        debugEnabled: this.debugOverlayEnabled,
        scaleBoardOpen: this.scaleBoardOpen,
        pauseOpen: this.pauseOpen,
        modalButtons: this.modalButtonRects,
        victoryOpen: this.victoryOpen,
        gameOverOpen: this.gameOverOpen,
        gameplayMs: this.gameplayMs,
        stageClear: this.stageClear?.snapshot() ?? null
      }),
      getTextOrientationAudit: () => {
        // Percorre TODA a árvore de display (inclusive containers) e mede a transformação de mundo de cada Text.
        const out: Array<{ text: string; worldA: number; worldD: number; mirrored: boolean; worldX: number; worldY: number; visible: boolean }> = [];
        const tmp = new Phaser.GameObjects.Components.TransformMatrix();
        const walk = (objs: Phaser.GameObjects.GameObject[]): void => {
          for (const o of objs) {
            if (o instanceof Phaser.GameObjects.Text) {
              const m = o.getWorldTransformMatrix(tmp);
              out.push({
                text: o.text,
                worldA: Number(m.a.toFixed(4)),
                worldD: Number(m.d.toFixed(4)),
                mirrored: m.a * m.d < 0 || m.a < 0,
                worldX: Math.round(m.tx * 10) / 10,
                worldY: Math.round(m.ty * 10) / 10,
                visible: o.visible
              });
            }
            if (o instanceof Phaser.GameObjects.Container) {
              walk(o.list as Phaser.GameObjects.GameObject[]);
            }
          }
        };
        walk(this.children.list as Phaser.GameObjects.GameObject[]);
        return out;
      },
      getNpcEventLog: () => this.npcSupport.eventLog,
      getTouchPad: () => ({
        ...this.virtualPad.getGeometry(),
        held: this.inputAdapter.touchSource.getHeldCommands(),
        canvasScale: this.scale.displaySize.width / GAME_RESOLUTION.WIDTH,
        compactHud: this.hudCompact
      }),
      setSettingForTest: (key: string, value: unknown) => {
        (settingsStore.set as (k: string, v: unknown) => void)(key, value);
      },
      getFacingAudit: () => ({
        hero: this.hero.getFacingDebug(),
        enemies: this.enemies.filter((e) => !e.isDead).map((e) => e.getFacingDebug())
      }),
      switchHero: (id: HeroId) => this.switchHeroInPlace(id),
      teleportHero: (x: number, y: number) => {
        const clamped = this.mapSystem.resolveHeroMovement(
          x,
          y,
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
      setArenaBoundsForTest: (minX: number, maxX: number) => {
        this.setArenaBounds(minX, maxX);
      },
      setInspectFreeRoam: (enabled: boolean) => {
        this.inspectFreeRoam = enabled;
        if (enabled) {
          this.setArenaBounds(0, this.mapSystem.mapData.dimensions.authoredWorldWidth);
        }
      },
      setGateOpenForTest: (gateId: string, open: boolean, immediate = false) => {
        this.mapSystem.setGateOpen(gateId, open, immediate);
      },
      setVirtualControls: (opts: {
        left?: boolean;
        right?: boolean;
        up?: boolean;
        down?: boolean;
        run?: boolean;
        jump?: boolean;
        attack?: boolean;
        special?: boolean;
      }) => {
        const ts = this.inputAdapter.touchSource;
        ts.setCommandState('MOVE_LEFT', Boolean(opts.left));
        ts.setCommandState('MOVE_RIGHT', Boolean(opts.right));
        ts.setCommandState('MOVE_UP', Boolean(opts.up));
        ts.setCommandState('MOVE_DOWN', Boolean(opts.down));
        ts.setCommandState('RUN', Boolean(opts.run));
        ts.setCommandState('JUMP', Boolean(opts.jump));
        ts.setCommandState('ATTACK', Boolean(opts.attack));
        ts.setCommandState('SPECIAL', Boolean(opts.special));
      },
      clearVirtualControls: () => {
        this.inputAdapter.touchSource.clearAll();
      },
      damageAllEnemies: (dmg: number) => {
        for (const enemy of this.enemies) {
          if (!enemy.isDead) {
            enemy.applyDamage(dmg, 40, false, this.mapSystem);
            if (enemy.isDead) {
              this.defeatedEnemiesCount += 1;
              this.addComboAndScore(enemy.profile.scoreValue);
            }
          }
        }
      },
      damageBoss: (dmg: number) => {
        if (this.boss && !this.boss.isDefeated) {
          this.boss.applyDamage(dmg, 30, this.mapSystem);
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
      toggleDebugF3: (force?: boolean) => {
        if (force !== undefined && this.debugOverlayEnabled !== force) {
          this.toggleWorldDebugMode();
        } else if (force === undefined) {
          this.toggleWorldDebugMode();
        }
      },
      toggleScaleBoard: (force?: boolean) => {
        this.toggleScaleCalibrationBoard(force);
      },
      stepSceneMs: (ms: number) => {
        const steps = Math.max(1, Math.round(ms / 16.67));
        for (let i = 0; i < steps; i++) {
          this.time.now += 16.67;
          this.update(this.time.now, 16.67);
        }
      },
      restartStage: () => this.restartStageCleanly(),
      previewEmergency: (
        input: Parameters<NpcSupportSystem['previewEmergency']>[0],
        persistMs = 0
      ) => this.npcSupport.previewEmergency(input, persistMs)
    };
  }

  private hudCompact = false;
  private modalButtonRects: Array<{ label: string; x: number; y: number; w: number; h: number }> = [];

  /** Ciclo de vida mobile: pausa automática (retrato/ocultar/perda de foco em toque), soltar entradas, HUD compacto. */
  private setupMobileLifecycle(): void {
    this.hudCompact = isCompactViewport(this);
    const unsub = subscribeMobileLifecycle((reason) => {
      if (!this.virtualPad || !this.scene.isActive(SCENE_KEYS.STAGE_01)) return;
      this.virtualPad.releaseAll();
      const autoPause =
        reason === 'portrait' || reason === 'hidden' || (reason === 'blur' && isTouchPrimaryDevice());
      if (autoPause && !this.pauseOpen && !this.victoryOpen && !this.gameOverOpen && this.hero) {
        this.togglePauseModal(true);
      }
    });
    const onResize = (): void => {
      const compact = isCompactViewport(this);
      if (compact !== this.hudCompact && this.topBar) {
        this.hudCompact = compact;
        this.rebuildTopHud();
      }
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsub();
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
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
        const next = !resolveTouchControlsVisible();
        settingsStore.set('touchControlsMode', next ? 'on' : 'off');
        this.virtualPad.setVisible(next);
        this.rebuildTopHud();
      },
      compact: this.hudCompact,
      touchControlsVisible: resolveTouchControlsVisible()
    });
    this.syncTopHudMetrics();
  }

  private syncTopHudMetrics(): void {
    if (!this.topBar || !this.hero) return;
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
      bossMaxHp: this.boss?.maxHp ?? BOSS_TIMEOUT_BALANCE.maxHp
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
    this.virtualPad?.releaseAll();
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
    this.virtualPad?.releaseAll();
    const timeBonus = Math.round(this.sprintRemainingSec) * 10;
    this.score += timeBonus;
    sessionState.noteStageClear(this.score, 1);
    this.stageClear?.destroy();
    this.stageClear = new StageClearOverlay(
      this,
      {
        stageNumber: 1,
        score: this.score,
        defeatedEnemies: this.defeatedEnemiesCount,
        gameplayMs: this.gameplayMs,
        heroId: this.hero.profile.id
      },
      () => this.advanceToStage02()
    );
  }

  private triggerGameOver(reason: string): void {
    if (this.gameOverOpen || this.victoryOpen) return;
    this.gameOverOpen = true;
    this.virtualPad?.releaseAll();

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
    this.modalButtonRects = [];

    // R03-C4: layout de toque (alvos >= 44-48 px CSS efetivos e fontes legíveis) quando o dispositivo é de toque
    // ou o canvas está reduzido; desktop mantém o layout original (card 740x440, botões 440x36).
    const scale = this.scale.displaySize.width / W;
    const touchLayout = isTouchPrimaryDevice() || scale < 0.9;
    const cardW = touchLayout ? 1160 : 740;
    const cardH = touchLayout ? 700 : 440;
    const cardTop = H / 2 - cardH / 2;
    const bh = touchLayout ? Math.min(96, Math.max(52, Math.ceil(48 / Math.max(scale, 0.01)))) : 36;
    const pitch = touchLayout ? bh + 10 : 46;
    const bw = touchLayout ? 800 : 440;
    const titleSize = touchLayout ? 34 : 24;
    const bodySize = touchLayout ? 22 : 14;
    const btnSize = touchLayout ? 24 : 14;
    const titleY = touchLayout ? cardTop + 44 : H / 2 - 165;
    const bodyY = touchLayout ? cardTop + 150 : H / 2 - 75;
    const btnY0 = touchLayout ? cardTop + 250 + bh / 2 : H / 2 + 40;

    const backdrop = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.85).setInteractive();
    const card = this.add
      .rectangle(W / 2, H / 2, cardW, cardH, 0x0f172a, 0.97)
      .setStrokeStyle(3, 0xfacc15, 1);

    const titleTxt = this.add
      .text(W / 2, titleY, header, {
        fontFamily: 'monospace',
        fontSize: `${titleSize}px`,
        color: headerColor,
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const bodyTxt = this.add
      .text(W / 2, bodyY, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: `${bodySize}px`,
        color: '#f8fafc',
        align: 'center',
        lineSpacing: touchLayout ? 10 : 8,
        wordWrap: touchLayout ? { width: cardW - 80 } : undefined
      })
      .setOrigin(0.5);

    // Causa raiz (R03-C4): filhos de container não herdam scrollFactor no HIT-TEST; com a câmera rolada (hero longe do X=0)
    // a área clicável/tocável ficava deslocada por scrollX. Todos os filhos do modal precisam de scrollFactor 0.
    [backdrop, card, titleTxt, bodyTxt].forEach((o) => o.setScrollFactor(0));
    this.overlayContainer.add([backdrop, card, titleTxt, bodyTxt]);

    buttons.forEach((btn, idx) => {
      const by = btnY0 + idx * pitch;
      const bRect = this.add
        .rectangle(W / 2, by, bw, bh, btn.color, 0.94)
        .setStrokeStyle(1.5, 0xf8fafc, 0.85)
        .setInteractive({ useHandCursor: true });
      const bTxt = this.add
        .text(W / 2, by, btn.label, {
          fontFamily: 'monospace',
          fontSize: `${btnSize}px`,
          color: '#ffffff',
          fontStyle: 'bold'
        })
        .setOrigin(0.5);

      bRect.on('pointerover', () => bRect.setStrokeStyle(2.5, 0xfacc15, 1));
      bRect.on('pointerout', () => bRect.setStrokeStyle(1.5, 0xf8fafc, 0.85));
      bRect.on('pointerdown', btn.action);
      this.modalButtonRects.push({ label: btn.label, x: W / 2, y: by, w: bw, h: bh });

      bRect.setScrollFactor(0);
      bTxt.setScrollFactor(0);
      this.overlayContainer.add([bRect, bTxt]);
    });
  }

  private restartStageCleanly(): void {
    this.scene.restart();
  }

  /** Preserva herói, identificação e pontuação e abre a Fase 2. Uma vez só. */
  private advanceToStage02(): void {
    if (this.clearHandedOff) return;
    this.clearHandedOff = true;
    this.stageClear?.destroy();
    this.stageClear = null;
    sessionState.noteStageClear(this.score, 1);
    this.scene.start(SCENE_KEYS.STAGE_02);
  }

  private advanceHeroSelect(): void {
    sessionState.noteStageClear(this.score);
    this.scene.start(SCENE_KEYS.CHARACTER_SELECT);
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

  private handleBossTimeFreeze(heroCaughtInWave = true): void {
    this.sprintFreezeRemainingMs = BOSS_TIMEOUT_BALANCE.timeFreeze.sprintFreezeMs;
    this.cameras.main.flash(220, 34, 211, 238, true);
    if (heroCaughtInWave) {
      this.showEventBanner(
        '❄️ PODER TEMPORAL: AMPULHETA DO TIMEOUT!',
        'O relógio da Sprint congelou e sua velocidade caiu por 3.2s! Ataque quando a ampulheta exaurir!',
        3200
      );
    } else {
      this.showEventBanner(
        '⚡ ESQUIVA PERFEITA DA ONDA TEMPORAL!',
        'Relógio congelado, mas você escapou da lentidão! Aproveite a exaustão do chefão (1.5x dano)!',
        3200
      );
    }
  }

  private triggerLucianoRdmSupport(): boolean {
    const scroll = this.cameras.main.scrollX;
    const heroOnLeftHalf = this.hero.groundX < scroll + GAME_RESOLUTION.WIDTH / 2;
    const started = this.npcSupport.triggerLucianoRdmArmoredStrike({
      designStandX: heroOnLeftHalf ? scroll + GAME_RESOLUTION.WIDTH - 300 : scroll + 330,
      activeEnemies: this.enemies,
      mapSystem: this.mapSystem
    });
    if (started) {
      this.showEventBanner(
        '🚓 RDM AUTORIZADA! LUCIANO (PO) EM CAMPO!',
        'O blindado segue a faixa da rua, sem usar a calçada nem a posição do herói.',
        3400
      );
    }
    return started;
  }

  // ---------------------------------------------------------------------------
  // Máquina de Estados de Progressão da Fase 1 (Seção 18)
  // ---------------------------------------------------------------------------

  private advanceProgressionTo(next: Stage01ProgressionState): void {
    this.progressionState = next;
  }

  private syncDefeatedEnemiesMetrics(): void {
    for (const enemy of this.enemies) {
      if (enemy.isDead && !enemy.countedAsDefeated) {
        enemy.countedAsDefeated = true;
        this.defeatedEnemiesCount += 1;
        this.addComboAndScore(enemy.profile.scoreValue);
      }
    }
  }

  private updateProgressionStateMachine(): void {
    this.syncDefeatedEnemiesMetrics();
    if (this.inspectFreeRoam) return;
    const hx = this.hero.groundX;
    const aliveEnemies = this.enemies.filter((e) => !e.isDead).length;

    // 1. Exploração da Zona 1 -> Confronto 1 (Bueiros de fibra óptica da Cafeteria)
    if (
      this.progressionState === 'ZONE1_EXPLORE' &&
      hx >= 440 &&
      !this.triggeredEvents.has('z1_wave1')
    ) {
      this.triggeredEvents.add('z1_wave1');
      this.advanceProgressionTo('ZONE1_COMBAT');
      this.setArenaBounds(40, 1620);

      this.spawnEnemyFromManhole('SYNTAX_BUG', 860, 560);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 980, 636);
      this.spawnEnemyFromManhole('HTTP_400', 1120, 586);

      this.showEventBanner(
        '⚠️ SURTO NO BUEIRO DE FIBRA ÓPTICA!',
        'Bugs de Sintaxe e Erros 400 emergiram na rua comercial! Cuidado com o bueiro aberto!',
        3000
      );
      return;
    }

    // 2. Segunda onda da Zona 1 (Calçadão leste + Hidrante próximo ao muro da PRODEB)
    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1_wave1') &&
      !this.triggeredEvents.has('z1_wave2') &&
      (aliveEnemies === 0 || hx >= 1220)
    ) {
      this.triggeredEvents.add('z1_wave2');
      this.setArenaBounds(440, 2090);

      this.spawnEnemyFromManhole('SYNTAX_BUG', 1480, 558);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 1620, 642);
      this.spawnEnemyFromManhole('HTTP_400', 1760, 572);
      this.spawnEnemyFromManhole('HTTP_400', 1860, 628);

      this.showEventBanner(
        '⚠️ REFORÇOS NO ACESSO AO ESTACIONAMENTO!',
        'Dica: Quebre o hidrante na calçada para lançar um gêiser contra os inimigos!',
        3000
      );
      return;
    }

    // 3. Liberação da Zona 1 -> Abre Portão Deslizante para o Estacionamento (Zona 2)
    if (
      this.progressionState === 'ZONE1_COMBAT' &&
      this.triggeredEvents.has('z1_wave2') &&
      aliveEnemies === 0
    ) {
      this.advanceProgressionTo('ZONE1_CLEARED');
      this.mapSystem.setGateOpen('gate_zone1_barrier', true);
      this.setArenaBounds(0, 4450);
      this.showEventBanner(
        '✅ ZONA 1 LIBERADA!',
        'O portão deslizante do Estacionamento está abrindo! Siga a seta GO! ➔',
        2800
      );
      return;
    }

    // 4. Entrada na Zona 2 (Estacionamento)
    if (this.progressionState === 'ZONE1_CLEARED' && hx >= 2200) {
      this.advanceProgressionTo('ZONE2_ENTRY');
      this.showEventBanner(
        'ZONA 2: ESTACIONAMENTO & DOCA DE SERVIÇOS',
        'Contorne as vagas 78–80 pelos corredores norte/sul ou entre os veículos!',
        2800
      );
      return;
    }

    // 5. Evento Obrigatório de João (Client) + Mudança de Escopo
    if (
      (this.progressionState === 'ZONE2_ENTRY' || this.progressionState === 'ZONE1_CLEARED') &&
      hx >= 2420 &&
      !this.triggeredEvents.has('z2_joao_event')
    ) {
      this.triggeredEvents.add('z2_joao_event');
      this.advanceProgressionTo('ZONE2_JOAO_EVENT');
      this.setArenaBounds(2180, 3880);

      this.npcSupport.triggerJoaoScopeStorm({
        designStandX: 2940,
        groundY: 626,
        onSpawnBalloon: (projCfg) => this.spawnProjectile(projCfg),
        // Mecânica (balões + bugs extras): linha do tempo original, independente da permanência narrativa do NPC.
        onMechanicsComplete: () => {
          if (this.progressionState === 'ZONE2_JOAO_EVENT') {
            this.advanceProgressionTo('ZONE2_COMBAT');
          }
          // Spawns posicionados estritamente nos corredores livres ao redor das vagas
          this.spawnEnemyFromManhole('SYNTAX_BUG', 2480, 516);
          this.spawnEnemyFromManhole('SYNTAX_BUG', 2840, 648);
          this.spawnEnemyFromManhole('REQ_SPAMMER', 3240, 514);
          this.spawnEnemyFromManhole('HTTP_400', 3440, 640);
        },
        shouldExitEarly: () => this.aliveEnemyCount() === 0
      });

      this.showEventBanner(
        '📢 JOÃO APARECEU: MUDANÇA DE ESCOPO!',
        'Desvie dos Balões de Escopo atordoantes! Novos bugs e Spammers surgiram no pátio!',
        3500
      );
      return;
    }

    // 6. Suporte Obrigatório de Renata (AM) + Onda Final do Estacionamento
    if (
      (this.progressionState === 'ZONE2_COMBAT' || this.progressionState === 'ZONE2_JOAO_EVENT') &&
      this.triggeredEvents.has('z2_joao_event') &&
      !this.triggeredEvents.has('z2_renata_support') &&
      // R03-C4: espera a mecânica do João concluir e o João sair de cena (sem sobrepor NPCs)
      this.npcSupport.joaoMechanicsDone &&
      aliveEnemies === 0
    ) {
      this.npcSupport.markGameplayClear('joao');
      this.triggeredEvents.add('z2_renata_support');
      this.advanceProgressionTo('ZONE2_RENATA_SUPPORT');
      this.setArenaBounds(2580, 4450);

      this.npcSupport.triggerRenataKanbanSupport({
        designStandX: 3820,
        groundY: 620,
        onDropSupply: (itemType, cx, cy) => this.spawnCollectible(itemType, cx, cy),
        shouldExitEarly: () => this.aliveEnemyCount() === 0
      });

      // Segunda onda na pista da Doca de Serviços (fora dos veículos)
      this.spawnEnemyFromManhole('REQ_SPAMMER', 3840, 642);
      this.spawnEnemyFromManhole('REQ_SPAMMER', 4120, 622);
      this.spawnEnemyFromManhole('HTTP_400', 4020, 520);
      this.spawnEnemyFromManhole('SYNTAX_BUG', 3780, 650);

      this.showEventBanner(
        '☕ SUPORTE DA RENATA (AM): CAFÉ EXPRESSO!',
        'Renata entregou Cafés Expressos (+35% HP) no corredor da doca! Contenha os bugs!',
        3500
      );
      return;
    }

    // 7. Liberação da Cancela da Zona 3 (Guarita e Portaria PRODEB)
    if (
      this.progressionState === 'ZONE2_RENATA_SUPPORT' &&
      this.triggeredEvents.has('z2_renata_support') &&
      aliveEnemies === 0
    ) {
      this.advanceProgressionTo('ZONE3_UNLOCKED');
      this.mapSystem.setGateOpen('gate_zone2_boom', true);
      this.setArenaBounds(0, this.mapSystem.mapData.dimensions.authoredWorldWidth);

      this.showEventBanner(
        '✅ CANCELA DA PORTARIA ABERTA!',
        'Avance para a Zona 3: Guarita e Sede Oficial da PRODEB! GO! ➔',
        3000
      );
      return;
    }

    // 8. Entrada na Arena da Portaria -> Fechamento do Portão e Apresentação do Capitão Timeout
    if (
      this.progressionState === 'ZONE3_UNLOCKED' &&
      hx >= 4540 &&
      !this.triggeredEvents.has('z3_entry')
    ) {
      this.triggeredEvents.add('z3_entry');
      this.advanceProgressionTo('ZONE3_ARENA_ENTRY');
    }

    if (
      (this.progressionState === 'ZONE3_ARENA_ENTRY' ||
        this.progressionState === 'ZONE3_UNLOCKED') &&
      hx >= 4960 &&
      !this.triggeredEvents.has('z3_boss_spawn')
    ) {
      this.triggeredEvents.add('z3_boss_spawn');
      this.advanceProgressionTo('BOSS_INTRO');

      // Bloqueia o portão da esplanada atrás do herói e ejeta sobreposição
      this.mapSystem.setGateOpen('gate_zone3_arena', false);
      const safeHero = this.mapSystem.ejectFromClosingGateIfOverlapping(
        'gate_zone3_arena',
        this.hero.groundX,
        this.hero.groundY,
        HERO_FOOT_BOX.WIDTH,
        1
      );
      this.hero.groundX = safeHero.x;
      this.hero.groundY = safeHero.y;
      this.setArenaBounds(4890, 6390);

      this.boss = new CapitaoTimeoutBossEntity(this, 5780, 590);
      this.boss.setDebugEnabled(this.debugOverlayEnabled);
      this.boss.onTimeFreezeTriggered = (heroCaughtInWave) =>
        this.handleBossTimeFreeze(heroCaughtInWave);
      this.boss.onSpawnProjectile = (projCfg) => this.spawnProjectile(projCfg);

      // Dois guardas iniciais na esplanada PRODEB
      this.spawnEnemyFromManhole('SYNTAX_BUG', 5260, 540);
      this.spawnEnemyFromManhole('HTTP_400', 5380, 646);

      this.showEventBanner(
        '⏳ CHEFÃO DA FASE 1: CAPITÃO TIMEOUT!',
        'Portão trancado na Sede PRODEB! Leia os telegráficos no piso, salte ou esquive da onda temporal!',
        4000
      );

      this.time.delayedCall(1000, () => {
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

      // Encerra imediatamente projéteis pendentes para evitar dano pós-vitória
      for (const proj of this.projectiles) {
        proj.isExpired = true;
      }

      // Elimina eventuais minions remanescentes na arena
      for (const enemy of this.enemies) {
        if (!enemy.isDead) {
          enemy.applyDamage(999, 80, false, this.mapSystem);
        }
      }
      this.syncDefeatedEnemiesMetrics();

      // Abre o portão final da Fase 1 e expande o limite até o fim do mapa
      this.mapSystem.setGateOpen('gate_stage01_exit', true);
      this.setArenaBounds(4890, this.mapSystem.mapData.dimensions.authoredWorldWidth);
      this.hero.triggerManualState('VICTORY', 850);

      this.showEventBanner(
        '🎉 CAPITÃO TIMEOUT DERROTADO! (+2500 PTS)',
        'O portão de saída da PRODEB foi aberto! Avance até a saída ou pressione ENTER!',
        4200
      );

      this.time.delayedCall(900, () => {
        if (this.progressionState === 'BOSS_DEFEATED') {
          this.advanceProgressionTo('STAGE_VICTORY');
        }
      });
    }

    // 10. Saída física da Fase 1 concluída
    if (
      (this.progressionState === 'STAGE_VICTORY' || this.progressionState === 'BOSS_DEFEATED') &&
      hx >= 6460 &&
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
        const hit = enemy.tryReceiveHeroAttack(activeAtk, this.mapSystem);
        if (hit && !enemy.isDead) {
          this.addComboAndScore(25);
        }
      }

      // 2. Golpes do Herói vs Capitão Timeout
      if (this.boss && !this.boss.isDefeated) {
        const hitBoss = this.boss.tryReceiveHeroAttack(activeAtk, this.mapSystem);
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
          enemy.applyDamage(18, enemy.groundX >= prop.x ? 48 : -48, true, this.mapSystem);
        }
      }
    }

    // Contabiliza qualquer morte ocorrida por combate, gêiser, queda em buraco ou Blindado PLAC
    this.syncDefeatedEnemiesMetrics();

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
            this.hero.receiveDamage(proj.config.damage, proj.x, false, this.mapSystem, 'BALAO_DE_ESCOPO');
            this.showEventBanner(
              '💬 ATORDOADO PELO BALÃO DE ESCOPO!',
              'João mudou os requisitos no meio da Sprint! Recupere o foco!',
              2200
            );
          } else {
            this.hero.receiveDamage(proj.config.damage, proj.x, false, this.mapSystem, 'PROJETIL');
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
        this.pickupLog.push({ type: item.itemType, atMs: Math.round(this.time.now) });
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
        const started = this.triggerLucianoRdmSupport();
        if (!started) {
          this.showEventBanner(
            '📻 RÁDIO RDM',
            'Luciano já atuou nesta fase. Não há segundo blindado nem segunda recompensa de suporte.',
            2400
          );
        }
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

    let nextScroll = immediate
      ? Math.round(targetScrollX)
      : Math.round(Phaser.Math.Linear(this.cameras.main.scrollX, targetScrollX, 0.14));

    // R03-C4 — invariante: o herói SEMPRE permanece dentro da janela visível (jogador primeiro).
    // Se limites de arena/eventos/knockback o deixariam fora, a câmera se desloca (sem tocar na posição do herói).
    const guarded = Math.round(ensureHeroInViewport(
        nextScroll,
        this.hero.groundX,
        viewportW,
        this.mapSystem.mapData.dimensions.authoredWorldWidth
      ));
    if (guarded !== nextScroll) {
      this.viewportGuardActivations += 1;
      nextScroll = guarded;
    }
    this.cameras.main.scrollX = nextScroll;
    this.cameras.main.scrollY = 0;
  }

  private trackHeroVisibility(): void {
    const sx = this.cameras.main.scrollX;
    const visible = this.hero.groundX >= sx && this.hero.groundX <= sx + GAME_RESOLUTION.WIDTH;
    this.heroOffscreenFrames = visible ? 0 : this.heroOffscreenFrames + 1;
    this.maxHeroOffscreenFrames = Math.max(this.maxHeroOffscreenFrames, this.heroOffscreenFrames);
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

  /**
   * Prancha Comparativa de Escala (Seção 5):
   * Posiciona os 19 elementos obrigatórios sobre o MESMO plano de referência (groundY = 586)
   * em resolução lógica integral 1280 × 720 para verificação direta da coerência antropométrica.
   */
  private createScaleCalibrationBoard(): void {
    const W = GAME_RESOLUTION.WIDTH;
    const H = GAME_RESOLUTION.HEIGHT;
    const refGroundY = 568;
    const refUnitPx = HERO_REFERENCE_VISIBLE_HEIGHT_PX; // 172px = 1.00 U (Róberio IDLE)

    this.scaleBoardContainer = this.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(2150)
      .setVisible(false);

    const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.98);
    const card = this.add
      .rectangle(W / 2, H / 2, 1264, 704, 0x0f172a, 1)
      .setStrokeStyle(2, 0x38bdf8, 0.95);

    const header = this.add
      .text(
        W / 2,
        24,
        'PRANCHA COMPARATIVA DE ESCALA GLOBAL — BUGBUSTERS R03-C2 (1280×720 | 1,00 U = RÓBERIO IDLE = 172 PX)',
        {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#facc15',
          fontStyle: 'bold'
        }
      )
      .setOrigin(0.5);

    const subHeader = this.add
      .text(
        W / 2,
        44,
        'Todos os 19 elementos posicionados sobre o mesmo plano de solo (groundY = 586) com pivô nos pés/base (0.5, 1.0) e escala uniforme X=Y',
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#94a3b8'
        }
      )
      .setOrigin(0.5);

    const gridGfx = this.add.graphics();
    // Piso abaixo da linha de referência
    gridGfx.fillStyle(0x1e293b, 0.9);
    gridGfx.fillRect(12, refGroundY, W - 24, H - refGroundY - 12);

    // Linhas horizontais de medição antropométrica
    const rulers = [
      { ratio: 0.0, color: 0x22c55e, label: '0,00 U (SOLO 0px)' },
      { ratio: 0.42, color: 0x64748b, label: '0,42 U (72px Hidrante/Caixa)' },
      { ratio: 0.62, color: 0x64748b, label: '0,62 U (107px Cancela)' },
      { ratio: 0.85, color: 0x38bdf8, label: '0,85 U (146px Sedan)' },
      { ratio: 1.0, color: 0xfacc15, label: '1,00 U (172px Róberio IDLE)' },
      { ratio: 1.22, color: 0xa855f7, label: '1,22 U (210px Porta)' },
      { ratio: 1.3, color: 0xf43f5e, label: '1,30 U (224px Cap. Timeout)' },
      { ratio: 1.38, color: 0x22d3ee, label: '1,38 U (237px Guarita)' }
    ];

    for (const r of rulers) {
      const ry = Math.round(refGroundY - r.ratio * refUnitPx);
      gridGfx.lineStyle(r.ratio === 0 || r.ratio === 1 ? 2 : 1, r.color, r.ratio === 0 || r.ratio === 1 ? 0.95 : 0.45);
      gridGfx.lineBetween(16, ry, W - 16, ry);
    }

    this.scaleBoardContainer.add([bg, card, gridGfx, header, subHeader]);

    for (const r of rulers) {
      const ry = Math.round(refGroundY - r.ratio * refUnitPx);
      const rTxt = this.add
        .text(18, ry - 12, r.label, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#cbd5e1',
          backgroundColor: '#090d16cc',
          padding: { x: 2, y: 1 }
        });
      this.scaleBoardContainer.add(rTxt);
    }

    // Os 19 elementos obrigatórios da Seção 5 sobre o mesmo plano de referência (refGroundY = 568)
    const items: Array<{
      num: number;
      name: string;
      ratioTxt: string;
      pxTxt: string;
      atlas: string;
      frame: string;
      scale: number;
      x: number;
    }> = [
      { num: 1, name: 'Róberio', ratioTxt: '1,00U', pxTxt: '172px', atlas: 'hero_roberio_r03_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.roberio.renderScale, x: 42 },
      { num: 2, name: 'Carlos', ratioTxt: '0,97U', pxTxt: '167px', atlas: 'hero_carlos_r03_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.carlos.renderScale, x: 94 },
      { num: 3, name: 'Mark', ratioTxt: '0,98U', pxTxt: '169px', atlas: 'hero_mark_r03_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.mark.renderScale, x: 146 },
      { num: 4, name: 'Renata', ratioTxt: '0,94U', pxTxt: '162px', atlas: 'npc_renata_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.npc_renata.renderScale, x: 196 },
      { num: 5, name: 'João', ratioTxt: '0,96U', pxTxt: '165px', atlas: 'npc_joao_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.npc_joao.renderScale, x: 244 },
      { num: 6, name: 'Cap.Timeout', ratioTxt: '1,30U', pxTxt: '224px', atlas: 'boss_capitao_timeout_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.boss_capitao_timeout.renderScale, x: 304 },
      { num: 7, name: 'BugSintaxe', ratioTxt: '0,50U', pxTxt: '86px', atlas: 'enemy_green_beetle_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.enemy_syntax_bug.renderScale, x: 364 },
      { num: 8, name: 'Erro 400', ratioTxt: '1,02U', pxTxt: '175px', atlas: 'enemy_http_400_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.enemy_http_400.renderScale, x: 420 },
      { num: 9, name: 'Spammer', ratioTxt: '0,90U', pxTxt: '155px', atlas: 'enemy_purple_goblin_atlas', frame: 'idle_01', scale: WORLD_CHARACTER_SCALES.enemy_req_spammer.renderScale, x: 474 },
      { num: 10, name: 'Hidrante', ratioTxt: '0,42U', pxTxt: '72px', atlas: 'stage01_hydrant_atlas', frame: 'hydrant_intact_01', scale: WORLD_OBJECT_SCALES.hydrant_intact.renderScale, x: 520 },
      { num: 11, name: 'Caixa', ratioTxt: '0,42U', pxTxt: '72px', atlas: 'stage01_c2_arch_atlas', frame: 'destruct_crate_01', scale: WORLD_OBJECT_SCALES.crate_medium.renderScale, x: 562 },
      { num: 12, name: 'Lixeira', ratioTxt: '0,46U', pxTxt: '79px', atlas: 'stage01_c2_arch_atlas', frame: 'trash_bin_tall', scale: WORLD_OBJECT_SCALES.trash_bin.renderScale, x: 604 },
      { num: 13, name: 'Banco', ratioTxt: '0,46U', pxTxt: '79px', atlas: 'stage01_c2_arch_atlas', frame: 'bench_wood', scale: WORLD_OBJECT_SCALES.bench_wood.renderScale, x: 658 },
      { num: 14, name: 'Porta', ratioTxt: '1,22U', pxTxt: '210px', atlas: 'stage01_c2_arch_atlas', frame: 'door_service_401', scale: WORLD_OBJECT_SCALES.door_office_glass.renderScale, x: 722 },
      { num: 15, name: 'Cancela', ratioTxt: '0,62U', pxTxt: '107px', atlas: 'stage01_c2_gates_atlas', frame: 'boom_pedestal_base', scale: WORLD_OBJECT_SCALES.boom_gate.renderScale, x: 794 },
      { num: 16, name: 'Automóvel', ratioTxt: '0,85U', pxTxt: '146px', atlas: 'stage01_c2_arch_atlas', frame: 'car_sedan_grey', scale: WORLD_OBJECT_SCALES.car_sedan.renderScale, x: 892 },
      { num: 17, name: 'SUV', ratioTxt: '0,98U', pxTxt: '168px', atlas: 'stage01_c2_arch_atlas', frame: 'car_suv_white', scale: WORLD_OBJECT_SCALES.car_suv.renderScale, x: 1002 },
      { num: 18, name: 'BlindadoPLAC', ratioTxt: '1,12U', pxTxt: '192px', atlas: 'vehicle_plac_armored_atlas', frame: 'plac_van_drive_01', scale: 1.28, x: 1118 },
      { num: 19, name: 'Guarita', ratioTxt: '1,38U', pxTxt: '237px', atlas: 'stage01_c2_arch_atlas', frame: 'guardhouse_portaria', scale: WORLD_OBJECT_SCALES.guardhouse_portaria.renderScale, x: 1226 }
    ];

    for (const item of items) {
      if (!this.textures.exists(item.atlas)) continue;
      const sh = this.add.ellipse(item.x, refGroundY, 44, 12, 0x000000, 0.45);
      const sp = this.add
        .sprite(item.x, refGroundY, item.atlas, item.frame)
        .setOrigin(0.5, 1.0)
        .setScale(item.scale);

      const rowTier = (item.num - 1) % 3;
      const staggerY = refGroundY + 10 + rowTier * 32;
      gridGfx.lineStyle(1, 0x38bdf8, 0.55);
      gridGfx.lineBetween(item.x, refGroundY, item.x, staggerY);

      const lbl = this.add
        .text(item.x, staggerY, `${item.num}.${item.name}\n${item.ratioTxt} (${item.pxTxt})`, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: item.num === 1 ? '#facc15' : '#f8fafc',
          backgroundColor: '#090d16ee',
          align: 'center',
          padding: { x: 2, y: 1 }
        })
        .setOrigin(0.5, 0);

      // Ponto de pivô no plano de referência
      const dot = this.add.circle(item.x, refGroundY, 3, 0x22c55e, 1);

      this.scaleBoardContainer.add([sh, sp, dot, lbl]);
    }

    const footer = this.add
      .text(
        W / 2,
        692,
        'Referência Arcade: Cadillacs and Dinosaurs (1280×720) • [F4] Fechar Prancha Comparativa de Escala',
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#38bdf8'
        }
      )
      .setOrigin(0.5);
    this.scaleBoardContainer.add(footer);
  }

  private toggleScaleCalibrationBoard(force?: boolean): void {
    this.scaleBoardOpen = force !== undefined ? force : !this.scaleBoardOpen;
    this.scaleBoardContainer.setVisible(this.scaleBoardOpen);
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

    if (!this.pauseOpen && !this.victoryOpen && !this.gameOverOpen) {
      this.gameplayMs += Math.min(deltaMs, 100);
    }
    if (this.victoryOpen) {
      this.stageClear?.update(deltaMs, snap.justPressed.has('CONFIRM'));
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
    // R03-C4: limites efetivos de arena recalculados ANTES do movimento (jogador sempre dentro do intervalo).
    this.arena.update(this.hero.groundX);
    this.applyEffectiveArenaBounds();
    this.hero.update(dtSeconds, snap, this.mapSystem);
    this.recoverHeroIfOutsideArena(dtSeconds);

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

    // 6. Atualiza câmera horizontal, NPCs de evento (relógio próprio, congela na pausa) e HUD
    this.updateHorizontalCamera(false);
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
        3200
      );
    }
    this.npcSupport.update(Math.min(deltaMs, 100));
    this.trackHeroVisibility();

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
      bossMaxHp: this.boss?.maxHp ?? BOSS_TIMEOUT_BALANCE.maxHp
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
