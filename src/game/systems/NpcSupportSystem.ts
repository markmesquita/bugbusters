import Phaser from 'phaser';
import {
  WORLD_CHARACTER_SCALES,
  WORLD_OBJECT_SCALES
} from '../config/worldScaleConfig';
import { DepthSystem } from './DepthSystem';
import { CollectibleItemType } from '../entities/StagePropEntity';
import { ProjectileConfig } from '../entities/ProjectileEntity';
import { EnemyEntity } from '../entities/EnemyEntity';

/**
 * Gerencia os eventos de NPCs previstos no GDD para a Fase 1:
 * - João (Client): surge na Zona 2 pedindo mudanças de última hora e disparando Balões de Escopo atordoantes.
 * - Renata (Agile Master): surge na Zona 2 apresentando o quadro Kanban e entregando Cafés Expressos (+35% HP) e Lanche (+80% HP).
 * - Luciano (Product Owner): acionado via Rádio RDM, atravessa a pista com o Carro Blindado da PLAC atropelando os bugs.
 */
export class NpcSupportSystem {
  private readonly scene: Phaser.Scene;
  private joaoContainer: Phaser.GameObjects.Container | null = null;
  private renataContainer: Phaser.GameObjects.Container | null = null;
  private lucianoContainer: Phaser.GameObjects.Container | null = null;

