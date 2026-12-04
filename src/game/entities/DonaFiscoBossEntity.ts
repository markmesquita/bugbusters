import Phaser from 'phaser';
import { BOSS_FISCO_BALANCE } from '../config/bossFiscoBalance';
import { WORLD_CHARACTER_SCALES } from '../config/worldScaleConfig';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type GolemState =
  | 'INTRO'
  | 'IDLE'
  | 'WALK'
  | 'PREP_PUNCH'
  | 'ACTIVE_PUNCH'
  | 'PREP_SLAM'
  | 'ACTIVE_SLAM'
  | 'PREP_THROW'
  | 'ACTIVE_THROW'
  | 'RECOVERY'
  | 'HURT'
  | 'DEFEAT';

/**
 * Chefão da Fase 2: DONA FISCO.
 * Folha oficial `boss_03_dona_fisco_sheet.png`, sem redesenho.
 * Ataques: carimbo, impacto no piso e ondas de carimbos fiscais.
 */
export class DonaFiscoBossEntity {
  public readonly name = BOSS_FISCO_BALANCE.displayName;
  public groundX: number;
  public groundY: number;
  public facing: 1 | -1 = -1;
  public readonly maxHp: number = BOSS_FISCO_BALANCE.maxHp;
  public hp: number = BOSS_FISCO_BALANCE.maxHp;
  public state: GolemState = 'INTRO';
  public isDefeated = false;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly telegraph: Phaser.GameObjects.Graphics;
  private readonly container: Phaser.GameObjects.Container;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly banner: Phaser.GameObjects.Text;

  private stateTimerMs: number = BOSS_FISCO_BALANCE.introDurationMs;
  private attackCooldownMs = 900;
  private lastSwing = -1;
  private slamOriginX = 0;
  private slamOriginY = 0;
  private dealt = false;

  public onSpawnProjectile?: (proj: ProjectileConfig) => void;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.groundX = x;
    this.groundY = y;
    const depth = DepthSystem.computeDepthFromGroundY(y, 10);
    this.shadow = scene.add.ellipse(x, y, 86, 24, 0x000000, 0.5).setDepth(depth - 2);
    this.telegraph = scene.add.graphics().setDepth(-30).setVisible(false);
    this.container = scene.add.container(x, y).setDepth(depth);
    this.sprite = scene.add
      .sprite(0, 0, 'boss_dona_fisco_atlas', 'idle_01')
      .setOrigin(0.5, 1)
      .setScale(WORLD_CHARACTER_SCALES.boss_dona_fisco.renderScale);
    this.banner = scene.add
      .text(0, -250, '📑 DONA FISCO', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fdba74',
        backgroundColor: '#090d16dd',
        padding: { x: 6, y: 2 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    this.container.add([this.sprite, this.banner]);
    this.play('idle', true);
    this.sync();
  }

  private play(row: string, force = false): void {
    const key = `boss_fisco:${row}`;
    if (!this.scene.anims.exists(key)) return;
    if (this.sprite.anims.currentAnim?.key !== key || force) {
      this.sprite.play(key, !force);
    }
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.groundX - 48, this.groundY - 230, 96, 230);
  }

