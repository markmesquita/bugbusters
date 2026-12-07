import Phaser from 'phaser';
import { WORLD_CHARACTER_SCALES, WORLD_OBJECT_SCALES } from '../config/worldScaleConfig';
import { DepthSystem } from './DepthSystem';
import { CollectibleItemType } from '../entities/StagePropEntity';
import { ProjectileConfig } from '../entities/ProjectileEntity';
import { EnemyEntity } from '../entities/EnemyEntity';
import { NPC_DWELL } from '../config/dialogueTimingConfig';
import {
  LUCIANO_EMERGENCY_SUPPORT,
  LucianoEmergencyClock,
  LucianoEmergencyInput,
  tickLucianoEmergency
} from '../config/lucianoSupportConfig';
import { StageMapSystem, VehicleSweep } from './StageMapSystem';
import {
  NpcCueApi,
  NpcEventContext,
  NpcEventController,
  NpcEventSpec,
  NpcLifecycleState,
  NpcLine,
  NpcLogEntry
} from './npc/NpcEventController';

/**
 * Eventos de NPCs previstos no GDD para a Fase 1 (R03-C4: ciclo de vida completo e reutilizável).
 * - João (Client): Tempestade de Novos Pedidos (Balões de Escopo + bugs extras).
 * - Renata (Agile Master): suporte Kanban (Café Expresso, entregue UMA vez).
 * - Luciano (Product Owner): autoriza a RDM -> Rádio RDM -> Carro Blindado da PLAC -> despedida.
 *
 * Falas EXISTENTES preservadas literalmente (origin: 'existing'). Propostas novas ficam em
 * `PO_SUGGESTED_LINES` e só são exibidas se `ENABLE_PO_SUGGESTED_LINES` for ligado (decisão do PO).
 */
export const ENABLE_PO_SUGGESTED_LINES = false;

export const NPC_LINES: Record<'joao' | 'renata' | 'luciano', NpcLine[]> = {
  joao: [
    { id: 'joao_1', text: '📱 JOÃO (CLIENT): "Só mais um botãozinho hoje!"', origin: 'existing', anim: 'phone' },
    { id: 'joao_2', text: '📢 JOÃO: "Muda a regra de negócio agora!"', origin: 'existing', anim: 'shout' }
  ],
  renata: [
    {
      id: 'renata_1',
      text: '📋 RENATA (AM): "Sprint protegida! Café Expresso pro time!"',
      origin: 'existing',
      anim: 'kanban'
    },
    {
      id: 'renata_2',
      text: '☕ RENATA (AM): "Recuperem o fôlego e avancem para a Portaria!"',
      origin: 'existing',
      anim: 'wave'
    }
  ],
  luciano: [
    {
      id: 'luciano_1',
      text: '🚓 LUCIANO (PO) — CHAMADA RDM AUTORIZADA! BLINDADO PLAC EM TRÂNSITO!',
      origin: 'existing',
      anim: 'present_rdm'
    }
  ]
};

/** Propostas para aprovação do PO (NÃO exibidas por padrão). */
export const PO_SUGGESTED_LINES: Record<'luciano', NpcLine[]> = {
  luciano: [
    {
      id: 'luciano_s1',
      text: '🚓 LUCIANO (PO): "Time, o cliente está alinhado. A RDM saiu — foco na entrega da sprint!"',
      origin: 'suggested',
      anim: 'radio'
    },
    {
      id: 'luciano_s2',
      text: '🚓 LUCIANO (PO): "Blindado da PLAC limpou a pista. Sigam para a Portaria!"',
      origin: 'suggested',
      anim: 'wave'
    }
  ]
};

interface NpcSceneContextProvider {
  (): NpcEventContext;
}

export class NpcSupportSystem {
  private readonly scene: Phaser.Scene;
  private readonly getContext: NpcSceneContextProvider;
  private readonly controllers = new Map<string, NpcEventController>();
  private readonly lifecycle = new Map<string, NpcLifecycleState>();
  public readonly eventLog: NpcLogEntry[] = [];

