import Phaser from 'phaser';
import { AssetPhysicsCategory } from '../config/worldScaleConfig';
import { DepthSystem } from '../systems/DepthSystem';
import { arcadeAudio } from '../systems/ArcadeAudio';

export type CollectibleItemType =
  | 'CAFE_EXPRESSO'
  | 'LANCHE_MADRUGADA'
  | 'MOEDA_ALADA'
  | 'CHAVE_CONSENTIMENTO'
  | 'RADIO_RDM'
  | 'TECLADO'
  | 'NOTEBOOK_PLAC';

export type PropDebrisKind = 'WOOD' | 'METAL' | 'HYDRANT' | 'CARDBOARD';

/** Estados lógicos de um prop DESTRUCTIBLE (R03-C3). */
export type PropDamageState = 'INTACT' | 'CRACKED' | 'DAMAGED' | 'DESTROYED';

export interface StagePropConfig {
  id: string;
  atlasKey?: string;
  frame: string;
  category?: AssetPhysicsCategory;
  /**
   * Sequência visual por estado de dano: [intacto, rachado, danificado, destruído].
   * Obrigatória para props `destructible: true` (mínimo 2 frames: intacto + destruído).
   */
  destructibleFrames?: string[];
  /** Durabilidade em unidades de golpe (golpe básico = 1; especial = esgota a durabilidade). */
  maxHp?: number;
  /** Tipo de fragmentos/SFX usados no impacto e na quebra. */
  debrisKind?: PropDebrisKind;
  isHydrant?: boolean;
  dropItemType?: CollectibleItemType;
  label: string;
  x: number;
  groundY: number;
  scale: number;
  pivot?: { x: number; y: number };
  footprint: { w: number; h: number };
  footprintOffset?: { x: number; y: number };
  physicalHeightZ?: number;
  blocksJump: boolean;
  causesDamage?: boolean;
  destructible: boolean;
}

export interface PropHit {
  /** Unidades de durabilidade removidas (golpe básico = 1). */
  units: number;
  swingId?: number;
  /** Posição X da origem do golpe (define o lado de onde os fragmentos saem). */
  sourceX?: number;
  isSpecial?: boolean;
}

export interface PropHitResult {
  accepted: boolean;
  destroyed: boolean;
  drop: CollectibleItemType | null;
}

const DEFAULT_PROP_MAX_HP = 3;

const DEBRIS_COLORS: Record<PropDebrisKind, number[]> = {
  WOOD: [0xc98a3d, 0xe0a458, 0x8a5a24],
  METAL: [0xcbd5e1, 0x94a3b8, 0x475569],
  HYDRANT: [0xdc2626, 0xb91c1c, 0x94a3b8],
  CARDBOARD: [0xc4a574, 0xdfc59a, 0x8d6a43]
};

/**
 * Entidade física e visual de objeto de cenário (Classificação Física Seção 8):
 * - DECORATION | SOLID | LOW_OBSTACLE | HIGH_OBSTACLE | DESTRUCTIBLE | INTERACTIVE | OCCLUDER
 * - Separa explicitamente o bounding box visual do sprite e o footprint físico no solo.
 *
 * Props DESTRUCTIBLE (R03-C3): durabilidade (`hp`), 4 estados (INTACT → CRACKED → DAMAGED → DESTROYED),
 * colisão removida ao destruir (`isSolidForHero` passa a `false`), VFX/SFX de impacto e quebra e drop opcional.
 */
export class StagePropEntity {
  public readonly config: StagePropConfig;
  public readonly category: AssetPhysicsCategory;
  public readonly x: number;
  public readonly groundY: number;
  public readonly physicalHeightZ: number;
  public readonly causesDamage: boolean;
  public isBroken = false;
  public geyserActive = false;
  public readonly maxHp: number;
  public hp: number;
  public damageState: PropDamageState = 'INTACT';
  public hitCount = 0;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private geyserSprite: Phaser.GameObjects.Sprite | null = null;
  private lastHitSwingId = -1;
  private readonly baseDepth: number;

