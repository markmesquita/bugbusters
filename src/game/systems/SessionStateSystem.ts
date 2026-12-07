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
  pendingStage: 1 | 2 | 3 | 4 | 5 | 6;
  /** Conclusão histórica da campanha, persistida entre reinicializações limpas. */
  campaignCompleted: boolean;
  campaignCompletedAt: string | null;
  campaignFinalScore: number;
}

class SessionStateStore {
  private readonly completionStorageKey = 'bugbusters.campaignCompletion.v1';
  private state: SessionState = {
    playerName: 'DEV-01',
    selectedHeroId: 'roberio',
    roomName: 'Sprint-PLAC-Manhã',
    touchControlsVisible: false,
    campaignScore: 0,
    pendingStage: 1,
    campaignCompleted: false,
    campaignCompletedAt: null,
    campaignFinalScore: 0
  };

  public constructor() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = JSON.parse(localStorage.getItem(this.completionStorageKey) ?? 'null') as
        Pick<SessionState, 'campaignCompleted' | 'campaignCompletedAt' | 'campaignFinalScore'> | null;
      if (saved?.campaignCompleted) {
        this.state.campaignCompleted = true;
        this.state.campaignCompletedAt = saved.campaignCompletedAt ?? null;
        this.state.campaignFinalScore = Math.max(0, Math.round(saved.campaignFinalScore ?? 0));
      }
    } catch {
      // Estado inválido não impede uma nova campanha.
    }
  }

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
    } else if (nextKey === 'Stage06Scene') {
      this.state.pendingStage = 6;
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

  public markCampaignCompleted(score: number): void {
    this.state.campaignScore = Math.max(0, Math.round(score));
    this.state.campaignCompleted = true;
    this.state.campaignCompletedAt = new Date().toISOString();
    this.state.campaignFinalScore = this.state.campaignScore;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.completionStorageKey, JSON.stringify({
        campaignCompleted: true,
        campaignCompletedAt: this.state.campaignCompletedAt,
        campaignFinalScore: this.state.campaignFinalScore
      }));
    }
    const bag = globalThis as { __BUGBUSTERS_SESSION__?: SessionState };
    bag.__BUGBUSTERS_SESSION__ = { ...this.state };
  }

  /** Acesso de desenvolvimento direto às fases implementadas (não altera o menu homologado). */
  public armDevStage(stage: 1 | 2 | 3 | 4 | 5 | 6): void {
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
