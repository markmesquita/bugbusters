/**
 * Parâmetros Configuráveis de Balanceamento do Chefão Capitão Timeout — BUGBUSTERS (R03-C2)
 *
 * Sujeitos ao aceite final do PO. Projetados para oferecer:
 * - Telegrafia visual clara no solo para todos os golpes especiais.
 * - Esquiva justa do Congelamento Temporal por afastamento radial ou salto no ápice.
 * - Janelas reais de recuperação e vulnerabilidade após ataques de alto impacto.
 * - Variedade de padrões sem repetição abusiva nem stunlock infinito.
 */
export const BOSS_TIMEOUT_BALANCE = {
  displayName: 'CAPITÃO TIMEOUT',
  maxHp: 340,
  footprint: { w: 54, h: 18 },
  walkSpeedX: 142,
  walkSpeedY: 102,
  preferredRangeX: 94,
  introDurationMs: 1350,
  hurtDurationMs: 240,
  antiStunlockComboLimit: 3,
  guardRecoveryMs: 420,
  punch: {
    prepMs: 560,
    activeMs: 280,
    recoveryMs: 620,
    reachX: 118,
    reachY: 38,
    dodgeJumpZ: 58,
    damage: 16,
    cooldownMs: 1150
  },
  slam: {
    prepMs: 780,
    activeMs: 320,
    recoveryMs: 920,
    radiusX: 152,
    radiusY: 56,
    dodgeJumpZ: 74,
    damage: 22,
    cooldownMs: 1650
  },
  chronoBurst: {
    prepMs: 650,
    activeMs: 520,
    recoveryMs: 750,
    triggerMinDx: 210,
    burstCount: 2,
    burstIntervalMs: 320,
    projectileSpeedX: 335,
    damage: 13,
    cooldownMs: 1450
  },
  timeFreeze: {
    initialCooldownMs: 6500,
    cooldownMs: 13500,
    prepMs: 1200,
    activeMs: 620,
    vulnerableMs: 2700,
    vulnerableDamageMultiplier: 1.5,
    effectRadius: 230,
    effectRadiusY: 96,
    dodgeJumpZ: 78,
    sprintFreezeMs: 3600,
    heroSlowMs: 3200,
    damageInsideRadius: 10
  }
} as const;