  /** Proteções contra eventos duplicados (um disparo por evento/partida). */
  public joaoActive = false;
  public renataActive = false;
  public rdmStrikeActive = false;
  /** Mecânica do João (balões + bugs extras) concluída — independente da permanência narrativa. */
  public joaoMechanicsDone = false;
  public renataRewardDelivered = false;
  public rdmStrikeStarted = false;
  /** Uma intervenção do Luciano por fase (rádio ou emergência). Não zera quando ele sai de cena. */
  public placSupportUsed = false;
  /** Combate/mecânica do João encerrados. A despedida não segura a fase. */
  public joaoGameplayClear = false;
  /** Estado do João no instante em que a gameplay foi liberada (pode não ser COMPLETED). */
  public joaoStateAtGameplayRelease: string | null = null;

  private readonly emergencyClock: LucianoEmergencyClock = { persistMs: 0 };

  private van: {
    sprite: Phaser.GameObjects.Sprite;
    elapsedMs: number;
    durationMs: number;
    startX: number;
    endX: number;
    laneY: number;
    reachX: number;
    reachY: number;
    hit: Set<string>;
    enemies: readonly EnemyEntity[];
    mapSystem?: StageMapSystem;
  } | null = null;

  constructor(scene: Phaser.Scene, getContext: NpcSceneContextProvider) {
    this.scene = scene;
    this.getContext = getContext;
  }

  // -----------------------------------------------------------------------------------------------
  // Utilidades
  // -----------------------------------------------------------------------------------------------

  private logSink = (e: NpcLogEntry): void => {
    this.eventLog.push(e);
    if (e.event === 'state') this.lifecycle.set(e.npc, e.detail as NpcLifecycleState);
  };

  private contextWithOthers(exceptId?: string): NpcEventContext {
    const base = this.getContext();
    const others: number[] = [];
    for (const [id, c] of this.controllers) {
      if (id === exceptId || c.isFinished) continue;
      others.push((c.telemetry(0, 1280).x as number) ?? 0);
    }
    return { ...base, otherNpcXs: others };
  }

  /** Estado de ciclo de vida atual de um NPC (null = nunca iniciado). */
  public getState(id: 'joao' | 'renata' | 'luciano' | 'ze' | 'banco'): NpcLifecycleState | null {
    return this.lifecycle.get(id) ?? null;
  }

  /** Verdadeiro se o NPC já está saindo/saiu (libera eventos subsequentes sem sobrepor a cena). */
  public hasFinishedPresenting(id: 'joao' | 'renata' | 'luciano' | 'ze' | 'banco'): boolean {
    const s = this.getState(id);
    return s === 'FAREWELL' || s === 'LEAVING' || s === 'COMPLETED';
  }

  // -----------------------------------------------------------------------------------------------
  // João — Tempestade de Novos Pedidos
  // -----------------------------------------------------------------------------------------------

