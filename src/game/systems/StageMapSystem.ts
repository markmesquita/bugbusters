import Phaser from 'phaser';
import { JUMP_PHYSICS_CONFIG } from '../config/jumpConfig';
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
export type DynamicGateKind = 'BOOM_GATE' | 'SLIDING_GATE' | 'LEGACY_SPRITE';

export interface GatePartSpriteSpec {
  frame: string;
  x: number;
  groundY: number;
  scale: number;
  originX?: number;
  originY?: number;
  depthOffset?: number;
}

export interface DynamicGateSpec {
  id: string;
  label: string;
  kind?: DynamicGateKind;
  atlasKey: string;
  closedFrame: string;
  TransitionFrames?: string[];
  openFrame: string;
  x: number;
  groundY: number;
  scale: number;
  /** Partes estruturais fixas (pedestal, pilares norte/sul, batente) sempre visíveis e sólidas */
  fixedParts?: GatePartSpriteSpec[];
  /** Parte móvel única animada por rotação ou deslizamento sem troca de textura nem âncora */
  movingPart?: {
    frame: string;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    originX: number;
    originY: number;
    depthY: number;
    closedAngleDeg?: number;
    openAngleDeg?: number;
    closedScaleY?: number;
    openScaleY?: number;
  };
  /** Colisor físico da parte móvel (braço da cancela / folha do portão) */
  closedRect: { x: number; y: number; w: number; h: number };
  /** Colisores físicos fixos da estrutura/pilares/grades laterais (sempre ativos, inclusive em OPEN) */
  structureColliders?: Array<{ x: number; y: number; w: number; h: number; blocksJump: boolean }>;
  /** Bloqueio lógico de progressão horizontal na faixa caminhável */
  progressionBarrierRect?: { x: number; y: number; w: number; h: number };
  /** Área de interação/aproximação */
  interactionZoneRect?: { x: number; y: number; w: number; h: number };
  blocksJump?: boolean;
  initialOpen: boolean;
  /**
   * Porta institucional da Fase 2: 0 esconde a folha ao abrir e revela o vão da parede.
   * A colisão continua no `closedRect`. Não troca o sprite por uma folha mais estreita.
   */
  openAlpha?: number;
}

export interface VehiclePathSpec {
  id: string;
  label: string;
  laneY: number;
  minX: number;
  maxX: number;
  halfHeight: number;
  /** Onde o Luciano fica a pé. Não é a faixa do blindado. */
  sidewalkY: number;
}

export interface VehicleSweep {
  pathId: string;
  laneY: number;
  sidewalkY: number;
  startX: number;
  endX: number;
  reachX: number;
  reachY: number;
}

export interface DynamicGateInstance {
  spec: DynamicGateSpec;
  state: DynamicGateState;
  isOpen: boolean;
  sprite: Phaser.GameObjects.Sprite;
  fixedSprites: Phaser.GameObjects.Image[];
  shadowBar?: Phaser.GameObjects.Rectangle;
  debugLabel?: Phaser.GameObjects.Text;
  transitionTween?: Phaser.Tweens.Tween;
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
  openingRect: { x: number; y: number; w: number; h: number };
  causesFall: boolean;
  damageHp: number;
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

export interface FloorZoneTileSpec {
  id: string;
  textureKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  /** Repete o tile em vez de esticar a textura. A Fase 1 não define este campo. */
  repeat?: boolean;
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
      /** false = uma imagem só. Fundo sem emenda não pode repetir. */
      repeat?: boolean;
      alpha?: number;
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
    floorZones?: FloorZoneTileSpec[];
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
      depth?: number;
      scrollFactorX?: number;
      alpha?: number;
      glass?: {
        textureKey: string;
        x: number;
        y: number;
        w: number;
        h: number;
        scrollFactorX: number;
      };
    }>;
    walkableBands: WalkableBand[];
    /**
     * Faixa de veículos. Ausente = a fase não tem suporte de blindado.
     * `laneY` é o contato das rodas na rua, nunca a calçada (`sidewalkY`).
     */
    vehiclePaths?: VehiclePathSpec[];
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

