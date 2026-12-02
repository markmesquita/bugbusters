import Phaser from 'phaser';
import { AssetPhysicsCategory } from '../config/worldScaleConfig';
import { DepthSystem } from '../systems/DepthSystem';

export type CollectibleItemType =
  | 'CAFE_EXPRESSO'
  | 'LANCHE_MADRUGADA'
  | 'MOEDA_ALADA'
  | 'CHAVE_CONSENTIMENTO'
  | 'RADIO_RDM';

export interface StagePropConfig {
  id: string;
  atlasKey?: string;
  frame: string;
  category?: AssetPhysicsCategory;
  destructibleFrames?: string[];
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

/**
 * Entidade física e visual de objeto de cenário (Classificação Física Seção 8):
 * - DECORATION | SOLID | LOW_OBSTACLE | HIGH_OBSTACLE | DESTRUCTIBLE | INTERACTIVE | OCCLUDER
 * - Separa explicitamente o bounding box visual do sprite e o footprint físico no solo.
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

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private geyserSprite: Phaser.GameObjects.Sprite | null = null;
  private damageStage = 0;
  private lastHitSwingId = -1;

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

    this.physicalHeightZ =
      config.physicalHeightZ ?? (config.blocksJump ? 155 : config.footprint.w > 0 ? 62 : 0);
    this.causesDamage = Boolean(config.causesDamage);

    const atlasKey = config.atlasKey ?? defaultAtlasKey;
    const isArchitecture = this.category === 'SOLID' && this.groundY <= 468;
    const depth = isArchitecture
      ? -25 + Math.round(this.groundY * 0.02)
      : DepthSystem.computeDepthFromGroundY(this.groundY, 10);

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

  public isSolidForHero(jumpHeightZ: number): boolean {
    if (this.category === 'DECORATION' || this.category === 'OCCLUDER') {
      return false;
    }
    if (this.config.footprint.w <= 0 || this.config.footprint.h <= 0) {
      return false;
    }
    if (this.isBroken && !this.config.blocksJump) {
      return false;
    }
    if (this.config.blocksJump || this.category === 'HIGH_OBSTACLE' || this.category === 'SOLID') {
      return true;
    }
    return jumpHeightZ < this.physicalHeightZ;
  }

  public onHitByAttack(swingId?: number): CollectibleItemType | null {
    if (!this.config.destructible || this.isBroken) return null;
    if (swingId !== undefined && swingId === this.lastHitSwingId) {
      return null;
    }
    if (swingId !== undefined) {
      this.lastHitSwingId = swingId;
    }

    this.scene.tweens.add({
      targets: this.sprite,
      x: this.x + 5,
      yoyo: true,
      repeat: 2,
      duration: 35,
      onComplete: () => {
        this.sprite.x = this.x;
      }
    });

    const frames = this.config.destructibleFrames;
    if (frames && frames.length > 1) {
      this.damageStage = Math.min(frames.length - 1, this.damageStage + 1);
      this.sprite.setFrame(frames[this.damageStage]);

      if (this.damageStage === frames.length - 1) {
        this.isBroken = true;
        this.shadow.setAlpha(0.18);
        if (this.config.isHydrant) {
          this.triggerHydrantGeyser();
        }
        return this.config.dropItemType ?? null;
      }
    }
    return null;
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