  constructor(scene: Phaser.Scene, defaultAtlasKey: string, config: StagePropConfig) {
    this.scene = scene;
    this.config = config;
    this.x = config.x;
    this.groundY = config.groundY;

    this.category =
      config.category ??
      (config.destructible
        ? 'DESTRUCTIBLE'
        : config.blocksJump
        ? 'HIGH_OBSTACLE'
        : config.footprint.w > 0
        ? 'LOW_OBSTACLE'
        : 'DECORATION');

    this.maxHp = config.destructible ? Math.max(1, config.maxHp ?? DEFAULT_PROP_MAX_HP) : 0;
    this.hp = this.maxHp;

    this.physicalHeightZ =
      config.physicalHeightZ ?? (config.blocksJump ? 155 : config.footprint.w > 0 ? 62 : 0);
    this.causesDamage = Boolean(config.causesDamage);

    const atlasKey = config.atlasKey ?? defaultAtlasKey;
    const isArchitecture = this.category === 'SOLID' && this.groundY <= 468;
    const depth = isArchitecture
      ? -25 + Math.round(this.groundY * 0.02)
      : DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.baseDepth = depth;

    const hasFootprint = config.footprint.w > 0 && config.footprint.h > 0;
    const fpOffX = config.footprintOffset?.x ?? 0;
    const fpOffY = config.footprintOffset?.y ?? 0;
    this.shadow = scene.add
      .ellipse(
        this.x + fpOffX,
        this.groundY + fpOffY,
        hasFootprint ? config.footprint.w * 1.08 : 10,
        hasFootprint ? Math.max(12, config.footprint.h * 0.92) : 4,
        0x000000,
        hasFootprint && !isArchitecture ? 0.42 : 0
      )
      .setDepth(depth - 1);

    const pivotX = config.pivot?.x ?? 0.5;
    const pivotY = config.pivot?.y ?? 1.0;

    this.sprite = scene.add
      .sprite(this.x, this.groundY, atlasKey, config.frame)
      .setOrigin(pivotX, pivotY)
      .setScale(config.scale)
      .setDepth(depth);

    if (config.destructible) {
      this.validateDestructibleConfig(atlasKey);
    }
  }

  /** Falha cedo (console.error) se um prop quebrável estiver mal configurado — nunca silenciosamente indestrutível. */
  private validateDestructibleConfig(atlasKey: string): void {
    const frames = this.config.destructibleFrames;
    if (!frames || frames.length < 2) {
      console.error(`[StagePropEntity] Prop destrutível "${this.config.id}" sem destructibleFrames (mín. 2).`);
      return;
    }
    const tex = this.scene.textures.get(atlasKey);
    for (const f of frames) {
      if (!tex.has(f)) {
        console.error(`[StagePropEntity] Frame "${f}" inexistente no atlas "${atlasKey}" (prop ${this.config.id}).`);
      }
    }
  }

  public getVisualDimensions(): { width: number; height: number } {
    return {
      width: Math.round(this.sprite.displayWidth),
      height: Math.round(this.sprite.displayHeight)
    };
  }

  public getFootprintRect(): Phaser.Geom.Rectangle {
    const fw = this.config.footprint.w;
    const fh = this.config.footprint.h;
    const fpOffX = this.config.footprintOffset?.x ?? 0;
    const fpOffY = this.config.footprintOffset?.y ?? 0;
    return new Phaser.Geom.Rectangle(
      this.x + fpOffX - fw / 2,
      this.groundY + fpOffY - fh / 2,
      fw,
      fh
    );
  }

  /** Área sensível a golpes: footprint com folga lateral/profundidade (contato válido a partir de qualquer lado). */
  public getHitTestRect(): Phaser.Geom.Rectangle {
    const fp = this.getFootprintRect();
    return new Phaser.Geom.Rectangle(fp.x - 8, fp.y - 10, fp.width + 16, fp.height + 20);
  }

  public get isDestructible(): boolean {
    return this.config.destructible && !this.isBroken;
  }

