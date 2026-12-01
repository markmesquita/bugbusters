import Phaser from 'phaser';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type Stage01EnemyKind = 'SYNTAX_BUG' | 'HTTP_400' | 'REQ_SPAMMER';

export type EnemyState =
  | 'SPAWN'
  | 'IDLE'
  | 'WALK'
  | 'ATTACK_PREP'
  | 'ATTACK_ACTIVE'
  | 'ATTACK_RECOVERY'
  | 'HURT'
  | 'STUNNED'
  | 'DEFEAT';

interface EnemyKindProfile {
  kind: Stage01EnemyKind;
  displayName: string;
  atlasKey: string;
  animPrefix: string;
  maxHp: number;
  moveSpeedX: number;
  moveSpeedY: number;
  scale: number;
  scoreValue: number;
  preferredRangeX: number;
  attackReachX: number;
  attackDamage: number;
  prepDurationMs: number;
  activeDurationMs: number;
  recoveryDurationMs: number;
  cooldownDurationMs: number;
}

const ENEMY_PROFILES: Record<Stage01EnemyKind, EnemyKindProfile> = {
  SYNTAX_BUG: {
    kind: 'SYNTAX_BUG',
    displayName: 'Bug de Sintaxe',
    atlasKey: 'enemy_green_beetle_atlas',
    animPrefix: 'enemy_beetle',
    maxHp: 38,
    moveSpeedX: 148,
    moveSpeedY: 112,
    scale: 0.72,
    scoreValue: 150,
    preferredRangeX: 56,
    attackReachX: 66,
    attackDamage: 8,
    prepDurationMs: 280,
    activeDurationMs: 220,
    recoveryDurationMs: 320,
    cooldownDurationMs: 1150
  },
  HTTP_400: {
    kind: 'HTTP_400',
    displayName: 'Erro 400 (Bad Request)',
    atlasKey: 'enemy_http_400_atlas',
    animPrefix: 'enemy_http400',
    maxHp: 64,
    moveSpeedX: 112,
    moveSpeedY: 86,
    scale: 0.80,
    scoreValue: 250,
    preferredRangeX: 68,
    attackReachX: 78,
    attackDamage: 13,
    prepDurationMs: 360,
    activeDurationMs: 260,
    recoveryDurationMs: 420,
    cooldownDurationMs: 1450
  },
  REQ_SPAMMER: {
    kind: 'REQ_SPAMMER',
    displayName: 'Spammer de Requisição <REQ>',
    atlasKey: 'enemy_purple_goblin_atlas',
    animPrefix: 'enemy_goblin',
    maxHp: 52,
    moveSpeedX: 128,
    moveSpeedY: 98,
    scale: 0.78,
    scoreValue: 300,
    preferredRangeX: 235,
    attackReachX: 280,
    attackDamage: 11,
    prepDurationMs: 440,
    activeDurationMs: 240,
    recoveryDurationMs: 460,
    cooldownDurationMs: 1850
  }
};

export class EnemyEntity {
  public readonly id: string;
  public readonly profile: EnemyKindProfile;
  public groundX: number;
  public groundY: number;
  public facing: 1 | -1 = -1;
  public hp: number;
  public maxHp: number;
  public state: EnemyState = 'SPAWN';
  public isDead = false;
  public readyToRemove = false;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly container: Phaser.GameObjects.Container;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly hpBarBg: Phaser.GameObjects.Rectangle;
  private readonly hpBarFill: Phaser.GameObjects.Rectangle;
  private readonly nameLabel: Phaser.GameObjects.Text;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;

  private stateTimerMs = 480;
  private attackCooldownMs = 700;
  private hasDealtDamageInCurrentAttack = false;
  private lastHitByHeroSwingId = -1;
  private flankSlotIndex: number;
  private debugEnabled = false;

  public onSpawnProjectile?: (proj: ProjectileConfig) => void;

  constructor(
    scene: Phaser.Scene,
    id: string,
    kind: Stage01EnemyKind,
    startX: number,
    startY: number,
    flankSlotIndex = 0,
    emergeFromManhole = false
  ) {
    this.scene = scene;
    this.id = id;
    this.profile = ENEMY_PROFILES[kind];
    this.groundX = startX;
    this.groundY = startY;
    this.maxHp = this.profile.maxHp;
    this.hp = this.maxHp;
    this.flankSlotIndex = flankSlotIndex;

    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow = scene.add
      .ellipse(this.groundX, this.groundY, 48, 14, 0x000000, 0.42)
      .setDepth(depth - 1);

    this.container = scene.add
      .container(this.groundX, this.groundY)
      .setDepth(depth);

    this.sprite = scene.add
      .sprite(0, 0, this.profile.atlasKey, 'idle_01')
      .setOrigin(0.5, 1.0)
      .setScale(this.profile.scale);

    const barY = kind === 'SYNTAX_BUG' ? -92 : -138;
    this.hpBarBg = scene.add
      .rectangle(0, barY, 54, 7, 0x090d16, 0.85)
      .setStrokeStyle(1, 0x475569, 0.9);
    this.hpBarFill = scene.add
      .rectangle(-26, barY, 52, 5, 0xef4444, 1)
      .setOrigin(0, 0.5);

    this.nameLabel = scene.add
      .text(0, barY - 11, this.profile.displayName, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#fca5a5',
        backgroundColor: '#090d16aa',
        padding: { x: 3, y: 1 }
      })
      .setOrigin(0.5);

