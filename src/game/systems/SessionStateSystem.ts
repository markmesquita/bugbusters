import { HeroId } from '../config/heroesConfig';
import { CampaignStageNumber, nextImplementedSceneKey } from '../stages/campaignStageConfig';

export interface SessionState {
  playerName: string;
  selectedHeroId: HeroId;
  roomName: string;
  touchControlsVisible: boolean;
  /** Pontuação carregada entre fases da campanha. */
  campaignScore: number;
  /** Fase que a próxima entrada de gameplay deve abrir. */
  pendingStage: 1 | 2 | 3 | 4 | 5;
}

class SessionStateStore {
  private state: SessionState = {
    playerName: 'DEV-01',
    selectedHeroId: 'roberio',
    roomName: 'Sprint-PLAC-Manhã',
    touchControlsVisible: false,
    campaignScore: 0,
    pendingStage: 1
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

  /** Nova partida a partir do menu: zera a campanha e volta para a Fase 1. */
  public beginNewRun(): void {
    this.state.campaignScore = 0;
    this.state.pendingStage = 1;
  }

  /**
   * Grava a pontuação da fase concluída.
   * Só avança `pendingStage` quando a próxima fase já tem cena. A Fase 6 não aponta para uma fase 7.
   */
  public noteStageClear(score: number, clearedStage: CampaignStageNumber = 1): void {
    this.state.campaignScore = Math.max(0, Math.round(score));
    const nextKey = nextImplementedSceneKey(clearedStage);
    if (nextKey === 'Stage05Scene') {
      this.state.pendingStage = 5;
    } else if (nextKey === 'Stage04Scene') {
      this.state.pendingStage = 4;
    } else if (nextKey === 'Stage03Scene') {
      this.state.pendingStage = 3;
    } else if (nextKey === 'Stage02Scene') {
      this.state.pendingStage = 2;
    } else if (nextKey === 'Stage01Scene') {
      this.state.pendingStage = 1;
    }
    const bag = globalThis as { __BUGBUSTERS_SESSION__?: SessionState };
    bag.__BUGBUSTERS_SESSION__ = { ...this.state };
  }

  /** Acesso de desenvolvimento direto à Fase 2 (não altera o menu homologado). */
  public armDevStage(stage: 1 | 2 | 3 | 4 | 5): void {
    this.state.pendingStage = stage;
    if (stage > 1 && this.state.campaignScore < 0) {
      this.state.campaignScore = 0;
    }
  }

  public toggleTouchControls(): boolean {
    this.state.touchControlsVisible = !this.state.touchControlsVisible;
    return this.state.touchControlsVisible;
  }
}

export const sessionState = new SessionStateStore();
