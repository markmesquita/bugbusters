import { GameCommand, InputSourceProvider } from './CommandTypes';

export class TouchInputSource implements InputSourceProvider {
  public readonly deviceType = 'touch' as const;
  private virtualCommands = new Set<GameCommand>();

  public setCommandState(command: GameCommand, isDown: boolean): void {
    if (isDown) {
      this.virtualCommands.add(command);
    } else {
      this.virtualCommands.delete(command);
    }
  }

  public clearAll(): void {
    this.virtualCommands.clear();
  }

  /** Comandos virtuais atualmente mantidos (telemetria/testes). */
  public getHeldCommands(): GameCommand[] {
    return [...this.virtualCommands];
  }

  public poll() {
    const activeCommands = new Set<GameCommand>(this.virtualCommands);
    const moveX =
      (activeCommands.has('MOVE_RIGHT') ? 1 : 0) -
      (activeCommands.has('MOVE_LEFT') ? 1 : 0);
    const moveY =
      (activeCommands.has('MOVE_DOWN') ? 1 : 0) -
      (activeCommands.has('MOVE_UP') ? 1 : 0);

    return {
      moveX,
      moveY,
      activeCommands,
      hadActivity: activeCommands.size > 0
    };
  }

  public destroy(): void {
    this.virtualCommands.clear();
  }
}
