import { HeroId } from './heroesConfig';

export interface HeroJumpProfile {
  initialVelocityZ: number;
  expectedMaxHeightPx: number;
  expectedAirDurationSec: number;
}

/**
 * Configuração Centralizada de Física de Salto — BUGBUSTERS (R03-C2)
 *
 * Mantém a separação estrita entre o plano 2.5D de solo (X/Y) e a elevação vertical (Z).
 * Calibração baseada na referência antropométrica (1.00 U = 172 px para Róberio IDLE):
 * - Altura máxima entre 0.83 U (142.7 px) e 0.93 U (160.6 px) garante salto arcade legível,
 *   transposição confortável de buracos (hazardClearanceZ = 12 px) e obstáculos baixos (<= 79 px),
 *   sem jamais transpor grades altas ou portões fechados (>= 180 px).
 */
export const JUMP_PHYSICS_CONFIG = {
  gravity: 1220,
  airHorizontalMultiplier: 1.06,
  landingLockMs: 90,
  jumpAttackDurationMs: 380,
  jumpAttackActiveStartRatio: 0.12,
  jumpAttackActiveEndRatio: 0.88,
  hazardClearanceZ: 12,
  shadowMinScale: 0.48,
  shadowMaxHeightRefPx: 260,
  /** Limiares de transição entre os 6 frames de salto do atlas (jump_01 .. jump_06) */
  frameVelocityThresholds: {
    takeoffMinVz: 430,
    risingMinVz: 165,
    apexBandVz: 75,
    descendingMinVz: -230
  },
  profiles: {
    roberio: {
      initialVelocityZ: 590,
      expectedMaxHeightPx: 142.7,
      expectedAirDurationSec: 0.967
    },
    carlos: {
      initialVelocityZ: 626,
      expectedMaxHeightPx: 160.6,
      expectedAirDurationSec: 1.026
    },
    mark: {
      initialVelocityZ: 606,
      expectedMaxHeightPx: 150.5,
      expectedAirDurationSec: 0.993
    }
  } satisfies Record<HeroId, HeroJumpProfile>
} as const;
