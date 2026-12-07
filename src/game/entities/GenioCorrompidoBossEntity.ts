import Phaser from 'phaser';
import { BOSS_GENIO_BALANCE as B } from '../config/bossGenioBalance';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type GenioState =
  | 'INTRO' | 'IDLE' | 'FLOAT' | 'MOVE'
  | 'PREP_ATTACK' | 'ACTIVE_ATTACK'
  | 'PREP_SCROLLS' | 'ACTIVE_SCROLLS'
  | 'PREP_SPECIAL' | 'ACTIVE_SPECIAL'
  | 'RECOVERY' | 'HURT' | 'DEFEAT';

export class GenioCorrompidoBossEntity {
  public readonly name = B.displayName;
  public groundX: number;
  public groundY: number;
  public facing: 1 | -1 = -1;
  public readonly maxHp = B.maxHp;
  public hp: number = B.maxHp;
  public state: GenioState = 'INTRO';
  public isDefeated = false;
  public readonly sprite: Phaser.GameObjects.Sprite;
  public onSpawnProjectile?: (proj: ProjectileConfig) => void;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly container: Phaser.GameObjects.Container;
  private readonly telegraph: Phaser.GameObjects.Graphics;
  private readonly banner: Phaser.GameObjects.Text;
  private stateTimerMs: number = B.introDurationMs;
  private attackCooldownMs = 900;
  private lastSwing = -1;
  private dealt = false;
  private specialX = 0;
  private specialY = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.groundX = x;
    this.groundY = y;
    const depth = DepthSystem.computeDepthFromGroundY(y, 10);
    this.shadow = scene.add.ellipse(x, y, 92, 24, 0x000000, .5).setDepth(depth - 2);
    this.telegraph = scene.add.graphics().setDepth(-30);
    this.container = scene.add.container(x, y).setDepth(depth);
    this.sprite = scene.add.sprite(0, 0, 'boss_genio_corrompido_atlas', 'intro_01').setOrigin(.5, 1).setScale(.86);
    this.banner = scene.add.text(0, -235, '📖 O GÊNIO CORROMPIDO', {
      fontFamily: 'monospace', fontSize: '12px', color: '#c084fc',
      backgroundColor: '#090d16dd', padding: { x: 6, y: 2 }, fontStyle: 'bold'
    }).setOrigin(.5);
    this.container.add([this.sprite, this.banner]);
    this.play('intro', true);
    this.sync();
  }

  private play(name: string, force = false): void {
    const key = `boss_genio:${name}`;
    if (this.scene.anims.exists(key) && (force || this.sprite.anims.currentAnim?.key !== key)) {
      this.sprite.play(key, !force);
    }
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.groundX - 46, this.groundY - 220, 92, 220);
  }

  public tryReceiveHeroAttack(attack: ActiveHeroAttack, map?: StageMapSystem): boolean {
    if (this.isDefeated || this.state === 'INTRO' || attack.swingId === this.lastSwing) return false;
    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY + 16) return false;
    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) return false;
    this.lastSwing = attack.swingId;
    this.applyDamage(Math.round(attack.damage * (this.state === 'RECOVERY' ? 1.15 : 1)), attack.knockbackX * .3, map);
    return true;
  }

  public applyDamage(damage: number, knockbackX: number, map?: StageMapSystem): void {
    if (this.isDefeated) return;
    this.hp = Math.max(0, this.hp - Math.max(1, damage));
    if (map) {
      const r = map.resolveHeroMovement(this.groundX, this.groundY, this.groundX + knockbackX, this.groundY, B.footprint.w, B.footprint.h, 0);
      this.groundX = r.x;
      this.groundY = r.y;
    }
    if (this.hp <= 0) {
      this.isDefeated = true;
      this.state = 'DEFEAT';
      this.telegraph.clear();
      this.banner.setText('✅ PORTAL DESCONTAMINADO').setColor('#4ade80');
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
    this.attackCooldownMs = Math.max(0, this.attackCooldownMs - ms);
    this.facing = hero.groundX >= this.groundX ? 1 : -1;

    if (this.state === 'INTRO') {
      if (this.stateTimerMs <= 0) this.toIdle();
      return this.sync();
    }
    if (this.state === 'HURT' || this.state === 'RECOVERY') {
      if (this.stateTimerMs <= 0) this.toIdle();
      return this.sync();
    }
    if (this.state.startsWith('PREP_')) {
      this.drawTelegraph();
      if (this.stateTimerMs <= 0) this.activateAttack();
      return this.sync();
    }
    if (this.state.startsWith('ACTIVE_')) {
      if (!this.dealt && this.state !== 'ACTIVE_SCROLLS') this.tryHit(hero, map);
      if (this.stateTimerMs <= 0) {
        const finished = this.state;
        this.telegraph.clear();
        this.state = 'RECOVERY';
        this.stateTimerMs = finished === 'ACTIVE_SPECIAL' ? B.special.recoveryMs : B.strike.recoveryMs;
        this.attackCooldownMs = finished === 'ACTIVE_SPECIAL' ? B.special.cooldownMs : finished === 'ACTIVE_SCROLLS' ? B.scrolls.cooldownMs : B.strike.cooldownMs;
        this.play('idle');
      }
      return this.sync();
    }

    const dx = hero.groundX - this.groundX;
    const dy = hero.groundY - this.groundY;
    const dist = Math.hypot(dx, dy);
    if (this.attackCooldownMs <= 0) {
      if (Math.abs(dx) > 180) return this.begin('PREP_SCROLLS', B.scrolls.prepMs, 'scrolls');
      if (dist < 155 && Math.random() < .42) {
        this.specialX = hero.groundX;
        this.specialY = hero.groundY;
        return this.begin('PREP_SPECIAL', B.special.prepMs, 'special');
      }
      if (dist < B.strike.reachX + 24) return this.begin('PREP_ATTACK', B.strike.prepMs, 'attack');
    }

    const tx = hero.groundX - this.facing * B.preferredRangeX;
    const mx = tx - this.groundX;
    const mag = Math.hypot(mx, dy);
    if (mag > 12) {
      const r = map.resolveHeroMovement(this.groundX, this.groundY,
        this.groundX + mx / mag * B.walkSpeedX * dt,
        this.groundY + dy / mag * B.walkSpeedY * dt,
        B.footprint.w, B.footprint.h, 0);
      this.groundX = r.x;
      this.groundY = r.y;
      this.state = Math.abs(mx) > 80 ? 'MOVE' : 'FLOAT';
      this.play(this.state === 'MOVE' ? 'move' : 'float');
    } else this.toIdle();
    this.sync();
  }

  private begin(state: GenioState, duration: number, anim: string): void {
    this.state = state;
    this.stateTimerMs = duration;
    this.play(anim, true);
    this.drawTelegraph();
    this.sync();
  }

  private activateAttack(): void {
    this.dealt = false;
    if (this.state === 'PREP_ATTACK') {
      this.state = 'ACTIVE_ATTACK';
      this.stateTimerMs = B.strike.activeMs;
      this.play('attack', true);
    } else if (this.state === 'PREP_SCROLLS') {
      this.state = 'ACTIVE_SCROLLS';
      this.stateTimerMs = B.scrolls.activeMs;
      this.play('scrolls', true);
      this.onSpawnProjectile?.({
        kind: 'REQ_ENVELOPE', x: this.groundX + this.facing * 52, groundY: this.groundY,
        heightZ: 76, velocityX: this.facing * B.scrolls.projectileSpeedX, velocityY: 0,
        damage: B.scrolls.damage, stunsHero: false, labelText: 'DOCS B3/CERC'
      });
    } else {
      this.state = 'ACTIVE_SPECIAL';
      this.stateTimerMs = B.special.activeMs;
      this.play('special', true);
    }
  }

  private tryHit(hero: HeroEntity, map: StageMapSystem): void {
    if (this.state === 'ACTIVE_ATTACK') {
      if (Math.abs(hero.groundX - this.groundX) <= B.strike.reachX &&
          Math.abs(hero.groundY - this.groundY) <= B.strike.reachY && hero.jumpHeightZ < 56) {
        this.dealt = true;
        hero.receiveDamage(B.strike.damage, this.groundX, false, map, 'GENIO_LIVRO');
      }
      return;
    }
    if (Math.abs(hero.groundX - this.specialX) <= B.special.radiusX &&
        Math.abs(hero.groundY - this.specialY) <= B.special.radiusY &&
        hero.jumpHeightZ < B.special.dodgeJumpZ) {
      this.dealt = true;
      hero.receiveDamage(B.special.damage, this.groundX, false, map, 'GENIO_PORTAL');
    }
  }

  private drawTelegraph(): void {
    this.telegraph.clear();
    if (this.state !== 'PREP_SPECIAL' && this.state !== 'ACTIVE_SPECIAL') return;
    const color = this.state === 'PREP_SPECIAL' ? 0xc084fc : 0xef4444;
    this.telegraph.fillStyle(color, this.state === 'PREP_SPECIAL' ? .18 : .34);
    this.telegraph.lineStyle(3, color, .95);
    this.telegraph.fillEllipse(this.specialX, this.specialY, B.special.radiusX * 2, B.special.radiusY * 2);
    this.telegraph.strokeEllipse(this.specialX, this.specialY, B.special.radiusX * 2, B.special.radiusY * 2);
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
