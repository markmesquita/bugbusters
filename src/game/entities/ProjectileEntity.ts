import Phaser from 'phaser';
import { DepthSystem } from '../systems/DepthSystem';

export type ProjectileKind =
  | 'REQ_ENVELOPE'
  | 'SCOPE_BALLOON'
  | 'TIME_PULSE'
  | 'UNPLANNED_REQ'
  | 'THROWN_GEAR'
  | 'FISCAL_STAMP'
  | 'SPARK';

export interface ProjectileConfig {
  kind: ProjectileKind;
  x: number;
  groundY: number;
  heightZ: number;
  velocityX: number;
  velocityY: number;
  damage: number;
  stunsHero: boolean;
  spawnsBugOnExpire?: boolean;
  labelText?: string;
}

export class ProjectileEntity {
  public readonly config: ProjectileConfig;
  public x: number;
  public groundY: number;
  public heightZ: number;
  public isExpired = false;

  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly container: Phaser.GameObjects.Container;
  private lifeTimerMs = 2800;

  constructor(scene: Phaser.Scene, config: ProjectileConfig) {
    this.config = config;
    this.x = config.x;
    this.groundY = config.groundY;
    this.heightZ = config.heightZ;

    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 14);
    this.shadow = scene.add
      .ellipse(this.x, this.groundY, 28, 10, 0x000000, 0.38)
      .setDepth(depth - 1);

    this.container = scene.add
      .container(this.x, this.groundY - this.heightZ)
      .setDepth(depth);

    if (config.kind === 'REQ_ENVELOPE') {
      const bolt = scene.add
        .sprite(0, 0, 'shared_vfx_atlas', 'energy_bolt_03')
        .setScale(0.42)
        .setFlipX(config.velocityX < 0);
      const tag = scene.add
        .text(0, -2, '<REQ>', {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#f472b6',
          backgroundColor: '#1e1b4b',
          padding: { x: 3, y: 1 },
          fontStyle: 'bold'
        })
        .setOrigin(0.5);
      this.container.add([bolt, tag]);
    } else if (config.kind === 'SCOPE_BALLOON') {
      const ring = scene.add
        .sprite(0, 0, 'shared_vfx_atlas', 'ring_blue_03')
        .setScale(0.55)
        .setTint(0xfacc15);
      const balloonTxt = scene.add
        .text(0, 0, config.labelText ?? '💬 "Muda hoje!"', {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#090d16',
          backgroundColor: '#fef08a',
          padding: { x: 5, y: 3 },
          fontStyle: 'bold'
        })
        .setOrigin(0.5);
      this.container.add([ring, balloonTxt]);
    } else if (config.kind === 'UNPLANNED_REQ') {
      const note = scene.add
        .rectangle(0, 0, 54, 22, 0xfef3c7, 1)
        .setStrokeStyle(2, 0xb45309, 1);
      const tag = scene.add
        .text(0, 0, config.labelText ?? 'FORA DO ESCOPO', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#7f1d1d',
          fontStyle: 'bold'
        })
        .setOrigin(0.5);
      this.container.add([note, tag]);
    } else if (config.kind === 'SPARK') {
      const bolt = scene.add.rectangle(0, 0, 36, 8, 0x67e8f9, 1).setStrokeStyle(2, 0xe0f2fe, 1);
      this.container.add(bolt);
    } else if (config.kind === 'FISCAL_STAMP') {
      const note = scene.add
        .rectangle(0, 0, 58, 28, 0x7f1d1d, 1)
        .setStrokeStyle(2, 0xfca5a5, 1);
      const tag = scene.add
        .text(0, 0, config.labelText ?? 'CARIMBO', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#fee2e2',
          fontStyle: 'bold'
        })
        .setOrigin(0.5);
      this.container.add([note, tag]);
    } else if (config.kind === 'THROWN_GEAR') {
      const atlas = config.labelText === 'NOTEBOOK' ? 'shared_items_atlas' : 'stage02_props_atlas';
      const frame = config.labelText === 'NOTEBOOK' ? 'laptop_plac' : 'keyboard_01';
      if (scene.textures.exists(atlas)) {
        const gear = scene.add.sprite(0, 0, atlas, frame).setScale(0.28);
        this.container.add(gear);
      }
      const tag = scene.add
        .text(0, -18, config.labelText ?? 'ARMA', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#e0f2fe',
          backgroundColor: '#0f172acc'
        })
        .setOrigin(0.5);
      this.container.add(tag);
    } else {
      const slash = scene.add
        .sprite(0, 0, 'shared_vfx_atlas', 'slash_blue_04')
        .setScale(0.65)
        .setFlipX(config.velocityX < 0);
      this.container.add(slash);
    }
  }

  public update(dtSeconds: number): void {
    if (this.isExpired) return;
    this.lifeTimerMs -= dtSeconds * 1000;
    if (this.lifeTimerMs <= 0) {
      this.isExpired = true;
      return;
    }

    this.x += this.config.velocityX * dtSeconds;
    this.groundY = Phaser.Math.Clamp(
      this.groundY + this.config.velocityY * dtSeconds,
      495,
      690
    );

    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 14);
    this.shadow.setPosition(this.x, this.groundY).setDepth(depth - 1);
    this.container
      .setPosition(this.x, this.groundY - this.heightZ)
      .setDepth(depth);
  }

  public getHitRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(
      this.x - 22,
      this.groundY - this.heightZ - 18,
      44,
      36
    );
  }

  public destroy(): void {
    this.shadow.destroy();
    this.container.destroy(true);
  }
}
