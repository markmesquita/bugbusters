import Phaser from 'phaser';
import { HeroProfile } from '../config/heroesConfig';
import { HeroAnimationState, HERO_ANIMATION_REGISTRY } from '../animations/HeroAnimationRegistry';
import { CommandSnapshot } from '../input/CommandTypes';
import { DepthSystem } from '../systems/DepthSystem';
import { StageMapSystem } from '../systems/StageMapSystem';

export const HERO_FOOT_BOX = {
  WIDTH: 38,
  HEIGHT: 14
} as const;

export interface ActiveHeroAttack {
  swingId: number;
  state: HeroAnimationState;
  damage: number;
  knockbackX: number;
  isKnockdown: boolean;
  isStun: boolean;
  hitRect: Phaser.Geom.Rectangle;
  centerGroundY: number;
  depthToleranceY: number;
}

export class HeroEntity {
  public readonly profile: HeroProfile;
  public groundX: number;
  public groundY: number;
  public jumpHeightZ = 0;
  public velocityZ = 0;
  public facing: 1 | -1 = 1;
  public currentState: HeroAnimationState = 'IDLE';
  public isRunning = false;

  // Atributos de combate reais
  public maxHp: number;
  public hp: number;
  public isDefeated = false;

  // Buffs e Debuffs contextuais do GDD
  public consentBuffTimerMs = 0; // Chave de Consentimento: 8s invencível + 2x dano
  public timeSlowTimerMs = 0;    // Capitão Timeout: lentidão de 45% no relógio da sprint
  public stunTimerMs = 0;        // João (Client): Balão de Escopo atordoante
  public invulnerableTimerMs = 0;

  private readonly shadowEllipse: Phaser.GameObjects.Ellipse;
  private readonly bodyContainer: Phaser.GameObjects.Container;
  private readonly auraSprite: Phaser.GameObjects.Sprite;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly playerNameLabel: Phaser.GameObjects.Text;
  private readonly statusTagLabel: Phaser.GameObjects.Text;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly debugStateLabel: Phaser.GameObjects.Text;

  private actionLockTimerMs = 0;
  private actionTotalDurationMs = 0;
  private comboStep = 0;
  private comboResetTimerMs = 0;
  private specialCooldownMs = 0;
  private swingCounter = 0;
  private currentSwingId = 0;
  private currentAttackType: HeroAnimationState | null = null;
  private debugEnabled = false;