  public isSolidForHero(jumpHeightZ: number): boolean {
    if (this.category === 'DECORATION' || this.category === 'OCCLUDER') {
      return false;
    }
    if (this.config.footprint.w <= 0 || this.config.footprint.h <= 0) {
      return false;
    }
    // Prop destruído deixa de bloquear movimento (colisão removida junto com o estado lógico).
    if (this.isBroken) {
      return false;
    }
    if (this.config.blocksJump || this.category === 'HIGH_OBSTACLE' || this.category === 'SOLID') {
      return true;
    }
    return jumpHeightZ < this.physicalHeightZ;
  }

  /**
   * Aplica um golpe ao prop. Retorna o drop (se destruído e previsto) em `drop`.
   * Um mesmo `swingId` só causa dano uma vez por prop.
   */
  public applyHit(hit: PropHit): PropHitResult {
    const none: PropHitResult = { accepted: false, destroyed: false, drop: null };
    if (!this.config.destructible || this.isBroken) return none;
    if (hit.swingId !== undefined && hit.swingId === this.lastHitSwingId) return none;
    if (hit.swingId !== undefined) this.lastHitSwingId = hit.swingId;

    this.hitCount += 1;
    this.hp = Math.max(0, this.hp - Math.max(1, hit.units));
    const dir = (hit.sourceX ?? this.x - 1) <= this.x ? 1 : -1;

    this.playHitShake(dir);
    this.spawnImpactVfx(dir, this.hp <= 0);

    if (this.hp <= 0) {
      this.destroyProp(dir);
      return { accepted: true, destroyed: true, drop: this.config.dropItemType ?? null };
    }

    this.refreshVisualState();
    arcadeAudio.play('propHit');
    return { accepted: true, destroyed: false, drop: null };
  }

  /** Compatibilidade com a API anterior (1 unidade por golpe). */
  public onHitByAttack(swingId?: number): CollectibleItemType | null {
    return this.applyHit({ units: 1, swingId }).drop;
  }

  private refreshVisualState(): void {
    const frames = this.config.destructibleFrames;
    if (!frames || frames.length < 2) return;
    const n = frames.length;
    let idx: number;
    if (this.hp <= 0) {
      idx = n - 1;
    } else {
      const lost = (this.maxHp - this.hp) / this.maxHp;
      idx = Math.min(n - 2, Math.max(1, Math.ceil(lost * (n - 1))));
    }
    this.sprite.setFrame(frames[idx]);
    this.damageState = this.hp <= 0 ? 'DESTROYED' : idx >= 2 ? 'DAMAGED' : 'CRACKED';
  }

  private playHitShake(dir: number): void {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.x = this.x;
    this.scene.tweens.add({
      targets: this.sprite,
      x: this.x + 5 * dir,
      yoyo: true,
      repeat: 2,
      duration: 35,
      onComplete: () => {
        this.sprite.x = this.x;
      }
    });
  }

  private destroyProp(dir: number): void {
    this.isBroken = true;
    this.damageState = 'DESTROYED';
    this.hp = 0;

    // Estado final lógico + visual: frame de escombros, sombra mínima, abaixo dos personagens.
    const frames = this.config.destructibleFrames;
    if (frames && frames.length >= 2) {
      this.sprite.setFrame(frames[frames.length - 1]);
    }
    this.sprite.x = this.x;
    this.sprite.setDepth(this.config.isHydrant ? this.baseDepth : 400);
    this.shadow.setAlpha(0.12);
    this.shadow.setDepth(399);

    arcadeAudio.play('propBreak');
    this.spawnBreakVfx(dir);

    if (this.config.isHydrant) {
      this.triggerHydrantGeyser();
    }
  }

  private debrisKind(): PropDebrisKind {
    return this.config.debrisKind ?? (this.config.isHydrant ? 'HYDRANT' : 'WOOD');
  }

