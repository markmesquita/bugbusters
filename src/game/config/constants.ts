export const GAME_RESOLUTION = {
  WIDTH: 1280,
  HEIGHT: 720,
  TARGET_FPS: 60,
  ORIENTATION: 'landscape' as const
};

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MAIN_MENU: 'MainMenuScene',
  CHARACTER_SELECT: 'CharacterSelectScene',
  STAGE_01: 'Stage01Scene'
} as const;

export const STAGE_01_BOUNDS = {
  WORLD_WIDTH: 2752,
  WORLD_HEIGHT: 720,
  WALKABLE_MIN_Y: 430,
  WALKABLE_MAX_Y: 675,
  GROUND_SHADOW_OFFSET_Y: 4,
  ZONES: [
    {
      id: 'zone-1',
      name: 'Zona 1: Calçadão da PLAC',
      minX: 0,
      maxX: 920,
      enemiesSummary: 'Bugs de Sintaxe & Erros 400 (Bueiros de Fibra Óptica)',
      eventsSummary: 'Hidrantes quebráveis e caixas de homologação'
    },
    {
      id: 'zone-2',
      name: 'Zona 2: Estacionamento & Cafeteria',
      minX: 921,
      maxX: 1840,
      enemiesSummary: 'Spammers de Requisição (<REQ>)',
      eventsSummary: 'João (Client) pede mudanças + Renata (AM) entrega cafés (+35% HP)'
    },
    {
      id: 'zone-3',
      name: 'Zona 3: Portaria Principal',
      minX: 1841,
      maxX: 2752,
      enemiesSummary: 'Chefão: CAPITÃO TIMEOUT',
      eventsSummary: 'Ampulhetas de congelamento do relógio da sprint'
    }
  ]
} as const;
