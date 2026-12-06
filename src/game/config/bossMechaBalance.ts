/**
 * Mecha-Mainframe — Fase 4.
 * Não altera os heróis. O feixe e o impacto elétrico têm preparação e janela de esquiva.
 */
export const BOSS_MECHA_BALANCE = {
  displayName: 'MECHA-MAINFRAME SOBRECARREGADO',
  maxHp: 280,
  footprint: { w: 70, h: 22 },
  walkSpeedX: 100,
  walkSpeedY: 78,
  preferredRangeX: 110,
  introDurationMs: 1100,
  hurtDurationMs: 260,
  punch: {
    prepMs: 460,
    activeMs: 240,
    recoveryMs: 500,
    reachX: 120,
    reachY: 40,
    damage: 14,
    cooldownMs: 1000
  },
  slam: {
    prepMs: 700,
    activeMs: 280,
    recoveryMs: 740,
    radiusX: 150,
    radiusY: 50,
    dodgeJumpZ: 74,
    damage: 16,
    cooldownMs: 1500
  },
  throwReq: {
    prepMs: 520,
    activeMs: 280,
    recoveryMs: 500,
    triggerMinDx: 160,
    projectileSpeedX: 340,
    damage: 10,
    cooldownMs: 1400
  }
} as const;