  private spawnChips(count: number, dir: number, power: number): void {
    const colors = DEBRIS_COLORS[this.debrisKind()];
    const topY = this.groundY - this.sprite.displayHeight * 0.55;
    for (let i = 0; i < count; i++) {
      const size = Phaser.Math.Between(3, 7);
      const chip = this.scene.add
        .rectangle(
          this.x + Phaser.Math.Between(-16, 16),
          topY + Phaser.Math.Between(-10, 10),
          size,
          Phaser.Math.Between(2, size),
          Phaser.Utils.Array.GetRandom(colors)
        )
        .setDepth(this.baseDepth + 20)
        .setAngle(Phaser.Math.Between(0, 180));
      const dx = dir * Phaser.Math.Between(14, 60) * power + Phaser.Math.Between(-24, 24);
      const fallY = this.groundY + Phaser.Math.Between(-4, 12);
      this.scene.tweens.add({
        targets: chip,
        x: chip.x + dx,
        y: { value: fallY, ease: 'Quad.easeIn' },
        angle: chip.angle + Phaser.Math.Between(-240, 240),
        duration: Phaser.Math.Between(320, 520),
        onComplete: () => {
          this.scene.tweens.add({
            targets: chip,
            alpha: 0,
            delay: 450,
            duration: 350,
            onComplete: () => chip.destroy()
          });
        }
      });
    }
  }

  private spawnImpactVfx(dir: number, willBreak: boolean): void {
    if (this.scene.textures.exists('shared_vfx_atlas') && !willBreak) {
      const spark = this.scene.add
        .sprite(this.x - dir * 6, this.groundY - this.sprite.displayHeight * 0.5, 'shared_vfx_atlas', 'hit_spark_02')
        .setScale(0.55)
        .setDepth(this.baseDepth + 30);
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        scale: 0.85,
        duration: 170,
        onComplete: () => spark.destroy()
      });
    }
    if (!willBreak) this.spawnChips(4, dir, 0.7);
  }

  private spawnBreakVfx(dir: number): void {
    this.spawnChips(14, dir, 1.2);
    if (this.scene.textures.exists('shared_vfx_atlas')) {
      const dust = this.scene.add
        .sprite(this.x, this.groundY - 6, 'shared_vfx_atlas', 'dust_02')
        .setOrigin(0.5, 1)
        .setScale(0.9)
        .setAlpha(0.9)
        .setDepth(this.baseDepth + 30);
      this.scene.tweens.add({
        targets: dust,
        alpha: 0,
        scale: 1.5,
        y: dust.y - 14,
        duration: 480,
        onComplete: () => dust.destroy()
      });
      const burst = this.scene.add
        .sprite(this.x, this.groundY - this.sprite.displayHeight * 0.45, 'shared_vfx_atlas', 'hit_spark_04')
        .setScale(0.8)
        .setDepth(this.baseDepth + 31);
      this.scene.tweens.add({
        targets: burst,
        alpha: 0,
        scale: 1.25,
        duration: 220,
        onComplete: () => burst.destroy()
      });
    }
    this.scene.cameras.main.shake(90, 0.0025);
  }

  private triggerHydrantGeyser(): void {
    if (!this.scene.textures.exists('stage01_hydrant_atlas')) return;
    this.geyserActive = true;
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 12);
    this.geyserSprite = this.scene.add
      .sprite(this.x, this.groundY - 4, 'stage01_hydrant_atlas', 'hydrant_geyser_03')
      .setOrigin(0.5, 1.0)
      .setScale(this.config.scale * 1.15)
      .setDepth(depth);

    if (this.scene.anims.exists('stage01:hydrant_geyser')) {
      this.geyserSprite.play('stage01:hydrant_geyser');
    }

    this.scene.time.delayedCall(3800, () => {
      this.geyserActive = false;
      if (this.geyserSprite) {
        this.geyserSprite.destroy();
        this.geyserSprite = null;
      }
    });
  }

  public destroy(): void {
    this.shadow.destroy();
    this.sprite.destroy();
    if (this.geyserSprite) {
      this.geyserSprite.destroy();
    }
  }
}
