export const GAME_RESOLUTION = {
  WIDTH: 1280,
  HEIGHT: 720,
  TARGET_FPS: 60,
  ORIENTATION: 'landscape' as const
};

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  INTRO: 'IntroScene',
  TITLE: 'TitleScene',
  MAIN_MENU: 'MainMenuScene',
  CHARACTER_SELECT: 'CharacterSelectScene',
  STAGE_01: 'Stage01Scene',
  STAGE_02: 'Stage02Scene',
  STAGE_03: 'Stage03Scene',
  STAGE_04: 'Stage04Scene',
  STAGE_05: 'Stage05Scene',
  STAGE_06: 'Stage06Scene'
} as const;

export const STAGE_01_BOUNDS = {
  WORLD_WIDTH: 6720,
  WORLD_HEIGHT: 720,
  WALKABLE_MIN_Y: 472,
  WALKABLE_MAX_Y: 690,
  GROUND_SHADOW_OFFSET_Y: 4,
  ZONES: [
    {
      id: 'zone-1',
      name: 'Zona 1: Rua Comercial & Calçadão',
      minX: 0,
      maxX: 2220,
      enemiesSummary: 'Bugs de Sintaxe & Erros 400 (Bueiros de Fibra Óptica)',
      eventsSummary: 'Hidrante quebrável, caixas de homologação e cratera sinalizada'
    },
    {
      id: 'zone-2',
      name: 'Zona 2: Estacionamento & Serviços',
      minX: 2221,
      maxX: 4540,
      enemiesSummary: 'Spammers de Requisição (<REQ>), Bugs de Sintaxe & Erros 400',
      eventsSummary: 'João (Client) pede mudanças + Renata (AM) entrega cafés (+35% HP) + RDM Blindado PLAC'
    },
    {
      id: 'zone-3',
      name: 'Zona 3: Portaria Principal & Sede PRODEB',
      minX: 4541,
      maxX: 6720,
      enemiesSummary: 'Chefão: CAPITÃO TIMEOUT',
      eventsSummary: 'Esplanada da Sede PRODEB com ampulheta de congelamento da sprint'
    }
  ]
} as const;
