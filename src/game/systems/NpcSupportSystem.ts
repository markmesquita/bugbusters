import Phaser from 'phaser';
import { WORLD_CHARACTER_SCALES, WORLD_OBJECT_SCALES } from '../config/worldScaleConfig';
import { DepthSystem } from './DepthSystem';
import { CollectibleItemType } from '../entities/StagePropEntity';
import { ProjectileConfig } from '../entities/ProjectileEntity';
import { EnemyEntity } from '../entities/EnemyEntity';
import { NPC_DWELL } from '../config/dialogueTimingConfig';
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

  private van: {
    sprite: Phaser.GameObjects.Sprite;
    elapsedMs: number;
    durationMs: number;
    startX: number;
    endX: number;
    laneY: number;
    hit: Set<string>;
    enemies: readonly EnemyEntity[];
    mapSystem?: import('./StageMapSystem').StageMapSystem;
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
  public getState(id: 'joao' | 'renata' | 'luciano'): NpcLifecycleState | null {
    return this.lifecycle.get(id) ?? null;
  }

  /** Verdadeiro se o NPC já está saindo/saiu (libera eventos subsequentes sem sobrepor a cena). */
  public hasFinishedPresenting(id: 'joao' | 'renata' | 'luciano'): boolean {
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
      exitEarlyWhen: () => this.joaoMechanicsDone && (opts.shouldExitEarly?.() ?? false),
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

  public triggerLucianoRdmArmoredStrike(opts: {
    laneGroundY: number;
    designStandX: number;
    activeEnemies: readonly EnemyEntity[];
    mapSystem?: import('./StageMapSystem').StageMapSystem;
    shouldExitEarly?: () => boolean;
    onCompleted?: () => void;
  }): void {
    if (this.rdmStrikeActive) return;
    this.rdmStrikeActive = true;

    const lines: NpcLine[] = [...NPC_LINES.luciano, ...(ENABLE_PO_SUGGESTED_LINES ? PO_SUGGESTED_LINES.luciano : [])];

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
      groundY: opts.laneGroundY,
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
          // Rádio RDM: Luciano comanda a chamada pelo rádio e o Blindado da PLAC entra (uma única vez).
          id: 'luciano_radio_command',
          atMs: 600,
          anim: 'radio',
          run: (api) => {
            if (this.rdmStrikeStarted) return;
            this.rdmStrikeStarted = true;
            this.startArmoredVan(api.scrollX, opts.laneGroundY, opts.activeEnemies, opts.mapSystem);
          }
        }
      ],
      exitEarlyWhen: opts.shouldExitEarly,
      onCompleted: () => {
        this.rdmStrikeActive = false;
        this.rdmStrikeStarted = false;
        this.controllers.delete('luciano');
        opts.onCompleted?.();
      }
    };
    this.controllers.set('luciano', new NpcEventController(this.scene, spec, this.contextWithOthers('luciano'), this.logSink));
  }

  private startArmoredVan(
    cameraScrollX: number,
    laneGroundY: number,
    activeEnemies: readonly EnemyEntity[],
    mapSystem?: import('./StageMapSystem').StageMapSystem
  ): void {
    const depth = DepthSystem.computeDepthFromGroundY(laneGroundY, 16);
    const startX = cameraScrollX - 240;
    const sprite = this.scene.add
      .sprite(startX, laneGroundY + 14, 'vehicle_plac_armored_atlas', 'plac_van_drive_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_OBJECT_SCALES.plac_armored_van.renderScale)
      .setDepth(depth + 1);
    if (this.scene.anims.exists('vehicle:plac_drive')) sprite.play('vehicle:plac_drive');
    this.van = {
      sprite,
      elapsedMs: 0,
      durationMs: 1450,
      startX,
      endX: cameraScrollX + 1540,
      laneY: laneGroundY,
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
      for (const enemy of v.enemies) {
        if (enemy.isDead || v.hit.has(enemy.id)) continue;
        if (Math.abs(enemy.groundX - v.sprite.x) <= 135 && Math.abs(enemy.groundY - v.laneY) <= 105) {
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
