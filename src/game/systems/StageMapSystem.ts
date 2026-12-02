import Phaser from 'phaser';
import { AssetPhysicsCategory } from '../config/worldScaleConfig';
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
  category?: AssetPhysicsCategory;
  rect: { x: number; y: number; w: number; h: number };
  physicalHeightZ?: number;
  blocksJump: boolean;
}

export type DynamicGateState = 'CLOSED' | 'OPENING' | 'OPEN' | 'CLOSING';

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
  /** Colisor físico da parte móvel (braço da cancela / folha do portão) */
  closedRect: { x: number; y: number; w: number; h: number };
  /** Colisores físicos fixos da estrutura/pilares/grades laterais (impedem contorno pelas extremidades) */
  structureColliders?: Array<{ x: number; y: number; w: number; h: number; blocksJump: boolean }>;
  /** Bloqueio lógico de progressão horizontal na faixa caminhável */
  progressionBarrierRect?: { x: number; y: number; w: number; h: number };
  /** Área de interação/aproximação */
  interactionZoneRect?: { x: number; y: number; w: number; h: number };
  blocksJump?: boolean;
  initialOpen: boolean;
}

export interface DynamicGateInstance {
  spec: DynamicGateSpec;
  state: DynamicGateState;
  isOpen: boolean;
  sprite: Phaser.GameObjects.Sprite;
  transitionTimer?: Phaser.Time.TimerEvent;
}

export type GroundHazardKind =
  | 'CLOSED_MANHOLE'
  | 'OPEN_MANHOLE'
  | 'OPEN_CRATER'
  | 'DECORATIVE_PUDDLE'
  | 'OUT_OF_BOUNDS_HOLE';

export interface GroundHazardSpec {
  id: string;
  label: string;
  kind: GroundHazardKind;
  category: AssetPhysicsCategory;
  atlasKey: string;
  frame: string;
  x: number;
  groundY: number;
  scale: number;
  pivot?: { x: number; y: number };
  /** Geometria efetiva da abertura real onde ocorre a queda (separada do sprite completo) */
  openingRect: { x: number; y: number; w: number; h: number };
  causesFall: boolean;
  damageHp: number;
  /** Ponto seguro de retorno após queda (garantido fora de qualquer abertura) */
  safeRespawn: { x: number; y: number };
}

export interface ArchitectureModuleSpec {
  id: string;
  label: string;
  atlasKey: string;
  frame: string;
  x: number;
  groundY: number;
  scale: number;
  flipX?: boolean;
  depthOffset?: number;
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
    architectureModules?: ArchitectureModuleSpec[];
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
    groundHazards?: GroundHazardSpec[];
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
  public readonly groundHazards: GroundHazardSpec[] = [];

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
    this.groundHazards = raw.layers.groundHazards ?? [];

    this.buildVisualLayers(defaultPropsAtlasKey);

