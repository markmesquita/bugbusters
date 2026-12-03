import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { GameCommand } from '../input/CommandTypes';
import { TouchInputSource } from '../input/TouchInputSource';
import { subscribeMobileLifecycle } from '../mobile/MobileEnvironment';
import { settingsStore } from '../systems/SettingsStore';

/**
 * R03-C4 — Controles virtuais (mesma lógica de jogo: alimentam as MESMAS ações do InputAdapter).
 *
 *  Inferior esquerdo : joystick virtual (8 direções) OU D-pad clássico + CORRER
 *  Inferior direito  : ATAQUE, PULO, ESPECIAL
 *  Superior direito  : PAUSA (alvo grande de toque)
 *
 * Multitouch: cada ponteiro (pointer.id) fica vinculado a UM controle até soltar/cancelar; vários dedos
 * simultâneos acionam vários controles (mover + correr + atacar + pular + especial). Perda de foco, cancelamento do
 * navegador, rotação, pausa, Game Over e troca de cena soltam TODOS os comandos (nenhum botão "preso").
 *
 * Joystick: base flutuante criada onde o dedo toca na região esquerda, direção quantizada em 8 setores, zona
 * morta configurável, histerese de saída, auto-retorno ao centro ao soltar, velocidade real do herói preservada
 * (mesma velocidade do teclado; o InputAdapter normaliza a diagonal).
 */

const W = GAME_RESOLUTION.WIDTH;
const H = GAME_RESOLUTION.HEIGHT;
const DEPTH = 1900;

type StickSector = { mx: number; my: number };
const SECTORS: StickSector[] = [
  { mx: 1, my: 0 },
  { mx: 1, my: 1 },
  { mx: 0, my: 1 },
  { mx: -1, my: 1 },
  { mx: -1, my: 0 },
  { mx: -1, my: -1 },
  { mx: 0, my: -1 },
  { mx: 1, my: -1 }
];

type ButtonId = 'ATTACK' | 'JUMP' | 'SPECIAL' | 'RUN' | 'PAUSE';

interface ButtonView {
  id: ButtonId;
  cmd: GameCommand | null;
  cx: number;
  cy: number;
  r: number;
  label: string;
  color: number;
  gfx: Phaser.GameObjects.Graphics;
  text: Phaser.GameObjects.Text;
  pressedCount: number;
}

type Binding =
  | { kind: 'move' }
  | { kind: 'button'; id: ButtonId };

export interface VirtualPadCallbacks {
  onPause: () => void;
  /** Quando false, novos toques são ignorados e tudo é solto (pausa/modais/Game Over). */
  isInputAllowed?: () => boolean;
}

export interface VirtualPadGeometry {
  moveCenter: { x: number; y: number };
  moveRadius: number;
  buttons: Array<{ id: string; cx: number; cy: number; r: number }>;
}

export class VirtualPadOverlay {
  private readonly scene: Phaser.Scene;
  private readonly touchSource: TouchInputSource;
  private readonly callbacks: VirtualPadCallbacks;
  private readonly container: Phaser.GameObjects.Container;
  private readonly bindings = new Map<number, Binding>();
  private buttons: ButtonView[] = [];
  private moveGfx!: Phaser.GameObjects.Graphics;
  private moveLabel!: Phaser.GameObjects.Text;
  private visible: boolean;
  private destroyed = false;

  // Estado do controle de movimento
  private movePointerId: number | null = null;
  private moveBase = { x: 0, y: 0 };
  private moveThumb = { x: 0, y: 0 };
  private moveSector = -1;
  private geometry: VirtualPadGeometry = { moveCenter: { x: 0, y: 0 }, moveRadius: 0, buttons: [] };
  private unsubscribeSettings: () => void;
  private unsubscribeLifecycle: () => void;
  private readonly domCancel = (): void => this.releaseAll();

