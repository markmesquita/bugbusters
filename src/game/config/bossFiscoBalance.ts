/**
 * Dona Fisco — Fase 3.
 * Não altera o balanceamento dos heróis. A vida fica abaixo da do Golem para a luta
 * caber na sprint sem buff de personagem. As ondas de carimbo são o ataque à distância.
 */
export const BOSS_FISCO_BALANCE = {
  displayName: 'DONA FISCO',
  maxHp: 260,
  footprint: { w: 58, h: 20 },
  walkSpeedX: 112,
  walkSpeedY: 84,
  preferredRangeX: 96,
  introDurationMs: 1100,
  hurtDurationMs: 240,
  punch: {
    prepMs: 480,
    activeMs: 240,
    recoveryMs: 520,
    reachX: 116,
    reachY: 38,
    damage: 14,
    cooldownMs: 1000
  },
  slam: {
    prepMs: 680,
    activeMs: 280,
    recoveryMs: 720,
    radiusX: 140,
    radiusY: 48,
    dodgeJumpZ: 74,
    damage: 18,
    cooldownMs: 1500
  },
  throwReq: {
    prepMs: 460,
    activeMs: 260,
    recoveryMs: 480,
    triggerMinDx: 170,
    projectileSpeedX: 280,
    damage: 8,
    cooldownMs: 1300
  }
} as const;