  public tryReceiveHeroAttack(attack: ActiveHeroAttack, mapSystem?: StageMapSystem): boolean {
    if (this.isDefeated || this.state === 'INTRO') return false;
    if (attack.swingId === this.lastSwing) return false;
    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY + 16) return false;
    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) return false;
    this.lastSwing = attack.swingId;
    const mult = this.state === 'RECOVERY' ? 1.15 : 1;
    this.applyDamage(Math.round(attack.damage * mult), attack.knockbackX * 0.4, mapSystem);
    return true;
  }

  public applyDamage(damage: number, knockbackX: number, mapSystem?: StageMapSystem): void {
    if (this.isDefeated) return;
    this.hp = Math.max(0, this.hp - Math.max(1, damage));
    if (mapSystem) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        this.groundX + knockbackX,
        this.groundY,
        BOSS_FISCO_BALANCE.footprint.w,
        BOSS_FISCO_BALANCE.footprint.h,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
    }
    if (this.hp <= 0) {
      this.isDefeated = true;
      this.state = 'DEFEAT';
      this.telegraph.setVisible(false).clear();
      this.banner.setText('💥 ESCOPO CONTIDO').setColor('#4ade80');
      this.play('defeat', true);
      this.sync();
      return;
    }
    if (this.state !== 'HURT' && this.state !== 'PREP_SLAM' && this.state !== 'ACTIVE_SLAM') {
      this.state = 'HURT';
      this.stateTimerMs = BOSS_FISCO_BALANCE.hurtDurationMs;
      this.play('hurt', true);
    }
    this.sync();
  }

  public update(dtSeconds: number, hero: HeroEntity, mapSystem: StageMapSystem): void {
    if (this.isDefeated) {
      this.sync();
      return;
    }
    const dtMs = dtSeconds * 1000;
    this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    this.facing = hero.groundX >= this.groundX ? 1 : -1;
    this.stateTimerMs -= dtMs;

    if (this.state === 'INTRO') {
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.play('idle');
      }
      this.sync();
      return;
    }

    if (this.state === 'HURT' || this.state === 'RECOVERY') {
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.play('idle');
      }
      this.sync();
      return;
    }

    if (this.state === 'PREP_PUNCH' || this.state === 'PREP_SLAM' || this.state === 'PREP_THROW') {
      this.drawTelegraph();
      if (this.stateTimerMs <= 0) {
        this.dealt = false;
        if (this.state === 'PREP_PUNCH') {
          this.state = 'ACTIVE_PUNCH';
          this.stateTimerMs = BOSS_FISCO_BALANCE.punch.activeMs;
          this.play('punch', true);
        } else if (this.state === 'PREP_SLAM') {
          this.state = 'ACTIVE_SLAM';
          this.stateTimerMs = BOSS_FISCO_BALANCE.slam.activeMs;
          this.play('slam', true);
        } else {
          this.state = 'ACTIVE_THROW';
          this.stateTimerMs = BOSS_FISCO_BALANCE.throwReq.activeMs;
          this.play('throw', true);
          const speed = BOSS_FISCO_BALANCE.throwReq.projectileSpeedX;
          const wave = [
            { heightZ: 62, velocityX: this.facing * (speed - 40) },
            { heightZ: 96, velocityX: this.facing * speed },
            { heightZ: 128, velocityX: this.facing * (speed + 36) }
          ];
          for (const stamp of wave) {
            this.onSpawnProjectile?.({
              kind: 'FISCAL_STAMP',
              x: this.groundX + this.facing * 36,
              groundY: this.groundY,
              heightZ: stamp.heightZ,
              velocityX: stamp.velocityX,
              velocityY: 0,
              damage: BOSS_FISCO_BALANCE.throwReq.damage,
              stunsHero: false,
              labelText: 'CARIMBO'
            });
          }
        }
      }
      this.sync();
      return;
    }

    if (this.state === 'ACTIVE_PUNCH' || this.state === 'ACTIVE_SLAM' || this.state === 'ACTIVE_THROW') {
      if (!this.dealt && this.state !== 'ACTIVE_THROW') {
        this.tryHitHero(hero, mapSystem);
      }
      if (this.stateTimerMs <= 0) {
        const finished = this.state;
        this.telegraph.setVisible(false).clear();
        this.state = 'RECOVERY';
        this.stateTimerMs =
          finished === 'ACTIVE_SLAM'
            ? BOSS_FISCO_BALANCE.slam.recoveryMs
            : BOSS_FISCO_BALANCE.punch.recoveryMs;
        this.attackCooldownMs =
          finished === 'ACTIVE_SLAM'
            ? BOSS_FISCO_BALANCE.slam.cooldownMs
            : finished === 'ACTIVE_THROW'
              ? BOSS_FISCO_BALANCE.throwReq.cooldownMs
              : BOSS_FISCO_BALANCE.punch.cooldownMs;
        this.play('idle');
      }
      this.sync();
      return;
    }

    const dx = hero.groundX - this.groundX;
    const dist = Math.hypot(dx, hero.groundY - this.groundY);
    if (this.attackCooldownMs <= 0) {
      if (Math.abs(dx) >= BOSS_FISCO_BALANCE.throwReq.triggerMinDx) {
        this.begin('PREP_THROW', BOSS_FISCO_BALANCE.throwReq.prepMs, 'throw');
        return;
      }
      if (dist < 150 && Math.random() < 0.45) {
        this.slamOriginX = this.groundX + this.facing * 70;
        this.slamOriginY = hero.groundY;
        this.begin('PREP_SLAM', BOSS_FISCO_BALANCE.slam.prepMs, 'slam');
        return;
      }
      if (dist < BOSS_FISCO_BALANCE.punch.reachX + 20) {
        this.begin('PREP_PUNCH', BOSS_FISCO_BALANCE.punch.prepMs, 'punch');
        return;
      }
    }

    const targetX = hero.groundX - this.facing * BOSS_FISCO_BALANCE.preferredRangeX;
    const mx = targetX - this.groundX;
    const my = hero.groundY - this.groundY;
    const mag = Math.hypot(mx, my);
    if (mag > 12) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        this.groundX + (mx / mag) * BOSS_FISCO_BALANCE.walkSpeedX * dtSeconds,
        this.groundY + (my / mag) * BOSS_FISCO_BALANCE.walkSpeedY * dtSeconds,
        BOSS_FISCO_BALANCE.footprint.w,
        BOSS_FISCO_BALANCE.footprint.h,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
      this.state = 'WALK';
      this.play('walk');
    } else {
      this.state = 'IDLE';
      this.play('idle');
    }
    this.sync();
  }

  private begin(state: GolemState, ms: number, anim: string): void {
    this.state = state;
    this.stateTimerMs = ms;
    this.play(anim, true);
    this.telegraph.setVisible(true);
    this.sync();
  }

  private tryHitHero(hero: HeroEntity, mapSystem: StageMapSystem): void {
    const dx = Math.abs(hero.groundX - this.groundX);
    const dy = Math.abs(hero.groundY - this.groundY);
    if (this.state === 'ACTIVE_PUNCH') {
      const inFront = this.facing === 1 ? hero.groundX >= this.groundX - 16 : hero.groundX <= this.groundX + 16;
      if (inFront && dx <= BOSS_FISCO_BALANCE.punch.reachX && dy <= BOSS_FISCO_BALANCE.punch.reachY && hero.jumpHeightZ < 56) {
        this.dealt = true;
        hero.receiveDamage(BOSS_FISCO_BALANCE.punch.damage, this.groundX, false, mapSystem, 'FISCO_CARIMBO');
      }
      return;
    }
    const sx = Math.abs(hero.groundX - this.slamOriginX);
    const sy = Math.abs(hero.groundY - this.slamOriginY);
    if (
      sx <= BOSS_FISCO_BALANCE.slam.radiusX &&
      sy <= BOSS_FISCO_BALANCE.slam.radiusY &&
      hero.jumpHeightZ < BOSS_FISCO_BALANCE.slam.dodgeJumpZ
    ) {
      this.dealt = true;
      hero.receiveDamage(BOSS_FISCO_BALANCE.slam.damage, this.groundX, false, mapSystem, 'FISCO_IMPACTO');
    }
  }

  private drawTelegraph(): void {
    this.telegraph.clear();
    if (this.state !== 'PREP_SLAM' && this.state !== 'ACTIVE_SLAM') return;
    this.telegraph.setVisible(true);
    const color = this.state === 'PREP_SLAM' ? 0xfacc15 : 0xef4444;
    this.telegraph.lineStyle(3, color, 0.95);
    this.telegraph.fillStyle(color, this.state === 'PREP_SLAM' ? 0.18 : 0.32);
    this.telegraph.fillEllipse(
      this.slamOriginX,
      this.slamOriginY,
      BOSS_FISCO_BALANCE.slam.radiusX * 2,
      BOSS_FISCO_BALANCE.slam.radiusY * 2
    );
    this.telegraph.strokeEllipse(
      this.slamOriginX,
      this.slamOriginY,
      BOSS_FISCO_BALANCE.slam.radiusX * 2,
      BOSS_FISCO_BALANCE.slam.radiusY * 2
    );
  }

  private sync(): void {
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow.setPosition(this.groundX, this.groundY).setDepth(depth - 2);
    this.container.setPosition(this.groundX, this.groundY).setDepth(depth);
    this.sprite.setFlipX(this.facing === -1);
  }

  public destroy(): void {
    this.shadow.destroy();
    this.telegraph.destroy();
    this.container.destroy(true);
  }
}
