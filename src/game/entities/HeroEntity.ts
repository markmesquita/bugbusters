import Phaser from 'phaser';
import { HeroProfile } from '../config/heroesConfig';
import { JUMP_PHYSICS_CONFIG } from '../config/jumpConfig';
import { HeroAnimationState, HERO_ANIMATION_REGISTRY } from '../animations/HeroAnimationRegistry';
import { CommandSnapshot } from '../input/CommandTypes';
import { DepthSystem } from '../systems/DepthSystem';
import { applyTextSafeFacing } from '../systems/TextSafeFacing';
import { GroundHazardSpec, StageMapSystem } from '../systems/StageMapSystem';

export const HERO_FOOT_BOX = {
  WIDTH: 42,
  HEIGHT: 15
} as const;

export interface ActiveHeroAttack {
  swingId: number;
  state: HeroAnimationState;
  damage: number;
  knockbackX: number;
  isKnockdown: boolean;
  isStun: boolean;
  /** Unidades de durabilidade causadas a props destrutíveis (golpe básico = 1; especial esgota o prop). */
  propBreakPower: number;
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

  // Estado de Queda Ambiental em Bueiro Aberto / Cratera (Seção 9)
  public isFallingInHazard = false;
  public fallCount = 0;
  private fallTimerMs = 0;
  private fallDurationMs = 680;
  private fallSinkOffsetPx = 0;
  private pendingHazard: GroundHazardSpec | null = null;
  private readonly fallMaskGraphics: Phaser.GameObjects.Graphics;
  private readonly fallGeometryMask: Phaser.Display.Masks.GeometryMask;

  public onFallIntoHazard?: (hazard: GroundHazardSpec, damageApplied: number) => void;

  // Buffs e Debuffs contextuais do GDD
  public consentBuffTimerMs = 0;
  public timeSlowTimerMs = 0;
  public stunTimerMs = 0;
  public invulnerableTimerMs = 0;

  private readonly scene: Phaser.Scene;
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
    this.scene = scene;
    this.profile = profile;
    this.groundX = startX;
    this.groundY = startY;
    this.maxHp = profile.combat.maxHp;
    this.hp = this.maxHp;

    this.shadowEllipse = scene.add.ellipse(
      this.groundX,
      this.groundY,
      64,
      20,
      0x000000,
      0.48
    );

    this.bodyContainer = scene.add.container(this.groundX, this.groundY);

    this.auraSprite = scene.add
      .sprite(0, 4, 'shared_vfx_atlas', 'aura_blue_03')
      .setOrigin(0.5, 1.0)
      .setScale(1.1)
      .setAlpha(0.85)
      .setVisible(false);

    this.sprite = scene.add
      .sprite(0, 0, profile.atlasKey, 'idle_01')
      .setOrigin(profile.virtualOrigin.x, profile.virtualOrigin.y)
      .setScale(profile.baseScale);

    // Máscara de oclusão usada durante a queda em bueiro/cratera para ocultar as pernas abaixo da borda do buraco
    this.fallMaskGraphics = scene.make.graphics({ x: 0, y: 0 }, false);
    this.fallGeometryMask = this.fallMaskGraphics.createGeometryMask();

