import Phaser from 'phaser';
import { GameCommand, InputSourceProvider } from './CommandTypes';

interface KeyMap {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  run: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
  attack: Phaser.Input.Keyboard.Key[];
  special: Phaser.Input.Keyboard.Key[];
  pause: Phaser.Input.Keyboard.Key[];
  confirm: Phaser.Input.Keyboard.Key[];
  cancel: Phaser.Input.Keyboard.Key[];
  inspect: Phaser.Input.Keyboard.Key[];
}

export class KeyboardInputSource implements InputSourceProvider {
  public readonly deviceType = 'keyboard' as const;
  private keys: KeyMap | null = null;
  private latchedCommands = new Set<GameCommand>();
  private lastHorizDir: -1 | 0 | 1 = 0;
  private lastHorizTapTime = 0;
  private doubleTapRunLatched = false;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;

    const KeyCodes = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(KeyCodes.LEFT), kb.addKey(KeyCodes.A)],
      right: [kb.addKey(KeyCodes.RIGHT), kb.addKey(KeyCodes.D)],
      up: [kb.addKey(KeyCodes.UP), kb.addKey(KeyCodes.W)],
      down: [kb.addKey(KeyCodes.DOWN), kb.addKey(KeyCodes.S)],
      run: [kb.addKey(KeyCodes.SHIFT), kb.addKey(KeyCodes.C)],
      jump: [kb.addKey(KeyCodes.SPACE), kb.addKey(KeyCodes.K)],
      attack: [kb.addKey(KeyCodes.J), kb.addKey(KeyCodes.Z)],
      special: [kb.addKey(KeyCodes.L), kb.addKey(KeyCodes.X)],
      pause: [kb.addKey(KeyCodes.ESC), kb.addKey(KeyCodes.P)],
      confirm: [kb.addKey(KeyCodes.ENTER), kb.addKey(KeyCodes.SPACE)],
      cancel: [kb.addKey(KeyCodes.ESC), kb.addKey(KeyCodes.BACKSPACE)],
      inspect: [kb.addKey(KeyCodes.TAB), kb.addKey(KeyCodes.I)]
    };

    this.bindLatch(this.keys.left, 'MOVE_LEFT', -1);
    this.bindLatch(this.keys.right, 'MOVE_RIGHT', 1);
    this.bindLatch(this.keys.up, 'MOVE_UP');
    this.bindLatch(this.keys.down, 'MOVE_DOWN');
    this.bindLatch(this.keys.run, 'RUN');
    this.bindLatch(this.keys.jump, 'JUMP');
    this.bindLatch(this.keys.attack, 'ATTACK');
    this.bindLatch(this.keys.special, 'SPECIAL');
    this.bindLatch(this.keys.pause, 'PAUSE');
    this.bindLatch(this.keys.confirm, 'CONFIRM');
    this.bindLatch(this.keys.cancel, 'CANCEL');
    this.bindLatch(this.keys.inspect, 'INSPECT_ASSETS');
  }

  private bindLatch(
    list: Phaser.Input.Keyboard.Key[],
    command: GameCommand,
    horizDir: -1 | 0 | 1 = 0
  ): void {
    for (const k of list) {
      k.on('down', () => {
        this.latchedCommands.add(command);
        if (horizDir !== 0) {
          const now = performance.now();
          if (this.lastHorizDir === horizDir && now - this.lastHorizTapTime <= 260) {
            this.doubleTapRunLatched = true;
          }
          this.lastHorizDir = horizDir;
          this.lastHorizTapTime = now;
        }
      });
    }
  }

  private isAnyDown(list: Phaser.Input.Keyboard.Key[]): boolean {
    return list.some((k) => k.isDown);
  }

  public poll() {
    const activeCommands = new Set<GameCommand>(this.latchedCommands);
    this.latchedCommands.clear();

    if (!this.keys) {
      return { moveX: 0, moveY: 0, activeCommands, hadActivity: activeCommands.size > 0 };
    }

    if (this.isAnyDown(this.keys.left)) activeCommands.add('MOVE_LEFT');
    if (this.isAnyDown(this.keys.right)) activeCommands.add('MOVE_RIGHT');
    if (this.isAnyDown(this.keys.up)) activeCommands.add('MOVE_UP');
    if (this.isAnyDown(this.keys.down)) activeCommands.add('MOVE_DOWN');
    if (this.isAnyDown(this.keys.run)) activeCommands.add('RUN');
    if (this.isAnyDown(this.keys.jump)) activeCommands.add('JUMP');
    if (this.isAnyDown(this.keys.attack)) activeCommands.add('ATTACK');
    if (this.isAnyDown(this.keys.special)) activeCommands.add('SPECIAL');
    if (this.isAnyDown(this.keys.pause)) activeCommands.add('PAUSE');
    if (this.isAnyDown(this.keys.confirm)) activeCommands.add('CONFIRM');
    if (this.isAnyDown(this.keys.cancel)) activeCommands.add('CANCEL');
    if (this.isAnyDown(this.keys.inspect)) activeCommands.add('INSPECT_ASSETS');

    const moveX =
      (activeCommands.has('MOVE_RIGHT') ? 1 : 0) -
      (activeCommands.has('MOVE_LEFT') ? 1 : 0);
    const moveY =
      (activeCommands.has('MOVE_DOWN') ? 1 : 0) -
      (activeCommands.has('MOVE_UP') ? 1 : 0);

    if (moveX === 0 && moveY === 0) {
      this.doubleTapRunLatched = false;
    } else if (this.doubleTapRunLatched) {
      activeCommands.add('RUN');
    }

    return {
      moveX,
      moveY,
      activeCommands,
      hadActivity: activeCommands.size > 0
    };
  }

  public destroy(): void {
    this.latchedCommands.clear();
    this.keys = null;
  }
}
