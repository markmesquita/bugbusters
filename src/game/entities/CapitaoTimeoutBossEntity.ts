import Phaser from 'phaser';
import { WORLD_CHARACTER_SCALES } from '../config/worldScaleConfig';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';
import { ActiveHeroAttack, HeroEntity } from './HeroEntity';
import { ProjectileConfig } from './ProjectileEntity';

export type BossState =
  | 'INTRO'
  | 'IDLE'
  | 'WALK'
  | 'PREP_PUNCH'
  | 'ACTIVE_PUNCH'
  | 'PREP_SLAM'
  | 'ACTIVE_SLAM'
  | 'PREP_TIME_FREEZE'
  | 'ACTIVE_TIME_FREEZE'
  | 'VULNERABLE'
  | 'HURT'
  | 'DEFEAT';

/**
 * Chefão da Fase 1: CAPITÃO TIMEOUT (boss_capitao_timeout_atlas).
 * - Identidade oficial: uniforme militar azul-escuro, ombreiras prateadas, capa azul/dourada,
 *   monóculo cibernético e manoplas de ampulheta brilhantes nos braços.
 * - Poder Temporal Funcional (Congelamento do Relógio da Sprint):
 *   * Cooldown: 12 segundos | Preparação: 850ms | Efeito: onda temporal ciano que congela o
 *     relógio da sprint por 4.0 segundos e reduz a velocidade do herói em 45%.
 *   * Após disparar o poder temporal, entra em janela de VULNERABILIDADE por 2.4 segundos (recebendo 1.5x de dano).
 */
export class CapitaoTimeoutBossEntity {
  public readonly name = 'CAPITÃO TIMEOUT';
  public groundX: number;
  public groundY: number;
  public facing: 1 | -1 = -1;
  public readonly maxHp = 320;
  public hp = 320;
  public state: BossState = 'INTRO';
  public isDefeated = false;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly container: Phaser.GameObjects.Container;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly statusBanner: Phaser.GameObjects.Text;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;

  private stateTimerMs = 1500;
  private attackCooldownMs = 1200;
  private timeFreezeCooldownMs = 5500;
  private lastHitByHeroSwingId = -1;
  private hasAppliedCurrentHit = false;
  private debugEnabled = false;

  public onTimeFreezeTriggered?: () => void;
  public onSpawnProjectile?: (proj: ProjectileConfig) => void;

  constructor(scene: Phaser.Scene, startX: number, startY: number) {
    this.scene = scene;
    this.groundX = startX;
    this.groundY = startY;

    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow = scene.add
      .ellipse(this.groundX, this.groundY, 74, 22, 0x000000, 0.52)
      .setDepth(depth - 1);

    this.container = scene.add
      .container(this.groundX, this.groundY)
      .setDepth(depth);

    this.sprite = scene.add
      .sprite(0, 0, 'boss_capitao_timeout_atlas', 'intro_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_CHARACTER_SCALES.boss_capitao_timeout.renderScale);

    this.statusBanner = scene.add
      .text(0, -234, '⏳ CAPITÃO TIMEOUT', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#22d3ee',
        backgroundColor: '#090d16dd',
        padding: { x: 6, y: 2 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.debugGraphics = scene.add.graphics().setVisible(false);

    this.container.add([this.sprite, this.statusBanner, this.debugGraphics]);

    this.playAnim('intro', true);
    this.syncTransforms();
  }

  public setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.debugGraphics.setVisible(enabled);
    this.drawDebug();
  }

  private playAnim(rowName: string, force = false): void {
    const key = `boss_timeout:${rowName}`;
    if (this.scene.anims.exists(key)) {
      if (this.sprite.anims.currentAnim?.key !== key || force) {
        this.sprite.play(key, !force);
      }
    }
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(
      this.groundX - 42,
      this.groundY - 208,
      84,
      208
    );
  }

  public tryReceiveHeroAttack(
    attack: ActiveHeroAttack,
    mapSystem?: StageMapSystem
  ): boolean {
    if (this.isDefeated || this.state === 'INTRO') return false;
    if (attack.swingId === this.lastHitByHeroSwingId) return false;

    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY + 12) {
      return false;
    }

    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) {
      return false;
    }

    this.lastHitByHeroSwingId = attack.swingId;
    const vulnMult = this.state === 'VULNERABLE' ? 1.5 : 1.0;
    const finalDmg = Math.round(attack.damage * vulnMult);
    this.applyDamage(finalDmg, attack.knockbackX * 0.45, mapSystem);
    return true;
  }