    this.playerNameLabel = scene.add
      .text(0, -182, playerName, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#f8fafc',
        backgroundColor: '#090d16bb',
        padding: { x: 5, y: 2 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.statusTagLabel = scene.add
      .text(0, -202, '', {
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

  /** Telemetria de orientação para auditoria (sprite + label do jogador). */
  public getFacingDebug(): {
    facing: number;
    frame: string;
    textureKey: string;
    flipX: boolean;
    labelLocalX: number;
    labelWorldX: number;
    labelScaleSign: number;
  } {
    const m = this.playerNameLabel.getWorldTransformMatrix();
    return {
      facing: this.facing,
      frame: this.sprite.frame.name,
      textureKey: this.sprite.texture.key,
      flipX: this.sprite.flipX,
      labelLocalX: this.playerNameLabel.x,
      labelWorldX: Math.round((m.tx - this.groundX) * 10) / 10,
      labelScaleSign: Math.sign(m.a)
    };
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
      this.groundX - 28,
      this.groundY - this.jumpHeightZ - 152,
      56,
      152
    );
  }

  public getActiveAttack(): ActiveHeroAttack | null {
    if (
      this.isFallingInHazard ||
      !this.currentAttackType ||
      this.actionLockTimerMs <= 0 ||
      this.actionTotalDurationMs <= 0
    ) {
      return null;
    }

    const elapsedRatio = 1 - this.actionLockTimerMs / this.actionTotalDurationMs;
    const isJumpAtk = this.currentAttackType === 'JUMP_ATTACK';
    const minRatio = isJumpAtk ? JUMP_PHYSICS_CONFIG.jumpAttackActiveStartRatio : 0.2;
    const maxRatio = isJumpAtk ? JUMP_PHYSICS_CONFIG.jumpAttackActiveEndRatio : 0.82;
    if (elapsedRatio < minRatio || elapsedRatio > maxRatio) {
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
        propBreakPower: 99,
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
    const hx = this.facing === 1 ? this.groundX + 8 : this.groundX - reachX - 8;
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
      knockbackX: this.facing * (isFinisher ? 96 : 46),
      isKnockdown: isFinisher,
      isStun: false,
      propBreakPower: 1,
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
    if (this.hp !== prev) this.recordDamage('CURA', prev - this.hp, this.groundX);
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
    if (
      this.consentBuffTimerMs > 0 ||
      this.invulnerableTimerMs > 0 ||
      this.isDefeated ||
      this.isFallingInHazard
    ) {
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

  /** Telemetria somente-leitura (R03-C4): dano recebido por fonte. Não influencia o gameplay. */
  public readonly damageLog: Array<{ tMs: number; source: string; amount: number; hpAfter: number; heroX: number; sourceX: number }> = [];

  private recordDamage(source: string, amount: number, sourceX: number): void {
    if (this.damageLog.length < 400) {
      this.damageLog.push({
        tMs: Math.round(this.scene.time.now),
        source,
        amount,
        hpAfter: this.hp,
        heroX: Math.round(this.groundX),
        sourceX: Math.round(sourceX)
      });
    }
  }

  /**
   * Recebe dano com knockback resolvido pelo sistema de colisão (Seção 11: impede atravessar obstáculos).
   */
  public receiveDamage(
    amount: number,
    sourceX: number,
    isHeavy = false,
    mapSystem?: StageMapSystem,
    source = 'DESCONHECIDO'
  ): boolean {
    if (
      this.isDefeated ||
      this.isFallingInHazard ||
      this.invulnerableTimerMs > 0 ||
      this.consentBuffTimerMs > 0
    ) {
      return false;
    }

    const hpBefore = this.hp;
    this.hp = Math.max(0, this.hp - Math.max(1, Math.round(amount)));
    this.recordDamage(source, hpBefore - this.hp, sourceX);
    this.invulnerableTimerMs = isHeavy ? 950 : 520;
    this.currentAttackType = null;

    const pushDir = this.groundX >= sourceX ? 1 : -1;
    const desiredKnockX = this.groundX + pushDir * (isHeavy ? 44 : 24);
    if (mapSystem) {
      const res = mapSystem.resolveHeroMovement(
        this.groundX,
        this.groundY,
        desiredKnockX,
        this.groundY,
        HERO_FOOT_BOX.WIDTH,
        HERO_FOOT_BOX.HEIGHT,
        this.jumpHeightZ
      );
      this.groundX = res.x;
      this.groundY = res.y;
    } else {
      this.groundX = DepthSystem.clampWorldX(desiredKnockX);
    }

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

  /**
   * Inicia queda ambiental em bueiro aberto ou cratera (Seção 9):
   * - Utiliza composição temporária coerente dos sprites disponíveis (HURT + afundamento vertical + máscara de oclusão na borda do buraco + efeito de poeira).
   * - Ao concluir, aplica a penalidade de HP configurada e retorna o herói à posição segura (safeRespawn) com invencibilidade temporária para evitar loops de queda.
   */
  public triggerHazardFall(hazard: GroundHazardSpec, mapSystem: StageMapSystem): void {
    if (this.isFallingInHazard || this.isDefeated) return;

    this.isFallingInHazard = true;
    this.fallCount += 1;
    this.pendingHazard = hazard;
    this.fallTimerMs = this.fallDurationMs;
    this.fallSinkOffsetPx = 0;
    this.currentAttackType = null;
    this.actionLockTimerMs = this.fallDurationMs;
    this.actionTotalDurationMs = this.fallDurationMs;
    this.jumpHeightZ = 0;
    this.velocityZ = 0;

    // Centraliza suavemente sobre a abertura do buraco durante a queda
    this.groundX = hazard.openingRect.x + hazard.openingRect.w * 0.5;
    this.groundY = hazard.openingRect.y + hazard.openingRect.h * 0.55;

    this.currentState = 'HURT';
    this.playStateAnimation('HURT', true);

    // Ativa máscara de oclusão na linha da borda do buraco para ocultar as pernas enquanto afunda
    this.fallMaskGraphics.clear();
    this.fallMaskGraphics.fillStyle(0xffffff, 1);
    this.fallMaskGraphics.fillRect(
      this.groundX - 180,
      this.groundY - 260,
      360,
      264
    );
    this.sprite.setMask(this.fallGeometryMask);

    // Efeito visual de poeira/impacto na borda da abertura
    if (this.scene.textures.exists('shared_vfx_atlas')) {
      const dust = this.scene.add
        .sprite(this.groundX, this.groundY + 4, 'shared_vfx_atlas', 'dust_02')
        .setScale(0.75)
        .setDepth(DepthSystem.computeDepthFromGroundY(this.groundY, 14));
      this.scene.tweens.add({
        targets: dust,
        scale: 1.25,
        alpha: 0,
        duration: 420,
        onComplete: () => dust.destroy()
      });
    }

    this.syncTransforms();
    void mapSystem;
  }

  private completeHazardFallRecovery(mapSystem?: StageMapSystem): void {
    const haz = this.pendingHazard;
    this.isFallingInHazard = false;
    this.pendingHazard = null;
    this.fallSinkOffsetPx = 0;
    this.sprite.clearMask(false);
    this.sprite.setScale(this.profile.baseScale);

    const dmg = haz ? haz.damageHp : 15;
    const hpBeforeFall = this.hp;
    this.hp = Math.max(0, this.hp - dmg);
    this.recordDamage('QUEDA_BURACO', hpBeforeFall - this.hp, this.groundX);

    if (this.onFallIntoHazard && haz) {
      this.onFallIntoHazard(haz, dmg);
    }

    if (this.hp <= 0) {
      this.isDefeated = true;
      this.currentState = 'KNOCKDOWN';
      this.actionLockTimerMs = 1400;
      this.actionTotalDurationMs = 1400;
      this.playStateAnimation('KNOCKDOWN', true);
      this.syncTransforms();
      return;
    }

    // Reposiciona no ponto seguro (safeRespawn) garantidamente fora da abertura do buraco
    const safeX = haz ? haz.safeRespawn.x : this.groundX - 75;
    const safeY = haz ? haz.safeRespawn.y : this.groundY;
    if (mapSystem) {
      const resolved = mapSystem.resolveHeroMovement(
        safeX,
        safeY,
        safeX,
        safeY,
        HERO_FOOT_BOX.WIDTH,
        HERO_FOOT_BOX.HEIGHT,
        0
      );
      this.groundX = resolved.x;
      this.groundY = resolved.y;
    } else {
      this.groundX = safeX;
      this.groundY = safeY;
    }

    // Invulnerabilidade pós-recuperação (1.4s) para impedir loops de queda
    this.invulnerableTimerMs = 1400;
    this.currentState = 'GETUP';
    this.actionLockTimerMs = 340;
    this.actionTotalDurationMs = 340;
    this.playStateAnimation('GETUP', true);
    this.syncTransforms();
  }

  public reviveFull(): void {
    this.isDefeated = false;
    this.isFallingInHazard = false;
    this.pendingHazard = null;
    this.fallSinkOffsetPx = 0;
    this.sprite.clearMask(false);
    this.sprite.setScale(this.profile.baseScale);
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

    // Atualização do Estado de Queda Ambiental em Bueiro/Cratera (Seção 9)
    if (this.isFallingInHazard) {
      this.fallTimerMs = Math.max(0, this.fallTimerMs - dtMs);
      const progress = 1 - this.fallTimerMs / Math.max(1, this.fallDurationMs);
      this.fallSinkOffsetPx = Math.round(progress * 96);
      const shrink = Phaser.Math.Linear(1.0, 0.42, progress);
      this.sprite.setScale(this.profile.baseScale * shrink);

      if (this.fallTimerMs <= 0) {
        this.completeHazardFallRecovery(mapSystem);
      } else {
        this.syncTransforms();
      }
      return;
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
      if (commands.justPressed.has('JUMP') && this.jumpHeightZ === 0 && (this.actionLockTimerMs === 0 || this.currentState === 'LAND')) {
        this.velocityZ = this.profile.jumpVelocity;
        this.actionLockTimerMs = 0;
        this.currentAttackType = null;
        this.currentState = 'JUMP';
        this.sprite.stop();
        this.sprite.setFrame('jump_01');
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

        // Hotfix Relâmpago (Carlos): avanço elétrico rápido resolvido com substeps anti-tunneling
        if (this.profile.id === 'carlos' && mapSystem) {
          const dashTargetX = this.groundX + this.facing * 165;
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
          this.actionLockTimerMs = JUMP_PHYSICS_CONFIG.jumpAttackDurationMs;
          this.actionTotalDurationMs = JUMP_PHYSICS_CONFIG.jumpAttackDurationMs;
          this.playStateAnimation('JUMP_ATTACK', true);
        } else if (this.actionLockTimerMs <= 90 && this.jumpHeightZ === 0) {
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

          // Pequeno avanço frontal no golpe finalizador respeitando colisores
          if (nextState === 'ATTACK_3' && mapSystem) {
            const stepForwardX = this.groundX + this.facing * 18;
            const res = mapSystem.resolveHeroMovement(
              this.groundX,
              this.groundY,
              stepForwardX,
              this.groundY,
              HERO_FOOT_BOX.WIDTH,
              HERO_FOOT_BOX.HEIGHT,
              this.jumpHeightZ
            );
            this.groundX = res.x;
          }
        }
      }
    }

    // Dispara notificação para quebrar objetos do cenário durante a janela ativa do golpe
    const activeAtk = this.getActiveAttack();
    if (activeAtk && mapSystem) {
      mapSystem.notifyAttackAt(activeAtk.hitRect, activeAtk.swingId, {
        units: activeAtk.propBreakPower,
        sourceX: this.groundX,
        isSpecial: activeAtk.state === 'SPECIAL'
      });
    }

    // Movimento 2.5D com suporte a caminhada e corrida independente
    const canMove = (this.actionLockTimerMs === 0 || this.jumpHeightZ > 0) && this.stunTimerMs === 0;
    this.isRunning = commands.held.has('RUN');

    if (canMove && (Math.abs(commands.moveX) > 0.001 || Math.abs(commands.moveY) > 0.001)) {
      const airMult = this.jumpHeightZ > 0 ? JUMP_PHYSICS_CONFIG.airHorizontalMultiplier : 1.0;
      const baseSpdX = (this.isRunning ? this.profile.runSpeedX : this.profile.moveSpeedX) * airMult;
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

    // Física vertical do salto centralizada (eixo Z isolado da profundidade Y)
    if (this.jumpHeightZ > 0 || this.velocityZ !== 0) {
      const gravity = JUMP_PHYSICS_CONFIG.gravity;
      this.jumpHeightZ += this.velocityZ * dtSeconds;
      this.velocityZ -= gravity * dtSeconds;

      if (this.jumpHeightZ <= 0) {
        this.jumpHeightZ = 0;
        this.velocityZ = 0;
        if (wasInAir) {
          this.currentState = 'LAND';
          this.actionLockTimerMs = JUMP_PHYSICS_CONFIG.landingLockMs;
          this.actionTotalDurationMs = JUMP_PHYSICS_CONFIG.landingLockMs;
          this.currentAttackType = null;
          this.playStateAnimation('LAND', true);
        }
      } else if (this.currentState === 'JUMP') {
        const th = JUMP_PHYSICS_CONFIG.frameVelocityThresholds;
        if (this.velocityZ > th.takeoffMinVz) {
          this.sprite.setFrame('jump_01');
        } else if (this.velocityZ > th.risingMinVz) {
          this.sprite.setFrame('jump_02');
        } else if (this.velocityZ > th.apexBandVz) {
          this.sprite.setFrame('jump_03');
        } else if (Math.abs(this.velocityZ) <= th.apexBandVz) {
          this.sprite.setFrame('jump_04');
        } else if (this.velocityZ >= th.descendingMinVz) {
          this.sprite.setFrame('jump_05');
        } else {
          this.sprite.setFrame('jump_06');
        }
      }
    }

    // Verificação de Queda em Buraco Aberto / Cratera (Seção 9):
    // - Caminhando sobre a abertura (jumpHeightZ === 0) OU ao aterrissar dentro da abertura!
    // - Saltar por cima (jumpHeightZ > 12) permite ultrapassar sem cair!
    if (mapSystem && this.invulnerableTimerMs <= 0 && !this.isFallingInHazard) {
      const hazard = mapSystem.checkGroundHazardAt(
        this.groundX,
        this.groundY,
        HERO_FOOT_BOX.WIDTH,
        HERO_FOOT_BOX.HEIGHT,
        this.jumpHeightZ
      );
      if (hazard) {
        this.triggerHazardFall(hazard, mapSystem);
        return;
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
    const shadowScale = this.isFallingInHazard
      ? 0.2
      : Phaser.Math.Clamp(
          1 - this.jumpHeightZ / JUMP_PHYSICS_CONFIG.shadowMaxHeightRefPx,
          JUMP_PHYSICS_CONFIG.shadowMinScale,
          1
        );
    const shadowAlpha = this.isFallingInHazard
      ? 0.2
      : Phaser.Math.Clamp(0.48 - this.jumpHeightZ / 800, 0.26, 0.48);
    this.shadowEllipse.setScale(shadowScale);
    this.shadowEllipse.setAlpha(shadowAlpha);
    this.shadowEllipse.setDepth(depth - 1);

    this.bodyContainer.setPosition(
      this.groundX,
      this.groundY - this.jumpHeightZ + this.fallSinkOffsetPx
    );
    this.bodyContainer.setDepth(depth);

    // R03-C3: sprite vira para a esquerda sem espelhar o texto embutido na arte (atlas `__left`)
    applyTextSafeFacing(this.sprite, this.profile.atlasKey, this.facing);

    if (this.isFallingInHazard) {
      this.sprite.setTint(0xfda4af);
      this.statusTagLabel.setText('⚠️ QUEDA NO BURACO!').setColor('#f43f5e').setVisible(true);
    } else if (this.stunTimerMs > 0) {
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

    // 1. BBox da célula do Atlas (Ciano tracejado)
    this.debugGraphics.lineStyle(1.5, 0x22d3ee, 0.75);
    this.debugGraphics.strokeRect(-renderedW / 2, -renderedH, renderedW, renderedH);

    // 2. Hurtbox de recebimento de dano (Amarelo)
    this.debugGraphics.lineStyle(1.5, 0xfacc15, 0.9);
    this.debugGraphics.strokeRect(-28, -152, 56, 152);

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
    this.fallMaskGraphics.destroy();
    this.shadowEllipse.destroy();
    this.bodyContainer.destroy(true);
  }
}
