import Phaser from 'phaser';
import {
  CollectibleItemType,
  StagePropConfig,
  StagePropEntity
} from '../entities/StagePropEntity';
import { DepthSystem } from './DepthSystem';

export interface WalkableBand {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  description: string;
}

export interface StaticColliderSpec {
  id: string;
  label: string;
  type: 'wall' | 'fence' | 'architecture' | 'obstacle';
  rect: { x: number; y: number; w: number; h: number };
  blocksJump: boolean;
}

export interface DynamicGateSpec {
  id: string;
  label: string;
  atlasKey: string;
  closedFrame: string;
  TransitionFrames?: string[];
  openFrame: string;
  x: number;
  groundY: number;
  scale: number;
  closedRect: { x: number; y: number; w: number; h: number };
  initialOpen: boolean;
}

export interface DynamicGateInstance {
  spec: DynamicGateSpec;
  isOpen: boolean;
  sprite: Phaser.GameObjects.Sprite;
}

export interface CombatZoneSpec {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  triggerX: number;
  lockMinX?: number;
  lockMaxX?: number;
  gddEvents: string[];
}

export interface StageMapData {
  mapId: string;
  stageNumber: number;
  title: string;
  version: string;
  dimensions: {
    viewportWidth: number;
    viewportHeight: number;
    authoredWorldWidth: number;
    worldHeight: number;
    targetScreensPerZone: number;
    targetScreensPerStage: number;
    recommendedExpandedWorldWidth: number;
    expansionNote: string;
  };
  playerSpawn: { x: number; y: number };
  layers: {
    parallax?: Array<{
      id: string;
      textureKey: string;
      x: number;
      y: number;
      width: number;
      height: number;
      scrollFactorX: number;
      depth: number;
    }>;
    background: Array<{
      id: string;
      textureKey: string;
      x: number;
      y: number;
      width: number;
      height: number;
      scrollFactorX: number;
      depth: number;
    }>;
    floor: {
      textureKey: string;
      x: number;
      y: number;
      width: number;
      height: number;
      depth: number;
    };
    groundDecals?: Array<{
      id: string;
      atlasKey: string;
      frame: string;
      x: number;
      y: number;
      scale: number;
    }>;
    foreground?: Array<{
      id: string;
      atlasKey: string;
      frame: string;
      x: number;
      y: number;
      scale: number;
    }>;
    walkableBands: WalkableBand[];
    staticColliders: StaticColliderSpec[];
    dynamicGates?: DynamicGateSpec[];
    props: StagePropConfig[];
    combatZones: CombatZoneSpec[];
  };
}

export class StageMapSystem {
  public readonly mapData: StageMapData;
  public readonly props: StagePropEntity[] = [];
  public readonly gates = new Map<string, DynamicGateInstance>();

  private readonly scene: Phaser.Scene;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly debugLabels: Phaser.GameObjects.Text[] = [];
  private debugVisible = false;
  private activeCameraLockMinX = 0;
  private activeCameraLockMaxX: number;

  public onPropDroppedItem?: (
    itemType: CollectibleItemType,
    x: number,
    groundY: number
  ) => void;

  constructor(scene: Phaser.Scene, mapJsonKey: string, defaultPropsAtlasKey: string) {
    this.scene = scene;
    const raw = scene.cache.json.get(mapJsonKey) as StageMapData | undefined;
    if (!raw) {
      throw new Error(`Mapa JSON ausente no cache: ${mapJsonKey}`);
    }
    this.mapData = raw;
    this.activeCameraLockMaxX = raw.dimensions.authoredWorldWidth;

    this.buildVisualLayers(defaultPropsAtlasKey);

    this.debugGraphics = scene.add.graphics().setDepth(1700).setVisible(false);
    this.createDebugLabels();
  }

