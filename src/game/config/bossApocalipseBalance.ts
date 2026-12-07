export const BOSS_APOCALIPSE_BALANCE = {
  displayName: 'APOCALIPSE ZERO-DAY',
  maxHp: 300,
  walkSpeedX: 92,
  walkSpeedY: 72,
  preferredRangeX: 170,
  introDurationMs: 1200,
  hurtDurationMs: 260,
  footprint: { w: 70, h: 22 },
  strike: { reachX: 118, reachY: 46, damage: 15, prepMs: 420, activeMs: 250, recoveryMs: 520, cooldownMs: 1150 },
  projectile: { damage: 11, prepMs: 560, activeMs: 280, recoveryMs: 460, cooldownMs: 1500, speedX: 390 },
  storm: { damage: 18, radiusX: 125, radiusY: 58, dodgeJumpZ: 52, prepMs: 720, activeMs: 380, recoveryMs: 650, cooldownMs: 2300 }
} as const;
