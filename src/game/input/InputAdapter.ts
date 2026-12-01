import Phaser from 'phaser';
import { CommandSnapshot, GameCommand, InputDeviceType, InputSourceProvider } from './CommandTypes';
import { KeyboardInputSource } from './KeyboardInputSource';
import { GamepadInputSource } from './GamepadInputSource';
import { TouchInputSource } from './TouchInputSource';

export class InputAdapter {
  private readonly sources: InputSourceProvider[];
  public readonly touchSource: TouchInputSource;
  private previousHeld = new Set<GameCommand>();
  private lastActiveDevice: InputDeviceType = 'keyboard';

  constructor(scene: Phaser.Scene) {
    this.touchSource = new TouchInputSource();
    this.sources = [
      new KeyboardInputSource(scene),
      new GamepadInputSource(),
      this.touchSource
    ];
  }

  public update(): CommandSnapshot {
    const held = new Set<GameCommand>();
    let moveX = 0;
    let moveY = 0;

    for (const source of this.sources) {
      const state = source.poll();
      if (state.hadActivity) {
        this.lastActiveDevice = source.deviceType;
      }
      for (const cmd of state.activeCommands) {
        held.add(cmd);
      }
      if (state.moveX !== 0) moveX = state.moveX;
      if (state.moveY !== 0) moveY = state.moveY;
    }

    // Normalize diagonal movement vector so 2.5D diagonal speed is consistent
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const justPressed = new Set<GameCommand>();
    for (const cmd of held) {
      if (!this.previousHeld.has(cmd)) {
        justPressed.add(cmd);
      }
    }

    this.previousHeld = held;

    return {
      moveX,
      moveY,
      held,
      justPressed,
      activeDevice: this.lastActiveDevice
    };
  }

  public destroy(): void {
    for (const source of this.sources) {
      source.destroy();
    }
    this.previousHeld.clear();
  }
}