  private buildVisualLayers(defaultPropsAtlasKey: string): void {
    const { worldHeight, authoredWorldWidth } = this.mapData.dimensions;

    // Céu base
    this.scene.add
      .rectangle(
        authoredWorldWidth / 2,
        worldHeight / 2,
        authoredWorldWidth,
        worldHeight,
        0x0b1324,
        1
      )
      .setDepth(-100);

    // Camada de Parallax no Horizonte
    for (const par of this.mapData.layers.parallax ?? []) {
      if (this.scene.textures.exists(par.textureKey)) {
        this.scene.add
          .tileSprite(par.x, par.y, par.width, par.height, par.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(par.scrollFactorX, 1)
          .setDepth(par.depth);
      }
    }

    // Piso modular repetível
    const floorSpec = this.mapData.layers.floor;
    if (this.scene.textures.exists(floorSpec.textureKey)) {
      this.scene.add
        .tileSprite(
          floorSpec.x,
          floorSpec.y,
          floorSpec.width,
          floorSpec.height,
          floorSpec.textureKey
        )
        .setOrigin(0, 0)
        .setDepth(floorSpec.depth);
    }

    // Camadas de background panorâmico modular
    for (const bg of this.mapData.layers.background) {
      if (this.scene.textures.exists(bg.textureKey)) {
        this.scene.add
          .image(bg.x, bg.y, bg.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(bg.scrollFactorX, 1)
          .setDepth(bg.depth);
      }
    }

    // Decals de solo e placas (Bueiros de fibra óptica, crateras, sinalização de vagas)
    for (const dec of this.mapData.layers.groundDecals ?? []) {
      if (this.scene.textures.exists(dec.atlasKey)) {
        const isWallSign = dec.y < 500;
        this.scene.add
          .image(dec.x, dec.y, dec.atlasKey, dec.frame)
          .setOrigin(0.5, isWallSign ? 1.0 : 0.5)
          .setScale(dec.scale)
          .setDepth(isWallSign ? -40 : -45);
      }
    }

    // Portões e Cancelas Dinâmicos
    for (const gateSpec of this.mapData.layers.dynamicGates ?? []) {
      const frame = gateSpec.initialOpen ? gateSpec.openFrame : gateSpec.closedFrame;
      const depth = DepthSystem.computeDepthFromGroundY(gateSpec.groundY, 12);
      const sprite = this.scene.add
        .sprite(gateSpec.x, gateSpec.groundY, gateSpec.atlasKey, frame)
        .setOrigin(0.5, 1.0)
        .setScale(gateSpec.scale)
        .setDepth(depth);

      this.gates.set(gateSpec.id, {
        spec: gateSpec,
        isOpen: gateSpec.initialOpen,
        sprite
      });
    }

    // Objetos gráficos reais do cenário (Hidrantes, Carros, Caixas, Barris, etc.)
    for (const propCfg of this.mapData.layers.props) {
      const propEntity = new StagePropEntity(this.scene, defaultPropsAtlasKey, propCfg);
      this.props.push(propEntity);
    }

    // Camada de Foreground (oculta parcialmente os pés/pernas do personagem quando próximo à borda inferior)
    for (const fg of this.mapData.layers.foreground ?? []) {
      if (this.scene.textures.exists(fg.atlasKey)) {
        this.scene.add
          .image(fg.x, fg.y, fg.atlasKey, fg.frame)
          .setOrigin(0.5, 1.0)
          .setScale(fg.scale)
          .setAlpha(0.92)
          .setDepth(950);
      }
    }
  }

  public setGateOpen(gateId: string, open: boolean): void {
    const gate = this.gates.get(gateId);
    if (!gate || gate.isOpen === open) return;

    gate.isOpen = open;
    const frames = gate.spec.TransitionFrames ?? [];
    if (open && frames.length > 0) {
      gate.sprite.setFrame(frames[0]);
      this.scene.time.delayedCall(120, () => {
        gate.sprite.setFrame(gate.spec.openFrame);
      });
    } else {
      gate.sprite.setFrame(open ? gate.spec.openFrame : gate.spec.closedFrame);
    }

    if (this.debugVisible) {
      this.redrawDebugOverlay();
    }
  }

  public isGateOpen(gateId: string): boolean {
    return this.gates.get(gateId)?.isOpen ?? true;
  }

  public setActiveHorizontalBounds(minX: number, maxX: number): void {
    this.activeCameraLockMinX = Math.max(0, minX);
    this.activeCameraLockMaxX = Math.min(this.mapData.dimensions.authoredWorldWidth, maxX);
  }

  public getActiveHorizontalBounds(): { minX: number; maxX: number } {
    return {
      minX: this.activeCameraLockMinX,
      maxX: this.activeCameraLockMaxX
    };
  }

  private createDebugLabels(): void {
    for (const col of this.mapData.layers.staticColliders) {
      const lbl = this.scene.add
        .text(
          col.rect.x + 6,
          Math.max(54, col.rect.y + col.rect.h - 22),
          `[${col.type.toUpperCase()}] ${col.label}`,
          {
            fontFamily: 'monospace',
            fontSize: '10px',
            color: '#fecaca',
            backgroundColor: '#450a0acc',
            padding: { x: 3, y: 1 }
          }
        )
        .setDepth(1701)
        .setVisible(false);
      this.debugLabels.push(lbl);
    }

    for (const gate of this.gates.values()) {
      const r = gate.spec.closedRect;
      const lbl = this.scene.add
        .text(r.x, r.y - 16, `[GATE] ${gate.spec.id}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#38bdf8',
          backgroundColor: '#090d16dd',
          padding: { x: 3, y: 1 }
        })
        .setDepth(1701)
        .setVisible(false);
      this.debugLabels.push(lbl);
    }

    for (const prop of this.props) {
      const fp = prop.getFootprintRect();
      const lbl = this.scene.add
        .text(prop.x, fp.bottom + 4, `${prop.config.id} (${fp.width}×${fp.height})`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#fef08a',
          backgroundColor: '#090d16cc',
          padding: { x: 3, y: 1 }
        })
        .setOrigin(0.5, 0)
        .setDepth(1701)
        .setVisible(false);
      this.debugLabels.push(lbl);
    }
  }

  public setDebugVisible(visible: boolean): void {
    this.debugVisible = visible;
    this.debugGraphics.setVisible(visible);
    for (const lbl of this.debugLabels) {
      lbl.setVisible(visible);
    }
    this.redrawDebugOverlay();
  }

  public isDebugVisible(): boolean {
    return this.debugVisible;
  }

  public redrawDebugOverlay(): void {
    this.debugGraphics.clear();
    if (!this.debugVisible) return;

    // 1. Faixas caminháveis contextuais (Verde)
    this.debugGraphics.lineStyle(2, 0x22c55e, 0.9);
    this.debugGraphics.fillStyle(0x22c55e, 0.12);
    for (const band of this.mapData.layers.walkableBands) {
      const bw = band.maxX - band.minX;
      const bh = band.maxY - band.minY;
      this.debugGraphics.fillRect(band.minX, band.minY, bw, bh);
      this.debugGraphics.strokeRect(band.minX, band.minY, bw, bh);
    }

    // 2. Colisores estáticos arquitetônicos (Vermelho)
    this.debugGraphics.lineStyle(2, 0xef4444, 0.95);
    this.debugGraphics.fillStyle(0xef4444, 0.22);
    for (const col of this.mapData.layers.staticColliders) {
      this.debugGraphics.fillRect(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
      this.debugGraphics.strokeRect(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
    }

    // 3. Portões dinâmicos (Magenta quando fechado, Ciano tracejado quando aberto)
    for (const gate of this.gates.values()) {
      const r = gate.spec.closedRect;
      const color = gate.isOpen ? 0x22d3ee : 0xd946ef;
      this.debugGraphics.lineStyle(2, color, 0.95);
      this.debugGraphics.fillStyle(color, gate.isOpen ? 0.08 : 0.32);
      this.debugGraphics.fillRect(r.x, r.y, r.w, r.h);
      this.debugGraphics.strokeRect(r.x, r.y, r.w, r.h);
    }

    // 4. Footprints físicos dos objetos de cenário (Laranja)
    this.debugGraphics.lineStyle(2, 0xf97316, 0.95);
    this.debugGraphics.fillStyle(0xf97316, 0.3);
    for (const prop of this.props) {
      const fp = prop.getFootprintRect();
      this.debugGraphics.fillRect(fp.x, fp.y, fp.width, fp.height);
      this.debugGraphics.strokeRect(fp.x, fp.y, fp.width, fp.height);
    }
  }

  public getWalkableYRangeAtX(x: number): { minY: number; maxY: number } {
    const band = this.mapData.layers.walkableBands.find((b) => x >= b.minX && x <= b.maxX);
    if (band) {
      return { minY: band.minY, maxY: band.maxY };
    }
    return { minY: 498, maxY: 692 };
  }

  public isFootFootprintBlocked(
    centerX: number,
    groundY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number
  ): boolean {
    const halfW = footW / 2;
    const halfH = footH / 2;

    if (
      centerX - halfW < Math.max(16, this.activeCameraLockMinX + 12) ||
      centerX + halfW > Math.min(this.mapData.dimensions.authoredWorldWidth - 16, this.activeCameraLockMaxX - 12)
    ) {
      return true;
    }

    const leftBand = this.getWalkableYRangeAtX(centerX - halfW);
    const rightBand = this.getWalkableYRangeAtX(centerX + halfW);
    const effMinY = Math.max(leftBand.minY, rightBand.minY);
    const effMaxY = Math.min(leftBand.maxY, rightBand.maxY);

    if (groundY - halfH < effMinY || groundY + halfH > effMaxY) {
      return true;
    }

    const heroFootRect = new Phaser.Geom.Rectangle(
      centerX - halfW,
      groundY - halfH,
      footW,
      footH
    );

    // Colisores arquitetônicos estáticos
    for (const col of this.mapData.layers.staticColliders) {
      if (!col.blocksJump && jumpHeightZ > 65) continue;
      const cRect = new Phaser.Geom.Rectangle(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, cRect)) {
        return true;
      }
    }

    // Portões e Cancelas Dinâmicos (bloqueiam apenas enquanto fechados!)
    for (const gate of this.gates.values()) {
      if (gate.isOpen) continue;
      const r = gate.spec.closedRect;
      const gRect = new Phaser.Geom.Rectangle(r.x, r.y, r.w, r.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, gRect)) {
        return true;
      }
    }

    // Colisores físicos da base (footprint) dos objetos reais do cenário
    for (const prop of this.props) {
      if (!prop.isSolidForHero(jumpHeightZ)) continue;
      const pRect = prop.getFootprintRect();
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, pRect)) {
        return true;
      }
    }

    return false;
  }

  public resolveHeroMovement(
    oldX: number,
    oldY: number,
    desiredX: number,
    desiredY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number
  ): { x: number; y: number; collidedX: boolean; collidedY: boolean } {
    let resolvedX = oldX;
    let resolvedY = oldY;
    let collidedX = false;
    let collidedY = false;

    if (!this.isFootFootprintBlocked(desiredX, resolvedY, footW, footH, jumpHeightZ)) {
      resolvedX = desiredX;
    } else {
      collidedX = true;
      let lo = oldX;
      let hi = desiredX;
      for (let i = 0; i < 5; i++) {
        const mid = (lo + hi) * 0.5;
        if (!this.isFootFootprintBlocked(mid, resolvedY, footW, footH, jumpHeightZ)) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      resolvedX = lo;
    }

    if (!this.isFootFootprintBlocked(resolvedX, desiredY, footW, footH, jumpHeightZ)) {
      resolvedY = desiredY;
    } else {
      collidedY = true;
      let lo = oldY;
      let hi = desiredY;
      for (let i = 0; i < 5; i++) {
        const mid = (lo + hi) * 0.5;
        if (!this.isFootFootprintBlocked(resolvedX, mid, footW, footH, jumpHeightZ)) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      resolvedY = lo;
    }

    return { x: resolvedX, y: resolvedY, collidedX, collidedY };
  }

  public notifyAttackAt(attackRect: Phaser.Geom.Rectangle, swingId?: number): void {
    for (const prop of this.props) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(attackRect, prop.getFootprintRect())) {
        const dropped = prop.onHitByAttack(swingId);
        if (dropped && this.onPropDroppedItem) {
          this.onPropDroppedItem(dropped, prop.x, prop.groundY + 10);
        }
      }
    }
    if (this.debugVisible) {
      this.redrawDebugOverlay();
    }
  }

  public getZoneAtX(x: number): CombatZoneSpec {
    return (
      this.mapData.layers.combatZones.find((z) => x >= z.minX && x <= z.maxX) ??
      this.mapData.layers.combatZones[0]
    );
  }

  public destroy(): void {
    for (const p of this.props) {
      p.destroy();
    }
    for (const g of this.gates.values()) {
      g.sprite.destroy();
    }
    for (const l of this.debugLabels) {
      l.destroy();
    }
    this.debugGraphics.destroy();
  }
}
