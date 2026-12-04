import Phaser from 'phaser';
import { DepthSystem } from '../DepthSystem';
import {
  computeDialogueDurationMs,
  DIALOGUE_TIMING,
  segmentDialogueText
} from '../../config/dialogueTimingConfig';
import { NpcDialogueBubble } from './NpcDialogueBubble';

/**
 * R03-C4 — Ciclo de vida reutilizável de NPCs de evento (todas as fases).
 *
 *  ENTERING   → NPC entra caminhando (fora da janela → posição de apresentação). Tempo NÃO conta como leitura/permanência.
 *  APPROACHING→ chegou; vira para o herói (curta pausa).
 *  PRESENTING → 1ª fala. Aqui começa a contagem de permanência mínima (`minStayMs`) e a linha do tempo das mecânicas.
 *  ACTIVE     → demais falas / ação de suporte ou interferência / espera de permanência.
 *  FAREWELL   → aceno/despedida (sem sumiço abrupto).
 *  LEAVING    → sai caminhando para fora da janela.
 *  COMPLETED  → removido; `onCompleted` disparado UMA vez.
 *
 * Todo o tempo é avançado por `update(dtMs)` chamado pela cena SOMENTE quando o jogo não está em pausa
 * (pausa/resume/restart ficam corretos, ao contrário de timers de relógio de cena).
 * As falas entram numa fila: uma mensagem nunca remove a anterior antes da duração calculada.
 * As mecânicas (cues) têm linha do tempo própria, independente da duração narrativa.
 */
export type NpcLifecycleState =
  | 'ENTERING'
  | 'APPROACHING'
  | 'PRESENTING'
  | 'ACTIVE'
  | 'FAREWELL'
  | 'LEAVING'
  | 'COMPLETED';

export interface NpcLine {
  id: string;
  text: string;
  /** `existing` = fala já presente no jogo/GDD; `suggested` = proposta aguardando aprovação do PO. */
  origin: 'existing' | 'suggested';
  /** Animação oficial tocada quando a fala começa (opcional). */
  anim?: string;
}

export interface NpcCue {
  id: string;
  /** Milissegundos após o início de PRESENTING. */
  atMs: number;
  /** Animação oficial tocada no instante do cue (opcional). */
  anim?: string;
  run?: (api: NpcCueApi) => void;
}

export interface NpcCueApi {
  x: number;
  groundY: number;
  clockMs: number;
  scrollX: number;
  heroX: number;
  /** Direção em que o NPC está olhando (-1 esquerda / +1 direita). */
  facing: -1 | 1;
}

export interface NpcEventSpec {
  id: string;
  displayName: string;
  atlasKey: string;
  animPrefix: string;
  idleFrame: string;
  renderScale: number;
  headHeightPx: number;
  accentColor: number;
  designStandX: number;
  groundY: number;
  entrySide: 'left' | 'right' | 'auto';
  entryAnim: string;
  walkSpeedPxPerSec: number;
  presentAnim: string;
  activeAnim: string;
  farewellAnim: string;
  minStayMs: number;
  postLastLineMs: number;
  farewellMs: number;
  lines: NpcLine[];
  cues: NpcCue[];
  /**
   * Sinal de gameplay satisfeito (combate/mecânica daquele NPC).
   * Dispensa permanência, fila restante e os 5 s finais. Não cancela cues ainda não disparados.
   * A fala em exibição continua até o fim do balão atual. A câmera não espera este NPC.
   */
  exitEarlyWhen?: () => boolean;
  onStateChange?: (state: NpcLifecycleState) => void;
  onCompleted?: () => void;
}

export interface NpcEventContext {
  scrollX: number;
  heroX: number;
  viewportW: number;
  arenaMinX: number;
  arenaMaxX: number;
  walkRange: (x: number) => { minY: number; maxY: number };
  /** X de outros NPCs em cena (para não sobrepor). */
  otherNpcXs: number[];
  /**
   * Limite da zona de evento. A arena de chefão fica além deste X.
   * O NPC não atravessa a linha e se retira para o lado de onde veio.
   */
  eventHorizonX?: number;
}

export interface NpcLogEntry {
  tMs: number;
  npc: string;
  event: string;
  detail?: string;
}

const OFFSCREEN_MARGIN_PX = 130;
const STAND_MARGIN_LEFT = 330;
const STAND_MARGIN_RIGHT = 250;
const MIN_HERO_DISTANCE_PX = 190;
const ENTER_WATCHDOG_MS = 9000;
const APPROACH_PAUSE_MS = 450;

interface PlannedLine {
  line: NpcLine;
  text: string;
  durationMs: number;
}

