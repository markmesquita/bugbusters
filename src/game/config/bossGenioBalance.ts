/** Gênio Corrompido — Fase 5. Ataques sempre têm preparação e janela de esquiva. */
export const BOSS_GENIO_BALANCE = {
  displayName: 'O GÊNIO CORROMPIDO',
  maxHp: 320,
  footprint: { w: 68, h: 20 },
  walkSpeedX: 112,
  walkSpeedY: 82,
  preferredRangeX: 120,
  introDurationMs: 1200,
  hurtDurationMs: 240,
  strike: {
    prepMs: 480,
    activeMs: 230,
    recoveryMs: 480,
    reachX: 126,
    reachY: 42,
    damage: 14,
    cooldownMs: 1050
  },
  scrolls: {
    prepMs: 580,
    activeMs: 280,
    projectileSpeedX: 350,
    damage: 10,
    cooldownMs: 1350
  },
  special: {
    prepMs: 760,
    activeMs: 300,
    recoveryMs: 700,
    radiusX: 165,
    radiusY: 58,
    dodgeJumpZ: 72,
    damage: 17,
    cooldownMs: 1650
  }
} as const;