  public triggerJoaoScopeStorm(opts: {
    designStandX: number;
    groundY: number;
    onSpawnBalloon: (proj: ProjectileConfig) => void;
    onMechanicsComplete: () => void;
    shouldExitEarly?: () => boolean;
    onCompleted?: () => void;
  }): void {
    if (this.joaoActive) return;
    this.joaoActive = true;

    const balloon = (api: NpcCueApi, dy: number, vx: number, vy: number, label: string): void => {
      const dir = Math.sign(api.heroX - api.x) || -1;
      opts.onSpawnBalloon({
        kind: 'SCOPE_BALLOON',
        x: api.x + dir * 30,
        groundY: api.groundY + dy,
        heightZ: 48,
        velocityX: dir * Math.abs(vx),
        velocityY: vy,
        damage: 6,
        stunsHero: true,
        spawnsBugOnExpire: true,
        labelText: label
      });
    };

    const spec: NpcEventSpec = {
      id: 'joao',
      displayName: 'João (Client)',
      atlasKey: 'npc_joao_atlas',
      animPrefix: 'npc_joao',
      idleFrame: 'idle_01',
      renderScale: WORLD_CHARACTER_SCALES.npc_joao.renderScale,
      headHeightPx: 166,
      accentColor: 0xf97316,
      designStandX: opts.designStandX,
      groundY: opts.groundY,
      entrySide: 'right',
      entryAnim: 'walk',
      walkSpeedPxPerSec: 170,
      presentAnim: 'phone',
      activeAnim: 'watch',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.joaoMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines: NPC_LINES.joao,
      // Mecânicas: linha do tempo ORIGINAL (700 / 1650 / 3200 ms após a apresentação), independente das falas.
      cues: [
        {
          id: 'joao_balloon_1',
          atMs: 700,
          anim: 'shout',
          run: (api) => balloon(api, 12, 245, 18, '💬 "Muda a regra hoje!"')
        },
        {
          id: 'joao_balloon_2',
          atMs: 1650,
          run: (api) => balloon(api, -14, 260, -12, '💬 "Só mais um botãozinho!"')
        },
        {
          id: 'joao_extra_wave',
          atMs: 3200,
          run: () => {
            this.joaoMechanicsDone = true;
            opts.onMechanicsComplete();
          }
        }
      ],
      exitEarlyWhen: () => this.joaoGameplayClear,
      onCompleted: () => {
        this.joaoActive = false;
        this.controllers.delete('joao');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('joao', new NpcEventController(this.scene, spec, this.contextWithOthers('joao'), this.logSink));
  }

  // -----------------------------------------------------------------------------------------------
  // Renata — Suporte Kanban
  // -----------------------------------------------------------------------------------------------

  public triggerRenataKanbanSupport(opts: {
    designStandX: number;
    groundY: number;
    onDropSupply: (itemType: CollectibleItemType, x: number, y: number) => void;
    shouldExitEarly?: () => boolean;
    onCompleted?: () => void;
  }): void {
    if (this.renataActive) return;
    this.renataActive = true;

    const spec: NpcEventSpec = {
      id: 'renata',
      displayName: 'Renata (Agile Master)',
      atlasKey: 'npc_renata_atlas',
      animPrefix: 'npc_renata',
      idleFrame: 'idle_01',
      renderScale: WORLD_CHARACTER_SCALES.npc_renata.renderScale,
      headHeightPx: 163,
      accentColor: 0xf472b6,
      designStandX: opts.designStandX,
      groundY: opts.groundY,
      entrySide: 'auto',
      entryAnim: 'walk',
      walkSpeedPxPerSec: 170,
      presentAnim: 'kanban',
      activeAnim: 'idle',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.renataMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines: NPC_LINES.renata,
      cues: [
        {
          // Recompensa entregue UMA única vez (guardada por `renataRewardDelivered`), 650 ms após a apresentação.
          id: 'renata_coffee',
          atMs: 650,
          anim: 'offer_coffee',
          run: (api) => {
            if (this.renataRewardDelivered) return;
            this.renataRewardDelivered = true;
            const ctx = this.getContext();
            const dir = Math.sign(api.heroX - api.x) || -1;
            const lo = ctx.arenaMinX + 70;
            const hi = ctx.arenaMaxX - 70;
            const x1 = Phaser.Math.Clamp(api.x + dir * 70, lo, hi);
            const x2 = Phaser.Math.Clamp(api.x + dir * 130, lo, hi);
            opts.onDropSupply('CAFE_EXPRESSO', x1, api.groundY + 12);
            opts.onDropSupply('CAFE_EXPRESSO', x2, api.groundY - 8);
          }
        }
      ],
      exitEarlyWhen: opts.shouldExitEarly,
      onCompleted: () => {
        this.renataActive = false;
        this.controllers.delete('renata');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('renata', new NpcEventController(this.scene, spec, this.contextWithOthers('renata'), this.logSink));
  }

  // -----------------------------------------------------------------------------------------------
  // Luciano — Autorização RDM -> Rádio RDM -> Carro Blindado da PLAC -> despedida
  // -----------------------------------------------------------------------------------------------

  /**
   * O combate e as mecânicas deste NPC já bastam para a fase seguir.
   * A despedida continua, sem segurar câmera nem a próxima onda.
   */
  public markGameplayClear(id: 'joao' | 'renata' | 'luciano'): void {
    if (id === 'joao' && !this.joaoGameplayClear) {
      this.joaoGameplayClear = true;
      this.joaoStateAtGameplayRelease = this.getState('joao');
    }
    this.controllers.get(id)?.releaseGameplayHold();
  }

  public lastVan: {
    laneY: number;
    startX: number;
    endX: number;
    sidewalkY: number;
    spawned: boolean;
  } | null = null;

  public getVanTelemetry(): { active: boolean; x: number; laneY: number; reachY: number } | null {
    if (!this.van) return null;
    return {
      active: true,
      x: Math.round(this.van.sprite.x),
      laneY: this.van.laneY,
      reachY: this.van.reachY
    };
  }

  public previewEmergency(input: LucianoEmergencyInput, persistMs = 0): { trigger: boolean; persistMs: number } {
    const clock: LucianoEmergencyClock = { persistMs };
    const result = tickLucianoEmergency(clock, input);
    return { trigger: result.trigger, persistMs: clock.persistMs };
  }

  /**
   * Emergência provisória. Não age sem faixa de veículos, durante chefão,
   * nem se o rádio (ou outra emergência) já consumiu a intervenção da fase.
   */
  public updateEmergency(dtMs: number, ctx: {
    hp: number;
    maxHp: number;
    heroX: number;
    heroY: number;
    enemies: readonly EnemyEntity[];
    bossActive: boolean;
    mapSystem: StageMapSystem;
    scrollX: number;
    viewportW: number;
  }): boolean {
    const range = LUCIANO_EMERGENCY_SUPPORT.threatRangePx;
    const threateningEnemies = ctx.enemies.filter(
      (enemy) => !enemy.isDead && Math.hypot(enemy.groundX - ctx.heroX, enemy.groundY - ctx.heroY) <= range
    ).length;
    const sweep = ctx.mapSystem.resolveVehicleSweep(ctx.scrollX, ctx.viewportW);
    const { trigger } = tickLucianoEmergency(this.emergencyClock, {
      hp: ctx.hp,
      maxHp: ctx.maxHp,
      threateningEnemies,
      bossActive: ctx.bossActive,
      supportAlreadyUsed: this.placSupportUsed,
      vehiclePathAvailable: sweep !== null,
      dtMs
    });
    if (!trigger) return false;
    const heroOnLeft = ctx.heroX < ctx.scrollX + ctx.viewportW / 2;
    return this.triggerLucianoRdmArmoredStrike({
      designStandX: heroOnLeft ? ctx.scrollX + ctx.viewportW - 300 : ctx.scrollX + 330,
      activeEnemies: ctx.enemies,
      mapSystem: ctx.mapSystem,
      sweep
    });
  }

  public triggerLucianoRdmArmoredStrike(opts: {
    designStandX: number;
    activeEnemies: readonly EnemyEntity[];
    mapSystem: StageMapSystem;
    sweep?: VehicleSweep | null;
    shouldExitEarly?: () => boolean;
    onCompleted?: () => void;
  }): boolean {
    if (this.placSupportUsed || this.rdmStrikeActive) return false;
    const sweep = opts.sweep ?? opts.mapSystem.resolveVehicleSweep(this.getContext().scrollX, this.getContext().viewportW);
    if (!sweep) return false;
    this.placSupportUsed = true;
    this.rdmStrikeActive = true;
    this.emergencyClock.persistMs = 0;
    this.lastVan = {
      laneY: sweep.laneY,
      startX: sweep.startX,
      endX: sweep.endX,
      sidewalkY: sweep.sidewalkY,
      spawned: false
    };

    const lines: NpcLine[] = [...NPC_LINES.luciano, ...(ENABLE_PO_SUGGESTED_LINES ? PO_SUGGESTED_LINES.luciano : [])];
    const savedSweep = sweep;

    const spec: NpcEventSpec = {
      id: 'luciano',
      displayName: 'Luciano (Product Owner)',
      atlasKey: 'npc_luciano_atlas',
      animPrefix: 'npc_luciano',
      idleFrame: 'idle_01',
      renderScale: WORLD_CHARACTER_SCALES.npc_luciano.renderScale,
      headHeightPx: 166,
      accentColor: 0x38bdf8,
      designStandX: opts.designStandX,
      groundY: sweep.sidewalkY,
      entrySide: 'auto',
      entryAnim: 'run',
      walkSpeedPxPerSec: 280,
      presentAnim: 'present_rdm',
      activeAnim: 'idle',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.lucianoMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines,
      cues: [
        {
          id: 'luciano_radio_command',
          atMs: 600,
          anim: 'radio',
          run: () => {
            if (this.rdmStrikeStarted) return;
            this.rdmStrikeStarted = true;
            this.startArmoredVan(savedSweep, opts.activeEnemies, opts.mapSystem);
          }
        }
      ],
      exitEarlyWhen: opts.shouldExitEarly,
      onCompleted: () => {
        this.rdmStrikeActive = false;
        this.controllers.delete('luciano');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('luciano', new NpcEventController(this.scene, spec, this.contextWithOthers('luciano'), this.logSink));
    return true;
  }

  /**
   * Fase 3: Luciano negocia a RDM a pé.
   * Não chama o blindado e não usa a fala da Fase 1, que anuncia o veículo em trânsito.
   */
  public triggerLucianoNegotiation(opts: { designStandX: number; groundY: number; onCompleted?: () => void }): boolean {
    if (this.controllers.has('luciano') || this.rdmStrikeActive) return false;
    const spec: NpcEventSpec = {
      id: 'luciano',
      displayName: 'Luciano (Product Owner)',
      atlasKey: 'npc_luciano_atlas',
      animPrefix: 'npc_luciano',
      idleFrame: 'idle_01',
      renderScale: WORLD_CHARACTER_SCALES.npc_luciano.renderScale,
      headHeightPx: 166,
      accentColor: 0x38bdf8,
      designStandX: opts.designStandX,
      groundY: opts.groundY,
      entrySide: 'auto',
      entryAnim: 'walk',
      walkSpeedPxPerSec: 220,
      presentAnim: 'present_rdm',
      activeAnim: 'clipboard',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.lucianoMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines: [
        {
          id: 'luciano_stage03_rdm',
          text: '📋 LUCIANO (PO): "RDM em negociação na recepção. Neste corredor não entra blindado."',
          origin: 'suggested',
          anim: 'present_rdm'
        }
      ],
      cues: [],
      onCompleted: () => {
        this.controllers.delete('luciano');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('luciano', new NpcEventController(this.scene, spec, this.contextWithOthers('luciano'), this.logSink));
    return true;
  }

  /** Fase 3: Zé da Infra anuncia o bloqueio de rede. A porta só abre quando o prop é destruído. */
  public triggerZeNetworkBlock(opts: {
    designStandX: number;
    groundY: number;
    onCompleted?: () => void;
    lines?: NpcLine[];
  }): boolean {
    if (this.controllers.has('ze')) return false;
    const spec: NpcEventSpec = {
      id: 'ze',
      displayName: 'Zé da Infra',
      atlasKey: 'npc_ze_infra_atlas',
      animPrefix: 'npc_ze',
      idleFrame: 'idle_01',
      renderScale: WORLD_CHARACTER_SCALES.npc_ze_infra.renderScale,
      headHeightPx: 166,
      accentColor: 0x34d399,
      designStandX: opts.designStandX,
      groundY: opts.groundY,
      entrySide: 'auto',
      entryAnim: 'walk',
      walkSpeedPxPerSec: 200,
      presentAnim: 'clipboard',
      activeAnim: 'idle',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.lucianoMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines: opts.lines ?? [
        {
          id: 'ze_stage03_rtm',
          text: '🔌 ZÉ DA INFRA: "Rede fechada. Sem liberação de porta, a RTM não passa. Quebrem o bloqueio."',
          origin: 'suggested',
          anim: 'clipboard'
        }
      ],
      cues: [],
      onCompleted: () => {
        this.controllers.delete('ze');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('ze', new NpcEventController(this.scene, spec, this.contextWithOthers('ze'), this.logSink));
    return true;
  }

  /** Fase 5: Banco Parceiro entrega a proteção de consentimento e sai antes da arena. */
  public triggerBancoConsentSupport(opts: {
    designStandX: number;
    groundY: number;
    onGrantShield: () => void;
    onCompleted?: () => void;
  }): boolean {
    if (this.controllers.has('banco')) return false;
    let granted = false;
    const spec: NpcEventSpec = {
      id: 'banco',
      displayName: 'Banco Parceiro',
      atlasKey: 'npc_banco_parceiro_atlas',
      animPrefix: 'npc_banco',
      idleFrame: 'idle_01',
      renderScale: 0.9,
      headHeightPx: 150,
      accentColor: 0x22d3ee,
      designStandX: opts.designStandX,
      groundY: opts.groundY,
      entrySide: 'auto',
      entryAnim: 'walk',
      walkSpeedPxPerSec: 190,
      presentAnim: 'consent',
      activeAnim: 'shield',
      farewellAnim: 'wave',
      minStayMs: NPC_DWELL.renataMinStayMs,
      postLastLineMs: NPC_DWELL.postLastLineMs,
      farewellMs: NPC_DWELL.farewellMs,
      lines: [{
        id: 'banco_stage05_consent',
        text: '🛡️ BANCO PARCEIRO: "Consentimento confirmado. Escudo ativo para atravessar os cofres."',
        origin: 'suggested',
        anim: 'consent'
      }],
      cues: [{
        id: 'banco_grant_shield',
        atMs: 650,
        anim: 'shield',
        run: () => {
          if (granted) return;
          granted = true;
          opts.onGrantShield();
        }
      }],
      onCompleted: () => {
        this.controllers.delete('banco');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('banco', new NpcEventController(this.scene, spec, this.contextWithOthers('banco'), this.logSink));
    return true;
  }

  private startArmoredVan(
    sweep: VehicleSweep,
    activeEnemies: readonly EnemyEntity[],
    mapSystem: StageMapSystem
  ): void {
    const depth = DepthSystem.computeDepthFromGroundY(sweep.laneY, 16);
    const distance = Math.max(240, sweep.endX - sweep.startX);
    const sprite = this.scene.add
      .sprite(sweep.startX, sweep.laneY, 'vehicle_plac_armored_atlas', 'plac_van_drive_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_OBJECT_SCALES.plac_armored_van.renderScale)
      .setDepth(depth + 1);
    if (this.scene.anims.exists('vehicle:plac_drive')) sprite.play('vehicle:plac_drive');
    this.lastVan = {
      laneY: sweep.laneY,
      startX: sweep.startX,
      endX: sweep.endX,
      sidewalkY: sweep.sidewalkY,
      spawned: true
    };
    this.van = {
      sprite,
      elapsedMs: 0,
      durationMs: Math.round((distance / 1200) * 1000),
      startX: sweep.startX,
      endX: sweep.endX,
      laneY: sweep.laneY,
      reachX: sweep.reachX,
      reachY: sweep.reachY,
      hit: new Set<string>(),
      enemies: activeEnemies,
      mapSystem
    };
  }

  // -----------------------------------------------------------------------------------------------
  // Atualização (somente fora de pausa)
  // -----------------------------------------------------------------------------------------------

  public update(dtMs: number): void {
    const ctx = this.getContext();
    for (const [id, c] of [...this.controllers]) {
      c.update(dtMs, { ...ctx, otherNpcXs: this.otherXs(id) });
    }

    if (this.van) {
      const v = this.van;
      v.elapsedMs += dtMs;
      const t = Math.min(1, v.elapsedMs / v.durationMs);
      const eased = 1 - Math.cos((t * Math.PI) / 2); // Sine.easeIn
      v.sprite.x = v.startX + (v.endX - v.startX) * eased;
      v.sprite.y = v.laneY;
      v.sprite.setDepth(DepthSystem.computeDepthFromGroundY(v.laneY, 16) + 1);
      for (const enemy of v.enemies) {
        if (enemy.isDead || v.hit.has(enemy.id)) continue;
        if (Math.abs(enemy.groundX - v.sprite.x) <= v.reachX && Math.abs(enemy.groundY - v.laneY) <= v.reachY) {
          v.hit.add(enemy.id);
          enemy.applyDamage(120, 95, true, v.mapSystem);
        }
      }
      if (t >= 1) {
        v.sprite.destroy();
        this.van = null;
      }
    }
  }

  private otherXs(exceptId: string): number[] {
    const out: number[] = [];
    for (const [id, c] of this.controllers) {
      if (id === exceptId || c.isFinished) continue;
      out.push(c.telemetry(0, 1280).x as number);
    }
    return out;
  }

  public getTelemetry(scrollX: number, viewportW: number): Array<Record<string, unknown>> {
    return [...this.controllers.values()].map((c) => c.telemetry(scrollX, viewportW));
  }

  public isAnyNpcActive(): boolean {
    return this.controllers.size > 0;
  }

  public destroy(): void {
    for (const c of this.controllers.values()) c.destroy();
    this.controllers.clear();
    if (this.van) {
      this.van.sprite.destroy();
      this.van = null;
    }
  }
}