export class NpcEventController {
  public state: NpcLifecycleState = 'ENTERING';
  public readonly spec: NpcEventSpec;
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly bubble: NpcDialogueBubble;
  private readonly plan: PlannedLine[] = [];
  private readonly firedCues = new Set<string>();
  private readonly logSink: (e: NpcLogEntry) => void;

  private x: number;
  private y: number;
  private standX: number;
  private entrySide: -1 | 1;
  private facing: -1 | 1 = -1;
  private clockMs = 0;
  private stateMs = 0;
  private presentingMs = -1;
  private lineIdx = -1;
  private lineMs = 0;
  private gapMs = 0;
  private linesDoneAtPresentingMs = -1;
  private earlyExit = false;
  /** O jogador já pode seguir. A despedida começa assim que as mecânicas (cues) tiverem disparado. */
  private gameplayReleased = false;
  /** -1 sai para a esquerda, longe da arena. Nunca empurra o NPC para o chefão. */
  private exitDir: -1 | 1 = -1;
  private done = false;
  private currentAnimKey = '';
  public readonly displayedLines: Array<{ id: string; text: string; startedAtMs: number; durationMs: number }> = [];

  constructor(
    scene: Phaser.Scene,
    spec: NpcEventSpec,
    ctx: NpcEventContext,
    logSink: (e: NpcLogEntry) => void
  ) {
    this.scene = scene;
    this.spec = spec;
    this.logSink = logSink;

    // Plano de falas: segmenta mensagens longas preservando o conteúdo e calcula a duração de cada uma.
    for (const line of spec.lines) {
      for (const [i, seg] of segmentDialogueText(line.text).entries()) {
        this.plan.push({
          line: { ...line, id: i === 0 ? line.id : `${line.id}#${i + 1}` },
          text: seg,
          durationMs: computeDialogueDurationMs(seg)
        });
      }
    }

    // Posição de apresentação e lado de entrada (compatíveis com janela visível e área caminhável)
    this.y = this.clampLaneY(spec.groundY, spec.designStandX, ctx);
    this.standX = this.computeStandX(ctx);
    if (ctx.eventHorizonX !== undefined) this.standX = Math.min(this.standX, ctx.eventHorizonX - 72);
    this.entrySide = this.chooseEntrySide(ctx);
    this.x =
      this.entrySide === 1
        ? ctx.scrollX + ctx.viewportW + OFFSCREEN_MARGIN_PX
        : ctx.scrollX - OFFSCREEN_MARGIN_PX;
    if (ctx.eventHorizonX !== undefined) this.x = Math.min(this.x, ctx.eventHorizonX - 72);
    this.facing = this.entrySide === 1 ? -1 : 1;

    const depth = DepthSystem.computeDepthFromGroundY(this.y, 10);
    this.container = scene.add.container(this.x, this.y).setDepth(depth);
    this.shadow = scene.add.ellipse(0, 4, 48, 14, 0x000000, 0.35);
    this.sprite = scene.add
      .sprite(0, 0, spec.atlasKey, spec.idleFrame)
      .setOrigin(0.5, 1)
      .setScale(spec.renderScale);
    this.container.add([this.shadow, this.sprite]);
    this.bubble = new NpcDialogueBubble(scene, spec.accentColor);

    this.log('state', 'ENTERING');
    this.applyFacing();
    this.playAnim(spec.entryAnim);
    spec.onStateChange?.('ENTERING');
  }

  // ---------------------------------------------------------------------------------------------
  // Utilidades de posicionamento
  // ---------------------------------------------------------------------------------------------

  private clampLaneY(y: number, x: number, ctx: NpcEventContext): number {
    const band = ctx.walkRange(x);
    return Phaser.Math.Clamp(y, band.minY + 10, band.maxY - 10);
  }

  private computeStandX(ctx: NpcEventContext): number {
    const lo = Math.max(ctx.scrollX + STAND_MARGIN_LEFT, ctx.arenaMinX + 80);
    const hi = Math.min(ctx.scrollX + ctx.viewportW - STAND_MARGIN_RIGHT, ctx.arenaMaxX - 80);
    let x = Phaser.Math.Clamp(this.spec.designStandX, lo, Math.max(lo, hi));
    // Afasta do herói e de outros NPCs
    const avoid = [ctx.heroX, ...ctx.otherNpcXs];
    for (let guard = 0; guard < 4; guard++) {
      const near = avoid.find((a) => Math.abs(a - x) < MIN_HERO_DISTANCE_PX);
      if (near === undefined) break;
      const away = x >= near ? near + MIN_HERO_DISTANCE_PX : near - MIN_HERO_DISTANCE_PX;
      const candidate = Phaser.Math.Clamp(away, lo, Math.max(lo, hi));
      x = Math.abs(candidate - near) >= Math.abs(x - near) ? candidate : x;
      if (Math.abs(candidate - near) < MIN_HERO_DISTANCE_PX) {
        // sem espaço desse lado: tenta o outro lado do herói
        const other = x >= near ? near - MIN_HERO_DISTANCE_PX : near + MIN_HERO_DISTANCE_PX;
        x = Phaser.Math.Clamp(other, lo, Math.max(lo, hi));
      }
    }
    return Math.round(x);
  }