  public joaoActive = false;
  public renataActive = false;
  public rdmStrikeActive = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public triggerJoaoScopeStorm(
    spawnX: number,
    groundY: number,
    onSpawnBalloon: (proj: ProjectileConfig) => void,
    onCompleted: () => void
  ): void {
    if (this.joaoActive) return;
    this.joaoActive = true;

    const depth = DepthSystem.computeDepthFromGroundY(groundY, 10);
    const shadow = this.scene.add.ellipse(0, 0, 48, 14, 0x000000, 0.42);
    const sprite = this.scene.add
      .sprite(0, 0, 'npc_joao_atlas', 'phone_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_CHARACTER_SCALES.npc_joao.renderScale)
      .setFlipX(true);

    const speech = this.scene.add
      .text(0, -176, '📱 JOÃO (CLIENT): "Só mais um botãozinho hoje!"', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fef08a',
        backgroundColor: '#7f1d1dee',
        padding: { x: 6, y: 3 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.joaoContainer = this.scene.add
      .container(spawnX, groundY, [shadow, sprite, speech])
      .setDepth(depth);

    if (this.scene.anims.exists('npc_joao:phone')) {
      sprite.play('npc_joao:phone');
    }

    // Dispara 2 Balões de Escopo atordoantes
    this.scene.time.delayedCall(700, () => {
      if (!this.joaoContainer) return;
      if (this.scene.anims.exists('npc_joao:shout')) {
        sprite.play('npc_joao:shout');
      }
      speech.setText('📢 JOÃO: "Muda a regra de negócio agora!"');
      onSpawnBalloon({
        kind: 'SCOPE_BALLOON',
        x: spawnX - 30,
        groundY: groundY + 12,
        heightZ: 48,
        velocityX: -245,
        velocityY: 18,
        damage: 6,
        stunsHero: true,
        spawnsBugOnExpire: true,
        labelText: '💬 "Muda a regra hoje!"'
      });
    });

    this.scene.time.delayedCall(1650, () => {
      if (!this.joaoContainer) return;
      onSpawnBalloon({
        kind: 'SCOPE_BALLOON',
        x: spawnX - 30,
        groundY: groundY - 14,
        heightZ: 48,
        velocityX: -260,
        velocityY: -12,
        damage: 6,
        stunsHero: true,
        spawnsBugOnExpire: true,
        labelText: '💬 "Só mais um botãozinho!"'
      });
    });

    this.scene.time.delayedCall(3200, () => {
      this.joaoActive = false;
      if (this.joaoContainer) {
        this.joaoContainer.destroy(true);
        this.joaoContainer = null;
      }
      onCompleted();
    });
  }

  public triggerRenataKanbanSupport(
    spawnX: number,
    groundY: number,
    onDropSupply: (itemType: CollectibleItemType, x: number, y: number) => void,
    onCompleted: () => void
  ): void {
    if (this.renataActive) return;
    this.renataActive = true;

    const depth = DepthSystem.computeDepthFromGroundY(groundY, 10);
    const shadow = this.scene.add.ellipse(0, 0, 48, 14, 0x000000, 0.42);
    const sprite = this.scene.add
      .sprite(0, 0, 'npc_renata_atlas', 'kanban_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_CHARACTER_SCALES.npc_renata.renderScale);

    const speech = this.scene.add
      .text(0, -176, '📋 RENATA (AM): "Sprint protegida! Café Expresso pro time!"', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#4ade80',
        backgroundColor: '#064e3bee',
        padding: { x: 6, y: 3 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.renataContainer = this.scene.add
      .container(spawnX, groundY, [shadow, sprite, speech])
      .setDepth(depth);

    if (this.scene.anims.exists('npc_renata:kanban')) {
      sprite.play('npc_renata:kanban');
    }

    this.scene.time.delayedCall(650, () => {
      if (!this.renataContainer) return;
      if (this.scene.anims.exists('npc_renata:offer_coffee')) {
        sprite.play('npc_renata:offer_coffee');
      }
      onDropSupply('CAFE_EXPRESSO', spawnX + 56, groundY + 12);
      onDropSupply('CAFE_EXPRESSO', spawnX + 112, groundY - 8);
    });

    this.scene.time.delayedCall(1500, () => {
      if (!this.renataContainer) return;
      if (this.scene.anims.exists('npc_renata:wave')) {
        sprite.play('npc_renata:wave');
      }
      speech.setText('☕ RENATA (AM): "Recuperem o fôlego e avancem para a Portaria!"');
    });

    this.scene.time.delayedCall(2900, () => {
      this.renataActive = false;
      if (this.renataContainer) {
        this.renataContainer.destroy(true);
        this.renataContainer = null;
      }
      onCompleted();
    });
  }

  public triggerLucianoRdmArmoredStrike(
    cameraScrollX: number,
    laneGroundY: number,
    activeEnemies: readonly EnemyEntity[],
    mapSystem?: import('./StageMapSystem').StageMapSystem
  ): void {
    if (this.rdmStrikeActive) return;
    this.rdmStrikeActive = true;

    const depth = DepthSystem.computeDepthFromGroundY(laneGroundY, 16);

    // Luciano aparece brevemente no canto da pista comandando a RDM pelo rádio
    const lucianoSprite = this.scene.add
      .sprite(cameraScrollX + 90, laneGroundY - 22, 'npc_luciano_atlas', 'radio_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_CHARACTER_SCALES.npc_luciano.renderScale)
      .setDepth(depth + 2);
    if (this.scene.anims.exists('npc_luciano:command')) {
      lucianoSprite.play('npc_luciano:command');
    }

    const rdmBanner = this.scene.add
      .text(
        cameraScrollX + 260,
        laneGroundY - 190,
        '🚓 LUCIANO (PO) — CHAMADA RDM AUTORIZADA! BLINDADO PLAC EM TRÂNSITO!',
        {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#facc15',
          backgroundColor: '#1e3a8aee',
          padding: { x: 6, y: 3 },
          fontStyle: 'bold'
        }
      )
      .setOrigin(0.5)
      .setDepth(depth + 3);

    // Carro Blindado da PLAC atravessa a tela atropelando os bugs
    const vanStartX = cameraScrollX - 240;
    const vanEndX = cameraScrollX + 1540;
    const vanSprite = this.scene.add
      .sprite(vanStartX, laneGroundY + 14, 'vehicle_plac_armored_atlas', 'plac_van_drive_01')
      .setOrigin(0.5, 1.0)
      .setScale(WORLD_OBJECT_SCALES.plac_armored_van.renderScale)
      .setDepth(depth + 1);

    if (this.scene.anims.exists('vehicle:plac_drive')) {
      vanSprite.play('vehicle:plac_drive');
    }

    const hitEnemies = new Set<string>();
    this.scene.tweens.add({
      targets: vanSprite,
      x: vanEndX,
      duration: 1450,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        for (const enemy of activeEnemies) {
          if (enemy.isDead || hitEnemies.has(enemy.id)) continue;
          if (Math.abs(enemy.groundX - vanSprite.x) <= 135 && Math.abs(enemy.groundY - laneGroundY) <= 105) {
            hitEnemies.add(enemy.id);
            enemy.applyDamage(120, 95, true, mapSystem);
          }
        }
      },
      onComplete: () => {
        vanSprite.destroy();
        lucianoSprite.destroy();
        rdmBanner.destroy();
        this.rdmStrikeActive = false;
      }
    });
  }

  public destroy(): void {
    if (this.joaoContainer) this.joaoContainer.destroy(true);
    if (this.renataContainer) this.renataContainer.destroy(true);
    if (this.lucianoContainer) this.lucianoContainer.destroy(true);
  }
}