  private readonly distantOpenings: Array<{
    tile: Phaser.GameObjects.TileSprite;
    scrollFactorX: number;
    biasX: number;
  }> = [];

  private readonly scene: Phaser.Scene;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly debugLabels: Phaser.GameObjects.Text[] = [];
  private debugVisible = false;
  private activeCameraLockMinX = 0;
  private activeCameraLockMaxX: number;

  public onPropDestroyed?: (prop: StagePropEntity) => void;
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
        0x19122b,
        1
      )
      .setDepth(-100);

    // 2. Camadas de Parallax Contínuas (Céu entardecer + Horizonte urbano arborizado)
    for (const par of this.mapData.layers.parallax ?? []) {
      if (!this.scene.textures.exists(par.textureKey)) continue;
      if (par.repeat === false) {
        const image = this.scene.add
          .image(par.x, par.y, par.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(par.scrollFactorX, 0)
          .setDepth(par.depth)
          .setAlpha(par.alpha ?? 1);
        const tex = this.scene.textures.get(par.textureKey).getSourceImage() as { width: number; height: number };
        const scale = par.height > 0 && tex.height > 0 ? par.height / tex.height : 1;
        image.setScale(scale);
      } else {
        this.scene.add
          .tileSprite(par.x, par.y, par.width, par.height, par.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(par.scrollFactorX, 1)
          .setDepth(par.depth);
      }
    }

    // 3. Piso Contextualizado por Zona (ou fallback único)
    const floorZones = this.mapData.layers.floorZones;
    if (floorZones && floorZones.length > 0) {
      for (const fz of floorZones) {
        if (this.scene.textures.exists(fz.textureKey)) {
          if (fz.repeat) {
            this.scene.add
              .tileSprite(fz.x, fz.y, fz.width, fz.height, fz.textureKey)
              .setOrigin(0, 0)
              .setDepth(fz.depth);
          } else {
            this.scene.add
              .image(fz.x, fz.y, fz.textureKey)
              .setOrigin(0, 0)
              .setDisplaySize(fz.width, fz.height)
              .setDepth(fz.depth);
          }
        }
      }
    } else {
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
    }

    // 4. Camadas de background adicionais
    for (const bg of this.mapData.layers.background) {
      if (this.scene.textures.exists(bg.textureKey)) {
        this.scene.add
          .image(bg.x, bg.y, bg.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(bg.scrollFactorX, 1)
          .setDepth(bg.depth);
      }
    }

    // 5. Módulos Arquitetônicos Limpos (Sede PRODEB única, Cafeteria, Muros contínuos, Doca, Guarita única)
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

    // 6. Decorações de solo e placas de muro/vagas
    for (const dec of this.mapData.layers.groundDecals ?? []) {
      if (this.scene.textures.exists(dec.atlasKey)) {
        const isWallSign = dec.y < 462;
        this.scene.add
          .image(dec.x, dec.y, dec.atlasKey, dec.frame)
          .setOrigin(0.5, isWallSign ? 1.0 : 0.5)
          .setScale(dec.scale)
          .setDepth(isWallSign ? -26 : -45);
      }
    }

    // 7. Riscos Ambientais de Solo (Ground Hazards)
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

    // 8. Portões e Cancelas Transversais Compostas (Pilares/Pedestais Fixos + Parte Móvel Única)
    for (const gateSpec of this.mapData.layers.dynamicGates ?? []) {
      const initialState: DynamicGateState = gateSpec.initialOpen ? 'OPEN' : 'CLOSED';
      const fixedSprites: Phaser.GameObjects.Image[] = [];

      for (const fp of gateSpec.fixedParts ?? []) {
        const img = this.scene.add
          .image(fp.x, fp.groundY, gateSpec.atlasKey, fp.frame)
          .setOrigin(fp.originX ?? 0.5, fp.originY ?? 1.0)
          .setScale(fp.scale)
          .setDepth(DepthSystem.computeDepthFromGroundY(fp.groundY, fp.depthOffset ?? 10));
        fixedSprites.push(img);
      }

      let movingSprite: Phaser.GameObjects.Sprite;
      let shadowBar: Phaser.GameObjects.Rectangle | undefined;

      if (gateSpec.movingPart) {
        const mp = gateSpec.movingPart;
        const depth = DepthSystem.computeDepthFromGroundY(mp.depthY, 11);
        movingSprite = this.scene.add
          .sprite(mp.x, mp.y, gateSpec.atlasKey, mp.frame)
          .setOrigin(mp.originX, mp.originY)
          .setScale(mp.scaleX, mp.scaleY)
          .setDepth(depth);

        if (gateSpec.kind === 'BOOM_GATE') {
          const closedAng = mp.closedAngleDeg ?? 84;
          const openAng = mp.openAngleDeg ?? -78;
          movingSprite.setAngle(gateSpec.initialOpen ? openAng : closedAng);
          shadowBar = this.scene.add
            .rectangle(
              gateSpec.closedRect.x + gateSpec.closedRect.w / 2,
              gateSpec.closedRect.y + gateSpec.closedRect.h / 2,
              12,
              gateSpec.closedRect.h,
              0x000000,
              gateSpec.initialOpen ? 0.04 : 0.28
            )
            .setDepth(-38);
        } else if (gateSpec.kind === 'SLIDING_GATE') {
          const cSy = mp.closedScaleY ?? 1.0;
          const oSy = mp.openScaleY ?? 0.02;
          movingSprite.setScale(mp.scaleX, gateSpec.initialOpen ? oSy : cSy);
          movingSprite.setAlpha(gateSpec.initialOpen ? 0.0 : 1.0);
        }
      } else {
        const frame =
          gateSpec.initialOpen && gateSpec.openAlpha !== 0 ? gateSpec.openFrame : gateSpec.closedFrame;
        const depth = DepthSystem.computeDepthFromGroundY(gateSpec.groundY, 12);
        movingSprite = this.scene.add
          .sprite(gateSpec.x, gateSpec.groundY, gateSpec.atlasKey, frame)
          .setOrigin(0.5, 1.0)
          .setScale(gateSpec.scale)
          .setDepth(depth);
        if (gateSpec.initialOpen && gateSpec.openAlpha === 0) movingSprite.setAlpha(0);
      }

      this.gates.set(gateSpec.id, {
        spec: gateSpec,
        state: initialState,
        isOpen: gateSpec.initialOpen,
        sprite: movingSprite,
        fixedSprites,
        shadowBar
      });
    }

    // 9. Objetos Físicos e Interativos
    for (const propCfg of this.mapData.layers.props) {
      const propEntity = new StagePropEntity(this.scene, defaultPropsAtlasKey, propCfg);
      this.props.push(propEntity);
    }

    // 10. Camada de Foreground (OCCLUDER contínuo inferior)
    for (const fg of this.mapData.layers.foreground ?? []) {
      if (!this.scene.textures.exists(fg.atlasKey)) continue;
      const depth = fg.depth ?? 950;
      const frame = this.scene.textures.getFrame(fg.atlasKey, fg.frame);
      if (fg.glass && this.scene.textures.exists(fg.glass.textureKey) && frame) {
        const scale = fg.scale;
        const glass = fg.glass;
        const left = fg.x - (frame.width * scale) / 2 + glass.x * scale;
        const top = fg.y - frame.height * scale + glass.y * scale;
        const tile = this.scene.add
          .tileSprite(left, top, Math.max(4, glass.w * scale), Math.max(4, glass.h * scale), glass.textureKey)
          .setOrigin(0, 0)
          .setScrollFactor(fg.scrollFactorX ?? 1, 1)
          .setDepth(depth - 1);
        tile.tilePositionY = 80;
        this.distantOpenings.push({ tile, scrollFactorX: glass.scrollFactorX, biasX: fg.x * 0.35 });
      }
      this.scene.add
        .image(fg.x, fg.y, fg.atlasKey, fg.frame)
        .setOrigin(0.5, 1.0)
        .setScale(fg.scale)
        .setAlpha(fg.alpha ?? 1)
        .setScrollFactor(fg.scrollFactorX ?? 1, 1)
        .setDepth(depth);
    }
  }

  /** Desloca o horizonte dentro das janelas. O caixilho permanece no scroll do mapa. */
  public syncDistantOpenings(scrollX: number): void {
    for (const opening of this.distantOpenings) {
      const drift = 1 - opening.scrollFactorX;
      opening.tile.tilePositionX = scrollX * drift + opening.biasX;
    }
  }

  /**
   * Altera o estado do portão/cancela com transição contínua do MESMO elemento móvel
   * (sem substituir a imagem por outro sprite com dimensões ou âncoras diferentes):
   * - CLOSED -> OPENING -> OPEN (bloqueado durante todo OPENING até completar abertura visual)
   * - OPEN -> CLOSING -> CLOSED (bloqueado imediatamente em CLOSING)
   */
  public setGateOpen(gateId: string, open: boolean, immediate = false): void {
    const gate = this.gates.get(gateId);
    if (!gate) return;

    if (gate.transitionTimer) {
      gate.transitionTimer.remove(false);
      gate.transitionTimer = undefined;
    }
    if (gate.transitionTween) {
      gate.transitionTween.stop();
      gate.transitionTween = undefined;
    }

    const updateDebugLabel = () => {
      if (gate.debugLabel) {
        gate.debugLabel.setText(`[DYNAMIC_GATE:${gate.state}] ${gate.spec.id}`);
      }
      if (this.debugVisible) this.redrawDebugOverlay();
    };

    const mp = gate.spec.movingPart;
    if (mp) {
      if (gate.spec.kind === 'BOOM_GATE') {
        const closedAng = mp.closedAngleDeg ?? 84;
        const openAng = mp.openAngleDeg ?? -78;
        const targetAng = open ? openAng : closedAng;

        if (immediate) {
          gate.state = open ? 'OPEN' : 'CLOSED';
          gate.isOpen = open;
          gate.sprite.setAngle(targetAng);
          gate.shadowBar?.setAlpha(open ? 0.04 : 0.28);
          updateDebugLabel();
          return;
        }

        if ((open && gate.state === 'OPEN') || (!open && gate.state === 'CLOSED')) return;

        gate.state = open ? 'OPENING' : 'CLOSING';
        gate.isOpen = false;
        updateDebugLabel();

        gate.transitionTween = this.scene.tweens.add({
          targets: gate.sprite,
          angle: targetAng,
          duration: open ? 360 : 280,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            gate.state = open ? 'OPEN' : 'CLOSED';
            gate.isOpen = open;
            gate.shadowBar?.setAlpha(open ? 0.04 : 0.28);
            updateDebugLabel();
          }
        });
        return;
      }

      if (gate.spec.kind === 'SLIDING_GATE') {
        const cSy = mp.closedScaleY ?? 1.0;
        const oSy = mp.openScaleY ?? 0.02;
        const targetSy = open ? oSy : cSy;

        if (immediate) {
          gate.state = open ? 'OPEN' : 'CLOSED';
          gate.isOpen = open;
          gate.sprite.setScale(mp.scaleX, targetSy);
          gate.sprite.setAlpha(open ? 0.0 : 1.0);
          updateDebugLabel();
          return;
        }

        if ((open && gate.state === 'OPEN') || (!open && gate.state === 'CLOSED')) return;

        gate.state = open ? 'OPENING' : 'CLOSING';
        gate.isOpen = false;
        gate.sprite.setAlpha(1.0);
        updateDebugLabel();

        gate.transitionTween = this.scene.tweens.add({
          targets: gate.sprite,
          scaleY: targetSy,
          duration: open ? 360 : 280,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            gate.state = open ? 'OPEN' : 'CLOSED';
            gate.isOpen = open;
            gate.sprite.setAlpha(open ? 0.0 : 1.0);
            updateDebugLabel();
          }
        });
        return;
      }
    }

    // Porta da Fase 2: a mesma folha some e o vão da parede fica visível. A colisão não muda.
    if (gate.spec.openAlpha === 0) {
      if (immediate) {
        gate.state = open ? 'OPEN' : 'CLOSED';
        gate.isOpen = open;
        gate.sprite.setFrame(gate.spec.closedFrame);
        gate.sprite.setAlpha(open ? 0 : 1);
        updateDebugLabel();
        return;
      }
      if ((open && gate.state === 'OPEN') || (!open && gate.state === 'CLOSED')) return;
      gate.state = open ? 'OPENING' : 'CLOSING';
      gate.isOpen = false;
      gate.sprite.setFrame(gate.spec.closedFrame);
      updateDebugLabel();
      gate.transitionTween = this.scene.tweens.add({
        targets: gate.sprite,
        alpha: open ? 0 : 1,
        duration: open ? 320 : 260,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          gate.state = open ? 'OPEN' : 'CLOSED';
          gate.isOpen = open;
          gate.sprite.setAlpha(open ? 0 : 1);
          updateDebugLabel();
        }
      });
      return;
    }

    // Fallback legado
    const frames = gate.spec.TransitionFrames ?? [];
    if (immediate || frames.length === 0) {
      gate.state = open ? 'OPEN' : 'CLOSED';
      gate.isOpen = open;
      gate.sprite.setFrame(open ? gate.spec.openFrame : gate.spec.closedFrame);
      updateDebugLabel();
      return;
    }

    if (open) {
      if (gate.state === 'OPEN') return;
      gate.state = 'OPENING';
      gate.isOpen = false;
      gate.sprite.setFrame(frames[0]);
      updateDebugLabel();
      gate.transitionTimer = this.scene.time.delayedCall(320, () => {
        gate.state = 'OPEN';
        gate.isOpen = true;
        gate.sprite.setFrame(gate.spec.openFrame);
        updateDebugLabel();
      });
    } else {
      if (gate.state === 'CLOSED') return;
      gate.state = 'CLOSING';
      gate.isOpen = false;
      gate.sprite.setFrame(frames[frames.length - 1]);
      updateDebugLabel();
      gate.transitionTimer = this.scene.time.delayedCall(260, () => {
        gate.state = 'CLOSED';
        gate.isOpen = false;
        gate.sprite.setFrame(gate.spec.closedFrame);
        updateDebugLabel();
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
      const safeX = pushDirection === 1 ? r.x + r.w + halfW + 12 : r.x - halfW - 12;
      return { x: safeX, y: entityY, ejected: true };
    }
    return { x: entityX, y: entityY, ejected: false };
  }

  public checkGroundHazardAt(
    centerX: number,
    groundY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number
  ): GroundHazardSpec | null {
    if (jumpHeightZ > JUMP_PHYSICS_CONFIG.hazardClearanceZ) {
      return null;
    }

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
      gate.debugLabel = lbl;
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
      const color = isPassable
        ? 0x22d3ee
        : gate.state === 'OPENING' || gate.state === 'CLOSING'
        ? 0xfacc15
        : 0xd946ef;
      this.debugGraphics.lineStyle(2.5, color, 0.98);
      this.debugGraphics.fillStyle(color, isPassable ? 0.08 : 0.34);
      this.debugGraphics.fillRect(r.x, r.y, r.w, r.h);
      this.debugGraphics.strokeRect(r.x, r.y, r.w, r.h);
    }

    // 4. Riscos Ambientais de Solo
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
    return { minY: 472, maxY: 690 };
  }

  /** Lado em que o centro está fora da arena ativa: -1 (esquerda), +1 (direita) ou 0 (dentro). */
  public arenaOutsideSide(centerX: number, halfW: number): -1 | 0 | 1 {
    if (centerX - halfW < Math.max(16, this.activeCameraLockMinX + 12)) return -1;
    if (
      centerX + halfW >
      Math.min(this.mapData.dimensions.authoredWorldWidth - 16, this.activeCameraLockMaxX - 12)
    ) {
      return 1;
    }
    return 0;
  }

  private isOutsideArenaBounds(centerX: number, halfW: number): boolean {
    return this.arenaOutsideSide(centerX, halfW) !== 0;
  }

  public isFootFootprintBlocked(
    centerX: number,
    groundY: number,
    footW: number,
    footH: number,
    jumpHeightZ: number,
    ignoreArenaBounds = false
  ): boolean {
    const halfW = footW / 2;
    const halfH = footH / 2;

    if (!ignoreArenaBounds && this.isOutsideArenaBounds(centerX, halfW)) {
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

    // 1. Colisores estáticos e grades
    for (const col of this.mapData.layers.staticColliders) {
      const reqHeight = col.physicalHeightZ ?? 72;
      if (!col.blocksJump && jumpHeightZ > reqHeight) continue;
      const cRect = new Phaser.Geom.Rectangle(col.rect.x, col.rect.y, col.rect.w, col.rect.h);
      if (Phaser.Geom.Intersects.RectangleToRectangle(heroFootRect, cRect)) {
        return true;
      }
    }

    // 2. Portões e Cancelas Dinâmicos (Estrutura fixa SEMPRE bloqueia; parte móvel bloqueia até OPEN)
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

    // 3. Footprints dos objetos de cenário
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

      // R03-C4: se o herói já estiver FORA da arena ativa (qualquer causa), o movimento de volta para dentro
      // nunca é bloqueado pelo limite de arena (os demais colisores continuam valendo).
      const outsideSide = this.arenaOutsideSide(curX, footW / 2);
      const ignoreArenaX =
        (outsideSide === -1 && stepTargetX > curX) || (outsideSide === 1 && stepTargetX < curX);

      if (!this.isFootFootprintBlocked(stepTargetX, curY, footW, footH, jumpHeightZ, ignoreArenaX)) {
        curX = stepTargetX;
      } else {
        collidedX = true;
        let lo = curX;
        let hi = stepTargetX;
        for (let i = 0; i < 5; i++) {
          const mid = (lo + hi) * 0.5;
          if (!this.isFootFootprintBlocked(mid, curY, footW, footH, jumpHeightZ, ignoreArenaX)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        curX = lo;
      }

      const outsideNow = this.arenaOutsideSide(curX, footW / 2) !== 0;
      if (!this.isFootFootprintBlocked(curX, stepTargetY, footW, footH, jumpHeightZ, outsideNow)) {
        curY = stepTargetY;
      } else {
        collidedY = true;
        let lo = curY;
        let hi = stepTargetY;
        for (let i = 0; i < 5; i++) {
          const mid = (lo + hi) * 0.5;
          if (!this.isFootFootprintBlocked(curX, mid, footW, footH, jumpHeightZ, outsideNow)) {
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

  /**
   * Notifica um golpe ativo do herói. Props DESTRUCTIBLE em contato (qualquer lado) recebem dano;
   * props não destrutíveis (SOLID / LOW_OBSTACLE / HIGH_OBSTACLE / DECORATION) ignoram o golpe.
   */
  public notifyAttackAt(
    attackRect: Phaser.Geom.Rectangle,
    swingId?: number,
    hit?: { units?: number; sourceX?: number; isSpecial?: boolean }
  ): void {
    for (const prop of this.props) {
      if (!prop.isDestructible) continue;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(attackRect, prop.getHitTestRect())) continue;
      const res = prop.applyHit({
        units: hit?.units ?? 1,
        swingId,
        sourceX: hit?.sourceX,
        isSpecial: hit?.isSpecial
      });
      if (res.accepted && res.destroyed && this.onPropDestroyed) {
        this.onPropDestroyed(prop);
      }
      if (res.drop && this.onPropDroppedItem) {
        this.onPropDroppedItem(res.drop, prop.x, prop.groundY + 10);
      }
    }
    if (this.debugVisible) {
      this.redrawDebugOverlay();
    }
  }

  /** Telemetria de props destrutíveis (usada pelos testes de regressão e pelo painel de debug). */
  public getDestructibleStates(): Array<{
    id: string;
    state: string;
    hp: number;
    maxHp: number;
    broken: boolean;
    solid: boolean;
    frame: string;
    x: number;
    groundY: number;
  }> {
    return this.props
      .filter((p) => p.config.destructible)
      .map((p) => ({
        id: p.config.id,
        state: p.damageState,
        hp: p.hp,
        maxHp: p.maxHp,
        broken: p.isBroken,
        solid: p.isSolidForHero(0),
        frame: p.sprite.frame.name,
        x: p.x,
        groundY: p.groundY
      }));
  }

  public getPrimaryVehiclePath(): VehiclePathSpec | null {
    return this.mapData.layers.vehiclePaths?.[0] ?? null;
  }

  /**
   * Trecho livre da faixa de veículos que cruza a janela da câmera.
   * Portões que não estão abertos e obstáculos altos interrompem o percurso.
   * Sem faixa no mapa, o blindado não entra.
   */
  public resolveVehicleSweep(scrollX: number, viewportW: number): VehicleSweep | null {
    const path = this.getPrimaryVehiclePath();
    if (!path || path.maxX - path.minX < 240) return null;
    const top = path.laneY - path.halfHeight;
    const bottom = path.laneY + path.halfHeight;
    const blocks: Array<[number, number]> = [];

    const overlapsLane = (y: number, h: number, x: number, w: number): boolean => {
      const y1 = y + h;
      const x1 = x + w;
      return y1 >= top && y <= bottom && x1 >= path.minX && x <= path.maxX;
    };

    for (const prop of this.props) {
      if (prop.isBroken) continue;
      if (prop.category !== 'HIGH_OBSTACLE' && prop.category !== 'SOLID') continue;
      const r = prop.getFootprintRect();
      if (!overlapsLane(r.y, r.height, r.x, r.width)) continue;
      blocks.push([r.x, r.right]);
    }
    for (const col of this.mapData.layers.staticColliders) {
      const r = col.rect;
      if (!overlapsLane(r.y, r.h, r.x, r.w)) continue;
      blocks.push([r.x, r.x + r.w]);
    }
    for (const gate of this.gates.values()) {
      if (gate.state === 'OPEN') continue;
      const r = gate.spec.closedRect;
      if (!overlapsLane(r.y, r.h, r.x, r.w)) continue;
      blocks.push([r.x, r.x + r.w]);
    }

    let gaps: Array<[number, number]> = [[path.minX, path.maxX]];
    for (const [b0, b1] of blocks) {
      const next: Array<[number, number]> = [];
      for (const [a0, a1] of gaps) {
        if (b1 <= a0 || b0 >= a1) {
          next.push([a0, a1]);
          continue;
        }
        if (b0 > a0) next.push([a0, Math.min(b0, a1)]);
        if (b1 < a1) next.push([Math.max(b1, a0), a1]);
      }
      gaps = next;
    }
    gaps = gaps.filter(([a, b]) => b - a >= 280);

    const view0 = scrollX;
    const view1 = scrollX + viewportW;
    let best: [number, number] | null = null;
    let bestOverlap = 0;
    for (const gap of gaps) {
      const overlap = Math.min(gap[1], view1) - Math.max(gap[0], view0);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = gap;
      }
    }
    if (!best || bestOverlap < 80) return null;

    const startX = Math.max(best[0], view0 - 220);
    const endX = Math.min(best[1], view1 + 420);
    if (endX - startX < 240) return null;
    return {
      pathId: path.id,
      laneY: path.laneY,
      sidewalkY: path.sidewalkY,
      startX,
      endX,
      reachX: 170,
      reachY: path.halfHeight + 10
    };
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
      if (g.transitionTween) g.transitionTween.stop();
      g.sprite.destroy();
      g.fixedSprites.forEach((fs) => fs.destroy());
      g.shadowBar?.destroy();
    }
    for (const l of this.debugLabels) {
      l.destroy();
    }
    this.debugGraphics.destroy();
  }
}