  private chooseEntrySide(ctx: NpcEventContext): -1 | 1 {
    if (this.spec.entrySide === 'right') return 1;
    if (this.spec.entrySide === 'left') return -1;
    // auto: entra pelo lado da janela em que o NPC vai ficar (não atravessa o herói)
    const mid = ctx.scrollX + ctx.viewportW / 2;
    return this.standX >= mid ? 1 : -1;
  }

  private applyFacing(): void {
    this.sprite.setFlipX(this.facing === -1);
  }

  private playAnim(name: string): void {
    const key = `${this.spec.animPrefix}:${name}`;
    if (this.currentAnimKey === key) return;
    if (!this.scene.anims.exists(key)) return;
    this.currentAnimKey = key;
    this.sprite.play(key);
    const def = this.scene.anims.get(key);
    if (def && def.repeat === 0) {
      this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        if (this.currentAnimKey !== key || this.done) return;
        this.currentAnimKey = '';
        this.playAnim(this.spec.activeAnim);
      });
    }
  }

  private setState(next: NpcLifecycleState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateMs = 0;
    this.log('state', next);
    this.spec.onStateChange?.(next);
  }

  private log(event: string, detail?: string): void {
    this.logSink({ tMs: Math.round(this.clockMs), npc: this.spec.id, event, detail });
  }

  // ---------------------------------------------------------------------------------------------
  // Atualização
  // ---------------------------------------------------------------------------------------------

  public requestEarlyExit(): void {
    this.earlyExit = true;
    this.gameplayReleased = true;
  }

  /** Libera câmera e progressão: o NPC se despede e sai sem cumprir o restante da permanência narrativa. */
  public releaseGameplayHold(): void {
    this.gameplayReleased = true;
  }

  public update(dtMs: number, ctx: NpcEventContext): void {
    if (this.done) return;
    this.clockMs += dtMs;
    this.stateMs += dtMs;
    if (this.presentingMs >= 0) this.presentingMs += dtMs;

    // A posição de fala fica na zona do evento. A câmera não arrasta o NPC até a arena.
    this.enforceHorizon(ctx);
    if (this.heroReachedHorizon(ctx) && this.state !== 'FAREWELL' && this.state !== 'LEAVING' && this.state !== 'COMPLETED') {
      this.withdraw(ctx);
    }

    switch (this.state) {
      case 'ENTERING':
        this.updateEntering(dtMs);
        break;
      case 'APPROACHING':
        this.faceHero(ctx);
        if (this.stateMs >= APPROACH_PAUSE_MS) this.beginPresenting();
        break;
      case 'PRESENTING':
      case 'ACTIVE':
        this.faceHero(ctx);
        this.updateDialogue(dtMs, ctx);
        this.updateCues(ctx);
        this.updateStayCondition(ctx);
        break;
      case 'FAREWELL':
        this.updateDialogue(dtMs, ctx);
        this.updateCues(ctx);
        if (this.stateMs >= this.spec.farewellMs || this.slippingOff(ctx)) this.beginLeaving();
        break;
      case 'LEAVING':
        this.updateLeaving(dtMs, ctx);
        break;
      default:
        break;
    }

    this.updateTransform();
  }

  private updateEntering(dtMs: number): void {
    const dir: -1 | 1 = this.standX >= this.x ? 1 : -1;
    const step = (this.spec.walkSpeedPxPerSec * dtMs) / 1000;
    this.facing = dir;
    this.applyFacing();
    if (Math.abs(this.standX - this.x) <= step || this.stateMs >= ENTER_WATCHDOG_MS) {
      this.x = this.standX;
      this.playAnim('idle');
      this.setState('APPROACHING');
    } else {
      this.x += dir * step;
    }
  }

  private faceHero(ctx: NpcEventContext): void {
    const f: -1 | 1 = ctx.heroX < this.x ? -1 : 1;
    if (f !== this.facing) {
      this.facing = f;
      this.applyFacing();
    }
  }

  private beginPresenting(): void {
    this.presentingMs = 0;
    this.setState('PRESENTING');
    this.playAnim(this.spec.presentAnim);
    this.startLine(0);
  }

  private startLine(idx: number): void {
    const p = this.plan[idx];
    if (!p) return;
    this.lineIdx = idx;
    this.lineMs = 0;
    this.bubble.show(p.text);
    this.displayedLines.push({
      id: p.line.id,
      text: p.text,
      startedAtMs: Math.round(this.presentingMs),
      durationMs: p.durationMs
    });
    if (p.line.anim) this.playAnim(p.line.anim);
    this.log('line', `${p.line.id} (${p.durationMs}ms)`);
    if (idx >= 1 && this.state === 'PRESENTING') this.setState('ACTIVE');
  }

  private updateDialogue(dtMs: number, ctx: NpcEventContext): void {
    const head = this.headPosition();
    this.bubble.update(dtMs, head.x, head.y, ctx.scrollX);

    if (this.lineIdx < 0 || this.plan.length === 0) {
      if (this.linesDoneAtPresentingMs < 0) this.linesDoneAtPresentingMs = this.presentingMs;
      return;
    }

    if (this.bubble.isShowing) {
      this.lineMs += dtMs;
      const dur = this.plan[this.lineIdx].durationMs;
      if (this.lineMs >= dur) {
        this.bubble.hide();
        this.gapMs = 0;
        if (this.lineIdx >= this.plan.length - 1) {
          this.linesDoneAtPresentingMs = this.presentingMs;
          this.log('lines_done');
          if (this.state === 'PRESENTING') this.setState('ACTIVE');
        }
      }
    } else if (this.lineIdx < this.plan.length - 1) {
      this.gapMs += dtMs;
      if (this.gapMs >= DIALOGUE_TIMING.gapBetweenMessagesMs) {
        this.startLine(this.lineIdx + 1);
      }
    }
  }

  private updateCues(ctx: NpcEventContext): void {
    if (this.presentingMs < 0) return;
    for (const cue of this.spec.cues) {
      if (this.firedCues.has(cue.id) || this.presentingMs < cue.atMs) continue;
      this.fireCue(cue, ctx);
    }
  }

  private fireCue(cue: NpcCue, ctx: NpcEventContext): void {
    this.firedCues.add(cue.id);
    if (cue.anim) this.playAnim(cue.anim);
    this.log('cue', cue.id);
    cue.run?.({
      x: this.x,
      groundY: this.y,
      clockMs: this.clockMs,
      scrollX: ctx.scrollX,
      heroX: ctx.heroX,
      facing: this.facing
    });
  }

  private updateStayCondition(ctx: NpcEventContext): void {
    if (this.spec.exitEarlyWhen?.() === true) this.releaseGameplayHold();

    const offscreen = this.x < ctx.scrollX - 220 || this.x > ctx.scrollX + ctx.viewportW + 220;
    if (offscreen) {
      for (const cue of this.spec.cues) if (!this.firedCues.has(cue.id)) this.fireCue(cue, ctx);
      this.log('left_behind');
      this.exitDir = this.chooseExitDirection(ctx);
      this.beginLeaving();
      return;
    }

    const cuesOk = this.spec.cues.every((c) => this.firedCues.has(c.id));
    if (!cuesOk) return;

    if (this.gameplayReleased || (this.cuesDone() && this.slippingOff(ctx))) {
      this.beginFarewell(ctx);
      return;
    }

    const linesDone = this.linesDoneAtPresentingMs >= 0;
    if (!linesDone) return;
    const postOk = this.presentingMs >= this.linesDoneAtPresentingMs + this.spec.postLastLineMs;
    const stayOk = this.presentingMs >= this.spec.minStayMs || this.earlyExit;
    if (postOk && stayOk) this.beginFarewell(ctx);
  }

  private beginFarewell(ctx: NpcEventContext): void {
    if (this.state !== 'PRESENTING' && this.state !== 'ACTIVE') return;
    this.exitDir = this.chooseExitDirection(ctx);
    this.setState('FAREWELL');
    this.playAnim(this.spec.farewellAnim);
  }

  private beginLeaving(): void {
    if (this.state === 'LEAVING' || this.done) return;
    this.setState('LEAVING');
    this.facing = this.exitDir;
    this.applyFacing();
    this.playAnim(this.spec.entryAnim);
  }

  /** A arena fica à direita desta linha. A saída visível volta pelo corredor. */
  private chooseExitDirection(ctx: NpcEventContext): -1 | 1 {
    if (ctx.eventHorizonX !== undefined) return -1;
    if (ctx.heroX > this.x) return -1;
    if (ctx.heroX < this.x) return 1;
    return this.entrySide === 1 ? -1 : 1;
  }

  private heroReachedHorizon(ctx: NpcEventContext): boolean {
    return ctx.eventHorizonX !== undefined && ctx.heroX >= ctx.eventHorizonX - 320;
  }

  private enforceHorizon(ctx: NpcEventContext): void {
    const limit = ctx.eventHorizonX;
    if (limit === undefined) return;
    const maxX = limit - 72;
    if (this.standX > maxX) this.standX = maxX;
    if (this.x > maxX) {
      this.x = maxX;
      this.exitDir = -1;
      this.facing = -1;
      this.applyFacing();
    }
  }

  private cuesDone(): boolean {
    return this.spec.cues.every((c) => this.firedCues.has(c.id));
  }

  /** O herói já passou e o NPC está na borda de saída, ainda visível. */
  private slippingOff(ctx: NpcEventContext): boolean {
    const screenX = this.x - ctx.scrollX;
    return ctx.heroX > this.x + 140 && screenX < 220 && screenX > -30;
  }

  /**
   * Encerra o ciclo antes da arena. Dispara as mecânicas que ainda faltam
   * e começa a despedida no lugar, sem teletransportar o NPC.
   */
  private withdraw(ctx: NpcEventContext): void {
    if (this.presentingMs < 0) this.presentingMs = 0;
    for (const cue of this.spec.cues) {
      if (!this.firedCues.has(cue.id)) this.fireCue(cue, ctx);
    }
    this.exitDir = -1;
    this.log('zone_exit', `horizon=${ctx.eventHorizonX ?? '-'}`);
    if (this.state === 'PRESENTING' || this.state === 'ACTIVE') {
      this.setState('FAREWELL');
      this.playAnim(this.spec.farewellAnim);
      return;
    }
    this.setState('FAREWELL');
    this.playAnim(this.spec.farewellAnim);
  }

  private updateLeaving(dtMs: number, ctx: NpcEventContext): void {
    this.bubble.update(dtMs, this.x, this.y - this.spec.headHeightPx, ctx.scrollX);
    const boost = this.stateMs > 4200 ? 1.9 : 1;
    const step = (this.spec.walkSpeedPxPerSec * boost * dtMs) / 1000;
    this.facing = this.exitDir;
    this.applyFacing();
    this.x += this.exitDir * step;
    this.enforceHorizon(ctx);
    const off =
      this.x < ctx.scrollX - OFFSCREEN_MARGIN_PX - 20 ||
      this.x > ctx.scrollX + ctx.viewportW + OFFSCREEN_MARGIN_PX + 20;
    if (off) this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.setState('COMPLETED');
    this.bubble.destroy();
    this.container.destroy(true);
    this.spec.onCompleted?.();
  }

  private headPosition(): { x: number; y: number } {
    return { x: this.x, y: this.y - this.spec.headHeightPx - 6 };
  }

  private updateTransform(): void {
    if (this.done) return;
    this.container.setPosition(Math.round(this.x), Math.round(this.y));
    this.container.setDepth(DepthSystem.computeDepthFromGroundY(this.y, 10));
  }

  // ---------------------------------------------------------------------------------------------
  // Telemetria / ciclo de vida
  // ---------------------------------------------------------------------------------------------

  public get isFinished(): boolean {
    return this.done;
  }

  public telemetry(scrollX: number, viewportW: number): Record<string, unknown> {
    return {
      id: this.spec.id,
      state: this.state,
      x: Math.round(this.x),
      y: Math.round(this.y),
      screenX: Math.round(this.x - scrollX),
      onScreen: this.x >= scrollX && this.x <= scrollX + viewportW,
      entrySide: this.entrySide === 1 ? 'right' : 'left',
      standX: this.standX,
      presentingMs: Math.round(this.presentingMs),
      lineIdx: this.lineIdx,
      bubbleText: this.bubble.currentText,
      bubbleRect: this.bubble.getWorldRect(),
      displayedLines: this.displayedLines,
      firedCues: [...this.firedCues],
      earlyExit: this.earlyExit,
      gameplayReleased: this.gameplayReleased,
      exitDir: this.exitDir,
      plan: this.plan.map((p) => ({ id: p.line.id, chars: Array.from(p.text).length, durationMs: p.durationMs }))
    };
  }

  public destroy(): void {
    if (this.done) return;
    this.done = true;
    this.bubble.destroy();
    this.container.destroy(true);
  }
}