    this.debugGraphics = scene.add.graphics().setDepth(1700).setVisible(false);
    this.createDebugLabels();
  }

  private buildVisualLayers(defaultPropsAtlasKey: string): void {
    const { worldHeight, authoredWorldWidth } = this.mapData.dimensions;

    // 1. Céu base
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

    // 2. Camadas de Parallax (Horizonte Urbano + Vegetação Distante)
    for (const par of this.mapData.layers.parallax ?? []) {
      if (this.scene.textures.exists(par.textureKey)) {
        this.scene.add
          .tileSprite(par.x, par.y, par.width, par.height, par.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(par.scrollFactorX, 1)
          .setDepth(par.depth);
      }
    }

    // 3. Piso modular repetível (Calçada superior + Meio-fio + Via asfaltada)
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

    // 4. Camadas de background adicionais (se presentes)
    for (const bg of this.mapData.layers.background) {
      if (this.scene.textures.exists(bg.textureKey)) {
        this.scene.add
          .image(bg.x, bg.y, bg.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(bg.scrollFactorX, 1)
          .setDepth(bg.depth);
      }
    }

    // 5. Módulos Arquitetônicos Limpos (Fachadas PLAC, Cafeteria, Muros, Docas, Guaritas — sem objetos duplicados!)
    for (const arch of this.mapData.layers.architectureModules ?? []) {
      if (this.scene.textures.exists(arch.atlasKey)) {
        this.scene.add
          .image(arch.x, arch.groundY, arch.atlasKey, arch.frame)
          .setOrigin(0.5, 1.0)
          .setScale(arch.scale)
          .setFlipX(Boolean(arch.flipX))
          .setDepth(-32 + (arch.depthOffset ?? 0));
      }
    }

    // 6. Decorações de solo e sinalização (Placas de vagas, lombadas, poças decorativas, bueiros fechados)
    for (const dec of this.mapData.layers.groundDecals ?? []) {
      if (this.scene.textures.exists(dec.atlasKey)) {
        const isWallSign = dec.y < 475;
        this.scene.add
          .image(dec.x, dec.y, dec.atlasKey, dec.frame)
          .setOrigin(0.5, isWallSign ? 1.0 : 0.5)
          .setScale(dec.scale)
          .setDepth(isWallSign ? -26 : -45);
      }
    }

    // 7. Riscos Ambientais de Solo (Ground Hazards — Bueiros abertos e Crateras de cabeamento)
    for (const haz of this.groundHazards) {
      if (this.scene.textures.exists(haz.atlasKey)) {
        const px = haz.pivot?.x ?? 0.5;
        const py = haz.pivot?.y ?? 0.5;
        this.scene.add
          .image(haz.x, haz.groundY, haz.atlasKey, haz.frame)
          .setOrigin(px, py)
          .setScale(haz.scale)
          .setDepth(-42);
      }
    }

    // 8. Portões e Cancelas Dinâmicos (CLOSED | OPENING | OPEN | CLOSING)
    for (const gateSpec of this.mapData.layers.dynamicGates ?? []) {
      const initialState: DynamicGateState = gateSpec.initialOpen ? 'OPEN' : 'CLOSED';
      const frame = gateSpec.initialOpen ? gateSpec.openFrame : gateSpec.closedFrame;
      const depth = DepthSystem.computeDepthFromGroundY(gateSpec.groundY, 12);
      const sprite = this.scene.add
        .sprite(gateSpec.x, gateSpec.groundY, gateSpec.atlasKey, frame)
        .setOrigin(0.5, 1.0)
        .setScale(gateSpec.scale)
        .setDepth(depth);

      this.gates.set(gateSpec.id, {
        spec: gateSpec,
        state: initialState,
        isOpen: gateSpec.initialOpen,
        sprite
      });
    }

    // 9. Objetos Físicos e Interativos do Cenário (Hidrantes, Carros, Caixas, Bancos, Lixeiras, etc.)
    for (const propCfg of this.mapData.layers.props) {
      const propEntity = new StagePropEntity(this.scene, defaultPropsAtlasKey, propCfg);
      this.props.push(propEntity);
    }

    // 10. Camada de Foreground (OCCLUDER — oculta parcialmente os pés quando próximo à borda inferior)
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

  /**
   * Altera o estado do portão/cancela com transição sincronizada:
   * - CLOSED -> OPENING -> OPEN (a passagem física somente é liberada em OPEN!)
   * - OPEN -> CLOSING -> CLOSED (bloqueia imediatamente em CLOSING para impedir atravessamento indevido)
   */
  public setGateOpen(gateId: string, open: boolean, immediate = false): void {
    const gate = this.gates.get(gateId);
    if (!gate) return;

    if (gate.transitionTimer) {
      gate.transitionTimer.remove(false);
      gate.transitionTimer = undefined;
    }

    const frames = gate.spec.TransitionFrames ?? [];

    if (immediate || frames.length === 0) {
      gate.state = open ? 'OPEN' : 'CLOSED';
      gate.isOpen = open;
      gate.sprite.setFrame(open ? gate.spec.openFrame : gate.spec.closedFrame);
      if (this.debugVisible) this.redrawDebugOverlay();
      return;
    }

    if (open) {
      if (gate.state === 'OPEN') return;
      gate.state = 'OPENING';
      gate.isOpen = false; // Permanece bloqueado durante OPENING até completar abertura visual!
      gate.sprite.setFrame(frames[0]);
      if (this.debugVisible) this.redrawDebugOverlay();

      if (frames.length > 1) {
        this.scene.time.delayedCall(150, () => {
          if (gate.state === 'OPENING') {
            gate.sprite.setFrame(frames[1]);
          }
        });
      }

      gate.transitionTimer = this.scene.time.delayedCall(320, () => {
        gate.state = 'OPEN';
        gate.isOpen = true;
        gate.sprite.setFrame(gate.spec.openFrame);
        if (this.debugVisible) this.redrawDebugOverlay();
      });
    } else {
      if (gate.state === 'CLOSED') return;
      gate.state = 'CLOSING';
      gate.isOpen = false; // Bloqueia passagem já no início do fechamento!
      gate.sprite.setFrame(frames[frames.length - 1]);
      if (this.debugVisible) this.redrawDebugOverlay();

      gate.transitionTimer = this.scene.time.delayedCall(260, () => {
        gate.state = 'CLOSED';
        gate.isOpen = false;
        gate.sprite.setFrame(gate.spec.closedFrame);
        if (this.debugVisible) this.redrawDebugOverlay();
      });
    }
  }

  public getGateState(gateId: string): DynamicGateState {
    return this.gates.get(gateId)?.state ?? 'OPEN';
  }

  public isGateOpen(gateId: string): boolean {
    const gate = this.gates.get(gateId);
    return gate ? gate.state === 'OPEN' : true;
  }

  /**
   * Evita que uma entidade fique presa dentro da estrutura caso o portão feche sobre ela.
   */
  public ejectFromClosingGateIfOverlapping(
    gateId: string,
    entityX: number,
    entityY: number,
    footW: number,
    pushDirection: 1 | -1 = 1
  ): { x: number; y: number; ejected: boolean } {
    const gate = this.gates.get(gateId);
    if (!gate || gate.state === 'OPEN') {
      return { x: entityX, y: entityY, ejected: false };
    }
    const r = gate.spec.closedRect;
    const halfW = footW / 2;
    const eRect = new Phaser.Geom.Rectangle(entityX - halfW, entityY - 8, footW, 16);
    const gRect = new Phaser.Geom.Rectangle(r.x, r.y, r.w, r.h);
    if (Phaser.Geom.Intersects.RectangleToRectangle(eRect, gRect)) {
      const safeX = pushDirection === 1 ? r.x + r.w + halfW + 10 : r.x - halfW - 10;
      return { x: safeX, y: entityY, ejected: true };
    }
    return { x: entityX, y: entityY, ejected: false };
  }

  /**
   * Detecta se os pés da entidade entraram ou aterrissaram na abertura efetiva de um Ground Hazard (Seção 9).
   * - Permite ultrapassar o buraco mediante salto suficiente (jumpHeightZ > 12).
   * - Bueiro fechado e poça comum possuem causesFall = false (superfície caminhável).
   */
  public checkGroundHazardAt(
    centerX: number,
    groundY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number
  ): GroundHazardSpec | null {
    if (jumpHeightZ > 12) {
      return null;
    }

    // Core footprint dos pés (65% central) para exigir que o pé realmente pise dentro da abertura
    const coreW = Math.max(14, footW * 0.62);
    const coreH = Math.max(8, footH * 0.65);
    const footCoreRect = new Phaser.Geom.Rectangle(
      centerX - coreW / 2,
      groundY - coreH / 2,
      coreW,
      coreH
    );

    for (const haz of this.groundHazards) {
      if (!haz.causesFall) continue;
      const o = haz.openingRect;
      const openRect = new Phaser.Geom.Rectangle(o.x, o.y, o.w, o.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(footCoreRect, openRect)) {
        return haz;
      }
    }
    return null;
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
      const cat = col.category ?? col.type.toUpperCase();
      const lbl = this.scene.add
        .text(
          col.rect.x + 6,
          Math.max(54, col.rect.y + col.rect.h - 20),
          `[${cat}] ${col.label}`,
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
        .text(r.x - 10, r.y - 18, `[DYNAMIC_GATE:${gate.state}] ${gate.spec.id}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#f0abfc',
          backgroundColor: '#090d16ee',
          padding: { x: 3, y: 1 }
        })
        .setDepth(1701)
        .setVisible(false);
      this.debugLabels.push(lbl);
    }

    for (const haz of this.groundHazards) {
      const o = haz.openingRect;
      const lbl = this.scene.add
        .text(
          o.x + o.w / 2,
          o.y - 12,
          `[${haz.category}:${haz.kind}] ${haz.id} (${o.w}×${o.h})`,
          {
            fontFamily: 'monospace',
            fontSize: '10px',
            color: haz.causesFall ? '#fca5a5' : '#86efac',
            backgroundColor: '#090d16dd',
            padding: { x: 3, y: 1 }
          }
        )
        .setOrigin(0.5, 1)
        .setDepth(1701)
        .setVisible(false);
      this.debugLabels.push(lbl);
    }

    for (const prop of this.props) {
      const fp = prop.getFootprintRect();
      if (fp.width <= 0) continue;
      const lbl = this.scene.add
        .text(
          prop.x,
          fp.bottom + 3,
          `[${prop.category}] ${prop.config.id} (${fp.width}×${fp.height})`,
          {
            fontFamily: 'monospace',
            fontSize: '10px',
            color: '#fef08a',
            backgroundColor: '#090d16cc',
            padding: { x: 3, y: 1 }
          }
        )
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
    this.debugGraphics.fillStyle(0x22c55e, 0.1);
    for (const band of this.mapData.layers.walkableBands) {
      const bw = band.maxX - band.minX;
      const bh = band.maxY - band.minY;
      this.debugGraphics.fillRect(band.minX, band.minY, bw, bh);
      this.debugGraphics.strokeRect(band.minX, band.minY, bw, bh);
    }

    // 2. Colisores estáticos arquitetônicos e grades (Vermelho)
    this.debugGraphics.lineStyle(2, 0xef4444, 0.95);
    this.debugGraphics.fillStyle(0xef4444, 0.22);
    for (const col of this.mapData.layers.staticColliders) {
      this.debugGraphics.fillRect(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
      this.debugGraphics.strokeRect(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
    }

    // 3. Portões e Cancelas Dinâmicos (Estrutura fixa em Roxo + Parte Móvel em Magenta/Ciano)
    for (const gate of this.gates.values()) {
      for (const sc of gate.spec.structureColliders ?? []) {
        this.debugGraphics.lineStyle(2, 0xa855f7, 0.95);
        this.debugGraphics.fillStyle(0xa855f7, 0.28);
        this.debugGraphics.fillRect(sc.x, sc.y, sc.w, sc.h);
        this.debugGraphics.strokeRect(sc.x, sc.y, sc.w, sc.h);
      }

      const r = gate.spec.closedRect;
      const isPassable = gate.state === 'OPEN';
      const color = isPassable ? 0x22d3ee : gate.state === 'OPENING' || gate.state === 'CLOSING' ? 0xfacc15 : 0xd946ef;
      this.debugGraphics.lineStyle(2.5, color, 0.98);
      this.debugGraphics.fillStyle(color, isPassable ? 0.08 : 0.34);
      this.debugGraphics.fillRect(r.x, r.y, r.w, r.h);
      this.debugGraphics.strokeRect(r.x, r.y, r.w, r.h);
    }

    // 4. Riscos Ambientais de Solo — Bueiros Abertos e Crateras (Vermelho Vivo + Ponto Seguro em Ciano)
    for (const haz of this.groundHazards) {
      const o = haz.openingRect;
      const hColor = haz.causesFall ? 0xf43f5e : 0x38bdf8;
      this.debugGraphics.lineStyle(2.5, hColor, 1);
      this.debugGraphics.fillStyle(hColor, haz.causesFall ? 0.36 : 0.14);
      this.debugGraphics.fillRect(o.x, o.y, o.w, o.h);
      this.debugGraphics.strokeRect(o.x, o.y, o.w, o.h);

      if (haz.causesFall) {
        this.debugGraphics.lineStyle(2, 0x22d3ee, 0.95);
        this.debugGraphics.strokeCircle(haz.safeRespawn.x, haz.safeRespawn.y, 8);
      }
    }

    // 5. Footprints físicos dos objetos de cenário (Laranja)
    this.debugGraphics.lineStyle(2, 0xf97316, 0.95);
    this.debugGraphics.fillStyle(0xf97316, 0.28);
    for (const prop of this.props) {
      const fp = prop.getFootprintRect();
      if (fp.width <= 0 || fp.height <= 0) continue;
      this.debugGraphics.fillRect(fp.x, fp.y, fp.width, fp.height);
      this.debugGraphics.strokeRect(fp.x, fp.y, fp.width, fp.height);
    }
  }

  public getWalkableYRangeAtX(x: number): { minY: number; maxY: number } {
    const band = this.mapData.layers.walkableBands.find((b) => x >= b.minX && x <= b.maxX);
    if (band) {
      return { minY: band.minY, maxY: band.maxY };
    }
    return { minY: 476, maxY: 696 };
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

    // 1. Colisores arquitetônicos estáticos e grades altas
    for (const col of this.mapData.layers.staticColliders) {
      const reqHeight = col.physicalHeightZ ?? 72;
      if (!col.blocksJump && jumpHeightZ > reqHeight) continue;
      const cRect = new Phaser.Geom.Rectangle(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, cRect)) {
        return true;
      }
    }

    // 2. Portões e Cancelas Dinâmicos (Estrutura fixa SEMPRE bloqueia; parte móvel bloqueia até state === 'OPEN')
    for (const gate of this.gates.values()) {
      for (const sc of gate.spec.structureColliders ?? []) {
        if (!sc.blocksJump && jumpHeightZ > 80) continue;
        const scRect = new Phaser.Geom.Rectangle(sc.x, sc.y, sc.w, sc.h);
        if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, scRect)) {
          return true;
        }
      }

      if (gate.state === 'OPEN') continue;

      const r = gate.spec.closedRect;
      const gRect = new Phaser.Geom.Rectangle(r.x, r.y, r.w, r.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, gRect)) {
        return true;
      }

      if (gate.spec.progressionBarrierRect) {
        const pb = gate.spec.progressionBarrierRect;
        const pbRect = new Phaser.Geom.Rectangle(pb.x, pb.y, pb.w, pb.h);
        if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, pbRect)) {
          return true;
        }
      }
    }

    // 3. Colisores físicos da base (footprint) dos objetos reais do cenário
    for (const prop of this.props) {
      if (!prop.isSolidForHero(jumpHeightZ)) continue;
      const pRect = prop.getFootprintRect();
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, pRect)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Resolve movimentação 2.5D com Substeps Anti-Tunneling (Seção 11):
   * - Divide deslocamentos grandes (corrida, dash especial, knockback) em substeps de no máximo 6px.
   * - Impede atravessamento de cancelas fechadas, grades ou veículos em qualquer velocidade.
   */
  public resolveHeroMovement(
    oldX: number,
    oldY: number,
    desiredX: number,
    desiredY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number
  ): { x: number; y: number; collidedX: boolean; collidedY: boolean } {
    const totalDx = desiredX - oldX;
    const totalDy = desiredY - oldY;
    const totalDist = Math.hypot(totalDx, totalDy);
    const maxStepPx = 6;
    const steps = Math.max(1, Math.min(48, Math.ceil(totalDist / maxStepPx)));

    let curX = oldX;
    let curY = oldY;
    let collidedX = false;
    let collidedY = false;

    for (let s = 1; s <= steps; s++) {
      const stepTargetX = oldX + (totalDx * s) / steps;
      const stepTargetY = oldY + (totalDy * s) / steps;

      // Eixo X
      if (!this.isFootFootprintBlocked(stepTargetX, curY, footW, footH, jumpHeightZ)) {
        curX = stepTargetX;
      } else {
        collidedX = true;
        let lo = curX;
        let hi = stepTargetX;
        for (let i = 0; i < 5; i++) {
          const mid = (lo + hi) * 0.5;
          if (!this.isFootFootprintBlocked(mid, curY, footW, footH, jumpHeightZ)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        curX = lo;
      }

      // Eixo Y
      if (!this.isFootFootprintBlocked(curX, stepTargetY, footW, footH, jumpHeightZ)) {
        curY = stepTargetY;
      } else {
        collidedY = true;
        let lo = curY;
        let hi = stepTargetY;
        for (let i = 0; i < 5; i++) {
          const mid = (lo + hi) * 0.5;
          if (!this.isFootFootprintBlocked(curX, mid, footW, footH, jumpHeightZ)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        curY = lo;
      }
    }

    return { x: curX, y: curY, collidedX, collidedY };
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
      if (g.transitionTimer) g.transitionTimer.remove(false);
      g.sprite.destroy();
    }
    for (const l of this.debugLabels) {
      l.destroy();
    }
    this.debugGraphics.destroy();
  }
}
