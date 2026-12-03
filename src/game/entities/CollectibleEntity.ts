import Phaser from 'phaser';
import { CollectibleItemType } from './StagePropEntity';
import { DepthSystem } from '../systems/DepthSystem';

const ITEM_VISUALS: Record<
  CollectibleItemType,
  { frame: string; label: string; scale: number; color: string; atlas?: string }
> = {
  CAFE_EXPRESSO: {
    frame: 'coffee_expresso',
    label: '☕ Café Expresso (+35% HP)',
    scale: 0.34,
    color: '#4ade80'
  },
  LANCHE_MADRUGADA: {
    frame: 'snack_burger',
    label: '🍔 Lanche da Madrugada (+80% HP)',
    scale: 0.36,
    color: '#22c55e'
  },
  MOEDA_ALADA: {
    frame: 'winged_coin_01',
    label: '🪙 Moeda Alada (+500 pts)',
    scale: 0.50,
    color: '#facc15'
  },
  CHAVE_CONSENTIMENTO: {
    frame: 'consent_shield',
    label: '🛡️ Chave de Consentimento (8s 2x/Invencível)',
    scale: 0.36,
    color: '#38bdf8'
  },
  RADIO_RDM: {
    frame: 'rdm_radio_device',
    label: '📻 Rádio RDM (Chamar Luciano PO!)',
    scale: 0.38,
    color: '#f472b6'
  },
  TECLADO: {
    atlas: 'stage02_props_atlas',
    frame: 'keyboard_01',
    label: '⌨ Teclado (arma arremessável)',
    scale: 0.42,
    color: '#7dd3fc'
  },
  NOTEBOOK_PLAC: {
    frame: 'laptop_plac',
    label: '💻 Notebook PLAC (arma arremessável)',
    scale: 0.4,
    color: '#38bdf8'
  }
};

export class CollectibleEntity {
  public readonly itemType: CollectibleItemType;
  public readonly x: number;
  public readonly groundY: number;
  public collected = false;

  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly labelText: Phaser.GameObjects.Text;
  private floatPhase = 0;

  constructor(
    scene: Phaser.Scene,
    itemType: CollectibleItemType,
    x: number,
    groundY: number
  ) {
    this.itemType = itemType;
    this.x = x;
    this.groundY = Phaser.Math.Clamp(groundY, 505, 686);

    const vis = ITEM_VISUALS[itemType];
    const depth = DepthSystem.computeDepthFromGroundY(this.groundY, 11);

    this.shadow = scene.add
      .ellipse(this.x, this.groundY, 34, 12, 0x000000, 0.42)
      .setDepth(depth - 1);

    this.sprite = scene.add
      .sprite(this.x, this.groundY - 6, vis.atlas ?? 'shared_items_atlas', vis.frame)
      .setOrigin(0.5, 1.0)
      .setScale(vis.scale)
      .setDepth(depth);

    if (itemType === 'MOEDA_ALADA' && scene.anims.exists('items:winged_coin')) {
      this.sprite.play('items:winged_coin');
    }

    this.labelText = scene.add
      .text(this.x, this.groundY - 56, vis.label, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: vis.color,
        backgroundColor: '#090d16cc',
        padding: { x: 4, y: 1 },
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(depth + 1);
  }

  public update(dtSeconds: number): void {
    if (this.collected) return;
    this.floatPhase += dtSeconds * 4.2;
    const bob = Math.sin(this.floatPhase) * 4;
    this.sprite.y = this.groundY - 6 + bob;
    this.labelText.y = this.groundY - 56 + bob;
  }

  public canBePickedUpBy(heroX: number, heroGroundY: number): boolean {
    if (this.collected) return false;
    return Math.abs(this.x - heroX) <= 46 && Math.abs(this.groundY - heroGroundY) <= 28;
  }

  public destroy(): void {
    this.shadow.destroy();
    this.sprite.destroy();
    this.labelText.destroy();
  }
}
