/**
 * Configuração centralizada da experiência arcade de inicialização (R04.03-V3).
 * Todos os tempos estão em milissegundos e podem ser ajustados sem tocar nas cenas.
 */

export const UI_TEXTURE_KEYS = {
  LOGO_CSOL4: 'ui_logo_csol4',
  LOGO_PLAC: 'ui_logo_plac',
  LOGO_PRODEB: 'ui_logo_prodeb',
  LOGO_BUGBUSTERS: 'ui_logo_bugbusters',
  SPLASH: 'ui_splash',
  MENU_BG: 'ui_menu_bg',
  // Texturas procedurais geradas uma única vez (UiTextures.ensure)
  SPARK: 'ui_fx_spark',
  GLOW: 'ui_fx_glow',
  SHINE: 'ui_fx_shine',
  SCANLINES: 'ui_fx_scanlines',
  VIGNETTE_SIDE: 'ui_fx_gradient_side',
  VIGNETTE_BOTTOM: 'ui_fx_gradient_bottom'
} as const;

export const UI_ASSET_PATHS = {
  LOGO_CSOL4: 'assets/ui/intro/logo_csol4.png',
  LOGO_PLAC: 'assets/ui/intro/logo_plac.png',
  LOGO_PRODEB: 'assets/ui/intro/logo_prodeb.png',
  LOGO_BUGBUSTERS: 'assets/ui/menu/logo_bugbusters.png',
  SPLASH: 'assets/ui/splash.png',
  MENU_BG: 'assets/ui/menu/menu_background.png'
} as const;

export const UI_COLORS = {
  BLACK: 0x000000,
  NAVY_DEEP: 0x070b1d,
  NAVY: 0x0c1430,
  BLUE_INSTITUTIONAL: 0x1d4ed8,
  BLUE_EDGE: 0x38bdf8,
  GOLD: 0xfacc15,
  GOLD_SOFT: 0xffe28a,
  WHITE: 0xffffff,
  PLATE: 0xf4f7ff,
  TEXT_WHITE: '#f8fafc',
  TEXT_GOLD: '#facc15',
  TEXT_GOLD_SOFT: '#ffe28a',
  TEXT_BLUE: '#7dd3fc',
  TEXT_DIM: '#b6c4dd'
} as const;

/** Abertura institucional: ordem obrigatória CSOL-4 → PLAC → Design by Mark Mesquita → PRODEB. */
export const INTRO_CONFIG = {
  SLOT_DURATION_MS: 3000,
  FADE_IN_MS: 520,
  FADE_OUT_MS: 520,
  EXIT_TO_TITLE_FADE_MS: 360,
  SLOTS: ['CSOL4', 'PLAC', 'AUTHOR', 'PRODEB'] as const
} as const;

export type IntroSlotId = (typeof INTRO_CONFIG.SLOTS)[number];

export const TITLE_CONFIG = {
  ENTER_FADE_MS: 700,
  PRESS_START_PULSE_MS: 900,
  CINEMATIC_ZOOM_FROM: 1.0,
  CINEMATIC_ZOOM_TO: 1.025,
  CINEMATIC_PERIOD_MS: 14000,
  SHINE_PERIOD_MS: 4200,
  EMBER_COUNT: 26
} as const;

/** Menu principal V3 — proporções definidas na especificação (região esquerda ≈52%, direita ≈40%). */
export const MENU_LAYOUT = {
  LEFT_REGION: { x: 0, width: 0.52 },
  PANEL: { x: 0.56, width: 0.38, topY: 118, bottomY: 640 },
  LOGO: { centerX: 0.265, centerY: 118, displayWidth: 540 },
  SUBTITLE: { centerX: 0.265, y: 186 },
  HEROES: {
    baselineY: 636,
    // Mark e Carlos laterais, Robério ao centro com maior destaque (escalas de apresentação independentes do mundo)
    slots: [
      { heroId: 'mark', centerX: 0.115, presentationHeight: 300 },
      { heroId: 'roberio', centerX: 0.265, presentationHeight: 352 },
      { heroId: 'carlos', centerX: 0.415, presentationHeight: 300 }
    ] as const,
    // Altura útil (px do atlas) do herói em idle: caixa de conteúdo = 158 px (frames 240×220, pés em y=220)
    atlasContentHeight: 158,
    atlasFrameHeight: 220
  },
  ITEM_HEIGHT: 50,
  ITEM_GAP: 9,
  FOOTER_Y: 692
} as const;

export const MENU_ANIMATION = {
  LOGO_ENTER_MS: 560,
  HEROES_ENTER_MS: 680,
  HEROES_STAGGER_MS: 120,
  ITEMS_STAGGER_MS: 70,
  ITEM_ENTER_MS: 260,
  SELECT_SHIFT_PX: 10,
  SELECT_PULSE_MS: 620,
  SHINE_PERIOD_MS: 2600,
  SUBMENU_IN_MS: 190,
  SUBMENU_OUT_MS: 130,
  CONFIRM_FLASH_MS: 140,
  CONFIRM_TRANSITION_MS: 320,
  INPUT_LOCK_AFTER_ENTER_MS: 380,
  CAMERA_DRIFT_PX: 10,
  CAMERA_DRIFT_PERIOD_MS: 9000
} as const;

export const NAME_INPUT_MAX_LENGTH = 16;
export const DEFAULT_PLAYER_NAME = 'DEV-01';
