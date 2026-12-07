/**
 * Contrato reutilizável das fases 2–6.
 * Cada fase nova declara um CampaignStageConfig e uma cena que consome os sistemas já consolidados
 * (mapa, arena, NPC, combate, HUD, pausa).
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
  nextSceneKey: 'Stage03Scene',
  bossDisplayName: 'GOLEM DO ESCOPO INCHADO',
  bossMaxHp: 340,
  zones: [
    { id: 'z1', name: 'Zona 1: Estações de Trabalho', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Corredor dos Quadros Ágeis', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Sala de Guerra', minX: 4201, maxX: 6400 }
  ]
};

export const STAGE_03_CONFIG: CampaignStageConfig = {
  id: 'stage03_sefaz_corridor',
  stageNumber: 3,
  sceneKey: 'Stage03Scene',
  title: 'Fase 3: O Corredor da SEFAZ-BA — Autorização Fiscal',
  mapKey: 'stage03_map',
  defaultAtlasKey: 'stage03_arch_atlas',
  sprintSeconds: 240,
  nextSceneKey: 'Stage04Scene',
  bossDisplayName: 'DONA FISCO',
  bossMaxHp: 260,
  zones: [
    { id: 'z1', name: 'Zona 1: Recepção e Catracas', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Sala de Certificação', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Gabinete Fiscal', minX: 4201, maxX: 6400 }
  ]
};

/** Fase 4 jogável. */
export const STAGE_04_CONFIG: CampaignStageConfig = {
  id: 'stage04_prodeb_datacenter',
  stageNumber: 4,
  sceneKey: 'Stage04Scene',
  title: 'Fase 4: Data Center & Infraestrutura da PRODEB',
  mapKey: 'stage04_map',
  defaultAtlasKey: 'stage04_props_atlas',
  sprintSeconds: 240,
  nextSceneKey: 'Stage05Scene',
  bossDisplayName: 'MECHA-MAINFRAME SOBRECARREGADO',
  bossMaxHp: 280,
  zones: [
    { id: 'z1', name: 'Zona 1: Corredor Frio', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Sala dos Geradores', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Subestação Principal', minX: 4201, maxX: 6400 }
  ]
};

export const STAGE_05_CONFIG: CampaignStageConfig = {
  id: 'stage05_portal_registradoras',
  stageNumber: 5,
  sceneKey: 'Stage05Scene',
  title: 'Fase 5: O Portal das Registradoras — Núclea, CERC e B3',
  mapKey: 'stage05_map',
  defaultAtlasKey: 'stage05_props_atlas',
  sprintSeconds: 270,
  nextSceneKey: 'Stage06Scene',
  bossDisplayName: 'O GÊNIO CORROMPIDO',
  bossMaxHp: 320,
  zones: [
    { id: 'z1', name: 'Zona 1: Ponte de Dados', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Câmara dos Cofres', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Núcleo do Portal', minX: 4201, maxX: 6400 }
  ]
};

export const STAGE_06_CONFIG: CampaignStageConfig = {
  id: 'stage06_deploy_finale',
  stageNumber: 6,
  sceneKey: 'Stage06Scene',
  title: 'Fase 6: A Alavanca do Deploy & O Crédito na Conta',
  mapKey: 'stage06_map',
  defaultAtlasKey: 'stage06_props_atlas',
  sprintSeconds: 300,
  nextSceneKey: null,
  bossDisplayName: 'APOCALIPSE ZERO-DAY',
  bossMaxHp: 300,
  zones: [
    { id: 'z1', name: 'Zona 1: Acesso à Alavanca', minX: 0, maxX: 2100 },
    { id: 'z2', name: 'Zona 2: Último Bloqueio da RDM', minX: 2101, maxX: 4200 },
    { id: 'z3', name: 'Zona 3: Batalha Final', minX: 4201, maxX: 6400 }
  ]
};

/** Sem fases futuras anunciadas após a finale. */
export const FUTURE_STAGE_SLOTS: ReadonlyArray<Pick<CampaignStageConfig, 'stageNumber' | 'title' | 'nextSceneKey'>> = [];

export type CampaignStageNumber = 1 | 2 | 3 | 4 | 5 | 6;

/** Títulos e chefões oficiais do GDD. `sceneKey` só existe nas fases já jogáveis. */
export interface CampaignClearSlot {
  stageNumber: CampaignStageNumber;
  title: string;
  bossName: string;
  sceneKey: string | null;
  finale: boolean;
}

export const CAMPAIGN_CLEAR_SLOTS: readonly CampaignClearSlot[] = [
  {
    stageNumber: 1,
    title: 'A Rua do Escritório & A Paz do Lado de Fora',
    bossName: 'CAPITÃO TIMEOUT',
    sceneKey: 'Stage01Scene',
    finale: false
  },
  {
    stageNumber: 2,
    title: 'Invasão na Sala de Justiça – Time PLAC',
    bossName: 'GOLEM DO ESCOPO INCHADO',
    sceneKey: 'Stage02Scene',
    finale: false
  },
  {
    stageNumber: 3,
    title: 'O Corredor da SEFAZ-BA – Autorização Fiscal',
    bossName: 'DONA FISCO',
    sceneKey: 'Stage03Scene',
    finale: false
  },
  {
    stageNumber: 4,
    title: 'Data Center & Infraestrutura da PRODEB',
    bossName: 'MECHA-MAINFRAME SOBRECARREGADO',
    sceneKey: 'Stage04Scene',
    finale: false
  },
  {
    stageNumber: 5,
    title: 'O Portal das Registradoras – Núclea, CERC e B3',
    bossName: 'O GÊNIO CORROMPIDO',
    sceneKey: 'Stage05Scene',
    finale: false
  },
  {
    stageNumber: 6,
    title: 'A Alavanca do Deploy & O Crédito na Conta',
    bossName: 'APOCALIPSE ZERO-DAY',
    sceneKey: 'Stage06Scene',
    finale: true
  }
];

export interface StageClearPlan {
  stageNumber: CampaignStageNumber;
  stageTitle: string;
  bossName: string;
  finale: boolean;
  next: { stageNumber: CampaignStageNumber; title: string; sceneKey: string | null } | null;
}

export function describeStageClear(stageNumber: CampaignStageNumber): StageClearPlan {
  const slot = CAMPAIGN_CLEAR_SLOTS.find((item) => item.stageNumber === stageNumber);
  if (!slot) {
    throw new Error(`Fase ${stageNumber} fora do catálogo da campanha`);
  }
  const following = slot.finale
    ? undefined
    : CAMPAIGN_CLEAR_SLOTS.find((item) => item.stageNumber === ((stageNumber + 1) as CampaignStageNumber));
  return {
    stageNumber: slot.stageNumber,
    stageTitle: slot.title,
    bossName: slot.bossName,
    finale: slot.finale,
    next: following
      ? { stageNumber: following.stageNumber, title: following.title, sceneKey: following.sceneKey }
      : null
  };
}

/** Cena da próxima fase, ou `null` quando ela ainda não existe ou a campanha encerrou. */
export function nextImplementedSceneKey(stageNumber: CampaignStageNumber): string | null {
  return describeStageClear(stageNumber).next?.sceneKey ?? null;
}
