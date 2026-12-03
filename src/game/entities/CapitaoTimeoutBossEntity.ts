import Phaser from 'phaser';
import { BOSS_TIMEOUT_BALANCE } from '../config/bossBalanceConfig';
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
  | 'PREP_CHRONO'
  | 'ACTIVE_CHRONO'
  | 'PREP_TIME_FREEZE'
  | 'ACTIVE_TIME_FREEZE'
  | 'RECOVERY'
  | 'VULNERABLE'
  | 'GUARD_RETREAT'
  | 'HURT'
  | 'DEFEAT';

export type BossLastPattern = 'PUNCH' | 'SLAM' | 'CHRONO' | 'TIME_FREEZE';

/**
 * Chefão da Fase 1: CAPITÃO TIMEOUT (boss_capitao_timeout_atlas).
 * - Identidade oficial preservada: uniforme azul-escuro, ombreiras, capa, monóculo e manoplas de ampulheta.
 * - Rebalanceamento R03-C2:
 *   * Telegráficos reais desenhados no plano do solo antes de cada ataque.
 *   * Congelamento temporal da Sprint continua funcional no relógio, porém a onda no chão pode ser
 *     efetivamente esquivada saindo do raio telegrafado OU saltando no ápice (jumpHeightZ >= 78).
 *   * Alternância de padrões (Soco, Impacto Sísmico, Rajada Dupla de Pulsos Temporais, Congelamento),
 *     janelas nítidas de recuperação/vulnerabilidade e proteção contra stunlock infinito.
 */
export class CapitaoTimeoutBossEntity {
  public readonly name = BOSS_TIMEOUT_BALANCE.displayName;
  public groundX: number;
  public groundY: number;
  public facing: 1 | -1 = -1;
  public readonly maxHp: number = BOSS_TIMEOUT_BALANCE.maxHp;
  public hp: number = BOSS_TIMEOUT_BALANCE.maxHp;
  public state: BossState = 'INTRO';
  public isDefeated = false;

  private readonly scene: Phaser.Scene;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly telegraphGraphics: Phaser.GameObjects.Graphics;
  private readonly container: Phaser.GameObjects.Container;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly statusBanner: Phaser.GameObjects.Text;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;

  private stateTimerMs: number = BOSS_TIMEOUT_BALANCE.introDurationMs;
  private stateTotalMs: number = BOSS_TIMEOUT_BALANCE.introDurationMs;
  private attackCooldownMs = 1100;
  private timeFreezeCooldownMs: number = BOSS_TIMEOUT_BALANCE.timeFreeze.initialCooldownMs;
  private chronoCooldownMs = 1800;
  private lastPattern: BossLastPattern | null = null;
  private consecutiveHitsTaken = 0;
  private comboDecayTimerMs = 0;
  private burstShotsFired = 0;
  private burstTimerMs = 0;
  private lastHitByHeroSwingId = -1;
  private hasAppliedCurrentHit = false;
  private debugEnabled = false;

  public onTimeFreezeTriggered?: (heroCaughtInWave: boolean) => void;
  public onSpawnProjectile?: (proj: ProjectileConfig) => void;

  constructor(scene: Phaser.Scene, startX: number, startY: number) {
    this.scene = scene;
    this.groundX = startX;
    this.groundY = startY;

    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);
    this.shadow = scene.add
      .ellipse(this.groundX, this.groundY, 76, 22, 0x000000, 0.52)
      .setDepth(depth - 2);

    this.telegraphGraphics = scene.add
      .graphics()
      .setDepth(-30)
      .setVisible(false);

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

    if (Math.abs(this.groundY - attack.centerGroundY) > attack.depthToleranceY + 14) {
      return false;
    }

    if (!Phaser.Geom.Intersects.RectangleToRectangle(attack.hitRect, this.getHurtBoxRect())) {
      return false;
    }

    this.lastHitByHeroSwingId = attack.swingId;
    const vulnMult =
      this.state === 'VULNERABLE' || this.state === 'RECOVERY'
        ? this.state === 'VULNERABLE'
          ? BOSS_TIMEOUT_BALANCE.timeFreeze.vulnerableDamageMultiplier
          : 1.15
        : this.state === 'GUARD_RETREAT'
        ? 0.65
        : 1.0;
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
    this.hp = Math.max(0, this.hp - Math.max(1, damage));