    this.debugGraphics = scene.add.graphics().setVisible(false);

    this.container.add([
      this.sprite,
      this.hpBarBg,
      this.hpBarFill,
      this.nameLabel,
      this.debugGraphics
    ]);

    if (emergeFromManhole) {
      this.sprite.setScale(this.profile.scale * 0.25);
      this.sprite.setAlpha(0.3);
      scene.tweens.add({
        targets: this.sprite,
        scaleX: this.profile.scale,
        scaleY: this.profile.scale,
        alpha: 1,
        duration: 420,
        ease: 'Back.easeOut'
      });
    }

    this.playAnim('idle');
    this.syncTransforms();
  }

  public setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.debugGraphics.setVisible(enabled);
    this.drawDebug();
  }

  private playAnim(rowName: string, force = false): void {
    const key = `${this.profile.animPrefix}:${rowName}`;
    if (this.scene.anims.exists(key)) {
      if (this.sprite.anims.currentAnim?.key !== key || force) {
        this.sprite.play(key, !force);
      }
    }
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    const h = this.profile.kind === 'SYNTAX_BUG' ? 68 : 112;
    return new Phaser.Geom.Rectangle(
      this.groundX - 24,
      this.groundY - h,
      48,
      h
    );
  }

  public tryReceiveHeroAttack(attack: ActiveHeroAttack): boolean {
    if (this.isDead || this.state === 'DEFEAT') return false;
    if (attack.swingId === this.lastHitByHeroSwingId) return false;

    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY) {
      return false;
    }

    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) {
      return false;
    }

    this.lastHitByHeroSwingId = attack.swingId;
    this.applyDamage(attack.damage, attack.knockbackX, attack.isStun);
    return true;
  }

  public applyDamage(damage: number, knockbackX: number, stun = false): void {
    if (this.isDead) return;

    this.hp = Math.max(0, this.hp - damage);
    this.hpBarFill.width = Math.max(0, Math.round(52 * (this.hp / this.maxHp)));

    this.groundX = Phaser.Math.Clamp(this.groundX + knockbackX, 40, 5460);

    // Efeito visual de impacto (Hit Spark)
    if (this.scene.textures.exists('shared_vfx_atlas')) {
      const spark = this.scene.add
        .sprite(this.groundX, this.groundY - 58, 'shared_vfx_atlas', 'hit_spark_04')
        .setScale(0.55)
        .setDepth(this.container.depth + 2);
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        scale: 0.85,
        duration: 180,
        onComplete: () => spark.destroy()
      });
    }

    if (this.hp <= 0) {
      this.isDead = true;
      this.state = 'DEFEAT';
      this.stateTimerMs = 820;
      this.playAnim('defeat', true);
      this.hpBarBg.setVisible(false);
      this.hpBarFill.setVisible(false);
      this.nameLabel.setVisible(false);
    } else {
      this.state = stun ? 'STUNNED' : 'HURT';
      this.stateTimerMs = stun ? 1350 : 340;
      this.playAnim('hurt', true);
    }
    this.syncTransforms();
  }

  public update(
    dtSeconds: number,
    hero: HeroEntity,
    allEnemies: readonly EnemyEntity[],
    mapSystem: StageMapSystem
  ): void {
    if (this.readyToRemove) return;
    const dtMs = dtSeconds * 1000;

    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    }

    if (this.state === 'DEFEAT') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.readyToRemove = true;
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'SPAWN' || this.state === 'HURT' || this.state === 'STUNNED') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ATTACK_PREP') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'ATTACK_ACTIVE';
        this.stateTimerMs = this.profile.activeDurationMs;
        this.hasDealtDamageInCurrentAttack = false;
        if (this.profile.kind === 'REQ_SPAMMER') {
          this.playAnim('throw_req', true);
          if (this.onSpawnProjectile) {
            this.onSpawnProjectile({
              kind: 'REQ_ENVELOPE',
              x: this.groundX + this.facing * 26,
              groundY: this.groundY,
              heightZ: 54,
              velocityX: this.facing * 310,
              velocityY: 0,
              damage: this.profile.attackDamage,
              stunsHero: false
            });
          }
        }
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ATTACK_ACTIVE') {
      this.stateTimerMs -= dtMs;
      if (!this.hasDealtDamageInCurrentAttack && this.profile.kind !== 'REQ_SPAMMER') {
        const distX = Math.abs(hero.groundX - this.groundX);
        const distY = Math.abs(hero.groundY - this.groundY);
        if (distX <= this.profile.attackReachX && distY <= 28 && hero.jumpHeightZ < 45) {
          this.hasDealtDamageInCurrentAttack = true;
          hero.receiveDamage(this.profile.attackDamage, this.groundX, false);
        }
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'ATTACK_RECOVERY';
        this.stateTimerMs = this.profile.recoveryDurationMs;
        this.attackCooldownMs = this.profile.cooldownDurationMs;
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ATTACK_RECOVERY') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
      }
      this.syncTransforms();
      return;
    }

    // IA de Posicionamento, Anti-Agrupamento (Slot Flank) e Decisão de Ataque
    const dxToHero = hero.groundX - this.groundX;
    const dyToHero = hero.groundY - this.groundY;
    this.facing = dxToHero >= 0 ? 1 : -1;

    // Verifica se está ao alcance de ataque
    if (
      this.attackCooldownMs === 0 &&
      Math.abs(dxToHero) <= this.profile.attackReachX + 8 &&
      Math.abs(dyToHero) <= 24
    ) {
      this.state = 'ATTACK_PREP';
      this.stateTimerMs = this.profile.prepDurationMs;
      if (this.profile.kind === 'REQ_SPAMMER') {
        this.playAnim('prep_req', true);
      } else {
        this.playAnim('attack1', true);
      }
      this.syncTransforms();
      return;
    }

    // Calcula ponto alvo distribuído ao redor do herói para evitar empilhamento de inimigos
    const sideSign = this.flankSlotIndex % 2 === 0 ? -1 : 1;
    const yOffset = ((this.flankSlotIndex % 3) - 1) * 14;
    const targetX = hero.groundX + sideSign * this.profile.preferredRangeX;
    const targetY = Phaser.Math.Clamp(hero.groundY + yOffset, 505, 684);

    let moveVecX = targetX - this.groundX;
    let moveVecY = targetY - this.groundY;

    // Força de repulsão suave entre inimigos próximos
    for (const other of allEnemies) {
      if (other === this || other.isDead) continue;
      const sx = this.groundX - other.groundX;
      const sy = this.groundY - other.groundY;
      const dist = Math.hypot(sx, sy);
      if (dist > 0.1 && dist < 48) {
        moveVecX += (sx / dist) * 42;
        moveVecY += (sy / dist) * 28;
      }
    }

    const mag = Math.hypot(moveVecX, moveVecY);
    if (mag > 8) {
      const nx = moveVecX / mag;
      const ny = moveVecY / mag;
      const desiredX = this.groundX + nx * this.profile.moveSpeedX * dtSeconds;
      const desiredY = this.groundY + ny * this.profile.moveSpeedY * dtSeconds;

      const resolved = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        desiredY,
        32,
        12,
        0
      );
      this.groundX = resolved.x;
      this.groundY = resolved.y;
      this.state = 'WALK';
      this.playAnim('walk');
    } else {
      this.state = 'IDLE';
      this.playAnim('idle');
    }

    this.syncTransforms();
  }

  private syncTransforms(): void {
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow.setPosition(this.groundX, this.groundY).setDepth(depth - 1);
    this.container.setPosition(this.groundX, this.groundY).setDepth(depth);
    this.sprite.setFlipX(this.facing === -1);

    if (this.state === 'STUNNED') {
      this.sprite.setTint(0x38bdf8);
    } else if (this.state === 'HURT') {
      this.sprite.setTint(0xfca5a5);
    } else {
      this.sprite.clearTint();
    }

    if (this.debugEnabled) {
      this.drawDebug();
    }
  }

  private drawDebug(): void {
    this.debugGraphics.clear();
    if (!this.debugEnabled || this.isDead) return;
    const h = this.profile.kind === 'SYNTAX_BUG' ? 68 : 112;
    this.debugGraphics.lineStyle(1.5, 0xfacc15, 0.85);
    this.debugGraphics.strokeRect(-24, -h, 48, h);
    this.debugGraphics.lineStyle(2, 0x22c55e, 0.9);
    this.debugGraphics.strokeRect(-16, -6, 32, 12);
  }

  public destroy(): void {
    this.shadow.destroy();
    this.container.destroy(true);
  }
}
