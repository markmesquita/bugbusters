/**
 * Golem do Escopo Inchado — Fase 2.
 * Não altera o balanceamento dos heróis. Os números seguem a ordem de grandeza do Capitão Timeout
 * para que a luta caiba na sprint de ~3,5 min sem buff de personagem.
 */
export const BOSS_GOLEM_BALANCE = {
  displayName: 'GOLEM DO ESCOPO INCHADO',
  maxHp: 340,
  footprint: { w: 64, h: 22 },
  walkSpeedX: 118,
  walkSpeedY: 88,
  preferredRangeX: 100,
  introDurationMs: 1200,
  hurtDurationMs: 260,
  punch: {
    prepMs: 520,
    activeMs: 260,
    recoveryMs: 560,
    reachX: 124,
    reachY: 40,
    damage: 16,
    cooldownMs: 1100
  },
  slam: {
    prepMs: 720,
    activeMs: 300,
    recoveryMs: 780,
    radiusX: 148,
    radiusY: 52,
    dodgeJumpZ: 74,
    damage: 20,
    cooldownMs: 1600
  },
  throwReq: {
    prepMs: 480,
    activeMs: 280,
    recoveryMs: 520,
    triggerMinDx: 190,
    projectileSpeedX: 310,
    damage: 12,
    cooldownMs: 1400
  }
} as const;
