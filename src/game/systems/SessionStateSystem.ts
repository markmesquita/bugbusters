import { HeroId } from '../config/heroesConfig';

export interface SessionState {
  playerName: string;
  selectedHeroId: HeroId;
  roomName: string;
  touchControlsVisible: boolean;
}

class SessionStateStore {
  private state: SessionState = {
    playerName: 'DEV-01',
    selectedHeroId: 'roberio',
    roomName: 'Sprint-PLAC-Manhã',
    touchControlsVisible: false
  };

  public getState(): Readonly<SessionState> {
    return this.state;
  }

  public setSelectedHero(heroId: HeroId): void {
    this.state.selectedHeroId = heroId;
  }

  public setPlayerName(name: string): void {
    this.state.playerName = name.trim() || 'DEV-01';
  }

  public toggleTouchControls(): boolean {
    this.state.touchControlsVisible = !this.state.touchControlsVisible;
    return this.state.touchControlsVisible;
  }
}

export const sessionState = new SessionStateStore();