  public applyDamage(
    damage: number,
    knockbackX: number,
    mapSystem?: StageMapSystem
  ): void {
    if (this.isDefeated) return;
    this.hp = Math.max(0, this.hp - damage);
    const desiredX = this.groundX + knockbackX;
    if (mapSystem) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        this.groundY,
        54,
        18,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
    } else {
      this.groundX = Phaser.Math.Clamp(desiredX, 4480, 6020);
    }

    if (this.scene.textures.exists('shared_vfx_atlas')) {
      const spark = this.scene.add
        .sprite(this.groundX, this.groundY - 82, 'shared_vfx_atlas', 'hit_spark_05')
        .setScale(0.75)
        .setDepth(this.container.depth + 3);
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        scale: 1.1,
        duration: 210,
        onComplete: () => spark.destroy()
      });
    }

    if (this.hp <= 0) {
      this.isDefeated = true;
      this.state = 'DEFEAT';
      this.stateTimerMs = 2200;
      this.statusBanner.setText('💥 SPRINT DESBLOQUEADA!').setColor('#4ade80');
      this.playAnim('defeat', true);
    } else if (
      this.state !== 'PREP_SLAM' &&
      this.state !== 'ACTIVE_SLAM' &&
      this.state !== 'PREP_TIME_FREEZE' &&
      this.state !== 'ACTIVE_TIME_FREEZE'
    ) {
      this.state = 'HURT';
      this.stateTimerMs = 280;
      this.playAnim('hurt', true);
    }

    this.syncTransforms();
  }

  public update(dtSeconds: number, hero: HeroEntity, mapSystem: StageMapSystem): void {
    const dtMs = dtSeconds * 1000;

    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    }
    if (this.timeFreezeCooldownMs > 0) {
      this.timeFreezeCooldownMs = Math.max(0, this.timeFreezeCooldownMs - dtMs);
    }

    if (this.isDefeated) {
      this.syncTransforms();
      return;
    }

    if (this.state === 'INTRO') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'HURT' || this.state === 'VULNERABLE') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.statusBanner.setText('⏳ CAPITÃO TIMEOUT').setColor('#22d3ee');
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'PREP_TIME_FREEZE') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'ACTIVE_TIME_FREEZE';
        this.stateTimerMs = 650;
        this.hasAppliedCurrentHit = false;
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_TIME_FREEZE') {
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        hero.applyTimeFreezeSlow(4000);
        if (this.onTimeFreezeTriggered) {
          this.onTimeFreezeTriggered();
        }
        // Onda de choque visual ciano da ampulheta
        if (this.scene.textures.exists('shared_vfx_atlas')) {
          const ring = this.scene.add
            .sprite(this.groundX, this.groundY - 40, 'shared_vfx_atlas', 'ring_blue_04')
            .setScale(1.1)
            .setDepth(this.container.depth + 4);
          this.scene.tweens.add({
            targets: ring,
            scale: 2.8,
            alpha: 0,
            duration: 520,
            onComplete: () => ring.destroy()
          });
        }
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'VULNERABLE';
        this.stateTimerMs = 2400;
        this.timeFreezeCooldownMs = 12000;
        this.statusBanner.setText('⚠️ AMPULHETA RECARREGANDO (VULNERÁVEL!)').setColor('#facc15');
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'PREP_SLAM') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'ACTIVE_SLAM';
        this.stateTimerMs = 380;
        this.hasAppliedCurrentHit = false;
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_SLAM') {
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        const distX = Math.abs(hero.groundX - this.groundX);
        const distY = Math.abs(hero.groundY - this.groundY);
        if (distX <= 145 && distY <= 48 && hero.jumpHeightZ < 55) {
          hero.receiveDamage(24, this.groundX, true, mapSystem);
        }
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.attackCooldownMs = 1500;
        this.statusBanner.setText('⏳ CAPITÃO TIMEOUT').setColor('#22d3ee');
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'PREP_PUNCH') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.state = 'ACTIVE_PUNCH';
        this.stateTimerMs = 320;
        this.hasAppliedCurrentHit = false;
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_PUNCH') {
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        const distX = Math.abs(hero.groundX - this.groundX);
        const distY = Math.abs(hero.groundY - this.groundY);
        if (distX <= 115 && distY <= 34 && hero.jumpHeightZ < 45) {
          hero.receiveDamage(18, this.groundX, false, mapSystem);
        } else if (this.onSpawnProjectile) {
          this.onSpawnProjectile({
            kind: 'TIME_PULSE',
            x: this.groundX + this.facing * 42,
            groundY: this.groundY,
            heightZ: 62,
            velocityX: this.facing * 340,
            velocityY: 0,
            damage: 14,
            stunsHero: false
          });
        }
      }
      if (this.stateTimerMs <= 0) {
        this.state = 'IDLE';
        this.attackCooldownMs = 1250;
        this.playAnim('idle');
      }
      this.syncTransforms();
      return;
    }

    // IA Tática do Capitão Timeout
    const dx = hero.groundX - this.groundX;
    const dy = hero.groundY - this.groundY;
    this.facing = dx >= 0 ? 1 : -1;

    // 1. Prioridade: Poder Temporal (Congelar Relógio da Sprint) quando cooldown pronto
    if (this.timeFreezeCooldownMs === 0 && Math.abs(dx) <= 360) {
      this.state = 'PREP_TIME_FREEZE';
      this.stateTimerMs = 850;
      this.statusBanner.setText('⌛ CONGELANDO RELÓGIO DA SPRINT!').setColor('#38bdf8');
      this.playAnim('time_freeze', true);
      this.syncTransforms();
      return;
    }

    // 2. Ataques físicos: Ground Slam ou Punch
    if (this.attackCooldownMs === 0 && Math.abs(dx) <= 115 && Math.abs(dy) <= 34) {
      if (this.hp < this.maxHp * 0.65 && Math.random() < 0.5) {
        this.state = 'PREP_SLAM';
        this.stateTimerMs = 520;
        this.statusBanner.setText('💥 IMPACTO DE AMPULHETA!').setColor('#facc15');
        this.playAnim('slam', true);
      } else {
        this.state = 'PREP_PUNCH';
        this.stateTimerMs = 420;
        this.playAnim('punch', true);
      }
      this.syncTransforms();
      return;
    }

    // 3. Movimentação em direção ao herói
    const targetX = hero.groundX - this.facing * 88;
    const targetY = hero.groundY;
    const mx = targetX - this.groundX;
    const my = targetY - this.groundY;
    const dist = Math.hypot(mx, my);

    if (dist > 10) {
      const spdX = 132;
      const spdY = 96;
      const desiredX = this.groundX + (mx / dist) * spdX * dtSeconds;
      const desiredY = this.groundY + (my / dist) * spdY * dtSeconds;
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        desiredY,
        46,
        16,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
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

    if (this.state === 'VULNERABLE') {
      this.sprite.setTint(0xfef08a);
    } else if (this.state === 'PREP_TIME_FREEZE' || this.state === 'ACTIVE_TIME_FREEZE') {
      this.sprite.setTint(0x67e8f9);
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
    if (!this.debugEnabled || this.isDefeated) return;
    this.debugGraphics.lineStyle(2, 0xfacc15, 0.9);
    this.debugGraphics.strokeRect(-42, -208, 84, 208);
    this.debugGraphics.lineStyle(2, 0x22c55e, 0.95);
    this.debugGraphics.strokeRect(-27, -9, 54, 18);
  }

  public destroy(): void {
    this.shadow.destroy();
    this.container.destroy(true);
  }
}
