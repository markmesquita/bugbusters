import Phaser from 'phaser';
import { WORLD_CHARACTER_SCALES } from '../config/worldScaleConfig';
import { DepthSystem } from '../systems/DepthSystem';
import { applyTextSafeFacing } from '../systems/TextSafeFacing';
import { GroundHazardSpec, StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type Stage01EnemyKind =
  | 'SYNTAX_BUG'
  | 'HTTP_400'
  | 'REQ_SPAMMER'
  | 'MEMORY_VIRUS'
  | 'NULL_POINTER'
  | 'AUDITOR'
  | 'GLOSA_401'
  | 'DRONE_500'
  | 'TROJAN'
  | 'DUPLICITY_PARASITE';
export type EnemyMovementDomain = 'GROUND' | 'FLYING';

export type EnemyState =
  | 'SPAWN'
  | 'IDLE'
  | 'WALK'
  | 'ATTACK_PREP'
  | 'ATTACK_ACTIVE'
  | 'ATTACK_RECOVERY'
  | 'HURT'
  | 'STUNNED'
  | 'FALLING_HAZARD'
  | 'DEFEAT';

interface EnemyKindProfile {
  kind: Stage01EnemyKind;
  displayName: string;
  movementDomain: EnemyMovementDomain;
  atlasKey: string;
  animPrefix: string;
  maxHp: number;
  moveSpeedX: number;
  moveSpeedY: number;
  scale: number;
  hurtHeightPx: number;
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
    movementDomain: 'GROUND',
    atlasKey: 'enemy_green_beetle_atlas',
    animPrefix: 'enemy_beetle',
    maxHp: 38,
    moveSpeedX: 152,
    moveSpeedY: 114,
    scale: WORLD_CHARACTER_SCALES.enemy_syntax_bug.renderScale,
    hurtHeightPx: 84,
    scoreValue: 150,
    preferredRangeX: 62,
    attackReachX: 74,
    attackDamage: 8,
    prepDurationMs: 280,
    activeDurationMs: 220,
    recoveryDurationMs: 320,
    cooldownDurationMs: 1150
  },
  HTTP_400: {
    kind: 'HTTP_400',
    displayName: 'Erro 400 (Bad Request)',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_http_400_atlas',
    animPrefix: 'enemy_http400',
    maxHp: 64,
    moveSpeedX: 118,
    moveSpeedY: 90,
    scale: WORLD_CHARACTER_SCALES.enemy_http_400.renderScale,
    hurtHeightPx: 156,
    scoreValue: 250,
    preferredRangeX: 76,
    attackReachX: 88,
    attackDamage: 13,
    prepDurationMs: 360,
    activeDurationMs: 260,
    recoveryDurationMs: 420,
    cooldownDurationMs: 1450
  },
  REQ_SPAMMER: {
    kind: 'REQ_SPAMMER',
    displayName: 'Spammer de Requisição <REQ>',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_purple_goblin_atlas',
    animPrefix: 'enemy_goblin',
    maxHp: 52,
    moveSpeedX: 132,
    moveSpeedY: 100,
    scale: WORLD_CHARACTER_SCALES.enemy_req_spammer.renderScale,
    hurtHeightPx: 144,
    scoreValue: 300,
    preferredRangeX: 245,
    attackReachX: 290,
    attackDamage: 11,
    prepDurationMs: 440,
    activeDurationMs: 240,
    recoveryDurationMs: 460,
    cooldownDurationMs: 1850
  },
  MEMORY_VIRUS: {
    kind: 'MEMORY_VIRUS',
    displayName: 'Vírus de Memória',
    movementDomain: 'FLYING',
    atlasKey: 'enemy_memory_virus_atlas',
    animPrefix: 'enemy_virus',
    maxHp: 42,
    moveSpeedX: 148,
    moveSpeedY: 108,
    scale: 0.92,
    hurtHeightPx: 96,
    scoreValue: 180,
    preferredRangeX: 70,
    attackReachX: 84,
    attackDamage: 9,
    prepDurationMs: 300,
    activeDurationMs: 220,
    recoveryDurationMs: 340,
    cooldownDurationMs: 1200
  },
  NULL_POINTER: {
    kind: 'NULL_POINTER',
    displayName: 'Null Pointer',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_null_pointer_atlas',
    animPrefix: 'enemy_null',
    maxHp: 56,
    moveSpeedX: 126,
    moveSpeedY: 96,
    scale: 0.96,
    hurtHeightPx: 88,
    scoreValue: 220,
    preferredRangeX: 78,
    attackReachX: 92,
    attackDamage: 12,
    prepDurationMs: 340,
    activeDurationMs: 240,
    recoveryDurationMs: 380,
    cooldownDurationMs: 1300
  },
  /**
   * Sheet oficial de auditor não existe no repositório.
   * O HTTP 400 oficial entra como sprite provisório, com outro nome de combate.
   */
  AUDITOR: {
    kind: 'AUDITOR',
    displayName: 'Auditor Corrompido',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_http_400_atlas',
    animPrefix: 'enemy_http400',
    maxHp: 64,
    moveSpeedX: 112,
    moveSpeedY: 86,
    scale: WORLD_CHARACTER_SCALES.enemy_http_400.renderScale,
    hurtHeightPx: 156,
    scoreValue: 250,
    preferredRangeX: 76,
    attackReachX: 88,
    attackDamage: 13,
    prepDurationMs: 360,
    activeDurationMs: 260,
    recoveryDurationMs: 420,
    cooldownDurationMs: 1450
  },
  GLOSA_401: {
    kind: 'GLOSA_401',
    displayName: 'Glosa 401',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_glosa_401_atlas',
    animPrefix: 'enemy_glosa',
    maxHp: 58,
    moveSpeedX: 120,
    moveSpeedY: 90,
    scale: WORLD_CHARACTER_SCALES.enemy_glosa_401.renderScale,
    hurtHeightPx: 156,
    scoreValue: 260,
    preferredRangeX: 74,
    attackReachX: 86,
    attackDamage: 12,
    prepDurationMs: 340,
    activeDurationMs: 240,
    recoveryDurationMs: 400,
    cooldownDurationMs: 1380
  },
  DRONE_500: {
    kind: 'DRONE_500',
    displayName: 'Drone Erro 500',
    movementDomain: 'FLYING',
    atlasKey: 'enemy_drone_500_atlas',
    animPrefix: 'enemy_drone500',
    maxHp: 42,
    moveSpeedX: 130,
    moveSpeedY: 96,
    scale: 0.42,
    hurtHeightPx: 72,
    scoreValue: 220,
    preferredRangeX: 220,
    attackReachX: 260,
    attackDamage: 6,
    prepDurationMs: 380,
    activeDurationMs: 200,
    recoveryDurationMs: 420,
    cooldownDurationMs: 1700
  },
  TROJAN: {
    kind: 'TROJAN',
    displayName: 'Trojan',
    movementDomain: 'GROUND',
    atlasKey: 'enemy_trojan_atlas',
    animPrefix: 'enemy_trojan',
    maxHp: 70,
    moveSpeedX: 110,
    moveSpeedY: 84,
    scale: 0.92,
    hurtHeightPx: 120,
    scoreValue: 280,
    preferredRangeX: 70,
    attackReachX: 84,
    attackDamage: 12,
    prepDurationMs: 340,
    activeDurationMs: 240,
    recoveryDurationMs: 400,
    cooldownDurationMs: 1400
  },
  /**
   * Aparência provisória: a folha oficial do Parasita de Duplicidade não existe.
   * Reutiliza o Vírus de Memória; a cena implementa a duplicação limitada.
   */
  DUPLICITY_PARASITE: {
    kind: 'DUPLICITY_PARASITE',
    displayName: 'Parasita de Duplicidade (provisório)',
    movementDomain: 'FLYING',
    atlasKey: 'enemy_memory_virus_atlas',
    animPrefix: 'enemy_virus',
    maxHp: 38,
    moveSpeedX: 132,
    moveSpeedY: 98,
    scale: 0.88,
    hurtHeightPx: 96,
    scoreValue: 200,
    preferredRangeX: 68,
    attackReachX: 78,
    attackDamage: 7,
    prepDurationMs: 320,
    activeDurationMs: 220,
    recoveryDurationMs: 360,
    cooldownDurationMs: 1380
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
  public countedAsDefeated = false;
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
  private hazardImmunityMs = 900;
  private pendingFallHazard: GroundHazardSpec | null = null;
  private sinkOffsetY = 0;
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
      .ellipse(this.groundX, this.groundY, 54, 16, 0x000000, 0.42)
      .setDepth(depth - 1);

    this.container = scene.add
      .container(this.groundX, this.groundY)
      .setDepth(depth);

    this.sprite = scene.add
      .sprite(0, 0, this.profile.atlasKey, 'idle_01')
      .setOrigin(0.5, 1.0)
      .setScale(this.profile.scale);

    const barY = -(this.profile.hurtHeightPx + 14);
    this.hpBarBg = scene.add
      .rectangle(0, barY, 56, 7, 0x090d16, 0.85)
      .setStrokeStyle(1, 0x475569, 0.9);
    this.hpBarFill = scene.add
      .rectangle(-27, barY, 54, 5, 0xef4444, 1)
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
    const h = this.profile.hurtHeightPx;
    return new Phaser.Geom.Rectangle(
      this.groundX - 28,
      this.groundY - h,
      56,
      h
    );
  }

  public tryReceiveHeroAttack(
    attack: ActiveHeroAttack,
    mapSystem?: StageMapSystem
  ): boolean {
    if (this.isDead || this.state === 'DEFEAT' || this.state === 'FALLING_HAZARD') return false;
    if (attack.swingId === this.lastHitByHeroSwingId) return false;

    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY) {
      return false;
    }

    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) {
      return false;
    }

    this.lastHitByHeroSwingId = attack.swingId;
    this.applyDamage(attack.damage, attack.knockbackX, attack.isStun, mapSystem);
    return true;
  }

  public applyDamage(
    damage: number,
    knockbackX: number,
    stun = false,
    mapSystem?: StageMapSystem
  ): void {
    if (this.isDead) return;

    this.hp = Math.max(0, this.hp - damage);
    this.hpBarFill.width = Math.max(0, Math.round(54 * (this.hp / this.maxHp)));

    const desiredX = this.groundX + knockbackX;
    if (mapSystem) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        this.groundY,
        36,
        14,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
    } else {
      this.groundX = Phaser.Math.Clamp(desiredX, 40, 6360);
    }

    if (this.scene.textures.exists('shared_vfx_atlas')) {
      const spark = this.scene.add
        .sprite(this.groundX, this.groundY - 68, 'shared_vfx_atlas', 'hit_spark_04')
        .setScale(0.65)
        .setDepth(this.container.depth + 2);
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        scale: 0.95,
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
    if (this.hazardImmunityMs > 0) {
      this.hazardImmunityMs = Math.max(0, this.hazardImmunityMs - dtMs);
    }

    if (this.state === 'FALLING_HAZARD') {
      this.stateTimerMs -= dtMs;
      const progress = 1 - Math.max(0, this.stateTimerMs) / 560;
      this.sinkOffsetY = Math.round(progress * 74);
      this.sprite.setScale(this.profile.scale * Phaser.Math.Linear(1, 0.35, progress));
      if (this.stateTimerMs <= 0) {
        this.sinkOffsetY = 0;
        this.sprite.setScale(this.profile.scale);
        const haz = this.pendingFallHazard;
        this.pendingFallHazard = null;
        this.hazardImmunityMs = 1500;
        this.applyDamage(haz ? haz.damageHp : 18, 0, false, mapSystem);
        if (!this.isDead && haz) {
          this.groundX = haz.safeRespawn.x;
          this.groundY = haz.safeRespawn.y;
          this.state = 'IDLE';
          this.playAnim('idle');
        }
      }
      this.syncTransforms();
      return;
    }

    // Inimigos terrestres (GROUND) caem quando empurrados para dentro de bueiros/crateras abertas;
    // Inimigos voadores (FLYING) ignoram buracos no solo (Seção 9).
    if (
      !this.isDead &&
      this.profile.movementDomain === 'GROUND' &&
      this.hazardImmunityMs <= 0
    ) {
      const haz = mapSystem.checkGroundHazardAt(this.groundX, this.groundY, 36, 14, 0);
      if (haz) {
        this.state = 'FALLING_HAZARD';
        this.stateTimerMs = 560;
        this.pendingFallHazard = haz;
        this.groundX = haz.openingRect.x + haz.openingRect.w * 0.5;
        this.groundY = haz.openingRect.y + haz.openingRect.h * 0.5;
        this.playAnim('hurt', true);
        this.syncTransforms();
        return;
      }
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
        if (this.profile.kind === 'REQ_SPAMMER' || this.profile.kind === 'DRONE_500') {
          this.playAnim(this.profile.kind === 'DRONE_500' ? 'attack1' : 'throw_req', true);
          if (this.onSpawnProjectile) {
            this.onSpawnProjectile({
              kind: this.profile.kind === 'DRONE_500' ? 'SPARK' : 'REQ_ENVELOPE',
              x: this.groundX + this.facing * 28,
              groundY: this.groundY,
              heightZ: this.profile.kind === 'DRONE_500' ? 92 : 62,
              velocityX: this.facing * (this.profile.kind === 'DRONE_500' ? 360 : 320),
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
      if (!this.hasDealtDamageInCurrentAttack && this.profile.kind !== 'REQ_SPAMMER' && this.profile.kind !== 'DRONE_500') {
        const distX = Math.abs(hero.groundX - this.groundX);
        const distY = Math.abs(hero.groundY - this.groundY);
        if (distX <= this.profile.attackReachX && distY <= 30 && hero.jumpHeightZ < 48) {
          this.hasDealtDamageInCurrentAttack = true;
          hero.receiveDamage(this.profile.attackDamage, this.groundX, false, mapSystem, `INIMIGO_${this.profile.kind}`);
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

    const dxToHero = hero.groundX - this.groundX;
    const dyToHero = hero.groundY - this.groundY;
    this.facing = dxToHero >= 0 ? 1 : -1;

    if (
      this.attackCooldownMs === 0 &&
      Math.abs(dxToHero) <= this.profile.attackReachX + 8 &&
      Math.abs(dyToHero) <= 26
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

    const sideSign = this.flankSlotIndex % 2 === 0 ? -1 : 1;
    const yOffset = ((this.flankSlotIndex % 3) - 1) * 16;
    const targetX = hero.groundX + sideSign * this.profile.preferredRangeX;
    const band = mapSystem.getWalkableYRangeAtX(this.groundX);
    const targetY = Phaser.Math.Clamp(hero.groundY + yOffset, band.minY + 12, band.maxY - 12);

    let moveVecX = targetX - this.groundX;
    let moveVecY = targetY - this.groundY;

    for (const other of allEnemies) {
      if (other === this || other.isDead) continue;
      const sx = this.groundX - other.groundX;
      const sy = this.groundY - other.groundY;
      const dist = Math.hypot(sx, sy);
      if (dist > 0.1 && dist < 54) {
        moveVecX += (sx / dist) * 46;
        moveVecY += (sy / dist) * 32;
      }
    }

    // Desvio leve de buracos durante patrulha terrestre normal
    if (this.profile.movementDomain === 'GROUND') {
      for (const haz of mapSystem.groundHazards) {
        if (!haz.causesFall) continue;
        const hx = haz.openingRect.x + haz.openingRect.w * 0.5;
        const hy = haz.openingRect.y + haz.openingRect.h * 0.5;
        const dxH = this.groundX - hx;
        const dyH = this.groundY - hy;
        const distH = Math.hypot(dxH, dyH);
        if (distH > 1 && distH < 68) {
          moveVecY += (dyH >= 0 ? 1 : -1) * 45;
        }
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
        36,
        14,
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

  public getFacingDebug(): { id: string; kind: string; facing: number; frame: string; textureKey: string; flipX: boolean } {
    return {
      id: this.id,
      kind: this.profile.kind,
      facing: this.facing,
      frame: this.sprite.frame.name,
      textureKey: this.sprite.texture.key,
      flipX: this.sprite.flipX
    };
  }

  private syncTransforms(): void {
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow.setPosition(this.groundX, this.groundY).setDepth(depth - 1);
    this.container.setPosition(this.groundX, this.groundY + this.sinkOffsetY).setDepth(depth);
    applyTextSafeFacing(this.sprite, this.profile.atlasKey, this.facing);

    if (this.state === 'STUNNED') {
      this.sprite.setTint(0x38bdf8);
    } else if (this.state === 'HURT' || this.state === 'FALLING_HAZARD') {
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
    const h = this.profile.hurtHeightPx;
    this.debugGraphics.lineStyle(1.5, 0xfacc15, 0.85);
    this.debugGraphics.strokeRect(-28, -h, 56, h);
    this.debugGraphics.lineStyle(2, 0x22c55e, 0.9);
    this.debugGraphics.strokeRect(-18, -7, 36, 14);
  }

  public destroy(): void {
    this.shadow.destroy();
    this.container.destroy(true);
  }
}