  constructor(
    scene: Phaser.Scene,
    profile: HeroProfile,
    startX: number,
    startY: number,
    playerName: string
  ) {
    this.profile = profile;
    this.groundX = startX;
    this.groundY = startY;
    this.maxHp = profile.combat.maxHp;
    this.hp = this.maxHp;

    this.shadowEllipse = scene.add.ellipse(
      this.groundX,
      this.groundY,
      58,
      18,
      0x000000,
      0.48
    );

    this.bodyContainer = scene.add.container(this.groundX, this.groundY);

    this.auraSprite = scene.add
      .sprite(0, 4, 'shared_vfx_atlas', 'aura_blue_03')
      .setOrigin(0.5, 1.0)
      .setScale(0.95)
      .setAlpha(0.85)
      .setVisible(false);

    this.sprite = scene.add
      .sprite(0, 0, profile.atlasKey, 'idle_01')
      .setOrigin(profile.virtualOrigin.x, profile.virtualOrigin.y)
      .setScale(profile.baseScale);

    this.playerNameLabel = scene.add
      .text(0, -158, playerName, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#f8fafc',
        backgroundColor: '#090d16bb',
        padding: { x: 5, y: 2 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.statusTagLabel = scene.add
      .text(0, -176, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#facc15',
        backgroundColor: '#090d16dd',
        padding: { x: 4, y: 1 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.debugGraphics = scene.add.graphics().setVisible(false);
    this.debugStateLabel = scene.add
      .text(0, 16, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#facc15',
        backgroundColor: '#090d16dd',
        padding: { x: 4, y: 1 }
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.bodyContainer.add([
      this.auraSprite,
      this.sprite,
      this.playerNameLabel,
      this.statusTagLabel,
      this.debugGraphics,
      this.debugStateLabel
    ]);

    this.playStateAnimation('IDLE');
    this.syncTransforms();
  }

  public setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.debugGraphics.setVisible(enabled);
    this.debugStateLabel.setVisible(enabled);
    this.drawDebugGizmos();
  }

  public isDebugEnabled(): boolean {
    return this.debugEnabled;
  }

  public triggerManualState(state: HeroAnimationState, durationMs = 520): void {
    this.currentState = state;
    this.actionLockTimerMs = durationMs;
    this.actionTotalDurationMs = durationMs;
    this.currentAttackType = null;
    this.playStateAnimation(state, true);
    this.syncTransforms();
  }

  private playStateAnimation(state: HeroAnimationState, forceRestart = false): void {
    const spec = HERO_ANIMATION_REGISTRY[this.profile.id];
    const animDef = spec.animations[state];
    if (!animDef) return;

    const currentKey = this.sprite.anims.currentAnim?.key;
    if (currentKey !== animDef.animKey || forceRestart) {
      this.sprite.play(animDef.animKey, !forceRestart);
    }
  }

  public getFootprintRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(
      this.groundX - HERO_FOOT_BOX.WIDTH / 2,
      this.groundY - HERO_FOOT_BOX.HEIGHT / 2,
      HERO_FOOT_BOX.WIDTH,
      HERO_FOOT_BOX.HEIGHT
    );
  }

  public getHurtBoxRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(
      this.groundX - 24,
      this.groundY - this.jumpHeightZ - 115,
      48,
      115
    );
  }

  /**
   * Retorna a Hitbox ativa apenas durante a janela ativa do golpe (entre 22% e 78% da duração do ataque),
   * respeitando preparação -> janela ativa -> recuperação.
   */
  public getActiveAttack(): ActiveHeroAttack | null {
    if (!this.currentAttackType || this.actionLockTimerMs <= 0 || this.actionTotalDurationMs <= 0) {
      return null;
    }

    const elapsedRatio = 1 - this.actionLockTimerMs / this.actionTotalDurationMs;
    if (elapsedRatio < 0.20 || elapsedRatio > 0.82) {
      return null;
    }

    const mult = this.consentBuffTimerMs > 0 ? 2.0 : 1.0;
    const c = this.profile.combat;

    if (this.currentAttackType === 'SPECIAL') {
      const rx = c.specialRadiusX;
      const ry = c.specialRadiusY;
      return {
        swingId: this.currentSwingId,
        state: 'SPECIAL',
        damage: Math.round(c.specialDamage * mult),
        knockbackX: this.facing * 120,
        isKnockdown: true,
        isStun: this.profile.id === 'mark',
        hitRect: new Phaser.Geom.Rectangle(
          this.groundX - rx,
          this.groundY - ry,
          rx * 2,
          ry * 2
        ),
        centerGroundY: this.groundY,
        depthToleranceY: ry
      };
    }

    const reachX = c.attackReachX;
    const hx = this.facing === 1 ? this.groundX + 6 : this.groundX - reachX - 6;
    const baseDmg =
      this.currentAttackType === 'ATTACK_1'
        ? c.attack1Damage
        : this.currentAttackType === 'ATTACK_2'
        ? c.attack2Damage
        : this.currentAttackType === 'JUMP_ATTACK'
        ? c.jumpAttackDamage
        : c.attack3Damage;

    const isFinisher =
      this.currentAttackType === 'ATTACK_3' || this.currentAttackType === 'WEAPON';

    return {
      swingId: this.currentSwingId,
      state: this.currentAttackType,
      damage: Math.round(baseDmg * mult),
      knockbackX: this.facing * (isFinisher ? 92 : 42),
      isKnockdown: isFinisher,
      isStun: false,
      hitRect: new Phaser.Geom.Rectangle(
        hx,
        this.groundY - c.attackDepthY,
        reachX,
        c.attackDepthY * 2
      ),
      centerGroundY: this.groundY,
      depthToleranceY: c.attackDepthY
    };
  }

  public healPercent(percent: number): number {
    if (this.isDefeated) return 0;
    const amount = Math.round(this.maxHp * (percent / 100));
    const prev = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - prev;
  }

  public activateConsentKeyBuff(durationMs = 8000): void {
    this.consentBuffTimerMs = Math.max(this.consentBuffTimerMs, durationMs);
    this.invulnerableTimerMs = Math.max(this.invulnerableTimerMs, durationMs);
    this.auraSprite.setVisible(true);
  }

  public applyTimeFreezeSlow(durationMs = 4000): boolean {
    if (this.consentBuffTimerMs > 0) return false;
    this.timeSlowTimerMs = Math.max(this.timeSlowTimerMs, durationMs);
    return true;
  }

  public applyScopeBalloonStun(durationMs = 1100): boolean {
    if (this.consentBuffTimerMs > 0 || this.invulnerableTimerMs > 0 || this.isDefeated) {
      return false;
    }
    this.stunTimerMs = Math.max(this.stunTimerMs, durationMs);
    this.actionLockTimerMs = durationMs;
    this.actionTotalDurationMs = durationMs;
    this.currentAttackType = null;
    this.currentState = 'HURT';
    this.playStateAnimation('HURT', true);
    return true;
  }

  public receiveDamage(amount: number, sourceX: number, isHeavy = false): boolean {
    if (this.isDefeated || this.invulnerableTimerMs > 0 || this.consentBuffTimerMs > 0) {
      return false;
    }

    this.hp = Math.max(0, this.hp - Math.max(1, Math.round(amount)));
    this.invulnerableTimerMs = isHeavy ? 950 : 520;
    this.currentAttackType = null;

    const pushDir = this.groundX >= sourceX ? 1 : -1;
    this.groundX = Phaser.Math.Clamp(this.groundX + pushDir * (isHeavy ? 42 : 22), 30, 5470);

    if (this.hp <= 0) {
      this.isDefeated = true;
      this.currentState = 'KNOCKDOWN';
      this.actionLockTimerMs = 1400;
      this.actionTotalDurationMs = 1400;
      this.playStateAnimation('KNOCKDOWN', true);
    } else {
      this.currentState = isHeavy ? 'KNOCKDOWN' : 'HURT';
      const dur = isHeavy ? 680 : 360;
      this.actionLockTimerMs = dur;
      this.actionTotalDurationMs = dur;
      this.playStateAnimation(this.currentState, true);
    }

    this.syncTransforms();
    return true;
  }

  public reviveFull(): void {
    this.isDefeated = false;
    this.hp = this.maxHp;
    this.invulnerableTimerMs = 1500;
    this.stunTimerMs = 0;
    this.timeSlowTimerMs = 0;
    this.actionLockTimerMs = 0;
    this.currentAttackType = null;
    this.currentState = 'IDLE';
    this.playStateAnimation('IDLE', true);
    this.syncTransforms();
  }

  public update(
    dtSeconds: number,
    commands: CommandSnapshot,
    mapSystem?: StageMapSystem
  ): void {
    const dtMs = dtSeconds * 1000;

    if (this.consentBuffTimerMs > 0) {
      this.consentBuffTimerMs = Math.max(0, this.consentBuffTimerMs - dtMs);
      this.auraSprite.setVisible(this.consentBuffTimerMs > 0);
    }
    if (this.timeSlowTimerMs > 0) {
      this.timeSlowTimerMs = Math.max(0, this.timeSlowTimerMs - dtMs);
    }
    if (this.stunTimerMs > 0) {
      this.stunTimerMs = Math.max(0, this.stunTimerMs - dtMs);
    }
    if (this.invulnerableTimerMs > 0) {
      this.invulnerableTimerMs = Math.max(0, this.invulnerableTimerMs - dtMs);
    }
    if (this.specialCooldownMs > 0) {
      this.specialCooldownMs = Math.max(0, this.specialCooldownMs - dtMs);
    }

    if (this.actionLockTimerMs > 0) {
      this.actionLockTimerMs = Math.max(0, this.actionLockTimerMs - dtMs);
      if (this.actionLockTimerMs === 0) {
        this.currentAttackType = null;
      }
    }

    if (this.comboResetTimerMs > 0) {
      this.comboResetTimerMs = Math.max(0, this.comboResetTimerMs - dtMs);
      if (this.comboResetTimerMs === 0) {
        this.comboStep = 0;
      }
    }

    if (this.isDefeated) {
      this.syncTransforms();
      return;
    }

    const speedFactor = this.timeSlowTimerMs > 0 ? 0.55 : 1.0;
    const wasInAir = this.jumpHeightZ > 0;

    if (this.stunTimerMs === 0) {
      if (commands.justPressed.has('JUMP') && this.jumpHeightZ === 0 && this.actionLockTimerMs === 0) {
        this.velocityZ = this.profile.jumpVelocity;
        this.currentState = 'JUMP';
        this.playStateAnimation('JUMP', true);
      } else if (
        commands.justPressed.has('SPECIAL') &&
        this.actionLockTimerMs === 0 &&
        this.specialCooldownMs === 0
      ) {
        this.swingCounter += 1;
        this.currentSwingId = this.swingCounter;
        this.currentState = 'SPECIAL';
        this.currentAttackType = 'SPECIAL';
        this.actionLockTimerMs = 520;
        this.actionTotalDurationMs = 520;
        this.specialCooldownMs = 1400;
        this.playStateAnimation('SPECIAL', true);

        // Hotfix Relâmpago (Carlos): avanço elétrico rápido na direção atual
        if (this.profile.id === 'carlos' && mapSystem) {
          const dashTargetX = this.groundX + this.facing * 155;
          const res = mapSystem.resolveHeroMovement(
            this.groundX,
            this.groundY,
            dashTargetX,
            this.groundY,
            HERO_FOOT_BOX.WIDTH,
            HERO_FOOT_BOX.HEIGHT,
            this.jumpHeightZ
          );
          this.groundX = res.x;
        }
      } else if (commands.justPressed.has('ATTACK')) {
        if (this.jumpHeightZ > 0 && this.currentAttackType === null) {
          this.swingCounter += 1;
          this.currentSwingId = this.swingCounter;
          this.currentState = 'JUMP_ATTACK';
          this.currentAttackType = 'JUMP_ATTACK';
          this.actionLockTimerMs = 310;
          this.actionTotalDurationMs = 310;
          this.playStateAnimation('JUMP_ATTACK', true);
        } else if (this.actionLockTimerMs <= 90) {
          const sequence: HeroAnimationState[] = ['ATTACK_1', 'ATTACK_2', 'ATTACK_3'];
          const nextState = sequence[this.comboStep % sequence.length];
          this.comboStep = (this.comboStep + 1) % sequence.length;
          this.comboResetTimerMs = 950;
          this.swingCounter += 1;
          this.currentSwingId = this.swingCounter;
          this.currentState = nextState;
          this.currentAttackType = nextState;
          const dur = Math.round((nextState === 'ATTACK_3' ? 420 : 330) / speedFactor);
          this.actionLockTimerMs = dur;
          this.actionTotalDurationMs = dur;
          this.playStateAnimation(nextState, true);
        }
      }
    }

    // Dispara notificação para quebrar objetos do cenário durante a janela ativa do golpe
    const activeAtk = this.getActiveAttack();
    if (activeAtk && mapSystem) {
      mapSystem.notifyAttackAt(activeAtk.hitRect, activeAtk.swingId);
    }

    // Movimento 2.5D com suporte a caminhada e corrida independente
    const canMove = (this.actionLockTimerMs === 0 || this.jumpHeightZ > 0) && this.stunTimerMs === 0;
    this.isRunning = commands.held.has('RUN');

    if (canMove && (Math.abs(commands.moveX) > 0.001 || Math.abs(commands.moveY) > 0.001)) {
      const baseSpdX = this.isRunning ? this.profile.runSpeedX : this.profile.moveSpeedX;
      const baseSpdY = this.isRunning ? this.profile.runSpeedY : this.profile.moveSpeedY;

      const desiredX = this.groundX + commands.moveX * baseSpdX * speedFactor * dtSeconds;
      const desiredY = this.groundY + commands.moveY * baseSpdY * speedFactor * dtSeconds;

      if (mapSystem) {
        const resolved = mapSystem.resolveHeroMovement(
          this.groundX,
          this.groundY,
          desiredX,
          desiredY,
          HERO_FOOT_BOX.WIDTH,
          HERO_FOOT_BOX.HEIGHT,
          this.jumpHeightZ
        );
        this.groundX = resolved.x;
        this.groundY = resolved.y;
      } else {
        this.groundX = DepthSystem.clampWorldX(desiredX);
        this.groundY = DepthSystem.clampGroundY(desiredY);
      }

      if (commands.moveX < -0.05) this.facing = -1;
      if (commands.moveX > 0.05) this.facing = 1;
    }

    // Física vertical do salto (eixo Z isolado da profundidade Y)
    if (this.jumpHeightZ > 0 || this.velocityZ !== 0) {
      const gravity = 1350;
      this.jumpHeightZ += this.velocityZ * dtSeconds;
      this.velocityZ -= gravity * dtSeconds;

      if (this.jumpHeightZ <= 0) {
        this.jumpHeightZ = 0;
        this.velocityZ = 0;
        if (wasInAir) {
          this.currentState = 'LAND';
          this.actionLockTimerMs = 120;
          this.actionTotalDurationMs = 120;
          this.currentAttackType = null;
          this.playStateAnimation('LAND', true);
        }
      } else if (this.currentState === 'JUMP') {
        // Sincroniza frame de salto com a trajetória física Z
        if (this.velocityZ > 180) {
          this.sprite.setFrame('jump_02');
        } else if (Math.abs(this.velocityZ) <= 180) {
          this.sprite.setFrame('jump_03');
        } else {
          this.sprite.setFrame('jump_05');
        }
      }
    }

    // Alternância limpa entre IDLE, WALK e RUN
    if (this.actionLockTimerMs === 0 && this.stunTimerMs === 0) {
      if (this.jumpHeightZ > 0) {
        if (this.currentState !== 'JUMP_ATTACK') {
          this.currentState = 'JUMP';
        }
      } else {
        const isMoving = Math.abs(commands.moveX) > 0.01 || Math.abs(commands.moveY) > 0.01;
        const targetState: HeroAnimationState = isMoving
          ? this.isRunning
            ? 'RUN'
            : 'WALK'
          : 'IDLE';
        if (this.currentState !== targetState) {
          this.currentState = targetState;
          this.playStateAnimation(targetState, false);
        } else {
          this.playStateAnimation(targetState, false);
        }
      }
    }

    this.syncTransforms();
  }

  public syncTransforms(): void {
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 10);

    this.shadowEllipse.setPosition(this.groundX, this.groundY);
    const shadowScale = Phaser.Math.Clamp(1 - this.jumpHeightZ / 320, 0.45, 1);
    this.shadowEllipse.setScale(shadowScale);
    this.shadowEllipse.setDepth(depth - 1);

    this.bodyContainer.setPosition(this.groundX, this.groundY - this.jumpHeightZ);
    this.bodyContainer.setDepth(depth);

    this.sprite.setFlipX(this.facing === -1);

    // Feedback visual de buffs/debuffs
    if (this.stunTimerMs > 0) {
      this.sprite.setTint(0xfef08a);
      this.statusTagLabel.setText('⚡ ATORDOADO (ESCOPO!)').setColor('#facc15').setVisible(true);
    } else if (this.consentBuffTimerMs > 0) {
      this.sprite.setTint(0x93c5fd);
      this.statusTagLabel
        .setText(`🛡️ CONSENTIMENTO 2X (${Math.ceil(this.consentBuffTimerMs / 1000)}s)`)
        .setColor('#38bdf8')
        .setVisible(true);
    } else if (this.timeSlowTimerMs > 0) {
      this.sprite.setTint(0x67e8f9);
      this.statusTagLabel
        .setText(`⏳ SPRINT CONGELADA (${Math.ceil(this.timeSlowTimerMs / 1000)}s)`)
        .setColor('#22d3ee')
        .setVisible(true);
    } else if (this.invulnerableTimerMs > 0) {
      this.sprite.setAlpha(Math.floor(this.invulnerableTimerMs / 60) % 2 === 0 ? 0.55 : 1.0);
      this.sprite.clearTint();
      this.statusTagLabel.setVisible(false);
    } else {
      this.sprite.setAlpha(1.0);
      this.sprite.clearTint();
      this.statusTagLabel.setVisible(false);
    }

    if (this.debugEnabled) {
      this.drawDebugGizmos();
    }
  }

  private drawDebugGizmos(): void {
    this.debugGraphics.clear();
    if (!this.debugEnabled) return;

    const frame = this.sprite.frame;
    const renderedW = frame.cutWidth * this.sprite.scaleX;
    const renderedH = frame.cutHeight * this.sprite.scaleY;

    // 1. BBox visual do Sprite (Ciano)
    this.debugGraphics.lineStyle(1.5, 0x22d3ee, 0.85);
    this.debugGraphics.strokeRect(-renderedW / 2, -renderedH, renderedW, renderedH);

    // 2. Hurtbox de recebimento de dano (Amarelo)
    this.debugGraphics.lineStyle(1.5, 0xfacc15, 0.85);
    this.debugGraphics.strokeRect(-24, -115, 48, 115);

    // 3. Hitbox ativa de ataque (Vermelho vivo quando na janela ativa)
    const activeAtk = this.getActiveAttack();
    if (activeAtk) {
      this.debugGraphics.lineStyle(2, 0xef4444, 1);
      this.debugGraphics.fillStyle(0xef4444, 0.28);
      const localX = activeAtk.hitRect.x - this.groundX;
      const localY = activeAtk.hitRect.y - this.groundY;
      this.debugGraphics.fillRect(localX, localY, activeAtk.hitRect.width, activeAtk.hitRect.height);
      this.debugGraphics.strokeRect(localX, localY, activeAtk.hitRect.width, activeAtk.hitRect.height);
    }

    // 4. Colisor físico dos pés no solo (Verde)
    const fw = HERO_FOOT_BOX.WIDTH;
    const fh = HERO_FOOT_BOX.HEIGHT;
    this.debugGraphics.lineStyle(2, 0x22c55e, 1);
    this.debugGraphics.strokeRect(-fw / 2, -fh / 2 + this.jumpHeightZ, fw, fh);

    this.debugStateLabel.setText(
      `${this.currentState} [${frame.name}] HP:${this.hp}/${this.maxHp}`
    );
  }

  public getCurrentFrameName(): string {
    return this.sprite.frame?.name ?? 'idle_01';
  }

  public getRenderedDimensions(): { width: number; height: number } {
    const frame = this.sprite.frame;
    return {
      width: Math.round(frame.cutWidth * this.sprite.scaleX),
      height: Math.round(frame.cutHeight * this.sprite.scaleY)
    };
  }

  public destroy(): void {
    this.shadowEllipse.destroy();
    this.bodyContainer.destroy(true);
  }
}
