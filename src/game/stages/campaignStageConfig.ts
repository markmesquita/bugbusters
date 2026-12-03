/**
 * Contrato reutilizável das fases 2–6.
 * Cada fase nova declara um CampaignStageConfig e uma cena que consome os sistemas já consolidados
 * (mapa, arena, NPC, combate, HUD, pausa). A Fase 3 não é implementada nesta rodada.
 */
export interface CampaignZoneConfig {
  id: string;
  name: string;
  minX: number;
  maxX: number;
}

export interface CampaignStageConfig {
  id: string;
  stageNumber: number;
  sceneKey: string;
  title: string;
  mapKey: string;
  defaultAtlasKey: string;
  sprintSeconds: number;
  /** Cena da fase seguinte. `null` enquanto a próxima fase não existe. */
  nextSceneKey: string | null;
  bossDisplayName: string;
  bossMaxHp: number;
  zones: CampaignZoneConfig[];
}

export const STAGE_02_CONFIG: CampaignStageConfig = {
  id: 'stage02_justice_office',
  stageNumber: 2,
  sceneKey: 'Stage02Scene',
  title: 'Fase 2: Invasão na Sala de Justiça — Time PLAC',
  mapKey: 'stage02_map',
  defaultAtlasKey: 'stage02_arch_atlas',
  sprintSeconds: 210,
  nextSceneKey: null,
  bossDisplayName: 'GOLEM DO ESCOPO INCHADO',
  bossMaxHp: 340,
  zones: [
    { id: 'z1', name: 'Zona 1: Estações de Trabalho', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Corredor dos Quadros Ágeis', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Sala de Guerra', minX: 4201, maxX: 6400 }
  ]
};

/** Fases futuras: só o contrato, sem cena. */
export const FUTURE_STAGE_SLOTS: ReadonlyArray<Pick<CampaignStageConfig, 'stageNumber' | 'title' | 'nextSceneKey'>> = [
  { stageNumber: 3, title: 'Fase 3: Corredor da SEFAZ-BA', nextSceneKey: null },
  { stageNumber: 4, title: 'Fase 4: Data Center PRODEB', nextSceneKey: null },
  { stageNumber: 5, title: 'Fase 5: Portal das Registradoras', nextSceneKey: null },
  { stageNumber: 6, title: 'Fase 6: A Alavanca do Deploy', nextSceneKey: null }
];
