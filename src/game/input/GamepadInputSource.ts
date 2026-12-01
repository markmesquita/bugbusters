import { GameCommand, InputSourceProvider } from './CommandTypes';

const DEADZONE = 0.25;

export class GamepadInputSource implements InputSourceProvider {
  public readonly deviceType = 'gamepad' as const;

  public poll() {
    const activeCommands = new Set<GameCommand>();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads ? Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) : undefined;

    if (!pad) {
      return { moveX: 0, moveY: 0, activeCommands, hadActivity: false };
    }

    const rawX = pad.axes[0] ?? 0;
    const rawY = pad.axes[1] ?? 0;
    let moveX = Math.abs(rawX) > DEADZONE ? rawX : 0;
    let moveY = Math.abs(rawY) > DEADZONE ? rawY : 0;

    if (pad.buttons[14]?.pressed || moveX < -DEADZONE) {
      activeCommands.add('MOVE_LEFT');
      moveX = -1;
    }
    if (pad.buttons[15]?.pressed || moveX > DEADZONE) {
      activeCommands.add('MOVE_RIGHT');
      moveX = 1;
    }
    if (pad.buttons[12]?.pressed || moveY < -DEADZONE) {
      activeCommands.add('MOVE_UP');
      moveY = -1;
    }
    if (pad.buttons[13]?.pressed || moveY > DEADZONE) {
      activeCommands.add('MOVE_DOWN');
      moveY = 1;
    }

    // Standard gamepad mapping (A = Jump/Confirm, X = Attack, Y/B = Special, Start = Pause)
    if (pad.buttons[0]?.pressed) {
      activeCommands.add('JUMP');
      activeCommands.add('CONFIRM');
    }
    if (pad.buttons[2]?.pressed) {
      activeCommands.add('ATTACK');
    }
    if (pad.buttons[3]?.pressed || pad.buttons[1]?.pressed) {
      activeCommands.add('SPECIAL');
      if (pad.buttons[1]?.pressed) activeCommands.add('CANCEL');
    }
    if (pad.buttons[9]?.pressed) {
      activeCommands.add('PAUSE');
    }
    if (pad.buttons[8]?.pressed) {
      activeCommands.add('INSPECT_ASSETS');
    }

    return {
      moveX,
      moveY,
      activeCommands,
      hadActivity: activeCommands.size > 0 || moveX !== 0 || moveY !== 0
    };
  }

  public destroy(): void {
    // No persistent listeners to clean up
  }
}
