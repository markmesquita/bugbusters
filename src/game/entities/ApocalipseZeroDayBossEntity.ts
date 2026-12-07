import Phaser from 'phaser';
import { BOSS_APOCALIPSE_BALANCE as B } from '../config/bossApocalipseBalance';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type ApocalipseState =
  | 'INTRO' | 'IDLE' | 'MOVE' | 'PREP_ATTACK' | 'ACTIVE_ATTACK'
  | 'PREP_PROJECTILE' | 'ACTIVE_PROJECTILE' | 'PREP_STORM' | 'ACTIVE_STORM'
  | 'RECOVERY' | 'HURT' | 'DEFEAT';

export class ApocalipseZeroDayBossEntity {
  public readonly name = B.displayName;
  public groundX: number;
  public groundY: number;
  public readonly maxHp = B.maxHp;
  public hp: number = B.maxHp;
  public state: ApocalipseState = 'INTRO';
  public isDefeated = false;
  public onSpawnProjectile?: (config: ProjectileConfig) => void;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly telegraph: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private facing: 1 | -1 = -1;
  private stateTimerMs: number = B.introDurationMs;
  private cooldownMs = 800;
  private lastSwing = -1;
  private dealt = false;
  private stormX = 0;
  private stormY = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.groundX = x;
    this.groundY = y;
    const depth = DepthSystem.computeDepthFromGroundY(y, 10);
    this.shadow = scene.add.ellipse(x, y, 108, 27, 0x000000, .52).setDepth(depth - 2);
    this.telegraph = scene.add.graphics().setDepth(-30);
    this.container = scene.add.container(x, y).setDepth(depth);
    this.sprite = scene.add.sprite(0, 0, 'boss_apocalipse_zeroday_atlas', 'idle_01')
      .setOrigin(.5, 1).setScale(.58);
    this.label = scene.add.text(0, -245, '☣ APOCALIPSE ZERO-DAY', {
      fontFamily: 'monospace', fontSize: '13px', color: '#fb7185',
      backgroundColor: '#090d16dd', padding: { x: 7, y: 3 }, fontStyle: 'bold'
    }).setOrigin(.5);
    this.container.add([this.sprite, this.label]);
    this.play('idle', true);
    this.sync();
  }

  private play(name: string, force = false): void {
    const key = `boss_apocalipse:${name}`;
    if (this.scene.anims.exists(key) && (force || this.sprite.anims.currentAnim?.key !== key)) {
      this.sprite.play(key, !force);
    }
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.groundX - 52, this.groundY - 220, 104, 220);
  }

  public tryReceiveHeroAttack(attack: ActiveHeroAttack, map?: StageMapSystem): boolean {
    if (this.isDefeated || this.state === 'INTRO' || attack.swingId === this.lastSwing) return false;
    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY + 18) return false;
    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) return false;
    this.lastSwing = attack.swingId;
    this.applyDamage(Math.round(attack.damage * (this.state === 'RECOVERY' ? 1.18 : 1)), attack.knockbackX * .2, map);
    return true;
  }

  private applyDamage(damage: number, knockbackX: number, map?: StageMapSystem): void {
    this.hp = Math.max(0, this.hp - Math.max(1, damage));
    if (map) {
      const next = map.resolveHeroMovement(this.groundX, this.groundY, this.groundX + knockbackX,
        this.groundY, B.footprint.w, B.footprint.h, 0);
      this.groundX = next.x;
      this.groundY = next.y;
    }
    if (this.hp <= 0) {
      this.isDefeated = true;
      this.state = 'DEFEAT';
      this.telegraph.clear();
      this.label.setText('✅ ZERO-DAY CONTIDO').setColor('#4ade80');
      this.play('defeat', true);
    } else if (!this.state.startsWith('PREP_') && !this.state.startsWith('ACTIVE_')) {
      this.state = 'HURT';
      this.stateTimerMs = B.hurtDurationMs;
      this.play('hurt', true);
    }
    this.sync();
  }

  public update(dt: number, hero: HeroEntity, map: StageMapSystem): void {
    if (this.isDefeated) return this.sync();
    const ms = dt * 1000;
    this.stateTimerMs -= ms;
    this.cooldownMs = Math.max(0, this.cooldownMs - ms);
    this.facing = hero.groundX >= this.groundX ? 1 : -1;
    if (this.state === 'INTRO' || this.state === 'HURT' || this.state === 'RECOVERY') {
      if (this.stateTimerMs <= 0) this.toIdle();
      return this.sync();
    }
    if (this.state.startsWith('PREP_')) {
      this.drawTelegraph();
      if (this.stateTimerMs <= 0) this.activate();
      return this.sync();
    }
    if (this.state.startsWith('ACTIVE_')) {
      if (!this.dealt && this.state !== 'ACTIVE_PROJECTILE') this.tryHit(hero, map);
      if (this.stateTimerMs <= 0) {
        const finished = this.state;
        this.telegraph.clear();
        this.state = 'RECOVERY';
        this.stateTimerMs = finished === 'ACTIVE_STORM' ? B.storm.recoveryMs : B.strike.recoveryMs;
        this.cooldownMs = 850;
        this.play('idle');
      }
      return this.sync();
    }
    const dx = hero.groundX - this.groundX;
    const dy = hero.groundY - this.groundY;
    const distance = Math.hypot(dx, dy);
    if (this.cooldownMs <= 0) {
      if (Math.abs(dx) > 210) return this.begin('PREP_PROJECTILE', B.projectile.prepMs, 'attack');
      if (distance < 150 && Math.random() < .42) {
        this.stormX = hero.groundX;
        this.stormY = hero.groundY;
        return this.begin('PREP_STORM', B.storm.prepMs, 'storm');
      }
      if (distance < B.strike.reachX + 30) return this.begin('PREP_ATTACK', B.strike.prepMs, 'attack');
    }
    const targetX = hero.groundX - this.facing * B.preferredRangeX;
    const mx = targetX - this.groundX;
    const magnitude = Math.hypot(mx, dy);
    if (magnitude > 12) {
      const next = map.resolveHeroMovement(this.groundX, this.groundY,
        this.groundX + mx / magnitude * B.walkSpeedX * dt,
        this.groundY + dy / magnitude * B.walkSpeedY * dt,
        B.footprint.w, B.footprint.h, 0);
      this.groundX = next.x;
      this.groundY = next.y;
      this.state = 'MOVE';
      this.play('move');
    } else this.toIdle();
    this.sync();
  }

  private begin(state: ApocalipseState, duration: number, animation: string): void {
    this.state = state;
    this.stateTimerMs = duration;
    this.play(animation, true);
    this.drawTelegraph();
    this.sync();
  }

  private activate(): void {
    this.dealt = false;
    if (this.state === 'PREP_ATTACK') {
      this.state = 'ACTIVE_ATTACK';
      this.stateTimerMs = B.strike.activeMs;
    } else if (this.state === 'PREP_PROJECTILE') {
      this.state = 'ACTIVE_PROJECTILE';
      this.stateTimerMs = B.projectile.activeMs;
      this.onSpawnProjectile?.({
        kind: 'SPARK', x: this.groundX + this.facing * 60, groundY: this.groundY,
        heightZ: 82, velocityX: this.facing * B.projectile.speedX, velocityY: 0,
        damage: B.projectile.damage, stunsHero: false, labelText: 'ZERO-DAY'
      });
    } else {
      this.state = 'ACTIVE_STORM';
      this.stateTimerMs = B.storm.activeMs;
      this.play('shield', true);
    }
  }

  private tryHit(hero: HeroEntity, map: StageMapSystem): void {
    if (this.state === 'ACTIVE_ATTACK') {
      if (Math.abs(hero.groundX - this.groundX) <= B.strike.reachX &&
          Math.abs(hero.groundY - this.groundY) <= B.strike.reachY && hero.jumpHeightZ < 54) {
        this.dealt = true;
        hero.receiveDamage(B.strike.damage, this.groundX, false, map, 'APOCALIPSE_GOLPE');
      }
    } else if (Math.abs(hero.groundX - this.stormX) <= B.storm.radiusX &&
               Math.abs(hero.groundY - this.stormY) <= B.storm.radiusY &&
               hero.jumpHeightZ < B.storm.dodgeJumpZ) {
      this.dealt = true;
      hero.receiveDamage(B.storm.damage, this.groundX, false, map, 'APOCALIPSE_TEMPESTADE');
    }
  }

  private drawTelegraph(): void {
    this.telegraph.clear();
    if (this.state !== 'PREP_STORM' && this.state !== 'ACTIVE_STORM') return;
    const color = this.state === 'PREP_STORM' ? 0xfb7185 : 0xef4444;
    this.telegraph.fillStyle(color, this.state === 'PREP_STORM' ? .18 : .35);
    this.telegraph.lineStyle(3, color, .95);
    this.telegraph.fillEllipse(this.stormX, this.stormY, B.storm.radiusX * 2, B.storm.radiusY * 2);
    this.telegraph.strokeEllipse(this.stormX, this.stormY, B.storm.radiusX * 2, B.storm.radiusY * 2);
  }

  private toIdle(): void {
    this.state = 'IDLE';
    this.play('idle');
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