  constructor(
    scene: Phaser.Scene,
    touchSource: TouchInputSource,
    initialVisible: boolean,
    callbacks: VirtualPadCallbacks
  ) {
    this.scene = scene;
    this.touchSource = touchSource;
    this.callbacks = callbacks;
    this.visible = initialVisible;

    // Multitouch: garante ponteiros suficientes (config global já define activePointers=6)
    if (scene.input.manager.pointersTotal < 6) scene.input.addPointer(6 - scene.input.manager.pointersTotal);

    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH).setVisible(initialVisible);
    this.build();

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    scene.input.on(Phaser.Input.Events.GAME_OUT, this.domCancel, this);

    this.unsubscribeSettings = settingsStore.subscribe(() => this.rebuild());
    this.unsubscribeLifecycle = subscribeMobileLifecycle(() => this.releaseAll());
    window.addEventListener('pointercancel', this.domCancel, { passive: true });
    window.addEventListener('touchcancel', this.domCancel, { passive: true });
    window.addEventListener('blur', this.domCancel);
    document.addEventListener('visibilitychange', this.domCancel);
  }

  // ------------------------------------------------------------------------------------------------
  // Construção / layout
  // ------------------------------------------------------------------------------------------------

  private rebuild(): void {
    if (this.destroyed) return;
    this.releaseAll();
    this.container.removeAll(true);
    this.buttons = [];
    this.build();
  }

  private build(): void {
    const cfg = settingsStore.get();
    const k = cfg.touchSize;
    const opacity = cfg.touchOpacity;
    this.container.setAlpha(opacity);

    // Margens em relação à borda (o #app já respeita as áreas seguras do dispositivo).
    const margin = 28 * k;

    const mk = (id: ButtonId, cmd: GameCommand | null, cx: number, cy: number, r: number, label: string, color: number): void => {
      const gfx = this.scene.add.graphics();
      const text = this.scene.add
        .text(cx, cy, label, {
          fontFamily: 'monospace',
          fontSize: `${Math.round(Math.max(17, r * 0.34))}px`,
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#020617',
          strokeThickness: 3,
          align: 'center'
        })
        .setOrigin(0.5);
      const view: ButtonView = { id, cmd, cx, cy, r, label, color, gfx, text, pressedCount: 0 };
      this.container.add([gfx, text]);
      this.buttons.push(view);
      this.drawButton(view);
    };

    // Direita: ATAQUE (maior), PULO, ESPECIAL
    const rA = 62 * k;
    const rS = 52 * k;
    const ax = W - margin - rA;
    const ay = H - margin - rA;
    mk('ATTACK', 'ATTACK', ax, ay, rA, 'ATAQUE', 0xdc2626);
    mk('JUMP', 'JUMP', ax - rA - rS - 14 * k, ay + (rA - rS), rS, 'PULO', 0x16a34a);
    mk('SPECIAL', 'SPECIAL', ax - (rA + rS) * 0.62, ay - (rA + rS) * 0.86, rS, 'ESPECIAL', 0x7c3aed);

    // Esquerda: movimento + CORRER
    const moveR = 96 * k;
    const baseX = margin + moveR;
    const baseY = H - margin - moveR;
    this.moveBase = { x: baseX, y: baseY };
    this.moveThumb = { x: baseX, y: baseY };
    const rR = 50 * k;
    mk('RUN', 'RUN', baseX + moveR + rR + 22 * k, H - margin - rR, rR, 'CORRER', 0xea580c);

    // Superior direito: PAUSA (alvo >= 44 px CSS em celulares: raio lógico 42 -> 84 px lógicos)
    const rP = 46 * k;
    mk('PAUSE', null, W - 12 - rP, 12 + rP, rP, 'II', 0x1e293b);

    this.moveGfx = this.scene.add.graphics();
    this.moveLabel = this.scene.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '12px', color: '#cbd5e1' })
      .setOrigin(0.5)
      .setVisible(false);
    this.container.add([this.moveGfx, this.moveLabel]);
    this.drawMove();

    this.geometry = {
      moveCenter: { x: baseX, y: baseY },
      moveRadius: moveR,
      buttons: this.buttons.map((b) => ({ id: b.id, cx: b.cx, cy: b.cy, r: b.r }))
    };
  }

  public getGeometry(): VirtualPadGeometry & { moveType: string; visible: boolean; moveSector: number } {
    return { ...this.geometry, moveType: settingsStore.get().touchMoveType, visible: this.visible, moveSector: this.moveSector };
  }

  // ------------------------------------------------------------------------------------------------
  // Desenho
  // ------------------------------------------------------------------------------------------------

  private drawButton(b: ButtonView): void {
    const pressed = b.pressedCount > 0;
    const g = b.gfx;
    g.clear();
    g.fillStyle(0x020617, 0.55);
    g.fillCircle(b.cx, b.cy + 3, b.r);
    g.fillStyle(b.color, pressed ? 0.98 : 0.62);
    g.fillCircle(b.cx, b.cy, b.r * (pressed ? 0.94 : 1));
    g.lineStyle(pressed ? 5 : 3, pressed ? 0xfacc15 : 0xf8fafc, pressed ? 1 : 0.85);
    g.strokeCircle(b.cx, b.cy, b.r * (pressed ? 0.94 : 1));
    b.text.setScale(pressed ? 0.94 : 1);
  }

  private drawMove(): void {
    const g = this.moveGfx;
    g.clear();
    const cfg = settingsStore.get();
    const R = this.geometry.moveRadius || 96 * cfg.touchSize;
    const active = this.movePointerId !== null;
    const bx = active ? this.moveBase.x : this.geometry.moveCenter.x || this.moveBase.x;
    const by = active ? this.moveBase.y : this.geometry.moveCenter.y || this.moveBase.y;

    if (cfg.touchMoveType === 'joystick') {
      g.fillStyle(0x020617, 0.5);
      g.fillCircle(bx, by + 3, R);
      g.fillStyle(0x1e293b, 0.6);
      g.fillCircle(bx, by, R);
      g.lineStyle(3, 0x94a3b8, 0.9);
      g.strokeCircle(bx, by, R);
      // zona morta
      g.lineStyle(1.5, 0x64748b, 0.8);
      g.strokeCircle(bx, by, R * cfg.touchDeadzone);
      // setor ativo (feedback de direção)
      if (this.moveSector >= 0) {
        const a0 = (this.moveSector * Math.PI) / 4 - Math.PI / 8;
        g.fillStyle(0xfacc15, 0.4);
        g.slice(bx, by, R, a0, a0 + Math.PI / 4, false);
        g.fillPath();
      }
      // pino
      const tx = active ? this.moveThumb.x : bx;
      const ty = active ? this.moveThumb.y : by;
      g.fillStyle(this.moveSector >= 0 ? 0xfacc15 : 0xe2e8f0, 0.95);
      g.fillCircle(tx, ty, R * 0.42);
      g.lineStyle(3, 0x0f172a, 0.9);
      g.strokeCircle(tx, ty, R * 0.42);
    } else {
      // D-pad clássico: cruz com 4 braços (diagonais = dois braços)
      const arm = R * 0.62;
      const half = R * 0.36;
      const dirs: Array<{ mx: number; my: number }> = [
        { mx: 0, my: -1 },
        { mx: 1, my: 0 },
        { mx: 0, my: 1 },
        { mx: -1, my: 0 }
      ];
      g.fillStyle(0x020617, 0.5);
      g.fillCircle(bx, by + 3, R);
      for (const d of dirs) {
        const on = this.sectorHasDir(this.moveSector, d.mx, d.my);
        g.fillStyle(on ? 0xfacc15 : 0x1e293b, on ? 0.95 : 0.7);
        g.lineStyle(3, on ? 0xfef08a : 0x94a3b8, 0.95);
        const cx = bx + d.mx * arm * 0.9;
        const cy = by + d.my * arm * 0.9;
        const w = d.mx !== 0 ? arm : half * 2;
        const h = d.my !== 0 ? arm : half * 2;
        g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
        g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
        // seta
        g.fillStyle(on ? 0x0f172a : 0xe2e8f0, 0.95);
        const ax = bx + d.mx * arm * 1.05;
        const ay = by + d.my * arm * 1.05;
        const s = half * 0.55;
        if (d.mx === 0) {
          g.fillTriangle(ax, ay + d.my * s, ax - s, ay - d.my * s, ax + s, ay - d.my * s);
        } else {
          g.fillTriangle(ax + d.mx * s, ay, ax - d.mx * s, ay - s, ax - d.mx * s, ay + s);
        }
      }
      g.fillStyle(0x334155, 0.9);
      g.fillCircle(bx, by, half * 0.9);
    }
  }

  private sectorHasDir(sector: number, mx: number, my: number): boolean {
    if (sector < 0) return false;
    const s = SECTORS[sector];
    return (mx !== 0 && s.mx === mx) || (my !== 0 && s.my === my);
  }

  // ------------------------------------------------------------------------------------------------
  // Entrada (multitouch por pointer.id)
  // ------------------------------------------------------------------------------------------------

  private allowed(): boolean {
    return this.visible && !this.destroyed && (this.callbacks.isInputAllowed ? this.callbacks.isInputAllowed() : true);
  }

  private hitButton(x: number, y: number): ButtonView | null {
    let best: ButtonView | null = null;
    let bestD = Infinity;
    for (const b of this.buttons) {
      const d = Math.hypot(x - b.cx, y - b.cy);
      if (d <= b.r * 1.15 && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  /** Região de captura do movimento: metade esquerda inferior (base flutuante do joystick / D-pad fixo). */
  private inMoveZone(x: number, y: number): boolean {
    const cfg = settingsStore.get();
    if (cfg.touchMoveType === 'dpad') {
      const c = this.geometry.moveCenter;
      return Math.hypot(x - c.x, y - c.y) <= this.geometry.moveRadius * 1.45;
    }
    return x <= W * 0.38 && y >= H * 0.32;
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.allowed()) return;
    if (this.bindings.has(pointer.id)) return;
    const x = pointer.x;
    const y = pointer.y;

    const b = this.hitButton(x, y);
    if (b) {
      this.bindings.set(pointer.id, { kind: 'button', id: b.id });
      this.setButton(b, +1);
      return;
    }

    if (this.movePointerId === null && this.inMoveZone(x, y)) {
      this.movePointerId = pointer.id;
      this.bindings.set(pointer.id, { kind: 'move' });
      const cfg = settingsStore.get();
      const R = this.geometry.moveRadius;
      if (cfg.touchMoveType === 'joystick') {
        // base flutuante sob o dedo, mantida inteira dentro da tela
        const m = 16;
        this.moveBase = {
          x: Phaser.Math.Clamp(x, R + m, W * 0.5),
          y: Phaser.Math.Clamp(y, H * 0.3 + R, H - R - m)
        };
      } else {
        this.moveBase = { ...this.geometry.moveCenter };
      }
      this.moveThumb = { x, y };
      this.updateMove(x, y);
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.destroyed) return;
    const binding = this.bindings.get(pointer.id);
    if (binding?.kind === 'move' && pointer.isDown) {
      this.updateMove(pointer.x, pointer.y);
    }
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const binding = this.bindings.get(pointer.id);
    if (!binding) return;
    this.bindings.delete(pointer.id);
    if (binding.kind === 'button') {
      const b = this.buttons.find((v) => v.id === binding.id);
      if (b) this.setButton(b, -1);
    } else {
      this.endMove();
    }
  }

  private setButton(b: ButtonView, delta: 1 | -1): void {
    b.pressedCount = Math.max(0, b.pressedCount + delta);
    if (b.cmd) this.touchSource.setCommandState(b.cmd, b.pressedCount > 0);
    this.drawButton(b);
    if (b.id === 'PAUSE' && delta === 1) {
      this.releaseAll();
      this.callbacks.onPause();
    }
  }

  private updateMove(px: number, py: number): void {
    const cfg = settingsStore.get();
    const R = this.geometry.moveRadius;
    const throwR = cfg.touchMoveType === 'joystick' ? R / cfg.touchSensitivity : R;
    const dx = px - this.moveBase.x;
    const dy = py - this.moveBase.y;
    const dist = Math.hypot(dx, dy);
    const mag = Math.min(1.6, dist / throwR);

    // Pino visual limitado ao raio
    const vis = Math.min(dist, R);
    this.moveThumb = dist > 0 ? { x: this.moveBase.x + (dx / dist) * vis, y: this.moveBase.y + (dy / dist) * vis } : { ...this.moveBase };

    const dz = cfg.touchDeadzone;
    const releaseDz = dz * 0.8; // histerese
    const wasActive = this.moveSector >= 0;
    let sector = -1;
    if (mag >= (wasActive ? releaseDz : dz)) {
      const ang = Math.atan2(dy, dx); // 0 = direita, +90° = baixo (y cresce para baixo)
      sector = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
      // histerese angular: mantém o setor atual até passar 30° do seu centro
      if (wasActive) {
        const cur = (this.moveSector * Math.PI) / 4;
        let diff = Math.abs(ang - cur);
        diff = Math.min(diff, Math.PI * 2 - diff);
        if (diff <= (Math.PI / 4) * 0.5 + (Math.PI / 180) * 8) sector = this.moveSector;
      }
    }
    this.applySector(sector);
    this.drawMove();
  }

  private applySector(sector: number): void {
    this.moveSector = sector;
    const s = sector >= 0 ? SECTORS[sector] : { mx: 0, my: 0 };
    this.touchSource.setCommandState('MOVE_LEFT', s.mx < 0);
    this.touchSource.setCommandState('MOVE_RIGHT', s.mx > 0);
    this.touchSource.setCommandState('MOVE_UP', s.my < 0);
    this.touchSource.setCommandState('MOVE_DOWN', s.my > 0);
  }

  private endMove(): void {
    this.movePointerId = null;
    this.applySector(-1);
    this.moveThumb = { ...this.geometry.moveCenter };
    this.moveBase = { ...this.geometry.moveCenter };
    this.drawMove();
  }

  /** Solta TODOS os comandos e vínculos (pausa, Game Over, blur, cancelamento, rotação, troca de cena). */
  public releaseAll(): void {
    this.bindings.clear();
    for (const b of this.buttons) {
      if (b.pressedCount > 0) {
        b.pressedCount = 0;
        this.drawButton(b);
      }
    }
    this.movePointerId = null;
    this.moveSector = -1;
    this.touchSource.clearAll();
    if (this.moveGfx && this.geometry.moveRadius) {
      this.moveThumb = { ...this.geometry.moveCenter };
      this.moveBase = { ...this.geometry.moveCenter };
      this.drawMove();
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setVisible(v: boolean): void {
    this.visible = v;
    this.container.setVisible(v);
    if (!v) this.releaseAll();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.releaseAll();
    this.destroyed = true;
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    this.scene.input.off(Phaser.Input.Events.GAME_OUT, this.domCancel, this);
    this.unsubscribeSettings();
    this.unsubscribeLifecycle();
    window.removeEventListener('pointercancel', this.domCancel);
    window.removeEventListener('touchcancel', this.domCancel);
    window.removeEventListener('blur', this.domCancel);
    document.removeEventListener('visibilitychange', this.domCancel);
    this.container.destroy(true);
  }
}
