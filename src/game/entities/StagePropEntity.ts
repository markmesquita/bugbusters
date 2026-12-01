import Phaser from 'phaser';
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
  destructibleFrames?: string[];
  isHydrant?: boolean;
  dropItemType?: CollectibleItemType;
  label: string;
  x: number;
  groundY: number;
  scale: number;
  footprint: { w: number; h: number };
  blocksJump: boolean;
  destructible: boolean;
}

/**
 * Entidade de objeto de cenário (Hidrante Animado, Veículo Estacionado, Caixa de Homologação, Barril, etc.)
 * com sombra projetada no solo, profundidade visual dinâmica (depth = groundY), footprint físico
 * nos pés separado da altura visual, estados destrutíveis e gêiser de água para hidrantes.
 */
export class StagePropEntity {
  public readonly config: StagePropConfig;
  public readonly x: number;
  public readonly groundY: number;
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

    const atlasKey = config.atlasKey ?? defaultAtlasKey;
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);

    this.shadow = scene.add
      .ellipse(
        this.x,
        this.groundY,
        config.footprint.w * 1.12,
        Math.max(14, config.footprint.h * 0.92),
        0x000000,
        0.42
      )
      .setDepth(depth - 1);

    this.sprite = scene.add
      .sprite(this.x, this.groundY, atlasKey, config.frame)
      .setOrigin(0.5, 1.0)
      .setScale(config.scale)
      .setDepth(depth);
  }

  public getFootprintRect(): Phaser.Geom.Rectangle {
    const fw = this.config.footprint.w;
    const fh = this.config.footprint.h;
    return new Phaser.Geom.Rectangle(
      this.x - fw / 2,
      this.groundY - fh / 2,
      fw,
      fh
    );
  }

  public isSolidForHero(jumpHeightZ: number): boolean {
    if (this.isBroken && !this.config.blocksJump) {
      return false;
    }
    if (this.config.blocksJump) {
      return true;
    }
    return jumpHeightZ < 55;
  }

  /**
   * Processa impacto de um golpe (identificado por swingId único para evitar múltiplos hits no mesmo ataque).
   * Retorna o tipo de item dropado caso o objeto acabe de ser totalmente quebrado.
   */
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
      .sprite(this.x, this.groundY - 4, 'stage01_hydrant_atlas', 'hydrant_geyser_01')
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