    const desiredX = this.groundX + knockbackX;
    if (mapSystem) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        this.groundY,
        BOSS_TIMEOUT_BALANCE.footprint.w,
        BOSS_TIMEOUT_BALANCE.footprint.h,
        0
      );
      this.groundX = res.x;
      this.groundY = res.y;
    } else {
      this.groundX = Phaser.Math.Clamp(desiredX, 4920, 6320);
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
      this.telegraphGraphics.setVisible(false).clear();
      this.statusBanner.setText('💥 SPRINT DESBLOQUEADA!').setColor('#4ade80');
      this.playAnim('defeat', true);
      this.syncTransforms();
      return;
    }

    this.consecutiveHitsTaken += 1;
    this.comboDecayTimerMs = 1500;

    const isUninterruptible =
      this.state === 'PREP_SLAM' ||
      this.state === 'ACTIVE_SLAM' ||
      this.state === 'PREP_TIME_FREEZE' ||
      this.state === 'ACTIVE_TIME_FREEZE' ||
      this.state === 'PREP_CHRONO' ||
      this.state === 'ACTIVE_CHRONO';

    if (!isUninterruptible && this.state !== 'VULNERABLE') {
      if (this.consecutiveHitsTaken >= BOSS_TIMEOUT_BALANCE.antiStunlockComboLimit) {
        // Guarda tática rápida para evitar stunlock infinito e sinalizar contra-ataque legível
        this.consecutiveHitsTaken = 0;
        this.state = 'GUARD_RETREAT';
        this.stateTimerMs = BOSS_TIMEOUT_BALANCE.guardRecoveryMs;
        this.stateTotalMs = BOSS_TIMEOUT_BALANCE.guardRecoveryMs;
        this.attackCooldownMs = Math.min(this.attackCooldownMs, 260);
        this.statusBanner.setText('🛡️ GUARDA TEMPORAL — PREPARE-SE!').setColor('#fb923c');
        this.playAnim('idle');
      } else {
        this.state = 'HURT';
        this.stateTimerMs = BOSS_TIMEOUT_BALANCE.hurtDurationMs;
        this.stateTotalMs = BOSS_TIMEOUT_BALANCE.hurtDurationMs;
        this.playAnim('hurt', true);
      }
    }

    this.syncTransforms();
  }

  private enterState(
    nextState: BossState,
    durationMs: number,
    animName: string,
    bannerText?: string,
    bannerColor = '#22d3ee'
  ): void {
    this.state = nextState;
    this.stateTimerMs = durationMs;
    this.stateTotalMs = Math.max(1, durationMs);
    this.hasAppliedCurrentHit = false;
    if (bannerText) {
      this.statusBanner.setText(bannerText).setColor(bannerColor);
    }
    this.playAnim(animName, true);
  }

  private updateTelegraphVisual(hero: HeroEntity): void {
    this.telegraphGraphics.clear();
    const progress = 1 - Math.max(0, this.stateTimerMs) / Math.max(1, this.stateTotalMs);

    if (this.state === 'PREP_PUNCH') {
      this.telegraphGraphics.setVisible(true);
      const rx = BOSS_TIMEOUT_BALANCE.punch.reachX;
      const ry = BOSS_TIMEOUT_BALANCE.punch.reachY;
      const startX = this.facing === 1 ? this.groundX : this.groundX - rx;
      this.telegraphGraphics.fillStyle(0xf59e0b, 0.14 + 0.16 * progress);
      this.telegraphGraphics.fillRect(startX, this.groundY - ry, rx, ry * 2);
      this.telegraphGraphics.lineStyle(2, 0xfbbf24, 0.85);
      this.telegraphGraphics.strokeRect(startX, this.groundY - ry, rx, ry * 2);
      return;
    }

    if (this.state === 'PREP_SLAM') {
      this.telegraphGraphics.setVisible(true);
      const radX = BOSS_TIMEOUT_BALANCE.slam.radiusX;
      const radY = BOSS_TIMEOUT_BALANCE.slam.radiusY;
      this.telegraphGraphics.fillStyle(0xef4444, 0.12 + 0.22 * progress);
      this.telegraphGraphics.fillEllipse(this.groundX, this.groundY, radX * 2, radY * 2);
      this.telegraphGraphics.lineStyle(2.5, 0xfef08a, 0.9);
      this.telegraphGraphics.strokeEllipse(
        this.groundX,
        this.groundY,
        radX * 2 * progress,
        radY * 2 * progress
      );
      this.telegraphGraphics.lineStyle(2, 0xf43f5e, 0.95);
      this.telegraphGraphics.strokeEllipse(this.groundX, this.groundY, radX * 2, radY * 2);
      return;
    }

    if (this.state === 'PREP_TIME_FREEZE') {
      this.telegraphGraphics.setVisible(true);
      const maxR = BOSS_TIMEOUT_BALANCE.timeFreeze.effectRadius;
      const maxRy = BOSS_TIMEOUT_BALANCE.timeFreeze.effectRadiusY;
      const inside = this.isHeroInsideTimeFreezeWave(hero);
      this.telegraphGraphics.fillStyle(inside ? 0x06b6d4 : 0x22c55e, 0.12 + 0.14 * progress);
      this.telegraphGraphics.fillEllipse(this.groundX, this.groundY, maxR * 2, maxRy * 2);
      this.telegraphGraphics.lineStyle(3, 0x22d3ee, 0.95);
      this.telegraphGraphics.strokeEllipse(this.groundX, this.groundY, maxR * 2, maxRy * 2);
      this.telegraphGraphics.lineStyle(2, 0xf8fafc, 0.8);
      this.telegraphGraphics.strokeEllipse(
        this.groundX,
        this.groundY,
        maxR * 2 * progress,
        maxRy * 2 * progress
      );
      return;
    }

    this.telegraphGraphics.setVisible(false);
  }

  private isHeroInsideTimeFreezeWave(hero: HeroEntity): boolean {
    const dx = (hero.groundX - this.groundX) / BOSS_TIMEOUT_BALANCE.timeFreeze.effectRadius;
    const dy = (hero.groundY - this.groundY) / BOSS_TIMEOUT_BALANCE.timeFreeze.effectRadiusY;
    return dx * dx + dy * dy <= 1.0;
  }

  public update(dtSeconds: number, hero: HeroEntity, mapSystem: StageMapSystem): void {
    const dtMs = dtSeconds * 1000;

    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    }
    if (this.timeFreezeCooldownMs > 0) {
      this.timeFreezeCooldownMs = Math.max(0, this.timeFreezeCooldownMs - dtMs);
    }
    if (this.chronoCooldownMs > 0) {
      this.chronoCooldownMs = Math.max(0, this.chronoCooldownMs - dtMs);
    }
    if (this.comboDecayTimerMs > 0) {
      this.comboDecayTimerMs = Math.max(0, this.comboDecayTimerMs - dtMs);
      if (this.comboDecayTimerMs === 0) {
        this.consecutiveHitsTaken = 0;
      }
    }

    if (this.isDefeated) {
      this.telegraphGraphics.setVisible(false).clear();
      this.syncTransforms();
      return;
    }

    if (this.state === 'INTRO') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.enterState('IDLE', 100, 'idle', '⏳ CAPITÃO TIMEOUT', '#22d3ee');
      }
      this.syncTransforms();
      return;
    }

    if (
      this.state === 'HURT' ||
      this.state === 'RECOVERY' ||
      this.state === 'VULNERABLE' ||
      this.state === 'GUARD_RETREAT'
    ) {
      this.telegraphGraphics.setVisible(false).clear();
      this.stateTimerMs -= dtMs;

      // Recuo curto durante GUARD_RETREAT para abrir espaço legível ao jogador
      if (this.state === 'GUARD_RETREAT') {
        const awayDir = hero.groundX >= this.groundX ? -1 : 1;
        const desiredX = this.groundX + awayDir * 135 * dtSeconds;
        const res = mapSystem.resolveHeroMovement(
          this.groundX,
          this.groundY,
          desiredX,
          this.groundY,
          BOSS_TIMEOUT_BALANCE.footprint.w,
          BOSS_TIMEOUT_BALANCE.footprint.h,
          0
        );
        this.groundX = res.x;
      }

      if (this.stateTimerMs <= 0) {
        this.enterState('IDLE', 100, 'idle', '⏳ CAPITÃO TIMEOUT', '#22d3ee');
      }
      this.syncTransforms();
      return;
    }

    // --- PODER TEMPORAL: CONGELAMENTO DA SPRINT (ESQUIVÁVEL!) ---
    if (this.state === 'PREP_TIME_FREEZE') {
      this.stateTimerMs -= dtMs;
      this.updateTelegraphVisual(hero);
      if (this.stateTimerMs <= 0) {
        this.enterState(
          'ACTIVE_TIME_FREEZE',
          BOSS_TIMEOUT_BALANCE.timeFreeze.activeMs,
          'time_freeze',
          '❄️ ONDA TEMPORAL DISPARADA!',
          '#38bdf8'
        );
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_TIME_FREEZE') {
      this.telegraphGraphics.setVisible(false).clear();
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        const insideWave = this.isHeroInsideTimeFreezeWave(hero);
        const dodgedByJump = hero.jumpHeightZ >= BOSS_TIMEOUT_BALANCE.timeFreeze.dodgeJumpZ;
        const heroCaught = insideWave && !dodgedByJump && hero.consentBuffTimerMs <= 0;

        if (heroCaught) {
          hero.applyTimeFreezeSlow(BOSS_TIMEOUT_BALANCE.timeFreeze.heroSlowMs);
          hero.receiveDamage(
            BOSS_TIMEOUT_BALANCE.timeFreeze.damageInsideRadius,
            this.groundX,
            false,
            mapSystem,
            'CHEFE_CONGELAMENTO'
          );
        }

        if (this.onTimeFreezeTriggered) {
          this.onTimeFreezeTriggered(heroCaught);
        }

        if (this.scene.textures.exists('shared_vfx_atlas')) {
          const ring = this.scene.add
            .sprite(this.groundX, this.groundY - 40, 'shared_vfx_atlas', 'ring_blue_04')
            .setScale(1.1)
            .setDepth(this.container.depth + 4);
          this.scene.tweens.add({
            targets: ring,
            scale: 3.1,
            alpha: 0,
            duration: 540,
            onComplete: () => ring.destroy()
          });
        }
      }
      if (this.stateTimerMs <= 0) {
        this.timeFreezeCooldownMs = BOSS_TIMEOUT_BALANCE.timeFreeze.cooldownMs;
        this.lastPattern = 'TIME_FREEZE';
        this.enterState(
          'VULNERABLE',
          BOSS_TIMEOUT_BALANCE.timeFreeze.vulnerableMs,
          'idle',
          '⚡ AMPULHETA EXAUSTA — CONTRA-ATAQUE (1.5x DANO)!',
          '#facc15'
        );
      }
      this.syncTransforms();
      return;
    }

    // --- IMPACTO SÍSMICO (GROUND SLAM) ---
    if (this.state === 'PREP_SLAM') {
      this.stateTimerMs -= dtMs;
      this.updateTelegraphVisual(hero);
      if (this.stateTimerMs <= 0) {
        this.enterState('ACTIVE_SLAM', BOSS_TIMEOUT_BALANCE.slam.activeMs, 'slam');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_SLAM') {
      this.telegraphGraphics.setVisible(false).clear();
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        const dxN = (hero.groundX - this.groundX) / BOSS_TIMEOUT_BALANCE.slam.radiusX;
        const dyN = (hero.groundY - this.groundY) / BOSS_TIMEOUT_BALANCE.slam.radiusY;
        if (
          dxN * dxN + dyN * dyN <= 1.0 &&
          hero.jumpHeightZ < BOSS_TIMEOUT_BALANCE.slam.dodgeJumpZ
        ) {
          hero.receiveDamage(BOSS_TIMEOUT_BALANCE.slam.damage, this.groundX, true, mapSystem, 'CHEFE_SLAM');
        }
      }
      if (this.stateTimerMs <= 0) {
        this.attackCooldownMs = BOSS_TIMEOUT_BALANCE.slam.cooldownMs;
        this.lastPattern = 'SLAM';
        this.enterState(
          'RECOVERY',
          BOSS_TIMEOUT_BALANCE.slam.recoveryMs,
          'idle',
          '⚡ BRECHA DE RECUPERAÇÃO!',
          '#fde047'
        );
      }
      this.syncTransforms();
      return;
    }

    // --- RAJADA DUPLA DE PULSOS TEMPORAIS À DISTÂNCIA ---
    if (this.state === 'PREP_CHRONO') {
      this.stateTimerMs -= dtMs;
      if (this.stateTimerMs <= 0) {
        this.burstShotsFired = 0;
        this.burstTimerMs = 0;
        this.enterState('ACTIVE_CHRONO', BOSS_TIMEOUT_BALANCE.chronoBurst.activeMs, 'punch');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_CHRONO') {
      this.stateTimerMs -= dtMs;
      this.burstTimerMs -= dtMs;
      if (
        this.burstShotsFired < BOSS_TIMEOUT_BALANCE.chronoBurst.burstCount &&
        this.burstTimerMs <= 0
      ) {
        const ySpread = this.burstShotsFired === 0 ? 0 : hero.groundY >= this.groundY ? 22 : -22;
        this.burstShotsFired += 1;
        this.burstTimerMs = BOSS_TIMEOUT_BALANCE.chronoBurst.burstIntervalMs;
        if (this.onSpawnProjectile) {
          this.onSpawnProjectile({
            kind: 'TIME_PULSE',
            x: this.groundX + this.facing * 46,
            groundY: Phaser.Math.Clamp(this.groundY + ySpread, 488, 678),
            heightZ: 54,
            velocityX: this.facing * BOSS_TIMEOUT_BALANCE.chronoBurst.projectileSpeedX,
            velocityY: 0,
            damage: BOSS_TIMEOUT_BALANCE.chronoBurst.damage,
            stunsHero: false
          });
        }
      }
      if (this.stateTimerMs <= 0) {
        this.chronoCooldownMs = BOSS_TIMEOUT_BALANCE.chronoBurst.cooldownMs;
        this.attackCooldownMs = 820;
        this.lastPattern = 'CHRONO';
        this.enterState(
          'RECOVERY',
          BOSS_TIMEOUT_BALANCE.chronoBurst.recoveryMs,
          'idle',
          '⏳ CAPITÃO TIMEOUT',
          '#22d3ee'
        );
      }
      this.syncTransforms();
      return;
    }

    // --- SOCO TEMPORAL TELEGRAFADO ---
    if (this.state === 'PREP_PUNCH') {
      this.stateTimerMs -= dtMs;
      this.updateTelegraphVisual(hero);
      if (this.stateTimerMs <= 0) {
        this.enterState('ACTIVE_PUNCH', BOSS_TIMEOUT_BALANCE.punch.activeMs, 'punch');
      }
      this.syncTransforms();
      return;
    }

    if (this.state === 'ACTIVE_PUNCH') {
      this.telegraphGraphics.setVisible(false).clear();
      this.stateTimerMs -= dtMs;
      if (!this.hasAppliedCurrentHit) {
        this.hasAppliedCurrentHit = true;
        const dxHero = hero.groundX - this.groundX;
        const inFront = this.facing === 1 ? dxHero >= -16 : dxHero <= 16;
        const distX = Math.abs(dxHero);
        const distY = Math.abs(hero.groundY - this.groundY);
        if (
          inFront &&
          distX <= BOSS_TIMEOUT_BALANCE.punch.reachX &&
          distY <= BOSS_TIMEOUT_BALANCE.punch.reachY &&
          hero.jumpHeightZ < BOSS_TIMEOUT_BALANCE.punch.dodgeJumpZ
        ) {
          hero.receiveDamage(BOSS_TIMEOUT_BALANCE.punch.damage, this.groundX, false, mapSystem, 'CHEFE_SOCO');
        }
      }
      if (this.stateTimerMs <= 0) {
        this.attackCooldownMs = BOSS_TIMEOUT_BALANCE.punch.cooldownMs;
        this.lastPattern = 'PUNCH';
        this.enterState(
          'RECOVERY',
          BOSS_TIMEOUT_BALANCE.punch.recoveryMs,
          'idle',
          '⏳ CAPITÃO TIMEOUT',
          '#22d3ee'
        );
      }
      this.syncTransforms();
      return;
    }

    // --- IA TÁTICA DE DECISÃO E APROXIMAÇÃO ---
    this.telegraphGraphics.setVisible(false).clear();
    const dx = hero.groundX - this.groundX;
    const dy = hero.groundY - this.groundY;
    this.facing = dx >= 0 ? 1 : -1;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    // 1. Poder Temporal quando cooldown pronto (com telegrafia de 1.2s e área esquivável!)
    if (this.timeFreezeCooldownMs === 0 && absDx <= 340) {
      this.enterState(
        'PREP_TIME_FREEZE',
        BOSS_TIMEOUT_BALANCE.timeFreeze.prepMs,
        'time_freeze',
        '⏳ ONDA TEMPORAL! AFASTE-SE DO ANEL OU SALTE!',
        '#38bdf8'
      );
      this.updateTelegraphVisual(hero);
      this.syncTransforms();
      return;
    }

    // 2. Ataques corpo-a-corpo alternados (evita repetição contínua do mesmo golpe)
    if (
      this.attackCooldownMs === 0 &&
      absDx <= BOSS_TIMEOUT_BALANCE.slam.radiusX - 18 &&
      absDy <= BOSS_TIMEOUT_BALANCE.slam.radiusY
    ) {
      const canPunch =
        absDx <= BOSS_TIMEOUT_BALANCE.punch.reachX - 6 &&
        absDy <= BOSS_TIMEOUT_BALANCE.punch.reachY;
      const preferSlam =
        (this.lastPattern === 'PUNCH' || !canPunch) &&
        absDx <= BOSS_TIMEOUT_BALANCE.slam.radiusX - 15 &&
        absDy <= BOSS_TIMEOUT_BALANCE.slam.radiusY;

      if (preferSlam) {
        this.enterState(
          'PREP_SLAM',
          BOSS_TIMEOUT_BALANCE.slam.prepMs,
          'slam',
          '💥 IMPACTO DE AMPULHETA — SALTE OU SAIA DA ZONA!',
          '#facc15'
        );
        this.updateTelegraphVisual(hero);
        this.syncTransforms();
        return;
      }

      if (canPunch) {
        this.enterState(
          'PREP_PUNCH',
          BOSS_TIMEOUT_BALANCE.punch.prepMs,
          'punch',
          '🥊 GOLPE TEMPORAL IMINENTE!',
          '#fbbf24'
        );
        this.updateTelegraphVisual(hero);
        this.syncTransforms();
        return;
      }
    }

    // 3. Rajada dupla à distância para impedir camping seguro fora de alcance
    if (
      this.attackCooldownMs === 0 &&
      this.chronoCooldownMs === 0 &&
      absDx >= BOSS_TIMEOUT_BALANCE.chronoBurst.triggerMinDx &&
      absDy <= 54
    ) {
      this.enterState(
        'PREP_CHRONO',
        BOSS_TIMEOUT_BALANCE.chronoBurst.prepMs,
        'punch',
        '⚡ RAJADA DE PULSOS TEMPORAIS!',
        '#38bdf8'
      );
      this.syncTransforms();
      return;
    }

    // 4. Movimentação natural mantendo alinhamento na faixa de combate
    const targetX = hero.groundX - this.facing * BOSS_TIMEOUT_BALANCE.preferredRangeX;
    const targetY = hero.groundY;
    const mx = targetX - this.groundX;
    const my = targetY - this.groundY;
    const dist = Math.hypot(mx, my);

    if (dist > 10) {
      const desiredX = this.groundX + (mx / dist) * BOSS_TIMEOUT_BALANCE.walkSpeedX * dtSeconds;
      const desiredY = this.groundY + (my / dist) * BOSS_TIMEOUT_BALANCE.walkSpeedY * dtSeconds;
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredX,
        desiredY,
        BOSS_TIMEOUT_BALANCE.footprint.w,
        BOSS_TIMEOUT_BALANCE.footprint.h,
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
    this.shadow.setPosition(this.groundX, this.groundY).setDepth(depth - 2);
    this.container.setPosition(this.groundX, this.groundY).setDepth(depth);
    this.sprite.setFlipX(this.facing === -1);

    if (this.state === 'VULNERABLE' || this.state === 'RECOVERY') {
      this.sprite.setTint(this.state === 'VULNERABLE' ? 0xfef08a : 0xfde68a);
    } else if (this.state === 'PREP_TIME_FREEZE' || this.state === 'ACTIVE_TIME_FREEZE') {
      this.sprite.setTint(0x67e8f9);
    } else if (this.state === 'GUARD_RETREAT') {
      this.sprite.setTint(0xfdba74);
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
    this.debugGraphics.strokeRect(
      -BOSS_TIMEOUT_BALANCE.footprint.w / 2,
      -BOSS_TIMEOUT_BALANCE.footprint.h / 2,
      BOSS_TIMEOUT_BALANCE.footprint.w,
      BOSS_TIMEOUT_BALANCE.footprint.h
    );
  }

  public destroy(): void {
    this.telegraphGraphics.destroy();
    this.shadow.destroy();
    this.container.destroy(true);
  }
}
