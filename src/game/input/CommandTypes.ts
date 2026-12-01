export type GameCommand =
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT'
  | 'MOVE_UP'
  | 'MOVE_DOWN'
  | 'RUN'
  | 'JUMP'
  | 'ATTACK'
  | 'SPECIAL'
  | 'PAUSE'
  | 'CONFIRM'
  | 'CANCEL'
  | 'INSPECT_ASSETS';

export type InputDeviceType = 'keyboard' | 'gamepad' | 'touch';

export interface CommandSnapshot {
  moveX: number;
  moveY: number;
  held: ReadonlySet<GameCommand>;
  justPressed: ReadonlySet<GameCommand>;
  activeDevice: InputDeviceType;
}

export interface InputSourceProvider {
  readonly deviceType: InputDeviceType;
  poll(): {
    moveX: number;
    moveY: number;
    activeCommands: Set<GameCommand>;
    hadActivity: boolean;
  };
  destroy(): void;
}
